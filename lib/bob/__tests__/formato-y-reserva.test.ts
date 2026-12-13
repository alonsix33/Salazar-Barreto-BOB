/**
 * Lo que cambió para que Bob sirva: la lista que acompaña a una respuesta, a
 * qué pantalla lleva, y qué dice cuando una pregunta no salió.
 *
 * Los tres salen de la misma batería de preguntas reales: listas de seis
 * gastos metidas en una frase, una explicación del agua con un enlace a «Cómo
 * pagar», y —lo peor— la cuota del mes como respuesta a «¿cuál fue el mes más
 * caro?».
 */

import { describe, expect, it } from 'vitest'
import { aDosFrases, conFilas, numerosInventados, separarFilas } from '../guardas'
import { esPreguntaConcreta, llevaSegun } from '../index'
import { MAX_FILAS, type Llamada } from '../tipos'

const llamada = (herramienta: string, resultado: unknown = {}): Llamada => ({
  herramienta,
  argumentos: {},
  resultado,
  ms: 1,
})

describe('separarFilas · el párrafo por un lado y la lista por otro', () => {
  it('parte concepto y cifra por los últimos dos puntos', () => {
    const r = separarFilas('Noviembre costó S/ 4,104.48.\n- Guardianía: S/ 1,625.00\n- Ascensor: S/ 680.00')
    expect(r.prosa).toBe('Noviembre costó S/ 4,104.48.')
    expect(r.filas).toEqual([
      { etiqueta: 'Guardianía', valor: 'S/ 1,625.00' },
      { etiqueta: 'Ascensor', valor: 'S/ 680.00' },
    ])
  })

  it('un concepto con dos puntos dentro no se parte por el primero', () => {
    const r = separarFilas('- Cuota extra: portón: S/ 300.00')
    expect(r.filas).toEqual([{ etiqueta: 'Cuota extra: portón', valor: 'S/ 300.00' }])
  })

  it('el paréntesis final es la aclaración, no parte de la cifra', () => {
    const r = separarFilas('- Portón: + S/ 42.10 (gasto nuevo, entre seis)')
    expect(r.filas).toEqual([{ etiqueta: 'Portón', valor: '+ S/ 42.10', detalle: 'gasto nuevo, entre seis' }])
  })

  it('quita la negrita de Markdown, que la hoja no pinta', () => {
    const r = separarFilas('**Julio** fue el más caro.\n- **Tanque**: S/ 1,280.30')
    expect(r.prosa).toBe('Julio fue el más caro.')
    expect(r.filas[0]).toEqual({ etiqueta: 'Tanque', valor: 'S/ 1,280.30' })
  })

  it('sin lista, todo es texto y no hay filas', () => {
    expect(separarFilas('Tu cuota es S/ 453.83.')).toEqual({ prosa: 'Tu cuota es S/ 453.83.', filas: [] })
  })

  it('no deja pasar más líneas de las que caben', () => {
    const muchas = Array.from({ length: 20 }, (_, i) => `- Gasto ${i}: S/ ${i}.00`).join('\n')
    expect(separarFilas(muchas).filas).toHaveLength(MAX_FILAS)
  })

  it('el texto de después de la lista se junta con el de antes, y se recorta igual', () => {
    const r = separarFilas('Una.\n- A: 1\nDos.\nTres.')
    expect(aDosFrases(r.prosa)).toBe('Una. Dos.')
  })
})

describe('la guarda de cifras mira también la lista', () => {
  const llamadas = [llamada('gastosDe', { gastos: [{ concepto: 'Ascensor', monto: 680 }] })]

  it('una cifra de la lista que sale de la herramienta pasa', () => {
    const { prosa, filas } = separarFilas('Esto se gastó.\n- Ascensor: S/ 680.00')
    expect(numerosInventados(conFilas(prosa, filas), llamadas)).toEqual([])
  })

  it('una cifra inventada en una fila tumba la respuesta igual que en el texto', () => {
    const { prosa, filas } = separarFilas('Esto se gastó.\n- Ascensor: S/ 999.00')
    expect(numerosInventados(conFilas(prosa, filas), llamadas)).toEqual(['999'])
  })

  it('tampoco se esconde en la aclaración entre paréntesis', () => {
    const { prosa, filas } = separarFilas('Esto se gastó.\n- Ascensor: S/ 680.00 (antes S/ 555.00)')
    expect(numerosInventados(conFilas(prosa, filas), llamadas)).toEqual(['555'])
  })
})

describe('llevaSegun · el enlace sale de lo que Bob miró', () => {
  it('si miró el consumo, lleva al agua', () => {
    expect(llevaSegun([llamada('cuotaDe'), llamada('consumoDe')])?.hoja).toBe('agua')
  })

  it('si miró por qué cambió la cuota, lleva al cálculo', () => {
    expect(llevaSegun([llamada('porQueCambio')])?.hoja).toBe('calculo')
  })

  it('manda la última herramienta que tiene pantalla', () => {
    expect(llevaSegun([llamada('datosDeLaCuenta'), llamada('quienVive')])?.hoja).toBe('pagar')
  })

  it('sin pantalla que lo demuestre, no lleva a ninguna', () => {
    expect(llevaSegun([llamada('resumenDelAnio'), llamada('quienVive')])).toBeNull()
    expect(llevaSegun([])).toBeNull()
  })
})

describe('esPreguntaConcreta · cuándo la reserva dice que no salió', () => {
  it.each(['¿Cuál fue el mes más caro y por qué?', '¿Cuándo pintan la fachada del edificio?', 'dime cuanto llevamos en total este año'])(
    'concreta: %s',
    (texto) => expect(esPreguntaConcreta(texto)).toBe(true),
  )

  it.each(['ayuda', 'hola', 'no entiendo esta app para nada', 'no sé qué hacer con esto', 'que me puedes ayudar tú'])(
    'vaga, se adelanta con el estado del pago: %s',
    (texto) => expect(esPreguntaConcreta(texto)).toBe(false),
  )

  it('lo que el catálogo sí entiende no es «no salió»: tiene respuesta', () => {
    expect(esPreguntaConcreta('¿En qué se gastó la plata de este mes?')).toBe(false)
    expect(esPreguntaConcreta('¿Por qué pago más que el mes pasado?')).toBe(false)
  })
})
