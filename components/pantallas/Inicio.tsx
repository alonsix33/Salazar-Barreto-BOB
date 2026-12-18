import Link from 'next/link'
import { DPTOS, dpto as infoDe } from '@/lib/calculo/constantes'
import { COPYS } from '@/lib/copys'
import { cubiertoDelMes, estadoCuota, faltaDelMes } from '@/lib/estados'
import { fmt } from '@/lib/calculo/redondeo'
import { mesSiguiente, nombreMes } from '@/lib/calculo/mes'
import { fechaCorta } from '@/lib/formato'
import { porTransferir } from '@/lib/pago'
import { compararAgua } from '@/lib/agua'
import type { DescripcionCambio } from '@/lib/cambio'
import type { DptoId, FilaSaldo, MesId, PagosMes, ResultadoMes } from '@/lib/calculo/tipos'
import { FijarContexto } from '@/components/hojas/Contexto'
import { CifraGrande } from '@/components/ui/CifraGrande'
import { PildoraEstado } from '@/components/ui/PildoraEstado'
import { Flecha } from '@/components/ui/Flecha'
import { BarrasMini } from '@/components/graficos/BarrasMini'
import { Cabecera } from '@/components/vecino/Cabecera'
import { Seguimiento } from '@/components/vecino/Seguimiento'
import { Campana } from './Campana'
import { AbrirHoja } from './AbrirHoja'

/**
 * Inicio. Responde dos preguntas y nada más: **cuánto me toca** y **qué hago**.
 *
 * Arriba, la cuota con su única acción. Debajo, el mes en cuatro piezas —qué
 * cambió, tu agua, el edificio, la cuenta—, y cada una lleva a la pestaña que
 * la explica entera. Lo que antes vivía aquí (la lista de los siete, los
 * gastos) está en Edificio: Inicio dejó de ser el resumen de todo.
 */
const capital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

/** Los meses de agua que caben en la tarjeta chica. */
const MESES_DE_AGUA = 6

export function Inicio({
  dpto,
  mes,
  resultado,
  pagos,
  saldo,
  balance,
  cambio,
  mesAnterior,
  agua,
  publicadoEn,
  sinLeer,
}: {
  dpto: DptoId
  mes: MesId
  resultado: ResultadoMes
  pagos: PagosMes
  saldo: FilaSaldo | null
  /** `balanceDelDpto`: a favor si es positivo, por poner si es negativo. */
  balance: number
  /** Qué cambió frente al mes anterior, ya en palabras. `null` si no hay con qué comparar. */
  cambio: DescripcionCambio | null
  mesAnterior: MesId | null
  /** Los m³ del departamento, del mes más antiguo al que se mira. */
  agua: readonly { mes: MesId; m3: number }[]
  publicadoEn: string | null
  sinLeer: number
}) {
  const mia = resultado.cuotas[dpto]
  const miPago = pagos[dpto] ?? null
  const estado = estadoCuota(miPago, mia.total)
  const nombre = nombreMes(mes)
  const toca = porTransferir(balance, mia.total, estado, faltaDelMes(miPago, mia.total))

  const yaPagaron = DPTOS.filter((d) => {
    const e = estadoCuota(pagos[d.id], resultado.cuotas[d.id].total)
    return e === 'al-dia' || e === 'sin-cobro'
  }).length
  const enRevision = DPTOS.filter(
    (d) => estadoCuota(pagos[d.id], resultado.cuotas[d.id].total) === 'en-verificacion',
  ).length
  const faltan = DPTOS.length - yaPagaron - enRevision

  const aguaReciente = agua.slice(-MESES_DE_AGUA)
  const comparacion = compararAgua(
    mia.m3,
    agua.filter((a) => a.mes !== mes).map((a) => a.m3),
  )
  const T = COPYS.enCorto
  const fraseAgua = {
    'sin-historia': T.aguaSinHistoria,
    igual: T.aguaIgual,
    menos: T.aguaMenos,
    mas: T.aguaMas,
    'mucho-menos': T.aguaMuchoMenos,
    'mucho-mas': T.aguaMuchoMas,
  }[comparacion]

  const delta = saldo?.delta ?? 0

  return (
    <div className="pantalla scroll-limpio con-nav">
      <FijarContexto mes={mes} dpto={dpto} />
      <Cabecera
        sobre={COPYS.vecino.depa(dpto, infoDe(dpto).nombre)}
        titulo={capital(nombre)}
        accion={<Campana sinLeer={sinLeer} />}
      />

      <div className="columna">
        {estado === 'al-dia' || estado === 'sin-cobro' ? (
          <section className="tarjeta tarjeta-noche cuota entra" aria-label={COPYS.cuota.de(nombre)}>
            <div className="cuota-cabecera">
              <span className="tipo-etiqueta-seccion text-sobre-noche-contexto min-w-0 truncate">
                {COPYS.cuota.de(nombre)}
              </span>
              <PildoraEstado estado={estado} sobreNoche />
            </div>
            <p className="tipo-frase cuota-frase">{estado === 'al-dia' ? COPYS.cuota.alDia : COPYS.cuota.sinCobro}</p>
            <p className="tipo-cuerpo text-sobre-noche-cuerpo cuota-nota">
              {estado === 'al-dia'
                ? COPYS.cuota.pagaste(fmt(miPago?.monto ?? mia.total), fechaCorta(miPago?.fecha))
                : COPYS.cuota.sinCobroNota}
            </p>
            <AbrirHoja hoja="recibo" dato={mes} className="boton boton-claro">
              {COPYS.cuota.verConstancia}
            </AbrirHoja>
          </section>
        ) : (
          <section className="tarjeta cuota entra" aria-label={COPYS.cuota.deEsteMes}>
            <div className="cuota-cabecera">
              <span className="tipo-etiqueta-seccion text-gris min-w-0 truncate">{COPYS.cuota.deEsteMes}</span>
              <PildoraEstado estado={estado} />
            </div>
            <CifraGrande valor={mia.total} className="cuota-monto" />

            {estado === 'en-verificacion' && (
              <p className="tipo-cuerpo-medio text-gris cuota-nota">
                {COPYS.cuota.enVerificacion(fechaCorta(miPago?.fecha))}
              </p>
            )}
            {estado === 'falta-parte' && (
              <p className="tipo-cuerpo-medio text-gris cuota-nota">
                {COPYS.cuota.faltaParte(
                  fmt(miPago?.monto ?? 0),
                  fmt(mia.total),
                  fmt(faltaDelMes(miPago, mia.total)),
                  cubiertoDelMes(miPago, mia.total) === null ? null : fmt(cubiertoDelMes(miPago, mia.total) ?? 0),
                )}
              </p>
            )}

            {toca && toca.monto <= 0 && <p className="tipo-cuerpo-medio text-gris cuota-nota">{COPYS.cuota.cubierta}</p>}
            {toca && toca.monto > 0 && (
              <AbrirHoja hoja="pagar" className="boton boton-noche cuota-boton">
                {estado === 'falta-parte' ? COPYS.cuota.pagarLoQueFalta : COPYS.cuota.pagar}
              </AbrirHoja>
            )}

            <dl className="cuota-desglose">
              <div className="fila">
                <dt className="tipo-cuerpo">{COPYS.cuota.mantenimiento}</dt>
                <dd className="tipo-monto-fila">S/&nbsp;{fmt(mia.mantenimiento)}</dd>
              </div>
              <div className="fila">
                <dt className="tipo-cuerpo min-w-0">
                  {COPYS.cuota.tuAgua(mia.m3)}
                  {mia.lavado > 0 && (
                    <span className="tipo-contexto block text-gris">{COPYS.cuota.lavado(mia.lavado)}</span>
                  )}
                </dt>
                <dd className="tipo-monto-fila">S/&nbsp;{fmt(mia.agua)}</dd>
              </div>
              {mia.credito > 0 && (
                <div className="fila">
                  <dt className="tipo-cuerpo text-verde-oscuro">{COPYS.cuota.credito}</dt>
                  <dd className="tipo-monto-fila text-verde-oscuro">− S/&nbsp;{fmt(mia.credito)}</dd>
                </div>
              )}
              {toca && toca.monto > 0 && toca.aFavor > 0 && (
                <div className="fila">
                  <dt className="tipo-cuerpo text-verde-oscuro">{COPYS.cuota.saldoAFavor}</dt>
                  <dd className="tipo-monto-fila text-verde-oscuro">− S/&nbsp;{fmt(toca.aFavor)}</dd>
                </div>
              )}
              {toca && toca.deAntes > 0 && (
                <div className="fila">
                  <dt className="tipo-cuerpo">{COPYS.cuota.deAntes}</dt>
                  <dd className="tipo-monto-fila">+ S/&nbsp;{fmt(toca.deAntes)}</dd>
                </div>
              )}
              {toca && toca.monto > 0 && (toca.aFavor > 0 || toca.deAntes > 0) && (
                <div className="fila fila-total">
                  <dt className="tipo-cuerpo-destacado-medio">{COPYS.cuota.teToca}</dt>
                  <dd className="tipo-monto-destacado">S/&nbsp;{fmt(toca.monto)}</dd>
                </div>
              )}
            </dl>

            <AbrirHoja hoja="calculo" className="enlace-accion cuota-porque">
              {COPYS.cuota.porQue} <span aria-hidden="true">→</span>
            </AbrirHoja>
          </section>
        )}

        {estado === 'al-dia' || estado === 'sin-cobro' ? (
          <div className="tarjeta aviso-proximo entra">
            <span className="icono-suave bg-terra-suave text-terra-oscuro" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <rect x="4" y="5" width="16" height="15" rx="2.5" />
                <path d="M4 10h16M9 3v4M15 3v4" />
              </svg>
            </span>
            <span className="min-w-0">
              <span className="tipo-cuerpo-lista block">{COPYS.cuota.proximo(capital(nombreMes(mesSiguiente(mes))))}</span>
              <span className="tipo-cuerpo-menor block text-gris">{COPYS.cuota.proximoNota}</span>
            </span>
          </div>
        ) : (
          <div className="tarjeta entra">
            <Seguimiento estado={estado} publicadoEn={publicadoEn} fechaPago={miPago?.fecha} />
          </div>
        )}

        <h2 className="tipo-titulo-seccion titulo-seccion">{T.titulo(nombre)}</h2>

        <Link href="/mis-pagos" className="tarjeta tarjeta-enlace entra">
          <span className="tarjeta-sobre">
            <span className="tipo-etiqueta-seccion text-gris">
              {mesAnterior ? T.frenteA(nombreMes(mesAnterior)) : COPYS.misPagos.mesAMes}
            </span>
            <Flecha />
          </span>
          <span className="tipo-titular block">{cambio ? cambio.corto : T.primerMes}</span>
          <span className="tipo-cuerpo-medio block text-gris tarjeta-nota">
            {cambio ? cambio.motivo : T.primerMesNota}
          </span>
        </Link>

        <div className="dos-tarjetas">
          <Link href="/mis-pagos#agua" className="tarjeta tarjeta-enlace tarjeta-con-grafico entra">
            <span className="tarjeta-sobre">
              <span className="tipo-etiqueta-seccion text-agua-texto">{T.tuAgua}</span>
              <Flecha />
            </span>
            <span className="tipo-titular block">{T.m3(mia.m3)}</span>
            <span className="tipo-cuerpo-medio block text-gris tarjeta-nota">{fraseAgua}</span>
            <BarrasMini
              tono="agua"
              barras={aguaReciente.map((a) => ({ id: a.mes, valor: a.m3 }))}
              actual={mes}
              titulo={T.graficoAgua}
              sufijo=" m³"
            />
          </Link>

          <Link href="/edificio" className="tarjeta tarjeta-enlace tarjeta-con-grafico entra">
            <span className="tarjeta-sobre">
              <span className="tipo-etiqueta-seccion text-gris">{T.elEdificio}</span>
              <Flecha />
            </span>
            <span className="tipo-titular block">{T.pagaron(yaPagaron, DPTOS.length)}</span>
            <span className="tipo-cuerpo-medio block text-gris tarjeta-nota">
              {faltan > 0 ? T.faltan(faltan) : enRevision > 0 ? T.enRevision(enRevision) : T.todosAlDia}
            </span>
            <span className="siete" role="img" aria-label={T.graficoPagos}>
              {DPTOS.map((d, i) => (
                <span
                  key={d.id}
                  className={`siete-barra ${i < yaPagaron ? 'bg-verde' : i < yaPagaron + enRevision ? 'bg-verde-tira' : 'bg-neutro-barra'}`}
                  style={{ ['--i' as string]: i }}
                />
              ))}
            </span>
          </Link>
        </div>

        <Link href="/edificio#cuenta" className="tarjeta tarjeta-enlace entra">
          <span className="tarjeta-sobre">
            <span className="tipo-etiqueta-seccion text-gris">{T.laCuenta}</span>
            <Flecha />
          </span>
          <span className="tipo-titular block">S/&nbsp;{fmt(saldo?.saldo ?? 0)}</span>
          <span className="tipo-cuerpo-medio block text-gris tarjeta-nota">
            {Math.abs(delta) < 0.005 ? T.igual : delta > 0 ? T.subio(fmt(delta)) : T.bajo(fmt(-delta))}
          </span>
        </Link>
      </div>
    </div>
  )
}
