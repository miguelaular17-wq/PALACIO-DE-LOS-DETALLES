export const BRANDS = {
  palacio: {
    id: 'palacio',
    name: 'El Palacio de los Detalles',
    shortName: 'El Palacio',
    switchLabel: 'El Palacio de los Detalles',
    switchHint: 'Regalos y detalles',
    logo: '/logo.png',
    logoWide: false,
    favicon: '/logo.png',
    themeColor: '#e2188a',
    heroCta: 'Conocer la tienda',
    preview: {
      eyebrow: 'Para empezar',
      title: 'Una muestra del catálogo',
      note: 'Mira unas piezas y entra al catálogo completo para filtrar y elegir con calma.',
    },
    catalog: {
      eyebrow: 'Catálogo',
      title: 'Elige con calma',
    },
    lines: {
      eyebrow: 'Selección',
      title: 'Marcas',
      note: 'Marcas que encuentras en nuestras tiendas.',
      items: ['Samsung', 'Infinix', 'Apple', 'Honor', 'Cubot', 'Cubitt', 'Maxglow', 'Salome'],
    },
    about: {
      title: 'Acerca de nosotros',
      text: 'En El Palacio de los Detalles reunimos objetos pensados para el día a día y para regalar: luz, textura, forma y color. Cada pieza entra porque aporta algo concreto, no por rellenar.',
      aside: ['Regalos con intención.', 'Decoración útil.', 'Atención cercana.'],
    },
  },
  nunes: {
    id: 'nunes',
    name: 'Nunes Store',
    shortName: 'Nunes',
    switchLabel: 'Nunes Store',
    switchHint: 'Bebés y niños',
    logo: '/nunes-logo.png',
    logoWide: true,
    favicon: '/nunes-logo.png',
    themeColor: '#f2706b',
    heroCta: 'Conocer Nunes',
    preview: {
      eyebrow: 'Bebés y niños',
      title: 'Lo más querido de la tienda',
      note: 'Juguetes, ropita y todo para el bebé. Entra al catálogo para ver todo lo disponible.',
    },
    catalog: {
      eyebrow: 'Catálogo Nunes',
      title: 'Para los más pequeños',
    },
    lines: {
      eyebrow: 'Nuestras líneas',
      title: 'Lo que encuentras',
      note: 'Todo lo que acompaña cada etapa, desde el primer día hasta el colegio.',
      items: ['Bebé', 'Juguetería', 'Útiles escolares', 'Conjuntos', 'Uniformes'],
    },
    about: {
      title: 'Acerca de Nunes',
      text: 'En Nunes Store reunimos lo que acompaña cada etapa de los más pequeños: artículos para bebé, juguetes, ropita y útiles escolares. Elegimos piezas cómodas, seguras y que den gusto regalar.',
      aside: ['Juguetes que duran.', 'Ropita suave.', 'Regalos para cada etapa.'],
    },
  },
}

export const BRAND_IDS = Object.keys(BRANDS)
export const DEFAULT_BRAND = 'palacio'
