'use server'

/**
 * Las acciones de servidor que no pasan por la API.
 *
 * Solo elegir y olvidar departamento: no tocan la base ni calculan nada, guardan
 * una preferencia del dispositivo.
 */

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { COOKIE_DPTO, COOKIE_RECORRIDO, DURACION_DPTO } from '@/lib/dispositivo'

export async function olvidarDepartamento() {
  const tarro = await cookies()
  tarro.delete(COOKIE_DPTO)
  redirect('/')
}

/** Termina o salta el recorrido de bienvenida: no vuelve a salir en este teléfono. */
export async function terminarRecorrido() {
  const tarro = await cookies()
  tarro.set(COOKIE_RECORRIDO, '1', { path: '/', maxAge: DURACION_DPTO, sameSite: 'lax' })
  redirect('/')
}
