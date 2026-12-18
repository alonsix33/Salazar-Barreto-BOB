'use client'

import { EnlaceHoja } from './EnlaceHoja'
import { useState } from 'react'
import { dpto as infoDe } from '@/lib/calculo/constantes'
import { COPYS } from '@/lib/copys'
import { estadoCuota } from '@/lib/estados'
import { fmt, fmt3 } from '@/lib/calculo/redondeo'
import { etiquetaMes, nombreMes } from '@/lib/calculo/mes'
import { fechaCorta } from '@/lib/formato'
import type { DptoId, MesId } from '@/lib/calculo/tipos'
import { CifraGrande } from '@/components/ui/CifraGrande'
import { PildoraEstado } from '@/components/ui/PildoraEstado'
import { Seguimiento } from '@/components/vecino/Seguimiento'
import { Hoja } from './Hoja'
import { useHoja } from './Hojas'
import { EstadoDeCarga } from './EstadoDeCarga'
import { usarMes } from './usarMes'

/**
 * Un mes por dentro: el recibo de un departamento.
 *
 * La cuota, de qué está hecha, por dónde va el pago y —si ya está
 * confirmado— la constancia para compartir. La constancia es texto, no una
 * imagen: se pega en WhatsApp, que es donde alguien la va a pedir.
 */
export function HojaRecibo({ mes, dpto }: { mes: MesId; dpto: DptoId }) {
  const T = COPYS.recibo
  const { abrir } = useHoja()
  const { data, isError } = usarMes(mes)
  const [copiada, setCopiada] = useState(false)
  const [noSePudo, setNoSePudo] = useState(false)
  const titulo = T.cabecera(etiquetaMes(mes), dpto)
  const r = data?.resultado

  if (!r || !r.valido) {
    return (
      <Hoja titulo={titulo} altura="alta">
        <div className="hoja-cuerpo">
          <p className="tipo-etiqueta-seccion text-gris">{titulo}</p>
          {r ? <p className="tipo-cuerpo-medio text-gris hoja-estado">{r.motivoInvalido}</p> : <EstadoDeCarga error={isError} />}
        </div>
      </Hoja>
    )
  }

  const mia = r.cuotas[dpto]
  const pago = data.pagos[dpto] ?? null
  const estado = estadoCuota(pago, mia.total)
  const porPagar = estado === 'sin-registrar' || estado === 'falta-parte'

  const compartir = async () => {
    const texto = T.constancia({
      edificio: COPYS.vecino.edificio,
      dpto,
      mes: etiquetaMes(mes),
      // La constancia dice la cuota: lo que entró puede ser más o menos (lo de más queda a favor).
      monto: fmt(mia.total),
      fecha: fechaCorta(pago?.fecha),
      op: pago?.op ?? null,
    })
    if (navigator.share) {
      try {
        await navigator.share({ text: texto })
        return
      } catch (e) {
        // Cerrar el panel de compartir sin elegir a nadie no es un error.
        if (e instanceof DOMException && e.name === 'AbortError') return
        // Cualquier otro fallo (el navegador lo niega): se intenta copiar.
      }
    }
    try {
      await navigator.clipboard.writeText(texto)
      setNoSePudo(false)
      setCopiada(true)
      setTimeout(() => setCopiada(false), 2200)
    } catch {
      // Ni compartir ni copiar: antes no pasaba nada y el botón parecía roto.
      setNoSePudo(true)
    }
  }

  return (
    <Hoja titulo={titulo} altura="alta">
      <div className="hoja-cuerpo recibo">
        <div className="cuota-cabecera">
          <span className="tipo-etiqueta-seccion text-gris min-w-0">{titulo}</span>
          <PildoraEstado estado={estado} />
        </div>
        <CifraGrande valor={mia.total} className="recibo-monto" />

        <dl className="tarjeta tarjeta-lista">
          <div className="fila">
            <dt className="fila-texto">
              <span className="tipo-cuerpo-lista">{COPYS.cuota.mantenimiento}</span>
              <span className="tipo-contexto text-gris fila-detalle">{T.tuParte(fmt(infoDe(dpto).flat))}</span>
            </dt>
            <dd className="tipo-monto-fila">S/&nbsp;{fmt(mia.mantenimiento)}</dd>
          </div>
          <div className="fila">
            <dt className="fila-texto">
              <span className="tipo-cuerpo-lista">{COPYS.cuota.tuAgua(mia.m3)}</span>
              <span className="tipo-contexto text-gris fila-detalle">
                {T.medidor(fmt3(mia.lecturaAnterior), fmt3(mia.lecturaActual))}
                {mia.lavado > 0 && ` ${COPYS.cuota.lavado(mia.lavado)}`}
              </span>
            </dt>
            <dd className="tipo-monto-fila">S/&nbsp;{fmt(mia.agua)}</dd>
          </div>
          {mia.credito > 0 && (
            <div className="fila">
              <dt className="tipo-cuerpo-lista text-verde-oscuro">{COPYS.cuota.credito}</dt>
              <dd className="tipo-monto-fila text-verde-oscuro">− S/&nbsp;{fmt(mia.credito)}</dd>
            </div>
          )}
        </dl>

        {estado !== 'sin-cobro' && (
          <div className="tarjeta">
            <Seguimiento estado={estado} publicadoEn={data.publicadoEn} fechaPago={pago?.fecha} />
          </div>
        )}

        {estado === 'al-dia' && (
          <button type="button" onClick={compartir} className="boton boton-noche">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 15V4M8 7.5 12 4l4 3.5M6 12.5v5A1.5 1.5 0 0 0 7.5 19h9a1.5 1.5 0 0 0 1.5-1.5v-5" />
            </svg>
            <span aria-live="polite">{copiada ? T.copiada : T.compartir}</span>
          </button>
        )}
        {estado === 'al-dia' && noSePudo && (
          <p className="tipo-contexto text-terra-texto recibo-no-se-pudo" role="status">
            {T.noSePudoCompartir}
          </p>
        )}
        {porPagar && (
          <button type="button" onClick={() => abrir('pagar', mes)} className="boton boton-noche">
            {T.pagar}
          </button>
        )}
        <EnlaceHoja href={`/edificio/${mes}`} className="enlace-accion enlace-centro">
          {T.verGastos(nombreMes(mes))} <span aria-hidden="true">→</span>
        </EnlaceHoja>
      </div>
    </Hoja>
  )
}
