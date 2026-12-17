/**
 * La versión de los datos que ve el vecino: una huella corta.
 *
 * El teléfono la pide **solo al volver a la app** (ver `DatosAlDia` en
 * layout-cliente.tsx) y la compara con la que tenía: si cambió, recién ahí se
 * piden de nuevo las pantallas. Sale de las mismas dos cachés que las pantallas
 * —la foto del edificio y los avisos—, así que con la caché al día no toca la
 * base: es una respuesta de unos cientos de bytes.
 */

import { almanaque } from './almanaque'
import { huellaAvisos } from './avisos'
import type { DptoId } from '@/lib/calculo/tipos'

/** FNV-1a de 32 bits: suficiente para notar un cambio, no es criptografía. */
function fnv(texto: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(36)
}

export async function versionDeLosDatos(dpto: DptoId | null): Promise<string> {
  const [foto, avisos] = await Promise.all([almanaque(), huellaAvisos(dpto)])
  return `${fnv(JSON.stringify(foto.crudos))}.${fnv(avisos)}`
}

/**
 * La misma huella, sin poder tumbar la página: la escribe el layout en cada
 * pantalla, y si la base no responde la pantalla tiene su propio manejo de
 * error; la huella simplemente no va.
 */
export async function versionParaLaPagina(dpto: DptoId | null): Promise<string | null> {
  try {
    return await versionDeLosDatos(dpto)
  } catch {
    return null
  }
}
