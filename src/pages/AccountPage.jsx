import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import Header from '../components/Header'
import CartDrawer from '../components/CartDrawer'
import { useAuth } from '../store/AuthContext'
import { useShop } from '../store/ShopContext'
import { useBrand } from '../store/BrandContext'
import { misPedidos } from '../api/tienda'
import { ORDER_STATUS, getPaymentMethod } from '../data/commerce'
import { formatDate, formatPrice } from '../utils/format'
import { cleanText, isValidPhone, osmLink } from '../utils/security'

export default function AccountPage() {
  const { user, isLoggedIn, isAdmin, updateProfile } = useAuth()
  const { products, cart, setCartQty, removeFromCart } = useShop()
  const { brandId } = useBrand()
  const [cartOpen, setCartOpen] = useState(false)
  const [toast, setToast] = useState('')
  const [saving, setSaving] = useState(false)
  const [myOrders, setMyOrders] = useState([])
  const [ordersError, setOrdersError] = useState('')
  const [form, setForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    address: user?.address || '',
    cedula: user?.cedula || '',
    password: '',
    currentPassword: '',
  })

  useEffect(() => {
    if (!isLoggedIn || isAdmin) return undefined
    let cancelled = false
    setOrdersError('')
    misPedidos(brandId)
      .then((data) => {
        if (!cancelled) setMyOrders(data.orders || [])
      })
      .catch((err) => {
        if (!cancelled) setOrdersError(err.message)
      })
    return () => {
      cancelled = true
    }
  }, [brandId, isLoggedIn, isAdmin])

  const cartCount = cart.reduce((s, i) => s + i.qty, 0)

  const lines = useMemo(
    () =>
      cart
        .map((item) => {
          const product = products.find((p) => p.id === item.id)
          if (!product) return null
          return { ...item, product }
        })
        .filter(Boolean),
    [cart, products],
  )

  if (!isLoggedIn) {
    return <Navigate to="/login" replace state={{ from: '/cuenta' }} />
  }

  if (isAdmin) {
    return <Navigate to="/admin" replace />
  }

  function onChange(e) {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  async function saveProfile(e) {
    e.preventDefault()
    const data = {
      name: cleanText(form.name, 80),
      cedula: cleanText(form.cedula, 20),
      phone: cleanText(form.phone, 25),
      address: cleanText(form.address, 300),
      password: form.password,
      currentPassword: form.currentPassword,
    }
    if (!data.name) {
      setToast('El nombre es obligatorio')
      return
    }
    if (data.phone && !isValidPhone(data.phone)) {
      setToast('El teléfono no es válido')
      return
    }
    if (data.password && data.password.length < 8) {
      setToast('La contraseña debe tener al menos 8 caracteres')
      return
    }
    if (data.password && !data.currentPassword) {
      setToast('Escribe tu contraseña actual para cambiarla')
      return
    }
    setSaving(true)
    const result = await updateProfile(data)
    setSaving(false)
    if (!result.ok) {
      setToast(result.error)
      return
    }
    setForm((prev) => ({ ...prev, password: '', currentPassword: '' }))
    setToast('Perfil actualizado')
    window.setTimeout(() => setToast(''), 2200)
  }

  return (
    <>
      <Header cartCount={cartCount} onOpenCart={() => setCartOpen(true)} />
      <main className="account-page">
        <div className="account-wrap">
          <div>
            <p className="section__eyebrow">Mi cuenta</p>
            <h1 className="account-title">Hola, {user.name}</h1>
            <p className="account-lead">
              Edita tus datos, revisa tu bolsa y el historial de compras.
            </p>
          </div>

          <div className="account-grid">
            <section className="admin-panel">
              <h2 className="admin-panel__title">Mis datos</h2>
              <p className="admin-panel__hint">
                Estos datos se usan en el checkout y el delivery.
              </p>
              <form onSubmit={saveProfile}>
                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="name">Nombre</label>
                    <input
                      id="name"
                      name="name"
                      value={form.name}
                      onChange={onChange}
                      maxLength={80}
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="cedula">Cédula</label>
                    <input
                      id="cedula"
                      name="cedula"
                      value={form.cedula}
                      onChange={onChange}
                      placeholder="V-…"
                      maxLength={20}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="phone">Teléfono</label>
                    <input
                      id="phone"
                      name="phone"
                      value={form.phone}
                      onChange={onChange}
                      maxLength={25}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="password">Nueva contraseña</label>
                    <input
                      id="password"
                      name="password"
                      type="password"
                      autoComplete="new-password"
                      value={form.password}
                      onChange={onChange}
                      placeholder="Dejar vacío para no cambiar"
                      maxLength={128}
                    />
                  </div>
                  {form.password && (
                    <div className="field">
                      <label htmlFor="currentPassword">Contraseña actual</label>
                      <input
                        id="currentPassword"
                        name="currentPassword"
                        type="password"
                        autoComplete="current-password"
                        value={form.currentPassword}
                        onChange={onChange}
                        maxLength={128}
                      />
                    </div>
                  )}
                  <div className="field field--full">
                    <label htmlFor="address">Dirección</label>
                    <textarea
                      id="address"
                      name="address"
                      value={form.address}
                      onChange={onChange}
                      maxLength={300}
                    />
                  </div>
                </div>
                <div className="form-actions">
                  <button type="submit" className="btn btn--signal" disabled={saving}>
                    {saving ? 'Guardando…' : 'Guardar cambios'}
                  </button>
                </div>
              </form>
            </section>

            <section className="admin-panel" id="bolsa">
              <h2 className="admin-panel__title">Lista de compra</h2>
              <p className="admin-panel__hint">
                {lines.length
                  ? `${lines.length} producto(s) en la bolsa`
                  : 'Aún no hay nada en la bolsa'}
              </p>
              {!lines.length ? (
                <Link className="btn btn--ghost" to="/#catalogo">
                  Ir al catálogo
                </Link>
              ) : (
                <>
                  <ul className="checkout-lines">
                    {lines.map((line) => (
                      <li key={line.id}>
                        <img src={line.product.image} alt="" />
                        <div>
                          <strong>{line.product.name}</strong>
                          <p>{formatPrice(line.product.price)}</p>
                          <div className="qty">
                            <button
                              type="button"
                              onClick={() => setCartQty(line.id, line.qty - 1)}
                            >
                              −
                            </button>
                            <span>{line.qty}</span>
                            <button
                              type="button"
                              onClick={() => setCartQty(line.id, line.qty + 1)}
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
                  <div className="form-actions">
                    <Link className="btn btn--signal" to="/checkout">
                      Ir a pagar
                    </Link>
                  </div>
                </>
              )}
            </section>

            <section className="admin-panel account-history">
              <h2 className="admin-panel__title">Historial de compras</h2>
              <p className="admin-panel__hint">
                Estado del pago y zona de envío si aplica.
              </p>
              {ordersError ? (
                <p className="login-error">{ordersError}</p>
              ) : !myOrders.length ? (
                <p className="cart-empty" style={{ margin: 0 }}>
                  Todavía no tienes compras.
                </p>
              ) : (
                <ul className="order-list">
                  {myOrders.map((order) => (
                    <li key={order.id} className="order-card">
                      <div className="order-card__head">
                        <div>
                          <strong>{order.id}</strong>
                          <p>{formatDate(order.createdAt)}</p>
                        </div>
                        <span className={`status-pill status-pill--${order.status}`}>
                          {ORDER_STATUS[order.status] || order.status}
                        </span>
                      </div>
                      <ul className="order-items">
                        {order.items.map((item) => (
                          <li key={`${order.id}-${item.id}`}>
                            {item.qty}× {item.name}
                          </li>
                        ))}
                      </ul>
                      <div className="order-meta">
                        <p>
                          <strong>Total:</strong> {formatPrice(order.total)}
                        </p>
                        <p>
                          <strong>
                            {order.payment.methodLabel ||
                              getPaymentMethod(order.payment.method).label}
                            :
                          </strong>{' '}
                          ref. {order.payment.reference}
                        </p>
                        {order.delivery?.enabled ? (
                          <>
                            <p>
                              <strong>Delivery:</strong> {order.delivery.zoneName} ·{' '}
                              {order.delivery.address}
                            </p>
                            {osmLink(order.delivery.lat, order.delivery.lng) && (
                              <p>
                                <a
                                  href={osmLink(order.delivery.lat, order.delivery.lng)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  Ver en el mapa
                                </a>
                              </p>
                            )}
                          </>
                        ) : (
                          <p>
                            <strong>Retiro en tienda:</strong>{' '}
                            {order.delivery?.pickup
                              ? `${order.delivery.pickup.name} · ${order.delivery.pickup.address}`
                              : 'sin delivery'}
                          </p>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      </main>

      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
      <div className={`toast${toast ? ' is-visible' : ''}`} role="status">
        {toast}
      </div>
    </>
  )
}
