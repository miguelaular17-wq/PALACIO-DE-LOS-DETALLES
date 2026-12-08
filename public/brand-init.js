// Aplica el tema de la tienda antes de pintar la página (evita parpadeo de colores).
;(function () {
  try {
    var valid = { palacio: 1, nunes: 1 }
    var b =
      new URLSearchParams(location.search).get('tienda') ||
      localStorage.getItem('palacio-brand-v1')
    if (b && valid[b]) document.documentElement.dataset.brand = b
  } catch (e) {}
})()
