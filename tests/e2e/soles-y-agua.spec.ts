import { PrismaClient } from '@prisma/client'
import { expect, test } from './basedatos'

/**
 * Lo que se lee como plata lleva «S/», y «Falta una parte» solo si de verdad
 * falta.
 *
 * El caso real del 401: un mes pagó S/ 32.95 de más y el siguiente S/ 8.56 de
 * menos. Su balance era +24.39 a favor, y la lista decía «Falta una parte».
 */

/** Montos de prueba: se escriben directo en la base de pruebas (no hay ruta que reabra un pago confirmado). */
async function anotarMontos(montos: { mes: string; dpto: string; monto: number }[]) {
  const db = new PrismaClient()
  try {
    for (const m of montos) {
      await db.pago.update({ where: { mes_dptoId: { mes: m.mes, dptoId: m.dpto } }, data: { monto: m.monto } })
    }
  } finally {
    await db.$disconnect()
  }
}

async function cuota(page: import('./basedatos').Page, mes: string, dpto: string): Promise<number> {
  const r = await page.request.get(`/api/meses/${mes}`)
  // `json()` es `any`: se toma solo la cuota y se comprueba que sea número.
  const cuerpo = (await r.json()) as { resultado: { cuotas: Record<string, { total: number }> } }
  const total = cuerpo.resultado.cuotas[dpto]?.total
  if (typeof total !== 'number') throw new Error('sin cuota')
  return total
}

/** Una escritura de verdad por la API, para que la app tire su caché de la foto. */
async function escrituraQueInvalida(page: import('./basedatos').Page) {
  const r = await page.request.post('/api/pagos/confirmar', { data: { mes: '2026-06', dpto: '201' } })
  expect(r.ok(), await r.text()).toBeTruthy()
}

test('lo pagado de más en mayo cubre lo que faltó en junio: junio se ve pagado', async ({ page }) => {
  const mayo = await cuota(page, '2026-05', '401')
  const junio = await cuota(page, '2026-06', '401')
  await anotarMontos([
    { mes: '2026-05', dpto: '401', monto: Math.round((mayo + 32.95) * 100) / 100 },
    { mes: '2026-06', dpto: '401', monto: Math.round((junio - 8.56) * 100) / 100 },
  ])
  await escrituraQueInvalida(page)
  await page.context().addCookies([{ name: 'sb_dpto', value: '401', domain: 'localhost', path: '/' }])

  await page.goto('/mis-pagos')
  const lista = page.locator('.tarjeta-lista').last()
  await expect(lista.getByText(/^Junio$/)).toBeVisible()
  await expect(lista).not.toContainText('Falta una parte')
  await expect(lista).toContainText(/Pagado · \d+ jun/)
  await expect(page.getByText('S/ 24.39')).toBeVisible()
  // Cada monto de la lista lleva su símbolo.
  await expect(lista).toContainText(`S/ ${junio.toFixed(2)}`)

  await page.goto('/')
  await expect(page.getByText(/Estás al día/)).toBeVisible()
  await expect(page.getByRole('button', { name: /Pagar lo que falta/ })).toHaveCount(0)
})

test('sin nada a favor, sí falta, y se dice cuánto', async ({ page }) => {
  const junio = await cuota(page, '2026-06', '401')
  await anotarMontos([{ mes: '2026-06', dpto: '401', monto: Math.round((junio - 8.56) * 100) / 100 }])
  await escrituraQueInvalida(page)
  await page.context().addCookies([{ name: 'sb_dpto', value: '401', domain: 'localhost', path: '/' }])
  await page.goto('/mis-pagos')
  await expect(page.locator('.tarjeta-lista').last()).toContainText('Falta una parte')
  await page.goto('/')
  await expect(page.getByText(/Te faltan S\/\s8\.56/)).toBeVisible()
})

test('si lo de más cubre solo una parte, falta solo el resto', async ({ page }) => {
  const mayo = await cuota(page, '2026-05', '401')
  const junio = await cuota(page, '2026-06', '401')
  await anotarMontos([
    { mes: '2026-05', dpto: '401', monto: Math.round((mayo + 5) * 100) / 100 },
    { mes: '2026-06', dpto: '401', monto: Math.round((junio - 8.56) * 100) / 100 },
  ])
  await escrituraQueInvalida(page)
  await page.context().addCookies([{ name: 'sb_dpto', value: '401', domain: 'localhost', path: '/' }])
  await page.goto('/')
  await expect(page.getByText(/Te faltan S\/\s3\.56/)).toBeVisible()
})

test('la hoja del agua: el consumo en m³ manda, y el detalle es solo el agua en soles', async ({ page }) => {
  await page.context().addCookies([{ name: 'sb_dpto', value: '401', domain: 'localhost', path: '/' }])
  const r = await page.request.get('/api/meses/2026-06')
  const cuerpo = (await r.json()) as { resultado: { cuotas: Record<string, { total: number; agua: number; m3: number }> } }
  const q = cuerpo.resultado.cuotas['401']
  if (!q) throw new Error('sin cuota del 401')
  await page.goto('/mis-pagos')
  await page.locator('#agua').click()
  const hoja = page.getByRole('dialog').last()
  const fila = hoja.locator('li').filter({ hasText: 'Junio 2026' })
  await expect(fila).toContainText(`${q.m3.toFixed(2)} m³`)
  await expect(fila).toContainText(`S/ ${q.agua.toFixed(2)} de agua`)
  // La cuota completa no sale en la hoja del agua.
  await expect(fila).not.toContainText(q.total.toFixed(2))
})

test('«Copiar» el monto copia solo el número, como lo pide el banco', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  const junio = await cuota(page, '2026-06', '401')
  await anotarMontos([{ mes: '2026-06', dpto: '401', monto: Math.round((junio - 8.56) * 100) / 100 }])
  await escrituraQueInvalida(page)
  await page.context().addCookies([{ name: 'sb_dpto', value: '401', domain: 'localhost', path: '/' }])
  await page.goto('/')
  await page.getByRole('button', { name: /Pagar lo que falta/ }).click()
  await page.getByRole('button', { name: /Copiar el monto/i }).click()
  const copiado = await page.evaluate(() => navigator.clipboard.readText())
  expect(copiado).toMatch(/^\d+\.\d{2}$/)
})
