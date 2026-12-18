import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * El service worker no puede retener una respuesta hasta guardarla.
 *
 * `cache.put` lee la respuesta entera. Si el worker lo espera antes de
 * devolverla, la página deja de llegar por partes: el esqueleto no se ve y el
 * primer contenido llega al final. Medido en producción: 425 ms sin worker,
 * 870–1290 ms con él. Dentro del manejo de `fetch`, guardar va siempre en
 * `ev.waitUntil(...)`, después de tener la respuesta para devolver.
 */
const SW = fs.readFileSync(path.join(__dirname, '../../public/sw.js'), 'utf8')

function manejoDeFetch(codigo: string): string {
  const inicio = codigo.indexOf("self.addEventListener('fetch'")
  expect(inicio, 'no se encontró el manejo de fetch en sw.js').toBeGreaterThan(-1)
  const siguiente = codigo.indexOf('self.addEventListener(', inicio + 10)
  return codigo.slice(inicio, siguiente === -1 ? undefined : siguiente)
}

describe('sw.js no retiene respuestas para guardarlas', () => {
  const fetchHandler = manejoDeFetch(SW)

  it('ningún `await guardar(` dentro del manejo de fetch', () => {
    expect(fetchHandler).not.toMatch(/await\s+guardar\s*\(/)
  })

  it('las copias se guardan con ev.waitUntil', () => {
    const conWaitUntil = fetchHandler.match(/ev\.waitUntil\(\s*caches\.open\(/g) ?? []
    // Estáticos, API (dos ramas) y pantallas.
    expect(conWaitUntil.length).toBeGreaterThanOrEqual(4)
  })

  it('la huella de versión no pasa por el worker (ni copia ni plazo de 3 s)', () => {
    // Dentro del bloque que devuelve sin `respondWith`, junto a lo de admin.
    const bloque = fetchHandler.match(/if \(\s*url\.pathname\.startsWith\('\/api\/admin\/'\)[\s\S]*?\)\s*return/)
    expect(bloque?.[0]).toMatch(/url\.pathname === '\/api\/version'/)
  })
})
