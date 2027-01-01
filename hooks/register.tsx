import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Act, Beat, Show } from '../types'
import { actOf, kindOf, noteOf, progressOf, SCENE_LIST, sceneOf, seasonOf, sizeOf } from './acts'

const EMPTY: Show = { beats: [], bots: [], demo: 0, reel: '', isOff: false, season: '', isNight: false, seed: 0, jobs: 0 }
const show = atom({ plugin: 'tiny-mascot-mod', key: 'show' } as const, EMPTY, { shape: 'show-10' })

const WIDTH = 34
const HEIGHT = 4

let last: Act | undefined
let startedAt = 0
// Tests have failed since they last passed.
let hasFailed = false

// Never awaited by the hooks: the mascot must not slow a turn or fail one.
const change = ($: EngineInterface, fn: (s: Show) => Show) => {
  void Promise.resolve(update($, show, fn)).catch(() => undefined)
}
// 'soon' marks a tool still being written out (`SOON` in stage.ts): its call is played anew.
let wasSoon = false
const play = ($: EngineInterface, act: Act, note = '', size?: Beat['size']) => {
  const more = { note, ...(size !== undefined && { size }) }
  const isCall = wasSoon && note !== 'soon'
  if (act === last && !isCall) {
    // The same scene goes on, about something else.
    if (note !== '' && note !== 'soon') change($, s => ({ ...s, beats: s.beats.map((b, i) => (i === s.beats.length - 1 ? { seq: b.seq, act: b.act, ...more } : b)) }))
    return
  }
  last = act
  wasSoon = note === 'soon'
  change($, s => ({
    ...s,
    beats: [...s.beats, { seq: (s.beats.at(-1)?.seq ?? 0) + 1, act, ...more }].slice(-6),
  }))
}
const bot = ($: EngineInterface, id: string, act: Act) =>
  change($, s =>
    s.bots.some(b => b.id === id && b.act !== act)
      ? { ...s, bots: s.bots.map(b => (b.id === id ? { ...b, act } : b)) }
      : s,
  )

/** Reads the clock: the day's festival, and whether it is night. */
const lookOutside = async ($: Parameters<typeof change>[0]) => {
  const now = await $.clock.now().catch(() => 0)
  const day = new Date(now)
  const season = now > 0 ? seasonOf(day) : ''
  const isNight = now > 0 && (day.getHours() >= 21 || day.getHours() < 6)
  change($, s => (s.season === season && s.isNight === isNight ? s : { ...s, season, isNight }))
  return now
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'tiny-mascot',
      description: 'Tiny Mascot on the prompt box: demo, one scene by name, off or on',
      argumentHint: 'demo | kitten | rocket | bots | … | off | on',
    })
    change($, s => ({ ...s, beats: [], bots: [] }))
    // Each session starts its scenes at another version.
    void lookOutside($).then(now => change($, s => ({ ...s, seed: Math.floor(now / 60_000) % 60 })))
    return next(e)
  })

  on('command.run', { command: 'tiny-mascot' }, ($, e) => {
    const word = e.args.trim()
    if (word === 'off' || word === 'on') {
      change($, s => ({ ...s, isOff: word === 'off' }))
      return { text: `Tiny Mascot is ${word}.` }
    }
    if (word !== '' && word !== 'demo') {
      const reel = sceneOf(word)
      if (reel === undefined) return { text: `Tiny Mascot can play: ${SCENE_LIST}.` }
      change($, s => ({ ...s, isOff: false, demo: s.demo + 1, reel }))
      return { text: `Tiny Mascot is playing "${word}", above the prompt box.` }
    }
    change($, s => ({ ...s, isOff: false, demo: s.demo + 1, reel: '' }))
    return { text: 'Tiny Mascot is running through every scene, above the prompt box.' }
  })

  on('prompt.submit', ($, e, next) => {
    play($, 'listen')
    void lookOutside($).then(now => { startedAt = now })
    return next(e)
  })

  on('turn.step', async function* ($, e, next) {
    const act = (a: Act, note = '') => (e.agentId === undefined ? play($, a, note) : bot($, e.agentId, a))
    // A turn nobody typed for, such as one a finished background task starts.
    if (e.agentId === undefined && startedAt === 0) void lookOutside($).then(now => { startedAt = now })
    act('think')
    const stream = next(e)
    for await (const chunk of stream) {
      if (chunk.kind === 'thinking') act('think')
      else if (chunk.kind === 'text') act('write')
      else if (chunk.kind === 'tool') act(actOf(chunk.name), 'soon')
      yield chunk
    }
    return await stream.result
  })

  on('tool.call', async ($, e, next) => {
    const act = actOf(e.tool, e.tool === 'Bash' ? e.command : '', 'file_path' in e ? String(e.file_path) : '')
    const input = e as unknown as Record<string, unknown>
    if (e.agentId !== undefined) {
      bot($, e.agentId, act)
      const ran = await next(e)
      if (ran.deny === undefined && ran.isError === true) bot($, e.agentId, 'oops')
      return ran
    }
    play($, act, (act === 'plan' ? progressOf(input) : '') || noteOf(input), act === 'edit' || act === 'paint' ? sizeOf(input) : undefined)
    const ran = await next(e)
    if (ran.deny === undefined && ran.isError === true) {
      if (act === 'test') hasFailed = true
      play($, 'oops')
    } else if (act === 'test' && ran.deny === undefined) {
      // `AT_LAST` in stage.ts.
      play($, 'pass', hasFailed ? 'at last' : '')
      hasFailed = false
    }
    return ran
  })

  on('agent.spawn', async ($, e, next) => {
    const born = await next(e)
    const id = born.deny === undefined ? born.agentId : undefined
    if (id !== undefined) {
      change($, s => ({
        ...s,
        bots: [...s.bots.filter(b => b.id !== id && b.act !== 'done'), { id, act: 'think' as const, kind: kindOf(e.subagentType ?? ''), note: noteOf({ description: e.description ?? '' }) }].slice(-12),
      }))
    }
    return born
  })

  on('turn.complete', async ($, e, next) => {
    if (e.agentId !== undefined) {
      bot($, e.agentId, 'done')
      return next(e)
    }
    // Two minutes of work or more earns fireworks.
    const now = await $.clock.now().catch(() => 0)
    const isLong = startedAt > 0 && now - startedAt > 120_000
    play($, e.reason === 'answer' ? (isLong ? 'party' : 'done') : e.reason === 'aborted' ? 'stop' : 'fail')
    startedAt = 0
    if (e.reason === 'answer') change($, s => ({ ...s, jobs: s.jobs + 1 }))
    return next(e)
  })

  on('session.compact', async ($, e, next) => {
    play($, 'compact')
    const result = await next(e)
    play($, 'think')
    return result
  })

  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    const s = await read($, show)
    if (s.isOff || e.surface !== 'desktop' || e.props.floatRows < HEIGHT || e.props.floatColumns < 24) {
      return next(e)
    }
    const { Box, Client } = $.ui.resolve(e)
    const width = Math.min(WIDTH, Math.floor(e.props.floatColumns) - 4)

    return (
      <Box width={0} height={0}>
        <Box position="absolute" anchor="above" bottom={0} right={4.4} width={width} height={HEIGHT}>
          <Client key="stage" module="./stage.ts" width={width} height={HEIGHT} props={s} />
        </Box>
      </Box>
    )
  })
}
