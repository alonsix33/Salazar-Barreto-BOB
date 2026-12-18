import { expect, test, type Page } from './basedatos'

/**
 * Lo que el teléfono guardó no puede quedarse pegado.
 *
 * Con la red lenta (más de 3 s), el service worker sirve su copia guardada.
 * El verificador adversarial de datos encontró dos casos en que esa copia vieja
 * se quedaba para siempre y el vecino veía «Pendiente · Pagar mi cuota» con su
 * pago ya confirmado —el riesgo es que pague dos veces—:
 *
 *  1. Las hojas guardaban sin vencimiento la respuesta que venía de la copia.
 *  2. Una pantalla servida desde la copia nunca se renovaba: la huella con que
 *     comparar se tomaba después, ya al día.
 */

/** El 501 con la app abierta una vez, para que el worker guarde pantallas y datos. */
async function vecinoConCopiaGuardada(page: Page) {
  await page.context().addCookies([{ name: 'sb_dpto', value: '501', domain: 'localhost', path: '/' }])
  await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await page.reload()
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  await expect(page.getByText('Pagar mi cuota')).toBeVisible()
  // Que el worker termine de guardar lo que pidió la precarga de las hojas.
  await page.waitForTimeout(2500)
}

/** Otro teléfono: el 501 avisa y el administrador lo confirma. */
async function pagoConfirmadoEnOtroLado(page: Page) {
  const aviso = await page.request.post('/api/pagos/aviso', { data: { mes: '2026-06', dpto: '501' } })
  expect(aviso.ok(), await aviso.text()).toBeTruthy()
  const confirmar = await page.request.post('/api/pagos/confirmar', { data: { mes: '2026-06', dpto: '501' } })
  expect(confirmar.ok(), await confirmar.text()).toBeTruthy()
}

test('una hoja que recibió la copia del worker se renueva cuando vuelve la red', async ({ page }) => {
  await vecinoConCopiaGuardada(page)
  await pagoConfirmadoEnOtroLado(page)
  await page.close()

  // La app se abre de nuevo con los datos de las hojas tardando 3,5 s: el
  // worker sirve su copia (con el pago todavía pendiente).
  const contexto = page.context()
  await contexto.route('**/api/meses/**', async (ruta) => {
    await new Promise((ok) => setTimeout(ok, 3500))
    await ruta.continue().catch(() => undefined)
  })
  const otra = await contexto.newPage()
  await otra.goto('/')
  await otra.waitForTimeout(6000)
  // Vuelve la red normal, y el vecino vuelve a la app.
  await contexto.unrouteAll({ behavior: 'ignoreErrors' })
  await otra.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await otra.waitForTimeout(2500)

  await otra.getByRole('button', { name: /constancia/i }).first().click()
  const hoja = otra.getByRole('dialog').last()
  await expect(hoja.getByText('Pagado').first()).toBeVisible({ timeout: 8000 })
  await expect(hoja.getByRole('button', { name: /Pagar este mes/ })).toHaveCount(0)
})

test('una pantalla servida desde la copia del worker se renueva sola', async ({ page }) => {
  await vecinoConCopiaGuardada(page)
  await pagoConfirmadoEnOtroLado(page)
  await page.close()

  // Ahora lo lento es la pantalla misma: el worker sirve la copia guardada de
  // Inicio, que dice «Pagar mi cuota» y trae la huella de entonces.
  const contexto = page.context()
  // El pedido de la pantalla lo hace el worker y Playwright lo ve como `fetch`,
  // no como `document`: se reconoce por la ruta y por venir del worker.
  await contexto.route('**/*', async (ruta) => {
    const pedido = ruta.request()
    if (pedido.serviceWorker() && new URL(pedido.url()).pathname === '/') {
      await new Promise((ok) => setTimeout(ok, 3500))
    }
    await ruta.continue().catch(() => undefined)
  })
  const otra = await contexto.newPage()
  const pantalla = await otra.goto('/', { timeout: 20_000 })
  // Sin esto la prueba pasaba aunque la pantalla viniera de la red, al día.
  expect(pantalla?.headers()['x-sb-desde-cache'], 'la pantalla tiene que venir de la copia').toBeTruthy()
  // La huella de ahora no coincide con la de la pantalla: se renueva sola, sin
  // que el vecino tenga que hacer nada.
  await expect(otra.getByText('Pagar mi cuota')).toHaveCount(0, { timeout: 12_000 })
  await expect(otra.getByText(/Pagado|Estás al día/).first()).toBeVisible()
  await contexto.unrouteAll({ behavior: 'ignoreErrors' })
})

test.describe('un refresco que Next descarta', () => {
  // El worker pasa por fuera de `page.route`: sin él, el freno alcanza a todo.
  test.use({ serviceWorkers: 'block' })

  test('avisar el pago y cambiar de pestaña al instante no vuelve a decir «Pendiente»', async ({ page }) => {
    await page.context().addCookies([{ name: 'sb_dpto', value: '501', domain: 'localhost', path: '/' }])
    let lento = false
    // Las pantallas pedidas de verdad (no las precargas) tardan 1,5 s: el
    // refresco tras avisar sigue en vuelo cuando el vecino toca otra pestaña.
    await page.route('**/*', async (ruta) => {
      const h = ruta.request().headers()
      if (lento && h['rsc'] && !h['next-router-prefetch']) await new Promise((ok) => setTimeout(ok, 1500))
      await ruta.continue().catch(() => undefined)
    })
    await page.goto('/mis-pagos')
    await expect(page.getByText('Pendiente').first()).toBeVisible()
    await page.locator('nav a[href="/"]').click()
    await page.getByRole('button', { name: /Pagar mi cuota/ }).first().click()
    await page.getByRole('button', { name: 'Ya transferí' }).click()
    lento = true
    const aviso = page.waitForResponse((r) => r.url().includes('/api/pagos/aviso'))
    await page.getByRole('button', { name: 'Avisar que ya pagué' }).click()
    expect((await aviso).ok()).toBeTruthy()
    await page.getByRole('button', { name: 'Entendido' }).click()
    await page.waitForTimeout(400)
    await page.locator('nav a[href="/mis-pagos"]').click()
    await expect(page.getByText(/En verificación/).first()).toBeVisible({ timeout: 8000 })
    lento = false
    await page.locator('nav a[href="/"]').click()
    await expect(page.getByText(/En verificación/).first()).toBeVisible({ timeout: 8000 })
    await expect(page.getByRole('button', { name: /Pagar mi cuota/ })).toHaveCount(0)
  })
})

test('con una hoja abierta y el refresco lento, comprobar la versión no entra en bucle', async ({ page }) => {
  await vecinoConCopiaGuardada(page)
  const contexto = page.context()
  const cuenta = { version: 0, refrescos: 0 }
  let lento = false
  await contexto.route('**/*', async (ruta) => {
    const pedido = ruta.request()
    const h = pedido.headers()
    if (pedido.url().includes('/api/version')) cuenta.version++
    if (h['rsc'] && decodeURIComponent(h['next-router-state-tree'] ?? '').includes('refetch')) {
      cuenta.refrescos++
      if (lento) await new Promise((ok) => setTimeout(ok, 2000))
    }
    await ruta.continue().catch(() => undefined)
  })
  await page.goto('/mis-pagos')
  // Una hoja con datos propios abierta: sus pedidos pasan por el worker, y el
  // worker avisa «desde-red» tras cada uno.
  await page.getByText('Junio', { exact: true }).first().click()
  await expect(page.getByRole('dialog').last()).toBeVisible()
  await page.waitForTimeout(1500)
  await pagoConfirmadoEnOtroLado(page)
  cuenta.version = 0
  cuenta.refrescos = 0
  lento = true
  await page.waitForTimeout(5500)
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await page.waitForTimeout(8000)
  lento = false
  await page.waitForTimeout(4000)
  // Antes del arreglo: ~70 pedidos de versión por segundo y cientos de refrescos.
  expect(cuenta.version, JSON.stringify(cuenta)).toBeLessThanOrEqual(8)
  expect(cuenta.refrescos, JSON.stringify(cuenta)).toBeLessThanOrEqual(6)
  // Y al final la pantalla quedó al día.
  const huella = await page.evaluate(() => document.querySelector<HTMLElement>('[data-sb-version]')?.dataset.sbVersion)
  const r = await page.request.get('/api/version')
  expect(huella).toBe((await r.json()).version)
})
