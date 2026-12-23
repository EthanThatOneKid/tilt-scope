// Feeds the built page made-up sensor readings and checks that it follows.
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

// Stands in for the browser's Accelerometer: 'silent' connects and then waits, anything else has none.
function fakeAccelerometer(kind) {
  delete window.Accelerometer
  if (kind === 'needs-tap') {
    let calls = 0
    DeviceOrientationEvent.requestPermission = async () => {
      if (++calls === 1) throw new DOMException('Needs a tap', 'NotAllowedError')
      return 'granted'
    }
  }
  if (kind !== 'silent') return
  window.Accelerometer = class extends EventTarget {
    start() {
      window.fakeSensor = this
      setTimeout(() => this.dispatchEvent(new Event('activate')))
    }
    stop() {}
  }
}

async function open(width, height, isMobile = true, accelerometer = '') {
  const page = await browser.newPage({ viewport: { width, height }, isMobile, hasTouch: isMobile })
  page.setDefaultTimeout(10_000)
  page.on('pageerror', (error) => errors.push(String(error)))
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
  await page.addInitScript(fakeAccelerometer, accelerometer)
  await page.goto(`http://127.0.0.1:${server.address().port}/`)
  return page
}

async function send(page, type, reading) {
  await page.evaluate(([type, reading]) => {
    if (type === 'orientation') dispatchEvent(new DeviceOrientationEvent('deviceorientation', reading))
    else Object.assign(window.fakeSensor, reading).dispatchEvent(new Event('reading'))
  }, [type, reading])
  await page.waitForTimeout(100)
}

// Checks both angles from one reading.
async function expectPose(page, shape, turn, lean) {
  await page.waitForFunction((want) => ['.shape', '#turn', '#lean']
    .map((name) => document.querySelector(name)?.textContent).join('|') === want, [shape, turn, lean].join('|'))
}

async function assertFits(page) {
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  assert.ok(extra <= 0, `page is ${extra}px too wide`)
}

try {
  const phone = await open(390, 844)
  for (let step = 0; step <= 20; step++) {
    await send(phone, 'orientation', { alpha: 0, beta: 90 - step * 4.5, gamma: -step * 4.5 })
  }
  await expectPose(phone, 'landscape', '270°', '0°')
  await assertFits(phone)
  await phone.screenshot({ path: 'screenshots/phone-portrait.png', fullPage: true })
  await phone.setViewportSize({ width: 844, height: 390 })
  await expectPose(phone, 'landscape', '270°', '0°')
  await assertFits(phone)
  await phone.screenshot({ path: 'screenshots/phone-landscape.png', fullPage: true })

  // A laptop with an accelerometer and no gyroscope: silent until it moves.
  const laptop = await open(1280, 720, false, 'silent')
  await laptop.getByText('Move the device a little').waitFor()
  await laptop.waitForTimeout(3500)
  await laptop.getByText('Move the device a little').waitFor()
  await laptop.screenshot({ path: 'screenshots/laptop-waiting.png' })
  await send(laptop, 'accelerometer', { x: 0.5, y: 9.5, z: 2.4 })
  await expectPose(laptop, 'landscape', '357°', '14°')
  await send(laptop, 'accelerometer', { x: -9.5, y: 0, z: 2.4 })
  await expectPose(laptop, 'portrait', '90°', '14°')
  await send(laptop, 'accelerometer', { x: 0, y: 0, z: 9.8 })
  await expectPose(laptop, 'flat', '--', '90°')
  await send(laptop, 'accelerometer', { x: -4, y: 7, z: 5.6 })
  await expectPose(laptop, 'landscape', '30°', '35°')
  await laptop.screenshot({ path: 'screenshots/laptop-live.png' })

  await assertFits(await open(320, 640))

  const desktop = await open(1280, 720, false)
  await desktop.getByText('No motion sensor answered').waitFor()

  // iOS turns down a request made without a tap.
  const ios = await open(390, 844, true, 'needs-tap')
  await ios.getByRole('button', { name: 'START SENSOR' }).click()
  await send(ios, 'orientation', { alpha: 0, beta: 90, gamma: 0 })
  await expectPose(ios, 'portrait', '0°', '0°')

  assert.deepEqual(errors, [])
  console.log('smoke test passed')
} catch (error) {
  for (const page of browser.contexts().flatMap((context) => context.pages())) {
    console.error('page said:', await page.locator('main').innerText())
  }
  console.error('page errors:', errors)
  throw error
} finally {
  await browser.close()
  server.close()
}
