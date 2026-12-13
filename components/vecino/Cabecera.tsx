import type { ReactNode } from 'react'

/**
 * La cabecera de las tres pestañas: una línea chica de contexto, el título y,
 * a la derecha, una sola acción (la campana en Inicio, el engranaje en Mis
 * pagos). Igual en las tres para que cambiar de pestaña no mueva nada.
 */
export function Cabecera({ sobre, titulo, accion }: { sobre: string; titulo: string; accion?: ReactNode }) {
  return (
    <header className="cabecera">
      <div className="min-w-0">
        <p className="tipo-contexto text-gris cabecera-sobre">{sobre}</p>
        <h1 className="tipo-titulo-pantalla">{titulo}</h1>
      </div>
      {accion}
    </header>
  )
}
