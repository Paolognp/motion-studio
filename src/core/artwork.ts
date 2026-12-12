/** Original, deterministic drawings for editable demo backgrounds. No network or bundled stock assets. */
export type Scene = 'eclipse' | 'aurora' | 'dune' | 'spectrum' | 'echo' | 'prism' | 'sea'
type Ctx = CanvasRenderingContext2D
function source(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

const tau = 2 * Math.PI
function stops(gradient: CanvasGradient, colors: string[]) {
  colors.forEach((v, i) => gradient.addColorStop(i / (colors.length - 1), v))
  return gradient
}
function disc(c: Ctx, x: number, y: number, r: number, fill: string | CanvasGradient) {
  c.beginPath()
  c.arc(x, y, r, 0, tau)
  c.fillStyle = fill
  c.fill()
}
function glow(c: Ctx, x: number, y: number, r: number, colors: string[]) {
  disc(c, x, y, r, stops(c.createRadialGradient(x, y, 0, x, y, r), colors))
}
function ridge(
  c: Ctx,
  w: number,
  h: number,
  y: number,
  jagged: number,
  seed: number,
  top: string,
  bottom: string,
) {
  const rand = source(seed)
  const path = new Path2D()
  path.moveTo(0, h)
  // Fractional edge noise. More detail is added near the camera.
  const table = Array.from({ length: 8192 }, () => rand() - 0.5)
  const noise = (n: number) => {
    const k = Math.floor(n)
    return table[k % 8192] * (1 - n + k) + table[(k + 1) % 8192] * (n - k)
  }
  for (let x = 0; x <= w; x++) {
    const t = (x / h) * 1.5
    let z = y + h * 0.065 * Math.sin(t * 3 + seed)
    for (let level = 1; level < 12; level++) {
      z += noise(t * 2 ** level) * h * jagged * 0.57 ** level
    }
    path.lineTo(x, z)
  }
  path.lineTo(w, h)
  path.closePath()
  c.fillStyle = stops(c.createLinearGradient(0, y - h * 0.15, 0, y + 0.13 * h), [top, bottom])
  c.fill(path)
}

function sky(c: Ctx, w: number, h: number, scene: Scene, variant: number, hero: boolean) {
  const ice = scene === 'aurora'
  const desert = scene === 'dune'
  const sea = scene === 'sea'
  const rand = source(137 + variant)
  const cx = w * (hero ? 0.696 : variant % 2 ? 0.39 : 0.57)
  const cy = h * (hero ? 0.408 : 0.375)
  const r = Math.min(w, h) * (hero ? 0.27 : 0.215)
  const colors = ice
    ? ['#010b22', '#055486', '#16c6cb', '#dbfdef']
    : desert
      ? ['#7f301e', '#ec5d28', '#fdb955', '#f9eabc']
      : sea
        ? ['#12233f', '#424a89', '#f899a3', '#ffedbb']
        : ['#060615', '#201838', '#8b3350', '#fc9867']
  c.fillStyle = stops(c.createLinearGradient(0, 0, 0, h * 0.72), colors)
  c.fillRect(0, 0, w, h)
  for (let i = 0; i < 760; i++) {
    disc(
      c,
      rand() * w,
      rand() * h * 0.58,
      ((rand() ** 6 * 1.5 + 0.22) * h) / 610,
      'rgba(246,235,255,' + rand() * 0.75 + ')',
    )
  }
  c.globalCompositeOperation = 'screen'
  glow(
    c,
    cx,
    cy,
    r * 3.4,
    ice
      ? ['#b9f3ff', '#47dfcb6d', '#176eff16', '#00000000']
      : ['#ffe7ce', '#f989618f', '#b0353518', '#00000000'],
  )
  for (let i = 0; i < 1200; i++) {
    const y = (rand() - 0.5) * h * 0.96
    const x = Math.sin((y / h) * 7) * 0.15 * w + rand() ** 2 * w * 0.7
    c.fillStyle = 'rgba(255,192,122,' + rand() * 0.045 + ')'
    c.fillRect(cx - x, cy + y, rand() * w * 0.21, 0.2 + rand() * h * 0.004)
  }
  c.globalCompositeOperation = 'source-over'
  if (scene === 'eclipse') {
    glow(c, cx, cy, r * 1.12, ['#ffd094', '#ff8751', '#ff611c', '#ffdf9c', '#ea281300'])
    // A narrow atmospheric rim over a broad, cool penumbra.
    const rim = c.createRadialGradient(cx, cy, 0, cx, cy, r)
    rim.addColorStop(0, '#0a0718')
    rim.addColorStop(0.945, '#120d23')
    rim.addColorStop(0.975, '#361735')
    rim.addColorStop(0.994, '#fb9477')
    rim.addColorStop(1, '#fff9bc')
    disc(c, cx, cy, r, rim)
    const fx = cx - r * 0.89,
      fy = cy + r * 0.46
    c.globalCompositeOperation = 'screen'
    glow(c, fx, fy, r * 1.5, ['#fff3d6', '#fd84389b', '#ff792122', '#ff570000'])
    glow(c, fx, fy, r * 0.34, ['#fff5c6', '#ff7638a6', '#ff471c00'])
    c.save()
    c.translate(fx, fy)
    c.scale(1, 0.014)
    glow(c, 0, 0, r * 2.9, ['#ffdb97', '#ff552755', '#ff663300'])
    c.restore()
    c.globalCompositeOperation = 'source-over'
  } else {
    disc(
      c,
      cx,
      cy,
      r,
      stops(c.createLinearGradient(cx, cy - r, cx, cy + r), ['#fff9ee', ice ? '#a7ffff' : '#ffdc9c']),
    )
    if (!desert) {
      c.strokeStyle = '#ffffff6a'
      c.lineWidth = w * 0.00075
      c.beginPath()
      c.arc(cx, cy, r * 1.16, 0, tau)
      c.stroke()
    }
  }
  const palette = ice
    ? ['#2ca6b4', '#186a87', '#144264', '#092648', '#081629', '#050917']
    : desert
      ? ['#f7b85b', '#ed7024', '#b73d1c', '#6b1e18', '#321523', '#110d14']
      : sea
        ? ['#d96679', '#99426b', '#6e365a', '#2c1e46', '#191633', '#080827']
        : ['#da624f', '#9f3d43', '#67253f', '#321536', '#190d21', '#080713']
  for (let j = 0; j < 7; j++) {
    ridge(
      c,
      w,
      h,
      h * (0.565 + j * 0.055),
      desert ? 0.062 : 0.27,
      145 + 11 * j + variant * 35,
      palette[Math.min(j, 5)],
      palette[Math.min(5, 1 + j)],
    )
  }
  if (sea) {
    c.fillStyle = stops(c.createLinearGradient(0, h * 0.64, 0, h), ['#ffbca7', '#914d77', '#1d1833'])
    c.fillRect(0, h * 0.64, w, h * 0.36)
    for (let line = 0; line < 1000; line++) {
      c.fillStyle = rand() < 0.5 ? '#400d3966' : '#ffc1a466'
      c.fillRect(rand() * w, h * (0.64 + 0.36 * rand()), rand() * w * 0.12, h * 0.0014)
    }
  }
  const shade = c.createLinearGradient(0, 0, 0, h)
  shade.addColorStop(0.45, '#09061800')
  shade.addColorStop(0.86, '#09061898')
  shade.addColorStop(1, '#090618c2')
  c.fillStyle = shade
  c.fillRect(0, 0, w, h)
}

function ribbons(c: Ctx, w: number, h: number, scene: Scene, seed: number) {
  const rand = source(seed)
  const echo = scene === 'echo',
    prism = scene === 'prism'
  const colors = prism
    ? ['#0d1319', '#305341', '#99ff8c', '#e2ff83']
    : echo
      ? ['#1d0c0a', '#a43314', '#fe482a', '#ffc183']
      : ['#0d0731', '#2b1fa1', '#7759ff', '#ff8dca']
  c.fillStyle = colors[0]
  c.fillRect(0, 0, w, h)
  glow(c, w * 0.8, h * 0.08, w * 0.62, [colors[1], colors[1] + '00'])
  glow(c, w * 0.1, h * 0.74, w * 0.34, [colors[2] + 'aa', colors[1] + '00'])
  const z = Math.max(0.55, w / h)
  const phase = rand() * 2
  c.save()
  c.translate(w * 0.5, h * 0.38)
  c.scale(h, h)
  if (prism) {
    c.translate(0, -0.066)
    c.scale(0.76, 0.76)
    for (let j = 0; j < 23; j++) {
      c.save()
      c.rotate(j * 0.135 + phase)
      c.fillStyle = stops(c.createLinearGradient(-0.3, 0, 0.3, 0), [colors[1], colors[2], colors[3]])
      c.fillRect(-0.29, 0.06, 0.58, 0.078)
      c.strokeStyle = colors[0]
      c.lineWidth = 0.001
      c.strokeRect(-0.29, 0.06, 0.58, 0.078)
      c.restore()
    }
  } else {
    c.lineWidth = 0.0024
    for (let j = 0; j < 134; j++) {
      c.beginPath()
      const t = j / 133
      const a = t * tau
      for (let k = 0; k <= 340; k++) {
        const u = k / 340
        const angle = tau * u
        const rad =
          0.235 + 0.08 * Math.sin(angle * 4 + phase) * Math.cos(1.3 * t) + 0.051 * Math.cos(angle * 3 + a)
        const x = echo ? rad * Math.cos(angle) + 0.012 * Math.cos(a * 3) : (u - 0.5) * z
        const y = echo
          ? rad * Math.sin(angle) + 0.075 * Math.sin(a)
          : 0.234 * Math.sin(angle * 1.15 + t * 2.05 + phase) +
            0.115 * Math.sin(angle * 2.48 - t * 3.6 + phase)
        c.lineTo(x, y)
      }
      c.strokeStyle = stops(c.createLinearGradient(-0.27, -0.18, 0.28, 0.24), [
        colors[1],
        colors[2],
        colors[3],
        colors[2],
        colors[1],
      ])
      c.globalAlpha = 0.38 + 0.55 * t
      c.stroke()
    }
  }
  c.restore()
}

export function artwork(scene: Scene, w: number, h: number, variant = 0, hero = false) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const c = canvas.getContext('2d', { willReadFrequently: true })!
  if (['spectrum', 'echo', 'prism'].includes(scene)) ribbons(c, w, h, scene, variant + 9)
  else sky(c, w, h, scene, variant, hero)
  // Subtle grain suppresses banding after JPEG compression.
  const pixels = c.getImageData(0, 0, w, h)
  const rand = source(44)
  for (let i = 0; i < pixels.data.length; i += 4) {
    const v = (rand() - 0.5) * 10
    for (let j = 0; j < 3; j++) pixels.data[i + j] += v
  }
  c.putImageData(pixels, 0, 0)
  return canvas
}
