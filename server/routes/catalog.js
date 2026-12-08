import express, { Router } from 'express'
import { invPool, SCHEMA } from '../db.js'
import {
  cleanText,
  escapeLike,
  intInRange,
  parseProductId,
  requireAdmin,
} from '../security.js'
import { getTasa } from '../tasa.js'
import { readConfig, writeConfig } from './config.js'
import { BRAND_IDS } from '../../src/data/brands.js'

const SUPABASE_URL = (
  process.env.SUPABASE_URL || 'https://hbhqbmzixgcvxkilwsau.supabase.co'
).replace(/\/$/, '')
const BUCKET = process.env.SUPABASE_BUCKET || 'imagenes_producto'

/**
 * Categorías visibles por defecto en cada tienda (antes de que el admin las ajuste).
 * Sin entrada = todas visibles.
 */
const DEFAULT_CATEGORIAS = {
  nunes: [
    'BEBE',
    'Accesorios de bebe',
    'Accesorios de niño',
    'JUGUETERIA',
    'Juguetes',
    'ARTICULOS ESCOLARES',
    'Conjuntos',
    'Uniformes',
  ],
}

function validTienda(value) {
  const t = String(value || '')
  return BRAND_IDS.includes(t) ? t : null
}

function defaultVisible(tienda, categoria) {
  const list = DEFAULT_CATEGORIAS[tienda]
  if (!list) return true
  const c = String(categoria).toLowerCase()
  return list.some((x) => x.toLowerCase() === c)
}

/** Árbol categoría → subcategoría con conteos; se cachea 1 minuto. */
let treeCache = { at: 0, rows: null }

async function categoryRows() {
  if (treeCache.rows && Date.now() - treeCache.at < 60_000) return treeCache.rows
  const result = await invPool.query(
    `SELECT p.categoria AS categoria,
            COALESCE(p.subcategoria, '') AS sub,
            COUNT(*)::int AS total,
            COUNT(*) FILTER (WHERE COALESCE(s.existencia, 0) > 0)::int AS con_stock
     FROM ${SCHEMA}.productos p
     LEFT JOIN (
       SELECT producto_id, SUM(existencia) AS existencia
       FROM ${SCHEMA}.stock_actual
       GROUP BY producto_id
     ) s ON s.producto_id = p.id
     WHERE COALESCE(p.activo, true) = true
       AND COALESCE(p.oculto, false) = false
       AND p.categoria IS NOT NULL AND p.categoria <> ''
     GROUP BY 1, 2
     ORDER BY 1, 2`,
  )
  treeCache = { at: Date.now(), rows: result.rows }
  return result.rows
}

/** Reglas de visibilidad de categorías y subcategorías que el admin guardó para una tienda. */
export async function getCategoryRules(tienda) {
  const saved = (await readConfig(`categorias:${tienda}`)) || {}
  const catMap = saved.categorias || {}
  const subHidden = saved.subOcultas || {}
  return {
    subHidden,
    isCatVisible: (cat) =>
      Object.hasOwn(catMap, cat) ? Boolean(catMap[cat]) : defaultVisible(tienda, cat),
    isSubVisible: (cat, sub) =>
      !(Array.isArray(subHidden[cat]) && subHidden[cat].includes(sub || '')),
  }
}

/** Condiciones SQL para mostrar solo lo visible en una tienda. */
async function visibilityWhere(tienda, params) {
  const rows = await categoryRows()
  const rules = await getCategoryRules(tienda)
  const cats = [...new Set(rows.map((r) => r.categoria))].filter(rules.isCatVisible)
  const where = []

  params.push(cats)
  where.push(`p.categoria = ANY($${params.length}::text[])`)

  const hidCats = []
  const hidSubs = []
  for (const [cat, subs] of Object.entries(rules.subHidden)) {
    if (!Array.isArray(subs)) continue
    for (const s of subs) {
      hidCats.push(cat)
      hidSubs.push(s)
    }
  }
  if (hidCats.length) {
    params.push(hidCats)
    const a = params.length
    params.push(hidSubs)
    const b = params.length
    where.push(
      `NOT EXISTS (SELECT 1 FROM unnest($${a}::text[], $${b}::text[]) AS h(c, s)
                   WHERE h.c = p.categoria AND h.s = COALESCE(p.subcategoria, ''))`,
    )
  }
  return where
}

/** Igual que el catálogo Laravel: primer tramo antes de / o espacio */
function primaryCode(codigo) {
  if (!codigo) return ''
  return String(codigo).split(/[/\s]/)[0].trim()
}

export function imageCandidates(codigo, urlImagen) {
  const code = primaryCode(codigo)
  const base = `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/imagenes`
  const list = []
  if (urlImagen && /^https:\/\//i.test(urlImagen)) list.push(urlImagen)
  if (code) {
    list.push(`${base}/${encodeURIComponent(code)}.jpg`)
    list.push(`${base}/${encodeURIComponent(code)}.png`)
  }
  list.push(`${base}/no-image.jpg`)
  return [...new Set(list)]
}

function mapProductRow(row) {
  const images = imageCandidates(row.codigo, row.url_imagen)
  return {
    id: `db-${row.id}`,
    dbId: row.id,
    codigo: row.codigo,
    codigoPrimary: primaryCode(row.codigo),
    name: row.nombre,
    category: row.categoria || 'Objetos',
    subcategory: row.subcategoria || '',
    price: Number(row.precio_unidad) || 0,
    priceMayor: Number(row.precio_mayor) || 0,
    stock: Number(row.stock) || 0,
    description: [row.categoria, row.subcategoria].filter(Boolean).join(' · '),
    image: images[0],
    images,
    featured: false,
    source: 'inventario',
  }
}

const PRODUCT_COLUMNS = `
  p.id, p.codigo, p.nombre, p.categoria, p.subcategoria,
  p.precio_unidad, p.precio_mayor, p.url_imagen,
  COALESCE(s.existencia, 0)::float AS stock`

const PRODUCT_FROM = `
  FROM ${SCHEMA}.productos p
  LEFT JOIN LATERAL (
    SELECT COALESCE(SUM(sa.existencia), 0) AS existencia
    FROM ${SCHEMA}.stock_actual sa
    WHERE sa.producto_id = p.id
  ) s ON true`

const VISIBLE = `COALESCE(p.activo, true) = true AND COALESCE(p.oculto, false) = false`

/** Productos visibles por id, con su existencia total (para validar pedidos). */
export async function fetchVisibleProducts(ids) {
  const result = await invPool.query(
    `SELECT ${PRODUCT_COLUMNS} ${PRODUCT_FROM}
     WHERE p.id = ANY($1::bigint[]) AND ${VISIBLE}`,
    [ids],
  )
  return result.rows
}

export async function productExists(id) {
  const result = await invPool.query(
    `SELECT 1 FROM ${SCHEMA}.productos p WHERE p.id = $1 AND ${VISIBLE}`,
    [id],
  )
  return result.rows.length > 0
}

const router = Router()

router.get('/productos', async (req, res) => {
  const page = intInRange(req.query.page, 1, 10000, 1)
  const limit = intInRange(req.query.limit, 1, 100, 24)
  const offset = (page - 1) * limit
  const q = cleanText(req.query.q, 80)
  const categoria = cleanText(req.query.categoria, 256)
  const subcategoria = req.query.subcategoria == null ? null : cleanText(req.query.subcategoria, 256)
  const tienda = validTienda(req.query.tienda)
  // Por defecto solo productos con stock (>0). stock=0 para incluir agotados.
  const onlyStock = String(req.query.stock ?? '1') !== '0'

  const where = [VISIBLE]
  const params = []

  if (q) {
    params.push(`%${escapeLike(q)}%`)
    where.push(
      `(p.nombre ILIKE $${params.length} OR p.codigo ILIKE $${params.length} OR COALESCE(p.categoria,'') ILIKE $${params.length})`,
    )
  }
  if (categoria) {
    params.push(categoria)
    where.push(`p.categoria = $${params.length}`)
    if (subcategoria !== null) {
      params.push(subcategoria)
      where.push(`COALESCE(p.subcategoria, '') = $${params.length}`)
    }
  }
  if (tienda) {
    where.push(...(await visibilityWhere(tienda, params)))
  }
  if (onlyStock) {
    where.push(`COALESCE(s.existencia, 0) > 0`)
  }

  const whereSql = where.join(' AND ')

  const countResult = await invPool.query(
    `SELECT COUNT(*)::int AS total ${PRODUCT_FROM} WHERE ${whereSql}`,
    params,
  )
  const listResult = await invPool.query(
    `SELECT ${PRODUCT_COLUMNS} ${PRODUCT_FROM}
     WHERE ${whereSql}
     ORDER BY p.nombre ASC
     LIMIT $${params.length + 1}
     OFFSET $${params.length + 2}`,
    [...params, limit, offset],
  )

  res.json({
    page,
    limit,
    total: countResult.rows[0].total,
    products: listResult.rows.map(mapProductRow),
  })
})

router.get('/productos/:id', async (req, res) => {
  const id = parseProductId(req.params.id)
  if (!id) return res.status(400).json({ error: 'ID inválido' })

  const result = await invPool.query(
    `SELECT ${PRODUCT_COLUMNS} ${PRODUCT_FROM}
     WHERE p.id = $1 AND ${VISIBLE}
     LIMIT 1`,
    [id],
  )
  if (!result.rows.length) {
    return res.status(404).json({ error: 'Producto no encontrado' })
  }

  const product = mapProductRow(result.rows[0])

  let related = []
  if (product.category) {
    const params = [product.category, id]
    const where = [
      VISIBLE,
      'p.categoria = $1',
      'p.id <> $2',
      'COALESCE(s.existencia, 0) > 0',
    ]
    const tienda = validTienda(req.query.tienda)
    if (tienda) where.push(...(await visibilityWhere(tienda, params)))

    const rel = await invPool.query(
      `SELECT ${PRODUCT_COLUMNS} ${PRODUCT_FROM}
       WHERE ${where.join(' AND ')}
       ORDER BY p.nombre ASC
       LIMIT 8`,
      params,
    )
    related = rel.rows.map(mapProductRow)
  }

  res.json({ product, related })
})

/** Existencia por sede (solo admin): ?ids=db-12,db-34 */
router.get('/stock', requireAdmin, async (req, res) => {
  const ids = [
    ...new Set(
      cleanText(req.query.ids, 4000)
        .split(',')
        .map(parseProductId)
        .filter(Boolean),
    ),
  ].slice(0, 200)

  if (!ids.length) return res.json({ stock: {} })

  const result = await invPool.query(
    `SELECT producto_id, sede, existencia
     FROM ${SCHEMA}.stock_actual
     WHERE producto_id = ANY($1::bigint[])
       AND existencia > 0`,
    [ids],
  )
  const stock = {}
  for (const row of result.rows) {
    const key = `db-${row.producto_id}`
    if (!stock[key]) stock[key] = {}
    stock[key][row.sede] = Number(row.existencia)
  }
  res.json({ stock })
})

/**
 * Categorías del catálogo con existencia. Con ?tienda solo las visibles en esa
 * tienda; `arbol` incluye las subcategorías visibles de cada una.
 */
router.get('/categorias', async (req, res) => {
  const tienda = validTienda(req.query.tienda)
  const rows = await categoryRows()
  const rules = tienda ? await getCategoryRules(tienda) : null

  const byCat = new Map()
  for (const r of rows) {
    if (r.con_stock <= 0) continue
    if (rules && (!rules.isCatVisible(r.categoria) || !rules.isSubVisible(r.categoria, r.sub))) {
      continue
    }
    if (!byCat.has(r.categoria)) byCat.set(r.categoria, [])
    if (r.sub) byCat.get(r.categoria).push(r.sub)
  }

  const arbol = [...byCat.entries()].map(([nombre, subcategorias]) => ({ nombre, subcategorias }))
  res.json({ categorias: arbol.map((c) => c.nombre), arbol })
})

/* —— Admin: qué categorías y subcategorías se muestran en cada tienda —— */

router.get('/admin/categorias', requireAdmin, async (req, res) => {
  const tienda = validTienda(req.query.tienda)
  if (!tienda) return res.status(400).json({ error: 'Tienda no válida' })

  const rows = await categoryRows()
  const rules = await getCategoryRules(tienda)
  const byCat = new Map()
  for (const r of rows) {
    if (!byCat.has(r.categoria)) {
      byCat.set(r.categoria, {
        nombre: r.categoria,
        visible: rules.isCatVisible(r.categoria),
        total: 0,
        conStock: 0,
        subcategorias: [],
      })
    }
    const cat = byCat.get(r.categoria)
    cat.total += r.total
    cat.conStock += r.con_stock
    cat.subcategorias.push({
      nombre: r.sub,
      visible: rules.isSubVisible(r.categoria, r.sub),
      total: r.total,
      conStock: r.con_stock,
    })
  }
  res.json({ categorias: [...byCat.values()] })
})

router.put(
  '/admin/categorias/:tienda',
  requireAdmin,
  express.json({ limit: '200kb' }),
  async (req, res) => {
    const tienda = validTienda(req.params.tienda)
    if (!tienda) return res.status(400).json({ error: 'Tienda no válida' })

    const rows = await categoryRows()
    const known = new Map()
    for (const r of rows) {
      if (!known.has(r.categoria)) known.set(r.categoria, new Set())
      known.get(r.categoria).add(r.sub)
    }

    const inCats = req.body?.categorias
    const inSubs = req.body?.subOcultas
    if (!inCats || typeof inCats !== 'object' || Array.isArray(inCats)) {
      return res.status(400).json({ error: 'Formato no válido' })
    }

    // Solo se guardan nombres que existen en el inventario.
    const categorias = {}
    for (const [cat, visible] of Object.entries(inCats)) {
      if (known.has(cat) && typeof visible === 'boolean') categorias[cat] = visible
    }
    const subOcultas = {}
    if (inSubs && typeof inSubs === 'object' && !Array.isArray(inSubs)) {
      for (const [cat, subs] of Object.entries(inSubs)) {
        if (!known.has(cat) || !Array.isArray(subs)) continue
        const valid = [...new Set(subs)].filter(
          (s) => typeof s === 'string' && known.get(cat).has(s),
        )
        if (valid.length) subOcultas[cat] = valid
      }
    }

    await writeConfig(`categorias:${tienda}`, { categorias, subOcultas })
    res.json({ ok: true })
  },
)

router.get('/tasa-bcv', async (_req, res) => {
  const tasa = await getTasa()
  if (!tasa) return res.status(502).json({ error: 'No se pudo obtener la tasa BCV' })
  res.json({ rate: tasa.rate, fecha: tasa.fecha, fuente: 'oficial', cached: tasa.cached })
})

export default router
