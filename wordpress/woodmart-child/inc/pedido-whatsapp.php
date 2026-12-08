<?php
/**
 * Botón "Enviar pedido por WhatsApp" en la página de pedido recibido y en Mi cuenta → Ver pedido.
 * El mensaje sale ya escrito con el pedido; el cliente adjunta la captura del pago en el chat
 * (WhatsApp no permite adjuntar imágenes desde un enlace).
 */

defined( 'ABSPATH' ) || exit;

/**
 * Números del call center, con código de país y sin "+". Cada pedido se asigna a uno de forma alterna
 * según su número, así la carga se reparte y el mismo pedido siempre va al mismo agente.
 */
const PD_WHATSAPP_PEDIDOS = array( '584126615441', '584246150992' );

function pd_whatsapp_numero( WC_Order $pedido ) {
	return PD_WHATSAPP_PEDIDOS[ $pedido->get_id() % count( PD_WHATSAPP_PEDIDOS ) ];
}

/** Productos que se listan en el mensaje; el resto se resume para no pasar el límite de la URL. */
const PD_WHATSAPP_MAX_PRODUCTOS = 30;

function pd_whatsapp_texto_plano( $html ) {
	$texto = html_entity_decode( wp_strip_all_tags( (string) $html ), ENT_QUOTES, 'UTF-8' );
	return trim( preg_replace( '/\s+/u', ' ', str_replace( "\xc2\xa0", ' ', $texto ) ) );
}

/**
 * Cédula o RIF guardado por el campo extra del checkout, si existe.
 */
function pd_whatsapp_cedula( WC_Order $pedido ) {
	foreach ( $pedido->get_meta_data() as $meta ) {
		$clave = strtolower( (string) $meta->key );
		if ( ( false !== strpos( $clave, 'cedula' ) || false !== strpos( $clave, 'rif' ) ) && is_scalar( $meta->value ) && '' !== trim( (string) $meta->value ) ) {
			return trim( (string) $meta->value );
		}
	}
	return '';
}

function pd_whatsapp_mensaje( WC_Order $pedido ) {
	$lineas   = array();
	$lineas[] = sprintf( 'Hola, acabo de hacer el pedido *#%s* en El Palacio de los Detalles.', $pedido->get_order_number() );
	$lineas[] = '';
	$lineas[] = '*Productos*';

	$items = $pedido->get_items();
	$n     = 0;
	foreach ( $items as $item ) {
		if ( ++$n > PD_WHATSAPP_MAX_PRODUCTOS ) {
			$lineas[] = sprintf( '… y %d productos más (ver pedido #%s)', count( $items ) - PD_WHATSAPP_MAX_PRODUCTOS, $pedido->get_order_number() );
			break;
		}
		$producto = $item->get_product();
		$sku      = $producto ? $producto->get_sku() : '';
		$lineas[] = sprintf(
			'%d × %s%s — %s',
			$item->get_quantity(),
			pd_whatsapp_texto_plano( $item->get_name() ),
			$sku ? ' (' . $sku . ')' : '',
			pd_whatsapp_texto_plano( $pedido->get_formatted_line_subtotal( $item ) )
		);
	}

	$lineas[] = '';
	$lineas[] = 'Subtotal: ' . pd_whatsapp_texto_plano( $pedido->get_subtotal_to_display() );

	$entrega = pd_whatsapp_texto_plano( $pedido->get_shipping_method() );
	if ( '' !== $entrega ) {
		$lineas[] = 'Entrega: ' . $entrega;
	}
	if ( (float) $pedido->get_discount_total() > 0 ) {
		$lineas[] = 'Descuento: -' . pd_whatsapp_texto_plano( wc_price( $pedido->get_discount_total(), array( 'currency' => $pedido->get_currency() ) ) );
	}
	$lineas[] = '*Total: ' . pd_whatsapp_texto_plano( $pedido->get_formatted_order_total() ) . '*';
	$lineas[] = 'Pago: ' . pd_whatsapp_texto_plano( $pedido->get_payment_method_title() );

	$lineas[] = '';
	$nombre   = trim( $pedido->get_billing_first_name() . ' ' . $pedido->get_billing_last_name() );
	if ( '' !== $nombre ) {
		$lineas[] = 'Cliente: ' . $nombre;
	}
	if ( $pedido->get_billing_phone() ) {
		$lineas[] = 'Teléfono: ' . $pedido->get_billing_phone();
	}
	$cedula = pd_whatsapp_cedula( $pedido );
	if ( '' !== $cedula ) {
		$lineas[] = 'Cédula/RIF: ' . $cedula;
	}

	$lineas[] = '';
	$lineas[] = 'Adjunto la captura del pago.';

	return implode( "\n", $lineas );
}

function pd_whatsapp_boton( $pedido_id ) {
	$pedido = wc_get_order( $pedido_id );
	if ( ! $pedido || $pedido->has_status( array( 'failed', 'cancelled', 'refunded', 'completed' ) ) ) {
		return;
	}

	$url = 'https://wa.me/' . pd_whatsapp_numero( $pedido ) . '?text=' . rawurlencode( pd_whatsapp_mensaje( $pedido ) );
	?>
	<section class="pd-wa-pedido">
		<div class="pd-wa-pedido__texto">
			<h3 class="pd-wa-pedido__titulo">Confirma tu pedido por WhatsApp</h3>
			<ol class="pd-wa-pedido__pasos">
				<li>Realiza el pago y toma una <strong>captura del comprobante</strong>.</li>
				<li>Pulsa el botón: se abrirá WhatsApp con tu pedido ya escrito.</li>
				<li><strong>Adjunta la captura</strong> en el chat y envía el mensaje.</li>
			</ol>
		</div>
		<a class="pd-wa-pedido__boton" href="<?php echo esc_url( $url ); ?>" target="_blank" rel="noopener">
			<svg viewBox="0 0 32 32" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M16.04 3C9.4 3 4 8.36 4 14.96c0 2.12.56 4.18 1.62 6L4 29l8.27-1.6a12.1 12.1 0 0 0 3.77.6C22.67 28 28 22.64 28 16.04 28 9.43 22.67 3 16.04 3Zm0 22.8c-1.2 0-2.38-.2-3.5-.6l-.25-.09-4.9.95.97-4.75-.16-.26a10.6 10.6 0 0 1-1.62-5.6c0-5.86 4.82-10.62 10.75-10.62 5.92 0 10.62 4.77 10.62 10.62 0 5.86-4.7 10.35-10.62 10.35Zm5.82-7.77c-.32-.16-1.89-.93-2.18-1.04-.3-.11-.5-.16-.72.16-.21.32-.83 1.04-1.01 1.25-.19.21-.37.24-.69.08-.32-.16-1.35-.5-2.57-1.58-.95-.84-1.6-1.88-1.78-2.2-.19-.32-.02-.49.14-.65.14-.14.32-.37.48-.56.16-.19.21-.32.32-.53.11-.21.05-.4-.03-.56-.08-.16-.72-1.72-.98-2.36-.26-.62-.52-.53-.72-.54h-.61c-.21 0-.56.08-.85.4-.29.32-1.12 1.09-1.12 2.66s1.15 3.08 1.31 3.3c.16.21 2.26 3.44 5.47 4.83.77.33 1.36.52 1.83.67.77.24 1.47.21 2.02.13.62-.09 1.89-.77 2.16-1.51.27-.75.27-1.38.19-1.51-.08-.13-.29-.21-.61-.37Z"/></svg>
			Enviar pedido por WhatsApp
		</a>
	</section>
	<?php
}
add_action( 'woocommerce_thankyou', 'pd_whatsapp_boton', 5 );
add_action( 'woocommerce_view_order', 'pd_whatsapp_boton', 5 );

/**
 * El plugin OneClick WhatsApp Order reemplazaba el mensaje de pedido recibido por su propio bloque con otro
 * botón de WhatsApp para lo mismo. Se quita y queda un único saludo con el nombre del cliente.
 */
function pd_whatsapp_quitar_bloque_oneclick() {
	remove_filter( 'woocommerce_thankyou_order_received_text', 'wa_order_thank_you_override', 10 );
}
add_action( 'after_setup_theme', 'pd_whatsapp_quitar_bloque_oneclick' );

add_filter( 'pre_option_wa_order_option_enable_button_thank_you', static function () {
	return 'no';
} );

function pd_whatsapp_texto_recibido( $texto, $pedido ) {
	if ( ! $pedido instanceof WC_Order ) {
		return $texto;
	}
	$nombre = trim( $pedido->get_billing_first_name() );
	return sprintf(
		'<span class="pd-gracias__titulo">¡Gracias por tu compra%s!</span><span class="pd-gracias__texto">Recibimos tu pedido. Te contactaremos por WhatsApp para concretarlo.</span>',
		$nombre ? ', ' . esc_html( ucfirst( $nombre ) ) : ''
	);
}
add_filter( 'woocommerce_thankyou_order_received_text', 'pd_whatsapp_texto_recibido', 20, 2 );
