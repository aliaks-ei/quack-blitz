import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
let revision = 'A'
const files = [
  ['/index.html', 'text/html'],
  ['/sw.js', 'text/javascript'],
  ['/game.webmanifest', 'application/manifest+json'],
  ['/icon-192.png', 'image/png'],
  ['/icon-512.png', 'image/png']
]
const server = createServer((req, res) => {
  const path = req.url === '/' ? '/index.html' : req.url
  const file = files.find(([name]) => name === path)
  if (!file) {
    res.writeHead(404).end()
    return
  }
  const [name, type] = file
  const data = readFileSync('dist' + name)
  res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' })
  res.end(
    path === '/sw.js'
      ? data.toString().replace('const version = prefix +', "const version = prefix + '" + revision + "' +")
      : data
  )
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
let browser
try {
  browser = await chromium.launch({
    args: process.env.SINGLE_PROCESS ? ['--single-process', '--no-zygote'] : []
  })
  const context = await browser.newContext()
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  await page.goto('http://127.0.0.1:' + server.address().port)
  await page.waitForFunction(() => navigator.serviceWorker.controller)
  await context.setOffline(true)
  await page.reload()
  await click('Play')
  await click('Skip')
  await click('Pause')
  await page.reload()
  await click('Continue')
  await click('Pause')
  await context.setOffline(false)
  revision = 'B'
  await page.evaluate(async () => {
    await (await navigator.serviceWorker.ready).update()
  })
  await page.waitForFunction(async () => !!(await navigator.serviceWorker.ready).waiting)
  await page.getByRole('button', { name: 'Resume' }).waitFor()
  await click('Resume')
  await page.locator('.countdown').waitFor()
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await click('Resume')
  await page.locator('.hud').waitFor()
  assert.equal(await page.locator('.hud').count(), 1)
  await click('Pause')
  const origin = page.url()
  await page.close()
  const next = await context.newPage()
  await next.goto(origin)
  await next.waitForFunction(async () => {
    const versions = (await caches.keys()).filter((k) => k.startsWith('quackvasion-shell-'))
    return versions.length === 1 && versions[0].startsWith('quackvasion-shell-B')
  })
  await next.getByRole('button', { name: 'Continue' }).click()
  await next.locator('.hud').waitFor()
  console.log('Offline navigation, saved Continue, waiting update and interrupted countdown passed')
} finally {
  await browser?.close()
  server.close()
}
