<?php
/**
 * Enqueue script and styles for child theme
 */
function woodmart_child_enqueue_styles() {
	// La versión cambia cada vez que se edita style.css, así nadie ve una copia vieja en caché.
	$version = filemtime( get_stylesheet_directory() . '/style.css' );
	wp_enqueue_style( 'child-style', get_stylesheet_directory_uri() . '/style.css', array( 'woodmart-style' ), $version );
}
add_action( 'wp_enqueue_scripts', 'woodmart_child_enqueue_styles', 1000 );

require_once get_stylesheet_directory() . '/inc/pedido-whatsapp.php';
require_once get_stylesheet_directory() . '/inc/checkout-entrega.php';

/**
 * Estilos de la pantalla de pedidos del panel (lista y edición, con o sin HPOS).
 */
function woodmart_child_estilos_pedidos_admin() {
	$pantalla = function_exists( 'get_current_screen' ) ? get_current_screen() : null;
	if ( ! $pantalla || ! in_array( $pantalla->id, array( 'shop_order', 'edit-shop_order', 'woocommerce_page_wc-orders' ), true ) ) {
		return;
	}
	$archivo = get_stylesheet_directory() . '/admin-pedidos.css';
	wp_enqueue_style( 'pd-admin-pedidos', get_stylesheet_directory_uri() . '/admin-pedidos.css', array(), filemtime( $archivo ) );
}
add_action( 'admin_enqueue_scripts', 'woodmart_child_estilos_pedidos_admin', 100 );

/**
 * El descuento por pagar en divisas es del 25%; la etiqueta de Advanced Woo Labels traía un -30% fijo.
 */
function woodmart_child_label_descuento_divisa( $text ) {
	return preg_replace( '/^(\s*-?\s*)30(\s*%\s*)$/', '${1}25${2}', $text );
}
add_filter( 'awl_label_text', 'woodmart_child_label_descuento_divisa' );

/**
 * Las miniaturas del catálogo están recortadas a 4:3 y las fotos son verticales, así que se pierde
 * media foto. Se sirve el tamaño woocommerce_single (sin recorte, ya generado para cada imagen).
 */
function woodmart_child_miniatura_sin_recorte( $image, $attachment_id, $size ) {
	if ( is_admin() || 'woocommerce_thumbnail' !== $size ) {
		return $image;
	}
	$sin_recorte = image_downsize( $attachment_id, 'woocommerce_single' );
	return $sin_recorte ? $sin_recorte : $image;
}
add_filter( 'wp_get_attachment_image_src', 'woodmart_child_miniatura_sin_recorte', 20, 3 );

/**
 * Corrige textos de la traducción de Woodmart (errata "Registarse" y frases sin traducir).
 */
function woodmart_child_textos_tema( $translation, $text, $domain ) {
	if ( 'Registarse' === $translation ) {
		return 'Registrarse';
	}
	if ( 'woodmart' !== $domain ) {
		return $translation;
	}
	$cambios = array(
		'Or login with' => 'O entra con',
		'Or'            => 'o',
	);
	return isset( $cambios[ $translation ] ) ? $cambios[ $translation ] : $translation;
}
add_filter( 'gettext', 'woodmart_child_textos_tema', 20, 3 );

/**
 * El título "Registarse" de la página de cuenta viene de las opciones del tema, no de una traducción.
 */
function woodmart_child_corrige_titulo_registro() {
	if ( ! function_exists( 'is_account_page' ) || ! is_account_page() || is_user_logged_in() ) {
		return;
	}
	?>
	<script>
	document.querySelectorAll('.wd-login-title').forEach(function (h) {
		if (h.textContent.trim() === 'Registarse') { h.textContent = 'Registrarse'; }
	});
	document.querySelectorAll('[data-reg-title="Registarse"]').forEach(function (b) {
		b.setAttribute('data-reg-title', 'Registrarse');
	});
	</script>
	<?php
}
add_action( 'wp_footer', 'woodmart_child_corrige_titulo_registro', 5 );

/**
 * Sedes de la tienda: pie de página y "Retiro en tienda" del checkout.
 */
function woodmart_child_sedes() {
	return array(
		'bolivar'  => array( 'La Bolívar', 'Av. Bolívar, Edificio Latina, Local J, Sector Centro' ),
		'zamora'   => array( 'La Zamora', 'Calle Zamora con esquina Callejón Ricaurte' ),
		'doral'    => array( 'El Doral', 'Av. Girardot, C.C. Empresarial Doral, Nivel PB, Local N9, Urb. Santa Irene' ),
		'virtudes' => array( 'Las Virtudes', 'Av. 6, C.C. Las Virtudes, Nivel PB, Local H-6, Sector Maraven' ),
		'sambil'   => array( 'Sambil', 'Av. Intercomunal Alí Primera, C.C. Sambil Paraguaná, Planta Baja, Local L-114, Sector Hato Nuevo' ),
	);
}

function woodmart_child_sedes_html() {
	$html = '<ul class="pd-sedes">';
	foreach ( woodmart_child_sedes() as $sede ) {
		list( $nombre, $direccion ) = $sede;
		$mapa  = 'https://www.google.com/maps/search/?api=1&query=' . rawurlencode( $direccion . ', Punto Fijo, Falcón, Venezuela' );
		$html .= '<li class="pd-sede">';
		$html .= '<span class="pd-sede__nombre">' . esc_html( $nombre ) . '</span>';
		$html .= '<span class="pd-sede__dir">' . esc_html( $direccion ) . '</span>';
		$html .= '<a class="pd-sede__mapa" href="' . esc_url( $mapa ) . '" target="_blank" rel="noopener">Cómo llegar</a>';
		$html .= '</li>';
	}
	return $html . '</ul>';
}

/**
 * Pie de página (plantilla Elementor 73413): lista de sedes completa y erratas corregidas.
 */
function woodmart_child_pie_de_pagina( $content, $widget ) {
	switch ( $widget->get_id() ) {
		case '2939c1ea':
			return woodmart_child_sedes_html();
		case '6c619978':
			return str_replace( 'Ubícanos en:', 'Nuestras sedes', $content );
		case '1279b9be':
			return str_replace( 'Envios', 'Envíos', $content );
		case '7602b0ad':
			return str_replace( 'SIGUENOS', 'SÍGUENOS', $content );
		case 'a57754c':
			return str_replace( 'IVERSIONES', 'INVERSIONES', $content );
	}
	return $content;
}
add_filter( 'elementor/widget/render_content', 'woodmart_child_pie_de_pagina', 10, 2 );
