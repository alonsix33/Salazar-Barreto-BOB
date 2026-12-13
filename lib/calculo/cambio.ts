/**
 * Qué cambió en la cuota de un departamento frente al mes anterior.
 *
 * Es la respuesta a la pregunta que más se hace y peor se contestaba: «¿por qué
 * pago más este mes?». Antes la redactaba el modelo con dos cuotas delante, y
 * decía cosas ciertas pero vacías («el gasto del edificio bajó») o directamente
 * equivocadas («parte de tu agua es del área común»).
 *
 * Aquí no se redacta nada: se **descompone**. De cada gasto de los dos meses se
 * saca cuánto le tocó al departamento con las mismas reglas del motor —por
 * flat, en partes iguales o solo entre quienes participan (`reparto.ts`)—, se
 * resta mes contra mes, y se exige que las filas sumen **al céntimo** la
 * diferencia real de la cuota. Si no cuadran, no hay explicación: se devuelve
 * `no-explicable` y quien lo use muestra solo los totales. Una explicación que
 * no suma es peor que ninguna, porque parece una.
 *
 * Todo en céntimos enteros, por lo mismo que en `reparto.ts`.
 *
 * Los textos no viven aquí: están en `COPYS.cambio` y los arma
 * `lib/datos/cambio.ts`. Este fichero solo sabe de números.
 */

import { DPTOS } from './constantes'
import { repartir } from './reparto'
import type { DptoId, LineaGasto, MesId, ResultadoMes } from './tipos'

/** Qué le pasó a una línea entre un mes y el siguiente. */
export type ClaseCambio = 'nuevo' | 'ya-no' | 'subio' | 'bajo' | 'confirmado'

/**
 * De dónde sale una fila. Importa para redactar: de las cuatro últimas el
 * sistema conoce el nombre y el género; un `gasto` lleva el concepto que
 * escribió quien administra, y ese no se puede conjugar.
 */
export type OrigenCambio = 'gasto' | 'luz' | 'agua-comun' | 'tu-agua' | 'saldo-a-favor'

export interface FilaCambio {
  /** Estable entre dos cálculos del mismo par de meses. */
  clave: string
  origen: OrigenCambio
  /** El concepto tal como está escrito. Solo tiene sentido con `origen: 'gasto'`. */
  concepto: string
  clase: ClaseCambio
  /** Cuánto movió la cuota, en céntimos. Positivo: se paga más. */
  centimos: number
  /**
   * La cifra que explica la fila, antes y ahora: el monto del gasto para el
   * edificio entero, los m³ si es agua, o el saldo a favor descontado. `null`
   * es «no existía» o «sin monto confirmado», nunca cero.
   */
  antes: number | null
  ahora: number | null
  /** Entre cuántos departamentos se repartió. Siete, salvo un gasto con participantes. */
  participan: number
  /** Si se repartió en partes iguales en vez de por porcentaje. */
  iguales: boolean
  /** Solo en `agua-comun`: ese mes no se cobró agua común (reparto ajustado). */
  sinCobroAntes?: boolean
  sinCobroAhora?: boolean
}

export type Cambio =
  /** No hay mes anterior válido contra el que comparar. No se muestra nada. */
  | { estado: 'sin-anterior' }
  /** Las filas no suman la diferencia. Se muestran los totales y nada más. */
  | { estado: 'no-explicable'; mesAnterior: MesId; centimos: number; residuo: number }
  /** El saldo a favor cubre la cuota entera: este mes no se paga. */
  | { estado: 'cubierto'; mesAnterior: MesId; cubre: number }
  /** El mes anterior no se pagó por saldo a favor; comparar céntimos confunde. */
  | { estado: 'vuelve'; mesAnterior: MesId }
  | {
      estado: 'ok'
      mesAnterior: MesId
      /** Diferencia de la cuota, en céntimos. Positivo: se paga más. */
      centimos: number
      /** Las filas que se muestran con nombre, de mayor a menor peso. */
      filas: FilaCambio[]
      /** Las que se agrupan en «otros cambios pequeños». Suman lo que falta. */
      menores: FilaCambio[]
      /** La fila que explica al menos la mitad del cambio, si hay una. */
      guia: FilaCambio | null
    }

/** Por debajo de un sol, una fila no merece línea propia. */
export const UMBRAL_FILA = 100
/** Más de cuatro líneas ya no se leen: el resto va agrupado. */
export const MAX_FILAS = 4
/**
 * Lo que el redondeo del motor puede desviar. El mantenimiento se redondea una
 * vez sobre la base entera (`Math.round(baseMant * flat) / 100`) y la base ya
 * viene redondeada: entre las dos, la suma de las partes exactas puede quedar a
 * un céntimo de la cuota en cada mes. Dos meses, dos céntimos.
 */
export const TOLERANCIA = 2

const CLAVE_COMUN = '__agua-comun'
const CONCEPTO_LUZ = 'Recibo de luz común'

const centimos = (soles: number) => Math.round(soles * 100)

interface Parte {
  /** Lo que le toca al departamento, en céntimos **sin redondear**. */
  exacto: number
  /** El monto del gasto para el edificio. `null`: por confirmar. */
  monto: number | null
  participan: number
  iguales: boolean
}

/** Si la línea sale de la base y se asigna aparte, como hace `calcularMes`. */
function vaAparte(g: LineaGasto): boolean {
  const subconjunto =
    !!g.participantes && g.participantes.length > 0 && g.participantes.length < DPTOS.length
  return subconjunto || g.reparto === 'iguales'
}

/**
 * Lo que le toca a un departamento de cada línea del mes.
 *
 * La factura de agua se salta entera: lo que de ella paga el departamento son
 * sus m³ (que van en `tu-agua`) y su parte del área común (que entra aquí como
 * una línea más, repartida por flat, igual que en la base de mantenimiento).
 */
function partesDe(r: ResultadoMes, dpto: DptoId): Map<string, Parte> {
  const flat = DPTOS.find((d) => d.id === dpto)!.flat
  const partes = new Map<string, Parte>()
  const sumar = (clave: string, p: Parte) => {
    const ya = partes.get(clave)
    if (!ya) return void partes.set(clave, p)
    // Dos líneas con el mismo concepto en un mes cuentan como una.
    partes.set(clave, {
      ...p,
      exacto: ya.exacto + p.exacto,
      monto: ya.monto == null && p.monto == null ? null : (ya.monto ?? 0) + (p.monto ?? 0),
    })
  }
  for (const g of r.gastos) {
    if (g.esAgua) continue
    const participan = vaAparte(g) && g.participantes?.length ? g.participantes.length : DPTOS.length
    const iguales = g.reparto === 'iguales'
    if (g.monto == null) {
      sumar(g.concepto, { exacto: 0, monto: null, participan, iguales })
      continue
    }
    const exacto = vaAparte(g)
      ? (repartir(g.monto, g.participantes, g.reparto ?? 'porcentaje')[dpto] ?? 0) * 100
      : g.monto * flat
    sumar(g.concepto, { exacto, monto: g.monto, participan, iguales })
  }
  sumar(CLAVE_COMUN, {
    exacto: r.montoComun * flat,
    monto: r.montoComun,
    participan: DPTOS.length,
    iguales: false,
  })
  return partes
}

/**
 * Descompone la diferencia entre la cuota de `ahora` y la de `antes`.
 *
 * @param antes El mes anterior, o `null` si no hay. Un mes no válido cuenta
 *              como que no hay.
 */
export function queCambio(antes: ResultadoMes | null, ahora: ResultadoMes, dpto: DptoId): Cambio {
  if (!antes || !antes.valido || !ahora.valido) return { estado: 'sin-anterior' }
  const A = antes.cuotas[dpto]
  const B = ahora.cuotas[dpto]
  const mesAnterior = antes.mesId
  const delta = centimos(B.total) - centimos(A.total)

  // Cuota en cero por saldo a favor. Decir «pagas S/ 545.93 menos» sería
  // cierto y no diría lo que pasa: que este mes no se paga.
  if (centimos(B.total) === 0 && centimos(B.credito) > 0) {
    return { estado: 'cubierto', mesAnterior, cubre: centimos(B.mantenimiento) + centimos(B.agua) }
  }
  if (centimos(A.total) === 0 && centimos(A.credito) > 0) return { estado: 'vuelve', mesAnterior }

  const pa = partesDe(antes, dpto)
  const pb = partesDe(ahora, dpto)
  const crudas = [...new Set([...pa.keys(), ...pb.keys()])].map((clave) => {
    const a = pa.get(clave)
    const b = pb.get(clave)
    return { clave, a, b, exacto: (b?.exacto ?? 0) - (a?.exacto ?? 0) }
  })

  // Lo que el mantenimiento cambió de verdad. Las filas tienen que sumarlo.
  const objetivo = centimos(B.mantenimiento) - centimos(A.mantenimiento)
  const enteros = crudas.map((f) => Math.round(f.exacto))
  let residuo = objetivo - enteros.reduce((s, x) => s + x, 0)
  if (Math.abs(residuo) > TOLERANCIA) {
    return { estado: 'no-explicable', mesAnterior, centimos: delta, residuo }
  }
  // El céntimo del redondeo va a la fila que más lejos quedó de su entero, en
  // el sentido que hace falta. Con empate, el orden de entrada: tiene que ser
  // estable, o el mismo par de meses daría dos desgloses.
  const orden = crudas
    .map((f, i) => ({ i, resto: f.exacto - Math.round(f.exacto) }))
    .sort((x, y) => (residuo > 0 ? y.resto - x.resto : x.resto - y.resto) || x.i - y.i)
  for (let k = 0; residuo !== 0 && orden.length > 0; k++) {
    const paso = Math.sign(residuo)
    const fila = orden[k % orden.length]!
    enteros[fila.i] = enteros[fila.i]! + paso
    residuo -= paso
  }

  const todas: FilaCambio[] = []
  crudas.forEach((f, i) => {
    const c = enteros[i]!
    if (c === 0) return
    const habia = !!f.a && f.a.monto != null
    const hay = !!f.b && f.b.monto != null
    const p = (hay ? f.b : f.a)!
    let clase: ClaseCambio
    if (f.clave === CLAVE_COMUN) clase = c > 0 ? 'subio' : 'bajo'
    else if (!habia && hay) clase = f.a ? 'confirmado' : 'nuevo'
    else if (habia && !hay) clase = 'ya-no'
    else clase = c > 0 ? 'subio' : 'bajo'
    const comun = f.clave === CLAVE_COMUN
    todas.push({
      clave: f.clave,
      origen: comun ? 'agua-comun' : f.clave === CONCEPTO_LUZ ? 'luz' : 'gasto',
      concepto: f.clave,
      clase,
      centimos: c,
      antes: comun ? antes.comunReal : (f.a?.monto ?? null),
      ahora: comun ? ahora.comunReal : (f.b?.monto ?? null),
      participan: p.participan,
      iguales: p.iguales,
      ...(comun ? { sinCobroAntes: antes.ajustado, sinCobroAhora: ahora.ajustado } : {}),
    })
  })

  const dAgua = centimos(B.agua) - centimos(A.agua)
  if (dAgua !== 0) {
    todas.push({
      clave: '__tu-agua',
      origen: 'tu-agua',
      concepto: '',
      clase: dAgua > 0 ? 'subio' : 'bajo',
      centimos: dAgua,
      antes: A.m3,
      ahora: B.m3,
      participan: 1,
      iguales: false,
    })
  }
  // El saldo a favor resta: si este mes se descuenta más, la cuota baja.
  const dCredito = -(centimos(B.credito) - centimos(A.credito))
  if (dCredito !== 0) {
    todas.push({
      clave: '__saldo-a-favor',
      origen: 'saldo-a-favor',
      concepto: '',
      clase: dCredito > 0 ? 'subio' : 'bajo',
      centimos: dCredito,
      antes: A.credito > 0 ? A.credito : null,
      ahora: B.credito > 0 ? B.credito : null,
      participan: 1,
      iguales: false,
    })
  }

  // La comprobación que hace que esto no pueda mentir.
  const suma = todas.reduce((s, f) => s + f.centimos, 0)
  if (suma !== delta) {
    return { estado: 'no-explicable', mesAnterior, centimos: delta, residuo: delta - suma }
  }

  todas.sort((x, y) => Math.abs(y.centimos) - Math.abs(x.centimos) || x.clave.localeCompare(y.clave))
  let filas = todas.filter((f) => Math.abs(f.centimos) >= UMBRAL_FILA).slice(0, MAX_FILAS)
  let menores = todas.filter((f) => !filas.includes(f))
  // Un solo «pequeño» se nombra: agrupar una cosa es esconderla.
  if (menores.length === 1) {
    filas = todas
    menores = []
  }

  const primera = todas[0]
  const guia =
    primera &&
    Math.abs(delta) >= UMBRAL_FILA &&
    Math.sign(primera.centimos) === Math.sign(delta) &&
    Math.abs(primera.centimos) * 2 >= Math.abs(delta)
      ? primera
      : null

  return { estado: 'ok', mesAnterior, centimos: delta, filas, menores, guia }
}
