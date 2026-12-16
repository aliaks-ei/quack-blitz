// Procedural pixel and high-resolution sprite atlas. Allocate once per mounted canvas.
export function createArt(board) {
  let modern = true
  const ctx = board.getContext('2d', { alpha: false })
  const ink = '#100d33',
    snow = '#fffffc',
    cyan = '#59faff',
    gold = '#ffdb46'
  const { round, floor, ceil, min, max, abs, sin, cos, PI, hypot, random } = Math
  const tau = PI * 2
  const clamp = (v, a, b) => min(b, max(a, v))
  function seeded(seed) {
    return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  }
  let pen = ctx
  function sprite(w, h, paint) {
    const img = document.createElement('canvas'),
      old = pen
    img.width = w
    img.height = h
    pen = img.getContext('2d')
    pen.imageSmoothingEnabled = false
    paint()
    pen = old
    return img
  }
  function box(x, y, w, h, color) {
    pen.fillStyle = color
    if (pen === ctx && modern) pen.fillRect(x, y, w, h)
    else pen.fillRect(round(x), round(y), round(w), round(h))
  }
  function oval(x, y, rx, ry, c) {
    for (let i = -ry; i <= ry; i++) {
      const j = round(rx * Math.sqrt(1 - (i * i) / (ry + 0.28) ** 2))
      box(x - j, y + i, 2 * j + 1, 1, c)
    }
  }
  function line(x, y, u, v, c, r = 1) {
    const n = max(1, abs(u - x), abs(v - y))
    for (let i = 0; i <= n; i++) box(x + ((u - x) * i) / n, y + ((v - y) * i) / n, r, r, c)
  }
  function shape(points, c) {
    if (modern && pen === ctx) {
      pen.beginPath()
      pen.moveTo(points[0], points[1])
      for (let i = 2; i < points.length; i += 2) pen.lineTo(points[i], points[i + 1])
      pen.closePath()
      pen.fillStyle = c
      pen.fill()
      return
    }
    // Only the pixel atlas and Pixel mode use integer scan lines.
    const ys = points.filter((_, i) => i % 2)
    for (let y = min(...ys); y < max(...ys); y++) {
      const hits = []
      for (let i = 0, j = points.length - 2; i < points.length; j = i, i += 2) {
        const a = points[i + 1],
          b = points[j + 1]
        if (a > y != b > y) hits.push(round(points[i] + ((points[j] - points[i]) * (y + 0.5 - a)) / (b - a)))
      }
      hits.sort((a, b) => a - b)
      for (let i = 0; i < hits.length; i += 2) box(hits[i], y, hits[i + 1] - hits[i], 1, c)
    }
  }
  function stamp(img, x, y, s = 1, angle = 0) {
    if (pen === ctx && modern) return hdStamp(img, x, y, s, angle)
    if (!angle) {
      pen.drawImage(
        img,
        round(x - (img.width * s) / 2),
        round(y - (img.height * s) / 2),
        round(img.width * s),
        round(img.height * s)
      )
      return
    }
    pen.save()
    pen.translate(x, y)
    pen.rotate(angle)
    pen.drawImage(img, (-img.width * s) / 2, (-img.height * s) / 2, img.width * s, img.height * s)
    pen.restore()
  }
  const halos = new Map()
  function glow(x, y, r, color, strength = 1) {
    if (!halos.has(color))
      halos.set(
        color,
        sprite(96, 96, () => {
          const g = pen.createRadialGradient(48, 48, 0, 48, 48, 48)
          g.addColorStop(0, color)
          g.addColorStop(0.4, color + '72')
          g.addColorStop(1, color + '00')
          box(0, 0, 96, 96, g)
        })
      )
    const alpha = pen.globalAlpha
    pen.globalAlpha *= strength
    stamp(halos.get(color), x, y, r / 48)
    pen.globalAlpha = alpha
  }
  function sparkle(x, y, r, c = snow) {
    if (pen === ctx && modern) return lightStar(x, y, r)
    box(x - r, y, 2 * r + 1, 1, c)
    box(x, y - r, 1, 2 * r + 1, c)
    if (r >= 3) box(x - 1, y - 1, 3, 3, c)
    box(x, y, 1, 1, snow)
  }

  // Seven-row arcade lettering, stored as bit masks.
  // prettier-ignore
  const alphabet={
 A:[14,27,27,31,27,27,27],B:[30,27,27,30,27,27,30],C:[15,24,24,24,24,24,15],
 D:[30,27,27,27,27,27,30],E:[31,24,24,30,24,24,31],F:[31,24,24,30,24,24,24],
 G:[15,24,24,27,27,27,15],H:[27,27,27,31,27,27,27],I:[15,6,6,6,6,6,15],
 J:[7,3,3,3,3,27,14],K:[27,27,30,28,30,27,27],L:[24,24,24,24,24,24,31],
 M:[99,119,127,107,99,99,99],N:[51,59,63,55,51,51,51],O:[14,27,27,27,27,27,14],
 P:[30,27,27,30,24,24,24],Q:[14,27,27,27,27,30,15],R:[30,27,27,30,27,27,27],
 S:[15,24,24,14,3,3,30],T:[63,12,12,12,12,12,12],U:[27,27,27,27,27,27,14],
 V:[27,27,27,27,27,14,4],W:[99,99,99,107,127,119,99],X:[27,27,14,4,14,27,27],
 Y:[51,51,51,30,12,12,12],Z:[31,3,6,12,24,24,31],
 0:[14,27,27,27,27,27,14],1:[2,6,14,6,6,6,15],2:[30,3,3,14,24,24,31],
 3:[30,3,3,14,3,3,30],4:[27,27,27,31,3,3,3],5:[31,24,24,30,3,3,30],
 6:[14,24,24,30,27,27,14],7:[31,3,3,6,12,12,12],8:[14,27,27,14,27,27,14],
 9:[14,27,27,15,3,3,14],'!':[3,3,3,3,3,0,3],'+':[0,4,4,31,4,4,0],
 '-':[0,0,0,15,0,0,0],'.':[0,0,0,0,0,3,3],'/':[1,1,2,4,8,16,16],
 ':':[0,3,3,0,3,3,0],'?':[30,3,3,14,12,0,12],' ': [0]
}
  const letters = {}
  for (const [char, rows] of Object.entries(alphabet)) {
    const w = char === ' ' ? 3 : char === '1' ? 5 : 32 - Math.clz32(max(...rows))
    letters[char] = { w, pixels: [] }
    rows.forEach((v, y) => {
      for (let x = 0; x < w; x++) if (v & (1 << (w - 1 - x))) letters[char].pixels.push([x, y])
    })
  }
  function label(str, x, y, c = snow, s = 1, align = 'center', shadow = ink) {
    if (modern) return hdText(str, x, y, c, s, align, shadow)
    const glyphs = Array.from(String(str).toUpperCase(), (k) => letters[k] || letters['?'])
    const w = glyphs.reduce((sum, g) => sum + g.w + 1, 0) - 1
    const start = round(x - (align === 'left' ? 0 : align === 'right' ? w : w / 2) * s)
    function write(top, col) {
      let a = 0
      for (const g of glyphs) {
        for (const [i, j] of g.pixels)
          box(
            start + (a + i) * s,
            top + j * s,
            round((a + i + 1) * s) - round((a + i) * s),
            round((j + 1) * s) - round(j * s),
            col
          )
        a += g.w + 1
      }
    }
    if (shadow) write(round(y + s), shadow)
    write(round(y), c)
  }
  function pixels(str, palette) {
    const rows = str
      .trim()
      .split('\n')
      .map((l) => l.trim())
    return sprite(max(...rows.map((r) => r.length)), rows.length, () => {
      rows.forEach((r, y) =>
        [...r].forEach((col, x) => {
          if (palette[col]) box(x, y, 1, 1, palette[col])
        })
      )
    })
  }
  const iconPalette = {
    d: ink,
    w: snow,
    b: '#849bff',
    y: gold,
    o: '#ff921a',
    r: '#f54543',
    a: cyan,
    p: '#ff80ef',
    v: '#6651b8',
    g: '#44f28e'
  }
  const trophy = pixels(
    `
...ddddddddd...
.ddwwyyyyyyydd.
dyddwyyyyyyddyd
dydywyyyyyodoyd
dydywyyyyyodoyd
dodyyyyyyyodood
.dodyyyyyoodod.
..ddoyyyooodd..
....doyyyod....
.....ddydd.....
......dyd......
....dddyddd....
....dyyyyyd....
...doooooood...
...ddddddddd...`,
    iconPalette
  )
  const pad = pixels(
    `
..wwwww...wwwww..
.wbbbbbwwwbbbbbw.
.wbdwbbbbbbbbbbw.
wbbddbbbbbbyybbbw
wbdddddbbpbyybbbw
wbbddbbbpbbbbbbbw
wbbdbbbbbbbbbbbbw
wbbbwwwwwwwwwbbbw
wbbw.........wbbw
.ww...........ww.`,
    iconPalette
  )
  const heart = pixels(
    `
.ddd.ddd.
dwwwdpprd
dwpprrrrd
dprrrrrrd
.drrrrrd.
..drrrd..
...drd...
....d....`,
    iconPalette
  )
  const egg = pixels(
    `
...dd...
..dwwd..
.dwwwbd.
.dwwwbd.
dwwwwwbd
dwwwwbbd
dwwwbbbd
.dwbbbd.
..dddd..`,
    iconPalette
  )
  const wing = pixels(
    `
.............d
............dw
............dw
...........dwr
...........dwr
..........dwwr
..........dwss
.....d...dwwww
....dwd..dwbdd
....dwdddwwdwa
....drdwwbbdwa
.d..drdwwbvdwa
dwd.drdwbbvdaa
dwddwrwwbbvdac
drwwrrwwbbvdcc
drwrrwwwwbbdct
drrrwwbbwwbbdd
drrwwbbvwwwwbb
drwwbdddbrwwwr
dwbdd..drrbwwr
ddd....dddvbwr
........daddbr
........dddddd`,
    { ...iconPalette, c: '#00afff', t: '#2358b8', s: '#ff9275' }
  )
  const ship = sprite(28, 23, () => {
    pen.drawImage(wing, 0, 0)
    pen.translate(28, 0)
    pen.scale(-1, 1)
    pen.drawImage(wing, 0, 0)
  })
  function makeDuck(mood) {
    return sprite(97, 80, () => {
      const plum = '#35206f',
        orange = '#ff9220'
      // Saucer belly and thruster
      oval(48, 69, 31, 10, ink)
      oval(48, 69, 28, 8, '#5030af')
      oval(48, 73, 16, 5, ink)
      oval(48, 73, 13, 4, '#057ad2')
      oval(48, 74, 11, 2, cyan)
      oval(48, 74, 7, 1, snow)
      oval(48, 58, 48, 15, ink)
      oval(48, 58, 46, 13, '#9768fa')
      oval(48, 60, 46, 11, '#5728a3')
      oval(48, 57, 45, 11, '#cbc7ff')
      oval(48, 56, 41, 9, plum)
      // Glass dome
      oval(48, 36, 36, 36, ink)
      oval(48, 36, 34, 34, '#278dff')
      oval(48, 34, 34, 32, '#81ffff')
      oval(48, 36, 32, 31, '#09c3f6')
      oval(48, 39, 30, 31, '#1260c9')
      oval(48, 41, 29, 30, '#203995')
      oval(44, 34, 27, 27, '#388fe5')
      oval(35, 25, 11, 10, '#58c8ff')
      // Feather tuft
      shape([38, 24, 32, 14, 32, 11, 40, 11, 44, 13, 40, 7, 48, 7, 54, 10, 58, 16, 58, 22], ink)
      shape([40, 23, 34, 13, 39, 13, 48, 17, 44, 9, 49, 10, 54, 14, 56, 21], '#ffce17')
      line(45, 9, 49, 10, '#ffff94', 2)
      oval(48, 43, 27, 26, ink)
      oval(48, 43, 25, 24, orange)
      oval(48, 41, 24, 22, '#ffcb13')
      oval(46, 39, 22, 20, '#ffe637')
      oval(44, 31, 16, 11, '#fff269')
      oval(46, 35, 18, 12, '#ffe637')
      shape([41, 22, 37, 15, 48, 19, 53, 16, 55, 22], '#ffe637')
      line(30, 30, 35, 25, '#fffba2', 3)
      for (const dir of [-1, 1]) {
        pen.save()
        if (dir === 1) {
          pen.translate(97, 0)
          pen.scale(-1, 1)
        }
        oval(31, 47, 5, 3, '#ff9132')
        box(28, 46, 6, 2, '#ffb142')
        if (mood === 'happy') {
          line(32, 41, 36, 37, ink, 2)
          line(36, 37, 39, 40, ink, 2)
        } else {
          oval(36, 39, 4, 6, ink)
          box(34, 35, 3, 3, snow)
          box(37, 41, 2, 2, '#644396')
        }
        if (mood === 'angry') {
          shape([27, 27, 31, 27, 45, 34, 44, 39, 40, 38, 28, 32], ink)
          line(29, 28, 42, 35, ink, 2)
        }
        pen.restore()
      }
      // Broad orange bill
      oval(48, 52, 13, 7, ink)
      oval(48, 52, 11, 5, '#e95119')
      oval(48, 51, 9, 4, '#7e2331')
      oval(48, 54, 6, 2, '#ff6660')
      oval(48, 48, 16, 6, ink)
      oval(48, 46, 9, 6, ink)
      oval(48, 48, 14, 4, '#ff7b13')
      oval(48, 46, 8, 4, '#ff9b0a')
      oval(48, 47, 13, 2, '#ffae14')
      box(42, 44, 2, 2, '#a1481c')
      box(53, 44, 2, 2, '#a1481c')
      box(38, 46, 4, 1, '#ffea76')
      // Visor reflections
      line(20, 22, 25, 15, snow, 3)
      line(23, 18, 30, 12, snow, 3)
      line(20, 23, 23, 20, snow, 2)
      box(18, 28, 3, 4, snow)
      box(19, 33, 1, 2, '#cfffff')
      line(69, 13, 75, 20, '#bfffff', 2)
      line(78, 39, 77, 43, '#a1faff', 2)
      // Saucer lip and running lights
      for (let i = -46; i <= 46; i++) {
        const t = Math.sqrt(1 - (i / 46) ** 2)
        const top = round(53 + 7 * t - 4 * (i / 46) ** 6),
          bottom = round(59 + 13 * t)
        const x = 48 + i
        box(x, top, 1, bottom - top + 1, ink)
        box(x, top + 2, 1, bottom - top - 3, plum)
        box(x, top + 2, 1, bottom - top - 5, '#8052db')
        box(x, top + 2, 1, 3, '#b09afa')
        box(x, top + 2, 1, 1, '#fbebff')
      }
      for (const [x, y, r] of [
        [10, 60, 4],
        [26, 65, 5],
        [48, 67, 6],
        [70, 65, 5],
        [86, 60, 4]
      ]) {
        oval(x, y, r + 1, 4, ink)
        oval(x, y, r, 3, '#ed28a2')
        oval(x, y - 1, r - 1, 2, '#ff7be9')
        box(x - r + 2, y - 2, 2 * r - 3, 2, snow)
      }
    })
  }
  const duck = makeDuck('angry'),
    buddy = makeDuck('happy'),
    scout = makeDuck('curious')

  // The title is hand-lettered independently from the HUD font.
  // prettier-ignore
  const titleGlyphs = {
  Q:['..#######..','.#########.','###########','####...####','####...####','####...####','####...####','####...####','####.#####.','##########.','.##########','..#####.###'],
  U:['####...####','####...####','####...####','####...####','####...####','####...####','####...####','####...####','####...####','###########','.#########.','..#######..'],
  A:['...#####...','..#######..','.#########.','.####.####.','####...####','####...####','####...####','###########','###########','####...####','####...####','####...####'],
  C:['..#######.','.#########','##########','####...###','####......','####......','####......','####......','####...###','##########','.#########','..#######.'],
  K:['####...####','####...####','####..####.','####.####..','########...','#######....','########...','#########..','####.#####.','####..#####','####...####','####...####'],
  V:['###...###','###...###','###...###','###...###','###...###','###...###','.###.###.','.###.###.','.###.###.','..#####..','..#####..','...###...'],
  S:['.#######','########','########','###.....','###.....','#######.','.#######','.....###','.....###','########','########','#######.'],
  I:['###','###','###','###','###','###','###','###','###','###','###','###'],
  O:['..#####..','.#######.','#########','###...###','###...###','###...###','###...###','###...###','###...###','#########','.#######.','..#####..'],
  N:['###...###','####..###','####..###','#####.###','#####.###','#########','#########','###.#####','###.#####','###..####','###..####','###...###']
}
  function titleWord(word, hot) {
    const size = hot ? 3 : 2.55,
      width = 208,
      height = 56
    const rows = Array.from(word, (k) => titleGlyphs[k])
    const w = (rows.reduce((a, g) => a + g[0].length + 1, 0) - 1) * 3
    const cells = new Int16Array(width * height)
    let start = (width - w) / 2
    for (const glyph of rows) {
      for (let j = 0; j < 12; j++)
        for (let i = 0; i < glyph[j].length; i++) {
          if (glyph[j][i] === '.') continue
          for (let x = 0; x < 3; x++)
            for (let y = round(j * size); y < round((j + 1) * size); y++) {
              const a = round(start + i * 3 + x + (hot ? 0.07 : 0.15) * (16 - y))
              const b = round(5 + y + (hot ? 6 : 3) * ((a - width / 2) / 86) ** 2)
              cells[b * width + a] = 1 + y
            }
        }
      start += 3 * (glyph[0].length + 1)
    }
    return sprite(width, height, () => {
      const dark = hot ? '#b33225' : '#3535b9',
        edge = hot ? '#ff7411' : '#4cbfff'
      for (const [r, offset, c] of [
        [4, 6, ink],
        [3, 0, ink],
        [1, 5, dark],
        [1, 2, edge]
      ]) {
        cells.forEach((v, i) => {
          if (v) box((i % width) - r, floor(i / width) - r + offset, 2 * r + 1, 2 * r + 1, c)
        })
      }
      cells.forEach((v, i) => {
        if (!v) return
        let col = hot
          ? v < 7
            ? '#fff994'
            : v < 17
              ? '#ffe843'
              : v < 21
                ? '#ffd21d'
                : v < 29
                  ? '#ffb91d'
                  : '#ff9b0c'
          : v < 15
            ? snow
            : v < 18
              ? '#dbfcff'
              : v < 24
                ? '#a1f7ff'
                : '#60e8ff'
        if (!cells[i + width] || !cells[i + 1]) col = edge
        else if (!cells[i - width] || !cells[i - 1] || !cells[i - 2 * width]) col = hot ? '#fffed0' : snow
        box(i % width, floor(i / width), 1, 1, col)
      })
    })
  }
  const logo = sprite(218, 98, () => {
    for (const d of [0, 1]) {
      pen.save()
      if (d) {
        pen.translate(218, 0)
        pen.scale(-1, 1)
      }
      for (let i = 0; i < 3; i++) {
        const x = 3 + i * 8,
          y = 53 + i * 8
        shape([x - 3, y - 3, 53, y - 3, 53, y + 9, x + 5, y + 9], ink)
        shape([x, y, 46, y, 46, y + 6, x + 5, y + 6], '#ec471d')
        shape([x, y, 46, y, 46, y + 4, x + 4, y + 4], '#ffb920')
        box(x, y, 42 - x, 1, '#fff58e')
      }
      pen.restore()
    }
    pen.drawImage(titleWord('QUACK', true), 5, 0)
    pen.drawImage(titleWord('VASION', false), 5, 41)
  })

  function planet(radius, palette, ring) {
    const size = radius * (ring ? 4 : 2) + 6,
      mid = size / 2
    const rand = seeded(radius)
    return sprite(size, size, () => {
      const r = radius
      function rings(front) {
        for (let y = -r; y <= r; y++)
          for (let x = -2 * r; x <= 2 * r; x++) {
            const a = y * 0.95 + x * 0.31,
              b = x * 0.95 - y * 0.31
            if (a >= 0 !== front) continue
            const dist = hypot(a * 4.8, b) / r
            if (dist > 1.91 || dist < 1.17 || (dist > 1.68 && dist < 1.76)) continue
            box(
              mid + x,
              mid + y,
              1,
              1,
              dist > 1.76
                ? '#b68bfc'
                : dist < 1.27
                  ? '#7148cf'
                  : dist < 1.43
                    ? '#aa84ff'
                    : dist < 1.58
                      ? '#f0cbff'
                      : '#865be7'
            )
          }
      }
      if (ring) rings(false)
      const bands = Array.from({ length: 2 * r + 5 }, () => rand())
      for (let y = -r; y <= r; y++)
        for (let x = -r; x <= r; x++) {
          const d = hypot(x, y) / r
          if (d > 1) continue
          const u = x / r,
            v = y / r,
            t = Math.sqrt(1 - d * d)
          const band = floor((v * 0.96 + u * (ring ? 0.31 : -0.23) - 0.21 * t) * r + r + 2)
          const stripe = (bands[band] > 0.78 ? 1 : 0) + (bands[band + 1] > 0.8 ? 1 : 0)
          const light = (ring ? u : -u) * 0.67 - v * 0.5 + t * 0.35
          const shade = clamp(floor(2 + light * 3 + stripe * 0.6), 0, 5)
          const color =
            d > 0.95 && light > 0
              ? palette[6]
              : d > 0.92 && light > 0.3
                ? palette[5]
                : d > 0.96
                  ? palette[2]
                  : palette[shade]
          box(mid + x, mid + y, 1, 1, color)
        }
      if (ring) rings(true)
    })
  }
  const saturn = planet(
    30,
    ['#291766', '#43248f', '#6437be', '#8659df', '#ac77ff', '#d896ff', '#ffe2ff'],
    true
  )
  const mars = planet(
    16,
    ['#63255e', '#ad3366', '#e04661', '#fc7558', '#ffac60', '#ffd17a', '#fff2ab'],
    false
  )
  function clouds(w, h, rand) {
    // A set of scalloped banks, built from overlapping lobes with lit rims.
    const unit = min(1, w / 380),
      rise = min(h * 0.31, 100)
    const palettes = [
      ['#fbb2f4', '#c57df5', '#9751e3', '#723bc0'],
      ['#dc91fe', '#a960f8', '#723fda', '#4c2baf'],
      ['#b173fd', '#7848e8', '#4b30ba', '#30218d'],
      ['#8154fa', '#5035cb', '#2d2296', '#211970'],
      ['#5333cc', '#2d2497', '#191967', '#101349'],
      ['#2b2489', '#1e176b', '#12154f', '#0d0e37']
    ]
    for (let layer = 0; layer < palettes.length; layer++) {
      const pal = palettes[layer],
        phase = rand() * 6
      const base = (x) =>
        h +
        15 +
        layer * 11 -
        rise * abs((2 * x) / w - 1) ** 1.55 * (0.96 - layer * 0.045) +
        sin(phase + x / 19) * 5
      const puffs = []
      for (let x = -30; x < w + 35;) {
        const r = round((11 + rand() * 19) * unit + 3)
        const y = round(base(x) + rand() * 12)
        puffs.push([x, y, r])
        for (let j = 0; j < 7; j++) {
          const a = PI + rand() * PI,
            b = round(r * (0.18 + rand() * 0.45))
          puffs.push([round(x + cos(a) * r * 0.9), round(y + sin(a) * r * 0.79), b])
        }
        x += round(r * (0.75 + rand() * 0.5))
      }
      for (let k = 0; k < 4; k++) {
        for (const [x, y, r] of puffs) {
          const b = [0, 1.5, r * 0.31 + 1, r * 0.73 + 2][k]
          oval(x + (x < w / 2 ? -1 : 1) * b * 0.48, y + b, r, round(r * 0.89), pal[k])
          if (k === 0) box(x - r, y, r * 2, h - y + 1, pal[k])
        }
      }
    }
  }
  function skyArt(w, h, menu) {
    const rand = seeded(535)
    return sprite(w, h, () => {
      const gradient = pen.createLinearGradient(0, 0, 0, h)
      gradient.addColorStop(0, '#090927')
      gradient.addColorStop(0.38, '#13104b')
      gradient.addColorStop(0.7, menu ? '#291465' : '#17104b')
      gradient.addColorStop(1, menu ? '#7841cc' : '#27145b')
      box(0, 0, w, h, gradient)
      const noise = Float32Array.from({ length: 65536 }, rand)
      function sample(x, y) {
        const i = floor(x) + floor(y) * 256,
          u = x - floor(x),
          v = y - floor(y)
        return (
          (noise[i & 65535] * (1 - u) + noise[(i + 1) & 65535] * u) * (1 - v) +
          (noise[(i + 256) & 65535] * (1 - u) + noise[(i + 257) & 65535] * u) * v
        )
      }
      // Pixel nebulae, concentrated away from the flight path.
      for (let x = 0; x < w; x++)
        for (let y = 0; y < h; y++) {
          const t = y / h + (x / w) * 0.41
          const n =
            sample(x / 54, y / 43) * 0.45 +
            sample(x / 23, y / 15) * 0.27 +
            sample(x / 9, y / 6) * 0.16 +
            sample(x / 3, y / 2) * 0.12
          const a = max(0, 1 - abs(t - 0.65 + n * 0.26) * 3.1)
          const b = max(0, 1 - abs(t - 1.19 - n * 0.16) * 4)
          const v = max(0, n - 0.25) * (a + b) * (0.55 + abs(x / w - 0.5))
          if (v < 0.035) continue
          pen.globalAlpha = (floor(v * 18) / 18) * (menu ? 0.9 : 0.45)
          box(x, y, 1, 1, b > a ? '#e342f7' : x < w * 0.51 ? '#5c39f6' : '#2f72fc')
        }
      pen.globalAlpha = 1
      for (let i = 0; i < (w * h) / 115; i++) {
        const x = rand() * w,
          y = rand() * h
        box(x, y, 1, 1, ['#44368a', '#473d9d', '#7852b7', '#45439d', '#6354c2'][i % 5])
      }
      if (menu) {
        const wide = w > 375
        const x = wide ? w * 0.128 : w * 0.08,
          y = h * (w > 335 ? 0.44 : 0.29)
        const s = clamp((w - 170) / 280, 0.41, 1.27)
        glow(x, y, 69 * s, '#7c3aff', 0.46)
        stamp(saturn, x, y, s)
        const mx = w > 457 ? w * 0.86 : w < 335 ? w * 0.72 : w * 0.78
        const my = w > 457 ? h * 0.215 : w < 335 ? max(46, h * 0.13) : h * 0.095
        glow(mx, my, 38 * s, '#ff4979', 0.44)
        stamp(mars, mx, my, max(0.61, s))
        glow(w * 0.5, h * 0.99, min(w * 0.48, 152), '#f058f4', 0.43)
        clouds(w, h, rand)
      }
    })
  }
  let W, H, C, homeSky, spaceSky, stars, skyGalaxy
  function prepareSky() {
    const density = board.width / W
    homeSky = modern ? hdSky(true, density) : skyArt(W, H, true)
    spaceSky = modern ? null : skyArt(W, H, false)
    skyGalaxy = undefined
    const rand = seeded(38)
    stars = Array.from({ length: round((W * H) / 512) }, (_, i) => ({
      x: rand() * W,
      y: rand() * H,
      t: rand() * tau,
      s: rand(),
      r: i % 24 === 0 ? 2 : i % 10 === 0 ? 1 : 0,
      c: ['#64cdff', '#c6bdff', '#ffd0f8', '#939fff', '#ffad54'][i % 5]
    }))
  }
  function distantComet(time) {
    const pass = floor((time + 9) / 14)
    const progress = ((time + 9) % 14) / 2.8
    if (progress >= 1) return
    const direction = pass % 2 ? -1 : 1
    const travel = min(W * 0.34, 128)
    const center = W * (0.28 + 0.44 * ((pass * 0.618) % 1))
    const x = center + direction * travel * (progress - 0.5)
    const y = H * (0.13 + 0.27 * ((pass * 0.37) % 1)) + travel * progress * 0.32
    const fade = sin(PI * progress) ** 2
    for (let i = 0; i < 22; i++) {
      pen.globalAlpha = fade * 0.32 * (1 - i / 22) ** 2
      box(x - direction * i, y - i * 0.32, 1, 1, '#93caff')
    }
    pen.globalAlpha = fade * 0.56
    glow(x, y, 4, '#85caff', 0.5)
    box(x, y, 1, 1, '#e1f4ff')
    pen.globalAlpha = 1
  }
  function background(time, home, level, light) {
    if (modern) {
      // Bake the two full-screen glows into the sky once per galaxy.
      // Fades and Disco's pulsing lights still use a neutral sky.
      if (!home && (!spaceSky || skyGalaxy !== level?.galaxy)) {
        skyGalaxy = level?.galaxy
        spaceSky = hdSky(false, board.width / W, level, light)
      }
      return hdBackground(time, home)
    }
    pen.drawImage(home ? homeSky : spaceSky, 0, 0)
    for (const a of stars) {
      const { x, s, t, c, r } = a,
        y = home ? a.y : (a.y + time * (7 + s * 24)) % H
      if (home && y > H - 12 - 100 * abs(x / C - 1) ** 1.5) continue
      pen.globalAlpha = 0.68 + 0.32 * cos(time * (1 + s * 2) + t)
      if (r) {
        glow(x, y, 3 + r * 2, c, 0.26)
        sparkle(x, y, r, c)
      } else box(x, y, 1, 1, c)
    }
    pen.globalAlpha = 1
    if (!home) return distantComet(time)
    for (let i = 0; i < 4; i++) {
      const f = (time * 0.16 + i * 0.265) % 1
      if (f > 0.32) continue
      const x = (i % 2 ? 0.95 : 0.34) * W - f * W * 0.55,
        y = (i > 1 ? 0.36 : 0.02) * H + f * H * 0.46
      pen.globalAlpha = sin((f / 0.32) * PI)
      for (let j = 0; j < 26; j++)
        box(x + j, y - j * 0.5, 1, 1, j < 5 ? '#cef6ff' : j < 14 ? '#6584fb' : '#3737a8')
      sparkle(x, y, 1)
    }
    pen.globalAlpha = 1
  }
  function drawShip(x, y, s, time, tilt = 0, blitz = false) {
    if (modern) return hdShip(x, y, s, time, tilt, blitz)
    pen.save()
    pen.translate(round(x), round(y))
    pen.rotate(tilt)
    pen.scale(s, s)
    for (const d of [-4, 4]) {
      const end = 20 + round(2 * sin(time * 35 + d))
      glow(d, 13, 11, blitz ? '#ff8b23' : '#00e7ff', 0.85)
      shape([d - 2, 10, d + 2, 10, d + 1, 17, d, end + 2, d - 1, 17], blitz ? '#ff501b' : '#1476ff')
      shape([d - 2, 10, d + 2, 10, d, end - 2], blitz ? gold : cyan)
      box(d - 1, 10, 2, 4, snow)
      box(d, 16 + (floor(time * 28) % 8), 1, 2, blitz ? gold : cyan)
    }
    stamp(ship, 0, 0)
    pen.restore()
  }
  function marquee(time) {
    const extra = H - 300,
      n = W < 335,
      small = W < 396
    const top = 70 + extra * 0.36
    const bob = sin(time * 2) * 2
    for (const sign of [-1, 1]) {
      const x = C + sign * min(C - 23, 132 + max(0, (W - 465) * 0.14)),
        y = top + (n ? -17 : small ? -10 : sign * 12 + 4) + sin(time * 1.6 + sign) * 3
      const s = n ? 0.34 : small ? 0.43 : 0.54
      glow(x, y + 30 * s, 27, '#eb49ff', 0.37)
      stamp(sign === 1 ? scout : buddy, x, y, s, -sign * 0.21)
      if (!small) {
        const f = (time * 0.36 + (sign > 0 ? 0.27 : 0)) % 1
        pen.globalAlpha = min(1, (1 - f) * 4, f * 8)
        stamp(egg, x - sign * f * 12, y + 29 + f * 57, 1.23, sign * f * 0.5)
        pen.globalAlpha = 1
      }
    }
    glow(C, top - 12, 80, '#2666ff', 0.48)
    stamp(duck, C, top - 24 + bob, 1)
    stamp(logo, C, top + 49)
    for (const [i, x, y] of [
      [0, -75, 11],
      [1, 61, 45],
      [2, 51, 5],
      [3, -46, 76]
    ]) {
      const r = round(4 * cos(time * 2 + i * 1.7))
      if (r > 0) sparkle(C + x, top + y, r)
    }
    const py = H - 38 + sin(time * 2.7) * 1.5
    return { x: C, y: py }
  }

  const illustrations = new Map()
  function hdSprite(w, h, scale, draw) {
    return sprite(round(w * scale), round(h * scale), () => {
      pen.scale(scale, scale)
      pen.imageSmoothingEnabled = true
      pen.lineCap = 'round'
      pen.lineJoin = 'round'
      draw()
    })
  }
  function gradient(g, colors) {
    colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c))
    return g
  }
  function vertical(y, b, ...colors) {
    return gradient(pen.createLinearGradient(0, y, 0, b), colors)
  }
  function radial(x, y, r, ...colors) {
    return gradient(pen.createRadialGradient(x, y, 0, x, y, r), colors)
  }
  function vector(path, fill, edge, width = 1) {
    if (typeof path === 'string') path = new Path2D(path)
    if (fill) {
      pen.fillStyle = fill
      pen.fill(path, 'evenodd')
    }
    if (edge) {
      pen.lineWidth = width
      pen.strokeStyle = edge
      pen.stroke(path)
    }
  }
  function disc(x, y, w, h, fill, edge, width, angle = 0) {
    const p = new Path2D()
    p.ellipse(x, y, w, h, angle, 0, tau)
    vector(p, fill, edge, width)
  }
  function pill(x, y, w, h, r, fill, edge, width) {
    if (w <= 0 || h <= 0) return
    const p = new Path2D()
    p.roundRect(x, y, w, h, min(w / 2, h / 2, r))
    vector(p, fill, edge, width)
  }
  function place(x, y, scale, angle, draw) {
    pen.save()
    pen.translate(x, y)
    if (angle) pen.rotate(angle)
    pen.scale(scale, scale)
    draw()
    pen.restore()
  }
  function labelWidth(str) {
    if (!modern)
      return Array.from(str.toUpperCase()).reduce((w, k) => w + (letters[k] || letters['?']).w + 1, 0)
    pen.save()
    pen.font = textFont(1)
    const width = pen.measureText(str).width
    pen.restore()
    return width
  }
  function textFont(s) {
    return '900 ' + 9.55 * s + 'px "Avenir Next", "Arial Black", Arial, sans-serif'
  }
  function hdText(str, x, y, c, s, align, shadow) {
    pen.save()
    pen.font = textFont(s)
    pen.textAlign = align
    pen.textBaseline = 'alphabetic'
    const baseline = y + 7 * s
    if (shadow) {
      pen.fillStyle = shadow
      pen.fillText(str, x, baseline + 0.7 * s)
    }
    pen.fillStyle = c
    pen.fillText(str, x, baseline)
    pen.restore()
  }
  function hdStamp(img, x, y, s, angle) {
    const w = img.width * s,
      h = img.height * s
    const art = illustrations.get(img) || img
    if (angle) place(x, y, 1, angle, () => pen.drawImage(art, -w / 2, -h / 2, w, h))
    else pen.drawImage(art, x - w / 2, y - h / 2, w, h)
  }

  function pilot(mood, accent) {
    const trim = '#15164d'
    const angry = mood === 'angry'
    // Underbody, thruster and transparent dome.
    disc(48.5, 65, 33, 12, vertical(58, 77, '#0e1849', '#202e78', '#6704b3', '#38e6ff'), trim, 1.3)
    disc(48.5, 74, 15.5, 4.7, '#162459', trim, 1)
    disc(48.5, 74.5, 13, 3.4, '#0fafff', '#6cffff', 0.8)
    disc(48.5, 74.5, 10, 1.8, '#daffff')
    disc(48.5, 57, 47, 12, vertical(46, 61, '#afa6f5', '#443584', '#092574'), trim, 2)
    disc(48.5, 36, 35, 34.8, radial(36, 12, 57, '#95faff', '#39baff', '#2154a4', '#091852'), trim, 2.4)
    disc(48.5, 36, 34.1, 34, radial(49, 31, 36, '#05529100', '#049fff22', '#11eeffaa'), '#9ffcff', 1.25)
    // Golden feathers and crest.
    vector(
      'M23 56 C15 39 23 22 38 18 Q39 14 32 10 Q39 8 45 14 Q44 10 41 7 Q51 7 55 17 C73 20 82 40 74 56 Q47 71 23 56Z',
      radial(39, 23, 41, '#fff686', '#ffdc28', '#ffba09', '#f57705'),
      '#7b390a',
      1.25
    )
    vector('M26 32 Q30 21 44 20 C37 23 34 29 26 32Z', '#fffcd79c')
    vector('M37 11 Q42 12 44 17 Q40 13 37 11 M44 8 Q51 10 52 15 Q48 10 44 8', '#fffcaa')
    for (const d of [1, -1]) {
      pen.save()
      if (d === -1) {
        pen.translate(97, 0)
        pen.scale(-1, 1)
      }
      disc(30, 46, 6, 3.9, radial(30, 46, 6, '#ff7b32', '#ff942f88', '#ffbb3100'))
      if (mood === 'happy') {
        vector('M30 41 Q35 31 40 40', null, '#3f1e2a', 3.3)
      } else {
        disc(35.5, 38, 5.1, 7.1, '#ffac1d')
        disc(35.5, 37, 4.95, 6.6, vertical(32, 43, '#472641', '#100f26', '#4a263b'), '#542929', 0.55)
        disc(34.15, 34.7, 1.8, 2.1, snow)
        disc(37.4, 39.6, 0.88, 1, '#ffd3b4')
      }
      if (angry)
        vector('M26.5 26.5 Q33 27 44 33.6 Q45 37 41.5 36.3 Q30 33.7 26.5 26.5Z', '#321626', '#321626', 1.25)
      pen.restore()
    }
    // Bill, smile and tongue
    vector('M35 48 Q48 72 62 48Z', '#f97319', '#943310', 1.2)
    vector('M37 48 Q48 66 60 48Z', '#621330')
    vector('M42 54 Q48 50 55 54 Q49 60 42 54', '#ff7572')
    vector(
      'M32 47 C34 45 39 46 43 42 C46 39 51 39 54 42 C58 46 63 45 65 47 C67 52 32 53 32 47Z',
      vertical(40, 51, '#ffd455', '#ff9912', '#ff6716'),
      '#ac4110',
      1.1
    )
    vector('M35 47 Q40 47 44 43', null, '#ffdd78', 1.2)
    for (const x of [45, 52]) disc(x, 44, 0.95, 1.15, '#b34c13')
    // Reflections trace the curvature of the helmet.
    vector('M18 45 C13 21 30 3 48 4 Q19 12 18 45', '#c4ffff77')
    vector('M20.5 24 Q24 14 34 10', null, '#ffffffed', 3.3)
    disc(19.2, 29.3, 1.3, 2.1, '#ffffffdf', null, 0, 0.24)
    vector('M64 7 Q82 17 81 37 Q79 19 64 7', '#a1fffcb0')
    // Polished metallic rim and running lights.
    vector(
      'M2 57 Q6 52 16 51 C23 64 74 64 81 51 Q93 53 95 57 C100 77 -1 77 2 57Z',
      vertical(51, 72, '#e4faff', '#839acf', '#c4e4ff', '#7664d7', '#3a2a91'),
      trim,
      1.6
    )
    vector('M4 57 Q45 73 93 57 C86 76 9 76 4 57', '#281b63')
    vector('M6 55 Q46 70 91 55', null, '#edffff', 1.2)
    vector('M11 63 C32 74 67 74 86 63', null, '#c79aff', 0.9)
    for (const [x, y, a] of [
      [11, 60, 0.32],
      [28, 64, 0.1],
      [48.5, 65.6, 0],
      [69, 64, -0.1],
      [86, 60, -0.32]
    ]) {
      disc(x, y, 5.8, 3.5, '#201559', '#736dc2', 0.7, a)
      disc(x, y, 4.7, 2.6, accent, null, 0, a)
      disc(x, y - 0.25, 3.3, 1.36, '#fffbff', null, 0, a)
    }
  }
  function jet() {
    pen.translate(14, 11.5)
    for (const dir of [1, -1]) {
      pen.save()
      pen.scale(dir, 1)
      const metal = vertical(-5, 11, '#ffffff', '#b7edff', '#435ea6', '#2d2272')
      vector('M2 -4 L6 1 11 4 13 -2 13.7 10 6 7 3 10Z', metal, '#0b1939', 0.8)
      vector('M5 2 L12 5 13 1 13 9 5 6Z', vertical(2, 8, '#ff7964', '#fc2344', '#9d1c58'))
      vector('M5 4 L12.4 6 12.5 7.6 6 5Z', '#fff4d1')
      pill(3, 5, 4, 6, 1, '#292067', '#798cdd', 0.6)
      pill(3.2, 9, 3.6, 1.8, 0.7, cyan)
      vector('M4 8 L5 -3 6 -6 7 -3 8 7 6.3 9Z', metal, '#0c1743', 0.6)
      vector('M5 -2 L6 -5 7 -2 7.3 4 5 5Z', '#ff3748')
      vector('M5.2 -1 L6 -4 6 3Z', '#ffb29c')
      pen.restore()
    }
    vector(
      'M0 -11 Q5 -5 4 6 L2 10 Q0 12 -2 10 L-4 6 Q-5 -5 0 -11Z',
      gradient(pen.createLinearGradient(-4, 0, 4, 0), [
        '#589ae0',
        '#f4ffff',
        '#ebfaff',
        '#8eb7f3',
        '#4270c7'
      ]),
      '#0c1852',
      0.72
    )
    vector('M0 -10 L2.3 -5 -2.3 -5Z', '#ff3748')
    vector(
      'M0 -5 C3 -4 4 5 0 6 C-4 5 -3 -4 0 -5',
      radial(-1, -2, 7, '#c3fcff', '#12dfff', '#126df2', '#191246'),
      '#0c2259',
      0.85
    )
    vector('M-1.6 0 Q-1 -3 0 -3', null, snow, 0.7)
    vector('M-2 7 L0 8 2 7 0 10Z', '#ff3548')
  }
  function hdShip(x, y, s, time, tilt, blitz) {
    place(x, y, s, tilt, () => {
      for (const dir of [-5, 5]) {
        const length = 11 + sin(time * 28) * 1.3
        glow(dir, 13, 10, blitz ? '#ff8b23' : '#009fff', 0.8)
        disc(
          dir,
          13,
          1.85,
          length * 0.64,
          vertical(10, 21, snow, blitz ? gold : cyan, blitz ? '#ff751b00' : '#0a8cff00')
        )
        disc(dir, 12, 1, length * 0.36, snow)
      }
      stamp(ship, 0, 0)
    })
  }
  function hdHeart() {
    vector(
      'M4.5 7.8 C-5 1 3 -2 4.5 1.6 C6 -2 14 1 4.5 7.8',
      vertical(0, 8, '#ff9783', '#ff3865', '#e11f57'),
      '#561346',
      0.4
    )
    disc(2.4, 1.85, 0.85, 0.55, '#ffdfdb', null, 0, -0.55)
  }
  function hdEgg() {
    vector(
      'M4 .35 C6 .35 7.85 4.1 7.7 5.85 C7.4 9.8 .6 9.8 .3 5.85 C.15 4.1 2 .35 4 .35Z',
      radial(2.8, 3, 6, '#fff', '#ffefcc', '#ff9c6a'),
      '#ff593e',
      0.7
    )
    disc(2.5, 3.3, 0.8, 1.36, snow, null, 0, 0.44)
  }
  function hdCup() {
    vector('M3 3 H1 Q1 8 5 8 M12 3 H14 Q14 8 10 8', null, '#ffb22b', 1.5)
    vector(
      'M3 1 H12 Q12 9 8.3 9 V11.5 L11 12 V14 H4 V12 L6.7 11.5 V9 Q3 9 3 1Z',
      vertical(1, 14, '#fff98b', '#ffae14', '#e87610', '#ffe84f'),
      '#ffb224',
      0.6
    )
    vector('M4 2 Q4 6 6 7', null, '#fff6a3', 0.8)
  }
  function hdPad() {
    vector('M.8 7 Q1.6 -1 6 1 H11 Q15 -1 16.2 7 Q17 11 14 9 L11.7 7 H5.3 L3 9 Q0 11 .8 7Z', '#e7eaff')
    vector('M3 4 H6 M4.5 2.5 V5.5', null, '#29275a', 1.1)
    disc(11.5, 4.8, 0.92, 0.92, '#6546ac')
    disc(13.45, 3, 0.92, 0.92, '#fa5571')
  }
  // Custom curved title lettering, drawn in layers for the bevel and shadow.
  function titleArt() {
    const glyphs = {
      Q: [
        36,
        'M18 0 Q36 0 36 18 Q36 27 32 31 L37 37 H24 L23 35 Q0 39 0 18 Q0 0 18 0Z M18 9 Q11 9 11 18 Q11 27 18 27 L14 21 H23 L24 23 Q27 9 18 9Z'
      ],
      U: [34, 'M0 0 H11 V21 Q11 27 17 27 Q23 27 23 21 V0 H34 V21 Q34 36 17 36 Q0 36 0 21Z'],
      A: [38, 'M0 35 L11 0 H27 L38 35 H26 L24 29 H14 L12 35Z M19 8 L16 21 H22Z'],
      C: [
        33,
        'M33 12 L23 14 Q22 9 17 9 Q11 9 11 18 Q11 27 17 27 Q22 27 23 21 L33 23 Q31 36 17 36 Q0 36 0 18 Q0 0 17 0 Q31 0 33 12Z'
      ],
      K: [36, 'M0 0 H11 V14 L22 0 H35 L22 16 L36 35 H22 L14 23 L11 27 V35 H0Z'],
      V: [30, 'M0 0 H10 L15 23 L20 0 H30 L21 35 H9Z'],
      S: [
        27,
        'M26 2 V11 Q9 6 10 11 C10 15 27 12 27 24 Q27 40 1 34 V25 Q18 30 17 25 C17 21 0 24 0 11 Q0 -4 26 2Z'
      ],
      I: [10, 'M0 0 H10 V35 H0Z'],
      O: [
        31,
        'M15.5 0 Q31 0 31 18 Q31 36 15.5 36 Q0 36 0 18 Q0 0 15.5 0Z M15.5 9 Q10 9 10 18 Q10 27 15.5 27 Q21 27 21 18 Q21 9 15.5 9Z'
      ],
      N: [30, 'M0 35 V0 H10 L21 18 V0 H30 V35 H20 L9 17 V35Z']
    }
    for (const sign of [1, -1]) {
      pen.save()
      pen.translate(109, 55)
      pen.scale(sign, 1)
      for (let i = 0; i < 3; i++) {
        vector('M53 0 H106 L97 7 H53Z', vertical(0, 7, '#fff797', '#ffaa0d', '#ff4e21'), ink, 2)
        pen.translate(-9, 8)
      }
      pen.restore()
    }
    function word(str, y, hot) {
      const list = Array.from(str, (ch) => glyphs[ch])
      let x = 109 - (list.reduce((v, g) => v + g[0] + 2, 0) - 2) / 2
      const paths = list.map(([w, d]) => {
        const offset = x
        x += w + 2
        return { p: new Path2D(d), offset, curve: ((offset + w / 2 - 109) / 70) ** 2 }
      })
      for (let i = 0; i < 6; i++)
        for (const { p, offset, curve } of paths) {
          pen.save()
          pen.translate(offset, y + curve * (hot ? 4 : 2) + [6, 0, 5, 3, 1, 0][i])
          pen.transform(1, 0, hot ? -0.065 : -0.145, 1, hot ? 1 : 2.5, 0)
          const side = hot ? '#b7330e' : '#2642be',
            base = hot ? '#fe7811' : '#36b4ff'
          if (i < 2) vector(p, ink, ink, 7)
          else if (i < 4) vector(p, i === 2 ? side : base, i === 2 ? side : base, 1.4)
          else if (i === 4) vector(p, base, base, 1)
          else
            vector(
              p,
              hot
                ? vertical(0, 35, '#fffca4', '#ffdf36', '#ffbc13', '#ff8e0b')
                : vertical(0, 35, '#fff', '#fcffff', '#aff7ff', '#50dbff'),
              hot ? '#fff790' : '#f1ffff',
              0.67
            )
          pen.restore()
        }
    }
    word('QUACK', 5, true)
    word('VASION', 44, false)
  }
  function prepareIllustrations(density = 1) {
    for (const [img, paint] of [
      [duck, () => pilot('angry', '#ff42da')],
      [buddy, () => pilot('happy', '#00e8ff')],
      [scout, () => pilot('curious', '#8aff52')],
      [ship, jet],
      [egg, hdEgg],
      [heart, hdHeart],
      [trophy, hdCup],
      [pad, hdPad],
      [logo, titleArt]
    ]) {
      // The title, large duck and warning egg are displayed far above
      // their source pixel sizes. Grow each atlas entry only when needed.
      const peak = img === egg ? 5 : img === buddy ? 1.12 : 1
      const scale = Math.max(img.width > 40 ? 6 : 10, Math.ceil(density * peak))
      if ((illustrations.get(img)?.width ?? 0) < img.width * scale)
        illustrations.set(img, hdSprite(img.width, img.height, scale, paint))
    }
  }
  function lightStar(x, y, r) {
    place(x, y, r, 0, () => vector('M0 -1 Q.1 -.08 .8 0 Q.1 .08 0 1 Q-.1 .08 -.8 0 Q-.1 -.08 0 -1', '#fff'))
  }
  function hdPlanet(x, y, r, ring) {
    place(x, y, r, ring ? -0.34 : 0.35, () => {
      const hue = ring ? '#924cfc' : '#ff533c'
      disc(0, 0, 2, 2, radial(0, 0, 2, hue + 'b0', hue + '00'))
      function rings(front) {
        for (const [size, width, c] of [
          [1.45, 0.28, '#9858f890'],
          [1.46, 0.125, '#d7b6ff'],
          [1.64, 0.04, '#f9d1ff'],
          [1.8, 0.076, '#ac89ffc0']
        ]) {
          const p = new Path2D()
          p.ellipse(0, 0, size, size * 0.194, 0, front ? 0 : PI, front ? PI : tau)
          vector(p, null, c, width)
        }
      }
      if (ring) rings(false)
      const colors = ring
        ? ['#dbbbff', '#9d67fa', '#6834d2', '#35166e', '#150f49']
        : ['#fff09a', '#ff9d59', '#fb4b4d', '#a42954', '#330f50']
      disc(0, 0, 1, 1, radial(-0.52, -0.72, 1.77, ...colors))
      pen.save()
      pen.beginPath()
      pen.arc(0, 0, 1, 0, tau)
      pen.clip()
      for (let i = 0; i < 22; i++) {
        const t = i * 0.096 - 1.42
        pen.translate(0, t)
        vector(
          'M-1.1 0 Q0 .41 1.1 0',
          null,
          ['#ffedfd33', '#50088d24', '#ffffff14'][i % 3],
          0.014 + (1 + cos(i * 9)) * 0.044
        )
        pen.translate(0, -t)
      }
      disc(0, 0, 1, 1, radial(-0.36, -0.63, 1.61, '#fff0ee40', '#27166300', '#0a072b90'))
      pen.restore()
      disc(0, 0, 1, 1, null, vertical(-1, 1, '#ffeeffb0', '#dcc4ff30', '#7956fa55'), 0.033)
      if (ring) rings(true)
    })
  }
  function hdSky(menu, scale, level, light) {
    const rand = seeded(901)
    return hdSprite(W, H, scale, () => {
      pen.fillStyle = menu
        ? vertical(0, H, '#070d2f', '#16124a', '#342178', '#9e4ac8')
        : vertical(0, H, '#070d24', '#101635', '#19133d')
      pen.fillRect(0, 0, W, H)
      function cloud(x, y, r, color) {
        disc(x, y, r, r, radial(x, y, r, color, color.slice(0, 7) + '00'))
      }
      if (menu) {
        for (let i = 0; i < 90; i++) {
          const x = rand() * W,
            y = 0.68 * H - (x / W) * H * 0.56 + rand() * H * 0.4 - H * 0.19
          cloud(x, y, rand() * 64 + 19, i % 2 ? '#7b29f82b' : '#2267f526')
        }
        cloud(C, H, 170, '#ff6fd8b0')
      } else {
        cloud(0, H * 0.5, 170, '#36278a42')
        cloud(W, H * 0.66, 190, '#132f654f')
      }
      for (let i = 0; i < (W * H) / (menu ? 97 : 245); i++) {
        const x = rand() * W,
          y = rand() * H,
          r = rand() ** 5
        const color = ['#82cfff', '#c8aeff', '#fff2ff'][i % 3]
        pen.globalAlpha = menu ? 0.23 + rand() * 0.65 : 0.1 + rand() * 0.23
        if (menu && r > 0.92) cloud(x, y, 3, color + '6f')
        disc(x, y, 0.13 + r * 0.4, 0.13 + r * 0.4, color)
        if (menu && i % 48 === 0) lightStar(x, y, 1 + rand() * 1.7)
      }
      pen.globalAlpha = 1
      if (!menu) {
        if (level) light(level, W, H)
        return
      }
      const s = clamp((W - 170) / 280, 0.41, 1.25)
      hdPlanet(W * (W > 375 ? 0.126 : 0.066), H * (W > 335 ? 0.44 : 0.21), 29 * s, true)
      hdPlanet(
        W * (W > 457 ? 0.865 : W < 335 ? 0.71 : 0.78),
        W > 457 ? H * 0.21 : W < 335 ? max(47, H * 0.13) : H * 0.096,
        16 * max(0.58, s),
        false
      )
      // A soft violet bank of clouds along the horizon.
      for (let k = 0; k < 5; k++) {
        const colors = [
          ['#ffb8ed', '#ab57ec', '#6527b8'],
          ['#dc95ff', '#7541e0', '#46248e'],
          ['#a37dff', '#5435bf', '#272076'],
          ['#7655ec', '#362ba7', '#1b1458'],
          ['#443bc2', '#211475', '#100f42']
        ][k]
        for (let x = -28; x < W + 45;) {
          const r = 13 + rand() * 23
          const rise = abs(x / C - 1) ** 1.68 * min(88, H * 0.36)
          const y = H + 18 + k * 14 - rise + rand() * 15
          disc(x, y, r, r, radial(x + r * 0.16, y + r * 0.24, r * 1.27, colors[2], colors[1], colors[0]))
          x += r * 0.83
        }
      }
    })
  }
  function hdBackground(t, home) {
    pen.drawImage(home ? homeSky : spaceSky, 0, 0, W, H)
    for (const a of stars) {
      if (!a.r || (home && a.y > H * 0.8)) continue
      if (home) {
        pen.globalAlpha = 0.55 + 0.4 * sin(t * 1.65 + a.t)
        lightStar(a.x, a.y, a.r * 1.35)
      } else {
        const pulse = (0.5 + 0.5 * sin(t * (0.9 + a.s) + a.t)) ** 3
        pen.globalAlpha = 0.12 + 0.45 * pulse
        glow(a.x, a.y, 2 + a.r + pulse, a.c, 0.44)
        disc(a.x, a.y, 0.55, 0.55, '#d6eaff')
      }
    }
    pen.globalAlpha = 1
    if (!home) distantComet(t)
  }
  function hdCrown(e, time) {
    place(e.x, e.y - 42, 1, sin(time * 3) * 0.08, () => {
      vector(
        'M-15 -4 L-7 0 0 -7 7 0 15 -4 11 7 H-11Z',
        vertical(-6, 7, '#fff797', '#ffd016', '#ff8613'),
        '#6a320c',
        1
      )
      pill(-11, 4, 22, 2.8, 1, gold)
      disc(0, 0, 2.2, 2.8, '#ff314d', '#fffcb0', 0.7)
      for (const i of [-1, 0, 1]) disc(i * 15, i ? -4 : -7, 1.5, 1.5, gold)
    })
  }

  function resize(w, h, density, hd) {
    W = w
    H = h
    C = Math.floor(W / 2)
    modern = hd
    const scale = hd ? Math.max(1, Math.min(density, Math.sqrt(16777216 / (W * H)))) : 1
    board.width = round(W * scale)
    board.height = round(H * scale)
    board.style.imageRendering = modern ? 'auto' : 'pixelated'
    ctx.setTransform(board.width / W, 0, 0, board.height / H, 0, 0)
    ctx.imageSmoothingEnabled = modern
    // The sprites are already rasterized at display density. Use the canvas
    // bilinear filter for moving layers, including screen-size glows.
    if (modern) prepareIllustrations(scale)
    ctx.lineCap = ctx.lineJoin = 'round'
    prepareSky()
  }
  prepareIllustrations()
  const previews = [illustrations.get(duck).toDataURL(), duck.toDataURL()]
  return {
    ctx,
    resize,
    previews,
    get modern() {
      return modern
    },
    duck,
    buddy,
    scout,
    egg,
    heart,
    ship,
    trophy,
    pad,
    stamp,
    box,
    line,
    disc,
    pill,
    vector,
    glow,
    shape,
    place,
    label,
    labelWidth,
    drawShip,
    background,
    marquee,
    hdCrown,
    lightStar
  }
}
