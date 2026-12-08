import pg from 'pg'

const { Pool } = pg

/** Esquema del inventario (solo lectura) */
export const SCHEMA = process.env.DB_SCHEMA || process.env.INV_DB_SCHEMA || 'inventario_v2'
/** Esquema propio de la tienda web: usuarios, pedidos, postulaciones… */
export const APP_SCHEMA = process.env.APP_SCHEMA || 'tienda'

// Los nombres de esquema van interpolados en el SQL (no se pueden parametrizar),
// así que solo se aceptan identificadores simples.
for (const name of [SCHEMA, APP_SCHEMA]) {
  if (!/^[a-z_][a-z0-9_]{0,62}$/i.test(name)) {
    throw new Error(`Nombre de esquema inválido: ${name}`)
  }
}

/** En el pooler de Supabase el usuario debe ser postgres.<projectRef>. */
function supabaseProjectRef() {
  const fromUrl = String(process.env.SUPABASE_URL || '').match(
    /^https?:\/\/([a-z0-9]+)\.supabase\.co/i,
  )
  if (fromUrl) return fromUrl[1]
  for (const key of ['DB_USERNAME', 'INV_DB_USERNAME']) {
    const m = String(process.env[key] || '').match(/\.([a-z0-9]+)$/i)
    if (m) return m[1]
  }
  return ''
}

function resolveDbUser(rawUser, host) {
  const user = String(rawUser || 'postgres')
  if (!/pooler\.supabase\.com$/i.test(host)) return user
  if (user.includes('.')) return user
  const ref = supabaseProjectRef()
  if (!ref) {
    throw new Error(
      `En Supabase pooler el usuario debe ser "postgres.<projectRef>" (ej. postgres.hbhqbmzixgcvxkilwsau), no "${user}". Pon DB_USERNAME completo o SUPABASE_URL.`,
    )
  }
  return `${user}.${ref}`
}

function poolConfig(prefix, applicationName) {
  const host =
    process.env[`${prefix}HOST`] ||
    (prefix === 'INV_DB_' ? process.env.DB_HOST : null) ||
    'localhost'
  const remote = !['localhost', '127.0.0.1'].includes(host)
  const rawUser =
    process.env[`${prefix}USERNAME`] ||
    (prefix === 'INV_DB_' ? process.env.DB_USERNAME : null) ||
    'postgres'
  return {
    host,
    port: Number(
      process.env[`${prefix}PORT`] ||
        (prefix === 'INV_DB_' ? process.env.DB_PORT : null) ||
        5432,
    ),
    database:
      process.env[`${prefix}DATABASE`] ||
      (prefix === 'INV_DB_' ? process.env.DB_DATABASE : null) ||
      'prueba',
    user: resolveDbUser(rawUser, host),
    password:
      process.env[`${prefix}PASSWORD`] ||
      (prefix === 'INV_DB_' ? process.env.DB_PASSWORD : null) ||
      '',
    ssl: remote ? { rejectUnauthorized: false } : undefined,
    client_encoding: 'UTF8',
    application_name: applicationName,
    statement_timeout: 5000,
    query_timeout: 8000,
    connectionTimeoutMillis: 10000,
    max: 10,
  }
}

/** Conexión con permiso de escritura para el esquema `tienda`. */
export const pool = new Pool(poolConfig('DB_', 'tienda-web-app'))

/**
 * Inventario: usa INV_DB_* si existe; si no, la misma conexión de la app.
 * En producción conviene INV_DB_* = usuario solo lectura.
 */
const hasInv = Boolean(process.env.INV_DB_HOST || process.env.INV_DB_USERNAME)
export const invPool = hasInv ? new Pool(poolConfig('INV_DB_', 'tienda-web-inv')) : pool

pool.on('error', (err) => {
  console.error('[db] error en cliente inactivo (app):', err.message)
})
if (invPool !== pool) {
  invPool.on('error', (err) => {
    console.error('[db] error en cliente inactivo (inv):', err.message)
  })
}

export async function migrate() {
  const s = APP_SCHEMA
  try {
    await pool.query(`
    CREATE SCHEMA IF NOT EXISTS ${s};

    CREATE TABLE IF NOT EXISTS ${s}.usuarios (
      id                BIGSERIAL PRIMARY KEY,
      email             TEXT NOT NULL UNIQUE,
      nombre            TEXT NOT NULL,
      telefono          TEXT NOT NULL DEFAULT '',
      cedula            TEXT NOT NULL DEFAULT '',
      direccion         TEXT NOT NULL DEFAULT '',
      rol               TEXT NOT NULL DEFAULT 'cliente' CHECK (rol IN ('cliente', 'admin')),
      password_hash     TEXT NOT NULL,
      intentos_fallidos INT NOT NULL DEFAULT 0,
      bloqueado_hasta   TIMESTAMPTZ,
      creado_en         TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS ${s}.sesiones (
      token_hash TEXT PRIMARY KEY,
      usuario_id BIGINT NOT NULL REFERENCES ${s}.usuarios(id) ON DELETE CASCADE,
      expira_en  TIMESTAMPTZ NOT NULL,
      creado_en  TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS sesiones_usuario_idx ON ${s}.sesiones (usuario_id);

    CREATE TABLE IF NOT EXISTS ${s}.pedidos (
      id             TEXT PRIMARY KEY,
      usuario_id     BIGINT NOT NULL REFERENCES ${s}.usuarios(id),
      tienda         TEXT NOT NULL,
      estado         TEXT NOT NULL DEFAULT 'pending'
                       CHECK (estado IN ('pending', 'verified', 'rejected', 'delivered')),
      datos          JSONB NOT NULL,
      creado_en      TIMESTAMPTZ NOT NULL DEFAULT now(),
      actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS pedidos_tienda_idx ON ${s}.pedidos (tienda, creado_en DESC);
    CREATE INDEX IF NOT EXISTS pedidos_usuario_idx ON ${s}.pedidos (usuario_id, creado_en DESC);

    CREATE TABLE IF NOT EXISTS ${s}.postulaciones (
      id          BIGSERIAL PRIMARY KEY,
      tienda      TEXT NOT NULL,
      nombre      TEXT NOT NULL,
      email       TEXT NOT NULL,
      telefono    TEXT NOT NULL,
      ciudad      TEXT NOT NULL DEFAULT '',
      area        TEXT NOT NULL,
      experiencia TEXT NOT NULL DEFAULT '',
      mensaje     TEXT NOT NULL DEFAULT '',
      cv_nombre   TEXT NOT NULL,
      cv_tipo     TEXT NOT NULL,
      cv_datos    BYTEA NOT NULL,
      estado      TEXT NOT NULL DEFAULT 'nueva'
                    CHECK (estado IN ('nueva', 'revisada', 'contacto', 'descartada')),
      creado_en   TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS postulaciones_tienda_idx ON ${s}.postulaciones (tienda, creado_en DESC);

    CREATE TABLE IF NOT EXISTS ${s}.comentarios (
      id          BIGSERIAL PRIMARY KEY,
      producto_id BIGINT NOT NULL,
      usuario_id  BIGINT REFERENCES ${s}.usuarios(id) ON DELETE SET NULL,
      nombre      TEXT NOT NULL,
      texto       TEXT NOT NULL,
      creado_en   TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS comentarios_producto_idx ON ${s}.comentarios (producto_id, creado_en DESC);

    CREATE TABLE IF NOT EXISTS ${s}.config (
      clave          TEXT PRIMARY KEY,
      valor          JSONB NOT NULL,
      actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `)
  } catch (err) {
    const msg = String(err?.message || err)
    if (/read-only transaction/i.test(msg)) {
      throw new Error(
        'DB_USERNAME es de solo lectura. En Render, DB_* debe ser un usuario con permiso de escritura en el esquema "tienda" (p. ej. postgres). El inventario puede ir en INV_DB_* con el usuario de solo lectura.',
      )
    }
    throw err
  }
}
