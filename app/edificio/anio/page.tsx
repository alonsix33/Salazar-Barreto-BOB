import { dptoElegido } from '@/lib/sesion'
import { mesesDelEdificio } from '@/lib/datos/edificio'
import { EdificioAnio } from '@/components/pantallas/EdificioAnio'
import { Onboarding } from '@/components/pantallas/Onboarding'
import { SinDatos } from '@/components/pantallas/SinDatos'

/** Edificio · todo el año: el del último mes publicado. */
export default async function Pagina() {
  const dpto = await dptoElegido()
  if (!dpto) return <Onboarding />
  const todos = await mesesDelEdificio()
  const ultimo = todos[todos.length - 1]
  if (!ultimo) return <SinDatos />
  const anio = ultimo.mes.slice(0, 4)
  return <EdificioAnio dpto={dpto} anio={anio} meses={todos.filter((m) => m.mes.startsWith(`${anio}-`))} todos={todos} />
}
