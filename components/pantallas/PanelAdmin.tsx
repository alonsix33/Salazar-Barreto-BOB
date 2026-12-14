'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { COPYS } from '@/lib/copys'
import { fmt } from '@/lib/calculo/redondeo'
import { fechaCorta } from '@/lib/formato'
import { nombreMes } from '@/lib/calculo/mes'
import type { DatosAdmin } from '@/lib/datos/admin'
import { Flecha } from '@/components/ui/Flecha'
import { useHoja } from '@/components/hojas/Hojas'
import { FijarContexto } from '@/components/hojas/Contexto'
import { RegistrarPago } from './RegistrarPago'

/**
 * El panel de administración. `04-cierre-del-mes.md` §"otras funciones".
 *
 * Habla el mismo idioma que las pantallas del vecino: una tarjeta noche con lo
 * que toca, listas en tarjeta blanca, la barra de los siete y céntimos chicos.
 * Tres bloques, en el orden en que se usan:
 *
 *  1. **Lo que toca ahora**: el cierre del mes, con un solo botón.
 *  2. **Los pagos**: la barra de los siete y una fila por departamento que
 *     pide algo —confirmar, registrar, la parte que falta—. Lo confirmado se
 *     recoge en una fila que se despliega.
 *  3. **Herramientas**: una lista con ícono, título y una línea de qué hay dentro.
 */
export function PanelAdmin({ datos }: { datos: DatosAdmin }) {
  const { abrir } = useHoja()

  const avisados = datos.pagos.filter((p) => p.estado === 'aviso')
  const sinAviso = datos.pagos.filter((p) => p.estado === null)
  const confirmados = datos.pagos.filter((p) => p.estado === 'confirmado')
  const conParte = confirmados.filter((p) => p.falta > 0)
  const hayPagosQueAtender = avisados.length + sinAviso.length + conParte.length > 0

  const mesPub = datos.mesPublicado
  const confirmadosLimpios = confirmados.length - conParte.length
  const nombre = datos.nombreACerrar
  const fijosActivos = datos.gastosFijos.filter((g) => g.activo)

  return (
    <div className="pantalla scroll-limpio admin-pantalla">
      {/* El mes que toca cerrar lo decide el servidor; la hoja lo lee de aquí.
          La de corregir no usa esto: trae la lista de meses publicados y deja
          elegir. */}
      <FijarContexto mes={datos.mesACerrar} dpto={null} />

      <header className="cabecera">
        <div className="min-w-0">
          <p className="tipo-contexto text-gris cabecera-sobre">{COPYS.onboarding.marca}</p>
          <h1 className="tipo-titulo-pantalla">{COPYS.admin.titulo}</h1>
        </div>
        <Link href="/" className="campana" aria-label={COPYS.admin.volver}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </Link>
      </header>

      <div className="columna admin-columna">
        {/* 1 · Lo que toca ahora */}
        <section className="tarjeta tarjeta-noche cuota entra">
          <div className="cuota-cabecera">
            <span className="tipo-etiqueta-seccion text-sobre-noche-contexto">{COPYS.admin.loQueToca}</span>
            {datos.paso > 0 && (
              <span className="pildora bg-pildora-dia text-verde-claro">{COPYS.admin.pasoDe(datos.paso)}</span>
            )}
          </div>
          <p className="tipo-frase cuota-frase">{COPYS.admin.cerrarMes(nombre)}</p>
          <p className="tipo-cuerpo text-sobre-noche-cuerpo cuota-nota">
            {datos.paso > 0 ? COPYS.admin.cierrePaso(datos.paso) : COPYS.admin.cierrePasos}
          </p>
          <button type="button" className="boton boton-claro" onClick={() => abrir('wizard')}>
            {datos.paso > 0 ? COPYS.admin.seguirCon(nombre) : COPYS.admin.empezar(nombre)}
          </button>
        </section>

        {/* 2 · Los pagos */}
        {mesPub && (
          <>
            <div className="titulo-seccion-fila entra">
              <h2 className="tipo-titulo-seccion">{COPYS.admin.pagosDe(nombreMes(mesPub))}</h2>
              <span className="tipo-contexto text-gris">{COPYS.admin.confirmadosDe(confirmados.length)}</span>
            </div>
            <section className="tarjeta admin-pagos entra">
              <span className="siete siete-delgada" role="img" aria-label={COPYS.admin.graficoPagos(confirmados.length)}>
                {Array.from({ length: 7 }, (_, i) => (
                  <span
                    key={i}
                    className={`siete-barra ${
                      i < confirmadosLimpios
                        ? 'bg-verde'
                        : i < confirmadosLimpios + conParte.length
                          ? 'bg-ambar-tira'
                          : i < confirmados.length + avisados.length
                            ? 'bg-verde-tira'
                            : 'bg-neutro-barra'
                    }`}
                    style={{ ['--i' as string]: i }}
                  />
                ))}
              </span>
              {!hayPagosQueAtender && (
                <p className="tipo-cuerpo-medio text-gris admin-al-dia">{COPYS.admin.pagosAlDia}</p>
              )}
              <ul className="lista sin-linea-arriba admin-pagos-lista">
                {[...avisados, ...sinAviso, ...conParte].map((p) => (
                  <RegistrarPago key={p.dpto} pago={p} mes={mesPub} />
                ))}
                {confirmadosLimpios > 0 && (
                  <li>
                    <details className="admin-recogido">
                      <summary className="fila admin-recogido-resumen">
                        <span className="num-dpto num-dpto-hecho" aria-hidden="true">
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M5 13l4 4L19 7" />
                          </svg>
                        </span>
                        <span className="fila-texto">
                          <span className="tipo-cuerpo-lista text-gris">{COPYS.admin.confirmados(confirmadosLimpios)}</span>
                          <span className="tipo-contexto text-gris fila-detalle">
                            {enumerar(confirmados.filter((p) => p.falta <= 0).map((p) => p.dpto))}
                          </span>
                        </span>
                        <span className="admin-recogido-flecha"><Flecha /></span>
                      </summary>
                      <ul className="lista admin-recogido-lista">
                        {confirmados
                          .filter((p) => p.falta <= 0)
                          .map((p) => (
                            <li key={p.dpto} className="fila">
                              <span className="num-dpto num-dpto-hecho">{p.dpto}</span>
                              <span className="fila-texto">
                                <span className="tipo-cuerpo-lista truncate">{p.nombre}</span>
                                <span className="tipo-contexto text-gris fila-detalle">
                                  {COPYS.pagos.detalleConfirmado(p.cuota === null ? '—' : fmt(p.cuota), fechaCorta(p.fecha))}
                                </span>
                              </span>
                            </li>
                          ))}
                      </ul>
                    </details>
                  </li>
                )}
              </ul>
            </section>
          </>
        )}

        {/* 3 · Herramientas */}
        <h2 className="tipo-titulo-seccion titulo-seccion entra">{COPYS.admin.herramientas}</h2>
        <ul className="tarjeta tarjeta-lista lista entra">
          {datos.publicados.length > 0 && (
            <Acceso
              titulo={COPYS.correccion.corregirMes}
              nota={COPYS.admin.notaCorregir}
              tono="bg-terra-suave text-terra-oscuro"
              onClick={() => abrir('corregir')}
              icono={<path d="M4 20h4L19 9l-4-4L4 16v4zM13 7l4 4" />}
            />
          )}
          <Acceso
            titulo={COPYS.admin.accesoFijos}
            nota={COPYS.admin.notaFijos(fijosActivos.length, fmt(fijosActivos.reduce((s, g) => s + (g.monto ?? 0), 0)))}
            tono="bg-neutro-suave text-tinta"
            onClick={() => abrir('gastos-fijos')}
            icono={<path d="M5 7h14M5 12h14M5 17h9" />}
          />
          <Acceso
            /* `04` lo lista como «Cargos adicionales y créditos»: lo que se
               aplica todos los meses hasta que alguien lo cambie. El ícono es
               un más y un menos —un cargo suma, un crédito resta—, no el del
               lavado, que hoy es solo el único que hay. */
            titulo={COPYS.admin.accesoCargos}
            nota={datos.lavado ? COPYS.admin.notaCargos(datos.lavado.concepto, datos.lavado.dpto) : COPYS.admin.notaSinCargos}
            tono="bg-agua-suave text-agua-texto"
            onClick={() => abrir('cargos')}
            icono={<path d="M7 4v6M4 7h6M14 17h6M5 19L19 5" />}
          />
          {datos.publicados.length > 1 && (
            <Acceso
              titulo={COPYS.admin.accesoPagosPasados}
              nota={COPYS.admin.notaPagosPasados}
              tono="bg-verde-suave text-verde-oscuro"
              onClick={() => abrir('confirmar-pagos')}
              icono={
                <>
                  <rect x="4" y="5" width="16" height="15" rx="3" />
                  <path d="M4 10h16M9 3v4M15 3v4" />
                </>
              }
            />
          )}
          <Acceso
            titulo={COPYS.admin.accesoExportar}
            nota={COPYS.admin.notaExportar}
            tono="bg-neutro-suave text-tinta"
            onClick={() => abrir('export')}
            icono={<path d="M12 4v11M7 11l5 5 5-5M5 20h14" />}
          />
        </ul>

        <section className="admin-seccion-final">
          {/* El estado de Bob, a la vista.

              No es decoración: el modo de Bob no se nota desde fuera —el catálogo
              responde a todo y nunca falla—, así que un Bob apagado por una
              variable de entorno se ve igual que uno encendido, solo que peor.
              Pasó en producción. Aquí se lee de un vistazo, sin entrar a Vercel. */}
          <p className="tipo-contexto text-gris admin-estado-bob">
            Bob responde{' '}
            {datos.bob.modo === 'deepseek' ? 'con el modelo' : 'solo con el catálogo'}.{' '}
            {datos.bob.porQue}
          </p>
          <button type="button" onClick={() => salir()} className="boton-texto text-gris admin-salir">
            Salir de administración
          </button>
        </section>
      </div>
    </div>
  )
}

/** «101, 202 y 502». */
function enumerar(ids: readonly string[]): string {
  if (ids.length <= 1) return ids.join('')
  return `${ids.slice(0, -1).join(', ')} y ${ids[ids.length - 1]}`
}

/** Una herramienta: ícono suave de color, título, qué hay dentro y la flecha. */
function Acceso({
  titulo,
  nota,
  tono,
  onClick,
  icono,
}: {
  titulo: string
  nota: string
  tono: string
  onClick: () => void
  icono: ReactNode
}) {
  return (
    <li>
      <button type="button" onClick={onClick} className="fila fila-toque admin-acceso">
        <span className={`icono-suave ${tono}`} aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            {icono}
          </svg>
        </span>
        <span className="fila-texto">
          <span className="tipo-cuerpo-lista">{titulo}</span>
          <span className="tipo-contexto text-gris fila-detalle">{nota}</span>
        </span>
        <Flecha />
      </button>
    </li>
  )
}

async function salir() {
  await fetch('/api/admin/pin', { method: 'DELETE' })
  window.location.href = '/'
}
