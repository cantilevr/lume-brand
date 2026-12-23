// Prints each stem's level in every two beats, since nobody can hear a script.
import { readFileSync } from 'node:fs'
const b = readFileSync('out/music.wav'), SR = 48000
const rows = []
for (let bar = 0; bar < 34; bar++) { let s = 0, pk = 0, n = 0; for (let i = bar * SR; i < (bar + 1) * SR && 44 + i * 4 + 2 < b.length; i++) { const v = b.readInt16LE(44 + i * 4) / 32768; s += v * v; n++; pk = Math.max(pk, Math.abs(v)) } rows.push(`beat ${String(bar * 2).padStart(2)}  rms ${(10 * Math.log10(s / n)).toFixed(1)}  peak ${(20 * Math.log10(pk)).toFixed(1)}`) }
console.log(rows.join('\n'))
