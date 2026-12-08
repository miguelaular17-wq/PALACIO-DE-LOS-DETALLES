import { createContext, useContext, useEffect, useState } from 'react'
import { BRANDS, DEFAULT_BRAND } from '../data/brands'

const STORAGE_KEY = 'palacio-brand-v1'

const BrandContext = createContext(null)

function loadBrand() {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get('tienda')
    if (fromUrl && BRANDS[fromUrl]) return fromUrl
    const saved = localStorage.getItem(STORAGE_KEY)
    return saved && BRANDS[saved] ? saved : DEFAULT_BRAND
  } catch {
    return DEFAULT_BRAND
  }
}

export function BrandProvider({ children }) {
  const [brandId, setBrandId] = useState(loadBrand)
  const brand = BRANDS[brandId]

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, brandId)
    document.documentElement.dataset.brand = brandId
    document.title = brand.name

    const icon = document.querySelector('link[rel="icon"]')
    if (icon) icon.setAttribute('href', brand.favicon)

    const theme = document.querySelector('meta[name="theme-color"]')
    if (theme) theme.setAttribute('content', brand.themeColor)
  }, [brandId, brand])

  return (
    <BrandContext.Provider value={{ brandId, brand, setBrandId }}>
      {children}
    </BrandContext.Provider>
  )
}

export function useBrand() {
  const ctx = useContext(BrandContext)
  if (!ctx) throw new Error('useBrand must be used within BrandProvider')
  return ctx
}
