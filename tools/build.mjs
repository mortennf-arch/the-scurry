// The build, the same on Linux, Mac and Windows: no bash-only syntax in npm scripts.
// Type check first (a type error stops the build), then the single-file Vite build to dist/.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const node = (script, args = []) => execFileSync(process.execPath, [script, ...args], { cwd: ROOT, stdio: 'inherit' });

node(require.resolve('typescript/bin/tsc', { paths: [ROOT] }), ['--noEmit']);
node(join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'), ['build']);
