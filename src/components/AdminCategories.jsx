import { useCallback, useEffect, useMemo, useState } from 'react'
import { adminCategorias, saveCategorias } from '../api/tienda'

export default function AdminCategories({ brandId, brandName, onToast }) {
  const [tree, setTree] = useState([])
  const [catVisible, setCatVisible] = useState({})
  const [subHidden, setSubHidden] = useState({})
  const [open, setOpen] = useState({})
  const [filter, setFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await adminCategorias(brandId)
      const cats = data.categorias || []
      setTree(cats)
      setCatVisible(Object.fromEntries(cats.map((c) => [c.nombre, c.visible])))
      setSubHidden(
        Object.fromEntries(
          cats.map((c) => [c.nombre, c.subcategorias.filter((s) => !s.visible).map((s) => s.nombre)]),
        ),
      )
      setDirty(false)
    } catch (err) {
      setError(err.message || 'No se pudieron cargar las categorías')
    } finally {
      setLoading(false)
    }
  }, [brandId])

  useEffect(() => {
    load()
  }, [load])

  const visibleCount = useMemo(
    () => Object.values(catVisible).filter(Boolean).length,
    [catVisible],
  )

  const filtered = useMemo(() => {
    const f = filter.trim().toLowerCase()
    if (!f) return tree
    return tree.filter(
      (c) =>
        c.nombre.toLowerCase().includes(f) ||
        c.subcategorias.some((s) => s.nombre.toLowerCase().includes(f)),
    )
  }, [tree, filter])

  function toggleCat(name) {
    setCatVisible((prev) => ({ ...prev, [name]: !prev[name] }))
    setDirty(true)
  }

  function toggleSub(cat, sub) {
    setSubHidden((prev) => {
      const current = new Set(prev[cat] || [])
      if (current.has(sub)) current.delete(sub)
      else current.add(sub)
      return { ...prev, [cat]: [...current] }
    })
    setDirty(true)
  }

  function setAll(value) {
    const names = filtered.map((c) => c.nombre)
    setCatVisible((prev) => {
      const next = { ...prev }
      for (const n of names) next[n] = value
      return next
    })
    setDirty(true)
  }

  async function save() {
    setSaving(true)
    try {
      const subOcultas = Object.fromEntries(
        Object.entries(subHidden).filter(([, subs]) => subs.length),
      )
      await saveCategorias(brandId, { categorias: catVisible, subOcultas })
      setDirty(false)
      onToast('Categorías guardadas')
    } catch (err) {
      onToast(err.message || 'No se pudieron guardar')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="admin-panel">
      <h2 className="admin-panel__title">Categorías de {brandName}</h2>
      <p className="admin-panel__hint">
        Elige qué categorías y subcategorías se ven en el catálogo de esta tienda. Lo
        oculto tampoco se puede comprar. {!loading && `${visibleCount} de ${tree.length} categorías visibles.`}
      </p>

      <div className="cat-admin-toolbar">
        <input
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Buscar categoría o subcategoría…"
          aria-label="Buscar categoría"
          maxLength={80}
        />
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => setAll(true)}>
          Mostrar {filter ? 'filtradas' : 'todas'}
        </button>
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => setAll(false)}>
          Ocultar {filter ? 'filtradas' : 'todas'}
        </button>
        <button
          type="button"
          className="btn btn--signal btn--sm"
          onClick={save}
          disabled={!dirty || saving}
        >
          {saving ? 'Guardando…' : dirty ? 'Guardar cambios' : 'Guardado'}
        </button>
      </div>

      {error && <p className="login-error">{error}</p>}
      {loading && <p className="catalog-status">Cargando categorías…</p>}

      {!loading && (
        <ul className="cat-admin-list">
          {filtered.map((c) => {
            const visible = Boolean(catVisible[c.nombre])
            const hidden = subHidden[c.nombre] || []
            const isOpen = Boolean(open[c.nombre]) || Boolean(filter.trim())
            return (
              <li key={c.nombre} className={`cat-admin-item${visible ? '' : ' is-off'}`}>
                <div className="cat-admin-row">
                  <label className="switch" title={visible ? 'Visible' : 'Oculta'}>
                    <input
                      type="checkbox"
                      checked={visible}
                      onChange={() => toggleCat(c.nombre)}
                      aria-label={`Mostrar ${c.nombre}`}
                    />
                    <span className="switch__track" aria-hidden="true" />
                  </label>
                  <button
                    type="button"
                    className="cat-admin-name"
                    onClick={() => setOpen((prev) => ({ ...prev, [c.nombre]: !prev[c.nombre] }))}
                    aria-expanded={isOpen}
                  >
                    <span>{c.nombre}</span>
                    <small>
                      {c.conStock} con stock · {c.subcategorias.length} subcategoría
                      {c.subcategorias.length === 1 ? '' : 's'}
                      {hidden.length > 0 && ` · ${hidden.length} oculta${hidden.length === 1 ? '' : 's'}`}
                    </small>
                  </button>
                  <span className="cat-admin-caret" aria-hidden="true">
                    {isOpen ? '▾' : '▸'}
                  </span>
                </div>

                {isOpen && (
                  <ul className="cat-admin-subs">
                    {c.subcategorias.map((s) => (
                      <li key={s.nombre || '(vacía)'}>
                        <label className={`check${visible ? '' : ' is-disabled'}`}>
                          <input
                            type="checkbox"
                            checked={!hidden.includes(s.nombre)}
                            disabled={!visible}
                            onChange={() => toggleSub(c.nombre, s.nombre)}
                          />
                          <span>{s.nombre || '(sin subcategoría)'}</span>
                          <small>{s.conStock} con stock</small>
                        </label>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
