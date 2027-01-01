# Tiny Mascot

A tiny pixel mascot that stands on the prompt box in the Claude desktop app's Code tab and acts out whatever Claude Code is doing: thinking, reading, searching, editing, running commands, testing, git, installing, browsing, emailing, publishing, planning, waiting and more.

This is an unofficial fan-made mod. It is not made or endorsed by Anthropic.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install tiny-mascot-mod --marketplace TheLightingEmperor/tiny-mascot-for-claude
```

From a shell:

```bash
claude plugin install tiny-mascot-mod --marketplace TheLightingEmperor/tiny-mascot-for-claude
```

In the desktop app: click + next to the prompt box, then Plugins, Add marketplace with `TheLightingEmperor/tiny-mascot-for-claude`, then Add plugin.

It draws only in the desktop app's Code tab, and needs a recent version of Claude Code.

## What it does

- Each subagent arrives as its own small coloured bot, dressed for its job. It does its work, then carries its page over and leaves. Some come by parachute, and two that finish together high-five.
- Hover over the mascot or a bot while it works to see what it is doing, such as "Editing: site.ts".
- Scenes have several versions that take turns, up to five for the commonest.
- Edits show how many lines were really added and removed.
- Tests that pass after failing win a cup, and a bot whose step fails gets a red "!".
- Jobs of two minutes or more end in fireworks.
- The clipboard shows the real progress of the task list.
- Left alone, it plays with a kitten, juggles, strolls, falls asleep and dreams. It also waters a plant that grows with every job finished in the session.
- It keeps New Year, Makar Sankranti, Holi, Halloween, Diwali and Christmas on their days. Holi and Diwali dates are listed up to 2030 in `hooks/acts.ts`.

## Commands

- `/tiny-mascot demo` plays every scene
- `/tiny-mascot kitten` plays one (try `rocket`, `bots`, `fireworks`, `garden`, `sleep`, `diwali`)
- `/tiny-mascot off` and `/tiny-mascot on` hide and show it

## Files

- `hooks/register.tsx`: listens to Claude Code and says which scene to play
- `hooks/acts.ts`: which tool plays which scene
- `hooks/stage.ts`: the drawings and the animation
- `build-preview.mjs`: `node build-preview.mjs` makes `preview.html`, every scene moving

The mod reads which tools run, so it can pick a scene. It sends nothing anywhere.
