import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Cada pantalla carga con **su** esqueleto. Un esqueleto solo ayuda si lo que
 * llega después tiene esa forma; antes había uno solo, parecido a Inicio, y en
 * Avisos o Administración se veía una pantalla y llegaba otra distinta.
 */
const RAIZ = path.resolve(import.meta.dirname, '../..')
const ESQUELETO = fs.readFileSync(path.join(RAIZ, 'components/ui/Esqueleto.tsx'), 'utf8')

const PANTALLAS: Record<string, string> = {
  'app/(inicio)/loading.tsx': 'inicio',
  'app/edificio/loading.tsx': 'edificio',
  'app/edificio/[mes]/loading.tsx': 'edificio',
  'app/edificio/anio/loading.tsx': 'anio',
  'app/mis-pagos/loading.tsx': 'mis-pagos',
  'app/avisos/loading.tsx': 'avisos',
  'app/admin/loading.tsx': 'admin',
}

describe('un esqueleto por pantalla', () => {
  it('no queda ningún loading.tsx sin revisar aquí', () => {
    const encontrados: string[] = []
    const recorrer = (dir: string) => {
      for (const e of fs.readdirSync(path.join(RAIZ, dir), { withFileTypes: true })) {
        const rel = path.join(dir, e.name)
        if (e.isDirectory()) recorrer(rel)
        else if (e.name === 'loading.tsx') encontrados.push(rel)
      }
    }
    recorrer('app')
    expect(encontrados.sort()).toEqual(Object.keys(PANTALLAS).sort())
  })

  for (const [archivo, forma] of Object.entries(PANTALLAS)) {
    it(`${archivo} usa la silueta «${forma}»`, () => {
      const codigo = fs.readFileSync(path.join(RAIZ, archivo), 'utf8')
      expect(codigo).toContain(`<Esqueleto forma="${forma}" />`)
    })
  }

  it('cada silueta está dibujada', () => {
    for (const forma of new Set(Object.values(PANTALLAS))) {
      expect(ESQUELETO, `falta la forma ${forma}`).toContain(`forma === '${forma}' &&`)
    }
  })

  it('el esqueleto aparece de inmediato, sin retraso', () => {
    const css = fs.readFileSync(path.join(RAIZ, 'app/globals.css'), 'utf8')
    // Sin retraso: un retraso deja la pantalla en blanco justo cuando más se nota.
    expect(css).toMatch(/\.esqueleto-pantalla\s*\{[^}]*animation:\s*esqueleto-aparece\s+120ms[^;]*backwards/)
    expect(css).not.toMatch(/esqueleto-aparece[^;]*\d+ms[^;]*\d+ms/)
    expect(ESQUELETO).toContain('esqueleto-pantalla')
  })
})

describe('el layout raíz no retiene el primer byte', () => {
  it('no espera a la base antes de dibujar (la huella va en su propio Suspense)', () => {
    const layout = fs.readFileSync(path.join(RAIZ, 'app/layout.tsx'), 'utf8')
    const raiz = layout.slice(layout.indexOf('export default async function RootLayout'))
    // Lo único que puede esperar el layout es la cookie: el esqueleto de
    // `loading.tsx` no sale hasta que el layout termina.
    const esperas = raiz.match(/await\s+[\w.]+\(/g) ?? []
    expect(esperas).toEqual(['await dptoElegido('])
    expect(raiz).toMatch(/<Suspense[^>]*>\s*<HuellaDeLaPagina/)
  })
})
