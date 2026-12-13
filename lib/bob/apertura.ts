/**
 * Lo que Bob dice al abrirse, sin que nadie pregunte.
 *
 * Antes la hoja abría con «Pregúntame lo que quieras», que le deja el trabajo
 * a quien menos sabe qué preguntar. Ahora abre con lo que casi todos vienen a
 * mirar: cómo está su cuota de este mes y, si cambió, cuánto.
 *
 * **No pasa por el modelo**, y es a propósito: sale sola cada vez que se abre
 * la hoja, así que tiene que ser instantánea, gratis y siempre la misma para
 * los mismos datos. Tampoco se registra en `consulta_bob`: nadie consultó.
 *
 * Solo lee, como todo lo de Bob.
 */

import { queCambio } from '@/lib/calculo/cambio'
import { mesAnterior, nombreMes } from '@/lib/calculo/mes'
import { fmt } from '@/lib/calculo/redondeo'
import { describirCambio } from '@/lib/cambio'
import { COPYS } from '@/lib/copys'
import { pagosDe, resultadoDeMes } from '@/lib/datos/mes'
import { balanceDelDpto } from '@/lib/datos/meses'
import { porTransferir } from '@/lib/pago'
import { estadoCuota } from '@/lib/estados'
import type { Contexto, Respuesta } from './tipos'

export interface Apertura {
  texto: string
  /** «Pagas S/ 35.06 menos que en octubre.» Vacío si no hay con qué comparar. */
  cambio: string
  lleva: Respuesta['lleva']
  sugeridas: readonly string[]
}

const T = COPYS.bob.apertura

/** `null` si no hay nada cierto que decir: sin departamento, o mes sin cerrar. */
export async function aperturaDeBob(contexto: Contexto): Promise<Apertura | null> {
  const { dpto, mes } = contexto
  if (!dpto) return null
  const [ahora, antes, pagos, balance] = await Promise.all([
    resultadoDeMes(mes),
    resultadoDeMes(mesAnterior(mes)),
    pagosDe(mes),
    balanceDelDpto(dpto),
  ])
  if (!ahora.valido) return null

  const cuota = ahora.cuotas[dpto].total
  const nombre = nombreMes(mes)
  const estado = estadoCuota(pagos[dpto], cuota)
  const descrito = describirCambio(queCambio(antes.valido ? antes : null, ahora, dpto))
  // En los dos estados especiales el titular ya es la apertura: no se repite.
  const cambio = descrito && estado !== 'sin-cobro' ? `${descrito.titular}.` : ''
  const verPagos = { hoja: 'pagos', etiqueta: 'Ver mis pagos' } as const

  if (estado === 'sin-cobro') return { texto: T.sinCobro(nombre), cambio: '', lleva: verPagos, sugeridas: COPYS.bob.sugeridas }
  if (estado === 'al-dia') return { texto: T.alDia(nombre, fmt(cuota)), cambio, lleva: verPagos, sugeridas: COPYS.bob.sugeridas }
  if (estado === 'en-verificacion') {
    return { texto: T.enVerificacion(nombre, fmt(cuota)), cambio, lleva: verPagos, sugeridas: COPYS.bob.sugeridas }
  }
  if (estado === 'falta-parte') {
    return { texto: T.faltaParte(nombre, fmt(cuota)), cambio, lleva: verPagos, sugeridas: COPYS.bob.sugeridasPorPagar }
  }
  /**
   * Sin pago registrado. Lo que hay que transferir es lo que falta **en
   * total**, que ya descuenta lo que tenga a favor: decirle la cuota a secas a
   * quien tiene saldo es hacerle depositar de más. Solo se dice aparte cuando
   * de verdad es menos que la cuota; si es más, hay meses anteriores sin pagar
   * y eso no se resume en una frase de bienvenida.
   */
  const toca = porTransferir(balance, cuota, estado)?.monto ?? 0
  const texto = toca > 0 && toca < cuota ? T.conSaldo(nombre, fmt(cuota), fmt(toca)) : T.sinRegistrar(nombre, fmt(cuota))
  return { texto, cambio, lleva: { hoja: 'pagar', etiqueta: 'Ver cómo pagar' }, sugeridas: COPYS.bob.sugeridasPorPagar }
}
