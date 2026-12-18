/**
 * Lo que se le dice a un vecino sobre qué cambió en su cuota.
 *
 * `lib/calculo/cambio.ts` saca las cifras; esto las pone en palabras. Están
 * separados para que el motor no sepa de textos y para que el texto sea **uno
 * solo**: lo usa Bob y lo usa Mis pagos, y los dos tienen que decir lo mismo.
 * Dos redacciones de la misma cuenta acaban discrepando.
 *
 * Aquí no se decide nada sobre números. Si una frase de este fichero lleva una
 * cifra, esa cifra viene del `Cambio`.
 */

import type { Cambio, FilaCambio } from './calculo/cambio'
import { UMBRAL_FILA } from './calculo/cambio'
import { nombreMes } from './calculo/mes'
import { fmt } from './calculo/redondeo'
import { COPYS } from './copys'

export interface LineaCambio {
  titulo: string
  detalle: string
  /** Lo que movió la cuota, con signo: «+ S/ 12.30» o «− S/ 4.58». */
  valor: string
  centimos: number
}

export interface DescripcionCambio {
  titular: string
  /**
   * El titular sin «que en octubre», para donde el mes ya está dicho en la
   * etiqueta de arriba («Frente a octubre»): repetirlo parte la frase en dos
   * líneas en una tarjeta de teléfono.
   */
  corto: string
  /** Vacío cuando no hay nada honesto que decir además del titular. */
  motivo: string
  lineas: LineaCambio[]
}

const T = COPYS.cambio
const soles = (centimos: number) => fmt(Math.abs(centimos) / 100)
const conSigno = (centimos: number) => `${centimos < 0 ? '−' : '+'} S/\u00A0${soles(centimos)}`

function entre(f: FilaCambio): string {
  const quienes = f.participan >= 7 ? T.entreTodos : T.entreAlgunos(T.enLetras[f.participan] ?? String(f.participan))
  return f.iguales ? T.enPartesIguales(quienes) : quienes
}

function titulo(f: FilaCambio): string {
  if (f.origen === 'gasto') return f.concepto
  if (f.origen === 'saldo-a-favor') return T.saldoTitulo
  return T.conocidos[f.origen].titulo
}

function detalle(f: FilaCambio, mes: string): string {
  const a = f.antes
  const b = f.ahora
  if (f.origen === 'agua-comun') {
    if (f.sinCobroAhora) return T.detalleComunSinCobroAhora(mes, fmt(a))
    if (f.sinCobroAntes) return T.detalleComunSinCobroAntes(fmt(b), mes)
    return T.detalleM3(fmt(b), mes, fmt(a))
  }
  if (f.origen === 'tu-agua') {
    // Mismos m³ y otra cuenta: lo que cambió fue el precio, y hay que decirlo,
    // o parecería que la app cobra distinto por lo mismo.
    if (a != null && b != null && Math.abs(a - b) < 0.005) return T.detalleTuAguaIgual(fmt(b), f.centimos > 0)
    return T.detalleTuAgua(fmt(b), mes, fmt(a))
  }
  if (f.origen === 'saldo-a-favor') {
    if (a != null && b != null) return T.detalleSaldoLosDos(fmt(b), mes, fmt(a))
    if (b != null) return T.detalleSaldoAhora(fmt(b))
    return T.detalleSaldoAntes(mes, fmt(a))
  }
  if (f.clase === 'nuevo') return T.detalleNuevo(fmt(b), entre(f))
  if (f.clase === 'confirmado') return T.detalleConfirmado(fmt(b), entre(f))
  if (f.clase === 'ya-no') return T.detalleYaNo(mes, fmt(a), entre(f))
  return T.detalleMonto(fmt(b), mes, fmt(a))
}

function motivoDe(guia: FilaCambio, mes: string): string {
  if (guia.origen === 'saldo-a-favor') return guia.centimos < 0 ? T.porSaldoDescontado : T.porSaldoQueYaNo(mes)
  if (guia.origen === 'tu-agua' && guia.antes != null && guia.ahora != null && Math.abs(guia.antes - guia.ahora) < 0.005) {
    return T.porque(guia.centimos > 0 ? T.aguaMasCara : T.aguaMasBarata)
  }
  if (guia.origen !== 'gasto') {
    const c = T.conocidos[guia.origen]
    return T.porque(guia.centimos > 0 ? c.sube : c.baja)
  }
  if (guia.clase === 'nuevo') return T.porGastoNuevo(guia.concepto)
  if (guia.clase === 'ya-no') return T.porGastoQueYaNo(mes, guia.concepto)
  if (guia.clase === 'confirmado') return T.porGastoConfirmado(guia.concepto)
  return guia.centimos > 0 ? T.porGastoQueSubio(guia.concepto) : T.porGastoQueBajo(guia.concepto)
}

/**
 * El titular, el motivo y las líneas. `null` si no hay contra qué comparar.
 */
export function describirCambio(c: Cambio): DescripcionCambio | null {
  if (c.estado === 'sin-anterior') return null
  const mes = nombreMes(c.mesAnterior)
  if (c.estado === 'cubierto') return { titular: T.cubierto, corto: T.cubierto, motivo: T.cubiertoMotivo(soles(c.cubre)), lineas: [] }
  if (c.estado === 'vuelve') return { titular: T.vuelve, corto: T.vuelve, motivo: T.vuelveMotivo(mes), lineas: [] }

  const abs = Math.abs(c.centimos)
  const titular =
    abs === 0 ? T.igual(mes) : abs < UMBRAL_FILA ? T.casiIgual(mes) : c.centimos > 0 ? T.mas(soles(abs), mes) : T.menos(soles(abs), mes)
  // Sin desglose que cuadre no se explica nada: el total sí es cierto.
  const corto =
    abs === 0 ? T.igualCorto : abs < UMBRAL_FILA ? T.casiIgualCorto : c.centimos > 0 ? T.masCorto(soles(abs)) : T.menosCorto(soles(abs))
  if (c.estado === 'no-explicable') return { titular, corto, motivo: '', lineas: [] }

  const lineas: LineaCambio[] = c.filas.map((f) => ({
    titulo: titulo(f),
    detalle: detalle(f, mes),
    valor: conSigno(f.centimos),
    centimos: f.centimos,
  }))
  if (c.menores.length > 0) {
    const suma = c.menores.reduce((s, f) => s + f.centimos, 0)
    lineas.push({ titulo: T.menores, detalle: '', valor: conSigno(suma), centimos: suma })
  }

  let motivo: string
  if (c.filas.length === 0 && c.menores.length === 0) motivo = T.nadaCambio
  else if (abs < UMBRAL_FILA) motivo = c.filas.some((f) => Math.abs(f.centimos) >= UMBRAL_FILA) ? T.seCompensan : T.soloPequenos
  else if (c.guia) motivo = motivoDe(c.guia, mes)
  else motivo = T.variosCambios
  return { titular, corto, motivo, lineas }
}
