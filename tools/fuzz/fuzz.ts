// Balance fuzzing (B-017 follow-up): plays thousands of normal rounds with random departments,
// nodes and trap layouts, headless, and looks for setups the flock never learns its way out of.
// Run: npx tsx tools/fuzz/fuzz.ts [rounds] [seed]. Not part of the game or the determinism check.
import { createWorld, stepWorld, betweenWaves, canPlace, canDig, canBuild, standable, RULES, type World } from '../../src/core/world';
import { pack, Cmd } from '../../src/core/simInput';
import { TRAPS } from '../../src/data/traps';
import { BRANCHES } from '../../src/data/branches';

const N = Number(process.argv[2] ?? 2000);
let s = Number(process.argv[3] ?? 7) | 0;
const rnd = () => ((s = Math.imul(s ^ (s >>> 13), 0x5bd1e995) + 0x9e3779b9 | 0) >>> 0) / 4294967296;
const ri = (n: number) => Math.floor(rnd() * n);

interface Result { id: number; setup: string; waves: number[]; esc: number[]; points: number; combos: number; causes: Record<string, number>[]; steps: number; done: boolean; learned: string; err?: string }
const results: Result[] = [];
const t0 = Date.now();
const ONLY = process.env.ONLY ? Number(process.env.ONLY) : -1;
for (let id = 0; id < N; id++) {
  const w: World = createWorld(1000 + id, 1);
  const p = ri(4); let q = ri(3); if (q >= p) q++;
  const inputs: number[] = [pack({ cmd: Cmd.Pick, cx: p, cy: 0, cz: ri(2) }), pack({ cmd: Cmd.Pick, cx: q, cy: 1, cz: ri(2) })];
  const tier2 = [ri(2), ri(2)];
  try {
    for (const i of inputs) stepWorld(w, [i]);
    // Random layout: up to 9 traps and some digging/walls, only where allowed.
    const kinds = TRAPS.map((_, k) => k).filter((k) => canPlace(w, 0, 0, 0, k) || true);
    let tries = 0, placed: string[] = [];
    while (w.budget > 0 && tries++ < 400) {
      const k = kinds[ri(kinds.length)], cx = 2 + ri(w.cols - 4), cz = ri(3);
      let cy = 0; while (cy < w.rows - 1 && !standable(w, cx, cy, cz)) cy++;
      if (canPlace(w, cx, cy, cz, k)) { stepWorld(w, [pack({ cmd: TRAPS[k].cmd, cx, cy, cz })]); placed.push(`${TRAPS[k].id}@${cx},${cz}`); }
    }
    const digs = ri(21);
    for (let d = 0, tr = 0; d < digs && tr < 300; tr++) {
      const cx = 2 + ri(w.cols - 4), cz = ri(3), cy = 10 + ri(12);
      if (canDig(w, cx, cy, cz)) { stepWorld(w, [pack({ cmd: Cmd.Dig, cx, cy, cz })]); d++; }
      else if (canBuild(w, cx, cy, cz) && rnd() < 0.2) { stepWorld(w, [pack({ cmd: Cmd.Build, cx, cy, cz })]); d++; }
    }
    stepWorld(w, [pack({ cmd: Cmd.Release, cx: 0, cy: 0, cz: 0 })]);
    let bought = 0, lastWave = 0;
    for (let i = 0; i < 60 * 60 * 15 && w.phase !== 'done'; i++) {
      let inp = 0;
      if (betweenWaves(w) && w.spawned > 0 && w.spawned !== lastWave) {
        lastWave = w.spawned;
        if (bought < 2) { const b = bought === 0 ? p : q; inp = pack({ cmd: Cmd.Buy, cx: b, cy: 1, cz: tier2[bought] }); bought++; }
      }
      if (inp === 0 && i % 300 === 150 && w.phase === 'run') inp = pack({ cmd: Cmd.DropStone, cx: 2 + ri(w.cols - 4), cy: 0, cz: ri(3) });
      stepWorld(w, [inp]);
      if (id === ONLY && process.env.TRACE && i % 20 === 0 && i > 52000) for (const sq of w.squirrels) if (sq.id === Number(process.env.TRACE)) console.log(i, sq.state, sq.x.toFixed(1), sq.y.toFixed(1), sq.z, sq.dir, sq.vx.toFixed(2), sq.anchorX, sq.anchorZ);
    }
    const waves = [0, 0, 0], esc = [0, 0, 0], causes: Record<string, number>[] = [{}, {}, {}];
    for (const sq of w.squirrels) {
      if (sq.state === 'dead') { waves[sq.wave]++; const c = sq.cause < 100 ? TRAPS[sq.cause].id : ['fall', 'rock', 'void', 'caught'][sq.cause - 100]; causes[sq.wave][c] = (causes[sq.wave][c] ?? 0) + 1; }
      if (sq.state === 'safe') esc[sq.wave]++;
    }
    const nodes = w.nodes.map((n) => BRANCHES[Math.floor(n / 10)].tiers[Math.floor((n % 10) / 2)][n % 2].id).join('+');
    results.push({ id, setup: `${BRANCHES[p].id}/${BRANCHES[q].id} [${nodes}] ${placed.join(' ')} digs:${digs}`, waves, esc, points: w.points, combos: w.combos, causes, steps: w.step, done: w.phase === 'done', learned: w.memory.join('') + (w.reported.length ? ` rep${w.reported.length}` : '') });
    if (id === ONLY) for (const sq of w.squirrels) if (sq.state !== 'dead' && sq.state !== 'safe') console.log(JSON.stringify({ id: sq.id, st: sq.state, x: sq.x, y: sq.y, z: sq.z, vx: sq.vx, vy: sq.vy, dir: sq.dir, gear: sq.gear, knows: sq.knows, digger: sq.digger, anchor: [sq.anchorX, sq.anchorZ, sq.anchorStep], step: w.step, cell: [Math.floor(sq.x / 40), Math.floor((sq.y - 1) / 40)] }));
    for (const sq of w.squirrels) if (!Number.isFinite(sq.x) || !Number.isFinite(sq.y)) throw new Error('NaN position');
  } catch (e) {
    results.push({ id, setup: 'ERR', waves: [0, 0, 0], esc: [0, 0, 0], points: 0, combos: 0, causes: [], steps: w.step, done: false, learned: '', err: String(e) });
  }
}
const fs = await import('node:fs');
fs.writeFileSync(process.argv[4] ?? '/tmp/fuzz.json', JSON.stringify(results));
console.log(`${N} rounds in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
