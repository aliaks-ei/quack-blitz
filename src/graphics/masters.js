import { galaxies, skins, trails } from '../engine/content'
// Scalable masters shared by the arena, gallery recordings, Hangar and HUD.
const seq = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join(''),
  mirror = (body) => body + '<g transform="scale(-1 1)">' + body + '</g>',
  grad = (id, colors, radial = false) => {
    const tag = radial ? 'radialGradient' : 'linearGradient'
    return (
      '<' +
      tag +
      ' id="' +
      id +
      '" ' +
      (radial ? 'cx=".35" cy=".27" r=".75"' : 'x2="0" y2="1"') +
      '>' +
      colors
        .split(' ')
        .map((c, i, a) => '<stop offset="' + i / (a.length - 1) + '" stop-color="#' + c + '"/>')
        .join('') +
      '</' +
      tag +
      '>'
    )
  }
const ink = '#100e36',
  snow = '#fff',
  gold = '#ffdf4a',
  pink = '#ff5a9c',
  ice = '#69efff',
  mint = '#65ffd2',
  pr = '#b08aff',
  red = '#ff7256'
function p(d, fill = 'none', s = ink, w = 3) {
  return `<path d="${d}" fill="${fill}" stroke="${s}" stroke-width="${w}"/>`
}
function o(x, y, r, c, s = 'none', w = 2, ry = r) {
  return `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${ry}" fill="${c}" stroke="${s}" stroke-width="${w}"/>`
}
function g(x, y, k, body, a = 0, opacity = 1) {
  return `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})" opacity="${opacity}">${body}</g>`
}
const url = (id) => 'url(#' + id + ')',
  u = (id, x = 0, y = 0, k = 1, a = 0, opacity = 1) => g(x, y, k, '<use href="#' + id + '"/>', a, opacity),
  def = (id, body) => '<g id="' + id + '">' + body + '</g>'
const twinkle = (x, y, k, c) => g(x, y, k, p('M0 -10 Q1 -1 8 0 Q1 1 0 10 Q-1 1 -8 0 Q-1 -1 0 -10', c, 'none'))
const diamond = (x, y, k, c) =>
  g(x, y, k, p('M0 -14 L10 0 0 14 -10 0Z', c, ink, 2) + p('M0 -11 L5 0 -5 0Z', '#ffffffaa', 'none'))
const plum = url('plum'),
  metal = url('metal'),
  honey = url('gold'),
  duck = url('duck'),
  glass = url('glass'),
  ruby = url('ruby')
function face(i) {
  const base = i === 9 ? url('dark') : i === 7 ? url('coral') : i === 8 ? url('polar') : duck
  return (
    p(
      'M-54 9Q-57 -25 -29 -40L-41 -52Q-27 -53 -15 -45L-21 -59Q-4 -57 5 -46C48 -45 63 -7 53 24Q45 50 0 50Q-58 52 -54 9',
      base
    ) +
    mirror(
      o(23, 1, 13, ink, 'none', 1, 17) +
        o(19, -4, 4.7, snow) +
        o(27, 8, 2.4, i === 9 ? pink : snow) +
        p('M7 -6 Q24 -14 42 -26 Q37 -7 13 0Z', i === 9 ? pink : ink, ink, 1.8) +
        o(38, 18, 8, '#ff61646b', 'none', 1, 4)
    ) +
    p('M-27 21Q-5 63 27 21Z', '#7e193f', ink, 2.3) +
    p('M-14 32Q-1 24 11 31Q0 41 -14 32', '#ff7488', 'none') +
    p(
      'M-31 19C-30 14 -19 20 -10 10Q0 2 10 10C18 18 29 13 32 19Q28 29 3 26Q-28 30 -31 19',
      url('beak'),
      '#7d3129',
      2.2
    ) +
    o(6, 14, 1.6, '#a14825') +
    o(-6, 14, 1.6, '#a14825') +
    p('M-19 20L-9 16', 'none', '#fff6a1', 2)
  )
}
function crown(final = false) {
  return g(
    0,
    -48,
    final ? 1.38 : 1,
    p('M-33 6L-43 -28 -20 -15 0 -38 20 -15 43 -28 33 6Q0 -1 -33 6', honey) +
      p('M-31 0Q0 -6 31 0', 'none', '#b25820', 4) +
      diamond(0, -14, 0.95, ruby) +
      mirror(o(42, -28, 5, honey, ink) + o(23, -9, 2, snow)) +
      o(0, -39, 5, honey, ink)
  )
}
const dome =
  o(0, 0, 66, glass, ink, 4) +
  o(0, 0, 62, 'none', '#a0fdff', 2) +
  p('M-52 -24Q-43 -42 -26 -51', 'none', snow, 5) +
  o(-17, -55, 3, snow)
function saucer(c) {
  return (
    o(0, 55, 78, plum, ink, 4, 25) +
    o(0, 74, 35, c, ink, 3, 7) +
    o(0, 74, 23, snow, 'none', 2, 3) +
    p('M-89 38Q0 76 89 38Q95 52 63 63Q0 84 -63 63Q-95 53 -89 38', metal) +
    seq(
      7,
      (i) =>
        o((i - 3) * 25, 61 - (i - 3) ** 2 * 1.6, 8, c, ink, 2.5, 4.8) +
        o((i - 3) * 25, 60 - (i - 3) ** 2 * 1.6, 4, snow, 'none', 1, 2)
    )
  )
}
function pod(c) {
  return (
    o(0, 0, 27, plum, ink, 3) +
    o(0, 0, 20, metal, ink, 2) +
    o(0, 0, 15, c, ink, 2) +
    o(0, 0, 9, snow) +
    twinkle(-6, -6, 0.7, snow)
  )
}
function lord(i) {
  const f = face(i)
  switch (i) {
    case 0:
      return (
        mirror(
          p('M22 16Q121 -15 158 -60L143 17 166 32 91 73 38 55', ruby) +
            p('M54 23Q126 8 153 -39L136 23 153 30 80 61', 'none', honey, 6) +
            g(113, 28, 0.8, pod(gold))
        ) +
        dome +
        f +
        crown() +
        saucer(pink)
      )
    case 1:
      return (
        mirror(
          p('M40 11L87 -47 119 -45 116 -3 156 3 167 49 146 66 64 54Z', metal) +
            p('M117 0L83 9 78 35 103 36Z', plum) +
            g(136, 31, 1.05, pod(red)) +
            p('M91 -30L109 -26M88 -20L106 -16', 'none', ink, 5)
        ) +
        dome +
        f +
        p('M-58 -13L-44 -20 0 -9 44 -20 58 -13 48 13 0 8 -48 13Z', plum) +
        p('M-43 -6L0 0 43 -6', 'none', red, 6) +
        saucer(red)
      )
    case 2:
      return (
        mirror(
          p(
            'M47 22Q77 -88 114 -75Q131 -62 115 -30Q172 -61 144 -8Q187 -12 143 24Q142 67 51 60',
            url('polar')
          ) + p('M79 12L109 -48M83 29L135 -6', 'none', '#95a3e6', 4)
        ) +
        dome +
        f +
        mirror(p('M0 -49Q59 -100 44 -39Q39 -22 0 -49', ruby)) +
        o(0, -50, 12, ruby, ink) +
        saucer(mint) +
        mirror(
          g(
            109,
            44,
            0.69,
            o(0, 0, 40, honey, ink, 4, 44) +
              g(0, -4, 0.64, face(0)) +
              p('M-40 5L-19 15 -6 4 9 14 25 6 40 11Q32 47 0 46Q-39 44 -40 5', url('polar'))
          )
        )
      )
    case 3:
      return (
        mirror(
          p('M56 -29L139 -64 159 51 79 73Z', plum) +
            g(116, -24, 0.72, pod(ice)) +
            g(123, 29, 1.1, pod(pink)) +
            p('M62 -10Q59 -83 -1 -78', 'none', ink, 12) +
            o(61, -3, 15, metal, ink, 3, 27)
        ) +
        f +
        mirror(p('M0 -9L48 -16 42 10 15 13Z', plum) + p('M15 5L26 -7M27 5L38 -7', 'none', ice, 4)) +
        saucer(pink)
      )
    case 4:
      return (
        mirror(p('M33 8L81 -52 112 -76 105 -14 147 -27 137 15 92 66Z', glass) + diamond(107, 16, 2.2, ice)) +
        o(0, 3, 71, plum, ink, 4, 83) +
        f +
        p('M-70 -12Q-59 -91 0 -90Q60 -90 70 -12L36 -24 12 -13 -14 -31 -39 -16Z', url('polar')) +
        p('M-70 11L-42 30 -26 18 -1 39 28 20 48 29 70 11Q62 89 0 88Q-62 89 -70 11', url('polar')) +
        diamond(0, 59, 1.25, ice)
      )
    case 5:
      return (
        o(0, 0, 89, ruby, ink, 5) +
        seq(16, (j) => g(0, 0, 1, p('M-21 -79L6 -112 16 -79 0 -63Z', honey), 22.5 * j)) +
        o(0, 0, 78, plum, ink, 3) +
        o(0, 0, 68, 'none', gold, 5) +
        f +
        mirror(g(128, 0, 0.91, pod(gold))) +
        diamond(0, -62, 1.2, ruby)
      )
    case 6:
      return (
        mirror(
          p('M62 -25Q80 -87 180 -83Q112 -34 147 47L91 79 44 31Z', metal) +
            p('M94 42Q85 -10 140 -67L94 -45 75 4Z', plum) +
            g(140, 32, 1, pod(ice)) +
            p('M113 31L93 80 140 56', metal)
        ) +
        o(0, 0, 68, plum, ink, 4) +
        f +
        p('M-61 -19L-29 -12 0 -17 29 -12 61 -19Q55 -74 0 -74Q-56 -74 -61 -19', metal) +
        diamond(0, -43, 1.2, ice) +
        saucer(ice)
      )
    case 7:
      return (
        mirror(
          seq(3, (j) =>
            g(
              12,
              6 + j * 14,
              1,
              p('M21 0Q86 68 119 27Q155 -9 167 28Q144 11 130 48Q94 100 19 43', url('coral')) +
                o(102, 51, 5, '#ffddac') +
                o(84, 58, 4, '#ffddac'),
              -42 + 28 * j
            )
          )
        ) +
        o(0, -9, 69, ruby, ink, 3, 76) +
        f +
        mirror(p('M12 -49L31 -101 41 -63 75 -80 53 -39Z', honey)) +
        diamond(0, -49, 1.4, mint) +
        g(0, 62, 0.7, pod(mint))
      )
    case 8:
      return (
        mirror(
          p(
            'M30 -8C72 -78 108 -33 164 -96Q176 -49 131 -20L167 -30Q154 14 102 26L149 26Q115 80 43 47',
            url('aqua')
          ) +
            p('M57 25L133 -43M71 32L120 7', 'none', snow, 4) +
            diamond(103, 14, 1.45, mint)
        ) +
        dome +
        f +
        mirror(p('M16 -40L44 -87 43 -54 90 -83 55 -29', url('polar'))) +
        saucer(mint)
      )
    case 9:
      return (
        o(0, 0, 99, '#1c103c', gold, 3) +
        o(0, 0, 91, 'none', pink, 1) +
        seq(20, (j) => g(0, 0, 1, diamond(0, -95, 0.46, gold), j * 18)) +
        mirror(
          p(
            'M38 -21Q90 -12 121 -52L206 -90 190 -31 160 -10 200 -23 184 18 142 30 182 34 161 63 86 82 44 38Z',
            plum,
            ink,
            5
          ) +
            p('M75 5L132 -36 196 -79 185 -43 135 -10 100 36Z', metal) +
            p('M136 -23L183 -57M148 12L182 -7M137 48L164 43', 'none', gold, 5) +
            p('M67 -29L104 -76 133 -83 120 -49 95 -12Z', honey) +
            p('M62 -10L121 -33 151 13 128 63 70 92 89 46Z', plum) +
            g(113, 20, 1.12, pod(pink)) +
            diamond(113, 20, 0.96, ruby) +
            p('M97 60L113 78 133 51 127 79 92 96Z', honey)
        ) +
        o(0, 0, 76, plum, ink, 4) +
        o(0, 0, 68, url('dark'), gold, 4) +
        g(0, -1, 1.13, f) +
        mirror(
          p('M52 -3L47 -38 66 -55 88 -110 90 -50 77 14 53 34Z', honey) + p('M68 -40L80 -65 70 -10Z', ruby)
        ) +
        crown(true) +
        p('M-94 30L-65 42 0 55 65 42 94 30 75 74 0 105 -75 74Z', plum) +
        mirror(p('M15 70L71 53 59 65 18 82Z', honey)) +
        g(0, 73, 1.1, pod(pink)) +
        diamond(0, 73, 1.1, ruby) +
        twinkle(50, -77, 1.1, snow) +
        twinkle(-141, -30, 0.94, snow)
      )
  }
}
function heartArt() {
  const outline = 'M0 26 C-6 21 -28 6 -28 -8 C-28 -24 -10 -30 0 -17 C10 -30 28 -24 28 -8 C28 6 6 21 0 26Z'
  return (
    grad('heartFill', 'ff9eac ff486e ef194a ac0e51', true) +
    def('heartEmpty', p(outline, '#251d52', '#9892ca', 2.4)) +
    def(
      'life',
      p(outline, url('heartFill'), '#380f43', 3.3) +
        g(0, -0.8, 0.91, p(outline, 'none', '#ffb3af', 1.8)) +
        p('M-20 -7C-20 -14 -15 -17 -11 -16', 'none', '#fff9ec', 4.5) +
        o(-20, -1, 1.8, '#fff9ec') +
        p('M20 -6Q18 4 2 17', 'none', '#ff6881', 2.7) +
        o(15, -13, 3, '#ffb9cf')
    )
  )
}
const gunColors = [gold, red, pr, mint, ice]
function gunIcon(i) {
  const c = gunColors[i]
  return (
    p('M0 -28L24 -14V14L0 28 -24 14V-14Z', plum, ink, 2.4) +
    p('M0 -24L20 -12V12L0 24 -20 12V-12Z', 'none', c, 1.8) +
    [
      mirror(p('M6 9L13 -5', 'none', c, 4)) + p('M0 7V-11', 'none', c, 4),
      p('M-10 11L10 -11', 'none', c, 6) + p('M-10 11L10 -11', 'none', snow, 2) + twinkle(9, -10, 0.68, snow),
      p('M4 -16L-11 3H-2L-6 16 11 -5H2Z', c, 'none'),
      o(0, 0, 9, 'none', c, 2.4) +
        mirror(p('M7 0H14', 'none', c, 2.4)) +
        p('M0 -14V-7M0 7V14', 'none', c, 2.4) +
        o(0, 0, 3, snow),
      p('M-8 12L11 1 -8 -11M0 -12L-9 -12 -6 -4', 'none', c, 3.8) + o(11, 1, 3, snow)
    ][i]
  )
}
function craft(i) {
  const paint = url('paint')
  const c = [red, ice, mint, gold][i],
    wings = [
      p('M5 -14L24 6 31 -4 37 26 12 16Z', paint) + p('M15 2L29 13 30 19 15 12Z', metal),
      p('M5 -9Q55 -35 40 16L20 30 12 18 25 3 11 3Z', paint) +
        o(33, 6, 6, ice, ink) +
        p('M25 21L36 12', 'none', snow, 3),
      p('M5 2L18 -17 42 -29Q25 -6 29 17L13 28Z', paint) + p('M12 9L24 -5 21 8 15 15Z', plum),
      p('M8 -15L27 -30 24 -7 43 -15 34 11 17 29 9 12Z', paint) + p('M13 1L23 -14 21 -3 34 -7 20 15Z', plum)
    ][i]
  return (
    mirror(wings + o(14, 20, 7, plum, ink, 2, 6) + o(14, 22, 4, c)) +
    p(
      i === 1
        ? 'M0 -32Q-22 -18 -14 15L0 25 14 15Q22 -18 0 -32'
        : 'M0 -40Q-15 -13 -13 16L0 23 13 16Q15 -13 0 -40',
      metal
    ) +
    p('M0 -30Q-18 -1 0 16Q18 -1 0 -30', paint, 'none') +
    p('M0 -23Q-18 2 0 10Q18 2 0 -23', glass, ink, 2) +
    o(-2, -7, 2, snow) +
    diamond(0, 15, 0.45, c)
  )
}
function rock() {
  return (
    p('M-82 -30L-38 -78 27 -92 83 -52 98 18 59 76 -16 94 -79 55 -99 12Z', metal, ink, 4) +
    p('M-99 12L-33 44 22 38 83 -52 98 18 59 76 -16 94 -79 55Z', plum) +
    p('M-36 -76L-5 -43 32 -58 27 -91M-81 -29L-20 -20 -32 43M-12 89L22 38 57 74', 'none', '#342b65', 3) +
    p('M46 -72L35 -35 55 -15 22 12 19 46M30 6L-14 -7', 'none', red, 5) +
    p('M46 -72L35 -35 55 -15 22 12 19 46', 'none', gold, 2) +
    seq(13, (i) =>
      g(
        Math.sin(i * 2.35) * (42 + i * 2),
        Math.cos(i * 2.35) * (52 + i),
        0.42 + (i % 3) * 0.28,
        o(0, 0, 14, '#302650', '#a699d9', 2, 10) + o(2, 3, 9, '#514877', 'none', 1, 5),
        i * 37
      )
    )
  )
}
const defs =
  grad('metal', 'ffffff cde3ff 7e88c9 554985') +
  grad('plum', '765acf 362772 17123f') +
  grad('ruby', 'ffb678 ff4463 9f1253') +
  grad('duck', 'ffffa1 ffdd33 ff8910', 1) +
  grad('beak', 'ffed8a ff9631 ff6920') +
  grad('gold', 'ffffae ffc623 ef7221') +
  grad('glass', '99feff 36bdff 1854b8', 1) +
  grad('polar', 'ffffff b6f3ff 5798fc') +
  grad('coral', 'ffc9bd ff6478 d71d72', 1) +
  grad('aqua', 'cdfff2 47ffd3 3670f2') +
  grad('dark', 'b498e4 6752b5 322770', 1)
function svg(body, span, extra = '') {
  const r = span / 2
  return (
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="' +
        span +
        '" height="' +
        span +
        '" viewBox="' +
        [-r, -r, span, span].join(' ') +
        '" stroke-linecap="round" stroke-linejoin="round"><defs>' +
        defs +
        extra +
        '</defs>' +
        body +
        '</svg>'
    )
  )
}
export const hearts = [svg(u('heartEmpty'), 64, heartArt()), svg(u('life'), 64, heartArt())]
const liveries = new Map()
const shades = ['ab1249', '1279ba', 'dd620e', '6934cc']
export function shipImage(ship, skin, trail) {
  const key = ship + '-' + skin + '-' + trail
  if (!liveries.has(key)) {
    const finish = grad(
      'paint',
      'ffffff ' + skins[skin].slice(1) + ' ' + skins[skin].slice(1) + ' ' + shades[skin]
    )
    const jets =
      trail === undefined
        ? ''
        : mirror(
            p('M7 21 Q6 36 14 60 Q22 36 21 21Z', trails[trail], 'none') +
              p('M11 22L14 44 17 22Z', snow, 'none')
          )
    const body = jets + craft(ship)
    liveries.set(
      key,
      svg(trail === undefined ? body : g(0, -10, 1, body), trail === undefined ? 94 : 104, finish)
    )
  }
  return liveries.get(key)
}
export const badges = Array.from({ length: 5 }, (_, i) => svg(gunIcon(i), 64))
// SVGs stay vector until rasterized at the current foreground scale.
export function fleet(ctx, invalidate) {
  const cache = new Map()
  let active = -1
  function raster(asset) {
    if (asset.canvas?.width >= asset.size) return
    const tile = document.createElement('canvas')
    tile.width = tile.height = asset.size
    const brush = tile.getContext('2d')
    brush.imageSmoothingQuality = 'high'
    brush.drawImage(asset.image, 0, 0, tile.width, tile.height)
    asset.canvas = tile
  }
  function prepare(key, url, width, native = false) {
    const scale = ctx.getTransform()
    const pixels = width * Math.hypot(scale.a, scale.b)
    const size = native ? Math.round(pixels) : Math.ceil((pixels * 1.2) / 32) * 32
    let asset = cache.get(key)
    if (!asset) {
      const image = new Image()
      asset = { image, size }
      cache.set(key, asset)
      image.onload = () => {
        if (cache.get(key) !== asset) return
        raster(asset)
        invalidate?.()
      }
      image.src = url()
    } else if (asset.size < size || (native && asset.size !== size)) {
      if (native) asset.canvas = undefined
      asset.size = size
      if (asset.image.naturalWidth) raster(asset)
    }
    return asset.canvas
  }
  function paint(tile, x, y, width, angle = 0) {
    if (!tile) return false
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.drawImage(tile, -width / 2, -width / 2, width, width)
    ctx.restore()
    return true
  }
  // The warning grows every frame. Reserve its peak size or the full
  // encounter size once so the animation never reallocates a texture.
  function prepareBoss(i, width) {
    if (active !== i) {
      cache.delete('boss' + active)
      active = i
    }
    if (i === 9) {
      // Composite the largest hull and its glow directly at display size.
      // The playfield can then copy it without resampling millions of pixels.
      return prepare(
        'boss9',
        () => {
          const color = galaxies[i][1]
          const gradient = `<radialGradient id="halo"><stop stop-color="${color}" stop-opacity=".5"/><stop offset=".4" stop-color="${color}" stop-opacity=".224"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`
          return svg(
            '<circle r="196" fill="url(#halo)"/><g transform="scale(1 .74)">' + lord(i) + '</g>',
            450,
            gradient
          )
        },
        width,
        true
      )
    }
    return prepare('boss' + i, () => svg(lord(i), 450), Math.max(172, width))
  }
  return {
    prepareBoss,
    boss(i, x, y, width) {
      const tile = cache.get('boss' + i)?.canvas
      if (tile && i === 9) {
        const { a, b, c, d, e, f } = ctx.getTransform()
        // A hit can rotate the hull. The native-size shortcut drops rotation.
        if (!b && !c && Math.round(width * a) === tile.width) {
          ctx.save()
          ctx.resetTransform()
          ctx.drawImage(tile, Math.round(a * x + e - tile.width / 2), Math.round(d * y + f - tile.height / 2))
          ctx.restore()
          return true
        }
      }
      return paint(tile, x, y, width)
    },
    ship(i, skin, x, y, width, angle) {
      return paint(
        prepare('ship' + i + '-' + skin, () => shipImage(i, skin), width),
        x,
        y,
        width,
        angle
      )
    },
    stone(x, y, width, angle) {
      return paint(
        prepare('stone', () => svg(rock(), 212), width),
        x,
        y,
        width,
        angle
      )
    }
  }
}
