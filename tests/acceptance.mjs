// Build a local fixture without production hooks, real saves, music or analytics.
// Run with node --import tsx tests/acceptance.mjs. Open check.html directly for Dia.
import { build } from 'vite'
import { writeFileSync } from 'node:fs'
import { inlineShell } from '../scripts/shell.mjs'
import { chromium } from 'playwright-core'
import { weeklyRequest } from '../scripts/weekly-http.ts'
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'

async function exercise({
  screen,
  game,
  profile,
  launch,
  pause,
  home,
  tutorial,
  refresh,
  weekly,
  show,
  settings
}) {
  const report = document.createElement('pre')
  report.style =
    'position:fixed;inset:0 auto auto 0;background:black;color:white;z-index:9999;font:14px monospace;pointer-events:none'
  document.body.append(report)
  function check(condition, label) {
    if (!condition) throw Error(label + ' at ' + screen.value + ' ' + game.value?.mode)
    report.textContent += label + ' passed\n'
  }
  const paint = () => new Promise((resolve) => requestAnimationFrame(() => resolve()))
  async function press(pattern) {
    await paint()
    const button = [...document.querySelectorAll('button')].find((el) => pattern.test(el.textContent.trim()))
    if (!button || button.disabled) throw Error('Missing ' + pattern + ' on ' + screen.value)
    button.click()
    await paint()
  }
  const idle = { dx: 0, dy: 0, target: null }
  const tick = (m, input = idle) => {
    m.recording?.input(input)
    m.tick(input)
    m.recording?.after()
  }
  async function lose(m) {
    m.pilot.lives = 1
    m.pilot.shield = false
    m.p.immune = 0
    m.damage('egg', m.p, 101, { x: 0, y: 1 }, 2)
    for (let i = 0; i < 200 && m.state === 'flying'; i++) tick(m)
    refresh(m)
    await paint()
    check(screen.value === 'dead' && document.activeElement?.id === 'retry', m.mode + ' defeat focus')
    if (m.mode === 'daily') {
      const retry = document.activeElement
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: async () => {
          throw new DOMException('Cancel', 'AbortError')
        }
      })
      await press(/^Share$/)
      check(!document.querySelector('textarea') && screen.value === 'dead', 'Share cancellation')
      Object.defineProperty(navigator, 'share', { configurable: true, value: undefined })
      await press(/^Share$/)
      check(
        document.querySelector('textarea')?.value.includes(m.rule) && screen.value === 'dead',
        'Share fallback'
      )
      retry.focus()
    }
    document.activeElement.click()
    await paint()
  }
  try {
    settings.audio = false
    await press(/^Play$/)
    const lesson = game.value
    for (let i = 0; i < 1800 && lesson.lesson < 6; i++) {
      const target =
        lesson.lesson === 1 ? lesson.enemies[0] : lesson.lesson === 5 ? lesson.eggs[0] : lesson.drops[0]
      tick(lesson, {
        ...idle,
        target: target ? { x: target.x + (lesson.lesson === 5 ? 19 : 0), y: lesson.p.y } : null
      })
    }
    refresh(lesson)
    await paint()
    check(lesson.lesson === 6 && lesson.streak?.gain === 8, 'Flight School clean skim')
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter' }))
    check(lesson.lesson === 7 && !lesson.eggs.length, 'First Blitz')
    for (let i = 0; i < 110; i++) tick(lesson)
    refresh(lesson)
    await paint()
    const current = game.value
    check(current.mode === 'campaign' && !current.pilot.score && !current.pilot.charge, 'Clean takeoff')
    pause()
    tutorial()
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }))
    check(game.value === current && screen.value === 'pause', 'Replay returns to paused ship')
    show('leave')
    home()
    launch(profile.checkpoint)
    check(
      window.events.filter(([name]) => name === 'run_start').length === 2 &&
      window.events.filter(([name]) => name === 'run_end').length === 1 &&
      window.events.some(([name, data]) => name === 'run_end' && data.outcome === 'save') &&
      window.events.some(([name, data]) => name === 'run_start' && data.entry === 'continue'),
      'Replay, save and Continue event counts'
    )
    launch({ ...profile.checkpoint, wave: 13, score: 180000, lives: 2 })
    launch({ ...profile.checkpoint, wave: 17, score: 193000 })
    await lose(game.value)
    check(
      window.events.filter(([name]) => name === 'retry').length === 1 &&
      window.events.filter(([name, data]) => name === 'run_end' && data.outcome === 'dead').length === 1,
      'One defeat and retry event'
    )
    check(
      game.value.pilot.wave === 13 && game.value.pilot.lives === 3 && game.value.pilot.score === 180000,
      'Galaxy rollback'
    )
    home()
    const snapshots = () => JSON.stringify([profile.checkpoint, profile.anchor])
    const before = snapshots()
    await press(/^Hangar$/)
    await press(/^Galaxy$/)
    await press(/^New campaign/)
    await press(/^Cancel$/)
    check(before === snapshots(), 'Cancel replacement')
    home()
    for (const mode of ['arcade', 'daily', 'practice', 'feathers', 'upgrades']) {
      launch(undefined, mode)
      await lose(game.value)
      check(
        game.value.mode === mode && game.value.pilot.wave === 1 && before === snapshots(),
        mode + ' retry isolation'
      )
      home()
    }
    launch({ ...profile.checkpoint, wave: 12 }, 'upgrades')
    game.value.finish()
    refresh(game.value)
    await press(/^Overclock/)
    check(game.value.traits.has(1) && game.value.pilot.wave === 13, 'Upgrade choice')
    home()
    profile.encountered = 3
    for (const mode of ['boss', 'rush']) {
      launch(undefined, mode)
      await lose(game.value)
      check(game.value.pilot.wave === 12 && before === snapshots(), mode + ' retry isolation')
      game.value.finish()
      if (mode === 'rush') {
        check(game.value.pilot.wave === 24, 'Rush advance')
        game.value.finish()
      }
      for (let i = 0; i < 300 && game.value.state === 'flying'; i++) tick(game.value)
      refresh(game.value)
      check(screen.value === 'won' && before === snapshots(), mode + ' victory')
      home()
    }
    await press(/^Hangar$/)
    await press(/^Galaxy$/)
    await press(/^New campaign/)
    await press(/^Start over$/)
    check(
      profile.checkpoint.wave === 1 && profile.anchor.wave === 1 && profile.best >= 193000,
      'Confirmed replacement'
    )
    launch({ ...profile.checkpoint, wave: 120 })
    game.value.finish()
    check(!profile.checkpoint && !profile.anchor, 'Final victory clears saves')
    home()
    if (location.protocol === 'http:') {
      show('weekly')
      await weekly.load()
      await press(/^Start ·/)
      for (let i = 0; i < 300 && screen.value === 'weekly'; i++) await paint()
      const m = game.value
      check(m?.mode === 'weekly' && m.width === 480 && m.height === 300, 'Weekly start')
      for (let i = 0; i < 54000 && m.state === 'flying'; i++) tick(m)
      refresh(m)
      while (weekly.busy) await paint()
      check(weekly.pending(), 'Failed finish retained')
      await press(/^Retry submission/)
      while (weekly.busy) await paint()
      check(
        !weekly.pending() && weekly.board.own.rank === 1 && weekly.week.remaining === 2,
        'Verified reconnect'
      )
      await press(/^Weekly results$/)
      while (weekly.busy) await paint()
      await paint()
      const board = document.querySelector('[role="dialog"]').textContent
      check(
        board.includes('Rank 1') && board.includes('2 left') && !/· 1 waves/.test(board),
        'Weekly results and remaining attempts'
      )
    }
    report.textContent += 'QA complete'
  } catch (error) {
    report.textContent += 'QA failed ' + error
  }
}

const folder = '.context/acceptance'
await build({
  build: { outDir: '../' + folder, copyPublicDir: false },
  plugins: [
    {
      name: 'isolated-browser-checks',
      enforce: 'pre',
      transform(code, id) {
        if (id.endsWith('/events.ts'))
          return code.slice(0,code.indexOf('export const observe')) +
            'window.events=[]; export const observe=collector((name, data)=>window.events.push([name,data]))'
        if (id.endsWith('/weekly.ts'))
          return code.replace(
            "import.meta.env.DEV && import.meta.env.VITE_WEEKLY === '1'",
            "location.protocol === 'http:'"
          )
        if (id.endsWith('/engine/profile.ts'))
          return (
            'const memory = new Map();\n' +
            code
              .replace(/return localStorage.getItem.*$/m, 'return memory.get(key) ?? null')
              .replace(/localStorage.setItem.*$/m, 'memory.set(key,value)')
          )
        if (id.endsWith('/ui/useGame.ts'))
          return code
            .replace("active: () => screen.value === 'play'", 'active: () => false')
            .replace(
              'previews.value = host.previews',
              'previews.value = host.previews;queueMicrotask(()=>(' +
                exercise.toString() +
                ')({screen,game,profile,launch,pause,home,tutorial,refresh,weekly,show,settings}));'
            )
      }
    }
  ]
})
const html = inlineShell(folder)
writeFileSync(folder + '/check.html', html)
if (process.argv.includes('--build-only')) process.exit(0)
const browser = await chromium.launch({
  args: process.env.SINGLE_PROCESS ? ['--single-process', '--no-zygote'] : []
})
try {
  const page = await browser.newPage({ serviceWorkers: 'block', viewport: { width: 320, height: 568 } })
  page.on('pageerror', (e) => console.error(e.message.slice(0, 200)))
  let drop = true
  await page.route('**/*', async (route) => {
    const req = route.request(),
      url = new URL(req.url())
    if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: html })
    if (!url.pathname.startsWith('/weekly/')) return route.fulfill({ status: 404 })
    const input = Object.assign(Readable.from([req.postDataBuffer() ?? Buffer.alloc(0)]), {
      url: url.pathname.slice(7) + url.search,
      method: req.method(),
      headers: { ...req.headers(), host: url.host },
      socket: { remoteAddress: '127.0.0.1' }
    })
    let body
    const response = {
      statusCode: 200,
      setHeader() {},
      end(data) {
        body = data
      }
    }
    await weeklyRequest(input, response)
    if (drop && url.pathname.endsWith('/finish')) {
      drop = false
      return route.abort()
    }
    return route.fulfill({ contentType: 'application/json', status: response.statusCode, body })
  })
  await page.goto('http://127.0.0.1:5188/')
  await page.waitForFunction(() => document.querySelector('pre')?.textContent.includes('QA '), null, {
    timeout: 15000
  })
  const result = await page.locator('pre').textContent()
  console.log(result)
  assert.ok(result.includes('QA complete'))
} finally {
  await browser.close()
}
