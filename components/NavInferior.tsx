'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { EVENTO_REFRESCADO } from '@/lib/refresco'
import { COPYS } from '@/lib/copys'
import { Avatar } from './Avatar'
import { useHoja } from './hojas/Hojas'

/**
 * La barra de abajo: tres pestañas con su nombre escrito, y Bob aparte.
 *
 * Eran cuatro iconos sin texto. Un icono solo hay que aprenderlo, y a quien
 * abre la app una vez al mes no se le queda: el nombre debajo cuesta doce
 * píxeles y ahorra adivinar.
 *
 * `prefetch` explícito: las tres son destinos seguros, así que Next las trae
 * en cuanto la barra aparece y el cambio de pestaña es inmediato.
 */
const DESTINOS = [
  { href: '/', etiqueta: COPYS.nav.inicio, icono: ['M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z', 'M10 20.5v-5h4v5'] },
  {
    href: '/edificio',
    etiqueta: COPYS.nav.edificio,
    icono: ['M6 20.5V5.5A1.5 1.5 0 0 1 7.5 4h9A1.5 1.5 0 0 1 18 5.5v15', 'M4 20.5h16M10 8.5h.01M14 8.5h.01M10 12.5h.01M14 12.5h.01M10.5 20.5v-4h3v4'],
  },
  {
    href: '/mis-pagos',
    etiqueta: COPYS.nav.misPagos,
    icono: ['M7 3.5h10v17l-2.5-1.5-2.5 1.5-2.5-1.5L7 20.5z', 'M10 8.5h4M10 12.5h4'],
  },
] as const

/** Lo que tarda de sobra un refresco en volver del servidor, también desde Lima. */
const ESPERA_TRAS_REFRESCO_MS = 1500

export function NavInferior() {
  const ruta = usePathname()
  const router = useRouter()
  const { abrir } = useHoja()
  /**
   * La pestaña tocada se marca activa **al tocarla**, no cuando llega la
   * pantalla: es lo que hace que una barra de pestañas se sienta nativa. Si
   * la pantalla tarda, el dedo ya vio que el toque se registró.
   */
  const [yendo, setYendo] = useState<string | null>(null)
  useEffect(() => setYendo(null), [ruta])
  // Si la navegación no llega (sin señal), la marca no se queda mintiendo.
  useEffect(() => {
    if (!yendo) return
    const t = setTimeout(() => setYendo(null), 10_000)
    return () => clearTimeout(t)
  }, [yendo])

  /**
   * Las otras dos pestañas, siempre precargadas.
   *
   * `<Link prefetch>` solo precarga cuando el enlace **aparece** en pantalla, y
   * la barra no desaparece nunca: Inicio, donde se abre la app, no se
   * precargaba jamás, y volver a ella tardaba 1,3–1,8 s cada vez (medido).
   * Además un `router.refresh()` vacía lo precargado. Así que se pide de nuevo
   * al cambiar de pantalla y después de cada refresco.
   */
  useEffect(() => {
    const precargar = () => {
      for (const d of DESTINOS) if (d.href !== ruta) router.prefetch(d.href)
      // La campana: un refresco también la vaciaba, y tocarla esperaba al servidor.
      if (ruta !== '/avisos') router.prefetch('/avisos')
    }
    precargar()
    /**
     * Tras un refresco se precarga **otra vez cuando ya terminó**: Next vacía
     * lo precargado al recibir la respuesta del refresco, así que una precarga
     * pedida en el mismo instante se perdía (lo cazó la prueba de fluidez).
     */
    let tras: ReturnType<typeof setTimeout> | null = null
    const trasRefresco = () => {
      precargar()
      if (tras) clearTimeout(tras)
      tras = setTimeout(precargar, ESPERA_TRAS_REFRESCO_MS)
    }
    window.addEventListener(EVENTO_REFRESCADO, trasRefresco)
    return () => {
      window.removeEventListener(EVENTO_REFRESCADO, trasRefresco)
      if (tras) clearTimeout(tras)
    }
  }, [ruta, router])

  return (
    <nav className="nav-inferior" aria-label="Navegación principal">
      <div className="nav-pildora">
        {DESTINOS.map((d) => {
          const enRuta = d.href === '/' ? ruta === '/' : ruta.startsWith(d.href)
          const activo = yendo ? d.href === yendo : enRuta
          return (
            <Link
              key={d.href}
              href={d.href}
              prefetch={true}
              aria-current={enRuta ? 'page' : undefined}
              onClick={() => setYendo(enRuta ? null : d.href)}
              className={`nav-destino ${activo ? 'nav-destino-activo' : ''}`}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {d.icono.map((p, i) => (
                  <path key={i} d={p} />
                ))}
              </svg>
              <span className="tipo-nav">{d.etiqueta}</span>
            </Link>
          )
        })}
      </div>
      <button type="button" onClick={() => abrir('bob')} className="nav-bob" aria-label={COPYS.nav.bob}>
        <Avatar tamano="nav" invertido />
      </button>
    </nav>
  )
}
