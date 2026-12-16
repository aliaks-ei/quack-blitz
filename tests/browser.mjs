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
      deviceScaleFactor: 1
    })
    await context.route(url + '/**', (route) => {
      const track = tracks.get(new URL(route.request().url()).pathname)
      return route.fulfill({ contentType: track ? 'audio/mpeg' : 'text/html', body: track ?? html })
    })
    const page = await context.newPage()
    page.setDefaultTimeout(15000)
    page.on('pageerror', (e) => errors.push(String(e)))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    const btn = (name) => page.getByRole('button', { name, exact: true })
    const click = (name) => (phone ? btn(name).tap() : btn(name).click())
    const snap = async (label) => {
      await page.screenshot({ path: out + '/' + name + '-' + label + '.png' })
    }
    const size = () => page.locator('canvas').evaluate((el) => el.width)
    const career = () => page.evaluate(() => JSON.parse(localStorage.getItem('quackblitz.career')))
    const wait = (ms) => page.waitForTimeout(ms)
    await page.goto(url)
    await btn('Play').waitFor()
    await snap('home')
    await checkDialogs(page, click, btn, snap, phone)
    await click('Settings')
    await snap('settings')
    await checkIdle(page)
    await click('Pixel')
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
    await click('Cyan ship color')
    await click('Pink engine trail')
    await snap('ships')
    await click('Galaxy')
    await snap('galaxy')
    await click('Records')
    await click('Daily')
    await click('Back')
    await click('Play')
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
    await click('Settings')
    await click('Modern')
    await page.getByRole('switch', { name: 'Reduce motion' }).click()
    await page.getByRole('slider', { name: 'Music' }).fill('0')
    await page.getByRole('slider', { name: 'Effects' }).fill('50')
    await page.getByRole('switch', { name: 'Sound' }).click()
    await click('Done')
    assert.equal(await size(), phone ? 390 : 1280)
    const after = await career()
    assert.deepEqual({ ...before, settings: after.settings }, after)
    assert.equal(after.settings.modern, true)
    assert.equal(after.settings.audio, false)
    assert.equal(after.settings.soundtrack, false)
    await click('Resume')
    await click('Activate Blitz')
    await wait(900)
    await snap('modern')
    await page.keyboard.press('Escape')
    await click('Main menu')
    assert.equal((await career()).checkpoint.wave, 1)
    await page.reload()
    await btn('Continue').waitFor()
    assert.equal((await career()).checkpoint.wave, 1)
    await click('Continue')
    await page.keyboard.press('p')
    await click('Main menu')
    const campaign = (await career()).checkpoint
    await click('Hangar')
    await click('Daily')
    await click('Play daily')
    await page.locator('.wave').waitFor()
    assert.match(await page.locator('.wave').textContent(), /daily/i)
    await click('Pause')
    await click('Main menu')
    assert.deepEqual((await career()).checkpoint, campaign)
    await checkSave(page, click, btn, career, snap, phone)
    await checkBackups(page, click, btn, career, snap, phone)
    if (!phone) await checkTabs(page, click, btn, career, url)
    if (browserType === chromium && !phone) {
      // Exercise saved late-game states through the production checkpoint format.
      // Seed the next document after the outgoing page has saved progress.
      await page.addInitScript(() => {
        const wave = Number(new URL(location.href).searchParams.get('stage'))
        if (!wave) return
        const key = 'quackblitz.career'
        const career = JSON.parse(localStorage.getItem(key))
        Object.assign(career.checkpoint, { wave, gun: 15, charge: 100 })
        career.settings.reduced = false
        localStorage.setItem(key, JSON.stringify(career))
      })
      for (const wave of [3, 6, 9, 12, 15, 18, 24, 36, 48, 60, 84, 120]) {
        await page.goto(url + '/?stage=' + wave)
        await click('Continue')
        const heading = page.locator('.wave strong')
        await heading.waitFor()
        assert.equal((await heading.textContent()).trim().toLowerCase(), 'wave ' + wave)
        assert.match(await page.locator('footer').textContent(), /15×|Dodge rocks|Catch stars/i)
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
        if (wave === 12 || wave === 120)
          console.log('Wave', wave, 'median frame ms', frames[Math.floor(frames.length / 2)].toFixed(1))
        if (wave === 12) {
          await page.keyboard.press('Space')
          await wait(180)
        }
        await snap('wave-' + wave)
        await click('Pause')
        await click('Main menu')
      }
      await click('Hangar')
      await click('Galaxy')
      await click('Violet Reach')
      await click('New run')
      await click('Replace save')
      await btn('Pause').waitFor()
      assert.equal((await career()).checkpoint.wave, 1)
      await page.addInitScript(() => {
        const start = AudioBufferSourceNode.prototype.start
        window.loops = []
        AudioBufferSourceNode.prototype.start = function (...args) {
          start.apply(this, args)
          if (this.loop) {
            window.musicContext = this.context
            window.loops.push({ duration: this.buffer.duration, offset: args[1] })
          }
        }
      })
      await page.goto(pathToFileURL(resolve('index.html')).href)
      await btn('Play').waitFor()
      if (autoplay) await page.waitForFunction(() => window.musicContext?.currentTime > 0)
      await click('Settings')
      await page.waitForFunction(() => window.loops[0]?.duration > 60)
      await click('Done')
      await click('Play')
      await page.waitForFunction(() => window.loops[1]?.duration > 90)
      await click('Pause')
      await click('Resume')
      await page.waitForFunction(() => window.loops[2]?.offset > 0)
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
