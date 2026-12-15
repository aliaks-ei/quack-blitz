// Build a temporary copy for screenshots. Keep the player's build untouched.
import { build } from 'vite'
import { chromium } from 'playwright-core'
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { execFileSync } from 'node:child_process'

const out = 'docs/media'
const raw = out + '/raw'
mkdirSync(raw, { recursive: true })
await build({
  build: { outDir: '../' + raw + '/build' },
  plugins: [{
    name: 'hide-capture-labels',
    enforce: 'pre',
    transform(code, id) {
      if (!id.endsWith('/graphics/battle.js')) return
      // Scores and pickup symbols are drawn directly onto the canvas.
      const clean = code.replace('for (const p of m.points)', 'for (const p of [])')
        .replace("Triple: '3X'", "Triple: '+'")
      if (clean.includes('m.points') || clean.includes('3X') || clean === code)
        throw new Error('Review the battle labels before capturing media')
      return clean
    }
  }]
})
const html = readFileSync(raw + '/build/index.html', 'utf8').replace('</head>', `
  <style>.best, .hud, .announcement, footer { visibility: hidden !important }</style>
</head>`)
const file = raw + '/build/index.html'
writeFileSync(file, html)
const url = pathToFileURL(file).href
const launch = () => chromium.launch({ args: ['--single-process', '--no-zygote'] })

const shot = (page, name) => page.screenshot({ path: raw + '/' + name + '.png' })

// Seeds a saved checkpoint so a late wave opens with Continue.
function seed() {
  const params = new URL(location.href).searchParams
  const wave = Number(params.get('stage'))
  const key = 'quackblitz.career'
  const career = JSON.parse(localStorage.getItem(key))
  if (!wave || !career) return
  Object.assign(career.checkpoint, { wave, gun: Number(params.get('gun') || 15), charge: 100 })
  Object.assign(career.settings, { reduced: false, modern: params.get('pixel') === null })
  localStorage.setItem(key, JSON.stringify(career))
}

async function open(options, home) {
  const browser = await launch()
  const context = await browser.newContext({ deviceScaleFactor: 1, ...options })
  await context.addInitScript(seed)
  const page = await context.newPage()
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const press = (name) => (options.hasTouch ? btn(name).tap() : btn(name).click())
  await page.goto(url)
  await btn('Play').waitFor()
  if (home) await shot(page, home)
  // Create a save, so seeded checkpoints have a career to change.
  await press('Play')
  await press('Pause')
  await press('Main menu')
  await page.goto(url)
  await btn('Continue').waitFor()
  return { browser, page, press }
}

async function stage(s, wave, gun = 15, pixel = false) {
  await s.page.goto(url + '?stage=' + wave + '&gun=' + gun + (pixel ? '&pixel' : ''))
  await s.press('Continue')
  await s.page.locator('.wave strong').waitFor({ state: 'attached' })
}

// Sweeps the ship from side to side, so it dodges and the spread covers the flock.
async function fly(page, ms, y = 640) {
  const start = Date.now()
  while (Date.now() - start < ms) {
    const t = (Date.now() - start) / 1000
    await page.mouse.move(640 + Math.sin(t * 1.3) * 380, y + Math.sin(t * 2.1) * 40)
    await page.waitForTimeout(30)
  }
}

// Desktop
const desk = await open({ viewport: { width: 1280, height: 800 } }, 'home')
await stage(desk, 16, 12)
await fly(desk.page, 4500)
await shot(desk.page, 'flight')
await stage(desk, 12)
await fly(desk.page, 2500)
await desk.page.keyboard.press('Space')
await desk.page.waitForTimeout(250)
await shot(desk.page, 'blitz')
await stage(desk, 14, 9, true)
await fly(desk.page, 4500)
await shot(desk.page, 'pixel')
await desk.browser.close()

// Phone
const phone = await open({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  hasTouch: true,
  isMobile: true
}, 'phone-home')
await stage(phone, 16, 12)
await phone.page.waitForTimeout(3500)
await shot(phone.page, 'phone-flight')
await phone.browser.close()

// Gameplay clip, converted to a GIF with a per-clip palette.
rmSync(raw + '/video', { recursive: true, force: true })
const opened = Date.now()
const clip = await open({
  viewport: { width: 1280, height: 800 },
  recordVideo: { dir: raw + '/video', size: { width: 1280, height: 800 } }
})
await stage(clip, 16, 12)
const skip = String((Date.now() - opened) / 1000 + 2)
await fly(clip.page, 9000)
await clip.browser.close()
const video = raw + '/video/' + readdirSync(raw + '/video')[0]
execFileSync('ffmpeg', [
  '-y', '-loglevel', 'error', '-ss', skip, '-t', '6', '-i', video,
  '-vf', 'fps=15,scale=640:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4',
  out + '/gameplay.gif'
])

// Marketing images, composed from the raw screenshots.
const img = (name) => 'data:image/png;base64,' + readFileSync(raw + '/' + name + '.png').toString('base64')
const browser = await launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 640 } })
const style = `
  * { box-sizing: border-box; margin: 0 }
  body { font-family: 'Avenir Next', system-ui, sans-serif; color: #fff; overflow: hidden;
    background: radial-gradient(circle at 20% 30%, #3b2a8f, transparent 55%),
      radial-gradient(circle at 85% 80%, #7a2f9e, transparent 50%), #110b35 }
  .logo { background: url(${img('home')}) -350px 0; width: 580px; height: 420px;
    mask-image: linear-gradient(transparent, #000 8%, #000 96%, transparent),
      linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent); mask-composite: intersect }
  .shot { position: absolute; border-radius: 14px; box-shadow: 0 30px 60px #0009, 0 0 0 2px #ffffff22 }
`
await page.setContent(`<style>${style}</style>
  <img class="shot" src="${img('flight')}" style="width:600px;left:640px;top:70px;transform:rotate(3deg)">
  <img class="shot" src="${img('phone-home')}" style="width:190px;left:570px;top:210px;border-radius:24px;transform:rotate(-4deg)">
  <div style="position:absolute;left:20px;top:0" class="logo"></div>
  <div style="position:absolute;left:60px;top:440px;width:520px">
    <p style="font-size:30px;font-weight:700;line-height:1.3">The ducks have UFOs.<br>You have a spaceship.</p>
    <p style="font-size:22px;margin-top:18px">Play free in your browser.</p>
  </div>`)
await page.screenshot({ path: out + '/social-preview.png' })

for (const name of ['blitz', 'pixel', 'phone-home', 'phone-flight'])
  execFileSync('magick', [raw + '/' + name + '.png', '-quality', '86', out + '/' + name + '.webp'])

await browser.close()
