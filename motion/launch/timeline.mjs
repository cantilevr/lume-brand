// Every cue of the film, in beats. The picture and the music both read it, so they can't drift apart.
export const BPM = 120
export const SPB = 60 / BPM
export const END = 68
const seq = (n, start, step) => Array.from({ length: n }, (_, i) => start + i * step)

export const cue = {
  // 1. "Gerir um restaurante é difícil." The ball lands on each word.
  hook: { gerir: 1, um: 2, restau: 3, rante: 4, e: 5, difi: 6, cil: 7, stop: 7.5 },
  // 2. Service piles up: quarters, then eighths, then sixteenths.
  tickets: [...seq(4, 8, 1), ...seq(4, 12, 0.5), ...seq(8, 14, 0.25)],
  // 3. Silence, then the C eats it all.
  silence: 16,
  bites: [17, 18, 19],
  // 4. The drop.
  drop: { com: 20, a: 21, canja: 22, e: 24, can: 24.5, ja: 25, stop: 26, grow: 27 },
  // 5. Ementa.
  menu: { start: 28, words: seq(6, 28, 0.5), phone: 30, strike: 32, flip: 33, price: 34, add: 35, out: 36, ripple: seq(11, 37, 0.25) },
  // 6. Reservas: every table plays its own note.
  room: { start: 40, words: seq(5, 40, 0.5), tables: seq(12, 42, 0.5), full: 48, collapse: 51 },
  // 7. Everything else, two words a beat.
  names: seq(8, 52, 0.5),
  // 8. The bite (board I) and the logo.
  logo: { start: 56, bite: 57, back: 57.4, chew: [58, 58.5], spit: 59, land: 60, refill: 60.5, snap: 61, slogan: 62, address: 64 },
  // "É canja." always comes with the same three notes, on the home chord.
  canja: [24, 36, 48, 62],
}
