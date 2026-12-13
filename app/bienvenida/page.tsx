import { redirect } from 'next/navigation'
import { dptoElegido } from '@/lib/sesion'
import { balanceDelDpto } from '@/lib/datos/meses'
import { almanaque } from '@/lib/datos/almanaque'
import { historialDeDpto, vistaAnual } from '@/lib/datos/historial'
import { mesAnterior, nombreMes } from '@/lib/calculo/mes'
import { queCambio } from '@/lib/calculo/cambio'
import { describirCambio } from '@/lib/cambio'
import { estadoCuota, faltaDelMes } from '@/lib/estados'
import { porTransferir } from '@/lib/pago'
import { COPYS } from '@/lib/copys'
import { Recorrido } from '@/components/pantallas/Recorrido'

/**
 * El recorrido de bienvenida. Se llega aquí una sola vez, después de elegir
 * departamento. Sin departamento, o sin ningún mes publicado que enseñar, no
 * hay recorrido: se va a Inicio, que ya sabe decir qué falta.
 */
export default async function Pagina() {
  const dpto = await dptoElegido()
  if (!dpto) redirect('/')
  const foto = await almanaque()
  const mes = foto.mesesPublicados[foto.mesesPublicados.length - 1]
  const resultado = mes ? foto.resultadoDe(mes) : null
  if (!mes || !resultado?.valido) redirect('/')

  const [balance, historial] = await Promise.all([balanceDelDpto(dpto), historialDeDpto(dpto)])
  const mia = resultado.cuotas[dpto]
  const pago = foto.pagosDe(mes)[dpto] ?? null
  const estado = estadoCuota(pago, mia.total)
  const toca = porTransferir(balance, mia.total, estado, faltaDelMes(pago, mia.total))
  const previo = mesAnterior(mes)
  const cambio = foto.mesesPublicados.includes(previo)
    ? describirCambio(queCambio(foto.resultadoDe(previo), resultado, dpto))
    : null

  return (
    <Recorrido
      datos={{
        cuota: mia.total,
        toca: toca && toca.monto > 0 && Math.abs(toca.monto - mia.total) >= 0.005 ? toca.monto : null,
        pendiente: estado === 'sin-registrar',
        gastos: resultado.gastos
          .filter((g): g is typeof g & { monto: number } => !!g.monto)
          .sort((a, b) => b.monto - a.monto)
          .slice(0, 3)
          .map((g) => ({ concepto: g.concepto, monto: g.monto })),
        cambio: cambio
          ? { etiqueta: COPYS.enCorto.frenteA(nombreMes(previo)), titular: cambio.corto, motivo: cambio.motivo }
          : null,
        cuotas: vistaAnual(historial.filas, Number(mes.slice(0, 4))).slots.map((f, i) => ({
          id: f?.mes ?? `vacio-${i}`,
          valor: f?.cuota ?? null,
        })),
        mesActual: mes,
      }}
    />
  )
}
