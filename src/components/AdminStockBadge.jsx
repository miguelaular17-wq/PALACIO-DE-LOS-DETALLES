import { useEffect, useState } from 'react'
import { useShop } from '../store/ShopContext'
import { DEFAULT_STOCK_BADGE } from '../data/defaults'
import StockBadge from './StockBadge'

const PRESETS = [
  { fondo: '#1f6b45', texto: '#ffffff', label: 'Verde' },
  { fondo: '#e2188a', texto: '#ffffff', label: 'Magenta' },
  { fondo: '#c9a227', texto: '#1a1224', label: 'Dorado' },
  { fondo: '#1a1224', texto: '#ffffff', label: 'Negro' },
  { fondo: '#e9655a', texto: '#ffffff', label: 'Coral' },
  { fondo: '#3fb8d4', texto: '#ffffff', label: 'Celeste' },
]

export default function AdminStockBadge({ brandName, onToast }) {
  const { stockBadge, setStockBadge } = useShop()
  const [form, setForm] = useState(stockBadge)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setForm(stockBadge)
  }, [stockBadge])

  function set(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  async function save(e) {
    e.preventDefault()
    setSaving(true)
    try {
      await setStockBadge({ ...form, umbral: Number(form.umbral) || 0 })
      onToast('Etiqueta guardada')
    } catch (err) {
      onToast(err.message || 'No se pudo guardar')
    } finally {
      setSaving(false)
    }
  }

  const umbral = Number(form.umbral) || 0

  return (
    <section className="admin-panel">
      <h2 className="admin-panel__title">Etiqueta de existencia · {brandName}</h2>
      <p className="admin-panel__hint">
        Es la etiqueta que aparece sobre la foto de cada producto en el catálogo.
      </p>

      <div className="badge-admin">
        <form onSubmit={save} className="badge-admin__form">
          <label className="check">
            <input
              type="checkbox"
              checked={form.mostrar}
              onChange={(e) => set('mostrar', e.target.checked)}
            />
            Mostrar la etiqueta en los productos
          </label>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="badge-en">Texto con existencia</label>
              <input
                id="badge-en"
                value={form.enStock}
                maxLength={24}
                onChange={(e) => set('enStock', e.target.value)}
                placeholder="En stock"
              />
            </div>
            <div className="field">
              <label htmlFor="badge-out">Texto agotado</label>
              <input
                id="badge-out"
                value={form.agotado}
                maxLength={24}
                onChange={(e) => set('agotado', e.target.value)}
                placeholder="Agotado"
              />
            </div>
            <div className="field">
              <label htmlFor="badge-umbral">Avisar «pocas unidades» desde</label>
              <input
                id="badge-umbral"
                type="number"
                min="0"
                max="50"
                value={form.umbral}
                onChange={(e) => set('umbral', e.target.value)}
              />
              <small className="field__help">0 = no avisar. Ej.: 3 → avisa cuando quedan 3 o menos.</small>
            </div>
            <div className="field">
              <label htmlFor="badge-pocas">Texto «pocas unidades»</label>
              <input
                id="badge-pocas"
                value={form.pocas}
                maxLength={30}
                disabled={umbral === 0}
                onChange={(e) => set('pocas', e.target.value)}
                placeholder="¡Quedan {n}!"
              />
              <small className="field__help">{'{n}'} se cambia por las unidades que quedan.</small>
            </div>
          </div>

          <div className="badge-admin__colors">
            <div className="field">
              <label htmlFor="badge-fondo">Color de fondo</label>
              <input
                id="badge-fondo"
                type="color"
                value={form.fondo}
                onChange={(e) => set('fondo', e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="badge-texto">Color de letra</label>
              <input
                id="badge-texto"
                type="color"
                value={form.texto}
                onChange={(e) => set('texto', e.target.value)}
              />
            </div>
            <div className="badge-admin__presets" role="group" aria-label="Colores rápidos">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  className="badge-admin__preset"
                  style={{ background: p.fondo, color: p.texto }}
                  title={p.label}
                  onClick={() => setForm((prev) => ({ ...prev, fondo: p.fondo, texto: p.texto }))}
                >
                  Aa
                </button>
              ))}
            </div>
          </div>

          <div className="form-actions">
            <button type="submit" className="btn btn--signal" disabled={saving}>
              {saving ? 'Guardando…' : 'Guardar etiqueta'}
            </button>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => setForm(DEFAULT_STOCK_BADGE)}
            >
              Volver a la original
            </button>
          </div>
        </form>

        <div className="badge-admin__preview" aria-label="Vista previa">
          <p className="pay-group__title">Vista previa</p>
          <div className="badge-admin__samples">
            <div className="badge-admin__sample">
              <StockBadge badge={{ ...form, umbral }} stock={20} />
              <small>Con existencia</small>
            </div>
            {umbral > 0 && (
              <div className="badge-admin__sample">
                <StockBadge badge={{ ...form, umbral }} stock={Math.min(2, umbral)} />
                <small>Pocas unidades</small>
              </div>
            )}
            <div className="badge-admin__sample">
              <StockBadge badge={{ ...form, umbral }} stock={0} />
              <small>Agotado</small>
            </div>
          </div>
          {!form.mostrar && <p className="field__help">La etiqueta está oculta.</p>}
        </div>
      </div>
    </section>
  )
}
