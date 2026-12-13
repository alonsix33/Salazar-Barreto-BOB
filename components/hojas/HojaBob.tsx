'use client'

import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { COPYS } from '@/lib/copys'
import type { DptoId, MesId } from '@/lib/calculo/tipos'
import { Avatar } from '@/components/Avatar'
import { Fallo } from '@/components/ui/Fallo'
import { Hoja } from './Hoja'
import { useHoja, type ClaveHoja } from './Hojas'
import { mensajeDeError } from '@/lib/errores-ui'

/**
 * `bob` · la hoja de conversación. `05-bob-agente.md` §5.
 *
 * **Al abrir Bob, la conversación está ahí mismo.** Sin pantalla intermedia y
 * sin un segundo paso: se corrigió durante el diseño porque interrumpía el
 * flujo, y aquí se respeta.
 *
 * Lo que `05` §6 prohíbe y aquí **no** está, a propósito:
 *
 *  - Texto que aparece letra por letra fingiendo que piensa: eso sí falsea lo
 *    que está pasando —la respuesta ya está completa antes de mostrarse, por
 *    la guarda de `lib/bob/guardas.ts` que no deja publicar un número sin
 *    verificar—, y por eso sigue sin existir.
 *  - Chispas, gradientes morados, iconografía de «IA». El avatar es la forma
 *    ámbar de `02` §5 y no hay nada más.
 *
 *    El avatar **sí** late: respira y parpadea en bucle, porque es un blobatar
 *    y esa es su cara. Y, a pedido explícito después de probarlo, **los tres
 *    puntos de espera también laten** —el gesto de "alguien te está
 *    respondiendo" de cualquier app de mensajería, no un indicador que finja
 *    contenido—: la línea que antes se quedaba fija ahora varía
 *    (`COPYS.bob.esperando`) y los puntos laten mientras se espera, sin decir
 *    nada que no sea cierto sobre lo que está pasando. `bob.spec.ts` tiene
 *    acotada la excepción a estos dos sitios; cualquier bucle en cualquier
 *    otro punto de la hoja sigue poniendo el test en rojo.
 *  - Burbuja flotante en la esquina: Bob se abre desde la navegación.
 *  - Disculpas y meta-comentarios sobre lo que Bob es o deja de ser.
 *
 * Las respuestas **se piden al servidor**. Ni el catálogo ni las herramientas
 * llegan al navegador: aquí no se calcula nada, se enseña lo que vino.
 */

interface Turno {
  de: 'yo' | 'bob'
  texto: string
  filas?: { etiqueta: string; valor: string; detalle?: string }[]
  lleva?: { hoja: ClaveHoja; etiqueta: string } | null
}

/** Una frase al azar de `COPYS.bob.esperando`, distinta a la de antes si hay más de una. */
function elegirFrase(anterior?: string): string {
  const lista = COPYS.bob.esperando
  if (lista.length <= 1) return lista[0] ?? ''
  let frase = anterior
  while (frase === anterior) frase = lista[Math.floor(Math.random() * lista.length)]
  return frase!
}

export function HojaBob({ mes, dpto }: { mes: MesId; dpto: DptoId | null }) {
  const { abrir } = useHoja()
  const [turnos, setTurnos] = useState<Turno[]>([])
  const [borrador, setBorrador] = useState('')
  const [fraseEspera, setFraseEspera] = useState(() => elegirFrase())
  const conversacion = useRef<HTMLDivElement>(null)

  /**
   * Lo que Bob dice al abrirse: cómo está lo de uno este mes. Llega del
   * servidor ya escrito y sin pasar por el modelo. Si falla o no hay nada que
   * decir, la hoja se queda con su invitación de siempre: una bienvenida no
   * puede ser un error en pantalla.
   */
  const apertura = useQuery({
    queryKey: ['bob-apertura', mes, dpto],
    enabled: !!dpto,
    staleTime: 60_000,
    queryFn: async (): Promise<{
      texto: string
      cambio: string
      lleva: Turno['lleva']
      sugeridas: string[]
    } | null> => {
      const r = await fetch(`/api/bob/apertura?mes=${mes}&dpto=${dpto}`)
      if (!r.ok) return null
      return (await r.json()).apertura ?? null
    },
  }).data

  const preguntar = useMutation({
    mutationFn: async (texto: string): Promise<{ texto: string; filas?: Turno['filas']; lleva: Turno['lleva'] }> => {
      /**
       * El hilo viaja con la pregunta.
       *
       * Lo guarda el navegador, no el servidor, y por eso cada vecino tiene su
       * conversación sin que exista sesión de vecino en ninguna parte: la
       * memoria está en su pantalla. Sin esto, cada pregunta llegaba sola y
       * «¿y el mes pasado?» no tenía con qué resolverse.
       *
       * Se mandan los últimos seis turnos; el servidor vuelve a acotarlo,
       * porque un límite que solo vive en el cliente no es un límite.
       */
      const historial = turnos
        .slice(-6)
        .map((t) => ({ de: t.de === 'yo' ? ('vecino' as const) : ('bob' as const), texto: t.texto }))
      const r = await fetch('/api/bob', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ texto, mes, dpto, historial }),
      })
      const cuerpo = await r.json()
      if (!r.ok) throw new Error(cuerpo.error ?? COPYS.error.noSePudo)
      return cuerpo
    },
    onSuccess: (r) => setTurnos((t) => [...t, { de: 'bob', texto: r.texto, filas: r.filas, lleva: r.lleva }]),
  })

  const enviar = (texto: string) => {
    const limpio = texto.trim()
    if (!limpio || preguntar.isPending) return
    setBorrador('')
    setTurnos((t) => [...t, { de: 'yo', texto: limpio }])
    // Distinta a la última: la misma frase dos veces seguidas se lee como fija.
    setFraseEspera((antes) => elegirFrase(antes))
    preguntar.mutate(limpio)
  }

  // La conversación baja sola al último turno. Es un salto, no un
  // desplazamiento animado: `02` §6 no tiene movimiento para esto y una
  // animación aquí sería decoración.
  useEffect(() => {
    const c = conversacion.current
    if (c) c.scrollTop = c.scrollHeight
  }, [turnos, preguntar.isPending])

  return (
    <Hoja titulo={`${COPYS.bob.nombre}, ${COPYS.bob.subtitulo}`} altura="completa" columna>
      <header className="bob-cabecera">
        <span className="bob-cabecera-avatar">
          <Avatar tamano="cabecera" sonrie />
        </span>
        <span className="bob-cabecera-texto">
          <span className="tipo-titulo-bob">{COPYS.bob.nombre}</span>
          <span className="tipo-contexto-chico text-gris bob-cabecera-subtitulo">{COPYS.bob.subtitulo}</span>
        </span>
      </header>

      <div
        ref={conversacion}
        className="bob-conversacion scroll-limpio"
        role="log"
        aria-live="polite"
        aria-label="Conversación con Bob"
      >
        {apertura ? (
          <div className="bob-apertura-fila" data-bob-apertura>
            <span className="bob-suya-avatar">
              <Avatar tamano="aviso" />
            </span>
            <div className="bob-apertura tipo-burbuja">
              {apertura.texto}
              {apertura.cambio && <span className="bob-apertura-cambio text-gris">{apertura.cambio}</span>}
              {apertura.lleva && (
                <button type="button" className="bob-lleva tipo-cuerpo-enlace" onClick={() => abrir(apertura.lleva!.hoja)}>
                  {apertura.lleva.etiqueta}
                </button>
              )}
            </div>
          </div>
        ) : (
          turnos.length === 0 && (
            <p className="tipo-cuerpo-menor text-gris bob-invitacion">{COPYS.bob.invitacion}</p>
          )
        )}
        {turnos.map((t, i) => (
          <Burbuja key={i} turno={t} alAbrir={abrir} />
        ))}
        {preguntar.isPending && (
          <>
            <div className="bob-suya">
              <span className="bob-suya-avatar">
                <Avatar tamano="aviso" />
              </span>
              <div className="bob-puntos-burbuja">
                <span className="bob-puntos" aria-hidden="true">
                  <span className="bob-punto" />
                  <span className="bob-punto" />
                  <span className="bob-punto" />
                </span>
              </div>
            </div>
            <p className="tipo-cuerpo-menor text-gris bob-esperando">{fraseEspera}</p>
          </>
        )}
        {preguntar.isError && <Fallo>{mensajeDeError(preguntar.error)}</Fallo>}
      </div>

      <div className="bob-chips scroll-limpio" data-scroll-x>
        {(apertura?.sugeridas ?? COPYS.bob.sugeridas).map((q) => (
          <button key={q} type="button" className="bob-chip tipo-chip" onClick={() => enviar(q)}>
            {q}
          </button>
        ))}
      </div>

      <form
        className="bob-pie"
        onSubmit={(ev) => {
          ev.preventDefault()
          enviar(borrador)
        }}
      >
        {/*
          Teclado alfanumérico, que es lo que toca: aquí se escribe una pregunta
          en español, no un número. `enterKeyHint="send"` pone «enviar» en la
          tecla de retorno en vez de «intro», y las ayudas de escritura van
          activas porque quien pregunta escribe en su idioma y con prisa.
        */}
        <input
          className="bob-campo tipo-campo"
          type="text"
          value={borrador}
          onChange={(ev) => setBorrador(ev.target.value)}
          placeholder={COPYS.bob.campo}
          aria-label={COPYS.bob.campo}
          enterKeyHint="send"
          autoCapitalize="sentences"
          autoComplete="off"
          spellCheck
        />
        <button
          type="submit"
          className={`bob-enviar ${borrador.trim() ? 'bob-enviar-listo' : ''}`}
          aria-label="Enviar la pregunta"
          aria-disabled={!borrador.trim() || preguntar.isPending}
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
            <path d="M12 19V5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M6 11l6-6 6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </button>
      </form>
    </Hoja>
  )
}

function Burbuja({ turno, alAbrir }: { turno: Turno; alAbrir: (h: ClaveHoja) => void }) {
  if (turno.de === 'yo') {
    return (
      <p className="bob-mia tipo-burbuja">
        <span className="bob-mia-texto">{turno.texto}</span>
      </p>
    )
  }
  return (
    <div className="bob-suya">
      <span className="bob-suya-avatar">
        <Avatar tamano="aviso" />
      </span>
      <div className="bob-suya-texto tipo-burbuja">
        {turno.texto}
        {/**
         * La lista que acompaña al texto: en qué se fue la plata, qué movió
         * la cuota. Va alineada —concepto a la izquierda, cifra a la derecha—
         * porque seis montos dentro de una frase no se leen, se descifran.
         */}
        {turno.filas && turno.filas.length > 0 && (
          <ul className="bob-filas">
            {turno.filas.map((f, i) => (
              <li key={i} className="bob-fila tipo-cuerpo-menor">
                <span className="bob-fila-etiqueta">
                  {f.etiqueta}
                  {f.detalle && <span className="bob-fila-detalle tipo-contexto-chico text-gris">{f.detalle}</span>}
                </span>
                {f.valor && <span className="bob-fila-valor">{f.valor}</span>}
              </li>
            ))}
          </ul>
        )}
        {/**
         * `05` §3: **con dónde verificarlo.** Cada respuesta enlaza a la
         * pantalla que la demuestra, que es el «nada de confía en mí» del
         * `README` §1 aplicado a lo que dice Bob.
         */}
        {turno.lleva && (
          <button
            type="button"
            className="bob-lleva tipo-cuerpo-enlace"
            onClick={() => alAbrir(turno.lleva!.hoja)}
          >
            {turno.lleva.etiqueta}
          </button>
        )}
      </div>
    </div>
  )
}
