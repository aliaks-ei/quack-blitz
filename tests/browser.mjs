import { checkIdle, checkSave, checkDialogs } from './dialogs.mjs'
import { checkBackups, checkTabs } from './saves.mjs'
import { chromium, firefox, webkit } from 'playwright-core'
import { readFileSync, readdirSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const html = readFileSync('dist/index.html')
const tracks = new Map(
  readdirSync('dist/music').map((file) => ['/music/' + file, readFileSync('dist/music/' + file)])
)
// Serve the built assets in-process so the suite also runs where listening on localhost is blocked.
const url = 'http://localhost'
const out = process.env.OUTPUT || '.context'
mkdirSync(out, { recursive: true })
async function run(browserType, phone) {
  const name = browserType.name() + (phone ? '-touch' : '')
  const autoplay = browserType === chromium && !phone
  const browser = await browserType.launch({
    ...(process.env.CHROME && browserType === chromium ? { channel: 'chrome' } : {}),
    ...(process.env[name.toUpperCase() + '_PATH']
      ? { executablePath: process.env[name.toUpperCase() + '_PATH'] }
      : {}),
    headless: true,
    args: [
      ...(autoplay ? ['--autoplay-policy=no-user-gesture-required'] : []),
      ...(browserType === chromium && process.env.SINGLE_PROCESS ? ['--single-process', '--no-zygote'] : [])
    ]
  })
  const errors = []
  try {
    const context = await browser.newContext({
      viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 },
      hasTouch: phone,
      // The routed fixture has no HTTP server for worker requests. tests/pwa.mjs owns that check.
      serviceWorkers: 'block',
      deviceScaleFactor: 1
    })
    await context.route(url + '/**', (route) => {
      const path = new URL(route.request().url()).pathname
      if (/^\/(game\.webmanifest|icon-(192|512)\.png)$/.test(path)) return route.fulfill({ path: 'dist' + path })
      if (path.startsWith('/previews/'))
        return route.fulfill({
          path: 'dist' + path,
          contentType: path.endsWith('.jpg') ? 'image/jpeg' : 'video/webm'
        })
      const track = tracks.get(new URL(route.request().url()).pathname)
      return route.fulfill({ contentType: track ? 'audio/mpeg' : 'text/html', body: track ?? html })
    })
    const page = await context.newPage()
    page.setDefaultTimeout(15000)
    page.on('pageerror', (e) => errors.push(String(e)))
    // WebKit reports a music fetch cut short by a reload or navigation as an access-control error.
    const aborted = /^Fetch API cannot load .*\/music\/.* due to access control checks\.$/
    page.on('console', (m) => {
      if (m.type() === 'error' && !(browserType === webkit && aborted.test(m.text()))) errors.push(m.text())
    })
    const btn = (name) => page.getByRole('button', { name, exact: true })
    const click = (name) => (phone ? btn(name).tap() : btn(name).click())
    const snap = async (label) => {
      await page.screenshot({ path: out + '/' + name + '-' + label + '.png' })
    }
    const size = () => page.locator('canvas').evaluate((el) => el.width)
    const career = () => page.evaluate(() => JSON.parse(localStorage.getItem('quackblitz.career.v4')))
    const wait = (ms) => page.waitForTimeout(ms)
    async function gallery(offline = false) {
      const before = await career()
      await click('How to play')
      const video = page.locator('video')
      const start = Date.now()
      const seen = []
      for (const tab of ['Guns', 'Ships', 'Loot']) {
        await click(tab)
        const title = page.locator('.chooser strong')
        const arrows = page.locator('.chooser button')
        assert.equal(await arrows.count(), 2)
        assert.equal(
          await page.locator('.preview select,.transport,.preview button:not(.chooser button)').count(),
          0
        )
        const position = () =>
          arrows.evaluateAll((items) =>
            items.map((el) => {
              const { x, y, width, height } = el.getBoundingClientRect()
              return [x, y, width, height]
            })
          )
        const anchor = await position()
        const first = await title.innerText()
        const count = { Guns: 5, Ships: 4, Loot: 9 }[tab]
        for (let i = 0; i < count; i++) {
          if (i) await click('Next item')
          const name = await title.innerText()
          seen.push(name)
          await video.waitFor()
          assert.deepEqual(await position(), anchor, tab + ' controls moved on ' + name)
          await page.waitForFunction(() => document.querySelector('video')?.currentTime > 0.02)
          const status = await video.evaluate(async (el) => {
            const poster = new Image()
            poster.src = el.poster
            await poster.decode()
            return [el.videoWidth, el.videoHeight, el.muted, poster.naturalWidth, el.src.startsWith('data:')]
          })
          assert.deepEqual(status, [960, 600, true, 960, offline])
          if (seen.length === 1) {
            console.log(
              name,
              offline ? 'offline' : 'web',
              'first play including interaction',
              Date.now() - start,
              'ms'
            )
            await snap('preview')
          }
        }
        await click('Next item')
        assert.equal(await title.innerText(), first)
        await click('Previous item')
        assert.equal(await title.innerText(), seen.at(-1))
        if (!phone) {
          await btn('Previous item').focus()
          await page.keyboard.press('ArrowRight')
          assert.equal(await title.innerText(), first)
        }
      }
      assert.equal(new Set(seen).size, 18)
      assert.ok(seen.includes('Heart') && !seen.some((n) => /boss|quack|duck/i.test(n)))
      await click('Back')
      assert.equal(await video.count(), 0)
      await click('Hangar')
      await click('Preview ships')
      await click('Previous item')
      assert.equal(await page.locator('.chooser strong').innerText(), 'Volt')
      await click('Back')
      assert.ok(await btn('Preview ships').evaluate((el) => el === document.activeElement))
      await click('Back')
      assert.deepEqual(await career(), before)
    }
    const menuLoaded = () => page.waitForEvent('requestfinished', {
      predicate: (request) => request.url().endsWith('/music/01-the-ducks-have-ufos.mp3')
    })
    await Promise.all([menuLoaded(), page.goto(url)])
    await btn('Play').waitFor()
    await snap('home')
    const graphics = page.getByRole('group', { name: 'Graphics' })
    const chooseStyle = (name) =>
      click(phone ? 'Switch to ' + name : name)
    await chooseStyle('Retro')
    assert.equal(await size(), phone ? 240 : 480)
    await page.reload()
    await page.locator('main.pixel').waitFor()
    await chooseStyle('Modern')
    assert.ok((await size()) > (phone ? 240 : 480))
    const corner = await graphics.boundingBox()
    const menu = await page.locator('.menu').boundingBox()
    const viewport = page.viewportSize()
    assert.ok(corner.x > viewport.width / 2 && corner.x + corner.width <= viewport.width)
    assert.ok(corner.y >= menu.y + menu.height && corner.y + corner.height <= viewport.height)
    await gallery()
    if (!phone && browserType === chromium) {
      await click('How to play')
      await click('Loot')
      await page.locator('video').evaluate((video) => video.dispatchEvent(new Event('error')))
      await page.getByText('Preview unavailable').waitFor()
      assert.match(await page.locator('.clip-info').innerText(), /green rings/)
      await click('Next item')
      await page.waitForFunction(() => document.querySelector('video').currentTime > 0)
      await click('Back')
    }
    await checkDialogs(page, click, btn, snap, phone)
    await click('Settings')
    await snap('settings')
    await checkIdle(page)
    await click('Retro')
    assert.equal(await size(), phone ? 240 : 480)
    await click('Done')
    await page.reload()
    await btn('Play').waitFor()
    assert.equal(await size(), phone ? 240 : 480)
    await click('How to play')
    for (const tab of ['Loot', 'Guns', 'Foes', 'Flying']) await click(tab)
    await snap('guide')
    await click('Back')
    await click('Hangar')
    const hull = page.locator('.ships button[aria-pressed="true"] img')
    const icon = async () => {
      await hull.evaluate((img) => img.decode())
      return hull.screenshot()
    }
    const originalHull = await icon()
    await click('Cyan ship color')
    const repainted = await icon()
    assert.ok(!originalHull.equals(repainted), 'Hull paint did not change')
    await click('Pink engine trail')
    assert.ok(!repainted.equals(await icon()), 'Exhaust did not change')
    const saved = await career()
    assert.deepEqual([saved.skin, saved.trail], [1, 1])
    await snap('ships')
    await click('Galaxy')
    await snap('galaxy')
    await click('Records')
    await click('Daily')
    await click('Back')
    await click('Play')
    await page.getByText('Fly under the green ring.', {exact:false}).waitFor()
    const held = phone ? await page.context().newCDPSession(page) : null
    if(held)await held.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:7,x:190,y:680}]})
    else await page.keyboard.down('KeyD')
    await page.keyboard.press('Escape')
    await page.locator('.hud').waitFor()
    if(held){
      await held.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:7,x:255,y:680}]})
      await held.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    }else await page.keyboard.up('KeyD')
    const widths = await page.locator('.timer div').evaluate(
      (fill) =>
        new Promise((resolve) => {
          const samples = []
          const start = performance.now()
          function measure(now) {
            samples.push(fill.getBoundingClientRect().width)
            if (now - start < 1250) requestAnimationFrame(measure)
            else resolve(samples)
          }
          requestAnimationFrame(measure)
        })
    )
    const advances = widths.slice(1).filter((width, i) => width > widths[i]).length
    console.log(name, 'wave bar advanced on', advances, 'of', widths.length - 1, 'frames')
    assert.ok(advances > (widths.length - 1) * 0.9, 'Wave bar stalled between HUD updates')
    if (phone) {
      const session = await page.context().newCDPSession(page)
      for (const [type, x, y] of [
        ['touchStart', 204, 707],
        ['touchMove', 78, 645],
        ['touchEnd', 0, 0]
      ]) {
        await session.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: type === 'touchEnd' ? [] : [{ x, y }]
        })
        await wait(120)
      }
    } else {
      await page.keyboard.down('ArrowLeft')
      await wait(300)
      await page.keyboard.up('ArrowLeft')
      await page.mouse.move(800, 645)
    }
    await snap('flight')
    await click('Pause')
    const before = await career()
    assert.deepEqual([before.checkpoint.skin, before.checkpoint.trail], [1, 1])
    await click('Settings')
    await click('Modern')
    await page.getByRole('switch', { name: 'Reduce motion' }).click()
    await page.getByRole('slider', { name: 'Music' }).fill('0')
    await page.getByRole('slider', { name: 'Effects' }).fill('50')
    await page.getByRole('switch', { name: 'Sound' }).click()
    await click('Done')
    assert.equal(await size(), phone ? 390 : 1280)
    const after = await career()
    await click('How to play')
    await click('Guns')
    assert.ok(await page.locator('video').evaluate((v) => v.paused))
    await btn('Play video').focus()
    await page.keyboard.press('Space')
    await page.waitForFunction(() => document.querySelector('video').currentTime > 0)
    await click('Back')
    await btn('Resume').waitFor()
    assert.deepEqual(await career(), after)
    assert.deepEqual({ ...before, settings: after.settings }, after)
    assert.equal(after.settings.modern, true)
    assert.equal(after.settings.audio, false)
    assert.equal(after.settings.soundtrack, false)
    await click('Resume')
    await page.locator('.hud').waitFor()
    await click('Activate Blitz')
    await wait(900)
    await snap('modern')
    await page.keyboard.press('Escape')
    await click('Main menu')
    await click('Save & exit')
    assert.equal((await career()).checkpoint.wave, 1)
    await page.reload()
    await btn('Continue').waitFor()
    assert.equal((await career()).checkpoint.wave, 1)
    await click('Continue')
    await page.keyboard.press('p')
    await click('Main menu')
    await click('Save & exit')
    const campaign = (await career()).checkpoint
    await click('Hangar')
    await click('Daily')
    await click('Play daily')
    await page.locator('.wave').waitFor()
    assert.match(await page.locator('.wave').textContent(), /daily/i)
    await click('Pause')
    await click('Main menu')
    await click('End run')
    assert.deepEqual((await career()).checkpoint, campaign)
    await checkSave(page, click, btn, career, snap, phone)
    await checkBackups(page, click, btn, career, snap, phone, menuLoaded)
    if (!phone) await checkTabs(page, click, btn, career, url)
    if (browserType === chromium && !phone) {
      // Exercise saved late-game states through the production checkpoint format.
      // Seed the next document after the outgoing page has saved progress.
      await page.addInitScript(() => {
        const wave = Number(new URL(location.href).searchParams.get('stage'))
        if (!wave) return
        const key = 'quackblitz.career.v4'
        const career = JSON.parse(localStorage.getItem(key))
        career.anchor={...career.checkpoint,wave:1+12*Math.floor((wave-1)/12)}
        Object.assign(career.checkpoint, { wave, gun: 15, charge: 100 })
        career.settings.reduced = false
        localStorage.setItem(key, JSON.stringify(career))
      })
      for (const wave of [3, 6, 9, 12, 15, 18, 24, 36, 48, 60, 72, 84, 96, 108, 120]) {
        await page.goto(url + '/?stage=' + wave)
        await click('Continue')
        const heading = page.locator('.wave strong')
        await heading.waitFor()
        assert.equal((await heading.textContent()).trim().toLowerCase(), 'wave ' + wave)
        assert.match(await page.locator('footer').textContent(), /Lv 6|Dodge rocks|Catch stars/i)
        const frames = await page.evaluate(
          () =>
            new Promise((resolve) => {
              const intervals = []
              let start = 0,
                prev = 0
              function measure(now) {
                if (!start) start = now
                if (prev) intervals.push(now - prev)
                prev = now
                if (now - start < 2350) requestAnimationFrame(measure)
                else resolve(intervals.sort((a, b) => a - b))
              }
              requestAnimationFrame(measure)
            })
        )
        assert.equal(await page.locator('footer i').count(), 0)
        if (wave === 120) assert.equal(await page.locator('.hearts img').count(), 5)
        if (wave === 12 || wave === 120)
          console.log('Wave', wave, 'median frame ms', frames[Math.floor(frames.length / 2)].toFixed(1))
        if (wave === 12) {
          await page.keyboard.press('Space')
          await wait(180)
        }
        await snap('wave-' + wave)
        await click('Pause')
        await click('Main menu')
        await click('Save & exit')
      }
      await click('Hangar')
      await click('Galaxy')
      await click('Violet Reach')
      const saved = (await career()).checkpoint
      await click('Practice')
      await btn('Pause').waitFor()
      assert.deepEqual((await career()).checkpoint, saved)
      await page.addInitScript(() => {
        const start = AudioBufferSourceNode.prototype.start
        window.loops = []
        AudioBufferSourceNode.prototype.start = function (...args) {
          start.apply(this, args)
          if (this.loop) {
            window.musicContext = this.context
            window.loops.push({ duration: this.buffer.duration, offset: args[1], start:this.loopStart,end:this.loopEnd })
          }
        }
      })
      await page.goto(pathToFileURL(resolve('index.html')).href)
      await btn('Play').waitFor()
      await gallery(true)
      if (autoplay) await page.waitForFunction(() => window.musicContext?.currentTime > 0)
      await click('Settings')
      await page.waitForFunction(() => window.loops[0]?.duration > 60)
      await click('Done')
      await click('Play')
      await click('Skip')
      await page.waitForFunction(() => window.loops[1]?.duration > 90)
      await click('Pause')
      await click('Resume')
      await page.locator('.hud').waitFor()
      await page.waitForFunction(() => window.loops[2]?.offset > 0)
      assert.ok(await page.evaluate(()=>window.loops.every(loop=>loop.start>0 && loop.start<loop.end && loop.end<loop.duration)))
    }
    assert.deepEqual(errors, [])
    console.log(name, browser.version(), 'passed')
  } catch (e) {
    console.error(name, errors, e.message.slice(0, 600))
    process.exitCode = 1
  } finally {
    await browser.close()
  }
}
for (const [type, touch] of [
  [chromium, true],
  [chromium, false],
  [firefox, false],
  [webkit, false]
]) {
  if (process.env.TARGETS && !process.env.TARGETS.split(',').includes(type.name() + (touch ? '-touch' : '')))
    continue
  await run(type, touch)
}
