import crypto from 'node:crypto'
import express, { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { pool, APP_SCHEMA } from '../db.js'
import {
  cleanText,
  isValidPhone,
  parseProductId,
  requireAdmin,
  requireUser,
} from '../security.js'
import { getTasa } from '../tasa.js'
import { fetchVisibleProducts, getCategoryRules, imageCandidates } from './catalog.js'
import { getPaymentAccounts } from './config.js'
import {
  DELIVERY_ZONES,
  DIVISA_DISCOUNT,
  ORDER_STATUS,
  PAYMENT_METHODS,
} from '../../src/data/commerce.js'
import { STORES } from '../../src/data/stores.js'
import { BRAND_IDS } from '../../src/data/brands.js'

const T = `${APP_SCHEMA}.pedidos`
const json = express.json({ limit: '20kb' })

const round2 = (n) => Math.round(n * 100) / 100

const orderLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Has hecho demasiados pedidos seguidos. Intenta más tarde.' },
})

function rowToOrder(row) {
  return {
    ...row.datos,
    id: row.id,
    status: row.estado,
    brand: row.tienda,
    createdAt: new Date(row.creado_en).getTime(),
  }
}

function validTienda(value) {
  const t = String(value || '')
  return BRAND_IDS.includes(t) ? t : null
}

const router = Router()

/**
 * Crea un pedido. Precios, existencias, costo de envío, descuento y tasa BCV
 * se calculan aquí con datos del servidor: lo que mande el navegador sobre
 * montos se ignora.
 */
router.post('/pedidos', requireUser, orderLimiter, json, async (req, res) => {
  const bad = (msg) => res.status(400).json({ error: msg })

  if (req.user.rol !== 'cliente') {
    return res.status(403).json({ error: 'Solo los clientes pueden hacer pedidos' })
  }

  const b = req.body || {}
  const tienda = validTienda(b.tienda)
  if (!tienda) return bad('Tienda no válida')

  // —— Productos ——
  if (!Array.isArray(b.items) || !b.items.length || b.items.length > 50) {
    return bad('La bolsa está vacía o tiene demasiados productos')
  }
  const qtyById = new Map()
  for (const it of b.items) {
    const id = parseProductId(it?.id)
    const qty = Number(it?.qty)
    if (!id || !Number.isInteger(qty) || qty < 1 || qty > 99) {
      return bad('Hay productos no válidos en la bolsa')
    }
    qtyById.set(id, Math.min(99, (qtyById.get(id) || 0) + qty))
  }

  const rows = await fetchVisibleProducts([...qtyById.keys()])
  const byId = new Map(rows.map((r) => [Number(r.id), r]))
  const rules = await getCategoryRules(tienda)

  const items = []
  for (const [id, qty] of qtyById) {
    const p = byId.get(id)
    if (!p) return bad('Uno de los productos ya no está disponible')
    if (
      !rules.isCatVisible(p.categoria) ||
      !rules.isSubVisible(p.categoria, p.subcategoria || '')
    ) {
      return bad(`«${p.nombre}» no está disponible en esta tienda`)
    }
    if (Number(p.stock) < qty) return bad(`No hay suficiente existencia de «${p.nombre}»`)
    const price = Number(p.precio_unidad) || 0
    if (price <= 0) return bad(`«${p.nombre}» no tiene precio disponible`)
    items.push({
      id: `db-${id}`,
      name: p.nombre,
      price,
      qty,
      image: imageCandidates(p.codigo, p.url_imagen)[0],
    })
  }
  const subtotal = round2(items.reduce((s, i) => s + i.price * i.qty, 0))

  // —— Entrega ——
  const e = b.entrega || {}
  let delivery
  if (e.tipo === 'retiro') {
    const store = STORES.find((s) => s.id === e.tiendaRetiro && s.brand === tienda)
    if (!store) return bad('Elige una tienda de retiro válida')
    delivery = {
      enabled: false,
      pickup: { id: store.id, name: store.name, address: store.address, city: store.city },
    }
  } else if (e.tipo === 'delivery') {
    const zone = DELIVERY_ZONES.find((z) => z.id === e.zona)
    const address = cleanText(e.direccion, 300)
    const phone = cleanText(e.telefono, 25)
    const lat = Number(e.lat)
    const lng = Number(e.lng)
    if (!zone) return bad('Selecciona una zona de envío válida')
    if (address.length < 5) return bad('Escribe la dirección de entrega')
    if (!isValidPhone(phone)) return bad('El teléfono de contacto no es válido')
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      return bad('Marca el punto de entrega en el mapa')
    }
    delivery = {
      enabled: true,
      zoneId: zone.id,
      zoneName: zone.name,
      fee: zone.fee,
      eta: zone.eta,
      address,
      phone,
      lat,
      lng,
      mapLabel: cleanText(e.etiquetaMapa, 300),
    }
  } else {
    return bad('Indica si es retiro en tienda o delivery')
  }

  // —— Pago ——
  const pago = b.pago || {}
  const method = PAYMENT_METHODS.find((m) => m.id === pago.metodo)
  if (!method) return bad('Elige un método de pago')
  const reference = cleanText(pago.referencia, 60)
  const payer = cleanText(pago.pagador, 120)
  if (reference.length < 3) return bad(`Indica: ${method.referenceLabel.toLowerCase()}`)
  if (payer.length < 2) return bad(`Indica: ${method.payerLabel.toLowerCase()}`)

  const isDivisa = method.currency === 'USD'
  const deliveryFee = delivery.enabled ? delivery.fee : 0
  const gross = round2(subtotal + deliveryFee)
  const discount = isDivisa ? round2(gross * DIVISA_DISCOUNT) : 0
  const total = round2(gross - discount)
  const tasa = isDivisa ? null : await getTasa()
  const accounts = await getPaymentAccounts()

  const id = `ord-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`
  const datos = {
    customer: {
      email: req.user.email,
      name: req.user.nombre,
      cedula: req.user.cedula || '',
      phone: delivery.enabled ? delivery.phone : req.user.telefono || '',
    },
    items,
    subtotal,
    discount,
    total,
    delivery,
    payment: {
      method: method.id,
      methodLabel: method.label,
      currency: method.currency,
      reference,
      payer,
      payerLabel: method.payerLabel,
      amount: total,
      amountBs: tasa ? round2(total * tasa.rate) : null,
      rate: tasa ? tasa.rate : null,
      discount,
      account: { ...(accounts[method.id] || {}) },
    },
    customerNote: cleanText(b.nota, 500),
  }

  const result = await pool.query(
    `INSERT INTO ${T} (id, usuario_id, tienda, datos) VALUES ($1, $2, $3, $4) RETURNING *`,
    [id, req.user.id, tienda, datos],
  )
  res.status(201).json({ order: rowToOrder(result.rows[0]) })
})

router.get('/pedidos/mios', requireUser, async (req, res) => {
  const tienda = validTienda(req.query.tienda)
  if (!tienda) return res.status(400).json({ error: 'Tienda no válida' })
  const result = await pool.query(
    `SELECT * FROM ${T} WHERE usuario_id = $1 AND tienda = $2 ORDER BY creado_en DESC LIMIT 100`,
    [req.user.id, tienda],
  )
  res.json({ orders: result.rows.map(rowToOrder) })
})

router.get('/admin/pedidos', requireAdmin, async (req, res) => {
  const tienda = validTienda(req.query.tienda)
  if (!tienda) return res.status(400).json({ error: 'Tienda no válida' })
  const result = await pool.query(
    `SELECT * FROM ${T} WHERE tienda = $1 ORDER BY creado_en DESC LIMIT 300`,
    [tienda],
  )
  res.json({ orders: result.rows.map(rowToOrder) })
})

router.patch('/admin/pedidos/:id', requireAdmin, json, async (req, res) => {
  const id = String(req.params.id)
  const estado = String(req.body?.estado || '')
  if (!/^ord-[\w-]{1,40}$/.test(id)) return res.status(400).json({ error: 'ID inválido' })
  if (!Object.hasOwn(ORDER_STATUS, estado)) {
    return res.status(400).json({ error: 'Estado no válido' })
  }
  const result = await pool.query(
    `UPDATE ${T} SET estado = $2, actualizado_en = now() WHERE id = $1 RETURNING *`,
    [id, estado],
  )
  if (!result.rows.length) return res.status(404).json({ error: 'Pedido no encontrado' })
  res.json({ order: rowToOrder(result.rows[0]) })
})

export default router
