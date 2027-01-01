import { expect, test } from 'claude-code/testing'

const CELL = {
  plugin: 'tiny-mascot-mod', component: 'BesidePrompt', requestId: 'beside', surface: 'desktop',
  props: { maxColumns: 0, floatRows: 14, floatColumns: 90, isWorking: false, view: {} },
} as const
const FIRST_BOT = '#7fb2e5'
const HAT = '#7a5cc0'
const PRESS = '#cfc8ba'

type Stage = {
  advance: (ms: number) => Promise<void>
  findAll: (q: object) => Promise<object[]>
  pointer: (e: object) => Promise<void>
  find: (q: object) => Promise<{ text: string } | undefined>
  resize: (to: { columns: number; rows: number }) => Promise<void>
  unmount: () => Promise<void>
}
const colors = async (ui: Stage) =>
  new Set(((await ui.findAll({ type: 'Box', in: 'stage' })) as { props: { backgroundColor?: string } }[]).map(b => b.props.backgroundColor))

test('a subagent walks in, works, and leaves when done', async ($, on) => {
  on('agent.spawn', () => ({ model: 'haiku', agentId: 'a1' }))
  on('turn.complete', () => ({ text: '' }))
  on('tool.call', () => ({ result: {} }))
  const ui = (await $.ui.mount(CELL as never)) as unknown as Stage
  await ui.resize({ columns: 34, rows: 4 })
  await ui.advance(500)
  expect((await colors(ui)).has(FIRST_BOT)).toBe(false)
  await $.agent.spawn({ prompt: 'x', description: 'Check the logs' } as never)
  await ui.advance(2500)
  expect((await colors(ui)).has(FIRST_BOT)).toBe(true)
  await $.turn.complete({ turnId: 't', agentId: 'a1', reason: 'answer', answer: 'ok' } as never)
  await ui.advance(6000)
  expect((await colors(ui)).has(FIRST_BOT)).toBe(false)
  await ui.unmount()
})

test('the demo reaches its late scenes and then rests', async $ => {
  const ui = (await $.ui.mount(CELL as never)) as unknown as Stage
  await ui.resize({ columns: 34, rows: 4 })
  await ui.advance(300)
  await $.command.run({ command: 'tiny-mascot', args: '' } as never)
  const seenAt = new Map<string, number>()
  for (let i = 0; i < 420; i++) {
    await ui.advance(300)
    for (const c of await colors(ui)) if (c !== undefined && !seenAt.has(c)) seenAt.set(c, i)
  }
  expect(seenAt.has(HAT)).toBe(true)
  expect(seenAt.has(PRESS)).toBe(true)
  // At rest again: Claude alone, in two colors, between its tricks.
  let isAlone = false
  for (let i = 0; i < 60 && !isAlone; i++) {
    await ui.advance(300)
    isAlone = (await colors(ui)).size <= 3
  }
  expect(isAlone).toBe(true)
  await ui.unmount()
})

test('one scene can be asked for by name, and an unknown word lists them', async $ => {
  const ui = (await $.ui.mount(CELL as never)) as unknown as Stage
  await ui.resize({ columns: 34, rows: 4 })
  await ui.advance(300)
  await $.command.run({ command: 'tiny-mascot', args: 'cat' } as never)
  await ui.advance(4000)
  expect((await colors(ui)).has('#9aa0ab')).toBe(true)
  await $.command.run({ command: 'tiny-mascot', args: 'magic' } as never)
  await ui.advance(3000)
  expect((await colors(ui)).has(HAT)).toBe(true)
  await ui.advance(9000)
  expect((await colors(ui)).has(HAT)).toBe(false)
  const said = (await $.command.run({ command: 'tiny-mascot', args: 'banana' } as never)) as unknown as { text: string }
  expect(said.text.includes('kitten')).toBe(true)
  await ui.unmount()
})

test('the second time round, a scene plays its other version', async ($, on) => {
  on('tool.call', () => ({ result: {} }))
  const ui = (await $.ui.mount(CELL as never)) as unknown as Stage
  await ui.resize({ columns: 34, rows: 4 })
  await ui.advance(300)
  const RADAR = '#173a25'
  const seen: boolean[] = []
  for (const tool of ['Grep', 'Read', 'Grep', 'Read', 'Grep']) {
    await $.tool.call({ tool, pattern: 'x', file_path: '/a' } as never)
    await ui.advance(2600)
    if (tool === 'Grep') seen.push((await colors(ui)).has(RADAR))
  }
  expect(seen.join()).toBe('false,true,false')
  await ui.unmount()
})

test('two that finish together high-five, then both leave', async ($, on) => {
  let n = 0
  on('agent.spawn', () => ({ model: 'haiku', agentId: `a${++n}` }))
  on('turn.complete', () => ({ text: '' }))
  const ui = (await $.ui.mount(CELL as never)) as unknown as Stage
  await ui.resize({ columns: 34, rows: 4 })
  await ui.advance(300)
  await $.agent.spawn({ prompt: 'x' } as never)
  await $.agent.spawn({ prompt: 'y' } as never)
  await ui.advance(3000)
  for (const agentId of ['a1', 'a2']) await $.turn.complete({ turnId: 't', agentId, reason: 'answer', answer: 'ok' } as never)
  let isGold = false
  for (let i = 0; i < 8; i++) {
    await ui.advance(100)
    isGold ||= (await colors(ui)).has('#f2c14e')
  }
  expect(isGold).toBe(true)
  await ui.advance(7000)
  expect((await colors(ui)).has(FIRST_BOT)).toBe(false)
  await ui.unmount()
})

test('a blink of thought between two steps is not shown, a real pause is', async ($, on) => {
  on('turn.step', async function* (_, e) {
    yield { kind: 'text', index: 0, text: 'hm' } as never
    return { turnId: e.turnId, index: e.index, answer: 'hm', toolUses: [], stopReason: 'end_turn', usage: null } as never
  })
  on('tool.call', () => ({ result: {} }))
  const ui = (await $.ui.mount(CELL as never)) as unknown as Stage
  await ui.resize({ columns: 34, rows: 4 })
  await ui.advance(300)
  const SERPENT = '#3f7fbf'
  await $.tool.call({ tool: 'Bash', command: 'python3 a.py' } as never)
  await ui.advance(3000)
  expect((await colors(ui)).has(SERPENT)).toBe(true)
  for await (const _ of $.turn.step({ turnId: 't', index: 0, model: 'm', messageCount: 1 } as never) as unknown as AsyncIterable<unknown>) void _
  await ui.advance(500)
  await $.tool.call({ tool: 'Bash', command: 'python3 b.py' } as never)
  for (let i = 0; i < 20; i++) {
    await ui.advance(100)
    expect((await colors(ui)).has(SERPENT)).toBe(true)
  }
  for await (const _ of $.turn.step({ turnId: 't', index: 0, model: 'm', messageCount: 1 } as never) as unknown as AsyncIterable<unknown>) void _
  await ui.advance(4000)
  expect((await colors(ui)).has(SERPENT)).toBe(false)
  await ui.unmount()
})

test('a command goes straight to its own scene, and a quick one is still shown', async ($, on) => {
  on('tool.call', () => ({ result: {} }))
  on('turn.step', async function* (_, e) {
    yield { kind: 'tool', index: 0, id: 'toolu_1', name: 'Bash' } as never
    return { turnId: e.turnId, index: e.index, answer: '', toolUses: [], stopReason: 'tool_use', usage: null } as never
  })
  const ui = (await $.ui.mount(CELL as never)) as unknown as Stage
  await ui.resize({ columns: 34, rows: 4 })
  await ui.advance(300)
  const step = async () => { for await (const _ of $.turn.step({ turnId: 't', index: 0, model: 'm', messageCount: 1 } as never) as unknown as AsyncIterable<unknown>) void _ }
  const seen = new Set<string | undefined>()
  const watch = async (ticks: number) => { for (let i = 0; i < ticks; i++) { await ui.advance(100); for (const c of await colors(ui)) seen.add(c) } }
  await $.tool.call({ tool: 'WebFetch', url: 'https://a.b', prompt: '' } as never)
  await watch(10)
  await step()
  await $.tool.call({ tool: 'Bash', command: 'python3 a.py' } as never)
  await step()
  await watch(40)
  expect(seen.has('#3f7fbf')).toBe(true)
  await ui.unmount()
})

test('a festival can be seen by name, and passes', async $ => {
  const ui = (await $.ui.mount(CELL as never)) as unknown as Stage
  await ui.resize({ columns: 34, rows: 4 })
  await ui.advance(300)
  const LAMP = '#b5562f'
  await $.command.run({ command: 'tiny-mascot', args: 'diwali' } as never)
  await ui.advance(2000)
  expect((await colors(ui)).has(LAMP)).toBe(true)
  await ui.advance(12000)
  expect((await colors(ui)).has(LAMP)).toBe(false)
  await ui.unmount()
})

test('hovering says what is happening now, and nothing at rest', async ($, on) => {
  on('tool.call', () => ({ result: {} }))
  on('agent.spawn', () => ({ model: 'haiku', agentId: 'a1' }))
  on('turn.complete', () => ({ text: '' }))
  const ui = (await $.ui.mount(CELL as never)) as unknown as Stage
  await ui.resize({ columns: 34, rows: 4 })
  await ui.advance(300)
  const label = async () => ((await ui.find({ type: 'Text', in: 'stage' })) as { text?: string } | undefined)?.text
  const hover = async (x: number) => { await ui.pointer({ type: 'move', x, y: 3 }); await ui.advance(300) }
  await $.tool.call({ tool: 'Edit', file_path: '/a/site.ts', old_string: 'a', new_string: 'b' } as never)
  await ui.advance(1500)
  expect(await label()).toBeUndefined()
  await hover(30)
  expect(await label()).toBe('Editing: site.ts +1 -1')
  await $.agent.spawn({ subagentType: 'Explore', description: 'Check the logs', prompt: 'x' } as never)
  await ui.advance(8000)
  await hover(1)
  expect(await label()).toBe('Thinking: Check the logs')
  await ui.pointer({ type: 'leave', x: 1, y: 3 })
  await ui.advance(300)
  expect(await label()).toBeUndefined()
  await $.turn.complete({ turnId: 't', reason: 'answer', answer: 'ok' } as never)
  await ui.advance(9000)
  await hover(30)
  expect(await label()).toBeUndefined()
  await ui.unmount()
})

test('tests that pass after failing win a cup, and only then', async ($, on) => {
  let isError = false
  on('tool.call', () => ({ result: {}, isError }) as never)
  const ui = (await $.ui.mount(CELL as never)) as unknown as Stage
  await ui.resize({ columns: 34, rows: 4 })
  await ui.advance(300)
  const CUP = '#fff3c4'
  const run = async (fails: boolean) => {
    isError = fails
    await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
    let hasCup = false
    for (let i = 0; i < 40; i++) { await ui.advance(100); hasCup ||= (await colors(ui)).has(CUP) }
    return hasCup
  }
  expect(await run(false)).toBe(false)
  expect(await run(true)).toBe(false)
  expect(await run(false)).toBe(true)
  expect(await run(false)).toBe(false)
  await ui.unmount()
})

test('a bot whose step fails shows it until its next step', async ($, on) => {
  let isError = true
  on('tool.call', () => ({ result: {}, isError }) as never)
  on('agent.spawn', () => ({ model: 'haiku', agentId: 'a1' }))
  const ui = (await $.ui.mount(CELL as never)) as unknown as Stage
  await ui.resize({ columns: 34, rows: 4 })
  await ui.advance(300)
  const RED = '#e5534b'
  await $.agent.spawn({ prompt: 'x', description: 'Check the logs' } as never)
  await ui.advance(8000)
  expect((await colors(ui)).has(RED)).toBe(false)
  await $.tool.call({ tool: 'Bash', command: 'ls', agentId: 'a1' } as never)
  const isRed = async () => { let any = false; for (let i = 0; i < 12; i++) { await ui.advance(100); any ||= (await colors(ui)).has(RED) } return any }
  expect(await isRed()).toBe(true)
  isError = false
  await $.tool.call({ tool: 'Grep', pattern: 'x', agentId: 'a1' } as never)
  await ui.advance(300)
  expect(await isRed()).toBe(false)
  await ui.unmount()
})
