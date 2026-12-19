// Screenshot check: opens the game in headless Chromium, plays a few inputs, saves a screenshot and
// reports page errors and the build string on screen. Claude reads the picture before telling Morten
// a version is ready to test, so obvious faults (missing layer, text off screen, a model in the wrong
// place) are caught before his test, not during it. Needs `npm run setup:tools` once.
//
//   node tools/shot/shot.cjs [out.png] [--hash sandbox] [--size 1280x720] [--do wait:2,key:Space,wait:6]
//   npm run shot -- --hash sandbox          (default out: shots/latest.png, gitignored)
//
// --do is a list of steps: wait:<seconds>, key:<KeyboardEvent.code> (one press), click:<x>,<y>.
// The default releases the first wave and waits until squirrels are on screen. Without --hash the
// department choice covers the middle of the screen; --hash sandbox shows the whole level.
// Exit code 1 if the page threw an error or logged one, so a broken build is not missed.

const playwright = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const { ROOT, startVite, glArgs } = require('../lib/env.cjs');

const PORT = 5199;

function parse(argv) {
  const opt = { out: path.join(ROOT, 'shots', 'latest.png'), hash: '', size: '1280x720', steps: 'wait:2,key:Space,wait:6' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--hash') opt.hash = argv[++i];
    else if (a === '--size') opt.size = argv[++i];
    else if (a === '--do') opt.steps = argv[++i];
    else opt.out = path.resolve(a);
  }
  return opt;
}

async function main() {
  const opt = parse(process.argv.slice(2));
  const [width, height] = opt.size.split('x').map(Number);
  fs.mkdirSync(path.dirname(opt.out), { recursive: true });
  const errors = [];
  const vite = startVite(PORT, ROOT);
  let browser;
  try {
    browser = await playwright.chromium.launch({ args: glArgs() });
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    page.on('pageerror', (e) => errors.push(`page error: ${e.message.split('\n')[0]}`));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console error: ${m.text().split('\n')[0]}`); });
    const url = `http://localhost:${PORT}/${opt.hash ? `#${opt.hash}` : ''}`;
    for (let i = 0; ; i++) {
      try { await page.goto(url); break; } catch (e) { if (i > 60) throw e; await new Promise((r) => setTimeout(r, 500)); }
    }
    await page.mouse.move(width / 2, height / 2);
    for (const step of opt.steps.split(',').filter(Boolean)) {
      const [kind, ...rest] = step.split(':');
      const arg = rest.join(':');
      if (kind === 'wait') await page.waitForTimeout(Number(arg) * 1000);
      else if (kind === 'key') await page.keyboard.press(arg);
      else if (kind === 'click') { const [x, y] = arg.split(',').map(Number); await page.mouse.click(x, y); }
      else throw new Error(`unknown step "${step}" (wait:, key:, click:)`);
    }
    await page.screenshot({ path: opt.out });
    const text = await page.evaluate(() => document.body.innerText);
    const build = text.match(/B-\d+ · \d\d\.\d\d \d\d:\d\d/);
    console.log(`screenshot: ${opt.out} (${width}x${height}${opt.hash ? `, #${opt.hash}` : ''})`);
    console.log(`build on screen: ${build ? build[0] : '(not found)'}`);
    if (errors.length) { console.log(`\n${errors.length} error(s):\n  ${errors.join('\n  ')}`); process.exitCode = 1; }
    else console.log('no page errors');
  } finally {
    await browser?.close();
    vite.kill();
  }
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
