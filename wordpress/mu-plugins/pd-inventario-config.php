<?php
/**
 * Datos de conexión del sincronizador de inventario. Viven fuera de public_html para que no
 * queden en la carpeta pública ni en copias del tema o plugins.
 */
$pd_inv_config = dirname( ABSPATH ) . '/private_html/pd-inventario-config.php';
if ( is_readable( $pd_inv_config ) ) {
	require_once $pd_inv_config;
}
unset( $pd_inv_config );
