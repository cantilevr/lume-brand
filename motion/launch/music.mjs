// The score and the sound effects, synthesised from nothing: no samples, so no licence.
import { mkdirSync, writeFileSync } from 'node:fs'
import { cue, END, SPB } from './timeline.mjs'

const SR = 48000
const N = Math.ceil((END * SPB) * SR)
const bus = () => ({ l: new Float32Array(N), r: new Float32Array(N) })
const drums = bus(), music = bus(), fx = bus(), send = bus()
let seed = 7
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
const noise = () => rnd() * 2 - 1
const mtof = (m) => 440 * 2 ** ((m - 69) / 12)
const TAU = Math.PI * 2

// Adds a sound at a beat: f(t, i) gives its samples.
function play(b, dur, f, { to = music, g = 1, pan = 0, rev = 0 } = {}) {
  const s = Math.round(b * SPB * SR), n = Math.round(dur * SR)
  const gl = Math.cos((pan + 1) * Math.PI / 4) * 1.414 * g, gr = Math.sin((pan + 1) * Math.PI / 4) * 1.414 * g
  for (let i = 0; i < n; i++) {
    const v = f(i / SR, i) * Math.min(1, (n - i) / 240)
    const k = s + i
    if (k < 0 || k >= N) continue
    to.l[k] += v * gl; to.r[k] += v * gr
    if (rev) { send.l[k] += v * gl * rev; send.r[k] += v * gr * rev }
  }
}
// State-variable filter.
function svf(type) {
  let lo = 0, bp = 0
  return (x, fc, q = 0.8) => {
    const f = 2 * Math.sin(Math.PI * Math.min(fc, SR / 6.5) / SR)
    lo += f * bp; const hi = x - lo - bp / q; bp += f * hi
    return type === 'lp' ? lo : type === 'bp' ? bp : hi
  }
}

// ---- Instruments
const kick = (b, g = 1) => play(b, 0.32, (t) => {
  const ph = 48 * t + (150 / 34) * (1 - Math.exp(-34 * t))
  return Math.tanh(1.7 * Math.sin(TAU * ph)) * Math.exp(-t * 10) + (t < 0.004 ? noise() * 0.25 : 0)
}, { to: drums, g: 0.8 * g })
const clap = (b, g = 1) => { const f = svf('bp'); play(b, 0.28, (t) => {
  const e = t < 0.03 ? Math.exp(-((t % 0.01)) * 260) : Math.exp(-(t - 0.03) * 20)
  return f(noise(), 1700, 1.1) * e
}, { to: drums, g: 0.62 * g, rev: 0.25 }) }
// A knife on a board, in place of the hi-hat.
const chop = (b, g = 1, pan = 0.2) => { const f = svf('hp'); play(b, 0.07, (t) =>
  f(noise(), 6500) * Math.exp(-t * 95) * 0.6 + Math.sin(TAU * 1180 * t) * Math.exp(-t * 130) * 0.5, { to: drums, g: 0.3 * g, pan }) }
const shaker = (b, g = 1) => { const f = svf('hp'); play(b, 0.09, (t) => f(noise(), 7500) * Math.min(1, t * 60) * Math.exp(-t * 45), { to: drums, g: 0.2 * g, pan: -0.35 }) }
const modal = (b, freq, parts, { g = 1, pan = 0, rev = 0.3, dur = 1.5, to = music } = {}) => play(b, dur, (t) => {
  let v = 0
  for (const [r, a, d] of parts) if (freq * r < 18000) v += a * Math.sin(TAU * freq * r * t) * Math.exp(-t * d)
  return v * Math.min(1, t * 900)
}, { g, pan, rev, to })
const marimba = (b, m, g = 1, pan = 0) => modal(b, mtof(m), [[1, 1, 5.5], [3.93, 0.32, 14], [9.4, 0.1, 40]], { g: 0.34 * g, pan, dur: 0.9 })
const pan_ = (b, g = 1, p = 0.4) => modal(b, 940, [[1, 0.5, 9], [1.51, 0.5, 11], [2.27, 0.4, 14], [3.61, 0.35, 18]], { g: 0.13 * g, pan: p, dur: 0.6, to: fx })
// The bell on the pass.
const bell = (b, g = 1) => modal(b, 2093, [[1, 0.8, 2.6], [1.004, 0.5, 2.4], [2.41, 0.4, 5], [3.9, 0.22, 9], [5.6, 0.12, 16]], { g: 0.17 * g, rev: 0.7, dur: 3, to: fx })
// A plucked nylon string (Karplus-Strong).
function pluck(b, m, g = 1, { dur = 0.7, pan = 0, bright = 0.5, damp = 0.994 } = {}) {
  const P = SR / mtof(m) - 0.5, L = Math.floor(P), fr = P - L, buf = new Float32Array(L + 1)
  let last = 0
  for (let i = 0; i <= L; i++) buf[i] = last = last * (1 - bright) + noise() * bright
  let p = 0, y1 = 0
  play(b, dur, () => {
    const a = buf[p], c = buf[(p + 1) % (L + 1)], x = a * (1 - fr) + c * fr
    buf[p] = damp * (0.5 * x + 0.5 * y1); y1 = x; p = (p + 1) % (L + 1)
    return x
  }, { g: 0.62 * g, pan, rev: 0.22 })
}
const bass = (b, m, len = 0.4, g = 1) => { const f = svf('lp'), w = mtof(m); play(b, len, (t) => {
  const saw = 2 * ((w * t) % 1) - 1
  return (f(saw, 180 + 900 * Math.exp(-t * 14), 1.1) * 0.6 + Math.sin(TAU * w * t) * 0.75) * Math.min(1, t * 250) * Math.exp(-t * 2.2)
}, { g: 0.42 * g }) }
const pad = (b, notes, len, g = 1) => notes.forEach((m, k) => { const f = svf('lp'); play(b, len, (t) => {
  let v = 0; for (const d of [-0.06, 0, 0.07]) v += 2 * ((mtof(m + d) * t + k * 0.3 + d * 5) % 1 + 1) % 2 - 1
  return f(v / 3, 1100, 0.7) * Math.min(1, t * 5) * Math.min(1, (len - t) * 4)
}, { g: 0.045 * g, pan: (k - 1.5) * 0.4, rev: 0.5 }) })

// ---- Effects
const boing = (b, m, g = 1) => play(b, 0.16, (t) => Math.sin(TAU * (mtof(m) * t + 26 * t * t * 10)) * Math.exp(-t * 26), { to: fx, g: 0.24 * g, rev: 0.15 })
const slam = (b, g = 1, p = 0) => { const f = svf('bp'); play(b, 0.22, (t) =>
  Math.sin(TAU * (70 * t + 3 * (1 - Math.exp(-40 * t)))) * Math.exp(-t * 20) * 0.9 + f(noise(), 2600, 0.7) * Math.exp(-t * 42) * 0.8, { to: fx, g: 0.52 * g, pan: p, rev: 0.12 }) }
function crunch(b, g = 1) {
  const f = svf('bp'), grains = Array.from({ length: 15 }, () => [rnd() ** 1.6 * 0.2, 900 + rnd() * 3400, 0.4 + rnd() * 0.6])
  play(b, 0.34, (t) => {
    let e = 0, fc = 1500
    for (const [s, c, a] of grains) if (t >= s) { const x = a * Math.exp(-(t - s) * 170); if (x > e) { e = x; fc = c } }
    return f(noise(), fc, 1.6) * e * 1.7 + Math.sin(TAU * (58 * t + 2.5 * (1 - Math.exp(-30 * t)))) * Math.exp(-t * 15) * 0.8
  }, { to: fx, g: 0.8 * g, rev: 0.14 })
}
const whoosh = (b, len, from, to_, g = 1, p0 = -0.6, p1 = 0.6) => { for (const side of [0, 1]) { const f = svf('bp'); play(b, len, (t) => {
  const u = t / len, p = p0 + (p1 - p0) * u
  return f(noise(), from * (to_ / from) ** u, 1.4) * Math.sin(Math.PI * u) ** 2 * (side ? 1 + p : 1 - p) * 0.5
}, { to: fx, g: 0.5 * g, pan: side ? 1 : -1 }) } }
const riser = (b, len, g = 1) => { const f = svf('bp'); play(b, len, (t) => { const u = t / len; return f(noise(), 300 * 24 ** u, 2) * u ** 2.2 }, { to: fx, g: 0.5 * g, rev: 0.2 }) }
const crash = (b, g = 1) => { const f = svf('hp'); play(b, 1.8, (t) => f(noise(), 5200) * Math.exp(-t * 2.8), { to: drums, g: 0.2 * g, rev: 0.4 }) }
const ring = (b, g = 1) => play(b, 0.42, (t) => Math.sin(TAU * (((t * 22) | 0) % 2 ? 1320 : 1056) * t) * 0.5, { to: fx, g: 0.07 * g, pan: 0.6, rev: 0.4 })

// ---- 1. The ball asks the question, in A minor
const h = cue.hook
for (const [b, m] of [[h.gerir, 57], [h.um, 60], [h.restau, 62], [h.rante, 64], [h.e, 65], [h.difi, 64], [h.cil, 68]]) {
  marimba(b, m, 1.25); pluck(b, m - 12, 0.95, { dur: 1.1 }); boing(b, m + 12, 0.7); kick(b, 0.5)
}
pan_(h.stop, 1.2); boing(h.stop, 88, 0.6)
for (let b = 1; b < 8; b += 0.5) chop(b + 0.5, 0.35 + b * 0.05)
pad(0, [45, 52, 57, 60], 2, 1.3); pad(4, [41, 53, 57, 60], 1, 1.3); pad(6, [40, 52, 56, 62], 1, 1.5)

// ---- 2. Service gets out of hand
cue.tickets.forEach((b, i) => { slam(b, 0.75 + i * 0.02, ((i * 5) % 7 - 3) / 5); marimba(b, 57 + i, 0.75, ((i * 3) % 5 - 2) / 4) })
for (let b = 8; b < 16; b += 0.5) bass(b, b < 12 ? 33 : b < 14 ? 41 - 12 : 40 - 12, 0.2, 0.95)
for (let b = 8; b < 16; b += 0.25) chop(b, b % 1 ? 0.55 : 0.9)
for (let b = 8; b < 16; b++) kick(b, 0.85)
for (let b = 14; b < 16; b += 0.25) clap(b, 0.2 + (b - 14) * 0.3)
ring(10.5); ring(11.5); ring(13); ring(14, 1.1); ring(15, 1.2)
pad(8, [45, 52, 57, 60], 2, 1.4); pad(12, [41, 53, 56, 62], 2, 1.7)
riser(11, 2.5, 0.9)

// ---- 3. Silence, then three bites
play(16.2, 0.24, (t) => Math.sin(TAU * (52 * t + 60 * t * t)) * Math.sin(Math.PI * t / 0.24), { to: fx, g: 0.16 })
cue.bites.forEach((b, i) => { whoosh(b - 0.35, 0.18, 500, 2600, 0.7, -0.7 + i * 0.5, -0.3 + i * 0.5); crunch(b, 1.1); bass(b, [33, 36, 40][i], 0.3, 1.1); chop(b + 0.5, 0.7); chop(b + 0.75, 0.5) })
for (let i = 0; i < 4; i++) { clap(19 + i * 0.25, 0.3 + i * 0.18) ; marimba(19 + i * 0.25, [67, 69, 71, 74][i], 0.8) }
riser(18.5, 0.75, 0.7)

// ---- The groove, from the drop on
const chord = { F: [53, 57, 60, 64], C: [52, 55, 60, 62], Am: [57, 60, 64, 67], G: [55, 59, 62, 65] }
const root = { F: 29, C: 36, Am: 33, G: 31 }
function bar(b0, name, { full = true, lead } = {}) {
  const c = chord[name], r = root[name]
  for (const x of full ? [0, 1, 2, 3] : [0, 2]) kick(b0 + x)
  if (full) kick(b0 + 2.75, 0.55)
  clap(b0 + 1); clap(b0 + 3)
  for (let i = 0; i < 16; i++) { chop(b0 + i / 4 + (i % 2 ? 0.035 : 0), i % 4 === 2 ? 0.95 : i % 2 ? 0.32 : 0.5); if (i % 2 === 0) shaker(b0 + i / 4, i % 4 ? 0.9 : 0.5) }
  for (const [x, d, l] of [[0, 0, 0.3], [0.75, 0, 0.16], [1.5, 7, 0.2], [2, 0, 0.22], [2.75, 12, 0.14], [3.25, 7, 0.14], [3.5, 5, 0.2]]) bass(b0 + x, r + d, l)
  for (const x of [0.5, 1.25, 1.5, 2.5, 3.25, 3.5]) c.forEach((m, k) => pluck(b0 + x + k * 0.012, m + (k === 0 ? 12 : 0), x % 1 === 0.5 ? 0.34 : 0.22, { dur: 0.28, pan: -0.45 + k * 0.1, bright: 0.65, damp: 0.985 }))
  pad(b0, c.map((m) => m + 12), 2, 0.8)
  lead?.forEach(([x, m, g = 1]) => { marimba(b0 + x, m, 0.9 * g, 0.25); pluck(b0 + x, m, 0.4 * g, { pan: 0.35 }) })
}
crash(20, 1.2); bell(20, 1.2)
bar(20, 'F', { lead: [[0, 72], [1, 76], [2, 77], [2.75, 76], [3.25, 74]] })
bar(24, 'C')
bar(28, 'Am', { lead: [[0, 76], [0.5, 76], [1, 74], [1.5, 72], [2, 76], [2.5, 79], [3.25, 76]] })
bar(32, 'G', { lead: [[0, 74], [1, 79], [2, 77], [3, 83]] })
bar(36, 'C')
bar(40, 'F', { lead: [[0, 77], [0.5, 76], [1, 72], [1.5, 69]] })
bar(44, 'G')
bar(48, 'C', { lead: [[2, 79], [2.5, 76], [3, 79], [3.5, 84]] })
// The full stops
kick(26, 0.7); pan_(26, 1.6); boing(26, 84); bell(26, 0.35)
whoosh(26.6, 0.75, 250, 5000, 1.1, 0.4, 0); crash(28, 0.8); slam(28, 0.6)
// Ementa's events
whoosh(29.6, 0.3, 400, 2200, 0.8, 0.8, 0.3); slam(30, 0.35, 0.4)
whoosh(31.9, 0.14, 3000, 7000, 0.8, 0, 0.6); pan_(33, 1.4); boing(33, 79); for (let i = 0; i < 5; i++) chop(34 + i / 12, 0.9, 0.5); boing(35, 84)
whoosh(35.5, 0.5, 3000, 300, 1, 0.3, -0.3); crash(36, 0.8)
cue.menu.ripple.forEach((b, i) => { marimba(b, [72, 74, 76, 79, 81, 84][i % 6] + (i > 5 ? 5 : 0), 0.62, (i % 4 - 1.5) / 2); pan_(b, 0.35, (i % 4 - 1.5) / 2) })
whoosh(39.4, 0.5, 400, 3500, 0.9)
// Reservas: twelve tables, twelve notes
cue.room.tables.forEach((b, i) => { const m = [65, 69, 72, 76, 67, 71, 74, 77, 79, 83, 86, 88][i]; marimba(b, m, 1.25, (i % 4 - 1.5) / 2); pluck(b, m, 0.55, { pan: (i % 4 - 1.5) / 2 }); boing(b, m + 12, 0.35) })
crash(48, 1)
whoosh(51, 0.5, 400, 6000, 1.1, -0.5, 0.5)
// "É canja."
for (const b of cue.canja) { [76, 79, 84].forEach((m, i) => { marimba(b + i / 2, m, 1.7); marimba(b + i / 2, m + 12, 0.55); pluck(b + i / 2, m - 12, 0.8); boing(b + i / 2, m, 0.45) }); bell(b + 1, 0.95) }
// ---- 7. Two words a beat
cue.names.forEach((b, i) => {
  const [n, r] = [['Am', 33], ['Am', 33], ['F', 29], ['F', 29], ['G', 31], ['G', 31], ['G', 31], ['G', 31]][i]
  kick(b); if (i % 2) clap(b); bass(b, r + (i > 5 ? 12 : 0), 0.2, 1.1); slam(b, 0.3)
  chord[n].forEach((m, k) => { pluck(b, m + 12, 0.5, { dur: 0.3, pan: (k - 1.5) / 3, bright: 0.8 }); marimba(b, m + 12 + (i > 3 ? 0 : 0), 0.35, (k - 1.5) / 3) })
  marimba(b, [81, 84, 77, 81, 83, 86, 88, 91][i], 0.9)
  for (let j = 0; j < 2; j++) chop(b + j / 4, 0.8)
})
riser(54, 1, 0.8)
// ---- 8. The bite
const L = cue.logo
pad(56, [43, 55, 62, 65], 2, 1.6)
pluck(56, 43, 1.1, { dur: 1.2 }); marimba(56, 67, 0.9)
whoosh(56.45, 0.2, 1400, 400, 0.55, 0, -0.5); crunch(L.bite, 1.35); bass(L.bite, 31, 0.4)
for (const b of L.chew) { crunch(b, 0.4); pluck(b, 47, 0.7) }
boing(L.spit, 72, 1.2); [79, 81, 83, 86].forEach((m, i) => marimba(L.spit + i / 4, m, 0.5 + i * 0.12, -0.6 + i * 0.4)); riser(58.5, 0.75, 0.45)
kick(L.land, 1.1); slam(L.land, 0.5); pan_(L.land, 1.5); crash(L.land, 0.6); bass(L.land, 36, 0.6); pad(60, [48, 55, 60, 64], 4.2, 1.7)
marimba(L.land, 72, 1.2); boing(L.refill, 76, 1); marimba(L.refill, 76, 1)
bell(L.snap, 1.3); clap(L.snap, 0.6); marimba(L.snap, 79, 1.2); pluck(L.snap, 48, 1, { dur: 1.2 })
for (let b = 61.5; b < 64; b += 0.5) { chop(b, 0.6); shaker(b + 0.25, 0.7) }
kick(62); kick(63); clap(63, 0.7); bass(62, 36, 0.3); bass(63, 31, 0.3)
kick(64, 1.1); bass(64, 36, 1.3, 1.1); crash(64, 0.6); bell(64, 1)
;[48, 55, 60, 64, 67, 74, 79].forEach((m, i) => { pluck(64 + i * 0.05, m, 0.75, { dur: 1.9, damp: 0.998, pan: (i - 3) / 5 }); marimba(64 + i * 0.05, m + 12, 0.35) })

// ---- Mix: the kick ducks the music, a small room, a soft limiter
const kicks = [...Array(8).keys()].map((i) => 8 + i).concat([...Array(32).keys()].map((i) => 20 + i))
const duck = new Float32Array(N).fill(1)
for (const b of kicks) { const s = Math.round(b * SPB * SR); for (let i = 0; i < SR * 0.22 && s + i < N; i++) duck[s + i] = Math.min(duck[s + i], 1 - 0.42 * Math.exp(-i / SR * 15)) }
function reverb(x, tune) {
  const out = new Float32Array(N)
  for (const d of [1557, 1617, 1491, 1422, 1277, 1356]) { const n = d + tune, buf = new Float32Array(n); let p = 0, z = 0
    for (let i = 0; i < N; i++) { const y = buf[p]; z = y * 0.7 + z * 0.3; buf[p] = x[i] + z * 0.83; out[i] += y; p = (p + 1) % n } }
  for (const d of [556, 441, 341, 225]) { const n = d + tune, buf = new Float32Array(n); let p = 0
    for (let i = 0; i < N; i++) { const y = buf[p], v = out[i]; out[i] = y - v; buf[p] = v + y * 0.5; p = (p + 1) % n } }
  return out
}
// The silence at beat 16 is a real one: the room is cut short too.
const rv = { l: reverb(send.l, 0), r: reverb(send.r, 23) }
// How loud each part is, so the drop has somewhere to come from.
const ride = [[0, 0.5], [7.9, 0.58], [8, 0.55], [16, 0.8], [17, 1], [19.9, 0.85], [20, 1], [55.9, 1], [56, 0.8], [60, 0.95], [END, 0.95]]
const level = (b) => { let i = 1; while (i < ride.length - 1 && ride[i][0] < b) i++; const [a, x] = ride[i - 1], [c, y] = ride[i]; return x + (y - x) * Math.min(1, Math.max(0, (b - a) / (c - a))) }
const pcm = Buffer.alloc(44 + N * 4)
let peak = 0
const mix = ['l', 'r'].map((ch) => { const o = new Float32Array(N); let hp = 0, x1 = 0
  for (let i = 0; i < N; i++) {
    const b = i / SR / SPB
    const gate = b > 16.05 && b < 16.9 ? 0.15 : 1
    const x = drums[ch][i] * 0.95 + music[ch][i] * duck[i] + fx[ch][i] + rv[ch][i] * 0.055 * gate
    hp = 0.9965 * (hp + x - x1); x1 = x
    o[i] = Math.tanh(hp * 0.62 * level(b)); peak = Math.max(peak, Math.abs(o[i]))
  } return o })
pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + N * 4, 4); pcm.write('WAVEfmt ', 8); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(2, 22)
pcm.writeUInt32LE(SR, 24); pcm.writeUInt32LE(SR * 4, 28); pcm.writeUInt16LE(4, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(N * 4, 40)
for (let i = 0; i < N; i++) { const f = Math.min(1, (N - i) / (SR * 0.5)); pcm.writeInt16LE(Math.round(mix[0][i] / peak * 0.94 * f * 32767), 44 + i * 4); pcm.writeInt16LE(Math.round(mix[1][i] / peak * 0.94 * f * 32767), 46 + i * 4) }
mkdirSync('out', { recursive: true }); writeFileSync('out/music.wav', pcm)
console.log('music.wav', (N / SR).toFixed(1), 's, peak before level', peak.toFixed(2))
