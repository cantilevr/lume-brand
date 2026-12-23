// node render.mjs [--stills] [--only=landscape] [--beats=1,2.5] [--from=20 --to=24]
import { spawn, execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'
import puppeteer from 'puppeteer-core'
import ffmpeg from 'ffmpeg-static'
import { END, SPB } from './timeline.mjs'

const root = import.meta.dirname, out = join(root, 'out'), FPS = 60, SAMPLES = 6
const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1]
const sizes = { landscape: [1920, 1080], vertical: [1080, 1920], square: [1080, 1080] }
const wanted = arg('only') ? arg('only').split(',') : Object.keys(sizes)
const sinks = new Map()
const types = { '.html': 'text/html', '.mjs': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' }
const server = createServer((q, r) => {
  const path = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname))
  if (q.method === 'POST') { q.pipe(sinks.get(path.slice(1)).stdin, { end: false }); q.on('end', () => r.end()); return }
  try { r.setHeader('content-type', types[extname(path)] ?? 'application/octet-stream'); r.end(readFileSync(join(root, path))) } catch { r.statusCode = 404; r.end() }
})
await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
const url = `http://127.0.0.1:${server.address().port}`
// Its network log would keep a copy of every frame sent, which is what once filled the memory.
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', protocolTimeout: 0, networkEnabled: false, args: ['--force-color-profile=srgb'] })
const open = async (f) => { const p = await browser.newPage(); p.on('pageerror', (e) => console.error(f, e.message ?? e)); await p.goto(`${url}/index.html`); await p.waitForFunction('window.ready'); await p.evaluate((x) => setup(x), f); if ((await p.evaluate('float')) !== 'float16') throw new Error('This Chrome has no float16 canvas'); return p }
// Stops everything if this program and what it started ever hold more than LIMIT.
const LIMIT = 3e6 // kB
let most = 0
const watch = setInterval(() => {
  const all = execFileSync('ps', ['-axo', 'pid=,ppid=,rss=,comm=']).toString().trim().split('\n').map((l) => l.trim().split(/\s+/).map((v, i) => (i < 3 ? Number(v) : v)))
  const mine = new Set([process.pid]); let grew = true
  while (grew) { grew = false; for (const [pid, parent] of all) if (mine.has(parent) && !mine.has(pid)) { mine.add(pid); grew = true } }
  const kb = all.reduce((t, [pid, , rss]) => t + (mine.has(pid) ? rss : 0), 0)
  if (process.argv.includes('--memory')) console.log((kb / 1e6).toFixed(2), 'GB:', all.filter((r) => mine.has(r[0]) && r[2] > 80000).map((r) => `${String(r[3]).split('/').pop().slice(-22)} ${(r[2] / 1e3).toFixed(0)}`).join(', '))
  most = Math.max(most, kb)
  if (kb > LIMIT) { console.error(`Stopped: ${(kb / 1e6).toFixed(1)} GB in use`); for (const s of sinks.values()) s.kill('SIGKILL'); browser.process()?.kill('SIGKILL'); process.exit(1) }
}, 400)
mkdirSync(out, { recursive: true })
try {
  if (process.argv.includes('--stills')) {
    const beats = (arg('beats') ?? '1.1,4.2,7.8,11,15.9,16.8,17,17.8,19.1,21.1,25.1,27.6,30,32.5,34.2,35.3,36.2,38.2,39.8,41.5,44.2,47.6,48.6,49.1,51.5,52.4,54.9,56.7,57,57.5,59.5,60.1,61,67').split(',').map(Number)
    for (const f of wanted) { const p = await open(f); rmSync(join(out, 'stills', f), { recursive: true, force: true }); mkdirSync(join(out, 'stills', f), { recursive: true })
      for (const [i, b] of beats.entries()) { const d = await p.evaluate((x, y) => { still(x, y); return document.querySelector('canvas').toDataURL('image/jpeg', 0.9) }, f, b); writeFileSync(join(out, 'stills', f, `${String(i).padStart(3, '0')}.jpg`), Buffer.from(d.split(',')[1], 'base64')) } }
  } else {
    // One page and one encoder at a time: running many at once has filled a whole Mac's memory.
    const last = Math.round((arg('to') ?? END) * SPB * FPS), first = Math.round((arg('from') ?? 0) * SPB * FPS), CHUNK = 60
    for (const f of wanted) {
      const [w, h] = sizes[f], file = join(out, `canja-launch-${f}${arg('to') || arg('from') ? '-part' : ''}.mp4`), began = Date.now()
      const ff = spawn(ffmpeg, ['-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-r', FPS, '-i', '-', '-ss', first / FPS, '-i', join(out, 'music.wav'), '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-threads', '4', '-preset', 'medium', '-crf', '15', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-af', 'volume=-1.5dB', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-t', (last - first) / FPS, file], { stdio: ['pipe', 'inherit', 'inherit'] })
      const done = new Promise((ok, no) => ff.on('exit', (c) => (c ? no(new Error('ffmpeg ' + c)) : ok())))
      sinks.set(f, ff)
      for (let n = first; n < last; n += CHUNK) {
        const p = await open(f)
        await p.evaluate((...a) => shoot(...a), f, n, Math.min(last, n + CHUNK), FPS, SAMPLES, `${url}/${f}`)
        await p.close()
      }
      ff.stdin.end(); await done
      console.log(`${file}  ${((Date.now() - began) / 1000).toFixed(0)} s, at most ${(most / 1e6).toFixed(1)} GB`)
    }
  }
  clearInterval(watch)
} catch (e) { console.error(e); process.exitCode = 1 }
// Leaves by itself: a handle Chrome or ffmpeg forgets has kept a finished render waiting for ever.
const quit = () => process.exit()
setTimeout(() => { browser.process()?.kill('SIGKILL'); quit() }, 5000)
await browser.close(); quit()
