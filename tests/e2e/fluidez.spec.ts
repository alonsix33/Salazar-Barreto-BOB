import { expect, test, type Page } from './basedatos'

/**
 * Fluidez: lo que hace que la app se sienta instantánea, comprobado en el
 * navegador. Cada prueba nació de una medición contra producción (Lima
 * simulada): Inicio a 1,3–1,8 s cada vuelta porque nunca se precargaba, la
 * animación de entrada repitiéndose en cada pestaña, «Cargando…» en las hojas,
 * doce precargas por visita a Edificio.
 */

/** Las peticiones de páginas (RSC) que hace el router; `prefetch` las distingue. */
function vigilarRsc(page: Page) {
  const vistas: { ruta: string; precarga: boolean }[] = []
  page.on('request', (r) => {
    const u = new URL(r.url())
    if (!u.search.includes('_rsc') && !r.headers()['rsc']) return
    vistas.push({ ruta: u.pathname, precarga: Boolean(r.headers()['next-router-prefetch']) || r.headers()['next-router-prefetch'] === '1' })
  })
  return vistas
}

test('tras renovarse los datos, ir a Inicio sigue sin esperar: la barra vuelve a precargar', async ({ page }) => {
  // Un refresco del router (lo que pasa al llegar datos nuevos o tras una
  // acción propia) vacía TODO lo precargado. La barra tiene que volver a pedir
  // sus pestañas; antes, desde ahí, cada pestaña esperaba al servidor.
  await page.context().addCookies([{ name: 'sb_dpto', value: '501', domain: 'localhost', path: '/' }])
  await page.goto('/')
  await page.locator('nav a[href="/mis-pagos"]').click()
  await expect(page.getByText('Tus pagos')).toBeVisible()
  const r = await page.request.post('/api/pagos/aviso', { data: { mes: '2026-06', dpto: '501' } })
  expect(r.ok(), await r.text()).toBeTruthy()
  await page.waitForTimeout(5_500)
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  // El refresco por datos nuevos y la precarga que lo sigue cuando termina.
  await expect(page.getByText(/En verificación/).first()).toBeVisible({ timeout: 8000 })
  await page.waitForTimeout(2500)
  const vistas = vigilarRsc(page)
  await page.locator('nav a[href="/"]').click()
  await expect(page.getByText('Tu cuota de').first()).toBeVisible()
  await page.waitForTimeout(300)
  const aInicioSinPrecarga = vistas.filter((v) => v.ruta === '/' && !v.precarga)
  expect(aInicioSinPrecarga, JSON.stringify(vistas)).toEqual([])
})

test('Edificio no precarga los doce meses al abrirse; el mes se precarga al tocarlo', async ({ page }) => {
  const vistas = vigilarRsc(page)
  await page.goto('/edificio')
  await expect(page.getByText('Quién ya pagó')).toBeVisible()
  await page.waitForTimeout(1500)
  const deMeses = vistas.filter((v) => /^\/edificio\/\d{4}-\d{2}$/.test(v.ruta))
  expect(deMeses.length, JSON.stringify(deMeses)).toBeLessThanOrEqual(1)
})

test('la animación de entrada se ve la primera vez y no se repite al cambiar de pestaña', async ({ page }) => {
  await page.goto('/')
  const primera = await page.locator('.entra').first().evaluate((el) => getComputedStyle(el).animationName)
  expect(primera).toBe('subir')
  await page.waitForTimeout(1300)
  await page.locator('nav a[href="/edificio"]').click()
  await expect(page.getByText('Quién ya pagó')).toBeVisible()
  const nombres = await page.locator('.entra').evaluateAll((els) => els.map((el) => getComputedStyle(el).animationName))
  expect(nombres.length).toBeGreaterThan(0)
  expect(new Set(nombres)).toEqual(new Set(['none']))
})

test('la pestaña tocada se marca activa al instante, aunque la pantalla tarde', async ({ page }) => {
  // Que toda página tarde 2,5 s —también las precargas—, desde antes de cargar:
  // así el toque tiene que esperar de verdad a la red.
  await page.route(/_rsc=/, async (ruta) => {
    await new Promise((ok) => setTimeout(ok, 2500))
    await ruta.continue().catch(() => undefined)
  })
  await page.goto('/')
  await expect(page.getByText('Tu cuota de').first()).toBeVisible()
  await page.locator('nav a[href="/edificio"]').click()
  await expect(page.locator('nav a[href="/edificio"]')).toHaveClass(/nav-destino-activo/, { timeout: 300 })
  await expect(page.locator('nav a[href="/"]')).not.toHaveClass(/nav-destino-activo/)
  await page.unrouteAll({ behavior: 'ignoreErrors' })
})

test('el mes tocado se marca al instante, aunque la pantalla tarde', async ({ page }) => {
  await page.route(/_rsc=/, async (ruta) => {
    await new Promise((ok) => setTimeout(ok, 2500))
    await ruta.continue().catch(() => undefined)
  })
  await page.goto('/edificio')
  await expect(page.getByText('Quién ya pagó')).toBeVisible()
  const otro = page.locator('[role="tab"][data-activo="no"]').first()
  const href = await otro.getAttribute('href')
  await otro.click()
  await expect(page.locator(`[role="tab"][href="${href}"]`)).toHaveAttribute('data-activo', 'si', { timeout: 300 })
  await expect(page.locator('[role="tab"][data-activo="si"]')).toHaveCount(1)
  await page.unrouteAll({ behavior: 'ignoreErrors' })
})

test.describe('hojas', () => {
  // Sin service worker: sus pedidos no pasan por `page.route`, y la API lenta
  // de esta prueba no se notaría.
  test.use({ serviceWorkers: 'block' })
test('las hojas del vecino abren sin «Cargando…»: sus datos ya se habían pedido', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('Tu cuota de').first()).toBeVisible()
  // Tiempo para la precarga; después, la API se vuelve lenta (1,5 s): si la
  // hoja tuviera que pedir sus datos al abrirse, se vería «Cargando…».
  await page.waitForTimeout(1500)
  await page.route('**/api/**', async (ruta) => {
    await new Promise((ok) => setTimeout(ok, 1500))
    await ruta.continue().catch(() => undefined)
  })
  await page.getByRole('button', { name: /Ver mi constancia/ }).click()
  const hoja = page.getByRole('dialog')
  await expect(hoja.getByRole('button', { name: /Compartir constancia/ })).toBeVisible({ timeout: 400 })
  await expect(hoja.getByText(/Cargando/)).toHaveCount(0)

  await page.keyboard.press('Escape')
  await page.locator('nav a[href="/mis-pagos"]').click()
  await expect(page.getByText('Tus pagos')).toBeVisible()
  await page.getByRole('button', { name: /Ver mis lecturas/ }).click()
  await expect(page.getByRole('dialog').getByText(/meses de lecturas/)).toBeVisible({ timeout: 400 })
  await page.unrouteAll({ behavior: 'ignoreErrors' })
})
})

test('con datos nuevos, al volver a la app la pantalla se renueva sola', async ({ page }) => {
  await page.context().addCookies([{ name: 'sb_dpto', value: '501', domain: 'localhost', path: '/' }])
  await page.goto('/')
  await expect(page.getByText('Tu cuota de').first()).toBeVisible()
  const antes = await (await page.request.get('/api/version')).json()

  // Otro teléfono —aquí, la API— avisa el pago del 501.
  const r = await page.request.post('/api/pagos/aviso', { data: { mes: '2026-06', dpto: '501' } })
  expect(r.ok(), await r.text()).toBeTruthy()
  const despues = await (await page.request.get('/api/version')).json()
  expect(despues.version).not.toBe(antes.version)

  // La comprobación al volver tiene un mínimo de 5 s entre una y otra.
  await page.waitForTimeout(5_500)
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(page.getByText('En verificación').first()).toBeVisible({ timeout: 8000 })
})

test('sin datos nuevos, volver a la app no refresca nada', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('Tu cuota de').first()).toBeVisible()
  await page.waitForTimeout(5_500)
  const vistas = vigilarRsc(page)
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await page.waitForTimeout(1500)
  expect(vistas.filter((v) => v.ruta === '/' && !v.precarga), JSON.stringify(vistas)).toEqual([])
})
