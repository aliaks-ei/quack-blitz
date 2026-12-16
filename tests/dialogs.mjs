import assert from 'node:assert/strict'

// Sample actual hit areas. Equal panel heights alone miss moving footer buttons.
async function geometry(page) {
  const panel = page.getByRole('dialog')
  const bounds = await panel.evaluate((el) => {
    const rect = (node) => {
      const { x, y, width, height } = node.getBoundingClientRect()
      return [x, y, width, height].map(Math.round)
    }
    const back = Array.from(el.querySelectorAll('button')).find((b) => b.textContent.trim() === 'Back')
    const body = el.querySelector('.panel-body')
    body.scrollTop = body.scrollHeight
    const result = {
      panel: rect(el),
      tabs: rect(el.querySelector('.tabs')),
      back: rect(back),
      fits: el.scrollHeight <= el.clientHeight + 1 && body.scrollWidth <= body.clientWidth + 1,
      small: [...el.querySelectorAll('button')]
        .filter((b) =>
          rect(b)
            .slice(2)
            .some((s) => s < 44)
        )
        .map((b) => b.textContent.trim())
    }
    body.scrollTop = 0
    return result
  })
  const { width, height } = page.viewportSize()
  const [x, y, w, h] = bounds.panel
  assert.ok(x >= 0 && y >= 0 && x + w <= width + 1 && y + h <= height + 1, JSON.stringify(bounds))
  assert.ok(bounds.fits, JSON.stringify(bounds))
  assert.deepEqual(bounds.small, [])
  return bounds
}

export async function checkDialogs(page, click, btn, snap, phone) {
  const original = page.viewportSize()
  for (const size of phone
    ? [original, { width: 844, height: 390 }, { width: 320, height: 568 }]
    : [original]) {
    await page.setViewportSize(size)
    for (const [name, tabs] of [
      ['How to play', ['Flying', 'Loot', 'Guns', 'Ships', 'Foes']],
      ['Hangar', ['Ships', 'Galaxy', 'Daily', 'Records']]
    ]) {
      await click(name)
      const dialog = page.getByRole('dialog', { name, exact: true })
      await dialog.waitFor()
      await page.evaluate(() => document.fonts.ready)
      const first = await geometry(page)
      for (const tab of tabs.slice(1)) {
        await click(tab)
        assert.deepEqual(await geometry(page), first, name + ' moved on ' + tab + ' at ' + size.width)
        if (name === 'How to play' && ['Loot', 'Guns', 'Ships'].includes(tab)) {
          const arrow = btn('Next item')
          const initial = await arrow.boundingBox()
          await click('Next item')
          assert.deepEqual(await arrow.boundingBox(), initial, 'Preview shifted at ' + size.width)
          assert.equal(await page.locator('.preview select').count(), 0)
          if (tab === 'Loot' && phone) await snap('loot-' + size.width)
        }
      }
      if (size.width === 844) await snap('landscape-' + tabs.at(-1))
      if (!phone) {
        await btn(tabs[0]).focus()
        await page.keyboard.press('Shift+Tab')
        assert.ok(await btn('Back').evaluate((b) => b === document.activeElement))
        await page.keyboard.press('Tab')
        assert.ok(await btn(tabs[0]).evaluate((b) => b === document.activeElement))
        await page.keyboard.press('Escape')
        await btn(name).waitFor()
        assert.ok(await btn(name).evaluate((b) => b === document.activeElement))
      } else await click('Back')
    }
  }
  await page.setViewportSize(original)
}

export async function checkSave(page, click, btn, career, snap, phone) {
  const saved = (await career()).checkpoint
  assert.ok(saved)
  await click('Hangar')
  await click('Galaxy')
  const b = await btn('New run').boundingBox()
  const x = b.x + b.width / 2,
    y = b.y + b.height / 2
  if (phone) {
    await page.touchscreen.tap(x, y)
    await page.touchscreen.tap(x, y)
  } else await page.mouse.dblclick(x, y)
  await btn('New run').waitFor()
  assert.deepEqual((await career()).checkpoint, saved)
  await click('New run')
  await btn('Keep save').waitFor()
  assert.ok(await btn('Keep save').evaluate((b) => document.activeElement === b))
  const alert = await page.getByRole('alert').textContent()
  assert.ok(alert.includes('wave ' + saved.wave), alert)
  await snap('confirmation')
  await page.keyboard.press('Escape')
  await btn('New run').waitFor()
  assert.deepEqual((await career()).checkpoint, saved)
  await click('Back')
}

export async function checkIdle(page) {
  // A frozen title can still waste work redrawing the same frame.
  const calls = await page.evaluate(async () => {
    const canvas = document.querySelector('canvas')
    const ctx = canvas.getContext('2d')
    const draw = ctx.drawImage
    const frame = () => new Promise((r) => requestAnimationFrame(r))
    await frame()
    let count = 0
    ctx.drawImage = function (...args) {
      count++
      return draw.apply(this, args)
    }
    try {
      for (let i = 0; i < 6; i++) await frame()
    } finally {
      ctx.drawImage = draw
    }
    return count
  })
  assert.equal(calls, 0, 'Title kept drawing behind a dialog')
}
