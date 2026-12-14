'use client'

import { useMutation } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { COPYS } from '@/lib/copys'
import { esMesId, nombreMes } from '@/lib/calculo/mes'
import { useNumpad } from '@/components/Numpad'
import { Hoja } from './Hoja'
import { Fallo } from '@/components/ui/Fallo'
import { CifraFila } from '@/components/ui/CifraFila'
import { mensajeDeError } from '@/lib/errores-ui'

/**
 * `cargos` · Cargos y créditos activos. `04-cierre-del-mes.md`.
 *
 * Lo que se aplica todos los meses hasta que alguien lo cambie. Hoy solo hay uno:
 * el lavado del 401.
 *
 * Los gastos puntuales de un solo mes **no** están aquí: se añaden en el paso 5
 * del cierre, y son otra cosa.
 *
 * Cambiar el consumo **no reescribe el pasado**: al publicar un mes se congelan
 * sus m³. La hoja lo dice antes de que se toque el número, porque el efecto de
 * este botón llega a la cuota de siete personas.
 */
export function HojaCargos({
  lavado,
}: {
  lavado: { dpto: string; concepto: string; m3: number; desde: string } | null
}) {
  const { abrir } = useNumpad()
  const router = useRouter()

  /**
   * El mes desde el que aplica, en minúscula y dentro de la frase.
   *
   * `etiquetaMes` devuelve `'Mayo 2026'` con mayúscula —vale para un título, no
   * para el medio de una oración— y encima revienta la hoja entera si el valor
   * no tiene forma de mes. Aquí `desde` viene de la base como texto: se
   * comprueba antes de convertirlo, y si no lo es, la frase se calla en vez de
   * llevarse la pantalla por delante.
   */
  const desde =
    lavado && esMesId(lavado.desde)
      ? `${nombreMes(lavado.desde)} de ${lavado.desde.slice(0, 4)}`
      : null

  const cambiar = useMutation({
    mutationFn: async (m3: number) => {
      const r = await fetch('/api/reasignaciones', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ m3 }),
      })
      const cuerpo = await r.json()
      if (!r.ok) throw new Error(cuerpo.error ?? 'No se pudo guardar')
      return cuerpo
    },
    onSuccess: () => router.refresh(),
  })

  return (
    <Hoja titulo={COPYS.cargos.titulo}>
      <div className="hoja-cuerpo">
        <h2 className="tipo-titulo-hoja pagar-titulo">{COPYS.cargos.titulo}</h2>
        <p className="tipo-cuerpo-chico text-gris pagar-intro">{COPYS.cargos.intro}</p>

        {lavado ? (
          <section className="tarjeta cargo">
            <div className="cargo-cabeza">
              <span className="icono-suave bg-agua-suave text-agua-texto" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 3s6 6.5 6 10.5A6 6 0 0 1 6 13.5C6 9.5 12 3 12 3z" />
                </svg>
              </span>
              <span className="fila-texto">
                <span className="tipo-cuerpo-lista">{COPYS.cargos.nombre(lavado.concepto)}</span>
                <span className="tipo-contexto text-gris fila-detalle">
                  {COPYS.cargos.dptoYDesde(lavado.dpto, desde)}
                </span>
              </span>
              <span className="lectura-valor">
                <CifraFila valor={lavado.m3} />
                <span className="tipo-mono-etiqueta text-gris lectura-consumo">{COPYS.cargos.m3AlMes}</span>
              </span>
            </div>
            <p className="tipo-cuerpo-medio text-gris cargo-texto">{COPYS.cargos.lavadoTexto(lavado.dpto)}</p>
            <p className="tipo-contexto text-gris cargo-texto">{COPYS.cargos.noReescribe}</p>
            {cambiar.isError && <Fallo>{mensajeDeError(cambiar.error)}</Fallo>}
            <button
              type="button"
              onClick={() =>
                abrir({
                  etiqueta: COPYS.cargos.etiquetaTeclado(lavado.concepto, lavado.dpto),
                  valorInicial: lavado.m3,
                  decimales: true,
                  maxDecimales: 2,
                  sufijo: 'm³',
                  onOk: (m3) => cambiar.mutate(m3),
                })
              }
              className="boton boton-noche cargo-boton"
            >
              {COPYS.cargos.cambiarConsumo}
            </button>
          </section>
        ) : (
          <p className="tipo-cuerpo-menor text-gris">{COPYS.cargos.ninguno}</p>
        )}

        <p className="tipo-contexto text-gris cargos-nota">
          {lavado ? COPYS.cargos.noHayOtros : COPYS.cargos.noHayNinguno} {COPYS.cargos.deUnSoloMes}
        </p>
      </div>
    </Hoja>
  )
}
