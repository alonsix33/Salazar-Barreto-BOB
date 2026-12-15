'use client'

import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { COPYS } from '@/lib/copys'
import type { Extra } from '@/lib/calculo/tipos'
import type { PropsPaso } from './Wizard'
import { BotonAvanzar } from './BotonAvanzar'
import { EditorExtras } from './EditorExtras'
import { Fallo } from '@/components/ui/Fallo'
import { CifraFila } from '@/components/ui/CifraFila'
import { useNumpad } from '@/components/Numpad'
import { mensajeDeError } from '@/lib/errores-ui'

/**
 * Paso 5 · Lo puntual. `04-cierre-del-mes.md`.
 *
 * Dos cosas que no se pueden confundir:
 *
 *  - un **gasto extraordinario** se suma al total y lo pagan los siete por flat;
 *  - un **crédito** se resta de la cuota de un departamento y **sale del saldo
 *    de la cuenta**, no del bolsillo de los demás.
 *
 * Y dos requisitos que salieron de corregir el diseño:
 *
 *  - **Lo que se añade aparece listado debajo del botón**, con su monto y quién
 *    lo paga. Antes se seleccionaba y no pasaba nada visible.
 *  - **La reasignación del lavado es una casilla, no un campo.** Viene marcada si
 *    estuvo activa el mes anterior.
 *
 * **Los m³ del lavado se cambian aquí, no en el panel.** Antes vivían en una
 * herramienta «Cargos y créditos» que solo hacía esto y que nadie entendía para
 * qué era. Es un valor que sigue de mes a mes, así que el cambio vale desde el
 * mes que se está cerrando, avisa a los siete, y los meses publicados no se
 * mueven porque al publicarlos se congelaron sus m³.
 */
export function Paso5Puntual({ borrador, guardar, guardando, errorGuardar, avanzar }: PropsPaso) {
  const [extras, setExtras] = useState<Extra[]>(() => borrador.extras)

  const guardarExtras = (lista: Extra[]) => {
    setExtras(lista)
    void guardar('gastos', { extras: lista })
  }

  const lavado = borrador.lavado
  const { abrir } = useNumpad()
  const cola = useQueryClient()
  const router = useRouter()
  const consumo = useMutation({
    mutationFn: async (m3: number) => {
      const r = await fetch('/api/reasignaciones', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ m3 }),
      })
      const cuerpo = await r.json()
      if (!r.ok) throw new Error(cuerpo.error ?? COPYS.error.noSePudo)
      return cuerpo
    },
    // El borrador se vuelve a pedir: las cuotas del mes cambian con los m³.
    onSuccess: () => {
      void cola.invalidateQueries({ queryKey: ['borrador'] })
      router.refresh()
    },
  })

  return (
    <div className="cierre-cuerpo">
      <h2 className="tipo-titulo-hoja cierre-titulo">{COPYS.cierre.puntualTitulo}</h2>
      <p className="tipo-cuerpo-chico text-gris cierre-intro">{COPYS.cierre.puntualIntro}</p>

      <EditorExtras extras={extras} onCambiar={guardarExtras} />

      {lavado && (
        <>
          <p className="tipo-etiqueta-seccion text-gris puntual-etiqueta">{COPYS.cierre.reasignaciones}</p>
          <div className="tarjeta tarjeta-lista">
          <label className="casilla-fila">
            <input
              type="checkbox"
              checked={lavado.activo}
              onChange={(e) => void guardar('reasignaciones', { activa: e.target.checked })}
              className="casilla"
            />
            <span className="min-w-0 flex-1">
              <span className="tipo-cuerpo-lista block">
                {lavado.dpto} · {lavado.concepto}
              </span>
              <span className="tipo-contexto-chico block text-gris puntual-quien">
                {!lavado.activo
                  ? COPYS.cierre.lavadoInactivo
                  : lavado.aplicado
                    ? COPYS.cierre.lavadoActivo
                    : COPYS.cierre.lavadoNoAplicado}
              </span>
            </span>
          </label>
          <div className="fila lavado-consumo">
            <span className="fila-texto">
              <span className="tipo-cuerpo-medio">{COPYS.cierre.lavadoConsumo}</span>
              <span className="tipo-contexto text-gris fila-detalle">{COPYS.cierre.lavadoConsumoNota}</span>
            </span>
            <span className="lectura-valor">
              <CifraFila valor={lavado.m3} tamano="lista" />
              <span className="tipo-mono-etiqueta text-gris lectura-consumo">m³</span>
            </span>
            <button
              type="button"
              onClick={() =>
                abrir({
                  etiqueta: COPYS.cierre.lavadoTeclado(lavado.concepto, lavado.dpto),
                  valorInicial: lavado.m3,
                  decimales: true,
                  maxDecimales: 2,
                  sufijo: 'm³',
                  onOk: (m3) => consumo.mutate(m3),
                })
              }
              aria-disabled={consumo.isPending}
              aria-label={COPYS.cierre.lavadoCambiarAria(lavado.concepto, lavado.dpto)}
              className="boton-mini boton-mini-claro"
            >
              {COPYS.cierre.lavadoCambiar}
            </button>
          </div>
          </div>
          {consumo.isError && <Fallo>{mensajeDeError(consumo.error)}</Fallo>}
        </>
      )}

      {errorGuardar && <Fallo>{errorGuardar}</Fallo>}

      <BotonAvanzar onClick={avanzar} cargando={guardando}>
        {extras.length > 0 ? 'Continuar' : COPYS.cierre.nadaMas}
      </BotonAvanzar>
    </div>
  )
}
