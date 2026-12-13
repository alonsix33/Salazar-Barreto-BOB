import { round2 } from './calculo/redondeo'
import type { EstadoCuota } from './estados'

/**
 * Cuánto hay que transferir de verdad, y de dónde sale la diferencia con la
 * cuota del mes.
 *
 * La cuota es lo que costó el mes. Lo que se transfiere puede ser otra cifra:
 * menos, si el departamento trae plata a favor; más, si quedó algo de antes.
 * Enseñar la cuota en el botón de pagar es hacerle depositar de más a quien
 * tiene saldo, así que esta es **la única copia** de esa resta: la usan Inicio,
 * la hoja de pagar y Bob.
 *
 * `balance` es el de `balanceDelDpto`: positivo a favor, negativo por poner, y
 * ya cuenta el mes que se mira como no aportado mientras no esté confirmado.
 *
 * Devuelve `null` cuando no hay nada que transferir que decir: el mes está al
 * día, sin cobro o esperando confirmación.
 */
export interface PorTransferir {
  /** Lo que toca depositar. Nunca negativo. */
  monto: number
  /** Lo que traía a favor y se descuenta de esta cuota. */
  aFavor: number
  /** Lo que arrastra de meses anteriores y se suma. */
  deAntes: number
}

export function porTransferir(balance: number, cuota: number, estado: EstadoCuota, faltaDeEsteMes = 0): PorTransferir | null {
  if (estado !== 'sin-registrar' && estado !== 'falta-parte') return null
  const monto = Math.max(0, round2(-balance))
  // Lo que este mes todavía pide: la cuota entera, o lo que falta de ella.
  const deEsteMes = estado === 'falta-parte' ? faltaDeEsteMes : cuota
  // El balance sin contar este mes: lo que traía antes de que se publicara.
  const previo = round2(balance + deEsteMes)
  return {
    monto,
    aFavor: previo > 0 ? Math.min(previo, deEsteMes) : 0,
    deAntes: previo < 0 ? round2(-previo) : 0,
  }
}
