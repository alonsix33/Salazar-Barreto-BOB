'use client'

import Link from 'next/link'
import type { Route } from 'next'
import { useRouter } from 'next/navigation'
import type { ComponentProps } from 'react'

/**
 * Un enlace que se precarga **al tocarlo**, no al aparecer en pantalla.
 *
 * Para listas de enlaces que no se van a tocar casi nunca: los doce meses del
 * selector precargaban doce páginas cada vez que se abría Edificio. Con esto se
 * pide solo la que el dedo empieza a tocar; entre el `touchstart` y el `click`
 * hay ~100 ms, que es buena parte del viaje al servidor.
 */
export function EnlaceAlTocar({ href, ...resto }: Omit<ComponentProps<typeof Link>, 'href' | 'prefetch'> & { href: string }) {
  const router = useRouter()
  const precargar = () => router.prefetch(href)
  return (
    <Link
      {...resto}
      // `typedRoutes` pide una ruta conocida; las que llegan aquí se arman con
      // un mes que ya existe en la app.
      href={href as Route}
      prefetch={false}
      onTouchStart={precargar}
      onMouseEnter={precargar}
      onFocus={precargar}
    />
  )
}
