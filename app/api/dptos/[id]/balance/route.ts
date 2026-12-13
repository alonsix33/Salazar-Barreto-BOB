import { balanceDelDpto } from '@/lib/datos/meses'
import { zDpto } from '@/lib/esquemas'
import { responder, validarParametro } from '@/lib/servicios/ruta'

/**
 * `GET /api/dptos/[id]/balance` · lo que un departamento trae a favor (positivo)
 * o le falta poner (negativo), contando todos los meses publicados.
 *
 * Lo pide la hoja de pagar para decir el monto exacto a transferir, que no
 * siempre es la cuota del mes.
 */
export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  return responder(async () => {
    const { id } = await ctx.params
    return { balance: await balanceDelDpto(validarParametro(id, zDpto, 'departamento')) }
  })
}
