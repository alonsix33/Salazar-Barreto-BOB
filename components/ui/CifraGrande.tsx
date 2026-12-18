import { fmt } from '@/lib/calculo/redondeo'

/**
 * El monto protagonista de una pantalla: `S/ 453.83` con los céntimos del
 * mismo color y más chicos, pegados a la línea de base.
 *
 * Los céntimos importan —hay que transferir el monto exacto— así que no se
 * apagan con gris: solo bajan de tamaño, para que el ojo lea primero los soles.
 *
 * Para quien lo oye, la cifra va entera en un `sr-only`: partida en tres
 * `<span>` un lector de pantalla dice «cuatrocientos cincuenta y tres»,
 * pausa, «punto ochenta y tres».
 */
const TAMANOS = {
  protagonista: 'cifra-grande-protagonista',
  secundaria: 'cifra-grande-secundaria',
  tarjeta: 'cifra-grande-tarjeta',
} as const

export function CifraGrande({
  valor,
  tamano = 'protagonista',
  sobreNoche = false,
  className = '',
}: {
  valor: number
  tamano?: keyof typeof TAMANOS
  sobreNoche?: boolean
  className?: string
}) {
  const texto = fmt(valor)
  const corte = texto.lastIndexOf('.')
  const soles = corte === -1 ? texto : texto.slice(0, corte)
  const centimos = corte === -1 ? '' : texto.slice(corte)
  return (
    <p className={`cifra-grande ${TAMANOS[tamano]} ${className}`}>
      <span className="sr-only">S/&nbsp;{texto}</span>
      <span aria-hidden="true" className={`cifra-grande-simbolo ${sobreNoche ? 'text-sobre-noche-terciario' : 'text-gris'}`}>
        S/
      </span>
      <span aria-hidden="true" className="cifra-grande-soles">
        {soles}
      </span>
      <span aria-hidden="true" className="cifra-grande-centimos">
        {centimos}
      </span>
    </p>
  )
}
