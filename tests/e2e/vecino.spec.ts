import { expect, test } from './basedatos'
import { COPYS } from '@/lib/copys'

/**
 * El recorrido del vecino por la app rediseñada.
 *
 * Tres pestañas —Inicio, Edificio, Mis pagos—, pagar en dos pasos y una
 * bienvenida que sale una sola vez. Lo que se comprueba aquí es lo que un
 * vecino hace con el dedo, no el marcado: que el enlace lleva adonde dice, que
 * avisar un pago cambia lo que ve, y que las direcciones viejas —las que ya
 * están pegadas en el grupo de WhatsApp— siguen llegando a algún sitio.
 */

const sinDepartamento = { cookies: [], origins: [] }

function como(dpto: string) {
  return [{ name: 'sb_dpto', value: dpto, domain: 'localhost', path: '/' }]
}

test.describe('las direcciones viejas siguen funcionando', () => {
  for (const [vieja, nueva] of [
    ['/mes', '/edificio'],
    ['/mes/2026-06', '/edificio/2026-06'],
    ['/historial', '/edificio/anio'],
    ['/mi-departamento', '/mis-pagos'],
  ] as const) {
    test(`${vieja} lleva a ${nueva}`, async ({ page }) => {
      await page.goto(vieja)
      await expect(page).toHaveURL(new RegExp(`${nueva}$`))
      // Y no a una pantalla de error con la dirección bonita.
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.getByText(COPYS.carga.noPudimos)).toHaveCount(0)
    })
  }
})

test.describe('las tres pestañas', () => {
  test('cada una lleva a su pantalla, y la activa se anuncia', async ({ page }) => {
    await page.goto('/')
    const nav = page.getByRole('navigation').last()

    await nav.getByRole('link', { name: COPYS.nav.edificio }).click()
    await expect(page).toHaveURL(/\/edificio$/)
    await expect(page.getByText(COPYS.edificio.costo)).toBeVisible()
    await expect(nav.getByRole('link', { name: COPYS.nav.edificio })).toHaveAttribute('aria-current', 'page')

    await nav.getByRole('link', { name: COPYS.nav.misPagos }).click()
    await expect(page).toHaveURL(/\/mis-pagos$/)
    await expect(page.getByText(COPYS.misPagos.mesAMes)).toBeVisible()

    await nav.getByRole('link', { name: COPYS.nav.inicio }).click()
    await expect(page).toHaveURL(/localhost:\d+\/$/)
  })

  test('en Edificio se pasa de «por mes» a «todo el año» y de ahí a un mes', async ({ page }) => {
    await page.goto('/edificio')
    await page.getByRole('link', { name: /Todo el año/ }).click()
    await expect(page).toHaveURL(/\/edificio\/anio$/)
    await expect(page.getByText(COPYS.edificio.mesAMes)).toBeVisible()

    await page.locator('a[href="/edificio/2026-06"]').click()
    await expect(page).toHaveURL(/\/edificio\/2026-06$/)
    await expect(page.getByText(COPYS.edificio.quienPago)).toBeVisible()
  })

  test('«cuántos pagaron», en Inicio, lleva a Edificio, donde están los nombres', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('link', { name: /de 7 pagaron/ }).click()
    await expect(page).toHaveURL(/\/edificio$/)
    await expect(page.getByText(COPYS.edificio.quienPago)).toBeVisible()
  })
})

test.describe('pagar, en dos pasos', () => {
  test('la cuenta y el CCI se ven los dos; avisar cambia el estado en Inicio', async ({ page }) => {
    // El 501 es el que en la semilla no ha avisado su pago de junio.
    await page.context().addCookies(como('501'))
    await page.goto('/')
    await expect(page.getByText(COPYS.estados['sin-registrar']).first()).toBeVisible()

    await page.getByRole('button', { name: COPYS.cuota.pagar }).click()
    const hoja = page.getByRole('dialog')
    await expect(hoja).toBeVisible()
    // Quien paga desde otro banco necesita el CCI tan a la vista como la cuenta.
    await expect(hoja.getByText(/Si pagas desde el /)).toBeVisible()
    await expect(hoja.getByText(COPYS.pagar.siOtro)).toBeVisible()

    // Paso 2, y se puede volver sin haber avisado nada.
    await hoja.getByRole('button', { name: COPYS.pagar.yaTransferi }).click()
    await hoja.getByRole('button', { name: COPYS.pagar.volver }).click()
    await expect(hoja.getByText(COPYS.pagar.siOtro)).toBeVisible()
    const antes = await (await page.request.get('/api/meses/2026-06')).json()
    expect(
      (antes.pagos as Record<string, { estado: string } | undefined>)['501']?.estado ?? null,
      'volver atrás no puede haber avisado el pago',
    ).not.toBe('aviso')

    await hoja.getByRole('button', { name: COPYS.pagar.yaTransferi }).click()
    await hoja.getByRole('button', { name: COPYS.pagar.avisar }).click()
    // Se espera a que el aviso llegue: irse antes corta la petición a medias.
    await expect(hoja.getByText(/ya avisaste/i)).toBeVisible()

    await page.goto('/')
    await expect(page.getByText(COPYS.estados['en-verificacion']).first()).toBeVisible()
    await expect(page.getByRole('button', { name: COPYS.cuota.pagar })).toHaveCount(0)
  })

  test('quien ya está al día no ve el botón de pagar: ve su constancia', async ({ page }) => {
    // El 401 tiene junio confirmado en la semilla.
    await page.goto('/')
    await expect(page.getByText(COPYS.cuota.alDia)).toBeVisible()
    await expect(page.getByRole('button', { name: COPYS.cuota.pagar })).toHaveCount(0)
    await page.getByRole('button', { name: COPYS.cuota.verConstancia }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
  })
})

test.describe('la primera vez', () => {
  test.use({ storageState: sinDepartamento })

  test('se elige departamento, sale la bienvenida una sola vez y se puede saltar', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByText(COPYS.onboarding.titulo)).toBeVisible()
    await page.locator('label', { hasText: '301' }).click()
    await page.getByRole('button', { name: COPYS.onboarding.entrarComo('301') }).click()

    await expect(page).toHaveURL(/\/bienvenida$/)
    await expect(page.getByRole('heading', { name: COPYS.recorrido.pasos[0]!.titulo })).toBeVisible()
    await page.getByRole('button', { name: COPYS.recorrido.siguiente }).click()
    await expect(page.getByRole('heading', { name: COPYS.recorrido.pasos[1]!.titulo })).toBeVisible()

    await page.getByRole('button', { name: COPYS.recorrido.saltar }).click()
    await expect(page).toHaveURL(/localhost:\d+\/$/)
    await expect(page.getByText(/Depa 301/)).toBeVisible()

    // Cambiar de departamento después no vuelve a enseñar la bienvenida.
    await page.context().clearCookies({ name: 'sb_dpto' })
    await page.goto('/')
    await page.locator('label', { hasText: '101' }).click()
    await page.getByRole('button', { name: COPYS.onboarding.entrarComo('101') }).click()
    await expect(page).toHaveURL(/localhost:\d+\/$/)
    await expect(page.getByText(/Depa 101/)).toBeVisible()
  })
})
