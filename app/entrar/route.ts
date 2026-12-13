import { NextResponse } from 'next/server'
import { zDpto } from '@/lib/esquemas'
import { COOKIE_DPTO, COOKIE_RECORRIDO, DURACION_DPTO } from '@/lib/dispositivo'

/**
 * `POST /entrar` · elegir departamento en este teléfono.
 *
 * Es un envío de formulario de los de siempre, con recarga completa, y no una
 * acción de servidor. Lo fue, y fallaba cuatro de cada diez veces en el caso
 * que más importa: quien ya había entrado y cambia de departamento. La acción
 * redirigía a `/` estando ya en `/`, y el enrutador del navegador a veces no
 * volvía a pedir la pantalla: se quedaba la lista de departamentos, con el
 * elegido marcado y sin entrar. Medido: 21 de 30 con la acción, igual después
 * de invalidar la ruta desde el servidor.
 *
 * Con un formulario normal no hay enrutador de por medio: el navegador sigue
 * la redirección y pide la pantalla entera. Y funciona aunque el JavaScript
 * todavía no haya cargado.
 *
 * No escribe en la base: es una preferencia del teléfono, no un permiso. Aun
 * así no se acepta desde otro origen, para que una página ajena no pueda
 * cambiarle a nadie el departamento que mira.
 */
export async function POST(req: Request) {
  const origen = req.headers.get('origin')
  if (origen && new URL(origen).host !== req.headers.get('host')) {
    return new NextResponse(null, { status: 403 })
  }

  const formulario = await req.formData().catch(() => null)
  const dpto = zDpto.safeParse(formulario?.get('dpto'))
  // Sin un departamento válido se vuelve a la pregunta, que es donde se elige.
  if (!dpto.success) return new NextResponse(null, { status: 303, headers: { location: '/' } })

  // La primera vez en este teléfono, tres pantallas que cuentan qué hay. Una sola vez.
  const yaVioElRecorrido = (req.headers.get('cookie') ?? '').split(/;\s*/).some((c) => c.startsWith(`${COOKIE_RECORRIDO}=`))
  const respuesta = new NextResponse(null, {
    status: 303,
    headers: { location: yaVioElRecorrido ? '/' : '/bienvenida' },
  })
  respuesta.cookies.set(COOKIE_DPTO, dpto.data, { path: '/', maxAge: DURACION_DPTO, sameSite: 'lax' })
  return respuesta
}
