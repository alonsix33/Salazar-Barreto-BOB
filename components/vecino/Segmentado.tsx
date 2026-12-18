import Link from 'next/link'
import { COPYS } from '@/lib/copys'

/**
 * «Por mes / Todo el año». Dos enlaces de verdad, no un estado en memoria:
 * cada vista tiene su dirección, así que el botón de atrás del teléfono vuelve
 * a la que se estaba mirando.
 */
export function Segmentado({ activa }: { activa: 'mes' | 'anio' }) {
  const opciones = [
    { clave: 'mes', href: '/edificio', texto: COPYS.edificio.porMes },
    { clave: 'anio', href: '/edificio/anio', texto: COPYS.edificio.todoElAnio },
  ] as const
  return (
    <nav className="segmentado" aria-label={COPYS.edificio.vista}>
      {opciones.map((o) => (
        <Link
          key={o.clave}
          href={o.href}
          prefetch={true}
          aria-current={o.clave === activa ? 'page' : undefined}
          className={`segmentado-opcion ${o.clave === activa ? 'segmentado-activa' : ''}`}
        >
          {o.texto}
        </Link>
      ))}
    </nav>
  )
}
