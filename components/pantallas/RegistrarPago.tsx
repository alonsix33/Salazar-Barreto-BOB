'use client'

import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useHoja } from '@/components/hojas/Hojas'
import { fmt } from '@/lib/calculo/redondeo'
import { fechaCorta } from '@/lib/formato'
import { nombreMes } from '@/lib/calculo/mes'
import { COPYS } from '@/lib/copys'
import { useAnuncio } from '@/components/Anuncio'
import { useNumpad } from '@/components/Numpad'
import type { FilaPago } from '@/lib/datos/admin'
import type { MesId } from '@/lib/calculo/tipos'
import { Fallo } from '@/components/ui/Fallo'
import { mensajeDeError } from '@/lib/errores-ui'

/**
 * Una fila de pago, con su botón chico de confirmar o registrar.
 *
 * Es un `<li>`: va dentro de la lista de pagos del panel y de la hoja de pagos
 * de un mes anterior. Al tocar el botón, la fila se abre hacia abajo con la
 * pregunta, el «Sí, confirmar» y la salida para cuando entró otro monto.
 *
 * Confirmar es lo único que mueve un pago a `confirmado` y por tanto lo único
 * que lo hace sumar al saldo. Lo hace una persona, contrastando contra el
 * estado de cuenta del banco.
 *
 * Si `pago.estado` ya es `'confirmado'` al montar —`HojaPagosPasados` pasa
 * los siete departamentos de un mes elegido, confirmados o no—, no hay botón
 * que mostrar: un aviso, del mismo tamaño, en vez de un botón que el
 * servidor iba a rechazar.
 */
export function RegistrarPago({ pago, mes }: { pago: FilaPago; mes: MesId }) {
  const { refrescar } = useHoja()
  const queryClient = useQueryClient()
  const anunciar = useAnuncio()
  const { abrir } = useNumpad()
  const [preguntando, setPreguntando] = useState(false)
  const confirmar = useMutation({
    /** `monto` solo va cuando entró algo distinto de la cuota. */
    mutationFn: async (monto?: number) => {
      const r = await fetch('/api/pagos/confirmar', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ mes, dpto: pago.dpto, ...(monto === undefined ? {} : { monto }) }),
      })
      const cuerpo = await r.json()
      if (!r.ok) throw new Error(cuerpo.error ?? 'No se pudo confirmar')
      return cuerpo
    },
    onSuccess: () => {
      // La fila desaparece de "falta confirmar" y reaparece más abajo en
      // "confirmados". Sin decirlo, quien no ve la pantalla solo nota que el
      // botón que acaba de tocar ya no está.
      anunciar(COPYS.anuncios.pagoConfirmado(pago.dpto, nombreMes(mes)))
      refrescar()
      /**
       * `router.refresh()` re-pinta al `PanelAdmin` de siempre —recibe
       * `datos` como prop de un Server Component—, pero `HojaPagosPasados`
       * trae el suyo con `useQuery(['mes', mes], …)`, en el cliente, y
       * `router.refresh()` no lo toca. Sin esto, tras confirmar, la fila
       * seguía mostrando el botón de "confirmar" con los mismos datos
       * viejos: quien administraba lo tocaba de nuevo, y recién en el
       * segundo toque el servidor contestaba "ese pago ya estaba
       * confirmado" —la confirmación sí había funcionado la primera vez,
       * solo que nada en pantalla lo decía—.
       */
      void queryClient.invalidateQueries({ queryKey: ['mes', mes] })
    },
  })

  const monto = pago.cuota === null ? '—' : fmt(pago.cuota)
  const confirmado = pago.estado === 'confirmado'
  const detalle = confirmado
    ? COPYS.pagos.detalleConfirmado(monto, fechaCorta(pago.fecha))
    : pago.estado === 'aviso'
      ? COPYS.pagos.detalleAviso(monto, fechaCorta(pago.fecha))
      : COPYS.pagos.detalleSinAviso(monto)

  return (
    <li className="admin-pago">
      <div className="fila">
        <span className={`num-dpto ${confirmado ? (pago.falta > 0 ? 'num-dpto-parte' : 'num-dpto-hecho') : ''}`}>
          {pago.dpto}
        </span>
        <span className="fila-texto">
          <span className="tipo-cuerpo-lista truncate">{pago.nombre}</span>
          <span className="tipo-contexto text-gris fila-detalle">{detalle}</span>
          {/* Lo que escribió el vecino al avisar —«transferí desde la cuenta de
              mi esposa»— se ve sin tocar nada: a veces es justo lo que hace
              falta para encontrar el pago en el estado de cuenta. */}
          {pago.texto && <span className="tipo-contexto text-gris admin-pago-texto">«{pago.texto}»</span>}
          {/* Pagó y está confirmado, pero la cuota es mayor que lo que entró
              —casi siempre porque el mes se corrigió después—. Lo que falta se
              suma a lo que le toca poner; aquí se dice en ámbar y en suave. */}
          {confirmado && pago.falta > 0 && (
            <span className="tipo-contexto text-ambar admin-pago-texto">{COPYS.pagos.faltaAun(pago.falta)}</span>
          )}
        </span>
        {!confirmado && !preguntando && (
          <button
            type="button"
            onClick={() => setPreguntando(true)}
            aria-label={`Confirmar contra el estado de cuenta el pago del ${pago.dpto}, ${pago.nombre}`}
            className={`boton-mini ${pago.estado === 'aviso' ? 'boton-mini-noche' : 'boton-mini-claro'}`}
          >
            {pago.estado === 'aviso' ? COPYS.pagos.confirmar : COPYS.pagos.registrar}
          </button>
        )}
      </div>

      {/* Confirmar suma al saldo y no se deshace desde aquí: se pregunta una
          vez, con el monto a la vista. Si entró otra cifra, también desde aquí. */}
      {!confirmado && preguntando && (
        <div className="admin-pago-pregunta" role="group" aria-label={`Confirmar el pago del ${pago.dpto}`}>
          <p className="tipo-cuerpo-menor">{COPYS.pagos.preguntaConfirmar(monto, pago.dpto)}</p>
          {confirmar.isError && <Fallo>{mensajeDeError(confirmar.error)}</Fallo>}
          <button
            type="button"
            onClick={() => confirmar.mutate(undefined)}
            aria-disabled={confirmar.isPending}
            className="boton boton-noche admin-pago-si"
          >
            {confirmar.isPending ? 'Confirmando…' : COPYS.pagos.siConfirmar}
          </button>
          <div className="admin-pago-otras">
            <button
              type="button"
              onClick={() =>
                abrir({
                  etiqueta: COPYS.pagos.otroMontoEtiqueta(pago.dpto),
                  valorInicial: pago.cuota ?? undefined,
                  decimales: true,
                  maxDecimales: 2,
                  sufijo: 'S/',
                  onOk: (m) => confirmar.mutate(m),
                })
              }
              aria-disabled={confirmar.isPending}
              className="boton-mini boton-mini-claro"
            >
              {COPYS.pagos.otroMonto}
            </button>
            <button type="button" onClick={() => setPreguntando(false)} className="boton-mini admin-pago-no">
              {COPYS.pagos.todaviaNo}
            </button>
          </div>
        </div>
      )}
    </li>
  )
}
