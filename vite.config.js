import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(self), payment=()',
}

// En desarrollo Vite necesita scripts inline (recarga en caliente), por eso la
// CSP estricta solo se aplica al build (npm run preview / producción).
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' https://ve.dolarapi.com https://nominatim.openstreetmap.org",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ')

const apiProxy = {
  '/api': {
    target: 'http://127.0.0.1:3001',
    changeOrigin: true,
    xfwd: true,
  },
}

export default defineConfig({
  plugins: [react()],
  server: {
    headers: SECURITY_HEADERS,
    proxy: apiProxy,
  },
  preview: {
    headers: { ...SECURITY_HEADERS, 'Content-Security-Policy': CSP },
    proxy: apiProxy,
  },
})
