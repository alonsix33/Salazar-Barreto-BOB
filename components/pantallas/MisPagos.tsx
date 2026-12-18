import { dpto as infoDe } from '@/lib/calculo/constantes'
import { COPYS } from '@/lib/copys'
import { estadoCuota, faltaDelMes } from '@/lib/estados'
import { fmt } from '@/lib/calculo/redondeo'
import { nombreMes } from '@/lib/calculo/mes'
import { porTransferir } from '@/lib/pago'
import type { DescripcionCambio } from '@/lib/cambio'
import type { DptoId, MesId, PagosMes, ResultadoMes } from '@/lib/calculo/tipos'
import { vistaAnual, type HistorialDpto } from '@/lib/datos/historial'
import { FijarContexto } from '@/components/hojas/Contexto'
import { Flecha } from '@/components/ui/Flecha'
import { BarrasMini } from '@/components/graficos/BarrasMini'
import { Cabecera } from '@/components/vecino/Cabecera'
import { ListaPagos } from '@/components/vecino/ListaPagos'
import { AbrirHoja } from './AbrirHoja'

/**
 * Mis pagos · la historia de un departamento.
 *
 * Cuánto pagas mes a mes, por qué cambió frente al mes anterior —con la
 * cuenta línea por línea—, cuánta agua gastas y cada pago con su recibo.
 *
 * Reemplaza a «Mi departamento». Lo que allí estaba suelto al final (avisos,
 * cambiar de departamento, administrar) vive detrás del engranaje.
 */
const capital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)
const INICIALES = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'] as const

export function MisPagos({
  dpto,
  mes,
  resultado,
  pagos,
  historial,
  balance,
  cambio,
  mesAnterior,
}: {
  dpto: DptoId
  mes: MesId
  resultado: ResultadoMes
  pagos: PagosMes
  historial: HistorialDpto
  balance: number
  cambio: DescripcionCambio | null
  mesAnterior: MesId | null
}) {
  const T = COPYS.misPagos
  const mia = resultado.cuotas[dpto]
  const miPago = pagos[dpto] ?? null
  const estado = estadoCuota(miPago, mia.total)
  const anio = Number(mes.slice(0, 4))
  const anual = vistaAnual(historial.filas, anio)
  const conCuota = anual.slots.filter((f) => f && f.cuota !== null).length
  const masAlto = anual.slots.reduce<(typeof anual.slots)[number]>(
    (a, f) => (f && f.cuota !== null && (!a || f.m3 > a.m3) ? f : a),
    null,
  )

  // Lo que trae a favor de antes: se descuenta sola, así que se dice.
  const toca = porTransferir(balance, mia.total, estado, faltaDelMes(miPago, mia.total))
  const aFavor = toca ? toca.aFavor : balance > 0 ? balance : 0
  const porPoner = toca ? toca.monto : 0

  return (
    <div className="pantalla scroll-limpio con-nav">
      <FijarContexto mes={mes} dpto={dpto} />
      <Cabecera
        sobre={COPYS.vecino.depa(dpto, infoDe(dpto).nombre)}
        titulo={T.titulo}
        accion={
          <AbrirHoja hoja="ajustes" nombre={T.ajustes} className="campana boton-engranaje">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
            </svg>
          </AbrirHoja>
        }
      />

      <div className="columna">
        <section className="tarjeta entra" aria-label={T.mesAMes}>
          <p className="tipo-etiqueta-seccion text-gris">{T.mesAMes}</p>
          <p className="tipo-titular anio-titular">{T.enMes(fmt(mia.total), nombreMes(mes))}</p>
          <BarrasMini
            prefijo="S/ "
            alto="alta"
            barras={anual.slots.map((f, i) => ({
              id: f?.mes ?? `vacio-${i}`,
              valor: f?.cuota ?? null,
              eje: INICIALES[i],
              nombre: f ? nombreMes(f.mes) : undefined,
            }))}
            actual={mes}
            titulo={T.graficoCuota}
          />
          <p className="tipo-cuerpo-menor text-gris anio-nota">
            {T.llevas(anio, fmt(anual.totalPagado), anual.mesesAlDia, conCuota)}
          </p>
        </section>

        {(aFavor >= 0.01 || porPoner >= 0.01) && (
          <div className="tarjeta saldo-propio entra">
            <span className="fila-texto">
              <span className="tipo-cuerpo-lista">{aFavor >= 0.01 ? T.aFavor : T.porPoner}</span>
              <span className="tipo-contexto text-gris fila-detalle">
                {aFavor >= 0.01 ? T.aFavorNota : T.porPonerNota}
              </span>
            </span>
            <span className={`tipo-monto-destacado ${aFavor >= 0.01 ? 'text-verde-oscuro' : ''}`}>
              S/&nbsp;{fmt(aFavor >= 0.01 ? aFavor : porPoner)}
            </span>
          </div>
        )}

        {cambio && mesAnterior && (
          <section className="tarjeta entra" aria-label={COPYS.enCorto.frenteA(nombreMes(mesAnterior))}>
            <p className="tipo-etiqueta-seccion text-gris">{COPYS.enCorto.frenteA(nombreMes(mesAnterior))}</p>
            <p className="tipo-titular cambio-titular">{cambio.corto}</p>
            {cambio.motivo && <p className="tipo-cuerpo-medio text-gris">{cambio.motivo}</p>}
            {cambio.lineas.length > 0 && (
              <ul className="lista cambio-lineas">
                {cambio.lineas.map((l) => (
                  <li key={l.titulo} className="fila fila-arriba">
                    <span className="fila-texto">
                      <span className="tipo-cuerpo-lista">{l.titulo}</span>
                      {l.detalle && <span className="tipo-contexto text-gris fila-detalle">{l.detalle}</span>}
                    </span>
                    <span className={`tipo-monto-fila ${l.centimos < 0 ? 'text-verde-oscuro' : 'text-terra-texto'}`}>
                      {l.valor}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        <AbrirHoja hoja="agua" nombre={T.verLecturas} className="tarjeta tarjeta-boton entra">
          <span className="tarjeta-sobre" id="agua">
            <span className="tipo-etiqueta-seccion text-agua-texto">{T.tuAgua}</span>
            <Flecha />
          </span>
          <span className="tipo-titular block anio-titular">{T.esteMes(mia.m3)}</span>
          <BarrasMini
            tono="agua"
            alto="alta"
            sufijo=" m³"
            barras={anual.slots.map((f, i) => ({
              id: f?.mes ?? `vacio-${i}`,
              valor: f && f.cuota !== null ? f.m3 : null,
              eje: INICIALES[i],
              nombre: f ? nombreMes(f.mes) : undefined,
            }))}
            actual={mes}
            titulo={T.graficoAgua}
          />
          <span className="tipo-cuerpo-menor block text-gris anio-nota">
            {T.promedio(fmt(anual.promedioM3))}
            {conCuota > 1 && masAlto && T.masAlto(capital(nombreMes(masAlto.mes)))}
          </span>
          {mia.lavado > 0 && (
            <span className="tipo-cuerpo-menor block text-gris">{COPYS.cuota.lavado(mia.lavado)}</span>
          )}
        </AbrirHoja>

        <h2 className="tipo-titulo-seccion titulo-seccion">{T.tusPagos}</h2>
        <ListaPagos filas={historial.filas} />
      </div>
    </div>
  )
}
