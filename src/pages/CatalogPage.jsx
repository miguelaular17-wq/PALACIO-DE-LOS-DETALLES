import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Header from '../components/Header'
import CartDrawer from '../components/CartDrawer'
import ProductGrid from '../components/ProductGrid'
import { fetchCategorias, fetchProductos } from '../api/catalog'
import { useShop } from '../store/ShopContext'
import { useRate } from '../store/RateContext'
import { useBrand } from '../store/BrandContext'
import { formatBs } from '../utils/format'

const PAGE_SIZE = 24

export default function CatalogPage() {
  const { brandId } = useBrand()
  return <CatalogView key={brandId} />
}

function CatalogView() {
  const { cart, addToCart, banner } = useShop()
  const { brand, brandId } = useBrand()
  const slides = banner?.slides || []
  const [slide, setSlide] = useState(0)
  const currentSlide = slides[slide % Math.max(1, slides.length)]

  useEffect(() => {
    if (slides.length < 2) return undefined
    const t = setInterval(() => setSlide((i) => (i + 1) % slides.length), 6000)
    return () => clearInterval(t)
  }, [slides.length])
  const { rate, fecha: tasaFecha, fuente: tasaFuente, error: tasaError } = useRate()
  const [cartOpen, setCartOpen] = useState(false)
  const [pulse, setPulse] = useState(false)

  const [catalog, setCatalog] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [q, setQ] = useState('')
  const [search, setSearch] = useState('')
  const [categoria, setCategoria] = useState('')
  const [subcategoria, setSubcategoria] = useState(null)
  const [categorias, setCategorias] = useState([])
  const [arbol, setArbol] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.qty, 0),
    [cart],
  )

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const subcategorias = useMemo(
    () => arbol.find((c) => c.nombre === categoria)?.subcategorias || [],
    [arbol, categoria],
  )

  useEffect(() => {
    fetchCategorias({ tienda: brandId })
      .then((data) => {
        setCategorias(data.categorias || [])
        setArbol(data.arbol || [])
      })
      .catch(() => {
        setCategorias([])
        setArbol([])
      })
  }, [brandId])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    fetchProductos({
      page,
      limit: PAGE_SIZE,
      q: search,
      categoria,
      subcategoria,
      stock: true,
      tienda: brandId,
    })
      .then((data) => {
        if (cancelled) return
        setCatalog(data.products || [])
        setTotal(data.total || 0)
        window.scrollTo({ top: 0, behavior: 'smooth' })
      })
      .catch((err) => {
        if (cancelled) return
        setError(err.message || 'No se pudo cargar el inventario')
        setCatalog([])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [page, search, categoria, subcategoria, brandId])

  function handleAdd(product) {
    addToCart(product)
    setPulse(true)
    window.setTimeout(() => setPulse(false), 600)
  }

  function submitSearch(e) {
    e.preventDefault()
    setPage(1)
    setSearch(q.trim())
  }

  function pickCategory(value) {
    setCategoria(value)
    setSubcategoria(null)
    setPage(1)
  }

  function pickSubcategory(value) {
    setSubcategoria(value)
    setPage(1)
  }

  return (
    <>
      <Header cartCount={cartCount} onOpenCart={() => setCartOpen(true)} />

      <main className="catalog-page">
        <header className={`catalog-hero${slides.length ? ' catalog-hero--banner' : ''}`}>
          {slides.length > 0 && (
            <div className="catalog-hero__media" aria-hidden="true">
              {slides.map((s, i) => (
                <img
                  key={s.id}
                  src={s.image}
                  alt=""
                  className={i === slide % slides.length ? 'is-active' : ''}
                />
              ))}
            </div>
          )}
          {currentSlide?.title && (
            <p className="catalog-hero__caption" key={currentSlide.id}>
              {currentSlide.title}
            </p>
          )}
          <div className="catalog-hero__inner">
            <p className="section__eyebrow">{brand.catalog.eyebrow}</p>
            <h1>{brand.catalog.title}</h1>
            <p>
              {total
                ? `${total.toLocaleString('es-VE')} productos listos para mirar, filtrar y llevar a la bolsa.`
                : 'Explora el inventario: busca, filtra por categoría y añade lo que te guste.'}
            </p>
            <form className="catalog-search" onSubmit={submitSearch}>
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Nombre, código o categoría…"
                aria-label="Buscar en el catálogo"
              />
              <button type="submit" className="btn btn--signal">
                Buscar
              </button>
            </form>
          </div>
        </header>

        <div className="catalog-layout">
          <aside className="catalog-side" aria-label="Filtros">
            <div className="catalog-side__block">
              <h2>Categorías</h2>
              <div className="cat-chips">
                <button
                  type="button"
                  className={`cat-chip${!categoria ? ' is-active' : ''}`}
                  onClick={() => pickCategory('')}
                >
                  Todas
                </button>
                {categorias.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`cat-chip${categoria === c ? ' is-active' : ''}`}
                    onClick={() => pickCategory(c)}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            {categoria && subcategorias.length > 0 && (
              <div className="catalog-side__block">
                <h2>Subcategorías</h2>
                <div className="cat-chips cat-chips--sub">
                  <button
                    type="button"
                    className={`cat-chip${subcategoria === null ? ' is-active' : ''}`}
                    onClick={() => pickSubcategory(null)}
                  >
                    Todas
                  </button>
                  {subcategorias.map((s) => (
                    <button
                      key={s}
                      type="button"
                      className={`cat-chip${subcategoria === s ? ' is-active' : ''}`}
                      onClick={() => pickSubcategory(s)}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="catalog-side__block">
              <h2>Tasa BCV</h2>
              <p className="rate-chip rate-chip--side">
                1 USD =
                <br />
                <strong>{formatBs(rate || 0)}</strong>
                {tasaFecha && (
                  <span className="rate-chip__date">
                    {new Date(tasaFecha).toLocaleDateString('es-VE')}
                  </span>
                )}
                {tasaFuente === 'estimado' && (
                  <span className="rate-chip__warn">Estimada</span>
                )}
                {tasaError && tasaFuente === 'estimado' && (
                  <span className="rate-chip__warn">Revisa la API</span>
                )}
              </p>
              <p className="catalog-side__hint">Solo se muestran productos con stock.</p>
            </div>

            <Link to="/checkout" className="btn btn--ghost btn--block">
              Ir a la bolsa / pagar
            </Link>
          </aside>

          <section className="catalog-main">
            <div className="catalog-meta">
              <p>
                {categoria ? (
                  <>
                    Categoría <strong>{categoria}</strong>
                    {subcategoria && (
                      <>
                        {' '}
                        › <strong>{subcategoria}</strong>
                      </>
                    )}
                  </>
                ) : (
                  'Todas las categorías'
                )}
                {search ? (
                  <>
                    {' '}
                    · búsqueda “<strong>{search}</strong>”
                  </>
                ) : null}
                {' '}
                · en stock
              </p>
              <p className="catalog-meta__count">
                {loading
                  ? 'Cargando…'
                  : `${catalog.length} en vista · página ${page}/${totalPages}`}
              </p>
            </div>

            {loading && (
              <div className="catalog-skeleton" aria-hidden>
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="catalog-skeleton__card" />
                ))}
              </div>
            )}

            {error && (
              <p className="catalog-status catalog-status--error">
                {error}. Arranca la API con <code>npm run dev</code>.
              </p>
            )}

            {!loading && !error && (
              <ProductGrid products={catalog} onAdd={handleAdd} dense />
            )}

            {!loading && !error && totalPages > 1 && (
              <div className="pager">
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Anterior
                </button>
                <span>
                  Página {page} de {totalPages}
                </span>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Siguiente
                </button>
              </div>
            )}
          </section>
        </div>
      </main>

      <footer className="site-footer">
        <p>© {new Date().getFullYear()} {brand.name}</p>
        <Link to="/">Inicio</Link>
      </footer>

      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
      <div className={`toast${pulse ? ' is-visible' : ''}`} role="status">
        Añadido a la bolsa
      </div>
    </>
  )
}
