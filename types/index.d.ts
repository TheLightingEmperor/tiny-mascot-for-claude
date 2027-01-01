export type Act =
  | 'idle' | 'listen' | 'think' | 'write' | 'read' | 'search' | 'edit' | 'bash'
  | 'test' | 'git' | 'install' | 'web' | 'browse' | 'plug' | 'plan' | 'skill'
  | 'paint' | 'trash' | 'python' | 'table' | 'pass' | 'party' | 'calendar' | 'notes' | 'photo' | 'ship' | 'mail' | 'film' | 'delegate' | 'wait' | 'ask' | 'compact' | 'done' | 'oops' | 'fail' | 'stop'
/** `size` is an edit's lines added and taken away. `note` is what a hover shows beside the act: a file, a command, "2 of 5 done". */
export type Beat = { seq: number; act: Act; note: string; size?: readonly [number, number] }
/** A festival being kept today, or '' for none. */
export type Season = '' | 'newyear' | 'kites' | 'holi' | 'halloween' | 'diwali' | 'christmas'
export type Kind = 'plain' | 'scout' | 'planner' | 'star'
export type Bot = { id: string; act: Act; kind: Kind; note: string }
/** `seed` is where the versions of each scene start; `jobs` counts the jobs finished. `demo` counts the times a show was asked for; `reel` is the one scene it plays, or '' for all. */
export type Show = { beats: Beat[]; bots: Bot[]; demo: number; reel: string; isOff: boolean; season: Season; isNight: boolean; seed: number; jobs: number }

declare module 'claude-code' {
  interface PluginState {
    'tiny-mascot-mod': { show: Shaped<Show> }
  }
}
