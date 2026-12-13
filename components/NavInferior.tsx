'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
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

export function NavInferior() {
  const ruta = usePathname()
  const { abrir } = useHoja()

  return (
    <nav className="nav-inferior" aria-label="Navegación principal">
      <div className="nav-pildora">
        {DESTINOS.map((d) => {
          const activo = d.href === '/' ? ruta === '/' : ruta.startsWith(d.href)
          return (
            <Link
              key={d.href}
              href={d.href}
              prefetch={true}
              aria-current={activo ? 'page' : undefined}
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
