import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

function file(buffer) {
  return { name: 'quackvasion.json', mimeType: 'application/json', buffer }
}

async function checkFit(page) {
  const result = await page.getByRole('dialog').evaluate((panel) => {
    const body = panel.querySelector('.panel-body')
    const lastSwitch = body.querySelector('.switch:last-child')
    return {
      switchesVisible:
        !lastSwitch || lastSwitch.getBoundingClientRect().bottom <= body.getBoundingClientRect().bottom + 1,
      fits: panel.scrollHeight <= panel.clientHeight + 1 && body.scrollWidth <= body.clientWidth + 1,
      small: [...panel.querySelectorAll('button')]
        .filter((el) => el.offsetWidth < 44 || el.offsetHeight < 44)
        .map((el) => el.innerText),
      height: panel.getBoundingClientRect().height
    }
  })
  assert.ok(result.fits, JSON.stringify(result))
  assert.ok(result.switchesVisible, JSON.stringify(result))
  assert.deepEqual(result.small, [])
  return result.height
}

export async function checkBackups(page, click, btn, career, snap, phone, menuLoaded) {
  await page.reload()
  await click('Settings')
  const height = await checkFit(page)
  await click('Save data')
  const original = await career()
  const upload = (buffer) => page.locator('input[type="file"]').setInputFiles(file(buffer))
  assert.equal(await checkFit(page), height)
  await snap('save-data')
  const downloading = page.waitForEvent('download')
  await click('Export save')
  const download = await downloading
  assert.match(download.suggestedFilename(), /^quackvasion-\d{4}-\d{2}-\d{2}\.json$/)
  const bytes = await readFile(await download.path())
  const backup = JSON.parse(bytes.toString())
  assert.deepEqual({ ...backup.profile, settings: backup.settings }, original)
  for (const [bad, pattern] of [
    [Buffer.from('bad json'), /JSON file/],
    [Buffer.alloc(66000), /too large/],
    [Buffer.from(JSON.stringify({ ...backup, profile: { ...backup.profile, ship: 99 } })), /damaged/]
  ]) {
    await upload(bad)
    await page.getByRole('alert').filter({ hasText: pattern }).waitFor()
    assert.deepEqual(await career(), original)
    assert.equal(await btn('Replace save').count(), 0)
  }
  const chooser = page.waitForEvent('filechooser')
  await click('Import save')
  await (await chooser).setFiles(file(bytes))
  await btn('Cancel').waitFor()
  assert.equal(await checkFit(page), height)
  assert.ok(await btn('Cancel').evaluate((el) => el === document.activeElement))
  await page.keyboard.press('Escape')
  await btn('Import save').waitFor()
  assert.deepEqual(await career(), original)
  await page.keyboard.press('Escape')
  await btn('Save data').waitFor()
  assert.ok(await btn('Save data').evaluate((el) => el === document.activeElement))
  await click('Done')
  await click('Continue')
  await click('Pause')
  await click('Settings')
  await click('Save data')
  const before = await career()
  const other = structuredClone(backup)
  Object.assign(other.profile, {
    unlocked: 3,
    highest: 37,
    ship: 2,
    best: 654321,
    kills: 1010,
    dailyWon: true
  })
  Object.assign(other.profile.checkpoint, { wave: 38, weapon: 'Tesla', gun: 12, charge: 12.48 })
  Object.assign(other.settings, { modern: false, audio: true, soundtrack: true, reduced: false })
  // Import a real legacy checkpoint through the file picker. Expected data
  // below stays in the current shape, including one-heart continues.
  Object.assign(other.profile.checkpoint, { lives: 1, magnetUsed: false })
  const legacy = structuredClone(other)
  legacy.version=1
  for(const key of 'anchor legacyAnchor legacyBest arcadeBest arcadeWave arcadeMedals encountered assisted assistedBest spent anchorSpent'.split(' '))delete legacy.profile[key]
  Object.assign(other.profile,{anchor:{...other.profile.checkpoint},legacyAnchor:true,legacyBest:other.profile.best,best:0,encountered:7})
  legacy.profile.version = 2
  delete legacy.profile.checkpoint.magnetUsed
  Object.assign(legacy.profile.checkpoint, { food: 4, weapon: 'Plasma' })
  const incoming = Buffer.from(JSON.stringify(legacy))
  await upload(incoming)
  await btn('Replace save').waitFor()
  assert.match(await page.getByRole('dialog').innerText(), /paused run/)
  await snap('restore')
  if (phone) {
    const viewport = page.viewportSize()
    for (const size of [
      { width: 320, height: 568 },
      { width: 844, height: 390 }
    ]) {
      await page.setViewportSize(size)
      await checkFit(page)
      await snap('restore-' + size.width)
      await click('Cancel')
      await checkFit(page)
      await snap('save-' + size.width)
      await upload(incoming)
      await btn('Replace save').waitFor()
    }
    await page.setViewportSize(viewport)
  }
  await click('Cancel')
  assert.deepEqual(await career(), before)
  await upload(incoming)
  await btn('Replace save').waitFor()
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('Full', 'QuotaExceededError')
    }
  })
  await click('Replace save')
  await page.getByText(/Could not save in this browser/).waitFor()
  assert.deepEqual(await career(), before)
  await page.reload()
  await click('Settings')
  await click('Save data')
  await upload(incoming)
  await Promise.all([menuLoaded(), click('Replace save')])
  await btn('Continue').waitFor()
  assert.deepEqual(await career(), { ...other.profile, settings: other.settings })
  await Promise.all([menuLoaded(), page.reload()])
  await btn('Continue').waitFor()
  await btn('Mute').waitFor()
  await click('Settings')
  assert.equal(await btn('Retro').getAttribute('aria-pressed'), 'true')
  await click('Done')
  await click('Continue')
  await page
    .locator('.wave strong')
    .filter({ hasText: /^Wave 38$/i })
    .waitFor()
  assert.match(await page.locator('footer').textContent(), /Tesla · Lv 5/i)
  await click('Pause')
  await click('Settings')
  await click('Save data')
  await upload(bytes)
  await click('Replace save')
  await btn('Continue').waitFor()
  await page.reload()
  await btn('Continue').waitFor()
  assert.deepEqual(await career(), original)
}

export async function checkTabs(page, click, btn, career, url) {
  // Start with two idle tabs and no checkpoint, just like the original failure.
  await page.evaluate(() => localStorage.removeItem('quackblitz.career.v4'))
  await page.reload()
  await btn('Play').waitFor()
  const other = await page.context().newPage()
  other.setDefaultTimeout(7500)
  const button = (name) => other.getByRole('button', { name, exact: true })
  try {
    await other.goto(url)
    await button('Play').waitFor()
    await page.bringToFront()
    await click('Play')
    await page.waitForTimeout(300)
    await click('Pause')
    const checkpoint = await career()
    assert.equal(checkpoint.checkpoint.wave, 1)
    await button('Continue').waitFor()
    await other.reload()
    await button('Continue').waitFor()
    assert.deepEqual(await career(), checkpoint, 'An idle reload rolled back progress')
    await other.bringToFront()
    await button('Continue').click()
    await other.waitForTimeout(300)
    await button('Pause').click()
    await btn('Continue').waitFor()
    assert.match(await page.getByRole('status').innerText(), /another tab/)
    const updated = await career()
    assert.ok(updated.seconds > checkpoint.seconds)
    await page.bringToFront()
    await page.reload()
    await btn('Continue').waitFor()
    assert.deepEqual(await career(), updated)
  } finally {
    await other.close()
  }

  // Simulate a delayed storage event at pagehide, before this tab sees the new save.
  await click('Continue')
  await btn('Pause').waitFor()
  const latest = await career()
  latest.kills += 10
  await page.evaluate((next) => {
    localStorage.setItem('quackblitz.career.v4', JSON.stringify(next))
    window.dispatchEvent(new Event('pagehide'))
  }, latest)
  await btn('Continue').waitFor()
  assert.deepEqual(await career(), latest)
}
