import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Header from '../components/Header'
import Hero from '../components/Hero'
import CartDrawer from '../components/CartDrawer'
import ProductGrid from '../components/ProductGrid'
import { fetchProductos } from '../api/catalog'
import { useShop } from '../store/ShopContext'
import { useBrand } from '../store/BrandContext'
import { storesForBrand } from '../data/stores'

export default function StorePage() {
  const { banner, cart, addToCart } = useShop()
  const { brand, brandId } = useBrand()
  const [cartOpen, setCartOpen] = useState(false)
  const [pulse, setPulse] = useState(false)
  const [preview, setPreview] = useState([])

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.qty, 0),
    [cart],
  )

  useEffect(() => {
    let cancelled = false
    fetchProductos({ page: 1, limit: 8, q: '', stock: true, tienda: brandId })
      .then((data) => {
        if (!cancelled) setPreview(data.products || [])
      })
      .catch(() => {
        if (!cancelled) setPreview([])
      })
    return () => {
      cancelled = true
    }
  }, [brandId])

  function handleAdd(product) {
    addToCart(product)
    setPulse(true)
    window.setTimeout(() => setPulse(false), 600)
  }

  return (
    <>
      <Header cartCount={cartCount} onOpenCart={() => setCartOpen(true)} />
      <main>
        <Hero banner={banner} />

        <section className="section" id="destacados">
          <div className="section__head">
            <div>
              <p className="section__eyebrow">{brand.preview.eyebrow}</p>
              <h2 className="section__title">{brand.preview.title}</h2>
            </div>
            <p className="section__note">{brand.preview.note}</p>
          </div>
          {preview.length > 0 ? (
            <ProductGrid products={preview} onAdd={handleAdd} />
          ) : (
            <p className="catalog-status">
              Abre el catálogo para ver todo el inventario.
            </p>
          )}
          <div className="home-catalog-cta">
            <Link to="/catalogo" className="btn btn--signal">
              Abrir catálogo completo
            </Link>
          </div>
        </section>

        <section className="section" id="tiendas">
          <div className="section__head">
            <div>
              <p className="section__eyebrow">Presencia</p>
              <h2 className="section__title">Tiendas</h2>
            </div>
            <p className="section__note">
              Ven a tocar las piezas. El detalle se entiende mejor en persona.
            </p>
          </div>
          <div className="info-grid">
            {storesForBrand(brandId).map((store) => (
              <article key={store.id} className="info-block">
                <h3>{store.name}</h3>
                <p>{store.address}</p>
                <p className="info-block__meta">{store.city}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="section section--tight" id="marcas">
          <div className="section__head">
            <div>
              <p className="section__eyebrow">{brand.lines.eyebrow}</p>
              <h2 className="section__title">{brand.lines.title}</h2>
            </div>
            <p className="section__note">{brand.lines.note}</p>
          </div>
          <ul className="brand-row">
            {brand.lines.items.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </section>

        <section className="about" id="nosotros">
          <div className="about__grid">
            <div>
              <p className="section__eyebrow">Quiénes somos</p>
              <h2 className="about__title">{brand.about.title}</h2>
              <p className="about__text">{brand.about.text}</p>
            </div>
            <div className="about__aside">
              <p>
                {brand.about.aside.map((line, i) => (
                  <span key={line}>
                    {i > 0 && <br />}
                    {line}
                  </span>
                ))}
              </p>
              <Link to="/unete" className="btn btn--ghost btn--sm" style={{ marginTop: '1rem' }}>
                Únete al equipo
              </Link>
            </div>
          </div>
        </section>

        <section className="section" id="descuentos">
          <div className="section__head">
            <div>
              <p className="section__eyebrow">Ofertas</p>
              <h2 className="section__title">Descuentos</h2>
            </div>
            <p className="section__note">
              Entra al catálogo y filtra lo que buscas; las ofertas se actualizan
              con el inventario.
            </p>
          </div>
          <Link to="/catalogo" className="btn btn--ghost">
            Ver catálogo
          </Link>
        </section>
      </main>

      <footer className="site-footer">
        <p>© {new Date().getFullYear()} {brand.name}</p>
        <p>
          ¿Eres admin? <a href="/login">Entrar</a>
        </p>
      </footer>

      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
      <div className={`toast${pulse ? ' is-visible' : ''}`} role="status">
        Añadido a la bolsa
      </div>
    </>
  )
}
