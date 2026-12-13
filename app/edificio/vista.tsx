import { notFound } from 'next/navigation'
import { dptoElegido } from '@/lib/sesion'
import { datosDelMes } from '@/lib/datos/edificio'
import { Edificio } from '@/components/pantallas/Edificio'
import { Onboarding } from '@/components/pantallas/Onboarding'
import { SinDatos } from '@/components/pantallas/SinDatos'
import type { MesId } from '@/lib/calculo/tipos'

/**
 * La pestaña Edificio para un mes. La comparten `/edificio` (el último
 * publicado) y `/edificio/[mes]` (uno elegido): son la misma pantalla.
 */
export async function VistaEdificio({ mes }: { mes: MesId }) {
  const dpto = await dptoElegido()
  if (!dpto) return <Onboarding />
  const datos = await datosDelMes(mes)
  if (!datos) notFound()
  if (!datos.resultado.valido) return <SinDatos motivo={datos.resultado.motivoInvalido} />
  return <Edificio dpto={dpto} mes={mes} {...datos} />
}
