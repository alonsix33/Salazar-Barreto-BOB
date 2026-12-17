import { expect, test, type Page } from './basedatos'

/**
 * Las hojas: navegar desde ellas, el historial y el gesto de arrastrar.
 *
 * Todo esto estaba roto en producción y la suite entera pasaba en verde,
 * porque ninguna prueba tocaba un enlace dentro de una hoja ni usaba el botón
 * atrás. «Administrar el edificio» y «Ver los gastos de noviembre» no llevaban
 * a ningún lado: el `history.back()` del cierre deshacía la navegación. Y la
 * hoja no se podía cerrar deslizándola: el asa solo respondía a un toque.
 */

const ruta = (page: Page) => new URL(page.url()).pathname
const hojas = (page: Page) => page.getByRole('dialog')

async function abrirAjustes(page: Page) {
  await page.goto('/mis-pagos')
  await page.getByRole('button', { name: /^Ajustes/ }).first().click()
  await expect(hojas(page)).toHaveCount(1)
  await quieta(page)
}

/** Espera a que la hoja termine de entrar: medir antes es medir a medio camino. */
async function quieta(page: Page) {
  await page.waitForFunction(() => {
    const h = document.querySelector('[role=dialog]')
    return !!h && h.getAnimations().length === 0
  })
}

test.describe('navegar desde una hoja', () => {
  test('«Administrar el edificio» entra a la administración, y atrás vuelve sin hoja', async ({ page }) => {
    await abrirAjustes(page)
    await page.getByRole('link', { name: /Administrar el edificio/ }).click()
    await expect(page).toHaveURL(/\/admin$/)
    await expect(hojas(page)).toHaveCount(0)
    // Pasado el cierre, sigue ahí: el defecto era que a los 240 ms volvía.
    await page.waitForTimeout(800)
    await expect(page).toHaveURL(/\/admin$/)

    await page.goBack()
    await expect(page).toHaveURL(/\/mis-pagos$/)
    await page.waitForTimeout(500)
    await expect(hojas(page)).toHaveCount(0)
  })

  test('«Ver los gastos de …» en la constancia lleva a ese mes del edificio', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: /Ver mi constancia/ }).click()
    await expect(hojas(page)).toHaveCount(1)
    await page.getByRole('link', { name: /Ver los gastos de/ }).click()
    await expect(page).toHaveURL(/\/edificio\/\d{4}-\d{2}$/)
    await page.waitForTimeout(800)
    await expect(page).toHaveURL(/\/edificio\/\d{4}-\d{2}$/)
    await expect(hojas(page)).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Edificio', exact: true })).toBeVisible()
  })

  test('una pestaña tocada mientras la hoja baja no se deshace', async ({ page }) => {
    await abrirAjustes(page)
    await page.keyboard.press('Escape')
    await page.waitForTimeout(60)
    // `force`: durante la salida el velo deja pasar los toques a propósito.
    await page.locator('nav a[href="/edificio"]').click({ force: true })
    await expect(page).toHaveURL(/\/edificio$/)
    await page.waitForTimeout(800)
    await expect(page).toHaveURL(/\/edificio$/)
    await expect(hojas(page)).toHaveCount(0)
  })
})

test.describe('el botón atrás con hojas', () => {
  test('atrás con una hoja abierta solo la cierra; el siguiente cambia de página', async ({ page }) => {
    await page.goto('/')
    await abrirAjustes(page)
    await page.goBack()
    await expect(hojas(page)).toHaveCount(0)
    await expect(page).toHaveURL(/\/mis-pagos$/)
    await page.goBack()
    await expect(page).toHaveURL(/localhost:\d+\/$/)
  })

  test('atrás y abrir otra hoja enseguida: cerrarla no saca de la pantalla', async ({ page }) => {
    await page.goto('/')
    await abrirAjustes(page)
    await page.evaluate(() => history.back())
    await page.waitForTimeout(80)
    await page.getByRole('button', { name: /Ver mis lecturas/ }).click({ force: true })
    await expect(hojas(page)).toHaveCount(1)
    await page.keyboard.press('Escape')
    await expect(hojas(page)).toHaveCount(0)
    await page.waitForTimeout(500)
    expect(ruta(page)).toBe('/mis-pagos')
  })

  test('tras recargar, una hoja ya cerrada no vuelve como fantasma', async ({ page }) => {
    await abrirAjustes(page)
    await page.reload()
    await page.getByRole('button', { name: /Ver mis lecturas/ }).click()
    await expect(hojas(page)).toHaveCount(1)
    await page.keyboard.press('Escape')
    await page.waitForTimeout(800)
    await expect(hojas(page)).toHaveCount(0)
  })
})

/**
 * Toques de verdad, por el protocolo del navegador: `mouse` no dispara
 * `touchstart`/`touchmove`, que es lo que usa un teléfono.
 */
async function deslizar(page: Page, x: number, desde: number, hasta: number, pasos = 12, msPorPaso = 16) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: desde }] })
  for (let i = 1; i <= pasos; i++) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x, y: desde + ((hasta - desde) * i) / pasos }],
    })
    await page.waitForTimeout(msPorPaso)
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

test.describe('deslizar la hoja para cerrarla', () => {
  test('arrastrar el asa hacia abajo la cierra', async ({ page }) => {
    await abrirAjustes(page)
    const asa = (await page.locator('.asa-contenedor').boundingBox())!
    await deslizar(page, asa.x + asa.width / 2, asa.y + asa.height / 2, asa.y + 260)
    await expect(hojas(page)).toHaveCount(0)
    expect(ruta(page)).toBe('/mis-pagos')
  })

  test('un tirón corto y lento la devuelve a su sitio', async ({ page }) => {
    await abrirAjustes(page)
    const antes = (await hojas(page).boundingBox())!
    const asa = (await page.locator('.asa-contenedor').boundingBox())!
    await deslizar(page, asa.x + asa.width / 2, asa.y + 20, asa.y + 60, 20, 30)
    await page.waitForTimeout(700)
    await expect(hojas(page)).toHaveCount(1)
    const despues = (await hojas(page).boundingBox())!
    expect(Math.abs(despues.y - antes.y)).toBeLessThan(2)
  })

  test('desde el contenido arriba del todo también cierra', async ({ page }) => {
    await abrirAjustes(page)
    const texto = (await page.locator('[role=dialog] .hoja-intro').boundingBox())!
    await deslizar(page, texto.x + 20, texto.y + 5, texto.y + 300)
    await expect(hojas(page)).toHaveCount(0)
  })

  test('con el contenido desplazado, el dedo hacia abajo desplaza y no cierra', async ({ page }) => {
    await page.goto('/mis-pagos')
    await page.getByRole('button', { name: /Ver mis lecturas/ }).click()
    await expect(hojas(page)).toHaveCount(1)
    await hojas(page).evaluate((el) => {
      el.scrollTop = 200
    })
    const caja = (await hojas(page).boundingBox())!
    await deslizar(page, caja.x + 100, caja.y + 300, caja.y + 420)
    await page.waitForTimeout(600)
    await expect(hojas(page)).toHaveCount(1)
  })
})

test('al abrir, la hoja sube desde abajo y la app de detrás no se mueve', async ({ page }) => {
  await page.goto('/mis-pagos')
  // Cada cuadro: dónde está la hoja y cuánto se desplazó el contenedor de la app.
  await page.evaluate(() => {
    const w = window as unknown as { __cuadros: { top: number; marco: number }[] }
    w.__cuadros = []
    const inicio = performance.now()
    const tic = () => {
      const h = document.querySelector('[role=dialog]')
      const marco = document.getElementById('marco-app')
      if (h && marco) w.__cuadros.push({ top: h.getBoundingClientRect().top, marco: marco.scrollTop })
      if (performance.now() - inicio < 900) requestAnimationFrame(tic)
    }
    requestAnimationFrame(tic)
  })
  await page.getByRole('button', { name: /^Ajustes/ }).first().click()
  await page.waitForTimeout(1000)
  const cuadros = await page.evaluate(
    () => (window as unknown as { __cuadros: { top: number; marco: number }[] }).__cuadros,
  )
  expect(cuadros.length).toBeGreaterThan(5)
  // El defecto: la hoja aparecía ya en su sitio (no se movía) y lo que se
  // movía era la app entera, 393 px arriba y de vuelta.
  expect(Math.max(...cuadros.map((c) => c.marco)), 'la app de detrás se desplazó').toBe(0)
  const primero = cuadros[0]!.top
  const ultimo = cuadros[cuadros.length - 1]!.top
  expect(primero - ultimo, 'la hoja no subió desde abajo').toBeGreaterThan(100)
})

test('una hoja corta mide lo que su contenido, no la pantalla entera', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /Ver mi constancia/ }).click()
  await expect(hojas(page)).toHaveCount(1)
  await page.waitForTimeout(600)
  const alto = await hojas(page).evaluate((el) => ({ hoja: el.getBoundingClientRect().height, pantalla: window.innerHeight, contenido: el.scrollHeight }))
  // Sin desborde, la hoja mide su contenido (± redondeo), y queda espacio arriba.
  expect(alto.contenido - alto.hoja).toBeLessThan(2)
  expect(alto.hoja).toBeLessThan(alto.pantalla - 40)
})

/**
 * Cada hoja entra desde abajo **una sola vez**. Las que cargan datos se pintan
 * dos veces («Cargando…» y luego la de verdad): antes subían dos veces; y con
 * los datos ya en caché, la segunda versión aparecía de golpe, sin entrar.
 */
test('cada hoja entra desde abajo una sola vez, también las que cargan datos', async ({ page }) => {
  const casos: [string, RegExp][] = [
    ['/admin', /^Gastos fijos/],
    ['/admin', /^Corregir un mes/],
    ['/mis-pagos', /Ver mis lecturas/],
    ['/edificio', /Ver los \d+ gastos/],
  ]
  for (const [destino, boton] of casos) {
    await page.goto(destino)
    await page.evaluate(() => {
      const w = window as unknown as { __entradas: { elapsed: number; texto: string }[] }
      w.__entradas = []
      document.addEventListener(
        'animationstart',
        (ev) => {
          const a = ev as AnimationEvent
          if (a.animationName !== 'hoja-sube' || !(a.target instanceof HTMLElement)) return
          w.__entradas.push({ elapsed: a.elapsedTime, texto: a.target.innerText.slice(0, 30) })
        },
        true,
      )
    })
    await page.getByRole('button', { name: boton }).first().click()
    await expect(hojas(page)).toHaveCount(1)
    await page.waitForTimeout(900)
    const entradas = await page.evaluate(
      () => (window as unknown as { __entradas: { elapsed: number; texto: string }[] }).__entradas,
    )
    // Solo cuentan las que arrancan desde abajo: una hoja que reemplaza a otra
    // a mitad de la entrada la retoma donde iba (retraso negativo), y eso no se
    // ve como una segunda subida.
    const desdeAbajo = entradas.filter((e) => e.elapsed === 0)
    expect(desdeAbajo.length, `${destino} ${boton}: ${JSON.stringify(entradas)}`).toBe(1)
  }
})

test('atrás con el teclado numérico abierto: se va con la hoja y no guarda nada', async ({ page }) => {
  const escrituras: string[] = []
  page.on('request', (r) => {
    if (r.method() !== 'GET') escrituras.push(`${r.method()} ${new URL(r.url()).pathname}`)
  })
  await page.goto('/admin')
  await page.getByRole('button', { name: /^Gastos fijos/ }).first().click()
  await expect(hojas(page)).toHaveCount(1)
  await page.locator('.fijo-fila-monto').nth(1).click()
  await expect(page.locator('.numpad-panel')).toHaveCount(1)
  escrituras.length = 0
  await page.goBack()
  // Antes el teclado se quedaba solo en pantalla, y su «Guardar» guardaba igual.
  await expect(page.locator('.numpad-panel')).toHaveCount(0)
  await expect(hojas(page)).toHaveCount(0)
  expect(escrituras).toEqual([])
})

test('si el portapapeles se niega, «Copiar» lo dice y explica cómo copiar a mano', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: () => Promise.reject(new Error('denegado')) },
      configurable: true,
    })
  })
  await page.context().addCookies([{ name: 'sb_dpto', value: '501', domain: 'localhost', path: '/' }])
  await page.goto('/')
  await page.getByRole('button', { name: /Pagar mi cuota/ }).click()
  await expect(hojas(page)).toHaveCount(1)
  await page.getByRole('button', { name: /^Copiar/ }).first().click()
  await expect(page.getByText(/No se pudo copiar\. Mantén presionado/)).toBeVisible()
})

test('soltar la hoja sin cerrarla no repite la entrada desde abajo', async ({ page }) => {
  await abrirAjustes(page)
  await page.evaluate(() => {
    const w = window as unknown as { __reentradas: number }
    w.__reentradas = 0
    document.addEventListener(
      'animationstart',
      (ev) => {
        const n = (ev as AnimationEvent).animationName
        if (n === 'hoja-sube' || n === 'velo-entra') w.__reentradas++
      },
      true,
    )
  })
  const asa = (await page.locator('.asa-contenedor').boundingBox())!
  await deslizar(page, asa.x + asa.width / 2, asa.y + 20, asa.y + 60, 20, 30)
  await page.waitForTimeout(800)
  // El defecto: al soltar, la hoja bajaba al fondo y volvía a subir, y el velo
  // parpadeaba. Ninguna de las dos animaciones de entrada debe volver.
  const reentradas = await page.evaluate(() => (window as unknown as { __reentradas: number }).__reentradas)
  expect(reentradas).toBe(0)
  await expect(hojas(page)).toHaveCount(1)
})

test('tras avisar un pago (los datos se refrescan con la hoja abierta), atrás va a la página anterior a la primera', async ({ page }) => {
  await page.context().addCookies([{ name: 'sb_dpto', value: '501', domain: 'localhost', path: '/' }])
  await page.goto('/edificio')
  await page.goto('/')
  await page.getByRole('button', { name: /Pagar mi cuota/ }).click()
  await page.getByRole('button', { name: /Ya transferí/ }).click()
  await page.getByRole('button', { name: /Avisar que ya pagué/ }).click()
  await expect(page.getByRole('button', { name: 'Entendido' })).toBeVisible()
  // Que el refresco del servidor vuelva con la hoja abierta: ese refresco
  // borraba la marca de la hoja y el cierre dejaba un atrás que no hacía nada.
  await page.waitForTimeout(1500)
  await page.getByRole('button', { name: 'Entendido' }).click()
  await expect(hojas(page)).toHaveCount(0)
  await page.waitForTimeout(500)
  await page.goBack()
  await expect(page).toHaveURL(/\/edificio$/)
})

test('un temblor hacia abajo al empezar no impide desplazar la lista hacia arriba', async ({ page }) => {
  // «¿Por qué este monto?» es larga: hay de verdad qué desplazar.
  await page.context().addCookies([{ name: 'sb_dpto', value: '501', domain: 'localhost', path: '/' }])
  await page.goto('/')
  await page.getByRole('button', { name: /¿Por qué este monto\?/ }).click()
  await expect(hojas(page)).toHaveCount(1)
  await quieta(page)
  expect(await hojas(page).evaluate((el) => el.scrollHeight - el.clientHeight), 'la hoja tiene que desbordar').toBeGreaterThan(300)
  const caja = (await hojas(page).boundingBox())!
  const cdp = await page.context().newCDPSession(page)
  const x = caja.x + 100
  const y = caja.y + 500
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  // Primero 16 px hacia abajo (la hoja empieza a bajar)…
  for (let i = 1; i <= 4; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y + i * 4 }] })
    await page.waitForTimeout(16)
  }
  // …y luego el dedo sube 300 px: la hoja vuelve y la lista se desplaza.
  for (let i = 1; i <= 15; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y + 16 - i * 20 }] })
    await page.waitForTimeout(16)
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await page.waitForTimeout(500)
  await expect(hojas(page)).toHaveCount(1)
  expect(await hojas(page).evaluate((el) => el.scrollTop)).toBeGreaterThan(100)
})

test('compartir la constancia: si el navegador no deja ni compartir ni copiar, lo dice; si se cancela, no', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __modoShare: string }
    w.__modoShare = 'negar'
    Object.defineProperty(navigator, 'share', {
      value: () =>
        Promise.reject(new DOMException('x', w.__modoShare === 'cancelar' ? 'AbortError' : 'NotAllowedError')),
      configurable: true,
    })
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: () => Promise.reject(new Error('denegado')) },
      configurable: true,
    })
  })
  await page.goto('/')
  await page.getByRole('button', { name: /Ver mi constancia/ }).click()
  await page.getByRole('button', { name: /Compartir constancia/ }).click()
  await expect(page.getByText(/no deja compartir ni copiar/)).toBeVisible()

  await page.goto('/')
  await page.evaluate(() => {
    ;(window as unknown as { __modoShare: string }).__modoShare = 'cancelar'
  })
  await page.getByRole('button', { name: /Ver mi constancia/ }).click()
  await page.getByRole('button', { name: /Compartir constancia/ }).click()
  await page.waitForTimeout(400)
  await expect(page.getByText(/no deja compartir ni copiar/)).toHaveCount(0)
})

test('reabrir una hoja del mismo tipo mientras la anterior baja: entra desde abajo y sin restos del arrastre', async ({ page }) => {
  await page.goto('/mis-pagos')
  const filas = page.locator('.fila.fila-toque')
  await filas.first().click()
  await expect(hojas(page)).toHaveCount(1)
  await quieta(page)
  // Cerrarla arrastrando deja `--hoja-desde` en la hoja que se va.
  const asa = (await page.locator('.asa-contenedor').boundingBox())!
  await deslizar(page, asa.x + asa.width / 2, asa.y + asa.height / 2, asa.y + 320)
  await page.evaluate(() => {
    const w = window as unknown as { __entradas: number }
    w.__entradas = 0
    document.addEventListener(
      'animationstart',
      (ev) => {
        if ((ev as AnimationEvent).animationName === 'hoja-sube') w.__entradas++
      },
      true,
    )
  })
  // Mientras baja, otro mes (`force`: el velo deja pasar toques al cerrar).
  await filas.nth(1).click({ force: true })
  await expect(hojas(page)).toHaveCount(1)
  await page.waitForTimeout(700)
  expect(await page.evaluate(() => (window as unknown as { __entradas: number }).__entradas)).toBe(1)
  const restos = await hojas(page).evaluate((el) => (el as HTMLElement).style.getPropertyValue('--hoja-desde'))
  expect(restos).toBe('')
})
