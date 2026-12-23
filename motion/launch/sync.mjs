// Compares when the finished file changes on screen with when it sounds, at hard cues.
import { execFileSync } from 'node:child_process'
import ffmpeg from 'ffmpeg-static'
const f = 'out/canja-launch-landscape.mp4', run = (a) => execFileSync(ffmpeg, ['-v', 'error', ...a], { maxBuffer: 1e9 })
const a = run(['-i', f, '-vn', '-ac', '1', '-ar', '48000', '-f', 's16le', '-'])
const v = run(['-i', f, '-an', '-vf', 'scale=96:54', '-pix_fmt', 'gray', '-f', 'rawvideo', '-']), S = 96 * 54
const diff = (n) => { let d = 0; for (let i = 0; i < S; i++) d += Math.abs(v[n * S + i] - v[(n - 1) * S + i]); return d / S }
const rms = (t) => { let s = 0; const n = Math.round(t * 48000); for (let i = 0; i < 144; i++) s += (a.readInt16LE((n + i) * 2) / 32768) ** 2; return Math.sqrt(s / 144) }
for (const [name, b] of [['Reservas word', 52.5], ['Sala word', 53], ['Pedidos word', 53.5], ['Pagamentos word', 54.5], ['small bite', 57], ['bite 1', 17], ['bite 2', 18], ['bite 3', 19]]) {
  const t = b / 2; let bf = 0, bd = -1; for (let n = Math.round((t - 0.1) * 60); n <= (t + 0.1) * 60; n++) { const d = diff(n); if (d > bd) { bd = d; bf = n } }
  let bt = 0, br = -1; for (let x = t - 0.05; x < t + 0.05; x += 0.001) { const r = rms(x) - rms(x - 0.003); if (r > br) { br = r; bt = x } }
  console.log(name.padEnd(16), 'cue', t.toFixed(3), ' picture', (bf / 60).toFixed(3), ' sound', bt.toFixed(3))
}
