/**
 * «Falta una parte» solo cuando de verdad falta.
 *
 * El caso real del 401: junio pagó S/ 32.95 de más y julio S/ 8.56 de menos.
 * Su balance era +24.39 a favor, y la lista seguía diciendo «Falta una parte»
 * en julio. Lo pagado de más en otros meses cubre lo que faltó, empezando por
 * el mes más antiguo.
 */
import { describe, expect, it } from 'vitest'
import { aFavorDeOtrosMeses, balancePorDpto, type MesConPagos } from '../saldo'
import { calcularMesSemilla } from './ayuda'
import { round2 } from '../redondeo'
import { cubiertoDelMes, estadoCuota, faltaDelMes } from '../../estados'
import type { DptoId, MesId, Pago } from '../tipos'

const DPTOS_ID = ['101', '201', '202', '301', '401', '501', '502'] as const

/** Un mes calculado con la semilla, todos pagando justo salvo los indicados. */
function mes(id: MesId, salvo: Partial<Record<DptoId, Pago | null>> = {}): MesConPagos {
  const r = calcularMesSemilla('2026-06')
  if (!r.valido) throw new Error('la base del test no es válida')
  const pagos: MesConPagos['pagos'] = {}
  for (const d of DPTOS_ID) pagos[d] = d in salvo ? (salvo[d] ?? null) : { estado: 'confirmado', fecha: `${id}-28` }
  return { mesId: id, resultado: r, pagos }
}

const r0 = calcularMesSemilla('2026-06')
if (!r0.valido) throw new Error('la base del test no es válida')
const CUOTA = r0.cuotas['401'].total
const pago = (monto: number): Pago => ({ estado: 'confirmado', fecha: '2026-07-20', monto: round2(monto) })

/** El estado de un mes con lo que `aFavorDeOtrosMeses` le asignó. */
function estadoEn(meses: MesConPagos[], mesId: MesId) {
  const cubierto = aFavorDeOtrosMeses(meses).get(mesId)?.['401']
  const m = meses.find((x) => x.mesId === mesId)
  const p = m?.pagos['401'] ?? null
  const conCubierto = p && cubierto ? { ...p, aFavorDeOtrosMeses: cubierto } : p
  return { estado: estadoCuota(conCubierto, CUOTA), falta: faltaDelMes(conCubierto, CUOTA) }
}

describe('lo pagado de más en otro mes cubre lo que faltó', () => {
  it('el caso del 401: junio +32.95, julio −8.56 → julio queda pagado', () => {
    const meses = [mes('2026-06', { '401': pago(CUOTA + 32.95) }), mes('2026-07', { '401': pago(CUOTA - 8.56) })]
    expect(balancePorDpto(meses)['401']).toBeCloseTo(24.39, 2)
    expect(estadoEn(meses, '2026-07')).toEqual({ estado: 'al-dia', falta: 0 })
  })

  it('si lo de más no alcanza, falta solo la diferencia', () => {
    const meses = [mes('2026-06', { '401': pago(CUOTA + 5) }), mes('2026-07', { '401': pago(CUOTA - 8.56) })]
    expect(estadoEn(meses, '2026-07')).toEqual({ estado: 'falta-parte', falta: 3.56 })
    // Lo que se ve faltar es lo que el balance tiene en contra.
    expect(balancePorDpto(meses)['401']).toBeCloseTo(-3.56, 2)
  })

  it('sin pagos de más, falta lo de siempre (prueba negativa del ajuste)', () => {
    const meses = [mes('2026-06'), mes('2026-07', { '401': pago(CUOTA - 8.56) })]
    expect(estadoEn(meses, '2026-07')).toEqual({ estado: 'falta-parte', falta: 8.56 })
  })

  it('lo pagado de más DESPUÉS también cubre un mes anterior', () => {
    const meses = [mes('2026-06', { '401': pago(CUOTA - 10) }), mes('2026-07', { '401': pago(CUOTA + 10) })]
    expect(estadoEn(meses, '2026-06')).toEqual({ estado: 'al-dia', falta: 0 })
    expect(balancePorDpto(meses)['401']).toBeCloseTo(0, 2)
  })

  it('lo de más se usa una sola vez: primero el mes más antiguo', () => {
    const meses = [
      mes('2026-05', { '401': pago(CUOTA - 6) }),
      mes('2026-06', { '401': pago(CUOTA - 6) }),
      mes('2026-07', { '401': pago(CUOTA + 8) }),
    ]
    expect(estadoEn(meses, '2026-05')).toEqual({ estado: 'al-dia', falta: 0 })
    expect(estadoEn(meses, '2026-06')).toEqual({ estado: 'falta-parte', falta: 4 })
    // Suma de lo que se ve faltar = lo que el balance tiene en contra.
    expect(balancePorDpto(meses)['401']).toBeCloseTo(-4, 2)
  })

  it('un mes sin pago no aporta a favor ni se cubre', () => {
    const meses = [mes('2026-06', { '401': null }), mes('2026-07', { '401': pago(CUOTA - 8.56) })]
    expect(aFavorDeOtrosMeses(meses).get('2026-07')?.['401']).toBeUndefined()
    expect(estadoEn(meses, '2026-06').estado).toBe('sin-registrar')
  })

  it('un aviso sin confirmar no cuenta como pagado de más', () => {
    const avisado: Pago = { estado: 'aviso', fecha: '2026-06-28', monto: round2(CUOTA + 50) }
    const meses = [mes('2026-06', { '401': avisado }), mes('2026-07', { '401': pago(CUOTA - 8.56) })]
    expect(estadoEn(meses, '2026-07')).toEqual({ estado: 'falta-parte', falta: 8.56 })
  })

  it('no toca a los demás departamentos', () => {
    const meses = [mes('2026-06', { '401': pago(CUOTA + 32.95) }), mes('2026-07', { '101': pago(r0.cuotas['101'].total - 3) })]
    expect(aFavorDeOtrosMeses(meses).get('2026-07')?.['101']).toBeUndefined()
  })
})

describe('un mes sin pagar también cuenta (segunda ronda adversarial)', () => {
  it('marzo sin pagar, mayo +100, junio −50: junio sigue faltando', () => {
    const meses = [
      mes('2026-03', { '401': null }),
      mes('2026-05', { '401': pago(CUOTA + 100) }),
      mes('2026-06', { '401': pago(CUOTA - 50) }),
    ]
    // Lo de más se lo come marzo, que pide su cuota entera; junio no queda cubierto.
    expect(estadoEn(meses, '2026-06')).toEqual({ estado: 'falta-parte', falta: 50 })
    expect(balancePorDpto(meses)['401']).toBeLessThan(0)
  })

  it('cubierto en parte: el texto puede decir cuánto cubrió', () => {
    const meses = [mes('2026-01', { '401': pago(CUOTA + 10) }), mes('2026-06', { '401': pago(CUOTA - 30) })]
    const cubierto = aFavorDeOtrosMeses(meses).get('2026-06')?.['401']
    const p = { ...pago(CUOTA - 30), aFavorDeOtrosMeses: cubierto }
    expect(cubiertoDelMes(p, CUOTA)).toBe(10)
    expect(faltaDelMes(p, CUOTA)).toBe(20)
  })
})
