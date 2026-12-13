/**
 * El adaptador de DeepSeek. Fase 8 §8.1.
 *
 * La API de DeepSeek es compatible con la de OpenAI, así que esto es un
 * `fetch` a `/chat/completions` con herramientas. **No hay SDK**: una
 * dependencia más para tres campos de JSON no se paga sola, y el adaptador
 * entero cabe en una pantalla.
 *
 * Lo que este fichero **no** hace: decidir si la respuesta se publica. De eso
 * se encarga `index.ts`, que aplica las guardas. Aquí solo se habla con el
 * modelo y se devuelve lo que dijo, tal cual, junto con las herramientas que
 * llamó por el camino.
 *
 * El tiempo de espera es **de la conversación entera**, no de cada petición: el
 * modelo puede dar tres vueltas de herramientas, y tres vueltas de 7 segundos
 * son 21 con el vecino mirando una pantalla quieta. Fase 8 §8.4.5 marca 8
 * segundos y son 8 en total.
 */

import { HERRAMIENTAS, herramienta } from './herramientas'
import { promptDelSistema } from './prompt'
import { MAX_TURNOS, MAX_TURNO, type Contexto, type Llamada, type Turno } from './tipos'

/** Fase 8 §8.4.5. Pasado esto se cae al determinista. */
export const PLAZO_MS = 8_000

/** Cuántas veces se le deja pedir herramientas antes de exigirle que redacte. */
const MAX_VUELTAS = 4

/**
 * `??` no basta aquí: solo cae al valor por defecto con `null`/`undefined`, y
 * una variable de entorno **puesta pero vacía** (`DEEPSEEK_URL=""` en Vercel,
 * copiado tal cual de `.env.example`) es una cadena vacía, no `undefined`.
 * Con `??` esto quedaba en `''` y cada petición intentaba pedir
 * `fetch('/chat/completions')` —una URL relativa, que en el servidor no
 * tiene página desde la que resolverse—. El error real, visto en los logs de
 * Vercel: `Failed to parse URL from /chat/completions`. Nunca era la clave,
 * ni el modelo: la petición ni siquiera salía.
 *
 * Es una función, no una constante fijada al cargar el módulo, por lo mismo
 * que `modoDeBob()` en `index.ts` lee `process.env` en cada llamada: así se
 * puede probar con `DEEPSEEK_URL` puesta a mano, sin recargar el módulo.
 */
function urlBase(): string {
  return process.env.DEEPSEEK_URL || 'https://api.deepseek.com'
}

/**
 * El modelo.
 *
 * `deepseek-chat` —el nombre de antes, pensado para no quedarse anclado a una
 * versión— dejó de resolver el 24 de julio de 2026: DeepSeek lo retiró junto
 * con `deepseek-reasoner` y desde entonces cualquier petición con ese nombre
 * contesta con un error, no con el modelo vigente. Con eso, Bob nunca llegó a
 * hablar con el modelo real en producción: cada pregunta fallaba y caía al
 * catálogo determinista, en silencio, exactamente como está pensado que caiga
 * cuando el modelo no contesta — así que nadie vio un error, solo un Bob que
 * nunca usaba la clave que sí tenía puesta.
 *
 * `deepseek-v4-flash` fue el primer reemplazo que se probó, y es exactamente
 * la misma trampa un paso más tarde: el modelo detrás de ese nombre **también**
 * se retiró, y solo se acepta como alias temporal de compatibilidad. El nombre
 * vigente, según la documentación oficial de DeepSeek, es `deepseek-flash`.
 * Mismo esquema de petición y respuesta, mismo soporte de herramientas, sin
 * cambios en el resto de este fichero —el problema nunca fue el código, fue
 * quedarse con un nombre fijo en un API que renombra su modelo vigente cada
 * pocos meses—. `DEEPSEEK_MODELO` sigue para fijar una versión cuando haga
 * falta reproducir una respuesta.
 *
 * Y el mismo `||` que en `urlBase()`, por la misma razón: una
 * `DEEPSEEK_MODELO=""` puesta y vacía en Vercel no debe ganarle al nombre
 * vigente de arriba.
 */
function modelo(): string {
  return process.env.DEEPSEEK_MODELO || 'deepseek-flash'
}

interface MensajeChat {
  role: 'system' | 'user' | 'assistant' | 'tool'
  content: string | null
  tool_calls?: { id: string; type: 'function'; function: { name: string; arguments: string } }[]
  tool_call_id?: string
}

export class SinClave extends Error {}
export class PlazoAgotado extends Error {}

/**
 * `max_tokens` cortó al modelo a mitad de la frase.
 *
 * Encontrado probando contra producción, no inventado: con el tope en 300,
 * «qué hay en mi departamento» devolvió `"Junio en el 401 sale S/ 364"`,
 * cortado antes de los centavos, con un 200 y un JSON válido —el vecino
 * habría visto justo eso—. `pedir` nunca miraba `finish_reason`, así que una
 * respuesta cortada por el límite de tokens se publicaba igual que una
 * completa. No se corrige el texto a medias: se trata como cualquier otra
 * caída del modelo, y `index.ts` cae al determinista, que sí termina sus
 * frases.
 *
 * Esto sigue siendo la red de seguridad aunque {@link MAX_TOKENS_RESPUESTA}
 * haya crecido: un tope más alto baja cuánto se corta, pero no lo elimina —
 * el modelo puede seguir yéndose más largo de lo esperado, sobre todo en una
 * vuelta que además está razonando qué herramienta llamar—.
 */
export class RespuestaCortada extends Error {}

/**
 * Cuánto se le deja escribir al modelo por vuelta.
 *
 * Antes eran 300, puestos para una respuesta de dos frases y nada más. El
 * problema es que **el mismo tope se aplica a toda vuelta**, incluidas las
 * que solo piden una herramienta —una llamada de función más su
 * razonamiento puede ya andar cerca de 300— y las respuestas más ricas que
 * ganó Bob esta sesión (la proactiva de `default`, las explicaciones de
 * pantalla): esas de verdad necesitaban más de 300 y el tope las cortaba,
 * tirando una respuesta buena a la basura para caer al catálogo más simple.
 *
 * 1000 no es una invitación a escribir más largo —«Dos frases como mucho»
 * sigue en el prompt, y `aDosFrases` sigue recortando después—: es margen
 * para que una vuelta con herramienta o una respuesta genuinamente más
 * completa no choque contra el tope por las puras. El costo de dejar
 * margen de sobra es mínimo: `max_tokens` es un tope, no una cuota fija, y
 * el modelo solo gasta lo que escribe.
 */
const MAX_TOKENS_RESPUESTA = 1000

/** Lo mínimo que tiene que quedar del plazo para pedirle al modelo que corrija. */
const MARGEN_CORRECCION_MS = 2_500

/** `true` si hay clave. Sin clave no se intenta siquiera. */
export function hayClave(): boolean {
  return !!process.env.DEEPSEEK_API_KEY
}

/**
 * Le pregunta al modelo y devuelve lo que redactó, con sus llamadas.
 *
 * @throws {SinClave} si falta `DEEPSEEK_API_KEY`.
 * @throws {PlazoAgotado} si la conversación pasa de {@link PLAZO_MS}.
 */
export async function preguntarADeepseek(
  texto: string,
  contexto: Contexto,
  historial: readonly Turno[] = [],
  /**
   * Quien llama revisa el borrador y, si no vale, dice por qué.
   *
   * Devuelve `null` si el texto se puede publicar, o la corrección que hay que
   * pedirle al modelo. **Se le da una sola oportunidad**: si el segundo intento
   * tampoco vale, sale tal cual y `index.ts` lo descarta como siempre.
   *
   * Existe porque, medido con preguntas reales, una de cada cinco respuestas se
   * tiraba entera por una cifra que el modelo había sumado o promediado a mano
   * —correcta, pero sin herramienta detrás—, y el vecino recibía la respuesta
   * del catálogo a otra pregunta. Decirle cuál es la cifra y dejarle rehacerla
   * cuesta un par de segundos y casi siempre lo arregla.
   */
  revisar?: (texto: string, llamadas: Llamada[]) => string | null,
): Promise<{ texto: string; llamadas: Llamada[] }> {
  const clave = process.env.DEEPSEEK_API_KEY
  if (!clave) throw new SinClave('Falta DEEPSEEK_API_KEY.')

  const limite = Date.now() + PLAZO_MS
  const llamadas: Llamada[] = []
  /**
   * El hilo de la conversación.
   *
   * Sin esto, cada pregunta llegaba sola y «¿y el mes pasado?» no tenía con qué
   * resolverse: Bob no había visto la pregunta anterior. Se mandan los últimos
   * turnos, recortados, y **sin las llamadas a herramienta de antes**: lo que
   * se recupera es de qué se estaba hablando, no las cifras, que se vuelven a
   * pedir. Así una cifra vieja no se cuela en una respuesta nueva.
   */
  const previos: MensajeChat[] = historial
    .slice(-MAX_TURNOS)
    .map((t) => ({ role: t.de === 'bob' ? 'assistant' : 'user', content: t.texto.slice(0, MAX_TURNO) }))

  const mensajes: MensajeChat[] = [
    { role: 'system', content: promptDelSistema(contexto) },
    ...previos,
    { role: 'user', content: texto },
  ]

  let corregido = false
  for (let vuelta = 0; vuelta < MAX_VUELTAS; vuelta++) {
    const respuesta = await pedir(mensajes, clave, limite, vuelta === MAX_VUELTAS - 1)
    const pedidas = respuesta.tool_calls ?? []
    if (pedidas.length === 0) {
      const borrador = (respuesta.content ?? '').trim()
      const correccion = !corregido && borrador && revisar ? revisar(borrador, llamadas) : null
      // Sin tiempo para otra vuelta no se intenta: mejor la reserva que un
      // vecino mirando tres puntos hasta que salte el plazo.
      if (!correccion || limite - Date.now() < MARGEN_CORRECCION_MS || vuelta === MAX_VUELTAS - 1) {
        return { texto: borrador, llamadas }
      }
      corregido = true
      mensajes.push({ role: 'assistant', content: borrador })
      mensajes.push({ role: 'user', content: correccion })
      continue
    }
    mensajes.push({ role: 'assistant', content: respuesta.content ?? null, tool_calls: pedidas })
    for (const p of pedidas) {
      const resultado = await ejecutar(p.function.name, p.function.arguments, contexto, llamadas)
      mensajes.push({ role: 'tool', tool_call_id: p.id, content: JSON.stringify(resultado) })
    }
  }

  // Agotó las vueltas pidiendo herramientas y nunca redactó. Se trata como una
  // respuesta vacía: `index.ts` cae al determinista.
  return { texto: '', llamadas }
}

/**
 * Redactar un texto que **se dispara solo**, sin herramientas.
 *
 * Los momentos automáticos no le piden nada a la base: la pantalla ya calculó
 * lo que hay que decir y se lo pasa en `datos`. Dejarle llamar a herramientas
 * aquí serían siete consultas por pantalla que nadie pidió, y encima con el
 * riesgo de que traiga una cifra de otro mes y la mezcle con la que se está
 * enseñando.
 *
 * Por eso esto es **una sola vuelta, sin `tools`**: se le da el dato y se le
 * pide la frase. Lo que escriba pasa después por las mismas guardas, y los
 * números se verifican contra estos mismos `datos`.
 *
 * @throws {SinClave} si falta `DEEPSEEK_API_KEY`.
 * @throws {PlazoAgotado} si tarda más de {@link PLAZO_MS}.
 */
export async function redactarConDeepseek(
  peticion: string,
  datos: Record<string, unknown>,
  contexto: Contexto,
): Promise<string> {
  const clave = process.env.DEEPSEEK_API_KEY
  if (!clave) throw new SinClave('Falta DEEPSEEK_API_KEY.')

  const mensajes: MensajeChat[] = [
    { role: 'system', content: promptDelSistema(contexto) },
    {
      role: 'user',
      content: [
        peticion,
        '',
        'Estos son los datos, y son los únicos que puedes usar:',
        JSON.stringify(datos),
        '',
        'Escribe solo la frase, sin comillas y sin presentarte. Ninguna cifra que no esté arriba.',
      ].join('\n'),
    },
  ]
  // `true` en `ultima`: así `pedir` manda la petición **sin herramientas**, que
  // es justo lo que hace falta. Una sola vuelta, y el plazo entero para ella.
  const r = await pedir(mensajes, clave, Date.now() + PLAZO_MS, true)
  return (r.content ?? '').trim()
}

/**
 * Ejecuta una herramienta y deja constancia.
 *
 * Una herramienta que no existe **no revienta la conversación**: se le devuelve
 * al modelo un error legible para que rectifique. Que el modelo se invente un
 * nombre de función es esperable; que eso tumbe la respuesta del vecino, no.
 */
async function ejecutar(
  nombre: string,
  argumentosCrudos: string,
  contexto: Contexto,
  llamadas: Llamada[],
): Promise<unknown> {
  const h = herramienta(nombre)
  let argumentos: Record<string, unknown> = {}
  try {
    // Los argumentos los serializa el modelo; `JSON.parse` da `any`, y se tratan
    // como diccionario. Cada herramienta valida lo suyo con Zod al ejecutarse.
    argumentos = argumentosCrudos ? (JSON.parse(argumentosCrudos) as Record<string, unknown>) : {}
  } catch {
    argumentos = {}
  }
  if (!h) return { error: `No existe la herramienta ${nombre}.` }
  const t = Date.now()
  try {
    const resultado = await h.ejecutar(argumentos, contexto)
    llamadas.push({ herramienta: nombre, argumentos, resultado, ms: Date.now() - t })
    return resultado
  } catch (e) {
    const error = { error: e instanceof Error ? e.message : String(e) }
    llamadas.push({ herramienta: nombre, argumentos, resultado: error, ms: Date.now() - t })
    return error
  }
}

/** Una vuelta contra la API, con lo que quede del plazo. */
async function pedir(
  mensajes: MensajeChat[],
  clave: string,
  limite: number,
  ultima: boolean,
): Promise<MensajeChat> {
  const queda = limite - Date.now()
  if (queda <= 0) throw new PlazoAgotado('DeepSeek tardó más de lo que se le da.')

  const corte = new AbortController()
  const alarma = setTimeout(() => corte.abort(), queda)
  try {
    const r = await fetch(`${urlBase()}/chat/completions`, {
      method: 'POST',
      signal: corte.signal,
      headers: { 'content-type': 'application/json', authorization: `Bearer ${clave}` },
      body: JSON.stringify({
        model: modelo(),
        messages: mensajes,
        // En la última vuelta se le quitan las herramientas: o redacta con lo
        // que ya tiene, o no hay respuesta.
        tools: ultima ? undefined : HERRAMIENTAS.map(comoFuncion),
        temperature: 0.2,
        max_tokens: MAX_TOKENS_RESPUESTA,
      }),
    })
    if (!r.ok) throw new Error(`DeepSeek respondió ${r.status}.`)
    const cuerpo = (await r.json()) as {
      choices?: { message?: MensajeChat; finish_reason?: string }[]
    }
    const elegida = cuerpo.choices?.[0]
    const mensaje = elegida?.message
    if (!mensaje) throw new Error('DeepSeek devolvió una respuesta sin mensaje.')
    // Cortada por `max_tokens`: ni el texto ni los argumentos de una
    // herramienta a medias son publicables. Ver `RespuestaCortada`.
    if (elegida.finish_reason === 'length') {
      throw new RespuestaCortada('DeepSeek cortó la respuesta por max_tokens.')
    }
    return mensaje
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') {
      throw new PlazoAgotado('DeepSeek tardó más de lo que se le da.')
    }
    throw e
  } finally {
    clearTimeout(alarma)
  }
}

function comoFuncion(h: (typeof HERRAMIENTAS)[number]) {
  return {
    type: 'function' as const,
    function: { name: h.nombre, description: h.descripcion, parameters: h.parametros },
  }
}
