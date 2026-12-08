<?php
/**
 * Checkout: ajustes sobre el fragmento de WPCode "checkout por partes" (campo jp_shipping_flow)
 * y sobre el cambio de moneda del fragmento "shortcodes con FOX plugin".
 */

defined( 'ABSPATH' ) || exit;

/** Opciones de "Tipo de entrega" que ya no se ofrecen. */
const PD_ENTREGA_DESACTIVADAS = array( 'local_delivery' );

/** Tarifas de "Delivery Local" (zonas de Punto Fijo y "otras ubicaciones locales"). */
const PD_TARIFAS_DESACTIVADAS = array( 'flat_rate:3', 'flat_rate:1', 'flat_rate:8', 'flat_rate:11', 'local_pickup:6' );

/** Tarifa de retiro en tienda; su etiqueta trae la dirección de una sola sede. */
const PD_TARIFA_RETIRO = 'local_pickup:5';

const PD_CAMPO_SEDE = 'pd_sede_retiro';

function pd_entrega_flujo() {
	return function_exists( 'jp_wc_get_selected_shipping_flow' ) ? jp_wc_get_selected_shipping_flow() : '';
}

/**
 * Sede elegida para retirar: formulario, AJAX del checkout o sesión.
 */
function pd_entrega_sede() {
	$sede = '';
	if ( isset( $_POST[ PD_CAMPO_SEDE ] ) ) {
		$sede = sanitize_key( wp_unslash( $_POST[ PD_CAMPO_SEDE ] ) );
	} elseif ( isset( $_POST['post_data'] ) ) {
		parse_str( wp_unslash( $_POST['post_data'] ), $datos );
		$sede = isset( $datos[ PD_CAMPO_SEDE ] ) ? sanitize_key( $datos[ PD_CAMPO_SEDE ] ) : '';
	} elseif ( function_exists( 'WC' ) && WC()->session ) {
		$sede = (string) WC()->session->get( PD_CAMPO_SEDE, '' );
	}
	return array_key_exists( $sede, woodmart_child_sedes() ) ? $sede : '';
}

function pd_entrega_guardar_sede_en_sesion( $post_data ) {
	if ( ! WC()->session ) {
		return;
	}
	parse_str( $post_data, $datos );
	$sede = isset( $datos[ PD_CAMPO_SEDE ] ) ? sanitize_key( $datos[ PD_CAMPO_SEDE ] ) : '';
	WC()->session->set( PD_CAMPO_SEDE, array_key_exists( $sede, woodmart_child_sedes() ) ? $sede : '' );
}
add_action( 'woocommerce_checkout_update_order_review', 'pd_entrega_guardar_sede_en_sesion', 6 );

/**
 * Quita las tarifas de delivery local y deja la etiqueta del retiro sin la dirección fija de El Doral.
 */
function pd_entrega_tarifas( $tarifas ) {
	foreach ( $tarifas as $clave => $tarifa ) {
		if ( in_array( $clave, PD_TARIFAS_DESACTIVADAS, true ) ) {
			unset( $tarifas[ $clave ] );
		} elseif ( PD_TARIFA_RETIRO === $clave ) {
			$tarifa->set_label( 'Retiro en tienda (sin costo)' );
		}
	}
	return $tarifas;
}
add_filter( 'woocommerce_package_rates', 'pd_entrega_tarifas', 110 );

/**
 * Selector de tienda, debajo de "Tipo de entrega", cuando se elige retirar.
 */
function pd_entrega_selector_sede() {
	if ( 'pickup' !== pd_entrega_flujo() ) {
		return;
	}
	$elegida = pd_entrega_sede();
	$sedes   = woodmart_child_sedes();
	?>
	<tr class="pd-sede-retiro-row">
		<th><label for="pd_sede_retiro">Tienda de retiro</label> <abbr class="required" title="obligatorio">*</abbr></th>
		<td>
			<select name="<?php echo esc_attr( PD_CAMPO_SEDE ); ?>" id="pd_sede_retiro" class="pd-sede-retiro" required>
				<option value="">Elige la tienda…</option>
				<?php foreach ( $sedes as $clave => $sede ) : ?>
					<option value="<?php echo esc_attr( $clave ); ?>" <?php selected( $elegida, $clave ); ?>><?php echo esc_html( $sede[0] ); ?></option>
				<?php endforeach; ?>
			</select>
			<?php if ( $elegida ) : ?>
				<small class="pd-sede-retiro__dir"><?php echo esc_html( $sedes[ $elegida ][1] . ', Punto Fijo' ); ?></small>
			<?php endif; ?>
		</td>
	</tr>
	<?php
}
add_action( 'woocommerce_review_order_before_shipping', 'pd_entrega_selector_sede', 6 );

function pd_entrega_validar() {
	$flujo = pd_entrega_flujo();
	if ( in_array( $flujo, PD_ENTREGA_DESACTIVADAS, true ) ) {
		wc_add_notice( 'El delivery local ya no está disponible. Elige retiro en tienda o envío nacional.', 'error' );
	}
	if ( 'pickup' === $flujo && ! pd_entrega_sede() ) {
		wc_add_notice( 'Elige la tienda donde vas a retirar tu pedido.', 'error' );
	}
}
add_action( 'woocommerce_checkout_process', 'pd_entrega_validar' );

/**
 * El pedido guarda la tienda elegida y la línea de envío la nombra (se ve en el admin, los correos y WhatsApp).
 */
function pd_entrega_linea_envio( $item, $package_key, $package, $pedido ) {
	$sede = pd_entrega_sede();
	if ( 'pickup' !== pd_entrega_flujo() || ! $sede || 'local_pickup' !== $item->get_method_id() ) {
		return;
	}
	list( $nombre, $direccion ) = woodmart_child_sedes()[ $sede ];
	$item->set_method_title( sprintf( 'Retiro en tienda: %s (%s, Punto Fijo)', $nombre, $direccion ) );
}
add_action( 'woocommerce_checkout_create_order_shipping_item', 'pd_entrega_linea_envio', 10, 4 );

function pd_entrega_meta_pedido( $pedido ) {
	$sede = pd_entrega_sede();
	if ( 'pickup' !== pd_entrega_flujo() || ! $sede ) {
		return;
	}
	list( $nombre, $direccion ) = woodmart_child_sedes()[ $sede ];
	$pedido->update_meta_data( '_pd_sede_retiro', $sede );
	$pedido->update_meta_data( 'Tienda de retiro', $nombre . ' — ' . $direccion );
}
add_action( 'woocommerce_checkout_create_order', 'pd_entrega_meta_pedido', 30 );

/**
 * Al cambiar de tienda se recalcula el resumen para que la dirección aparezca debajo del selector.
 */
function pd_entrega_script() {
	if ( ! is_checkout() || is_wc_endpoint_url( 'order-received' ) ) {
		return;
	}
	?>
	<script>
	jQuery(function ($) {
		var desactivadas = <?php echo wp_json_encode( PD_ENTREGA_DESACTIVADAS ); ?>;
		function quitarOpciones() {
			desactivadas.forEach(function (valor) {
				$('input[name="jp_shipping_flow"][value="' + valor + '"]').closest('label').remove();
			});
		}
		$(document.body).on('updated_checkout', quitarOpciones);
		quitarOpciones();
		$(document.body).on('change', '#pd_sede_retiro', function () {
			$(document.body).trigger('update_checkout');
		});
	});
	</script>
	<?php
}
add_action( 'wp_footer', 'pd_entrega_script', 60 );

/**
 * FOX en modo "tienda con caché" guarda la moneda en dos sitios: por IP (cargas normales de página) y por una
 * clave del navegador (woocs_sk, en las llamadas AJAX como el recálculo del checkout). Los botones del fragmento
 * "shortcodes con FOX plugin" solo cambian la de la IP, así que la página salía en USD y el checkout volvía a VES.
 * Antes de seguir el enlace del botón se cambia también la del navegador con la llamada propia de FOX.
 */
function pd_moneda_script() {
	if ( is_admin() ) {
		return;
	}
	?>
	<script>
	jQuery(function ($) {
		var ajaxUrl = <?php echo wp_json_encode( admin_url( 'admin-ajax.php' ) ); ?>;

		function enlaceMoneda(moneda) {
			var url = new URL(window.location.href);
			['switched', 'fox_currency_switch', 'fox_currency'].forEach(function (p) { url.searchParams.delete(p); });
			url.searchParams.set('fox_currency_switch', '1');
			url.searchParams.set('fox_currency', moneda);
			return url.href;
		}

		// El recuadro se dibuja oculto y su script solo corre al cargar la página; cuando el checkout
		// recalcula el resumen queda oculto. Se rellena con la moneda real (la del navegador) cada vez.
		function pintarCajas(moneda) {
			$('.fox-discount-currency-box').each(function () {
				var caja = $(this);
				caja.toggleClass('pd-moneda-usd', moneda === 'USD');
				if (moneda === 'USD') {
					caja.find('.fox-discount-title').text('Estás pagando en divisas con 25% de descuento.');
					caja.find('.fox-discount-btn').text('Prefiero pagar en bolívares').attr('href', enlaceMoneda('VES'));
				} else {
					caja.find('.fox-discount-title').text('Paga en divisas (Zelle, Binance o Mercantil Panamá) y ahorra 25%.');
					caja.find('.fox-discount-btn').text('Pagar en dólares con descuento').attr('href', enlaceMoneda('USD'));
				}
				caja.show();
			});
		}

		function mostrarCajasMoneda() {
			if (!$('.fox-discount-currency-box').length) {
				return;
			}
			pintarCajas(document.body.classList.contains('currency-usd') ? 'USD' : 'VES');
			$.post(ajaxUrl, { action: 'fox_get_real_currency' }, function (res) {
				if (res && res.data && res.data.currency) {
					pintarCajas(String(res.data.currency).toUpperCase());
				}
			});
		}
		$(document.body).on('updated_checkout', mostrarCajasMoneda);
		mostrarCajasMoneda();
		setTimeout(mostrarCajasMoneda, 1500);

		$(document).on('click', '.fox-discount-currency-btn, .fox-single-currency-btn', function (e) {
			var destino = this.href;
			var moneda = /[?&]fox_currency=([A-Z]{3})/.exec(destino || '');
			if (!moneda) {
				return;
			}
			e.preventDefault();
			$.post(ajaxUrl, { action: 'woocs_set_currency_ajax', currency: moneda[1] }).always(function () {
				window.location.href = destino;
			});
		});
	});
	</script>
	<?php
}
add_action( 'wp_footer', 'pd_moneda_script', 60 );

/**
 * FOX tiene reglas "método de pago → moneda" (Pago móvil solo en VES; Zelle, Binance y Mercantil en USD).
 * Al cambiar de moneda se deja elegido un método válido para la moneda nueva, para que el checkout no abra
 * con un método que ya no aparece.
 */
function pd_moneda_metodo_pago_coherente() {
	if ( ! isset( $_GET['fox_currency_switch'], $_GET['fox_currency'] ) || ! function_exists( 'WC' ) || ! WC()->session ) {
		return;
	}
	$moneda = sanitize_text_field( wp_unslash( $_GET['fox_currency'] ) );
	$reglas = get_option( 'woocs_payments_rules', array() );
	if ( ! is_array( $reglas ) ) {
		return;
	}

	$actual = WC()->session->get( 'chosen_payment_method' );
	if ( $actual && ( ! isset( $reglas[ $actual ] ) || in_array( $moneda, (array) $reglas[ $actual ], true ) ) ) {
		return;
	}

	foreach ( WC()->payment_gateways()->payment_gateways() as $id => $pasarela ) {
		if ( 'yes' === $pasarela->enabled && ( ! isset( $reglas[ $id ] ) || in_array( $moneda, (array) $reglas[ $id ], true ) ) ) {
			WC()->session->set( 'chosen_payment_method', $id );
			return;
		}
	}
}
add_action( 'template_redirect', 'pd_moneda_metodo_pago_coherente', 5 );
