'use client'

import { useState } from 'react'
import { COPYS } from '@/lib/copys'

/**
 * «Avísales a los demás»: un mensaje listo para que el admin lo copie y lo pegue
 * en el grupo de WhatsApp, o lo abra directo con el botón.
 *
 * No manda nada solo: es la persona quien avisa. El push (cuando esté) es aparte;
 * esto funciona hoy, sin infraestructura, que es lo que un edificio de siete
 * vecinos con un grupo ya usa.
 */
export function AvisarWhatsapp({ mensaje }: { mensaje: string }) {
  const [copiado, setCopiado] = useState(false)

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(mensaje)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2500)
    } catch {
      // Algunos navegadores niegan el portapapeles sin gesto o sin HTTPS. El
      // mensaje está a la vista igual, así que se puede seleccionar a mano.
    }
  }

  const enlace = `https://wa.me/?text=${encodeURIComponent(mensaje)}`

  return (
    <section className="avisar">
      <h3 className="tipo-titulo-seccion titulo-seccion">{COPYS.avisar.titulo}</h3>
      <div className="tarjeta">
        {/* El mensaje como globo de chat: así se va a ver en el grupo. */}
        <p className="tipo-cuerpo-medio avisar-mensaje">{mensaje}</p>
        <a href={enlace} target="_blank" rel="noopener noreferrer" className="boton boton-noche avisar-wa">
          {COPYS.avisar.whatsapp}
        </a>
        <button type="button" onClick={copiar} className="boton-texto text-gris avisar-copiar" aria-live="polite">
          {copiado ? COPYS.avisar.copiado : COPYS.avisar.copiar}
        </button>
      </div>
    </section>
  )
}

/** La URL pública de la app, para que el mensaje lleve un enlace. */
export function urlApp(): string {
  // Si la variable no está puesta en el despliegue, la dirección es la que el
  // administrador tiene abierta: el mensaje nunca sale sin enlace.
  return process.env.NEXT_PUBLIC_APP_URL || (typeof window === 'undefined' ? '' : window.location.origin)
}
