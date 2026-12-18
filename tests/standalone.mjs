import { chromium } from 'playwright-core'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const browser = await chromium.launch({
  args: process.env.SINGLE_PROCESS ? ['--single-process', '--no-zygote'] : []
})
try {
  const context = await browser.newContext({
    offline: true,
    viewport: { width: 390, height: 844 },
    hasTouch: true
  })
  const page = await context.newPage()
  const errors = []
  page.setDefaultTimeout(7500)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (req) => {
    if (/^https?:/.test(req.url())) errors.push(req.url())
  })
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => btn(name).click()
  const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('quackblitz.career.v4')))
  const url = pathToFileURL(resolve('index.html')).href
  await page.goto(url)
  await click('Play')
  await click('Skip')
  const cdp = await context.newCDPSession(page)
  const drag = { id: 3, x: 125, y: 610 }
  const touch = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  await touch('touchStart', drag)
  await touch('touchStart', drag, { id: 5, x: 188, y: 400 })
  await touch('touchMove', { ...drag, x: 175 }, { id: 5, x: 188, y: 400 })
  await touch('touchCancel')
  await page.setViewportSize({ width: 844, height: 390 })
  await click('Pause')
  await click('How to play')
  await click('Replay tutorial')
  await click('Skip')
  await click('Mouse')
  await page.locator('select').selectOption('70')
  await click('Resume')
  await page.locator('.countdown').waitFor()
  await page.setViewportSize({ width: 768, height: 1024 })
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await click('Resume')
  await page.locator('.hud').waitFor()
  await page.mouse.move(277, 712)
  await page.keyboard.press('q')
  await click('Pause')
  await click('Main menu')
  await click('Save & exit')
  const data = await save()
  assert.equal(data.settings.speed, 70)
  assert.ok(data.assisted)
  await click('Settings')
  await click('Save data')
  const pending = page.waitForEvent('download')
  await click('Export save')
  const bytes = await readFile(await (await pending).path())
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'restore.json', mimeType: 'application/json', buffer: bytes })
  await click('Replace save')
  await page.reload()
  await btn('Continue').waitFor()
  assert.deepEqual(await save(), data)
  await click('How to play')
  await click('Guns')
  await page.waitForFunction(() => document.querySelector('video')?.readyState >= 2)
  await click('Back')
  await click('Continue')
  await click('Pause')
  await page.evaluate(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Disabled', 'SecurityError')
      }
    })
  })
  await click('Keyboard')
  await click('Settings')
  await page.getByRole('switch', { name: 'Reduce motion' }).click()
  await page.getByText(/Storage unavailable/).waitFor()
  await click('Done')
  assert.equal(await page.locator('select').inputValue(), '70')
  await click('Resume')
  await page.locator('.hud').waitFor()
  assert.deepEqual(errors, [])
  console.log(
    'Offline file, two fingers, cancel, rotation, replay, speed, interrupted countdown, video, backup and disabled storage passed'
  )
} finally {
  await browser.close()
}
