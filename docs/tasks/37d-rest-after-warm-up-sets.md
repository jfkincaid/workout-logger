# Task 37d: Rest after warm-up sets

Milestone 9: iPhone polish and version 1.0
Depends on: 33, 33a (each must show `done` in STATUS.md)

A planned addition (Joel, 2026-12-05), not a fix. It is numbered 37d so it is built after task 37c and before task 38, without renumbering tasks 38 to 41.

## The problem

Today a warm-up set starts the same rest as a working set: the exercise's rest time (task 32), or the default of 2:00. Light warm-ups don't need that long, so Joel skips or cuts the timer by hand.

## The design

- One new rest timer setting, **Rest after warm-up sets**, with five choices: **Same as working sets**, **0:30**, **0:45**, **1:00**, **Off**.
- The default is **Same as working sets**, so nothing changes unless the person turns it on. Anyone who wants just the regular timer can ignore the setting.
- **Off** means a warm-up set starts no timer (the same as rest 0 today: a timer already running is left alone).
- It applies after **every** warm-up set. The app doesn't try to spot the last warm-up: it can't know what set comes next, and +15 s on the timer bar already covers a heavy last warm-up.
- Working sets are unaffected: they keep the exercise's rest time from task 32.
- "Start automatically after each set" still wins: when it is off, no set starts a timer.
- Help text under the setting, one line: "A shorter rest after light warm-ups. No study has compared warm-up rest lengths, so this is a sensible default, not a research finding."

The rule lives entirely in the rest timer plugin. `set.logged` already carries the set (with its `kind`, `'warmup'` or `'working'`) and `restSeconds`, the effective rest for that exercise, and plugins can already register a `select` setting. So no change to the core, `src/plugin-api`, stored data or backups.

## Read first, and only these

- `src/plugins/rest-timer/index.tsx`
- `src/plugins/rest-timer/restTimer.ts`
- `src/plugins/rest-timer/restTimer.test.tsx`

Open other files only if a check fails, and name them in the pull request.

## Build

### 1. The setting (`index.tsx`)

Register it between "Start automatically after each set" and "Play a chime when rest ends":

```ts
{
  key: 'warmupRest',
  label: 'Rest after warm-up sets',
  type: 'select',
  default: 'same',
  options: [
    { value: 'same', label: 'Same as working sets' },
    { value: '30', label: '0:30' },
    { value: '45', label: '0:45' },
    { value: '60', label: '1:00' },
    { value: 'off', label: 'Off' },
  ],
  help: 'A shorter rest after light warm-ups. No study has compared warm-up rest lengths, so this is a sensible default, not a research finding.',
},
```

Keep the settings screen as it is otherwise: no new section, heading or explanation.

### 2. The rule (`restTimer.ts`)

Add a small exported pure function, for example `restForSet(kind, restSeconds, warmupRest)`, that returns the seconds to rest:

- `kind` is `'working'`: `restSeconds`.
- `kind` is `'warmup'` and `warmupRest` is `'30'`, `'45'` or `'60'`: that number.
- `kind` is `'warmup'` and `warmupRest` is `'off'`: `0`.
- Anything else, including `'same'`, a missing value or an unknown one: `restSeconds`.

In `onSetLogged`, pass the set's `kind`, read `warmupRest` with `ctx.settings.get<string>`, and use `restForSet` in place of `restSeconds`. The existing checks stay as they are: auto-start off or a result of 0 starts nothing. `durationSeconds` in the saved state is the warm-up rest when one is used, so a reload mid-rest shows the right time.

## Files to touch

`src/plugins/rest-timer/index.tsx`, `src/plugins/rest-timer/restTimer.ts`, `src/plugins/rest-timer/restTimer.test.tsx`, `src/plugins/rest-timer/README.md` (one line on the new setting), your STATUS.md row. No new npm packages. No change to `src/core`, `src/plugin-api`, `src/app`, stored data, `DATA_SCHEMA_VERSION` or backup code. Don't bump the plugin's `apiVersion`; its own `version` may go to `1.1.0`.

## Done when

- `restForSet`: each of the five choices for a warm-up, a working set with every choice, and an unknown value.
- `restTimer.test.tsx`, with fake timers and an exercise rest of 120 s:
  - **Default unchanged:** with no setting saved, a warm-up starts a 2:00 timer, the same as a working set.
  - **Each choice:** with `'30'`, `'45'` and `'60'`, a warm-up starts a 0:30, 0:45 or 1:00 timer.
  - **Off:** a warm-up starts no timer; a timer already running keeps running.
  - **Working sets unaffected:** with `'45'`, a working set still starts 2:00.
  - **Auto-start off:** with auto-start off and `'45'`, a warm-up starts nothing.
  - **Reload mid-rest:** with `'45'`, log a warm-up, advance 20 s, rebuild the timer from plugin storage: about 0:25 remains.
- `npm run check` and `npm run build` pass.

## iPhone check (after it goes live; copy it into the pull request)

1. Leave the new setting alone, start a workout and log a warm-up set: the timer runs your normal rest, as before.
2. In Settings, Rest timer, set **Rest after warm-up sets** to **0:45**. Log a warm-up set: the timer starts at 0:45. Log a working set: it starts at your normal rest.
3. Set it to **Off** and log a warm-up set: no new timer starts.
4. Check the setting's one-line help shows under it and the Settings screen still reads cleanly at phone width, in light and dark mode.
