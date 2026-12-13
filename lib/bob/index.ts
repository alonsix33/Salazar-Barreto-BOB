/**
 * Bob. La única puerta. Fase 8 §8.1 y §8.4.
 *
 * Aquí se decide con qué se responde y, sobre todo, **qué respuesta se
 * publica**. Las cinco guardas duras del enunciado se cumplen en este fichero o
 * en los que importa, y ninguna vive en el prompt:
 *
 *  1. **Longitud.** `aDosFrases`, siempre, venga de donde venga el texto.
 *  2. **Sin escritura.** `herramientas.ts` solo importa lectores, y hay un test
 *     que comprueba que ahí no aparece un `create`, `update` ni `delete`.
 *  3. **Verificación de números.** `numerosInventados`. Si aparece una cifra que
 *     no salió de una herramienta llamada en esta conversación, la respuesta del
 *     modelo se descarta entera y se responde con el determinista.
 *  4. **Registro completo.** Pregunta, llamadas y respuesta, en `consulta_bob`.
 *  5. **Tiempo de espera y respaldo.** Ocho segundos; pasados, el determinista,
 *     y el vecino no ve un error.
 *
 * El vecino **nunca ve una caída**. Ve una respuesta más corta y sin
 * florituras, y ya. Que el modelo se haya caído es un problema nuestro, y sale
 * en la tabla de registro, no en su pantalla.
 */

import { prisma } from '@/lib/datos/prisma'
import { intencionDe, responderDeterminista } from './determinista'
import { hayClave, PlazoAgotado, RespuestaCortada, preguntarADeepseek } from './deepseek'
import { COPYS } from '@/lib/copys'
import { aDosFrases, conFilas, numerosInventados, separarFilas } from './guardas'
import { CAIDAS_DEL_MODELO, type Contexto, type Llamada, type MotivoCaida, type Respuesta, type Turno } from './tipos'

export type { Contexto, Respuesta } from './tipos'

/**
 * Con qué responde Bob. **La clave manda.**
 *
 * Antes hacían falta dos variables de acuerdo —`DEEPSEEK_API_KEY` y
 * `BOB_MODO=deepseek`—, y una implica a la otra: nadie paga una clave para no
 * usarla. En producción estaba la clave y no estaba `BOB_MODO`, así que Bob
 * contestaba con el catálogo, que responde a todo y nunca falla. No había error
 * en ningún sitio; solo un Bob más tonto de lo que debía, y ninguna forma de
 * notarlo desde fuera. Por eso `panelDeAdmin` publica ahora el modo y el motivo:
 * el estado de Bob se mira, no se deduce.
 *
 * Las tres reglas, en orden:
 *
 *  1. `BOB_SIN_MODELO` con cualquier valor → catálogo, aunque haya clave. Es el
 *     freno de mano explícito: para cortar el gasto sin borrar la clave.
 *  2. `BOB_MODO=deepseek` → modelo. Fuerza el camino aunque no haya clave, que
 *     es lo que necesitan los tests del caso «sin clave, ni lo intenta».
 *  3. Si no, **manda la clave**: con clave, el modelo; sin clave, el catálogo.
 *
 * `BOB_MODO=determinista` ya no apaga el modelo, y no es un descuido: era el
 * valor que `docs/DESPLIEGUE.md` mandaba poner antes de que existiera la clave,
 * y quedarse ahí callando a Bob es justo el fallo que esto arregla.
 */
export function modoDeBob(): 'determinista' | 'deepseek' {
  if (process.env.BOB_SIN_MODELO) return 'determinista'
  if (process.env.BOB_MODO === 'deepseek') return 'deepseek'
  return hayClave() ? 'deepseek' : 'determinista'
}

/** Por qué Bob está en el modo en el que está, en una frase para el panel. */
export function porQueEseModo(): string {
  if (process.env.BOB_SIN_MODELO) return 'BOB_SIN_MODELO está puesta: responde solo con el catálogo.'
  if (process.env.BOB_MODO === 'deepseek' && !hayClave()) {
    return 'BOB_MODO=deepseek pero falta DEEPSEEK_API_KEY: responde con el catálogo.'
  }
  if (hayClave()) return 'Hay DEEPSEEK_API_KEY: Bob responde con el modelo.'
  return 'No hay DEEPSEEK_API_KEY: Bob responde con el catálogo.'
}

/** Lo más largo que se acepta de una pregunta. Más que esto no es una pregunta. */
export const MAX_PREGUNTA = 400

export async function preguntarABob(
  texto: string,
  contexto: Contexto,
  historial: readonly Turno[] = [],
): Promise<Respuesta> {
  const arranque = Date.now()
  const respuesta = await resolver(texto, contexto, historial)
  await registrar(texto, contexto, respuesta, Date.now() - arranque)
  return respuesta
}

async function resolver(
  texto: string,
  contexto: Contexto,
  historial: readonly Turno[],
): Promise<Respuesta> {
  /**
   * El catálogo **no usa el hilo**, y es una limitación conocida, no un olvido.
   * Resuelve por palabras clave de la pregunta actual: para entender «¿y el mes
   * pasado?» haría falta arrastrar la intención anterior, y un catálogo que
   * adivina de qué se hablaba se equivoca de tema con cara de certeza. Sin
   * clave, Bob contesta cada pregunta por separado y lo hace bien.
   */
  if (modoDeBob() === 'determinista') return await conElCatalogo(texto, contexto, null)
  if (!hayClave()) return await conElCatalogo(texto, contexto, 'sin-clave')

  let llamadas: Llamada[] = []
  try {
    /**
     * El borrador se revisa **antes de darlo por terminado**, y si trae una
     * cifra sin herramienta detrás se le dice cuál y se le deja rehacerlo una
     * vez. Ver `revisar` en `deepseek.ts`.
     */
    const delModelo = await preguntarADeepseek(texto, contexto, historial, (borrador, hasta) => {
      const partes = separarFilas(borrador)
      const fuera = numerosInventados(conFilas(aDosFrases(partes.prosa), partes.filas), hasta)
      if (fuera.length === 0) return null
      return (
        `Esa respuesta no se puede publicar: ${fuera.join(', ')} no sale de ninguna herramienta que hayas ` +
        'llamado. Reescríbela usando solo cifras que te devolvieron. Si necesitas un total, un promedio o ' +
        'el mes más alto, llama a resumenDelAnio en vez de calcularlo. Si el dato no existe, dilo.'
      )
    })
    llamadas = delModelo.llamadas

    const { prosa, filas } = separarFilas(delModelo.texto)
    const dicho = aDosFrases(prosa)
    if (!dicho) return await conElCatalogo(texto, contexto, 'respuesta-vacia', llamadas)

    /**
     * **La guarda que impide que Bob invente cifras.**
     *
     * No se corrige la cifra ni se recorta la frase: se tira la respuesta
     * entera. Una respuesta con un número que no salió de ninguna herramienta
     * no tiene un error puntual —tiene un origen desconocido—, y no hay forma
     * de saber qué otra parte de la frase salió del mismo sitio. La lista se
     * revisa igual que el texto: una cifra inventada en una fila es la misma
     * cifra inventada.
     */
    const inventados = numerosInventados(conFilas(dicho, filas), llamadas)
    if (inventados.length > 0) {
      console.warn('[bob] cifras sin herramienta detrás:', inventados.join(', '))
      return await conElCatalogo(texto, contexto, 'numero-inventado', llamadas)
    }

    return {
      texto: dicho,
      filas,
      lleva: llevaSegun(llamadas),
      modo: 'deepseek',
      motivoCaida: null,
      llamadas,
    }
  } catch (e) {
    const motivo: MotivoCaida =
      e instanceof PlazoAgotado ? 'tiempo-agotado' : e instanceof RespuestaCortada ? 'respuesta-cortada' : 'error-del-modelo'
    console.warn('[bob] se cayó al determinista:', motivo, e instanceof Error ? e.message : e)
    return await conElCatalogo(texto, contexto, motivo, llamadas)
  }
}

/** El suelo. Nunca falla, y por eso todo lo demás puede fallar sin ruido. */
async function conElCatalogo(
  texto: string,
  contexto: Contexto,
  motivoCaida: MotivoCaida | null,
  llamadasPrevias: Llamada[] = [],
): Promise<Respuesta> {
  /**
   * **La reserva no contesta otra pregunta.**
   *
   * El catálogo entiende por palabras clave, y lo que no reconoce lo resuelve
   * contando la cuota del mes. Para un «ayuda» está bien: es adelantarse. Pero
   * cuando el modelo se cae en una pregunta concreta que el catálogo tampoco
   * entiende —«¿cuál fue el mes más caro?»—, esa cuota es la respuesta a algo
   * que nadie preguntó, dicha con toda la seguridad. Medido con preguntas
   * reales, pasaba en una de cada cinco.
   *
   * Ahí se dice la verdad: esa no salió. Es peor que una respuesta y mejor que
   * una respuesta equivocada.
   */
  if (motivoCaida && CAIDAS_DEL_MODELO.includes(motivoCaida) && esPreguntaConcreta(texto)) {
    return {
      texto: COPYS.bob.noSalio,
      filas: [],
      lleva: null,
      modo: 'determinista',
      motivoCaida,
      llamadas: llamadasPrevias,
    }
  }
  const r = await responderDeterminista(texto, contexto, llamadasPrevias)
  return {
    // El catálogo ya escribe en dos frases, pero se pasa por la misma guarda:
    // un límite que solo se aplica a una rama no es un límite.
    texto: aDosFrases(r.texto),
    filas: r.filas,
    lleva: r.lleva,
    modo: 'determinista',
    motivoCaida,
    llamadas: r.llamadas,
  }
}

/**
 * Una pregunta que el catálogo no reconoce y que pide algo puntual.
 *
 * «Ayuda», «hola» o «no entiendo esta app» no lo son: para esas, adelantarse
 * con el estado del pago sigue siendo lo más útil. Lo que las distingue es que
 * no preguntan nada en particular, y eso se nota en lo cortas que son o en que
 * dicen literalmente que no saben qué preguntar.
 */
export function esPreguntaConcreta(texto: string): boolean {
  if (intencionDe(texto) !== 'nada') return false
  const t = texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
  if (/\b(ayuda|ayudame|ayudar|no se|no entiendo|no comprendo|hola|buenas|gracias)\b/.test(t)) return false
  return t.split(/\s+/).filter(Boolean).length >= 4
}

/**
 * A qué pantalla lleva la respuesta, según **lo que Bob miró**.
 *
 * Antes se le preguntaba al catálogo, que volvía a clasificar la pregunta por
 * palabras clave y, cuando no la reconocía, mandaba a «Ver cómo pagar». Así
 * una explicación del agua terminaba con un enlace para transferir. La pista
 * buena no es la pregunta, es la herramienta: si se miró el consumo, la
 * pantalla que lo demuestra es la del agua. Manda la última que tenga pantalla.
 */
const PANTALLA_DE: Record<string, NonNullable<Respuesta['lleva']>> = {
  porQueCambio: { hoja: 'calculo', etiqueta: 'Ver de dónde sale cada monto' },
  explicaCuota: { hoja: 'calculo', etiqueta: 'Ver de dónde sale cada monto' },
  cuotaDe: { hoja: 'calculo', etiqueta: 'Ver de dónde sale cada monto' },
  gastosDe: { hoja: 'calculo', etiqueta: 'Ver de dónde sale cada monto' },
  calcularMes: { hoja: 'calculo', etiqueta: 'Ver de dónde sale cada monto' },
  consumoDe: { hoja: 'agua', etiqueta: 'Ver mi consumo mes a mes' },
  explicaLavado: { hoja: 'agua', etiqueta: 'Ver mi consumo mes a mes' },
  historialPagos: { hoja: 'pagos', etiqueta: 'Ver mis pagos' },
  balanceDe: { hoja: 'pagos', etiqueta: 'Ver mis pagos' },
  datosDeLaCuenta: { hoja: 'pagar', etiqueta: 'Ver cómo pagar' },
}

export function llevaSegun(llamadas: readonly Llamada[]): Respuesta['lleva'] {
  for (let i = llamadas.length - 1; i >= 0; i--) {
    const destino = PANTALLA_DE[llamadas[i]!.herramienta]
    if (destino) return destino
  }
  return null
}

/**
 * Guarda la conversación entera. Fase 8 §8.4.4.
 *
 * **Si el registro falla, la respuesta sale igual.** Se pensó al revés —no
 * responder sin poder auditar— y es peor: dejaría a Bob mudo por un problema de
 * base de datos que al vecino no le importa, y Bob solo lee. El fallo se ve en
 * el log del servidor.
 */
async function registrar(
  pregunta: string,
  contexto: Contexto,
  respuesta: Respuesta,
  ms: number,
): Promise<void> {
  try {
    await prisma.consultaBob.create({
      data: {
        dpto: contexto.dpto,
        mes: contexto.mes,
        esAdmin: contexto.esAdmin,
        pregunta,
        // Con su lista, si la lleva: lo que se audita es lo que se vio.
        respuesta: conFilas(respuesta.texto, respuesta.filas),
        modo: respuesta.modo,
        motivoCaida: respuesta.motivoCaida,
        llamadas: respuesta.llamadas as unknown as object[],
        ms,
      },
    })
  } catch (e) {
    console.error('[bob] no se pudo registrar la consulta:', e)
  }
}
