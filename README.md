# El Palacio de los Detalles · Nunes Store

Tienda online de dos marcas con vista **cliente** y panel **admin**. Frontend React + Vite, API Express + PostgreSQL.

## Arrancar

```bash
npm install
npm run dev
```

Eso levanta la **API** (`http://127.0.0.1:3001`) y la **web** (`http://localhost:5173`).
Al iniciar, la API crea sola el esquema `tienda` en la base de datos y el usuario administrador.

Configura `.env` (ver `.env.example`).

### Datos

| Qué | Dónde |
|-----|-------|
| Productos y existencias (solo lectura) | `inventario_v2.productos` y `inventario_v2.stock_actual` |
| Usuarios, sesiones, pedidos, postulaciones, comentarios, banners y cuentas de pago | esquema `tienda` |
| Imágenes de productos | Supabase Storage `imagenes_producto/imagenes/{codigo}.jpg` |
| Bolsa de compra | navegador del cliente |

## Rutas

| Ruta | Qué hace |
|------|----------|
| `/` | Inicio: banner, muestra del catálogo, tiendas, marcas, nosotros |
| `/catalogo` | Catálogo con filtros (solo productos con existencia) |
| `/producto/:id` | Ficha, zoom, relacionados y comentarios |
| `/unete` | Postulación con currículum (PDF o imagen) |
| `/login` | Entrar o crear cuenta |
| `/cuenta` | Perfil, bolsa e historial (cliente) |
| `/checkout` | Pago (bolívares o divisas −25%) y entrega (retiro o delivery) |
| `/admin` | Pedidos con existencias por sede, postulaciones, banner y métodos de pago |

`?tienda=nunes` o `?tienda=palacio` en cualquier URL abre esa tienda.

## Cuentas

- **Admin:** `ADMIN_EMAIL` / `ADMIN_PASSWORD` del `.env`. Para cambiar la contraseña, edítala en `.env` y reinicia la API.
- **Cliente de prueba** (solo si `DEMO_CLIENT=1`): `cliente@palacio.com` / `cliente123`.
- Los clientes reales crean su cuenta en `/login` → «Crear cuenta».

## Seguridad

- Consultas SQL siempre parametrizadas; entradas validadas y con longitud máxima.
- Contraseñas cifradas con scrypt; sesión en cookie `HttpOnly` + `SameSite=Strict`.
- Protección CSRF (cabecera `X-CSRF` + control de origen) y CORS restringido.
- Bloqueo de cuenta tras 8 intentos fallidos (15 min) y límites de peticiones por IP.
- Los pedidos se recalculan en el servidor (precio, existencia, envío, descuento, tasa BCV).
- Archivos verificados por su contenido real (PDF, JPG, PNG, WEBP; nunca SVG).
- Cabeceras de seguridad (Helmet) y CSP estricta en `npm run preview`.

Probar los ataques más comunes contra la API (con `npm run dev` en marcha y `DEMO_CLIENT=1`):

```bash
powershell -ExecutionPolicy Bypass -File scripts\prueba-seguridad.ps1
```

Ejecutarlo dos veces seguidas activa los límites de peticiones (respuestas 429); es lo esperado.

### Antes de publicar

1. Rota la `SUPABASE_SERVICE_ROLE_KEY` si alguna vez se compartió.
2. Usa un usuario de base de datos propio en vez de `postgres` (ver `server/sql/`).
3. Sirve la web con HTTPS y pon `COOKIE_SECURE=1`, `DEMO_CLIENT=0` y tu dominio en `ALLOWED_ORIGINS`.
