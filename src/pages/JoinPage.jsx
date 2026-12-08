import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Header from '../components/Header'
import CartDrawer from '../components/CartDrawer'
import { useShop } from '../store/ShopContext'
import { useBrand } from '../store/BrandContext'
import { enviarPostulacion } from '../api/tienda'
import { POSITIONS } from '../data/jobs'
import {
  cleanText,
  detectFileType,
  isSafeCvDataUrl,
  isValidEmail,
  isValidPhone,
  readFileAsSafeDataUrl,
} from '../utils/security'

const MAX_FILE_MB = 3

const emptyForm = {
  name: '',
  email: '',
  phone: '',
  city: '',
  position: POSITIONS[0],
  experience: '',
  message: '',
}

export default function JoinPage() {
  const { cart } = useShop()
  const { brand, brandId } = useBrand()
  const [cartOpen, setCartOpen] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [cv, setCv] = useState(null)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState(false)

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.qty, 0),
    [cart],
  )

  function onChange(e) {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  async function onFile(e) {
    const file = e.target.files?.[0]
    if (!file) return

    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      setError(`El archivo no puede superar ${MAX_FILE_MB} MB`)
      e.target.value = ''
      return
    }

    const realType = await detectFileType(file)
    if (!realType) {
      setError('El currículum debe ser PDF o imagen (JPG, PNG, WEBP)')
      e.target.value = ''
      return
    }

    setError('')
    const dataUrl = await readFileAsSafeDataUrl(file, realType)
    setCv({
      name: cleanText(file.name, 120),
      type: realType,
      size: file.size,
      dataUrl,
    })
  }

  async function submit(e) {
    e.preventDefault()
    if (sending) return
    setError('')

    const data = {
      name: cleanText(form.name, 80),
      email: cleanText(form.email, 120),
      phone: cleanText(form.phone, 25),
      city: cleanText(form.city, 60),
      experience: cleanText(form.experience, 120),
      message: cleanText(form.message, 1500),
    }

    if (!data.name || !data.email || !data.phone) {
      setError('Nombre, correo y teléfono son obligatorios')
      return
    }
    if (!isValidEmail(data.email)) {
      setError('El correo no es válido')
      return
    }
    if (!isValidPhone(data.phone)) {
      setError('El teléfono no es válido')
      return
    }
    if (!POSITIONS.includes(form.position)) {
      setError('Elige un área de interés de la lista')
      return
    }
    if (!cv?.dataUrl || !isSafeCvDataUrl(cv.dataUrl)) {
      setError('Adjunta tu currículum en PDF o imagen')
      return
    }

    setSending(true)
    try {
      await enviarPostulacion({
        tienda: brandId,
        ...data,
        position: form.position,
        cv: { name: cv.name, dataUrl: cv.dataUrl },
      })
      setForm(emptyForm)
      setCv(null)
      setDone(true)
    } catch (err) {
      setError(err.message || 'No se pudo enviar la postulación')
    } finally {
      setSending(false)
    }
  }

  return (
    <>
      <Header cartCount={cartCount} onOpenCart={() => setCartOpen(true)} />

      <main className="join-page">
        <header className="join-hero">
          <div className="join-hero__inner">
            <p className="section__eyebrow">Trabaja con nosotros</p>
            <h1>Únete a nosotros</h1>
            <p>
              Si te gusta el detalle, el trato cercano y el ritmo de tienda,
              déjanos tus datos y tu currículum. Te leemos.
            </p>
          </div>
        </header>

        <div className="join-wrap">
          {done ? (
            <section className="admin-panel success-panel">
              <p className="section__eyebrow">Listo</p>
              <h2>Recibimos tu postulación</h2>
              <p>
                Gracias. Revisaremos tu información y tu currículum. Si hay
                coincidencia, te escribimos.
              </p>
              <div className="form-actions">
                <button
                  type="button"
                  className="btn btn--signal"
                  onClick={() => setDone(false)}
                >
                  Enviar otra
                </button>
                <Link to="/catalogo" className="btn btn--ghost">
                  Ir al catálogo
                </Link>
              </div>
            </section>
          ) : (
            <div className="join-grid">
              <aside className="join-aside">
                <h2>Qué buscamos</h2>
                <ul>
                  <li>Ganas de aprender y atender bien</li>
                  <li>Responsabilidad con horarios y caja</li>
                  <li>Orden en inventario y presentación</li>
                  <li>Buena comunicación con el equipo</li>
                </ul>
                <p className="join-aside__note">
                  Puedes adjuntar el CV en <strong>PDF</strong> o como{' '}
                  <strong>imagen</strong> (máx. {MAX_FILE_MB} MB).
                </p>
              </aside>

              <section className="admin-panel">
                <h2 className="admin-panel__title">Tu postulación</h2>
                <p className="admin-panel__hint">
                  Completa el formulario y sube tu currículum.
                </p>

                <form onSubmit={submit}>
                  <div className="form-grid">
                    <div className="field">
                      <label htmlFor="name">Nombre completo</label>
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
                      <label htmlFor="email">Correo</label>
                      <input
                        id="email"
                        name="email"
                        type="email"
                        value={form.email}
                        onChange={onChange}
                        maxLength={120}
                        required
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="phone">Teléfono</label>
                      <input
                        id="phone"
                        name="phone"
                        value={form.phone}
                        onChange={onChange}
                        placeholder="0414-…"
                        maxLength={25}
                        required
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="city">Ciudad</label>
                      <input
                        id="city"
                        name="city"
                        value={form.city}
                        onChange={onChange}
                        maxLength={60}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="position">Área de interés</label>
                      <select
                        id="position"
                        name="position"
                        value={form.position}
                        onChange={onChange}
                      >
                        {POSITIONS.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label htmlFor="experience">Años de experiencia</label>
                      <input
                        id="experience"
                        name="experience"
                        value={form.experience}
                        onChange={onChange}
                        placeholder="Ej. 2 años en ventas"
                        maxLength={120}
                      />
                    </div>
                    <div className="field field--full">
                      <label htmlFor="message">Mensaje</label>
                      <textarea
                        id="message"
                        name="message"
                        value={form.message}
                        onChange={onChange}
                        placeholder="Cuéntanos por qué quieres unirte…"
                        maxLength={1500}
                      />
                    </div>
                    <div className="field field--full">
                      <label htmlFor="cv">Currículum (PDF o imagen)</label>
                      <input
                        id="cv"
                        type="file"
                        accept="application/pdf,image/png,image/jpeg,image/webp,.pdf,.jpg,.jpeg,.png,.webp"
                        onChange={onFile}
                      />
                      {cv && (
                        <div className="cv-preview">
                          <p>
                            <strong>{cv.name}</strong> ·{' '}
                            {(cv.size / 1024).toFixed(0)} KB
                          </p>
                          {cv.type.startsWith('image/') ? (
                            <img src={cv.dataUrl} alt="Vista previa del CV" />
                          ) : (
                            <p className="cv-preview__pdf">PDF listo para enviar</p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {error && <p className="login-error">{error}</p>}

                  <div className="form-actions">
                    <button type="submit" className="btn btn--signal" disabled={sending}>
                      {sending ? 'Enviando…' : 'Enviar postulación'}
                    </button>
                  </div>
                </form>
              </section>
            </div>
          )}
        </div>
      </main>

      <footer className="site-footer">
        <p>© {new Date().getFullYear()} {brand.name}</p>
        <Link to="/">Inicio</Link>
      </footer>

      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
    </>
  )
}
