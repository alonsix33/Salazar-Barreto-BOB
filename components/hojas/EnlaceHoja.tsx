'use client'

import Link from 'next/link'
import type { MouseEvent, ReactNode } from 'react'
import { useHoja } from './Hojas'

/**
 * Un enlace a otra página **desde dentro de una hoja**.
 *
 * Es un `<Link>` de verdad —se precarga, se puede abrir en otra pestaña, el
 * lector de pantalla lo anuncia como enlace—, pero el toque normal pasa por
 * `navegar()` del proveedor de hojas en vez de por el Link. Con un
 * `<Link onClick={() => cerrar()}>` el `history.back()` del cierre deshacía la
 * navegación: el botón parecía no hacer nada.
 */
export function EnlaceHoja({
  href,
  className,
  children,
}: {
  href: string
  className?: string
  children: ReactNode
}) {
  const { navegar } = useHoja()
  const alTocar = (ev: MouseEvent<HTMLAnchorElement>) => {
    // Con una tecla modificadora o el botón del medio, el navegador hace lo
    // suyo (otra pestaña, otra ventana): no hay hoja que cerrar aquí.
    if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button !== 0) return
    ev.preventDefault()
    navegar(href)
  }
  return (
    <Link href={href} className={className} onClick={alTocar}>
      {children}
    </Link>
  )
}
