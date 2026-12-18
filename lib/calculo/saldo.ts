/**
 * El saldo de la cuenta conjunta. `01-reglas-de-negocio.md` §6.
 *
 * ```
 * recibido(mes) = Σ lo que entró de verdad de los CONFIRMADOS
 * gastado(mes)  = totalMes − Σ gastos anuales de ese mes
 * delta(mes)    = recibido − gastado
 * saldo(mes)    = saldo(mes-1) + delta(mes)
 * ```
 *
 * «Lo que entró de verdad» es el monto verificado contra el banco, y su cuota
 * exacta cuando no se anotó otro monto (el caso normal: pagó justo). Un pago de
 * más o de menos mueve la cuenta por su monto real, no por la cuota teórica.
 *
 * **Solo cuentan los pagos confirmados.** Un pago avisado por el vecino pero no
 * verificado contra el banco no suma al saldo.
 *
 * **Un gasto `anual` no sale del banco ese mes.** Los vecinos sí lo pagan —está
 * adentro de `totalMes` y de su cuota, eso no cambia—, pero el monto es la
 * doceava parte de un contrato que se paga una vez al año (bomba, cisterna,
 * cerco, extintor): el dinero se queda en la cuenta hasta que el gasto real
 * ocurre y alguien lo escribe como puntual. Antes `gastado` era `totalMes` a
 * secas, así que esos S/ 339.58/mes se restaban del saldo como si hubieran
 * salido del banco, y cuando el gasto real llegaba —el tanque hidroneumático de
 * julio, S/ 1 280.30— se restaba otra vez, completo. El saldo calculado nunca
 * pudo acumular nada: todo lo que entraba por esos conceptos salía en el mismo
 * mes, dos veces. Medido contra el estado de cuenta real de agosto de 2026: el
 * saldo calculado daba S/ 267.31 cuando en el banco había S/ 4 098.35.
 */

import { DPTOS, SALDO_BASE } from './constantes'
import { mesCorto } from './mes'
import { round2 } from './redondeo'
import type { DptoId, FilaSaldo, MesId, PagosMes, ResultadoMes } from './tipos'

/** Un mes con su cálculo y sus pagos, que es lo que la serie necesita. */
export interface MesConPagos {
  readonly mesId: MesId
  readonly resultado: ResultadoMes | null
  readonly pagos: PagosMes
}

interface Delta {
  recibido: number
  gastado: number
  delta: number
}

/**
 * Lo que un departamento aportó a la cuenta en un mes: **el monto que entró de
 * verdad** si está confirmado, y si no se anotó el monto, su cuota exacta (que
 * es el caso normal). Un pago solo avisado no aporta: es la palabra del vecino.
 */
function aportadoPor(pago: MesConPagos['pagos'][DptoId], cuota: number): number {
  if (!pago || pago.estado !== 'confirmado') return 0
  return round2(pago.monto ?? cuota)
}

/**
 * Lo que de los gastos del mes es la doceava parte de un contrato anual: no
 * salió del banco todavía, así que no se resta del saldo.
 */
function reservaAnualDe(c: ResultadoMes): number {
  return round2(c.gastos.reduce((s, g) => s + (g.anual ? (g.monto ?? 0) : 0), 0))
}

function recibidoDe(m: MesConPagos, c: ResultadoMes): number {
  return round2(DPTOS.reduce((s, d) => s + aportadoPor(m.pagos[d.id], c.cuotas[d.id].total), 0))
}

function deltaDe(m: MesConPagos): Delta {
  const c = m.resultado
  if (!c || !c.valido) return { recibido: 0, gastado: 0, delta: 0 }
  const recibido = recibidoDe(m, c)
  const gastado = round2(c.totalMes - reservaAnualDe(c))
  return { recibido, gastado, delta: round2(recibido - gastado) }
}

/**
 * El mismo delta, tal como lo calculaba el mockup: `gastado = totalMes`, sin
 * la reserva anual afuera. Solo la usa `serieSaldoDerivada`, cuyo trabajo es
 * reproducir el mockup al céntimo — no el saldo correcto de `deltaDe`.
 */
function deltaDeMockup(m: MesConPagos): Delta {
  const c = m.resultado
  if (!c || !c.valido) return { recibido: 0, gastado: 0, delta: 0 }
  const recibido = recibidoDe(m, c)
  return { recibido, gastado: c.totalMes, delta: round2(recibido - c.totalMes) }
}

/**
 * El balance de cada departamento, **acumulado hacia adelante**.
 *
 * Por cada mes cerrado y confirmado: lo que pagó menos lo que le tocaba. Un
 * saldo **positivo** es plata a favor (pagó de más o por adelantado) que
 * arrastra al mes siguiente; uno **negativo** es lo que todavía le falta poner.
 * La cuota del mes no se toca: esto es aparte, para que «te toca pagar» pueda
 * descontar lo que ya trae a favor.
 *
 * Un mes sin pago confirmado cuenta como cuota **no** aportada (balance en
 * contra por esa cuota): es la verdad, no un castigo. La interfaz lo dice en
 * suave, sin rojo ni la palabra «deuda».
 */
export function balancePorDpto(meses: readonly MesConPagos[]): Record<DptoId, number> {
  const balance = Object.fromEntries(DPTOS.map((d) => [d.id, 0])) as Record<DptoId, number>
  for (const m of meses) {
    const c = m.resultado
    if (!c || !c.valido) continue
    for (const d of DPTOS) {
      // Lo que puso menos lo que le tocaba. Sin pago confirmado, puso 0 y le
      // falta la cuota entera.
      const aporte = aportadoPor(m.pagos[d.id], c.cuotas[d.id].total)
      balance[d.id] = round2((balance[d.id] ?? 0) + aporte - c.cuotas[d.id].total)
    }
  }
  return balance
}

/**
 * Cuánto de lo pagado de más en otros meses cubre lo que faltó en cada mes.
 *
 * Mirando cada mes solo, quien pagó S/ 32.95 de más en junio y S/ 8.56 de
 * menos en julio aparecía con julio en «Falta una parte», aunque su balance
 * era +24.39 a favor: el vecino leía que debía y podía transferir otra vez.
 *
 * La regla: lo pagado de más, sea del mes que sea (antes o después), se
 * aplica a lo que faltó **empezando por el mes más antiguo**. Para cada mes
 * que se pagó de menos se devuelve lo que quedaba disponible al llegar a él;
 * si alcanza, ese mes ya no tiene nada pendiente. Un mes sin pago confirmado
 * también gasta lo disponible (pide su cuota entera, como en el balance), pero
 * no recibe nada: tiene su propio estado. Lo que de verdad hay que transferir
 * sigue saliendo del balance.
 *
 * Usa los mismos meses que `balancePorDpto`, así que nunca cubre más de lo
 * que el balance tiene a favor.
 */
export function aFavorDeOtrosMeses(meses: readonly MesConPagos[]): Map<MesId, Partial<Record<DptoId, number>>> {
  const porMes = new Map<MesId, Partial<Record<DptoId, number>>>()
  const ordenados = [...meses].sort((a, b) => (a.mesId < b.mesId ? -1 : a.mesId > b.mesId ? 1 : 0))
  for (const d of DPTOS) {
    // Diferencia de cada mes: + de más, − de menos. Un mes sin pago confirmado
    // pide su cuota entera, igual que en el balance: consume lo de más aunque
    // no se le asigne (tiene su propio estado). Sin esto, un mes viejo sin
    // pagar no contaba y el mes actual pagado de menos salía «Estás al día»
    // con el balance en contra (lo encontró el verificador adversarial).
    const difs: { mes: MesId; dif: number; conPago: boolean }[] = []
    for (const m of ordenados) {
      const c = m.resultado
      if (!c || !c.valido) continue
      const cuota = c.cuotas[d.id].total
      const p = m.pagos[d.id]
      if (!p || p.estado !== 'confirmado') {
        if (cuota > 0) difs.push({ mes: m.mesId, dif: -cuota, conPago: false })
        continue
      }
      if (p.monto === null || p.monto === undefined) continue
      const dif = round2(p.monto - cuota)
      if (dif !== 0) difs.push({ mes: m.mesId, dif, conPago: true })
    }
    let disponible = round2(difs.reduce((s, x) => s + (x.dif > 0 ? x.dif : 0), 0))
    for (const { mes, dif, conPago } of difs) {
      if (dif >= 0) continue
      if (disponible > 0 && conPago) {
        let fila = porMes.get(mes)
        if (!fila) porMes.set(mes, (fila = {}))
        fila[d.id] = disponible
      }
      disponible = Math.max(0, round2(disponible + dif))
    }
  }
  return porMes
}

/**
 * Serie del saldo mes a mes, **acumulando hacia adelante** desde el saldo
 * inicial real de la cuenta.
 *
 * Es lo que usa la aplicación. El prototipo derivaba el saldo inicial hacia
 * atrás para que el último mes cerrara en `SALDO_BASE`; eso era una muleta para
 * no tener backend, y no se copia (ver `serieSaldoDerivada`).
 *
 * @param meses        En orden cronológico ascendente.
 * @param saldoInicial El saldo real de la cuenta **antes** del primer mes de la lista.
 */
export function serieSaldo(meses: readonly MesConPagos[], saldoInicial: number): FilaSaldo[] {
  let saldo = round2(saldoInicial)
  return meses.map((m) => {
    const d = deltaDe(m)
    saldo = round2(saldo + d.delta)
    return {
      mes: m.mesId,
      corto: mesCorto(m.mesId),
      recibido: d.recibido,
      gastado: d.gastado,
      delta: d.delta,
      saldo,
    }
  })
}

/**
 * La serie tal como la deriva el prototipo: hacia atrás, para que el último mes
 * cierre en `SALDO_BASE`.
 *
 * **No la usa ninguna pantalla ni ningún endpoint.** Existe solo para poder
 * comparar la serie del motor contra la del mockup en los tests de fidelidad de
 * la Fase 1. Si aparece importada fuera de un test, es un bug.
 *
 * Por eso usa `deltaDeMockup` y no `deltaDe`: su trabajo es reproducir el
 * mockup al céntimo, reserva anual incluida en el gasto tal como el mockup la
 * calculaba. Corregir eso aquí rompería la fidelidad que este código existe
 * para comprobar.
 */
export function serieSaldoDerivada(
  meses: readonly MesConPagos[],
  saldoBase: number = SALDO_BASE,
): FilaSaldo[] {
  const deltas = meses.map(deltaDeMockup)
  const totalDelta = deltas.reduce((s, x) => s + x.delta, 0)
  const inicial = round2(saldoBase - totalDelta)
  let saldo = inicial
  return meses.map((m, n) => {
    saldo = round2(saldo + deltas[n]!.delta)
    return {
      mes: m.mesId,
      corto: mesCorto(m.mesId),
      recibido: deltas[n]!.recibido,
      gastado: deltas[n]!.gastado,
      delta: deltas[n]!.delta,
      saldo,
    }
  })
}

/** La fila de un mes dentro de una serie ya calculada. */
export function saldoAl(serie: readonly FilaSaldo[], mesId: MesId): FilaSaldo | null {
  return serie.find((x) => x.mes === mesId) ?? null
}
