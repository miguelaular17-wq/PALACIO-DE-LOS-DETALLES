import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

// Fix default marker icons in Vite bundling
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png'
import markerIcon from 'leaflet/dist/images/marker-icon.png'
import markerShadow from 'leaflet/dist/images/marker-shadow.png'

const DefaultIcon = L.icon({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
})
L.Marker.prototype.options.icon = DefaultIcon

// Caracas centro por defecto (pago móvil / VE)
const DEFAULT_CENTER = [10.4806, -66.9036]
const DEFAULT_ZOOM = 13

export default function MapPicker({ value, onChange }) {
  const mapRef = useRef(null)
  const mapInstance = useRef(null)
  const markerRef = useRef(null)
  const [locating, setLocating] = useState(false)
  const [geoError, setGeoError] = useState('')

  useEffect(() => {
    if (mapInstance.current || !mapRef.current) return undefined

    const start = value?.lat && value?.lng ? [value.lat, value.lng] : DEFAULT_CENTER
    const map = L.map(mapRef.current, {
      center: start,
      zoom: value?.lat ? 16 : DEFAULT_ZOOM,
      scrollWheelZoom: true,
    })

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map)

    map.on('click', async (e) => {
      const { lat, lng } = e.latlng
      placeMarker(map, lat, lng)
      const label = await reverseGeocode(lat, lng)
      onChange?.({ lat, lng, label })
    })

    if (value?.lat && value?.lng) {
      placeMarker(map, value.lat, value.lng)
    }

    mapInstance.current = map

    // Leaflet needs a tick after mount in flex layouts
    setTimeout(() => map.invalidateSize(), 80)

    return () => {
      map.remove()
      mapInstance.current = null
      markerRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const map = mapInstance.current
    if (!map || !value?.lat || !value?.lng) return
    placeMarker(map, value.lat, value.lng)
    map.setView([value.lat, value.lng], Math.max(map.getZoom(), 15))
  }, [value?.lat, value?.lng])

  function placeMarker(map, lat, lng) {
    if (markerRef.current) {
      markerRef.current.setLatLng([lat, lng])
    } else {
      markerRef.current = L.marker([lat, lng], { draggable: true }).addTo(map)
      markerRef.current.on('dragend', async () => {
        const pos = markerRef.current.getLatLng()
        const label = await reverseGeocode(pos.lat, pos.lng)
        onChange?.({ lat: pos.lat, lng: pos.lng, label })
      })
    }
  }

  function useMyLocation() {
    if (!navigator.geolocation) {
      setGeoError('Tu navegador no permite geolocalización')
      return
    }
    setLocating(true)
    setGeoError('')
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude
        const lng = pos.coords.longitude
        const map = mapInstance.current
        if (map) {
          map.setView([lat, lng], 16)
          placeMarker(map, lat, lng)
        }
        const label = await reverseGeocode(lat, lng)
        onChange?.({ lat, lng, label })
        setLocating(false)
      },
      () => {
        setGeoError('No se pudo obtener tu ubicación')
        setLocating(false)
      },
      { enableHighAccuracy: true, timeout: 12000 },
    )
  }

  return (
    <div className="map-picker">
      <div className="map-picker__toolbar">
        <p>Toca el mapa o arrastra el pin para marcar el punto de entrega.</p>
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={useMyLocation}
          disabled={locating}
        >
          {locating ? 'Localizando…' : 'Usar mi ubicación'}
        </button>
      </div>
      <div ref={mapRef} className="map-picker__canvas" role="application" aria-label="Mapa de entrega" />
      {value?.lat != null && (
        <p className="map-picker__coords">
          Pin: {value.lat.toFixed(5)}, {value.lng.toFixed(5)}
        </p>
      )}
      {geoError && <p className="login-error">{geoError}</p>}
    </div>
  )
}

async function reverseGeocode(lat, lng) {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=es`
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
    })
    if (!res.ok) return `${lat.toFixed(5)}, ${lng.toFixed(5)}`
    const data = await res.json()
    return data.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`
  } catch {
    return `${lat.toFixed(5)}, ${lng.toFixed(5)}`
  }
}
