// Checks that every ticket's sentence is wholly in the frame from when it lands until the C arrives.
import puppeteer from 'puppeteer-core'
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { cue } from './timeline.mjs'
const s = createServer((q, r) => { try { r.setHeader('content-type', q.url.endsWith('.mjs') ? 'text/javascript' : q.url.endsWith('.css') ? 'text/css' : q.url.endsWith('.html') ? 'text/html' : 'font/woff2'); r.end(readFileSync('.' + q.url)) } catch { r.statusCode = 404; r.end() } })
await new Promise((ok) => s.listen(0, '127.0.0.1', ok))
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', networkEnabled: false })
const p = await b.newPage(); await p.goto(`http://127.0.0.1:${s.address().port}/index.html`); await p.waitForFunction('window.ready')
for (const f of ['landscape', 'vertical', 'square']) {
  const res = await p.evaluate(async (f, times) => {
    await setup(f); const { said } = await import('./film.mjs'), P = OffscreenCanvasRenderingContext2D.prototype, old = P.fillText; let log = []
    P.fillText = function (t, x, y) { const m = this.measureText(t), T = this.getTransform(); for (const a of [x - m.actualBoundingBoxLeft, x + m.actualBoundingBoxRight]) for (const c of [y - m.actualBoundingBoxAscent, y + m.actualBoundingBoxDescent]) { const q = T.transformPoint(new DOMPoint(a, c)); log.push([t, q.x, q.y]) } return old.apply(this, arguments) }
    const c = document.querySelector('canvas'), worst = {}
    for (let b = 8; b <= 16.6; b += 1 / 30) { log = []; still(f, b); for (const [t, x, y] of log) { const i = said.findIndex((v) => v.startsWith(t) || v.endsWith(t)); if (i < 0 || b < times[i]) continue; worst[said[i]] = Math.min(worst[said[i]] ?? 1e9, x, y, c.width - x, c.height - y) } }
    P.fillText = old; return worst
  }, f, cue.tickets)
  const v = Object.entries(res).sort((a, z) => a[1] - z[1]); console.log(f, v.length, 'sentences, closest to the edge:', v.slice(0, 3).map(([t, d]) => `${t} ${d.toFixed(0)}px`).join(' | '))
}
await b.close(); s.close()
