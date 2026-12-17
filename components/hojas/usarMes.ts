'use client'

import { useQuery } from '@tanstack/react-query'
import type { MesId } from '@/lib/calculo/tipos'
import { consultaMes } from '@/lib/consultas'

/**
 * Un mes publicado, para las hojas que lo muestran desde el cliente.
 *
 * Una sola clave de caché para todas: abrir «Gastos» y luego «Cómo se
 * repartió» del mismo mes no vuelve a pedirlo.
 */
export function usarMes(mes: MesId) {
  return useQuery(consultaMes(mes))
}
