/**
 * Las etiquetas de caché, qué escrituras las tiran, y el contador de escrituras.
 *
 * Vive en su propio módulo, sin importar nada de la app, porque lo usan a la
 * vez `prisma.ts` (que avisa cuando algo cambia) y `almanaque.ts`/`avisos.ts`
 * (que cachean con estas etiquetas). Si las constantes vivieran en cualquiera de
 * ellos, el otro cerraría un ciclo de importaciones.
 */

import type { Prisma } from '@prisma/client'

/** La foto del edificio: todo lo que entra en las cuentas. */
export const TAG_EDIFICIO = 'edificio'

/** Los avisos y cuáles leyó cada departamento (la campana, la pantalla Avisos). */
export const TAG_AVISOS = 'avisos'

export type Etiqueta = typeof TAG_EDIFICIO | typeof TAG_AVISOS

/**
 * **Qué caché tira una escritura en cada tabla.** Una tabla, una decisión.
 *
 * Antes cualquier escritura tiraba la foto entera del edificio —también una
 * pregunta a Bob, marcar avisos como leídos o activar las notificaciones—, y la
 * siguiente pantalla de cualquier vecino pagaba las nueve consultas de la foto:
 * 0,7 a 3 s desde Vercel hasta la base.
 *
 * El peligro de afinar esto es el contrario: que una tabla que SÍ entra en las
 * cuentas quede fuera, y un vecino vea una cuota vieja sin que nada se ponga
 * rojo. Por eso es un `Record` con **todos** los modelos de Prisma como claves:
 * añadir una tabla al esquema y no clasificarla aquí no compila. Y
 * `tests/integracion/invalidar-cache.test.ts` comprueba que cada tabla que lee
 * la foto (`almanaque.ts`) invalida `edificio`.
 *
 * En la duda, una tabla va con `edificio`: invalidar de más solo cuesta tiempo.
 */
export const INVALIDA: Record<Prisma.ModelName, readonly Etiqueta[]> = {
  // Lo que lee la foto del edificio (`leerCrudos` en almanaque.ts).
  Departamento: [TAG_EDIFICIO],
  Lectura: [TAG_EDIFICIO],
  Recibo: [TAG_EDIFICIO],
  GastoFijo: [TAG_EDIFICIO],
  GastoExtra: [TAG_EDIFICIO],
  ReasignacionAgua: [TAG_EDIFICIO],
  ReasignacionActivaEnMes: [TAG_EDIFICIO],
  Pago: [TAG_EDIFICIO],
  Cierre: [TAG_EDIFICIO],
  ConfiguracionEdificio: [TAG_EDIFICIO],
  // La campana y la pantalla de avisos.
  Aviso: [TAG_AVISOS],
  AvisoLeido: [TAG_AVISOS],
  // Nada que se enseñe a partir de una caché: el registro de cambios, los
  // intentos de PIN, las preguntas a Bob y las suscripciones a avisos push.
  Auditoria: [],
  IntentoPin: [],
  ConsultaBob: [],
  PushSubscription: [],
}

/** Todas las etiquetas: lo que se tira si una tabla no se reconoce. */
export const TODAS: readonly Etiqueta[] = [TAG_EDIFICIO, TAG_AVISOS]

/**
 * Cuántas escrituras de cada etiqueta han pasado por Prisma desde que arrancó
 * el proceso.
 *
 * No pretende ser exacto entre peticiones concurrentes: solo sirve para que
 * `responder()` sepa si *algo* de esa etiqueta se escribió mientras atendía esta
 * petición y vuelva a invalidar después del commit. Contar de más invalida de
 * más, que es el lado seguro; contar de menos no puede pasar porque solo sube.
 */
const escrituras: Record<Etiqueta, number> = { [TAG_EDIFICIO]: 0, [TAG_AVISOS]: 0 }

export function contarEscritura(etiqueta: Etiqueta): void {
  escrituras[etiqueta]++
}

export function selloDeEscrituras(): Readonly<Record<Etiqueta, number>> {
  return { ...escrituras }
}
