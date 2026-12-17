'use client'

import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { avisarRefresco, EVENTO_REFRESCADO } from '@/lib/refresco'
import { useEffect, useState } from 'react'
import { ProveedorHojas } from '@/components/hojas/Hojas'
import { ProveedorNumpad } from '@/components/Numpad'
import { ProveedorContexto, useContexto } from '@/components/hojas/Contexto'
import { consultaHistorial, consultaMes } from '@/lib/consultas'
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
const ENTRE_COMPROBACIONES_MS = 15_000

/**
 * **Las pantallas se renuevan solo cuando hay datos nuevos.**
 *
 * Lo precargado no caduca por tiempo (`staleTimes` en next.config.ts): pasados
 * cinco minutos, cada pestaña volvía a esperar al servidor, justo cuando el
 * vecino reabre la app desde segundo plano. A cambio, al **volver a la app**
 * se pide una huella de unos cientos de bytes (`/api/version`) y, si cambió
 * —un mes publicado, un pago confirmado, un aviso—, recién ahí se refrescan
 * las pantallas y las hojas.
 *
 * No hay consultas periódicas: nada corre mientras la app está en segundo
 * plano, y con la app abierta solo se comprueba al volver a ella. Las acciones
 * propias ya refrescan solas; tras ellas se toma la huella nueva sin refrescar
 * de nuevo.
 */
function DatosAlDia() {
  const router = useRouter()
  const cola = useQueryClient()
  useEffect(() => {
    let conocida: string | null = null
    let ultima = 0
    let pidiendo = false
    const leer = async (): Promise<string | null> => {
      try {
        const r = await fetch('/api/version', { cache: 'no-store' })
        if (!r.ok) return null
        // `json()` es `any`: se estrecha a mano y se comprueba el tipo abajo.
        const cuerpo = (await r.json()) as { version?: unknown }
        return typeof cuerpo.version === 'string' ? cuerpo.version : null
      } catch {
        return null
      }
    }
    const comprobar = async () => {
      if (document.visibilityState !== 'visible' || pidiendo) return
      const ahora = Date.now()
      if (ahora - ultima < ENTRE_COMPROBACIONES_MS) return
      ultima = ahora
      pidiendo = true
      const version = await leer()
      pidiendo = false
      if (!version) return
      if (conocida !== null && version !== conocida) {
        void cola.invalidateQueries()
        router.refresh()
        avisarRefresco()
      }
      conocida = version
    }
    // Tras una acción propia (que ya refrescó), solo se apunta la huella nueva.
    const trasRefrescar = () => {
      setTimeout(async () => {
        const v = await leer()
        if (v) conocida = v
      }, 1500)
    }
    // El service worker avisa cuando llega un aviso push con la app abierta.
    const alMensaje = (ev: MessageEvent) => {
      // `data` es `any`: se mira una sola clave y se compara con un literal.
      const tipo = (ev.data as { tipo?: unknown } | null)?.tipo
      if (tipo === 'sb:datos-nuevos') {
        ultima = 0
        void comprobar()
      }
    }
    void comprobar()
    navigator.serviceWorker?.addEventListener('message', alMensaje)
    document.addEventListener('visibilitychange', comprobar)
    window.addEventListener('pageshow', comprobar)
    window.addEventListener(EVENTO_REFRESCADO, trasRefrescar)
    return () => {
      document.removeEventListener('visibilitychange', comprobar)
      window.removeEventListener('pageshow', comprobar)
      window.removeEventListener(EVENTO_REFRESCADO, trasRefrescar)
      navigator.serviceWorker?.removeEventListener('message', alMensaje)
    }
  }, [router, cola])
  return null
}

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
            staleTime: Infinity,
            gcTime: 60 * 60 * 1000,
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
      <DatosAlDia />
      <ProveedorAnuncio>
        <ProveedorContexto>
          <PrecargaHojas />
          <ProveedorHojas>
            <ProveedorNumpad>{children}</ProveedorNumpad>
          </ProveedorHojas>
        </ProveedorContexto>
      </ProveedorAnuncio>
    </QueryClientProvider>
  )
}
