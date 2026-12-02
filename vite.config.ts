import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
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

export default defineConfig({
  plugins: [viteSingleFile()],
  define: { __BUILD__: JSON.stringify(build) },
  build: { chunkSizeWarningLimit: 4000 },
});
