import { expect, test } from 'claude-code/testing'

import { actOf, noteOf, progressOf, sceneOf, seasonOf, sizeOf } from '../hooks/acts'

test('each tool plays the scene that fits it', () => {
  const bash = (c: string) => actOf('Bash', c)
  expect(bash('git status')).toBe('git')
  expect(bash('cd x && git push origin main')).toBe('ship')
  expect(bash('npm install three')).toBe('install')
  expect(bash('npm test')).toBe('test')
  expect(bash('ffmpeg -i a.mp4 b.mp4')).toBe('film')
  expect(bash('python3 go.py')).toBe('python')
  expect(bash('rm -rf build')).toBe('trash')
  expect(bash('echo hi')).toBe('bash')
  expect(actOf('Edit', '', '/a/site.css')).toBe('paint')
  expect(actOf('mcp__connector__get_values')).toBe('table')
  expect(actOf('Read')).toBe('read')
  expect(actOf('Edit')).toBe('edit')
  expect(actOf('Agent')).toBe('delegate')
  expect(actOf('mcp__ccd_turn__update_plan')).toBe('plan')
  expect(actOf('mcp__Claude_Browser__computer')).toBe('browse')
  expect(actOf('mcp__claude-artifacts__publish_files')).toBe('ship')
  expect(actOf('mcp__connector__create_draft')).toBe('mail')
  expect(actOf('mcp__DaVinci_Resolve__run_script')).toBe('film')
  expect(actOf('mcp__connector__notion-fetch')).toBe('notes')
  expect(actOf('mcp__connector__list_events')).toBe('calendar')
  expect(actOf('mcp__connector__apollo_usage')).toBe('plug')
  expect(actOf('Read', '', '/a/shot.png')).toBe('photo')
})

test('the clipboard counts the real steps', () => {
  const step = (status: string) => ({ content: 'x', status })
  expect(progressOf({ items: [step('completed'), step('in_progress'), step('pending')] })).toBe('1 of 3 done')
  expect(progressOf({ advance: true })).toBe('2 of 3 done')
  expect(progressOf({ done: [3, 9] })).toBe('3 of 3 done')
})

test('names find their scene', () => {
  expect(sceneOf('Rocket')).toBe('ship')
  expect(sceneOf('banana')).toBeUndefined()
})

test('festivals fall on their days', () => {
  const on = (y: number, m: number, d: number) => seasonOf(new Date(y, m - 1, d, 13))
  expect(on(2027, 1, 1)).toBe('newyear')
  expect(on(2027, 1, 14)).toBe('kites')
  expect(on(2027, 3, 22)).toBe('holi')
  expect(on(2027, 10, 29)).toBe('diwali')
  expect(on(2027, 10, 31)).toBe('halloween')
  expect(on(2027, 12, 25)).toBe('christmas')
  expect(on(2027, 6, 5)).toBe('')
  expect(on(2041, 3, 22)).toBe('')
})

test('hover notes are short and to the point', () => {
  expect(noteOf({ file_path: '/a/b/stage.ts' })).toBe('stage.ts')
  expect(noteOf({ url: 'https://www.example.com/a?b=1' })).toBe('example.com')
  expect(noteOf({ command: 'x'.repeat(80) }).length).toBe(26)
})

test('an edit is sized by the lines it changes', () => {
  expect(sizeOf({ old_string: 'a\nb\nc', new_string: 'a\nx\ny\nc' })).toEqual([2, 1])
  expect(sizeOf({ content: 'one\ntwo\n' })).toEqual([2, 0])
  expect(sizeOf({ old_string: 'a\nb', new_string: '' })).toEqual([0, 2])
  expect(sizeOf({ command: 'ls' })).toBeUndefined()
})
