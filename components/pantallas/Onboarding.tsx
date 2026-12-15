'use client'

import { useState } from 'react'
import { DPTOS } from '@/lib/calculo/constantes'
import { COPYS } from '@/lib/copys'

/**
 * La primera pantalla: una sola pregunta.
 *
 * Los siete en lista, con el nombre de quien vive ahí —es lo que evita
 * equivocarse de departamento— y un botón que repite la elección antes de
 * entrar. Antes cada casilla entraba al primer toque, y un dedo torpe te
 * dejaba viendo la cuota del vecino sin saber cómo volver.
 *
 * Son botones de opción de verdad dentro de un formulario: el teclado y el
 * lector de pantalla los entienden sin ayuda. Y es un formulario de los de
 * siempre, que recarga la página: por qué, en `app/entrar/route.ts`.
 */
export function Onboarding() {
  const [elegido, setElegido] = useState<string | null>(null)
  const T = COPYS.onboarding
  return (
    <div className="pantalla scroll-limpio">
      <form action="/entrar" method="post" className="onboarding">
        <p className="tipo-frase onboarding-marca">{T.marca}</p>
        <p className="tipo-cuerpo text-gris">{T.subtitulo}</p>
        <fieldset className="onboarding-lista">
          <legend className="tipo-titular onboarding-pregunta">{T.titulo}</legend>
          {/* Las siete en una sola tarjeta, como toda lista de la app. */}
          <div className="tarjeta tarjeta-lista onboarding-tarjeta">
          {DPTOS.map((d, i) => (
            <label key={d.id} className="fila onboarding-opcion entra" style={{ ['--i' as string]: i }}>
              <input
                type="radio"
                name="dpto"
                value={d.id}
                required
                className="sr-only"
                onChange={() => setElegido(d.id)}
              />
              <span className="num-dpto">{d.id}</span>
              <span className="tipo-cuerpo-lista min-w-0 flex-1 truncate">{d.nombre}</span>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="onboarding-check" aria-hidden="true">
                <path d="M5 13l4 4L19 7" />
              </svg>
            </label>
          ))}
          </div>
        </fieldset>
        <button type="submit" className="boton boton-noche onboarding-entrar" aria-disabled={elegido === null}>
          {elegido ? T.entrarComo(elegido) : T.elige}
        </button>
      </form>
    </div>
  )
}
