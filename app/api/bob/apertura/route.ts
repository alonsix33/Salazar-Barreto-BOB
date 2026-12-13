import { aperturaDeBob } from '@/lib/bob/apertura'
import { zDpto, zMes } from '@/lib/esquemas/comunes'
import { responder, validarParametro } from '@/lib/servicios/ruta'

/**
 * `GET /api/bob/apertura?mes=AAAA-MM&dpto=101` · lo que Bob dice al abrirse.
 *
 * Solo lee y no llama al modelo. Devuelve `{ apertura: null }` cuando no hay
 * nada cierto que decir, y la hoja enseña entonces su invitación de siempre.
 */
export async function GET(peticion: Request) {
  return responder(async () => {
    const url = new URL(peticion.url)
    const mes = validarParametro(url.searchParams.get('mes') ?? '', zMes, 'mes')
    const dpto = validarParametro(url.searchParams.get('dpto') ?? '', zDpto, 'departamento')
    return { apertura: await aperturaDeBob({ mes, dpto, esAdmin: false }) }
  })
}
