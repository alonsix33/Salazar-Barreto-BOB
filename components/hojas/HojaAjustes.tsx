'use client'

import { EnlaceHoja } from './EnlaceHoja'
import { dpto as infoDe } from '@/lib/calculo/constantes'
import { COPYS } from '@/lib/copys'
import type { DptoId } from '@/lib/calculo/tipos'
import { olvidarDepartamento } from '@/app/acciones'
import { ActivarAvisos } from '@/components/ActivarAvisos'
import { Flecha } from '@/components/ui/Flecha'
import { Hoja } from './Hoja'
import { useHoja } from './Hojas'

/**
 * Ajustes. Lo que se toca una vez y se olvida: los avisos de este teléfono,
 * cambiar de departamento y la entrada de quien administra.
 *
 * Estaba suelto al final de «Mi departamento», debajo de todo. Detrás de un
 * engranaje es donde cualquiera lo busca.
 */
export function HojaAjustes({ dpto }: { dpto: DptoId }) {
  const T = COPYS.ajustes
  const { soltar } = useHoja()
  return (
    <Hoja titulo={COPYS.misPagos.ajustes}>
      <div className="hoja-cuerpo">
        <h2 className="tipo-titulo-hoja">Depa {dpto}</h2>
        <p className="tipo-cuerpo text-gris hoja-intro">{infoDe(dpto).nombre}</p>
        <div className="tarjeta tarjeta-lista">
          <ActivarAvisos />
          {/* La acción redirige a la bienvenida: la hoja suelta su entrada del
              historial antes, para que «atrás» no la vuelva a abrir. */}
          <form action={olvidarDepartamento} onSubmit={soltar}>
            <button type="submit" className="fila fila-toque">
              <span className="tipo-cuerpo-lista">{T.cambiar}</span>
              <Flecha />
            </button>
          </form>
          <EnlaceHoja href="/admin" className="fila fila-toque">
            <span className="fila-texto">
              <span className="tipo-cuerpo-lista">{T.administrar}</span>
              <span className="tipo-contexto text-gris fila-detalle">{T.administrarNota}</span>
            </span>
            <Flecha />
          </EnlaceHoja>
        </div>
      </div>
    </Hoja>
  )
}
