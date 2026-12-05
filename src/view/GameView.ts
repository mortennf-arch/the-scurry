import * as THREE from 'three';
import { SIM_DT } from '../config';
import { Cause, Cell, KNOW_FALL, RULES, TrapKind, canDig, canDropStone, canPlace, cellAt, cellSolid, createWorld, reportedCount, roundTotal, betweenWaves, score, stepWorld, type Squirrel, type Trap, type World } from '../core/world';
import { TRAPS } from '../data/traps';
import { GEAR } from '../data/gear';
import { TapeRecorder } from '../core/tape';
import { routeMap } from '../core/routes';
import { Cmd, NO_INPUT, pack } from '../core/simInput';
import { stateHash } from '../core/stateHash';
import { toggleTuning, tune } from '../debug/tuning';
import { InputManager } from '../input/inputManager';
import { L } from '../i18n';
import { BUILD } from '../version';

// Presentation: polls input, advances the simulation in fixed steps, draws the world in 3D with
// three.js. The simulation is a grid three layers deep (x to the right, y down, in sim units, plus
// a layer index); the view puts layer 0 on the plane z = 0 and each further layer layerGap behind,
// facing a raised side-on perspective camera, so the game plays as a side-scroller with depth. Everything here is grey-box: boxes and cones until the game is fun, then Blender models.
// The view never writes to the world; effects (blood, debris) use their own Math.random.

const MAX_STEPS_PER_FRAME = 5;
/** Fast forward (F, B-016): this many simulation steps per real step. Presentation only: same steps, just more per frame. */
const FAST = 4;
/** #sandbox in the address: endless waves, no limit on traps or digging, for testing (B-014). */
const SANDBOX = /\bsandbox\b/.test(location.hash);
const UNIT = 1 / 100; // sim units -> metres
const C = RULES.cell;
/** Row of the level that sits at height 0 on screen. Fixed, so deeper ground (B-010) goes below
 *  the old bottom and the camera framing from B-009 stays the same. */
const VIEW_ROWS = 20;

type Tool = 1 | 2 | 3 | 4 | 5 | 6; // spikes, snap trap, seesaw, stone, dig, fan
const TOOLS: Tool[] = [1, 2, 3, 4, 5, 6];
const DIG: Tool = 5;
const STONE: Tool = 4;
/** The trap each trap tool places (index into TRAPS). */
const TOOL_TRAP: Partial<Record<Tool, number>> = { 1: TrapKind.Spikes, 2: TrapKind.Snap, 3: TrapKind.Seesaw, 6: TrapKind.Fan };
const TOOL_NAMES: Record<Tool, [string, string]> = {
  1: TRAPS[TrapKind.Spikes].name,
  2: TRAPS[TrapKind.Snap].name,
  3: TRAPS[TrapKind.Seesaw].name,
  4: ['Stein', 'Rock'],
  5: ['Grav', 'Dig'],
  6: TRAPS[TrapKind.Fan].name,
};
/** Gear colours (index into GEAR): paper, silk. */
const GEAR_COLOURS = [0xefe9d8, 0xd8423a];

/** What the flock can know (index = Cause): the three trap kinds, then falls. */
const KNOW_NAMES: [string, string][] = [['Spikergrop', 'Spike pit'], ['Slagfelle', 'Snap trap'], ['Vippe', 'Seesaw'], ['Fall', 'Falls']];
/** Mark colours per kind: spikes, snap trap, seesaw, falls. */
const MARK_COLOURS = ['#ffd84a', '#ff8a3d', '#7fd6ff', '#d99cff'];

const COL = {
  ground: 0x4a505c, top: 0x6f7d5a, back: 0x1c2029, squirrel: 0xc47a3c, belly: 0xe8c39a,
  metal: 0x9aa3b0, wood: 0x8a6a48, stone: 0x7d7f86, blood: 0xb0182a, goal: 0x58d68d, ok: 0x58d68d, bad: 0xe05a5a,
};

interface Gib { mesh: THREE.Mesh; vx: number; vy: number; vz: number; life: number; layer: number }

/** Aim modes for the mouse: -1 = auto (the frontmost layer with a usable cell), 0..2 = that layer. */
const AIM_MODES = [-1, 0, 1, 2];

export class GameView {
  private readonly input: InputManager;
  private world!: World;
  private recorder!: TapeRecorder;
  private acc = 0;
  private last = performance.now();
  private tool: Tool = 1;
  private pending: number[] = [];
  private hoverCell: { cx: number; cy: number; cz: number } | null = null;
  private aim = -1;
  /** Camera turn chosen by the player (radians): around the level (yaw) and up/down (pitch). */
  private yaw = 0;
  private pitch = 0;

  private pickMeshes: THREE.Object3D[] = [];
  /** The ground boxes, rebuilt whenever the world's terrainRev changes (digging, B-010). */
  private terrain = new THREE.Group();
  private terrainRev = -1;
  private seenCells: number[] = [];
  /** Route lines (B-011), rebuilt when the ground or the flock's memory of danger changes. */
  private routes = new THREE.Group();
  private routesKey = '';
  private showRoutes = true;
  /** Fast forward on (F). */
  private fast = false;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 200);
  private readonly hemi = new THREE.HemisphereLight(0xdde6ff, 0x30343c, 1);
  private readonly sun = new THREE.DirectionalLight(0xfff2e0, 2.2);
  private readonly raycaster = new THREE.Raycaster();

  /** Things rebuilt on restart (level, traps, squirrels, effects). */
  private dyn = new THREE.Group();
  private squirrelMeshes = new Map<number, THREE.Group>();
  private trapMeshes = new Map<number, THREE.Group>();
  private stoneMeshes = new Map<number, THREE.Mesh>();
  private marks = new Map<number, THREE.Sprite>();
  private markTex = new Map<string, THREE.SpriteMaterial>();
  private splatted = new Set<number>();
  /** Squirrels whose gear has been torn and shown in bits (B-012). */
  private torn = new Set<number>();
  private gibs: Gib[] = [];
  private readonly hover: THREE.Mesh;
  private readonly hud = document.createElement('div');
  private readonly banner = document.createElement('div');

  private readonly mats = {
    squirrel: new THREE.MeshStandardMaterial({ color: COL.squirrel, roughness: 0.8 }),
    belly: new THREE.MeshStandardMaterial({ color: COL.belly, roughness: 0.8 }),
    metal: new THREE.MeshStandardMaterial({ color: COL.metal, roughness: 0.35, metalness: 0.7 }),
    wood: new THREE.MeshStandardMaterial({ color: COL.wood, roughness: 0.85 }),
    stone: new THREE.MeshStandardMaterial({ color: COL.stone, roughness: 0.95, flatShading: true }),
    blood: new THREE.MeshStandardMaterial({ color: COL.blood, roughness: 0.4 }),
    dirt: new THREE.MeshStandardMaterial({ color: 0x7a563a, roughness: 1 }),
  };

  constructor(private readonly host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.append(this.renderer.domElement);
    this.input = new InputManager(this.renderer.domElement, 1);

    this.scene.add(this.hemi);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -14, right: 14, top: 11, bottom: -3, near: 0.5, far: 50 });
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sun, this.sun.target);
    this.scene.add(this.dyn);

    this.hover = new THREE.Mesh(new THREE.BoxGeometry(C * UNIT, C * UNIT, C * UNIT), new THREE.MeshBasicMaterial({ color: COL.ok, transparent: true, opacity: 0.25, depthWrite: false }));
    this.scene.add(this.hover);

    this.hud.className = 'hud';
    Object.assign(this.hud.style, { left: '16px', top: '12px', lineHeight: '1.45' });
    this.banner.className = 'hud';
    Object.assign(this.banner.style, { left: '50%', top: '30%', transform: 'translateX(-50%)', fontSize: '34px', textAlign: 'center', fontWeight: '600' });
    const version = document.createElement('div');
    version.className = 'hud';
    Object.assign(version.style, { left: '12px', bottom: '10px', fontSize: '16px', color: '#7a8496' });
    // The version, always on screen, so the tester can see that the newest build is running.
    version.textContent = `${L('Versjon', 'Version')} ${BUILD}${SANDBOX ? ' · SANDBOX' : ''}`;
    host.append(this.hud, this.banner, version);

    window.addEventListener('keydown', (e) => { if (e.code === 'F8') { e.preventDefault(); this.saveTape(); } });
    window.addEventListener('resize', () => this.resize());
    // Typing #sandbox (or #no) into the address does not reload the page by itself.
    window.addEventListener('hashchange', () => location.reload());
    this.restart();
    this.resize();
    // For checks in the dev server only: lets a test script read what the view aims at.
    if ((import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV) (window as unknown as { scurry: unknown }).scurry = this;
    this.renderer.setAnimationLoop(() => this.frame());
  }

  // ---------- setup ----------

  private restart(): void {
    const seed = 12345;
    this.world = createWorld(seed, 1, SANDBOX);
    this.recorder = new TapeRecorder(seed, 1, SANDBOX);
    this.acc = 0;
    this.pending = [];
    this.scene.remove(this.dyn);
    this.dyn = new THREE.Group();
    this.scene.add(this.dyn);
    this.squirrelMeshes.clear();
    this.trapMeshes.clear();
    this.stoneMeshes.clear();
    this.marks.clear();
    this.splatted.clear();
    this.torn.clear();
    this.gibs = [];
    this.buildLevel();
    this.buildTerrain();
  }

  private toX(x: number): number { return (x - (this.world.cols * C) / 2) * UNIT; }
  private toY(y: number): number { return (VIEW_ROWS * C - y) * UNIT; }
  /** Layer (may be fractional while a squirrel crosses) -> view z. Layer 0 is at the front, z = 0. */
  /**
   * Where a layer sits in depth at a point along the level (x in sim units). The layers are straight
   * in the simulation; on screen they follow an S-shaped curve and draw together at crossings, so
   * they look like paths that wind, meet and split (B-008). Presentation only.
   */
  private toZ(layer: number, x: number): number {
    const len = (tune('curveLen') * C) || 1;
    const bend = (tune('curveAmp') / 10) * Math.sin((2 * Math.PI * x) / len);
    return bend - layer * this.gapAt(x);
  }
  /** Distance between neighbouring layers at x: the full gap, pinched near crossings. */
  private gapAt(x: number): number {
    let near = 0;
    const width = 3 * C;
    for (const cx of this.crossCols) { const d = (x - (cx * C + C / 2)) / width; near = Math.max(near, Math.exp(-d * d)); }
    return (tune('layerGap') / 10) * (1 - (tune('curvePinch') / 100) * near);
  }
  /** How deep one layer's slab of ground is at x; the rest of the gap is an open trench. */
  private slab(x: number): number { return this.gapAt(x) * (tune('layerFill') / 100); }
  /** The turn (around the vertical) that lines a thing up with its layer's path at x. */
  private yawAt(layer: number, x: number): number {
    const h = 4;
    const dz = this.toZ(layer, x + h) - this.toZ(layer, x - h);
    return -Math.atan2(dz, 2 * h * UNIT);
  }
  /** Columns that have a crossing in any layer; the layers draw together there. */
  private crossCols: number[] = [];

  private buildLevel(): void {
    const w = this.world;
    const s = C * UNIT;
    this.crossCols = [];
    for (let cx = 0; cx < w.cols; cx++) for (let z = 0; z < w.layers; z++) for (let cy = 0; cy < w.rows; cy++) if (cellAt(w, cx, cy, z) === Cell.Crossing && !this.crossCols.includes(cx)) this.crossCols.push(cx);
    this.terrain = new THREE.Group();
    this.terrainRev = -1;
    this.dyn.add(this.terrain);
    this.routes = new THREE.Group();
    this.routesKey = '';
    this.dyn.add(this.routes);
    // The bottom of the trenches between the layers.
    const trench = new THREE.Mesh(new THREE.PlaneGeometry(w.cols * s + 4, 30), new THREE.MeshStandardMaterial({ color: 0x23262d, roughness: 1 }));
    trench.rotation.x = -Math.PI / 2;
    trench.position.set(0, this.toY(w.rows * C) + 0.002, this.toZ(1, (w.cols * C) / 2));
    trench.receiveShadow = true;
    this.dyn.add(trench);

    // Crossings: a pale bridge between two layers wherever both have a crossing in the same column.
    const rampMat = new THREE.MeshStandardMaterial({ color: 0xd9c9a3, roughness: 0.8 });
    for (let z = 0; z + 1 < w.layers; z++) for (let cx = 0; cx < w.cols; cx++) for (let cy = 0; cy < w.rows; cy++) {
      if (cellAt(w, cx, cy, z) !== Cell.Crossing) continue;
      for (let ry = cy - 3; ry <= cy + 3; ry++) {
        if (cellAt(w, cx, ry, z + 1) !== Cell.Crossing) continue;
        const x = cx * C + C / 2;
        const a = new THREE.Vector3(this.toX(x), this.toY((cy + 1) * C) + 0.01, this.toZ(z, x));
        const b = new THREE.Vector3(this.toX(x), this.toY((ry + 1) * C) + 0.01, this.toZ(z + 1, x));
        const len = a.distanceTo(b);
        const ramp = new THREE.Mesh(new THREE.BoxGeometry(s * 0.7, 0.03, len), rampMat);
        ramp.position.copy(a).add(b).multiplyScalar(0.5);
        ramp.lookAt(b);
        ramp.receiveShadow = true;
        this.dyn.add(ramp);
      }
    }

    // A back wall far behind, so the side view has something to hold the light and shadows.
    const back = new THREE.Mesh(new THREE.PlaneGeometry(400, 200), new THREE.MeshStandardMaterial({ color: COL.back, roughness: 1 }));
    back.position.set(0, 10, -tune('layerGap') / 10 * w.layers - tune('curveAmp') / 10 - 12);
    back.receiveShadow = true;
    this.dyn.add(back);

    // Spawn: a hollow log the squirrels drop out of. Goals: a glowing doorway in each layer.
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.9, 16, 1, true), this.mats.wood);
    log.material.side = THREE.DoubleSide;
    log.position.set(this.toX(w.spawn.x), this.toY(w.spawn.y) + 0.5, this.toZ(w.spawn.z, w.spawn.x));
    this.dyn.add(log);
    for (const g of w.goals) {
      const goal = new THREE.Mesh(new THREE.BoxGeometry(s * 0.9, s * 1.6, 0.3), new THREE.MeshStandardMaterial({ color: COL.goal, emissive: COL.goal, emissiveIntensity: 0.6 }));
      const gx = g.cx * C + C / 2;
      goal.position.set(this.toX(gx), this.toY((g.cy + 1) * C) + s * 0.8, this.toZ(g.cz, gx) - this.slab(gx) * 0.3);
      goal.rotation.y = this.yawAt(g.cz, gx);
      this.dyn.add(goal);
    }
  }

  /**
   * The ground: one box per solid cell, per layer and material, plus a thin top where a cell has
   * air above it. Rebuilt from scratch when the world's terrainRev changes; a level is a few
   * thousand boxes, so that is cheap enough for a dig now and then. Cells that turned to air since
   * the last build throw up a puff of dirt.
   */
  private buildTerrain(): void {
    const w = this.world;
    const s = C * UNIT;
    const m = new THREE.Matrix4();
    if (this.terrainRev >= 0) {
      for (let i = 0; i < w.cells.length; i++) {
        if (this.seenCells[i] === w.cells[i] || cellSolid(w, ...this.cellOf(i))) continue;
        this.crumble(...this.cellOf(i));
      }
    }
    this.seenCells = w.cells.slice();
    this.terrainRev = w.terrainRev;
    for (const o of [...this.terrain.children]) {
      this.terrain.remove(o);
      const mesh = o as THREE.InstancedMesh;
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
    // Each layer is its own slab of ground, with an open trench to the next, so the layers read as
    // separate ridges. Back layers are a shade lighter, so the steps read. Dirt is brown (how brown
    // is in F2), bedrock stays grey, so the player sees at once what can be dug.
    const grey = [0x4a505c, 0x565d6a, 0x646b79];
    const brown = [0x6b4a30, 0x7a563a, 0x886246];
    const dirtMix = tune('dirtBrown') / 100;
    const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), pos = new THREE.Vector3(), scl = new THREE.Vector3();
    this.pickMeshes = [];
    for (let z = 0; z < w.layers; z++) {
      for (const mat of [Cell.Dirt, Cell.Bedrock]) {
        const cells: [number, number][] = [];
        const tops: [number, number][] = [];
        for (let cy = 0; cy < w.rows; cy++) for (let cx = 0; cx < w.cols; cx++) {
          if (cellAt(w, cx, cy, z) !== mat) continue;
          cells.push([cx, cy]);
          if (!cellSolid(w, cx, cy - 1, z)) tops.push([cx, cy]);
        }
        const g = grey[z % grey.length];
        const colour = mat === Cell.Dirt ? new THREE.Color(g).lerp(new THREE.Color(brown[z % brown.length]), dirtMix) : new THREE.Color(g).multiplyScalar(0.78);
        const boxMat = new THREE.MeshStandardMaterial({ color: colour, roughness: mat === Cell.Dirt ? 0.95 : 0.7, flatShading: mat === Cell.Bedrock });
        const topMat = new THREE.MeshStandardMaterial({ color: mat === Cell.Dirt ? COL.top : 0x8a8f99, roughness: 0.9 });
        // Boxes are a little wider than a cell so neighbours overlap where the path turns.
        const box = new THREE.InstancedMesh(new THREE.BoxGeometry(s * 1.04, s, 1), boxMat, Math.max(1, cells.length));
        const top = new THREE.InstancedMesh(new THREE.BoxGeometry(s * 1.04, s * 0.18, 1), topMat, Math.max(1, tops.length));
        box.count = cells.length;
        top.count = tops.length;
        const place = (mesh: THREE.InstancedMesh, i: number, cx: number, y: number, extra: number) => {
          const x = cx * C + C / 2;
          q.setFromAxisAngle(up, this.yawAt(z, x));
          m.compose(pos.set(this.toX(x), y, this.toZ(z, x)), q, scl.set(1, 1, this.slab(x) + extra));
          mesh.setMatrixAt(i, m);
        };
        cells.forEach(([cx, cy], i) => place(box, i, cx, this.toY(cy * C + C / 2), 0));
        tops.forEach(([cx, cy], i) => place(top, i, cx, this.toY(cy * C) - s * 0.09 + 0.005, 0.02));
        // The view reads back which cell a pointer hit by instance number.
        box.userData = { layer: z, cells };
        top.userData = { layer: z, cells: tops };
        box.receiveShadow = top.receiveShadow = true;
        box.castShadow = true;
        this.terrain.add(box, top);
        this.pickMeshes.push(box, top);
      }
    }
  }

  /**
   * The route map drawn on the level (B-011): a thin line along every way the scurry can go, the
   * same map the squirrels choose on. Where the flock remembers a death, the line turns red. The
   * player sees the choices and the danger, not who picks what. V hides the lines.
   */
  private drawRoutes(): void {
    const w = this.world;
    this.routes.visible = this.showRoutes;
    const dangerSum = w.danger.reduce((a, b) => a + b, 0);
    const knownSum = w.known.reduce((a, b) => a + b, 0);
    const key = `${w.terrainRev}:${dangerSum}:${knownSum}:${tune('routeAlpha')}:${tune('routeWidth')}`;
    if (key === this.routesKey) return;
    this.routesKey = key;
    for (const o of [...this.routes.children]) {
      this.routes.remove(o);
      const mesh = o as THREE.InstancedMesh;
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
    const map = routeMap(w);
    // Legs: [x0, y0, x1, y1, layer0, layer1, danger 0..1, known 0/1]
    const legs: number[][] = [];
    const dangerNear = (z: number, col: number) => {
      let d = 0;
      for (let c = col - 1; c <= col + 1; c++) if (c >= 0 && c < w.cols) d = Math.max(d, w.danger[z * w.cols + c] * (c === col ? 1 : 0.6));
      return Math.min(1, d / 2 + (d > 0 ? 0.35 : 0));
    };
    for (const st of map.stretches) {
      for (let i = 1; i < st.points.length; i++) {
        const [x0, y0] = st.points[i - 1], [x1, y1] = st.points[i];
        legs.push([x0, y0, x1, y1, st.z, st.z, dangerNear(st.z, st.cols[i - 1]), w.known[st.z * w.cols + st.cols[i - 1]]]);
      }
    }
    for (const m of map.crosses) {
      const x = m.c * C + C / 2;
      legs.push([x, m.y0, x, m.y1, m.z0, m.z1, 0, w.known[m.z0 * w.cols + m.c] && w.known[m.z1 * w.cols + m.c] ? 1 : 0]);
    }
    const width = tune('routeWidth') / 100;
    const mat = new THREE.MeshBasicMaterial({ transparent: true, opacity: tune('routeAlpha') / 100, depthWrite: false });
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, Math.max(1, legs.length));
    mesh.count = legs.length;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), mid = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    const look = new THREE.Matrix4(), q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), scl = new THREE.Vector3();
    // B-016: ways the flock knows are bright; ways nobody has reported home are dim and thin.
    const pale = new THREE.Color(0xf2ecd2), dim = new THREE.Color(0x6e7380), red = new THREE.Color(0xff2a2a), col = new THREE.Color();
    const lift = 0.035; // just above the ground, so the line reads over the grass tops
    legs.forEach(([x0, y0, x1, y1, z0, z1, d, known], i) => {
      a.set(this.toX(x0), this.toY(y0) + lift, this.toZ(z0, x0));
      b.set(this.toX(x1), this.toY(y1) + lift, this.toZ(z1, x1));
      mid.copy(a).add(b).multiplyScalar(0.5);
      const len = a.distanceTo(b) + width;
      look.lookAt(b, a, Math.abs(b.y - a.y) > 0.9 * a.distanceTo(b) ? new THREE.Vector3(0, 0, 1) : up);
      q.setFromRotationMatrix(look);
      const thin = known || d > 0 ? 1 : 0.6;
      m4.compose(mid, q, scl.set(width * thin * (1 + d * 1.5), width * 0.5 * (1 + d), len)); // danger is wider, so it reads apart from blood
      mesh.setMatrixAt(i, m4);
      mesh.setColorAt(i, col.copy(known ? pale : dim).lerp(red, d));
    });
    mesh.renderOrder = 2;
    this.routes.add(mesh);
  }

  /** Cell index in World.cells -> (column, row, layer). */
  private cellOf(i: number): [number, number, number] {
    const w = this.world;
    return [i % w.cols, Math.floor(i / w.cols) % w.rows, Math.floor(i / (w.cols * w.rows))];
  }

  /** A puff of dirt clods where a cell was dug away. Presentation only. */
  private crumble(cx: number, cy: number, cz: number): void {
    const x = this.toX(cx * C + C / 2), y = this.toY(cy * C + C / 2), z = this.toZ(cz, cx * C + C / 2);
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), this.mats.dirt);
      m.position.set(x + (Math.random() - 0.5) * 0.3, y + (Math.random() - 0.5) * 0.3, z);
      m.castShadow = true;
      this.dyn.add(m);
      this.gibs.push({ mesh: m, vx: (Math.random() - 0.5) * 2.5, vy: Math.random() * 2.5 + 1, vz: (Math.random() - 0.5) * 1.5, life: 1 + Math.random(), layer: cz });
    }
  }

  private saveTape(): void {
    const blob = new Blob([JSON.stringify(this.recorder.tape)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `tape-${Date.now()}.json`;
    a.click();
  }

  private resize(): void {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  // ---------- input and stepping ----------

  private frame(): void {
    const now = performance.now();
    const speed = this.fast ? FAST : 1;
    this.acc = Math.min(this.acc + ((now - this.last) / 1000) * speed, SIM_DT * MAX_STEPS_PER_FRAME * speed);
    this.last = now;
    this.placeCamera();
    while (this.acc >= SIM_DT) {
      const [a] = this.input.poll();
      if (a.debug) toggleTuning();
      if (a.restart) { this.restart(); return; }
      if (a.tool) this.tool = a.tool as Tool;
      if (a.toolCycle) this.tool = ((((this.tool - 1 + a.toolCycle) % TOOLS.length) + TOOLS.length) % TOOLS.length + 1) as Tool;
      if (a.orbitReset) { this.yaw = 0; this.pitch = 0; }
      if (a.routes) this.showRoutes = !this.showRoutes;
      if (a.fast) this.fast = !this.fast;
      if (a.orbitX || a.orbitY) {
        const lim = (tune('camTurnMax') * Math.PI) / 180;
        this.yaw = Math.max(-lim, Math.min(lim, this.yaw - a.orbitX * 0.005));
        this.pitch = Math.max(-0.35, Math.min(0.6, this.pitch + a.orbitY * 0.004));
      }
      if (a.layerStep) {
        const i = AIM_MODES.indexOf(this.aim) + a.layerStep;
        this.aim = AIM_MODES[Math.max(0, Math.min(AIM_MODES.length - 1, i))];
      }
      this.hoverCell = this.pointerCell(a.pointerX, a.pointerY);
      const cell = this.hoverCell;
      if (a.accept && (this.world.phase === 'prep' || betweenWaves(this.world))) this.pending.push(pack({ cmd: Cmd.Release, cx: 0, cy: 0, cz: 0 }));
      if (cell && a.stone) this.pending.push(pack({ cmd: Cmd.DropStone, ...cell }));
      if (cell && a.use) {
        const trap = TOOL_TRAP[this.tool];
        const cmd = this.tool === STONE ? Cmd.DropStone : this.tool === DIG ? Cmd.Dig : (TRAPS[trap!].cmd as Cmd);
        this.pending.push(pack({ cmd, ...cell }));
      }
      // One command per step, in order; a double click lands on two steps.
      const inputs = [this.pending.shift() ?? NO_INPUT];
      this.recorder.push(inputs);
      stepWorld(this.world, inputs);
      this.acc -= SIM_DT;
    }
    this.draw();
  }

  /**
   * Pointer (-1..1 over the canvas) -> a level cell and layer. In auto aim the pointer picks the
   * ground it is over: a hit on the top of a layer's ground means the cell standing on it (where
   * traps go); a hit on a side means that cell. Over open air it falls back to the frontmost layer
   * plane the pointer is inside. With Q/E the player locks the aim to one layer's plane instead.
   */
  private pointerCell(px: number, py: number): { cx: number; cy: number; cz: number } | null {
    if (Number.isNaN(px)) return null;
    const w = this.world;
    this.raycaster.setFromCamera(new THREE.Vector2(px, py), this.camera);
    const cellIn = (z: number) => {
      // The layer's depth depends on x, so find where the ray meets it in two refining steps.
      let hit: THREE.Vector3 | null = null, x = (w.cols * C) / 2;
      for (let k = 0; k < 3; k++) {
        hit = this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), -this.toZ(z, x)), new THREE.Vector3());
        if (!hit) return null;
        x = hit.x / UNIT + (w.cols * C) / 2;
      }
      if (!hit) return null;
      const cx = Math.floor((hit.x / UNIT + (w.cols * C) / 2) / C), cy = Math.floor((VIEW_ROWS * C - hit.y / UNIT) / C);
      if (cx < 0 || cx >= w.cols || cy < 0 || cy >= w.rows) return null;
      return { cx, cy, cz: z };
    };
    if (this.aim >= 0) return cellIn(this.aim);
    const hit = this.raycaster.intersectObjects(this.pickMeshes, false)[0];
    if (hit?.face && hit.instanceId !== undefined) {
      // Each box knows its cell. A hit on its top (or on the lip of a ledge) aims at the cell
      // standing on it, where traps go; a hit on a side below the surface aims at the box itself.
      const { layer: cz, cells } = hit.object.userData as { layer: number; cells: [number, number][] };
      const [cx, cy] = cells[hit.instanceId];
      if (this.tool === DIG) return { cx, cy, cz }; // digging takes the box itself
      return !cellSolid(w, cx, cy - 1, cz) ? { cx, cy: cy - 1, cz } : { cx, cy, cz };
    }
    for (let z = 0; z < w.layers; z++) { const c = cellIn(z); if (c) return c; }
    return null;
  }

  private placeCamera(): void {
    this.camera.fov = tune('camFov');
    // The default view comes from F2; the player turns it around the middle of the level
    // (middle mouse drag or Z/X, C to reset). Presentation only: the simulation never sees it.
    const target = new THREE.Vector3(0, tune('camLook') / 10, this.toZ((this.world.layers - 1) / 2, (this.world.cols * C) / 2));
    const off = new THREE.Vector3(0, (tune('camHeight') - tune('camLook')) / 10, tune('camDist') / 10 - target.z);
    off.applyAxisAngle(new THREE.Vector3(1, 0, 0), -this.pitch);
    off.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
    this.camera.position.copy(target).add(off);
    this.camera.lookAt(target);
    this.camera.updateProjectionMatrix();
    this.sun.position.set(-7, 16, 10);
    this.sun.target.position.set(0, 2, -1);
  }

  // ---------- drawing ----------

  private draw(): void {
    const w = this.world;
    const light = tune('light') / 100;
    this.scene.background = new THREE.Color().setRGB(0.05 + light * 0.2, 0.06 + light * 0.22, 0.08 + light * 0.25, THREE.SRGBColorSpace);
    this.hemi.intensity = 0.3 + light * 1.4;
    this.sun.intensity = 0.8 + light * 2.5;

    if (w.terrainRev !== this.terrainRev) this.buildTerrain();
    this.drawRoutes();
    for (const s of w.squirrels) this.drawSquirrel(s);
    for (const t of w.traps) this.drawTrap(t);
    this.drawStones();
    this.drawGibs();
    this.drawHover();

    this.renderer.render(this.scene, this.camera);
    this.drawHud();
  }

  private drawSquirrel(s: Squirrel): void {
    let g = this.squirrelMeshes.get(s.id);
    if (!g) {
      g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.16), this.mats.squirrel);
      body.position.y = 0.1;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.12), this.mats.squirrel);
      head.position.set(0.14, 0.18, 0);
      const belly = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.12), this.mats.belly);
      belly.position.set(0.02, 0.04, 0);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.26, 0.12), this.mats.squirrel);
      tail.position.set(-0.15, 0.24, 0);
      tail.rotation.z = -0.35;
      tail.name = 'tail';
      for (const m of [body, head, belly, tail]) m.castShadow = true;
      g.add(body, head, belly, tail);
      if (s.digger) {
        // A Digger carries a big spade, so it reads from far away (B-010).
        const spade = new THREE.Group();
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.34, 0.03), this.mats.wood);
        handle.position.y = 0.17;
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.02), this.mats.metal);
        blade.position.y = 0.02;
        handle.castShadow = blade.castShadow = true;
        spade.add(handle, blade);
        spade.position.set(0.2, 0.06, 0.1);
        spade.rotation.z = -0.5;
        spade.name = 'spade';
        g.add(spade);
      }
      if (s.gear >= 0) {
        // Gear (B-012): a pack on the back, and a canopy that opens over it when it glides.
        const mat = new THREE.MeshStandardMaterial({ color: GEAR_COLOURS[s.gear] ?? 0xffffff, roughness: 0.9, side: THREE.DoubleSide });
        const pack = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.13), mat);
        pack.position.set(-0.06, 0.22, 0);
        pack.castShadow = true;
        pack.name = 'pack';
        const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2.4), mat);
        canopy.scale.y = 0.55;
        canopy.position.y = 0.62;
        canopy.castShadow = true;
        canopy.name = 'canopy';
        const lines = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.38, 6, 1, true), new THREE.MeshBasicMaterial({ color: 0x333333, wireframe: true }));
        lines.position.y = 0.42;
        lines.rotation.x = Math.PI;
        lines.name = 'lines';
        g.add(pack, canopy, lines);
      }
      this.dyn.add(g);
      this.squirrelMeshes.set(s.id, g);
    }
    this.drawMark(s);
    if (s.state === 'dead') {
      if (!this.splatted.has(s.id)) { this.splatted.add(s.id); this.splat(s); }
      g.visible = false;
      return;
    }
    if (s.state === 'safe') { g.visible = false; return; }
    const size = tune('squirrelSize') / 100;
    g.visible = true;
    g.scale.set(s.dir * size, size, size);
    // Crossing at a bridge, or drifting through the air to another layer (blown by a Fan, or a
    // silk parachute steering, B-012): slide between the two layers.
    const drifting = s.driftStep >= 0 && this.world.step - s.driftStep < RULES.driftShow;
    const layer = s.state === 'cross' ? s.crossFrom + ((s.crossTo - s.crossFrom) * s.crossT) / RULES.crossSteps
      : drifting ? s.driftFrom + ((s.z - s.driftFrom) * (this.world.step - s.driftStep)) / RULES.driftShow : s.z;
    g.position.set(this.toX(s.x), this.toY(s.y), this.toZ(layer, s.x));
    // Follow the path's turn; while crossing, face into (or out of) the screen towards the next layer.
    g.rotation.y = this.yawAt(layer, s.x) + (s.state === 'cross' ? (s.crossTo > s.crossFrom ? 1 : -1) * s.dir * Math.PI / 2 : 0);
    // Climbing: nose up the wall. Climbing down (it knows falls): head first, like a real squirrel.
    g.rotation.z = s.state === 'climb' ? s.dir * Math.PI / 2 * 0.9 : s.state === 'descend' ? -s.dir * Math.PI / 2 * 0.9
      : s.state === 'air' ? Math.max(-0.6, Math.min(0.6, -s.vy / 900)) * s.dir : 0;
    const pack = g.getObjectByName('pack');
    if (pack) {
      const intact = s.gear >= 0;
      pack.visible = intact && !s.glide;
      g.getObjectByName('canopy')!.visible = intact && s.glide;
      g.getObjectByName('lines')!.visible = intact && s.glide;
      if (s.glide) g.rotation.z = Math.sin((performance.now() / 1000) * 3 + s.id) * 0.12; // sway under the canopy
      if (!intact && !this.torn.has(s.id)) { this.torn.add(s.id); this.tear(s, pack as THREE.Mesh); }
    }
    const spade = g.getObjectByName('spade');
    if (spade) spade.rotation.z = s.state === 'dig' ? -1.2 + Math.abs(Math.sin((performance.now() / 1000) * 7)) * 1.1 : -0.5;
    const tail = g.getObjectByName('tail')!;
    tail.rotation.z = -0.35 + Math.sin((performance.now() / 1000) * 9 + s.id) * 0.18;
  }

  /**
   * Pillar 1 made visible: a squirrel that knows a trap kind carries "!" over its head, one "!" per
   * level of its deepest knowledge, in the colour of that trap. It pops up big when it has just
   * learned something, so the player sees who saw what (and whom to drop a rock on).
   */
  private drawMark(s: Squirrel): void {
    let sp = this.marks.get(s.id);
    const level = Math.max(...s.knows);
    if (s.state === 'dead' || s.state === 'safe' || level === 0) { if (sp) sp.visible = false; return; }
    const kind = s.knows.indexOf(level);
    const text = '!'.repeat(Math.min(3, level));
    const key = `${kind}:${text}`;
    let mat = this.markTex.get(key);
    if (!mat) {
      const cv = document.createElement('canvas');
      cv.width = 128; cv.height = 128;
      const g = cv.getContext('2d')!;
      g.font = 'bold 96px system-ui';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 10; g.strokeStyle = '#000a';
      g.fillStyle = MARK_COLOURS[kind];
      g.strokeText(text, 64, 68); g.fillText(text, 64, 68);
      mat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), depthTest: false });
      this.markTex.set(key, mat);
    }
    if (!sp) { sp = new THREE.Sprite(mat); sp.renderOrder = 10; this.dyn.add(sp); this.marks.set(s.id, sp); }
    sp.material = mat;
    sp.visible = true;
    const since = s.learnStep < 0 ? 1e9 : this.world.step - s.learnStep;
    const pop = since < 40 ? 1 + (1 - since / 40) * 1.2 : 1;
    sp.scale.setScalar((tune('markSize') / 100) * 0.32 * pop);
    sp.position.set(this.toX(s.x), this.toY(s.y) + 0.42 * (tune('squirrelSize') / 100) + 0.1 * pop, this.toZ(s.z, s.x) + 0.1);
  }

  /** Cartoon gore: a burst of red bits and fur, then a stain that stays. Presentation only. */
  private splat(s: Squirrel): void {
    const n = Math.round(tune('gore') * 8);
    if (n === 0) return;
    const x = this.toX(s.x), y = this.toY(s.y) + 0.1, z = this.toZ(s.z, s.x);
    const up = s.cause === Cause.Stone ? 0.5 : s.cause === Cause.Fall ? 1.2 : 2.2;
    for (let i = 0; i < n; i++) {
      const fur = i % 3 === 0;
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), fur ? this.mats.squirrel : this.mats.blood);
      m.position.set(x, y, z);
      m.castShadow = true;
      this.dyn.add(m);
      this.gibs.push({ mesh: m, vx: (Math.random() - 0.5) * 3, vy: Math.random() * 2 + up, vz: (Math.random() - 0.5) * 2, life: 2 + Math.random(), layer: s.z });
    }
    const stain = new THREE.Mesh(new THREE.CircleGeometry(0.12 + Math.random() * 0.1 * tune('gore'), 14), this.mats.blood);
    stain.rotation.x = -Math.PI / 2;
    stain.position.set(x + (Math.random() - 0.5) * 0.1, this.toY(s.y) + 0.004 + Math.random() * 0.002, z + (Math.random() - 0.5) * 0.4);
    this.dyn.add(stain);
  }

  /** Gear torn off (a Fan rips a paper parachute): a burst of scraps in the gear's colour. */
  private tear(s: Squirrel, pack: THREE.Mesh): void {
    const x = this.toX(s.x), y = this.toY(s.y) + 0.5, z = this.toZ(s.z, s.x);
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.005, 0.07), pack.material as THREE.Material);
      m.position.set(x, y, z);
      this.dyn.add(m);
      this.gibs.push({ mesh: m, vx: (Math.random() - 0.5) * 2, vy: Math.random() * 2.5 + 0.5, vz: (Math.random() - 0.5) * 1.5, life: 1.5 + Math.random(), layer: s.z });
    }
  }

  private drawGibs(): void {
    const dt = 1 / 60;
    for (const g of this.gibs) {
      g.vy -= 9.8 * dt;
      g.mesh.position.x += g.vx * dt;
      g.mesh.position.y += g.vy * dt;
      // Bits stay over their own layer's slab, so they land on its ground.
      const gx = g.mesh.position.x / UNIT + (this.world.cols * C) / 2;
      const zc = this.toZ(g.layer, gx), half = this.slab(gx) * 0.45;
      g.mesh.position.z = Math.max(zc - half, Math.min(zc + half, g.mesh.position.z + g.vz * dt));
      g.mesh.rotation.x += g.vx * dt * 4;
      // Bits land on whatever ground is below them in the level.
      const sx = g.mesh.position.x / UNIT + (this.world.cols * C) / 2;
      let floor = -10;
      for (let cy = 0; cy < this.world.rows; cy++) {
        const cx = Math.floor(sx / C);
        if (cx >= 0 && cx < this.world.cols && cellSolid(this.world, cx, cy, g.layer)) { floor = this.toY(cy * C); break; }
      }
      if (g.mesh.position.y < floor + 0.025 && g.vy < 0) { g.mesh.position.y = floor + 0.025; g.vy *= -0.25; g.vx *= 0.5; g.vz *= 0.5; }
      g.life -= dt;
    }
    // Bits stay on the ground for a while, then go.
    for (const g of this.gibs) if (g.life < -6) this.dyn.remove(g.mesh);
    this.gibs = this.gibs.filter((g) => g.life >= -6);
  }

  private drawTrap(t: Trap): void {
    let g = this.trapMeshes.get(t.id);
    const s = C * UNIT;
    if (!g) {
      g = new THREE.Group();
      if (t.kind === TrapKind.Spikes) {
        for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) {
          const sp = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.22, 6), this.mats.metal);
          sp.position.set(-0.15 + i * 0.1, 0.11, -0.08 + k * 0.16);
          sp.castShadow = true;
          g.add(sp);
        }
      } else if (t.kind === TrapKind.Snap) {
        const base = new THREE.Mesh(new THREE.BoxGeometry(s * 0.9, 0.04, 0.3), this.mats.wood);
        base.position.y = 0.02;
        const jawA = new THREE.Mesh(new THREE.BoxGeometry(s * 0.45, 0.03, 0.28), this.mats.metal);
        const jawB = jawA.clone();
        const pa = new THREE.Group(); pa.position.set(-s * 0.45, 0.05, 0); jawA.position.x = s * 0.225; pa.add(jawA); pa.name = 'a';
        const pb = new THREE.Group(); pb.position.set(s * 0.45, 0.05, 0); jawB.position.x = -s * 0.225; pb.add(jawB); pb.name = 'b';
        for (const m of [base, jawA, jawB]) m.castShadow = true;
        g.add(base, pa, pb);
      } else if (t.kind === TrapKind.Fan) {
        // A box with spinning blades, and a faint column of wind as high as it reaches, with an
        // arrow at the top towards the layer it blows them to (B-012).
        const box = new THREE.Mesh(new THREE.BoxGeometry(s * 0.8, 0.08, 0.3), this.mats.metal);
        box.position.y = 0.04;
        box.castShadow = true;
        const blades = new THREE.Group();
        for (let i = 0; i < 3; i++) {
          const b = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.01, 0.06), this.mats.wood);
          b.rotation.y = (i * Math.PI * 2) / 3;
          b.position.set(Math.cos((i * Math.PI * 2) / 3) * 0.08, 0, -Math.sin((i * Math.PI * 2) / 3) * 0.08);
          blades.add(b);
        }
        blades.position.y = 0.1;
        blades.name = 'blades';
        const reach = (TRAPS[TrapKind.Fan].reach + 1) * s;
        const col = new THREE.Mesh(new THREE.BoxGeometry(s * 0.9, reach, 0.3), new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.07, depthWrite: false }));
        col.position.y = reach / 2;
        const back = t.cz < this.world.layers - 1;
        const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.3, 8), new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.6 }));
        arrow.rotation.x = back ? -Math.PI / 2 : Math.PI / 2;
        arrow.position.set(0, reach * 0.5, back ? -0.2 : 0.2);
        g.add(box, blades, col, arrow);
      } else {
        const pivot = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.12, 3), this.mats.wood);
        pivot.position.y = 0.06;
        const plank = new THREE.Mesh(new THREE.BoxGeometry(s * 1.1, 0.04, 0.22), this.mats.wood);
        const pp = new THREE.Group(); pp.position.y = 0.13; pp.add(plank); pp.name = 'plank';
        for (const m of [pivot, plank]) m.castShadow = true;
        g.add(pivot, pp);
      }
      const tx = t.cx * C + C / 2;
      g.position.set(this.toX(tx), this.toY((t.cy + 1) * C), this.toZ(t.cz, tx));
      g.rotation.y = this.yawAt(t.cz, tx);
      this.dyn.add(g);
      this.trapMeshes.set(t.id, g);
    }
    const since = t.firedStep < 0 ? 1e9 : this.world.step - t.firedStep;
    if (t.kind === TrapKind.Snap) {
      // Open flat when armed, jaws up and shut when sprung, then slowly open as it reloads.
      const shut = t.reload > 0 ? Math.min(1, t.reload / 30) : 0;
      g.getObjectByName('a')!.rotation.z = shut * 1.45;
      g.getObjectByName('b')!.rotation.z = -shut * 1.45;
    } else if (t.kind === TrapKind.Seesaw) {
      const k = since < 30 ? Math.sin((since / 30) * Math.PI) : 0;
      g.getObjectByName('plank')!.rotation.z = -0.25 + k * 0.7;
    } else if (t.kind === TrapKind.Fan) {
      g.getObjectByName('blades')!.rotation.y = (performance.now() / 1000) * (since < 30 ? 40 : 14);
    }
  }

  private drawStones(): void {
    const alive = new Set<number>();
    for (const st of this.world.stones) {
      alive.add(st.id);
      let m = this.stoneMeshes.get(st.id);
      if (!m) {
        m = new THREE.Mesh(new THREE.DodecahedronGeometry(RULES.stoneRadius * UNIT * 1.1, 0), this.mats.stone);
        m.castShadow = true;
        this.dyn.add(m);
        this.stoneMeshes.set(st.id, m);
      }
      m.position.set(this.toX(st.x), this.toY(st.y), this.toZ(st.z, st.x));
      m.rotation.set(st.y * 0.01, 0, st.y * 0.013);
      if (st.resting > RULES.stoneLife - 20) m.scale.setScalar((RULES.stoneLife - st.resting) / 20);
    }
    for (const [id, m] of this.stoneMeshes) if (!alive.has(id)) { this.dyn.remove(m); this.stoneMeshes.delete(id); }
  }

  private drawHover(): void {
    const c = this.hoverCell;
    const m = this.hover.material as THREE.MeshBasicMaterial;
    if (!c || this.world.phase === 'done') { this.hover.visible = false; return; }
    this.hover.rotation.y = this.yawAt(c.cz, c.cx * C + C / 2);
    this.hover.visible = true;
    const isStone = this.tool === STONE;
    if (isStone) {
      this.hover.scale.set(0.5, this.world.rows, 0.5);
      this.hover.position.set(this.toX(c.cx * C + C / 2), this.toY((this.world.rows * C) / 2), this.toZ(c.cz, c.cx * C + C / 2));
      m.color.setHex(canDropStone(this.world) ? COL.ok : COL.bad);
      m.opacity = 0.12;
    } else {
      // Digging marks the box a little larger, so it shows around the ground it takes away.
      const dig = this.tool === DIG;
      this.hover.scale.set(dig ? 1.12 : 1, dig ? 1.12 : 1, dig ? this.slab(c.cx * C + C / 2) / (C * UNIT) + 0.1 : 1);
      this.hover.position.set(this.toX(c.cx * C + C / 2), this.toY(c.cy * C + C / 2), this.toZ(c.cz, c.cx * C + C / 2));
      m.color.setHex((dig ? canDig(this.world, c.cx, c.cy, c.cz) : canPlace(this.world, c.cx, c.cy, c.cz)) ? COL.ok : COL.bad);
      m.opacity = dig ? 0.4 : 0.28;
    }
  }

  private memoryText(lang: 'no' | 'en'): string {
    const parts = this.world.memory.map((lvl, k) => (lvl ? `${KNOW_NAMES[k][lang === 'no' ? 0 : 1]} ${'!'.repeat(Math.min(3, lvl))}${lvl > 3 ? lvl : ''}` : '')).filter(Boolean);
    if (this.world.memory[KNOW_FALL] >= RULES.diggerAt) parts.push(lang === 'no' ? 'sender Diggers' : 'sends Diggers');
    return parts.length ? parts.join(' · ') : lang === 'no' ? 'ingenting ennå' : 'nothing yet';
  }

  /**
   * The flock's gear (B-012): what it makes now, and how close it is to the next. Counts the deaths
   * its escapees reported home, so the player sees the answer coming and can choose not to feed it.
   */
  private gearText(lang: 'no' | 'en'): string {
    // Counting reported deaths walks the whole flock; only redo it when something changed.
    const key = `${this.world.reported.length}:${this.world.squirrels.length}:${this.world.step < this.gearStep}`;
    this.gearStep = this.world.step;
    if (key !== this.gearKey[lang]) { this.gearKey[lang] = key; this.gearShown[lang] = this.gearTextNow(lang); }
    return this.gearShown[lang];
  }
  private gearKey: Record<string, string> = {};
  private gearShown: Record<string, string> = {};
  private gearStep = 0;
  private gearTextNow(lang: 'no' | 'en'): string {
    const no = lang === 'no';
    let have = -1;
    GEAR.forEach((g, i) => { if (reportedCount(this.world, g.answers) >= g.after) have = i; });
    const now = have < 0 ? (no ? 'ingenting' : 'nothing') : `${GEAR[have].name[no ? 0 : 1]} (${no ? 'hvert' : 'every'} ${GEAR[have].every}.)`;
    const next = GEAR[have + 1];
    if (!next) return now;
    const n = Math.min(next.after, reportedCount(this.world, next.answers));
    const what = next.answers === 'fall' ? (no ? 'fall meldt hjem' : 'falls reported home') : next.answers;
    return `${now} · ${no ? 'neste' : 'next'}: ${next.name[no ? 0 : 1]} (${what} ${n}/${next.after})`;
  }

  /** How many places the flock remembers as deadly (the red bits on the route lines). */
  private dangerText(lang: 'no' | 'en'): string {
    const n = this.world.danger.filter((d) => d > 0).length;
    if (n === 0) return lang === 'no' ? 'ingenting ennå' : 'nothing yet';
    return lang === 'no' ? `${n} ${n === 1 ? 'sted' : 'steder'} (rødt)` : `${n} ${n === 1 ? 'place' : 'places'} (red)`;
  }

  private aimText(lang: 'no' | 'en'): string {
    const names = lang === 'no' ? ['fremre lag', 'midtre lag', 'bakre lag'] : ['front layer', 'middle layer', 'back layer'];
    const at = this.hoverCell ? names[this.hoverCell.cz] : '–';
    return this.aim < 0 ? `auto · ${at}` : `${names[this.aim]} (${lang === 'no' ? 'låst' : 'locked'})`;
  }

  /** The world's hash for the HUD, only every half second: a long sandbox world is big to hash. */
  private hashText(): string {
    if (this.world.step - this.hashStep >= 30 || this.world.step < this.hashStep) { this.hashStep = this.world.step; this.hashShown = stateHash(this.world).slice(0, 8); }
    return this.hashShown;
  }
  private hashStep = -1e9;
  private hashShown = '';

  private drawHud(): void {
    const w = this.world;
    const total = roundTotal(w) === Infinity ? '∞' : roundTotal(w);
    const tools = TOOLS.map((t) => {
      const name = L(...TOOL_NAMES[t]);
      return t === this.tool ? `[${t} ${name}]` : ` ${t} ${name} `;
    }).join('  ');
    const stoneLeft = Math.max(0, w.stoneReady - w.step);
    const lines = [
      tools,
      L(`Feller igjen: ${w.sandbox ? '∞' : w.budget}   Graving igjen: ${w.sandbox ? '∞' : w.digsLeft}   Stein: ${w.phase !== 'run' ? '–' : stoneLeft ? (stoneLeft / 60).toFixed(1) + ' s' : 'klar'}`,
        `Traps left: ${w.sandbox ? '∞' : w.budget}   Digs left: ${w.sandbox ? '∞' : w.digsLeft}   Rock: ${w.phase !== 'run' ? '–' : stoneLeft ? (stoneLeft / 60).toFixed(1) + ' s' : 'ready'}`),
      L(`Sikter på: ${this.aimText('no')}   (Q/E bytter)`, `Aiming at: ${this.aimText('en')}   (Q/E to change)`),
      L(`Flokken vet: ${this.memoryText('no')}`, `The scurry knows: ${this.memoryText('en')}`),
      L(`Flokken unngår: ${this.dangerText('no')}`, `The scurry avoids: ${this.dangerText('en')}`),
      L(`Flokken lager: ${this.gearText('no')}`, `The scurry makes: ${this.gearText('en')}`),
      L(`Drept ${w.kills}/${total} · Kombo ${w.combos} · Slapp unna ${w.escaped} · Poeng ${score(w)}`,
        `Killed ${w.kills}/${total} · Combo ${w.combos} · Escaped ${w.escaped} · Score ${score(w)}`),
      L('Venstreklikk: bruk · høyreklikk: stein · hjul/1–6: verktøy · Q/E: lag · midtknapp-dra eller Z/X: drei kamera, C: tilbake · V: ruter · F: spol fram · mellomrom: slipp dem løs (eller neste bølge) · R: på nytt · F2: justering',
        'Left click: use · right click: rock · wheel/1–6: tool · Q/E: layer · middle-drag or Z/X: turn camera, C: reset · V: routes · F: fast forward · space: release them (or the next wave) · R: restart · F2: tuning'),
      `${L('steg', 'step')} ${w.step} · ${this.hashText()}${this.fast ? `   »» ${FAST}x (F)` : ''}`,
    ];
    this.hud.textContent = lines.join('\n');
    if (w.phase === 'prep') {
      const left = Math.ceil((RULES.prepSteps - w.step) / 60);
      this.banner.textContent = L(`Gjør klar fellene · ${left}`, `Set your traps · ${left}`);
    } else if (w.phase === 'done') {
      this.banner.textContent = w.escaped === 0
        ? L(`Ingen slapp unna!  ${score(w)} poeng`, `None escaped!  ${score(w)} points`)
        : L(`${w.escaped} slapp unna · ${score(w)} poeng · R for ny runde`, `${w.escaped} escaped · ${score(w)} points · R to play again`);
    } else {
      const wave = Math.ceil(w.spawned / RULES.perWave);
      if (betweenWaves(w) && w.spawned > 0) {
        // B-015: the next wave waits for the last one to be dead or home.
        const n = wave + 1;
        this.banner.textContent = w.waveAt < 0
          ? L(`Bølge ${n} venter til bølge ${wave} er ferdig · mellomrom: nå`, `Wave ${n} waits until wave ${wave} is done · space: now`)
          : L(`Bølge ${n} om ${Math.ceil((w.waveAt - w.runStep) / 60)}`, `Wave ${n} in ${Math.ceil((w.waveAt - w.runStep) / 60)}`);
      } else {
        this.banner.textContent = w.runStep - w.waveStart < 90 ? L(`Bølge ${wave}`, `Wave ${wave}`) : '';
      }
    }
  }
}
