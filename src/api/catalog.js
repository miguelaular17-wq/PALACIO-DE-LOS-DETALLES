export async function fetchProductos({
  page = 1,
  limit = 24,
  q = '',
  categoria = '',
  subcategoria = null,
  stock = true,
  tienda = '',
} = {}) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    stock: stock ? '1' : '0',
  })
  if (q) params.set('q', q)
  if (categoria) params.set('categoria', categoria)
  if (categoria && subcategoria !== null) params.set('subcategoria', subcategoria)
  if (tienda) params.set('tienda', tienda)

  const res = await fetch(`/api/productos?${params}`)
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || `Error ${res.status}`)
  }
  return res.json()
}

export async function fetchCategorias({ tienda = '' } = {}) {
  const params = tienda ? `?tienda=${encodeURIComponent(tienda)}` : ''
  const res = await fetch(`/api/categorias${params}`)
  if (!res.ok) throw new Error('No se pudieron cargar categorías')
  return res.json()
}

export async function fetchStockPorSede(ids) {
  const res = await fetch(`/api/stock?ids=${encodeURIComponent(ids.join(','))}`)
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || `Error ${res.status}`)
  }
  return res.json()
}

export async function fetchProducto(id, tienda = '') {
  const clean = String(id || '').replace(/^db-/, '')
  const qs = tienda ? `?tienda=${encodeURIComponent(tienda)}` : ''
  const res = await fetch(`/api/productos/${encodeURIComponent(clean)}${qs}`)
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || `Error ${res.status}`)
  }
  return res.json()
}
