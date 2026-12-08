export function stockBadgeText(badge, stock) {
  if (stock < 1) return badge.agotado
  if (badge.umbral > 0 && stock <= badge.umbral) {
    return badge.pocas.replace('{n}', String(Math.floor(stock)))
  }
  return badge.enStock
}

export default function StockBadge({ badge, stock }) {
  if (!badge?.mostrar) return null
  const soldOut = stock < 1
  return (
    <span
      className={`product__stock${soldOut ? ' product__stock--out' : ''}`}
      style={soldOut ? undefined : { background: badge.fondo, color: badge.texto }}
    >
      {stockBadgeText(badge, stock)}
    </span>
  )
}
