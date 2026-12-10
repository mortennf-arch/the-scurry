import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

// Models from Blender (B-021). The recipes are in tools/blender; the .glb files they write are
// inlined into the build as data URLs (src/view/modelUrls.ts), so the game is still one file.
// A .glb carries shape, skeleton and material *names*; the look of each material is decided here,
// so the F2 panel can change it. Presentation only: nothing here touches the world.

export type ModelName = 'squirrel' | 'parachute' | 'snaptrap';

const loaded = new Map<ModelName, THREE.Object3D>();
let ready = false;

/** A canvas of noise and short fibres: laid over felt as a bump map, it reads as wool. */
function fibreTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const d = g.createImageData(256, 256);
  // Its own little generator: the look must not depend on Math.random's state, and never on the sim's.
  let seed = 12345;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < d.data.length; i += 4) { const v = 110 + rnd() * 145; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0);
  g.globalAlpha = 0.35;
  for (let i = 0; i < 2600; i++) {
    const x = rnd() * 256, y = rnd() * 256, a = rnd() * 6.3;
    g.strokeStyle = rnd() < 0.5 ? '#fff' : '#555';
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 7, y + Math.sin(a) * 7); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 3);
  return t;
}

/** Felt and clay materials, shared by every model so one F2 slider moves them all. */
const felt: THREE.MeshPhysicalMaterial[] = [];
let fibre: THREE.Texture | null = null;

function styled(src: THREE.MeshStandardMaterial): THREE.Material {
  const name = src.name;
  const color = src.color.clone();
  if (name === 'bead') return new THREE.MeshPhysicalMaterial({ name, color, roughness: 0.08, clearcoat: 1 });
  if (name === 'white') return new THREE.MeshPhysicalMaterial({ name, color, roughness: 0.25, clearcoat: 0.6 });
  if (name === 'tooth') return new THREE.MeshStandardMaterial({ name, color, roughness: 0.45 });
  if (name === 'metal') return new THREE.MeshStandardMaterial({ name, color, roughness: 0.38, metalness: 0.85 });
  if (name === 'string') return new THREE.MeshStandardMaterial({ name, color, roughness: 1 });
  // Everything else is handmade: felt, clay, paper, wood. Rough, with a soft sheen at the edges.
  fibre ??= fibreTexture();
  const m = new THREE.MeshPhysicalMaterial({
    name, color, roughness: 1, sheen: 1, sheenRoughness: 0.45,
    sheenColor: color.clone().lerp(new THREE.Color(0xfff0dd), 0.55),
    bumpMap: fibre, bumpScale: 1.6, side: name === 'paper' ? THREE.DoubleSide : THREE.FrontSide,
  });
  felt.push(m);
  return m;
}

/**
 * Fur (B-022): the same surface drawn several more times, each copy pushed a little further out
 * along its normals and cut by a dot pattern, so the dots stack into strands ("shells"). It works
 * on a skinned mesh as it is, and a slider sets the length. Longest on the tail.
 */
const FUR: Record<string, { length: number; shells: number; tips: number }> = {
  // length in model units, number of copies, and how much lighter the tips are than the roots
  furTail: { length: 0.075, shells: 12, tips: 0.5 }, creamTail: { length: 0.07, shells: 12, tips: 0.4 },
  fur: { length: 0.014, shells: 4, tips: 0.16 }, cream: { length: 0.014, shells: 4, tips: 0.1 }, furDark: { length: 0.01, shells: 3, tips: 0.16 },
};
const shells: { mat: THREE.MeshStandardMaterial; offset: { value: number }; base: number }[] = [];
let strands: THREE.Texture | null = null;

/** White soft dots on black: cut at a higher level, every dot shrinks, so a strand thins to a tip. */
function strandTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, 256, 256);
  let seed = 777;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  g.globalCompositeOperation = 'lighten';
  for (let i = 0; i < 1500; i++) {
    const x = rnd() * 256, y = rnd() * 256, r = 4 + rnd() * 3.5, top = 0.55 + rnd() * 0.45;
    for (const [dx, dy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) { // wrap, so the pattern tiles
      const grad = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      const v = Math.round(top * 255);
      grad.addColorStop(0, `rgb(${v},${v},${v})`);
      grad.addColorStop(1, '#000');
      g.fillStyle = grad;
      g.beginPath(); g.arc(x + dx, y + dy, r, 0, 6.3); g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(4, 4);
  return t;
}

function addFur(mesh: THREE.SkinnedMesh): void {
  const spec = FUR[(mesh.material as THREE.Material).name];
  if (!spec) return;
  strands ??= strandTexture();
  const colour = (mesh.material as THREE.MeshStandardMaterial).color;
  for (let i = 1; i <= spec.shells; i++) {
    const k = i / spec.shells;
    const offset = { value: spec.length * k };
    const mat = new THREE.MeshStandardMaterial({
      // darker at the roots, lighter at the tips
      color: colour.clone().multiplyScalar(1 - spec.tips * 0.55 + spec.tips * k), roughness: 1,
      alphaMap: strands, alphaTest: 0.12 + 0.8 * k,
    });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uShell = offset;
      shader.vertexShader = 'uniform float uShell;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += normalize(objectNormal) * uShell;');
    };
    const shell = new THREE.SkinnedMesh(mesh.geometry, mat);
    shell.bind(mesh.skeleton, mesh.bindMatrix);
    shell.name = 'furShell';
    shell.frustumCulled = false;
    mesh.parent!.add(shell);
    shells.push({ mat, offset, base: spec.length * k });
  }
}

/** F2: fur length (1 = as designed, 0 = none: the shells are not drawn at all). */
export function styleFur(length: number): void {
  for (const s of shells) { s.offset.value = s.base * length; s.mat.visible = length > 0.01; }
}

/** F2: how woolly the felt looks. Called every frame; cheap. */
export function styleFelt(sheen: number, bump: number): void {
  for (const m of felt) { m.sheen = sheen; m.bumpScale = bump; }
}

function decode(dataUrl: string): ArrayBuffer {
  const bin = atob(dataUrl.slice(dataUrl.indexOf(',') + 1));
  const buf = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  return buf.buffer;
}

/** Parse the models once. Until it resolves, the view draws grey boxes. */
export async function loadModels(urls: Record<ModelName, string>): Promise<void> {
  const loader = new GLTFLoader();
  const mats = new Map<string, THREE.Material>();
  for (const name of Object.keys(urls) as ModelName[]) {
    const gltf = await loader.parseAsync(decode(urls[name]), '');
    const skinned: THREE.SkinnedMesh[] = [];
    gltf.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) skinned.push(mesh as THREE.SkinnedMesh);
      const src = mesh.material as THREE.MeshStandardMaterial;
      let m = mats.get(src.name);
      if (!m) { m = styled(src); mats.set(src.name, m); }
      mesh.material = m;
      mesh.castShadow = true;
      mesh.frustumCulled = false; // skinned bounds are the rest pose; the figures are small and few
    });
    for (const m of skinned) addFur(m);
    loaded.set(name, gltf.scene);
  }
  ready = true;
}

export function modelsReady(): boolean { return ready; }

/** A fresh copy of a model. Geometry and materials are shared; bones are its own. */
export function instance(name: ModelName): THREE.Object3D {
  return cloneSkinned(loaded.get(name)!);
}
