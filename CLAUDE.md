# Rules for Claude in this repo

Read `docs/GDD.md`, `docs/beslutningslogg.md`, `docs/backlog.md` and `docs/ARCHITECTURE.md` before proposing anything. Follow the design pillars and earlier decisions unless we change them on purpose.

## Vision (Morten 06.12.2026)
**"A clever villain against a scurry that learns."** The player should feel clever (outsmarting a scurry that keeps getting smarter); the reward is gleeful, slapstick fun. Both Morten and Claude use it as the reference for every proposal and choice.
- Every proposal and every new B-entry gets one line: `Visjon: mekanikk → hva spilleren gjør → hva spilleren føler. Styrker / svekker.` (in Norwegian).
- If a mechanic weakens the vision, say so and suggest cutting or changing it, even if it is fun on its own.

## Language
- Chat with Morten in Norwegian. Story and worldbuilding talk in English.
- Code, code comments and ARCHITECTURE.md in English. GDD, beslutningslogg and backlog in Norwegian.
- Player-facing text always through `L('norsk', 'English')`; the English must read naturally. The game runs in English (B-007); `#no` switches to Norwegian.
- When talking to Morten (in Norwegian), name things in the game by their English in-game names (Spike pit, Rock, Snap trap, layer names, etc.).

## Code rules
- Game code reads actions (`src/input/actions.ts`), never keys or buttons. The mouse is the main input (B-004); it goes through actions too (`src/input/mouse.ts`), and the sim only sees a command plus a level cell.
- `src/core` is the simulation: no three.js, no DOM, no `Math.random()`, no `Math.sin/cos/atan2/exp/pow/hypot` (use `M` from `dmath.ts`), no wall-clock time. Randomness via `nextRandom(world)`. The simulation only sees packed inputs.
- Presentation may use its own random and native maths, but never writes to the world.
- New look/feel values go in the F2 panel (`src/debug/tuning.ts`) from the first draft, so Morten can judge them on his own screen. His picks become the defaults.
- On the dev server every F2 change is also saved to `tuning-picks.json` in the project folder (gitignored). When Morten says his values are set, read that file on his PC (D:\Claude-TheScurry) and make the values the defaults; don't ask him to type them.
- localStorage keys start with `STORAGE` from `src/config.ts`.

## Versions and decisions
- Every version Morten tests gets a new `## B-NNN` entry in `docs/beslutningslogg.md`; the build shows "B-NNN · dd.mm hh:mm" on screen. Always tell Morten the exact version string.
- A change that alters the simulation on purpose: bump `TAPE_RULES` in `src/core/tape.ts` and rewrite `tools/determinism/expected.json` with `--write`, and say so in the B-entry.
- `tools/hooks/guard.mjs` (a Claude Code hook in `.claude/settings.json`) checks these rules on every `git commit` and `git push` and blocks what breaks them. A commit that changes `src/core` or `src/data` without meaning to change the simulation gets a `Sim: unchanged` line in its message, after `npm run check -- chromium` passed. Don't work around a block; fix what it names.
- Before telling Morten a version is ready to test: `npm run shot -- --hash sandbox` (and without the hash if the change shows outside the sandbox), then read `shots/latest.png` and look at it. Fix page errors and anything that looks wrong first. Tell him what you looked at.

## Checks before merging to main
`npm run build`, then `npm run check -- chromium`, `-- firefox`, `-- webkit`. Long runs go on Morten's PC. GitHub Actions is not used unless Morten says so.

## Branches
One main line (`main`). At most one test branch at a time. Talk to Morten about B-numbers, never branch names.

## 3D
- three.js draws everything (`src/view`). The simulation is a grid three layers deep (B-005): x along the level, y up/down, smooth; the layer is a whole number (0 = front). How far apart the layers sit on screen is presentation only.
- Grey boxes first. Models come from Blender as glTF (`.glb`) later, once the grey box is fun. Blender renders always on the RTX 4090 (see `oppskrift.md`).
