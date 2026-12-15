'use client'

import { useQuery } from '@tanstack/react-query'
import { fmt, round2 } from '@/lib/calculo/redondeo'
import { aporteDeFila } from '@/lib/estados'
import { fechaCorta } from '@/lib/formato'
import type { DptoId } from '@/lib/calculo/tipos'
import type { HistorialDpto } from '@/lib/datos/historial'
import { Hoja } from './Hoja'
import { COPYS } from '@/lib/copys'

/**
 * `pagos` y `agua` · la historia del departamento. `03-pantallas.md`.
 *
 * Son la misma hoja con dos columnas distintas, porque son la misma lista de
 * meses vista desde dos lados. Separarlas en dos componentes duplicaría el
 * mismo scroll y la misma carga.
 */
export function HojaHistorial({ dpto, modo }: { dpto: DptoId; modo: 'pagos' | 'agua' }) {
  const esAgua = modo === 'agua'
  const { data, isLoading, isError } = useQuery({
    queryKey: ['historial', dpto],
    queryFn: async (): Promise<HistorialDpto> => {
      const r = await fetch(`/api/dptos/${dpto}/historial`)
      if (!r.ok) throw new Error('No se pudo cargar el historial')
      return r.json()
    },
  })

  const filas = [...(data?.filas ?? [])].reverse()

  const titulo = esAgua ? COPYS.historial.tituloAgua(dpto) : COPYS.historial.tituloPagos(dpto)

  return (
    <Hoja titulo={titulo} altura="alta">
      <div className="hoja-cuerpo">
        <p className={`tipo-etiqueta-pequena ${esAgua ? 'text-agua' : 'text-gris'} historial-hoja-etiqueta`}>
          {titulo}
        </p>
        <h2 className="tipo-titulo-hoja historial-hoja-titulo">
          {esAgua ? COPYS.historial.mesesDeLecturas(filas.length) : COPYS.historial.mesesRegistrados(filas.length)}
        </h2>

        {isLoading && <p className="tipo-cuerpo-menor text-gris">{COPYS.historial.cargando}</p>}
        {isError && <p className="tipo-cuerpo-menor text-gris">{COPYS.historial.noSePudo}</p>}
        {!isLoading && !isError && filas.length === 0 && (
          <p className="tipo-cuerpo-menor text-gris">{COPYS.historial.vacio}</p>
        )}

        {filas.length > 0 && (
          <ul className="tarjeta tarjeta-lista lista">
            {filas.map((f) => (
              <li key={f.mes} className="fila">
                <span className="fila-texto">
                  <span className="tipo-cuerpo-lista">{f.etiqueta}</span>
                  <span className="tipo-contexto text-gris fila-detalle">
                    {esAgua
                      ? COPYS.historial.m3(fmt(f.m3))
                      : f.estado === 'aviso'
                        ? COPYS.historial.avisoEl(fechaCorta(f.fecha))
                        : f.estado === 'confirmado'
                          ? aporteDeFila(f)?.completo === false
                            ? COPYS.historial.pagasteYFalta(fmt(f.monto ?? 0), fmt(round2((f.cuota ?? 0) - (f.monto ?? 0))))
                            : COPYS.historial.confirmado(fechaCorta(f.fecha), f.operacion ?? '—')
                          : COPYS.historial.pendiente}
                  </span>
                </span>
                <span className="tipo-monto-fila">{f.cuota === null ? '—' : fmt(f.cuota)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Hoja>
  )
}
