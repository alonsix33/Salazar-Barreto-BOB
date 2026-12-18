import { resultadoDeMes } from '@/lib/datos/mes'
import { pagosDe } from '@/lib/datos/mes'
import { prisma } from '@/lib/datos/prisma'
import { almanaque } from '@/lib/datos/almanaque'
import { zMes } from '@/lib/esquemas'
import { responder, validarParametro } from '@/lib/servicios/ruta'
import type { MesId } from '@/lib/calculo/tipos'

/**
 * `GET /api/meses/[mes]` · el `ResultadoMes` calculado, con sus pagos.
 *
 * Lleva también `version`, la del bloqueo optimista: la hoja de corregir la
 * necesita para mandarla de vuelta, y sin ella dos correcciones simultáneas del
 * mismo mes salían las dos bien y los dos avisos citaban el mismo «pasó de S/ …».
 * Es un entero sin significado fuera de aquí; no expone nada.
 */
export async function GET(_: Request, ctx: { params: Promise<{ mes: string }> }) {
  return responder(async () => {
    const { mes } = await ctx.params
    const mesId = validarParametro(mes, zMes, 'mes') as MesId
    /**
     * Un mes publicado sale entero de la foto del edificio, en caché: es lo que
     * piden las hojas del vecino (la constancia, los gastos, el reparto), y la
     * consulta propia del cierre costaba ~500 ms en cada apertura.
     *
     * Un mes **sin publicar** —el que se está cerrando— sigue leyendo su cierre
     * directo de la base: su versión es la que el asistente manda de vuelta al
     * guardar, y tiene que ser la de ahora mismo, no la de la última foto.
     */
    const foto = await almanaque()
    if (foto.mesesPublicados.includes(mesId)) {
      const cierre = foto.cierreDe(mesId)
      return {
        resultado: foto.resultadoDe(mesId),
        pagos: foto.pagosDe(mesId),
        version: cierre?.version ?? 0,
        publicadoEn: cierre?.publicadoEn ?? null,
      }
    }
    const [resultado, pagos, cierre] = await Promise.all([
      resultadoDeMes(mesId),
      pagosDe(mesId),
      prisma.cierre.findUnique({ where: { mes: mesId }, select: { version: true, publicadoEn: true } }),
    ])
    return {
      resultado,
      pagos,
      version: cierre?.version ?? 0,
      publicadoEn: cierre?.publicadoEn ? cierre.publicadoEn.toISOString().slice(0, 10) : null,
    }
  })
}
