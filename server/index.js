import 'dotenv/config'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import { migrate, pool } from './db.js'
import { csrfGuard, loadUser, startSessionCleanup } from './security.js'
import catalogRoutes from './routes/catalog.js'
import authRoutes, { seedUsers } from './routes/auth.js'
import configRoutes from './routes/config.js'
import pedidosRoutes from './routes/pedidos.js'
import postulacionesRoutes from './routes/postulaciones.js'
import comentariosRoutes from './routes/comentarios.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const isProd = process.env.NODE_ENV === 'production'
const PORT = Number(process.env.PORT || process.env.API_PORT || 3001)
const HOST = process.env.API_HOST || (isProd ? '0.0.0.0' : '127.0.0.1')
const ALLOWED_ORIGINS = (
  process.env.ALLOWED_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173'
)
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean)

const app = express()

app.disable('x-powered-by')
app.set('trust proxy', isProd ? 1 : 'loopback')

app.use(
  helmet({
    // Las fotos del catálogo viven en Supabase Storage (otro origen).
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        "default-src": ["'self'"],
        "script-src": ["'self'"],
        "style-src": ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        "font-src": ["'self'", 'https://fonts.gstatic.com'],
        "img-src": ["'self'", 'data:', 'blob:', 'https:'],
        "connect-src": [
          "'self'",
          'https://ve.dolarapi.com',
          'https://nominatim.openstreetmap.org',
          'https://*.supabase.co',
        ],
        "frame-ancestors": ["'none'"],
        "base-uri": ["'self'"],
        "form-action": ["'self'"],
        "object-src": ["'none'"],
        "upgrade-insecure-requests": null,
      },
    },
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }),
)
app.use(
  cors({
    origin: ALLOWED_ORIGINS,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'X-CSRF'],
    credentials: true,
    maxAge: 600,
  }),
)

app.use(
  '/api',
  rateLimit({
    windowMs: 60 * 1000,
    limit: 240,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Demasiadas solicitudes, intenta de nuevo en un minuto.' },
  }),
)

app.use('/api', (_req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})

app.use('/api', csrfGuard(ALLOWED_ORIGINS))
app.use('/api', loadUser)

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1')
    res.json({ ok: true })
  } catch (err) {
    console.error('[api] health:', err.message)
    res.status(503).json({ error: 'Base de datos no disponible' })
  }
})

app.use('/api', catalogRoutes)
app.use('/api', authRoutes)
app.use('/api', configRoutes)
app.use('/api', pedidosRoutes)
app.use('/api', postulacionesRoutes)
app.use('/api', comentariosRoutes)

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' })
})

const distDir = path.join(__dirname, '..', 'dist')
if (isProd) {
  app.use(express.static(distDir, { index: false, maxAge: '1h' }))
  app.get(/^(?!\/api).*/, (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'))
  })
}

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'El contenido enviado es demasiado grande' })
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Solicitud mal formada' })
  }
  console.error(`[api] ${req.method} ${req.path}:`, err.message)
  res.status(500).json({ error: 'Error interno del servidor' })
})

try {
  await migrate()
  await seedUsers()
  startSessionCleanup()
} catch (err) {
  console.error('[api] no se pudo preparar la base de datos:', err.message)
  process.exit(1)
}

app.listen(PORT, HOST, () => {
  console.log(`API inventario en http://${HOST}:${PORT}`)
})
