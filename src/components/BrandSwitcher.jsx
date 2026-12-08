import { BRANDS, BRAND_IDS } from '../data/brands'
import { useBrand } from '../store/BrandContext'

export default function BrandSwitcher({ compact = false }) {
  const { brandId, setBrandId } = useBrand()

  return (
    <div
      className={`brand-switch${compact ? ' brand-switch--compact' : ''}`}
      role="group"
      aria-label="Elegir tienda"
    >
      {BRAND_IDS.map((id) => {
        const b = BRANDS[id]
        const active = id === brandId
        return (
          <button
            key={id}
            type="button"
            className={`brand-switch__btn brand-switch__btn--${id}${active ? ' is-active' : ''}`}
            aria-pressed={active}
            onClick={() => setBrandId(id)}
          >
            <img
              src={b.logo}
              alt=""
              className={b.logoWide ? 'brand-switch__logo--wide' : 'brand-switch__logo'}
            />
            {!compact && (
              <span className="brand-switch__text">
                <strong>{b.switchLabel}</strong>
                <small>{b.switchHint}</small>
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
