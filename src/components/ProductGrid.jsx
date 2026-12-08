import { Link } from 'react-router-dom'
import { ProductImage } from '../lib/productImage'
import { BagPlusIcon, EyeIcon } from './Icons'
import StockBadge from './StockBadge'
import { useRate } from '../store/RateContext'
import { useShop } from '../store/ShopContext'
import { formatBs, formatPrice } from '../utils/format'

export default function ProductGrid({ products, onAdd, dense = false }) {
  const { rate, toBs } = useRate()
  const { stockBadge } = useShop()

  if (!products.length) {
    return (
      <p style={{ color: 'var(--ink-soft)' }}>
        No hay productos para mostrar con estos filtros.
      </p>
    )
  }

  return (
    <div className={`product-grid${dense ? ' product-grid--dense' : ''}`}>
      {products.map((product) => {
        const href = `/producto/${product.dbId || product.id}`
        const soldOut = product.stock < 1
        return (
          <article key={product.id} className="product">
            <div className="product__media-wrap">
              <Link to={href} className="product__link" tabIndex={-1} aria-hidden="true">
                <div className="product__media">
                  <div className="product__frame">
                    <ProductImage
                      images={product.images || [product.image]}
                      alt={product.name}
                    />
                  </div>
                  {product.featured && <span className="product__tag">Destacado</span>}
                  <StockBadge badge={stockBadge} stock={product.stock} />
                </div>
              </Link>

              <div className="product__actions">
                <Link
                  to={href}
                  className="icon-btn"
                  aria-label={`Ver ficha de ${product.name}`}
                  title="Ver ficha"
                >
                  <EyeIcon />
                </Link>
                <button
                  type="button"
                  className="icon-btn icon-btn--primary"
                  onClick={() => onAdd(product)}
                  disabled={soldOut}
                  aria-label={soldOut ? 'Agotado' : `Añadir ${product.name} a la bolsa`}
                  title={soldOut ? 'Agotado' : 'Añadir a la bolsa'}
                >
                  <BagPlusIcon />
                </button>
              </div>
            </div>

            <div className="product__body">
              {product.category && <p className="product__cat">{product.category}</p>}
              <Link to={href} className="product__title-link">
                <h3 className="product__name" title={product.name}>
                  {product.name}
                </h3>
              </Link>
              {product.description && <p className="product__desc">{product.description}</p>}
              <div className="product__footer">
                <span className="product__price price-tag__usd">
                  {formatPrice(product.price)}
                </span>
                {rate && (
                  <span className="product__price-bs price-tag__bs">
                    ≈ {formatBs(toBs(product.price))}
                  </span>
                )}
              </div>
            </div>
          </article>
        )
      })}
    </div>
  )
}
