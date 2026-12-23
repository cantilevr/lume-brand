// The picture. frame(ctx, format, beat) draws any moment on its own, from nothing but the beat.
import { cue, END } from './timeline.mjs'

const C = { yellow: '#FFC52E', black: '#1C1A14', pale: '#FFF1C4', tomato: '#D93A1E', white: '#FFFFFF', grey: '#625D4E', line: '#E9E4D6' }
export const formats = {
  landscape: { W: 1920, H: 1080, m: 120, text: [120, 170, 700, 740], art: [880, 50, 980, 980] },
  vertical: { W: 1080, H: 1920, m: 80, text: [80, 250, 920, 400], art: [60, 690, 960, 960] },
  square: { W: 1080, H: 1080, m: 70, text: [70, 60, 940, 270], art: [70, 350, 940, 700] },
}

// ---- Moving things
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const lerp = (a, b, u) => a + (b - a) * u
const span = (b, from, len) => clamp((b - from) / len)
const io = (u) => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2)
const out = (u) => 1 - (1 - u) ** 4
const inn = (u) => u ** 3
const spring = (x, k = 5, w = 11) => (x <= 0 ? 0 : 1 - Math.exp(-k * x) * Math.cos(w * x))
const hit = (x, k = 6) => (x < 0 ? 0 : Math.exp(-k * x))
const wobble = (x, k = 5, w = 14) => (x < 0 ? 0 : Math.exp(-k * x) * Math.cos(w * x))
const rand = (i, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }
const pulse = (b) => hit(b - Math.floor(b), 5)

// ---- Drawing
let ctx, F, W, H
const circle = (x, y, r, fill) => { ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, 7); ctx.fillStyle = fill; ctx.fill() }
const fill = (c) => { ctx.fillStyle = c; ctx.fillRect(0, 0, W, H) }
const at = (x, y, f, { s = 1, sx = s, sy = s, r = 0, a = 1 } = {}) => { ctx.save(); ctx.translate(x, y); if (r) ctx.rotate(r); ctx.scale(sx, sy); ctx.globalAlpha *= a; f(); ctx.restore() }
const font = (size, weight = 800) => { ctx.font = `${weight} ${size}px "Onest Variable"`; ctx.letterSpacing = `${weight > 650 ? -0.035 * size : -0.01 * size}px` }
const widths = new Map()
const width = (t, weight = 800) => { const k = t + weight; if (!widths.has(k)) { font(200, weight); widths.set(k, ctx.measureText(t).width / 200) } return widths.get(k) }
const write = (t, x, y, size, { c = C.black, weight = 800, align = 'left' } = {}) => { font(size, weight); ctx.fillStyle = c; ctx.textAlign = align; ctx.fillText(t, x, y); ctx.textAlign = 'left' }
const box = (x, y, w, h, r, c) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fillStyle = c; ctx.fill() }

// Lays words out in a box; the last line may leave room for the ball as its full stop.
const DOT = 0.115
function layout(lines, [x, y, w, h], { align = 'left', each = false, stop = false, max = 1e9, valign = 0.5, lh = 0.98 } = {}) {
  const ws = lines.map((l, i) => width(l) + (stop && i === lines.length - 1 ? 0.3 : 0))
  const same = Math.min(...ws.map((v) => w / v), max)
  let sizes = ws.map((v) => (each ? Math.min(w / v, max) : same))
  const tall = () => sizes.reduce((s, v) => s + v * lh, 0)
  if (tall() > h) { const k = h / tall(); sizes = sizes.map((v) => v * k) }
  let top = y + (h - tall()) * valign
  const words = []
  let dot
  lines.forEach((l, i) => {
    const s = sizes[i], lw = ws[i] * s, base = top + s * (0.8 + (lh - 0.98) / 2)
    let cx = align === 'center' ? x + (w - lw) / 2 : x
    l.split(' ').forEach((t, j, all) => {
      const pre = all.slice(0, j).join(' ') + (j ? ' ' : '')
      const wx = cx + width(l) * s - width(all.slice(j).join(' ')) * s
      font(s); const m = ctx.measureText(t)
      words.push({ t, x: wx, w: width(t) * s, y: base, s, top: base - m.actualBoundingBoxAscent, line: i, pre })
    })
    dot = { x: cx + width(l) * s + s * 0.15, y: base - s * DOT, r: s * DOT }
    top += s * lh
  })
  return { words, dot }
}
// A word: rises in just before its beat, and is squashed when the ball lands on it.
function word(w, b, from, { c = C.black, hits = [from], gone = 1e9, rise = 0.24 } = {}) {
  const u = out(span(b, from - rise, rise * 1.6))
  if (u <= 0) return
  const g = inn(span(b, gone, 0.35))
  if (g >= 1) return
  let q = 0, tilt = 0
  hits.forEach((x, i) => { const v = wobble(b - x, 6, 15); q += v; if (hits.length > 1) tilt += v * (i ? 1 : -1) })
  at(w.x + w.w / 2, w.y + (1 - u) * w.s * 0.7 - g * w.s * 0.8, () => write(w.t, -w.w / 2, 0, w.s, { c }), { sx: 1 + q * 0.07, sy: Math.max(0.05, (1 - q * 0.2) * u), r: tilt * 0.035, a: Math.min(1, u * 1.6) * (1 - g) })
}
// The ball: parabolas between landings, stretched by speed and squashed on contact.
function ball(b, hits, r, c, { grav = 1 } = {}) {
  let i = 0
  while (i < hits.length - 1 && hits[i + 1].b <= b) i++
  const p = hits[i], n = hits[i + 1]
  let x = p.x, y = p.y, sq = 0, vx = 0, vy = 0
  const rr = n ? lerp(p.r ?? r, n.r ?? r, span(b, p.b, n.b - p.b)) : (p.r ?? r)
  if (b >= p.b && n) {
    const d = n.b - p.b, u = (b - p.b) / d, hgt = (p.h ?? H * 0.17 * d ** 1.5) * grav
    x = lerp(p.x, n.x, u); y = lerp(p.y, n.y, u) - 4 * hgt * u * (1 - u)
    vx = (n.x - p.x) / d; vy = (n.y - p.y) / d - (4 * hgt * (1 - 2 * u)) / d
  }
  if (i || !p.fly) sq = n ? hit(b - p.b, 16) : wobble(b - p.b, 6, 16)
  const speed = Math.hypot(vx, vy), st = Math.min(0.3, speed / (H * 7)) * (1 - Math.abs(sq))
  ctx.save(); ctx.translate(x, y + rr * sq * 0.32)
  if (st > 0.01) { const a = Math.atan2(vy, vx); ctx.rotate(a); ctx.scale(1 + st, 1 - st * 0.7); ctx.rotate(-a) }
  ctx.scale(1 + sq * 0.24, 1 - sq * 0.28); circle(0, 0, rr, c); ctx.restore()
  return { x, y, r: rr }
}
const ripple = (x, y, b, from, c, size) => { const u = span(b, from, 1.4); if (u > 0 && u < 1) { ctx.beginPath(); ctx.arc(x, y, out(u) * size, 0, 7); ctx.lineWidth = (1 - u) ** 2 * size * 0.16; ctx.strokeStyle = c; ctx.stroke() } }
const top = (w, k, r) => ({ x: w.x + w.w * k, y: (w.t === 'canja' ? w.y - w.s * 0.54 : w.top) - r })

// ---- The logo's own drawing, in its units (logo/canja-main-on-light.svg)
const P = {
  n: new Path2D('M180 60H229A46 46 0 0 1 275 106V155A5 5 0 0 1 270 160H234.0V118.5A8.5 8.5 0 0 0 217.0 118.5V160H180A5 5 0 0 1 175 155V65A5 5 0 0 1 180 60Z'),
  j: new Path2D('M288 60H320A5 5 0 0 1 325 65V162C325 200 297 213 263 206V173C278 176 283 172 283 160V65A5 5 0 0 1 288 60Z'),
  a1: new Path2D('M113 60H162A5 5 0 0 1 167 65V155A5 5 0 0 1 162 160H113A50 50 0 0 1 113 60ZM94.0 110A16 16 0 1 0 126.0 110A16 16 0 1 0 94.0 110Z'),
  a2: new Path2D('M383 60H432A5 5 0 0 1 437 65V155A5 5 0 0 1 432 160H383A50 50 0 0 1 383 60ZM364.0 110A16 16 0 1 0 396.0 110A16 16 0 1 0 364.0 110Z'),
}
const solid = (p, c) => { ctx.fillStyle = c; ctx.fill(p, 'evenodd') }
// The C around (0, 0). open: 0 shut, 1 the logo's own mouth, more is wider.
function mouthC(open, { c = C.black, halo = 0, hc, line = C.yellow } = {}) {
  const d = 53 + (1 - open) * 64, R = 55, q = 63
  ctx.beginPath()
  if (d - q >= R - 0.5) ctx.arc(0, 0, R, 0, 7)
  else {
    const x = (d * d + R * R - q * q) / (2 * d), y = Math.sqrt(Math.max(0, R * R - x * x)), a = Math.atan2(y, x), e = Math.atan2(y, x - d)
    ctx.arc(0, 0, R, -a, a, true); ctx.arc(d, 0, q, e, -e + TAU, false); ctx.closePath()
  }
  ctx.lineJoin = 'round'
  if (halo) { ctx.lineWidth = 10 + halo * 2; ctx.strokeStyle = hc; ctx.stroke() }
  ctx.lineWidth = 10; ctx.strokeStyle = ctx.fillStyle = c; ctx.fill(); ctx.stroke()
  const shut = clamp(1 - open * 6)
  if (shut) { ctx.beginPath(); ctx.moveTo(lerp(60, 26, shut), 10 + 9 * shut); ctx.lineTo(62, 9); ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.strokeStyle = line; ctx.stroke(); ctx.lineCap = 'butt' }
}
const TAU = Math.PI * 2
const logo = (x, y, w, c = C.black, d = C.tomato) => at(x, y, () => { at(60, 110, () => mouthC(1, { c })); for (const k in P) solid(P[k], c); circle(304, 26, 23, c); circle(468, 137, 23, d) }, { s: w / 491 })

// ---- 1. "Gerir um restaurante é difícil."
function hook(b) {
  fill(C.black)
  const h = cue.hook, land = F === formats.landscape
  const L = layout(['Gerir um', 'restaurante', 'é difícil'], [F.m, land ? 130 : F === formats.vertical ? 420 : 130, W - 2 * F.m, land ? 880 : F === formats.vertical ? 1000 : 860], { lh: 1.22, stop: true, each: !land, align: land ? 'center' : 'left', max: land ? 330 : 420 })
  const [gerir, um, rest, e, dif] = L.words, r = H * (land ? 0.036 : F === formats.vertical ? 0.024 : 0.034)
  const plan = [[gerir, [h.gerir]], [um, [h.um]], [rest, [h.restau, h.rante]], [e, [h.e]], [dif, [h.difi, h.cil]]]
  for (const [w, hits] of plan) word(w, b, hits[0], { c: C.white, hits })
  const p = [{ b: 0, x: gerir.x - W * 0.02, y: -r * 1.5, h: 0, fly: true }, { b: h.gerir, ...top(gerir, 0.5, r) }, { b: h.um, ...top(um, 0.5, r) }, { b: h.restau, ...top(rest, 0.25, r) }, { b: h.rante, ...top(rest, 0.8, r) }, { b: h.e, ...top(e, 0.5, r) }, { b: h.difi, ...top(dif, 0.36, r) }, { b: h.cil, ...top(dif, 0.9, r) }, { b: h.stop, ...L.dot }]
  if (b < h.gerir) { const u = span(b, 0.2, 0.8), g = p[1]; ctx.save(); ctx.translate(g.x, lerp(-r * 2, g.y, u * u)); ctx.scale(1 - 0.15 * u, 1 + 0.22 * u); circle(0, 0, r, C.tomato); ctx.restore() }
  else ball(b, p, r, C.tomato)
}

// ---- 2. Service gets out of hand
export const said = ['Acabou o bacalhau.', 'Mesa 4 quer a conta.', 'São oito. Sem reserva.', 'O Rui não vem hoje.', 'O telefone não para.', 'Mesa 9 à espera.', 'Falta gelo!', 'Troca o prato da 6.', 'Onde está a ementa?', 'O terminal não dá.', 'Sem glúten!', 'Chegou o peixe.', 'Mesa 12, outra vez.', 'Quem leva isto?', 'Já sai?', 'Socorro.']
// The sentence inside its ticket: its lines, their size, and the box they fill around the ticket's centre.
const INSET = 0.15
function sentence(i, tw, th) {
  const ws = said[i].split(' ')
  let lines, size = 0
  for (let k = 1; k <= ws.length; k++) { const l = k === ws.length ? [said[i]] : [ws.slice(0, k).join(' '), ws.slice(k).join(' ')]; const s = Math.min(...l.map((v) => (tw * (1 - 2 * INSET)) / width(v)), (th * 0.52) / l.length); if (s > size) { size = s; lines = l } }
  const x = -tw / 2 + tw * INSET, y = th * 0.08 - (lines.length * size * 0.98) / 2
  return { lines, size, x, y, w: Math.max(...lines.map((v) => width(v))) * size, h: lines.length * size * 0.98 + size * 0.05 }
}
function ticket(i, tw, th) {
  const [bg, c] = [[C.white, C.black], [C.pale, C.black], [C.yellow, C.black], [C.white, C.black], [C.tomato, C.white]][i === 15 ? 4 : [0, 1, 2, 3, 1, 4, 0, 2, 0, 1, 4, 3, 2, 0, 1][i]]
  const x = -tw / 2, y = -th / 2, z = 15
  ctx.shadowColor = 'rgba(0,0,0,.38)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 14
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(-x, y); ctx.lineTo(-x, -y)
  for (let k = z; k > 0; k--) { ctx.lineTo(x + ((k - 0.5) / z) * tw, -y + tw / z / 2); ctx.lineTo(x + ((k - 1) / z) * tw, -y) }
  ctx.closePath(); ctx.fillStyle = bg; ctx.fill(); ctx.shadowColor = 'transparent'
  write(`20:${String(31 + i).padStart(2, '0')}`, x + tw * 0.08, y + th * 0.17, th * 0.085, { c, weight: 600 }); write(`N.º ${118 + i}`, -x - tw * 0.08, y + th * 0.17, th * 0.085, { c, weight: 600, align: 'right' })
  ctx.fillStyle = c; ctx.fillRect(x + tw * 0.08, y + th * 0.23, tw * 0.84, 3)
  const t = sentence(i, tw, th)
  t.lines.forEach((l, k) => write(l, t.x, t.y + t.size * (0.8 + k * 0.98), t.size, { c }))
}
const slots = () => {
  const [cols, rows, tw, th] = F === formats.vertical ? [2, 8, 800, 470] : F === formats.square ? [4, 4, 560, 420] : [4, 4, 800, 500]
  const order = F === formats.vertical ? [0, 15, 3, 12, 6, 9, 1, 14, 5, 10, 2, 13, 4, 11, 8, 7] : [0, 15, 3, 12, 6, 9, 2, 13, 4, 11, 1, 14, 7, 8, 5, 10]
  // A ticket may hang off the frame, its sentence may not, even with the camera's push and shake.
  const mx = W / 2 - (W / 2 - 24) / 1.07 + 22, my = H / 2 - (H / 2 - 24) / 1.07 + 34
  const inside = (s, i) => {
    const t = sentence(i, tw, th), c = Math.cos(s.r), n = Math.sin(s.r), xs = [], ys = []
    for (const px of [t.x, t.x + t.w]) for (const py of [t.y, t.y + t.h]) { xs.push(px * c - py * n); ys.push(px * n + py * c) }
    return { ...s, x: clamp(s.x, mx - Math.min(...xs), W - mx - Math.max(...xs)), y: clamp(s.y, my - Math.min(...ys), H - my - Math.max(...ys)) }
  }
  return order.map((k, i) => inside({ x: ((k % cols) + 0.5) * W / cols + (rand(i) - 0.5) * W * 0.05, y: (Math.floor(k / cols) + 0.5) * H / rows + (rand(i, 1) - 0.5) * H * 0.03, r: (rand(i, 2) - 0.5) * 0.3, tw, th }, i))
}
function pile(b) {
  let sx = 0, sy = 0
  cue.tickets.forEach((t, i) => { const v = hit(b - t, 7) * (b >= t ? 1 : 0); sx += v * (rand(i, 5) - 0.5) * 40; sy += v * 22 })
  const z = 1.0 + 0.05 * span(b, 8, 8) + 0.05 * span(b, 16, 4)
  ctx.save(); ctx.translate(W / 2 + sx, H / 2 + sy); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2)
  if (b < 15.8) hook(Math.min(b, 60)); else fill(C.black)
  slots().forEach((s, i) => {
    const t = cue.tickets[i], u = span(b, t - 0.22, 0.22)
    if (u <= 0) return
    const k = lerp(2.7, 1, u * u) + (b >= t ? -0.05 * wobble(b - t, 8, 18) : 0)
    at(s.x, s.y, () => ticket(i, s.tw, s.th), { s: k, r: s.r + (1 - u) * 0.5 * (i % 2 ? 1 : -1), a: Math.min(1, u * 9) })
  })
  ctx.restore()
}

// ---- 3. The C eats it all (downwards in the vertical format)
function feast(b) {
  const vert = F === formats.vertical
  pile(b)
  const long = vert ? H : W, short = vert ? W : H, k = (short * (vert ? 0.53 : 0.5)) / 60, R = 60 * k
  const stops = [0.26, 0.54, 0.82].map((v) => v * long)
  const key = [[16.2, -R * 1.5], [16.55, R * 0.12], [16.7, R * 0.12], [16.86, -R * 0.12], [17, stops[0]], [17.55, stops[0]], [17.8, stops[0] - R * 0.2], [18, stops[1]], [18.55, stops[1]], [18.8, stops[1] - R * 0.2], [19, stops[2]], [19.4, stops[2]], [19.55, stops[2] - R * 0.12], [20, long + R * 1.6]]
  const jaw = [[16.2, 1], [16.6, 1], [16.86, 1.22], [17, 0], [17.5, 0], [17.8, 1.22], [18, 0], [18.5, 0], [18.8, 1.22], [19, 0], [20, 0]]
  const along = (list, e) => { let i = 0; while (i < list.length - 2 && list[i + 1][0] <= b) i++; return lerp(list[i][1], list[i + 1][1], e(span(b, list[i][0], list[i + 1][0] - list[i][0]))) }
  const x = along(key, (u) => u * u * (3 - 2 * u)), open = along(jaw, (u) => u * u * (3 - 2 * u))
  ctx.save(); if (vert) { ctx.translate(W, 0); ctx.rotate(Math.PI / 2) }
  // What has been eaten stays eaten.
  ctx.fillStyle = C.yellow
  let far = x
  cue.bites.forEach((t, i) => { if (b >= t) { circle(stops[i], short / 2, R * 1.09, C.yellow); far = Math.max(far, stops[i]) } })
  ctx.fillStyle = C.yellow; ctx.fillRect(-10, -10, far - 16 * k + 10, short + 20)
  let chew = 0; cue.bites.forEach((t) => { chew += wobble(b - t, 5, 19) })
  at(x, short / 2, () => mouthC(open, { halo: 7, hc: C.yellow }), { sx: k * (1 + chew * 0.05), sy: k * (1 - chew * 0.07) })
  cue.bites.forEach((t, i) => {
    const d = (b - t) * 0.5; if (d < 0.012 || d > 0.9) return
    for (let n = 0; n < 30; n++) {
      const a = (rand(n, i) - 0.5) * 2.6, v = (0.6 + rand(n, i + 9) * 1.5) * short, g = short * 2.3 * d * d
      const px = stops[i] + R * 0.95 + Math.cos(a) * v * d + (vert ? g : 0), py = short / 2 + Math.sin(a) * v * d + (vert ? 0 : g)
      at(px, py, () => { ctx.fillStyle = [C.white, C.black, C.tomato, C.pale][n % 4]; const s = (10 + rand(n, 3) * 30) * (1 - d * 0.8); if (n % 3) ctx.fillRect(-s / 2, -s / 3, s, s * 0.66); else circle(0, 0, s / 2, ctx.fillStyle) }, { r: d * 14 * (rand(n, 4) - 0.5) })
    }
  })
  ctx.restore()
}

// ---- 4. "Com a Canja, é canja."
function drop(b) {
  fill(C.yellow)
  const d = cue.drop, r = Math.min(W, H) * 0.045, vert = F === formats.vertical, land = F === formats.landscape
  const A = layout(['Com a', 'Canja,'], [F.m, H * 0.2, W - 2 * F.m, H * 0.66], { align: 'center', max: land ? 400 : 330 })
  const B = layout(land ? ['é canja'] : ['é', 'canja'], [F.m, H * 0.16, W - 2 * F.m, H * 0.7], { align: land ? 'center' : 'left', stop: true, max: vert ? 520 : 480 })
  const [com, a, canja] = A.words, [e, cj] = B.words, S = Math.max(W, H)
  const mid = (w, k = 0.5) => [w.x + w.w * k, w.y - w.s * 0.3]
  for (const [w, t, k] of [[com, d.com], [a, d.a], [canja, d.canja], [e, d.e], [cj, d.can, 0.25], [cj, d.ja, 0.78]]) ripple(...mid(w, k), b, t, C.pale, S * 0.62)
  word(com, b, d.com, { gone: 23.4 }); word(a, b, d.a, { gone: 23.45 }); word(canja, b, d.canja, { gone: 23.5 })
  word(e, b, d.e); word(cj, b, d.can, { hits: [d.can, d.ja] })
  const g = b > d.grow - 0.35 ? { ...B.dot, r: B.dot.r * (1 - 0.35 * Math.sin(Math.PI * span(b, d.grow - 0.35, 0.35)) * (b < d.grow ? 1 : 0)) } : null
  if (b < d.com) { const u = span(b, 19.45, 0.55), p = top(com, 0.5, r); circle(p.x, lerp(-r * 2, p.y, u * u), r, C.tomato) }
  else if (g) circle(g.x, g.y, g.r + inn(span(b, d.grow, 0.97)) * Math.hypot(W, H) * 1.05, C.tomato)
  else {
    ripple(B.dot.x, B.dot.y, b, d.stop, C.pale, S * 0.4)
    ball(b, [{ b: d.com, ...top(com, 0.5, r) }, { b: d.a, ...top(a, 0.5, r) }, { b: d.canja, ...top(canja, 0.5, r), h: H * 0.42 }, { b: d.e, ...top(e, 0.5, r) }, { b: d.can, ...top(cj, 0.3, r) }, { b: d.ja, ...top(cj, 0.88, r) }, { b: d.stop, ...B.dot }], r, C.tomato)
  }
}

// ---- 5. Ementa
const grid = () => { const [x, y, w, h] = F.art, cols = 4, rows = 3, cw = w / cols, ch = h / rows; return Array.from({ length: 12 }, (_, i) => ({ x: x + (i % cols + 0.5) * cw, y: y + (Math.floor(i / cols) + 0.5) * ch, cw, ch })) }
const HERO = 5
const near = () => { const g = grid(); return g.map((c, i) => [Math.hypot(c.x - g[HERO].x, c.y - g[HERO].y) + i * 0.01, i]).sort((a, z) => a[0] - z[0]).map((v) => v[1]) }
const PW = 300, PH = 600
function row(name, note, price, y, { strike = 0, sy = 1, pop = 0, roll = 0, next } = {}) {
  at(PW / 2, y + 24, () => {
    if (pop > 0.01) { ctx.shadowColor = `rgba(28,26,20,${0.3 * pop})`; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8; box(-PW / 2 - 2, -31, PW + 4, 62, 14, C.yellow); ctx.shadowColor = 'transparent' }
    const l = -PW / 2 + 28, e = PW / 2 - 28
    write(name, l, -3, 16.5, { weight: 700 }); write(note, l, 17, 13, { weight: 400, c: pop > 0.3 ? C.black : C.grey })
    if (roll > 0) { ctx.save(); ctx.beginPath(); ctx.rect(e - 80, -19, 90, 24); ctx.clip(); write(price, e, -3 - 26 * roll, 16.5, { weight: 700, align: 'right' }); write(next, e, 23 - 26 * roll, 16.5, { weight: 700, align: 'right' }); ctx.restore() } else write(price, e, -3, 16.5, { weight: 700, align: 'right' })
    if (strike > 0) { ctx.fillStyle = C.tomato; ctx.fillRect(l - 4, -11, (e - l + 8) * strike, 4) }
  }, { sx: 1 + 0.13 * pop, sy: sy * (1 + 0.13 * pop) })
}
// ev: how far each change has gone, 0 to 1, and how much each row stands out.
function phone(ev) {
  ctx.shadowColor = 'rgba(28,26,20,.28)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 20
  box(0, 0, PW, PH, 44, C.black); ctx.shadowColor = 'transparent'; box(7, 7, PW - 14, PH - 14, 37, C.white)
  write('Tasca do Cais', 28, 64, 27); write('Ementa de hoje', 28, 91, 15, { weight: 400, c: C.grey })
  ctx.fillStyle = C.line; for (let i = 0; i < 5; i++) if (i < 4 || ev.add > 0) ctx.fillRect(28, 112 + i * 68, PW - 56, 1.2)
  const y = (i) => 122 + i * 68
  row('Caldo verde', 'Couve, batata, chouriço', '3,50 €', y(0))
  row('Arroz doce', 'Canela, limão', '4,00 €', y(3))
  row('Polvo à lagareiro', 'Batata a murro, alho', '18,50 €', y(2), { roll: ev.price, next: '16,00 €', pop: ev.pop[1] })
  if (ev.flip < 0.5) row('Bacalhau à Brás', 'Ovo, batata palha', '14,00 €', y(1), { strike: ev.strike, sy: Math.cos(ev.flip * Math.PI), pop: ev.pop[0] })
  else row('Arroz de tamboril', 'Tamboril, coentros', '17,50 €', y(1), { sy: -Math.cos(ev.flip * Math.PI), pop: ev.pop[0] })
  if (ev.add > 0) at((1 - ev.add) * 340, 0, () => row('Leite-creme', 'Queimado na hora', '4,50 €', y(4), { pop: ev.pop[2] }), { a: clamp(ev.add * 2) })
  write('Feito com', 84, 563, 13, { weight: 400, c: C.grey }); logo(150, 545, 66)
}
function menu(b) {
  const m = cue.menu
  fill(C.tomato)
  const land = F === formats.landscape, g = grid(), rank = near()
  const zoom = io(span(b, m.out - 0.45, 0.95)), [ax, ay, aw, ah] = F.art
  const big = (ah * (F === formats.square ? 1.02 : 0.99)) / PH, small = Math.min((g[0].ch * 0.93) / PH, (g[0].cw * 0.8) / PW)
  const inU = Math.min(spring(b - m.phone + 0.35, 7, 6.5), land ? 2 : 1.012), beat = Math.floor(b), sway = lerp(beat % 2 ? 1 : -1, beat % 2 ? -1 : 1, 1 - out(span(b, beat, 0.5)))
  const hold = (t, len) => out(span(b, t - 0.08, 0.2)) * (1 - io(span(b, t + len, 0.3)))
  const hero = { strike: out(span(b, m.strike, 0.35)), flip: io(span(b, m.flip - 0.12, 0.35)), price: io(span(b, m.price - 0.05, 0.4)), add: out(span(b, m.add - 0.1, 0.4)), pop: [hold(m.strike, 1.6), hold(m.price, 0.7), hold(m.add, 0.5)] }
  const draw = rank.map((i, n) => ({ i, n })).reverse()
  for (const { i, n } of draw) {
    const c = g[i], h = g[HERO], s = lerp(big, small, zoom)
    if (n && zoom <= 0) continue
    const far = 1 + 3.2 * (1 - zoom), x = lerp(ax + aw / 2, h.x, zoom) + (c.x - h.x) * far, y = lerp(ay + ah / 2, h.y, zoom) + (c.y - h.y) * far
    let ev = hero, bump = 0
    if (n) { const t = m.ripple[n - 1], u = io(span(b, t - 0.1, 0.4)), p = out(span(b, t - 0.05, 0.12)) * (1 - io(span(b, t + 0.45, 0.4))); ev = { strike: 0, flip: u, price: u, add: u, pop: [p, p, p] }; bump = hit(b - t, 5) * (b >= t ? 0.13 : 0) }
    else bump = hit(b - 36.5, 5) * 0.1 * (b > 36.5 ? 1 : 0)
    const morph = io(span(b, 39.5, 0.5))
    at(x, y + (n ? 0 : (1 - inU) * H * 1.1), () => { ctx.translate(-PW / 2, -PH / 2); phone(ev) }, { s: (s + bump * small) * (1 - morph * 0.55), r: (sway * 0.028 - (land ? 0.03 : 0)) * (1 - zoom) + (n ? 0 : (1 - inU) * 0.3) })
  }
  // On top, as the phones fly past it.
  const L = layout(land ? ['Mudar', 'a ementa', 'a meio do', 'serviço?'] : ['Mudar a ementa', 'a meio do serviço?'], F.text)
  const start = [28, 28.5, 28.75, 29, 29.25, 29.5, 29.75]
  L.words.forEach((w, i) => word(w, b, start[i] + 0.12, { c: C.white, gone: 35.35 }))
  easy(b, m.out, C.white, C.yellow, 39.3)
}
// "É canja." as an answer: three notes, three landings.
function easy(b, t, c, dc, gone) {
  if (b < t - 1 || b > gone + 0.4) return
  const land = F === formats.landscape
  const L = layout(land ? ['É', 'canja'] : ['É canja'], F.text, { stop: true, max: land ? 330 : 260 }), [e, cj] = L.words, r = L.dot.r * 0.95
  word(e, b, t, { c, gone }); word(cj, b, t + 0.5, { c, hits: [t + 0.5, t + 1], gone })
  if (b < gone) { if (b < t) { const u = span(b, t - 0.6, 0.6), p = top(e, 0.5, r); circle(p.x, lerp(-r * 2, p.y, u * u), r, dc) }
  else ball(b, [{ b: t, ...top(e, 0.5, r) }, { b: t + 0.5, ...top(cj, 0.3, r) }, { b: t + 1, ...top(cj, 0.88, r) }, { b: t + 1.5, ...L.dot }], r, dc, { grav: land ? 1 : 0.75 }) }
  return L
}

// ---- 6. Reservas
const guests = [['Marta', '19:00', 2], ['Tiago', '19:15', 4], ['Inês', '19:30', 6], ['Rui', '19:30', 2], ['Sofia', '19:45', 4], ['Duarte', '20:00', 2], ['Leonor', '20:00', 4], ['Paulo', '20:15', 4], ['Rita', '20:30', 2], ['Nuno', '20:30', 6], ['Clara', '20:45', 4], ['Hugo', '21:00', 2]]
const dotAt = () => { const s = (W - 2 * F.m) / (width('Pagamentos') + 0.4), r = s * DOT; return { r, s, x: W - F.m - r, y: H / 2 + s * 0.3 - r } }
function room(b) {
  const q = cue.room, g = grid(), land = F === formats.landscape
  const openU = io(span(b, 39.55, 0.75))
  const col = inn(span(b, q.collapse - 0.1, 1.1))
  ctx.save()
  if (openU < 1) { ctx.beginPath(); ctx.arc(g[HERO].x, g[HERO].y, openU * Math.hypot(W, H), 0, 7); ctx.clip() }
  fill(C.pale); ctx.restore()
  const D = dotAt(), u0 = Math.min(g[0].cw, g[0].ch) * (F === formats.square ? 0.63 : 0.68)
  guests.forEach(([name, time, seats], i) => {
    const c = g[i], t = q.tables[i], born = spring(b - 39.75 - near().indexOf(i) * 0.05, 5, 10)
    if (born <= 0) return
    const full = out(span(b, t, 0.4)), jump = wobble(b - t, 5, 13) * (b >= t ? 1 : 0), after = b >= q.full && b < q.collapse
    const wave = after ? hit(b - q.full - ((i % 4) + Math.floor(i / 4)) * 0.08, 4) * (b - q.full - ((i % 4) + Math.floor(i / 4)) * 0.08 > 0 ? 1 : 0) : 0
    const beat = Math.floor(b), alt = after && b >= 49 && (((i % 4) + Math.floor(i / 4) + beat) % 2 === 0), dance = after && b >= 49 ? hit(b - beat, 6) * (alt ? 0.13 : 0.03) : 0
    const w = u0 * (seats === 6 ? 1.28 : 1), h = u0, round = i % 2 === (Math.floor(i / 4) % 2) && seats !== 6
    const cu = inn(span(b, q.collapse - 0.1 + (i % 5) * 0.05, 0.85)), x = lerp(c.x, D.x, cu), y = lerp(c.y, D.y, cu) - Math.sin(Math.PI * cu) * H * 0.1
    const body = alt ? C.tomato : C.black
    if (b >= t && b < t + 1.4) ripple(c.x, c.y, b, t, C.yellow, c.cw * 0.62)
    at(x, y, () => {
      const seat = (sx, sy, r, k) => at(sx, sy, () => box(-u0 * 0.13, -u0 * 0.055, u0 * 0.26, u0 * 0.11, u0 * 0.05, k < seats * full ? C.yellow : '#EBD9A0'), { r, s: 1 + 0.35 * wave })
      const o = u0 * 0.6 + wave * u0 * 0.08
      if (seats === 6) for (let k = 0; k < 6; k++) seat((k % 3 - 1) * w * 0.32, k < 3 ? -o : o, 0, k)
      else for (let k = 0; k < seats; k++) { const a = (k / seats) * TAU + (seats === 2 ? Math.PI : -Math.PI / 2); seat(Math.cos(a) * o, Math.sin(a) * o, a + Math.PI / 2, k) }
      const r = round ? h / 2 : h * 0.2
      box(-w / 2, -h / 2, w, h, r, C.white); ctx.lineWidth = u0 * 0.045; ctx.strokeStyle = C.black; ctx.stroke()
      if (full > 0) { ctx.save(); ctx.beginPath(); ctx.roundRect(-w / 2 - 3, -h / 2 - 3, w + 6, h + 6, r); ctx.clip(); circle(0, 0, full * w, C.black); if (alt) circle(0, 0, w * out(span(b, beat, 0.3)), body); ctx.restore() }
      const a = clamp((full - 0.3) * 2) * (1 - cu * 3)
      if (a > 0) { write(name, 0, u0 * 0.03, Math.min(u0 * 0.235, w * 0.8 / width(name, 700)), { c: C.white, weight: 700, align: 'center' }); write(time, 0, u0 * 0.27, u0 * 0.17, { c: alt ? C.white : C.yellow, weight: 600, align: 'center' }) }
      if (full <= 0) write(String(i + 1), 0, u0 * 0.11, u0 * 0.3, { weight: 700, align: 'center' })
    }, { sx: born * (1 + jump * 0.16 + dance + wave * 0.14) * (1 - cu * 0.9), sy: born * (1 - jump * 0.14 + dance + wave * 0.14) * (1 - cu * 0.9) })
  })
  // Bookings fly in, each landing on its note.
  const [tx, ty, tw, th] = F.text, from = { x: land ? W * 0.3 : W / 2, y: H + 80 }
  guests.forEach(([name, time, seats], i) => {
    const t = q.tables[i], u = span(b, t - 0.9, 0.9); if (u <= 0 || u >= 1) return
    const e = u * u * (3 - 2 * u), c = g[i], s = Math.min(W, H) / 1080
    at(lerp(from.x, c.x, e), lerp(from.y, c.y, e) - Math.sin(Math.PI * u) * H * 0.13, () => { ctx.shadowColor = 'rgba(28,26,20,.25)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 8; box(-135, -36, 270, 72, 36, C.yellow); ctx.shadowColor = 'transparent'; write(`${time}  ${seats} pessoas`, 0, 10, 29, { weight: 700, align: 'center' }) }, { s: s * Math.min(1, u * 5) * (1 - 0.4 * inn(u)), r: (1 - e) * -0.12 })
  })
  const hh = land ? th * 0.72 : th * 0.7
  const L = layout(land ? ['Sexta', 'à noite,', 'casa cheia?'] : ['Sexta à noite,', 'casa cheia?'], [tx, ty, tw, hh])
  L.words.forEach((w, i) => word(w, b, q.words[i] + 0.15, { gone: 47.4 }))
  const n = q.tables.filter((t) => b >= t).length, cs = land ? 62 : F === formats.vertical ? 58 : 42
  if (b > 41.5 && b < 47.8) { const last = q.tables[n - 1] ?? 0, pop = 1 + 0.16 * hit(b - last, 6) * (n ? 1 : 0), a = out(span(b, 41.5, 0.4)) * (1 - span(b, 47.4, 0.3)), y = ty + (land ? th * 0.88 : th * 0.93)
    ctx.save(); ctx.globalAlpha = a; const nw = width(String(n)) * cs * 1.3; at(tx + nw / 2, y, () => write(String(n), 0, 0, cs * 1.3, { align: 'center' }), { s: pop }); write(n === 1 ? 'reserva hoje' : 'reservas hoje', tx + nw + cs * 0.3, y, cs, { weight: 600 }); ctx.restore() }
  const E = easy(b, q.full, C.black, C.tomato, 50.9)
  if (col > 0) { if (E && b < 50.9) { /* the ball goes with the words */ } circle(D.x, D.y, D.r * out(span(b, 51.6, 0.4)), C.tomato) }
}

// ---- 7. The rest, stepping past a full stop that never moves
const all = ['Ementa', 'Reservas', 'Sala', 'Pedidos', 'Cozinha', 'Pagamentos', 'Stock', 'Equipa']
function names(b) {
  const i = clamp(Math.floor((b - 52) * 2), 0, 7), t = cue.names[i], u = out(span(b, t - 0.04, 0.2)), D = dotAt()
  const [bg, c, d] = [[C.black, C.white, C.tomato], [C.yellow, C.black, C.tomato], [C.tomato, C.white, C.yellow], [C.pale, C.black, C.tomato]][i % 4]
  fill(bg)
  const s = D.s, step = s * 1.12, base = D.y + D.r
  for (let k = -9; k <= 9; k++) {
    const w = all[(((i + k) % 8) + 8) % 8], y = base + (k + (1 - u)) * step, on = k === 0
    ctx.save(); ctx.globalAlpha = on ? 1 : 0.13; write(w, D.x - s * 0.15, y, s, { c, align: 'right' }); ctx.restore()
  }
  circle(D.x, D.y, D.r * (1 + 0.3 * hit(b - t, 7)), d)
}

// ---- 8. The bite, as on board I, and the logo
function ending(b) {
  fill(C.yellow)
  const q = cue.logo, land = F === formats.landscape, lw = land ? 1060 : 860, k = lw / 491
  const lift = io(span(b, 61.45, 0.6)), cy = lerp(H * 0.5, H * (F === formats.vertical ? 0.42 : 0.4), lift)
  const cam = 1 + 0.02 * hit(b - q.bite, 5) * (b > q.bite ? 1 : 0)
  // Room for the C to back away; the camera closes in as it clicks into place.
  const wide = 1 - io(span(b, 60.5, 0.6)), tight = land ? 0.92 : 0.84
  at(W / 2, cy, () => {
    ctx.translate(-245.5 + 44 * wide, -106)
    const drop0 = (i) => (1 - spring(b - 55.9 - i * 0.06, 6, 10))
    const snap = wobble(b - q.snap, 6, 15) * (b >= q.snap ? 1 : 0), jolt = wobble(b - q.bite, 6, 15) * (b >= q.bite ? 1 : 0)
    const push = (i) => snap * 7 / (i + 1) + jolt * 9 / (i + 1)
    ripple(468, 137, b, q.land, C.pale, 330); ripple(100, 110, b, q.snap, C.pale, 620)
    // a, bitten and then whole again
    const bitten = b >= q.bite ? 1 - out(span(b, q.refill - 0.1, 0.3)) : 0, grow = wobble(b - q.refill, 5, 13) * (b >= q.refill ? 1 : 0)
    ctx.save(); ctx.translate(push(0), drop0(1) * 260)
    at(113, 160, () => { ctx.translate(-113, -160); solid(P.a1, C.black) }, { sx: 1 + grow * 0.05, sy: 1 + grow * 0.13 })
    if (bitten) for (const [x, y, r] of [[66, 80, 17], [71, 108, 18], [66, 137, 17]]) circle(x, y, r * bitten, C.yellow)
    ctx.restore()
    at(push(1), drop0(2) * 260, () => solid(P.n, C.black))
    at(push(2), drop0(3) * 260, () => solid(P.j, C.black))
    // The j's dot hops as the full stop flies over it.
    const duck = Math.sin(Math.PI * span(b, 59.35, 0.4)) * 9
    at(304 + push(2), 26 + drop0(4) * -330 + duck, () => circle(0, 0, 23, C.black), { sy: 1 - duck * 0.02 })
    const thud = wobble(b - q.land, 5, 13) * (b >= q.land ? 1 : 0)
    at(387 + push(3), 160 + drop0(5) * 260 - Math.max(0, thud) * 9, () => { ctx.translate(-387, -160); solid(P.a2, C.black) }, { sy: 1 + thud * 0.05 })
    // C
    const keyX = [[55.5, 16], [56.35, 16], [56.75, -26], [56.85, -27], [57, 57], [57.2, 57], [57.6, -18], [60.35, -18], [60.7, 14], [60.85, 10], [61, 60], [70, 60]]
    const keyO = [[55.5, 1], [56.35, 1], [56.75, 1.25], [56.85, 1.25], [57, 0], [58.85, 0], [58.98, 0.55], [59.15, 0.5], [59.4, 0], [60.35, 0], [60.7, 1.18], [61, 1], [70, 1]]
    const along = (l) => { let i = 0; while (i < l.length - 2 && l[i + 1][0] <= b) i++; const u = span(b, l[i][0], l[i + 1][0] - l[i][0]); return lerp(l[i][1], l[i + 1][1], u * u * (3 - 2 * u)) }
    let ch = 0; for (const t of [q.bite, ...q.chew, q.spit]) if (b >= t) ch += wobble(b - t, 6, 13)
    const op = along(keyO), x = along(keyX) - drop0(0) * 300
    const recoil = io(span(b, 56.35, 0.4)) * (1 - span(b, 56.85, 0.15))
    at(x, 110 + Math.max(0, ch) * 5, () => mouthC(op, { halo: b > 56.8 && b < 57.6 ? 7 : 0, hc: C.yellow }), { sx: 1 + ch * 0.08 - snap * 0.03, sy: 1 - ch * 0.1 + snap * 0.03, r: -0.14 * recoil - (b > 58.8 && b < 59.6 ? Math.sin(Math.PI * span(b, 58.8, 0.8)) * 0.35 : 0) })
    const cr = (b - q.bite) * 0.5
    if (cr > 0 && cr < 0.8) for (let n = 0; n < 16; n++) { const a = -Math.PI / 2 + (rand(n, 21) - 0.5) * 3, v = 150 + rand(n, 22) * 330; circle(58 + Math.cos(a) * v * cr, 110 + Math.sin(a) * v * cr + 620 * cr * cr, (2.5 + rand(n, 23) * 5) * (1 - cr / 0.8), C.black) }
    // The crumb becomes the full stop.
    if (b >= q.spit) {
      const u = span(b, q.spit, 1), px = lerp(20, 468, u), py = lerp(70, 137, u) - 4 * 165 * u * (1 - u)
      if (u < 1) for (let n = 1; n < 9; n++) { const v = u - n * 0.035; if (v > 0) circle(lerp(20, 468, v), lerp(70, 137, v) - 4 * 165 * v * (1 - v), 4.5 * (1 - n / 10), C.black) }
      const sq = u < 1 ? -0.35 * Math.abs(u - 0.5) : thud
      at(px + push(4) * (u < 1 ? 0 : 1), py + (u < 1 ? 0 : 23 * 0.32 * Math.max(0, thud)), () => circle(0, 0, 23 * Math.min(1, 0.6 + u * 2), C.tomato), { sx: 1 + sq * 0.32, sy: 1 - sq * 0.36 })
    }
  }, { s: k * cam * lerp(1, tight, wide) })
  // The slogan and the address
  const s = land ? 104 : 112, L = layout(['É canja.'], [F.m, cy + 122 * k, W - 2 * F.m, s * 1.1], { align: 'center', max: s }), [e, cj] = L.words
  word(e, b, q.slogan); word(cj, b, q.slogan + 0.5, { hits: [q.slogan + 0.5, q.slogan + 1] })
  const u = spring(b - q.address + 0.1, 6, 10)
  if (u > 0) at(W / 2, cy + 122 * k + s * 2.05, () => { box(-150, -44, 300, 88, 44, C.black); write('canja.pt', 0, 14, 44, { c: C.yellow, weight: 700, align: 'center' }) }, { s: u })
}

export function frame(context, format, b) {
  ctx = context; F = formats[format]; ({ W, H } = F)
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1
  ctx.save()
  // The whole picture breathes with the kick, once there is one.
  const z = (b >= 20 && b < 52) || (b >= 60 && b < 65) ? 1 + 0.006 * pulse(b) : 1
  ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2)
  if (b < 8 - 0.22) hook(b)
  else if (b < 16.2) pile(b)
  else if (b < 20) { feast(b); if (b > 19.45) { const r = Math.min(W, H) * 0.045; ballIn(b, r) } }
  else if (b < 28) drop(b)
  else if (b < 40) { menu(b); if (b > 39.55) room(b) }
  else if (b < 52) room(b)
  else if (b < 56) names(b)
  else ending(Math.min(b, END))
  ctx.restore()
}
// The ball falls in over the C's last gulp, so that it lands on the drop.
function ballIn(b, r) {
  const A = layout(['Com a', 'Canja,'], [F.m, H * 0.2, W - 2 * F.m, H * 0.66], { align: 'center', max: F === formats.landscape ? 400 : 330 })
  const p = top(A.words[0], 0.5, r), u = span(b, 19.45, 0.55)
  circle(p.x, lerp(-r * 2, p.y, u * u), r, C.tomato)
}
