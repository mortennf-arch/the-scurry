import { readFileSync, writeFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Single-file build: everything inlined into dist/index.html, so a build can be published as one
// page (Artifact) or opened straight from disk.

// Which build this is: the newest decision in the log plus the Oslo build time, shown on screen
// ("B-012 · 02.12 15:40") so the tester can see at a glance that the newest version is running.
// The dev server reads it once at start, so restart it after pulling a new version.
const log = readFileSync(new URL('./docs/beslutningslogg.md', import.meta.url), 'utf8');
const lastB = [...log.matchAll(/^## (B-\d+)/gm)].map((m) => m[1]).pop() ?? 'B-000';
const part = Object.fromEntries(
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Oslo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date()).map((p) => [p.type, p.value]),
);
const build = `${lastB} · ${part.day}.${part.month} ${part.hour}:${part.minute}`;

// The tester's F2 picks, saved to tuning-picks.json in the project folder while the dev server runs.
// Claude reads that file (on the tester's PC) and turns the picks into new defaults, so nobody has
// to copy numbers by hand. Dev server only; a built page has no server to save to.
function tuningPicks(): Plugin {
  return {
    name: 'tuning-picks',
    configureServer(server) {
      server.middlewares.use('/__tuning', (req, res) => {
        if (req.method !== 'POST') { res.statusCode = 405; res.end(); return; }
        let body = '';
        req.on('data', (c) => (body += c));
        req.on('end', () => {
          try {
            const values = JSON.parse(body);
            const file = new URL('./tuning-picks.json', import.meta.url);
            writeFileSync(file, JSON.stringify({ saved: new Date().toISOString(), build, values }, null, 1) + '\n');
            res.statusCode = 204;
          } catch { res.statusCode = 400; }
          res.end();
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [viteSingleFile(), tuningPicks()],
  define: { __BUILD__: JSON.stringify(build) },
  // Models (B-021): `import url from './x.glb?inline'` gives the file as a data URL, so the build stays one file.
  assetsInclude: ['**/*.glb'],
  // The dev server's port: 5180, so it never collides with Gravity Turn (5173/5174) on Morten's PC.
  // strictPort: if 5180 is taken, stop with an error instead of quietly moving to another port.
  server: { port: 5180, strictPort: true },
  build: { chunkSizeWarningLimit: 4000 },
});
