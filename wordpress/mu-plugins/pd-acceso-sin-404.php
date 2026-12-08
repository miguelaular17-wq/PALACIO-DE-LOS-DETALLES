<?php
/**
 * All-In-One WP Security oculta wp-login.php y responde 404. Los enlaces de WordPress que apuntan ahí
 * (restablecer contraseña, recuperar contraseña, después de cerrar sesión) se llevan a las páginas
 * equivalentes de WooCommerce. Va como mu-plugin para actuar antes de que el plugin de seguridad cargue.
 */

defined( 'ABSPATH' ) || exit;

if ( 'GET' === ( isset( $_SERVER['REQUEST_METHOD'] ) ? $_SERVER['REQUEST_METHOD'] : '' )
	&& isset( $_SERVER['SCRIPT_NAME'] ) && 'wp-login.php' === basename( $_SERVER['SCRIPT_NAME'] ) ) {

	$pd_accion  = isset( $_GET['action'] ) ? (string) $_GET['action'] : '';
	$pd_cuenta  = home_url( '/mi-cuenta/' );
	$pd_destino = '';

	if ( in_array( $pd_accion, array( 'rp', 'resetpass' ), true ) && isset( $_GET['key'], $_GET['login'] ) ) {
		$pd_destino = $pd_cuenta . 'lost-password/?key=' . rawurlencode( (string) $_GET['key'] ) . '&login=' . rawurlencode( (string) $_GET['login'] );
	} elseif ( in_array( $pd_accion, array( 'lostpassword', 'retrievepassword' ), true ) ) {
		$pd_destino = $pd_cuenta . 'lost-password/';
	} elseif ( isset( $_GET['loggedout'] ) || ( 'logout' === $pd_accion && ! isset( $_GET['_wpnonce'] ) ) ) {
		$pd_destino = $pd_cuenta;
	}

	if ( $pd_destino ) {
		header( 'Location: ' . $pd_destino, true, 302 );
		exit;
	}
}
