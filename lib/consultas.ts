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

export interface MesDelServidor {
  resultado: ResultadoMes
  pagos: PagosMes
  version: number
  publicadoEn: string | null
}

export function consultaMes(mes: MesId) {
  return {
    queryKey: ['mes', mes] as const,
    queryFn: async (): Promise<MesDelServidor> => {
      const r = await fetch(`/api/meses/${mes}`)
      if (!r.ok) throw new Error('No se pudo cargar el mes')
      return r.json()
    },
  }
}

export function consultaHistorial(dpto: DptoId) {
  return {
    queryKey: ['historial', dpto] as const,
    queryFn: async (): Promise<HistorialDpto> => {
      const r = await fetch(`/api/dptos/${dpto}/historial`)
      if (!r.ok) throw new Error('No se pudo cargar el historial')
      return r.json()
    },
  }
}
