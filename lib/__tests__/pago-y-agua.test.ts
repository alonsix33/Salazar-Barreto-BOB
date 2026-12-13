import { describe, expect, it } from 'vitest'
import { porTransferir } from '../pago'
import { compararAgua } from '../agua'
import { agruparCuenta } from '../formato'

/**
 * Lo que se transfiere no siempre es la cuota.
 *
 * Es la cifra que el vecino va a teclear en su banco. Si esta resta falla,
 * alguien deposita de más o de menos, y nadie se entera hasta el cierre
 * siguiente.
 */
describe('porTransferir · el monto que va en el botón de pagar', () => {
  it('con saldo a favor, se descuenta de la cuota', () => {
    // El 101 en noviembre: cuota 453.83, traía 4.58 a favor.
    expect(porTransferir(-449.25, 453.83, 'sin-registrar')).toEqual({ monto: 449.25, aFavor: 4.58, deAntes: 0 })
  })

  it('sin nada de antes, es la cuota y no hay nada que explicar', () => {
    expect(porTransferir(-453.83, 453.83, 'sin-registrar')).toEqual({ monto: 453.83, aFavor: 0, deAntes: 0 })
  })

  it('si quedó algo de un mes anterior, se suma y se dice cuánto', () => {
    expect(porTransferir(-553.83, 453.83, 'sin-registrar')).toEqual({ monto: 553.83, aFavor: 0, deAntes: 100 })
  })

  it('si el saldo a favor cubre la cuota entera, no se transfiere nada', () => {
    expect(porTransferir(10, 453.83, 'sin-registrar')).toEqual({ monto: 0, aFavor: 453.83, deAntes: 0 })
  })

  it('cuando falta una parte, solo cuenta lo que falta de este mes', () => {
    expect(porTransferir(-53.83, 453.83, 'falta-parte', 53.83)).toEqual({ monto: 53.83, aFavor: 0, deAntes: 0 })
  })

  it('al día, sin cobro o en verificación no hay nada que transferir', () => {
    expect(porTransferir(0, 453.83, 'al-dia')).toBeNull()
    expect(porTransferir(0, 0, 'sin-cobro')).toBeNull()
    expect(porTransferir(-453.83, 453.83, 'en-verificacion')).toBeNull()
  })
})

describe('compararAgua · el mes frente a lo que el departamento suele gastar', () => {
  it('sin meses anteriores no se compara con nada', () => {
    expect(compararAgua(10, [])).toBe('sin-historia')
  })

  it('una diferencia chica no es noticia', () => {
    expect(compararAgua(10.7, [10, 10])).toBe('igual')
    expect(compararAgua(9.3, [10, 10])).toBe('igual')
  })

  it('distingue más y menos de bastante más y bastante menos', () => {
    expect(compararAgua(11.5, [10, 10])).toBe('mas')
    expect(compararAgua(13, [10, 10])).toBe('mucho-mas')
    expect(compararAgua(8.5, [10, 10])).toBe('menos')
    expect(compararAgua(7, [10, 10])).toBe('mucho-menos')
  })

  it('con promedio en cero no divide entre cero', () => {
    expect(compararAgua(0, [0, 0])).toBe('igual')
    expect(compararAgua(3, [0, 0])).toBe('mas')
  })
})

describe('agruparCuenta · se lee en grupos, se copia entera', () => {
  it('una cuenta del BCP de 14 dígitos', () => {
    expect(agruparCuenta('19112345678012')).toBe('191 1234 5678 012')
  })

  it('un CCI de 20 dígitos', () => {
    expect(agruparCuenta('00219111234567801255')).toBe('002 191 112345678012 55')
  })

  it('no pierde ni cambia ningún dígito', () => {
    for (const n of ['19112345678012', '00219111234567801255']) {
      expect(agruparCuenta(n).replace(/\s/g, '')).toBe(n)
    }
  })

  it('lo que no reconoce lo deja tal cual', () => {
    expect(agruparCuenta('12345')).toBe('12345')
    expect(agruparCuenta('por confirmar')).toBe('por confirmar')
  })
})
