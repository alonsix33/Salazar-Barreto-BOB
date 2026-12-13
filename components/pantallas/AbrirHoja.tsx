'use client'

import type { ReactNode } from 'react'
import { useHoja, type ClaveHoja } from '@/components/hojas/Hojas'

/** Una tarjeta entera que abre una hoja. Es un `<button>`, no un `div` con onClick. */
export function AbrirHoja({
  hoja,
  children,
  className = '',
  dato,
  nombre,
}: {
  hoja: ClaveHoja
  children: ReactNode
  className?: string
  /** Lo que la hoja necesita y la pantalla no tiene en su contexto (el mes de un recibo). */
  dato?: string
  /** El nombre accesible, cuando el contenido no basta para decir qué se abre. */
  nombre?: string
}) {
  const { abrir } = useHoja()
  return (
    <button type="button" onClick={() => abrir(hoja, dato)} aria-label={nombre} className={`w-full text-left ${className}`}>
      {children}
    </button>
  )
}
