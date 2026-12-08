<?php
/**
 * Prueba local de la lectura del inventario con la base de .env.
 *   php scripts/probar-fuente-inventario.php [--produccion] [--json=salida.json]
 * Con --produccion usa las variables INV_DB_* (inventario real, solo lectura); si no, la copia local DB_*.
 */

define( 'PD_INV_STANDALONE', true );
require __DIR__ . '/../wordpress/pd-sincronizador-inventario/includes/class-pd-inventario-fuente.php';

$env = array();
foreach ( file( __DIR__ . '/../.env', FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES ) as $linea ) {
	if ( '#' !== $linea[0] && false !== strpos( $linea, '=' ) ) {
		list( $k, $v ) = explode( '=', $linea, 2 );
		$env[ trim( $k ) ] = trim( $v, " \t\"'" );
	}
}

$opciones   = getopt( '', array( 'json:', 'produccion' ) );
$produccion = isset( $opciones['produccion'] );
$p          = $produccion ? 'INV_DB_' : 'DB_';
$sedes      = array( 'CENTRO', 'ZAMORA', 'DORAL', 'VIRTUDES', 'SAMBIL' );

$inicio = microtime( true );
$fuente = new PD_Inventario_Fuente(
	array(
		'host'     => $env[ $p . 'HOST' ],
		'port'     => $env[ $p . 'PORT' ],
		'dbname'   => $env[ $p . 'DATABASE' ],
		'user'     => $env[ $p . 'USERNAME' ],
		'password' => $env[ $p . 'PASSWORD' ],
		'sslmode'  => $produccion ? 'require' : 'prefer',
		'schema'   => $env[ $p . 'SCHEMA' ] ?? 'inventario_v2',
	)
);
echo $produccion ? "Inventario de PRODUCCIÓN (solo lectura)\n" : "Copia local del inventario\n";
$productos = $fuente->productos( $sedes );

$con_imagen     = array_filter( $productos, fn( $p ) => '' !== $p['imagen'] );
$publicables    = array_filter( $con_imagen, fn( $p ) => $p['precio'] > 0 && $p['existencia'] > 0 );
$con_existencia = array_filter( $productos, fn( $p ) => $p['existencia'] > 0 );

printf( "Productos leídos: %d en %.1f s\n", count( $productos ), microtime( true ) - $inicio );
printf( "Con foto válida: %d · con existencia en las 5 tiendas: %d · con foto, precio y existencia: %d\n", count( $con_imagen ), count( $con_existencia ), count( $publicables ) );

foreach ( array( '194346519101', 'TG-03', 'ZARCILLO04' ) as $sku ) {
	foreach ( $productos as $p ) {
		if ( $p['codigos'][0] === $sku ) {
			printf( "  %s → precio %.2f · oferta %.2f · existencia %d · foto %s\n", $sku, $p['precio'], round( $p['precio'] * 0.75, 2 ), $p['existencia'], $p['imagen'] ? 'sí' : 'no' );
		}
	}
}

if ( isset( $opciones['json'] ) ) {
	file_put_contents( $opciones['json'], json_encode( $productos, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES ) );
	printf( "JSON guardado en %s (%.1f MB)\n", $opciones['json'], filesize( $opciones['json'] ) / 1048576 );
}
