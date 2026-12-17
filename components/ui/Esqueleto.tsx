/**
 * El esqueleto que se ve mientras una pantalla trae sus datos.
 *
 * **Uno por pantalla, con su forma de verdad.** Un esqueleto solo ayuda si lo
 * que llega después tiene esa misma forma: el ojo ya sabe dónde va a estar cada
 * cosa y el contenido «se llena» en vez de reemplazar a otra pantalla. Antes
 * había uno solo, parecido a Inicio, y en Avisos o en Administración se veía
 * una pantalla y luego llegaba otra distinta.
 *
 * **No aparece si los datos llegan rápido.** Se queda invisible los primeros
 * 150 ms (`.esqueleto-pantalla` en globals.css): con la precarga, la mayoría de
 * las veces la pantalla llega antes, y un esqueleto que parpadea un instante se
 * siente más lento que no ver nada.
 *
 * Y las decisiones de honestidad de siempre:
 *
 *  - **No pinta cifras falsas.** Son bloques grises, no números de ejemplo ni
 *    ceros. Un cero que en realidad significa «todavía no lo sé» es la clase de
 *    dato inventado que `05` prohíbe, y en una app de dinero se lee como saldo.
 *  - **Lo dice con palabras**, no solo con bloques: un lector de pantalla no ve
 *    un rectángulo gris. De ahí el `role="status"` y el texto para lectores.
 *  - **Se queda quieto si el sistema lo pide.** Con `prefers-reduced-motion` no
 *    late: se ve el mismo gris, sin animación.
 */

export type FormaEsqueleto = 'inicio' | 'edificio' | 'anio' | 'mis-pagos' | 'avisos' | 'admin'

const B = ({ c }: { c: string }) => <span className={`esqueleto-bloque ${c}`} />

export function Esqueleto({ forma }: { forma: FormaEsqueleto }) {
  const conNav = forma !== 'avisos' && forma !== 'admin'
  return (
    <div
      className={`pantalla scroll-limpio esqueleto-pantalla${conNav ? ' con-nav' : ''}`}
      role="status"
      aria-live="polite"
      data-esqueleto={forma}
    >
      <span className="sr-only">Cargando…</span>
      {forma === 'inicio' && <Inicio />}
      {forma === 'edificio' && <EdificioMes />}
      {forma === 'anio' && <EdificioAnio />}
      {forma === 'mis-pagos' && <MisPagos />}
      {forma === 'avisos' && <Avisos />}
      {forma === 'admin' && <Admin />}
    </div>
  )
}

/** Sobre y título a la izquierda; a la derecha, el botón redondo si lo hay. */
function Cabecera({ boton = true }: { boton?: boolean }) {
  return (
    <div className="cabecera">
      <span className="esqueleto-cabecera-nueva">
        <B c="esqueleto-sobre" />
        <B c="esqueleto-titulo-nuevo" />
      </span>
      {boton && <B c="esq-circulo" />}
    </div>
  )
}

function Filas({ n, numero = false, icono = false }: { n: number; numero?: boolean; icono?: boolean }) {
  return (
    <div className="tarjeta tarjeta-lista">
      {Array.from({ length: n }, (_, i) => (
        <span key={i} className="fila esqueleto-fila-nueva">
          {numero && <B c="esq-numero" />}
          {icono && <B c="esq-icono" />}
          <span className="esq-textos">
            <B c="esqueleto-linea" />
            <B c="esq-linea-detalle" />
          </span>
          <B c="esqueleto-linea-corta" />
        </span>
      ))}
    </div>
  )
}

function Grafico({ barras = 12 }: { barras?: number }) {
  return (
    <span className="esq-barras" aria-hidden="true">
      {Array.from({ length: barras }, (_, i) => (
        <span key={i} className="esqueleto-bloque esq-barra" />
      ))}
    </span>
  )
}

function TituloSeccion() {
  return (
    <div className="titulo-seccion-fila">
      <B c="esq-titulo-seccion" />
    </div>
  )
}

function Inicio() {
  return (
    <>
      <Cabecera />
      <div className="columna">
        <div className="tarjeta esq-tarjeta">
          <span className="esq-fila-tope">
            <B c="esq-etiqueta" />
            <B c="esq-pildora" />
          </span>
          <B c="esq-cifra" />
          <B c="esq-boton" />
          <B c="esqueleto-linea esq-separada" />
          <B c="esqueleto-linea esq-separada" />
        </div>
        <div className="tarjeta esq-tarjeta">
          <B c="esqueleto-linea" />
          <B c="esqueleto-linea esq-separada" />
          <B c="esqueleto-linea esq-separada" />
        </div>
        <TituloSeccion />
        <div className="tarjeta esq-tarjeta">
          <B c="esq-etiqueta" />
          <B c="esq-titular" />
        </div>
        <div className="dos-tarjetas">
          <div className="tarjeta esq-tarjeta">
            <B c="esq-etiqueta" />
            <Grafico barras={6} />
          </div>
          <div className="tarjeta esq-tarjeta">
            <B c="esq-etiqueta" />
            <Grafico barras={7} />
          </div>
        </div>
      </div>
    </>
  )
}

function Segmentado() {
  return <B c="esqueleto-segmentado" />
}

function EdificioMes() {
  return (
    <>
      <Cabecera boton={false} />
      <div className="columna">
        <Segmentado />
        <span className="esq-chips" aria-hidden="true">
          {Array.from({ length: 5 }, (_, i) => (
            <B key={i} c="esq-chip" />
          ))}
        </span>
        <div className="tarjeta tarjeta-noche esq-tarjeta">
          <B c="esq-etiqueta esq-sobre-noche" />
          <B c="esq-cifra esq-sobre-noche" />
          <B c="esqueleto-linea esq-sobre-noche" />
        </div>
        <TituloSeccion />
        <Filas n={7} numero />
        <TituloSeccion />
        <Filas n={4} />
      </div>
    </>
  )
}

function EdificioAnio() {
  return (
    <>
      <Cabecera boton={false} />
      <div className="columna">
        <Segmentado />
        <div className="tarjeta esq-tarjeta">
          <B c="esq-etiqueta" />
          <B c="esq-titular" />
          <Grafico />
        </div>
        <div className="tarjeta esq-tarjeta">
          <B c="esq-etiqueta" />
          <B c="esq-titular" />
          <Grafico />
        </div>
        <TituloSeccion />
        <Filas n={6} />
      </div>
    </>
  )
}

function MisPagos() {
  return (
    <>
      <Cabecera />
      <div className="columna">
        <div className="tarjeta esq-tarjeta">
          <B c="esq-etiqueta" />
          <B c="esq-titular" />
          <Grafico />
        </div>
        <div className="tarjeta esq-tarjeta">
          <B c="esq-etiqueta" />
          <B c="esq-titular" />
          <B c="esqueleto-linea esq-separada" />
        </div>
        <TituloSeccion />
        <Filas n={6} />
      </div>
    </>
  )
}

function Avisos() {
  return (
    <>
      <div className="avisos-barra">
        <B c="esq-circulo" />
      </div>
      <div className="avisos-cabecera">
        <B c="esqueleto-titulo-nuevo" />
        <B c="esqueleto-linea esq-separada" />
      </div>
      <div className="columna">
        <TituloSeccion />
        <Filas n={1} icono />
        <TituloSeccion />
        <Filas n={1} icono />
        <TituloSeccion />
        <Filas n={1} icono />
      </div>
    </>
  )
}

function Admin() {
  return (
    <>
      <Cabecera />
      <div className="columna">
        <div className="tarjeta tarjeta-noche esq-tarjeta">
          <B c="esq-etiqueta esq-sobre-noche" />
          <B c="esq-titular esq-sobre-noche" />
          <B c="esq-boton esq-sobre-noche" />
        </div>
        <TituloSeccion />
        <div className="tarjeta esq-tarjeta">
          {/* La tira de los siete pagos, delgada como la de verdad. */}
          <B c="esq-tira" />
          <span className="fila esqueleto-fila-nueva">
            <B c="esq-numero" />
            <span className="esq-textos">
              <B c="esqueleto-linea" />
              <B c="esq-linea-detalle" />
            </span>
            <B c="esq-pildora" />
          </span>
          <span className="fila esqueleto-fila-nueva">
            <B c="esq-numero" />
            <span className="esq-textos">
              <B c="esqueleto-linea" />
              <B c="esq-linea-detalle" />
            </span>
            <B c="esq-pildora" />
          </span>
        </div>
        <TituloSeccion />
        <Filas n={4} icono />
      </div>
    </>
  )
}
