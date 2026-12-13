import Link from 'next/link'
import { COPYS } from '@/lib/copys'
import { fechaCorta } from '@/lib/formato'
import { nombreMes } from '@/lib/calculo/mes'
import type { AvisoVisto } from '@/lib/datos/avisos'
import type { DptoId, MesId } from '@/lib/calculo/tipos'
import { MarcarLeidos } from './MarcarLeidos'

/**
 * Avisos · lo que se movió en el edificio, agrupado por el mes del que habla.
 *
 * Antes iban por «hoy / esta semana / antes», y a las dos semanas todo caía en
 * «antes»: una lista larga sin forma. Por mes, cada grupo cuenta la historia de
 * ese mes —salió la cuota, se confirmaron los pagos— y el de arriba es el que
 * importa.
 *
 * Lo que no se ha leído lleva la palabra «Nuevo», no un punto de color: el
 * color solo no informa a quien no lo distingue ni a quien lo oye.
 */
const ICONO: Record<string, { tono: string; forma: 'recibo' | 'check' | 'gota' | 'reloj' }> = {
  mes_publicado: { tono: 'bg-terra-suave text-terra-oscuro', forma: 'recibo' },
  pago_confirmado: { tono: 'bg-verde-suave text-verde-oscuro', forma: 'check' },
  correccion: { tono: 'bg-ambar-suave text-terra-texto', forma: 'gota' },
  gasto_fijo: { tono: 'bg-neutro-suave text-gris', forma: 'reloj' },
  reasignacion: { tono: 'bg-agua-suave text-agua-texto', forma: 'gota' },
  recordatorio: { tono: 'bg-neutro-suave text-gris', forma: 'reloj' },
}

const capital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

/** El mes del que habla un aviso; si no habla de ninguno, el mes en que se creó. */
const mesDe = (a: AvisoVisto): MesId => (a.mes ?? a.creadoEn.slice(0, 7)) as MesId

export function Avisos({ dpto, avisos }: { dpto: DptoId; avisos: readonly AvisoVisto[] }) {
  const grupos: { mes: MesId; items: AvisoVisto[] }[] = []
  for (const a of avisos) {
    const mes = mesDe(a)
    const grupo = grupos.find((g) => g.mes === mes)
    if (grupo) grupo.items.push(a)
    else grupos.push({ mes, items: [a] })
  }
  // El mes más reciente arriba; dentro de cada uno, el orden en que llegaron.
  grupos.sort((a, b) => (a.mes < b.mes ? 1 : -1))
  const variosAnios = new Set(grupos.map((g) => g.mes.slice(0, 4))).size > 1
  const hayNuevos = avisos.some((a) => !a.leido)

  return (
    <div className="pantalla scroll-limpio avisos-scroll">
      <div className="avisos-barra">
        <Link href="/" className="campana" aria-label="Volver a Inicio">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 6l-6 6 6 6" />
          </svg>
        </Link>
        {hayNuevos && <MarcarLeidos dpto={dpto} />}
      </div>
      <div className="avisos-cabecera">
        <h1 className="tipo-titulo-pantalla">{COPYS.avisos.titulo}</h1>
        <p className="tipo-cuerpo-medio text-gris avisos-subtitulo">{COPYS.avisos.subtitulo}</p>
      </div>

      <div className="columna">
        {grupos.length === 0 && <p className="tipo-cuerpo text-gris avisos-vacio">{COPYS.avisos.vacio}</p>}
        {grupos.map((g) => (
          <section key={g.mes} aria-label={capital(nombreMes(g.mes))}>
            <h2 className="tipo-titulo-seccion titulo-seccion avisos-mes">
              {capital(nombreMes(g.mes))}
              {variosAnios && ` ${g.mes.slice(0, 4)}`}
            </h2>
            <div className="tarjeta tarjeta-lista entra">
              {g.items.map((a) => {
                const estilo = ICONO[a.tipo] ?? ICONO.recordatorio!
                return (
                  <article key={a.id} className="fila fila-arriba aviso">
                    <span className={`icono-suave aviso-icono ${estilo.tono}`} aria-hidden="true">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                        {estilo.forma === 'recibo' && <path d="M7 3.5h10v17l-2.5-1.5-2.5 1.5-2.5-1.5L7 20.5zM10 8.5h4M10 12.5h4" />}
                        {estilo.forma === 'gota' && <path d="M12 3s6 6.5 6 10.5A6 6 0 0 1 6 13.5C6 9.5 12 3 12 3z" />}
                        {estilo.forma === 'check' && <path d="M5 13l4 4L19 7" />}
                        {estilo.forma === 'reloj' && (
                          <>
                            <circle cx="12" cy="12" r="9" />
                            <path d="M12 7v5l3 2" />
                          </>
                        )}
                      </svg>
                    </span>
                    <div className="fila-texto">
                      <h3 className={a.leido ? 'tipo-cuerpo-lista' : 'tipo-cuerpo-destacado-medio'}>{a.titulo}</h3>
                      <DetalleAviso aviso={a} dpto={dpto} />
                    </div>
                    <span className="aviso-cuando">
                      {!a.leido && <span className="tipo-contexto-chico text-terra-oscuro aviso-nuevo">{COPYS.avisos.nuevo}</span>}
                      <span className="tipo-contexto-chico text-gris">{fechaCorta(a.creadoEn)}</span>
                    </span>
                  </article>
                )
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}

/**
 * El texto de un aviso. El de una corrección nombra a los siete, uno detrás de
 * otro, y cada vecino tenía que buscar su departamento dentro de un párrafo.
 *
 * Se saca **su** frase arriba y el resto queda a un toque. No se esconde nada:
 * los siete siguen viendo lo de los siete. Si el texto no trae la frase de este
 * departamento —un aviso viejo, otro formato— se muestra entero, como siempre.
 */
function DetalleAviso({ aviso, dpto }: { aviso: AvisoVisto; dpto: DptoId }) {
  const mia = aviso.tipo === 'correccion' ? aviso.detalle.match(new RegExp(`El ${dpto} pasó de (S/ [\\d.,]+) a (S/ [\\d.,]+)\\.`)) : null
  if (!mia) return <p className="tipo-cuerpo-menor text-gris fila-detalle">{aviso.detalle}</p>
  return (
    <>
      <p className="tipo-cuerpo-menor fila-detalle">{COPYS.avisos.tuCuotaPaso(mia[1]!, mia[2]!)}</p>
      <details className="aviso-todo">
        <summary className="tipo-contexto text-gris">{COPYS.avisos.verTodo}</summary>
        <p className="tipo-cuerpo-menor text-gris">{aviso.detalle}</p>
      </details>
    </>
  )
}
