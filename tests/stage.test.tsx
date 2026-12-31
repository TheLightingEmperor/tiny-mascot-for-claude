import { expect, test } from 'claude-code/testing'

const CELL = {
  plugin: 'tiny-mascot-mod', component: 'BesidePrompt', requestId: 'beside', surface: 'desktop',
  props: { maxColumns: 0, floatRows: 14, floatColumns: 90, isWorking: false, view: {} },
} as const

test('draws, follows a tool call, and plays every scene', async ($, on) => {
  on('command.register', () => ({ value: { command: 'tiny-mascot' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('tool.call', () => ({ result: {} }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = (await $.ui.mount(CELL as never)) as unknown as {
    advance: (ms: number) => Promise<void>
    find: (q: object) => Promise<object | undefined>
    findAll: (q: object) => Promise<object[]>
    resize: (to: { columns: number; rows: number }) => Promise<void>
    unmount: () => Promise<void>
  }
  await ui.resize({ columns: 34, rows: 4 })
  const body = async () => {
    const all = (await ui.findAll({ type: 'Box', in: 'stage' })) as { props: { backgroundColor?: string } }[]
    return all.some(b => b.props.backgroundColor === 'clawd_body')
  }
  await ui.advance(500)
  expect(await body()).toBe(true)
  await $.tool.call({ tool: 'Bash', command: 'ls' } as never)
  await ui.advance(3000)
  await $.command.run({ command: 'tiny-mascot', args: 'demo' } as never)
  for (let i = 0; i < 80; i++) {
    await ui.advance(1000)
    expect(await body()).toBe(true)
  }
  expect(await body()).toBe(true)
  await ui.unmount()
})

test('a streamed reply passes through unchanged', async ($, on) => {
  on('turn.step', async function* (_, e) {
    yield { kind: 'text', index: 0, text: 'hel' } as never
    yield { kind: 'text', index: 0, text: 'lo' } as never
    return { turnId: e.turnId, index: e.index, answer: 'hello', toolUses: [], stopReason: 'end_turn', usage: null } as never
  })
  const stream = $.turn.step({ turnId: 't', index: 0, model: 'm', messageCount: 1 } as never)
  const it = (stream as unknown as AsyncIterable<{ text: string }>)[Symbol.asyncIterator]()
  let got = ''
  let one = await it.next()
  while (!one.done) {
    got += one.value.text
    one = await it.next()
  }
  expect(got).toBe('hello')
  expect((one.value as { answer: string }).answer).toBe('hello')
})
