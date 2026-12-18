import { EnlaceAlTocar } from '@/components/EnlaceAlTocar'
import { DPTOS } from '@/lib/calculo/constantes'
import { COPYS } from '@/lib/copys'
import { fmt } from '@/lib/calculo/redondeo'
import { nombreMes } from '@/lib/calculo/mes'
import type { DptoId, MesId } from '@/lib/calculo/tipos'
import { FijarContexto } from '@/components/hojas/Contexto'
import { Flecha } from '@/components/ui/Flecha'
import { BarrasMini } from '@/components/graficos/BarrasMini'
import { Cabecera } from '@/components/vecino/Cabecera'
import { Segmentado } from '@/components/vecino/Segmentado'

/**
 * Edificio · todo el año. Reemplaza a «Historial».
 *
 * Dos gráficos con una frase cada uno —cuánto cuesta mantener el edificio y
 * cuánta agua gasta— y la lista de meses. Cada mes se abre igual que el
 * actual: no hay una vista «de archivo» distinta que aprender.
 */
export interface MesDelAnio {
  mes: MesId
  /** `null` si el mes no se pudo calcular: se dice, no se pinta en cero. */
  total: number | null
  m3: number | null
  /** Cuántos de los siete ya no tienen nada pendiente ese mes. */
  alDia: number
}

const capital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)
const INICIALES = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'] as const

export function EdificioAnio({
  dpto,
  anio,
  meses,
  todos,
}: {
  dpto: DptoId
  anio: string
  /** Los meses publicados del año que se grafica, en orden. */
  meses: readonly MesDelAnio[]
  /** Todos los publicados, para la lista: del más antiguo al más nuevo. */
  todos: readonly MesDelAnio[]
}) {
  const T = COPYS.edificio
  const ultimo = todos[todos.length - 1]?.mes ?? null
  const variosAnios = new Set(todos.map((m) => m.mes.slice(0, 4))).size > 1

  const casillas = INICIALES.map((inicial, i) => {
    const id = `${anio}-${String(i + 1).padStart(2, '0')}`
    return { id, inicial, dato: meses.find((m) => m.mes === id) ?? null }
  })

  const conTotal = meses.filter((m) => m.total !== null)
  const promedio = conTotal.length ? conTotal.reduce((s, m) => s + (m.total ?? 0), 0) / conTotal.length : 0
  const masCaro = conTotal.reduce<MesDelAnio | null>((a, m) => (!a || (m.total ?? 0) > (a.total ?? 0) ? m : a), null)

  const conAgua = meses.filter((m) => m.m3 !== null)
  const promedioAgua = conAgua.length ? conAgua.reduce((s, m) => s + (m.m3 ?? 0), 0) / conAgua.length : 0
  const masAgua = conAgua.reduce<MesDelAnio | null>((a, m) => (!a || (m.m3 ?? 0) > (a.m3 ?? 0) ? m : a), null)

  return (
    <div className="pantalla scroll-limpio con-nav">
      <FijarContexto mes={ultimo} dpto={dpto} />
      <Cabecera sobre={COPYS.vecino.edificio} titulo={T.titulo} />

      <div className="columna">
        <Segmentado activa="anio" />

        <section className="tarjeta entra" aria-label={T.costoDelAnio(anio)}>
          <p className="tipo-etiqueta-seccion text-gris">{T.costoDelAnio(anio)}</p>
          <p className="tipo-titular anio-titular">{T.promedio(fmt(Math.round(promedio)).replace(/\.00$/, ''))}</p>
          <BarrasMini
            prefijo="S/ "
            alto="alta"
            barras={casillas.map((c) => ({
              id: c.id,
              valor: c.dato?.total ?? null,
              eje: c.inicial,
              nombre: c.dato ? nombreMes(c.id) : undefined,
            }))}
            actual={ultimo ?? undefined}
            titulo={T.graficoCosto}
          />
          <p className="tipo-cuerpo-menor text-gris anio-nota">
            {conTotal.length > 1 && masCaro ? T.masCaro(capital(nombreMes(masCaro.mes))) : T.unSoloMes}
          </p>
        </section>

        <section className="tarjeta entra" aria-label={T.aguaDelAnio}>
          <p className="tipo-etiqueta-seccion text-agua-texto">{T.aguaDelAnio}</p>
          <p className="tipo-titular anio-titular">{T.aguaPromedio(fmt(Math.round(promedioAgua)).replace(/\.00$/, ''))}</p>
          <BarrasMini
            tono="agua"
            alto="alta"
            sufijo=" m³"
            barras={casillas.map((c) => ({
              id: c.id,
              valor: c.dato?.m3 ?? null,
              eje: c.inicial,
              nombre: c.dato ? nombreMes(c.id) : undefined,
            }))}
            actual={ultimo ?? undefined}
            titulo={T.graficoAguaAnio}
          />
          <p className="tipo-cuerpo-menor text-gris anio-nota">
            {conAgua.length > 1 && masAgua ? T.aguaMasAlta(capital(nombreMes(masAgua.mes))) : T.unSoloMes}
          </p>
        </section>

        <h2 className="tipo-titulo-seccion titulo-seccion">{T.mesAMes}</h2>
        <ul className="tarjeta tarjeta-lista lista entra">
          {[...todos].reverse().map((m) => {
            const nombre = capital(nombreMes(m.mes)) + (variosAnios ? ` ${m.mes.slice(0, 4)}` : '')
            return (
              <li key={m.mes} className="fila-envoltura">
                <EnlaceAlTocar href={`/edificio/${m.mes}`} className="fila fila-toque" aria-label={T.verMes(nombre)}>
                  <span className="fila-texto">
                    <span className="tipo-cuerpo-lista">{nombre}</span>
                    <span className="tipo-contexto text-gris fila-detalle">
                      {m.alDia >= DPTOS.length ? T.todosPagaron : T.pagaron(m.alDia, DPTOS.length)}
                    </span>
                  </span>
                  <span className="fila-monto">
                    <span className="tipo-monto-fila">{m.total === null ? COPYS.misPagos.sinMonto : `S/\u00A0${fmt(m.total)}`}</span>
                    <Flecha />
                  </span>
                </EnlaceAlTocar>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
