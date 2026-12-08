import express, { Router } from 'express'
import { pool, APP_SCHEMA } from '../db.js'
import { cleanText, requireAdmin, safeImageRef } from '../security.js'
import {
  DEFAULT_BANNER,
  DEFAULT_BANNER_NUNES,
  DEFAULT_STOCK_BADGE,
} from '../../src/data/defaults.js'
import { PAYMENT_ACCOUNTS, PAYMENT_METHODS } from '../../src/data/commerce.js'
import { BRAND_IDS } from '../../src/data/brands.js'

const T = `${APP_SCHEMA}.config`
const DEFAULT_BANNERS = { palacio: DEFAULT_BANNER, nunes: DEFAULT_BANNER_NUNES }
const MAX_IMAGE_BYTES = 3 * 1024 * 1024

export async function readConfig(clave) {
  const result = await pool.query(`SELECT valor FROM ${T} WHERE clave = $1`, [clave])
  return result.rows[0]?.valor ?? null
}

export async function writeConfig(clave, valor) {
  await pool.query(
    `INSERT INTO ${T} (clave, valor) VALUES ($1, $2)
     ON CONFLICT (clave) DO UPDATE SET valor = EXCLUDED.valor, actualizado_en = now()`,
    [clave, valor],
  )
}

export async function getPaymentAccounts() {
  const saved = (await readConfig('pagos')) || {}
  const out = {}
  for (const m of PAYMENT_METHODS) {
    out[m.id] = { ...PAYMENT_ACCOUNTS[m.id], ...(saved[m.id] || {}) }
  }
  return out
}

async function getBanners() {
  const out = {}
  for (const id of BRAND_IDS) {
    out[id] = (await readConfig(`banner:${id}`)) || DEFAULT_BANNERS[id]
  }
  return out
}

async function getStockBadges() {
  const out = {}
  for (const id of BRAND_IDS) {
    out[id] = { ...DEFAULT_STOCK_BADGE, ...((await readConfig(`etiqueta:${id}`)) || {}) }
  }
  return out
}

const HEX_COLOR = /^#[0-9a-f]{6}$/i

const router = Router()

router.get('/config', async (_req, res) => {
  res.json({
    banners: await getBanners(),
    paymentAccounts: await getPaymentAccounts(),
    stockBadges: await getStockBadges(),
  })
})

router.put(
  '/admin/config/etiqueta/:tienda',
  requireAdmin,
  express.json({ limit: '4kb' }),
  async (req, res) => {
    const tienda = String(req.params.tienda)
    if (!BRAND_IDS.includes(tienda)) return res.status(400).json({ error: 'Tienda no válida' })

    const b = req.body || {}
    const umbral = Number(b.umbral)
    const badge = {
      mostrar: b.mostrar !== false,
      enStock: cleanText(b.enStock, 24) || DEFAULT_STOCK_BADGE.enStock,
      agotado: cleanText(b.agotado, 24) || DEFAULT_STOCK_BADGE.agotado,
      pocas: cleanText(b.pocas, 30) || DEFAULT_STOCK_BADGE.pocas,
      umbral: Number.isInteger(umbral) ? Math.min(50, Math.max(0, umbral)) : 0,
      fondo: HEX_COLOR.test(b.fondo) ? b.fondo : DEFAULT_STOCK_BADGE.fondo,
      texto: HEX_COLOR.test(b.texto) ? b.texto : DEFAULT_STOCK_BADGE.texto,
    }
    await writeConfig(`etiqueta:${tienda}`, badge)
    res.json({ stockBadge: badge })
  },
)

router.put(
  '/admin/config/banner/:tienda',
  requireAdmin,
  express.json({ limit: '12mb' }),
  async (req, res) => {
    const tienda = String(req.params.tienda)
    if (!BRAND_IDS.includes(tienda)) return res.status(400).json({ error: 'Tienda no válida' })

    const slides = req.body?.slides
    if (!Array.isArray(slides) || !slides.length || slides.length > 8) {
      return res.status(400).json({ error: 'El banner debe tener entre 1 y 8 imágenes' })
    }

    const clean = []
    for (const [i, s] of slides.entries()) {
      const image = safeImageRef(s?.image, MAX_IMAGE_BYTES)
      if (!image) {
        return res.status(400).json({
          error: `La imagen ${i + 1} no es válida (usa una URL http(s) o JPG/PNG/WEBP de máx. 3 MB)`,
        })
      }
      clean.push({
        id: cleanText(s.id, 40).replace(/[^\w-]/g, '') || `b${Date.now()}${i}`,
        image,
        title: cleanText(s.title, 120),
        subtitle: cleanText(s.subtitle, 200),
      })
    }

    const banner = { slides: clean }
    await writeConfig(`banner:${tienda}`, banner)
    res.json({ banner })
  },
)

router.put(
  '/admin/config/pagos/:metodo',
  requireAdmin,
  express.json({ limit: '10kb' }),
  async (req, res) => {
    const method = PAYMENT_METHODS.find((m) => m.id === req.params.metodo)
    if (!method) return res.status(404).json({ error: 'Método de pago no encontrado' })

    const account = {}
    for (const f of method.fields) account[f.key] = cleanText(req.body?.[f.key], 160)
    account.nota = cleanText(req.body?.nota, 300)

    await pool.query(
      `INSERT INTO ${T} AS c (clave, valor)
       VALUES ('pagos', jsonb_build_object($1::text, $2::jsonb))
       ON CONFLICT (clave) DO UPDATE
         SET valor = c.valor || EXCLUDED.valor, actualizado_en = now()`,
      [method.id, account],
    )
    res.json({ paymentAccounts: await getPaymentAccounts() })
  },
)

export default router
