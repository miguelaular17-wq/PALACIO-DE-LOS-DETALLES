import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../store/AuthContext'
import { useShop } from '../store/ShopContext'
import { useRate } from '../store/RateContext'
import PriceTag from './PriceTag'
import { formatBs, formatPrice } from '../utils/format'

export default function CartDrawer({ open, onClose }) {
  const { products, cart, setCartQty, removeFromCart } = useShop()
  const { isLoggedIn, isAdmin } = useAuth()
  const { rate, toBs } = useRate()
  const navigate = useNavigate()

  const lines = cart
    .map((item) => {
      const product = products.find((p) => p.id === item.id)
      if (!product) return null
      return { ...item, product }
    })
    .filter(Boolean)

  const total = lines.reduce((sum, line) => sum + line.product.price * line.qty, 0)

  function goCheckout() {
    onClose()
    if (!isLoggedIn) {
      navigate('/login', { state: { from: '/checkout' } })
      return
    }
    if (isAdmin) {
      navigate('/admin')
      return
    }
    navigate('/checkout')
  }

  return (
    <>
      <div
        className={`drawer-backdrop${open ? ' is-open' : ''}`}
        onClick={onClose}
        aria-hidden={!open}
      />
      <aside
        className={`drawer${open ? ' is-open' : ''}`}
        aria-hidden={!open}
        aria-label="Bolsa de compra"
      >
        <div className="drawer__head">
          <h2 className="drawer__title">Bolsa</h2>
          <button type="button" className="drawer__close" onClick={onClose} aria-label="Cerrar">
            ×
          </button>
        </div>

        {!lines.length ? (
          <p className="cart-empty">Vacía. Elige un detalle del catálogo.</p>
        ) : (
          <ul className="cart-list">
            {lines.map((line) => (
              <li key={line.id} className="cart-item">
                <img src={line.product.image} alt="" />
                <div>
                  <p className="cart-item__name">{line.product.name}</p>
                  <p className="cart-item__price">
                    <PriceTag usd={line.product.price} /> · ud.
                  </p>
                  <div className="qty">
                    <button
                      type="button"
                      onClick={() => setCartQty(line.id, line.qty - 1)}
                      aria-label="Menos"
                    >
                      −
                    </button>
                    <span>{line.qty}</span>
                    <button
                      type="button"
                      onClick={() => setCartQty(line.id, line.qty + 1)}
                      aria-label="Más"
                    >
                      +
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  className="cart-item__remove"
                  onClick={() => removeFromCart(line.id)}
                >
                  Quitar
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="drawer__foot">
          <div className="drawer__total">
            <span>Total</span>
            <span className="price-tag">
              <span className="price-tag__usd">{formatPrice(total)}</span>
              {rate && (
                <span className="price-tag__bs">≈ {formatBs(toBs(total))} BCV</span>
              )}
            </span>
          </div>
          <button
            type="button"
            className="btn btn--signal btn--block"
            disabled={!lines.length}
            onClick={goCheckout}
          >
            Ir a pagar
          </button>
          {isLoggedIn && !isAdmin && (
            <Link className="btn btn--ghost btn--block" to="/cuenta" onClick={onClose}>
              Mi cuenta
            </Link>
          )}
        </div>
      </aside>
    </>
  )
}
