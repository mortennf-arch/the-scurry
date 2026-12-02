// What the tools need to run the same on the Linux machine in the cloud and on Morten's Windows PC.
const path = require('node:path');
const { spawn } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..', '..');

/**
 * Starts Vite's dev server straight through node, not through `npx` (Windows only finds `npx.cmd`,
 * and a shell in between would outlive kill()).
 */
function startVite(port, cwd = ROOT, extra = []) {
  const bin = path.join(cwd, 'node_modules', 'vite', 'bin', 'vite.js');
  return spawn(process.execPath, [bin, '--port', String(port), '--strictPort', ...extra], { cwd, stdio: 'ignore' });
}

/**
 * Chromium flags for drawing WebGL. On Windows the real graphics card (Direct3D through ANGLE);
 * without these flags Chromium quietly falls back to software. Elsewhere (the cloud has no graphics
 * card) SwiftShader, as before. GAME_GPU=0 or 1 forces one or the other.
 */
function glArgs() {
  const gpu = process.env.GAME_GPU ? process.env.GAME_GPU === '1' : process.platform === 'win32';
  return gpu ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
}

module.exports = { ROOT, startVite, glArgs };
