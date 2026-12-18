'use client'

import { useState } from 'react'
import { COPYS } from '@/lib/copys'
import { estadoCuota } from '@/lib/estados'
import { fmt } from '@/lib/calculo/redondeo'
import { nombreMes } from '@/lib/calculo/mes'
import { fechaCorta } from '@/lib/formato'
import type { FilaHistorial } from '@/lib/datos/historial'
import { useHoja } from '@/components/hojas/Hojas'
import { Flecha } from '@/components/ui/Flecha'

/**
 * «Tus pagos»: un mes por fila, del más nuevo al más antiguo. Tocar uno abre
 * su recibo.
 *
 * Se ven seis y el resto se despliega: medio año es lo que alguien revisa; el
 * año entero empuja todo lo demás fuera de la pantalla.
 */
const A_LA_VISTA = 6
const capital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

export function ListaPagos({ filas }: { filas: readonly FilaHistorial[] }) {
  const { abrir } = useHoja()
  const [todas, setTodas] = useState(false)
  const T = COPYS.misPagos
  const orden = [...filas].reverse()
  const visibles = todas ? orden : orden.slice(0, A_LA_VISTA)
  const variosAnios = new Set(filas.map((f) => f.mes.slice(0, 4))).size > 1

  return (
    <div className="tarjeta tarjeta-lista entra">
      <ul className="lista">
        {visibles.map((f) => {
          const estado = estadoCuota(
            f.estado ? { estado: f.estado, monto: f.monto, aFavorDeOtrosMeses: f.aFavorDeOtrosMeses } : null,
            f.cuota ?? undefined,
          )
          const nombre = capital(nombreMes(f.mes)) + (variosAnios ? ` ${f.mes.slice(0, 4)}` : '')
          return (
            <li key={f.mes} className="fila-envoltura">
              <button type="button" onClick={() => abrir('recibo', f.mes)} className="fila fila-toque">
                <span className="fila-texto">
                  <span className="tipo-cuerpo-lista">{nombre}</span>
                  <span className="tipo-contexto text-gris fila-detalle">{T.fila[estado](fechaCorta(f.fecha))}</span>
                </span>
                <span className="fila-monto">
                  <span className="tipo-monto-fila">{f.cuota === null ? T.sinMonto : COPYS.historial.soles(fmt(f.cuota))}</span>
                  <Flecha />
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      {!todas && orden.length > A_LA_VISTA && (
        <button type="button" onClick={() => setTodas(true)} className="enlace-accion lista-ver-mas">
          {T.verAnteriores} <span aria-hidden="true">→</span>
        </button>
      )}
    </div>
  )
}
