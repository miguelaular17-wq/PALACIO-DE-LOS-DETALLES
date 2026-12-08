import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useBrand } from '../store/BrandContext'

export default function Hero({ banner }) {
  const { brand, brandId } = useBrand()
  const slides = banner?.slides?.length ? banner.slides : []
  const [index, setIndex] = useState(0)

  const logoClass = brand.logoWide ? 'hero__logo hero__logo--wide' : 'hero__logo'

  useEffect(() => {
    setIndex(0)
  }, [brandId])

  useEffect(() => {
    if (slides.length < 2) return undefined
    const id = setInterval(() => {
      setIndex((i) => (i + 1) % slides.length)
    }, 5500)
    return () => clearInterval(id)
  }, [slides.length])

  useEffect(() => {
    if (index >= slides.length) setIndex(0)
  }, [index, slides.length])

  if (!slides.length) {
    return (
      <section className="hero hero--empty">
        <div className="hero__content">
          <img src={brand.logo} alt={brand.name} className={logoClass} />
          <h1 className="hero__title">Aún no hay banner</h1>
          <p className="hero__sub">Sube imágenes desde el panel de admin.</p>
        </div>
      </section>
    )
  }

  const current = slides[index] ?? slides[0]

  return (
    <section className="hero" aria-label="Banner principal">
      <div className="hero__media">
        {slides.map((slide, i) => (
          <div
            key={slide.id}
            className={`hero__slide${i === index ? ' is-active' : ''}`}
          >
            <img src={slide.image} alt="" />
          </div>
        ))}
        <div className="hero__veil" />
      </div>

      <div className="hero__content" key={brandId}>
        <img src={brand.logo} alt={brand.name} className={logoClass} />
        <h1 className="hero__title">{current.title}</h1>
        <p className="hero__sub">{current.subtitle}</p>
        <div className="hero__actions">
          <Link className="btn btn--signal" to="/catalogo">
            Ver catálogo
          </Link>
          <a className="btn btn--ghost hero__ghost" href="#nosotros">
            {brand.heroCta}
          </a>
        </div>
      </div>

      {slides.length > 1 && (
        <div className="hero__dots" role="tablist" aria-label="Slides del banner">
          {slides.map((slide, i) => (
            <button
              key={slide.id}
              type="button"
              className={`hero__dot${i === index ? ' is-active' : ''}`}
              aria-label={`Slide ${i + 1}`}
              onClick={() => setIndex(i)}
            />
          ))}
        </div>
      )}
    </section>
  )
}
