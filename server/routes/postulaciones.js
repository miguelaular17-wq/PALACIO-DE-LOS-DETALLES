import express, { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { pool, APP_SCHEMA } from '../db.js'
import {
  cleanText,
  isValidEmail,
  isValidPhone,
  normalizeEmail,
  parseDataUrl,
  requireAdmin,
} from '../security.js'
import { POSITIONS, APPLICATION_STATUS } from '../../src/data/jobs.js'
import { BRAND_IDS } from '../../src/data/brands.js'

const T = `${APP_SCHEMA}.postulaciones`
const MAX_CV_BYTES = 3 * 1024 * 1024
const CV_TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp']
const EXT = {
  'application/pdf': 'pdf',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
}

const applyLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Ya enviaste varias postulaciones. Intenta más tarde.' },
})

function parseId(raw) {
  const s = String(raw || '')
  return /^\d{1,15}$/.test(s) ? Number(s) : null
}

function safeFileName(name, type) {
  const base =
    cleanText(name, 100)
      .replace(/\.[a-z0-9]{1,5}$/i, '')
      .replace(/[^\w\s.-]/g, '_')
      .trim() || 'curriculum'
  return `${base}.${EXT[type]}`
}

const router = Router()

router.post('/postulaciones', applyLimiter, express.json({ limit: '5mb' }), async (req, res) => {
  const bad = (msg) => res.status(400).json({ error: msg })
  const b = req.body || {}

  const tienda = BRAND_IDS.includes(b.tienda) ? b.tienda : null
  const name = cleanText(b.name, 80)
  const email = normalizeEmail(b.email)
  const phone = cleanText(b.phone, 25)
  const position = String(b.position || '')

  if (!tienda) return bad('Tienda no válida')
  if (name.length < 2) return bad('Escribe tu nombre')
  if (!isValidEmail(email)) return bad('El correo no es válido')
  if (!isValidPhone(phone)) return bad('El teléfono no es válido')
  if (!POSITIONS.includes(position)) return bad('Elige un área de interés de la lista')

  const cv = parseDataUrl(b.cv?.dataUrl, MAX_CV_BYTES)
  if (!cv || !CV_TYPES.includes(cv.type)) {
    return bad('El currículum debe ser PDF o imagen (JPG, PNG, WEBP) de máximo 3 MB')
  }

  await pool.query(
    `INSERT INTO ${T}
       (tienda, nombre, email, telefono, ciudad, area, experiencia, mensaje,
        cv_nombre, cv_tipo, cv_datos)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
    [
      tienda,
      name,
      email,
      phone,
      cleanText(b.city, 60),
      position,
      cleanText(b.experience, 120),
      cleanText(b.message, 1500),
      safeFileName(b.cv?.name, cv.type),
      cv.type,
      cv.buffer,
    ],
  )
  res.status(201).json({ ok: true })
})

router.get('/admin/postulaciones', requireAdmin, async (req, res) => {
  const tienda = BRAND_IDS.includes(req.query.tienda) ? req.query.tienda : null
  if (!tienda) return res.status(400).json({ error: 'Tienda no válida' })

  const result = await pool.query(
    `SELECT id, tienda, nombre, email, telefono, ciudad, area, experiencia, mensaje,
            cv_nombre, cv_tipo, octet_length(cv_datos) AS cv_size, estado, creado_en
     FROM ${T}
     WHERE tienda = $1
     ORDER BY creado_en DESC
     LIMIT 300`,
    [tienda],
  )
  res.json({
    applications: result.rows.map((r) => ({
      id: String(r.id),
      createdAt: new Date(r.creado_en).getTime(),
      status: r.estado,
      name: r.nombre,
      email: r.email,
      phone: r.telefono,
      city: r.ciudad,
      position: r.area,
      experience: r.experiencia,
      message: r.mensaje,
      cv: { name: r.cv_nombre, type: r.cv_tipo, size: Number(r.cv_size) },
    })),
  })
})

/** Descarga o muestra el CV. Las imágenes pueden verse en el navegador; los PDF se descargan. */
router.get('/admin/postulaciones/:id/cv', requireAdmin, async (req, res) => {
  const id = parseId(req.params.id)
  if (!id) return res.status(400).json({ error: 'ID inválido' })

  const result = await pool.query(
    `SELECT cv_nombre, cv_tipo, cv_datos FROM ${T} WHERE id = $1`,
    [id],
  )
  const row = result.rows[0]
  if (!row || !CV_TYPES.includes(row.cv_tipo)) {
    return res.status(404).json({ error: 'Archivo no encontrado' })
  }

  const inline = req.query.ver === '1' && row.cv_tipo.startsWith('image/')
  const asciiName = row.cv_nombre.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, '')
  res.set({
    'Content-Type': row.cv_tipo,
    'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(row.cv_nombre)}`,
    'Content-Security-Policy': "default-src 'none'; img-src 'self'; sandbox",
    'Cache-Control': 'private, no-store',
  })
  res.send(row.cv_datos)
})

router.patch('/admin/postulaciones/:id', requireAdmin, express.json({ limit: '2kb' }), async (req, res) => {
  const id = parseId(req.params.id)
  const estado = String(req.body?.estado || '')
  if (!id) return res.status(400).json({ error: 'ID inválido' })
  if (!Object.hasOwn(APPLICATION_STATUS, estado)) {
    return res.status(400).json({ error: 'Estado no válido' })
  }
  const result = await pool.query(`UPDATE ${T} SET estado = $2 WHERE id = $1 RETURNING id`, [
    id,
    estado,
  ])
  if (!result.rows.length) return res.status(404).json({ error: 'Postulación no encontrada' })
  res.json({ ok: true })
})

router.delete('/admin/postulaciones/:id', requireAdmin, async (req, res) => {
  const id = parseId(req.params.id)
  if (!id) return res.status(400).json({ error: 'ID inválido' })
  await pool.query(`DELETE FROM ${T} WHERE id = $1`, [id])
  res.json({ ok: true })
})

export default router
