-- Usuario de base de datos SOLO LECTURA para la API de la tienda.
-- La API nunca escribe en el inventario, así que no necesita más permisos.
-- Ejecutar como postgres:  psql -U postgres -d prueba -f server/sql/usuario-solo-lectura.sql
-- Luego en .env:  DB_USERNAME=tienda_web  DB_PASSWORD=<la contraseña que pongas abajo>

CREATE ROLE tienda_web LOGIN PASSWORD 'CAMBIA_ESTA_CONTRASENA_LARGA';

GRANT CONNECT ON DATABASE prueba TO tienda_web;
GRANT USAGE ON SCHEMA inventario_v2 TO tienda_web;
GRANT SELECT ON inventario_v2.productos, inventario_v2.stock_actual TO tienda_web;

ALTER ROLE tienda_web SET statement_timeout = '5s';
