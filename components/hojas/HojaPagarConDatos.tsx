'use client'

import { useQuery } from '@tanstack/react-query'
import { COPYS } from '@/lib/copys'
import type { DptoId, MesId, Pago, ResultadoMes } from '@/lib/calculo/tipos'
import { HojaPagar } from './HojaPagar'
import { Hoja } from './Hoja'

/**
 * La hoja de pagar necesita tres cosas: la cuota, los datos de la cuenta y lo
 * que el departamento trae a favor o le falta. Mientras llegan, lo dice; si no
 * llegan, también. **Nunca enseña un monto que no vino del servidor.**
 */
export function HojaPagarConDatos({ mes, dpto }: { mes: MesId; dpto: DptoId }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['pagar', mes, dpto],
    // Es la hoja del dinero: se renueva cada vez que se abre (enseña lo que
    // tenía mientras tanto). Si no, otro teléfono del mismo departamento
    // seguía ofreciendo transferir después de que alguien ya avisó el pago.
    staleTime: 0,
    queryFn: async (): Promise<{
      resultado: ResultadoMes
      pago: Pago | null
      cuenta: { banco: string; numero: string; cci: string; titular: string }
      balance: number
      _desdeCache?: true
    }> => {
      const [mesR, cuentaR, balanceR] = await Promise.all([
        fetch(`/api/meses/${mes}`),
        fetch('/api/cuenta'),
        fetch(`/api/dptos/${dpto}/balance`),
      ])
      if (!mesR.ok || !cuentaR.ok || !balanceR.ok) throw new Error('No se pudo cargar')
      const [m, c, b] = await Promise.all([mesR.json(), cuentaR.json(), balanceR.json()])
      const datos = { resultado: m.resultado, pago: m.pagos?.[dpto] ?? null, cuenta: c.cuenta, balance: b.balance }
      // Si alguna vino de la copia del service worker, el monto a transferir
      // puede ser viejo: se marca para pedirlo de nuevo en cuanto haya red.
      const desdeCache = [mesR, cuentaR, balanceR].some((r) => r.headers.has('x-sb-desde-cache'))
      return desdeCache ? { ...datos, _desdeCache: true as const } : datos
    },
  })

  if (isLoading || isError || !data?.resultado.valido) {
    return (
      <Hoja titulo={COPYS.pagar.transfiere}>
        <div className="hoja-cuerpo">
          <p className="tipo-cuerpo-medio text-gris" role={isError ? 'alert' : 'status'}>
            {isError || (data && !data.resultado.valido) ? COPYS.pagar.noCargo : COPYS.pagar.cargando}
          </p>
        </div>
      </Hoja>
    )
  }

  return (
    <HojaPagar
      mes={mes}
      dpto={dpto}
      cuota={data.resultado.cuotas[dpto].total}
      balance={data.balance}
      cuenta={data.cuenta}
      pago={data.pago}
    />
  )
}
