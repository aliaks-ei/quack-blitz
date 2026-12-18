import { test } from 'node:test'
import assert from 'node:assert/strict'
import { runtime } from '../src/runtime'
import { fresh } from '../src/engine/content'
import type { Mission } from '../src/engine/mission'
const ship = { ship: 0, skin: 0, trail: 0 }
for (const mode of ['held', 'up', 'opposed', 'touch', 'cancel', 'blur', 'mouse', 'lostpointercapture']) {
  test('takeoff ' + mode, () => {
    const canvas = Object.assign(new EventTarget(), {
      setPointerCapture() {},
      hasPointerCapture: () => true,
      getBoundingClientRect: () => ({ width: 240, height: 520, left: 0, top: 0 })
    })
    const win = new EventTarget()
    let loop: FrameRequestCallback
    Object.assign(globalThis, {
      window: win,
      innerHeight: 520,
      innerWidth: 240,
      devicePixelRatio: 1,
      document: Object.assign(new EventTarget(), { documentElement: { style: { setProperty() {} } } }),
      requestAnimationFrame: (cb: FrameRequestCallback) => {
        loop = cb
        return 1
      },
      cancelAnimationFrame() {}
    })
    let m!: Mission
    const noop = () => {}
    const host = runtime(
      canvas as unknown as HTMLCanvasElement,
      {
        active: () => true,
        homeVisible: () => false,
        loadout: () => ship,
        speed: () => 100,
        modern: () => true,
        reduced: () => false,
        pause: noop,
        wave: noop,
        refresh: (game) => (m = game),
        waveProgress: noop
      },
      () => ({ home: noop, battle: noop, capture: noop, resetMotion: noop, resize: noop, previews: [] })
    )
    host.launch(fresh(ship), 'lesson')
    const key = (name: string, code = 'KeyD') => win.dispatchEvent(Object.assign(new Event(name), { code }))
    const touch = (name: string, x: number, id = 3) =>
      canvas.dispatchEvent(
        Object.assign(new Event(name), {
          pointerType: mode === 'mouse' ? 'mouse' : 'touch',
          pointerId: id,
          clientX: x,
          clientY: 277
        })
      )
    if (['held', 'up', 'opposed', 'blur'].includes(mode)) {
      key('keydown')
      if (mode === 'up') key('keyup')
      if (mode === 'opposed') key('keydown', 'ArrowLeft')
      if (mode === 'blur') key('blur')
    } else {
      touch('pointerdown', 60)
      touch('pointermove', 85)
      if (mode === 'cancel') touch('pointercancel', 85)
      if (mode === 'lostpointercapture') touch(mode, 85)
    }
    host.takeoff(() => {
      host.launch(fresh(ship), 'campaign')
      host.reset()
    })
    for (let i = 0; i < 3; i++) loop!(10 + (i * 1000) / 60)
    if (mode === 'touch') assert.equal(m.p.x, 120)
    touch('pointermove', 132, 4)
    if (mode === 'touch' || mode === 'cancel' || mode === 'lostpointercapture') touch('pointermove', 125)
    for (let i = 3; i <= 12; i++) loop!(10 + (i * 1000) / 60)
    assert.equal(m.p.x > 120, ['held', 'touch', 'mouse'].includes(mode))
    if (mode === 'held') {
      key('keyup')
      const x = m.p.x
      loop!(250)
      assert.equal(x, m.p.x)
    }
    assert.equal(m.blitz, 0)
    host.destroy()
  })
}
