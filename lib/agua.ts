/**
 * Cómo queda el agua de un mes frente a lo que ese departamento suele gastar.
 *
 * Se compara contra el promedio de los meses **anteriores**, sin contar el que
 * se mira: metido en su propio promedio, un mes alto se disimula a sí mismo.
 *
 * Los cortes son a propósito anchos. Medio metro cúbico arriba o abajo es una
 * ducha más larga, no una noticia: decir «más que tu promedio» por eso es
 * alarmar por nada.
 */
export type ComparacionAgua = 'sin-historia' | 'igual' | 'menos' | 'mas' | 'mucho-menos' | 'mucho-mas'

const PARECIDO = 0.08
const BASTANTE = 0.3

export function compararAgua(m3: number, anteriores: readonly number[]): ComparacionAgua {
  if (anteriores.length === 0) return 'sin-historia'
  const promedio = anteriores.reduce((s, x) => s + x, 0) / anteriores.length
  if (promedio <= 0) return m3 <= 0 ? 'igual' : 'mas'
  const diferencia = (m3 - promedio) / promedio
  if (Math.abs(diferencia) <= PARECIDO) return 'igual'
  if (diferencia <= -BASTANTE) return 'mucho-menos'
  if (diferencia >= BASTANTE) return 'mucho-mas'
  return diferencia < 0 ? 'menos' : 'mas'
}
