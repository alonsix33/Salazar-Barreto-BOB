/**
 * Los avisos y su estado de lectura.
 *
 * Los siete ven lo mismo: no hay avisos privados. Lo único que es por
 * departamento es si ya lo leíste, que solo sirve para apagar el punto de la
 * campana.
 */

import { cache } from 'react'
import { unstable_cache } from 'next/cache'
import { prisma } from './prisma'
import { TAG_AVISOS } from './etiquetas'
import type { DptoId } from '@/lib/calculo/tipos'
import type { TipoAviso } from '@prisma/client'

export interface AvisoVisto {
  id: string
  tipo: TipoAviso
  titulo: string
  detalle: string
  mes: string | null
  creadoEn: string
  leido: boolean
}

const MAXIMO = 100

/**
 * Todos los avisos que se enseñan y quién leyó cada uno, de una vez.
 *
 * Son a lo sumo cien avisos y siete departamentos: unas setecientas filas
 * cortas. Leerlas juntas y en caché cuesta menos que preguntar por un número:
 * el contador de la campana eran dos consultas en fila en **cada** visita a
 * Inicio, y cada consulta cuesta ~350 ms desde Vercel hasta la base (medido).
 * La caché la tira cualquier escritura en `Aviso` o `AvisoLeido`
 * (`INVALIDA` en etiquetas.ts).
 */
interface Conjunto {
  /** Cuántos avisos hay en total (también los que pasan de los cien). */
  total: number
  avisos: Omit<AvisoVisto, 'leido'>[]
  /** Los departamentos que leyeron cada aviso, y cuántos leyó cada uno en total. */
  leidosPorAviso: Record<string, string[]>
  leidosPorDpto: Record<string, number>
}

async function leerConjunto(): Promise<Conjunto> {
  const [total, filas, leidos] = await Promise.all([
    prisma.aviso.count(),
    prisma.aviso.findMany({ orderBy: { creadoEn: 'desc' }, take: MAXIMO }),
    prisma.avisoLeido.findMany({ select: { avisoId: true, dptoId: true } }),
  ])
  const leidosPorAviso: Record<string, string[]> = {}
  const leidosPorDpto: Record<string, number> = {}
  for (const l of leidos) {
    ;(leidosPorAviso[l.avisoId] ??= []).push(l.dptoId)
    leidosPorDpto[l.dptoId] = (leidosPorDpto[l.dptoId] ?? 0) + 1
  }
  return {
    total,
    avisos: filas.map((a) => ({
      id: a.id,
      tipo: a.tipo,
      titulo: a.titulo,
      detalle: a.detalle,
      mes: a.mes,
      creadoEn: a.creadoEn.toISOString(),
    })),
    leidosPorAviso,
    leidosPorDpto,
  }
}

/**
 * Igual que la foto del edificio: dentro de Next, en caché entre peticiones y
 * memorizado dentro de una; fuera de Next (pruebas, scripts), directo, para que
 * una prueba que escribe y vuelve a leer vea lo nuevo.
 */
const leerConjuntoCacheado = unstable_cache(leerConjunto, ['avisos:conjunto:v1'], {
  tags: [TAG_AVISOS],
  revalidate: 300,
})
const conjunto: () => Promise<Conjunto> = process.env.NEXT_RUNTIME
  ? cache(() => leerConjuntoCacheado())
  : leerConjunto

/** Los avisos, del más nuevo al más viejo, con si este departamento los leyó. */
export async function avisosPara(dpto: DptoId): Promise<AvisoVisto[]> {
  const c = await conjunto()
  return c.avisos.map((a) => ({ ...a, leido: (c.leidosPorAviso[a.id] ?? []).includes(dpto) }))
}

/** Cuántos no ha leído: es lo que enciende el punto de la campana. */
export async function sinLeer(dpto: DptoId): Promise<number> {
  const c = await conjunto()
  return Math.max(0, c.total - (c.leidosPorDpto[dpto] ?? 0))
}

/**
 * Una huella corta de los avisos: cambia si llega uno nuevo o si alguien marca
 * leídos. La usa la comprobación de «¿hay datos nuevos?» del teléfono.
 */
export async function huellaAvisos(dpto: DptoId | null): Promise<string> {
  const c = await conjunto()
  // Solo lo que ve este departamento: que otro vecino lea un aviso no le
  // cambia nada en pantalla, y no debe hacer refrescar los siete teléfonos.
  const leidos = dpto ? (c.leidosPorDpto[dpto] ?? 0) : 0
  return `${c.total}.${leidos}.${c.avisos[0]?.id ?? '-'}`
}

/** Lo mismo, leído directo: después de escribir, la caché puede ir un paso atrás. */
async function sinLeerAhora(dpto: DptoId): Promise<number> {
  const total = await prisma.aviso.count()
  const leidos = await prisma.avisoLeido.count({ where: { dptoId: dpto } })
  return Math.max(0, total - leidos)
}

/** Marca leídos. Sin lista, marca todos: es "Marcar todo leído". */
export async function marcarLeidos(dpto: DptoId, ids?: readonly string[]) {
  const objetivo = ids?.length
    ? ids
    : (await prisma.aviso.findMany({ select: { id: true }, take: MAXIMO, orderBy: { creadoEn: 'desc' } })).map(
        (a) => a.id,
      )
  await prisma.avisoLeido.createMany({
    data: objetivo.map((avisoId) => ({ avisoId, dptoId: dpto })),
    skipDuplicates: true,
  })
  return { leidos: objetivo.length, sinLeer: await sinLeerAhora(dpto) }
}
