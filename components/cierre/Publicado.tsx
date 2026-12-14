'use client'

import { COPYS } from '@/lib/copys'
import { fmt } from '@/lib/calculo/redondeo'
import { Hoja } from '@/components/hojas/Hoja'
import { CifraGrande } from '@/components/ui/CifraGrande'
import { AvisarWhatsapp, urlApp } from './AvisarWhatsapp'

/** La pantalla de confirmación del paso 7. `04-cierre-del-mes.md`. */
export function Publicado({
  mes,
  total,
  cuadra,
  onVolver,
}: {
  mes: string
  total: number
  cuadra: boolean
  onVolver: () => void
}) {
  return (
    <Hoja titulo={COPYS.cierre.publicado(mes)} altura="alta">
      <div className="cierre-cuerpo publicado">
        <div className="publicado-cabeza">
          <span className="publicado-icono" aria-hidden="true">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 13l4 4L19 7" />
            </svg>
          </span>
          <h2 className="tipo-titulo-hoja publicado-titulo">{COPYS.cierre.publicado(mes)}</h2>
          <p className="tipo-cuerpo text-gris publicado-nota">{COPYS.cierre.publicadoTexto}</p>
        </div>
        {/* El total del mes en la tarjeta noche, con los céntimos chicos como
            la cuota del vecino: es lo que el ojo busca al cerrar el flujo. */}
        <section className="tarjeta tarjeta-noche">
          <p className="tipo-etiqueta-seccion text-sobre-noche-contexto">{COPYS.cierre.totalDe(mes.toLowerCase())}</p>
          <CifraGrande valor={total} tamano="secundaria" sobreNoche className="publicado-total" />
          <p className="tipo-cuerpo-medio text-sobre-noche-cuerpo">
            {cuadra ? COPYS.cierre.repartidoCuadro : COPYS.cierre.repartido}
          </p>
        </section>
        <AvisarWhatsapp mensaje={COPYS.avisar.mensajePublicado(mes, fmt(total), urlApp())} />
        <button type="button" onClick={onVolver} className="boton-texto publicado-volver">
          {COPYS.cierre.volverAlPanel}
        </button>
      </div>
    </Hoja>
  )
}
