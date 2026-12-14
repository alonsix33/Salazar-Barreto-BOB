'use client'

import { COPYS } from '@/lib/copys'
import { CONCEPTO_AGUA, CONCEPTO_LUZ } from '@/lib/calculo/constantes'
import type { PropsPaso } from './Wizard'
import { BotonAvanzar } from './BotonAvanzar'
import { FilaFijo } from './FilaFijo'
import { NuevoFijo } from './NuevoFijo'
import { AvisoBob } from './AvisoBob'
import { BobDice } from '@/components/BobDice'
import { MOMENTOS } from '@/lib/bob/momentos'
import { Fallo } from '@/components/ui/Fallo'
import { CifraGrande } from '@/components/ui/CifraGrande'

/**
 * Paso 4 · Los gastos fijos. `04-cierre-del-mes.md`.
 *
 * Ya están puestos con su monto habitual. Arriba, lo que suman, en la misma
 * tarjeta noche que la cuota del vecino. El **pozo a tierra** aparece sin
 * cifra, con «Escribir monto»: es un gasto real cuya cifra nadie confirmó. **No
 * bloquea el avance**, porque no tenerla no impide cerrar el mes.
 */
export function Paso4Fijos({ borrador, guardar, guardando, errorGuardar, avanzar }: PropsPaso) {
  const fijos = borrador.resultado.gastos.filter(
    (g) => g.concepto !== CONCEPTO_AGUA && g.concepto !== CONCEPTO_LUZ && !g.extra,
  )
  const suman = fijos.reduce((s, g) => s + (g.monto ?? 0), 0)
  const sinCifra = fijos.filter((g) => g.porConfirmar)

  return (
    <div className="cierre-cuerpo">
      <h2 className="tipo-titulo-hoja cierre-titulo">{COPYS.cierre.fijosTitulo}</h2>
      <p className="tipo-cuerpo-chico text-gris cierre-intro">{COPYS.cierre.fijosIntro}</p>

      <section className="tarjeta tarjeta-noche fijos-total">
        <p className="tipo-etiqueta-seccion text-sobre-noche-contexto">{COPYS.cierre.sumanAlMes}</p>
        <CifraGrande valor={suman} tamano="tarjeta" sobreNoche className="fijos-total-cifra" />
        <p className="tipo-cuerpo-medio text-sobre-noche-cuerpo">
          {COPYS.cierre.fijosConMonto(fijos.length - sinCifra.length, fijos.length, sinCifra[0]?.concepto ?? null)}
        </p>
      </section>

      <div className="tarjeta tarjeta-lista fijo-lista">
      {fijos.map((g) => (
        <FilaFijo
          key={g.concepto}
          concepto={g.concepto}
          monto={g.monto}
          anual={!!g.anual}
          porConfirmar={!!g.porConfirmar}
          onMonto={(v) => void guardar('gastos-fijos', { concepto: g.concepto, monto: v })}
          onAnual={(anual) => void guardar('gastos-fijos', { concepto: g.concepto, monto: g.monto, anual })}
          onDesactivar={() => void guardar('gastos-fijos', { concepto: g.concepto, monto: g.monto, activo: false })}
        />
      ))}
      </div>

      <NuevoFijo
        existentes={fijos.map((g) => g.concepto)}
        onGuardar={(n) => void guardar('gastos-fijos', n)}
      />

      {sinCifra.length > 0 && (
        <AvisoBob>
          <BobDice
            momento="cierre-sin-cifra"
            datos={{ concepto: sinCifra[0]!.concepto }}
            mes={borrador.mes}
            dpto={null}
          >
            {MOMENTOS['cierre-sin-cifra'].determinista({ concepto: sinCifra[0]!.concepto })}
          </BobDice>
        </AvisoBob>
      )}
      {errorGuardar && <Fallo>{errorGuardar}</Fallo>}

      <BotonAvanzar onClick={avanzar} cargando={guardando}>
        {COPYS.cierre.confirmarSeguir}
      </BotonAvanzar>
    </div>
  )
}
