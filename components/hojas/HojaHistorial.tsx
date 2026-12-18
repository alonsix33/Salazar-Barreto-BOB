'use client'

import { useQuery } from '@tanstack/react-query'
import { consultaHistorial } from '@/lib/consultas'
import { fmt } from '@/lib/calculo/redondeo'
import { aporteDeFila, cubiertoDelMes, faltaDelMes } from '@/lib/estados'
import type { FilaHistorial } from '@/lib/datos/historial'
import { fechaCorta } from '@/lib/formato'
import type { DptoId } from '@/lib/calculo/tipos'
import { Hoja } from './Hoja'
import { COPYS } from '@/lib/copys'

/**
 * `pagos` y `agua` · la historia del departamento. `03-pantallas.md`.
 *
 * Son la misma hoja con dos columnas distintas, porque son la misma lista de
 * meses vista desde dos lados. Separarlas en dos componentes duplicaría el
 * mismo scroll y la misma carga.
 */
/** «Pagaste … · te faltan …», con lo que cubrió el saldo a favor si cubrió algo. */
function textoFalta(f: FilaHistorial): string {
  // `as const`: solo fija el literal del estado, para que encaje con `EstadoPago`.
  const pago = { estado: 'confirmado' as const, monto: f.monto, aFavorDeOtrosMeses: f.aFavorDeOtrosMeses }
  const cubre = cubiertoDelMes(pago, f.cuota)
  return COPYS.historial.pagasteYFalta(fmt(f.monto ?? 0), fmt(faltaDelMes(pago, f.cuota)), cubre === null ? null : fmt(cubre))
}

export function HojaHistorial({ dpto, modo }: { dpto: DptoId; modo: 'pagos' | 'agua' }) {
  const esAgua = modo === 'agua'
  const { data, isLoading, isError } = useQuery(consultaHistorial(dpto))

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
                      ? f.agua === null
                        ? '—'
                        : COPYS.historial.aguaEnSoles(fmt(f.agua))
                      : f.estado === 'aviso'
                        ? COPYS.historial.avisoEl(fechaCorta(f.fecha))
                        : f.estado === 'confirmado'
                          ? aporteDeFila(f)?.completo === false
                            ? textoFalta(f)
                            : COPYS.historial.confirmado(fechaCorta(f.fecha), f.operacion ?? '—')
                          : COPYS.historial.pendiente}
                  </span>
                </span>
                {/* En la hoja del agua manda el consumo (m³); en la de pagos, la cuota en soles. */}
                <span className="tipo-monto-fila">
                  {f.cuota === null
                    ? '—'
                    : esAgua
                      ? COPYS.historial.m3(fmt(f.m3))
                      : COPYS.historial.soles(fmt(f.cuota))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Hoja>
  )
}
