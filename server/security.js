import crypto from 'node:crypto'
import { promisify } from 'node:util'
import { pool, APP_SCHEMA } from './db.js'

/* —— Validación y limpieza de entradas —— */

export function cleanText(value, maxLen) {
  return String(value ?? '')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .trim()
    .slice(0, maxLen)
}

export function intInRange(value, min, max, fallback) {
  const n = Number(value)
  if (!Number.isInteger(n)) return fallback
  return Math.min(max, Math.max(min, n))
}

export function escapeLike(text) {
  return text.replace(/[\\%_]/g, (m) => `\\${m}`)
}

export function parseProductId(raw) {
  const s = String(raw ?? '').replace(/^db-/, '')
  if (!/^\d{1,15}$/.test(s)) return null
  const n = Number(s)
  return n > 0 ? n : null
}

export function normalizeEmail(value) {
  return cleanText(value, 120).toLowerCase()
}

export function isValidEmail(value) {
  return /^[^\s@<>()[\]\\,;:"]{1,64}@[^\s@<>()[\]\\,;:"]{1,190}\.[a-z]{2,24}$/i.test(
    String(value || ''),
  )
}

export function isValidPhone(value) {
  return /^[+\d][\d\s().-]{6,19}$/.test(String(value || '').trim())
}

/** Tipo real de un archivo según sus primeros bytes. */
export function detectBufferType(buf) {
  if (!buf || buf.length < 12) return null
  const ascii = (a, b) => buf.subarray(a, b).toString('latin1')
  if (ascii(0, 5) === '%PDF-') return 'application/pdf'
  if (buf[0] === 0x89 && ascii(1, 4) === 'PNG') return 'image/png'
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg'
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp'
  return null
}

/** Decodifica un data URL base64 y devuelve su tipo real (por contenido). */
export function parseDataUrl(dataUrl, maxBytes) {
  const m = /^data:[a-z]+\/[a-z0-9.+-]+;base64,([A-Za-z0-9+/=]+)$/i.exec(String(dataUrl || ''))
  if (!m) return null
  if (Math.floor((m[1].length * 3) / 4) > maxBytes + 3) return null
  const buffer = Buffer.from(m[1], 'base64')
  if (!buffer.length || buffer.length > maxBytes) return null
  const type = detectBufferType(buffer)
  return type ? { type, buffer } : null
}

/** Imagen para <img src>: URL http(s), ruta local o data URL JPG/PNG/WEBP verificada. */
export function safeImageRef(value, maxBytes) {
  const s = String(value || '').trim()
  if (/^https?:\/\/[^\s"'<>\\]{1,2000}$/i.test(s)) return s
  if (/^\/[^\s"'<>\\]{0,300}$/.test(s) && !s.startsWith('//')) return s
  if (s.startsWith('data:')) {
    const parsed = parseDataUrl(s, maxBytes)
    if (parsed && parsed.type.startsWith('image/')) {
      return `data:${parsed.type};base64,${parsed.buffer.toString('base64')}`
    }
  }
  return null
}

/* —— Contraseñas (scrypt con sal aleatoria) —— */

const scryptAsync = promisify(crypto.scrypt)
const SCRYPT = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16)
  const key = await scryptAsync(String(password).normalize('NFKC'), salt, 64, SCRYPT)
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString('base64')}$${key.toString('base64')}`
}

export async function verifyPassword(password, stored) {
  const parts = String(stored || '').split('$')
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false
  const [, N, r, p, saltB64, keyB64] = parts
  const expected = Buffer.from(keyB64, 'base64')
  const key = await scryptAsync(
    String(password).normalize('NFKC'),
    Buffer.from(saltB64, 'base64'),
    expected.length,
    { N: Number(N), r: Number(r), p: Number(p), maxmem: SCRYPT.maxmem },
  )
  return key.length === expected.length && crypto.timingSafeEqual(key, expected)
}

/** Hash de relleno: el login tarda lo mismo exista o no el correo. */
export const DUMMY_HASH = await hashPassword(crypto.randomBytes(16).toString('hex'))

/* —— Sesiones en cookie httpOnly —— */

export const SESSION_COOKIE = 'sid'
const SESSION_MS = 7 * 24 * 60 * 60 * 1000

function cookieBase() {
  return {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.COOKIE_SECURE === '1',
    path: '/',
  }
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex')
}

function readCookie(req, name) {
  const header = req.headers.cookie || ''
  for (const part of header.split(';')) {
    const i = part.indexOf('=')
    if (i < 0) continue
    if (part.slice(0, i).trim() === name) {
      try {
        return decodeURIComponent(part.slice(i + 1).trim())
      } catch {
        return null
      }
    }
  }
  return null
}

export async function createSession(res, userId) {
  const token = crypto.randomBytes(32).toString('base64url')
  await pool.query(
    `INSERT INTO ${APP_SCHEMA}.sesiones (token_hash, usuario_id, expira_en)
     VALUES ($1, $2, now() + make_interval(secs => $3))`,
    [hashToken(token), userId, SESSION_MS / 1000],
  )
  res.cookie(SESSION_COOKIE, token, { ...cookieBase(), maxAge: SESSION_MS })
}

export async function destroySession(req, res) {
  const token = readCookie(req, SESSION_COOKIE)
  if (token) {
    await pool.query(`DELETE FROM ${APP_SCHEMA}.sesiones WHERE token_hash = $1`, [
      hashToken(token),
    ])
  }
  res.clearCookie(SESSION_COOKIE, cookieBase())
}

export async function loadUser(req, _res, next) {
  req.user = null
  const token = readCookie(req, SESSION_COOKIE)
  if (!token || token.length > 100) return next()
  const result = await pool.query(
    `SELECT u.id, u.email, u.nombre, u.telefono, u.cedula, u.direccion, u.rol
     FROM ${APP_SCHEMA}.sesiones s
     JOIN ${APP_SCHEMA}.usuarios u ON u.id = s.usuario_id
     WHERE s.token_hash = $1 AND s.expira_en > now()`,
    [hashToken(token)],
  )
  req.user = result.rows[0] || null
  next()
}

export function publicUser(u) {
  if (!u) return null
  return {
    id: String(u.id),
    email: u.email,
    name: u.nombre,
    phone: u.telefono,
    cedula: u.cedula,
    address: u.direccion,
    role: u.rol,
  }
}

export function requireUser(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Debes iniciar sesión' })
  next()
}

export function requireAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Debes iniciar sesión' })
  if (req.user.rol !== 'admin') return res.status(403).json({ error: 'No autorizado' })
  next()
}

/**
 * Protección CSRF: toda petición que modifica datos debe traer la cabecera
 * X-CSRF (otra web no puede añadirla sin pasar el control CORS) y, si trae
 * Origin, debe ser uno de los permitidos. La cookie además es SameSite=Strict.
 */
export function csrfGuard(allowedOrigins) {
  return (req, res, next) => {
    if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
      return next()
    }
    if (req.get('X-CSRF') !== '1') {
      return res.status(403).json({ error: 'Solicitud rechazada' })
    }
    const origin = req.get('Origin')
    if (origin && !allowedOrigins.includes(origin)) {
      return res.status(403).json({ error: 'Origen no permitido' })
    }
    next()
  }
}

export function startSessionCleanup() {
  const timer = setInterval(
    () => {
      pool
        .query(`DELETE FROM ${APP_SCHEMA}.sesiones WHERE expira_en < now()`)
        .catch((err) => console.error('[auth] limpieza de sesiones:', err.message))
    },
    60 * 60 * 1000,
  )
  timer.unref()
}
