import { dptoElegido } from '@/lib/sesion'
import { balanceDelDpto, serieDelSaldo } from '@/lib/datos/meses'
import { almanaque } from '@/lib/datos/almanaque'
import { sinLeer } from '@/lib/datos/avisos'
import { saldoAl } from '@/lib/calculo/saldo'
import { mesAnterior as elAnterior } from '@/lib/calculo/mes'
import { queCambio } from '@/lib/calculo/cambio'
import { describirCambio } from '@/lib/cambio'
import { Onboarding } from '@/components/pantallas/Onboarding'
import { Inicio } from '@/components/pantallas/Inicio'
import { SinDatos } from '@/components/pantallas/SinDatos'

/**
 * P1 · Inicio. Server Component: **lee la base directamente** en vez de
 * autollamarse por HTTP.
 *
 * El dpto sale de la cookie, que no es un secreto: es lo que hace que no haya
 * que elegirlo cada vez. Sin dpto se muestra el onboarding, sin redirigir.
 */
export default async function Pagina() {
  const dpto = await dptoElegido()
  if (!dpto) return <Onboarding />

  const foto = await almanaque()
  const mes = foto.mesesPublicados[foto.mesesPublicados.length - 1]
  if (!mes) return <SinDatos />

  const resultado = foto.resultadoDe(mes)
  if (!resultado.valido) return <SinDatos motivo={resultado.motivoInvalido} />

  const [serie, noLeidos, balance] = await Promise.all([serieDelSaldo(), sinLeer(dpto), balanceDelDpto(dpto)])

  // Solo se compara contra el mes de calendario anterior, y solo si está
  // publicado: contra uno de hace tres meses la frase «frente a…» engaña.
  const previo = elAnterior(mes)
  const hayPrevio = foto.mesesPublicados.includes(previo)
  const cambio = hayPrevio ? describirCambio(queCambio(foto.resultadoDe(previo), resultado, dpto)) : null

  const agua = foto.mesesPublicados
    .map((m) => ({ mes: m, r: foto.resultadoDe(m) }))
    .filter((x) => x.r.valido)
    .map((x) => ({ mes: x.mes, m3: x.r.cuotas[dpto].m3 }))

  return (
    <Inicio
      dpto={dpto}
      mes={mes}
      resultado={resultado}
      pagos={foto.pagosDe(mes)}
      saldo={saldoAl(serie, mes)}
      balance={balance}
      cambio={cambio}
      mesAnterior={hayPrevio ? previo : null}
      agua={agua}
      publicadoEn={foto.cierreDe(mes)?.publicadoEn ?? null}
      sinLeer={noLeidos}
    />
  )
}
