import * as THREE from 'three';
import { SIM_DT } from '../config';
import { RULES, createWorld, stepWorld, type World } from '../core/world';
import { TapeRecorder } from '../core/tape';
import { pack } from '../core/simInput';
import { stateHash } from '../core/stateHash';
import { toggleTuning, tune } from '../debug/tuning';
import { InputManager } from '../input/inputManager';
import { L } from '../i18n';
import { BUILD } from '../version';

// Presentation: polls input, advances the simulation in fixed steps, draws the world in 3D with
// three.js. The simulation is 2D (x to the right, y down, in sim units); the view maps it onto a
// plane facing a side-on perspective camera, so the game plays as a side-scroller but looks 3D.
// The grey boxes below are placeholders; this file is where the game's look starts.

const MAX_STEPS_PER_FRAME = 5; // after a long stall, catch up a little instead of freezing
const UNIT = 1 / 100; // sim units -> metres in the 3D scene

/** Sim position -> 3D position on the play plane (z = 0). */
const toX = (x: number) => (x - RULES.width / 2) * UNIT;
const toY = (y: number) => (RULES.floor - y) * UNIT;

export class GameView {
  private readonly input = new InputManager(1);
  private world!: World;
  private recorder!: TapeRecorder;
  private acc = 0;
  private last = performance.now();

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 200);
  private readonly hemi = new THREE.HemisphereLight(0xdde6ff, 0x30343c, 1);
  private readonly sun = new THREE.DirectionalLight(0xffffff, 2);
  private readonly bodies: THREE.Mesh[] = [];
  private readonly sparks: THREE.InstancedMesh;
  private readonly hud = document.createElement('div');

  constructor(private readonly host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.append(this.renderer.domElement);

    this.scene.add(this.hemi);
    this.sun.position.set(-4, 10, 8);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -4 });
    this.scene.add(this.sun);

    // Ground: a deep slab under the play plane, so the side view shows depth.
    const ground = new THREE.Mesh(new THREE.BoxGeometry(RULES.width * UNIT + 4, 1, 6), new THREE.MeshStandardMaterial({ color: 0x3a4150, roughness: 0.9 }));
    ground.position.set(0, -0.5 - 16 * UNIT, -1);
    ground.receiveShadow = true;
    this.scene.add(ground);

    const sparkGeo = new THREE.SphereGeometry(1, 8, 6);
    this.sparks = new THREE.InstancedMesh(sparkGeo, new THREE.MeshBasicMaterial({ color: 0xffb347 }), 512);
    this.sparks.frustumCulled = false;
    this.scene.add(this.sparks);

    this.hud.className = 'hud';
    Object.assign(this.hud.style, { left: '16px', top: '12px' });
    const version = document.createElement('div');
    version.className = 'hud';
    Object.assign(version.style, { left: '12px', bottom: '10px', fontSize: '16px', color: '#7a8496' });
    // The version, always on screen, so the tester can see that the newest build is running.
    version.textContent = `${L('Versjon', 'Version')} ${BUILD}`;
    host.append(this.hud, version);

    this.restart(1);
    // Keys for the starter only: 1/2 players, F8 saves the tape (for tools/determinism/tapes).
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Digit1') this.restart(1);
      if (e.code === 'Digit2') this.restart(2);
      if (e.code === 'F8') { e.preventDefault(); this.saveTape(); }
    });
    window.addEventListener('resize', () => this.resize());
    this.resize();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  private restart(players: 1 | 2): void {
    this.input.players = players;
    const seed = 12345;
    this.world = createWorld(seed, players);
    this.recorder = new TapeRecorder(seed, players);
    this.acc = 0;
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

  private frame(): void {
    const now = performance.now();
    // Fixed step: the simulation always moves in steps of SIM_DT, however fast the screen refreshes.
    this.acc = Math.min(this.acc + (now - this.last) / 1000, SIM_DT * MAX_STEPS_PER_FRAME);
    this.last = now;
    while (this.acc >= SIM_DT) {
      const actions = this.input.poll();
      if (actions.some((a) => a.debug)) toggleTuning();
      const inputs = actions.map(pack);
      this.recorder.push(inputs);
      stepWorld(this.world, inputs);
      this.acc -= SIM_DT;
    }
    this.draw();
  }

  private draw(): void {
    const light = tune('bgLight') / 100;
    const shade = 0.04 + light * 0.25;
    this.scene.background = new THREE.Color().setRGB(shade, shade, shade * 1.08, THREE.SRGBColorSpace);
    this.hemi.intensity = 0.4 + light * 1.6;

    // Side camera: fixed height and distance, field of view from the F2 panel.
    this.camera.fov = tune('camFov');
    this.camera.position.set(0, tune('camHeight') / 10, tune('camDist') / 10);
    this.camera.lookAt(0, 2.4, 0);
    this.camera.updateProjectionMatrix();

    const size = tune('bodySize') * UNIT;
    const colours = [0x6ec6ff, 0xff7a90];
    this.world.players.forEach((p, i) => {
      let m = this.bodies[i];
      if (!m) {
        m = new THREE.Mesh(new THREE.ConeGeometry(0.8, 2.3, 4), new THREE.MeshStandardMaterial({ color: colours[i], roughness: 0.5 }));
        m.castShadow = true;
        this.scene.add(m);
        this.bodies[i] = m;
      }
      m.visible = true;
      m.position.set(toX(p.x), toY(p.y), 0);
      m.scale.setScalar(size);
      // The cone points up (+y); the sim angle is measured with y down, so it is negated here.
      m.rotation.set(0, 0, -p.angle - Math.PI / 2);
    });
    for (let i = this.world.players.length; i < this.bodies.length; i++) this.bodies[i].visible = false;

    const tmp = new THREE.Object3D();
    const n = Math.min(this.world.sparks.length, this.sparks.count);
    for (let i = 0; i < n; i++) {
      const s = this.world.sparks[i];
      tmp.position.set(toX(s.x), toY(s.y), 0);
      tmp.scale.setScalar(((tune('sparkSize') * s.life) / 20) * UNIT);
      tmp.updateMatrix();
      this.sparks.setMatrixAt(i, tmp.matrix);
    }
    this.sparks.count = n;
    this.sparks.instanceMatrix.needsUpdate = true;

    this.renderer.render(this.scene, this.camera);

    this.hud.textContent = [
      L('Grå boks-startmal. Piltaster/WASD eller kontroller, mellomrom/A gir gass.', 'Grey-box starter. Arrows/WASD or gamepad, space/A thrusts.'),
      L(`1 / 2: antall spillere · F2: justering · F8: lagre tape · steg ${this.world.step} · ${stateHash(this.world).slice(0, 8)}`,
        `1 / 2: players · F2: tuning · F8: save tape · step ${this.world.step} · ${stateHash(this.world).slice(0, 8)}`),
    ].join('\n');
  }
}
