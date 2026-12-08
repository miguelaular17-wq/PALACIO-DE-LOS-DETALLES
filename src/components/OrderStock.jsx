import { useEffect, useMemo, useState } from 'react'
import { fetchStockPorSede } from '../api/catalog'
import { SEDE_LABELS, sedeLabel, sedeOfStore } from '../data/stores'
import { formatPrice } from '../utils/format'

const SEDES = Object.keys(SEDE_LABELS)

function isInventoryItem(item) {
  return String(item.id).startsWith('db-')
}

export default function OrderStock({ order }) {
  const [stock, setStock] = useState(null)
  const [error, setError] = useState('')

  const items = order.items
  const pickupSede = order.delivery?.enabled
    ? null
    : sedeOfStore(order.delivery?.pickup?.id)

  const ids = useMemo(
    () => items.filter(isInventoryItem).map((i) => i.id),
    [items],
  )
  const idsKey = ids.join(',')

  useEffect(() => {
    if (!ids.length) {
      setStock({})
      return undefined
    }
    let cancelled = false
    setError('')
    fetchStockPorSede(ids)
      .then((data) => {
        if (!cancelled) setStock(data.stock || {})
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'No se pudo consultar el inventario')
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsKey])

  const fullSedes = useMemo(() => {
    if (!stock || !ids.length) return []
    const invItems = items.filter(isInventoryItem)
    return SEDES.filter((sede) =>
      invItems.every((i) => (stock[i.id]?.[sede] || 0) >= i.qty),
    )
  }, [stock, items, ids.length])

  function sedesFor(item) {
    const bySede = stock?.[item.id] || {}
    return Object.entries(bySede)
      .filter(([, qty]) => qty > 0)
      .sort((a, b) => {
        if (a[0] === pickupSede) return -1
        if (b[0] === pickupSede) return 1
        return b[1] - a[1]
      })
  }

  const showSedes = Boolean(stock) && !error && fullSedes.length === 0

  let summary = null
  if (error) {
    summary = (
      <p className="stock-summary stock-summary--warn">
        No se pudo consultar el inventario: {error}
      </p>
    )
  } else if (!stock) {
    summary = <p className="stock-summary">Consultando existencias por sede…</p>
  } else if (!ids.length) {
    summary = (
      <p className="stock-summary">
        Estos productos no están en el inventario, no hay datos de sede.
      </p>
    )
  } else if (pickupSede && fullSedes.includes(pickupSede)) {
    summary = (
      <p className="stock-summary stock-summary--ok">
        Todo el pedido está en la tienda de retiro: <strong>{sedeLabel(pickupSede)}</strong>.
      </p>
    )
  } else if (fullSedes.length) {
    summary = (
      <p className={`stock-summary ${pickupSede ? 'stock-summary--warn' : 'stock-summary--ok'}`}>
        Todo el pedido se encuentra en una sola sede:{' '}
        <strong>{fullSedes.map(sedeLabel).join(', ')}</strong>.
        {pickupSede && (
          <>
            {' '}La tienda de retiro ({sedeLabel(pickupSede)}) no lo tiene completo.
          </>
        )}
      </p>
    )
  } else {
    summary = (
      <p className="stock-summary stock-summary--warn">
        Ninguna sede tiene todo el pedido. Hay que reunirlo de varias sedes; abajo
        se indica dónde está cada producto.
      </p>
    )
  }

  return (
    <div className="order-stock">
      {summary}
      <ul className="order-stock__list">
        {items.map((item) => {
          const sedes = stock ? sedesFor(item) : []
          const inventory = isInventoryItem(item)
          return (
            <li key={`${order.id}-${item.id}`} className="order-stock__item">
              <div className="order-stock__name">
                <span>
                  {item.qty}× {item.name}
                </span>
                <span className="order-stock__price">
                  {formatPrice(item.price * item.qty)}
                </span>
              </div>
              {inventory && showSedes && (
                <div className="order-stock__sedes">
                  {sedes.length ? (
                    sedes.map(([sede, qty]) => {
                      const enough = qty >= item.qty
                      const isPickup = sede === pickupSede
                      return (
                        <span
                          key={sede}
                          className={`sede-chip${enough ? '' : ' sede-chip--short'}${isPickup ? ' sede-chip--pickup' : ''}`}
                          title={enough ? 'Alcanza para este pedido' : 'No alcanza para la cantidad pedida'}
                        >
                          {sedeLabel(sede)}: {qty}
                        </span>
                      )
                    })
                  ) : (
                    <span className="sede-chip sede-chip--none">
                      Sin existencia en ninguna sede
                    </span>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
