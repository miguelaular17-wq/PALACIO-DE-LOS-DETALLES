/**
 * Misma convención que el catálogo Laravel:
 * url_imagen (si existe) → {codigo}.jpg → {codigo}.png → no-image.jpg
 */
const SUPABASE_URL = 'https://hbhqbmzixgcvxkilwsau.supabase.co'
const BUCKET = 'imagenes_producto'

export function primaryCode(codigo) {
  if (!codigo) return ''
  return String(codigo).split(/[/\s]/)[0].trim()
}

export function buildImageCandidates(codigo, urlImagen) {
  const code = primaryCode(codigo)
  const base = `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/imagenes`
  const list = []
  if (urlImagen) list.push(urlImagen)
  if (code) {
    list.push(`${base}/${encodeURIComponent(code)}.jpg`)
    list.push(`${base}/${encodeURIComponent(code)}.png`)
  }
  list.push(`${base}/no-image.jpg`)
  return [...new Set(list)]
}

export function ProductImage({ images, alt, className }) {
  const list = images?.length ? images : [buildImageCandidates('', null)[0]]
  // index handled via data attribute + onError cycling
  return (
    <img
      className={className}
      src={list[0]}
      alt={alt || ''}
      loading="lazy"
      data-img-i="0"
      onError={(e) => {
        const img = e.currentTarget
        const i = Number(img.dataset.imgI || 0) + 1
        if (i < list.length) {
          img.dataset.imgI = String(i)
          img.src = list[i]
        }
      }}
    />
  )
}
