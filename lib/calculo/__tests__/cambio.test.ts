/**
 * Qué cambió en la cuota frente al mes anterior.
 *
 * La propiedad que importa es una sola y se comprueba sobre todos los pares de
 * meses de la semilla: **las filas suman, al céntimo, la diferencia real de la
 * cuota**. Lo demás son los casos que cambian la frase —gasto nuevo, gasto que
 * ya no está, saldo a favor, cuota en cero— y la prueba de que, cuando la
 * cuenta no cuadra, se calla en vez de explicar.
 */

import { describe, expect, it } from 'vitest'
import { calcularMes } from '../calcularMes'
import { queCambio, MAX_FILAS, UMBRAL_FILA, type Cambio } from '../cambio'
import { DPTO_IDS } from '../constantes'
import { describirCambio } from '../../cambio'
import type { Extra, ResultadoMes } from '../tipos'
import { calcularMesSemilla, entradasDe } from './ayuda'
import { MESES_SEMILLA } from '../../semilla'

const centimos = (n: number) => Math.round(n * 100)
const conExtras = (mes: (typeof MESES_SEMILLA)[number], extras: Extra[]) =>
  calcularMes({ ...entradasDe(mes), extras })

function suma(c: Cambio): number {
  if (c.estado !== 'ok') throw new Error(`se esperaba ok y vino ${c.estado}`)
  return [...c.filas, ...c.menores].reduce((s, f) => s + f.centimos, 0)
}

describe('las filas suman la diferencia de la cuota', () => {
  // El primer mes de la semilla solo trae las lecturas de partida: no es un
  // mes calculable, y contra él no hay nada que comparar.
  const pares = MESES_SEMILLA.slice(1)
    .map((mes, i) => [MESES_SEMILLA[i]!, mes] as const)
    .filter(([a]) => calcularMesSemilla(a).valido)

  it('hay pares que comprobar', () => expect(pares.length).toBeGreaterThan(3))

  it.each(pares)('%s → %s, los siete departamentos', (a, b) => {
    const antes = calcularMesSemilla(a)
    const ahora = calcularMesSemilla(b)
    for (const d of DPTO_IDS) {
      const c = queCambio(antes, ahora, d)
      expect(c.estado).toBe('ok')
      expect(suma(c)).toBe(centimos(ahora.cuotas[d].total) - centimos(antes.cuotas[d].total))
    }
  })

  it('también con un gasto repartido solo entre algunos y otro en partes iguales', () => {
    const antes = calcularMesSemilla('2026-05')
    const ahora = conExtras('2026-06', [
      { tipo: 'gasto', concepto: 'Portón', monto: 300, participantes: ['201', '202', '301', '401', '501', '502'] },
      { tipo: 'gasto', concepto: 'Fumigación', monto: 100, reparto: 'iguales' },
      { tipo: 'credito', dpto: '301', monto: 50 },
    ])
    for (const d of DPTO_IDS) {
      const c = queCambio(antes, ahora, d)
      expect(suma(c)).toBe(centimos(ahora.cuotas[d].total) - centimos(antes.cuotas[d].total))
    }
  })

  it('no muestra más de cuatro filas, y lo agrupado suma el resto', () => {
    const extras: Extra[] = ['A', 'B', 'C', 'D', 'E', 'F'].map((x, i) => ({
      tipo: 'gasto',
      concepto: `Gasto ${x}`,
      monto: 200 + i * 50,
    }))
    const c = queCambio(calcularMesSemilla('2026-05'), conExtras('2026-06', extras), '202')
    if (c.estado !== 'ok') throw new Error(c.estado)
    expect(c.filas.length).toBe(MAX_FILAS)
    expect(c.menores.length).toBeGreaterThan(1)
  })
})

describe('qué clase de cambio es cada fila', () => {
  const mayo = calcularMesSemilla('2026-05')

  it('un gasto que no estaba es nuevo, y dice entre cuántos se paga', () => {
    const ahora = conExtras('2026-06', [
      { tipo: 'gasto', concepto: 'Portón', monto: 300, participantes: ['201', '202', '301', '401', '501', '502'] },
    ])
    const c = queCambio(mayo, ahora, '202')
    if (c.estado !== 'ok') throw new Error(c.estado)
    const fila = [...c.filas, ...c.menores].find((f) => f.concepto === 'Portón')!
    expect(fila.clase).toBe('nuevo')
    expect(fila.participan).toBe(6)
    expect(fila.ahora).toBe(300)
    expect(fila.antes).toBeNull()
    // Al 101 no le toca: no participa, y una fila en cero no se enseña.
    const del101 = queCambio(mayo, ahora, '101')
    if (del101.estado !== 'ok') throw new Error(del101.estado)
    expect([...del101.filas, ...del101.menores].some((f) => f.concepto === 'Portón')).toBe(false)
  })

  it('un gasto que estaba y ya no está es «ya no», con signo negativo', () => {
    const antes = conExtras('2026-05', [{ tipo: 'gasto', concepto: 'Arreglo puerta principal', monto: 450 }])
    const c = queCambio(antes, calcularMesSemilla('2026-06'), '101')
    if (c.estado !== 'ok') throw new Error(c.estado)
    const fila = c.filas.find((f) => f.concepto === 'Arreglo puerta principal')!
    expect(fila.clase).toBe('ya-no')
    expect(fila.centimos).toBeLessThan(0)
    expect(fila.antes).toBe(450)
  })

  it('el saldo a favor de este mes baja la cuota exactamente en su monto', () => {
    const ahora = conExtras('2026-06', [{ tipo: 'credito', dpto: '301', monto: 50 }])
    const sin = queCambio(mayo, calcularMesSemilla('2026-06'), '301')
    const con = queCambio(mayo, ahora, '301')
    if (sin.estado !== 'ok' || con.estado !== 'ok') throw new Error('estado')
    expect(con.centimos).toBe(sin.centimos - 5000)
    const fila = [...con.filas, ...con.menores].find((f) => f.origen === 'saldo-a-favor')!
    expect(fila.centimos).toBe(-5000)
  })

  it('mismo mes contra sí mismo: nada cambió', () => {
    const c = queCambio(mayo, mayo, '101')
    if (c.estado !== 'ok') throw new Error(c.estado)
    expect(c.centimos).toBe(0)
    expect(c.filas).toEqual([])
    expect(c.guia).toBeNull()
    expect(describirCambio(c)!.motivo).toBe('No cambió nada en tu cuota.')
  })
})

describe('los casos en los que comparar céntimos confunde', () => {
  const junio = calcularMesSemilla('2026-06')
  const cuota = junio.cuotas['501'].total

  it('cuota en cero por saldo a favor: «cubierto», no «pagas menos»', () => {
    const ahora = conExtras('2026-06', [{ tipo: 'credito', dpto: '501', monto: cuota }])
    const c = queCambio(calcularMesSemilla('2026-05'), ahora, '501')
    expect(c).toMatchObject({ estado: 'cubierto', cubre: centimos(cuota) })
    expect(describirCambio(c)!.titular).toBe('Este mes no pagas nada')
  })

  it('el mes siguiente a ese: «vuelve», no «pagas S/ 500 más»', () => {
    const antes = conExtras('2026-06', [{ tipo: 'credito', dpto: '501', monto: cuota }])
    const c = queCambio(antes, calcularMesSemilla('2026-07'), '501')
    expect(c.estado).toBe('vuelve')
    expect(describirCambio(c)!.titular).toBe('Este mes vuelves a pagar tu cuota')
  })

  it('sin mes anterior no hay nada que decir', () => {
    expect(queCambio(null, junio, '101')).toEqual({ estado: 'sin-anterior' })
    expect(describirCambio({ estado: 'sin-anterior' })).toBeNull()
  })
})

describe('si la cuenta no cuadra, no se explica', () => {
  const mayo = calcularMesSemilla('2026-05')
  const junio = calcularMesSemilla('2026-06')

  /** Una copia del mes con una pieza cambiada **sin recalcular** lo demás. */
  const alterado = (cambia: (r: ResultadoMes) => void): ResultadoMes => {
    const copia = structuredClone(junio)
    cambia(copia)
    return copia
  }

  it('un gasto cambiado sin que cambie la cuota', () => {
    const roto = alterado((r) => {
      const g = r.gastos.find((x) => !x.esAgua && x.monto != null)!
      g.monto = g.monto! + 100
    })
    const c = queCambio(mayo, roto, '101')
    expect(c.estado).toBe('no-explicable')
    const d = describirCambio(c)!
    expect(d.lineas).toEqual([])
    expect(d.motivo).toBe('')
  })

  it('el total cambiado sin que cambien sus partes', () => {
    const roto = alterado((r) => {
      r.cuotas['101'].total += 3
    })
    expect(queCambio(mayo, roto, '101').estado).toBe('no-explicable')
  })
})

describe('la redacción', () => {
  const mayo = calcularMesSemilla('2026-05')

  it('un gasto de texto libre nunca se conjuga: va detrás de dos puntos', () => {
    const antes = conExtras('2026-05', [{ tipo: 'gasto', concepto: 'Arreglo puerta principal', monto: 450 }])
    const d = describirCambio(queCambio(antes, calcularMesSemilla('2026-06'), '101'))!
    expect(d.titular).toMatch(/^Pagas S\/\u00A0\d+\.\d{2} menos que en mayo$/)
    expect(d.motivo).toBe('Sobre todo porque ya no está un gasto de mayo: Arreglo puerta principal.')
    const linea = d.lineas.find((l) => l.titulo === 'Arreglo puerta principal')!
    expect(linea.detalle).toBe('Solo en mayo: S/\u00A0450.00 entre los siete.')
    expect(linea.valor.startsWith('− S/\u00A0')).toBe(true)
  })

  it('«en partes iguales» y «entre los seis que lo pagan» se dicen', () => {
    const ahora = conExtras('2026-06', [
      { tipo: 'gasto', concepto: 'Portón', monto: 300, participantes: ['201', '202', '301', '401', '501', '502'] },
      { tipo: 'gasto', concepto: 'Fumigación', monto: 140, reparto: 'iguales' },
    ])
    const d = describirCambio(queCambio(mayo, ahora, '202'))!
    expect(d.lineas.find((l) => l.titulo === 'Portón')!.detalle).toBe(
      'Gasto nuevo de este mes: S/\u00A0300.00 entre los seis que lo pagan.',
    )
    expect(d.lineas.find((l) => l.titulo === 'Fumigación')!.detalle).toBe(
      'Gasto nuevo de este mes: S/\u00A0140.00 en partes iguales entre los siete.',
    )
  })

  it('las líneas, sumadas, dan la cifra del titular', () => {
    for (const d of DPTO_IDS) {
      const c = queCambio(mayo, calcularMesSemilla('2026-06'), d)
      if (c.estado !== 'ok') throw new Error(c.estado)
      const texto = describirCambio(c)!
      expect(texto.lineas.reduce((s, l) => s + l.centimos, 0)).toBe(c.centimos)
      if (Math.abs(c.centimos) >= UMBRAL_FILA) {
        expect(texto.titular).toContain((Math.abs(c.centimos) / 100).toFixed(2))
      }
    }
  })
})
