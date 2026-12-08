import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../store/AuthContext'
import { useBrand } from '../store/BrandContext'
import BrandSwitcher from './BrandSwitcher'

export default function Header({ cartCount, onOpenCart }) {
  const { user, isLoggedIn, isAdmin, logout } = useAuth()
  const { brand } = useBrand()

  return (
    <>
      <div className="store-bar">
        <p className="store-bar__label">
          Estás en <strong>{brand.name}</strong>
        </p>
        <BrandSwitcher />
      </div>

      <div className="header-stack">
        <header className="site-header">
          <Link to="/" className="brand" aria-label={brand.name}>
            {brand.logoWide ? (
              <img src={brand.logo} alt={brand.name} className="brand__logo--wide" />
            ) : (
              <>
                <img src={brand.logo} alt="" className="brand__logo" />
                <span className="brand__text">
                  <span className="brand__top">El Palacio de los</span>
                  <span className="brand__main">Detalles</span>
                </span>
              </>
            )}
          </Link>

          <nav className="site-nav" aria-label="Principal">
            <ul className="nav-links">
              <li>
                <NavLink to="/catalogo" className={({ isActive }) => (isActive ? 'is-active' : undefined)}>
                  Catálogo
                </NavLink>
              </li>
              <li>
                <a href="/#tiendas">Tiendas</a>
              </li>
              <li>
                <a href="/#marcas">Marcas</a>
              </li>
              <li>
                <a href="/#nosotros">Acerca de nosotros</a>
              </li>
              <li>
                <a href="/#descuentos">Descuentos</a>
              </li>
              <li>
                <NavLink to="/unete" className={({ isActive }) => (isActive ? 'is-active' : undefined)}>
                  Únete
                </NavLink>
              </li>
            </ul>
          </nav>

          <div className="header-actions">
            {isLoggedIn ? (
              <>
                <span className="header-user">
                  {user.name}
                  {isAdmin ? ' · Admin' : ''}
                </span>
                {isAdmin ? (
                  <Link to="/admin" className="btn btn--ghost btn--sm">
                    Panel
                  </Link>
                ) : (
                  <Link to="/cuenta" className="btn btn--ghost btn--sm">
                    Mi cuenta
                  </Link>
                )}
                <button type="button" className="btn btn--ghost btn--sm" onClick={logout}>
                  Salir
                </button>
              </>
            ) : (
              <Link to="/login" className="btn btn--ghost btn--sm">
                Entrar
              </Link>
            )}
            <button type="button" className="cart-btn" onClick={onOpenCart}>
              Bolsa
              {cartCount > 0 && <span className="cart-btn__count">{cartCount}</span>}
            </button>
          </div>
        </header>

        <nav className="nav-mobile" aria-label="Secciones">
          <Link to="/catalogo">Catálogo</Link>
          <a href="/#tiendas">Tiendas</a>
          <a href="/#marcas">Marcas</a>
          <a href="/#nosotros">Nosotros</a>
          <a href="/#descuentos">Descuentos</a>
          <Link to="/unete">Únete</Link>
        </nav>
      </div>
    </>
  )
}
