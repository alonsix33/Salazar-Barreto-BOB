/**
 * Las consultas del teléfono que comparten las hojas, en un solo sitio.
 *
 * La hoja que se abre y la precarga que se adelanta (`PrecargaHojas` en
 * layout-cliente.tsx) tienen que usar **la misma llave y la misma función**:
 * si una pidiera `['mes', mes]` y la otra `['mes', mes, 'v2']`, la precarga
 * llenaría una caché que la hoja nunca lee, y la hoja seguiría diciendo
 * «Cargando…» sin que nada se pusiera rojo.
 */

import type { HistorialDpto } from '@/lib/datos/historial'
import type { DptoId, MesId, PagosMes, ResultadoMes } from '@/lib/calculo/tipos'

/**
 * Las respuestas que el service worker saca de su copia (sin red, o con la red
 * tardando más de 3 s) llevan la cabecera `x-sb-desde-cache`. Se marcan en el
 * dato: con las consultas sin vencimiento, una respuesta así quedaba guardada
 * para siempre, y la constancia decía «Pendiente» con el pago ya confirmado
 * mientras Inicio decía «Pagado». Marcadas, vencen al instante
 * (`staleTime` en layout-cliente.tsx) y se piden de nuevo al volver la red.
 */
export interface DesdeCache {
  _desdeCache?: true
}

export function esDesdeCache(dato: unknown): boolean {
  return typeof dato === 'object' && dato !== null && (dato as DesdeCache)._desdeCache === true // se mira una sola clave
}

/** Lee el JSON y, si vino de la copia del service worker, lo marca. */
export async function leerMarcado<T extends object>(r: Response): Promise<T & DesdeCache> {
  const dato = (await r.json()) as T // la forma la da la ruta del servidor de cada consulta
  return r.headers.has('x-sb-desde-cache') ? { ...dato, _desdeCache: true } : dato
}

export interface MesDelServidor {
  resultado: ResultadoMes
  pagos: PagosMes
  version: number
  publicadoEn: string | null
}

export function consultaMes(mes: MesId) {
  return {
    queryKey: ['mes', mes] as const,
    queryFn: async (): Promise<MesDelServidor & DesdeCache> => {
      const r = await fetch(`/api/meses/${mes}`)
      if (!r.ok) throw new Error('No se pudo cargar el mes')
      return leerMarcado<MesDelServidor>(r)
    },
  }
}

export function consultaHistorial(dpto: DptoId) {
  return {
    queryKey: ['historial', dpto] as const,
    queryFn: async (): Promise<HistorialDpto & DesdeCache> => {
      const r = await fetch(`/api/dptos/${dpto}/historial`)
      if (!r.ok) throw new Error('No se pudo cargar el historial')
      return leerMarcado<HistorialDpto>(r)
    },
  }
}
