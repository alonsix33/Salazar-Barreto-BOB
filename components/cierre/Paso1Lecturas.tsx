'use client'

import { useState } from 'react'
import { COPYS } from '@/lib/copys'
import { DPTOS } from '@/lib/calculo/constantes'
import { fmt, fmt3 } from '@/lib/calculo/redondeo'
import { revisarLecturas } from '@/lib/calculo/correccion'
import type { PropuestaLectura } from '@/lib/calculo/correccion'
import { round2 } from '@/lib/calculo/redondeo'
import type { DptoId } from '@/lib/calculo/tipos'
import { useNumpad } from '@/components/Numpad'
import type { PropsPaso } from './Wizard'
import { BotonAvanzar } from './BotonAvanzar'
import { AvisoBob } from './AvisoBob'
import { BobDice } from '@/components/BobDice'
import { MOMENTOS } from '@/lib/bob/momentos'
import { PropuestaCorreccion } from './PropuestaCorreccion'
import { Fallo } from '@/components/ui/Fallo'
import { CifraFila } from '@/components/ui/CifraFila'

/**
 * Paso 1 · Las lecturas. **El paso más delicado.** `04-cierre-del-mes.md`.
 *
 * Siete medidores, siete números de tres decimales. Al lado, la del mes pasado.
 * El consumo se calcula al vuelo; si supera el doble del promedio se pinta en
 * ámbar y avisa, **pero no bloquea**: el que decide es el administrador.
 *
 * La corrección de tecleo **nunca corrige sola**: propone con dos botones, y solo
 * si existe exactamente una candidata válida. Con dos o más se calla, porque
 * proponer la equivocada es peor que no proponer (`01` §8).
 */
/** Los siete ids, en el orden del edificio. `revisarLecturas` los pide así. */
const IDS = DPTOS.map((d) => d.id)

export function Paso1Lecturas({ borrador, guardar, guardando, errorGuardar, avanzar }: PropsPaso) {
  const { abrir } = useNumpad()
  const [propuesta, setPropuesta] = useState<PropuestaLectura | null>(null)

  const anteriores = borrador.lecturasAnteriores
  /**
   * Las lecturas guardadas de este mes, leídas directamente del borrador.
   *
   * No se derivan del `ResultadoMes`: al empezar el cierre no hay recibo, el mes
   * sale inválido por eso, y `dptosSinLectura` viene vacío aunque no haya ni una
   * lectura. Con esa vía el contador abría en "7 / 7" sobre un mes en blanco.
   */
  const escritas = borrador.lecturas
  const hechas = DPTOS.filter((d) => escritas[d.id] !== undefined).length

  /**
   * `yaEscritas` viaja a mano de una lectura a la siguiente: al encadenar siete
   * teclados seguidos el borrador todavía no volvió del servidor, y leer
   * `escritas` ahí devolvería el estado de antes de empezar.
   */
  const escribir = (dpto: DptoId, yaEscritas: Partial<Record<DptoId, number>> = escritas) => {
    const anterior = anteriores[dpto]
    const eraNueva = yaEscritas[dpto] === undefined
    abrir({
      etiqueta:
        anterior === undefined
          ? `Lectura del ${dpto}`
          : `Lectura del ${dpto} · ${COPYS.cierre.anterior(fmt3(anterior))}`,
      valorInicial: yaEscritas[dpto] ?? null,
      decimales: true,
      maxDecimales: 3,
      sufijo: null,
      // El consumo en vivo, junto a su promedio: el error de tecleo se ve
      // antes de guardar, no en la revisión.
      ayuda:
        anterior === undefined
          ? undefined
          : (v) => {
              const prom = borrador.promedios[dpto]
              return COPYS.cierre.ayudaConsumo(fmt(round2(v - anterior)), prom ? fmt(prom) : null)
            },
      // Dice qué viene después, pero solo cuando de verdad va a encadenar:
      // una lectura nueva, que no retrocede, y con otra pendiente.
      textoGuardar: (v) => {
        const siguiente = IDS.find((id) => id !== dpto && yaEscritas[id] === undefined)
        const encadena = eraNueva && siguiente && !(anterior !== undefined && v < anterior)
        return encadena ? COPYS.cierre.guardarYSeguir(siguiente) : 'Guardar'
      },
      onOk: (valor) => {
        /**
         * **Primero se guarda lo tecleado, y después se pregunta.**
         *
         * El orden importa. Al revés —proponer y esperar a que el administrador
         * elija— la lectura recién escrita se quedaba solo en la memoria del
         * navegador: cerrar la hoja o recargar en ese momento la perdía, en un
         * paso cuya promesa es «se guarda solo en cada uno». Guardar lo que el
         * administrador escribió no es corregir por él: es hacerle caso. La
         * propuesta es una oferta encima, y decir que no ya no tiene que
         * escribir nada.
         */
        void guardar('lecturas', { lecturas: { [dpto]: valor } })

        /**
         * ¿Parece un error de tecleo con una única corrección posible? La regla de
         * §8 compara contra los m³ de SEDAPAL y contra los otros seis medidores,
         * así que solo se puede evaluar con el recibo escrito y las siete lecturas
         * puestas. En el orden del cierre eso pasa **después** de este paso: aquí
         * la propuesta solo sale al reeditar una lectura al volver. Quien la
         * dispara en el recorrido normal es el paso 2.
         */
        const conEsta = { ...yaEscritas, [dpto]: valor }
        const candidata = revisarLecturas(
          conEsta,
          anteriores,
          borrador.promedios,
          borrador.resultado.rec.aguaM3,
          IDS,
        )
        if (candidata && candidata.dpto === dpto) {
          setPropuesta(candidata)
          return
        }

        /**
         * **Al guardar una lectura nueva, se abre sola la siguiente que falta.**
         *
         * Son siete medidores leídos de corrido, con el papel en la otra mano.
         * Antes cada uno pedía tres toques —abrir la fila, teclear, guardar— y
         * el primero no aportaba nada: después del 101 siempre viene el 201.
         *
         * Solo encadena cuando la lectura era nueva. Quien vuelve a corregir una
         * que ya estaba quiere arreglar esa y nada más. Y si la lectura quedó por
         * debajo de la del mes pasado tampoco: ahí lo que toca es mirarla.
         */
        if (!eraNueva) return
        if (anterior !== undefined && valor < anterior) return
        const siguiente = IDS.find((id) => conEsta[id] === undefined)
        if (siguiente) escribir(siguiente, conEsta)
      },
    })
  }

  const aceptarPropuesta = () => {
    if (!propuesta) return
    void guardar('lecturas', { lecturas: { [propuesta.dpto]: propuesta.valor } })
    setPropuesta(null)
  }

  const mantenerTecleado = () => {
    // Lo tecleado ya está guardado desde antes de preguntar: decir que no es
    // cerrar la pregunta, no escribir nada.
    setPropuesta(null)
  }

  const bloqueo =
    hechas === 7 ? null : hechas === 6 ? COPYS.cierre.faltaUna : COPYS.cierre.faltanVarias(7 - hechas)

  /** La que toca ahora: la primera sin escribir. Se resalta en la lista. */
  const ahora = IDS.find((id) => escritas[id] === undefined) ?? null

  return (
    <div className="cierre-cuerpo">
      <h2 className="tipo-titulo-hoja cierre-titulo">{COPYS.cierre.lecturasTitulo}</h2>
      <p className="tipo-cuerpo-chico text-gris cierre-intro">{COPYS.cierre.lecturasIntro}</p>

      {propuesta && (
        <PropuestaCorreccion
          propuesta={propuesta}
          aceptar={aceptarPropuesta}
          mantener={mantenerTecleado}
          ocupado={guardando}
        />
      )}

      <section className="tarjeta lecturas-tarjeta">
        <div className="lecturas-resumen">
          <span className="tipo-cuerpo-lista">{COPYS.cierre.contador(hechas)}</span>
          <span className="tipo-contexto text-gris">{COPYS.cierre.faltanLecturas(7 - hechas)}</span>
        </div>
        <span className="siete siete-delgada" aria-hidden="true">
          {IDS.map((id, i) => (
            <span
              key={id}
              className={`siete-barra ${i < hechas ? 'bg-verde' : 'bg-neutro-barra'}`}
              style={{ ['--i' as string]: i }}
            />
          ))}
        </span>
        <ul className="lista lecturas-lista">
          {DPTOS.map((d) => {
            const anterior = anteriores[d.id]
            const escrita = escritas[d.id] ?? null
            const consumo = escrita !== null && anterior !== undefined ? round2(escrita - anterior) : null
            const promedio = borrador.promedios[d.id] ?? 0
            const alto = consumo !== null && promedio > 0 && consumo > promedio * 2
            const retrocede = consumo !== null && consumo < 0
            const esAhora = d.id === ahora
            return (
              <li key={d.id}>
                <button
                  type="button"
                  onClick={() => escribir(d.id)}
                  className={`fila lectura-fila ${esAhora ? 'lectura-ahora' : ''}`}
                >
                  <span
                    className={`num-dpto ${
                      retrocede ? 'num-dpto-parte' : escrita !== null ? 'num-dpto-hecho' : esAhora ? 'num-dpto-ahora' : ''
                    }`}
                  >
                    {d.id}
                  </span>
                  <span className="fila-texto">
                    <span className="tipo-cuerpo-lista truncate">{d.nombre}</span>
                    <span className="tipo-contexto text-gris fila-detalle">
                      {anterior === undefined ? '—' : COPYS.cierre.mesPasado(fmt3(anterior))}
                    </span>
                  </span>
                  <span className="lectura-valor">
                    {escrita === null ? (
                      <span className={`tipo-cuerpo-enlace ${esAhora ? 'text-terra-texto' : 'text-apagado'}`}>
                        {esAhora ? COPYS.cierre.escribirLectura : '—'}
                      </span>
                    ) : (
                      <>
                        <CifraFila valor={escrita} decimales={3} />
                        {consumo !== null && (
                          <span className={`tipo-mono-etiqueta lectura-consumo ${alto || retrocede ? 'text-ambar' : 'text-agua'}`}>
                            {retrocede ? COPYS.cierre.lecturaRetrocede : COPYS.cierre.consumo(fmt(consumo))}
                          </span>
                        )}
                      </>
                    )}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </section>

      {/* Una lectura por debajo de la del mes pasado se dice **aquí**, cuando se
          escribe. Antes el paso la dejaba pasar en silencio y el aviso llegaba
          cinco pasos después, en la revisión, con el mes ya bloqueado. */}
      {DPTOS.filter((d) => {
        const anterior = anteriores[d.id]
        const escrita = escritas[d.id]
        return escrita !== undefined && anterior !== undefined && escrita < anterior
      }).map((d) => (
        <div key={d.id} className="atencion" role="status">
          <p className="tipo-cuerpo-menor">{COPYS.cierre.lecturaRetrocedeAviso(d.id, fmt3(anteriores[d.id] ?? 0))}</p>
        </div>
      ))}

      {DPTOS.filter((d) => {
        const anterior = anteriores[d.id]
        const escrita = escritas[d.id] ?? null
        const consumo = escrita !== null && anterior !== undefined ? round2(escrita - anterior) : null
        const promedio = borrador.promedios[d.id] ?? 0
        return consumo !== null && promedio > 0 && consumo > promedio * 2
      }).map((d) => (
        <AvisoBob key={d.id}>
          <BobDice momento="cierre-consumo-alto" datos={{ dpto: d.id }} mes={borrador.mes} dpto={null}>
            {MOMENTOS['cierre-consumo-alto'].determinista({ dpto: d.id })}
          </BobDice>
        </AvisoBob>
      ))}

      {errorGuardar && <Fallo>{errorGuardar}</Fallo>}

      <BotonAvanzar onClick={avanzar} bloqueadoPor={bloqueo} cargando={guardando}>
        Continuar
      </BotonAvanzar>
    </div>
  )
}
