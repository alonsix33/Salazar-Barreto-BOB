'use client'

import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { fmt } from '@/lib/calculo/redondeo'
import { etiquetaMes, nombreMes } from '@/lib/calculo/mes'
import type { DptoId, MesId, Pago } from '@/lib/calculo/tipos'
import { COPYS } from '@/lib/copys'
import { estadoCuota, faltaDelMes } from '@/lib/estados'
import { porTransferir } from '@/lib/pago'
import { agruparCuenta } from '@/lib/formato'
import { useAnuncio } from '@/components/Anuncio'
import { Hoja } from './Hoja'
import { useHoja } from './Hojas'
import { Fallo } from '@/components/ui/Fallo'
import { mensajeDeError } from '@/lib/errores-ui'

/**
 * Pagar, en dos pasos: **transfiere** y **avisa**.
 *
 * Paso 1 · los datos para transferir. El monto es el que toca depositar —ya
 * descontado lo que haya a favor—, no la cuota a secas. La cuenta y el CCI
 * están los dos a la vista, cada uno con su botón y diciendo para quién es:
 * el CCI iba en letra chica debajo y quien paga desde otro banco no lo hallaba.
 *
 * Paso 2 · el aviso. Es lo único que el servidor guarda: la app no mueve
 * plata. El pago queda en verificación hasta que quien administra lo confirma.
 *
 * Con el mes ya avisado, ya confirmado o sin cobro no hay nada que avisar: se
 * dice qué pasa y la hoja se cierra. Avisar dos veces no tiene sentido y el
 * servidor lo rechazaría.
 */
type Cuenta = { banco: string; numero: string; cci: string; titular: string }

/**
 * `copia`: lo que va al portapapeles si no es lo mismo que se ve. El monto se
 * ve «S/ 1,529.42» pero se copia «1529.42»: el campo de monto de una app
 * bancaria rechaza el símbolo y la coma (antes se copiaba «S/529.42»).
 */
function Copiable({ etiqueta, valor, queEs, copia }: { etiqueta: string; valor: string; queEs: string; copia?: string }) {
  const [copiado, setCopiado] = useState(false)
  /**
   * El portapapeles puede negarse (un navegador dentro de otra app, permisos).
   * Antes el botón no hacía nada y no decía nada: el vecino tocaba «Copiar» y
   * pegaba lo que tuviera de antes en su banco. Ahora se le dice cómo copiarlo
   * a mano, y el número se selecciona entero con un toque largo.
   */
  const [fallo, setFallo] = useState(false)
  const copiar = async () => {
    try {
      // Sin espacios: el campo de una app bancaria no siempre los acepta.
      await navigator.clipboard.writeText(copia ?? valor.replace(/\s+/g, ''))
      setFallo(false)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    } catch {
      setCopiado(false)
      setFallo(true)
    }
  }
  return (
    <div className="tarjeta copiable">
      <span className="min-w-0">
        <span className="tipo-contexto block text-gris">{etiqueta}</span>
        <span className="tipo-monto-destacado copiable-valor">{valor}</span>
        {fallo && (
          <span className="tipo-contexto block text-terra-texto copiable-fallo" role="status">
            {COPYS.pagar.noSeCopio}
          </span>
        )}
      </span>
      <button
        type="button"
        onClick={copiar}
        aria-label={copiado ? COPYS.pagar.copiado : COPYS.pagar.copiarEl(queEs)}
        className={`copiable-boton ${copiado ? 'copiable-hecho' : ''}`}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {copiado ? (
            <path d="M5 13l4 4L19 7" />
          ) : (
            <>
              <rect x="9" y="9" width="11" height="11" rx="2.5" />
              <path d="M5.5 15H5a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 5 4h8a1.5 1.5 0 0 1 1.5 1.5V6" />
            </>
          )}
        </svg>
        <span aria-live="polite">{copiado ? COPYS.pagar.copiado : COPYS.pagar.copiar}</span>
      </button>
    </div>
  )
}

export function HojaPagar({
  mes,
  dpto,
  cuota,
  balance,
  cuenta,
  pago,
}: {
  mes: MesId
  dpto: DptoId
  cuota: number
  balance: number
  cuenta: Cuenta
  pago: Pago | null
}) {
  const T = COPYS.pagar
  const { abrir, cerrar } = useHoja()
  const estado = estadoCuota(pago, cuota)
  const anunciar = useAnuncio()
  const { refrescar } = useHoja()
  const [paso, setPaso] = useState<1 | 2>(1)
  const falta = faltaDelMes(pago, cuota)
  const toca = porTransferir(balance, cuota, estado, falta)

  const avisar = useMutation({
    mutationFn: async () => {
      const r = await fetch('/api/pagos/aviso', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ mes, dpto }),
      })
      const cuerpo = await r.json()
      if (!r.ok) throw new Error(cuerpo.error ?? 'No se pudo avisar')
      return cuerpo
    },
    onSuccess: () => {
      anunciar(COPYS.anuncios.pagoAvisado(etiquetaMes(mes)))
      refrescar()
      abrir('aviso-ok')
    },
  })

  // Nada que transferir: se dice por qué y se cierra.
  if (!toca || toca.monto <= 0) {
    const texto =
      estado === 'al-dia'
        ? COPYS.hojas.pagar.yaConfirmado
        : estado === 'en-verificacion'
          ? COPYS.hojas.pagar.yaAvisado
          : { titulo: COPYS.cuota.sinCobro, texto: toca ? COPYS.cuota.cubierta : COPYS.inicio.detalleSinCobro }
    return (
      <Hoja titulo={texto.titulo}>
        <div className="hoja-cuerpo">
          <h2 className="tipo-titulo-hoja">{texto.titulo}</h2>
          <p className="tipo-cuerpo text-gris hoja-intro pagar-cierre">{texto.texto}</p>
          <button type="button" onClick={() => cerrar()} className="boton boton-noche">
            {T.entendido}
          </button>
        </div>
      </Hoja>
    )
  }

  if (paso === 2) {
    return (
      <Hoja titulo={T.avisa}>
        <div className="hoja-cuerpo paso-entra" key="paso-2">
          <p className="tipo-etiqueta-seccion text-gris">{T.paso(2)}</p>
          <h2 className="tipo-titulo-hoja pagar-titulo">{T.avisa}</h2>
          <p className="tipo-cuerpo text-gris hoja-intro">{T.avisaNota}</p>
          <div className="tarjeta pagar-resumen">
            <span className="icono-suave bg-verde-suave text-verde-oscuro" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 13l4 4L19 7" />
              </svg>
            </span>
            <span className="tipo-cuerpo-lista min-w-0">{T.resumen(fmt(toca.monto), nombreMes(mes))}</span>
          </div>
          {avisar.isError && <Fallo>{mensajeDeError(avisar.error)}</Fallo>}
          <button type="button" onClick={() => avisar.mutate()} aria-disabled={avisar.isPending} className="boton boton-noche">
            {avisar.isPending ? T.avisando : T.avisar}
          </button>
          <button type="button" onClick={() => setPaso(1)} className="boton-texto pagar-secundario">
            {T.volver}
          </button>
        </div>
      </Hoja>
    )
  }

  return (
    <Hoja titulo={T.transfiere} altura="alta">
      <div className="hoja-cuerpo" key="paso-1">
        <p className="tipo-etiqueta-seccion text-gris">{T.paso(1)}</p>
        <h2 className="tipo-titulo-hoja pagar-titulo">{T.transfiere}</h2>
        <p className="tipo-cuerpo text-gris hoja-intro">{T.transfiereNota}</p>

        <Copiable etiqueta={T.monto} valor={`S/\u00A0${fmt(toca.monto)}`} copia={toca.monto.toFixed(2)} queEs="el monto" />

        {(toca.aFavor > 0 || toca.deAntes > 0) && (
          <dl className="pagar-cuenta">
            <div>
              <dt className="tipo-cuerpo-medio text-gris">
                {estado === 'falta-parte' ? T.faltaDe(nombreMes(mes)) : T.cuotaDe(nombreMes(mes))}
              </dt>
              <dd className="tipo-monto-lista text-gris">S/&nbsp;{fmt(estado === 'falta-parte' ? falta : cuota)}</dd>
            </div>
            {toca.aFavor > 0 && (
              <div className="text-verde-oscuro">
                <dt className="tipo-cuerpo-destacado">{COPYS.cuota.saldoAFavor}</dt>
                <dd className="tipo-monto-lista">− S/&nbsp;{fmt(toca.aFavor)}</dd>
              </div>
            )}
            {toca.deAntes > 0 && (
              <div>
                <dt className="tipo-cuerpo-medio text-gris">{COPYS.cuota.deAntes}</dt>
                <dd className="tipo-monto-lista text-gris">+ S/&nbsp;{fmt(toca.deAntes)}</dd>
              </div>
            )}
          </dl>
        )}

        <p className="tipo-contexto text-gris pagar-para">{T.siBanco(cuenta.banco)}</p>
        <Copiable etiqueta={T.cuenta(cuenta.banco)} valor={agruparCuenta(cuenta.numero)} queEs="el número de cuenta" />
        <p className="tipo-contexto text-gris pagar-para">{T.siOtro}</p>
        <Copiable etiqueta={T.cci} valor={agruparCuenta(cuenta.cci)} queEs="el CCI" />
        <p className="tipo-contexto text-gris pagar-titular">{T.aNombreDe(cuenta.titular)}</p>

        <button type="button" onClick={() => setPaso(2)} className="boton boton-noche">
          {T.yaTransferi}
        </button>
        <button type="button" onClick={() => cerrar()} className="boton-texto pagar-secundario">
          {T.todaviaNo}
        </button>
      </div>
    </Hoja>
  )
}
