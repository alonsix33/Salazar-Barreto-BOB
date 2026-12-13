import { notFound } from 'next/navigation'
import { zMes } from '@/lib/esquemas'
import { VistaEdificio } from '../vista'

/** Edificio · un mes elegido. Un mes mal escrito o sin publicar es un 404, no un mes vacío. */
export default async function Pagina({ params }: { params: Promise<{ mes: string }> }) {
  const { mes } = await params
  const parseado = zMes.safeParse(mes)
  if (!parseado.success) notFound()
  return <VistaEdificio mes={parseado.data} />
}
