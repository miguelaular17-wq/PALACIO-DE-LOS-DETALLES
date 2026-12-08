import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useShop } from '../store/ShopContext'
import { useAuth } from '../store/AuthContext'
import { useBrand } from '../store/BrandContext'
import BrandSwitcher from '../components/BrandSwitcher'
import OrderStock from '../components/OrderStock'
import AdminCategories from '../components/AdminCategories'
import AdminStockBadge from '../components/AdminStockBadge'
import {
  adminPedidos,
  adminPostulaciones,
  borrarPostulacion,
  cambiarEstadoPedido,
  cambiarEstadoPostulacion,
  cvUrl,
} from '../api/tienda'
import { ORDER_STATUS, PAYMENT_METHODS, getPaymentMethod } from '../data/commerce'
import { APPLICATION_STATUS } from '../data/jobs'
import { formatBs, formatDate, formatPrice } from '../utils/format'
import {
  cleanText,
  detectFileType,
  isSafeImageUrl,
  osmLink,
  readFileAsSafeDataUrl,
} from '../utils/security'

const MAX_IMAGE_MB = 3

const TABS = [
  { id: 'pedidos', label: 'Pedidos' },
  { id: 'postulaciones', label: 'Únete' },
  { id: 'categorias', label: 'Categorías' },
  { id: 'etiquetas', label: 'Etiquetas' },
  { id: 'banner', label: 'Banner' },
  { id: 'pago', label: 'Métodos de pago' },
]

export default function AdminPage() {
  const { banner, paymentAccounts, setBanner, setPaymentAccount } = useShop()
  const { logout, user } = useAuth()
  const { brand, brandId } = useBrand()
  const navigate = useNavigate()

  const [tab, setTab] = useState('pedidos')
  const [orders, setOrders] = useState([])
  const [applications, setApplications] = useState([])
  const [loadError, setLoadError] = useState('')
  const [slides, setSlides] = useState(banner.slides)
  const [payForms, setPayForms] = useState(paymentAccounts)
  const [savingBanner, setSavingBanner] = useState(false)
  const [toast, setToast] = useState('')

  const pendingCount = useMemo(
    () => orders.filter((o) => o.status === 'pending').length,
    [orders],
  )
  const newAppsCount = useMemo(
    () => applications.filter((a) => a.status === 'nueva').length,
    [applications],
  )

  const showToast = useCallback((msg) => setToast(msg), [])

  const loadData = useCallback(async () => {
    setLoadError('')
    try {
      const [o, a] = await Promise.all([adminPedidos(brandId), adminPostulaciones(brandId)])
      setOrders(o.orders || [])
      setApplications(a.applications || [])
    } catch (err) {
      setLoadError(err.message || 'No se pudieron cargar los datos')
    }
  }, [brandId])

  useEffect(() => {
    loadData()
  }, [loadData])

  useEffect(() => {
    setSlides(banner.slides)
  }, [banner])

  useEffect(() => {
    setPayForms(paymentAccounts)
  }, [paymentAccounts])

  useEffect(() => {
    if (!toast) return undefined
    const id = setTimeout(() => setToast(''), 2500)
    return () => clearTimeout(id)
  }, [toast])

  /* —— Pedidos —— */

  async function setOrderStatus(id, estado, message) {
    try {
      const data = await cambiarEstadoPedido(id, estado)
      setOrders((prev) => prev.map((o) => (o.id === id ? data.order : o)))
      showToast(message)
    } catch (err) {
      showToast(err.message)
    }
  }

  /* —— Postulaciones —— */

  async function setAppStatus(id, estado) {
    try {
      await cambiarEstadoPostulacion(id, estado)
      setApplications((prev) => prev.map((a) => (a.id === id ? { ...a, status: estado } : a)))
    } catch (err) {
      showToast(err.message)
    }
  }

  async function removeApp(id) {
    if (!confirm('¿Eliminar esta postulación?')) return
    try {
      await borrarPostulacion(id)
      setApplications((prev) => prev.filter((a) => a.id !== id))
    } catch (err) {
      showToast(err.message)
    }
  }

  /* —— Banner —— */

  async function readImageFile(e) {
    const file = e.target.files?.[0]
    if (!file) return null
    if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
      showToast(`La imagen no puede superar ${MAX_IMAGE_MB} MB`)
      e.target.value = ''
      return null
    }
    const type = await detectFileType(file)
    if (!type || !type.startsWith('image/')) {
      showToast('Solo se permiten imágenes JPG, PNG o WEBP')
      e.target.value = ''
      return null
    }
    return readFileAsSafeDataUrl(file, type)
  }

  function onSlideChange(id, field, value) {
    setSlides((prev) => prev.map((s) => (s.id === id ? { ...s, [field]: value } : s)))
  }

  async function onSlideFile(id, e) {
    const dataUrl = await readImageFile(e)
    if (dataUrl) onSlideChange(id, 'image', dataUrl)
  }

  function addSlide() {
    setSlides((prev) => [
      ...prev,
      {
        id: `b${Date.now()}`,
        image: '',
        title: 'Nuevo slide',
        subtitle: 'Escribe un texto corto.',
      },
    ])
  }

  function removeSlide(id) {
    setSlides((prev) => prev.filter((s) => s.id !== id))
  }

  async function saveBanner(e) {
    e.preventDefault()
    const withImage = slides.filter((s) => String(s.image || '').trim())
    if (withImage.some((s) => !isSafeImageUrl(s.image))) {
      showToast('Hay imágenes con URL no válida (usa http(s) o JPG/PNG/WEBP)')
      return
    }
    const cleaned = withImage.map((s) => ({
      ...s,
      image: s.image.trim(),
      title: cleanText(s.title, 120),
      subtitle: cleanText(s.subtitle, 200),
    }))
    if (!cleaned.length) {
      showToast('Necesitas al menos una imagen de banner')
      return
    }
    setSavingBanner(true)
    try {
      await setBanner({ slides: cleaned })
      showToast('Banner guardado')
    } catch (err) {
      showToast(err.message)
    } finally {
      setSavingBanner(false)
    }
  }

  /* —— Pagos —— */

  function onPayField(methodId, key, value) {
    setPayForms((prev) => ({
      ...prev,
      [methodId]: { ...prev[methodId], [key]: value },
    }))
  }

  async function savePago(e, m) {
    e.preventDefault()
    try {
      await setPaymentAccount(m.id, { ...payForms[m.id] })
      showToast(`Datos de ${m.label} guardados`)
    } catch (err) {
      showToast(err.message)
    }
  }

  return (
    <div className="admin">
      <header className="admin-bar">
        <div className="admin-bar__brand">
          <img
            src={brand.logo}
            alt=""
            className={brand.logoWide ? 'admin-bar__logo--wide' : 'admin-bar__logo'}
          />
          {brand.name} · Admin
        </div>
        <BrandSwitcher compact />
        <div className="admin-bar__actions">
          <span className="admin-bar__user">{user?.name}</span>
          <Link to="/" className="btn btn--ghost btn--sm">
            Ver tienda
          </Link>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={async () => {
              await logout()
              navigate('/login')
            }}
          >
            Salir
          </button>
        </div>
      </header>

      <div className="admin-wrap">
        <nav className="admin-tabs" aria-label="Secciones admin">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`admin-tab${tab === t.id ? ' is-active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
              {t.id === 'pedidos' && pendingCount > 0 && (
                <span className="admin-tab__badge">{pendingCount}</span>
              )}
              {t.id === 'postulaciones' && newAppsCount > 0 && (
                <span className="admin-tab__badge">{newAppsCount}</span>
              )}
            </button>
          ))}
          <button type="button" className="admin-tab" onClick={loadData}>
            ↻ Actualizar
          </button>
        </nav>

        {loadError && <p className="login-error">{loadError}</p>}

        {tab === 'postulaciones' && (
          <section className="admin-panel">
            <h1 className="admin-panel__title">Postulaciones ({applications.length})</h1>
            <p className="admin-panel__hint">
              Candidatos de “Únete a nosotros”. Puedes ver o descargar el CV.
            </p>
            {!applications.length ? (
              <p className="cart-empty" style={{ margin: 0 }}>
                Aún no hay postulaciones.
              </p>
            ) : (
              <ul className="order-list">
                {applications.map((app) => {
                  const isImage = app.cv?.type?.startsWith('image/')
                  return (
                    <li key={app.id} className="order-card order-card--admin">
                      <div className="order-card__head">
                        <div>
                          <strong>{app.name}</strong>
                          <p>{formatDate(app.createdAt)}</p>
                        </div>
                        <span
                          className={`status-pill status-pill--${app.status === 'nueva' ? 'pending' : app.status === 'descartada' ? 'rejected' : 'verified'}`}
                        >
                          {APPLICATION_STATUS[app.status] || app.status}
                        </span>
                      </div>

                      <div className="order-admin-grid">
                        <div>
                          <h3>Contacto</h3>
                          <p>{app.email}</p>
                          <p>{app.phone}</p>
                          {app.city && <p>{app.city}</p>}
                        </div>
                        <div>
                          <h3>Interés</h3>
                          <p>{app.position}</p>
                          {app.experience && <p>{app.experience}</p>}
                        </div>
                        <div>
                          <h3>Currículum</h3>
                          <p>
                            {app.cv.name} · {Math.round(app.cv.size / 1024)} KB
                          </p>
                          <div className="row-actions">
                            <a className="btn btn--ghost btn--sm" href={cvUrl(app.id)}>
                              Descargar
                            </a>
                            {isImage && (
                              <a
                                className="btn btn--ghost btn--sm"
                                href={cvUrl(app.id, true)}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                Ver imagen
                              </a>
                            )}
                          </div>
                          {isImage && (
                            <img
                              className="cv-admin-thumb"
                              src={cvUrl(app.id, true)}
                              alt={`CV de ${app.name}`}
                            />
                          )}
                        </div>
                      </div>

                      {app.message && <p className="order-note">Mensaje: {app.message}</p>}

                      <div className="row-actions" style={{ marginTop: '0.85rem' }}>
                        <button
                          type="button"
                          className="btn btn--signal btn--sm"
                          onClick={() => setAppStatus(app.id, 'revisada')}
                        >
                          Marcar revisada
                        </button>
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          onClick={() => setAppStatus(app.id, 'contacto')}
                        >
                          En contacto
                        </button>
                        <button
                          type="button"
                          className="btn btn--danger btn--sm"
                          onClick={() => setAppStatus(app.id, 'descartada')}
                        >
                          Descartar
                        </button>
                        <button
                          type="button"
                          className="btn btn--danger btn--sm"
                          onClick={() => removeApp(app.id)}
                        >
                          Borrar
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        )}

        {tab === 'pedidos' && (
          <section className="admin-panel">
            <h1 className="admin-panel__title">Pedidos ({orders.length})</h1>
            <p className="admin-panel__hint">
              Verifica el pago, revisa la entrega y en qué sede está cada producto.
            </p>
            {!orders.length ? (
              <p className="cart-empty" style={{ margin: 0 }}>
                Aún no hay compras.
              </p>
            ) : (
              <ul className="order-list">
                {orders.map((order) => (
                  <li key={order.id} className="order-card order-card--admin">
                    <div className="order-card__head">
                      <div>
                        <strong>{order.id}</strong>
                        <p>{formatDate(order.createdAt)}</p>
                      </div>
                      <span className={`status-pill status-pill--${order.status}`}>
                        {ORDER_STATUS[order.status] || order.status}
                      </span>
                    </div>

                    <div className="order-admin-grid">
                      <div>
                        <h3>Cliente</h3>
                        <p>{order.customer.name}</p>
                        <p>{order.customer.email}</p>
                        <p>{order.customer.phone}</p>
                        {order.customer.cedula && <p>{order.customer.cedula}</p>}
                      </div>
                      <div>
                        <h3>
                          {order.payment.methodLabel ||
                            getPaymentMethod(order.payment.method).label}
                          {order.payment.currency === 'USD' ? ' · USD' : ' · Bs'}
                        </h3>
                        <p>
                          <strong>Ref:</strong> {order.payment.reference}
                        </p>
                        <p>
                          <strong>{order.payment.payerLabel || 'Pagador'}:</strong>{' '}
                          {order.payment.payer}
                        </p>
                        <p>
                          <strong>Monto:</strong>{' '}
                          {order.payment.amountBs != null
                            ? `${formatBs(order.payment.amountBs)} (${formatPrice(order.payment.amount)})`
                            : formatPrice(order.payment.amount)}
                        </p>
                        {order.payment.discount > 0 && (
                          <p>
                            <strong>Descuento divisas:</strong> −
                            {formatPrice(order.payment.discount)}
                          </p>
                        )}
                      </div>
                      <div>
                        <h3>Entrega</h3>
                        {order.delivery?.enabled ? (
                          <>
                            <p>
                              <strong>Zona:</strong> {order.delivery.zoneName}
                            </p>
                            <p>
                              <strong>Costo:</strong> {formatPrice(order.delivery.fee)} ·{' '}
                              {order.delivery.eta}
                            </p>
                            <p>
                              <strong>Dirección:</strong> {order.delivery.address}
                            </p>
                            <p>
                              <strong>Tel:</strong> {order.delivery.phone}
                            </p>
                            {osmLink(order.delivery.lat, order.delivery.lng) && (
                              <p>
                                <strong>Mapa:</strong>{' '}
                                <a
                                  href={osmLink(order.delivery.lat, order.delivery.lng)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  Ver pin ({Number(order.delivery.lat).toFixed(5)},{' '}
                                  {Number(order.delivery.lng).toFixed(5)})
                                </a>
                              </p>
                            )}
                          </>
                        ) : (
                          <>
                            <p>
                              <strong>Retiro en tienda</strong>
                            </p>
                            {order.delivery?.pickup ? (
                              <>
                                <p>{order.delivery.pickup.name}</p>
                                <p>{order.delivery.pickup.address}</p>
                              </>
                            ) : (
                              <p>Tienda no indicada</p>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    <OrderStock order={order} />

                    {order.customerNote && (
                      <p className="order-note">Nota del cliente: {order.customerNote}</p>
                    )}

                    <div className="row-actions" style={{ marginTop: '0.85rem' }}>
                      <button
                        type="button"
                        className="btn btn--signal btn--sm"
                        disabled={order.status === 'verified'}
                        onClick={() => setOrderStatus(order.id, 'verified', 'Pago verificado')}
                      >
                        Verificar pago
                      </button>
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() =>
                          setOrderStatus(order.id, 'delivered', 'Marcado como entregado')
                        }
                      >
                        Entregado / listo
                      </button>
                      <button
                        type="button"
                        className="btn btn--danger btn--sm"
                        onClick={() => setOrderStatus(order.id, 'rejected', 'Pago rechazado')}
                      >
                        Rechazar pago
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {tab === 'categorias' && (
          <AdminCategories
            key={brandId}
            brandId={brandId}
            brandName={brand.name}
            onToast={showToast}
          />
        )}

        {tab === 'etiquetas' && (
          <AdminStockBadge key={brandId} brandName={brand.name} onToast={showToast} />
        )}

        {tab === 'banner' && (
          <section className="admin-panel">
            <h2 className="admin-panel__title">Banner de {brand.name}</h2>
            <p className="admin-panel__hint">Imágenes a pantalla completa en el hero.</p>

            <form onSubmit={saveBanner}>
              <div className="banner-list">
                {slides.map((slide, i) => (
                  <div key={slide.id} className="banner-card">
                    <div>
                      {slide.image && isSafeImageUrl(slide.image) ? (
                        <img src={slide.image} alt={`Slide ${i + 1}`} />
                      ) : (
                        <div
                          style={{
                            height: 90,
                            background: 'var(--paper-deep)',
                            display: 'grid',
                            placeItems: 'center',
                            fontSize: '0.85rem',
                            color: 'var(--ink-soft)',
                          }}
                        >
                          Sin imagen
                        </div>
                      )}
                    </div>
                    <div className="form-grid" style={{ gap: '0.65rem' }}>
                      <div className="field field--full">
                        <label>Título</label>
                        <input
                          value={slide.title}
                          maxLength={120}
                          onChange={(e) => onSlideChange(slide.id, 'title', e.target.value)}
                        />
                      </div>
                      <div className="field field--full">
                        <label>Subtítulo</label>
                        <input
                          value={slide.subtitle}
                          maxLength={200}
                          onChange={(e) => onSlideChange(slide.id, 'subtitle', e.target.value)}
                        />
                      </div>
                      <div className="field field--full">
                        <label>URL imagen</label>
                        <input
                          value={slide.image.startsWith('data:') ? '(imagen subida)' : slide.image}
                          readOnly={slide.image.startsWith('data:')}
                          onChange={(e) => onSlideChange(slide.id, 'image', e.target.value)}
                        />
                      </div>
                      <div className="file-row">
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={(e) => onSlideFile(slide.id, e)}
                        />
                        <button
                          type="button"
                          className="btn btn--danger btn--sm"
                          onClick={() => removeSlide(slide.id)}
                          disabled={slides.length <= 1}
                        >
                          Quitar slide
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="form-actions">
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={addSlide}
                  disabled={slides.length >= 8}
                >
                  + Añadir slide
                </button>
                <button type="submit" className="btn btn--signal" disabled={savingBanner}>
                  {savingBanner ? 'Guardando…' : 'Guardar banner'}
                </button>
              </div>
            </form>
          </section>
        )}

        {tab === 'pago' &&
          PAYMENT_METHODS.map((m) => {
            const data = payForms[m.id] || {}
            return (
              <section key={m.id} className="admin-panel">
                <h2 className="admin-panel__title">
                  {m.label}{' '}
                  <span className="pay-badge pay-badge--muted">
                    {m.currency === 'USD' ? 'Divisas · −25%' : 'Bolívares · BCV'}
                  </span>
                </h2>
                <p className="admin-panel__hint">
                  Estos datos se muestran al cliente cuando elige {m.label}.
                </p>
                <form onSubmit={(e) => savePago(e, m)}>
                  <div className="form-grid">
                    {m.fields.map((f) => (
                      <div className="field" key={f.key}>
                        <label htmlFor={`${m.id}-${f.key}`}>{f.label}</label>
                        <input
                          id={`${m.id}-${f.key}`}
                          value={data[f.key] || ''}
                          maxLength={160}
                          onChange={(e) => onPayField(m.id, f.key, e.target.value)}
                        />
                      </div>
                    ))}
                    <div className="field field--full">
                      <label htmlFor={`${m.id}-nota`}>Nota para el cliente</label>
                      <input
                        id={`${m.id}-nota`}
                        value={data.nota || ''}
                        maxLength={300}
                        onChange={(e) => onPayField(m.id, 'nota', e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="form-actions">
                    <button type="submit" className="btn btn--signal">
                      Guardar {m.label}
                    </button>
                  </div>
                </form>
              </section>
            )
          })}
      </div>

      <div className={`toast${toast ? ' is-visible' : ''}`} role="status">
        {toast}
      </div>
    </div>
  )
}
