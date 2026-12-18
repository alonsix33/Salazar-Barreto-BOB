/**
 * Barras chicas dentro de una tarjeta: tu agua de los últimos meses, tu cuota
 * del año, el costo del edificio.
 *
 * Todas nacen del mismo piso. Antes cada gráfico ponía su propio margen
 * inferior y dos tarjetas lado a lado quedaban con las barras a distinta
 * altura: se veía como un descuido, y lo era.
 *
 * Un mes sin dato **no** es una barra en cero: es un hueco apenas marcado. Una
 * barra baja diría «gastaste poco»; el hueco dice «no hay dato», que es lo
 * cierto (`CLAUDE.md` regla 5).
 *
 * El gráfico es una imagen con su frase: quien no lo ve oye `titulo`, que
 * tiene que decir lo mismo que el dibujo.
 */
import { fmt } from '@/lib/calculo/redondeo'

export interface BarraMini {
  id: string
  /** `null` = sin dato. */
  valor: number | null
  /** La letra o el texto corto bajo la barra. */
  eje?: string
  /** Cómo se llama esta barra para quien no la ve: «octubre», «101». */
  nombre?: string
}

const TONOS = {
  agua: { normal: 'bg-agua-barra', actual: 'bg-agua' },
  noche: { normal: 'bg-neutro-barra', actual: 'bg-noche' },
} as const

export function BarrasMini({
  barras,
  actual,
  tono = 'noche',
  titulo,
  alto = 'media',
  sufijo = '',
  prefijo = '',
}: {
  barras: readonly BarraMini[]
  /** El `id` de la barra que se resalta. */
  actual?: string
  tono?: keyof typeof TONOS
  titulo: string
  alto?: 'media' | 'alta'
  /** La unidad de los valores, para leerlos: ` m³`. */
  sufijo?: string
  /** `S/ ` si son soles: cada monto se lee con su símbolo. */
  prefijo?: string
}) {
  const maximo = Math.max(...barras.map((b) => b.valor ?? 0), 0)
  const conEje = barras.some((b) => b.eje)
  // El dibujo dicho en palabras: sin esto, quien no lo ve solo oye el título.
  const leido = barras
    .filter((b) => b.nombre)
    .map((b) => `${b.nombre}: ${b.valor === null ? 'sin dato' : `${prefijo}${fmt(b.valor)}${sufijo}`}`)
    .join(', ')
  return (
    <div className="barras-mini" role="img" aria-label={leido ? `${titulo}. ${leido}.` : titulo}>
      <div className={`barras-mini-lienzo ${alto === 'alta' ? 'barras-mini-alta' : ''}`} aria-hidden="true">
        {barras.map((b, i) => {
          const sinDato = b.valor === null
          const proporcion = sinDato || maximo <= 0 ? 0 : Math.max(0.1, (b.valor ?? 0) / maximo)
          return (
            <span key={b.id} className="barras-mini-columna">
              <span
                className={`barras-mini-barra ${
                  sinDato ? 'barras-mini-hueco' : b.id === actual ? TONOS[tono].actual : TONOS[tono].normal
                }`}
                style={{
                  ['--alto-barra' as string]: sinDato ? undefined : `${proporcion * 100}%`,
                  ['--i' as string]: i,
                }}
              />
            </span>
          )
        })}
      </div>
      {conEje && (
        <div className="barras-mini-eje" aria-hidden="true">
          {barras.map((b) => (
            <span key={b.id} className={`tipo-mono-eje ${b.id === actual ? 'text-tinta' : 'text-gris-claro'}`}>
              {b.eje}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
