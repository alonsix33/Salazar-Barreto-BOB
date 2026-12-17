'use client'

import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
  type ReactNode,
} from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { avisarRefresco } from '@/lib/refresco'

/**
 * Las hojas modales. `02` §4.8.
 *
 * **El botón atrás del sistema y el gesto de deslizar cierran la hoja activa
 * antes de navegar.** El prototipo no lo implementa y hay que hacerlo: en
 * Android, deslizar desde el borde con una hoja abierta te sacaba de la app en
 * vez de cerrar la hoja.
 *
 * Se consigue metiendo la hoja en el historial (`pushState`) al abrirla y
 * escuchando `popstate`. Así el gesto y el botón hacen exactamente lo que el
 * usuario espera, sin capturar nada.
 */

export type ClaveHoja =
  | 'bob' | 'calculo' | 'pagos' | 'agua' | 'pagar' | 'aviso-ok'
  | 'wizard' | 'export' | 'corregir' | 'confirmar-pagos' | 'gastos-fijos'
  | 'gastos' | 'reparto' | 'recibo' | 'ajustes'

interface Contexto {
  hoja: ClaveHoja | null
  /**
   * La hoja sigue montada durante su animación de salida: `hoja` todavía dice
   * cuál es, pero `cerrando` le dice a `Hoja.tsx` que anime hacia abajo en vez
   * de quedarse. Sin esto, cerrar es un corte seco —la hoja que se veía bajar
   * al abrir desaparecía de golpe al cerrar— en vez de un solo gesto completo.
   */
  cerrando: boolean
  /**
   * Lo que la hoja necesita saber y no está en el contexto de la pantalla:
   * hoy, el mes del recibo que se abre desde «Tus pagos».
   */
  dato: string | null
  abrir: (hoja: ClaveHoja, dato?: string) => void
  /** Cerrar la hoja. `luego` corre cuando ya cerró y el historial se asentó. */
  cerrar: (luego?: () => void) => void
  /** `router.refresh()` que no se pierde si la hoja se cierra antes de que vuelva. */
  refrescar: () => void
  /**
   * Ir a otra página desde dentro de una hoja.
   *
   * **No se puede hacer con un `<Link onClick={() => cerrar()}>`.** El Link empuja la
   * página nueva al historial y `cerrar()`, 240 ms después, hace
   * `history.back()` para quitar la entrada de la hoja: ese `back()` deshacía
   * la navegación y el vecino volvía a donde estaba. «Administrar el edificio»
   * y «Ver los gastos de noviembre» no llevaban a ningún lado por esto.
   *
   * Aquí la página nueva **reemplaza** la entrada de la hoja (así «atrás» vuelve
   * a la pantalla de antes, no a la hoja) y la hoja se cierra sin tocar el
   * historial.
   */
  navegar: (href: string) => void
  /**
   * Quitar la hoja del historial sin navegar ni hacer `back()`. Para un
   * formulario dentro de una hoja cuyo servidor redirige (cambiar de
   * departamento): la redirección empuja su propia página y la entrada de la
   * hoja, si se quedara, reabriría la hoja al volver atrás.
   */
  soltar: () => void
  /**
   * Lo que una hoja recuerda entre montajes **dentro de una misma apertura**.
   * Una hoja que carga datos se pinta dos veces —«Cargando…» y luego la de
   * verdad, que es otro componente— y cada montaje repetía la entrada desde
   * abajo: la hoja subía, desaparecía y volvía a subir. Con esto la entrada se
   * anima una vez (la segunda la retoma donde iba, si todavía no terminó), y
   * la segunda crece suave desde el alto de la primera.
   */
  recuerdo: { current: { inicio: number | null; alto: number } }
  /** Cambia en cada `abrir()`: es la llave de la hoja montada. */
  apertura: number
}

const ContextoHoja = createContext<Contexto | null>(null)

export function useHoja(): Contexto {
  const ctx = useContext(ContextoHoja)
  if (!ctx) throw new Error('useHoja fuera de <ProveedorHojas>')
  return ctx
}

const MARCA = 'sb-hoja'
const MARCA_DATO = 'sb-hoja-dato'
const MARCA_ID = 'sb-hoja-id'

/** Tiene que coincidir con `--duracion-hoja-cierre` de `globals.css`. */
const DURACION_CIERRE_MS = 240

/** El estado de la entrada de historial actual sin la marca de la hoja. */
function estadoSinMarca(): Record<string, unknown> {
  // `history.state` es `any` por definición del DOM; aquí se copia tal cual,
  // con lo que Next guarda en él, menos las dos claves propias.
  const resto = { ...((window.history.state ?? {}) as Record<string, unknown>) }
  delete resto[MARCA]
  delete resto[MARCA_DATO]
  delete resto[MARCA_ID]
  return resto
}

export function ProveedorHojas({ children }: { children: ReactNode }) {
  const router = useRouter()
  const cola = useQueryClient()
  const ruta = usePathname()
  const [hoja, setHoja] = useState<ClaveHoja | null>(null)
  const [cerrando, setCerrando] = useState(false)
  const [dato, setDato] = useState<string | null>(null)
  const [apertura, setApertura] = useState(0)
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null)
  /**
   * Espejo síncrono de `hoja`, para leerlo sin pasar por la forma funcional
   * de `setState`.
   *
   * `abrir`/`cerrar` leían el valor "actual" con `setHoja((actual) => {...
   * efecto secundario ...})`. En `next dev`, con `reactStrictMode: true`,
   * React invoca esa función dos veces a propósito para cazar impurezas —y
   * el `pushState`/`history.back()` de dentro se ejecutaba las dos veces de
   * verdad. Abrir una hoja dejaba DOS entradas de historial con la misma
   * marca; al cerrar, `history.back()` caía en la primera de esas dos
   * —todavía con la marca puesta—, y `alVolver` la interpretaba como "el
   * usuario pidió volver a abrirla": la hoja se cerraba y se reabría sola.
   * Leyendo de una ref en vez de la forma funcional, el efecto secundario
   * corre una sola vez pase lo que pase.
   */
  const hojaRef = useRef<ClaveHoja | null>(null)
  const recuerdo = useRef<{ inicio: number | null; alto: number }>({ inicio: null, alto: 0 })

  /**
   * ¿La hoja abierta tiene su propia entrada en el historial? Sí tras
   * `pushState`; no en cuanto un atrás del sistema la abandona o se suelta.
   * Sin esto, abrir otra hoja justo después de un atrás del sistema hacía
   * `replaceState` sobre la entrada de la PÁGINA, y cerrar esa hoja después
   * te sacaba de la pantalla.
   */
  const tieneEntrada = useRef(false)
  /** Identifica la entrada de esta apertura, para no hacer `back()` sobre otra. */
  const idEntrada = useRef(0)
  /**
   * Cómo era el historial al abrir: largo y dirección. Un `router.refresh()`
   * con la hoja abierta hace que Next reescriba la entrada **sin** las claves
   * propias (su `replaceState` no las conserva), y entonces el id ya no está.
   * Mismo largo y misma dirección siguen queriendo decir «esta es la entrada
   * de la hoja»; un enlace tocado mientras baja la hace crecer o cambiar.
   */
  const alAbrir = useRef<{ largo: number; href: string } | null>(null)
  /** Lo que hay que hacer cuando la hoja ya cerró y el historial se asentó. */
  const despues = useRef<(() => void) | null>(null)
  /** Se pidió refrescar los datos con la hoja abierta: se repite al cerrar. */
  const refrescoPendiente = useRef(false)

  const cancelarTemporizador = useCallback(() => {
    if (temporizador.current !== null) {
      clearTimeout(temporizador.current)
      temporizador.current = null
    }
  }, [])

  useEffect(() => cancelarTemporizador, [cancelarTemporizador])

  const fijarHoja = useCallback((clave: ClaveHoja | null) => {
    hojaRef.current = clave
    setHoja(clave)
  }, [])

  const abrir = useCallback(
    (clave: ClaveHoja, datoNuevo?: string) => {
      cancelarTemporizador()
      setCerrando(false)
      recuerdo.current = { inicio: null, alto: 0 }
      if (!tieneEntrada.current) idEntrada.current += 1
      // Se conserva lo que Next guarda en la entrada (su árbol de rutas).
      const estado = {
        ...estadoSinMarca(),
        [MARCA]: clave,
        [MARCA_DATO]: datoNuevo ?? null,
        [MARCA_ID]: idEntrada.current,
      }
      if (tieneEntrada.current) {
        window.history.replaceState(estado, '')
      } else {
        window.history.pushState(estado, '')
        tieneEntrada.current = true
        alAbrir.current = { largo: window.history.length, href: window.location.href }
      }
      setDato(datoNuevo ?? null)
      setApertura((n) => n + 1)
      fijarHoja(clave)
    },
    [cancelarTemporizador, fijarHoja],
  )

  /**
   * Lo que va después de cerrar: el refresco pendiente y lo que pidió quien
   * cerró. Va en un `setTimeout` para correr **después** de que Next procese
   * el atrás —su `RESTORE` descarta cualquier refresco que esté en vuelo, y
   * así se perdía el panel actualizado tras publicar el mes—.
   */
  const correrDespues = useCallback(() => {
    const luego = despues.current
    despues.current = null
    const refrescar = refrescoPendiente.current
    refrescoPendiente.current = false
    if (!luego && !refrescar) return
    setTimeout(() => {
      if (refrescar) {
        void cola.invalidateQueries()
        router.refresh()
        avisarRefresco()
      }
      luego?.()
    }, 0)
  }, [router, cola])

  /**
   * Deja la hoja actual montada `DURACION_CIERRE_MS` más, animándose hacia
   * abajo, y solo entonces la desmonta. Es lo mismo pase lo que pase: un
   * toque en el velo, Escape, el asa, arrastrarla, o el atrás del sistema.
   *
   * **El `history.back()` se dispara al final, y solo si seguimos en la entrada
   * de esta hoja.** En esos 240 ms el vecino puede tocar una pestaña o un
   * enlace de la pantalla (el velo ya no intercepta toques mientras baja): ese
   * toque empuja una página nueva, y el `back()` a ciegas la deshacía y además
   * reabría la hoja. Con el id se comprueba que la entrada actual es la de la
   * hoja antes de quitarla; si no lo es, el historial ya es de otro y no se
   * toca.
   *
   * Si `abrir()` llega antes de que el plazo se cumpla, `cancelarTemporizador()`
   * mata este temporizador y la hoja nueva reutiliza la entrada.
   */
  const empezarCierre = useCallback(
    (conRetroceso: boolean) => {
      cancelarTemporizador()
      setCerrando(true)
      temporizador.current = setTimeout(() => {
        temporizador.current = null
        const actual = (window.history.state ?? null) as Record<string, unknown> | null
        const marca = actual?.[MARCA_ID]
        const sigueAqui =
          marca === idEntrada.current ||
          (marca === undefined &&
            alAbrir.current !== null &&
            window.history.length === alAbrir.current.largo &&
            window.location.href === alAbrir.current.href)
        if (conRetroceso && tieneEntrada.current && sigueAqui) {
          tieneEntrada.current = false
          // El `popstate` de este `back()` llega a `alVolver`, que corre lo
          // pendiente cuando Next ya restauró la página.
          esperandoVuelta.current = true
          window.history.back()
        } else {
          tieneEntrada.current = false
          correrDespues()
        }
        fijarHoja(null)
        setCerrando(false)
      }, DURACION_CIERRE_MS)
    },
    [cancelarTemporizador, fijarHoja, correrDespues],
  )
  /** Hay un `back()` propio en vuelo; su `popstate` no es un atrás del vecino. */
  const esperandoVuelta = useRef(false)

  const cerrar = useCallback(
    (luego?: () => void) => {
      /**
       * Sin esta guarda: un segundo toque en el velo o el asa mientras la hoja
       * todavía se ve bajando pedía un segundo cierre sobre uno en curso.
       */
      if (cerrando) {
        // Ya se está cerrando (un cambio de ruta, otro toque): lo pedido para
        // después no se pierde, corre al terminar ese cierre.
        if (typeof luego === 'function') despues.current = luego
        return
      }
      if (hojaRef.current === null) {
        luego?.()
        return
      }
      if (typeof luego === 'function') despues.current = luego
      empezarCierre(true)
    },
    [cerrando, empezarCierre],
  )

  const soltar = useCallback(() => {
    if (hojaRef.current === null) return
    if (tieneEntrada.current) window.history.replaceState(estadoSinMarca(), '')
    tieneEntrada.current = false
    empezarCierre(false)
  }, [empezarCierre])

  const navegar = useCallback(
    (href: string) => {
      if (hojaRef.current === null) {
        router.push(href)
        return
      }
      // La página nueva ocupa la entrada de la hoja; la hoja baja sola.
      tieneEntrada.current = false
      refrescoPendiente.current = false
      router.replace(href)
      empezarCierre(false)
    },
    [router, empezarCierre],
  )

  /**
   * Refrescar los datos del servidor. Con una hoja abierta se pide ya y se
   * vuelve a pedir al cerrarla: el atrás del cierre descarta un refresco que
   * todavía no volvió, y la pantalla se quedaba con los datos de antes.
   */
  const refrescar = useCallback(() => {
    if (hojaRef.current !== null) refrescoPendiente.current = true
    // Las hojas guardan sus datos sin vencimiento: tras una acción propia se
    // marcan viejos todos, para que la próxima vez que se abran pidan lo nuevo.
    void cola.invalidateQueries()
    router.refresh()
    avisarRefresco()
  }, [router, cola])

  /**
   * Si la página cambia con una hoja abierta —una redirección del servidor,
   * una pestaña tocada mientras la hoja bajaba—, la hoja se cierra sin tocar
   * el historial. Sin esto se quedaba flotando encima de una pantalla que ya
   * no era la suya.
   */
  const rutaAnterior = useRef(ruta)
  useEffect(() => {
    if (rutaAnterior.current === ruta) return
    rutaAnterior.current = ruta
    if (hojaRef.current === null) return
    tieneEntrada.current = false
    if (temporizador.current === null || !cerrando) empezarCierre(false)
  }, [ruta, cerrando, empezarCierre])

  useEffect(() => {
    const alVolver = (ev: PopStateEvent) => {
      if (esperandoVuelta.current) {
        // Es el `back()` del propio cierre: la hoja ya se fue.
        esperandoVuelta.current = false
        correrDespues()
        return
      }
      /**
       * Se llegó con «atrás», desde OTRA página, a la entrada de una hoja que
       * se cerró sin quitarla (se navegó mientras bajaba, la ruta cambió).
       * Esa entrada es la misma página sin hoja: quedarse ahí sería un atrás
       * que no hace nada visible. Se salta, y se sigue hasta la de verdad.
       * (Si se llega desde la misma página, es un «adelante»: se respeta.)
       */
      const estado = (ev.state ?? null) as Record<string, unknown> | null
      const vieja = estado?.[MARCA_ID] !== undefined && hojaRef.current === null
      if (vieja && rutaAnterior.current !== window.location.pathname) {
        window.history.back()
        return
      }
      // Un atrás o adelante del vecino. **Nunca reabre una hoja**: una entrada
      // marcada a la que se llega así es la huella de una hoja que ya se cerró
      // (al navegar, al recargar), y reabrirla sacaba una hoja fantasma.
      tieneEntrada.current = false
      if (hojaRef.current !== null) empezarCierre(false)
    }
    window.addEventListener('popstate', alVolver)
    return () => window.removeEventListener('popstate', alVolver)
  }, [empezarCierre, correrDespues])

  /**
   * Escape cierra, como en cualquier modal.
   *
   * Con el teclado numérico abierto **no llega hasta aquí**: el teclado escucha
   * en fase de captura y para el evento. Antes subía, se cerraba la hoja de
   * debajo, y el teclado se quedaba solo en pantalla sin nada detrás y sin forma
   * de cerrarlo salvo recargar la página.
   */
  useEffect(() => {
    if (!hoja || cerrando) return
    const alTeclear = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') cerrar()
    }
    window.addEventListener('keydown', alTeclear)
    return () => window.removeEventListener('keydown', alTeclear)
  }, [hoja, cerrando, cerrar])

  const valor = useMemo(
    () => ({ hoja, cerrando, dato, abrir, cerrar, refrescar, navegar, soltar, recuerdo, apertura }),
    [hoja, cerrando, dato, abrir, cerrar, refrescar, navegar, soltar, apertura],
  )
  return <ContextoHoja.Provider value={valor}>{children}</ContextoHoja.Provider>
}
