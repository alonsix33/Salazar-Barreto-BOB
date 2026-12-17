import { versionDeLosDatos } from '@/lib/datos/version'
import { dptoElegido } from '@/lib/sesion'
import { responder } from '@/lib/servicios/ruta'

/**
 * `GET /api/version` · la huella de los datos del edificio y de los avisos.
 *
 * Pública como las pantallas del vecino: no dice nada que no esté ya a la vista
 * de los siete, solo si cambió algo. Ver `lib/datos/version.ts`.
 */
export async function GET() {
  return responder(async () => ({ version: await versionDeLosDatos(await dptoElegido()) }))
}
