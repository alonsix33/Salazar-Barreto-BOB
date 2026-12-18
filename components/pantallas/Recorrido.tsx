'use client'

import { useState } from 'react'
import { COPYS } from '@/lib/copys'
import { fmt } from '@/lib/calculo/redondeo'
import { terminarRecorrido } from '@/app/acciones'
import { useAvisosPush } from '@/components/ActivarAvisos'
import { CifraGrande } from '@/components/ui/CifraGrande'
import { BarrasMini } from '@/components/graficos/BarrasMini'

/**
 * El recorrido de bienvenida: tres pantallas, una idea cada una, y siempre se
 * puede saltar. Sale una sola vez, después de elegir departamento.
 *
 * Cada paso enseña **un pedazo real de la app con los datos de quien entra**
 * —su cuota, los gastos de su edificio, su historia—, no un dibujo: lo que ve
 * aquí es exactamente lo que va a encontrar al terminar.
 *
 * Al final, si este teléfono puede recibir avisos y todavía no los tiene, se
 * pregunta. Se explica para qué antes de que el sistema pida el permiso:
 * pedirlo en frío es la forma más segura de que digan que no.
 */
export interface DatosRecorrido {
  cuota: number
  /** Lo que toca transferir si es distinto de la cuota; `null` si es lo mismo o no hay nada pendiente. */
  toca: number | null
  pendiente: boolean
  gastos: readonly { concepto: string; monto: number }[]
  cambio: { etiqueta: string; titular: string; motivo: string } | null
  cuotas: readonly { id: string; valor: number | null }[]
  mesActual: string
}

export function Recorrido({ datos }: { datos: DatosRecorrido }) {
  const T = COPYS.recorrido
  const [paso, setPaso] = useState(0)
  const { estado, activar } = useAvisosPush()
  const preguntarAvisos = estado === 'desactivado' || estado === 'activando'
  const mayor = datos.gastos[0]?.monto ?? 1

  if (paso === 3) {
    return (
      <div className="pantalla scroll-limpio">
        <div className="recorrido">
          <div className="recorrido-cuerpo paso-entra">
            <span className="icono-suave bg-terra-suave text-terra-oscuro recorrido-icono" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
                <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.7 21a2 2 0 0 1-3.4 0" />
              </svg>
            </span>
            <h1 className="tipo-titulo-grande">{T.avisosTitulo}</h1>
            <p className="tipo-cuerpo text-gris recorrido-texto">{T.avisosTexto}</p>
            <ol className="tarjeta tarjeta-lista lista recorrido-muestra">
              {T.avisos.map((a, i) => (
                <li key={a} className="fila recorrido-aviso">
                  <span className="recorrido-numero" aria-hidden="true">
                    {i + 1}
                  </span>
                  <span className="tipo-cuerpo">{a}</span>
                </li>
              ))}
            </ol>
          </div>
          <form action={terminarRecorrido} className="recorrido-pie">
            <button
              type="submit"
              className="boton boton-noche"
              aria-disabled={estado === 'activando'}
              onClick={() => void activar()}
            >
              {T.siAvisame}
            </button>
            <button type="submit" className="boton-texto">
              {T.ahoraNo}
            </button>
          </form>
        </div>
      </div>
    )
  }

  const actual = T.pasos[paso]!
  const ultimo = paso === T.pasos.length - 1

  return (
    <div className="pantalla scroll-limpio">
      <div className="recorrido">
        {/* «Saltar» se salta las tres láminas, **no la pregunta de los avisos**:
            antes quien saltaba nunca se enteraba de que existían. La pregunta
            es una sola pantalla y tiene su propio «Ahora no». */}
        {preguntarAvisos ? (
          <div className="recorrido-saltar">
            <button type="button" className="boton-texto recorrido-saltar-boton" onClick={() => setPaso(3)}>
              {T.saltar}
            </button>
          </div>
        ) : (
          <form action={terminarRecorrido} className="recorrido-saltar">
            <button type="submit" className="boton-texto recorrido-saltar-boton">
              {T.saltar}
            </button>
          </form>
        )}

        {/* La clave hace que React monte el paso de nuevo y la entrada se repita. */}
        <div className="recorrido-cuerpo paso-entra" key={paso}>
          <h1 className="tipo-frase-media">{actual.titulo}</h1>
          <p className="tipo-cuerpo text-gris recorrido-texto">{actual.texto}</p>

          {paso === 0 && (
            <div className="tarjeta recorrido-muestra recorrido-ladeada" aria-hidden="true">
              <div className="cuota-cabecera">
                <span className="tipo-etiqueta-seccion text-gris">{COPYS.cuota.deEsteMes}</span>
                {datos.pendiente && (
                  <span className="pildora bg-ambar-suave text-terra-texto">{COPYS.estados['sin-registrar']}</span>
                )}
              </div>
              <CifraGrande valor={datos.cuota} tamano="secundaria" className="recorrido-cifra" />
              {datos.toca !== null && <p className="tipo-cuerpo-medio text-gris">{T.teToca(fmt(datos.toca))}</p>}
            </div>
          )}

          {paso === 1 && (
            <div className="tarjeta recorrido-muestra recorrido-ladeada-inversa" aria-hidden="true">
              <p className="tipo-etiqueta-seccion text-gris recorrido-etiqueta">{COPYS.edificio.enQueSeGasto}</p>
              {datos.gastos.map((g) => (
                <div key={g.concepto} className="gasto">
                  <span className="gasto-fila">
                    <span className="tipo-cuerpo min-w-0 truncate">{g.concepto}</span>
                    <span className="tipo-monto-fila shrink-0">S/&nbsp;{fmt(g.monto)}</span>
                  </span>
                  <span className="gasto-pista">
                    <span className="gasto-barra" style={{ ['--ancho-gasto' as string]: `${(g.monto / mayor) * 100}%` }} />
                  </span>
                </div>
              ))}
            </div>
          )}

          {paso === 2 && (
            <div className="tarjeta recorrido-muestra recorrido-ladeada" aria-hidden="true">
              {datos.cambio && (
                <>
                  <p className="tipo-etiqueta-seccion text-gris">{datos.cambio.etiqueta}</p>
                  <p className="tipo-titular cambio-titular">{datos.cambio.titular}</p>
                  <p className="tipo-cuerpo-medio text-gris recorrido-etiqueta">{datos.cambio.motivo}</p>
                </>
              )}
              <BarrasMini
            prefijo="S/ "
                barras={datos.cuotas.map((c) => ({ id: c.id, valor: c.valor }))}
                actual={datos.mesActual}
                titulo={COPYS.misPagos.graficoCuota}
              />
            </div>
          )}
        </div>

        <div className="recorrido-pie">
          <div className="recorrido-puntos" role="img" aria-label={T.paso(paso + 1)}>
            {T.pasos.map((p, i) => (
              <span key={p.titulo} className={`recorrido-punto ${i === paso ? 'recorrido-punto-activo' : ''}`} />
            ))}
          </div>
          {ultimo && !preguntarAvisos ? (
            <form action={terminarRecorrido}>
              <button type="submit" className="boton boton-noche">
                {T.empezar}
              </button>
            </form>
          ) : (
            <button type="button" className="boton boton-noche" onClick={() => setPaso(paso + 1)}>
              {ultimo ? T.empezar : T.siguiente}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
