'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { COPYS } from '@/lib/copys'
import { capitalizar } from '@/lib/formato'
import type { Borrador } from '@/lib/datos/meses'
import type { Extra, MesId } from '@/lib/calculo/tipos'
import { Hoja } from '@/components/hojas/Hoja'
import { useHoja } from '@/components/hojas/Hojas'
import { Paso0 } from './Paso0'
import { Paso1Lecturas } from './Paso1Lecturas'
import { Paso2Agua } from './Paso2Agua'
import { Paso3Luz } from './Paso3Luz'
import { Paso4Fijos } from './Paso4Fijos'
import { Paso5Puntual } from './Paso5Puntual'
import { Paso6Revision } from './Paso6Revision'
import { Paso7Publicar } from './Paso7Publicar'
import { Publicado } from './Publicado'
import { mensajeDeError } from '@/lib/errores-ui'

/**
 * El cierre del mes. `04-cierre-del-mes.md`.
 *
 * El flujo más importante de la app: lo hace una persona, una vez al mes, y de
 * él dependen las cuotas de siete hogares. El objetivo de diseño fue explícito:
 * **que sea imposible equivocarse.**
 *
 * Principios que gobiernan el componente entero:
 *
 *  - **Un dato por pantalla.** Nunca un formulario con ocho campos.
 *  - **Se guarda solo en cada paso**, en el servidor. Se puede salir y volver, y
 *    desde otro teléfono: por eso el paso vive en la base y no en el navegador.
 *  - **El botón de avanzar dice qué falta**, en vez de ponerse gris y callarse.
 *  - **Nada se publica hasta el paso 7.** Antes de eso ningún vecino ve nada, y
 *    por eso ninguna escritura de los pasos 1 a 6 genera un aviso.
 */

const CLAVE = ['borrador'] as const

export function Wizard({ mes }: { mes: MesId }) {
  const { cerrar, refrescar: refrescarPantallas } = useHoja()
  const cola = useQueryClient()
  const [publicado, setPublicado] = useState<{ total: number } | null>(null)

  const { data, isLoading, isError, error } = useQuery({
    queryKey: [...CLAVE, mes],
    // Con dos teléfonos abriendo el asistente, el borrador guardado sin
    // vencimiento traía una versión vieja y el servidor respondía conflicto.
    staleTime: 30_000,
    queryFn: async (): Promise<Borrador> => {
      const r = await fetch(`/api/meses/${mes}/borrador`)
      const cuerpo = await r.json()
      if (!r.ok) throw new Error(cuerpo.error ?? 'No se pudo abrir el cierre')
      return cuerpo
    },
  })

  const refrescar = useCallback(() => {
    void cola.invalidateQueries({ queryKey: [...CLAVE, mes] })
  }, [cola, mes])

  /**
   * La versión del cierre que se manda con cada guardado, y la fila de espera.
   *
   * Las lecturas se encadenan: al guardar el 101 se abre solo el 201. Con señal
   * lenta, el 201 se guardaba antes de que volviera el borrador del 101, con la
   * versión de antes; el servidor lo tomaba por otra persona editando, lo
   * rechazaba y la lectura se perdía. Ahora cada guardado espera al anterior y
   * usa la versión que este devolvió.
   */
  const version = useRef<number | undefined>(undefined)
  const fila = useRef<Promise<unknown>>(Promise.resolve())
  const versionDelBorrador = data?.version
  useEffect(() => {
    if (versionDelBorrador === undefined) return
    if (version.current === undefined || versionDelBorrador > version.current) version.current = versionDelBorrador
  }, [versionDelBorrador])

  /** Guarda en el servidor y refresca. Cada paso llama a esto al confirmar. */
  const guardar = useMutation({
    mutationFn: ({ ruta, cuerpo }: { ruta: string; cuerpo: unknown }) => {
      const turno = fila.current
        .catch(() => undefined)
        .then(async () => {
          const r = await fetch(`/api/meses/${mes}/${ruta}`, {
            method: 'PUT',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ ...(cuerpo as object), version: version.current }),
          })
          const respuesta: { error?: string; version?: number } = await r.json()
          if (!r.ok) throw new Error(respuesta.error ?? 'No se pudo guardar')
          if (typeof respuesta.version === 'number') version.current = respuesta.version
          return respuesta
        })
      fila.current = turno
      return turno
    },
    onSuccess: refrescar,
  })

  const irAPaso = useMutation({
    mutationFn: async (paso: number) => {
      await fetch(`/api/meses/${mes}/paso`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ paso }),
      })
      return paso
    },
    onSuccess: refrescar,
  })

  const paso = data?.paso ?? 0
  const titulo = useMemo(
    () => (paso === 0 ? (data?.etiqueta ?? '') : COPYS.cierre.paso(paso)),
    [paso, data?.etiqueta],
  )

  if (isLoading) {
    return (
      <Hoja titulo="Cerrar el mes" altura="llena">
        <div className="hoja-cuerpo">
          <p className="tipo-cuerpo-menor text-gris">Abriendo el cierre…</p>
        </div>
      </Hoja>
    )
  }
  if (isError || !data) {
    return (
      <Hoja titulo="Cerrar el mes" altura="llena">
        <div className="hoja-cuerpo">
          <p className="tipo-cuerpo-menor text-gris">
            {mensajeDeError(error, 'No se pudo abrir el cierre.')}
          </p>
        </div>
      </Hoja>
    )
  }

  if (publicado) {
    return (
      <Publicado
        mes={data.etiqueta}
        total={publicado.total}
        cuadra={data.resultado.cuadra}
        onVolver={() => cerrar(() => refrescarPantallas())}
      />
    )
  }

  const nombreCorto = data.etiqueta.split(' ')[0]!.toLowerCase()
  const comun = {
    borrador: data,
    guardar: (ruta: string, cuerpo: unknown) => guardar.mutateAsync({ ruta, cuerpo }),
    guardando: guardar.isPending,
    errorGuardar: guardar.error ? mensajeDeError(guardar.error) : null,
    avanzar: () => irAPaso.mutate(paso + 1),
    irA: (n: number) => irAPaso.mutate(n),
    nombreMes: nombreCorto,
  }

  return (
    <Hoja titulo={`Cerrar ${nombreCorto}`} altura="llena">
      <header className="cierre-cabecera">
        <button
          type="button"
          onClick={() => (paso === 0 ? cerrar() : irAPaso.mutate(paso - 1))}
          className="circulo-atras"
          aria-label={paso === 0 ? 'Cerrar' : 'Volver al paso anterior'}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M11 18l-6-6 6-6" />
          </svg>
        </button>
        <span className="tipo-etiqueta-seccion text-gris">
          {paso === 0 ? data.etiqueta : COPYS.cierre.paso(paso)}
        </span>
        <span className="cierre-hueco" aria-hidden="true" />
      </header>

      {paso > 0 && (
        <div className="cierre-progreso" role="progressbar" aria-valuemin={1} aria-valuemax={7} aria-valuenow={paso} aria-label={titulo}>
          {[1, 2, 3, 4, 5, 6, 7].map((n) => (
            <span
              key={n}
              className={`cierre-tramo ${n < paso ? 'cierre-tramo-hecho' : n === paso ? 'cierre-tramo-actual' : ''}`}
            />
          ))}
        </div>
      )}

      {paso === 0 && <Paso0 {...comun} />}
      {paso === 1 && <Paso1Lecturas {...comun} />}
      {paso === 2 && <Paso2Agua {...comun} />}
      {paso === 3 && <Paso3Luz {...comun} />}
      {paso === 4 && <Paso4Fijos {...comun} />}
      {paso === 5 && <Paso5Puntual {...comun} />}
      {paso === 6 && <Paso6Revision {...comun} />}
      {paso === 7 && (
        <Paso7Publicar
          {...comun}
          onPublicado={(total: number) => setPublicado({ total })}
        />
      )}
    </Hoja>
  )
}

/** Lo que todos los pasos reciben. */
export interface PropsPaso {
  borrador: Borrador
  guardar: (ruta: string, cuerpo: unknown) => Promise<unknown>
  guardando: boolean
  errorGuardar: string | null
  avanzar: () => void
  /** Saltar a un paso concreto: la revisión lo usa para mandar al que hay que arreglar. */
  irA: (paso: number) => void
  nombreMes: string
}

export { capitalizar }
export type { Extra }
