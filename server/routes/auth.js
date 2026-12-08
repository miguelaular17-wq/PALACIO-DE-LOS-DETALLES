import express, { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { pool, APP_SCHEMA } from '../db.js'
import {
  DUMMY_HASH,
  cleanText,
  createSession,
  destroySession,
  hashPassword,
  isValidEmail,
  isValidPhone,
  normalizeEmail,
  publicUser,
  requireUser,
  verifyPassword,
} from '../security.js'

const T = `${APP_SCHEMA}.usuarios`
const MAX_FAILS = 8
const LOCK_MINUTES = 15

const json = express.json({ limit: '10kb' })

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { error: 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.' },
})

function validPassword(pw) {
  return typeof pw === 'string' && pw.length >= 8 && pw.length <= 128
}

const router = Router()

router.get('/auth/me', (req, res) => {
  res.json({ user: publicUser(req.user) })
})

router.post('/auth/register', authLimiter, json, async (req, res) => {
  const b = req.body || {}
  const name = cleanText(b.name, 80)
  const email = normalizeEmail(b.email)
  const phone = cleanText(b.phone, 25)

  if (name.length < 2) return res.status(400).json({ error: 'Escribe tu nombre' })
  if (!isValidEmail(email)) return res.status(400).json({ error: 'El correo no es válido' })
  if (phone && !isValidPhone(phone)) {
    return res.status(400).json({ error: 'El teléfono no es válido' })
  }
  if (!validPassword(b.password)) {
    return res.status(400).json({ error: 'La contraseña debe tener entre 8 y 128 caracteres' })
  }

  const hash = await hashPassword(b.password)
  const result = await pool.query(
    `INSERT INTO ${T} (email, nombre, telefono, rol, password_hash)
     VALUES ($1, $2, $3, 'cliente', $4)
     ON CONFLICT (email) DO NOTHING
     RETURNING *`,
    [email, name, phone, hash],
  )
  if (!result.rows.length) {
    return res.status(409).json({ error: 'Ya existe una cuenta con ese correo' })
  }

  await createSession(res, result.rows[0].id)
  res.status(201).json({ user: publicUser(result.rows[0]) })
})

router.post('/auth/login', authLimiter, json, async (req, res) => {
  const email = normalizeEmail(req.body?.email)
  const password = typeof req.body?.password === 'string' ? req.body.password.slice(0, 128) : ''
  const invalid = { error: 'Correo o contraseña incorrectos' }
  if (!email || !password) return res.status(400).json(invalid)

  const result = await pool.query(`SELECT * FROM ${T} WHERE email = $1`, [email])
  const user = result.rows[0]

  if (user?.bloqueado_hasta && new Date(user.bloqueado_hasta) > new Date()) {
    return res.status(429).json({
      error: 'Cuenta bloqueada temporalmente por intentos fallidos. Intenta en unos minutos.',
    })
  }

  const ok = await verifyPassword(password, user?.password_hash ?? DUMMY_HASH)
  if (!user || !ok) {
    if (user) {
      await pool.query(
        `UPDATE ${T}
         SET intentos_fallidos = CASE WHEN intentos_fallidos + 1 >= $2 THEN 0
                                      ELSE intentos_fallidos + 1 END,
             bloqueado_hasta   = CASE WHEN intentos_fallidos + 1 >= $2
                                      THEN now() + make_interval(mins => $3)
                                      ELSE bloqueado_hasta END
         WHERE id = $1`,
        [user.id, MAX_FAILS, LOCK_MINUTES],
      )
    }
    return res.status(401).json(invalid)
  }

  await pool.query(
    `UPDATE ${T} SET intentos_fallidos = 0, bloqueado_hasta = NULL WHERE id = $1`,
    [user.id],
  )
  await createSession(res, user.id)
  res.json({ user: publicUser(user) })
})

router.post('/auth/logout', async (req, res) => {
  await destroySession(req, res)
  res.json({ ok: true })
})

router.patch('/auth/me', requireUser, json, async (req, res) => {
  const b = req.body || {}
  const name = cleanText(b.name, 80)
  const phone = cleanText(b.phone, 25)
  const cedula = cleanText(b.cedula, 20)
  const address = cleanText(b.address, 300)

  if (name.length < 2) return res.status(400).json({ error: 'El nombre es obligatorio' })
  if (phone && !isValidPhone(phone)) {
    return res.status(400).json({ error: 'El teléfono no es válido' })
  }

  let newHash = null
  if (b.password) {
    if (!validPassword(b.password)) {
      return res.status(400).json({ error: 'La contraseña debe tener entre 8 y 128 caracteres' })
    }
    const current = await pool.query(`SELECT password_hash FROM ${T} WHERE id = $1`, [
      req.user.id,
    ])
    const currentOk = await verifyPassword(
      String(b.currentPassword || '').slice(0, 128),
      current.rows[0]?.password_hash,
    )
    if (!currentOk) {
      return res.status(400).json({ error: 'La contraseña actual no es correcta' })
    }
    newHash = await hashPassword(b.password)
  }

  const result = await pool.query(
    `UPDATE ${T}
     SET nombre = $2, telefono = $3, cedula = $4, direccion = $5,
         password_hash = COALESCE($6, password_hash)
     WHERE id = $1
     RETURNING *`,
    [req.user.id, name, phone, cedula, address, newHash],
  )

  if (newHash) {
    // Cierra las demás sesiones abiertas con la contraseña anterior.
    await pool.query(`DELETE FROM ${APP_SCHEMA}.sesiones WHERE usuario_id = $1`, [req.user.id])
    await createSession(res, req.user.id)
  }

  res.json({ user: publicUser(result.rows[0]) })
})

/**
 * Crea o sincroniza el administrador con ADMIN_EMAIL / ADMIN_PASSWORD del .env.
 * Para cambiar la contraseña del admin: edita .env y reinicia la API.
 */
export async function seedUsers() {
  const adminEmail = normalizeEmail(process.env.ADMIN_EMAIL)
  const adminPassword = process.env.ADMIN_PASSWORD

  if (isValidEmail(adminEmail) && validPassword(adminPassword)) {
    const existing = await pool.query(`SELECT id, rol, password_hash FROM ${T} WHERE email = $1`, [
      adminEmail,
    ])
    if (!existing.rows.length) {
      await pool.query(
        `INSERT INTO ${T} (email, nombre, rol, password_hash) VALUES ($1, 'Administrador', 'admin', $2)`,
        [adminEmail, await hashPassword(adminPassword)],
      )
      console.log(`[auth] administrador creado: ${adminEmail}`)
    } else {
      const row = existing.rows[0]
      const samePassword = await verifyPassword(adminPassword, row.password_hash)
      if (row.rol !== 'admin' || !samePassword) {
        await pool.query(`UPDATE ${T} SET rol = 'admin', password_hash = $2 WHERE id = $1`, [
          row.id,
          samePassword ? row.password_hash : await hashPassword(adminPassword),
        ])
        await pool.query(`DELETE FROM ${APP_SCHEMA}.sesiones WHERE usuario_id = $1`, [row.id])
        console.log('[auth] administrador actualizado desde .env')
      }
    }
  } else {
    const anyAdmin = await pool.query(`SELECT 1 FROM ${T} WHERE rol = 'admin' LIMIT 1`)
    if (!anyAdmin.rows.length) {
      console.warn(
        '[auth] No hay administrador. Define ADMIN_EMAIL y ADMIN_PASSWORD (mín. 8 caracteres) en .env',
      )
    }
  }

  if (process.env.DEMO_CLIENT === '1') {
    await pool.query(
      `INSERT INTO ${T} (email, nombre, telefono, cedula, direccion, rol, password_hash)
       VALUES ('cliente@palacio.com', 'Cliente demo', '0414-555-1212', 'V-20.123.456',
               'Av. Principal, Edif. Sol, apto 4B', 'cliente', $1)
       ON CONFLICT (email) DO NOTHING`,
      [await hashPassword('cliente123')],
    )
  }
}

export default router
