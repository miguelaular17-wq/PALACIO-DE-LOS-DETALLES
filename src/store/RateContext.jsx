import { createContext, useContext, useEffect, useState } from 'react'

const RateContext = createContext(null)
const FALLBACK_RATE = 879.12

async function fetchRateFromApi() {
  const res = await fetch('/api/tasa-bcv')
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'API tasa no disponible')
  const rate = Number(data.rate)
  if (!rate) throw new Error('Tasa inválida')
  return { rate, fecha: data.fecha || null, fuente: 'api' }
}

async function fetchRateDirect() {
  const res = await fetch('https://ve.dolarapi.com/v1/dolares/oficial')
  if (!res.ok) throw new Error('dolarapi directo falló')
  const data = await res.json()
  const rate = Number(data.promedio || data.venta || data.compra)
  if (!rate) throw new Error('Tasa inválida')
  return {
    rate,
    fecha: data.fechaActualizacion || null,
    fuente: 'dolarapi',
  }
}

export function RateProvider({ children }) {
  const [rate, setRate] = useState(FALLBACK_RATE)
  const [fecha, setFecha] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [fuente, setFuente] = useState('estimado')

  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        let data
        try {
          data = await fetchRateFromApi()
        } catch {
          data = await fetchRateDirect()
        }
        if (cancelled) return
        setRate(data.rate)
        setFecha(data.fecha)
        setFuente(data.fuente)
        setError('')
      } catch (err) {
        if (cancelled) return
        setRate(FALLBACK_RATE)
        setFuente('estimado')
        setError(err.message)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [])

  const value = {
    rate,
    fecha,
    loading,
    error,
    fuente,
    toBs: (usd) => (rate ? Number(usd) * rate : null),
  }

  return <RateContext.Provider value={value}>{children}</RateContext.Provider>
}

export function useRate() {
  const ctx = useContext(RateContext)
  if (!ctx) throw new Error('useRate must be used within RateProvider')
  return ctx
}
