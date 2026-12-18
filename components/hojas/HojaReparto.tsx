'use client'

import { DPTOS } from '@/lib/calculo/constantes'
import { COPYS } from '@/lib/copys'
import { fmt, round2 } from '@/lib/calculo/redondeo'
import type { DptoId, MesId } from '@/lib/calculo/tipos'
import { Hoja } from './Hoja'
import { EstadoDeCarga } from './EstadoDeCarga'
import { usarMes } from './usarMes'

/**
 * Las siete cuotas del mes, cada una con de dónde sale.
 *
 * Abajo, la suma. Si no coincide con el total del mes se dice por qué —el
 * redondeo de cada cuota, o los descuentos— en vez de dejar dos cifras
 * distintas a un céntimo sin explicar: eso es lo primero que un vecino
 * atento nota, y lo que más desconfianza da.
 */
export function HojaReparto({ mes, dpto }: { mes: MesId; dpto: DptoId | null }) {
  const T = COPYS.reparto
  const { data, isError } = usarMes(mes)
  const r = data?.resultado
  // Lo que las siete cuotas suman, contra lo que costó el mes. Los descuentos
  // se apartan primero: lo que quede después es redondeo.
  const diferencia = r?.valido ? round2(r.sumaCuotas - r.totalMes) : 0
  const porRedondeo = r?.valido ? Math.round((r.sumaCuotas + r.totalCreditos - r.totalMes) * 100) : 0
  return (
    <Hoja titulo={T.titulo} altura="alta">
      <div className="hoja-cuerpo">
        <h2 className="tipo-titulo-hoja">{T.titulo}</h2>
        <p className="tipo-cuerpo-medio text-gris hoja-intro">{T.nota}</p>
        {!r ? (
          <EstadoDeCarga error={isError} />
        ) : !r.valido ? (
          <p className="tipo-cuerpo-medio text-gris hoja-estado">{r.motivoInvalido}</p>
        ) : (
          <>
            <ul className="tarjeta tarjeta-lista lista">
              {DPTOS.map((d) => {
                const q = r.cuotas[d.id]
                const propio = d.id === dpto
                return (
                  <li key={d.id} className="fila">
                    {/* Solo tu número va en círculo: en una lista de los siete,
                        el círculo dice «este eres tú». */}
                    <span className="num-columna">
                      <span className={`tipo-numero-dpto ${propio ? 'num-tu' : ''}`}>{d.id}</span>
                    </span>
                    <span className="fila-texto">
                      <span className={`tipo-cuerpo-lista truncate ${propio ? '' : 'text-gris'}`}>
                        {propio ? COPYS.vecino.tu : d.nombre}
                      </span>
                      <span className="tipo-contexto text-gris fila-detalle">
                        {T.fila(fmt(q.mantenimiento), fmt(q.agua))}
                        {q.credito > 0 && T.conDescuento(fmt(q.credito))}
                      </span>
                    </span>
                    <span className="tipo-monto-fila">S/&nbsp;{fmt(q.total)}</span>
                  </li>
                )
              })}
              <li className="fila fila-total">
                <span className="tipo-cuerpo-destacado-medio">{T.losSiete}</span>
                <span className="tipo-monto-destacado">S/&nbsp;{fmt(r.sumaCuotas)}</span>
              </li>
            </ul>
            {r.totalCreditos > 0 && Math.abs(diferencia) >= 0.005 && (
              <p className="tipo-cuerpo-menor nota-suave">{T.descuentos(fmt(r.totalCreditos))}</p>
            )}
            {porRedondeo !== 0 && (
              <p className="tipo-cuerpo-menor nota-suave">{T.redondeo(Math.abs(porRedondeo), porRedondeo > 0)}</p>
            )}
          </>
        )}
      </div>
    </Hoja>
  )
}
