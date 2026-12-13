import { dptoElegido } from '@/lib/sesion'
import { mesesPublicados } from '@/lib/datos/meses'
import { Onboarding } from '@/components/pantallas/Onboarding'
import { SinDatos } from '@/components/pantallas/SinDatos'
import { VistaEdificio } from './vista'

/** Edificio · el último mes publicado. */
export default async function Pagina() {
  if (!(await dptoElegido())) return <Onboarding />
  const publicados = await mesesPublicados()
  const mes = publicados[publicados.length - 1]
  if (!mes) return <SinDatos />
  return <VistaEdificio mes={mes} />
}
