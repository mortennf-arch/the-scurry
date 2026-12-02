# Architecture

Version 0.1 – 02.12.2026. Living document in English; update it when the structure changes.

## Stack
- **three.js (0.170) + TypeScript**, bundled with Vite into one self-contained `dist/index.html` (single-file build).
- Side-scroller that looks 3D: a perspective camera looks at the play plane from the side. The simulation is 2D (x along the level, y down in sim units); the view maps it to metres (`UNIT = 1/100`) on the plane z = 0. Depth is presentation only.
- Runs in the browser. A desktop build (Electron/Tauri for Steam) can wrap it later; keep game logic portable.

## Principles
1. **Input through actions, not keys** (`src/input/actions.ts`). Keyboard layouts and gamepads produce an `ActionState`; game code never reads a key.
2. **Logic separate from presentation.** `src/core` is plain TypeScript with no three.js and no DOM. The view (`src/view`) reads the world and draws it; they never change it.
3. **Deterministic simulation.** Fixed step (`SIM_DT`), the world is plain data, trig/exp/pow go through `M` (`src/core/dmath.ts`), randomness through `nextRandom(world)` (`src/core/rng.ts`). The simulation only sees packed inputs (`src/core/simInput.ts`). Same tape in, same game out, in every browser.
4. **Data in data files**, not scattered constants.
5. **Look is tuned live** with the F2 panel (`src/debug/tuning.ts`): drafts as slider values, the tester's picks become the defaults.

## Where the code lives
| Path | What |
|---|---|
| `src/config.ts` | Storage prefix, view size, sim rate |
| `src/core/` | Simulation: world, rules, rng, maths, tape, state hash |
| `src/input/` | Actions, keyboard layouts A/B, gamepads, player assignment |
| `src/view/` | three.js presentation: renderer, camera, lights, meshes, HUD |
| `src/debug/` | F2 tuning panel |
| `src/i18n.ts` | `L('norsk', 'English')` for all player-facing text |
| `tools/build.mjs` | Cross-platform build (type check + Vite) |
| `tools/lib/env.cjs` | Starts Vite through node; GPU flags for Chromium (`glArgs`) |
| `tools/determinism/` | Determinism check, tapes, expected hashes |

## Input
Player 1: keyboard A (WASD + space) and gamepad 1. Player 2: keyboard B (arrows + enter) and gamepad 2. With one player, every device drives player 1.

## Build, version and checks
- `npm run build`: `tsc --noEmit`, then Vite to `dist/`. Works the same on Windows and Linux.
- `vite.config.ts` reads the newest `## B-NNN` in `docs/beslutningslogg.md` plus the Oslo build time into `__BUILD__`; the game shows it on screen. The dev server reads it at start, so restart it after pulling.
- `npm run check` (`tools/determinism/check.cjs [chromium|firefox|webkit] [--write]`): plays all tapes and compares world hashes with `expected.json`. Run in all three engines before merging. `npm run setup:tools` installs Playwright (kept out of package.json).
- GitHub Actions is not used by default; checks run locally (on the PC) before merging.

## Open technical questions
- Mouse input: open (see beslutningslogg). If added, it becomes an action like the rest, and the pointer position is packed into the sim input as a grid cell, never as raw pixels.
- Assets: Blender -> glTF (`.glb`) loaded as separate files (not inlined) once models exist; the single-file build may need to change then.
- Co-op/PvP later: keep the world plain data and the inputs packed, so lockstep or rollback stays possible.
