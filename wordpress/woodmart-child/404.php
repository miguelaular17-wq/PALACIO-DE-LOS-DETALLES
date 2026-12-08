<?php
/**
 * Página no encontrada.
 */

get_header();
?>
<div class="site-content col-12 pd-404" role="main">
	<div class="pd-404__tarjeta">
		<span class="pd-404__codigo" aria-hidden="true">404</span>
		<h1 class="pd-404__titulo">No encontramos esta página</h1>
		<p class="pd-404__texto">Puede que el enlace esté mal escrito o que el producto ya no esté disponible. Busca lo que necesitas o vuelve a la tienda.</p>
		<div class="pd-404__buscador">
			<?php
			if ( function_exists( 'get_product_search_form' ) ) {
				get_product_search_form();
			} else {
				get_search_form();
			}
			?>
		</div>
		<div class="pd-404__acciones">
			<a class="pd-404__boton" href="<?php echo esc_url( home_url( '/' ) ); ?>">Ir a la tienda</a>
			<?php if ( function_exists( 'wc_get_page_permalink' ) ) : ?>
				<a class="pd-404__boton pd-404__boton--borde" href="<?php echo esc_url( wc_get_page_permalink( 'myaccount' ) ); ?>">Mi cuenta</a>
			<?php endif; ?>
		</div>
	</div>
</div>
<?php
get_footer();
