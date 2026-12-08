export const STORES = [
  {
    id: 'bolivar',
    brand: 'palacio',
    sede: 'CENTRO',
    name: 'La Bolívar',
    address: 'Av. Bolívar, Edificio Latina, Local J, Sector Centro',
    city: 'Punto Fijo, Edo. Falcón · ZP 4154',
  },
  {
    id: 'zamora',
    brand: 'palacio',
    sede: 'ZAMORA',
    name: 'La Zamora',
    address: 'Calle Zamora con esquina Callejón Ricaurte',
    city: 'Punto Fijo, Edo. Falcón',
  },
  {
    id: 'doral',
    brand: 'palacio',
    sede: 'DORAL',
    name: 'El Doral',
    address:
      'Av. Girardot, C.C. Empresarial Doral, Nivel PB, Local N9, Urb. Santa Irene',
    city: 'Punto Fijo, Edo. Falcón · ZP 4102',
  },
  {
    id: 'virtudes',
    brand: 'palacio',
    sede: 'VIRTUDES',
    name: 'Las Virtudes',
    address: 'Av. 6, C.C. Las Virtudes, Nivel PB, Local H-6, Sector Maraven',
    city: 'Punto Fijo, Edo. Falcón · ZP 4154',
  },
  {
    id: 'sambil',
    brand: 'palacio',
    sede: 'SAMBIL',
    name: 'Sambil',
    address:
      'Av. Intercomunal Alí Primera, C.C. Sambil Paraguaná, Planta Baja, Local L-114, Sector Hato Nuevo',
    city: 'Punto Fijo, Edo. Falcón',
  },
  {
    id: 'nunes',
    brand: 'nunes',
    sede: 'NUNES',
    name: 'Nunes Store',
    address: 'Dirección por confirmar',
    city: 'Punto Fijo, Edo. Falcón',
  },
]

/** Nombre visible de cada sede del inventario (stock_actual.sede) */
export const SEDE_LABELS = {
  CENTRO: 'La Bolívar',
  ZAMORA: 'La Zamora',
  DORAL: 'El Doral',
  VIRTUDES: 'Las Virtudes',
  SAMBIL: 'Sambil',
  NUNES: 'Nunes Store',
  JRZ: 'JRZ',
  MOVISTAR: 'Movistar',
}

export function storesForBrand(brandId) {
  return STORES.filter((s) => s.brand === brandId)
}

export function sedeOfStore(storeId) {
  return STORES.find((s) => s.id === storeId)?.sede || null
}

export function sedeLabel(sede) {
  return SEDE_LABELS[sede] || sede
}
