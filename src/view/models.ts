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
    gltf.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const src = mesh.material as THREE.MeshStandardMaterial;
      let m = mats.get(src.name);
      if (!m) { m = styled(src); mats.set(src.name, m); }
      mesh.material = m;
      mesh.castShadow = true;
      mesh.frustumCulled = false; // skinned bounds are the rest pose; the figures are small and few
    });
    loaded.set(name, gltf.scene);
  }
  ready = true;
}

export function modelsReady(): boolean { return ready; }

/** A fresh copy of a model. Geometry and materials are shared; bones are its own. */
export function instance(name: ModelName): THREE.Object3D {
  return cloneSkinned(loaded.get(name)!);
}
