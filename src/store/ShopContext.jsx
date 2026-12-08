import { createContext, useContext, useEffect, useReducer, useState } from 'react'
import { DEFAULT_BANNER, DEFAULT_BANNER_NUNES, DEFAULT_STOCK_BADGE } from '../data/defaults'
import { PAYMENT_ACCOUNTS, DELIVERY_ZONES } from '../data/commerce'
import { useBrand } from './BrandContext'
import {
  crearPedido,
  getConfig,
  saveBanner as apiSaveBanner,
  savePaymentAccount as apiSavePaymentAccount,
  saveStockBadge as apiSaveStockBadge,
} from '../api/tienda'

const STORAGE_KEY = 'palacio-carrito-v3'
// Versiones anteriores guardaban pedidos, postulaciones y comentarios en el navegador.
const LEGACY_KEYS = ['palacio-detalles-v2', 'palacio-applications-v1', 'palacio-comments-v1']

const EMPTY_CARTS = { palacio: [], nunes: [] }
const DEFAULT_BANNERS = { palacio: DEFAULT_BANNER, nunes: DEFAULT_BANNER_NUNES }
const DEFAULT_BADGES = { palacio: DEFAULT_STOCK_BADGE, nunes: DEFAULT_STOCK_BADGE }

const ShopContext = createContext(null)

const isInventoryId = (id) => /^db-\d+$/.test(String(id))

function readJson(key) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function sanitizeCart(items) {
  if (!Array.isArray(items)) return []
  return items
    .filter((c) => isInventoryId(c?.id) && Number.isInteger(c.qty) && c.qty > 0)
    .map((c) => ({ id: c.id, qty: Math.min(99, c.qty) }))
}

function initialState() {
  const saved = readJson(STORAGE_KEY) || readJson('palacio-detalles-v2') || {}
  const carts = { ...EMPTY_CARTS }
  for (const b of Object.keys(EMPTY_CARTS)) carts[b] = sanitizeCart(saved.carts?.[b])
  const products = Array.isArray(saved.products)
    ? saved.products.filter((p) => isInventoryId(p?.id))
    : []
  return { products, carts }
}

function updateCart(state, brandId, fn) {
  const current = state.carts[brandId] || []
  return { ...state, carts: { ...state.carts, [brandId]: fn(current) } }
}

function reducer(state, action) {
  switch (action.type) {
    case 'ADD_TO_CART': {
      const product = action.product
      if (!isInventoryId(product?.id)) return state
      const id = product.id
      const products = state.products.some((p) => p.id === id)
        ? state.products.map((p) => (p.id === id ? { ...p, ...product } : p))
        : [product, ...state.products]
      return updateCart({ ...state, products }, action.brandId, (cart) =>
        cart.some((c) => c.id === id)
          ? cart.map((c) => (c.id === id ? { ...c, qty: Math.min(99, c.qty + 1) } : c))
          : [...cart, { id, qty: 1 }],
      )
    }
    case 'REMOVE_FROM_CART':
      return updateCart(state, action.brandId, (cart) => cart.filter((c) => c.id !== action.id))
    case 'SET_CART_QTY':
      return updateCart(state, action.brandId, (cart) =>
        cart
          .map((c) =>
            c.id === action.id ? { ...c, qty: Math.min(99, Math.max(0, action.qty)) } : c,
          )
          .filter((c) => c.qty > 0),
      )
    case 'CLEAR_CART':
      return updateCart(state, action.brandId, () => [])
    default:
      return state
  }
}

export function ShopProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, initialState)
  const [config, setConfig] = useState({
    banners: DEFAULT_BANNERS,
    paymentAccounts: PAYMENT_ACCOUNTS,
    stockBadges: DEFAULT_BADGES,
  })
  const { brandId } = useBrand()

  useEffect(() => {
    LEGACY_KEYS.forEach((k) => localStorage.removeItem(k))
    getConfig()
      .then((data) =>
        setConfig({
          banners: { ...DEFAULT_BANNERS, ...(data.banners || {}) },
          paymentAccounts: { ...PAYMENT_ACCOUNTS, ...(data.paymentAccounts || {}) },
          stockBadges: { ...DEFAULT_BADGES, ...(data.stockBadges || {}) },
        }),
      )
      .catch(() => {})
  }, [])

  useEffect(() => {
    const inCart = new Set(Object.values(state.carts).flat().map((c) => c.id))
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        carts: state.carts,
        products: state.products.filter((p) => inCart.has(p.id)),
      }),
    )
  }, [state])

  async function setBanner(banner) {
    const data = await apiSaveBanner(brandId, banner)
    setConfig((c) => ({ ...c, banners: { ...c.banners, [brandId]: data.banner } }))
    return data.banner
  }

  async function setPaymentAccount(methodId, account) {
    const data = await apiSavePaymentAccount(methodId, account)
    setConfig((c) => ({ ...c, paymentAccounts: data.paymentAccounts }))
  }

  async function setStockBadge(badge) {
    const data = await apiSaveStockBadge(brandId, badge)
    setConfig((c) => ({ ...c, stockBadges: { ...c.stockBadges, [brandId]: data.stockBadge } }))
  }

  async function placeOrder(payload) {
    const data = await crearPedido({ ...payload, tienda: brandId })
    dispatch({ type: 'CLEAR_CART', brandId })
    return data.order
  }

  const value = {
    products: state.products,
    cart: state.carts[brandId] || [],
    banner: config.banners[brandId] ?? DEFAULT_BANNERS[brandId],
    paymentAccounts: config.paymentAccounts,
    stockBadge: config.stockBadges[brandId] ?? DEFAULT_STOCK_BADGE,
    setStockBadge,
    deliveryZones: DELIVERY_ZONES,
    addToCart: (product) => dispatch({ type: 'ADD_TO_CART', product, brandId }),
    removeFromCart: (id) => dispatch({ type: 'REMOVE_FROM_CART', id, brandId }),
    setCartQty: (id, qty) => dispatch({ type: 'SET_CART_QTY', id, qty, brandId }),
    clearCart: () => dispatch({ type: 'CLEAR_CART', brandId }),
    placeOrder,
    setBanner,
    setPaymentAccount,
  }

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>
}

export function useShop() {
  const ctx = useContext(ShopContext)
  if (!ctx) throw new Error('useShop must be used within ShopProvider')
  return ctx
}
