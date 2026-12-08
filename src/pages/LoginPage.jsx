import { useEffect, useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../store/AuthContext'
import { useBrand } from '../store/BrandContext'
import { cleanText, isValidEmail, isValidPhone } from '../utils/security'

export default function LoginPage() {
  const { login, register, isLoggedIn, user } = useAuth()
  const { brand } = useBrand()
  const navigate = useNavigate()
  const location = useLocation()
  const [mode, setMode] = useState('login')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [password2, setPassword2] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const from = location.state?.from || '/'
  const isRegister = mode === 'register'

  useEffect(() => {
    if (!isLoggedIn) return
    const dest = user.role === 'admin' ? '/admin' : from === '/login' ? '/' : from
    navigate(dest, { replace: true })
  }, [isLoggedIn, user, from, navigate])

  function switchMode(next) {
    setMode(next)
    setError('')
    setPassword('')
    setPassword2('')
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    if (!isValidEmail(email)) {
      setError('El correo no es válido')
      return
    }

    if (isRegister) {
      if (cleanText(name, 80).length < 2) {
        setError('Escribe tu nombre')
        return
      }
      if (phone && !isValidPhone(phone)) {
        setError('El teléfono no es válido')
        return
      }
      if (password.length < 8) {
        setError('La contraseña debe tener al menos 8 caracteres')
        return
      }
      if (password !== password2) {
        setError('Las contraseñas no coinciden')
        return
      }
    }

    setBusy(true)
    const result = isRegister
      ? await register({ name: cleanText(name, 80), email, phone: cleanText(phone, 25), password })
      : await login({ email, password })
    setBusy(false)

    if (!result.ok) {
      setError(result.error)
      return
    }
    if (result.user.role === 'admin') navigate('/admin', { replace: true })
    else navigate(from === '/admin' ? '/' : from || '/', { replace: true })
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <Link to="/" className="login-brand" aria-label={brand.name}>
          {brand.logoWide ? (
            <img src={brand.logo} alt={brand.name} className="login-brand__wide" />
          ) : (
            <>
              <img src={brand.logo} alt="" />
              <div className="brand__text">
                <span className="brand__top">El Palacio de los</span>
                <span className="brand__main">Detalles</span>
              </div>
            </>
          )}
        </Link>

        <h1>{isRegister ? 'Crear cuenta' : 'Entrar'}</h1>
        <p className="login-lead">
          {isRegister
            ? 'Crea tu cuenta para comprar, ver tus pedidos y comentar productos.'
            : 'Entra con tu correo y contraseña.'}
        </p>

        <div className="login-roles">
          <button
            type="button"
            className={`login-role${!isRegister ? ' is-active' : ''}`}
            onClick={() => switchMode('login')}
          >
            Entrar
          </button>
          <button
            type="button"
            className={`login-role${isRegister ? ' is-active' : ''}`}
            onClick={() => switchMode('register')}
          >
            Crear cuenta
          </button>
        </div>

        <form className="login-form" onSubmit={handleSubmit}>
          {isRegister && (
            <>
              <div className="field">
                <label htmlFor="name">Nombre</label>
                <input
                  id="name"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={80}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="phone">Teléfono (opcional)</label>
                <input
                  id="phone"
                  autoComplete="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0414-…"
                  maxLength={25}
                />
              </div>
            </>
          )}
          <div className="field">
            <label htmlFor="email">Correo</label>
            <input
              id="email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@correo.com"
              maxLength={120}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="password">Contraseña</label>
            <input
              id="password"
              type="password"
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={isRegister ? 'Mínimo 8 caracteres' : '••••••••'}
              maxLength={128}
              required
            />
          </div>
          {isRegister && (
            <div className="field">
              <label htmlFor="password2">Repite la contraseña</label>
              <input
                id="password2"
                type="password"
                autoComplete="new-password"
                value={password2}
                onChange={(e) => setPassword2(e.target.value)}
                maxLength={128}
                required
              />
            </div>
          )}

          {error && <p className="login-error">{error}</p>}

          <button type="submit" className="btn btn--signal btn--block" disabled={busy}>
            {busy ? 'Un momento…' : isRegister ? 'Crear cuenta' : 'Iniciar sesión'}
          </button>
        </form>

        {import.meta.env.DEV && !isRegister && (
          <div className="login-hint">
            <p>
              <strong>Cliente de prueba:</strong> cliente@palacio.com / cliente123
            </p>
          </div>
        )}

        <Link to="/" className="login-back">
          ← Volver a la tienda
        </Link>
      </div>
    </div>
  )
}
