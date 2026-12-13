import { DPTOS } from '@/lib/calculo/constantes'
import { mesAnterior } from '@/lib/calculo/mes'
import { saldoAl } from '@/lib/calculo/saldo'
import { nadaPendiente } from '@/lib/estados'
import type { MesId } from '@/lib/calculo/tipos'
import { almanaque } from './almanaque'
import { listaDeMeses, serieDelSaldo } from './meses'

/**
 * Lo que necesita la pestaña Edificio, leído de la misma foto que el resto.
 *
 * Aquí no se calcula nada: se junta. El total, las cuotas y el saldo salen del
 * motor y de `serieDelSaldo`, que son las únicas copias de esas cuentas.
 */
export async function datosDelMes(mes: MesId) {
  const [foto, lista, serie] = await Promise.all([almanaque(), listaDeMeses(), serieDelSaldo()])
  if (!foto.mesesPublicados.includes(mes)) return null
  const previo = mesAnterior(mes)
  // Solo se compara con el mes de calendario anterior, y solo si está publicado.
  const hayPrevio = foto.mesesPublicados.includes(previo)
  const anterior = hayPrevio ? foto.resultadoDe(previo) : null
  return {
    resultado: foto.resultadoDe(mes),
    pagos: foto.pagosDe(mes),
    anterior: anterior?.valido ? anterior : null,
    mesAnterior: anterior?.valido ? previo : null,
    meses: lista.filter((m) => m.publicado),
    saldo: saldoAl(serie, mes),
    serieSaldo: serie.filter((f) => f.mes <= mes),
  }
}

/** Cada mes publicado con su costo, su agua y cuántos ya no deben nada. */
export async function mesesDelEdificio() {
  const foto = await almanaque()
  return foto.mesesPublicados.map((mes) => {
    const r = foto.resultadoDe(mes)
    const pagos = foto.pagosDe(mes)
    return {
      mes,
      total: r.valido ? r.totalMes : null,
      m3: r.valido ? r.rec.aguaM3 : null,
      alDia: r.valido ? DPTOS.filter((d) => nadaPendiente(pagos[d.id], r.cuotas[d.id].total)).length : 0,
    }
  })
}
