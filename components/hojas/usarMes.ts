'use client'

import { useQuery } from '@tanstack/react-query'
import type { MesId, PagosMes, ResultadoMes } from '@/lib/calculo/tipos'

/**
 * Un mes publicado, para las hojas que lo muestran desde el cliente.
 *
 * Una sola clave de caché para todas: abrir «Gastos» y luego «Cómo se
 * repartió» del mismo mes no vuelve a pedirlo.
 */
export function usarMes(mes: MesId) {
  return useQuery({
    queryKey: ['mes', mes],
    queryFn: async (): Promise<{ resultado: ResultadoMes; pagos: PagosMes; publicadoEn: string | null }> => {
      const r = await fetch(`/api/meses/${mes}`)
      if (!r.ok) throw new Error('No se pudo cargar el mes')
      return r.json()
    },
  })
}
