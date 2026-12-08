# Pruebas de seguridad de la API (requiere 'npm run dev' en marcha y DEMO_CLIENT=1).
# Uso: powershell -ExecutionPolicy Bypass -File scripts\prueba-seguridad.ps1
$ErrorActionPreference = 'Stop'
$B = 'http://localhost:5173'
$root = Split-Path -Parent $PSScriptRoot
$adminPass = ((Get-Content "$root\.env" | Where-Object { $_ -like 'ADMIN_PASSWORD=*' }) -split '=', 2)[1]

function Call($method, $path, $body = $null, $session = $null, [switch]$noCsrf, $origin = $null) {
  $h = @{}
  if ($method -ne 'GET' -and -not $noCsrf) { $h['X-CSRF'] = '1' }
  if ($origin) { $h['Origin'] = $origin }
  $p = @{ Uri = "$B$path"; Method = $method; Headers = $h; UseBasicParsing = $true }
  # PowerShell 5.1 guarda en la sesión las cabeceras de la petición anterior; se limpian.
  if ($session) { $session.Headers.Clear(); $p.WebSession = $session }
  if ($null -ne $body) { $p.Body = ($body | ConvertTo-Json -Depth 8 -Compress); $p.ContentType = 'application/json; charset=utf-8' }
  try {
    $r = Invoke-WebRequest @p
    return [pscustomobject]@{ code = [int]$r.StatusCode; body = $r.Content; headers = $r.Headers }
  } catch {
    $resp = $_.Exception.Response
    if (-not $resp) { throw }
    $sr = New-Object IO.StreamReader($resp.GetResponseStream())
    return [pscustomobject]@{ code = [int]$resp.StatusCode; body = $sr.ReadToEnd(); headers = $resp.Headers }
  }
}
function Show($label, $r, $expect) {
  $ok = if ($r.code -eq $expect) { 'OK ' } else { 'MAL' }
  $b = $r.body; if ($b.Length -gt 110) { $b = $b.Substring(0, 110) + '...' }
  "{0} {1,-52} HTTP {2}  {3}" -f $ok, $label, $r.code, $b
}
function NewSession { New-Object Microsoft.PowerShell.Commands.WebRequestSession }

$anon = NewSession
$cli = NewSession
$adm = NewSession

"=== Sesion y login ==="
Show 'me sin sesion (user null)' (Call GET '/api/auth/me' $null $anon) 200
Show 'login sin cabecera X-CSRF (CSRF)' (Call POST '/api/auth/login' @{ email = 'cliente@palacio.com'; password = 'cliente123' } $cli -noCsrf) 403
Show 'login desde web atacante (Origin evil)' (Call POST '/api/auth/login' @{ email = 'cliente@palacio.com'; password = 'cliente123' } $cli -origin 'https://evil.example') 403
Show 'SQLi en login: correo  x'' OR 1=1--' (Call POST '/api/auth/login' @{ email = "x' OR 1=1--"; password = 'a' } $anon) 401
Show 'SQLi en login: contrasena  '' OR ''1''=''1' (Call POST '/api/auth/login' @{ email = 'cliente@palacio.com'; password = "' OR '1'='1" } $anon) 401
$r = Call POST '/api/auth/login' @{ email = 'cliente@palacio.com'; password = 'cliente123' } $cli
Show 'login cliente correcto' $r 200
"    cookie: " + ($r.headers['Set-Cookie'] -replace 'sid=[^;]+', 'sid=***')
Show 'me con sesion de cliente' (Call GET '/api/auth/me' $null $cli) 200

"=== Cliente intentando rutas de admin ==="
Show 'cliente -> /admin/pedidos' (Call GET '/api/admin/pedidos?tienda=palacio' $null $cli) 403
Show 'cliente -> existencias por sede' (Call GET '/api/stock?ids=db-973' $null $cli) 403
Show 'cliente -> cambiar banner' (Call PUT '/api/admin/config/banner/palacio' @{ slides = @(@{ image = 'https://x.com/a.jpg' }) } $cli) 403
Show 'anonimo -> /admin/postulaciones' (Call GET '/api/admin/postulaciones?tienda=palacio' $null $anon) 401

"=== Pedidos: precios manipulados y reglas ==="
$prod = (Call GET '/api/productos?limit=1&tienda=palacio&q=ANKER' $null $anon).body | ConvertFrom-Json
$p = $prod.products[0]
"    producto: $($p.id) $($p.name)  precio real USD $($p.price)  stock $($p.stock)"
$order = @{
  tienda = 'palacio'; total = 0.01; subtotal = 0.01
  items = @(@{ id = $p.id; qty = 1; price = 0.01 })
  entrega = @{ tipo = 'retiro'; tiendaRetiro = 'bolivar' }
  pago = @{ metodo = 'binance'; referencia = 'TX123456'; pagador = 'test@test.com' }
  nota = '<script>alert(1)</script>'
}
$r = Call POST '/api/pedidos' $order $cli
Show 'pedido con precio falso 0.01' $r 201
if ($r.code -eq 201) { $o = ($r.body | ConvertFrom-Json).order; "    el servidor cobro: USD $($o.total)  (real $($p.price) - 25% = $([math]::Round($p.price*0.75,2)))  id $($o.id)"; $orderId = $o.id }
Show 'anonimo hace pedido' (Call POST '/api/pedidos' $order $anon) 401
$o2 = $order.Clone(); $o2.tienda = 'nunes'; $o2.entrega = @{ tipo = 'retiro'; tiendaRetiro = 'nunes' }
Show 'producto del Palacio pedido en Nunes' (Call POST '/api/pedidos' $o2 $cli) 400
$o3 = $order.Clone(); $o3.items = @(@{ id = $p.id; qty = 99 })
Show 'cantidad mayor a la existencia' (Call POST '/api/pedidos' $o3 $cli) 400
$o4 = $order.Clone(); $o4.entrega = @{ tipo = 'retiro'; tiendaRetiro = 'nunes' }
Show 'retiro en tienda de otra marca' (Call POST '/api/pedidos' $o4 $cli) 400
$o5 = $order.Clone(); $o5.items = @(@{ id = "1 OR 1=1"; qty = 1 })
Show 'SQLi en id de producto del pedido' (Call POST '/api/pedidos' $o5 $cli) 400

"=== Comentarios y XSS ==="
$pid0 = $p.dbId
Show 'anonimo comenta' (Call POST "/api/productos/$pid0/comentarios" @{ text = 'hola' } $anon) 401
$r = Call POST "/api/productos/$pid0/comentarios" @{ text = '<img src=x onerror=alert(1)> buen producto' } $cli
Show 'cliente comenta con HTML malicioso' $r 201
"    guardado como texto plano (React lo muestra escapado): " + (($r.body | ConvertFrom-Json).comment.text)
$commentId = ($r.body | ConvertFrom-Json).comment.id

"=== Postulaciones: archivos falsos ==="
$fakePdf = 'data:application/pdf;base64,' + [Convert]::ToBase64String([Text.Encoding]::ASCII.GetBytes('<html><script>alert(1)</script></html>'))
$app = @{ tienda = 'palacio'; name = 'Ana Test'; email = 'ana@test.com'; phone = '0414-5551234'; position = 'Delivery'; cv = @{ name = 'cv.pdf'; dataUrl = $fakePdf } }
Show 'HTML disfrazado de PDF' (Call POST '/api/postulaciones' $app $anon) 400
$svg = 'data:image/svg+xml;base64,' + [Convert]::ToBase64String([Text.Encoding]::ASCII.GetBytes('<svg onload="alert(1)"/>'))
$app.cv = @{ name = 'cv.svg'; dataUrl = $svg }
Show 'SVG con script' (Call POST '/api/postulaciones' $app $anon) 400
$app.cv = @{ name = '../../etc/passwd.png'; dataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==' }
Show 'PNG real (nombre con ../)' (Call POST '/api/postulaciones' $app $anon) 201

"=== Admin ==="
Show 'admin con contrasena vieja admin123' (Call POST '/api/auth/login' @{ email = 'admin@palacio.com'; password = 'admin123' } $adm) 401
Show 'admin con contrasena del .env' (Call POST '/api/auth/login' @{ email = 'admin@palacio.com'; password = $adminPass } $adm) 200
$r = Call GET '/api/admin/pedidos?tienda=palacio' $null $adm
Show 'admin ve pedidos del Palacio' $r 200
Show 'admin verifica pago' (Call PATCH "/api/admin/pedidos/$orderId" @{ estado = 'verified' } $adm) 200
Show 'admin estado inventado' (Call PATCH "/api/admin/pedidos/$orderId" @{ estado = 'pagado; DROP TABLE x' } $adm) 400
$apps = ((Call GET '/api/admin/postulaciones?tienda=palacio' $null $adm).body | ConvertFrom-Json).applications
"    postulacion guardada como: " + $apps[0].cv.name + " (" + $apps[0].cv.type + ")"
Show 'admin borra comentario' (Call DELETE "/api/admin/comentarios/$commentId" $null $adm) 200
Show 'admin borra postulacion de prueba' (Call DELETE "/api/admin/postulaciones/$($apps[0].id)" $null $adm) 200

"=== Fuerza bruta ==="
$rand = Get-Random -Maximum 999999
$bf = NewSession
Show 'registro de cuenta de prueba' (Call POST '/api/auth/register' @{ name = 'Victima'; email = "victima$rand@test.com"; password = 'ClaveSegura123' } $bf) 201
$codes = 1..9 | ForEach-Object { (Call POST '/api/auth/login' @{ email = "victima$rand@test.com"; password = "mala$_" } (NewSession)).code }
"    9 intentos con clave mala: " + ($codes -join ',')
Show 'clave correcta mientras esta bloqueada' (Call POST '/api/auth/login' @{ email = "victima$rand@test.com"; password = 'ClaveSegura123' } (NewSession)) 429
Show 'registro con clave corta' (Call POST '/api/auth/register' @{ name = 'X'; email = "otro$rand@test.com"; password = '123' } (NewSession)) 400

"=== Cierre de sesion ==="
Show 'logout cliente' (Call POST '/api/auth/logout' $null $cli) 200
Show 'cliente tras logout -> pedidos' (Call GET '/api/pedidos/mios?tienda=palacio' $null $cli) 401

