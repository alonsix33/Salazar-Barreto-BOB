import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  typedRoutes: true,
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
