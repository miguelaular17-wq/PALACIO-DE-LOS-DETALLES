import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Header from '../components/Header'
import CartDrawer from '../components/CartDrawer'
import ProductGrid from '../components/ProductGrid'
import PriceTag from '../components/PriceTag'
import { ProductImage } from '../lib/productImage'
import { fetchProducto } from '../api/catalog'
import { useShop } from '../store/ShopContext'
import { useAuth } from '../store/AuthContext'
import { useBrand } from '../store/BrandContext'
import { borrarComentario, crearComentario, getComentarios } from '../api/tienda'
import { formatDate } from '../utils/format'
import { cleanText } from '../utils/security'

export default function ProductDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { cart, addToCart } = useShop()
  const { isLoggedIn, isAdmin } = useAuth()
  const { brandId } = useBrand()

  const [cartOpen, setCartOpen] = useState(false)
  const [pulse, setPulse] = useState(false)
  const [product, setProduct] = useState(null)
  const [related, setRelated] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [zoomOpen, setZoomOpen] = useState(false)
  const [comments, setComments] = useState([])
  const [commentText, setCommentText] = useState('')
  const [commentError, setCommentError] = useState('')
  const [posting, setPosting] = useState(false)

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.qty, 0),
    [cart],
  )

  useEffect(() => {
    let cancelled = false
    setComments([])
    getComentarios(id)
      .then((data) => {
        if (!cancelled) setComments(data.comments || [])
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [id])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    setZoomOpen(false)
    fetchProducto(id, brandId)
      .then((data) => {
        if (cancelled) return
        setProduct(data.product)
        setRelated(data.related || [])
      })
      .catch((err) => {
        if (cancelled) return
        setError(err.message || 'No se pudo cargar el producto')
        setProduct(null)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [id, brandId])

  function handleAdd(p = product) {
    if (!p) return
    addToCart(p)
    setPulse(true)
    window.setTimeout(() => setPulse(false), 600)
  }

  async function submitComment(e) {
    e.preventDefault()
    if (!product || posting) return
    const text = cleanText(commentText, 600)
    if (text.length < 2) return

    setPosting(true)
    setCommentError('')
    try {
      const data = await crearComentario(product.dbId || product.id, text)
      setComments((prev) => [data.comment, ...prev])
      setCommentText('')
    } catch (err) {
      setCommentError(err.message || 'No se pudo publicar el comentario')
    } finally {
      setPosting(false)
    }
  }

  async function removeComment(commentId) {
    if (!confirm('¿Borrar este comentario?')) return
    try {
      await borrarComentario(commentId)
      setComments((prev) => prev.filter((c) => c.id !== commentId))
    } catch (err) {
      setCommentError(err.message)
    }
  }

  return (
    <>
      <Header cartCount={cartCount} onOpenCart={() => setCartOpen(true)} />

      <main className="ficha-page">
        <div className="ficha-wrap">
          <button
            type="button"
            className="ficha-back"
            onClick={() => navigate(-1)}
          >
            ← Volver
          </button>

          {loading && <p className="catalog-status">Cargando ficha…</p>}
          {error && (
            <p className="catalog-status catalog-status--error">
              {error}.{' '}
              <Link to="/catalogo">Volver al catálogo</Link>
            </p>
          )}

          {!loading && product && (
            <>
              <section className="ficha">
                <div className="ficha__gallery">
                  <button
                    type="button"
                    className="ficha__zoom-btn"
                    onClick={() => setZoomOpen(true)}
                    aria-label="Ampliar foto"
                  >
                    <div className="ficha__frame">
                      <ProductImage
                        images={product.images || [product.image]}
                        alt={product.name}
                      />
                    </div>
                    <span className="ficha__zoom-hint">Clic para ampliar</span>
                  </button>
                </div>

                <div className="ficha__info">
                  {product.category && (
                    <p className="product__cat">{product.category}</p>
                  )}
                  <h1>{product.name}</h1>
                  {product.subcategory && (
                    <p className="ficha__sub">{product.description}</p>
                  )}
                  <div className="ficha__price">
                    <PriceTag usd={product.price} />
                  </div>
                  <p className="ficha__stock">
                    {product.stock > 0
                      ? `${product.stock} en stock`
                      : 'Agotado'}
                  </p>
                  <div className="ficha__actions">
                    <button
                      type="button"
                      className="btn btn--signal"
                      disabled={product.stock < 1}
                      onClick={() => handleAdd(product)}
                    >
                      {product.stock < 1 ? 'Agotado' : 'Añadir a la bolsa'}
                    </button>
                    <Link to="/catalogo" className="btn btn--ghost">
                      Seguir mirando
                    </Link>
                  </div>
                </div>
              </section>

              <section className="ficha-comments admin-panel">
                <h2 className="admin-panel__title">Comentarios</h2>
                <p className="admin-panel__hint">
                  Opiniones de clientes sobre este producto.
                </p>

                {isLoggedIn ? (
                  <form className="comment-form" onSubmit={submitComment}>
                    <div className="form-grid">
                      <div className="field field--full">
                        <label htmlFor="c-text">Comentario</label>
                        <textarea
                          id="c-text"
                          value={commentText}
                          onChange={(e) => setCommentText(e.target.value)}
                          placeholder="¿Qué te parece este producto?"
                          maxLength={600}
                          required
                        />
                      </div>
                    </div>
                    {commentError && <p className="login-error">{commentError}</p>}
                    <div className="form-actions">
                      <button
                        type="submit"
                        className="btn btn--signal btn--sm"
                        disabled={posting}
                      >
                        {posting ? 'Publicando…' : 'Publicar'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <p className="cart-empty" style={{ marginTop: 0 }}>
                    <Link to="/login" state={{ from: `/producto/${id}` }}>
                      Entra o crea tu cuenta
                    </Link>{' '}
                    para comentar.
                  </p>
                )}

                {!comments.length ? (
                  <p className="cart-empty" style={{ marginTop: '1rem' }}>
                    Sé el primero en comentar.
                  </p>
                ) : (
                  <ul className="comment-list">
                    {comments.map((c) => (
                      <li key={c.id} className="comment-item">
                        <div className="comment-item__head">
                          <strong>{c.name}</strong>
                          <span>{formatDate(c.createdAt)}</span>
                        </div>
                        <p>{c.text}</p>
                        {isAdmin && (
                          <button
                            type="button"
                            className="cart-item__remove"
                            onClick={() => removeComment(c.id)}
                          >
                            Borrar
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {related.length > 0 && (
                <section className="ficha-related">
                  <div className="section__head">
                    <div>
                      <p className="section__eyebrow">También te puede gustar</p>
                      <h2 className="section__title">Relacionados</h2>
                    </div>
                  </div>
                  <ProductGrid
                    products={related}
                    onAdd={handleAdd}
                    dense
                  />
                </section>
              )}
            </>
          )}
        </div>
      </main>

      {zoomOpen && product && (
        <div
          className="zoom-lightbox is-open"
          role="dialog"
          aria-modal="true"
          aria-label="Foto ampliada"
          onClick={() => setZoomOpen(false)}
        >
          <button
            type="button"
            className="zoom-lightbox__close"
            onClick={() => setZoomOpen(false)}
            aria-label="Cerrar"
          >
            ×
          </button>
          <div
            className="zoom-lightbox__inner"
            onClick={(e) => e.stopPropagation()}
          >
            <ProductImage
              images={product.images || [product.image]}
              alt={product.name}
            />
          </div>
        </div>
      )}

      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
      <div className={`toast${pulse ? ' is-visible' : ''}`} role="status">
        Añadido a la bolsa
      </div>
    </>
  )
}
