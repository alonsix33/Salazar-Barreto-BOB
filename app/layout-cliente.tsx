'use client'

import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { EVENTO_REFRESCADO } from '@/lib/refresco'
import { ProveedorHojas, useHoja } from '@/components/hojas/Hojas'
import { ProveedorNumpad } from '@/components/Numpad'
import { ProveedorContexto, useContexto } from '@/components/hojas/Contexto'
import { consultaHistorial, consultaMes, esDesdeCache } from '@/lib/consultas'
import { ProveedorAnuncio } from '@/components/Anuncio'
import { useBloqueoDeOrientacion } from '@/lib/orientacion'

/**
 * Los proveedores de cliente.
 *
 * TanStack Query con `staleTime` alto a propósito: los datos del edificio
 * cambian una vez al mes, no cada treinta segundos. Refrescar en cada foco
 * gastaría datos móviles para no enseñar nada nuevo.
 */
/**
 * Marca en `<html>` que la primera pantalla ya terminó de entrar. Desde ahí las
 * animaciones de entrada no se repiten (ver `html[data-ya-entro]` en
 * globals.css). El plazo cubre la entrada más larga: cinco escalones de 55 ms
 * más 340 ms, y las barras, 120 ms + 28 ms × 12 + 420 ms.
 */
function useEntradaUnaVez() {
  useEffect(() => {
    const t = setTimeout(() => document.documentElement.setAttribute('data-ya-entro', ''), PLAZO_PRIMERA_ENTRADA_MS)
    return () => clearTimeout(t)
  }, [])
}
const PLAZO_PRIMERA_ENTRADA_MS = 1000

/** Como mucho una comprobación de versión cada tanto, aunque se entre y salga seguido. */
const ENTRE_COMPROBACIONES_MS = 5_000

/** La huella con que el servidor dibujó lo que se está viendo (la escribe el layout). */
function huellaMostrada(): string | null {
  const v = document.querySelector<HTMLElement>('[data-sb-version]')?.dataset.sbVersion
  return v ? v : null
}

/**
 * **Las pantallas se renuevan solo cuando hay datos nuevos.**
 *
 * Lo precargado no caduca por tiempo (`staleTimes` en next.config.ts): pasados
 * cinco minutos, cada pestaña volvía a esperar al servidor, justo cuando el
 * vecino reabre la app desde segundo plano. A cambio, al **volver a la app**
 * —y cuando el service worker recibe un aviso push— se pide la huella de los
 * datos de ahora (`/api/version`, unos cientos de bytes) y se compara con **la
 * huella con que se dibujó la pantalla**, que el layout escribe en ella. Si no
 * coinciden, recién ahí se refrescan las pantallas y las hojas.
 *
 * Comparar contra la pantalla y no contra «la última huella que vi» es lo que
 * cubre dos casos que no se veían: una pantalla vieja servida por el service
 * worker (la red tardó más de 3 s) trae una huella vieja y se renueva en cuanto
 * hay red; y un cambio de otro vecino justo después de una acción propia no se
 * pierde. Nada corre en segundo plano ni cada tanto.
 *
 * **Un refresco que se perdió se repite.** Next descarta un `router.refresh()`
 * en vuelo si el vecino cambia de pestaña o cierra una hoja antes de que
 * vuelva, y entonces la pestaña sale de lo precargado, que no vence solo: tras
 * avisar el pago y tocar «Mis pagos» al instante, decía «Pendiente» (lo
 * reprodujo el verificador adversarial). Por eso, durante unos segundos
 * después de cada refresco, al cambiar de pantalla se compara otra vez —la
 * huella de la página es la de lo que se ve— y se refresca si hace falta.
 * Fuera de esa ventana no se pide nada al navegar.
 */
function DatosAlDia() {
  const cola = useQueryClient()
  const ruta = usePathname()
  /** Cuándo fue el último refresco (de quien sea: una acción propia o esta comprobación). */
  const refrescadoEn = useRef(0)
  const comprobarTrasNavegar = useRef<() => void>(() => undefined)
  // Por el proveedor de hojas: si una hoja se cierra mientras el refresco está
  // en vuelo, el atrás del cierre lo descartaría; `refrescar` lo repite al cerrar.
  const { refrescar } = useHoja()
  useEffect(() => {
    let ultima = 0
    let pidiendo = false
    /** Se pidió comprobar mientras otra comprobación estaba en vuelo. */
    let otraVez = false
    /**
     * Cuándo refrescó esta comprobación por última vez. Como mucho un refresco
     * propio cada `ENTRE_REFRESCOS_MS`: si toca otro antes, se vuelve a mirar
     * cuando pase ese tiempo. Sin este tope, con el refresco en vuelo la
     * huella de la página seguía vieja, cada respuesta del worker volvía a
     * comprobar y a refrescar, y se armaba un bucle de decenas de pedidos por
     * segundo (lo reprodujo el verificador adversarial).
     */
    let refrescoPropio = 0
    let reintento: ReturnType<typeof setTimeout> | null = null
    /**
     * El worker sirvió algo de su copia desde que se miró por última vez. Empieza
     * en `true`: el aviso de una pantalla servida desde la copia pudo llegar
     * antes de que esta pieza escuchara.
     */
    let vioCopia = true
    /**
     * Una comprobación forzada cayó con la app en segundo plano (el reintento
     * a los 3 s, mientras el vecino saltó al banco): se hace al volver, sin el
     * plazo de 5 s, que si no la saltaba y la pantalla quedaba vieja.
     */
    let pendiente = false
    /**
     * Sin `forzar`, como mucho una cada `ENTRE_COMPROBACIONES_MS` (volver a la
     * app varias veces seguidas). Con `forzar`, siempre: un aviso push o un
     * refresco que pudo perderse.
     */
    const comprobar = async (forzar = false) => {
      if (document.visibilityState !== 'visible') {
        if (forzar) pendiente = true
        return
      }
      if (pidiendo) {
        if (forzar) otraVez = true
        return
      }
      const ahora = Date.now()
      if (!forzar && ahora - ultima < ENTRE_COMPROBACIONES_MS) return
      ultima = ahora
      pendiente = false
      pidiendo = true
      try {
        const r = await fetch('/api/version', { cache: 'no-store' })
        // Una respuesta que el service worker sacó de su copia no dice nada de ahora.
        if (!r.ok || r.headers.has('x-sb-desde-cache')) return
        // `json()` es `any`: se estrecha a mano y se comprueba el tipo abajo.
        const cuerpo = (await r.json()) as { version?: unknown }
        const actual = typeof cuerpo.version === 'string' ? cuerpo.version : null
        const mostrada = huellaMostrada()
        if (!actual || !mostrada || actual === mostrada) return
        const falta = refrescoPropio + ENTRE_REFRESCOS_MS - Date.now()
        if (falta > 0) {
          if (!reintento) {
            reintento = setTimeout(() => {
              reintento = null
              void comprobar(true)
            }, falta)
          }
          return
        }
        refrescoPropio = Date.now()
        refrescar()
      } catch {
        // Sin red: se vuelve a intentar al volver a la app.
      } finally {
        pidiendo = false
        if (otraVez) {
          otraVez = false
          void comprobar(true)
        }
      }
    }
    const alVolver = () => void comprobar(pendiente)
    comprobarTrasNavegar.current = () => void comprobar(true)
    const alRefrescar = () => {
      refrescadoEn.current = Date.now()
    }
    // Cerrar una hoja es un «atrás» que no cambia la ruta, y también descarta.
    const alAtras = () => {
      if (Date.now() - refrescadoEn.current < VENTANA_TRAS_REFRESCO_MS) setTimeout(() => comprobarTrasNavegar.current(), 0)
    }
    const alMensaje = (ev: MessageEvent) => {
      // `data` es `any`: se mira una sola clave y se compara con literales.
      const tipo = (ev.data as { tipo?: unknown } | null)?.tipo
      if (tipo === 'sb:datos-nuevos') {
        // Llegó un aviso push con la app abierta.
        void comprobar(true)
      } else if (tipo === 'desde-cache') {
        vioCopia = true
      } else if (tipo === 'desde-red') {
        // Este aviso llega tras **cada** respuesta de la red, también las que
        // provoca un refresco: solo cuenta si antes hubo algo de la copia.
        if (!vioCopia) return
        vioCopia = false
        // Volvió la red: lo que se guardó a partir de la copia del worker se
        // pide de nuevo, y se mira si la pantalla quedó vieja.
        void cola.invalidateQueries({ predicate: (q) => esDesdeCache(q.state.data) })
        void comprobar(true)
      }
    }
    void comprobar()
    navigator.serviceWorker?.addEventListener('message', alMensaje)
    document.addEventListener('visibilitychange', alVolver)
    window.addEventListener('pageshow', alVolver)
    window.addEventListener(EVENTO_REFRESCADO, alRefrescar)
    window.addEventListener('popstate', alAtras)
    return () => {
      if (reintento) clearTimeout(reintento)
      document.removeEventListener('visibilitychange', alVolver)
      window.removeEventListener('pageshow', alVolver)
      window.removeEventListener(EVENTO_REFRESCADO, alRefrescar)
      window.removeEventListener('popstate', alAtras)
      navigator.serviceWorker?.removeEventListener('message', alMensaje)
    }
  }, [refrescar, cola])

  // Cambió la pantalla poco después de un refresco: ¿se perdió?
  useEffect(() => {
    if (Date.now() - refrescadoEn.current < VENTANA_TRAS_REFRESCO_MS) comprobarTrasNavegar.current()
  }, [ruta])
  return null
}

/** Separación mínima entre dos refrescos que pide la comprobación de versión. */
const ENTRE_REFRESCOS_MS = 3_000

/** Cuánto puede tardar en volver un refresco que una navegación podría descartar. */
const VENTANA_TRAS_REFRESCO_MS = 15_000

/**
 * Lo que piden las hojas del vecino, pedido **antes** de que las abra.
 *
 * Abrir la constancia, los gastos o el consumo de agua mostraba «Cargando…»
 * medio segundo la primera vez (medido), aunque la pantalla de detrás ya
 * tenía esos números. Cuando una pantalla fija su mes y su departamento, se
 * adelanta lo que esas hojas van a pedir; las dos respuestas salen de la
 * caché del servidor y pesan unos pocos kB. Se piden una vez: no caducan
 * solas, las renueva la huella de versión o una acción propia.
 */
function PrecargaHojas() {
  const { mes, dpto } = useContexto()
  const cola = useQueryClient()
  useEffect(() => {
    if (mes) void cola.prefetchQuery(consultaMes(mes))
    if (dpto) void cola.prefetchQuery(consultaHistorial(dpto))
  }, [mes, dpto, cola])
  return null
}

export function ProveedoresCliente({ children }: { children: ReactNode }) {
  const [cliente] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            /**
             * Lo traído no caduca solo: lo renuevan la huella de versión
             * (`DatosAlDia`, al volver a la app o con un aviso push) y
             * `refrescar()` tras una acción propia, que invalidan todo.
             * Con 60 s, abrir una hoja otra vez a los dos minutos volvía a
             * decir «Cargando…» por datos que no habían cambiado.
             */
            // Lo que vino de la copia del service worker (sin red o con la red
            // lenta) no se da por bueno: se pide de nuevo en cuanto se pueda.
            staleTime: (consulta) => (esDesdeCache(consulta.state.data) ? 0 : Infinity),
            gcTime: 24 * 60 * 60 * 1000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      }),
  )
  useBloqueoDeOrientacion()
  useEntradaUnaVez()
  return (
    <QueryClientProvider client={cliente}>
      <ProveedorAnuncio>
        <ProveedorContexto>
          <PrecargaHojas />
          <ProveedorHojas>
            <DatosAlDia />
            <ProveedorNumpad>{children}</ProveedorNumpad>
          </ProveedorHojas>
        </ProveedorContexto>
      </ProveedorAnuncio>
    </QueryClientProvider>
  )
}
