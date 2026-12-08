import express, { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { pool, APP_SCHEMA } from '../db.js'
import { cleanText, parseProductId, requireAdmin, requireUser } from '../security.js'
import { productExists } from './catalog.js'

const T = `${APP_SCHEMA}.comentarios`

const commentLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Estás comentando muy rápido. Espera unos minutos.' },
})

function toComment(r) {
  return {
    id: String(r.id),
    name: r.nombre,
    text: r.texto,
    createdAt: new Date(r.creado_en).getTime(),
  }
}

const router = Router()

router.get('/productos/:id/comentarios', async (req, res) => {
  const id = parseProductId(req.params.id)
  if (!id) return res.status(400).json({ error: 'ID inválido' })
  const result = await pool.query(
    `SELECT id, nombre, texto, creado_en FROM ${T}
     WHERE producto_id = $1 ORDER BY creado_en DESC LIMIT 50`,
    [id],
  )
  res.json({ comments: result.rows.map(toComment) })
})

router.post(
  '/productos/:id/comentarios',
  requireUser,
  commentLimiter,
  express.json({ limit: '4kb' }),
  async (req, res) => {
    const id = parseProductId(req.params.id)
    const text = cleanText(req.body?.text, 600)
    if (!id) return res.status(400).json({ error: 'ID inválido' })
    if (text.length < 2) return res.status(400).json({ error: 'Escribe un comentario' })
    if (!(await productExists(id))) {
      return res.status(404).json({ error: 'Producto no encontrado' })
    }
    const result = await pool.query(
      `INSERT INTO ${T} (producto_id, usuario_id, nombre, texto)
       VALUES ($1, $2, $3, $4)
       RETURNING id, nombre, texto, creado_en`,
      [id, req.user.id, req.user.nombre, text],
    )
    res.status(201).json({ comment: toComment(result.rows[0]) })
  },
)

router.delete('/admin/comentarios/:id', requireAdmin, async (req, res) => {
  const id = String(req.params.id)
  if (!/^\d{1,15}$/.test(id)) return res.status(400).json({ error: 'ID inválido' })
  await pool.query(`DELETE FROM ${T} WHERE id = $1`, [Number(id)])
  res.json({ ok: true })
})

export default router
