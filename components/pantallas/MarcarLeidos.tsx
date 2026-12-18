'use client'

import { useHoja } from '@/components/hojas/Hojas'
import { useMutation } from '@tanstack/react-query'
import { COPYS } from '@/lib/copys'
import type { DptoId } from '@/lib/calculo/tipos'

/** "Marcar todo leído" · apaga el punto de la campana. */
export function MarcarLeidos({ dpto }: { dpto: DptoId }) {
  const { refrescar } = useHoja()
  const { mutate, isPending } = useMutation({
    mutationFn: async () => {
      const r = await fetch('/api/avisos/leer', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ dpto }),
      })
      if (!r.ok) throw new Error('No se pudo marcar')
      return r.json()
    },
    onSuccess: () => refrescar(),
  })

  return (
    <button type="button" onClick={() => mutate()} aria-disabled={isPending} className="enlace-accion">
      {COPYS.avisos.marcarLeido}
    </button>
  )
}
