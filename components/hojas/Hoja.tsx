'use client'

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useHoja } from './Hojas'

/**
 * El contenedor visual de una hoja. `02` §4.8.
 *
 * Fondo crema, `border-radius: 32px 32px var(--rad) var(--rad)` —la esquina de
 * abajo sigue al marco—, asa de arrastre, y detrás el fondo oscurecido.
 *
 * Lleva **trampa de foco**: con la hoja abierta, tabular no puede salirse a la
 * pantalla de atrás. Es lo que `02` §8 marca como pendiente.
 *
 * Y el panel es alcanzable con el tabulador (`tabIndex={0}`), no solo por
 * programa. Con `-1` era focusable para el código y nadie más: las hojas de solo
 * lectura —el cálculo del mes, el consumo de agua— no tienen ni un botón dentro,
 * así que quien navega con teclado no podía llegar a ellas **ni desplazarlas**.
 * Una hoja llena de cifras que no se puede bajar es una hoja vacía.
 */

const ALTURAS = {
  /** Bob ocupa casi toda la altura. */
  completa: 'hoja-completa',
  /**
   * El cierre del mes: un flujo de varios pasos con el teclado encima. Alto
   * fijo, para que la hoja no salte de tamaño al pasar de un paso a otro.
   */
  llena: 'hoja-llena',
  /**
   * Cálculo, agua, pagos, gastos… Mide lo que mide su contenido y, si no cabe,
   * llega hasta arriba y se desplaza. Antes era siempre de alto completo: una
   * constancia corta salía con media pantalla vacía debajo.
   */
  alta: 'hoja-alta',
  /** El resto: hasta tres cuartos de la pantalla. */
  media: 'hoja-media',
} as const

/** Lo que tiene que bajar la hoja, en fracción de su alto, para cerrarse al soltar. */
const UMBRAL_DISTANCIA = 0.25
/** O la velocidad del dedo al soltar, en px/ms: un tirón corto también cierra. */
const UMBRAL_VELOCIDAD = 0.5
/** Por debajo de esto, un tirón rápido no cuenta: es un toque que tembló. */
const TIRON_MINIMO_PX = 24

/** Lo que tiene que moverse el dedo antes de decidir entre arrastrar y desplazar. */
const UMBRAL_DECISION_PX = 6

/**
 * `manual`: el dedo empezó con un temblor hacia abajo (que se canceló para no
 * perder el arrastre) y luego subió: el contenido se desplaza a mano.
 */
type Modo = 'indeciso' | 'arrastre' | 'desplazar' | 'manual'

/**
 * El elemento que se desplaza bajo el dedo, si hay alguno: el primero, desde
 * el toque hacia arriba hasta el panel, que tenga desplazamiento vertical de
 * verdad. En una hoja normal es el propio panel; en la de Bob, la conversación.
 */
function desplazableBajo(objetivo: EventTarget | null, panel: HTMLElement): HTMLElement | null {
  let el = objetivo instanceof HTMLElement ? objetivo : null
  while (el) {
    const oy = getComputedStyle(el).overflowY
    if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 1) return el
    if (el === panel) return null
    el = el.parentElement
  }
  return null
}

export function Hoja({
  children,
  titulo,
  altura = 'media',
  columna = false,
}: {
  children: ReactNode
  /** Lo que anuncia el lector de pantalla al abrirse. */
  titulo: string
  altura?: keyof typeof ALTURAS
  /**
   * La hoja no se desplaza entera: se reparte en cabecera, cuerpo con su propio
   * desplazamiento, y pie fijo. Lo usa Bob, donde el campo de escribir tiene que
   * quedarse abajo mientras la conversación sube.
   */
  columna?: boolean
}) {
  const { cerrar, cerrando, recuerdo } = useHoja()
  const panel = useRef<HTMLDivElement>(null)
  const velo = useRef<HTMLButtonElement>(null)
  const antes = useRef<HTMLElement | null>(null)
  /**
   * Se decide una vez, al montar: ¿esta hoja entra desde abajo, retoma una
   * entrada que otra de esta misma apertura dejó a medias, o ya está arriba?
   *
   * La entrada cuenta desde que la animación **empieza** de verdad
   * (`onAnimationStart`), no desde que se monta: una hoja que se reemplaza en
   * el mismo cuadro —los datos ya estaban en caché— nunca llegó a verse, y
   * marcarla como hecha dejaba a la de verdad apareciendo de golpe.
   */
  const [entrada] = useState(() => {
    const inicio = recuerdo.current.inicio
    if (inicio === null) return { entra: true, retraso: 0 }
    const transcurrido = performance.now() - inicio
    return transcurrido < duracionEntradaMs() ? { entra: true, retraso: transcurrido } : { entra: false, retraso: 0 }
  })
  const entra = entrada.entra
  /** Las clases de entrada se quitan al terminar: si se quedan, reaparecen y la entrada se repite. */
  const [entrando, setEntrando] = useState(entra)
  const retrasoEntrada = entrada.retraso > 0 ? { animationDelay: `-${Math.round(entrada.retraso)}ms` } : undefined
  /** Justo después de arrastrar, el toque que suelta no debe contar como «tocar el asa». */
  const recienArrastrada = useRef(false)
  // El gesto lee `cerrando` sin volver a enganchar los oyentes en cada cambio.
  const cerrandoRef = useRef(cerrando)
  cerrandoRef.current = cerrando

  useEffect(() => {
    antes.current = document.activeElement as HTMLElement | null
    /**
     * `preventScroll` no es un detalle. Al montarse, la hoja todavía está
     * debajo de la pantalla (empieza en `translateY(100%)`), y un `focus()` a
     * secas hacía que el navegador desplazara el contenedor de la app entera
     * para enseñarla: medido, `marco-app` saltaba 393 px —el alto de la hoja—
     * y volvía en 400 ms. La hoja no se veía subir: se veía la app subir y
     * bajar debajo de una hoja quieta.
     */
    panel.current?.focus({ preventScroll: true })
    const alTabular = (ev: KeyboardEvent) => {
      if (ev.key !== 'Tab' || !panel.current) return
      /**
       * Si el foco ya está fuera del panel, esta trampa no es la que manda.
       *
       * El teclado numérico se pinta **fuera** de la hoja —lo renderiza su
       * proveedor, encima de todo— y esta trampa lo trataba como "fuera", así
       * que devolvía el foco a la hoja de detrás cada vez que se intentaba
       * entrar en él. Resultado: con el teclado abierto no se podía teclear ni
       * un dígito, y la app entera dejaba de poder administrarse sin ratón.
       */
      if (!panel.current.contains(document.activeElement)) return
      // El propio panel entra en la lista: es el primer alto del recorrido y,
      // en una hoja de solo lectura, el único.
      const focos = [
        panel.current,
        ...panel.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])',
        ),
      ]
      if (focos.length === 0) return
      const primero = focos[0]!
      const ultimo = focos[focos.length - 1]!
      if (ev.shiftKey && document.activeElement === primero) {
        ev.preventDefault()
        ultimo.focus()
      } else if (!ev.shiftKey && document.activeElement === ultimo) {
        ev.preventDefault()
        primero.focus()
      }
    }
    document.addEventListener('keydown', alTabular)
    return () => {
      document.removeEventListener('keydown', alTabular)
      antes.current?.focus({ preventScroll: true })
    }
  }, [])

  /**
   * Crecer suave. Si la hoja ya estaba en pantalla y su contenido crece —llegan
   * los datos, se pasa de «Cargando…» a la lista—, el borde de arriba subía de
   * golpe. Aquí se deja donde estaba y se lleva a su sitio con la misma curva
   * de la entrada. Al achicarse no se anima: el borde baja con lo que se quitó.
   */
  useEffect(() => {
    const el = panel.current
    if (!el) return
    const r = recuerdo.current
    if (!entra && r.alto > 0 && el.offsetHeight > r.alto) {
      llevarDesde(el, el.offsetHeight - r.alto)
    }
    r.alto = el.offsetHeight
    const obs = new ResizeObserver(() => {
      const nuevo = el.offsetHeight
      const anterior = recuerdo.current.alto
      recuerdo.current.alto = nuevo
      if (nuevo > anterior && anterior > 0 && !el.classList.contains('hoja-arrastrando') && !el.getAnimations().length) {
        llevarDesde(el, nuevo - anterior)
      }
    })
    obs.observe(el)
    return () => obs.disconnect()
  }, [entra, recuerdo])

  /**
   * Arrastrar para cerrar.
   *
   * Sobre el asa, el dedo siempre arrastra la hoja. Sobre el contenido, solo si
   * está arriba del todo y el dedo va hacia abajo; si no, desplaza el contenido
   * como siempre. Esto es lo que faltaba: antes el asa solo respondía a un
   * toque, y al deslizar se movía el contenido por dentro —el rebote de iOS—
   * como una ventana dentro de la hoja.
   *
   * Se decide en el **primer** `touchmove`: iOS solo deja cancelar el
   * desplazamiento nativo si el primer movimiento se cancela; después ya no.
   * Por eso el `touchmove` no es pasivo.
   */
  useEffect(() => {
    const el = panel.current
    if (!el) return
    let modo: Modo = 'indeciso'
    let y0 = 0
    let x0 = 0
    let desdeAsa = false
    let desplazable: HTMLElement | null = null
    /** Dónde estaba la hoja cuando el dedo la tomó (a mitad de entrar o de volver). */
    let base = 0
    let desplazado = 0
    let muestras: { y: number; t: number }[] = []
    /** Ya se canceló un movimiento: el desplazamiento nativo no va a arrancar. */
    let prevenido = false
    let yManual = 0
    let scrollManual = 0
    let ratonAbajo = false
    /** El dedo que empezó el gesto: un segundo dedo no lo mueve ni lo suelta. */
    let dedo: number | null = null
    const delDedo = (lista: TouchList): Touch | null => {
      for (let i = 0; i < lista.length; i++) if (lista[i]!.identifier === dedo) return lista[i]!
      return null
    }

    /**
     * Toma la hoja donde se ve ahora y la deja quieta ahí. Si estaba entrando
     * o volviendo, su animación se congela en el punto actual en vez de
     * anularse: con `animation: none` y luego quitarlo, el navegador la volvía
     * a empezar —la hoja bajaba al fondo y subía otra vez al soltarla—.
     */
    const tomar = (): number => {
      const actual = new DOMMatrix(getComputedStyle(el).transform).m42
      for (const anim of [...el.getAnimations(), ...(velo.current?.getAnimations() ?? [])]) {
        if (anim instanceof CSSAnimation || anim instanceof CSSTransition) {
          anim.commitStyles()
          anim.cancel()
        }
      }
      setEntrando(false)
      el.classList.remove('hoja-volviendo')
      velo.current?.classList.remove('hoja-volviendo')
      el.classList.add('hoja-arrastrando')
      velo.current?.classList.add('hoja-arrastrando')
      return Math.max(0, actual)
    }

    const mover = (y: number, t: number) => {
      desplazado = Math.max(0, base + y - y0)
      el.style.transform = `translateY(${desplazado}px)`
      if (velo.current) velo.current.style.opacity = String(Math.max(0, 1 - desplazado / el.offsetHeight))
      muestras.push({ y, t })
      if (muestras.length > 6) muestras.shift()
    }

    const alEmpezar = (ev: TouchEvent) => {
      // Un segundo dedo no reinicia nada: el gesto sigue con el primero.
      if (ev.touches.length !== 1 || cerrandoRef.current) return
      const t = ev.touches[0]!
      dedo = t.identifier
      y0 = t.clientY
      x0 = t.clientX
      modo = 'indeciso'
      prevenido = false
      desplazado = 0
      base = 0
      muestras = [{ y: t.clientY, t: ev.timeStamp }]
      const objetivo = ev.target instanceof Element ? ev.target : null
      desdeAsa = Boolean(objetivo?.closest('.asa-contenedor'))
      desplazable = desplazableBajo(ev.target, el)
      // En un campo de texto el dedo selecciona o mueve el cursor; en una tira
      // que se desplaza de lado, el dedo es de la tira.
      if (!desdeAsa && objetivo?.closest('input, textarea, select, [data-scroll-x]')) modo = 'desplazar'
    }

    const alMover = (ev: TouchEvent) => {
      if (modo === 'desplazar') return
      const t = delDedo(ev.touches)
      if (!t) return
      if (cerrandoRef.current) {
        modo = 'desplazar'
        return
      }
      const dy = t.clientY - y0
      const dx = t.clientX - x0
      if (modo === 'manual') {
        if (ev.cancelable) ev.preventDefault()
        if (desplazable) desplazable.scrollTop = scrollManual - (t.clientY - yManual)
        return
      }
      if (modo === 'indeciso') {
        const arriba = !desplazable || desplazable.scrollTop <= 0
        const puedeArrastrar = desdeAsa || (arriba && dy >= 0)
        /**
         * Un temblor de 1-3 px al apoyar el dedo (iOS los manda) no decide
         * nada todavía. Mientras arrastrar sea posible, se cancelan para no
         * perder la opción; si luego el dedo sube, el contenido se desplaza a
         * mano (ver `manual`), porque el nativo ya no arrancará.
         */
        if (Math.abs(dx) < UMBRAL_DECISION_PX && Math.abs(dy) < UMBRAL_DECISION_PX) {
          if (puedeArrastrar && ev.cancelable) {
            ev.preventDefault()
            prevenido = true
          }
          return
        }
        if (Math.abs(dx) > Math.abs(dy)) {
          // Si ya se canceló un movimiento, el nativo no arrancará: el
          // contenido se desplaza a mano (en vertical, que es lo que hay).
          if (prevenido && desplazable) {
            modo = 'manual'
            yManual = t.clientY
            scrollManual = desplazable.scrollTop
          } else {
            modo = 'desplazar'
          }
          return
        }
        if (desdeAsa || (dy > 0 && arriba)) {
          modo = 'arrastre'
          base = tomar()
          y0 = t.clientY
        } else if (prevenido && desplazable) {
          modo = 'manual'
          yManual = t.clientY
          scrollManual = desplazable.scrollTop
          return
        } else {
          modo = 'desplazar'
          return
        }
      }
      if (ev.cancelable) ev.preventDefault()
      // La hoja ya volvió arriba del todo y el dedo sigue subiendo: el gesto
      // pasa a desplazar el contenido, como haría la lista si no hubiera hoja.
      if (desplazable && base + t.clientY - y0 < 0) {
        el.style.transform = ''
        el.classList.remove('hoja-arrastrando')
        velo.current?.classList.remove('hoja-arrastrando')
        if (velo.current) velo.current.style.opacity = ''
        desplazado = 0
        modo = 'manual'
        yManual = t.clientY
        scrollManual = desplazable.scrollTop
        return
      }
      mover(t.clientY, ev.timeStamp)
    }

    /** Volver a su sitio sin cerrar. */
    const devolver = () => {
      el.classList.remove('hoja-arrastrando')
      velo.current?.classList.remove('hoja-arrastrando')
      el.classList.add('hoja-volviendo')
      velo.current?.classList.add('hoja-volviendo')
      el.style.transform = ''
      if (velo.current) velo.current.style.opacity = ''
      // Si ya estaba en su sitio no hay transición, y `transitionend` no llega.
      setTimeout(() => {
        el.classList.remove('hoja-volviendo')
        velo.current?.classList.remove('hoja-volviendo')
      }, duracionEntradaMs() + 80)
    }

    // Si el sistema interrumpe el gesto (una llamada, el centro de control), la
    // hoja vuelve a su sitio: cerrar por una interrupción sería cerrar sin querer.
    const alCancelar = () => {
      ratonAbajo = false
      if (modo === 'arrastre') devolver()
      modo = 'indeciso'
    }

    const terminar = () => {
      if (modo !== 'arrastre') {
        modo = 'indeciso'
        return
      }
      modo = 'indeciso'
      recienArrastrada.current = true
      setTimeout(() => {
        recienArrastrada.current = false
      }, 0)
      const primera = muestras[0]!
      const ultima = muestras[muestras.length - 1]!
      const velocidad = ultima.t > primera.t ? (ultima.y - primera.y) / (ultima.t - primera.t) : 0
      const alto = el.offsetHeight
      const cierra =
        desplazado > alto * UMBRAL_DISTANCIA || (velocidad > UMBRAL_VELOCIDAD && desplazado > TIRON_MINIMO_PX)
      if (cierra) {
        // La salida arranca desde donde la dejó el dedo, no desde arriba.
        el.classList.remove('hoja-arrastrando')
        velo.current?.classList.remove('hoja-arrastrando')
        el.style.setProperty('--hoja-desde', `translateY(${desplazado}px)`)
        el.style.transform = ''
        if (velo.current) {
          velo.current.style.setProperty('--velo-desde', velo.current.style.opacity || '1')
          velo.current.style.opacity = ''
        }
        cerrar()
      } else {
        devolver()
      }
    }

    const alSoltar = (ev: TouchEvent) => {
      // Se levantó otro dedo, no el del gesto: el gesto no terminó.
      if (delDedo(ev.touches)) return
      terminar()
    }

    /**
     * Con ratón (la computadora de quien administra) el asa también se
     * arrastra. Solo el asa: en el contenido, el ratón selecciona texto.
     */
    const asa = el.querySelector<HTMLElement>('.asa-contenedor')
    const alPresionarAsa = (ev: PointerEvent) => {
      if (ev.pointerType !== 'mouse' || ev.button !== 0 || !asa || cerrandoRef.current) return
      asa.setPointerCapture(ev.pointerId)
      y0 = ev.clientY
      x0 = ev.clientX
      // No se toma la hoja hasta que el ratón se mueva: un clic durante la
      // entrada la congelaba a mitad de camino y ya no contaba como clic.
      modo = 'indeciso'
      ratonAbajo = true
      desplazado = 0
      muestras = [{ y: ev.clientY, t: ev.timeStamp }]
    }
    const alMoverRaton = (ev: PointerEvent) => {
      if (ev.pointerType !== 'mouse' || !ratonAbajo || cerrandoRef.current) return
      if (modo === 'indeciso') {
        if (Math.abs(ev.clientY - y0) < 3) return
        modo = 'arrastre'
        base = tomar()
        y0 = ev.clientY
      }
      mover(ev.clientY, ev.timeStamp)
    }
    const alSoltarRaton = (ev: PointerEvent) => {
      if (ev.pointerType !== 'mouse') return
      ratonAbajo = false
      // Un clic sin mover es «tocar el asa»: lo resuelve su `onClick`.
      if (modo !== 'arrastre') {
        modo = 'indeciso'
        return
      }
      terminar()
    }

    el.addEventListener('touchstart', alEmpezar, { passive: true })
    el.addEventListener('touchmove', alMover, { passive: false })
    el.addEventListener('touchend', alSoltar)
    el.addEventListener('touchcancel', alCancelar)
    asa?.addEventListener('pointerdown', alPresionarAsa)
    asa?.addEventListener('pointermove', alMoverRaton)
    asa?.addEventListener('pointerup', alSoltarRaton)
    asa?.addEventListener('pointercancel', alCancelar)
    return () => {
      el.removeEventListener('touchstart', alEmpezar)
      el.removeEventListener('touchmove', alMover)
      el.removeEventListener('touchend', alSoltar)
      el.removeEventListener('touchcancel', alCancelar)
      asa?.removeEventListener('pointerdown', alPresionarAsa)
      asa?.removeEventListener('pointermove', alMoverRaton)
      asa?.removeEventListener('pointerup', alSoltarRaton)
      asa?.removeEventListener('pointercancel', alCancelar)
    }
  }, [cerrar])

  /**
   * Si la hoja empieza a cerrarse a mitad de un arrastre —Escape, el atrás del
   * sistema—, la salida arranca desde donde está y no desde arriba. Va antes
   * de pintar: un cuadro con la hoja arriba ya se ve como un salto.
   */
  useLayoutEffect(() => {
    if (!cerrando) return
    const el = panel.current
    if (el && el.style.transform) {
      el.style.setProperty('--hoja-desde', el.style.transform)
      el.style.transform = ''
    }
    const v = velo.current
    if (v && v.style.opacity) {
      v.style.setProperty('--velo-desde', v.style.opacity)
      v.style.opacity = ''
    }
  }, [cerrando])

  const tocarAsa = () => {
    if (recienArrastrada.current) return
    cerrar()
  }

  return (
    <>
      <button
        ref={velo}
        type="button"
        className={`velo ${cerrando ? 'animar-velo-cerrar' : entrando ? 'animar-velo' : ''}`}
        onClick={() => cerrar()}
        aria-label="Cerrar"
        tabIndex={-1}
        style={retrasoEntrada}
        onTransitionEnd={(ev) => ev.currentTarget.classList.remove('hoja-volviendo')}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        tabIndex={0}
        style={retrasoEntrada}
        onAnimationStart={(ev) => {
          if (ev.target === ev.currentTarget && recuerdo.current.inicio === null) {
            recuerdo.current.inicio = performance.now()
          }
        }}
        onAnimationEnd={(ev) => {
          if (ev.target === ev.currentTarget && ev.animationName === 'hoja-sube') setEntrando(false)
        }}
        onTransitionEnd={(ev) => {
          if (ev.target === ev.currentTarget) ev.currentTarget.classList.remove('hoja-volviendo')
        }}
        className={`hoja ${cerrando ? 'animar-hoja-cerrar' : entrando ? 'animar-hoja' : ''} ${columna ? 'hoja-columna' : 'scroll-limpio'} ${ALTURAS[altura]}`}
      >
        <button type="button" className="asa-contenedor" onClick={tocarAsa} aria-label="Cerrar">
          <span className="asa" aria-hidden="true" />
        </button>
        {children}
      </div>
    </>
  )
}

/**
 * Cuánto dura la entrada, leído del token `--duracion-hoja` para no tener una
 * segunda copia del número aquí.
 */
function duracionEntradaMs(): number {
  const valor = getComputedStyle(document.documentElement).getPropertyValue('--duracion-hoja').trim()
  const n = parseFloat(valor)
  if (!Number.isFinite(n)) return 0
  return valor.endsWith('ms') ? n : n * 1000
}

/**
 * Deja el panel `delta` px más abajo de donde le toca y lo lleva a su sitio con
 * transición. Es la técnica de «primero, último, invertir, reproducir»: la
 * hoja ya mide lo nuevo, pero se ve salir desde donde estaba.
 */
function llevarDesde(el: HTMLElement, delta: number) {
  el.classList.remove('hoja-volviendo')
  el.style.transform = `translateY(${delta}px)`
  // Leer una medida obliga al navegador a aplicar el desplazamiento antes de
  // poner la transición; sin esto saltaría directo al final.
  void el.offsetHeight
  el.classList.add('hoja-volviendo')
  el.style.transform = ''
}
