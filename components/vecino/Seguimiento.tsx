import { COPYS } from '@/lib/copys'
import type { EstadoCuota } from '@/lib/estados'
import { fechaCorta } from '@/lib/formato'

/**
 * Los tres pasos de un pago: se publicó, se pagó, lo confirmó el edificio.
 *
 * Dice **dónde está** el pago, no cuánto tarda ni cuántos días lleva: contar
 * días de espera es el tono de cobranza que la app no usa.
 *
 * El color acompaña pero no informa solo: cada paso lleva su estado dicho
 * (`Hecho.`, `En este paso.`, `Todavía no.`) para quien no ve el punto.
 */
type Paso = { texto: string; estado: 'hecho' | 'ahora' | 'falta'; fecha?: string | null }

export function pasosDe(
  estado: EstadoCuota,
  publicadoEn: string | null | undefined,
  fechaPago: string | null | undefined,
): Paso[] {
  const T = COPYS.seguimiento
  const publicado: Paso = { texto: T.publicado, estado: 'hecho', fecha: publicadoEn }
  if (estado === 'al-dia') {
    return [publicado, { texto: T.confirmado, estado: 'hecho', fecha: fechaPago }]
  }
  if (estado === 'en-verificacion') {
    return [
      publicado,
      { texto: T.avisado, estado: 'hecho', fecha: fechaPago },
      { texto: T.confirmacion, estado: 'ahora' },
    ]
  }
  if (estado === 'falta-parte') {
    return [publicado, { texto: T.faltaParte, estado: 'ahora' }, { texto: T.confirmacion, estado: 'falta' }]
  }
  return [publicado, { texto: T.pendiente, estado: 'ahora' }, { texto: T.confirmacion, estado: 'falta' }]
}

export function Seguimiento({
  estado,
  publicadoEn,
  fechaPago,
}: {
  estado: EstadoCuota
  publicadoEn?: string | null
  fechaPago?: string | null
}) {
  if (estado === 'sin-cobro') return null
  const pasos = pasosDe(estado, publicadoEn, fechaPago)
  return (
    <ol className="seguimiento" aria-label={COPYS.seguimiento.titulo}>
      {pasos.map((p) => (
        <li key={p.texto} className={`seguimiento-paso seguimiento-${p.estado}`}>
          <span className="seguimiento-punto" aria-hidden="true" />
          <span className={p.estado === 'ahora' ? 'tipo-cuerpo-destacado-medio' : 'tipo-cuerpo-medio'}>
            {p.texto}
            <span className="sr-only"> {COPYS.seguimiento[p.estado]}</span>
          </span>
          {p.fecha && <span className="tipo-contexto text-gris seguimiento-fecha">{fechaCorta(p.fecha)}</span>}
        </li>
      ))}
    </ol>
  )
}
