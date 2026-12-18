'use client'

import { COPYS } from '@/lib/copys'
import { DPTOS } from '@/lib/calculo/constantes'
import { fmt } from '@/lib/calculo/redondeo'
import type { PropsPaso } from './Wizard'
import { BotonAvanzar } from './BotonAvanzar'
import { CifraGrande } from '@/components/ui/CifraGrande'
import { CifraFila } from '@/components/ui/CifraFila'

/**
 * Paso 6 · La revisión. **El paso que impide publicar algo mal.**
 * `04-cierre-del-mes.md`.
 *
 * No pide datos: los enseña ya calculados. Y distingue dos cosas que se parecen
 * y no son lo mismo:
 *
 *  - **El cuadre**, que si falla **bloquea la publicación**. Es la última red de
 *    seguridad.
 *  - **Los avisos de atención** —exceso de m³, área común anormal, una lectura
 *    rara—, que **no bloquean**: se muestran y el administrador decide.
 */
/**
 * El botón que bloquea dice **qué** falta, no siempre «las lecturas».
 *
 * `04` principio 5: «El botón de avanzar dice qué falta». La versión anterior
 * ponía «Revisa las lecturas» fijo, así que cuando lo que faltaba era el recibo
 * —el caso más común al entrar al paso 6 por primera vez— el bloque decía
 * «Todavía no se registró el recibo» y el botón mandaba a las lecturas.
 */
function botonSegunFalta(motivo: string | null): string {
  const paso = pasoQueArregla(motivo)
  if (paso === 1) return COPYS.cierre.revisaLecturas
  if (paso === 2) return COPYS.cierre.revisaFactura
  return COPYS.cierre.completaLoQueFalta
}

/**
 * A qué paso hay que volver para arreglar lo que bloquea, o `null` si el motivo
 * no señala uno. Las lecturas van primero: «el medidor del 101 marca menos…»
 * también arrastra m³ y agua negativos, y la causa es la lectura.
 */
function pasoQueArregla(motivo: string | null): 1 | 2 | null {
  const m = (motivo ?? '').toLowerCase()
  if (m.includes('lectura') || m.includes('medidor')) return 1
  if (m.includes('recibo') || m.includes('m³') || m.includes('factura')) return 2
  return null
}

function IrAArreglar({ motivo, irA }: { motivo: string | null; irA: (paso: number) => void }) {
  const paso = pasoQueArregla(motivo)
  if (paso === null) return null
  return (
    <button type="button" onClick={() => irA(paso)} className="boton boton-noche revision-arreglar">
      {paso === 1 ? COPYS.cierre.irALecturas : COPYS.cierre.irAlRecibo}
    </button>
  )
}

export function Paso6Revision({ borrador, guardando, avanzar, irA, nombreMes }: PropsPaso) {
  const c = borrador.resultado

  if (!c.valido) {
    return (
      <div className="cierre-cuerpo">
        <h2 className="tipo-titulo-hoja cierre-titulo">{COPYS.cierre.revisionTitulo(nombreMes)}</h2>
        <section className="tarjeta revision-bloqueo" role="status">
          <p className="tipo-etiqueta-seccion text-terra-texto">{COPYS.cierre.faltaUnDato}</p>
          <p className="tipo-titulo-seccion revision-bloqueo-titulo">{c.motivoInvalido}</p>
          <IrAArreglar motivo={c.motivoInvalido} irA={irA} />
        </section>
        {pasoQueArregla(c.motivoInvalido) === null && (
          <BotonAvanzar onClick={avanzar} bloqueadoPor={botonSegunFalta(c.motivoInvalido)}>
            Continuar
          </BotonAvanzar>
        )}
      </div>
    )
  }

  const exceso = c.ajustado ? Math.round((c.sumaMedida - c.rec.aguaM3) * 100) / 100 : 0
  const pctExceso = c.rec.aguaM3 > 0 ? ((exceso / c.rec.aguaM3) * 100).toFixed(1) : '0'
  const pctComun = c.rec.aguaM3 > 0 ? ((c.comunReal / c.rec.aguaM3) * 100).toFixed(1) : '0'
  const comunAnormal = !c.ajustado && Number(pctComun) > 5

  const motivoBloqueo = c.cuadra ? null : (c.motivosSanidad[0] ?? 'factura')
  const bloqueo = c.cuadra ? null : botonSegunFalta(motivoBloqueo)
  /** Lo que el redondeo de siete cuotas deja suelto, siempre dentro de la tolerancia. */
  const redondeo = Math.round((c.totalMes - c.sumaCuotas - c.totalCreditos) * 100) / 100

  return (
    <div className="cierre-cuerpo">
      <h2 className="tipo-titulo-hoja cierre-titulo">{COPYS.cierre.revisionTitulo(nombreMes)}</h2>
      <p className="tipo-cuerpo-chico text-gris cierre-intro">{COPYS.cierre.revisionIntro}</p>

      {/* El cuadre. Si cuadra, el total en la tarjeta noche, como la cuota del
          vecino. Si no, una sola tarjeta ámbar con la causa y el camino para
          arreglarla: el botón de publicar queda bloqueado. */}
      {c.cuadra ? (
        <section className="tarjeta tarjeta-noche cuota revision-total">
          <div className="cuota-cabecera">
            <span className="tipo-etiqueta-seccion text-sobre-noche-contexto">{COPYS.cierre.totalDe(nombreMes)}</span>
            <span className="pildora bg-pildora-dia text-verde-claro">{COPYS.cierre.cuadra}</span>
          </div>
          <CifraGrande valor={c.totalMes} tamano="secundaria" sobreNoche className="revision-total-cifra" />
          <p className="tipo-cuerpo-destacado-medio">
            {c.ajustado ? COPYS.cierre.cuadraAjustado : COPYS.cierre.cuadraExacto}
          </p>
          <p className="tipo-cuerpo-medio text-sobre-noche-cuerpo revision-total-nota">
            {COPYS.cierre.cuadraTexto}
            {/* El área común **ya está dentro** de lo que pagan los siete: es
                una aclaración, no un sumando. */}
            {c.montoComun > 0 && <> {COPYS.cierre.incluyeAreaComun(fmt(c.montoComun), fmt(c.comunReal))}</>}
          </p>
        </section>
      ) : (
        <section className="tarjeta revision-bloqueo" role="status">
          <p className="tipo-etiqueta-seccion text-terra-texto">{COPYS.cierre.noCuadra}</p>
          <p className="tipo-titulo-seccion revision-bloqueo-titulo">
            {c.motivosSanidad.length > 0
              ? c.motivosSanidad[0]
              : `Las tres líneas no suman el total: faltan S/\u00A0${fmt(Math.abs(c.sumaCuotas + c.montoComun + c.totalCreditos - c.totalMes))}. Revisa antes de publicar.`}
          </p>
          {c.motivosSanidad.length > 1 && (
            <ul className="cuadre-motivos">
              {c.motivosSanidad.slice(1).map((m) => (
                <li key={m} className="tipo-cuerpo-medio text-terra-texto">
                  {m}
                </li>
              ))}
            </ul>
          )}
          {/* Con el mes bloqueado, lo primero a la vista es el camino para arreglarlo. */}
          <IrAArreglar motivo={motivoBloqueo} irA={irA} />
        </section>
      )}

      {/* Avisos de atención: se muestran, no bloquean. */}
      {c.ajustado && exceso > 0 && (
        <div className="atencion">
          <p className="tipo-cuerpo-menor">
            Los medidores suman {fmt(c.sumaMedida)} m³ y SEDAPAL facturó {c.rec.aguaM3}. Sobran{' '}
            {fmt(exceso)} m³, un {pctExceso}% de la factura.
          </p>
          <p className="tipo-contexto text-gris atencion-nota">
            Cuando SEDAPAL lee unos días antes que nosotros la diferencia suele ser de 3 a 5%. Esta es más
            grande, así que conviene revisar una lectura antes de publicar.
          </p>
        </div>
      )}
      {comunAnormal && (
        <div className="atencion">
          <p className="tipo-cuerpo-menor">
            Quedarían {fmt(c.comunReal)} m³ como área común: un {pctComun}% de la factura, que se reparte
            entre los siete.
          </p>
          <p className="tipo-contexto text-gris atencion-nota">
            El área común normal del edificio es de 2 a 4%. Un salto así suele ser una fuga en el caño común,
            o un dígito de más en el recibo. Revísalo antes de publicar.
          </p>
        </div>
      )}

      <div className="titulo-seccion-fila">
        <h3 className="tipo-titulo-seccion">{c.cuadra ? COPYS.cierre.lasSieteCuotas : COPYS.cierre.asiQuedarian}</h3>
        {c.cuadra && borrador.cuotasAnteriores && (
          <span className="tipo-contexto text-gris">{COPYS.cierre.frenteAlMesPasado}</span>
        )}
      </div>
      {/* Mientras el mes no cuadre, las cuotas se ven apagadas: así nadie toma
          una cifra mala por buena. */}
      <ul className={`tarjeta tarjeta-lista lista ${c.cuadra ? '' : 'revision-apagada'}`}>
        {DPTOS.map((d) => {
          const q = c.cuotas[d.id]
          const antes = borrador.cuotasAnteriores?.[d.id]
          const dif = antes != null ? Math.round((q.total - antes) * 100) / 100 : null
          return (
            <li key={d.id} className="fila revision-cuota">
              <span className="num-dpto">{d.id}</span>
              <span className="fila-texto">
                <span className="tipo-cuerpo-lista truncate">{d.nombre}</span>
                <span className="tipo-contexto text-gris fila-detalle">{COPYS.mes.desglose(q.mantenimiento, q.agua)}</span>
              </span>
              <span className="lectura-valor">
                <CifraFila valor={q.total} simbolo />
                {/* La diferencia con el mes anterior. `04` §Paso 6: ámbar si
                    sube, verde si baja. El cambio de un céntimo no se pinta. */}
                {dif != null && Math.abs(dif) >= 0.01 && (
                  <span className={`tipo-mono-etiqueta lectura-consumo ${dif > 0 ? 'text-ambar' : 'text-verde'}`}>
                    {dif > 0 ? '+ S/\u00A0' : '− S/\u00A0'}
                    {fmt(Math.abs(dif))}
                  </span>
                )}
              </span>
            </li>
          )
        })}
      </ul>
      {!c.cuadra && <p className="tipo-contexto text-gris revision-apagada-nota">{COPYS.cierre.cuotasApagadas}</p>}

      {/* Cómo se llega al total, línea por línea. */}
      <dl className="tarjeta tarjeta-lista revision-cuadre">
        <div className="fila">
          <dt className="tipo-cuerpo-medio">{COPYS.cierre.loQuePagan}</dt>
          <dd><CifraFila valor={c.sumaCuotas} tamano="lista" simbolo /></dd>
        </div>
        {c.totalCreditos > 0 && (
          <div className="fila">
            <dt className="fila-texto">
              <span className="tipo-cuerpo-medio">{COPYS.cierre.creditosAplicados}</span>
              <span className="tipo-contexto text-gris fila-detalle">{COPYS.cierre.creditosNota}</span>
            </dt>
            <dd><CifraFila valor={c.totalCreditos} tamano="lista" simbolo /></dd>
          </div>
        )}
        {c.cuadra && Math.abs(redondeo) >= 0.01 && (
          <div className="fila">
            <dt className="fila-texto">
              <span className="tipo-cuerpo-medio">{COPYS.cierre.redondeo}</span>
              <span className="tipo-contexto text-gris fila-detalle">{COPYS.cierre.redondeoNota}</span>
            </dt>
            <dd><CifraFila valor={redondeo} tamano="lista" simbolo /></dd>
          </div>
        )}
        <div className="fila fila-total">
          <dt className="tipo-cuerpo-destacado-medio">{COPYS.cierre.totalDe(nombreMes)}</dt>
          <dd><CifraFila valor={c.totalMes} simbolo /></dd>
        </div>
      </dl>

      <BotonAvanzar onClick={avanzar} bloqueadoPor={bloqueo} cargando={guardando}>
        {COPYS.cierre.todoCorrecto}
      </BotonAvanzar>
    </div>
  )
}
