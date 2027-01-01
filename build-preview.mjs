// Builds preview.html, every scene moving, from hooks/stage.ts: node build-preview.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
const here = new URL('.', import.meta.url)
const js = stripTypeScriptTypes(readFileSync(new URL('hooks/stage.ts', here), 'utf8'), { mode: 'strip' })
  .replace(/^import .*$/gm, '').replace(/^export default .*$/gm, '').replace(/^export (?=const)/gm, '').replace(/^export\s*$/gm, '').replace(/<\/script/g, '<\\/script')
writeFileSync(new URL('preview.html', here), `<!doctype html><meta charset="utf-8"><title>Tiny Mascot, every scene</title>
<style>body{margin:0;background:#191919;color:#aaa;font:12px -apple-system,sans-serif;padding:8px}
#g{display:grid;grid-template-columns:repeat(6,1fr);gap:6px}canvas{width:100%;display:block;image-rendering:pixelated;border-bottom:4px solid #333}.w{grid-column:span 2}</style>
<div id="g"></div><script>
${js}
const col = c => c === 'clawd_body' ? '#d97757' : c
const crew = ['read', 'edit', 'bash', 'search', 'web', 'write'].map((act, i) => ({ act, at: 0, x: 2 + i * 15, hue: i, kind: ['scout', 'plain', 'planner', 'star', 'scout', 'plain'][i] }))
const LEN = { oops: 16, stop: 30, done: 36, fail: 60, listen: 15, pass: 16 }
const cells = [...[['think', 2], ['think', 3], ['think', 4], ['test', 2], ['test', 3], ['write', 2], ['write', 3], ['browse', 2], ['bash', 2], ['edit', 2]].map(([a, take]) => [a, a + ', version ' + (take + 1), [], { take, size: [12, 3] }]),
  ['edit', 'edit, real size', [], { size: [128, 35] }], ['plan', 'plan, climb 2 of 5', [], { take: 1, note: '2 of 5 done' }], ['plan', 'plan, climb 5 of 5', [], { take: 1, note: '5 of 5 done' }], ['bash', 'a bot whose step failed', crew.slice(0, 3).map((b, i) => ({ ...b, x: 70 + i * 15, act: i === 1 ? 'oops' : b.act })), {}, true], ['pass', 'pass, comeback', [], { note: 'at last' }],
  ...[0, 4, 12].map(jobs => ['idle', 'garden after ' + jobs + ' jobs', [], { jobs, trick: -760 }]),
  ['delegate', 'delegate, with six bots', crew, {}, true], ['idle', 'resting while bots work (+3 more)', crew, { more: 3 }, true], ['idle', 'asleep', [], {}, true, 1000], ['party', 'party, after a long job', [], {}, true], ['read', 'bots handing in their work', crew.slice(0, 3).map((b, i) => ({ ...b, act: 'done', isWalking: true, x: 40 + i * 26 })), { gift: 4 }, true], ...['think', 'browse', 'delegate', 'read', 'search', 'edit', 'write', 'bash', 'test', 'git', 'web', 'install', 'wait', 'done', 'skill', 'mail', 'ship'].map(a => [a, a + ', second version', [], { take: 1 }]), ['bash', 'two finish together', crew.slice(0, 2).map(b => ({ ...b, act: 'done', isWalking: false })), {}, true], ...['oops', 'fail', 'compact', 'pass', 'trash', 'python', 'plug', 'film', 'paint', 'table', 'stop'].map(a => [a, a + ', second version', [], { take: 1 }]), ['idle', 'dream one', [], {}, true, 1080], ['idle', 'dream two', [], {}, true, 1500], ['idle', 'dream three', [], {}, true, 1920], ['idle', 'dream four', [], {}, true, 2340], ...['kites', 'holi', 'halloween', 'diwali', 'christmas'].map(season => ['idle', season, [], { season }, true]), ['think', 'new year hat', [], { season: 'newyear' }, true],
  ...['idle', ...ALL.filter(a => a !== 'party')].map(a => [a, a, [], {}, false])]
const T0 = Number(new URLSearchParams(location.search).get('t') ?? -1)
const views = cells.map(([act, name, bots, extra, wide, from = 0]) => {
  const d = document.createElement('div'); if (wide) d.className = 'w'
  const c = document.createElement('canvas'); const W = 132, V = wide ? 132 : 66
  c.width = V; c.height = 32; d.append(name, c); document.getElementById('g').append(d)
  return { act, bots, extra, c, W, V, from }
})
let t = Math.max(0, T0)
window.show = at => { t = at; for (const v of views) {
  const a = (LEN[v.act] ? t % (LEN[v.act] + 8) : t) + v.from
  const g = paint(v.act, t, a, v.bots, v.W, 32, v.extra), x = v.c.getContext('2d')
  x.clearRect(0, 0, 200, 40); for (const b of blocks(g)) { x.fillStyle = col(b.c); x.fillRect(b.x - (v.W - v.V), b.y, b.w, b.h) } } }
show(t); let timer = setInterval(() => show(t + 1), 100); window.hold = at => { clearInterval(timer); show(at) }
</script>`)
