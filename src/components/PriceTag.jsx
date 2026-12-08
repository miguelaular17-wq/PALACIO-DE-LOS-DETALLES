import { useRate } from '../store/RateContext'
import { formatBs, formatPrice } from '../utils/format'

export default function PriceTag({ usd, className = '', showBs = true }) {
  const { rate, toBs } = useRate()
  const bs = showBs && rate ? toBs(usd) : null

  return (
    <span className={`price-tag ${className}`.trim()}>
      <span className="price-tag__usd">{formatPrice(usd)}</span>
      {bs != null && <span className="price-tag__bs">≈ {formatBs(bs)}</span>}
      {showBs && !rate && <span className="price-tag__bs">BCV no disponible</span>}
    </span>
  )
}
