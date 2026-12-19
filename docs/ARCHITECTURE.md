# Architecture

Version 0.5 – 06.12.2026. Living document in English; update it when the structure changes.

## Stack
- **three.js (0.170) + TypeScript**, bundled with Vite into one self-contained `dist/index.html` (single-file build).
- Side-scroller with depth: a raised perspective camera looks at the level from the side. The simulation is a grid three layers deep (B-005): x along the level and y down are smooth sim units, the layer is a whole number (0 = front). The view maps sim units to metres (`UNIT = 1/100`) and puts each layer `layerGap` further back; that gap is presentation only.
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
| `src/core/` | Simulation: world, rules, route map, rng, maths, tape, state hash |
| `src/input/` | Actions, keyboard layouts A/B, gamepads, player assignment |
| `src/view/` | three.js presentation: renderer, camera, lights, meshes, HUD |
| `src/debug/` | F2 tuning panel |
| `src/i18n.ts` | `L('norsk', 'English')` for all player-facing text |
| `tools/build.mjs` | Cross-platform build (type check + Vite) |
| `tools/lib/env.cjs` | Starts Vite through node; GPU flags for Chromium (`glArgs`) |
| `tools/determinism/` | Determinism check, tapes, expected hashes |
| `tools/shot/` | Screenshot check in headless Chromium (`npm run shot`) |
| `tools/hooks/guard.mjs` | Claude Code hook: version and TAPE_RULES rules on commit and push |

## Level, layers and movement (B-005)
- `World.cells` holds one value per (layer, row, column): the index of its material in `src/data/materials.ts` (air, dirt, crossing = air a squirrel may change layer from, bedrock). The sim reads only the material flags (`solid`, `diggable`). All reads go through `cellAt` / `solidAt` / `standable`; every write goes through `setCell`, which bumps `World.terrainRev`. Level data: `src/data/level1.ts`, one string grid per layer.
- A squirrel has `x`, `y` and `z` (layer). Changing layer is the state `cross`: it stands still in x, moves its feet height from one floor to the other over `RULES.crossSteps`, and its layer flips halfway. The choice at a crossing comes from the route map (B-011).
- Traps and stones belong to one layer. Witnessing counts a layer apart as `RULES.layerReach` sim units.
- Planned next (see the architecture doc of 04.12 and backlog): materials and digging, a route map the flock chooses on and the player sees, abilities that open moves, and traps as data with tags.

## Digging and falls (B-010)
- `Cmd.Dig` turns a diggable cell into air (`canDig`: digs left, not under a trap or goal). The player has `RULES.digBudget` per round.
- Falls are a fourth kind of knowledge (`KNOW_KINDS`, index = `Cause.Fall`). A squirrel that knows falls takes state `descend` at a deadly edge (`atDeadlyEdge`) instead of walking off. A Digger (`Squirrel.digger`, sent once `memory[Fall] >= RULES.diggerAt`) takes state `dig` and removes the cell under its feet after `RULES.digWork` steps, until the drop ahead is safe.
- The view rebuilds the ground when `terrainRev` changes (`buildTerrain`), one instanced mesh per layer and material, and throws dirt where a cell vanished. Row `VIEW_ROWS` (20) sits at screen height 0, so deeper levels go further down without moving the camera.

## Route map (B-011)
- `src/core/routes.ts` builds the map from the cells: nodes are standable crossing cells (plus the spawn); from each, an ideal walker is traced to the right (climb, step, drop; descend for squirrels that know falls) to the next crossing or goal. Each stretch has a time cost per group (knows falls or not), the deadly flag, and a polyline for the view.
- The map is cached per world by `terrainRev` in a WeakMap, never stored in the world: it is a pure function of the cells, so it stays deterministic and out of the hash.
- `chooseLayer` prices each option at a crossing: cross cost + stretch time + remembered danger (`World.danger` per layer and column, plus the squirrel's own `seen`) + `nextRandom * willSpread`, recursing through later crossings. Cheapest wins.
- Danger: a witness of a death records the place in `Squirrel.seen`; on escape those places are added to `World.danger`.
- `routes.ts` and `world.ts` import each other, so `routes.ts` reads `RULES` only inside functions.
- The view draws the stretches as thin instanced ribbons (`drawRoutes`), red and wider near remembered deaths; V toggles them.

## Traps, gear and tags (B-012)
- `src/data/traps.ts`: one line per trap (index = `Trap.kind`): `trigger` (touch, step, column), `effect` (kill, killCell, fling, blow), `tags`, `reload`, `know` (index into `Squirrel.knows`, -1 = never learned), `reach` and the placing `cmd`. `trapsAct` and `columnTraps` in `world.ts` read only these fields.
- `src/data/gear.ts`: the flock's gear: the tag of death it `answers`, how many reported deaths it needs (`after`), `every` n-th squirrel carries it, its `tags`, and the move it gives (`glide` speed, `steer`). The best earned line wins.
- `src/data/tags.ts`: `REACTIONS`, what happens when a trap's tag meets a squirrel's gear tag (`tear` the gear, take it `far`). A new trap or gear that reuses tags gets these for free.
- Reporting: a witness stores victim ids in `Squirrel.saw`; on escape they join `World.reported`. `reportedCount(w, tag)` counts reported deaths whose cause has that tag (`causeTags`). Causes: trap kinds are their index; `Cause.Fall/Stone/Void` are 100+.
- Combos teach the start too (B-013): `Squirrel.touchPlace` is the cell of the trap that last moved it; a witness of a combo death adds it to `seen`, so the route past a Fan turns red, not only the place of death.
- Moving between layers through the air: `Squirrel.driftTo` (fan gust or silk steering), one layer at a time when there is room (`drift`); the view slides over `RULES.driftShow` steps. `blown` stops one gust catching it twice; `fanRest` stops two fans playing ping-pong.

## Known ways (B-016)
`Squirrel.trail` collects the cells it walks; on escape they set `World.known`. `routes.ts` prices a stretch by its real time only if every column of it is known (`knownStretch`), else by `(to - from) * RULES.unknownCost`. The view draws unknown legs dim and thin. Fast forward (F) runs `FAST` sim steps per real step in the view; the sim is unchanged.

## Waves (B-015)
`spawnSquirrels` starts a wave only when every squirrel so far is dead or safe, `RULES.wavePause` later (`World.waveAt`; -1 = waiting). `Cmd.Release` during the run sets `waveAt` to now (`betweenWaves`). Squirrels inside a wave come `spawnEvery` apart from `World.waveStart`.

## Sandbox (B-014)
`#sandbox` in the address makes the view call `createWorld(seed, players, true)`: `World.sandbox` is set (only when on, so normal worlds hash as before), `roundTotal` is Infinity and the trap and dig budgets are not spent. The tape records `sandbox: true`. The HUD hashes the world only every 30 steps and caches the gear count, since a long sandbox world grows.

## Talent tree and points (B-017)
- `src/data/branches.ts`: four branches, each with the traps/tools it brings (`base`) and `tiers[t] = [A, B]` nodes. A node either `gives` a trap/tool or is a rule id the sim checks with `hasNode(w, id)`. `nodeNum = branch * 10 + tier * 2 + choice` is what `World.nodes` stores.
- `World.branches = [primary, secondary]`; `Cmd.Pick` (cx branch, cy slot, cz first-tier choice) is only allowed in prep before anything is placed or dug; the prep timer runs from `World.prepAt` (both picked). `Cmd.Buy` (cx branch, cy tier, cz choice) is allowed between waves for `TIER_COST[tier]`; the secondary has `SECONDARY_TIERS` tiers. `ownsTool(w, id)` gates every trap and tool (`canPlace` takes the trap kind now). The sandbox owns every tool and toggles rule nodes for free.
- Points: `kill` adds `cleverPoints` for a squirrel that `isClever` (knows anything, gear, Digger), else `naivePoints - naiveDrop * World.naive[slot]` (per cause, floor `naiveMin`); combos add `comboPoints` (tapering the same way for naive kills). `Squirrel.worth` keeps it for the view. `score(w) = w.points`.
- Combo witnesses also learn the trap that moved the victim (`learn` with `touchKind`'s `know`).
- New trap effects (`traps.ts`): `killWide`, `bounce`, `ramp`, `bowl` (trigger `columnAll`, all layers), and animals with trigger `none` run in `animalsAct` every step: `hunt` (Owl), `nest` (Wasp nest → `World.swarms`, also set off by a landing Rock in `moveStones`), `prowl` (Cat, moves with `Trap.x/dir/rest`). `rail` traps (Saw) move in `moveTraps`; `trapUnder`/`trapAt` use their current position. Animal kills (`beast`) teach no trick but witnesses remember the place.
- Rules: `World.oil` (Greasy Snap: no hop, no stopping at edges, double speed), `World.chute` (Dig Through: a fall drifts to the layer in front), `World.whistle*` (animals pick the squirrel nearest the point).
- Packed input: 4 more command bits at bit 18 (`simInput.ts`), so commands 0–7 pack as before.
- B-018: `isClever` only counts what a squirrel brought along: `Squirrel.born` (the flock knew something at spawn), gear, lost gear, Digger. Owl and Wasp nest are learnable (`KNOW_OWL`, `KNOW_WASPS`); a squirrel that knows an animal within reach `sneak`s (speed × `sneakSpeed`%), the Owl takes clueless ones first and only waits `owlPatience` × reload before taking anyone, swarms chase clueless ones first. `caged()` (B-019): a squirrel that has not set a new closest point to home (`homeDist`, `Squirrel.best`) in `cagedAfter` steps is killed with `Cause.Caught` (0 points; witnesses remember the place). `learnFromBodies()` (B-019): when a wave ends with nobody home, every know kind that killed `bodiesTeach`+ of it goes one level up in `World.memory` (listed in `World.bodies` for the banner) and the places of the bodies add to `World.danger`.
- B-020: Fan and Bowling Ball are learnable (`KNOW_FAN`, `KNOW_BOWLING`): a walker that knows them is skipped by `columnTraps` (Strong Fan needs level 2) and by `bowl`, and counts as sneaking in their column; `tryHop` ignores column traps. `learnFromBodies` also counts the trap that sent a combo body.
- Fuzzing: `npx tsx tools/fuzz/fuzz.ts [rounds] [seed] [out.json]` plays random picks, layouts, digs, buys and rocks headless and writes per-round results (kills by cause and wave, points, wipes). `ONLY=<round>` prints stuck squirrels for one round.
- View: `src/view/TalentPanel.ts` (picker and tree, plain DOM; buttons only queue packed commands, rebuilt only when the tree changes). Tools are trap ids or `dig`/`wall`/`rock`/`whistle`, listed from `ownsTool`.

## Models (B-021)
- Recipes: `tools/blender/*.py` (Blender Python, headless). `python3 tools/blender/build.py` (needs `pip install bpy`, or run it inside Blender with `blender -b -P`) writes `src/assets/models/*.glb`, which are checked in. A recipe lists *pieces*: blobs of one material, fused into one lump (voxel remesh), made uneven, and weighted to bones. Coordinates in a recipe are the ones three.js sees: x forward, y up, z towards the camera.
- A `.glb` carries shape, skeleton and material names. The look of each material name is set in `src/view/models.ts` (felt sheen and a fibre bump map), so the F2 panel can change it. `modelUrls.ts` imports the files with Vite's `?inline`, `loadModels` parses them once, and `instance(name)` gives a copy with its own bones and shared geometry.
- The squirrel has 35 bones: root, hips, spine, back (what is worn on the back hangs on it, B-023), head, ears, eyes, eye whites, lids, brows, mouth, upper arms, forearms, thighs, feet, seven tail bones, and sockets for gear (`socket_head`, `socket_back`, `socket_hand_L/R`). `SquirrelFigure.pose()` in `src/view/squirrelModel.ts` sets every bone each frame from an `Acting` (walk, sneak, climb, air, glide, dig; stride, startle, fall). Bones are turned about the model's own axes whatever their rest orientation (`turn`), so the recipe can change bone directions freely. Nothing is keyframed; clips for cutscenes can later play on the same bones.
- `GameView` maps the sim state to an `Acting`: the step cycle follows distance covered, and `learnStep` gives the startled face. Props keep the part names the grey boxes had (`pack`, `canopy`, `lines`; the Snap trap's jaws `a` and `b`), so the same code moves both. F2 `models` switches between grey boxes and models and rebuilds squirrels and traps.
- Fur (B-022) is drawn as shells: `addFur` in `models.ts` adds copies of a skinned mesh, each pushed further out along the normals (a `uShell` uniform patched into the standard shader) and cut by a dot texture with a rising `alphaTest`, so dots stack into strands. Length and number of shells per material name are in `FUR`; the tail's materials (`furTail`, `creamTail`) get the long fur. `styleFur` sets the length from F2 and hides the shells at 0.
- Gear that must follow the body is fastened to a bone with `SquirrelFigure.wear` (the parachute's `pack` and `harness` ride on `back`); canopy and lines stay upright in the model's own space.
- All of this is presentation: it uses wall-clock time and its own random, and never writes to the world.

## Aiming with the mouse (B-005)
The view casts the pointer ray at the level's boxes: a hit on a top aims at the cell standing on it (with Dig, the box itself), a hit on a ledge's lip counts as the ledge. Over open air it falls back to the frontmost layer plane. Q/E locks the aim to one layer's plane. The command sent to the sim is `cmd + cell x + cell y + layer`, packed into one integer (`src/core/simInput.ts`).

## Bends (B-008)
On screen each layer's depth is a function of x: `toZ(layer, x)` = an S-curve (`curveAmp`, `curveLen`) minus `layer × gapAt(x)`, where the gap pinches near crossing columns (`curvePinch`). Boxes and everything on a layer turn with the path (`yawAt`). Picking reads the hit box's instance id back to its cell, so it stays exact on curves. The sim still has three straight layers.

## Camera (B-006)
Each layer is a slab `layerGap × layerFill` deep with an open trench to the next; crossings are bridges. The player turns the camera around the middle of the level (middle-drag or Z/X, C resets), limited by `camTurnMax`. Presentation only; the sim never sees the camera.

## Input
Player 1: keyboard A (WASD + space) and gamepad 1. Player 2: keyboard B (arrows + enter) and gamepad 2. With one player, every device drives player 1.

## Build, version and checks
- `npm run dev`: dev server on http://localhost:5180 (`server.port` in `vite.config.ts`, strict, so a clash fails loudly; Gravity Turn uses 5173/5174). The tools start their own servers on 5197–5199.
- `npm run build`: `tsc --noEmit`, then Vite to `dist/`. Works the same on Windows and Linux.
- `vite.config.ts` reads the newest `## B-NNN` in `docs/beslutningslogg.md` plus the Oslo build time into `__BUILD__`; the game shows it on screen. The dev server reads it at start, so restart it after pulling.
- F2 picks: on the dev server, `src/debug/tuning.ts` posts the changed sliders to `/__tuning`, and a small plugin in `vite.config.ts` writes them to `tuning-picks.json` (gitignored). Claude reads that file on the tester's PC and moves the picks into the slider defaults.
- `npm run check` (`tools/determinism/check.cjs [chromium|firefox|webkit] [--write]`): plays all tapes and compares world hashes with `expected.json`. Run in all three engines before merging. `npm run setup:tools` installs Playwright (kept out of package.json).
- `npm run shot` (`tools/shot/shot.cjs [out.png] [--hash sandbox] [--size WxH] [--do steps]`): opens the game in headless Chromium (real GPU on Windows, SwiftShader in the cloud), plays a few inputs (`wait:2,key:Space,wait:6` by default), saves a screenshot (default `shots/latest.png`, gitignored) and prints the build string and every page or console error. Exit 1 on any error.
- `.claude/settings.json` runs `tools/hooks/guard.mjs` before every Bash/PowerShell call in Claude Code. It only acts on `git commit` and `git push` and fails open if it breaks. Commit: changes to `src/core`/`src/data` need TAPE_RULES and `expected.json` to change together, or a `Sim: unchanged` line in the message. Push: a branch that changes `src/` since `origin/main` must add a `## B-NNN` entry with a `Visjon:` line, which mentions TAPE_RULES if the branch bumps it. It is a Claude Code hook, not a git hook, so a person committing by hand is not stopped.
- GitHub Actions is not used by default; checks run locally (on the PC) before merging.

## Open technical questions
- Models are inlined in the single-file build (B-021, about 850 kB). If they grow much, load them as separate files instead; `loadModels` already takes URLs.
- Co-op/PvP later: keep the world plain data and the inputs packed, so lockstep or rollback stays possible.
