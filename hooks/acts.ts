import type { Act, Kind, Season } from '../types'

/** Which little scene a tool call is played as. */
export const actOf = (tool: string, command = '', path = ''): Act => {
  if (tool === 'Bash') {
    if (/\bgit push\b|\bgh (pr|release) create\b|\b(npm|pnpm|yarn|cargo) publish\b|\b(netlify|vercel|wrangler|fly) .*deploy\b/.test(command)) return 'ship'
    if (/\b(git|gh)\s/.test(command)) return 'git'
    if (/\b(npm|pnpm|yarn|bun|pip3?|uv|brew|cargo)\s+(i|ci|install|add)\b/.test(command)) return 'install'
    if (/\b(test|pytest|vitest|jest|tsc|eslint|lint|validate|playwright)\b/.test(command)) return 'test'
    if (/\b(ffmpeg|ffprobe|blender|remotion|hyperframes|whisper(-cli)?|magick)\b/i.test(command)) return 'film'
    if (/\b(curl|wget)\s/.test(command)) return 'web'
    if (/^\s*(grep|rg|find|ls|fd)\b/.test(command)) return 'search'
    if (/^\s*sleep\b/.test(command)) return 'wait'
    if (/^\s*(rm|rmdir|trash)\s/.test(command)) return 'trash'
    if (/\b(psql|sqlite3|duckdb|mysql)\b/.test(command)) return 'table'
    if (/\bpython3?\b/.test(command)) return 'python'
    return 'bash'
  }
  if (tool === 'Read' && /\.(png|jpe?g|gif|webp|heic|svg|pdf)$/i.test(path)) return 'photo'
  if (/^(Edit|Write)$/.test(tool) && /\.(css|scss|sass|less|svg|glsl|frag|vert)$/i.test(path)) return 'paint'
  if (/^(Edit|Write|MultiEdit|NotebookEdit)$/.test(tool)) return 'edit'
  if (/^(Read|NotebookRead|ReadMcpResourceTool)$/.test(tool)) return 'read'
  if (/^(Grep|Glob|ToolSearch|ListMcpResourcesTool)$/.test(tool)) return 'search'
  if (/^(WebFetch|WebSearch)$/.test(tool)) return 'web'
  if (/^(Agent|Task|Workflow|SendMessage)$/.test(tool)) return 'delegate'
  if (/^(TodoWrite|Task(Create|Update|List|Get)|EnterPlanMode|ExitPlanMode)$|update_plan$/.test(tool)) return 'plan'
  if (tool === 'Skill') return 'skill'
  if (tool === 'AskUserQuestion') return 'ask'
  if (/^(Monitor|ScheduleWakeup|TaskOutput)$|wait$/i.test(tool)) return 'wait'
  if (/^mcp__(Claude_Browser|claude-in-chrome|computer-use|Claude_Code_iOS)/i.test(tool)) return 'browse'
  if (/^(Artifact|SendUserFile)$/.test(tool) || /__(publish|deploy)_|__edit_version$/i.test(tool)) return 'ship'
  if (/__(send_message|create_draft|update_draft|send_draft|reply|forward|search_threads|get_thread|get_message)$/.test(tool)) return 'mail'
  if (/resolve|remotion|__(generate|render|upscale|reframe)_?(image|video|audio|3d|asset)?|__motion_control$/i.test(tool)) return 'film'
  if (/__((list|create|update|delete|get|search|respond_to)_events?|list_calendars|suggest_time|notion-calendar-[\w-]+)$/.test(tool)) return 'calendar'
  if (/__(notion-(fetch|search|create-pages|update-page|get-[\w-]+)|read_doc|update_doc|read_file_content|my_notes_[\w-]+)$/.test(tool)) return 'notes'
  if (/__(get|append|update)_values$|__(query|crm|notion-query|site-explorer|keywords-explorer|gsc|web-analytics)[\w-]*$|__execute_report$/.test(tool)) return 'table'
  if (tool.startsWith('mcp__')) return 'plug'
  return 'think'
}

/** What a subagent of this type wears. */
export const kindOf = (type: string): Kind =>
  /explore|search|research|fetch|guide/i.test(type) ? 'scout' : /plan|architect|review/i.test(type) ? 'planner' : /gemini/i.test(type) ? 'star' : 'plain'

const text = (v: unknown): string => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '')
const leaf = (v: unknown): string => text(v).split('/').at(-1) ?? ''

/** A few words on what a call is about, for the hover label. */
export const noteOf = (input: Readonly<Record<string, unknown>>): string => {
  const said =
    text(input.description) || leaf(input.file_path) || text(input.query) || text(input.pattern) ||
    text(input.url).replace(/^https?:\/\/(www\.)?/, '').split(/[/?#]/)[0] || text(input.skill) || text(input.command)
  return said.length > 26 ? `${said.slice(0, 25)}…` : said
}

const lines = (v: unknown): string[] => (typeof v !== 'string' || v === '' ? [] : v.replace(/\n$/, '').split('\n'))
/** An edit's lines added and taken away, less what its two texts share at either end; undefined for any other call. */
export const sizeOf = (input: Readonly<Record<string, unknown>>): readonly [number, number] | undefined => {
  const after = lines(input.new_string ?? input.content ?? input.new_source)
  const before = lines(input.old_string)
  let same = 0
  while (same < after.length && same < before.length && after[same] === before[same]) same++
  let tail = 0
  while (tail < after.length - same && tail < before.length - same && after.at(-1 - tail) === before.at(-1 - tail)) tail++
  const size = [after.length - same - tail, before.length - same - tail] as const
  return size[0] + size[1] === 0 ? undefined : size
}

// What a person may call a scene, and the scene or resting trick it is.
const NAMES: Readonly<Record<string, string>> = {
  bots: 'delegate', agents: 'delegate', rocket: 'ship', fireworks: 'party', email: 'mail', video: 'film', css: 'paint', snake: 'python',
  cat: 'kitten', compacting: 'compact', magic: 'skill', juggling: 'juggle', asleep: 'sleep', terminal: 'bash', xmas: 'christmas', docs: 'notes', image: 'photo', dream: 'sleep', plant: 'garden', flower: 'garden', kite: 'kites', pumpkin: 'halloween',
}
export const TRICKS = ['kitten', 'juggle', 'butterfly', 'stroll', 'garden', 'sleep', 'newyear', 'kites', 'holi', 'halloween', 'diwali', 'christmas'] as const
const SCENES = [
  'think', 'read', 'search', 'edit', 'paint', 'write', 'bash', 'python', 'test', 'pass', 'git', 'trash', 'table', 'install', 'web', 'browse',
  'plug', 'mail', 'calendar', 'notes', 'photo', 'film', 'ship', 'plan', 'skill', 'delegate', 'wait', 'compact', 'ask', 'oops', 'stop', 'fail', 'done', 'party', ...TRICKS,
]
/** The scene a word asks for; undefined for a word that names none. */
export const sceneOf = (word: string): string | undefined => {
  const name = NAMES[word.toLowerCase()] ?? word.toLowerCase()
  return SCENES.includes(name) ? name : undefined
}
export const SCENE_LIST = SCENES.join(', ')

let steps: boolean[] = []
/** "2 of 5 done", kept up from the task list's own calls; '' while it is unknown. */
export const progressOf = (input: Readonly<Record<string, unknown>>): string => {
  const list = Array.isArray(input.items) ? input.items : Array.isArray(input.todos) ? input.todos : undefined
  if (list !== undefined) steps = list.map(i => (i as { status?: unknown } | null)?.status === 'completed')
  else if (input.advance === true) {
    const at = steps.indexOf(false)
    if (at >= 0) steps[at] = true
  } else if (Array.isArray(input.done)) for (const n of input.done) if (typeof n === 'number' && n >= 1 && n <= steps.length) steps[n - 1] = true
  return steps.length === 0 ? '' : `${steps.filter(Boolean).length} of ${steps.length} done`
}

// Festivals that move with the moon, as month and day (India).
const HOLI: Readonly<Record<number, readonly [number, number]>> = { 2027: [3, 22], 2028: [3, 11], 2029: [3, 1], 2030: [3, 20] }
const DIWALI: Readonly<Record<number, readonly [number, number]>> = { 2027: [10, 29], 2028: [10, 17], 2029: [11, 5], 2030: [10, 26] }
const isOn = (day: Date, on: readonly [number, number] | undefined, before: number, after: number) => {
  if (on === undefined) return false
  const away = Math.round((new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime() - new Date(day.getFullYear(), on[0] - 1, on[1]).getTime()) / 86_400_000)
  return away >= -before && away <= after
}
export const seasonOf = (day: Date): Season => {
  const year = day.getFullYear()
  if (isOn(day, [12, 31], 0, 0) || isOn(day, [1, 1], 0, 0)) return 'newyear'
  if (isOn(day, [1, 14], 0, 1)) return 'kites'
  if (isOn(day, HOLI[year], 1, 0)) return 'holi'
  if (isOn(day, DIWALI[year], 2, 1)) return 'diwali'
  if (isOn(day, [10, 31], 1, 0)) return 'halloween'
  if (isOn(day, [12, 25], 5, 1)) return 'christmas'
  return ''
}
