// Local-only, read-only visual fixtures. No storage, network or key input required.
import { build } from 'vite'
import { writeFileSync, mkdirSync } from 'node:fs'
import { inlineShell } from '../scripts/shell.mjs'
import { Mission } from '../src/engine/mission.ts'
import { Recorder } from '../src/engine/replay.ts'
import { fresh } from '../src/engine/content.ts'
import { idle } from '../src/engine/entities.ts'
const start = fresh({ ship: 0, skin: 0, trail: 0 }, 1, 20261216)
const m = new Mission(start, 480, 300)
const rec = new Recorder(m)
for (let t = 0; t < 30000 && m.state === 'flying'; t++) {
  const input = { ...idle(), dx: t < 15 ? 1 : 0 }
  rec.input(input)
  m.tick(input)
  rec.after()
}
const out = '.context/layout'
mkdirSync(out, { recursive: true })
await build({
  build: { outDir: '../' + out, copyPublicDir: false },
  plugins: [
    {
      name: 'qa-presets',
      enforce: 'pre',
      transform(code, id) {
        if (id.endsWith('/engine/profile.ts'))
          return code
            .replace(/return localStorage.getItem.*$/m, 'return null')
            .replace(/localStorage.setItem.*$/m, 'return true')
        if (id.endsWith('/ui/useGame.ts'))
          return code.replace("active: () => screen.value === 'play'", 'active: () => false').replace(
            'previews.value = host.previews',
            `
    previews.value=host.previews
    const params=new URLSearchParams(location.search)
    audio.value=false
    reduced.value=params.has('quiet')
    modern.value=!params.has('retro')
    host.resize()
    if(!params.has('home')){
      host.launch(fresh(profile,params.has('seal')?120:1),'practice')
      const mission=game.value!
      mission.p.immune=10
      for(let i=0;i<70;i++)mission.tick({dx:0,dy:0,target:null})
      if(params.has('seal'))mission.bannerTime=0
      if(params.has('buff'))mission.bubble=mission.freeze=mission.wing=mission.boost=mission.magnet=3
      show('play')
      refresh(mission)
    }
    `
          )
        if (id.endsWith('/main.ts'))
          return (
            code +
            `
      import {verify} from './engine/replay'
      if(!location.search.includes('home'))requestAnimationFrame(()=>{
        const selector=['.wave','.score','.effects span','.announcement','.seal-count','.quick button']
        const list=Array.from(document.querySelectorAll(selector.join(','))).map(el=>el.getBoundingClientRect())
        const overlap=list.some((a,i)=>list.slice(i+1).some(b=>a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom))
        const msg=document.createElement('span')
        msg.className='sr'
        msg.textContent='HUD '+innerWidth+' '+(overlap?'overlap':'clear')
        document.body.appendChild(msg)
      })
      if(location.search.includes('home')){
        const label=document.createElement('span')
        label.style='position:fixed;bottom:2px;left:2px;background:black;color:white;font:14px monospace'
        document.body.appendChild(label)
        try{verify(${JSON.stringify(rec.finish())},${JSON.stringify(rec.initial)});label.textContent='Node → browser replay passed'}
        catch(e){label.textContent=String(e)}
      }
    `
          )
      }
    }
  ]
})
writeFileSync(out + '/game.html', inlineShell(out))
writeFileSync(
  out + '/preview.html',
  `<style>body{display:flex;align-items:flex-start;gap:12px;background:#282640;zoom:.84}iframe{border:none;flex:none}</style>
<iframe src="game.html?buff" width="320" height="568"></iframe>
<iframe src="game.html?retro" width="390" height="844"></iframe>
<div style="flex:none"><iframe src="game.html?seal&buff" width="844" height="390"></iframe>
<iframe src="game.html?home" width="680" height="390"></iframe></div>`
)

if (process.argv.includes('--check')) {
  const { chromium } = await import('playwright-core')
  const { pathToFileURL } = await import('node:url')
  const browser = await chromium.launch({
    args: process.env.SINGLE_PROCESS ? ['--single-process', '--no-zygote'] : []
  })
  const failures = []
  try {
    const page = await browser.newPage({ offline: true })
    page.on('pageerror', (e) => failures.push(e.message))
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [844, 390],
      [768, 1024],
      [1440, 900]
    ]) {
      await page.setViewportSize({ width, height })
      for (const options of ['buff', 'buff&seal']) {
        for (const mode of ['', '&retro', '&quiet', '&quiet&retro']) {
          await page.goto(pathToFileURL(out + '/game.html').href + '?' + options + mode)
          const status = await page.locator('.sr').filter({ hasText: /HUD / }).textContent({ timeout: 5000 })
          if (status !== 'HUD ' + width + ' clear') failures.push({ width, height, options, mode, status })
        }
      }
    }
    if (failures.length) throw Error(JSON.stringify(failures))
    console.log('40 HUD combinations passed')
  } finally {
    await browser.close()
  }
}
