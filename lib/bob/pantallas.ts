/**
 * Qué hay en cada pantalla, escrito para que Bob lo pueda decir.
 *
 * Pedido del usuario: si alguien pregunta por la app en sí —«¿qué hay en Mi
 * departamento?», «no entiendo la pantalla de Historial»—, Bob debería saber
 * responder eso también, no solo cifras. Esto es la parte de la app que
 * cualquier vecino puede ver, sin PIN: los tres destinos de la barra
 * inferior, más las hojas que Bob mismo enlaza en `lleva`. El panel de
 * administración y sus hojas —cierre, corregir, exportar, cargos— no están
 * aquí a propósito: piden PIN, y explicarlas a quien no administra no ayuda a
 * nadie.
 *
 * Mismo patrón que `procedimientos.ts`, por la misma razón: escrito aparte del
 * prompt para que Bob lo diga sin exponerse a la guarda de números por una
 * cifra de más («las 7 cuotas», «los 3 meses»).
 */

/** Una pantalla o una hoja que cualquier vecino puede abrir. */
export interface Pantalla {
  /** El identificador con el que se pide. */
  clave: string
  /** Cómo lo nombraría un vecino. Sirve para encontrarla por texto. */
  seDiceAsi: readonly string[]
  /** Una frase: qué hay ahí. */
  queEs: string
}

export const PANTALLAS: readonly Pantalla[] = [
  {
    clave: 'inicio',
    seDiceAsi: ['inicio', 'la pantalla principal', 'la portada', 'la primera pantalla'],
    queEs:
      'Tu cuota del mes y el botón para pagarla, por dónde va tu pago, y el mes en corto: qué cambió frente ' +
      'al anterior, tu agua, cuántos ya pagaron y cuánto hay en la cuenta del edificio.',
  },
  {
    // «El mes» e «Historial» eran dos pestañas y ahora son esta: quien las
    // busque por el nombre de antes tiene que llegar aquí.
    clave: 'edificio',
    seDiceAsi: [
      'edificio',
      'la pestana edificio',
      'la pestana del edificio',
      'el mes',
      'la pestana el mes',
      'la pestana del mes',
      'el historial',
      'la pestana de historial',
      'la pestana historial',
      'todo el ano',
    ],
    queEs:
      'Lo que es de los siete: cuánto costó mantener el edificio, quién ya pagó, en qué se gastó, el agua, ' +
      'cómo se repartió y cuánto hay guardado. Se ve por mes o todo el año junto.',
  },
  {
    // Antes «Mi departamento». Lo de los avisos del teléfono y cambiar de
    // departamento está detrás del engranaje.
    clave: 'mis-pagos',
    seDiceAsi: [
      'mis pagos',
      'la pestana mis pagos',
      'mi historial de pagos',
      'ver mis pagos',
      'mi departamento',
      'mi depa',
      'mi dpto',
    ],
    queEs:
      'Tu historia: tu cuota mes a mes, por qué cambió frente al mes anterior, tu agua y cada pago con su ' +
      'constancia. El engranaje de arriba guarda los avisos del teléfono y cambiar de departamento.',
  },
  {
    clave: 'avisos',
    seDiceAsi: ['avisos', 'las notificaciones', 'la campanita'],
    queEs: 'Todo lo que se movió en el edificio: pagos confirmados, meses publicados, correcciones. Los siete ven lo mismo.',
  },
  {
    clave: 'como-se-calculo',
    seDiceAsi: [
      'de donde sale cada monto',
      'de donde sale mi cuota',
      'como se calculo',
      'como se calcula',
      'el desglose de mi cuota',
      'como se calcula mi cuota',
      'como sale mi cuota',
    ],
    queEs: 'El desglose completo de una cuota: cuánto es mantenimiento, cuánto agua, y si hay algún crédito a favor.',
  },
  {
    clave: 'mi-consumo',
    seDiceAsi: ['mi consumo de agua', 'mi historial de agua', 'ver mi consumo'],
    queEs: 'Tu consumo de agua mes a mes, con tu promedio del año.',
  },
  {
    clave: 'como-pagar',
    seDiceAsi: [
      'como pagar',
      'como pago',
      'como se paga',
      'donde pago',
      'donde deposito',
      'los datos para pagar',
      'la cuenta para depositar',
    ],
    queEs:
      'Dos pasos: los datos para transferir —el monto, la cuenta y el CCI, cada uno con su botón de copiar— ' +
      'y el aviso de que ya pagaste.',
  },
]

/** Minúsculas y sin tildes, igual que en `procedimientos.ts`. */
function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
}

/** Busca la pantalla que corresponde a un texto libre. Gana la coincidencia más larga. */
export function pantallaPara(texto: string): Pantalla | null {
  const t = normalizar(texto)
  let mejor: Pantalla | null = null
  let largo = 0
  for (const p of PANTALLAS) {
    for (const f of p.seDiceAsi) {
      if (t.includes(f) && f.length > largo) {
        largo = f.length
        mejor = p
      }
    }
  }
  return mejor
}

/**
 * ¿Esto suena a una pregunta sobre la app en sí, y no sobre una cifra?
 *
 * Hace falta esta señal aparte, como en `suenaAComo`: sin ella, «mi
 * departamento debe más que el mes pasado» dispararía la explicación de la
 * pantalla «Mi departamento» por la sola mención del nombre, en vez de la
 * pregunta de comparación que es de verdad.
 *
 * Amplia a propósito, no una lista corta de frases bien escritas: nadie
 * pregunta con la redacción prolija de un formulario. «Cómo pago», «de
 * dónde sale mi cuota», «no entiendo esta app» son la forma real en que
 * llega la pregunta, y cada una tiene que sonar a pregunta de pantalla
 * aquí. Lo que de verdad evita el falso positivo no es esta lista —cuanto
 * más amplia, mejor— sino que además haga falta `pantallaPara(t)` con un
 * resultado real: sin una pantalla reconocida, no pasa nada por más que
 * esto dé verdadero.
 */
export function suenaAPreguntaDePantalla(texto: string): boolean {
  const t = normalizar(texto)
  return /(que hay en\b|que es\b|que muestra\b|para que sirve\b|no entiendo\b|que puedo ver en\b|que veo en\b|como pago\b|como se paga\b|donde pago\b|como se calcula\b|como funciona\b|de donde sale\b)/.test(
    t,
  )
}
