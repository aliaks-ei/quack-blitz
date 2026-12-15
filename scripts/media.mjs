// Captures README screenshots and the gameplay GIF from dist/index.html.
// Needs Playwright Chromium (npx playwright-core install chromium) and ffmpeg.
import { chromium } from 'playwright-core'
import { readFileSync, mkdirSync, rmSync, readdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { execFileSync } from 'node:child_process'

const out = 'docs/media'
const raw = out + '/raw'
mkdirSync(raw, { recursive: true })
const html = readFileSync('dist/index.html')
const server = createServer((req, res) => {
  res.setHeader('content-type', 'text/html')
  res.end(html)
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const url = 'http://127.0.0.1:' + server.address().port
const browser = await chromium.launch()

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
  return { context, page, btn, press }
}

async function stage(s, wave, gun = 15, pixel = false) {
  await s.page.goto(url + '/?stage=' + wave + '&gun=' + gun + (pixel ? '&pixel' : ''))
  await s.press('Continue')
  await s.page.locator('.wave strong').waitFor()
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
await desk.press('Hangar')
await shot(desk.page, 'hangar')
await desk.press('Back')
await stage(desk, 16, 12)
await fly(desk.page, 4500)
await shot(desk.page, 'flight')
for (const wave of [12, 24, 36, 48, 60]) {
  await stage(desk, wave)
  await fly(desk.page, 2500)
  if (wave === 12) {
    await desk.page.keyboard.press('Space')
    await desk.page.waitForTimeout(250)
  }
  await shot(desk.page, 'boss-' + wave)
}
await stage(desk, 14, 9, true)
await fly(desk.page, 4500)
await shot(desk.page, 'pixel')
await desk.context.close()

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
await phone.context.close()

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
await clip.context.close()
const video = raw + '/video/' + readdirSync(raw + '/video')[0]
execFileSync('ffmpeg', [
  '-y', '-loglevel', 'error', '-ss', skip, '-t', '6', '-i', video,
  '-vf', 'fps=15,scale=640:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4',
  out + '/gameplay.gif'
])

// Marketing images, composed from the raw screenshots.
const img = (name) => 'data:image/png;base64,' + readFileSync(raw + '/' + name + '.png').toString('base64')
const page = await browser.newPage({ viewport: { width: 1280, height: 640 } })
const style = `
  * { box-sizing: border-box; margin: 0 }
  body { font-family: 'Avenir Next', system-ui, sans-serif; color: #fff; overflow: hidden;
    background: radial-gradient(circle at 20% 30%, #3b2a8f, transparent 55%),
      radial-gradient(circle at 85% 80%, #7a2f9e, transparent 50%), #110b35 }
  .logo { background: url(${img('home')}) -350px 0; width: 580px; height: 420px;
    mask-image: radial-gradient(closest-side, #000 70%, transparent) }
  .shot { position: absolute; border-radius: 14px; box-shadow: 0 30px 60px #0009, 0 0 0 2px #ffffff22 }
  .chips { display: flex; gap: 10px; flex-wrap: wrap }
  .chips span { padding: 8px 16px; border-radius: 999px; background: #ffffff14; border: 1px solid #ffffff2a;
    font-weight: 600; font-size: 19px }
`
await page.setContent(`<style>${style}</style>
  <img class="shot" src="${img('flight')}" style="width:600px;left:640px;top:70px;transform:rotate(3deg)">
  <img class="shot" src="${img('phone-home')}" style="width:190px;left:570px;top:210px;border-radius:24px;transform:rotate(-4deg)">
  <div style="position:absolute;left:20px;top:0" class="logo"></div>
  <div style="position:absolute;left:60px;top:420px;width:520px">
    <p style="font-size:28px;font-weight:700;line-height:1.2;margin-bottom:22px">Arcade shooter with ducks in UFOs.<br>Plays offline from a single HTML file.</p>
    <div class="chips"><span>120 waves</span><span>5 bosses</span><span>Desktop &amp; touch</span></div>
  </div>`)
await page.screenshot({ path: out + '/social-preview.png' })

const bosses = [
  [12, 'King Quack', 'Violet Reach'],
  [24, 'Mecha Duck', 'Ember Belt'],
  [36, 'Duckmother', 'Mint Lagoon'],
  [48, 'Disco Duck', 'Neon Disco'],
  [60, 'Cosmic Egg', 'Crystal Rift']
]
await page.setViewportSize({ width: 1280, height: 480 })
await page.setContent(`<style>${style}
  .boss { width: 220px; height: 220px; border-radius: 50%; margin: 0 auto 18px;
    background: -662px -48px / 960px 600px; box-shadow: 0 0 0 4px #ffffff30, 0 20px 50px #0008 }</style>
  <h1 style="text-align:center;font-size:44px;font-weight:800;margin:48px 0 40px">Ten galaxies. Five bosses. One flock.</h1>
  <div style="display:flex;justify-content:center;gap:24px;text-align:center">
    ${bosses
      .map(
        ([wave, name, galaxy]) => `<div style="width:228px">
          <div class="boss" style="background-image:url(${img('boss-' + wave)})"></div>
          <div style="font-size:26px;font-weight:800">${name}</div>
          <div style="font-size:17px;opacity:.7">${galaxy} · wave ${wave}</div></div>`
      )
      .join('')}
  </div>`)
await page.screenshot({ path: out + '/bosses.png' })

// README screenshots as WebP, about a tenth of the PNG size.
for (const name of ['home', 'flight', 'pixel', 'hangar', 'boss-12', 'boss-36', 'phone-home', 'phone-flight'])
  execFileSync('magick', [raw + '/' + name + '.png', '-quality', '86', out + '/' + name + '.webp'])

await browser.close()
server.close()
