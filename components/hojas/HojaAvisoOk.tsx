'use client'

import { COPYS } from '@/lib/copys'
import { Avatar } from '@/components/Avatar'
import { useAvisosPush } from '@/components/ActivarAvisos'
import { Boton } from '@/components/ui/Boton'
import { Hoja } from './Hoja'
import { useHoja } from './Hojas'

/** `aviso-ok` · la confirmación de "ya pagué". `03-pantallas.md`. */
export function HojaAvisoOk() {
  const { cerrar } = useHoja()
  const { estado, activar } = useAvisosPush()
  const T = COPYS.hojas.avisoOk
  /**
   * El segundo momento para ofrecer los avisos, y el mejor: quien acaba de
   * avisar un pago quiere saber cuándo se lo confirman. Solo aparece si en la
   * bienvenida dijo «ahora no» (o la saltó) y el teléfono puede recibirlos.
   * Nunca insiste: es una fila, no una pantalla.
   */
  const ofrecer = estado === 'desactivado' || estado === 'activando'
  return (
    <Hoja titulo={COPYS.hojas.avisoOk.titulo}>
      <div className="hoja-cuerpo">
        <div className="aviso-ok-icono">
          <Avatar tamano="nav" sonrie />
        </div>
        <h2 className="tipo-titulo-hoja aviso-ok-titulo">{COPYS.hojas.avisoOk.titulo}</h2>
        <p className="tipo-cuerpo-chico text-gris aviso-ok-texto">{COPYS.hojas.avisoOk.texto}</p>
        {ofrecer && (
          <div className="tarjeta aviso-ok-avisos">
            <span className="fila-texto">
              <span className="tipo-cuerpo-lista">{T.avisarme}</span>
              <span className="tipo-contexto text-gris fila-detalle">{T.avisarmeNota}</span>
            </span>
            <button
              type="button"
              onClick={() => void activar()}
              aria-disabled={estado === 'activando'}
              className="pildora pildora-boton bg-noche text-sobre-noche"
            >
              {estado === 'activando' ? COPYS.ajustes.activando : COPYS.ajustes.activar}
            </button>
          </div>
        )}
        {estado === 'activado' && <p className="tipo-contexto text-gris aviso-ok-activado">{T.avisarmeListo}</p>}
        <Boton onClick={() => cerrar()}>Entendido</Boton>
      </div>
    </Hoja>
  )
}
