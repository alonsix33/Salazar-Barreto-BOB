import { COPYS } from '@/lib/copys'

/**
 * Cargando y error dentro de una hoja. Son dos cosas distintas y se dicen
 * distinto: mientras llega, las líneas laten; si no llegó, se dice que no
 * llegó. Nunca una hoja vacía ni un «Cargando…» que no termina.
 */
export function EstadoDeCarga({ error }: { error: boolean }) {
  if (error) {
    return (
      <p role="alert" className="tipo-cuerpo-medio text-gris hoja-estado">
        {COPYS.recibo.noCargo}
      </p>
    )
  }
  return (
    <div role="status" className="hoja-estado">
      <span className="sr-only">{COPYS.recibo.cargando}</span>
      <span className="esqueleto-bloque hoja-esqueleto" />
      <span className="esqueleto-bloque hoja-esqueleto" />
      <span className="esqueleto-bloque hoja-esqueleto hoja-esqueleto-corto" />
    </div>
  )
}
