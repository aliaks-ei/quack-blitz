// Run from the repository root with Playwright Chromium and ffmpeg installed.
import { build } from 'esbuild'
import { chromium } from 'playwright-core'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
const folder = 'src/public/previews'
mkdirSync(folder, { recursive: true })
const bundle = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import {createRenderer} from './src/graphics/battle'
import {Mission} from './src/engine/mission'
import {spawn} from './src/engine/director'
import {fresh,weapons,ships,utilities} from './src/engine/content'
import {hearts} from './src/graphics/masters'
const canvas=document.createElement('canvas'),renderer=createRenderer(canvas)
const ctx=canvas.getContext('2d')
renderer.resize(320,200,3,true)
const icons=hearts.map(url=>{let i=new Image();i.src=url;return i})
const names=[...weapons,...ships.map(s=>s.name),...utilities,'Heart']
window.names=names
window.record=async name=>{
 const gun=weapons.includes(name),ship=ships.findIndex(s=>s.name===name)
 const m=new Mission(fresh({ship:Math.max(0,ship),skin:0,trail:0},2),320,200)
 m.nextSpawn=m.nextEgg=60
 m.p.immune=0;m.p.y=162
 const a=m.pilot
 const lesson=ship>=0||gun
 if(gun){a.gun=9;a.weapon=name}
 const input={dx:0,dy:0,target:null}
 const egg=(x,y,vy=83)=>m.eggs.push({x,y,vx:0,vy,odd:false,near:false,angle:0})
 if(gun||name==='Comet'||name==='Wingmen'||name==='Freeze'||name==='Power Up'){
 for(const [x,row] of [[-.24,0],[0,0],[.24,0],[-.13,1],[0,1],[.13,1]]){
 const duck=spawn(m,'Duck',x,row,5)
 duck.age=1+Math.abs(x);duck.hp=duck.max=gun?9:4
 }
 }
 if(name==='Wisp')m.p.x=48
 if(name==='Afterburner')m.p.x=48
 if(name==='Heart')a.score=49900
 if(!lesson)m.drop(m.p.x,82,name==='Heart'?'Star':name)
 if(name==='Magnet'){
 m.drop(47,30,'Shield');m.drop(267,46,'Wingmen');m.drop(90,5,'Laser')
 }
 const frames=[]
 renderer.battle(m,false)
 await new Promise(resolve=>setTimeout(resolve,80))
 for(let i=0;i<240;i++){
 if(name==='Halo'&&i===4)egg(160,8)
 if((name==='Shield'||name==='Bubble')&&[70,96,124].includes(i)&&(name==='Bubble'||i===70))egg(160+(i-70)*.27,5)
 if(name==='Volt'&&[0,50,100].includes(i))egg(i===50?146:174,0,95)
 if(name==='Freeze'&&i===0)for(let x=28;x<320;x+=60)egg(x,0,76)
 if(name==='Wisp'){
 if(i===0)egg(144,4,249)
 input.dx=i<37?1:i<65?-1:0
 }
 if(name==='Afterburner'&&i>85)input.target={x:Math.floor((i-86)/39)%2?35:285,y:162}
 m.tick(input)
 if(i%3)continue
 renderer.battle(m,false)
 ctx.fillStyle='#100e36dd';ctx.fillRect(0,0,320,20)
 ctx.fillStyle='#fff';ctx.font='bold 11px system-ui';ctx.textAlign='left'
 ctx.fillText(a.score.toLocaleString('en-US'),9,14)
 for(let j=0;j<5;j++)ctx.drawImage(icons[+(j<a.lives)],62+j*13,4,13,13)
 ctx.textAlign='right';ctx.fillStyle='#8cffff'
 const time=({Magnet:m.magnet,Wingmen:m.wing,Freeze:m.freeze,Bubble:m.bubble,Afterburner:m.boost})[name]
 ctx.fillText(name==='Volt'?'Blitz '+Math.floor(a.charge)+'%':time?name+' '+Math.ceil(time)+'s':a.shield?'Shield':a.weapon+' · Lv '+m.tier,311,14)
 frames.push(canvas.toDataURL('image/jpeg',.96).split(',')[1])
 }
 return frames
}
`
  },
  write: false,
  bundle: true
})
const browser = await chromium.launch({ args: ['--single-process', '--no-zygote'] })
const temp = mkdtempSync(join(tmpdir(), 'quack-previews-'))
const input = join(temp, 'frames.mjpg')
try {
  const page = await browser.newPage()
  page.on('pageerror', console.error)
  await page.addScriptTag({ content: bundle.outputFiles[0].text })
  const names = await page.evaluate(() => window.names)
  for (const name of names) {
    if (process.argv.length > 2 && !process.argv.slice(2).includes(name)) continue
    const id = name.toLowerCase().replaceAll(' ', '-')
    const frames = (await page.evaluate((name) => window.record(name), name)).map((s) =>
      Buffer.from(s, 'base64')
    )
    writeFileSync(folder + '/' + id + '.jpg', frames[12])
    writeFileSync(input, Buffer.concat(frames))
    const result = spawnSync(
      'ffmpeg',
      [
        '-v',
        'error',
        '-y',
        '-f',
        'mjpeg',
        '-framerate',
        '20',
        '-i',
        input,
        '-an',
        '-c:v',
        'libvpx-vp9',
        '-pix_fmt',
        'yuv420p',
        '-b:v',
        '0',
        '-crf',
        '32',
        '-threads',
        '4',
        '-speed',
        '5',
        folder + '/' + id + '.webm'
      ],
      { timeout: 60000 }
    )
    if (result.error) throw result.error
    if (result.status !== 0) throw new Error(result.stderr.toString())
    console.log(id)
  }
} finally {
  rmSync(temp, { recursive: true, force: true })
  await browser.close()
}
