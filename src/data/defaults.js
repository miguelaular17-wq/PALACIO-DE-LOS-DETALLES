export const DEFAULT_BANNER = {
  slides: [
    {
      id: 'b1',
      image:
        'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?w=1800&q=80',
      title: 'Detalles que transforman',
      subtitle: 'Objetos para regalar, decorar y disfrutar cada día.',
    },
    {
      id: 'b2',
      image:
        'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=1800&q=80',
      title: 'Novedades de la semana',
      subtitle: 'Piezas nuevas que entran con criterio. Cuando se van, se van.',
    },
  ],
}

/** Etiqueta de existencia en las fichas del catálogo. `{n}` = unidades disponibles. */
export const DEFAULT_STOCK_BADGE = {
  mostrar: true,
  enStock: 'En stock',
  agotado: 'Agotado',
  pocas: '¡Quedan {n}!',
  umbral: 0,
  fondo: '#1f6b45',
  texto: '#ffffff',
}

export const DEFAULT_BANNER_NUNES = {
  slides: [
    {
      id: 'n1',
      image:
        'https://images.unsplash.com/photo-1519689680058-324335c77eba?w=1800&q=80',
      title: 'Pequeños detalles para grandes momentos',
      subtitle: 'Todo para bebés y niños, elegido con cariño.',
    },
    {
      id: 'n2',
      image:
        'https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?w=1800&q=80',
      title: 'Juguetes que acompañan',
      subtitle: 'Para jugar, aprender y regalar en cada etapa.',
    },
    {
      id: 'n3',
      image:
        'https://images.unsplash.com/photo-1544126592-807ade215a0b?w=1800&q=80',
      title: 'Suave como su primer día',
      subtitle: 'Ropita, mantas y artículos para el bebé.',
    },
  ],
}
