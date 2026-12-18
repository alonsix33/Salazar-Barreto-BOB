import { DPTOS } from '@/lib/calculo/constantes'
import { COPYS } from '@/lib/copys'
import { estadoCuota, type EstadoCuota } from '@/lib/estados'
import { fmt } from '@/lib/calculo/redondeo'
import { nombreMes } from '@/lib/calculo/mes'
import { fechaCorta } from '@/lib/formato'
import type { DptoId, FilaSaldo, MesId, PagosMes, ResultadoMes } from '@/lib/calculo/tipos'
import type { ResumenMes } from '@/lib/datos/meses'
import { FijarContexto } from '@/components/hojas/Contexto'
import { CifraGrande } from '@/components/ui/CifraGrande'
import { Flecha } from '@/components/ui/Flecha'
import { BarrasMini } from '@/components/graficos/BarrasMini'
import { Sparkline } from '@/components/graficos/Sparkline'
import { Cabecera } from '@/components/vecino/Cabecera'
import { Segmentado } from '@/components/vecino/Segmentado'
import { SelectorMeses } from './SelectorMeses'
import { AbrirHoja } from './AbrirHoja'

/**
 * Edificio · un mes completo. Lo que es de los siete y los siete ven igual.
 *
 * Ordenado de lo que más se pregunta a lo que menos: cuánto costó, quién ya
 * pagó, en qué se gastó, el agua, cómo se repartió, cuánto hay guardado.
 *
 * Reemplaza a «El mes» y a la mitad de «Historial», y **no pierde nada** de lo
 * que tenían: los trece gastos con su marca de anual o por confirmar están en
 * la hoja de gastos; las siete cuotas con su desglose, en la de reparto; la
 * fecha y la operación de cada pago, en su fila; el cálculo del agua paso a
 * paso, en la hoja de siempre.
 */
const COLOR: Record<EstadoCuota, string> = {
  'al-dia': 'text-verde-oscuro',
  'sin-cobro': 'text-gris',
  'sin-registrar': 'text-terra-texto',
  'en-verificacion': 'text-agua-texto',
  'falta-parte': 'text-terra-texto',
}

/** Cuántos gastos se ven sin abrir la lista completa. */
const GASTOS_A_LA_VISTA = 4

export function Edificio({
  dpto,
  mes,
  resultado,
  anterior,
  mesAnterior,
  pagos,
  meses,
  saldo,
  serieSaldo,
}: {
  dpto: DptoId
  mes: MesId
  resultado: ResultadoMes
  anterior: ResultadoMes | null
  mesAnterior: MesId | null
  pagos: PagosMes
  meses: readonly ResumenMes[]
  saldo: FilaSaldo | null
  serieSaldo: readonly FilaSaldo[]
}) {
  const T = COPYS.edificio
  const diferencia = anterior ? Math.round((resultado.totalMes - anterior.totalMes) * 100) / 100 : null
  const comparacion =
    diferencia === null || !mesAnterior
      ? T.sinComparar
      : Math.abs(diferencia) < 0.005
        ? T.igualQue(nombreMes(mesAnterior))
        : diferencia < 0
          ? T.menosQue(fmt(-diferencia), nombreMes(mesAnterior))
          : T.masQue(fmt(diferencia), nombreMes(mesAnterior))

  const estados = DPTOS.map((d) => ({ d, estado: estadoCuota(pagos[d.id], resultado.cuotas[d.id].total) }))
  const yaPagaron = estados.filter((e) => e.estado === 'al-dia' || e.estado === 'sin-cobro').length

  const gastos = resultado.gastos
  const conMonto = gastos.filter((g) => g.monto).sort((a, b) => (b.monto ?? 0) - (a.monto ?? 0))
  const mayor = conMonto[0]?.monto ?? 1

  const explicaAgua = resultado.ajustado
    ? T.aguaAjustada
    : resultado.lavado > 0
      ? T.aguaConLavado(fmt(resultado.comunReal), fmt(resultado.lavado))
      : T.aguaNormal(fmt(resultado.comunReal))

  return (
    <div className="pantalla scroll-limpio con-nav">
      <FijarContexto mes={mes} dpto={dpto} />
      <Cabecera sobre={COPYS.vecino.edificio} titulo={T.titulo} />

      <div className="columna">
        <Segmentado activa="mes" />
        <SelectorMeses meses={meses} activo={mes} />

        <section className="tarjeta tarjeta-noche entra" aria-label={T.costo}>
          <p className="tipo-etiqueta-seccion text-sobre-noche-contexto">{T.costo}</p>
          <CifraGrande valor={resultado.totalMes} tamano="secundaria" sobreNoche className="edificio-total" />
          <p className="tipo-cuerpo-medio text-sobre-noche-cuerpo">{comparacion}</p>
        </section>

        <div className="titulo-seccion-fila">
          <h2 className="tipo-titulo-seccion">{T.quienPago}</h2>
          <span className="tipo-contexto text-gris">{T.deSiete(yaPagaron, DPTOS.length)}</span>
        </div>
        <ul className="tarjeta tarjeta-lista lista entra">
          {estados.map(({ d, estado }) => {
            const pago = pagos[d.id]
            const propio = d.id === dpto
            return (
              <li key={d.id} className="fila">
                <span className="num-columna"><span className={`tipo-numero-dpto ${propio ? 'num-tu' : ''}`}>{d.id}</span></span>
                <span className="fila-texto">
                  <span className={`tipo-cuerpo truncate ${propio ? '' : 'text-gris'}`}>
                    {propio ? COPYS.vecino.tu : d.nombre}
                  </span>
                  {estado === 'al-dia' && pago?.op && (
                    <span className="tipo-contexto-chico text-gris-claro truncate">{T.operacion(pago.op)}</span>
                  )}
                </span>
                <span className={`tipo-cuerpo-enlace ${COLOR[estado]}`}>
                  {estado === 'al-dia' && pago ? T.pagadoEl(fechaCorta(pago.fecha)) : COPYS.estados[estado]}
                </span>
              </li>
            )
          })}
        </ul>

        <div className="titulo-seccion-fila">
          <h2 className="tipo-titulo-seccion">{T.enQueSeGasto}</h2>
          <span className="tipo-contexto text-gris">{T.cuantosGastos(gastos.length)}</span>
        </div>
        <div className="tarjeta entra">
          <ul className="lista sin-linea-arriba">
            {conMonto.slice(0, GASTOS_A_LA_VISTA).map((g) => (
              <li key={g.concepto} className="gasto">
                <span className="gasto-fila">
                  <span className="tipo-cuerpo min-w-0 truncate">{g.concepto}</span>
                  <span className="tipo-monto-fila shrink-0">S/&nbsp;{fmt(g.monto)}</span>
                </span>
                <span className="gasto-pista" aria-hidden="true">
                  <span
                    className="gasto-barra"
                    style={{ ['--ancho-gasto' as string]: `${((g.monto ?? 0) / mayor) * 100}%` }}
                  />
                </span>
              </li>
            ))}
          </ul>
          <AbrirHoja hoja="gastos" className="enlace-accion edificio-ver-gastos">
            {T.verGastos(gastos.length)} <span aria-hidden="true">→</span>
          </AbrirHoja>
        </div>

        <h2 className="tipo-titulo-seccion titulo-seccion">{T.elAgua}</h2>
        <AbrirHoja hoja="calculo" nombre={T.verCalculoAgua} className="tarjeta tarjeta-boton entra">
          <span className="tarjeta-sobre">
            <span className="tipo-etiqueta-seccion text-agua-texto">{T.recibo(resultado.rec.aguaM3)}</span>
            <Flecha />
          </span>
          <span className="tipo-titular block">{T.deAgua(fmt(resultado.facturaAgua))}</span>
          <span className="edificio-agua-grafico">
            <BarrasMini
              tono="agua"
              alto="alta"
              sufijo=" m³"
              barras={DPTOS.map((d) => ({ id: d.id, valor: resultado.cuotas[d.id].m3, eje: d.id, nombre: d.id }))}
              actual={dpto}
              titulo={T.graficoAgua}
            />
          </span>
          <span className="tipo-cuerpo-menor block text-gris">{explicaAgua}</span>
        </AbrirHoja>

        <AbrirHoja hoja="reparto" className="tarjeta tarjeta-boton aviso-proximo entra">
          <span className="icono-suave bg-neutro-suave text-tinta" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="8.5" />
              <path d="M12 3.5V12l6 6" />
            </svg>
          </span>
          <span className="fila-texto">
            <span className="tipo-cuerpo-lista">{T.reparto}</span>
            <span className="tipo-cuerpo-menor text-gris">{T.repartoNota}</span>
          </span>
          <Flecha />
        </AbrirHoja>

        <h2 className="tipo-titulo-seccion titulo-seccion" id="cuenta">
          {T.laCuenta}
        </h2>
        <section className="tarjeta entra" aria-labelledby="cuenta">
          <p className="tipo-etiqueta-seccion text-gris">{T.guardado}</p>
          <CifraGrande valor={saldo?.saldo ?? 0} tamano="tarjeta" className="edificio-saldo" />
          <Sparkline puntos={serieSaldo.map((f) => f.saldo)} vacio={T.pocaHistoria} titulo={T.saldoMesAMes} prefijo="S/ " />
          <dl className="edificio-cuenta">
            <div className="fila">
              <dt className="tipo-cuerpo">{T.entro}</dt>
              <dd className="tipo-monto-fila text-verde-oscuro">+ S/&nbsp;{fmt(saldo?.recibido ?? 0)}</dd>
            </div>
            <div className="fila">
              <dt className="tipo-cuerpo">{T.salio}</dt>
              <dd className="tipo-monto-fila">− S/&nbsp;{fmt(saldo?.gastado ?? 0)}</dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  )
}
