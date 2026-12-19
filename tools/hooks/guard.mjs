// Claude Code hook (PreToolUse on Bash/PowerShell, see .claude/settings.json): turns the version
// rules in CLAUDE.md into checks that run by themselves, so they do not rest on Claude remembering.
//
//   git commit: if the commit changes the simulation (src/core or src/data), TAPE_RULES and
//               expected.json must change together. A change that is meant to leave the simulation
//               as it was says so with a `Sim: unchanged` line in the commit message (after
//               `npm run check -- chromium` passed).
//   git push:   if the branch changes game code (src/) since main, it must add a `## B-NNN` entry
//               to docs/beslutningslogg.md, with a `Visjon:` line, and the entry must mention
//               TAPE_RULES when the branch bumps it.
//
// Exit 2 blocks the command and shows stderr to Claude. Anything else lets it through: every other
// command, and any failure of this script itself (it fails open, so a broken hook never stops work).
// Plain node, no bash: it runs the same in the cloud and on Morten's Windows PC.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const SIM = /^src\/(core|data)\//;
const GAME = /^src\//;
const TAPE = 'src/core/tape.ts';
const EXPECTED = 'tools/determinism/expected.json';
const LOG = 'docs/beslutningslogg.md';

let input;
try { input = JSON.parse(readFileSync(0, 'utf8')); } catch { process.exit(0); }
const cmd = String(input?.tool_input?.command ?? '');
// Leave at once for the many commands that are not a commit or a push.
const isCommit = /\bgit\b[^|;&\n]*\bcommit\b/.test(cmd);
const isPush = /\bgit\b[^|;&\n]*\bpush\b/.test(cmd);
if (!isCommit && !isPush) process.exit(0);

const cwd = input.cwd || process.cwd();
const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const lines = (s) => s.split('\n').map((l) => l.trim()).filter(Boolean);
const block = (problems) => {
  process.stderr.write(`Blocked by tools/hooks/guard.mjs (rules in CLAUDE.md, "Versions and decisions"):\n- ${problems.join('\n- ')}\n`);
  process.exit(2);
};

try {
  const problems = [];
  if (isCommit) checkCommit(problems);
  if (isPush) checkPush(problems);
  if (problems.length) block(problems);
} catch {
  process.exit(0); // not a git repo, no origin/main, ...: let the command run
}

function checkCommit(problems) {
  // `git commit -a` also takes every changed tracked file, not just the staged ones.
  const all = /\scommit\b[^|;&\n]*\s(-a\b|--all\b|-[a-zA-Z]*a[a-zA-Z]*\s)/.test(cmd);
  const range = all ? ['HEAD'] : ['--cached'];
  const files = lines(git('diff', '--name-only', ...range));
  if (!files.length) return;
  const tapeBumped = /^\+export const TAPE_RULES\b/m.test(git('diff', '-U0', ...range, '--', TAPE));
  const expChanged = files.includes(EXPECTED);
  const simFiles = files.filter((f) => SIM.test(f));

  if (tapeBumped && !expChanged) problems.push(`TAPE_RULES is bumped but ${EXPECTED} is not rewritten: run \`npm run check -- chromium --write\` and stage it.`);
  if (expChanged && !tapeBumped) problems.push(`${EXPECTED} changed but TAPE_RULES in ${TAPE} is not bumped. New hashes mean new rules: bump it.`);
  if (simFiles.length && !tapeBumped && !expChanged && !/^\s*Sim: unchanged\b/im.test(message())) {
    problems.push(`This commit changes the simulation (${simFiles.join(', ')}) without bumping TAPE_RULES. `
      + `If the game is meant to play differently: bump TAPE_RULES, run \`npm run check -- chromium --write\`, and say so in the B-entry. `
      + `If not: run \`npm run check -- chromium\`, and when it passes add a line \`Sim: unchanged\` to the commit message.`);
  }
}

/** The commit message, from -m/--message in the command or from the file given with -F/--file. */
function message() {
  const file = cmd.match(/\s(?:-F|--file)[=\s]+("[^"]+"|'[^']+'|\S+)/);
  if (file) {
    const p = resolve(cwd, file[1].replace(/^["']|["']$/g, ''));
    if (existsSync(p)) return readFileSync(p, 'utf8');
  }
  return cmd;
}

function checkPush(problems) {
  const base = git('merge-base', 'HEAD', 'origin/main').trim();
  const head = git('rev-parse', 'HEAD').trim();
  if (base === head) return; // nothing new on this branch
  const files = lines(git('diff', '--name-only', base, 'HEAD'));
  if (!files.some((f) => GAME.test(f))) return; // docs, tools, models only: no new version to test

  const before = new Set(headings(git('show', `${base}:${LOG}`)).map((h) => h.id));
  const added = headings(git('show', `HEAD:${LOG}`)).filter((h) => !before.has(h.id));
  if (!added.length) {
    problems.push(`This branch changes game code (src/) but adds no new \`## B-NNN\` entry to ${LOG}. Every version Morten tests gets one; the build shows its number.`);
    return;
  }
  for (const h of added) {
    if (!/^Visjon:/m.test(h.body)) problems.push(`${h.id} has no \`Visjon:\` line (mekanikk → hva spilleren gjør → hva spilleren føler. Styrker / svekker.).`);
  }
  const tapeBumped = /^\+export const TAPE_RULES\b/m.test(git('diff', '-U0', base, 'HEAD', '--', TAPE));
  if (tapeBumped && !added.some((h) => /TAPE_RULES/.test(h.body))) {
    problems.push(`The branch bumps TAPE_RULES, but no new B-entry says so (${added.map((h) => h.id).join(', ')}).`);
  }
}

/** `## B-021 · title` entries with the text under each, up to the next heading or comment. */
function headings(text) {
  const out = [];
  const parts = text.split(/^(?=## |<!--)/m);
  for (const p of parts) {
    const m = p.match(/^## (B-\d+)\b/);
    if (m) out.push({ id: m[1], body: p });
  }
  return out;
}
