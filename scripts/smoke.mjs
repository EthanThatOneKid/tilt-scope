// Turns an emulated phone sideways and checks that the built page follows.
// Needs `npm run build` first, and Playwright (CI installs it).
import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { chromium } from 'playwright'

const html = await readFile(new URL('../dist/index.html', import.meta.url))
const server = createServer((_, response) => response.setHeader('content-type', 'text/html').end(html))
await new Promise((ready) => server.listen(0, '127.0.0.1', ready))
await mkdir('screenshots', { recursive: true })

const browser = await chromium.launch()
const errors = []

async function open(width, height) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true })
  page.setDefaultTimeout(10_000)
  page.on('pageerror', (error) => errors.push(String(error)))
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
  await page.goto(`http://127.0.0.1:${server.address().port}/`)
  return page
}

async function turnScreen(page, width, height, type, angle) {
  const session = await page.context().newCDPSession(page)
  await session.send('Emulation.setDeviceMetricsOverride', {
    width, height, deviceScaleFactor: 2, mobile: true, screenOrientation: { type, angle },
  })
  await page.waitForFunction((want) => document.querySelector('.angle')?.textContent === want, `${angle}°`)
}

async function tilt(page, beta, gamma) {
  await page.evaluate((reading) => {
    dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 120, ...reading }))
  }, { beta, gamma })
  await page.waitForTimeout(100)
}

async function assertFits(page) {
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  assert.ok(extra <= 0, `page is ${extra}px too wide`)
}

try {
  const phone = await open(390, 844)
  await turnScreen(phone, 390, 844, 'portraitPrimary', 0)
  await phone.screenshot({ path: 'screenshots/portrait-idle.png' })

  await phone.getByRole('button', { name: 'START SENSOR' }).click()
  for (let step = 0; step <= 20; step++) await tilt(phone, 90 - step * 4.5, -step * 4.5)
  await phone.getByText('SCREEN NOT FOLLOWING').waitFor()
  await assertFits(phone)
  await phone.screenshot({ path: 'screenshots/portrait-turned.png', fullPage: true })

  await turnScreen(phone, 844, 390, 'landscapePrimary', 90)
  await tilt(phone, 0, -90)
  await phone.getByText('SCREEN FOLLOWS').waitFor()
  assert.equal(await phone.locator('.shape').textContent(), 'landscape')
  assert.match(await phone.locator('ol').innerText(), /landscape-primary\s+90°/)
  await assertFits(phone)
  await phone.screenshot({ path: 'screenshots/landscape.png' })

  const small = await open(320, 640)
  await assertFits(small)

  const desktop = await open(1280, 800)
  await desktop.getByRole('button', { name: 'START SENSOR' }).click()
  await desktop.getByText('No motion readings here').waitFor()
  await desktop.screenshot({ path: 'screenshots/desktop-no-sensor.png' })

  assert.deepEqual(errors, [])
  console.log('smoke test passed')
} finally {
  await browser.close()
  server.close()
}
