import { api } from './client'

/* —— Configuración (banners y cuentas de pago) —— */
export const getConfig = () => api('/config')
export const saveBanner = (tienda, banner) =>
  api(`/admin/config/banner/${encodeURIComponent(tienda)}`, { method: 'PUT', body: banner })
export const saveStockBadge = (tienda, badge) =>
  api(`/admin/config/etiqueta/${encodeURIComponent(tienda)}`, { method: 'PUT', body: badge })
export const savePaymentAccount = (metodo, account) =>
  api(`/admin/config/pagos/${encodeURIComponent(metodo)}`, { method: 'PUT', body: account })

/* —— Categorías visibles por tienda —— */
export const adminCategorias = (tienda) =>
  api(`/admin/categorias?tienda=${encodeURIComponent(tienda)}`)
export const saveCategorias = (tienda, body) =>
  api(`/admin/categorias/${encodeURIComponent(tienda)}`, { method: 'PUT', body })

/* —— Pedidos —— */
export const crearPedido = (payload) => api('/pedidos', { method: 'POST', body: payload })
export const misPedidos = (tienda) => api(`/pedidos/mios?tienda=${encodeURIComponent(tienda)}`)
export const adminPedidos = (tienda) =>
  api(`/admin/pedidos?tienda=${encodeURIComponent(tienda)}`)
export const cambiarEstadoPedido = (id, estado) =>
  api(`/admin/pedidos/${encodeURIComponent(id)}`, { method: 'PATCH', body: { estado } })

/* —— Postulaciones —— */
export const enviarPostulacion = (payload) =>
  api('/postulaciones', { method: 'POST', body: payload })
export const adminPostulaciones = (tienda) =>
  api(`/admin/postulaciones?tienda=${encodeURIComponent(tienda)}`)
export const cambiarEstadoPostulacion = (id, estado) =>
  api(`/admin/postulaciones/${encodeURIComponent(id)}`, { method: 'PATCH', body: { estado } })
export const borrarPostulacion = (id) =>
  api(`/admin/postulaciones/${encodeURIComponent(id)}`, { method: 'DELETE' })
export const cvUrl = (id, ver = false) =>
  `/api/admin/postulaciones/${encodeURIComponent(id)}/cv${ver ? '?ver=1' : ''}`

/* —— Comentarios —— */
export const getComentarios = (productId) =>
  api(`/productos/${encodeURIComponent(productId)}/comentarios`)
export const crearComentario = (productId, text) =>
  api(`/productos/${encodeURIComponent(productId)}/comentarios`, {
    method: 'POST',
    body: { text },
  })
export const borrarComentario = (id) =>
  api(`/admin/comentarios/${encodeURIComponent(id)}`, { method: 'DELETE' })
