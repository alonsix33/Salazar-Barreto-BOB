import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  typedRoutes: true,
  experimental: {
    /**
     * **Lo que el teléfono ya tiene no caduca por tiempo.** En Next 15 una
     * página dinámica precargada se reutiliza 5 minutos y luego se vuelve a
     * pedir al servidor; reabrir la app desde segundo plano caía justo ahí: la
     * pestaña tardaba medio segundo en reaccionar (medido). Aquí vale un día —la frescura no la da el reloj—,
     * y lo que la renueva es que haya **datos nuevos**: `DatosAlDia`
     * (layout-cliente.tsx) compara una huella al volver a la app, y las
     * acciones propias refrescan al terminar.
     *
     * Está marcado como experimental, pero existe desde 14.2 y en 15 es la
     * forma documentada de fijar esta caché.
     */
    staleTimes: { dynamic: 86_400, static: 86_400 },
  },
  /**
   * Las direcciones de antes del rediseño. Hay avisos push ya enviados y
   * accesos guardados que apuntan a ellas: llevan a la pestaña que hoy tiene
   * eso, en vez de a un 404.
   */
  async redirects() {
    return [
      { source: '/mes', destination: '/edificio', permanent: false },
      { source: '/mes/:mes', destination: '/edificio/:mes', permanent: false },
      { source: '/historial', destination: '/edificio/anio', permanent: false },
      { source: '/mi-departamento', destination: '/mis-pagos', permanent: false },
    ]
  },
}

export default nextConfig
