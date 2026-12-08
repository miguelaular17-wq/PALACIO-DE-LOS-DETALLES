/** Quita caracteres de control, recorta espacios y limita la longitud. */
export function cleanText(value, maxLen = 500) {
  return String(value ?? '')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .trim()
    .slice(0, maxLen)
}

export function isValidEmail(value) {
  return /^[^\s@<>()[\]\\,;:"]{1,64}@[^\s@<>()[\]\\,;:"]{1,190}\.[a-z]{2,24}$/i.test(
    String(value || '').trim(),
  )
}

export function isValidPhone(value) {
  return /^[+\d][\d\s().-]{6,19}$/.test(String(value || '').trim())
}

/** Imagen aceptable para <img src>: http(s) o data URL de un formato raster (sin SVG). */
export function isSafeImageUrl(url) {
  const s = String(url || '').trim()
  return (
    /^https?:\/\/[^\s"'<>]+$/i.test(s) ||
    /^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=]+$/i.test(s) ||
    /^\/[^\s"'<>]*$/.test(s)
  )
}

const CV_DATA_URL = /^data:(application\/pdf|image\/(png|jpeg|webp));base64,[a-z0-9+/=]+$/i

export function isSafeCvDataUrl(url) {
  return CV_DATA_URL.test(String(url || ''))
}

/**
 * Detecta el tipo real de un archivo por sus primeros bytes (la extensión y el
 * MIME que da el navegador se pueden falsificar). Devuelve null si no es
 * PDF, PNG, JPEG o WEBP.
 */
export async function detectFileType(file) {
  const buf = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  const ascii = (from, to) => String.fromCharCode(...buf.slice(from, to))

  if (ascii(0, 5) === '%PDF-') return 'application/pdf'
  if (buf[0] === 0x89 && ascii(1, 4) === 'PNG') return 'image/png'
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg'
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp'
  return null
}

/** Lee un archivo como data URL forzando el MIME detectado por contenido. */
export async function readFileAsSafeDataUrl(file, mime) {
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1)
  return `data:${mime};base64,${base64}`
}

export function osmLink(lat, lng) {
  const la = Number(lat)
  const lo = Number(lng)
  if (!Number.isFinite(la) || !Number.isFinite(lo)) return null
  return `https://www.openstreetmap.org/?mlat=${la}&mlon=${lo}#map=17/${la}/${lo}`
}
