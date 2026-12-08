import { useMemo, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import Header from '../components/Header'
import CartDrawer from '../components/CartDrawer'
import MapPicker from '../components/MapPicker'
import { useAuth } from '../store/AuthContext'
import { useShop } from '../store/ShopContext'
import PriceTag from '../components/PriceTag'
import { useRate } from '../store/RateContext'
import { useBrand } from '../store/BrandContext'
import { storesForBrand } from '../data/stores'
import { formatBs, formatPrice } from '../utils/format'
import { cleanText } from '../utils/security'
import {
  DIVISA_DISCOUNT,
  PAYMENT_METHODS,
  getPaymentMethod,
} from '../data/commerce'

const BS_METHODS = PAYMENT_METHODS.filter((m) => m.currency === 'VES')
const USD_METHODS = PAYMENT_METHODS.filter((m) => m.currency === 'USD')

function round2(n) {
  return Math.round(n * 100) / 100
}

export default function CheckoutPage() {
  const { user, isLoggedIn, isAdmin } = useAuth()
  const {
    products,
    cart,
    setCartQty,
    removeFromCart,
    placeOrder,
    paymentAccounts,
    deliveryZones,
  } = useShop()
  const navigate = useNavigate()
  const { rate, toBs, fecha: tasaFecha } = useRate()
  const { brandId } = useBrand()

  const [cartOpen, setCartOpen] = useState(false)
  const [withDelivery, setWithDelivery] = useState(false)
  const [pickupId, setPickupId] = useState('')
  const [zoneId, setZoneId] = useState(deliveryZones[0]?.id || '')
  const [address, setAddress] = useState(user?.address || '')
  const [phone, setPhone] = useState(user?.phone || '')
  const [mapPin, setMapPin] = useState(null)
  const [methodId, setMethodId] = useState(PAYMENT_METHODS[0].id)
  const [reference, setReference] = useState('')
  const [payer, setPayer] = useState(user?.phone || '')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(null)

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

  const subtotal = lines.reduce((sum, l) => sum + l.product.price * l.qty, 0)
  const pickupStores = storesForBrand(brandId)
  const pickupStore =
    pickupStores.length === 1
      ? pickupStores[0]
      : pickupStores.find((s) => s.id === pickupId)
  const zone = deliveryZones.find((z) => z.id === zoneId)
  const deliveryFee = withDelivery ? zone?.fee || 0 : 0
  const method = getPaymentMethod(methodId)
  const account = paymentAccounts[method.id] || {}
  const isDivisa = method.currency === 'USD'
  const grossTotal = subtotal + deliveryFee
  const discount = isDivisa ? round2(grossTotal * DIVISA_DISCOUNT) : 0
  const total = round2(grossTotal - discount)
  const totalBs = !isDivisa && rate ? round2(toBs(total)) : null
  const cartCount = cart.reduce((s, i) => s + i.qty, 0)

  function pickMethod(id) {
    setMethodId(id)
    setReference('')
    setPayer(id === 'pago_movil' ? user?.phone || '' : '')
    setError('')
  }

  if (!isLoggedIn) {
    return <Navigate to="/login" replace state={{ from: '/checkout' }} />
  }

  if (isAdmin) {
    return <Navigate to="/admin" replace />
  }

  async function submitOrder(e) {
    e.preventDefault()
    if (submitting) return
    setError('')

    if (!lines.length) {
      setError('Tu bolsa está vacía')
      return
    }
    if (!reference.trim()) {
      setError(`Indica: ${method.referenceLabel.toLowerCase()}`)
      return
    }
    if (!payer.trim()) {
      setError(`Indica: ${method.payerLabel.toLowerCase()}`)
      return
    }
    if (!withDelivery && !pickupStore) {
      setError('Elige la tienda donde vas a retirar tu compra')
      return
    }
    if (withDelivery) {
      if (!zoneId) {
        setError('Selecciona la zona de envío')
        return
      }
      if (!mapPin?.lat || !mapPin?.lng) {
        setError('Marca el punto de entrega en el mapa')
        return
      }
      if (!address.trim()) {
        setError('Confirma o completa la dirección de entrega')
        return
      }
      if (!phone.trim()) {
        setError('Indica un teléfono de contacto para el delivery')
        return
      }
    }

    // Solo se envía qué se compra y cómo; precios y totales los calcula el servidor.
    const payload = {
      items: lines.map((l) => ({ id: l.product.id, qty: l.qty })),
      entrega: withDelivery
        ? {
            tipo: 'delivery',
            zona: zoneId,
            direccion: cleanText(address, 300),
            telefono: cleanText(phone, 25),
            lat: mapPin.lat,
            lng: mapPin.lng,
            etiquetaMapa: cleanText(mapPin.label, 300),
          }
        : { tipo: 'retiro', tiendaRetiro: pickupStore.id },
      pago: {
        metodo: method.id,
        referencia: cleanText(reference, 60),
        pagador: cleanText(payer, 120),
      },
      nota: cleanText(note, 500),
    }

    setSubmitting(true)
    try {
      const order = await placeOrder(payload)
      setDone({ id: order.id, methodLabel: order.payment?.methodLabel || method.label })
    } catch (err) {
      setError(err.message || 'No se pudo enviar el pedido')
    } finally {
      setSubmitting(false)
    }
  }

  if (done) {
    return (
      <>
        <Header cartCount={0} onOpenCart={() => setCartOpen(true)} />
        <main className="account-page">
          <div className="account-wrap">
            <section className="admin-panel success-panel">
              <p className="section__eyebrow">Pedido enviado</p>
              <h1>Gracias, {user.name}</h1>
              <p>
                Tu compra <strong>{done.id}</strong> quedó pendiente de
                verificación del pago por {done.methodLabel}. El admin la
                revisará pronto.
              </p>
              <div className="form-actions">
                <Link className="btn btn--signal" to="/cuenta">
                  Ver historial
                </Link>
                <Link className="btn btn--ghost" to="/">
                  Seguir comprando
                </Link>
              </div>
            </section>
          </div>
        </main>
      </>
    )
  }

  return (
    <>
      <Header cartCount={cartCount} onOpenCart={() => setCartOpen(true)} />
      <main className="account-page">
        <div className="account-wrap checkout-wrap">
          <div>
            <p className="section__eyebrow">Checkout</p>
            <h1 className="account-title">Pagar compra</h1>
            <p className="account-lead">
              Revisa tu bolsa, elige si quieres delivery y el método de pago.
              Pagando en divisas tienes {DIVISA_DISCOUNT * 100}% de descuento.
            </p>
          </div>

          {!lines.length ? (
            <section className="admin-panel">
              <p>No hay productos en la bolsa.</p>
              <Link className="btn btn--signal" to="/#catalogo">
                Ir al catálogo
              </Link>
            </section>
          ) : (
            <form className="checkout-grid" onSubmit={submitOrder}>
              <section className="admin-panel">
                <h2 className="admin-panel__title">Tu lista</h2>
                <ul className="checkout-lines">
                  {lines.map((line) => (
                    <li key={line.id}>
                      <img src={line.product.image} alt="" />
                      <div>
                        <strong>{line.product.name}</strong>
                        <p>
                          <PriceTag usd={line.product.price} showBs={!isDivisa} /> · ud.
                        </p>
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
                      <div className="checkout-line-side">
                        <PriceTag
                          usd={line.product.price * line.qty}
                          showBs={!isDivisa}
                        />
                        <button
                          type="button"
                          className="cart-item__remove"
                          onClick={() => removeFromCart(line.id)}
                        >
                          Quitar
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="admin-panel">
                <h2 className="admin-panel__title">¿Delivery?</h2>
                <p className="admin-panel__hint">
                  Retira en tienda sin costo o pide delivery a tu zona.
                </p>
                <div className="login-roles">
                  <button
                    type="button"
                    className={`login-role${!withDelivery ? ' is-active' : ''}`}
                    onClick={() => setWithDelivery(false)}
                  >
                    Sin delivery
                  </button>
                  <button
                    type="button"
                    className={`login-role${withDelivery ? ' is-active' : ''}`}
                    onClick={() => setWithDelivery(true)}
                  >
                    Con delivery
                  </button>
                </div>

                {!withDelivery && (
                  <div className="pickup">
                    <p className="pay-group__title">
                      {pickupStores.length === 1
                        ? 'Tienda de retiro'
                        : '¿En qué tienda retiras?'}
                    </p>
                    <div className="pickup-list">
                      {pickupStores.map((s) => {
                        const active = pickupStore?.id === s.id
                        return (
                          <button
                            key={s.id}
                            type="button"
                            className={`pickup-option${active ? ' is-active' : ''}`}
                            aria-pressed={active}
                            onClick={() => setPickupId(s.id)}
                          >
                            <strong>{s.name}</strong>
                            <span>{s.address}</span>
                            <small>{s.city}</small>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}

                {withDelivery && (
                  <div className="form-grid" style={{ marginTop: '1rem' }}>
                    <div className="field field--full">
                      <label htmlFor="zone">Zona de envío</label>
                      <select
                        id="zone"
                        value={zoneId}
                        onChange={(e) => setZoneId(e.target.value)}
                      >
                        {deliveryZones.map((z) => (
                          <option key={z.id} value={z.id}>
                            {z.name} — {formatPrice(z.fee)} · {z.eta}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="field field--full">
                      <label>Ubicación en el mapa</label>
                      <MapPicker
                        value={mapPin}
                        onChange={(pin) => {
                          setMapPin(pin)
                          if (pin.label) setAddress(pin.label)
                        }}
                      />
                    </div>
                    <div className="field field--full">
                      <label htmlFor="address">Dirección</label>
                      <textarea
                        id="address"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="Se completa al marcar el mapa; puedes editarla…"
                      />
                    </div>
                    <div className="field field--full">
                      <label htmlFor="phone">Teléfono de contacto</label>
                      <input
                        id="phone"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="0414-…"
                      />
                    </div>
                  </div>
                )}
              </section>

              <section className="admin-panel pago-box">
                <h2 className="admin-panel__title">Método de pago</h2>
                <p className="admin-panel__hint">
                  Paga en bolívares a tasa BCV o en divisas con{' '}
                  {DIVISA_DISCOUNT * 100}% de descuento.
                </p>

                <div className="pay-group">
                  <p className="pay-group__title">En bolívares · tasa BCV</p>
                  <div className="pay-options">
                    {BS_METHODS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        className={`pay-option${methodId === m.id ? ' is-active' : ''}`}
                        aria-pressed={methodId === m.id}
                        onClick={() => pickMethod(m.id)}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pay-group">
                  <p className="pay-group__title">
                    En divisas (USD)
                    <span className="pay-badge">−{DIVISA_DISCOUNT * 100}%</span>
                  </p>
                  <div className="pay-options">
                    {USD_METHODS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        className={`pay-option${methodId === m.id ? ' is-active' : ''}`}
                        aria-pressed={methodId === m.id}
                        onClick={() => pickMethod(m.id)}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <dl className="pago-datos">
                  {method.fields
                    .filter((f) => account[f.key])
                    .map((f) => (
                      <div key={f.key}>
                        <dt>{f.label}</dt>
                        <dd>{account[f.key]}</dd>
                      </div>
                    ))}
                  <div>
                    <dt>Monto a pagar</dt>
                    <dd className="pago-monto">
                      {isDivisa ? (
                        <>
                          {formatPrice(total)}
                          <span className="pago-monto__sub pago-monto__sub--old">
                            {formatPrice(grossTotal)}
                          </span>
                        </>
                      ) : totalBs != null ? (
                        <>
                          {formatBs(totalBs)}
                          <span className="pago-monto__sub">
                            {formatPrice(total)} a tasa BCV {formatBs(rate)}
                          </span>
                        </>
                      ) : (
                        formatPrice(total)
                      )}
                    </dd>
                  </div>
                </dl>
                {account.nota && <p className="pago-nota">{account.nota}</p>}

                <div className="form-grid" style={{ marginTop: '1rem' }}>
                  <div className="field">
                    <label htmlFor="reference">{method.referenceLabel}</label>
                    <input
                      id="reference"
                      value={reference}
                      onChange={(e) => setReference(e.target.value)}
                      placeholder={method.referencePlaceholder}
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="payer">{method.payerLabel}</label>
                    <input
                      id="payer"
                      value={payer}
                      onChange={(e) => setPayer(e.target.value)}
                      placeholder={method.payerPlaceholder}
                      required
                    />
                  </div>
                  <div className="field field--full">
                    <label htmlFor="note">Nota (opcional)</label>
                    <input
                      id="note"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Algo que debamos saber…"
                    />
                  </div>
                </div>
              </section>

              <section className="admin-panel checkout-summary">
                <h2 className="admin-panel__title">Resumen</h2>
                <p className="rate-chip">
                  Pago: <strong>{method.label}</strong>
                  {!isDivisa && rate && (
                    <span>
                      · Tasa BCV {formatBs(rate)}
                      {tasaFecha &&
                        ` (${new Date(tasaFecha).toLocaleDateString('es-VE')})`}
                    </span>
                  )}
                </p>
                <div className="summary-row">
                  <span>Subtotal</span>
                  <PriceTag usd={subtotal} showBs={!isDivisa} />
                </div>
                <div className="summary-row">
                  <span>Entrega</span>
                  <span>
                    {withDelivery ? (
                      <PriceTag usd={deliveryFee} showBs={!isDivisa} />
                    ) : (
                      pickupStore ? `Retiro en ${pickupStore.name}` : 'Retiro en tienda'
                    )}
                  </span>
                </div>
                {isDivisa && (
                  <div className="summary-row summary-row--discount">
                    <span>Descuento divisas ({DIVISA_DISCOUNT * 100}%)</span>
                    <span>−{formatPrice(discount)}</span>
                  </div>
                )}
                <div className="summary-row summary-row--total">
                  <span>Total</span>
                  <PriceTag usd={total} showBs={!isDivisa} />
                </div>
                {error && <p className="login-error">{error}</p>}
                <button
                  type="submit"
                  className="btn btn--signal btn--block"
                  disabled={submitting}
                >
                  {submitting ? 'Enviando pedido…' : 'Confirmar compra'}
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--block"
                  onClick={() => navigate('/cuenta')}
                >
                  Volver a mi cuenta
                </button>
              </section>
            </form>
          )}
        </div>
      </main>
      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
    </>
  )
}
