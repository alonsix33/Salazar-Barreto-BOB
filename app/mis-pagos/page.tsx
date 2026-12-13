import { dptoElegido } from '@/lib/sesion'
import { balanceDelDpto } from '@/lib/datos/meses'
import { almanaque } from '@/lib/datos/almanaque'
import { historialDeDpto } from '@/lib/datos/historial'
import { mesAnterior as elAnterior } from '@/lib/calculo/mes'
import { queCambio } from '@/lib/calculo/cambio'
import { describirCambio } from '@/lib/cambio'
import { MisPagos } from '@/components/pantallas/MisPagos'
import { Onboarding } from '@/components/pantallas/Onboarding'
import { SinDatos } from '@/components/pantallas/SinDatos'

/** Mis pagos · la historia del departamento elegido. */
export default async function Pagina() {
  const dpto = await dptoElegido()
  if (!dpto) return <Onboarding />

  const foto = await almanaque()
  const mes = foto.mesesPublicados[foto.mesesPublicados.length - 1]
  if (!mes) return <SinDatos />
  const resultado = foto.resultadoDe(mes)
  if (!resultado.valido) return <SinDatos motivo={resultado.motivoInvalido} />

  const [historial, balance] = await Promise.all([historialDeDpto(dpto), balanceDelDpto(dpto)])
  const previo = elAnterior(mes)
  const hayPrevio = foto.mesesPublicados.includes(previo)

  return (
    <MisPagos
      dpto={dpto}
      mes={mes}
      resultado={resultado}
      pagos={foto.pagosDe(mes)}
      historial={historial}
      balance={balance}
      cambio={hayPrevio ? describirCambio(queCambio(foto.resultadoDe(previo), resultado, dpto)) : null}
      mesAnterior={hayPrevio ? previo : null}
    />
  )
}
