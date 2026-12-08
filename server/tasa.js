/** Tasa BCV (dólar oficial) con caché de 30 minutos. */
const TTL = 30 * 60 * 1000
let cache = { rate: null, fecha: null, fetchedAt: 0 }

export async function getTasa() {
  if (cache.rate && Date.now() - cache.fetchedAt < TTL) {
    return { rate: cache.rate, fecha: cache.fecha, cached: true }
  }
  try {
    const response = await fetch('https://ve.dolarapi.com/v1/dolares/oficial', {
      signal: AbortSignal.timeout(6000),
    })
    if (!response.ok) throw new Error(`dolarapi ${response.status}`)
    const data = await response.json()
    const rate = Number(data.promedio || data.venta || data.compra)
    if (!Number.isFinite(rate) || rate <= 0) throw new Error('Tasa inválida')
    cache = {
      rate,
      fecha: String(data.fechaActualizacion || new Date().toISOString()).slice(0, 40),
      fetchedAt: Date.now(),
    }
    return { rate: cache.rate, fecha: cache.fecha, cached: false }
  } catch (err) {
    console.error('[tasa] no se pudo actualizar:', err.message)
    if (cache.rate) return { rate: cache.rate, fecha: cache.fecha, cached: true }
    return null
  }
}
