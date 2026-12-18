/**
 * TODOS los textos de pantalla, transcritos literalmente de
 * `mockup/03-pantallas.md`, `mockup/04-cierre-del-mes.md` y del prototipo.
 *
 * Están aquí y no repartidos por los componentes para que se vea que son
 * **contenido, no decoración**. Se escribieron y reescribieron para el tono
 * "vecino, no cobrador": no se mejoran, no se acortan, no se traducen.
 *
 * Auditado entero contra un filtro de "esto suena a IA" antes de avisar a los
 * siete: de ~234 textos, uno solo tenía algo que corregir (una raya larga
 * usada como inciso, en `cierre.notaIntro`). El resto ya estaba así de claro.
 *
 * Regla dura: **ningún valor interpolado se escribe fijo.** Los copys que
 * llevan un número son funciones que reciben el valor del cálculo. El caso
 * concreto es la línea del lavado: dice "Incluye 1.50 m³" y ese 1.50 viene del
 * motor. Este bug apareció dos veces durante el diseño.
 */

import { fmt, round2 } from './calculo/redondeo'
import type { MotivoLectura } from './calculo/correccion'
import type { EstadoPago } from './calculo/tipos'
import type { EstadoCuota } from './estados'
import { fechaCorta } from './formato'

/**
 * Los múltiplos en palabras, como los escribe `04`: *«cuatro veces tu promedio»*,
 * no *«4 veces»*. Fuera del rango vuelve a la cifra: *«14 veces»* se lee bien y
 * ninguna lista de palabras cubre un consumo que se disparó.
 */
const VECES: Record<number, string> = {
  // `muyAlto` exige pasar **estrictamente** del doble, así que "más" es exacto.
  2: 'más del doble de tu promedio',
  3: 'tres veces tu promedio',
  4: 'cuatro veces tu promedio',
  5: 'cinco veces tu promedio',
  6: 'seis veces tu promedio',
  7: 'siete veces tu promedio',
  8: 'ocho veces tu promedio',
  9: 'nueve veces tu promedio',
  10: 'diez veces tu promedio',
}

/** Los números que se escriben con letra en una frase. */
const EN_LETRAS: Record<number, string> = { 1: 'un', 2: 'dos', 3: 'tres', 4: 'cuatro', 5: 'cinco', 6: 'seis', 7: 'siete' }
const capital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

export const COPYS = {
  app: {
    nombre: 'Edificio Jr. Enrique Salazar Barreto',
    nombreCorto: 'Salazar Barreto',
    descripcion:
      'Las cuentas del edificio, abiertas. Cada cuota se abre y muestra cómo se calculó.',
    direccion: 'Jr. Enrique Salazar Barreto',
  },

  // La app es solo vertical: el teclado numérico, la navegación inferior y las
  // hojas están pensados para ese ancho. `@media (orientation: landscape)` la
  // cubre entera con esto en vez de dejar ver la interfaz descuadrada.
  giraElTelefono: {
    titulo: 'Gira tu teléfono',
    texto: 'Esta app se usa en vertical.',
  },

  /** `01` §7 · nunca "deudor", "moroso" ni "vencido". */
  estados: {
    'al-dia': 'Pagado',
    'sin-cobro': 'Nada que pagar',
    'sin-registrar': 'Pendiente',
    'en-verificacion': 'En verificación',
    'falta-parte': 'Falta una parte',
  } satisfies Record<EstadoCuota, string>,

  // ── El rediseño: tres pestañas y lo que dice cada una ──────────────────
  nav: { inicio: 'Inicio', edificio: 'Edificio', misPagos: 'Mis pagos', bob: 'Preguntar a Bob' },

  vecino: {
    depa: (dpto: string, nombre: string) => `Depa ${dpto} · ${nombre}`,
    edificio: 'Salazar Barreto',
    tu: 'Tú',
  },

  /** La tarjeta de la cuota, en Inicio. Una frase por estado. */
  cuota: {
    deEsteMes: 'Tu cuota de este mes',
    de: (mes: string) => `Tu cuota de ${mes}`,
    pagar: 'Pagar mi cuota',
    pagarLoQueFalta: 'Pagar lo que falta',
    mantenimiento: 'Mantenimiento del edificio',
    tuAgua: (m3: number) => `Tu agua · ${fmt(m3)}\u00A0m³`,
    lavado: (m3: number) => `Incluye ${fmt(m3)}\u00A0m³ del lavado de vehículo.`,
    credito: 'Descuento de este mes',
    saldoAFavor: 'Saldo a favor',
    deAntes: 'De otros meses pendientes',
    teToca: 'Te toca transferir',
    cubierta: 'Tu saldo a favor cubre esta cuota. No hace falta transferir.',
    porQue: '¿Por qué este monto?',
    alDia: 'Estás al día.',
    pagaste: (monto: string, fecha: string) => `Pagaste S/\u00A0${monto} · confirmado el ${fecha}`,
    verConstancia: 'Ver mi constancia',
    sinCobro: 'Nada que pagar.',
    sinCobroNota: 'Este mes tu cuota quedó en cero.',
    enVerificacion: (fecha: string) =>
      `Avisaste el ${fecha}. El edificio lo confirma contra el estado de cuenta; no tienes que hacer nada más.`,
    // `falta` es lo que de verdad falta: ya descuenta lo pagado de más en otros meses.
    // Si lo de más de otros meses cubre una parte, se dice: así la cuenta cuadra a la vista.
    faltaParte: (puso: string, cuota: string, falta: string, cubre: string | null) =>
      cubre === null
        ? `Pusiste S/\u00A0${puso} de S/\u00A0${cuota}. Te faltan S/\u00A0${falta}.`
        : `Pusiste S/\u00A0${puso} de S/\u00A0${cuota} y lo que tenías a favor cubre S/\u00A0${cubre}. Te faltan S/\u00A0${falta}.`,
    proximo: (mes: string) => `${mes} se publica cuando cierre el mes`,
    proximoNota: 'Te avisamos apenas salga tu cuota.',
  },

  /** Los tres pasos de un pago. Dicen dónde está, no cuánto falta. */
  seguimiento: {
    titulo: 'Cómo va tu pago',
    publicado: 'Se publicó el mes',
    pendiente: 'Pago pendiente',
    faltaParte: 'Falta una parte del pago',
    avisado: 'Avisaste que ya pagaste',
    confirmacion: 'Confirmación del edificio',
    confirmado: 'Pago confirmado por el edificio',
    hecho: 'Hecho.',
    ahora: 'En este paso.',
    falta: 'Todavía no.',
  },

  enCorto: {
    titulo: (mes: string) => `Tu ${mes}, en corto`,
    frenteA: (mes: string) => `Frente a ${mes}`,
    primerMes: 'Es tu primer mes publicado',
    primerMesNota: 'Desde el próximo te contamos qué cambió.',
    tuAgua: 'Tu agua',
    m3: (m3: number) => `${fmt(m3)}\u00A0m³`,
    aguaIgual: 'Parecido a tu promedio.',
    aguaMenos: 'Un poco menos que tu promedio.',
    aguaMas: 'Un poco más que tu promedio.',
    aguaMuchoMenos: 'Bastante menos que tu promedio.',
    aguaMuchoMas: 'Bastante más que tu promedio.',
    aguaSinHistoria: 'Tu primer mes con lectura.',
    elEdificio: 'El edificio',
    pagaron: (n: number, total: number) => `${n} de ${total} pagaron`,
    todosAlDia: 'Todo el edificio al día.',
    faltan: (n: number) => (n === 1 ? 'Falta un departamento.' : `Faltan ${EN_LETRAS[n] ?? n} departamentos.`),
    enRevision: (n: number) =>
      n === 1 ? 'Uno espera confirmación.' : `${capital(EN_LETRAS[n] ?? String(n))} esperan confirmación.`,
    laCuenta: 'La cuenta del edificio',
    subio: (monto: string) => `Este mes subió S/\u00A0${monto}.`,
    bajo: (monto: string) => `Este mes bajó S/\u00A0${monto}.`,
    igual: 'Este mes quedó igual.',
    graficoAgua: 'Tu consumo de agua de los últimos meses',
    graficoPagos: 'Cuántos departamentos ya pagaron',
  },

  edificio: {
    titulo: 'Edificio',
    porMes: 'Por mes',
    todoElAnio: 'Todo el año',
    vista: 'Cómo ver el edificio',
    meses: 'Elegir mes',
    costo: 'Mantener el edificio costó',
    menosQue: (monto: string, mes: string) => `S/\u00A0${monto} menos que en ${mes}`,
    masQue: (monto: string, mes: string) => `S/\u00A0${monto} más que en ${mes}`,
    igualQue: (mes: string) => `Igual que en ${mes}`,
    sinComparar: 'Es el primer mes publicado',
    quienPago: 'Quién ya pagó',
    deSiete: (n: number, total: number) => `${n} de ${total}`,
    pagadoEl: (fecha: string) => `Pagado · ${fecha}`,
    operacion: (op: string) => `Operación ${op}`,
    enQueSeGasto: 'En qué se gastó',
    cuantosGastos: (n: number) => (n === 1 ? '1 gasto' : `${n} gastos`),
    verGastos: (n: number) => (n === 1 ? 'Ver el gasto' : `Ver los ${n} gastos`),
    elAgua: 'El agua',
    recibo: (m3: number) => `El recibo llegó por ${m3}\u00A0m³`,
    deAgua: (monto: string) => `S/\u00A0${monto} de agua`,
    aguaNormal: (comun: string) =>
      `Cada departamento paga lo que marcó su medidor. Lo que no pasa por ningún medidor (${comun}\u00A0m³ de áreas comunes) se reparte entre los siete.`,
    aguaConLavado: (comun: string, lavado: string) =>
      `Cada departamento paga lo que marcó su medidor. Del resto, ${lavado}\u00A0m³ son del lavado de vehículo y ${comun}\u00A0m³ de áreas comunes, que se reparten entre los siete.`,
    aguaAjustada:
      'Este mes los medidores marcaron más que el recibo, así que el agua de cada uno se ajustó para que la suma dé exactamente lo facturado.',
    verCalculoAgua: 'Ver el cálculo del agua',
    graficoAgua: 'Agua de cada departamento este mes',
    reparto: 'Cómo se repartió entre los siete',
    repartoNota: 'La cuota de cada departamento y por qué.',
    laCuenta: 'La cuenta del edificio',
    guardado: 'Lo que hay guardado',
    entro: 'Entró este mes',
    salio: 'Salió este mes',
    saldoMesAMes: 'Saldo de la cuenta mes a mes',
    pocaHistoria: 'Con dos meses publicados aparece la curva.',
    // Todo el año
    costoDelAnio: (anio: string) => `Costo de mantener el edificio · ${anio}`,
    promedio: (monto: string) => `S/\u00A0${monto} al mes, en promedio`,
    masCaro: (mes: string) => `${mes} fue el mes más caro del año.`,
    unSoloMes: 'Con más meses publicados se podrá comparar.',
    graficoCosto: 'Costo del edificio mes a mes',
    aguaDelAnio: 'Agua del edificio',
    aguaPromedio: (m3: string) => `${m3}\u00A0m³ al mes, en promedio`,
    aguaMasAlta: (mes: string) => `${mes} fue el mes de más agua.`,
    graficoAguaAnio: 'Agua del edificio mes a mes',
    mesAMes: 'Mes a mes',
    todosPagaron: 'Todos pagaron',
    pagaron: (n: number, total: number) => `${n} de ${total} pagaron`,
    verMes: (mes: string) => `Ver ${mes}`,
  },

  gastos: {
    titulo: (mes: string) => `Gastos de ${mes}`,
    nota: 'Todo lo que se pagó para mantener el edificio.',
    anual: 'una parte del pago anual',
    porConfirmar: 'Por confirmar',
    extra: 'solo este mes',
    total: 'Total',
  },

  reparto: {
    titulo: 'Cómo se repartió',
    nota: 'El mantenimiento se reparte según el tamaño de cada departamento. El agua, según lo que marcó cada medidor.',
    fila: (mant: string, agua: string) => `mant. S/\u00A0${mant} + agua S/\u00A0${agua}`,
    conDescuento: (credito: string) => ` − descuento S/\u00A0${credito}`,
    losSiete: 'Los siete',
    redondeo: (centimos: number, sobra: boolean) =>
      `Entre los siete suma ${centimos === 1 ? 'un céntimo' : `${centimos} céntimos`} ${sobra ? 'más' : 'menos'} que el total por el redondeo.`,
    descuentos: (monto: string) => `La diferencia con el total son S/\u00A0${monto} de descuentos de este mes.`,
  },

  misPagos: {
    titulo: 'Mis pagos',
    ajustes: 'Ajustes',
    mesAMes: 'Tu cuota, mes a mes',
    enMes: (monto: string, mes: string) => `S/\u00A0${monto} en ${mes}`,
    llevas: (anio: number, monto: string, alDia: number, de: number) =>
      `En ${anio} llevas pagado S/\u00A0${monto} · ${alDia} de ${de} ${de === 1 ? 'mes' : 'meses'}.`,
    graficoCuota: 'Tu cuota mes a mes',
    tuAgua: 'Tu agua',
    esteMes: (m3: number) => `${fmt(m3)}\u00A0m³ este mes`,
    promedio: (m3: string) => `Tu promedio del año es ${m3}\u00A0m³.`,
    masAlto: (mes: string) => ` ${mes} fue tu mes más alto.`,
    verLecturas: 'Ver mis lecturas',
    graficoAgua: 'Tu agua mes a mes',
    lavado: 'Lavado de vehículo',
    aFavor: 'Tienes a favor',
    aFavorNota: 'Se descuenta sola de tu próxima cuota.',
    porPoner: 'Te falta poner',
    porPonerNota: 'Es la suma de lo que todavía no está confirmado.',
    tusPagos: 'Tus pagos',
    verAnteriores: 'Ver los meses anteriores',
    sinMonto: '—',
    fila: {
      'al-dia': (fecha: string) => `Pagado · ${fecha}`,
      'sin-cobro': () => 'Nada que pagar',
      'sin-registrar': () => 'Pendiente',
      'en-verificacion': (fecha: string) => `En verificación · avisaste el ${fecha}`,
      'falta-parte': () => 'Falta una parte',
    } satisfies Record<EstadoCuota, (fecha: string) => string>,
  },

  historial: {
    tituloAgua: (dpto: string) => `Tu consumo de agua · ${dpto}`,
    tituloPagos: (dpto: string) => `Historial de pagos · ${dpto}`,
    mesesDeLecturas: (n: number) => `${n} ${n === 1 ? 'mes de lecturas' : 'meses de lecturas'}`,
    mesesRegistrados: (n: number) => `${n} ${n === 1 ? 'mes registrado' : 'meses registrados'}`,
    cargando: 'Cargando…',
    noSePudo: 'No se pudo cargar. Revisa la conexión y vuelve a intentarlo.',
    vacio: 'Todavía no hay meses publicados. Aquí van a aparecer en cuanto se cierre el primero.',
    m3: (m3: string) => `${m3}\u00A0m³`,
    /** El detalle de la hoja del agua: solo lo que se pagó de agua, en soles. */
    aguaEnSoles: (soles: string) => `S/\u00A0${soles} de agua`,
    /** El monto de la fila en la hoja de pagos: la cuota del mes. */
    soles: (soles: string) => `S/\u00A0${soles}`,
    avisoEl: (fecha: string) => `Avisaste el ${fecha}`,
    pagasteYFalta: (pagado: string, falta: string, cubre: string | null) =>
      cubre === null
        ? `Pagaste S/\u00A0${pagado} · te faltan S/\u00A0${falta}`
        : `Pagaste S/\u00A0${pagado} · tu saldo a favor cubre S/\u00A0${cubre} · te faltan S/\u00A0${falta}`,
    confirmado: (fecha: string, op: string) => `Pagado · ${fecha} · op. ${op}`,
    pendiente: 'Pendiente',
  },

  recibo: {
    cabecera: (mes: string, dpto: string) => `${mes} · Depa ${dpto}`,
    tuParte: (porcentaje: string) => `Tu parte es el ${porcentaje} % del edificio.`,
    medidor: (antes: string, ahora: string) => `Tu medidor pasó de ${antes} a ${ahora}.`,
    compartir: 'Compartir constancia',
    copiada: 'Constancia copiada',
    noSePudoCompartir: 'Este navegador no deja compartir ni copiar. Haz una captura de pantalla de la constancia.',
    verGastos: (mes: string) => `Ver los gastos de ${mes}`,
    pagar: 'Pagar este mes',
    constancia: (d: { edificio: string; dpto: string; mes: string; monto: string; fecha: string; op: string | null }) =>
      `${d.edificio} · Depa ${d.dpto}\nCuota de ${d.mes}: S/\u00A0${d.monto}\nPago confirmado el ${d.fecha}${d.op ? ` · operación ${d.op}` : ''}`,
    noCargo: 'No pudimos cargar este mes. Revisa tu conexión y vuelve a intentarlo.',
    cargando: 'Cargando…',
  },

  ajustes: {
    avisos: 'Avisos en este teléfono',
    avisosNota: 'Te avisamos cuando sale tu cuota y cuando se confirma tu pago.',
    avisosNoDisponibles: 'Este navegador no puede recibir avisos.',
    // iPhone: los avisos solo existen con la app puesta en la pantalla de inicio.
    avisosIphone:
      'En iPhone los avisos funcionan con la app en tu pantalla de inicio: abre esta página en Safari, toca Compartir y luego «Agregar a inicio».',
    avisosSinConfigurar: 'Los avisos todavía no están activados para el edificio.',
    avisosBloqueados:
      'Dijiste que no a los avisos y el teléfono lo recuerda. Para cambiarlo: Ajustes del teléfono, Notificaciones, busca esta app y permítelas. Luego vuelve aquí.',
    activados: 'Activados',
    activar: 'Activar',
    activando: 'Activando…',
    desactivar: 'Desactivar',
    cambiar: 'Cambiar de departamento',
    administrar: 'Administrar el edificio',
    administrarNota: 'Pide una clave.',
  },

  pagar: {
    paso: (n: number) => `Paso ${n} de 2`,
    transfiere: 'Transfiere desde tu banco',
    transfiereNota: 'Copia los datos y haz la transferencia en la app de tu banco. Luego vuelve aquí.',
    monto: 'Monto a transferir',
    cuotaDe: (mes: string) => `Tu cuota de ${mes}`,
    faltaDe: (mes: string) => `Lo que falta de ${mes}`,
    siBanco: (banco: string) => `Si pagas desde el ${banco}`,
    siOtro: 'Si pagas desde otro banco',
    cuenta: (banco: string) => `Cuenta ${banco}`,
    cci: 'CCI',
    aNombreDe: (titular: string) => `A nombre de ${titular}.`,
    copiar: 'Copiar',
    copiado: 'Copiado',
    noSeCopio: 'No se pudo copiar. Mantén presionado el número para copiarlo.',
    copiarEl: (que: string) => `Copiar ${que}`,
    yaTransferi: 'Ya transferí',
    avisa: 'Avísale al edificio',
    avisaNota: 'Con tu aviso el mes deja de figurar como pendiente. Quien administra lo confirma contra el estado de cuenta.',
    resumen: (monto: string, mes: string) => `Transferiste S/\u00A0${monto} por ${mes}`,
    avisar: 'Avisar que ya pagué',
    avisando: 'Avisando…',
    volver: 'Volver a los datos',
    todaviaNo: 'Todavía no',
    entendido: 'Entendido',
    cargando: 'Cargando los datos de pago…',
    noCargo: 'No pudimos cargar los datos de pago. Revisa tu conexión y vuelve a intentarlo.',
  },

  recorrido: {
    saltar: 'Saltar',
    siguiente: 'Siguiente',
    empezar: 'Empezar',
    paso: (n: number) => `Paso ${n} de 3`,
    teToca: (monto: string) => `Te toca transferir S/\u00A0${monto}`,
    avisosTitulo: '¿Te avisamos cuando salga tu cuota?',
    avisosTexto: 'Un aviso al mes, y otro cuando se confirme tu pago. Nada más.',
    avisos: ['Sale tu cuota del mes', 'Se confirma tu pago'],
    siAvisame: 'Sí, avísame',
    ahoraNo: 'Ahora no',
    pasos: [
      {
        titulo: 'Tu cuota, clara.',
        texto: 'Cada mes ves cuánto te toca y por qué. Pagas desde tu banco y avisas con un toque.',
      },
      {
        titulo: 'Todo el edificio, a la vista.',
        texto: 'En qué se gastó, quién ya pagó y cuánto hay guardado. Los siete ven lo mismo.',
      },
      {
        titulo: 'Tu historia, mes a mes.',
        texto: 'Si un mes pagas más o menos, te decimos qué cambió.',
      },
    ],
  },

  carga: {
    noPudimos: 'No pudimos cargar esto',
    revisa: 'Revisa tu conexión. Tus datos están a salvo.',
    reintentar: 'Reintentar',
  },

  /**
   * El aviso de versión nueva. No dice "nueva versión disponible" porque eso es
   * lenguaje de app store: dice qué gana el vecino, que es ver lo último.
   */
  version: {
    hayNueva: 'Hay una versión nueva de la app.',
    actualizar: 'Actualizar',
    actualizando: 'Actualizando…',
  },

  // ── P0 · Elegir departamento ───────────────────────────────────────────
  onboarding: {
    marca: 'Salazar Barreto',
    titulo: '¿Cuál es tu departamento?',
    subtitulo: 'Las cuentas del edificio, claras.',
    entrar: 'Entrar',
    entrarComo: (dpto: string) => `Entrar como ${dpto}`,
    elige: 'Elige tu departamento',
  },


  // ── P1 · Inicio ────────────────────────────────────────────────────────
  inicio: {
    saludo: (dpto: string) => `Hola, ${dpto}`,
    tuCuota: (mes: string) => `Tu cuota de ${mes}`,
    comoSeCalculo: '¿Cómo se calculó?',
    yaPague: 'Ya pagué',
    mantenimiento: 'Mantenimiento',
    consumoAgua: (m3: number) => `Consumo de agua · ${fmt(m3)}\u00A0m³`,
    /** El 1.50 viene del cálculo. Si el admin lo cambia a 3, la frase dice 3.00. */
    incluyeLavado: (m3: number) =>
      `Incluye ${fmt(m3)}\u00A0m³ del lavado de vehículo, que salen del caño común.`,
    los7: 'Los 7 este mes',
    grupoAlDia: 'Al día',
    grupoAvisaron: 'Avisaron, falta confirmar',
    grupoSinAviso: 'Sin aviso todavía',
    /**
     * La leyenda de la barra de siete, por estado.
     *
     * Dice cosas distintas de `COPYS.estados` a propósito: la píldora habla del
     * mes de quien mira («En verificación») y la leyenda habla de los vecinos
     * («Por confirmar»). Es un `Record` y no tres claves sueltas para que
     * agregar un estado no compile hasta que tenga su palabra.
     */
    leyenda: {
      'al-dia': 'Al día',
      'en-verificacion': 'Por confirmar',
      'sin-registrar': 'Sin aviso',
      'sin-cobro': 'Sin nada que pagar',
      'falta-parte': 'Falta una parte',
    } satisfies Record<EstadoCuota, string>,
    tuDepartamento: 'Tu departamento',
    enQueSeGasto: 'En qué se gastó',
    facturaAguaCon: (m3: number) => `Factura de agua · ${m3}\u00A0m³`,
    restoGastos: (n: number) => `+ ${n} gastos más · total del mes`,
    laCuenta: 'La cuenta',
    recibido: 'Recibido',
    gastado: 'Gastado',
    /**
     * El contador del encabezado. `resueltos` es quien no debe nada: pagó y está
     * confirmado, **o** su cuota quedó en cero. Con el 501 condonado esto decía
     * «6 / 7» mientras Bob, dos centímetros más abajo, decía «los siete al
     * día»; el que estaba mal era el contador.
     */
    resumenPagos: (resueltos: number, avisados: number) =>
      avisados
        ? `${resueltos} listos · ${avisados} por confirmar`
        : `${resueltos} / 7`,
    /**
     * Lo que oye un lector de pantalla en vez de siete rectángulos.
     *
     * Se arma de los mismos grupos que se pintan, en el mismo orden, así que no
     * puede contar una cosa distinta de la que se ve. Antes era una plantilla
     * aparte con tres números escritos a mano, y al aparecer el cuarto estado
     * la barra y su rótulo dejaron de coincidir.
     */
    resumenBarra: (grupos: readonly { estado: EstadoCuota; cuantos: number }[]) =>
      grupos.map((g) => `${g.cuantos} ${COPYS.inicio.leyenda[g.estado].toLowerCase()}`).join(', '),
    notaSaldo: (delta: number) =>
      delta < 0
        ? `acumulado de la cuenta conjunta · este mes bajó S/\u00A0${fmt(Math.abs(delta))}`
        : `acumulado de la cuenta conjunta · este mes subió S/\u00A0${fmt(delta)}`,
    sparklineCorta: 'La curva aparece con el tercer mes',
    detalleSinRegistrar: 'Aún no hay un pago asociado a este mes.',
    /** Cuota en cero: no es que falte el pago, es que no había nada que pagar. */
    detalleSinCobro: 'Este mes tu cuota quedó en cero. No tienes nada que depositar.',
    grupoSinCobro: 'Sin nada que pagar',
    grupoFaltaParte: 'Falta una parte',
    detalleEnVerificacion: (fecha: string) =>
      `Avisaste el ${fecha}. Falta que lo confirmen contra el estado de cuenta.`,
    /**
     * Pagó, está confirmado, y la cuota es mayor que lo que puso: casi siempre
     * porque el mes se corrigió después de pagar. Se dicen las tres cifras para
     * que la cuenta se pueda hacer de cabeza, en suave y sin «deuda».
     */
    detalleFaltaParte: (puso: number, cuota: number) =>
      `Pagaste S/\u00A0${fmt(puso)} de tus S/\u00A0${fmt(cuota)}. Te faltan S/\u00A0${fmt(round2(cuota - puso))}, que se suman a lo que te toca poner.`,
    detalleAlDia: (fecha: string, op: string) => `Pagado el ${fecha} · op. ${op}`,
  },

  // ── P2 · El mes ────────────────────────────────────────────────────────
  mes: {
    titulo: 'El mes',
    costoTotal: 'Costó mantener el edificio',
    comparacion: (diferencia: number) =>
      diferencia >= 0
        ? `S/\u00A0${fmt(diferencia)} más que el mes pasado`
        : `S/\u00A0${fmt(Math.abs(diferencia))} menos que el mes pasado`,
    sinComparacion: 'repartido entre los siete según metraje',
    consumoPorDpto: 'Consumo de agua por dpto · m³',
    aguaSedapal: 'Agua SEDAPAL',
    m3DelEdificio: 'm³ del edificio',
    facturaAgua: 'Factura de agua',
    notaComun: (m3: number) => `${fmt(m3)}\u00A0m³ del área común`,
    notaComunAjustado: 'los medidores midieron de más',
    verCalculo: 'Ver el cálculo completo →',
    gastosDe: (mes: string) => `Gastos de ${mes}`,
    anual: 'anual ÷ 12',
    porConfirmar: 'por confirmar',
    total: 'Total',
    las7Cuotas: 'Las 7 cuotas',
    desglose: (mantenimiento: number, agua: number) =>
      `mant. S/\u00A0${fmt(mantenimiento)} + agua S/\u00A0${fmt(agua)}`,
    pagosRecibidos: 'Pagos recibidos',
    sinPagos: 'Todavía no hay pagos confirmados de este mes.',
    detallePago: (fecha: string, op: string) => `${fecha} · op. ${op}`,
    /** `01` §3.4: en la interfaz esto nunca se llama "ajustado" ni "Ruta A/B". */
    explicaNormalConLavado: (medidores: number, sedapal: number, lavado: number, comun: number) =>
      `Los medidores sumaron ${fmt(medidores)}\u00A0m³ y SEDAPAL facturó ${sedapal}. De la diferencia, ${fmt(lavado)}\u00A0m³ son el lavado del 401; los ${fmt(comun)}\u00A0m³ restantes son área común y se reparten entre los siete.`,
    explicaNormalSinLavado: (medidores: number, sedapal: number, comun: number) =>
      `Los medidores sumaron ${fmt(medidores)}\u00A0m³ y SEDAPAL facturó ${sedapal}. La diferencia, ${fmt(comun)}\u00A0m³, se cobra como área común.`,
    explicaAjustado: (medidores: number, sedapal: number) =>
      `Los medidores sumaron ${fmt(medidores)}\u00A0m³ y SEDAPAL facturó ${sedapal}. Como no se puede cobrar más de lo que llegó en el recibo, a cada uno se le descontó la misma proporción.`,
  },

  // ── P3 · Mi departamento ───────────────────────────────────────────────

  // ── P4 · Historial ─────────────────────────────────────────────────────

  // ── P5 · Avisos ────────────────────────────────────────────────────────
  avisos: {
    titulo: 'Avisos',
    subtitulo: 'Todo lo que se movió en el edificio. Los siete ven lo mismo.',
    marcarLeido: 'Marcar todo leído',
    hoy: 'Hoy',
    estaSemana: 'Esta semana',
    antes: 'Antes',
    vacio: 'Todavía no hay avisos.',
    tuCuotaPaso: (antes: string, despues: string) => `Tu cuota pasó de ${antes} a ${despues}.`,
    verTodo: 'Ver el motivo y las siete cuotas',
    nuevo: 'Nuevo',
  },

  /**
   * Cuando algo no se pudo traer.
   *
   * *Cargando*, *error* y *vacío* son **tres cosas distintas** y se dicen
   * distinto. Dos hojas del panel las confundían: al agotarse el reintento,
   * `isLoading` vuelve a `false` y `data` sigue sin llegar, así que la guarda
   * `isLoading || !data` caía siempre en la rama de carga y la hoja se quedaba
   * diciendo «Cargando…» para siempre. Con el PIN caducado o un 500, girando y
   * sin una palabra.
   */
  error: {
    /**
     * La pantalla de error, cuando algo se cae por debajo —la base, sobre todo—.
     *
     * Dice **qué pasó, qué no pasó, y qué hacer**. Lo segundo es lo que calma:
     * quien administra acaba de teclear siete lecturas y lo primero que piensa
     * es si las ha perdido. Y no se pide disculpas ni se echa la culpa a nadie.
     */
    pantallaTitulo: 'Algo no está respondiendo',
    pantallaTexto:
      'La app no pudo traer los datos del edificio. No se ha perdido nada: todo lo que estaba guardado sigue guardado.',
    pantallaQueHacer: 'Vuelve a intentarlo en un momento. Si sigue igual, avisa a quien administra.',
    reintentarPantalla: 'Volver a intentarlo',
    volverAInicio: 'Ir a Inicio',
    noEncontradoTitulo: 'Esta página no existe',
    noEncontradoTexto: 'Puede que el enlace esté viejo o que hayas escrito la dirección a mano.',
    noSePudo: 'No se pudo abrir esto ahora.',
    reintentar: 'Volver a intentarlo',
    sesionCaducada: 'La sesión de administración caducó. Vuelve a entrar con el PIN.',
    lecturasDelMes: (mes: string) => `No se pudieron traer las lecturas de ${mes}.`,
  },

  /**
   * Lo que oye un lector de pantalla cuando **cambia el estado de un pago**.
   *
   * `02` §8 lo pide explícitamente y era lo que faltaba: la píldora cambia de
   * color y de texto, pero quien no la ve no se entera de que su mes pasó a otro
   * estado. Se dice qué pasó y qué significa, no solo la etiqueta nueva.
   */
  anuncios: {
    pagoAvisado: (mes: string) =>
      `Listo. Tu cuota de ${mes} pasó a en verificación: dejas de figurar como pendiente y quien administra lo confirma contra el estado de cuenta.`,
    pagoConfirmado: (dpto: string, mes: string) =>
      `El pago del ${dpto} de ${mes} queda confirmado. Al día.`,
    mesPublicado: (mes: string) => `${mes} ya está publicado. Los siete pueden verlo.`,
    correccionHecha: (cuantas: number) =>
      cuantas === 0
        ? 'Corrección guardada. Ninguna cuota cambió de monto, y los siete tienen el aviso.'
        : `Corrección guardada. Cambiaron ${cuantas} ${cuantas === 1 ? 'cuota' : 'cuotas'}, y los siete tienen el aviso.`,
  },

  // ── Sin conexión · Fase 6 ──────────────────────────────────────────────
  /**
   * El aviso de que el teléfono no tiene señal.
   *
   * Dice **dos cosas** porque las dos importan: que estás desconectado, y que lo
   * que ves es lo último que se guardó —no datos de ahora—. Un aviso que solo
   * dijera "sin conexión" dejaría al vecino leyendo una cuota vieja creyendo que
   * es la de hoy, que es justo lo que el producto existe para evitar.
   */
  desconectado: {
    aviso: 'Sin conexión · estás viendo lo último que se guardó en este teléfono',
    // Los pasos del cierre escriben en el servidor. Sin señal no se guarda nada,
    // y hay que decirlo antes de que el administrador teclee siete lecturas.
    avisoAdmin: 'Sin conexión · no se puede guardar nada hasta que vuelva la señal',
    /**
     * Cuando el teléfono **cree** que está conectado y el servidor no contesta.
     *
     * Es el caso más común de la calle: wifi enganchado sin salida, portal
     * cautivo, datos agotados. `navigator.onLine` dice `true` —mide si hay
     * interfaz de red, no si hay servidor— así que el aviso de arriba no salía y
     * el vecino leía una cuota de hace semanas sin una marca. Se dice otra cosa
     * porque el problema es otro: no es que no haya conexión, es que **estos
     * datos no son de ahora**.
     */
    noLlega: 'No se pudo conectar · estos datos son los últimos que se guardaron',
    /** Con la fecha, cuando el service worker la sabe. */
    noLlegaCon: (cuando: string) => `No se pudo conectar · datos guardados ${cuando}`,
  },

  // ── Hojas ──────────────────────────────────────────────────────────────
  hojas: {
    avisoOk: {
      titulo: 'Listo, ya avisaste',
      avisarme: '¿Te avisamos cuando lo confirmen?',
      avisarmeNota: 'Un aviso en este teléfono. Nada más.',
      avisarmeListo: 'Te avisaremos en este teléfono cuando lo confirmen.',
      texto:
        'Tu mes pasó a «en verificación». Deja de figurar como pendiente y quien administra lo confirma contra el estado de cuenta.',
    },
    pagar: {
      // `HojaPagar`: el vecino que abre "Cómo pagar" con un pago que ya avisó
      // o que ya está confirmado no ve el botón de avisar — verlo dos veces
      // no tiene sentido y el servidor lo iba a rechazar con un 409 igual.
      yaAvisado: {
        titulo: 'Ya avisaste este mes',
        texto: 'Quien administra todavía no lo confirma contra el estado de cuenta. No hace falta avisar de nuevo.',
      },
      yaConfirmado: {
        titulo: 'Gracias, ya está al día',
        texto: 'Este mes ya quedó confirmado contra el estado de cuenta.',
      },
    },
  },

  // ── Bob ────────────────────────────────────────────────────────────────
  // ── Qué cambió en la cuota frente al mes anterior ──────────────────────
  /**
   * Las frases de `lib/cambio.ts`. Aquí no hay ni una cifra: llegan ya
   * formateadas. Lo que sí hay es la conjugación, que es lo que se rompe.
   *
   * La regla que lo sostiene: **solo se conjuga lo que el sistema conoce**
   * (la luz, el agua común, tu agua, el saldo a favor). El concepto que
   * escribió quien administra —«Arreglo puerta principal», «Pintura
   * fachada»— no tiene género ni número que se pueda adivinar, así que nunca
   * entra en medio de una frase: va detrás de dos puntos, tal cual.
   */
  cambio: {
    mas: (monto: string, mes: string) => `Pagas S/\u00A0${monto} más que en ${mes}`,
    menos: (monto: string, mes: string) => `Pagas S/\u00A0${monto} menos que en ${mes}`,
    casiIgual: (mes: string) => `Pagas casi lo mismo que en ${mes}`,
    masCorto: (monto: string) => `Pagas S/\u00A0${monto} más`,
    menosCorto: (monto: string) => `Pagas S/\u00A0${monto} menos`,
    casiIgualCorto: 'Pagas casi lo mismo',
    igualCorto: 'Pagas lo mismo',
    igual: (mes: string) => `Pagas lo mismo que en ${mes}`,
    cubierto: 'Este mes no pagas nada',
    cubiertoMotivo: (monto: string) => `Tu saldo a favor cubre toda la cuota (S/\u00A0${monto}).`,
    vuelve: 'Este mes vuelves a pagar tu cuota',
    vuelveMotivo: (mes: string) => `En ${mes} no pagaste porque tenías saldo a favor.`,
    nadaCambio: 'No cambió nada en tu cuota.',
    seCompensan: 'Unos gastos subieron y otros bajaron, y casi se compensan.',
    soloPequenos: 'Solo hubo cambios pequeños.',
    variosCambios: 'Por varios cambios; ninguno pesa más que el resto.',
    porque: (frase: string) => `Sobre todo porque ${frase}.`,
    conocidos: {
      luz: { titulo: 'Luz de áreas comunes', sube: 'la luz de áreas comunes vino más alta', baja: 'la luz de áreas comunes vino más baja' },
      'agua-comun': { titulo: 'Agua de áreas comunes', sube: 'se gastó más agua en las áreas comunes', baja: 'se gastó menos agua en las áreas comunes' },
      'tu-agua': { titulo: 'Tu agua', sube: 'gastaste más agua', baja: 'gastaste menos agua' },
    },
    aguaMasCara: 'el agua costó más por m³',
    aguaMasBarata: 'el agua costó menos por m³',
    saldoTitulo: 'Saldo a favor',
    porSaldoDescontado: 'Sobre todo porque se descontó tu saldo a favor.',
    porSaldoQueYaNo: (mes: string) => `Sobre todo porque en ${mes} tenías un saldo a favor y este mes ya no.`,
    porGastoNuevo: (concepto: string) => `Sobre todo por un gasto nuevo: ${concepto}.`,
    porGastoQueYaNo: (mes: string, concepto: string) => `Sobre todo porque ya no está un gasto de ${mes}: ${concepto}.`,
    porGastoConfirmado: (concepto: string) => `Sobre todo porque ya se confirmó un gasto: ${concepto}.`,
    porGastoQueSubio: (concepto: string) => `Sobre todo por un gasto que subió: ${concepto}.`,
    porGastoQueBajo: (concepto: string) => `Sobre todo por un gasto que bajó: ${concepto}.`,
    entreTodos: 'entre los siete',
    entreAlgunos: (cuantos: string) => `entre los ${cuantos} que lo pagan`,
    enPartesIguales: (entre: string) => `en partes iguales ${entre}`,
    detalleNuevo: (monto: string, entre: string) => `Gasto nuevo de este mes: S/\u00A0${monto} ${entre}.`,
    detalleConfirmado: (monto: string, entre: string) => `Ya se confirmó el monto: S/\u00A0${monto} ${entre}.`,
    detalleYaNo: (mes: string, monto: string, entre: string) => `Solo en ${mes}: S/\u00A0${monto} ${entre}.`,
    detalleMonto: (ahora: string, mes: string, antes: string) => `S/\u00A0${ahora} este mes; en ${mes}, S/\u00A0${antes}.`,
    detalleM3: (ahora: string, mes: string, antes: string) => `${ahora}\u00A0m³ este mes; en ${mes}, ${antes}\u00A0m³.`,
    detalleComunSinCobroAhora: (mes: string, antes: string) => `Este mes no se cobró; en ${mes}, ${antes}\u00A0m³.`,
    detalleComunSinCobroAntes: (ahora: string, mes: string) => `${ahora}\u00A0m³ este mes; en ${mes} no se cobró.`,
    detalleTuAgua: (ahora: string, mes: string, antes: string) => `Gastaste ${ahora}\u00A0m³; en ${mes}, ${antes}\u00A0m³.`,
    detalleTuAguaIgual: (m3: string, mas: boolean) => `Gastaste lo mismo (${m3}\u00A0m³), pero el m³ costó ${mas ? 'más' : 'menos'}.`,
    detalleSaldoLosDos: (ahora: string, mes: string, antes: string) => `Se descontó S/\u00A0${ahora}; en ${mes}, S/\u00A0${antes}.`,
    detalleSaldoAhora: (monto: string) => `Se descontó S/\u00A0${monto} que tenías a favor.`,
    detalleSaldoAntes: (mes: string, monto: string) => `En ${mes} se te descontó S/\u00A0${monto}; este mes ya no.`,
    menores: 'Otros cambios pequeños',
    enLetras: ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete'],
  },

  bob: {
    nombre: 'Bob',
    subtitulo: 'lee todo el historial',
    campo: 'Escribe tu pregunta',
    invitacion: 'Pregúntame lo que quieras sobre los números del edificio.',
    sugeridas: ['¿Por qué pago más o menos este mes?', '¿En qué se fue la plata?', '¿Cómo va el año?', '¿Quién falta por pagar?'],
    /**
     * Lo que dice cuando una pregunta concreta no salió. Sin disculpa y sin
     * hablar de sí mismo: qué pasó y qué se puede hacer.
     */
    /**
     * Lo primero que dice al abrirse, antes de que nadie pregunte: cómo está
     * lo de uno este mes. Es la pregunta que casi todos vienen a hacer, ya
     * contestada.
     */
    apertura: {
      sinRegistrar: (mes: string, monto: string) => `Tu cuota de ${mes} es S/\u00A0${monto} y todavía no hay pago tuyo registrado.`,
      conSaldo: (mes: string, cuota: string, toca: string) =>
        `Tu cuota de ${mes} es S/\u00A0${cuota}. Como tienes saldo a favor, te toca transferir S/\u00A0${toca}.`,
      enVerificacion: (mes: string, monto: string) => `Ya avisaste tu pago de ${mes}, S/\u00A0${monto}. Falta que lo confirmen contra el banco.`,
      alDia: (mes: string, monto: string) => `Tu cuota de ${mes}, S/\u00A0${monto}, ya está pagada y confirmada.`,
      faltaParte: (mes: string, monto: string) => `De tu cuota de ${mes}, S/\u00A0${monto}, entró una parte y falta el resto.`,
      sinCobro: (mes: string) => `En ${mes} no pagas nada: tu saldo a favor cubre toda la cuota.`,
    },
    sugeridasPorPagar: ['¿Cómo pago?', '¿Por qué pago más o menos este mes?', '¿En qué se fue la plata?'],
    noSalio: 'Esa no la pude responder bien. Pregúntamela con otras palabras, o dime el mes o el gasto que quieres ver.',
    /**
     * Lo que se ve mientras se espera la respuesta. Una sola frase fija, por
     * más cierta que sea la primera vez, se vuelve ruido a la centésima
     * pregunta —deja de decir nada—; una al azar en cada pregunta sigue
     * pareciendo que algo está pasando de verdad.
     */
    esperando: [
      'Mirando los números…',
      'Revisando los pagos…',
      'Buscando en el edificio…',
      'Comparando con el mes anterior…',
    ],
  },

  // ── El cierre del mes · 04-cierre-del-mes.md ───────────────────────────
  cierre: {
    paso: (n: number) => `Paso ${n} de 7`,
    // Paso 0
    titulo: (mes: string) => `Vamos a cerrar ${mes}`,
    intro:
      'Son siete pasos. Se guarda solo en cada uno, así que puedes salir y volver cuando quieras.',
    vasANecesitar: 'Vas a necesitar',
    necesitas: [
      { que: 'Las 7 lecturas de medidor', cuando: 'se leen el día 25' },
      { que: 'El recibo de SEDAPAL', cuando: 'los m³ y el monto' },
      { que: 'El recibo de luz común', cuando: 'solo el monto' },
    ],
    fijosPuestos: 'Los gastos fijos ya te los dejé puestos. Solo los confirmas en el paso 4.',
    empezar: 'Empezar',
    seguir: 'Seguir donde lo dejaste',
    // Paso 1
    lecturasTitulo: 'Las lecturas',
    lecturasIntro: 'Lo que marca cada medidor. Al guardar una, se abre la siguiente.',
    contador: (hechas: number) => `${hechas} de 7`,
    faltanLecturas: (n: number) => (n === 0 ? 'todas listas' : n === 1 ? 'falta 1' : `faltan ${n}`),
    anterior: (valor: string) => `el mes pasado ${valor}`,
    mesPasado: (valor: string) => `El mes pasado: ${valor}`,
    consumo: (m3: string) => `+${m3}\u00A0m³`,
    escribirLectura: 'Escribir',
    guardarYSeguir: (dpto: string) => `Guardar y seguir con el ${dpto}`,
    ayudaConsumo: (m3: string, promedio: string | null) =>
      promedio === null ? `Consumo ${m3}\u00A0m³` : `Consumo ${m3}\u00A0m³ · su promedio ${promedio}\u00A0m³`,
    // Sin pregunta al final: nada en la pantalla la contesta. Dice qué hacer.
    consumoAlto: (dpto: string) =>
      `Es más del doble de lo habitual del ${dpto}. Mira otra vez el medidor; si está bien, sigue.`,
    lecturaRetrocede: 'menos que el mes pasado',
    lecturaRetrocedeAviso: (dpto: string, anterior: string) =>
      `El medidor del ${dpto} marca menos que el mes pasado (${anterior}). Toca la fila y revisa los dígitos.`,
    /**
     * La propuesta de corrección de tecleo. `04-cierre-del-mes.md` § *Corrección de tecleo*.
     *
     * El documento la enseña con un caso: *«¿Será 438.038? Con 483.038 el consumo
     * sería 62.40 m³, cuatro veces tu promedio, y el edificio pasaría de lo que
     * facturó SEDAPAL.»* Esa frase se reproduce **literal** para ese caso —hay un
     * test que la compara carácter a carácter—, pero no se escribe fija: las dos
     * razones que enumera no son ciertas en todos los casos. Una lectura puede
     * fallar por quedarse **corta** contra la factura, o por retroceder. Un aviso
     * que afirma lo que no pasó es peor que no avisar, así que se arma con las
     * razones que de verdad se cumplen (`motivosLectura`).
     */
    propuesta: (p: {
      valor: string
      tecleado: string
      anterior: string
      consumoTecleado: string
      veces: number
      motivos: readonly MotivoLectura[]
    }) => {
      /**
       * Si el medidor retrocede **no se da el consumo**.
       *
       * Salía «el consumo sería -82.60 m³», que no es un dato: es el síntoma de
       * que la resta se hizo al revés, y la segunda mitad de la frase ya lo
       * explicaba mejor. Se dice lo que pasa y con qué compararlo.
       */
      if (p.motivos.includes('retrocede')) {
        return `¿Será ${p.valor}? Con ${p.tecleado} el medidor habría retrocedido: marcaría menos que el mes pasado, que fue ${p.anterior}.`
      }

      const cabeza = `¿Será ${p.valor}? Con ${p.tecleado} el consumo sería ${p.consumoTecleado}\u00A0m³`
      const razones = p.motivos.map((m) => {
        switch (m) {
          case 'retrocede':
            // Tratado arriba, antes de llegar aquí.
            return 'el medidor habría retrocedido'
          case 'muyAlto':
            return VECES[p.veces] ?? `${p.veces} veces tu promedio`
          case 'muyBajo':
            return 'muy por debajo de tu promedio'
          case 'pasaFactura':
            return 'el edificio pasaría de lo que facturó SEDAPAL'
          case 'bajoFactura':
            // No se repite "muy por debajo": con `muyBajo` en la misma frase, las
            // dos razones se contaban con las mismas cuatro palabras y no se
            // distinguía si eran dos problemas o uno dicho dos veces.
            return 'al edificio le faltaría agua para llegar a lo que facturó SEDAPAL'
        }
      })
      if (razones.length === 0) return `${cabeza}.`
      if (razones.length === 1) return `${cabeza}, ${razones[0]}.`
      return `${cabeza}, ${razones.slice(0, -1).join(', ')}, y ${razones[razones.length - 1]}.`
    },
    propuestaSi: (valor: string) => `Sí, es ${valor}`,
    propuestaNo: 'No, lo dejo así',
    faltaUna: 'Falta una lectura',
    faltanVarias: (n: number) => `Faltan ${n} lecturas`,
    // Paso 2
    aguaTitulo: 'La factura de agua',
    aguaIntro: 'Del recibo de SEDAPAL, tal como viene en el papel.',
    campoM3: 'Consumo de agua del edificio',
    campoM3Largo: 'Consumo de agua del edificio · m³ de SEDAPAL',
    campoMonto: 'Monto de la factura de agua',
    campoMontoLargo: 'Monto de la factura de agua · SEDAPAL',
    // El descuento es opcional: la mayoría de recibos no lo traen. El mockup no
    // lo dibuja, pero el recibo real de SEDAPAL a veces rebaja el monto, y sin
    // esta casilla ese mes se cobraría de más. Se añade sin romper la regla de
    // «los dos datos» del paso: los dos obligatorios siguen siendo m³ y monto.
    campoDescuento: 'Descuento del recibo · opcional',
    campoDescuentoLargo: 'Descuento del recibo de SEDAPAL · déjalo en 0 si no hay',
    faltanDos: 'Escribe los dos datos',
    // Paso 3
    luzTitulo: 'El recibo de luz común',
    luzIntro: 'La luz de pasillos, ascensor y bomba. Solo el monto.',
    campoLuz: 'Monto del recibo de luz común',
    faltaMonto: 'Escribe el monto',
    // Paso 4
    fijosTitulo: 'Los gastos que no cambian',
    fijosIntro: 'Ya están puestos. Toca el que haya cambiado este mes.',
    escribirMonto: 'Escribir monto',
    suman: 'Suman',
    sumanAlMes: 'Suman al mes',
    fijosConMonto: (con: number, total: number, falta: string | null) =>
      falta === null
        ? `Los ${total} con monto`
        : `${con} de ${total} con monto · falta ${falta.charAt(0).toLowerCase()}${falta.slice(1)}`,
    confirmarSeguir: 'Confirmar y seguir',
    // Paso 5
    puntualTitulo: '¿Pasó algo fuera de lo normal?',
    puntualIntro: 'La mayoría de meses no pasa nada. Puedes seguir de largo sin añadir nada.',
    anadirGasto: 'Añadir un gasto extraordinario',
    anadirGastoEjemplo: 'reparación urgente, compra puntual',
    // Agregar un concepto fijo nuevo desde el paso 4 (data que se inyecta en vivo).
    anadirConcepto: 'Añadir un concepto fijo',
    anadirConceptoEjemplo: 'limpieza, un servicio nuevo, un mantenimiento anual',
    nombreConcepto: 'Nombre del concepto',
    conceptoAnual: 'Es anual (se divide entre 12)',
    conceptoRepetido: 'Ya existe un concepto con ese nombre.',
    conceptoConMonto: 'Poner monto',
    conceptoPorConfirmar: 'Dejar por confirmar',
    conceptoCancelar: 'Cancelar',
    // Editar un concepto ya existente: monto, si es anual, si está activo.
    conceptoEditar: 'Editar',
    conceptoTotalAlAnio: 'Monto total al año',
    conceptoMontoMensual: 'Monto',
    conceptoDesactivar: 'Desactivar',
    conceptoActivar: 'Activar',
    conceptoGuardar: 'Guardar',
    anadirCredito: 'Añadir un crédito a un departamento',
    anadirCreditoEjemplo: 'alguien adelantó un pago',
    montoGasto: 'Monto del gasto extraordinario',
    gastoSinNombre: 'Gasto extraordinario',
    nombreDelGasto: 'Nombre del gasto',
    cambiarNombre: 'Cambiar el nombre',
    montoCredito: 'Monto del crédito',
    anadidos: (n: number) => `Añadido este mes · ${n}`,
    seRepartte: 'lo pagan los siete',
    /** Cuando un gasto no lo pagan todos. Dice quién queda fuera, que es lo raro. */
    loPaganAlgunos: (fuera: readonly string[]) =>
      fuera.length === 1
        ? `lo pagan seis · sin el ${fuera[0]}`
        : `lo pagan ${7 - fuera.length} · sin ${fuera.join(' ni ')}`,
    enPartesIguales: 'en partes iguales',
    quienesPagan: '¿Quiénes lo pagan?',
    todosPagan: 'Todos',
    listoQuienes: 'Listo',
    /** Se explica solo cuando alguien queda fuera, que es cuando surge la duda. */
    comoSeReparte:
      'Entre los que pagan se reparte por su porcentaje, ajustado para que sumen 100 %.',
    aFavorDe: (dpto: string) => `a favor del ${dpto}`,
    reasignaciones: 'Agua que se cobra aparte',
    lavadoConsumo: 'Consumo de cada mes',
    lavadoConsumoNota: 'Si cambias el consumo, vale desde este mes y a los siete les llega el aviso. Los meses publicados no se tocan.',
    lavadoCambiar: 'Cambiar',
    lavadoM3AlMes: (m3: string) => `${m3}\u00A0m³ al mes`,
    lavadoCambiarAria: (concepto: string, dpto: string) => `Cambiar el consumo del ${concepto} del ${dpto}`,
    lavadoTeclado: (concepto: string, dpto: string) => `Consumo mensual del ${concepto} · ${dpto}`,
    lavadoActivo: 'activo · se descuenta del área común',
    lavadoInactivo: 'desactivado este mes',
    // `01` §3.3: activado, pero este mes no había de dónde sacarlo (poca área
    // común o reparto ajustado), así que no se aplicó. La app tiene que decirlo.
    lavadoNoAplicado: 'activado, pero este mes no había suficiente área común: no se aplicó',
    nadaMas: 'Nada más este mes, seguir',
    // Paso 6
    revisionTitulo: (mes: string) => `Así queda ${mes}`,
    revisionIntro: 'Revisa antes de que lo vean los siete.',
    totalDe: (mes: string) => `Total de ${mes}`,
    cuadraExacto: 'El agua cuadra exacto',
    cuadraAjustado: 'El agua cuadra · reparto ajustado',
    noCuadra: 'Los montos no cuadran',
    cuadra: 'Cuadra',
    faltaUnDato: 'Todavía falta un dato',
    lasSieteCuotas: 'Las 7 cuotas',
    asiQuedarian: 'Así quedarían las cuotas',
    cuotasApagadas: 'Se ven apagadas mientras el mes no cuadre: así nadie toma una cifra mala por buena.',
    cuadraTexto:
      'Lo que pagan los siete más el área común es exactamente lo que facturó SEDAPAL.',
    loQuePagan: 'Lo que pagan los siete',
    creditosAplicados: 'Créditos aplicados',
    creditosNota: 'salen del saldo de la cuenta, no de los demás vecinos',
    todoCorrecto: 'Todo correcto, seguir',
    revisaLecturas: 'Revisa las lecturas para seguir',
    irALecturas: 'Ir a corregir las lecturas',
    irAlRecibo: 'Ir a corregir el recibo de agua',
    frenteAlMesPasado: 'frente al mes pasado',
    incluyeAreaComun: (monto: string, m3: string) =>
      `Incluye S/\u00A0${monto} del agua de área común (${m3}\u00A0m³), repartida entre los siete.`,
    redondeo: 'Céntimos de redondeo',
    redondeoNota: 'Lo que queda suelto al redondear siete cuotas.',
    revisaFactura: 'Revisa la factura para seguir',
    completaLoQueFalta: 'Completa lo que falta para seguir',
    // Paso 7
    notaTitulo: 'La nota del mes',
    notaIntro: 'Ya te la redacté con lo que ingresaste. Corrige lo que quieras: la leen los siete.',
    // Cuando el mes está vacío no hay nada que redactar; no se finge que sí.
    notaIntroVacia: 'Escribe la nota del mes. La leen los siete, así que cuéntales qué pasó, qué cambió y qué queda pendiente.',
    quePaso: 'Qué pasó',
    queCambio: 'Qué cambió',
    quePendiente: 'Qué queda pendiente',
    alPublicar: 'Al publicar',
    alPublicarPuntos: [
      'Los siete ven las cuotas del mes',
      'Les llega un aviso de que el mes ya está cerrado',
      'Si después se corrige algo, todos se enteran',
    ],
    publicar: (mes: string) => `Publicar ${mes}`,
    publicado: (mes: string) => `${mes} ya está publicado`,
    publicadoTexto: 'Los siete ya pueden ver sus cuotas y la nota del mes.',
    repartido: 'Repartido entre los siete',
    repartidoCuadro: 'Repartido entre los siete · el agua cuadró exacto',
    volverAlPanel: 'Volver al panel',
  },

  // ── Corregir un mes publicado · 04 §"Corregir un mes ya publicado" ─────
  gastosFijos: {
    titulo: 'Gastos fijos del edificio',
    intro: (desde: string) =>
      `Lo que cambies vale desde ${desde}, y los siete reciben el aviso. Los meses ya publicados no se tocan: para ellos está «Corregir un mes publicado».`,
    apagado: 'No se cobra',
  },

  exportar: {
    titulo: 'Exportar el año',
    intro: 'Un archivo con todo lo que hay en la app, mes por mes.',
    vaAIncluir: 'Va a incluir',
    incluye: [
      'Las 7 cuotas de cada mes con su desglose',
      'Las lecturas de medidor y los consumos',
      'Los recibos de agua y de luz común',
      'Todos los gastos, mes por mes',
      'Los pagos con fecha y número de operación',
      'La cuenta: recibido, gastado y saldo',
    ],
    nada: 'Todavía no hay ningún mes publicado que exportar.',
    generando: 'Generando…',
    descargar: (anio: number) => `Descargar ${anio} en Excel`,
    noSePudo: 'No se pudo generar el archivo',
    alcance: (a: { mesesPublicados: number; anio: number; desde: string; hasta: string }) =>
      a.mesesPublicados === 1
        ? `1 mes de ${a.anio}: ${a.desde}.`
        : `${a.mesesPublicados} meses de ${a.anio}, de ${a.desde} a ${a.hasta}.`,
  },


  correccion: {
    lecturasIntro: 'Toca la que haya que cambiar. La cuota de cada uno se recalcula antes de guardar.',
    cuotaActual: (monto: string) => `Cuota actual S/\u00A0${monto}`,
    antes: (valor: string) => `antes ${valor}`,
    titulo: (mes: string) => `Corregir ${mes}`,
    intro:
      'Está permitido, y deja rastro. Al guardar se recalculan las cuotas y les llega un aviso a los siete con qué cambió.',
    eligeMes: '¿Qué mes?',
    otroMes: 'Otro mes',
    volver: 'Volver',
    queCorregir: 'Toca lo que quieres corregir. Puedes cambiar varias cosas y guardarlas juntas, con un solo aviso.',
    parteLecturas: 'Lecturas de los medidores',
    parteRecibo: 'Recibos de SEDAPAL y de luz',
    parteFijos: 'Gastos fijos de este mes',
    partePuntuales: 'Gastos puntuales y créditos',
    parteLavado: 'Lavado del vehículo',
    ningunPuntual: 'Ninguno · añade uno si llegó un gasto',
    cambiado: 'Cambiado',
    revisar: 'Revisar lo que cambia',
    listo: 'Listo',
    lecturas: 'Las lecturas de este mes',
    fijosAviso: (mes: string) =>
      `Lo que cambies aquí vale solo para ${mes}. Los meses siguientes se quedan como están.`,
    cobrarEsteMes: 'Cobrar este mes',
    noSeCobra: 'No se cobra este mes',
    reciboIntro: 'Toca la cifra que haya que cambiar, tal como viene en el papel.',
    lavadoIntro: 'Si este mes no hubo lavado, quita la marca y ese consumo vuelve al área común.',
    totalDelMes: 'Total del mes',
    hechoTexto: (n: number) =>
      n === 0
        ? 'Ninguna cuota cambió de monto, pero el cambio queda registrado y avisado.'
        : `Cambiaron ${n} ${n === 1 ? 'cuota' : 'cuotas'}. Los siete ya tienen el aviso.`,
    fijosNuevo:
      'Para cobrar un gasto que no es de este mes, añádelo como gasto puntual. Para cambiar lo que se cobra de aquí en adelante, usa «Gastos fijos del edificio».',
    puntualesIntro:
      'Un gasto que llegó después de cerrar el mes entra aquí, y se reparte entre los departamentos por su porcentaje, como siempre. Toca su nombre para cambiarlo.',
    revisionTitulo: 'Esto es lo que pasaría',
    revisionIntro: 'Todavía no se guardó nada. Revisa las cuotas y, si está bien, escribe el motivo.',
    loQueCambia: 'Lo que cambia',
    cuotas: 'Cuota de cada departamento',
    yaPagoYFalta: (pagado: number, falta: number) =>
      `Ya había pagado S/\u00A0${fmt(pagado)} · le faltan S/\u00A0${fmt(falta)}`,
    totalMes: (total: string) => `El mes queda en S/\u00A0${total}.`,
    quienPagoDebeDiferencia: 'A quien ya había pagado le queda por poner solo la diferencia.',
    sinVistaPrevia: 'Espera el cálculo para poder guardar',
    motivo: 'Qué estás corrigiendo',
    motivoAyuda: 'Lo van a leer los siete en el aviso. Una línea basta.',
    guardar: 'Guardar la corrección y avisar',
    sinCambios: 'Cambia algo para poder corregir',
    sinMotivo: 'Escribe qué estás corrigiendo',
    hecho: 'Listo, los siete ya lo saben',
    corregirMes: 'Corregir un mes publicado',
  },

  // ── Administración ─────────────────────────────────────────────────────
  /** El estado de cada pago en la hoja «Pagos» del Excel: los mismos nombres de pantalla. */
  estadoPagoExcel: {
    'al-dia': 'Al día',
    'sin-cobro': 'Sin cobro',
    'sin-registrar': 'Sin registrar',
    'en-verificacion': 'En verificación',
    'falta-parte': 'Falta una parte',
  },
  pagos: {
    // Confirmar un pago que entró por un monto distinto de la cuota.
    otroMonto: 'Entró otro monto',
    // Confirmar suma al saldo del departamento y no tiene vuelta atrás desde el
    // panel: por eso se pregunta una vez, con el monto y el departamento a la vista.
    preguntaConfirmar: (monto: string, dpto: string) =>
      `¿Ya viste los S/\u00A0${monto} del ${dpto} en el estado de cuenta? Después no se puede deshacer desde aquí.`,
    siConfirmar: 'Sí, confirmar',
    // El botón chico de cada fila: «Confirmar» si el vecino avisó, «Registrar»
    // si el pago llegó sin aviso. Hacen lo mismo; cambia lo que se sabe antes.
    confirmar: 'Confirmar',
    registrar: 'Registrar',
    detalleAviso: (monto: string, fecha: string) => `S/\u00A0${monto} · avisó el ${fecha}`,
    detalleSinAviso: (monto: string) => `S/\u00A0${monto} · sin aviso todavía`,
    detalleConfirmado: (monto: string, fecha: string) => `S/\u00A0${monto} · confirmado el ${fecha}`,
    todaviaNo: 'Todavía no',
    otroMontoEtiqueta: (dpto: string) => `¿Cuánto entró del ${dpto}?`,
    // Confirmar pagos de un mes publicado que no es el último. `RegistrarPago`
    // en el panel solo se montaba con el mes más reciente; esto era imposible.
    confirmarPasados: 'Confirmar pagos de un mes anterior',
    confirmarPasadosIntro: (mes: string) =>
      `Los siete departamentos de ${mes}, con el mismo botón de confirmar del mes actual.`,
    faltaAun: (falta: number) =>
      `Le faltan S/\u00A0${fmt(falta)} de este mes. Se suman a lo que le toca poner, y se confirman con su próximo pago.`,
  },
  avisar: {
    titulo: 'Avísales por WhatsApp',
    copiar: 'Copiar el mensaje',
    copiado: '¡Copiado!',
    whatsapp: 'Abrir WhatsApp',
    // Mensaje listo para pegar en el grupo. Cálido, claro, sin sonar a cobrador.
    mensajePublicado: (mes: string, total: string, url: string) =>
      `Vecinos, ya está el cierre de ${mes.toLowerCase()}: S/\u00A0${total} en total, repartido entre los siete. Pueden ver su cuota y cómo pagar acá: ${url}`,
    mensajeCorreccion: (mes: string, url: string) =>
      `Vecinos, corregí el cierre de ${mes.toLowerCase()}. Revisen su cuota actualizada acá: ${url}`,
  },
  admin: {
    loQueToca: 'Lo que toca ahora',
    cerrarMes: (mes: string) => `Cerrar ${mes.toLowerCase()}.`,
    pasoDe: (paso: number) => `Paso ${paso} de 7`,
    cierrePasos: 'Lecturas, recibos y revisión. Unos diez minutos, y se guarda solo en cada paso.',
    cierrePaso: (paso: number) => `Vas por el paso ${paso} de 7. Lo que hiciste ya está guardado.`,
    empezar: (mes: string) => `Empezar ${mes.toLowerCase()}`,
    seguirCon: (mes: string) => `Seguir con ${mes.toLowerCase()}`,
    pagosDe: (mes: string) => `Pagos de ${mes.toLowerCase()}`,
    confirmadosDe: (n: number) => `${n} de 7 confirmados`,
    graficoPagos: (n: number) => `${n} de 7 pagos confirmados`,
    pagosAlDia: 'Nada por atender: todos los pagos de este mes están al día.',
    confirmados: (n: number) => (n === 1 ? '1 confirmado' : `${n} confirmados`),
    herramientas: 'Herramientas',
    notaCorregir: 'Lecturas, recibos, gastos, lo que sea',
    accesoFijos: 'Gastos fijos',
    notaFijos: (n: number, total: string) => `${n} conceptos · S/\u00A0${total} al mes`,
    accesoPagosPasados: 'Pagos de un mes anterior',
    notaPagosPasados: 'Confirmar lo que llegó tarde',
    accesoExportar: 'Exportar el año en Excel',
    notaExportar: 'Un libro con todos los meses',
    volver: 'Volver a Inicio',
    entrar: 'Administrar el edificio',
    pinTitulo: 'Administrar el edificio',
    pinTexto: 'La clave la tiene quien administra.',
    /**
     * Lo que oye quien teclea el PIN **sin ver la pantalla**.
     *
     * El PIN incorrecto no lleva mensaje a propósito —solo sacude el campo y lo
     * limpia (`README` §7)—, así que sin esto no había ninguna señal: ni cuántos
     * dígitos llevaba, ni que se había vaciado. Se tecleaba a ciegas.
     */
    pinDigitos: (cuantos: number) =>
      cuantos === 0 ? 'Sin dígitos.' : `${cuantos} de 4 dígitos.`,
    titulo: 'Administración',
  },
} as const

export type Copys = typeof COPYS

/**
 * La línea que va debajo de la píldora de estado, en Inicio y en Mi
 * departamento.
 *
 * Está aquí y no en cada pantalla porque las dos la escribían por separado con
 * el mismo `if` anidado, y el cuarto estado —cuota en cero— habría que haberlo
 * agregado en los dos sitios. Ojo con el `pago!` de las dos últimas ramas: sin
 * pago solo se puede caer en los dos primeros casos, y por eso están antes.
 */
export function detalleDe(
  estado: EstadoCuota,
  pago: { estado: EstadoPago; fecha: string; op?: string | null; monto?: number | null } | null | undefined,
  cuota?: number,
): string {
  if (estado === 'falta-parte') return COPYS.inicio.detalleFaltaParte(pago!.monto ?? 0, cuota ?? 0)
  if (estado === 'sin-cobro') return COPYS.inicio.detalleSinCobro
  if (estado === 'sin-registrar') return COPYS.inicio.detalleSinRegistrar
  if (estado === 'en-verificacion') return COPYS.inicio.detalleEnVerificacion(fechaCorta(pago!.fecha))
  return COPYS.inicio.detalleAlDia(fechaCorta(pago!.fecha), pago!.op ?? '—')
}
