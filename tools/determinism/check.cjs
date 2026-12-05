// Determinism check: plays every tape in tapes/ (plus a few made-up ones) to the end in a real
// browser and compares a hash of the whole world every EVERY steps with expected.json. If the
// hashes differ between browsers or from expected.json, the game does not simulate the same
// everywhere, and replays (and later network play) would break. Run it before every merge, in
// all three engines on the PC:
//
//   node tools/determinism/check.cjs [chromium|firefox|webkit] [--write]
//
// --write records the current hashes as expected.json. Do that only for a change that is meant to
// alter the simulation (and bump TAPE_RULES in src/core/tape.ts). Needs `npm run setup:tools` once.
// Tapes: press F8 in the game to save one, put the JSON file in tapes/.

const playwright = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const { ROOT, startVite } = require('../lib/env.cjs');

const HERE = __dirname;
const PORT = 5198;
const EVERY = 300;
const SYNTHETIC = [{ id: 'synthetic-a', seed: 1, players: 1, steps: 7200 }, { id: 'synthetic-b', seed: 2, players: 1, steps: 7200 },
  { id: 'synthetic-sandbox', seed: 3, players: 1, steps: 12000, sandbox: true }];

async function main() {
  const args = process.argv.slice(2);
  const engine = args.find((a) => !a.startsWith('--')) ?? 'chromium';
  const write = args.includes('--write');
  const tapeDir = path.join(HERE, 'tapes');
  const tapes = (fs.existsSync(tapeDir) ? fs.readdirSync(tapeDir) : []).filter((f) => f.endsWith('.json')).sort()
    .map((f) => ({ id: f.replace(/\.json$/, ''), tape: JSON.parse(fs.readFileSync(path.join(tapeDir, f), 'utf8')) }));

  const vite = startVite(PORT, ROOT);
  let browser;
  try {
    browser = await playwright[engine].launch();
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.log('page error:', e.message));
    for (let i = 0; ; i++) {
      try { await page.goto(`http://localhost:${PORT}/`); break; } catch (e) { if (i > 60) throw e; await new Promise((r) => setTimeout(r, 500)); }
    }
    const result = await page.evaluate(async ({ tapes, SYNTHETIC, EVERY }) => {
      const { playTape, syntheticTape } = await import('/src/core/tape.ts');
      const { stateHash } = await import('/src/core/stateHash.ts');
      const all = [...SYNTHETIC.map((s) => ({ id: s.id, tape: { ...syntheticTape(s.seed, s.players, s.steps), ...(s.sandbox ? { sandbox: true } : {}) } })), ...tapes];
      const out = {};
      for (const { id, tape } of all) {
        const hashes = [];
        const end = playTape(tape, (w) => { if (w.step % EVERY === 0) hashes.push(`${w.step}:${stateHash(w)}`); });
        hashes.push(`end ${end.step}:${stateHash(end)}`);
        out[id] = hashes;
      }
      return out;
    }, { tapes, SYNTHETIC, EVERY });
    const file = path.join(HERE, 'expected.json');
    if (write) {
      fs.writeFileSync(file, JSON.stringify(result, null, 1) + '\n');
      console.log(`wrote ${Object.keys(result).length} tapes to expected.json (${engine})`);
      return;
    }
    if (!fs.existsSync(file)) throw new Error('no expected.json yet: run once with --write');
    const expected = JSON.parse(fs.readFileSync(file, 'utf8'));
    let failed = false;
    for (const [id, hashes] of Object.entries(result)) {
      const want = expected[id];
      if (!want) { console.log(`NEW   ${id} (not in expected.json; run --write if it is meant to be there)`); failed = true; continue; }
      const bad = hashes.findIndex((h, i) => h !== want[i]);
      if (bad === -1 && hashes.length === want.length) console.log(`PASS  ${id} (${hashes.length} hashes)`);
      else { failed = true; console.log(`FAIL  ${id}: first difference at ${hashes[bad] ?? '(end)'}, expected ${want[bad] ?? '(end)'}`); }
    }
    console.log(failed ? `\nDETERMINISM FAILED in ${engine}` : `\nall tapes match in ${engine}`);
    if (failed) process.exitCode = 1;
  } finally {
    await browser?.close();
    vite.kill();
  }
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
