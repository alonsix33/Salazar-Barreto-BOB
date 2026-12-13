/**
 * Lo que se le dio a Bob para que sirva, enchufado a la base.
 *
 * Sale de una batería de 23 preguntas hechas con el modelo de verdad. Una de
 * cada cinco terminaba con la cuota del mes como respuesta a otra cosa, porque
 * el modelo había sumado o promediado a mano, la guarda tiraba la respuesta
 * —con razón: no podía saber de dónde salía la cifra— y el catálogo contestaba
 * lo único que sabe contestar sin entender la pregunta.
 *
 * Aquí se fijan los cuatro arreglos: las cifras que antes sumaba el modelo
 * ahora vienen de una herramienta, la explicación de por qué cambió la cuota
 * cuadra al céntimo, el modelo tiene una oportunidad de corregirse, y cuando
 * ni así sale, Bob lo dice en vez de contestar otra pregunta.
 */

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { preguntarABob } from '@/lib/bob'
import { aperturaDeBob } from '@/lib/bob/apertura'
import { herramienta } from '@/lib/bob/herramientas'
import { COPYS } from '@/lib/copys'
import type { Contexto } from '@/lib/bob/tipos'
import { prisma, resembrar } from './entorno'

const YO: Contexto = { dpto: '401', mes: '2026-06', esAdmin: false }
const fetchDeVerdad = globalThis.fetch

beforeAll(async () => {
  await resembrar()
}, 60_000)

afterEach(() => {
  globalThis.fetch = fetchDeVerdad
  delete process.env.BOB_MODO
  delete process.env.DEEPSEEK_API_KEY
})

afterAll(async () => {
  await prisma.$disconnect()
})

const llamar = async (nombre: string, argumentos: Record<string, unknown> = {}, contexto = YO) =>
  (await herramienta(nombre)!.ejecutar(argumentos, contexto)) as Record<string, unknown>

/** «+ S/ 12.30» o «− S/ 4.58», en céntimos con su signo. */
const aCentimos = (valor: string) =>
  Math.round(Number(valor.replace(/[^\d.]/g, '')) * 100) * (valor.trim().startsWith('−') ? -1 : 1)

/** Un DeepSeek que llama a las herramientas dadas y después va diciendo los textos, uno por vuelta. */
function deepseekQueVaDiciendo(herramientas: string[], textos: string[]) {
  let vuelta = 0
  const pedidos: unknown[] = []
  const falso = async (_url: unknown, opciones?: RequestInit): Promise<Response> => {
    pedidos.push(JSON.parse(String(opciones?.body)))
    const n = vuelta++
    const mensaje =
      n === 0
        ? {
            role: 'assistant',
            content: null,
            tool_calls: herramientas.map((h, i) => ({ id: `c${i}`, type: 'function', function: { name: h, arguments: '{}' } })),
          }
        : { role: 'assistant', content: textos[Math.min(n - 1, textos.length - 1)] }
    return new Response(JSON.stringify({ choices: [{ message: mensaje }] }), { status: 200 })
  }
  return { falso: falso as typeof fetch, pedidos }
}

describe('porQueCambio · la explicación cuadra con la cuota', () => {
  it('las líneas suman, al céntimo, la diferencia entre las dos cuotas', async () => {
    const r = await llamar('porQueCambio')
    expect(r.hayMesAnterior).toBe(true)
    const lineas = r.lineas as { que: string; cuanto: string }[]
    const suma = lineas.reduce((s, l) => s + aCentimos(l.cuanto), 0)
    expect(suma).toBe(Math.round((r.cuotaAhora as number) * 100) - Math.round((r.cuotaAntes as number) * 100))
    expect(String(r.titular)).toMatch(/^Pagas /)
  })

  it('las dos cuotas son las mismas que da cuotaDe', async () => {
    const r = await llamar('porQueCambio')
    expect(r.cuotaAhora).toBe((await llamar('cuotaDe')).total)
    expect(r.cuotaAntes).toBe((await llamar('cuotaDe', { mes: '2026-05' })).total)
  })

  it('no explica la cuota de otro departamento a quien no administra', async () => {
    expect(await llamar('porQueCambio', { dpto: '202' })).toEqual({ error: 'sin-departamento' })
    expect((await llamar('porQueCambio', { dpto: '202' }, { ...YO, esAdmin: true })).dpto).toBe('202')
  })
})

describe('explicaCuota · las dos partes, con su nombre', () => {
  it('mantenimiento más agua menos saldo a favor da la cuota', async () => {
    const r = await llamar('explicaCuota')
    const mant = r.mantenimiento as { monto: number; porcentajeDelEdificioQueLeToca: number }
    const agua = r.tuAgua as { monto: number; m3: number; precioDelM3: number }
    expect(Math.round((mant.monto + agua.monto - ((r.saldoAFavor as number | null) ?? 0)) * 100)).toBe(
      Math.round((r.cuota as number) * 100),
    )
    expect(Math.round(agua.m3 * agua.precioDelM3 * 100)).toBe(Math.round(agua.monto * 100))
    // El porcentaje va con nombre de porcentaje: como `flat` se leyó como soles.
    expect(mant.porcentajeDelEdificioQueLeToca).toBe(10.21)
    expect(JSON.stringify(r)).not.toContain('"flat"')
  })
})

describe('resumenDelAnio · los totales vienen sumados', () => {
  it('el total del año es la suma de sus meses, y el más caro es el más caro', async () => {
    const r = await llamar('resumenDelAnio')
    const e = r.edificio as {
      totalDelAnio: number
      promedioPorMes: number
      porMes: { mes: string; total: number }[]
      mesMasCaro: { mes: string; total: number }
      porConcepto: { concepto: string; totalDelAnio: number }[]
    }
    expect(e.porMes.length).toBe(r.mesesCerrados)
    expect(Math.round(e.totalDelAnio * 100)).toBe(Math.round(e.porMes.reduce((s, m) => s + m.total, 0) * 100))
    expect(e.mesMasCaro.total).toBe(Math.max(...e.porMes.map((m) => m.total)))
    // Los conceptos, sumados, también dan el total: no se pierde ni se duplica ninguno.
    expect(Math.round(e.porConcepto.reduce((s, c) => s + c.totalDelAnio, 0) * 100)).toBe(Math.round(e.totalDelAnio * 100))
  })

  it('las cuotas del departamento son las de cuotaDe, mes por mes', async () => {
    const r = await llamar('resumenDelAnio')
    const d = r.departamento as { totalEnCuotas: number; porMes: { mes: string; cuota: number }[] }
    for (const m of d.porMes) expect(m.cuota, m.mes).toBe((await llamar('cuotaDe', { mes: m.mes })).total)
    expect(Math.round(d.totalEnCuotas * 100)).toBe(Math.round(d.porMes.reduce((s, m) => s + m.cuota, 0) * 100))
  })

  it('del departamento de otro no da nada, pero el edificio sí', async () => {
    const r = await llamar('resumenDelAnio', { dpto: '202' })
    expect(r.departamento).toBeUndefined()
    expect(r.edificio).toBeDefined()
  })
})

describe('el modelo tiene una oportunidad de corregirse', () => {
  it('si se corrige, sale su respuesta y no la del catálogo', async () => {
    process.env.BOB_MODO = 'deepseek'
    process.env.DEEPSEEK_API_KEY = 'de-mentira'
    const total = (await llamar('cuotaDe')).total as number
    const { falso, pedidos } = deepseekQueVaDiciendo(
      ['cuotaDe'],
      ['Tu cuota es S/ 999.99.', `Tu cuota de junio es S/ ${total.toFixed(2)}.`],
    )
    globalThis.fetch = falso
    const r = await preguntarABob('¿Cuánto debo este mes?', YO)
    expect(r.modo).toBe('deepseek')
    expect(r.motivoCaida).toBeNull()
    expect(r.texto).toContain(total.toFixed(2))
    // Y se le dijo cuál era la cifra, no un «inténtalo de nuevo».
    const ultimo = pedidos[pedidos.length - 1] as { messages: { role: string; content: string }[] }
    expect(ultimo.messages[ultimo.messages.length - 1]!.content).toContain('999.99')
  })

  it('una sola: si insiste, se descarta como siempre', async () => {
    process.env.BOB_MODO = 'deepseek'
    process.env.DEEPSEEK_API_KEY = 'de-mentira'
    const { falso, pedidos } = deepseekQueVaDiciendo(['cuotaDe'], ['Tu cuota es S/ 999.99.', 'Tu cuota es S/ 888.88.'])
    globalThis.fetch = falso
    const r = await preguntarABob('¿Cuánto debo este mes?', YO)
    expect(r.motivoCaida).toBe('numero-inventado')
    expect(r.texto).not.toMatch(/999\.99|888\.88/)
    expect(pedidos).toHaveLength(3)
  })
})

describe('cuando no sale, lo dice', () => {
  it('una pregunta concreta que el catálogo no entiende no se contesta con la cuota', async () => {
    process.env.BOB_MODO = 'deepseek'
    process.env.DEEPSEEK_API_KEY = 'de-mentira'
    globalThis.fetch = deepseekQueVaDiciendo(['resumenDelAnio'], ['El más caro costó S/ 123,456.78.']).falso
    const r = await preguntarABob('¿Cuál fue el mes más caro y por qué?', YO)
    expect(r.motivoCaida).toBe('numero-inventado')
    expect(r.texto).toBe(COPYS.bob.noSalio)
    expect(r.lleva).toBeNull()
  })

  it('un «ayuda» sí se sigue adelantando con el estado del pago', async () => {
    process.env.BOB_MODO = 'deepseek'
    process.env.DEEPSEEK_API_KEY = 'de-mentira'
    globalThis.fetch = deepseekQueVaDiciendo(['cuotaDe'], ['Son S/ 999.99.']).falso
    const r = await preguntarABob('ayuda', YO)
    expect(r.motivoCaida).toBe('numero-inventado')
    expect(r.texto).not.toBe(COPYS.bob.noSalio)
    expect(r.texto).toMatch(/\d/)
  })
})

describe('la lista de una respuesta', () => {
  it('el modelo la escribe con guiones y llega separada del texto', async () => {
    process.env.BOB_MODO = 'deepseek'
    process.env.DEEPSEEK_API_KEY = 'de-mentira'
    const g = (await llamar('gastosDe')) as { total: number; gastos: { concepto: string; monto: number | null }[] }
    const dos = g.gastos.filter((x) => x.monto != null).slice(0, 2)
    const texto = [`Junio costó S/ ${g.total.toFixed(2)}.`, ...dos.map((x) => `- ${x.concepto}: S/ ${x.monto!.toFixed(2)}`)].join('\n')
    globalThis.fetch = deepseekQueVaDiciendo(['gastosDe'], [texto]).falso
    const r = await preguntarABob('¿En qué se fue la plata?', YO)
    expect(r.motivoCaida).toBeNull()
    expect(r.texto).toBe(`Junio costó S/ ${g.total.toFixed(2)}.`)
    expect(r.filas.map((f) => f.etiqueta)).toEqual(dos.map((x) => x.concepto))
    expect(r.lleva?.hoja).toBe('calculo')
    // En el registro queda lo que se vio: el texto con su lista.
    const guardada = await prisma.consultaBob.findFirst({ orderBy: { momento: 'desc' } })
    expect(guardada!.respuesta).toContain(`- ${dos[0]!.concepto}: `)
  })

  it('una cifra inventada en una línea tumba la respuesta igual que en el texto', async () => {
    process.env.BOB_MODO = 'deepseek'
    process.env.DEEPSEEK_API_KEY = 'de-mentira'
    const g = (await llamar('gastosDe')) as { total: number }
    // El párrafo es correcto; lo inventado está solo en la lista, las dos veces.
    const texto = `Junio costó S/ ${g.total.toFixed(2)}.\n- Piscina: S/ 77,777.77`
    globalThis.fetch = deepseekQueVaDiciendo(['gastosDe'], [texto]).falso
    const r = await preguntarABob('¿En qué se fue la plata?', YO)
    expect(r.motivoCaida).toBe('numero-inventado')
    expect(JSON.stringify(r.filas)).not.toContain('77,777.77')
  })

  it('sin modelo, «¿por qué pago más?» responde con el titular y las líneas', async () => {
    const r = await preguntarABob('¿Por qué pago más o menos este mes?', YO)
    expect(r.modo).toBe('determinista')
    expect(r.texto).toMatch(/^Pagas /)
    expect(r.filas.length).toBeGreaterThan(0)
  })
})

describe('la apertura · lo que Bob dice sin que pregunten', () => {
  it('dice la cuota del mes y cómo va el pago, con la cifra de cuotaDe', async () => {
    const a = await aperturaDeBob(YO)
    const total = (await llamar('cuotaDe')).total as number
    expect(a!.texto).toContain(total.toFixed(2))
    expect(a!.cambio).toMatch(/^Pagas .+\.$/)
    expect(a!.sugeridas.length).toBeGreaterThan(1)
  })

  it('no escribe en la base: abrir a Bob no es consultarlo', async () => {
    const antes = await prisma.consultaBob.count()
    await aperturaDeBob(YO)
    expect(await prisma.consultaBob.count()).toBe(antes)
  })

  it('sin departamento o con un mes sin cerrar, no dice nada', async () => {
    expect(await aperturaDeBob({ ...YO, dpto: null })).toBeNull()
    expect(await aperturaDeBob({ ...YO, mes: '2031-01' })).toBeNull()
  })
})
