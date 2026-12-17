/**
 * El aviso de «los datos de la pantalla se acaban de pedir de nuevo».
 *
 * Un `router.refresh()` de Next vacía **toda** la caché del router, también lo
 * que la barra inferior ya había precargado: después de una acción propia
 * (avisar un pago, marcar avisos leídos), cambiar de pestaña volvía a esperar
 * al servidor con esqueleto. Quien refresca lo avisa con este evento, y la
 * barra vuelve a precargar sus pestañas; la comprobación de versión también lo
 * escucha para no volver a refrescar por un cambio que ya trajo.
 *
 * Es un evento del navegador y no un contexto de React a propósito: lo emiten
 * piezas que viven en ramas distintas del árbol (las hojas, Avisos, el PIN).
 */
export const EVENTO_REFRESCADO = 'sb:refrescado'

export function avisarRefresco(): void {
  window.dispatchEvent(new Event(EVENTO_REFRESCADO))
}
