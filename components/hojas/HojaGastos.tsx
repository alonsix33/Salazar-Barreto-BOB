'use client'

import { COPYS } from '@/lib/copys'
import { fmt } from '@/lib/calculo/redondeo'
import { nombreMes } from '@/lib/calculo/mes'
import type { MesId } from '@/lib/calculo/tipos'
import { Hoja } from './Hoja'
import { EstadoDeCarga } from './EstadoDeCarga'
import { usarMes } from './usarMes'

/**
 * Todos los gastos del mes, en el orden en que quien administra los cargó.
 *
 * Aquí no se resume: el que abre esta hoja quiere ver los trece. Un gasto sin
 * monto dice «Por confirmar» —no cero, que sería afirmar que no costó nada— y
 * uno anual dice que es una parte del pago del año.
 */
export function HojaGastos({ mes }: { mes: MesId }) {
  const T = COPYS.gastos
  const { data, isError } = usarMes(mes)
  const titulo = T.titulo(nombreMes(mes))
  const r = data?.resultado
  return (
    <Hoja titulo={titulo} altura="alta">
      <div className="hoja-cuerpo">
        <h2 className="tipo-titulo-hoja">{titulo}</h2>
        <p className="tipo-cuerpo-medio text-gris hoja-intro">{T.nota}</p>
        {!r ? (
          <EstadoDeCarga error={isError} />
        ) : !r.valido ? (
          <p className="tipo-cuerpo-medio text-gris hoja-estado">{r.motivoInvalido}</p>
        ) : (
          <ul className="tarjeta tarjeta-lista lista">
            {r.gastos.map((g) => (
              <li key={g.concepto} className="fila">
                <span className="fila-texto">
                  <span className="tipo-cuerpo">{g.concepto}</span>
                  {g.anual && <span className="tipo-contexto text-gris fila-detalle">{T.anual}</span>}
                  {g.extra && !g.anual && <span className="tipo-contexto text-gris fila-detalle">{T.extra}</span>}
                </span>
                {g.porConfirmar || g.monto === null ? (
                  <span className="tipo-cuerpo-enlace text-terra-texto">{T.porConfirmar}</span>
                ) : (
                  <span className="tipo-monto-fila">S/&nbsp;{fmt(g.monto)}</span>
                )}
              </li>
            ))}
            <li className="fila fila-total">
              <span className="tipo-cuerpo-destacado-medio">{T.total}</span>
              <span className="tipo-monto-destacado">S/&nbsp;{fmt(r.totalMes)}</span>
            </li>
          </ul>
        )}
      </div>
    </Hoja>
  )
}
