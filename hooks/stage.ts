import type { ClientModule, ClientSurface } from 'claude-code'

import type { Act, Beat, Bot, Kind, Season, Show } from '../types'

// One art pixel is 2 x 2 CSS px. The desktop's cell is about 7.8 x 16 px.
const UX = 2 / 7.8
const UY = 2 / 16
const MS = 100

const BODY = 'clawd_body'
const INK = '#1b1918'
const PAPER = '#ecdfc6'
const GREY = '#8d8a85'
const DARK = '#3a3836'
const RED = '#e5534b'
const GREEN = '#57ab5a'
const BLUE = '#4f9be8'
const GOLD = '#f2c14e'
const WOOD = '#b98350'
const HUES = ['#7fb2e5', '#8fcf7f', '#e6b84f', '#c59be6', '#ea8fa8', '#66cfc2']

export type Actor = { act: Act; at: number; x: number; hue: number; isWalking?: boolean; kind?: Kind; note?: string; fall?: number }
type Grid = { w: number; h: number; c: (string | undefined)[] }

const grid = (w: number, h: number): Grid => ({ w, h, c: new Array(w * h).fill(undefined) })
const px = (g: Grid, x: number, y: number, c: string) => {
  const X = Math.round(x)
  const Y = Math.round(y)
  if (X >= 0 && Y >= 0 && X < g.w && Y < g.h) g.c[Y * g.w + X] = c
}
const rect = (g: Grid, x: number, y: number, w: number, h: number, c: string) => {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(g, Math.round(x) + i, Math.round(y) + j, c)
}
/** `rows` drawn by a palette: one letter to a pixel, `.` for none. */
const art = (g: Grid, x: number, y: number, rows: string[], pal: Record<string, string>) =>
  rows.forEach((row, j) => [...row].forEach((k, i) => pal[k] !== undefined && px(g, x + i, y + j, pal[k]!)))

type Pose = { look?: number; up?: number; shut?: boolean; dead?: boolean; left?: number; right?: number; step?: number }

// 1 while a working Claude's body is on the low half of its bounce.
let dip = 0
// Set for the days a party hat is worn, and off where another hat is.
let hasHat = false
// The day's festival: it dresses Claude, and the box's edge while Claude rests.
let season: Season = ''

/** Claude, 12 wide and 8 tall, standing on `foot`. */
const claude = (g: Grid, x: number, foot: number, p: Pose = {}) => {
  const top = foot - 8 + dip
  rect(g, x + 2, top, 8, 6, BODY)
  rect(g, x, top + 3 + (p.left ?? 0), 2, 2, BODY)
  rect(g, x + 10, top + 3 + (p.right ?? 0), 2, 2, BODY)
  ;[2, 4, 7, 9].forEach((lx, i) => rect(g, x + lx, top + 6, 1, p.step !== undefined && (i + p.step) % 2 ? 1 : 2 - dip, BODY))
  if (season === 'holi') for (const [i, [sx, sy]] of ([[2, 0], [5, 1], [8, 0], [4, 4], [7, 4], [2, 3], [9, 5]] as const).entries()) rect(g, x + sx, top + sy, sx % 3 ? 2 : 1, 1, HUES[(i * 2 + 1) % 6]!)
  if (hasHat && season === 'christmas') art(g, x + 1, top - 4, ['....RRR...', '..RRRRRR..', '.RRRRRRRR.', 'WWWWWWWWWW'], { R: RED, W: '#f4f1ea' })
  if (hasHat && season === 'christmas') rect(g, x + 9, top - 4, 2, 2, '#f4f1ea')
  if (hasHat && season !== 'christmas') art(g, x + 3, top - 5, ['..Y..', '..V..', '.VYV.', '.YVY.', 'VVYVV'], { V: '#c86bd9', Y: GOLD })
  const look = p.look ?? 0
  const eye = top + 2 + (p.up ?? 0)
  for (const ex of [3, 8]) {
    if (p.shut) rect(g, x + ex, eye + 1, 1, 1, INK)
    else rect(g, x + ex + look, eye, 1, 2, p.dead ? PAPER : INK)
  }
}

/** A subagent, 7 wide and 5 tall, with a small tool in hand. */
const mini = (g: Grid, b: Actor, floor: number, t: number) => {
  // Still coming down: a parachute in its own colour, swinging a little.
  const fall = Math.round(b.fall ?? 0)
  const foot = floor - fall
  if (fall > 0) {
    const cx = Math.round(b.x) - 2 + Math.round(Math.sin(t / 5))
    art(g, cx, foot - 15, ['...CCCCC...', '.CCWWCWWCC.', 'CCWWCCCWWCC', 'C.C.C.C.C.C'], { C: HUES[b.hue % HUES.length]!, W: '#ffffff' })
    for (let i = 0; i < 4; i++) { px(g, cx + 1 + i, foot - 11 + i * 1.3, GREY); px(g, cx + 9 - i, foot - 11 + i * 1.3, GREY) }
  }
  const c = HUES[b.hue % HUES.length]!
  const busy = b.act !== 'done'
  const hop = busy ? (Math.floor((t + b.hue * 3) / 4) % 2 ? 1 : 0) : Math.floor(t / 2) % 3
  const x = Math.round(b.x)
  const top = foot - 5 - (busy ? 0 : hop)
  rect(g, x + 1, top, 5, 4, c)
  px(g, x, top + 2 - (busy ? hop : 1), c)
  px(g, x + 6, top + 2 - (busy ? 1 - hop : 1), c)
  for (const [i, lx] of [1, 3, 5].entries()) if (!b.isWalking || (i + Math.floor(t / 2)) % 2) px(g, x + lx, top + 4, c)
  if ((t + b.hue * 7) % 37 > 1) for (const ex of [2, 4]) px(g, x + ex, top + 1, INK)
  if (b.kind === 'scout') { rect(g, x, top - 1, 7, 1, WOOD); rect(g, x + 2, top - 2, 3, 1, WOOD) }
  if (b.kind === 'planner') { rect(g, x + 1, top - 1, 6, 1, RED); rect(g, x + 2, top - 2, 3, 1, RED) }
  if (b.kind === 'star') spark(g, x + 3, top - 3, Math.floor(t / 4) % 2 === 0, BLUE)
  if (!busy && b.isWalking !== true) return
  if (!busy) { rect(g, x + 1, top - 5, 5, 4, PAPER); rect(g, x + 2, top - 4, 3, 1, GREEN); rect(g, x + 2, top - 2, 2, 1, GREY); return }
  if (b.isWalking) return
  const k = x + 8
  const y = foot - 6
  const f = Math.floor(t / 3)
  switch (b.act) {
    case 'read':
      art(g, k, y + 2, ['PPP', 'PGP', 'PPP'], { P: PAPER, G: f % 2 ? GREY : PAPER }); break
    case 'search':
      art(g, k + (f % 2), y + 1, ['.GG.', 'GBBG', '.GG.', '...G'], { G: GREY, B: '#bfe0ff' }); break
    case 'edit':
      art(g, k + (f % 2), y + 1, ['..R', '.Y.', 'Y..'], { R: RED, Y: GOLD }); rect(g, k - 1, foot - 1, 1 + (f % 4), 1, GREEN); break
    case 'bash': case 'test': case 'git': case 'install': case 'python': case 'trash': case 'table':
      rect(g, k, y + 1, 5, 4, DARK); rect(g, k + 1, y + 2, 1 + (f % 3), 1, GREEN); break
    case 'web': case 'browse': case 'plug':
      art(g, k, y + 1, ['.B.', 'BWB', '.B.'], { B: BLUE, W: f % 2 ? GREEN : BLUE }); break
    case 'write':
      rect(g, k, y + 1, 4, 5, PAPER); rect(g, k + 1, y + 2 + (f % 3), 2, 1, GREY); break
    case 'oops':
      // Its step failed.
      if (f % 4 < 3) { rect(g, x + 2, top - 9, 2, 4, RED); rect(g, x + 2, top - 4, 2, 1, RED) }
      break
    default:
      for (let i = 0; i <= f % 3; i++) px(g, x + 1 + i * 2, top - 2, GREY)
  }
}

const spark = (g: Grid, x: number, y: number, on: boolean, c = GOLD) => {
  px(g, x, y, c)
  if (on) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) px(g, x + i, y + j, c)
}

/** Small figures: digits, `+` and `-`. */
const figures = (g: Grid, x: number, y: number, said: string, c: string) => {
  const font: Record<string, string[]> = {
    '0': ['III', 'I.I', 'I.I', 'I.I', 'III'], '-': ['...', '...', 'III', '...', '...'],
    '+': ['...', '.I.', 'III', '.I.', '...'], '1': ['.I.', 'II.', '.I.', '.I.', 'III'], '2': ['III', '..I', 'III', 'I..', 'III'],
    '3': ['III', '..I', '.II', '..I', 'III'], '4': ['I.I', 'I.I', 'III', '..I', '..I'], '5': ['III', 'I..', 'III', '..I', 'III'],
    '6': ['III', 'I..', 'III', 'I.I', 'III'], '7': ['III', '..I', '..I', '.I.', '.I.'], '8': ['III', 'I.I', 'III', 'I.I', 'III'],
    '9': ['III', 'I.I', 'III', '..I', 'III'],
  }
  ;[...said].forEach((k, i) => art(g, x + i * 4, y, font[k]!, { I: c }))
}
const count = (g: Grid, x: number, y: number, n: number) => figures(g, x, y, `+${Math.min(9, n)}`, GREY)
/** What an edit came to, above its page: lines added in green, lines taken away in red. */
const diffstat = (g: Grid, X: number, y: number, size: readonly [number, number]) => {
  const plus = size[0] > 0 ? `+${Math.min(999, size[0])}` : ''
  const minus = size[1] > 0 ? `-${Math.min(999, size[1])}` : ''
  const gap = plus !== '' && minus !== '' ? 2 : 0
  const x = X - 2 - (plus.length + minus.length) * 4 - gap
  figures(g, x, y, plus, GREEN)
  figures(g, x + plus.length * 4 + gap, y, minus, RED)
}

/** Acts whose props come up out of the box as the act begins. */
const RISES = new Set<Act>(['write', 'read', 'search', 'edit', 'bash', 'test', 'git', 'web', 'browse', 'plug', 'plan', 'wait', 'compact', 'stop', 'ship', 'mail', 'film', 'paint', 'trash', 'table', 'calendar', 'notes', 'photo'])
const RISE = [20, 13, 7, 3, 1]

/** Acts that move the whole body themselves. */
const LOW = new Set<Act>(['listen', 'party', 'pass', 'done', 'fail', 'oops', 'stop', 'think'])

/** A second way to play the commonest acts, on every other turn; false for an act with only one. */
const second = (g: Grid, act: Act, X: number, F: number, a: number, blink: boolean): boolean => {
  const f = Math.floor(a / 2)
  const tap = f % 2
  switch (act) {
    case 'read': {
      // The paper, with reading glasses.
      const turn = a % 44
      claude(g, X, F, { look: -1, up: Math.floor(a / 11) % 2, left: -1, shut: blink })
      art(g, X + 1, F - 7 + dip, ['PPP..PPP', 'P.PPPP.P', 'P.P..P.P', 'PPP..PPP'], { P: '#3f6fb0' })
      rect(g, X - 20, F - 17, 17, 17, PAPER)
      rect(g, X - 18, F - 15, 13, 2, INK)
      rect(g, X - 18, F - 11, 5, 5, '#8fb7d6'); rect(g, X - 18, F - 8, 5, 2, GREEN)
      for (let i = 0; i < 5; i++) rect(g, X - 11, F - 11 + i * 2, 6 - (i % 2), 1, GREY)
      for (let i = 0; i < 2; i++) rect(g, X - 18, F - 4 + i * 2, 5 - i, 1, GREY)
      rect(g, X - 12, F - 12, 1, 12, '#cfc4ac')
      if (turn < 6) rect(g, X - 20 + (5 - turn) * 3, F - 18, 3, 18, '#ffffff')
      return true
    }
    case 'search': {
      // A radar.
      claude(g, X, F, { look: -1, left: tap - 1, shut: blink })
      const cx = X - 14
      const cy = F - 11
      for (let j = -10; j <= 10; j++) for (let i = -10; i <= 10; i++) {
        const r = Math.hypot(i, j)
        if (r <= 10.3) px(g, cx + i, cy + j, r > 9.2 ? GREY : Math.abs(r - 5) < 0.45 ? '#2f6b43' : '#173a25')
      }
      for (let k = 0; k < 4; k++) {
        const w2 = a * 0.22 - k * 0.12
        for (let r = 0; r < 9; r++) px(g, cx + Math.cos(w2) * r, cy + Math.sin(w2) * r, k === 0 ? '#8df0a4' : '#3f8f5a')
      }
      for (const [w2, r] of [[0.8, 6], [2.6, 4], [4.4, 7]] as const) {
        const since = (((a * 0.22 - w2) % 6.283) + 6.283) % 6.283
        if (since < 3) rect(g, cx + Math.cos(w2) * r, cy + Math.sin(w2) * r, since < 1 ? 2 : 1, since < 1 ? 2 : 1, GOLD)
      }
      return true
    }
    case 'edit': {
      // Carving it in stone.
      const hit = a % 8 < 2
      claude(g, X, F, { look: -1, left: hit ? 0 : -3, shut: blink })
      rect(g, X - 21, F - 16, 13, 16, '#a9a49b'); rect(g, X - 20, F - 18, 11, 2, '#a9a49b'); rect(g, X - 21, F - 16, 1, 16, '#c9c4ba')
      const cut = Math.floor(a / 8) % 26
      for (let k = 0; k < Math.min(20, cut); k++) rect(g, X - 19 + (k % 5) * 2, F - 14 + Math.floor(k / 5) * 3, k % 3 ? 2 : 1, 1, '#5d5952')
      art(g, X - 8, F - 9, ['.GG', 'GG.'], { G: GOLD })
      if (hit) { rect(g, X - 5, F - 10, 3, 4, '#77818c'); rect(g, X - 2, F - 8, 3, 1, WOOD); spark(g, X - 9, F - 10, true) }
      else { rect(g, X - 3, F - 15, 4, 3, '#77818c'); rect(g, X, F - 12, 1, 6, WOOD) }
      const q = a % 8
      for (let i = 0; i < 3; i++) if (q < 6) px(g, X - 9 - i * 2 + q * (i - 1), F - 11 - q * 1.4 + q * q * 0.45, '#c9c4ba')
      return true
    }
    case 'write': {
      // A quill on a scroll.
      const n = a % 60
      const row = Math.min(3, Math.floor(n / 13))
      const col = Math.min(11, n - row * 13)
      claude(g, X, F, { look: -1, left: tap - 2, shut: blink })
      rect(g, X - 20, F - 14, 16, 13, PAPER)
      for (const y of [F - 16, F - 2]) { rect(g, X - 21, y, 18, 2, '#d8c69e'); rect(g, X - 22, y, 1, 2, WOOD); rect(g, X - 3, y, 1, 2, WOOD) }
      for (let j = 0; j <= row; j++) for (let i = 0; i < (j < row ? 12 : col); i++) if ((i * 3 + j) % 7 > 0) px(g, X - 18 + i, F - 12 + j * 3 + ((i + j) % 2 ? 0 : -1) * (i % 3 ? 0 : 1), INK)
      art(g, X - 18 + col, F - 18 + row * 3 + tap, ['....WW', '...WWW', '..WWW.', '.GWW..', '.G....', 'K.....'], { W: '#8fb7d6', G: GREY, K: INK })
      return true
    }
    case 'bash': {
      // A big old machine with a lever.
      const c = a % 26
      const down = c < 7
      claude(g, X, F, { look: -1, left: down ? 1 : -2, shut: blink })
      rect(g, X - 25, F - 15, 19, 15, '#77818c'); rect(g, X - 25, F - 15, 19, 1, '#a3adb8'); rect(g, X - 24, F - 13, 11, 6, INK)
      for (let i = 0; i < 9; i++) px(g, X - 23 + i, F - 10 + Math.round(Math.sin((i + a) * 0.9) * 1.6), GREEN)
      for (let i = 0; i < 3; i++) rect(g, X - 11, F - 13 + i * 3, 2, 2, (f + i) % 3 === 0 ? [RED, GOLD, GREEN][i]! : DARK)
      for (const [gx, s2] of [[X - 21, 0], [X - 15, 1]] as const) art(g, gx, F - 6, (f + s2) % 2 ? ['.G.G.', 'GGGGG', '.GDG.', 'GGGGG', '.G.G.'] : ['..G..', '.GGG.', 'GGDGG', '.GGG.', '..G..'], { G: GOLD, D: DARK })
      rect(g, X - 22, F - 18, 3, 3, '#77818c')
      for (let i = 0; i < 3; i++) { const q = (a + i * 5) % 15; if (q < 12) rect(g, X - 22 + Math.round(Math.sin(q / 3)), F - 20 - q * 0.8, q > 5 ? 3 : 2, 2, GREY) }
      if (down) { rect(g, X - 6, F - 5, 4, 1, GREY); rect(g, X - 3, F - 6, 3, 3, RED) }
      else { rect(g, X - 5, F - 10, 1, 6, GREY); rect(g, X - 6, F - 13, 3, 3, RED) }
      return true
    }
    case 'test': {
      // Whack a bug.
      const c = a % 16
      const hole = [1, 0, 2, 1, 2, 0][Math.floor(a / 16) % 6]!
      const hx = X - 24 + hole * 7
      const isHit = c > 9
      claude(g, X, F, { look: -1, left: isHit ? 1 : -3, shut: blink })
      const high = isHit ? Math.max(0, 3 - (c - 10)) : Math.min(6, c * 2)
      if (high > 0) art(g, hx, F - 2 - high, ['L...L', '.GGG.', 'GKGKG', 'GGGGG', '.GGG.', '.GGG.'].slice(0, high), { G: GREEN, K: INK, L: '#3f7f43' })
      for (let i = 0; i < 3; i++) rect(g, X - 25 + i * 7, F - 2, 7, 2, i % 2 ? '#8a6238' : WOOD)
      if (isHit) { rect(g, hx - 1, F - 8, 7, 4, RED); rect(g, hx + 6, F - 6, X - hx - 6, 1, WOOD); if (c < 13) { spark(g, hx - 2, F - 10, true); spark(g, hx + 6, F - 11, false) } }
      else { rect(g, X - 6, F - 20, 7, 4, RED); rect(g, X - 3, F - 16, 1, 10, WOOD) }
      return true
    }
    case 'git': {
      // A tree that puts out branches.
      const n = Math.min(30, a % 54)
      claude(g, X, F, { look: -1, left: tap - 1, shut: blink })
      const trunk = Math.min(16, n)
      rect(g, X - 14, F - trunk, 2, trunk, WOOD)
      const limbs = [[-1, 6, 6], [1, 9, 5], [-1, 12, 5], [1, 14, 3]] as const
      limbs.forEach(([side, at, long], i) => {
        const grown = Math.max(0, Math.min(long, n - at))
        for (let k = 0; k < grown; k++) px(g, X - 13 + side * (k + 1), F - at - Math.floor(k / 2), WOOD)
        if (grown === long) art(g, X - 14 + side * (long + 1), F - at - Math.floor(long / 2) - 2, ['.L.', 'LLL', '.L.'], { L: [GREEN, BLUE, GOLD, GREEN][i]! })
      })
      if (n > 16) art(g, X - 16, F - 20, ['.LLLL.', 'LLLLLL', '.LLLL.'], { L: GREEN })
      return true
    }
    case 'web': {
      // A dish, listening.
      claude(g, X, F, { look: -1, left: tap - 1, shut: blink })
      rect(g, X - 12, F - 6, 2, 6, GREY); rect(g, X - 15, F - 1, 8, 1, GREY)
      art(g, X - 17, F - 16, ['W.........', 'WW........', 'PWW.......', 'PPWW......', 'PPPWWW....', '.PPPPWWW..', '.PPPPPPWWW', '..PPPPPPP.', '....PPPP..'], { P: '#b9c2cc', W: '#7d8893' })
      rect(g, X - 11, F - 16, 2, 2, RED)
      for (let k = 0; k < 3; k++) {
        const r = 4 + ((a + k * 5) % 15)
        for (let q = 0; q <= 6; q++) { const w2 = -2.7 + (q / 6) * 0.9; if (r < 14) px(g, X - 10 + Math.cos(w2 + 1.0) * r, F - 16 + Math.sin(w2 + 1.0) * r, r > 10 ? GREY : BLUE) }
      }
      return true
    }
    case 'install': {
      // A conveyor belt.
      claude(g, X, F, { look: -1, left: a % 14 < 4 ? -2 : 0, shut: blink })
      rect(g, X - 28, F - 5, 25, 2, GREY)
      for (let i = 0; i < 6; i++) px(g, X - 28 + ((i * 4 + a) % 25), F - 5, DARK)
      for (const lx of [X - 26, X - 16, X - 6]) rect(g, lx, F - 3, 2, 3, '#6b675f')
      for (let i = 0; i < 2; i++) {
        const bx = (a + i * 14) % 28
        if (bx < 20) { rect(g, X - 28 + bx, F - 12, 7, 7, [WOOD, '#9a7bd0'][(Math.floor((a + i * 14) / 28) + i) % 2]!); rect(g, X - 25 + bx, F - 12, 1, 7, GOLD) }
        else { const q = (bx - 20) / 8; rect(g, X - 8 + q * 10, F - 12 - Math.sin(q * 3.14) * 5, 5 - q * 3, 5 - q * 3, WOOD) }
      }
      return true
    }
    case 'wait': {
      // Gone fishing.
      const c = a % 90
      const bite = c > 62 && c < 74
      const caught = c >= 74
      claude(g, X, F, { look: -1, left: caught ? -3 : -1, up: caught ? -1 : 0, shut: blink })
      for (let i = 0; i < 13; i++) px(g, X - i, F - 6 - Math.floor(i * (caught ? 0.9 : 0.6)), WOOD)
      const ty = F - (caught ? 17 : 14)
      const float = caught ? ty + 4 : F - 3 + (bite ? f % 2 : Math.floor(a / 9) % 2 ? 0 : -1)
      for (let y = ty; y < float; y++) px(g, X - 13, y, GREY)
      for (let i = 0; i < 16; i++) if (Math.floor((i + Math.floor(a / 3)) / 2) % 2) px(g, X - 21 + i, F - 1, BLUE)
      if (caught) art(g, X - 16, float + (f % 2), ['..FF..', '.FFFF.', 'FKFFF.', '.FFFF.', '..FF..', 'F.FF.F'], { F: '#7fb2e5', K: INK })
      else { rect(g, X - 14, float, 3, 1, RED); rect(g, X - 14, float + 1, 3, 1, '#ffffff'); if (bite) spark(g, X - 13, F - 9, f % 2 === 0) }
      return true
    }
    case 'done': {
      // Holds up a cup.
      const j = [0, 2, 3, 3, 2, 0][a % 12] ?? 0
      hasHat = false
      claude(g, X, F - j, { left: -3, right: -3, shut: a % 12 > 5 })
      art(g, X + 1, F - 15 - j, ['.YYYYYY.', 'YYWYYYYY', 'Y.WYYY.Y', '.YYYYYY.', '..YYYY..', '...YY...', '..DDDD..'].map(r => `.${r}.`), { Y: GOLD, W: '#fff3c4', D: WOOD })
      for (let i = 0; i < 6; i++) spark(g, X - 4 - ((i * 9) % 22), F - 22 + ((i * 7 + a) % 20), (a + i) % 4 < 2, HUES[i]!)
      return true
    }
    case 'skill': {
      // A bubbling cauldron.
      claude(g, X, F, { look: -1, left: tap - 2, shut: blink })
      art(g, X - 18, F - 10, ['.KKKKKKKKKK.', 'KKKKKKKKKKKK', '.KKKKKKKKKK.', 'KKKKKKKKKKKK', 'KKHKKKKKKKKK', 'KKHKKKKKKKKK', '.KKKKKKKKKK.', '..KKKKKKKK..'], { K: '#4d5560', H: '#8b96a3' })
      rect(g, X - 17, F - 11, 10, 2, '#a06bd6')
      for (let i = 0; i < 3; i++) art(g, X - 18 + i * 4, F - 3, (f + i) % 2 ? ['.R.', 'RYR', 'YYY'] : ['...', '.R.', 'RYR'], { R: RED, Y: GOLD })
      const q = Math.sin(a / 4) * 3
      for (let i = 0; i < 9; i++) px(g, X - 1 - i * 0.7, F - 5 - i * 1.1 - (q > 0 ? 0 : 1), WOOD)
      for (let i = 0; i < 5; i++) { const r = (a + i * 5) % 22; if (r < 18) rect(g, X - 17 + ((i * 7) % 10) + Math.sin(r / 3), F - 13 - r * 0.7, r > 9 ? 1 : 2, r > 9 ? 1 : 2, ['#c59be6', '#8fcf7f', '#ea8fa8'][i % 3]!) }
      return true
    }
    case 'mail': {
      // By pigeon.
      const c = a % 50
      const fly = Math.max(0, c - 16)
      const bx = X - 14 - fly * 0.9
      const by = F - 8 - Math.min(13, fly * 0.7) - (fly > 0 ? f % 2 : 0)
      claude(g, X, F, { look: -1, left: c > 14 && c < 36 ? -3 + tap : -1, up: fly > 8 ? -1 : 0, shut: blink })
      const bird = { G: '#b4bcc8', D: '#7f8a99', K: INK, Y: GOLD, N: '#66a58f' }
      if (fly === 0) art(g, bx, by + (c % 8 < 2 ? 1 : 0), ['.GG....', 'YKG....', '.NN....', '.GGGG..', '.GGDDDD', '..GGG..', '..Y.Y..'], bird)
      else art(g, bx, by, f % 2 ? ['...DD..', '.GG.DD.', 'YKGGDGG', '..GGGG.', '...G...'] : ['.GG....', 'YKGGGGG', '..GDDG.', '...DD..', '...D...'], bird)
      rect(g, bx + (fly === 0 ? -4 : 1), by + (fly === 0 ? 3 : 5), 5, 3, PAPER); px(g, bx + (fly === 0 ? -2 : 3), by + (fly === 0 ? 4 : 6), RED)
      return true
    }
    case 'ship': {
      // A parcel goes up under a balloon.
      const c = a % 56
      const size = Math.min(1, c / 14)
      const up = c < 18 ? 0 : Math.round((c - 18) * 0.7)
      const sway = c < 18 ? 0 : Math.round(Math.sin(c / 5))
      claude(g, X, F, { look: -1, left: c < 18 ? tap - 1 : -3 + tap, up: up > 5 ? -1 : 0, shut: blink })
      const cx = X - 13 + sway
      const cy = F - 13 - up
      const r = 2 + size * 3.6
      for (let j = -7; j <= 7; j++) for (let i = -7; i <= 7; i++) if (Math.hypot(i, j * 0.9) <= r) px(g, cx + i, cy + j, i < -r * 0.35 && j < 0 ? '#ff9a8f' : Math.abs(i) < 2 ? PAPER : RED)
      rect(g, cx, cy + r, 1, Math.max(1, 8 - r), GREY)
      rect(g, X - 16 + sway, F - 5 - up, 7, 5, WOOD); rect(g, X - 13 + sway, F - 5 - up, 1, 5, GOLD)
      return true
    }
    case 'think': {
      // Working it out on a chalkboard.
      const n = a % 64
      claude(g, X, F, { look: -1, left: n < 44 ? tap - 3 : -1, up: n < 44 ? 0 : -1, shut: blink })
      rect(g, X - 25, F - 20, 21, 15, WOOD); rect(g, X - 24, F - 19, 19, 13, '#2f5546')
      rect(g, X - 23, F - 5, 1, 5, WOOD); rect(g, X - 7, F - 5, 1, 5, WOOD)
      const chalk = ['WW...W...WWW..WWW', '.W..WWW....W.....', 'WWW..W....W...WWW', '.................', '.W....WW...W..WW.', 'W.W..W......W...W', 'W.W...WW..WWWW.W.', '.W......W...W....', '.....WW....W...W.']
      const shown = Math.floor(n / 2.6)
      art(g, X - 23, F - 17, chalk.map(r => [...r].map((k, i) => (i <= shown ? k : '.')).join('')), { W: '#e9efe6' })
      if (n >= 46 && f % 2) spark(g, X - 2, F - 14, true)
      return true
    }
    case 'browse': {
      // Surfing.
      const y = F - 4 - Math.round(Math.sin(a / 5) * 1.6)
      claude(g, X - 1, y, { look: -1, left: Math.round(Math.sin(a / 5) * 2) - 1, right: -Math.round(Math.sin(a / 5) * 2) - 1, shut: blink })
      rect(g, X - 4, y, 17, 1, GOLD); px(g, X - 5, y - 1, GOLD); rect(g, X + 2, y, 3, 1, RED)
      for (let x = X - 28; x < X + 13; x++) {
        const top2 = F - 3 + Math.round(Math.sin(x / 4 + a / 3) * 1.2)
        for (let yy = Math.max(top2, x >= X - 4 ? y + 1 : 0); yy < F; yy++) px(g, x, yy, yy === top2 ? '#cfe6f7' : BLUE)
      }
      art(g, X - 26 + ((a / 3) % 5), F - 11, ['...WWW..', '..WBBBW.', '.WBB..WW', '.WBB...W', 'WBBB....', 'WBBBB...', 'BBBBBB..', 'BBBBBBBB'], { W: '#cfe6f7', B: BLUE })
      return true
    }
    case 'delegate': {
      // Conducting the bots.
      const beat = Math.floor(a / 4) % 4
      const lift = [-3, -1, 0, -2][beat]!
      claude(g, X, F, { look: -1, left: lift, right: [-1, -3, -2, 0][beat]!, shut: blink || a % 32 > 26 })
      for (let i = 0; i < 6; i++) px(g, X - 1 - i, F - 5 + lift - Math.round(i * [0.9, 0.4, -0.2, 0.6][beat]!), i === 5 ? '#ffffff' : WOOD)
      rect(g, X - 13, F - 8, 1, 8, GREY); rect(g, X - 15, F - 1, 5, 1, GREY)
      art(g, X - 17, F - 12, ['PPPP.PPPP', 'PIIP.PIIP', 'PPPP.PPPP', 'GGGGGGGGG'], { P: PAPER, I: INK, G: GREY })
      for (let i = 0; i < 4; i++) {
        const q = (a + i * 9) % 36
        art(g, X - 12 - q * 0.55, F - 14 - Math.sin(q / 4 + i) * 2 - q * 0.2, i % 2 ? ['.NN', '.N.', '.N.', 'NN.'] : ['.NNN', '.N.N', 'NN.N', '..NN'], { N: HUES[i]! })
      }
      return true
    }
    case 'oops': {
      // A banana skin.
      const c = Math.min(a, 15)
      const up = [0, 3, 6, 7, 6, 3][c] ?? 0
      if (c < 6) claude(g, X, F - up, { left: -3, right: -3, step: c % 2, up: -1 })
      else { rect(g, X + 1, F - 6, 10, 6, BODY); rect(g, X + 11, F - 5, 2, 1, BODY); rect(g, X + 11, F - 2, 2, 1, BODY); for (const ex of [4, 8]) art(g, X + ex - 1, F - 5, ['I.I', '.I.', 'I.I'], { I: INK }) }
      art(g, X - 7 - c * 0.8, F - 4 - (c < 8 ? Math.sin((c / 8) * Math.PI) * 5 : 0), ['..Y..', '.YYY.', 'YY.YY', 'Y...Y'], { Y: GOLD })
      if (c > 6) for (let i = 0; i < 3; i++) spark(g, X + 6 + Math.cos(a / 2 + i * 2.1) * 6, F - 10 + Math.sin(a / 2 + i * 2.1) * 2, false)
      return true
    }
    case 'fail': {
      // A cloud of its own.
      claude(g, X, F, { left: 2, right: 2, shut: a % 20 > 12, up: 1 })
      art(g, X - 1, F - 20 + (a % 16 < 8 ? 0 : 1), ['....GGGG.....', '..GGGGGGGG...', '.GGGGGGGGGGG.', 'GGGGGGGGGGGGG', '.DDDDDDDDDDD.'], { G: GREY, D: '#6b675f' })
      for (let i = 0; i < 6; i++) { const q = (a + i * 5) % 9; rect(g, X + i * 2, F - 14 + q, 1, 2, BLUE) }
      if (a % 26 < 3) art(g, X - 5, F - 15, ['..YY', '.YY.', 'YYYY', '..YY', '.YY.', '.Y..'], { Y: GOLD })
      return true
    }
    case 'compact': {
      // Sitting on the suitcase until it shuts.
      const c = a % 26
      const open = c < 16 ? 3 - Math.floor(c / 4) : 0
      const hop = c < 16 ? [0, 2, 3, 1][c % 4]! : 0
      claude(g, X - 6, F - 9 - open - hop, { left: hop > 1 ? -3 : 0, right: hop > 1 ? -3 : 0, shut: hop === 0 && c < 16 })
      rect(g, X - 12, F - 9 - open, 22, 3, '#a8683a'); rect(g, X - 12, F - 6, 22, 6, '#8a5230')
      if (open > 0) { rect(g, X - 11, F - 6 - open, 20, open, PAPER); for (let i = 0; i < 4; i++) rect(g, X - 14 + (i % 2) * 23, F - 6 - open + Math.floor(i / 2), 3, 1, HUES[i]!) }
      for (const lx of [X - 8, X + 4]) rect(g, lx, F - 7, 2, 3, GOLD)
      if (c > 16 && c < 22) { spark(g, X - 9, F - 11, true); spark(g, X + 11, F - 10, c % 2 === 0) }
      return true
    }
    case 'pass': {
      // Stamped.
      const down = a < 3 ? 6 - a * 3 : a < 6 ? 0 : Math.min(9, (a - 6) * 3)
      claude(g, X, F, { look: -1, left: down > 2 ? -3 : 0 })
      rect(g, X - 20, F - 2, 14, 2, PAPER); rect(g, X - 20, F, 14, 1, GREY)
      if (a >= 3) rect(g, X - 17, F - 2, 8, 1, GREEN)
      rect(g, X - 18, F - 6 - down, 10, 4, GREEN); rect(g, X - 17, F - 7 - down, 8, 1, '#3f7f43'); rect(g, X - 14, F - 12 - down, 2, 5, WOOD); rect(g, X - 15, F - 14 - down, 4, 3, WOOD)
      if (a >= 3 && a < 9) { spark(g, X - 22, F - 4, true, GREEN); spark(g, X - 5, F - 5, true, GREEN) }
      return true
    }
    case 'trash': {
      // Into the shredder.
      const c = a % 28
      claude(g, X, F, { look: -1, left: c < 5 ? -3 : -1, shut: blink })
      const gone = Math.min(9, Math.floor(c / 2))
      rect(g, X - 19, F - 21 + gone, 9, 9 - gone, PAPER)
      for (let i = 1; i < 8 - gone; i += 2) rect(g, X - 17, F - 21 + gone + i, 5, 1, GREY)
      rect(g, X - 22, F - 12, 15, 5, '#77818c'); rect(g, X - 20, F - 12, 11, 1, INK); px(g, X - 9, F - 9, f % 2 ? RED : GREEN)
      rect(g, X - 21, F - 7, 1, 7, GREY); rect(g, X - 9, F - 7, 1, 7, GREY)
      for (let i = 0; i < 5; i++) rect(g, X - 19 + i * 2, F - 7 + ((a + i * 3) % 3), 1, Math.min(5, 1 + Math.floor(c / 4)), i % 2 ? '#ffffff' : PAPER)
      return true
    }
    case 'python': {
      // The old phone game.
      claude(g, X, F, { look: -1, left: tap - 1, right: -tap, shut: blink })
      rect(g, X - 26, F - 19, 22, 19, '#5a6b52'); rect(g, X - 25, F - 18, 20, 15, '#a9c48b')
      const path: [number, number][] = []
      for (let x = 0; x < 9; x++) path.push([x, 1])
      for (let y = 2; y < 6; y++) path.push([8, y])
      for (let x = 7; x >= 0; x--) path.push([x, 5])
      for (let y = 4; y > 1; y--) path.push([0, y])
      const n = Math.floor(a / 2)
      for (let k = 0; k < 7 + (Math.floor(n / path.length) % 4); k++) { const [sx, sy] = path[(((n - k) % path.length) + path.length) % path.length]!; rect(g, X - 24 + sx * 2, F - 18 + sy * 2, 2, 2, k === 0 ? INK : '#2f3d2a') }
      const [ax, ay] = path[(Math.floor(n / 6) * 6 + 6) % path.length]!
      rect(g, X - 24 + ax * 2, F - 18 + ay * 2, 2, 2, RED)
      for (let i = 0; i < 3; i++) rect(g, X - 20 + i * 4, F - 2, 2, 1, i === f % 3 ? GOLD : DARK)
      return true
    }
    case 'plug': {
      // Two pieces that fit.
      const c = a % 26
      const d = Math.max(0, 9 - c)
      claude(g, X, F, { look: -1, left: d > 0 ? -1 : -3 + tap, shut: blink })
      rect(g, X - 26, F - 13, 10, 10, BLUE); rect(g, X - 16, F - 10, 3, 4, BLUE); rect(g, X - 23, F - 16, 4, 3, BLUE)
      rect(g, X - 16 + d, F - 13, 10, 10, GOLD); if (d > 0) rect(g, X - 16 + d, F - 10, 3, 4, '#a9822f'); else rect(g, X - 16, F - 10, 3, 4, BLUE)
      rect(g, X - 13 + d, F - 3, 4, 3, GOLD); rect(g, X - 25, F - 3, 3, 3, BLUE)
      if (d === 0 && c < 17) for (const [i, j] of [[-28, -14], [-4, -15], [-14, -18]] as const) spark(g, X + i, F + j, c % 4 < 2)
      return true
    }
    case 'film': {
      // Camera on a tripod.
      claude(g, X, F, { look: -1, left: tap - 1, shut: false })
      rect(g, X - 13, F - 9, 1, 9, GREY); for (let i = 0; i < 8; i++) { px(g, X - 13 - i * 0.6, F - 8 + i, GREY); px(g, X - 13 + i * 0.6, F - 8 + i, GREY) }
      rect(g, X - 18, F - 15, 12, 7, '#4d5560'); rect(g, X - 21, F - 14, 3, 5, '#77818c'); rect(g, X - 22, F - 13, 1, 3, '#bfe0ff')
      for (const [rx, ry] of [[X - 17, F - 21], [X - 11, F - 21]] as const) art(g, rx, ry, f % 2 ? ['.GGG.', 'GG.GG', 'G.G.G', 'GG.GG', '.GGG.'] : ['.GGG.', 'G.G.G', 'GGGGG', 'G.G.G', '.GGG.'], { G: '#77818c' })
      if (a % 12 < 7) rect(g, X - 8, F - 13, 1, 1, RED)
      for (let i = 0; i < 6; i++) for (const s2 of [-1, 1]) if (a % 6 < 4) px(g, X - 24 - i, F - 11.5 + s2 * (1 + i * 0.7), GOLD)
      return true
    }
    case 'paint': {
      // A roller on the wall.
      const c = a % 72
      const lane = Math.min(3, Math.floor(c / 18))
      const y = Math.min(14, (c % 18) * 0.9)
      claude(g, X, F, { look: -1, left: Math.round(y / 5) - 3, shut: blink })
      rect(g, X - 26, F - 19, 22, 19, '#efe7d8'); rect(g, X - 26, F - 19, 22, 1, GREY)
      for (let i = 0; i <= lane; i++) rect(g, X - 9 - i * 5, F - 18, 5, i < lane ? 18 : y + 2, HUES[(Math.floor(a / 72) + i) % 6]!)
      const rx = X - 10 - lane * 5
      rect(g, rx, F - 18 + y, 6, 3, '#ffffff'); rect(g, rx, F - 16 + y, 6, 1, GREY); rect(g, rx + 6, F - 17 + y, Math.max(1, X - rx - 6), 1, WOOD)
      return true
    }
    case 'table': {
      // Bars that grow.
      claude(g, X, F, { look: -1, left: tap - 1, shut: blink })
      rect(g, X - 27, F - 19, 1, 19, GREY); rect(g, X - 27, F - 1, 24, 1, GREY)
      const c = a % 50
      const tall = [5, 9, 7, 13, 16]
      tall.forEach((v, i) => { const q = Math.max(0, Math.min(1, (c - i * 5) / 7)); rect(g, X - 25 + i * 4, F - 1 - Math.round(v * q), 3, Math.round(v * q), HUES[i]!) })
      if (c > 28) for (let i = 0; i < Math.min(18, c - 28); i++) px(g, X - 24 + i, F - 9 - i * 0.62 - (i % 4 === 0 ? 1 : 0), RED)
      return true
    }
    case 'stop': {
      // A pause button.
      const press = a < 5 ? 1 : 0
      claude(g, X, F, { look: -1, left: press ? 1 : -1, shut: blink })
      for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) { const r = Math.hypot(i, j); if (r <= 8.3) px(g, X - 13 + i, F - 9 + j + press, r > 7.2 ? '#a93a34' : RED) }
      rect(g, X - 16, F - 13 + press, 2, 8, '#ffffff'); rect(g, X - 11, F - 13 + press, 2, 8, '#ffffff')
      return true
    }
    default:
      return false
  }
}

/** The note on a pass that comes after a failure. */
const AT_LAST = 'at last'

/** How many ways an act is played, in turn; two for the rest. The commonest have the most. */
const TAKES: Partial<Record<Act, number>> = { think: 5, test: 4, write: 4, browse: 3, bash: 3, edit: 3 }

/** The third version on, of the acts that have them. */
const third = (g: Grid, act: Act, take: number, X: number, F: number, a: number, blink: boolean, size: readonly [number, number] | undefined): boolean => {
  const f = Math.floor(a / 2)
  const tap = f % 2
  switch (`${act}${take}`) {
    case 'think2': {
      // A row of swinging balls.
      const s = Math.sin(a / 3.4)
      claude(g, X, F, { look: s < 0 ? -1 : 0, shut: blink })
      rect(g, X - 26, F - 19, 21, 1, GREY); rect(g, X - 26, F - 19, 1, 19, GREY); rect(g, X - 6, F - 19, 1, 19, GREY); rect(g, X - 27, F - 1, 23, 1, GREY)
      for (let i = 0; i < 5; i++) {
        const q = i === 0 ? Math.min(0, s) : i === 4 ? Math.max(0, s) : 0
        const x0 = X - 23 + i * 3
        const bx = x0 + q * 6
        const by = F - 7 - Math.abs(q) * 3
        for (let k = 0; k < 11; k++) px(g, x0 + 1 + (bx - x0) * (k / 11), F - 18 + (by - F + 18) * (k / 11), '#6f6b66')
        rect(g, bx, by, 3, 3, i === 0 || i === 4 ? BODY : '#9aa4b0'); px(g, bx, by, '#dfe6ee')
      }
      return true
    }
    case 'think3': {
      // Talking it over with a rubber duck.
      const c = a % 56
      const isHeard = c > 36
      const hop = isHeard && c < 42 ? [0, 2, 3, 3, 2, 0][c - 36]! : 0
      claude(g, X, F - (isHeard && c > 41 && c < 46 ? 2 : 0), { look: -1, left: isHeard ? -3 : -(Math.floor(a / 3) % 3), shut: blink })
      art(g, X - 21, F - 8 - hop, ['.....YYY..', '....YYKYOO', '....YYYYO.', 'Y...YYYY..', 'YY.YYYYYY.', 'YYYYWWYYY.', 'YYYYYWYYY.', '.YYYYYYY..'], { Y: GOLD, K: INK, O: '#ef8b3a', W: '#d9a436' })
      if (!isHeard) {
        rect(g, X - 11, F - 20, 15, 8, PAPER); rect(g, X + 1, F - 12, 2, 1, PAPER)
        for (let i = 0; i < 2; i++) for (let k = 0; k < Math.min(11, Math.max(0, c - i * 11)); k++) if (k % 5 !== 4) px(g, X - 9 + k, F - 18 + i * 3, INK)
      } else {
        art(g, X + 3, F - 18, ['.YYY.', 'YYWYY', 'YYYYY', '.YYY.', '..G..'], { Y: GOLD, W: '#ffffff', G: GREY })
        for (const [i, j] of [[0, -20], [10, -20], [-1, -15], [11, -15]] as const) if (c % 4 < 2) px(g, X + i, F + j, GOLD)
      }
      return true
    }
    case 'think4': {
      // A crystal ball.
      claude(g, X, F, { look: -1, left: -2 + tap, right: -1 - tap, shut: blink })
      const cx = X - 13
      const cy = F - 11
      for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) {
        const r = Math.hypot(i, j)
        if (r > 8.3) continue
        const band = Math.floor((Math.atan2(j, i) * 1.9 + r * 0.55 - a / 7) % 6 + 6) % 6
        px(g, cx + i, cy + j, r > 7.3 ? '#8f7fd0' : band < 2 ? '#c59be6' : band < 4 ? '#7a5cc0' : '#5f94cf')
      }
      rect(g, cx - 4, cy - 5, 2, 1, '#ffffff'); px(g, cx - 5, cy - 4, '#ffffff')
      if (a % 40 > 24) art(g, cx - 2, cy - 2, ['.Y.Y.', 'YYYYY', 'YYYYY', '.YYY.', '..Y..'], { Y: GOLD })
      rect(g, cx - 5, F - 3, 11, 1, GOLD); rect(g, cx - 6, F - 2, 13, 2, WOOD)
      return true
    }
    case 'test2': {
      // The strongman's bell at the fair.
      const c = a % 32
      const isDown = c >= 9 && c < 15
      const rise = c < 9 ? 0 : c < 15 ? (c - 9) / 5 : c < 20 ? 1 : Math.max(0, 1 - (c - 20) / 9)
      claude(g, X, F, { look: -1, left: isDown ? 1 : c < 9 ? -3 : -1, up: rise === 1 ? -1 : 0, shut: blink })
      rect(g, X - 20, F - 24, 5, 24, WOOD); rect(g, X - 18, F - 23, 1, 21, INK)
      for (let i = 0; i < 6; i++) rect(g, X - 22, F - 4 - i * 3, 1, 1, [GREEN, GREEN, GOLD, GOLD, RED, RED][i]!)
      rect(g, X - 20, F - 28, 5, 3, GOLD); rect(g, X - 18, F - 29, 1, 1, GOLD)
      rect(g, X - 19, F - 4 - rise * 19, 3, 2, RED)
      rect(g, X - 14, F - 2, 6, 2, GREY)
      if (isDown) { rect(g, X - 12, F - 6, 5, 4, '#77818c'); rect(g, X - 7, F - 5, 7, 1, WOOD) }
      else { rect(g, X - 3, F - 19, 5, 4, '#77818c'); rect(g, X - 1, F - 15, 1, 10, WOOD) }
      if (c >= 14 && c < 21) for (const [i, j] of [[-24, -27], [-11, -27], [-23, -22], [-12, -22]] as const) spark(g, X + i, F + j, c % 2 === 0)
      return true
    }
    case 'test3': {
      // Under the microscope.
      const c = a % 48
      claude(g, X, F, { look: -1, left: -1, shut: blink })
      const cx = X - 15
      const cy = F - 11
      for (let j = -10; j <= 10; j++) for (let i = -10; i <= 10; i++) {
        const r = Math.hypot(i, j)
        if (r <= 10.3) px(g, cx + i, cy + j, r > 9 ? '#77818c' : '#cfe3d6')
      }
      for (let k = 0; k < 4; k++) {
        const gx = cx + Math.cos(a / 11 + k * 1.57) * 5
        const gy = cy + Math.sin(a / 9 + k * 1.57) * 5
        const c2 = k === 0 ? (c < 30 ? RED : GREEN) : HUES[k]!
        art(g, gx - 2, gy - 1, tap ? ['.CCC.', 'CKCKC', '.CCC.', 'C...C'] : ['.CCC.', 'CKCKC', '.CCC.', '.C.C.'], { C: c2, K: INK })
        if (k === 0 && c > 14 && c < 34) for (const [i, j] of [[-4, -3], [4, -3], [-4, 4], [4, 4]] as const) { px(g, gx + i, gy + j, INK); px(g, gx + i * 0.75, gy + j, INK); px(g, gx + i, gy + j * 0.7, INK) }
      }
      return true
    }
    case 'write2': {
      // A typewriter.
      const c = a % 26
      const line = Math.floor(a / 26) % 4
      const slide = c < 22 ? Math.floor(c / 2) : 11 - (c - 21) * 2
      claude(g, X, F, { look: -1, left: tap, shut: blink })
      const px0 = X - 13 - slide * 0.6
      rect(g, px0, F - 17 - line * 2, 10, 10 + line * 2, PAPER)
      for (let i = 0; i <= line; i++) rect(g, px0 + 1, F - 9 - (line - i) * 2, i === line ? Math.min(8, c / 2.6) : 8 - (i % 3), 1, INK)
      rect(g, px0 - 3, F - 8, 16, 2, '#77818c')
      rect(g, X - 20, F - 6, 17, 6, '#4f8f96'); rect(g, X - 20, F - 6, 17, 1, '#7fc0c6')
      for (let i = 0; i < 6; i++) { px(g, X - 18 + i * 2 + 1, F - 4, i === f % 6 ? GOLD : PAPER); px(g, X - 18 + i * 2, F - 2, i === (f + 3) % 6 ? GOLD : PAPER) }
      if (c > 21) spark(g, X - 23, F - 11, c % 2 === 0)
      return true
    }
    case 'write3': {
      // A little plane with a banner.
      const c = (a + 20) % 84
      const nose = X + 14 - c * 0.95
      claude(g, X, F, { look: nose < X - 4 ? -1 : 0, up: -1, left: -3 + (Math.floor(a / 3) % 2), shut: blink })
      const y = F - 21 + Math.round(Math.sin(a / 8) * 1.4)
      art(g, nose, y, ['....BB..R', '.RRRBBRRR', tap ? 'GRRRRRRR.' : '.RRRRRRR.', tap ? '...WWW...' : 'G..WWW...'], { R: RED, B: '#a9d3f5', G: GREY, W: '#a93a34' })
      rect(g, nose + 9, y + 2, 4, 1, GREY)
      for (let i = 0; i < 27; i++) {
        const by = y - 1 + Math.round(Math.sin(a / 4 - i / 4) * 0.9)
        rect(g, nose + 13 + i, by, 1, 6, PAPER)
        if (i > 1 && i < 25 && i % 7 !== 5) { px(g, nose + 13 + i, by + 2, INK); if (i < 19) px(g, nose + 13 + i, by + 4, GREY) }
      }
      return true
    }
    case 'browse2': {
      // Flicking through the channels.
      const c = a % 18
      const on = Math.floor(a / 18) % 4
      claude(g, X, F, { look: -1, left: c < 3 ? -2 : -1, shut: blink })
      rect(g, X - 3, F - 7 + dip, 3, 2, '#4d5560'); px(g, X - 3, F - 7 + dip, c < 3 ? RED : GREY)
      for (let i = 0; i < 5; i++) { px(g, X - 17 - i, F - 19 - i, GREY); px(g, X - 14 + i, F - 19 - i, GREY) }
      rect(g, X - 26, F - 18, 20, 16, WOOD); rect(g, X - 24, F - 2, 2, 2, WOOD); rect(g, X - 10, F - 2, 2, 2, WOOD)
      rect(g, X - 9, F - 15, 2, 2, GOLD); rect(g, X - 9, F - 11, 2, 2, PAPER)
      const sx = X - 24
      const sy = F - 16
      rect(g, sx, sy, 14, 12, INK)
      if (c < 3) for (let j = 0; j < 12; j++) for (let i = 0; i < 14; i++) { if ((i * 7 + j * 13 + a * 5) % 3 === 0) px(g, sx + i, sy + j, (i + j + a) % 2 ? '#dfe6ee' : GREY) }
      else if (on === 0) { rect(g, sx, sy, 14, 12, PAPER); rect(g, sx, sy, 14, 2, BLUE); rect(g, sx + 1, sy + 4, 5, 5, HUES[0]!); for (let i = 0; i < 4; i++) rect(g, sx + 7, sy + 4 + i * 2, 6 - (i % 2) * 2, 1, GREY) }
      else if (on === 1) for (let i = 0; i < 4; i++) { const v = 3 + ((i * 5 + 2) % 7); rect(g, sx + 1 + i * 3, sy + 11 - v, 2, v, HUES[i]!) }
      else if (on === 2) { rect(g, sx, sy, 14, 12, '#8fb7d6'); art(g, sx + 3, sy + 2, ['G.....G.', 'GG...GG.', 'GGGGGGG.', 'GKGGGKG.', 'GGGPGGG.', '.GGGGG..'], { G: GREY, K: c % 9 < 2 ? GREY : INK, P: '#ea8fa8' }); rect(g, sx, sy + 9, 14, 3, GREEN) }
      else { rect(g, sx, sy, 14, 12, '#f0a35e'); for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (Math.hypot(i, j) < 3.3) px(g, sx + 7 + i, sy + 6 + j, GOLD); rect(g, sx, sy + 8, 14, 4, '#3f6fb0'); for (let i = 0; i < 3; i++) rect(g, sx + 4 + i + ((f + i) % 2), sy + 9 + i, 5 - i, 1, GOLD) }
      return true
    }
    case 'bash2': {
      // Clockwork.
      claude(g, X, F, { look: -1, left: Math.round(Math.sin(a / 3) * 2) - 1, shut: blink })
      const gear = (cx: number, cy: number, r: number, teeth: number, turn: number, c: string, d: string) => {
        for (let j = -r - 2; j <= r + 2; j++) for (let i = -r - 2; i <= r + 2; i++) {
          const q = Math.hypot(i, j)
          const isTooth = Math.cos((Math.atan2(j, i) + turn) * teeth) > 0
          if (q <= r + 0.3 || (q <= r + 1.9 && isTooth)) px(g, cx + i, cy + j, q < 1.5 ? INK : q > r - 1.2 ? c : d)
        }
      }
      gear(X - 20, F - 10, 6, 8, a / 9, '#77818c', '#9aa4b0')
      gear(X - 9, F - 16, 4, 6, -a / 6.75 + 0.4, GOLD, '#d9a436')
      gear(X - 8, F - 5, 2, 4, -a / 4.5, BODY, '#a85a40')
      for (let i = 0; i < 2; i++) { const q = (a + i * 11) % 22; if (q < 14) rect(g, X - 27 + q / 4 + i, F - 20 - q / 2.4, q > 7 ? 2 : 3, q > 7 ? 1 : 2, '#a8a49d') }
      return true
    }
    case 'edit2': {
      // Bricks: green ones laid for lines added, red ones knocked out for lines taken away.
      const c = a % 60
      const laid = size === undefined ? 7 : Math.min(12, size[0])
      const gone = size === undefined ? 2 : Math.min(3, size[1])
      const now = Math.min(laid, Math.floor(Math.max(0, c - 8) / 3))
      claude(g, X, F, { look: -1, left: c % 6 < 3 ? -2 : 0, shut: blink })
      for (let k = 0; k < 15; k++) {
        const row = Math.floor(k / 3)
        const bx = X - 25 + (k % 3) * 7 + (row % 2) * 2
        const by = F - 3 - row * 3
        if (k < 3) rect(g, bx, by, 6, 2, '#a8623f')
        else if (k - 3 < now) rect(g, bx, by, 6, 2, k - 3 === now - 1 && c % 4 < 2 ? '#9be0a0' : GREEN)
      }
      for (let k = 0; k < gone; k++) if (c < 18) rect(g, X - 20 + k * 6 - c * 0.5, F - 12 - Math.sin((c / 18) * Math.PI) * 7 + c * 0.7, 5, 2, RED)
      if (now < laid) rect(g, X - 4, F - 8, 3, 1, GREY)
      if (size !== undefined) diffstat(g, X, F - 24, size)
      return true
    }
    default:
      return false
  }
}

/** A climb with a step for each task, as far up as the list has come. */
const climb = (g: Grid, X: number, F: number, a: number, blink: boolean, note: string) => {
  const real = /^(\d+) of (\d+) done$/.exec(note)
  const total = real === null ? 5 : Math.max(1, Number(real[2]))
  const done = real === null ? Math.floor((a % 60) / 12) : Number(real[1])
  const isTop = done >= total
  claude(g, X, F, { look: -1, up: -1, left: isTop ? -3 : -1, shut: blink })
  for (let j = 0; j < 20; j++) {
    const half = Math.floor(j * 0.66) + 1
    rect(g, X - 16 - half, F - 20 + j, half * 2, 1, j < 5 + ((j * 3) % 2) ? '#dfe9f2' : '#77818c')
    rect(g, X - 16, F - 20 + j, half, 1, j < 5 ? '#b9c9d8' : '#616b77')
  }
  const at = (q: number) => [X - 29 + q * 12.5, F - 1 - q * 19] as const
  for (let i = 1; i < total; i++) { const [sx, sy] = at(i / total); px(g, sx, sy, i <= done ? GREEN : GOLD) }
  rect(g, X - 16, F - 27, 1, 7, WOOD)
  rect(g, X - 15, F - 27 + (isTop ? Math.floor(a / 3) % 2 : 0), 5, 3, isTop ? GREEN : RED)
  const from = Math.max(0, done - 1)
  const [cx, cy] = at((from + (done - from) * Math.min(1, a / 14)) / total)
  const hop = a < 14 && real !== null ? Math.floor(a / 2) % 2 : 0
  rect(g, cx - 2, cy - 3 - hop, 4, 3, BODY); px(g, cx - 1, cy - 2 - hop, INK); px(g, cx + 1, cy - 2 - hop, INK)
  if (isTop && a > 12) for (const [i, j] of [[-24, -24], [-7, -22], [-20, -30]] as const) spark(g, X + i, F + j, a % 6 < 3)
}

/** The tests pass after all: a cup, held high. */
const comeback = (g: Grid, X: number, F: number, a: number) => {
  const hop = [0, 2, 4, 5, 4, 2][a % 6]!
  claude(g, X, F - (a < 24 ? hop : 0), { left: -3, right: -3, shut: a % 6 > 3, up: -1 })
  const y = F - 19 - (a < 24 ? hop : 0)
  art(g, X + 1, y, ['.YYYYYYYY.', 'Y.YWYYYY.Y', 'Y.YWYYYY.Y', '.YYYYYYYY.', '...YYYY...', '....YY....', '...YYYY...'], { Y: GOLD, W: '#fff3c4' })
  if (a > 6) for (let i = 0; i < 16; i++) rect(g, X - 26 + ((i * 11) % 38) + Math.sin(a / 3 + i), F - 27 + (((a - 6) * 0.9 + i * 5) % 26), 1 + (i % 2), 1, HUES[i % 6]!)
  const mark = a < 7 ? ['R...R', '.R.R.', '..R..', '.R.R.', 'R...R'] : ['.....G', '....GG', 'G..GG.', 'GGGG..', '.GG...']
  art(g, X - 14, F - 10, mark, { R: RED, G: GREEN })
}

/** The edge of the box on a festival, behind a resting Claude. */
const decorate = (g: Grid, X: number, F: number, t: number) => {
  if (season === 'diwali') {
    for (let i = 0; i < 6; i++) {
      const dx = X - 9 - i * 10
      art(g, dx, F - 3, ['C.....C', '.CCCCC.', '..CCC..'], { C: '#b5562f' }); rect(g, dx + 2, F - 3, 3, 1, GOLD)
      art(g, dx + 2, F - 7, (t + i * 3) % 8 < 4 ? ['.Y.', '.Y.', 'YWY', '.O.'] : ['...', 'Y..', 'YWY', '.O.'], { Y: GOLD, W: '#fff3c4', O: '#ef8b3a' })
    }
  } else if (season === 'halloween') {
    art(g, X - 15, F - 10, ['.....GG...', '....GG....', '.OOOOOOOO.', 'OOOOOOOOOO', 'OOLOOOOLOO', 'OLLLOOLLLO', 'OOOOOOOOOO', 'OLOLOLOLLO', 'OOLLLLLLOO', '.OOOOOOOO.'], { G: GREEN, O: '#e8852e', L: t % 11 < 2 ? '#c98f2c' : '#ffe07a' })
    const bx = X - 60 + ((t * 0.5) % 78)
    art(g, bx, F - 21 + Math.sin(t / 6) * 3, t % 4 < 2 ? ['P.....P', 'PPP.PPP', '.PPPPP.', '...P...'] : ['...P...', '.PPPPP.', 'PPP.PPP', 'P.....P'], { P: '#7a5cc0' })
  } else if (season === 'christmas') {
    for (let j = 0; j < 14; j++) rect(g, X - 15 - Math.floor((j % 5) + j / 3), F - 16 + j, 1 + 2 * Math.floor((j % 5) + j / 3), 1, j % 5 === 4 ? '#3f7f43' : GREEN)
    rect(g, X - 16, F - 2, 3, 2, WOOD); spark(g, X - 15, F - 18, t % 10 < 5)
    for (const [i, [lx, ly]] of ([[-16, -12], [-13, -9], [-18, -7], [-14, -4], [-11, -5]] as const).entries()) px(g, X + lx, F + ly, (Math.floor(t / 5) + i) % 3 ? HUES[i]! : '#ffffff')
    for (let i = 0; i < 14; i++) px(g, X - 60 + ((i * 17 + Math.sin(t / 9 + i) * 2) % 72), F - 24 + ((t * 0.35 + i * 7) % 24), i % 2 ? '#dfe9f2' : '#a9b8c6')
  } else if (season === 'kites') {
    for (const [i, [kx, ky]] of ([[-24, -21], [-44, -18]] as const).entries()) {
      const x = X + kx + Math.sin(t / 11 + i * 2) * 3
      const y = F + ky + Math.cos(t / 8 + i) * 2
      if (i === 0) for (let q = 0; q <= 1; q += 0.04) px(g, x + 3 + (X - x - 3) * q, y + 5 + (F - 6 - y - 5) * q + Math.sin(q * Math.PI) * 3, GREY)
      art(g, x, y, ['...A...', '..AAB..', '.AAABB.', 'AAAABBB', '.AAABB.', '..AAB..', '...A...', '..C.C..'], { A: HUES[i * 3 + 1]!, B: HUES[i * 3 + 2]!, C: RED })
    }
  } else if (season === 'holi') {
    for (let i = 0; i < 5; i++) {
      const c = HUES[(i * 2 + Math.floor((t + i * 14) / 70)) % 6]!
      const age = (t + i * 14) % 70
      art(g, X - 11 - i * 11, F - 3, ['..C..', '.CCC.', 'CCCCC'], { C: HUES[(i + 3) % 6]! })
      if (age < 16) for (let k = 0; k < 14; k++) px(g, X - 9 - i * 11 + Math.cos(k * 2.4) * age * 0.55, F - 6 - age * 0.7 + Math.sin(k * 2.4) * age * 0.4, c)
    }
  }
}

/** What bots do together: hand a page along, and high-five when two finish at once. */
const together = (g: Grid, bots: Actor[], F: number, t: number) => {
  const busy = bots.filter(b => b.act !== 'done' && b.act !== 'oops' && b.isWalking !== true && b.x >= 0).sort((p, q) => p.x - q.x)
  if (busy.length > 1) {
    const c = t % 70
    const from = busy[Math.floor(t / 70) % (busy.length - 1)]!
    const to = busy[(Math.floor(t / 70) % (busy.length - 1)) + 1]!
    if (c < 14) {
      const q = c / 13
      art(g, from.x + 2 + (to.x - from.x) * q, F - 10 - Math.sin(q * Math.PI) * 7, c % 4 < 2 ? ['PPP', 'PGP', 'PPP'] : ['.PP', 'PGP', 'PP.'], { P: PAPER, G: GREEN })
    } else if (c < 19) spark(g, to.x + 3, F - 10, c % 2 === 0)
  }
  for (const [p, q] of pairs(bots)) if (t % 4 < 3) {
    const mid = (p.x + q.x + 7) / 2
    spark(g, mid, F - 9, t % 4 < 2)
    px(g, mid - 3, F - 12, GOLD); px(g, mid + 3, F - 12, GOLD)
  }
}
const pairs = (bots: Actor[]): [Actor, Actor][] => {
  const free = bots.filter(b => b.act === 'done' && b.isWalking !== true).sort((p, q) => p.x - q.x)
  const out: [Actor, Actor][] = []
  for (let i = 0; i + 1 < free.length; i++) if (free[i + 1]!.x - free[i]!.x < 20) { out.push([free[i]!, free[i + 1]!]); i++ }
  return out
}

export type Extra = { sink?: number; poke?: number; more?: number; gift?: number; season?: Season; isNight?: boolean; pokes?: number; trick?: number; note?: string; take?: number; size?: readonly [number, number]; jobs?: number; ghost?: Grid | undefined }

/**
 * Draws one moment: `t` counts ticks, `a` ticks since the act began. `F` is
 * the floor, the prompt box's top edge; `X` Claude's left; props sit left.
 */
export const paint = (act: Act, t: number, a: number, bots: Actor[], w: number, h: number, extra: Extra = {}): Grid => {
  const { sink = 0, poke = 99, more = 0, gift = 99 } = extra
  season = extra.season ?? ''
  hasHat = (season === 'newyear' || season === 'christmas') && act !== 'skill'
  const g = grid(w, h)
  const F = h + sink
  const X = w - 13
  const f = Math.floor(a / 2)
  const tap = f % 2
  const blink = t % 43 < 2
  for (const b of bots) if (b.act !== 'done') mini(g, b, F, t)
  if (more > 0) count(g, w - 42, F - 8, more)
  dip = LOW.has(act) ? 0 : t % 10 < 3 ? 1 : 0

  const take = (extra.take ?? 0) % (TAKES[act] ?? 2)
  if (act === 'pass' && extra.note === AT_LAST) comeback(g, X, F, a)
  else if (act === 'plan' && take === 1) climb(g, X, F, a, blink, extra.note ?? '')
  else if (take === 0 || !(take === 1 ? second(g, act, X, F, a, blink) : third(g, act, take, X, F, a, blink, extra.size))) switch (act) {
    case 'idle': {
      const trick = (extra.pokes ?? 1) % 4
      if (trick === 2 && poke < 34) {
        // Sunglasses come down, and stay on for a moment.
        const gy = Math.min(F - 6, F - 22 + poke * 1.6)
        claude(g, X, F, { left: poke > 14 ? -2 : 0, right: poke > 14 ? -2 : 0 })
        art(g, X + 1, gy, ['KKKKKKKKKK', '.KWKK.KWKK', '..KK...KK.'], { K: INK, W: '#a9d3f5' })
        if (poke > 12 && poke < 24) spark(g, X - 3, F - 10, poke % 4 < 2)
        break
      }
      if (trick === 3 && poke < 22) {
        // A twirl in the air.
        const up2 = Math.round(Math.sin((Math.min(poke, 16) / 16) * Math.PI) * 9)
        const side = poke < 16 ? ([0, 1, 0, -1] as const)[poke % 4]! : 0
        claude(g, X, F - up2, { look: side, left: poke % 2 ? -3 : 1, right: poke % 2 ? 1 : -3 })
        if (poke > 2) for (let i = 0; i < 5; i++) px(g, X + 6 + Math.cos(poke / 2 + i * 1.26) * 9, F - 4 - up2 + Math.sin(poke / 2 + i * 1.26) * 6, HUES[i]!)
        break
      }
      if (trick === 0 && poke < 34) {
        // Says hi.
        claude(g, X, F, { left: -3 + (Math.floor(poke / 3) % 2), look: -1, shut: poke % 16 > 13 })
        rect(g, X - 17, F - 20, 14, 9, PAPER); rect(g, X - 6, F - 11, 2, 2, PAPER)
        art(g, X - 15, F - 18, ['H.H.H.H', 'H.H...H', 'HHH.H.H', 'H.H.H..', 'H.H.H.H'], { H: INK })
        break
      }
      if (trick === 1 && poke < 16) {
        claude(g, X, F - [2, 4, 5, 5, 4, 2, 0, 0, 1, 2, 2, 1, 0, 0, 0, 0][poke]!, { left: -3, right: -3, shut: true })
        art(g, X - 8, F - 9 - Math.floor(poke / 2), ['R.R', 'RRR', '.R.'], { R: RED })
        break
      }
      if (bots.length > 0) {
        // Nothing of its own to do: a coffee while the bots finish.
        const sip = t % 50 > 38
        claude(g, X, F, { look: -1, shut: sip || blink, left: sip ? -1 : 0 })
        const my = F - (sip ? 6 : 4)
        rect(g, X - 4, my, 4, 4, PAPER)
        px(g, X - 5, my + 1, PAPER); px(g, X - 5, my + 2, PAPER)
        if (!sip) px(g, X - 3 + (Math.floor(t / 4) % 2), my - 2 - (Math.floor(t / 4) % 3), GREY)
        break
      }
      if (a > 900) {
        if (extra.isNight === true) {
          art(g, X - 22, F - 22, ['..MM.', '.MM..', 'MM...', 'MM...', '.MM.M', '..MM.'], { M: '#e8cf86' })
          for (const [i, [sx, sy]] of ([[-34, -14], [-29, -23], [-13, -19], [-42, -20], [-8, -25]] as const).entries())
            if ((Math.floor(t / 9) + i * 2) % 5 > 0) px(g, X + sx, F + sy, (Math.floor(t / 9) + i) % 3 ? GREY : '#e8cf86')
        }
        dip = Math.floor(t / 14) % 2
        hasHat = false
        claude(g, X, F, { shut: true })
        art(g, X + 2, F - 10 + dip, ['..BBBB...', '.BBBBBBB.', 'PPPPPPPPB', '........B', '........P'], { B: BLUE, P: PAPER })
        const nap = a % 420
        if (nap > 150 && nap < 290) {
          // A dream: a fish, a kitten, a rocket or a cup, in turn.
          rect(g, X - 6, F - 11, 1, 1, PAPER); rect(g, X - 9, F - 14, 2, 2, PAPER)
          rect(g, X - 24, F - 24, 14, 10, PAPER); rect(g, X - 25, F - 23, 16, 8, PAPER)
          const bob = Math.floor(t / 6) % 2
          const what = Math.floor(a / 420) % 4
          const pal = { B: '#5f94cf', K: INK, G: '#8a909c', P: '#ea8fa8', R: RED, W: '#ffffff', Y: GOLD, D: WOOD }
          art(g, X - 21, F - 22 + bob, [
            ['..BBB..B', '.BBBBBBB', 'BKBBBBB.', '.BBBBBBB', '..BBB..B'],
            ['.G...G..', '.GGGGG..', '.GKGKG..', '.GGPGG.G', '..GGGGG.', '..G..G..'],
            ['...R....', '..WWW...', '..WBW...', '..WWW...', '.RWWWR..', '...Y....'],
            ['.YYYYY..', 'YYWYYYY.', 'YYYYYYY.', '.YYYYY..', '...Y....', '..DDD...'],
          ][what]!, pal)
          break
        }
        for (let i = 0; i < 2; i++) {
          const z = (Math.floor(a / 5) + i * 6) % 12
          art(g, X - 3 - Math.floor(z / 2), F - 9 - z, ['ZZZZ', '..Z.', '.Z..', 'ZZZZ'], { Z: GREY })
        }
        break
      }
      dip = t % 24 < 5 ? 1 : 0
      decorate(g, X, F, t)
      const c = (((t - (extra.trick ?? 0)) % 900) + 900) % 900
      if (c > 110 && c < 290) {
        // A kitten visits, sits for a pat, and goes home.
        const d = c - 110
        const isSitting = d >= 50 && d < 130
        const kx = d < 50 ? X - 60 + d : X - 10 - (d - 130)
        const isPat = d > 66 && d < 116
        claude(g, X, F, { look: -1, shut: isPat ? d % 20 < 12 : blink, left: isPat ? -1 - (Math.floor(d / 3) % 2) : 0 })
        const fur = { G: '#9aa0ab', K: INK, P: '#ea8fa8', W: '#ffffff' }
        if (isSitting) {
          art(g, X - 10, F - 9, ['...G..G', '...GGGG', isPat ? '...GGGG' : '...KGGK', '...GPPG', '..GGWW.', '.GGGWW.', '.GGGGG.', Math.floor(d / 6) % 2 ? 'GGGGGG.' : '.GGGGG.', Math.floor(d / 6) % 2 ? '.GGWGW.' : 'GGGWGW.'], fur)
          if (d > 72 && d < 104) art(g, X - 8, F - 13 - Math.floor((d - 72) / 5), ['R.R', 'RRR', '.R.'], { R: RED })
        } else {
          const walk = ['.......G..G', 'G......GGGG', 'G......GGKG', '.GGGGGGGGGP', '.GGGGGGGGW.', '.GGGGGGW...', Math.floor(d / 2) % 2 ? '.G.G..G.W..' : '..G.G..GW..']
          art(g, kx, F - 7, d < 50 ? walk : walk.map(r => [...r].reverse().join('')), fur)
        }
        break
      }
      if (c > 300 && c < 372) {
        // Juggling.
        claude(g, X, F, { up: -1, left: -1 - (Math.floor(t / 2) % 2), right: -2 + (Math.floor(t / 2) % 2) })
        for (let i = 0; i < 3; i++) {
          const q = ((c + i * 6) % 18) / 18
          rect(g, X + q * 10, F - 10 - Math.sin(q * Math.PI) * 11, 2, 2, [RED, GOLD, BLUE][i]!)
        }
        break
      }
      if (c > 400 && c < 480) {
        // A butterfly comes by.
        const d = c - 400
        const bx = X - 30 + d * 0.62
        const by = F - 14 + Math.sin(d / 4) * 4
        claude(g, X, F, { look: bx < X + 2 ? -1 : bx > X + 8 ? 1 : 0, up: -1, left: d > 40 && d < 56 ? -3 : 0 })
        art(g, bx, by, t % 4 < 2 ? ['MM...MM', 'MWM.MWM', '.MMIMM.', '..MIM..', '.MM.MM.'] : ['..M.M..', '..MIM..', '..MIM..', '...I...', '..M.M..'], { M: '#ea8fa8', W: GOLD, I: GREY })
        break
      }
      if (c > 500 && c < 660) {
        // A stroll along the box and back.
        const d = c < 560 ? (c - 500) / 3 : c < 600 ? 20 : (660 - c) / 3
        const isMoving = c < 560 || c >= 600
        if (isMoving) dip = 0
        claude(g, X - d, F, { look: c < 580 ? -1 : 1, shut: blink, ...(isMoving && { step: Math.floor(t / 2) % 2 }) })
        break
      }
      if (c > 720 && c < 880) {
        // Waters its plant, which has grown a little with every job finished.
        const jobs = extra.jobs ?? 0
        const d = c - 720
        const isPouring = d > 20 && d < 110
        claude(g, X, F, { look: -1, left: isPouring ? -1 : 0, shut: d > 125 ? d % 16 < 9 : blink })
        const tall = Math.min(15, 3 + jobs)
        const sway = (q: number) => Math.sin(t / 9) * q * q * 1.6
        for (let i = 0; i < tall; i++) px(g, X - 15 + sway(i / 15), F - 6 - i, GREEN)
        for (let i = 2; i < tall; i += 3) art(g, X - (i % 2 ? 18 : 14) + sway(i / 15), F - 7 - i, i % 2 ? ['GG.', '.GG'] : ['.GG', 'GG.'], { G: '#6fbf6a' })
        for (let k = 0; k < Math.min(4, Math.floor(jobs / 3)); k++) {
          const i = tall - k * 3
          art(g, X - 17 + sway(i / 15) + [0, 3, -4, 2][k]!, F - 8 - i, ['.C.C.', 'CCYCC', '.C.C.'], { C: HUES[(k * 2 + 4) % 6]!, Y: GOLD })
        }
        rect(g, X - 19, F - 6, 9, 2, '#c8714a'); rect(g, X - 18, F - 4, 7, 4, '#b5562f')
        if (d > 8 && d < 122) {
          art(g, X - 8, F - (isPouring ? 11 : 8), isPouring ? ['.....BB', 'BB.BBBB', '.BBBBB.', '..BBBB.'] : ['...BBB.', 'B..BBBB', '.BBBBB.', '...BBB.'], { B: BLUE })
          if (isPouring) for (let i = 0; i < 3; i++) px(g, X - 9 - i * 1.5, F - 10 + ((d + i * 2) % 5), '#8fc4f2')
        }
        if (d > 125) spark(g, X - 21, F - 10 - tall / 2, d % 6 < 3)
        break
      }
      const turn = Math.floor(t / 30) % 8
      const isWaving = t % 260 > 236
      claude(g, X, F, {
        shut: blink,
        look: turn === 2 ? -1 : turn === 5 ? 1 : 0,
        left: isWaving ? -3 + (Math.floor(t / 3) % 2) : 0,
      })
      break
    }
    case 'listen':
      claude(g, X, F - (a < 8 ? [1, 2, 3, 3, 2, 1, 0, 0][a]! : 0), { up: -1 })
      rect(g, X - 2, F - 12, 1, 4, GOLD)
      px(g, X - 2, F - 7, GOLD)
      break
    case 'think': {
      claude(g, X, F, { up: -1, look: -1, left: -2, shut: blink, step: Math.floor(a / 5) % 2 })
      px(g, X - 1, F - 9, PAPER)
      rect(g, X - 4, F - 12, 2, 2, PAPER)
      rect(g, X - 19, F - 21, 14, 8, PAPER)
      rect(g, X - 18, F - 22, 12, 10, PAPER)
      const idea = Math.floor(a / 32) % 4
      if (idea === 1) art(g, X - 16, F - 21, f % 4 < 2 ? ['...G...', '.GGGGG.', '.GG.GG.', 'GG...GG', '.GG.GG.', '.GGGGG.', '...G...'] : ['.G...G.', '..GGG..', 'GGG.GGG', '.G...G.', 'GGG.GGG', '..GGG..', '.G...G.'], { G: BLUE })
      else if (idea === 2) {
        art(g, X - 15, F - 21, ['.YYY.', 'YWYYY', 'YYYYY', '.YYY.', '.GGG.', '..G..'], { Y: a % 8 < 5 ? GOLD : '#d9a93a', W: '#ffffff', G: GREY })
      } else if (idea === 3) art(g, X - 15, F - 21 + (f % 6 < 3 ? 0 : 1), ['.QQQ.', 'Q...Q', '...QQ', '..Q..', '.....', '..Q..'], { Q: BODY })
      else {
        const on = Math.floor(a / 4) % 4
        for (let i = 0; i < 3; i++) rect(g, X - 17 + i * 4, F - 18 - (on === i ? 1 : 0), 2, 2, on === i ? BODY : GREY)
      }
      break
    }
    case 'write': {
      const n = Math.floor(a / 2) % 18
      claude(g, X, F, { look: -1, left: tap, right: 0, shut: blink })
      rect(g, X - 12, F - 14, 9, 10, PAPER)
      for (let i = 0; i * 6 < n; i++) rect(g, X - 11, F - 12 + i * 2, Math.min(6, n - i * 6) + 1, 1, GREY)
      rect(g, X - 14, F - 5, 13, 5, DARK)
      for (let i = 0; i < 5; i++) px(g, X - 13 + i * 2 + 1, F - 3, i === f % 5 ? GOLD : GREY)
      for (let i = 0; i < 5; i++) px(g, X - 13 + i * 2 + 1, F - 2, i === (f + 2) % 5 ? GOLD : GREY)
      break
    }
    case 'read': {
      const flip = a % 24
      claude(g, X, F, { look: flip % 12 < 6 ? -1 : 0, up: 1, left: 0, shut: blink })
      rect(g, X - 15, F - 9, 15, 8, BLUE)
      rect(g, X - 14, F - 10, 6, 8, PAPER)
      rect(g, X - 7, F - 10, 6, 8, PAPER)
      for (let i = 0; i < 3; i++) {
        rect(g, X - 13, F - 8 + i * 2, 4, 1, GREY)
        rect(g, X - 6, F - 8 + i * 2, 4, 1, GREY)
      }
      if (flip > 18) rect(g, X - 8 - (flip - 18) + 2, F - 13 + Math.abs(21 - flip), 3, 9, '#ffffff')
      break
    }
    case 'search': {
      const s = Math.round(Math.sin(a / 6) * 8)
      claude(g, X, F, { look: -1, left: -1, shut: blink })
      for (let i = 0; i < 4; i++) {
        rect(g, X - 26 + i * 6, F - 7, 5, 7, PAPER)
        rect(g, X - 25 + i * 6, F - 5, 3, 1, i === f % 4 ? GOLD : GREY)
        rect(g, X - 25 + i * 6, F - 3, 2, 1, GREY)
      }
      art(g, X - 16 + s, F - 11, ['..GGG...', '.GSSLG..', 'GSLLLLG.', 'GLLLLLG.', 'GLLLLLG.', '.GLLLG..', '..GGGWW.', '......WW', '.......W'], { G: GOLD, W: WOOD, S: '#ffffff', L: '#a9d3f5' })
      break
    }
    case 'edit': {
      const n = a % 32
      claude(g, X, F, { look: -1, left: tap - 1, shut: blink })
      if (extra.size !== undefined) diffstat(g, X, F - 21, extra.size)
      rect(g, X - 18, F - 14, 13, 14, PAPER)
      rect(g, X - 16, F - 12, 8, 1, GREY)
      rect(g, X - 16, F - 10, 9, 1, n < 14 ? RED : '#f0b5b1')
      if (n > 6) rect(g, X - 16, F - 8, Math.min(9, (n - 6) / 2), 1, GREEN)
      if (n > 18) rect(g, X - 16, F - 6, Math.min(7, (n - 18) / 2), 1, GREEN)
      rect(g, X - 16, F - 4, 6, 1, GREY)
      const qx = X - 15 + (n > 18 ? Math.min(7, (n - 18) / 2) : n > 6 ? Math.min(9, (n - 6) / 2) : n)
      const qy = F - (n > 18 ? 6 : n > 6 ? 8 : 10)
      art(g, qx, qy - 4 + tap, ['...R', '..Y.', '.Y..', 'I...'], { R: RED, Y: GOLD, I: INK })
      break
    }
    case 'bash': {
      claude(g, X, F, { look: -1, left: tap, shut: blink })
      rect(g, X - 20, F - 15, 18, 12, GREY)
      rect(g, X - 19, F - 14, 16, 10, INK)
      rect(g, X - 22, F - 2, 22, 2, GREY)
      const lens = [9, 5, 11, 7, 3, 10]
      for (let i = 0; i < 4; i++) {
        const row = Math.floor(a / 5) + i
        px(g, X - 18, F - 13 + i * 2, GOLD)
        rect(g, X - 16, F - 13 + i * 2, i === 3 ? Math.min(lens[row % 6]!, (a % 5) * 3) : lens[row % 6]!, 1, GREEN)
      }
      break
    }
    case 'test': {
      claude(g, X, F, { look: -1, left: -1, shut: blink })
      art(g, X - 13, F - 13, ['..GGGG..', '...GG...', '...GG...', '...GG...', '..G..G..', '..G..G..', '.G....G.', '.GLLLLG.', 'GLLLLLLG', 'GLLLLLLG', 'GLLLLLLG', 'GLLLLLLG', '.GGGGGG.'], { G: '#cfe3ee', L: Math.floor(a / 14) % 2 ? GREEN : BLUE })
      for (let i = 0; i < 4; i++) px(g, X - 11 + ((i * 3) % 5), F - 3 - ((a + i * 5) % 18), i % 2 ? PAPER : GREEN)
      break
    }
    case 'git': {
      claude(g, X, F, { look: -1, left: tap - 2, shut: blink })
      const n = Math.min(4, Math.floor((a % 48) / 6))
      rect(g, X - 26, F - 3, Math.max(1, n * 5), 1, GREY)
      if (n > 1) { rect(g, X - 20, F - 9, 1, 6, BLUE); rect(g, X - 20, F - 9, Math.min(11, (n - 1) * 4), 1, BLUE) }
      if (n > 3) rect(g, X - 9, F - 9, 1, 6, BLUE)
      for (let i = 0; i <= n; i++) rect(g, X - 27 + i * 5, F - 4, 3, 3, i === n ? GOLD : BODY)
      if (n > 2) rect(g, X - 16, F - 10, 3, 3, BLUE)
      break
    }
    case 'install': {
      claude(g, X, F, { look: -1, left: -3 + tap, right: -3 + tap })
      const c = a % 48
      ;[[-9, 0], [-17, 0], [-13, 7]].forEach(([dx, dy], i) => {
        const age = c - i * 12
        if (age < 0) return
        const y = Math.max(0, 22 - age * 4)
        rect(g, X + dx!, F - 7 - dy! - y, 7, 7, WOOD)
        rect(g, X + dx! + 3, F - 7 - dy! - y, 1, 7, GOLD)
      })
      break
    }
    case 'web': {
      claude(g, X, F, { look: -1, left: tap - 1, shut: blink })
      art(g, X - 16, F - 14, ['...BBBBBB...', '..BBBBBBBB..', '.BBBBBBBBBB.', 'BBBBBBBBBBBB', 'BBBBBBBBBBBB', 'BBBBBBBBBBBB', 'BBBBBBBBBBBB', '.BBBBBBBBBB.', '..BBBBBBBB..', '...BBBBBB...'], { B: BLUE })
      const land = ['..GGG.....GG....', '.GGGGG...GGGG...', '..GGG....GGG..G.', '...G......GG....', '...GG......G....']
      const s = Math.floor(a / 2)
      for (let j = 0; j < 5; j++) for (let i = 1; i < 11; i++) if (land[j]![(i + s) % 16] === 'G' && g.c[(F - 12 + j) * w + X - 16 + i] === BLUE) px(g, X - 16 + i, F - 12 + j, GREEN)
      rect(g, X - 13, F - 3, 6, 1, WOOD); rect(g, X - 11, F - 4, 2, 1, WOOD); rect(g, X - 14, F - 2, 8, 2, WOOD)
      break
    }
    case 'browse': {
      claude(g, X, F, { look: -1, left: -1, shut: blink })
      rect(g, X - 24, F - 17, 21, 17, PAPER)
      rect(g, X - 24, F - 17, 21, 3, GREY)
      ;[RED, GOLD, GREEN].forEach((c, i) => px(g, X - 23 + i * 2, F - 16, c))
      const c = a % 40
      rect(g, X - 22, F - 12, 8, 5, '#d8d2c6')
      rect(g, X - 12, F - 5, 7, 3, c > 20 && c < 26 ? GOLD : BLUE)
      const k = Math.min(1, c / 18)
      art(g, X - 21 + k * 12, F - 12 + k * 7, ['I...', 'II..', 'III.', 'I.I.'], { I: INK })
      break
    }
    case 'plug': {
      const c = a % 24
      const d = Math.max(0, 7 - c)
      claude(g, X, F, { look: -1, left: 0, shut: blink })
      rect(g, X - 25, F - 9, 6, 8, GREY)
      rect(g, X - 20, F - 7, 1, 1, INK); rect(g, X - 20, F - 4, 1, 1, INK)
      rect(g, X - 19 + d, F - 7, 2, 1, GOLD); rect(g, X - 19 + d, F - 4, 2, 1, GOLD)
      rect(g, X - 17 + d, F - 8, 5, 6, RED)
      rect(g, X - 12 + d, F - 5, 12 - d, 1, GREY)
      if (d === 0) { spark(g, X - 19, F - 13, c % 4 < 2); spark(g, X - 24, F - 12, c % 4 > 1); spark(g, X - 14, F - 11, c % 4 > 1) }
      break
    }
    case 'plan': {
      // The task list's real progress, where it is known: up to five rows and a bar.
      const real = /^(\d+) of (\d+) done$/.exec(extra.note ?? '')
      if (real !== null) {
        const total = Math.max(1, Number(real[2]))
        const done = Number(real[1])
        const from = Math.max(0, Math.min(total - 4, done - 2))
        claude(g, X, F, { look: -1, left: tap - 1, shut: blink })
        rect(g, X - 17, F - 21, 15, 21, WOOD)
        rect(g, X - 16, F - 19, 13, 18, PAPER)
        rect(g, X - 12, F - 22, 5, 3, GREY)
        for (let i = 0; i < Math.min(4, total); i++) {
          const k = from + i
          const isNew = k === done - 1
          if (k < done && (!isNew || a > 6)) art(g, X - 15, F - 17 + i * 3, ['..G', 'GG.'], { G: GREEN })
          else rect(g, X - 15, F - 17 + i * 3, 2, 2, k === done ? GOLD : GREY)
          rect(g, X - 11, F - 16 + i * 3, 4 + ((k * 3) % 4), 1, k < done ? '#b9b1a0' : INK)
        }
        rect(g, X - 15, F - 4, 11, 2, '#cfc4ac')
        rect(g, X - 15, F - 4, Math.round((11 * done) / total), 2, GREEN)
        break
      }
      const n = Math.floor((a % 48) / 8)
      claude(g, X, F, { look: -1, left: tap - 1, shut: blink })
      rect(g, X - 15, F - 17, 13, 17, WOOD)
      rect(g, X - 14, F - 15, 11, 14, PAPER)
      rect(g, X - 11, F - 18, 5, 3, GREY)
      for (let i = 0; i < 4; i++) {
        rect(g, X - 13, F - 13 + i * 3, 2, 2, i < n ? GREEN : GREY)
        rect(g, X - 10, F - 12 + i * 3, 6, 1, GREY)
      }
      break
    }
    case 'skill': {
      claude(g, X, F, { left: -3 + tap, look: -1 })
      art(g, X + 1, F - 13, ['.....V....', '....VVV...', '...VVGV...', '..VVVVVV..', 'VVVVVVVVVV'], { V: '#7a5cc0', G: GOLD })
      art(g, X - 5, F - 11 + tap, ['P....', '.D...', '..D..', '...D.', '....D'], { P: GOLD, D: WOOD })
      for (let i = 0; i < 5; i++) spark(g, X - 9 - ((i * 7 + f) % 16), F - 5 - ((i * 5 + f) % 14), (f + i) % 3 === 0, HUES[i]!)
      break
    }
    case 'paint': {
      const n = a % 50
      claude(g, X, F, { look: -1, left: tap - 2, shut: blink })
      for (const [dx, dy] of [[-19, 0], [-6, 0]] as const) rect(g, X + dx, F - 5 + dy, 1, 5, WOOD)
      rect(g, X - 13, F - 20, 2, 2, WOOD)
      rect(g, X - 21, F - 18, 17, 13, WOOD); rect(g, X - 20, F - 17, 15, 11, '#fbf6ea')
      const strokes = ['#7fb2e5', '#7fb2e5', '#ea8fa8', GOLD, GREEN, GREEN]
      const spots = [[0, 0, 15, 3], [0, 3, 15, 2], [0, 5, 15, 2], [10, 2, 3, 3], [0, 7, 15, 2], [0, 9, 15, 2]] as const
      strokes.forEach((c, i) => {
        const run = Math.max(0, Math.min(1, (n - i * 7) / 6))
        const [sx, sy, sw, sh] = spots[i]!
        rect(g, X - 20 + sx, F - 17 + sy, Math.round(sw * run), sh, c)
      })
      const i = Math.min(5, Math.floor(n / 7))
      const [sx, sy, sw] = spots[i]!
      art(g, X - 20 + sx + Math.round(sw * Math.min(1, (n - i * 7) / 6)), F - 17 + sy - 1, ['C....', '.G...', '..W..', '...W.'], { C: strokes[i]!, G: GREY, W: WOOD })
      break
    }
    case 'trash': {
      const c = a % 24
      const q = Math.min(1, c / 13)
      claude(g, X, F, { look: -1, left: c < 5 ? -3 : 0, shut: blink })
      art(g, X - 21, F - 11, ['GGGGGGGGG', '.G.G.G.G.', '.G.G.G.G.', '.G.G.G.G.', '.G.G.G.G.', '.G.G.G.G.', '.G.G.G.G.', '.G.G.G.G.', '.G.G.G.G.', '.G.G.G.G.', '.GGGGGGG.'], { G: GREY })
      if (c < 13) art(g, X - 2 - q * 17, F - 8 - Math.sin(q * Math.PI) * 13 - q * 3, ['.PP', 'PGP', 'PP.'], { P: PAPER, G: GREY })
      if (c > 4 && c < 15) art(g, X - 24, F - 18, ['G....', 'GG...', '.GG..', '..GG.', '...GG'], { G: GREY })
      else rect(g, X - 22, F - 13, 11, 2, GREY)
      break
    }
    case 'python': {
      claude(g, X, F, { look: -1, left: -1, shut: blink })
      const at = (i: number) => [X - 30 + i, F - 6 + Math.round(Math.sin(i / 2.6 - a / 3) * 2.4)] as const
      for (let i = 0; i < 23; i++) {
        const [sx, sy] = at(i)
        rect(g, sx, sy + (i < 4 ? 1 : 0), 1, i < 4 ? 1 : 3, Math.floor(i / 3) % 2 ? GOLD : '#3f7fbf')
      }
      const [hx, hy] = at(23)
      rect(g, hx, hy - 1, 4, 4, '#3f7fbf'); px(g, hx + 2, hy, '#ffffff')
      if (a % 9 < 3) { rect(g, hx + 4, hy + 1, 1, 1, RED) }
      break
    }
    case 'table': {
      claude(g, X, F, { look: -1, left: tap - 1, shut: blink })
      rect(g, X - 25, F - 16, 23, 16, GREY); rect(g, X - 24, F - 15, 21, 2, GREEN)
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
        const k = j * 4 + i
        const isOn = k < Math.floor((a % 60) / 3)
        rect(g, X - 24 + i * 5 + (i > 0 ? 1 : 0), F - 12 + j * 3, i === 0 ? 5 : 4, 2, i === 0 ? '#cfc4ac' : PAPER)
        if (isOn) rect(g, X - 23 + i * 5 + (i > 0 ? 1 : 0), F - 12 + j * 3 + 1, i === 0 ? 3 : 1 + ((k * 7) % 3), 1, i === 0 ? INK : [BLUE, GOLD, GREEN][k % 3]!)
      }
      break
    }
    case 'pass': {
      claude(g, X, F - [0, 2, 3, 2, 0][Math.min(4, a)]!, { left: -3, look: -1 })
      const s = a < 2 ? 2 : 0
      art(g, X - 16, F - 14 - s, ['...GGGGG...', '..GGGGGGG..', '.GGGGGGGWG.', 'GGGGGGGWWGG', 'GGWGGGWWGGG', 'GGWWGWWGGGG', 'GGGWWWGGGGG', '.GGGWGGGGG.', '..GGGGGGG..', '...GGGGG...'], { G: GREEN, W: '#ffffff' })
      if (a > 2 && a < 10) for (const [i, j] of [[-19, -15], [-3, -16], [-19, -5], [-11, -18]] as const) spark(g, X + i, F + j, a % 4 < 2)
      break
    }
    case 'party': {
      const j = [0, 2, 4, 5, 5, 4, 2, 0][a % 8]!
      hasHat = true
      claude(g, X, F - j, { left: -3, right: -3, shut: a % 8 > 5 })
      ;[[-18, 21, 0, 0], [-38, 18, 4, 2], [-8, 24, 9, 4], [-28, 23, 13, 5], [-50, 23, 17, 1], [-16, 18, 22, 3], [-36, 24, 26, 0], [-24, 19, 31, 4]].forEach(([dx, dy, at, hue]) => {
        const age = (a % 40) - at!
        const cx = X + dx!
        const cy = F - dy!
        if (age < 0 || age > 15) return
        if (age < 5) { rect(g, cx, cy + (5 - age) * 4, 1, 2, GOLD); return }
        const r = (age - 4) * 0.9
        for (let i = 0; i < 12; i++) {
          const w2 = (i / 12) * Math.PI * 2
          if (age > 12 && i % 2) continue
          px(g, cx + Math.cos(w2) * r, cy + Math.sin(w2) * r * 0.9 + (age > 9 ? age - 9 : 0) * 0.6, HUES[(hue! + (i % 2)) % 6]!)
          px(g, cx + Math.cos(w2 + 0.26) * r * 0.75, cy + Math.sin(w2 + 0.26) * r * 0.7, HUES[(hue! + 2) % 6]!)
          if (age < 9) px(g, cx + Math.cos(w2) * r * 0.5, cy + Math.sin(w2) * r * 0.5, GOLD)
        }
      })
      break
    }
    case 'calendar': {
      // Days crossed off, then the page turns.
      const c = a % 48
      claude(g, X, F, { look: -1, left: tap - 1, shut: blink })
      const lift = c > 40 ? Math.min(9, (c - 40) * 1.4) : 0
      rect(g, X - 22, F - 18, 19, 18, PAPER); rect(g, X - 22, F - 18, 19, 4, RED)
      rect(g, X - 19, F - 20, 1, 4, GREY); rect(g, X - 7, F - 20, 1, 4, GREY)
      const today = Math.min(13, Math.floor(c / 3))
      for (let k = 0; k < 15; k++) {
        const kx = X - 20 + (k % 5) * 3
        const ky = F - 12 + Math.floor(k / 5) * 4
        rect(g, kx, ky, 2, 2, k === 13 ? GOLD : k < today ? '#b9b1a0' : GREY)
        if (k < today && k !== 13) { px(g, kx, ky, RED); px(g, kx + 1, ky + 1, RED) }
      }
      if (c > 38 && lift === 0) spark(g, X - 9, F - 3, true)
      if (lift > 0) { rect(g, X - 22, F - lift, 19, lift, '#cfc4ac'); rect(g, X - 22, F - lift - 1, 19, 1, GREY) }
      break
    }
    case 'notes': {
      // Sticky notes on a board.
      const c = a % 60
      claude(g, X, F, { look: -1, left: c % 12 < 5 ? -3 : -1, shut: blink })
      rect(g, X - 27, F - 21, 24, 18, WOOD); rect(g, X - 26, F - 20, 22, 16, '#d9b98c')
      rect(g, X - 24, F - 3, 1, 3, WOOD); rect(g, X - 7, F - 3, 1, 3, WOOD)
      for (let k = 0; k < 6; k++) {
        const q = (c - k * 8) / 5
        if (q <= 0) continue
        const tx = X - 24 + (k % 3) * 7
        const ty = F - 19 + Math.floor(k / 3) * 8
        const e = Math.min(1, q)
        const nx = X - 3 + (tx - X + 3) * e
        const ny = F - 8 + (ty - F + 8) * e
        rect(g, nx, ny, 6, 6, HUES[(k * 2 + Math.floor(k / 3)) % 6]!); rect(g, nx + 1, ny + 2, 4, 1, INK); rect(g, nx + 1, ny + 4, 2 + (k % 2), 1, INK)
        if (e === 1) rect(g, nx + 2, ny, 2, 1, RED)
      }
      break
    }
    case 'photo': {
      // A picture coming up in its frame.
      const c = Math.min(1, (a % 60) / 22)
      claude(g, X, F, { look: -1, left: -1, shut: blink })
      rect(g, X - 26, F - 19, 22, 19, '#fbf6ea'); rect(g, X - 26, F - 19, 22, 1, '#cfc4ac'); rect(g, X - 26, F - 1, 22, 1, '#cfc4ac')
      rect(g, X - 24, F - 17, 18, 12, DARK)
      const sky = (x: number, y: number) => {
        if (Math.hypot(x - 13, y - 3) < 2.3) return GOLD
        const hill = 7 - Math.max(0, 5 - Math.abs(x - 5)) * 0.9
        return y > 9 ? GREEN : y > hill ? (y < hill + 1.4 ? '#ffffff' : '#7d8893') : '#8fb7d6'
      }
      for (let y = 0; y < 12; y++) for (let x = 0; x < 18; x++) if (((x * 7 + y * 13) % 17) / 17 < c) px(g, X - 24 + x, F - 17 + y, sky(x, y))
      rect(g, X - 22, F - 3, 8, 1, GREY)
      break
    }
    case 'ship': {
      const c = a % 40
      const up = c < 12 ? 0 : Math.round(((c - 12) * (c - 12)) / 14)
      const rx = X - 15 + (c > 3 && c < 12 ? c % 2 : 0)
      claude(g, X, F, { look: -1, up: up > 6 ? -1 : 0, left: c < 12 ? 0 : -3 + tap, shut: blink })
      art(g, rx, F - 17 - up, ['...R...', '..RRR..', '..PPP..', '.PPPPP.', '.PPBPP.', '.PBSBP.', '.PPBPP.', '.PPPPP.', '.PPPPP.', 'RPPPPPR', 'RRPPPRR', 'R.GGG.R'], { R: RED, P: PAPER, B: BLUE, S: '#a9d3f5', G: GREY })
      if (c > 3) art(g, rx + 2, F - 5 - up, tap ? ['YYY', 'YRY', '.R.', '.R.'] : ['YYY', 'RYR', '.Y.'], { Y: GOLD, R: RED })
      if (c > 5) for (let i = 0; i < 4; i++) rect(g, X - 20 + i * 5 + (i < 2 ? -1 : 1) * Math.min(3, (c - 5) / 5), F - 2 - ((c + i) % 3 ? 0 : 1), 3, 2, GREY)
      break
    }
    case 'mail': {
      const c = a % 34
      const fly = Math.max(0, c - 22) * 3
      const ey = F - 11 - Math.round(fly / 3)
      const letter = c < 10 ? 8 - Math.round(c * 0.8) : 0
      claude(g, X, F, { look: -1, left: c > 20 ? -3 : tap - 1, shut: blink })
      if (letter > 0) {
        rect(g, X - 16, ey - letter, 11, letter + 2, '#ffffff')
        for (let i = 1; i < letter; i += 2) rect(g, X - 14, ey - letter + i, 7, 1, GREY)
      }
      rect(g, X - 18 - fly, ey, 15, 9, PAPER)
      for (let i = 0; i < 7; i++) { px(g, X - 18 - fly + i, ey + Math.floor(i * 0.7), WOOD); px(g, X - 4 - fly - i, ey + Math.floor(i * 0.7), WOOD) }
      if (c > 12) rect(g, X - 12 - fly, ey + 4, 3, 3, RED)
      if (fly > 0) for (let i = 0; i < 3; i++) rect(g, X - 1 - fly, ey + 1 + i * 3, 3, 1, GREY)
      break
    }
    case 'film': {
      const c = a % 26
      const open = c < 14 ? 3 : c < 16 ? 1 : 0
      claude(g, X, F, { look: -1, left: open > 0 ? -2 : 0, shut: blink })
      rect(g, X - 20, F - 11, 18, 11, DARK)
      rect(g, X - 18, F - 6, 9, 1, PAPER); rect(g, X - 18, F - 4, 6, 1, GREY)
      px(g, X - 6, F - 5, f % 4 < 2 ? RED : GREY); px(g, X - 5, F - 5, f % 4 < 2 ? RED : GREY)
      for (let i = 0; i < 18; i++) {
        const lift = Math.round(((17 - i) / 17) * open * 2)
        rect(g, X - 20 + i, F - 11, 1, 2, Math.floor(i / 3) % 2 ? PAPER : GREY)
        rect(g, X - 20 + i, F - 14 - lift, 1, 3, Math.floor((i + 1) / 3) % 2 ? GREY : PAPER)
      }
      if (c > 15 && c < 19) { spark(g, X - 23, F - 13, true); spark(g, X - 21, F - 18, false) }
      break
    }
    case 'delegate': {
      claude(g, X, F, { look: -1, left: -1, right: tap - 2, shut: blink })
      art(g, X - 8, F - 9, ['WW.....', 'WWWW...', 'WWWWWDD', 'WWWWWDD', 'WWWW...', 'WW.....'], { W: PAPER, D: RED })
      const r = f % 4
      for (let i = 0; i < Math.min(3, r); i++) rect(g, X - 11 - i * 3, F - 8 - i, 1, 4 + i * 2, GOLD)
      break
    }
    case 'wait': {
      const s = Math.floor((a % 60) / 10)
      claude(g, X, F, { look: -1, shut: a % 30 < 4, step: Math.floor(a / 6) % 2 })
      rect(g, X - 12, F - 15, 9, 2, WOOD); rect(g, X - 12, F - 2, 9, 2, WOOD)
      art(g, X - 11, F - 13, ['G.....G', 'G.....G', 'G.....G', '.G...G.', '..G.G..', '..G.G..', '..G.G..', '.G...G.', 'G.....G', 'G.....G', 'G.....G'], { G: '#cfe3ee' })
      for (let i = 0; i < 3; i++) {
        if (i >= s / 2) rect(g, X - 10, F - 13 + i, 5, 1, GOLD)
        if (i < s / 2) rect(g, X - 10, F - 3 - i, 5, 1, GOLD)
      }
      rect(g, X - 8, F - 10, 1, 7, GOLD)
      break
    }
    case 'ask':
      claude(g, X, F, { left: -4 + tap, up: -1 })
      art(g, X - 9, F - 14 + tap, ['.YYY.', 'Y...Y', '...YY', '..Y..', '.....', '..Y..'], { Y: GOLD })
      break
    case 'compact': {
      const c = a % 20
      const d = c < 10 ? c * 0.8 : 8 - (c - 10) * 0.8
      claude(g, X, F, { left: Math.round(d / 3) - 1, look: -1 })
      rect(g, X - 16, F - 20 + d, 14, 3, GREY); rect(g, X - 10, F - 24, 2, 4 + d, GREY)
      const tall = Math.round(16 - d)
      for (let i = 0; i < tall; i++) rect(g, X - 14, F - 1 - i, 10, 1, i % 2 ? PAPER : '#cfc8ba')
      break
    }
    case 'done': {
      const j = [0, 2, 4, 5, 5, 4, 2, 0][a % 8]!
      claude(g, X, F - (a < 24 ? j : 0), { left: -3, right: -3, shut: a % 8 > 5 })
      for (let i = 0; i < 16; i++) {
        const y = F - 24 + ((a * (1 + (i % 3) * 0.4) + i * 5) % 26)
        if (a < 34) px(g, X - 18 + ((i * 11) % 30), y, HUES[i % 6]!)
      }
      art(g, X - 10, F - 8, ['......G', '.....GG', 'G...GG.', 'GG.GG..', '.GGG...', '..G....'], { G: GREEN })
      break
    }
    case 'oops':
      claude(g, X + (a % 4 < 2 ? 0 : -1), F, { left: -2, right: -2, up: -1 })
      px(g, X + 11, F - 9 + (a % 4), BLUE)
      art(g, X - 9, F - 8, ['R...R', '.R.R.', '..R..', '.R.R.', 'R...R'], { R: RED })
      break
    case 'stop':
      claude(g, X, F, { left: -3, right: -3, shut: blink })
      art(g, X - 11, F - 11, ['..RRR..', '.RRRRR.', 'RRRRRRR', 'RPPPPPR', 'RRRRRRR', '.RRRRR.', '..RRR..'], { R: RED, P: PAPER })
      rect(g, X - 8, F - 4, 1, 4, GREY)
      break
    case 'fail': {
      const d = Math.min(3, Math.floor(a / 2))
      rect(g, X + 1, F - 5, 10, 5, BODY)
      for (const lx of [2, 4, 7, 9]) rect(g, X + lx, F - 7 + (lx % 2 ? 0 : tap), 1, 2, BODY)
      art(g, X + 2, F - 4, ['I.I..I.I', '.I....I.', 'I.I..I.I'], { I: INK })
      for (let i = 0; i < d; i++) rect(g, X - 3 - i * 2, F - 8 - i * 4 - (f % 3), 2, 2, GREY)
      break
    }
  }

  const down = RISES.has(act) ? RISE[a] : undefined
  if (down !== undefined) {
    for (let y = h - 1; y >= 0; y--) {
      for (let x = X - 28; x < X; x++) g.c[y * w + x] = y >= down ? g.c[(y - down) * w + x] : undefined
    }
  }
  // The act before: its props sink back into the box behind the new ones.
  const drop = [2, 7, 14, 22][a]
  if (extra.ghost !== undefined && drop !== undefined && extra.ghost.w === w && extra.ghost.h === h) {
    for (let y = drop; y < h; y++) for (let x = X - 28; x < X; x++) g.c[y * w + x] ??= extra.ghost.c[(y - drop) * w + x]
  }
  together(g, bots, F, t)
  const met = pairs(bots)
  for (const b of bots) if (b.act === 'done') mini(g, { ...b, x: b.x + (met.some(m => m[0] === b) ? 4 : met.some(m => m[1] === b) ? -4 : 0) }, F, t)
  if (act !== 'idle' && poke < 12) art(g, X + 4, F - 13 - Math.floor(poke / 2), ['R.R', 'RRR', '.R.'], { R: RED })
  if (gift < 9) for (let i = 0; i < 6; i++) {
    const q = (i / 6) * Math.PI * 2
    px(g, X - 3 + Math.cos(q) * (gift * 0.8 + 1), F - 7 + Math.sin(q) * (gift * 0.8 + 1), i % 2 ? GOLD : GREEN)
  }
  if (a > 300 && act !== 'idle' && act !== 'skill') {
    // Clear of the party hat.
    const cy = F - (hasHat ? 23 : 19)
    // Half a minute on one thing: a small wall clock beside Claude's head.
    art(g, X + 4, cy, ['.GGGGG.', 'GPPPPPG', 'GPPPPPG', 'GPPPPPG', 'GPPPPPG', 'GPPPPPG', '.GGGGG.'], { G: BLUE, P: PAPER })
    const [hx, hy] = ([[0, -1], [1, 0], [0, 1], [-1, 0]] as const)[Math.floor(a / 5) % 4]!
    px(g, X + 7, cy + 3, INK)
    px(g, X + 7 + hx, cy + 3 + hy, INK)
    px(g, X + 7 + hx * 2, cy + 3 + hy * 2, INK)
  }
  return g
}

type Block = { x: number; y: number; w: number; h: number; c: string }

/** The grid as few blocks as a greedy sweep finds. */
export const blocks = (g: Grid): Block[] => {
  const c = [...g.c]
  const out: Block[] = []
  for (let y = 0; y < g.h; y++) {
    for (let x = 0; x < g.w; x++) {
      const k = c[y * g.w + x]
      if (k === undefined) continue
      let w = 1
      while (x + w < g.w && c[y * g.w + x + w] === k) w++
      let h = 1
      grow: while (y + h < g.h) {
        for (let i = 0; i < w; i++) if (c[(y + h) * g.w + x + i] !== k) break grow
        h++
      }
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) c[(y + j) * g.w + x + i] = undefined
      out.push({ x, y, w, h, c: k })
    }
  }
  return out
}

export const ALL: Act[] = [
  'listen', 'think', 'read', 'search', 'edit', 'paint', 'write', 'bash', 'python', 'test', 'pass', 'git', 'trash', 'table', 'install', 'web', 'browse',
  'plug', 'mail', 'calendar', 'notes', 'photo', 'film', 'ship', 'plan', 'skill', 'delegate', 'wait', 'compact', 'ask', 'oops', 'stop', 'fail', 'done', 'party',
]
const SAYS: Record<Act, string> = {
  idle: 'Resting', listen: 'Listening', think: 'Thinking', write: 'Writing to you', read: 'Reading', search: 'Searching',
  edit: 'Editing', paint: 'Styling', bash: 'Running', python: 'Python', test: 'Testing', pass: 'It passed', git: 'Git',
  trash: 'Tidying up', table: 'Going through data', install: 'Installing', web: 'On the web', browse: 'Using the browser',
  plug: 'Using a connector', mail: 'Mail', calendar: 'Calendar', notes: 'Notes', photo: 'Looking at a picture', film: 'Making pictures', ship: 'Shipping', plan: 'Planning', skill: 'Using a skill',
  delegate: 'Sending helpers', wait: 'Waiting', ask: 'Asking you', compact: 'Compacting the chat', oops: 'That failed',
  stop: 'Stopped', fail: 'Something broke', done: 'Done', party: 'Done, at last!',
}
const LASTS: Partial<Record<Act, number>> = { done: 36, party: 96, pass: 16, oops: 16, stop: 30, fail: 60 }
const SLOT = 15

/** A beat waiting its turn, and when it came. */
type Cue = Beat & { since: number }

// Moments that are shown soon, and never skipped.
const URGENT = new Set<Act>(['listen', 'done', 'party', 'pass', 'oops', 'stop', 'fail', 'compact', 'ask'])
// Ticks a scene is held, and how long a pause for thought must last to be shown.
const HOLD = 25
const PAUSE = 20

type Machine = {
  props: Show; t: number; act: Act; at: number; note: string; size: Beat['size']; queue: Cue[]; hover: number | undefined; label: string; labelAt: number; seen: number; demo: number
  demoUntil: number; bots: Map<string, Actor>; born: number; sink: number; clear: number; poke: number; pokes: number; trick: number; more: number; gift: number; takes: Map<Act, number>; season: Season; seasonUntil: number; ghost: Grid | undefined; key: string; drawn: Grid
}
const machines = new WeakMap<object, Machine>()

const isPause = (act: Act) => act === 'think' || act === 'write'
// The note on a tool still being written out: the call itself may turn out to be another scene.
const SOON = 'soon'

/** Takes over what a beat says about its act. */
const tell = (m: Machine, b: Beat) => {
  m.note = b.note
  m.size = b.size
}
/** Thins what is waiting: no pause that something already followed, no repeat, no long line. */
const calm = (m: Machine) => {
  // Thought running on into words is one pause, counted from its start.
  for (let i = 1; i < m.queue.length; i++) if (isPause(m.queue[i]!.act) && isPause(m.queue[i - 1]!.act)) m.queue[i]!.since = m.queue[i - 1]!.since
  m.queue = m.queue.filter((c, i) => i === m.queue.length - 1 || (!isPause(c.act) && c.note !== SOON))
  while (m.queue[0]?.act === m.act && !URGENT.has(m.act)) {
    const same = m.queue.shift()!
    if (same.note !== '') tell(m, same)
  }
  if (m.queue.length > 2) m.queue = m.queue.filter((c, i) => URGENT.has(c.act) || i >= m.queue.length - 2)
}
const isDue = (m: Machine, age: number): boolean => {
  const next = m.queue[0]!
  if (URGENT.has(next.act)) return age >= 6
  if (m.act === 'idle' || m.act === 'listen') return age >= 6
  if (isPause(next.act) && !isPause(m.act)) return age >= HOLD && m.t - next.since >= PAUSE
  return age >= HOLD
}

const step = (m: Machine, s: ClientSurface<number>) => {
  m.t++
  for (const b of m.props.beats) if (b.seq > m.seen) { m.seen = b.seq; if (m.demoUntil === 0) m.queue.push({ ...b, since: m.t }) }
  const now = m.props.beats.at(-1)
  if (m.queue.length === 0 && m.demoUntil === 0 && now?.act === m.act) tell(m, now)
  if (m.props.demo > m.demo) { 
    m.demo = m.props.demo
    const isSeason = ['newyear', 'kites', 'holi', 'halloween', 'diwali', 'christmas'].includes(m.props.reel)
    if (isSeason) { m.season = m.props.reel as Season; m.seasonUntil = m.t + 105 }
    const from = isSeason ? 0 : { kitten: 111, juggle: 301, butterfly: 401, stroll: 501, garden: 721, sleep: 0 }[m.props.reel]
    if (from !== undefined) {
      m.act = 'idle'
      m.at = m.props.reel === 'sleep' ? m.t - 901 : m.t
      m.trick = m.t - from
      m.queue = []
      m.demoUntil = 0
    } else {
      m.queue = ALL.filter(a => m.props.reel === '' || a === m.props.reel).map(act => ({ seq: 0, act, note: '', since: m.t }))
      m.demoUntil = 1
      m.at = m.t - 99
    }
  }

  const isDemo = m.demoUntil > 0
  if (!isDemo) calm(m)
  const age = m.t - m.at
  if (m.queue.length > 0 && (isDemo ? age >= 30 : isDue(m, age))) {
    const one = m.queue.shift()!
    m.ghost = RISES.has(m.act) && one.act !== m.act ? m.drawn : undefined
    m.takes.set(one.act, (m.takes.get(one.act) ?? -1) + 1)
    m.act = one.act
    tell(m, one)
    m.at = m.t
  } else if (m.queue.length === 0 && age > ((m.note === AT_LAST ? 40 : LASTS[m.act]) ?? (isDemo ? 80 : Infinity))) {
    m.ghost = RISES.has(m.act) ? m.drawn : undefined
    m.act = 'idle'
    m.at = m.t
    m.demoUntil = 0
  }

  const crew: Bot[] = isDemo && (m.act === 'delegate' || m.act === 'wait')
    ? (['read', 'edit', 'bash', 'search'] as const).map((act, i) => ({ id: `demo${i}`, act, note: 'one of the helpers', kind: (['scout', 'plain', 'planner', 'star'] as const)[i]! }))
    : m.props.bots
  const seats = Math.max(0, Math.floor((Math.floor(s.columns / UX) - 42) / SLOT))
  for (const b of crew) {
    const on = m.bots.get(b.id)
    if (on !== undefined) { if (on.act !== b.act) { on.act = b.act; on.at = m.t } }
    else if (b.act !== 'done') m.bots.set(b.id, { act: b.act, at: m.t, x: -8 - m.bots.size * 6, hue: m.born++, kind: b.kind, note: b.note, fall: m.born % 2 ? 0 : 32 })
  }
  let seat = 0
  for (const [id, b] of m.bots) {
    if (b.act !== 'done' && !crew.some(c => c.id === id)) { b.act = 'done'; b.at = m.t }
    if (b.act === 'done') {
      b.fall = 0
      // Finished: a hop for joy, then the page goes to Claude by hand.
      b.isWalking = m.t - b.at > 12
      if (b.isWalking) b.x += 3
      if (b.x > Math.floor(s.columns / UX) - 24) { m.bots.delete(id); m.gift = m.t }
      continue
    }
    const goal = seat < seats ? 2 + seat * SLOT : -14
    seat++
    if (b.fall !== undefined && b.fall > 0) {
      // Overhead of its seat already; with no seat left, it walks like the rest.
      if (goal < 0) b.fall = 0
      else { b.x = goal; b.fall = Math.max(0, b.fall - 1); b.isWalking = true; continue }
    }
    b.isWalking = Math.abs(goal - b.x) > 0.5
    b.x += Math.sign(goal - b.x) * Math.min(1.5, Math.abs(goal - b.x))
  }

  m.more = Math.max(0, seat - seats)

  // What the pointer is on, in words, and nothing at rest; in the demo, each scene's name.
  const at = m.hover
  const say = (act: Act, note = '') => (note === '' || note === SOON ? SAYS[act] : `${SAYS[act]}: ${note}`).slice(0, s.columns - 2)
  const lines = m.act !== 'edit' || m.size === undefined ? '' : `${m.size[0] > 0 ? ` +${m.size[0]}` : ''}${m.size[1] > 0 ? ` -${m.size[1]}` : ''}`
  const near = at === undefined ? undefined : [...m.bots.values()].find(b => at >= b.x - 1 && at <= b.x + 13)
  m.label = isDemo ? SAYS[m.act] : at === undefined ? '' : near !== undefined ? say(near.act, near.note) : m.act === 'idle' ? '' : say(m.act, m.note === '' ? '' : m.note + lines)
  m.labelAt = !isDemo && near !== undefined ? Math.max(0, Math.min(near.x * UX, s.columns - m.label.length - 2)) : s.columns - m.label.length - 2

  // At rest, Claude ducks behind the box when a line of the chat is under it.
  const right = s.columns
  const isCovering = s.beneath.some(r => r.kind === 'conversation' && r.x + r.columns > right - 13 * UX && r.x < right && r.y + r.rows > s.rows - 1)
  m.clear = isCovering ? 0 : m.clear + 1
  const goal = m.act === 'idle' && m.clear < 10 ? 4 : 0
  m.sink += Math.sign(goal - m.sink)
}

const Stage: ClientModule<Show, number> = (props, surface) => {
  const w = Math.max(30, Math.floor(surface.columns / UX))
  const h = Math.round(surface.rows / UY)
  let m = machines.get(surface)
  if (m === undefined) {
    const beat = props.beats.at(-1)
    const act = beat === undefined || LASTS[beat.act] !== undefined ? 'idle' : beat.act
    m = { props, t: 0, act, at: 0, note: beat?.note ?? '', size: beat?.size, queue: [], hover: undefined, label: '', labelAt: 0, seen: beat?.seq ?? 0, demo: props.demo, demoUntil: 0, bots: new Map(), born: 0, sink: 0, clear: 99, poke: -99, pokes: 0, trick: 0, more: 0, gift: -99, takes: new Map(), season: '', seasonUntil: 0, ghost: undefined, key: '', drawn: grid(1, 1) }
    machines.set(surface, m)
    const mine = m
    surface.onPointer(e => {
      mine.hover = e.type === 'leave' ? undefined : (e.fine?.x ?? e.x) / UX
      if (e.type !== 'down') return
      mine.poke = mine.t
      if (mine.act !== 'idle') return
      mine.pokes++
      mine.at = mine.t
    })
    surface.every(MS, () => {
      if (!surface.isWindowFocused && mine.act === 'idle' && mine.hover === undefined && mine.t - mine.poke > 34 && mine.queue.length === 0 && mine.bots.size === 0) {
        if (mine.props.beats.every(b => b.seq <= mine.seen) && mine.props.demo === mine.demo) return
      }
      step(mine, surface)
      const W = Math.max(30, Math.floor(surface.columns / UX))
      const H = Math.round(surface.rows / UY)
      const isStill = surface.isMotionReduced
      const next = paint(mine.act, isStill ? 12 : mine.t, isStill ? 14 : mine.t - mine.at, [...mine.bots.values()], W, H, { sink: mine.sink, poke: mine.t - mine.poke, more: mine.more, gift: mine.t - mine.gift, season: mine.t < mine.seasonUntil ? mine.season : mine.props.season, isNight: mine.props.isNight, pokes: mine.pokes, trick: mine.trick, note: mine.note, take: (mine.takes.get(mine.act) ?? 0) + mine.props.seed, size: mine.size, jobs: mine.props.jobs, ghost: isStill ? undefined : mine.ghost })
      const key = `${next.c.join()}|${mine.label}|${Math.round(mine.labelAt)}`
      if (key === mine.key) return
      mine.key = key
      mine.drawn = next
      surface.setState(mine.t)
    })
  }
  m.props = props
  const g = m.key === '' ? paint(m.act, 12, 14, [], w, h) : m.drawn
  const { Box, Text } = surface.elements
  const art = blocks(g).map(b =>
    Box({
      position: 'absolute',
      left: b.x * UX,
      top: b.y * UY,
      // A hair over, so neighbours leave no seam between them.
      width: b.w * UX + 0.02,
      height: b.h * UY + 0.01,
      backgroundColor: b.c,
    }),
  )
  const label =
    m.label === ''
      ? []
      : [
          Box({
            position: 'absolute', top: 0, left: m.labelAt, height: 1, paddingX: 1, backgroundColor: DARK,
            children: Text({ color: PAPER, wrap: 'clip', children: m.label }),
          }),
        ]

  return Box({
    width: surface.columns,
    height: surface.rows,
    children: [...art, ...label],
  })
}

export default Stage
