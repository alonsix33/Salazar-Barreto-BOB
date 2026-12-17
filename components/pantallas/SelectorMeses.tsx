'use client'

import { EnlaceAlTocar } from '@/components/EnlaceAlTocar'
import { useEffect, useRef, useState } from 'react'
import type { MesId } from '@/lib/calculo/tipos'
import { nombreMes } from '@/lib/calculo/mes'

const capital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1).toLowerCase()
import type { ResumenMes } from '@/lib/datos/meses'

/**
 * El carrusel de meses de P2. `03-pantallas.md`.
 *
 * Se autocentra en el mes activo al abrir: con doce meses, el que te interesa
 * puede quedar fuera de pantalla y nadie va a deslizar a ciegas.
 */
export function SelectorMeses({ meses, activo: activoDeVerdad }: { meses: readonly ResumenMes[]; activo: MesId }) {
  const tira = useRef<HTMLDivElement>(null)
  /**
   * El mes tocado se marca **al tocarlo**: los meses se precargan recién al
   * tocar, así que la pantalla tarda lo que tarde el servidor, y sin esto el
   * chip no daba ninguna señal durante ese tiempo (medido: ~0,9 s quieto con
   * la latencia de producción). Vuelve al de verdad cuando llega la pantalla.
   */
  const [tocado, setTocado] = useState<MesId | null>(null)
  useEffect(() => setTocado(null), [activoDeVerdad])
  useEffect(() => {
    if (!tocado) return
    const t = setTimeout(() => setTocado(null), 10_000)
    return () => clearTimeout(t)
  }, [tocado])
  const activo = tocado ?? activoDeVerdad

  useEffect(() => {
    const contenedor = tira.current
    const seleccionado = contenedor?.querySelector<HTMLElement>('[data-activo="si"]')
    if (!contenedor || !seleccionado) return
    const fin = seleccionado.offsetLeft + seleccionado.offsetWidth + 24
    if (fin > contenedor.scrollLeft + contenedor.clientWidth) {
      contenedor.scrollLeft = fin - contenedor.clientWidth
    } else if (seleccionado.offsetLeft < contenedor.scrollLeft) {
      contenedor.scrollLeft = Math.max(0, seleccionado.offsetLeft - 24)
    }
  }, [activo])

  return (
    <div ref={tira} data-scroll-x=""
      className="scroll-limpio selector-meses" role="tablist" aria-label="Elegir mes">
      {meses.map((m) => {
        const esActivo = m.mes === activo
        return (
          // Al tocar y no al aparecer: eran doce precargas en cada visita a Edificio.
          <EnlaceAlTocar
            key={m.mes}
            href={`/edificio/${m.mes}`}
            role="tab"
            aria-selected={esActivo}
            data-activo={esActivo ? 'si' : 'no'}
            onClick={() => setTocado(m.mes)}
            className={`selector-mes ${esActivo ? 'selector-mes-activo' : 'selector-mes-inactivo'}`}
          >
            {esActivo ? capital(nombreMes(m.mes)) : capital(m.corto.replace(/\.$/, ''))}
          </EnlaceAlTocar>
        )
      })}
    </div>
  )
}
