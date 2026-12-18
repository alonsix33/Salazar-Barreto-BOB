import { fmt, fmt3 } from '@/lib/calculo/redondeo'

/**
 * Un monto o una lectura dentro de una fila de lista: `186.461`, `343.48`,
 * con los decimales del mismo color y más chicos.
 *
 * Es la versión de lista de `CifraGrande`. Administración la usa en lecturas,
 * cuotas, gastos y pagos, para que los decimales se vean igual que en la cuota
 * del vecino. Como allí, quien usa lector de pantalla oye la cifra entera.
 */
export function CifraFila({
  valor,
  decimales = 2,
  tamano = 'fila',
  simbolo = false,
  className = '',
}: {
  valor: number
  decimales?: 2 | 3
  /** `fila`: la cifra principal de una fila. `lista`: una lista más densa. */
  tamano?: 'fila' | 'lista'
  /** Antepone `S/`: cada monto en soles lo lleva, para no confundirlo con m³ o lecturas. */
  simbolo?: boolean
  className?: string
}) {
  // Con símbolo, el signo va delante de «S/» («− S/ 0.01», no «S/ -0.01»).
  const negativo = simbolo && valor < 0
  const texto = decimales === 3 ? fmt3(negativo ? -valor : valor) : fmt(negativo ? -valor : valor)
  const corte = texto.lastIndexOf('.')
  const entero = corte === -1 ? texto : texto.slice(0, corte)
  const resto = corte === -1 ? '' : texto.slice(corte)
  return (
    <span className={`cifra-fila ${tamano === 'lista' ? 'cifra-fila-lista' : ''} ${className}`}>
      <span className="sr-only">{simbolo ? `${negativo ? '− ' : ''}S/\u00A0${texto}` : texto}</span>
      {/* El símbolo, chico como los decimales: el número es lo que se lee primero. */}
      {simbolo && (
        <span aria-hidden="true" className="cifra-fila-decimales">
          {negativo ? '−\u00A0' : ''}S/{'\u00A0'}
        </span>
      )}
      <span aria-hidden="true">{entero}</span>
      <span aria-hidden="true" className="cifra-fila-decimales">
        {resto}
      </span>
    </span>
  )
}
