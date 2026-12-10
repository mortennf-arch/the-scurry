import * as THREE from 'three';
import { instance } from './models';

// The squirrel figure and its acting (B-021). The skeleton comes from tools/blender/squirrel.py;
// every movement is made here, in code, from what the simulation says the squirrel is doing. So
// the slapstick follows the sim exactly, and nothing is baked. Cutscene clips can later play on
// the same bones. Presentation only: uses its own clock and never writes to the world.

export type Act = 'walk' | 'sneak' | 'climb' | 'air' | 'glide' | 'dig' | 'idle';

export interface Acting {
  act: Act;
  /** Seconds, for breathing, blinking and the tail. */
  time: number;
  /** Distance walked in model heights; drives the step cycle so feet match the ground speed. */
  stride: number;
  /** 0..1: it just saw or learned something. Eyes wide, arms up, tail puffed. */
  startle: number;
  /** -1..1: falling fast (1) or flung upwards (-1). */
  fall: number;
}

/** Model height in metres at squirrel size 100 %. The model itself is about 1 unit tall. */
export const SQUIRREL_SCALE = 0.3;

const Z = new THREE.Vector3(0, 0, 1);
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const q1 = new THREE.Quaternion();
const q2 = new THREE.Quaternion();

interface Joint { bone: THREE.Bone; rest: THREE.Quaternion; restPos: THREE.Vector3; frame: THREE.Quaternion; frameInv: THREE.Quaternion }

export class SquirrelFigure {
  readonly object: THREE.Object3D;
  private readonly j = new Map<string, Joint>();
  private readonly seed: number;
  /** Smoothed values, so a change of act blends instead of snapping. */
  private lean = 0; private head = 0; private armUp = 0; private crouch = 0; private tailLift = 0; private startle = 0;
  private last = -1;

  constructor(id: number) {
    this.object = instance('squirrel');
    this.seed = (id * 2.399) % 6.283;
    this.object.updateMatrixWorld(true);
    const inv = new THREE.Quaternion();
    this.object.getWorldQuaternion(inv).invert();
    this.object.traverse((o) => {
      const b = o as THREE.Bone;
      if (!b.isBone) return;
      // `frame` is the parent's rest orientation in model space: turning a bone "about the model's
      // z axis" means turning it about that axis as its parent sees it.
      const frame = new THREE.Quaternion();
      b.parent!.getWorldQuaternion(frame).premultiply(inv);
      this.j.set(b.name, { bone: b, rest: b.quaternion.clone(), restPos: b.position.clone(), frame, frameInv: frame.clone().invert() });
    });
  }

  /** The bone a piece of gear hangs on: 'socket_head', 'socket_back', 'socket_hand_L' / '_R'. Rucksacks ride on the bone 'back'. */
  socket(name: string): THREE.Object3D { return this.j.get(name)!.bone; }

  /**
   * Fasten a prop to a bone so it follows the body (a rucksack on the spine). The prop is given in
   * the model's own space; call this before the first pose(), while the figure is in its rest pose.
   */
  wear(prop: THREE.Object3D, bone: string): void {
    this.object.add(prop);
    this.object.updateMatrixWorld(true);
    this.j.get(bone)!.bone.attach(prop);
  }

  /** Turn a bone from its rest pose, by angles about the model's own axes (z = towards the camera). */
  private turn(name: string, z: number, x = 0, y = 0): void {
    const k = this.j.get(name);
    if (!k) return;
    q1.setFromAxisAngle(Z, z);
    if (x) q1.multiply(q2.setFromAxisAngle(X, x));
    if (y) q1.multiply(q2.setFromAxisAngle(Y, y));
    // local = (frame^-1 * D * frame) * rest
    k.bone.quaternion.copy(k.frameInv).multiply(q1).multiply(k.frame).multiply(k.rest);
  }

  private size(name: string, x: number, y = x, z = x): void {
    const k = this.j.get(name);
    if (k) k.bone.scale.set(x, y, z);
  }

  pose(a: Acting): void {
    const t = a.time + this.seed;
    const dt = this.last < 0 ? 1 : Math.min(0.1, Math.max(0, a.time - this.last));
    this.last = a.time;
    const ease = (cur: number, to: number, rate = 12) => cur + (to - cur) * Math.min(1, dt * rate);
    const w = a.stride * Math.PI * 2;
    const walking = a.act === 'walk' || a.act === 'sneak';
    const onWall = a.act === 'climb';

    // What the body wants to do in this act.
    let lean = -0.1, head = 0.05, armUp = 0, crouch = 0, tailLift = 0;
    if (a.act === 'sneak') { lean = -0.75; head = 0.6; crouch = 0.5; tailLift = -0.5; }
    if (onWall) { lean = -1.15; head = 0.5; tailLift = -0.9; }
    if (a.act === 'air') { lean = 0.1 + a.fall * 0.15; head = -0.1; armUp = 0.6 + Math.max(0, a.fall) * 0.4; tailLift = 0.35 * a.fall; }
    if (a.act === 'glide') { lean = 0.05; head = -0.25; armUp = 0.85; tailLift = 0.6; } // tail trails behind, clear of the lines
    if (a.act === 'dig') { lean = -0.45; head = 0.25; }
    this.lean = ease(this.lean, lean); this.head = ease(this.head, head); this.armUp = ease(this.armUp, armUp);
    this.crouch = ease(this.crouch, crouch); this.tailLift = ease(this.tailLift, tailLift, 6);
    this.startle = ease(this.startle, a.startle, a.startle > this.startle ? 30 : 6);
    const st = this.startle;

    const step = walking ? Math.sin(w) : onWall ? Math.sin(w) : 0;
    const bob = walking ? Math.abs(Math.cos(w)) * 0.03 : Math.sin(t * 2) * 0.004;
    const flail = a.act === 'air' ? Math.sin(t * 22) * 0.5 * Math.max(0.3, a.fall) : 0;

    // Body: lean from the hips, squash down into a crouch, hop up when startled.
    const root = this.j.get('root')!;
    root.bone.position.copy(root.restPos);
    const hips = this.j.get('hips')!;
    hips.bone.position.copy(hips.restPos);
    hips.bone.position.y += 0; // rest
    this.turn('hips', this.lean * 0.6 + st * 0.1);
    this.turn('spine', this.lean * 0.4 + st * 0.08 + (a.act === 'dig' ? Math.sin(t * 14) * 0.12 : 0));
    this.turn('head', this.head + Math.sin(t * 1.3) * 0.04 - st * 0.12, 0, a.act === 'idle' ? Math.sin(t * 0.7) * 0.4 : 0);
    // What is worn on the back swings a little with each step.
    this.turn('back', walking ? Math.sin(w * 2) * 0.05 : 0);
    this.object.position.y = (bob - this.crouch * 0.08) * SQUIRREL_SCALE;

    // Arms: swing against the legs; up over the head when falling, hanging in the lines, or startled.
    for (const [side, sn] of [[1, 'L'], [-1, 'R']] as const) {
      const up = Math.max(this.armUp, st);
      const dig = a.act === 'dig' ? -0.5 + Math.sin(t * 14) * 0.7 : 0;
      const swing = walking ? -side * step * 0.75 : onWall ? side * step * 0.6 + 0.9 : 0;
      this.turn(`upperarm_${sn}`, swing + up * 2.3 + dig + flail * side, -side * up * 0.5);
      this.turn(`forearm_${sn}`, (walking ? 0.25 : 0) + up * 0.3 + (onWall ? 0.4 : 0));
      // Legs: the thigh swings, the foot stays flat.
      const leg = walking ? side * step * 0.55 : onWall ? -side * step * 0.5 - 0.3 : a.act === 'air' ? 0.35 + flail * side * 0.6 : a.act === 'glide' ? 0.3 + Math.sin(t * 3 + side) * 0.15 : 0;
      this.turn(`thigh_${sn}`, leg + this.crouch * 0.2);
      this.turn(`foot_${sn}`, -leg * 0.6 + (a.act === 'air' || a.act === 'glide' ? -0.5 : 0));
      const thigh = this.j.get(`thigh_${sn}`)!;
      thigh.bone.position.copy(thigh.restPos);
      if (walking) thigh.bone.position.y += Math.max(0, side * Math.cos(w)) * 0.035;

      // Face.
      this.turn(`ear_${sn}`, st * 0.15 + Math.sin(t * 3 + side) * 0.03, side * (a.act === 'sneak' ? 0.7 : -st * 0.2));
      this.size(`ear_${sn}`, 1, 1 + st * 0.2, 1);
      const blink = st < 0.3 && (t % 3.1) < 0.12;
      this.size(`white_${sn}`, st > 0.25 ? 1 : 0.001, st > 0.25 ? 0.8 + st * 0.45 : 0.001, st > 0.25 ? 0.8 + st * 0.45 : 0.001);
      this.size(`eye_${sn}`, blink ? 0.001 : 1 - st * 0.3);
      this.size(`lid_${sn}`, blink ? 1 : 0.001);
      const brow = this.j.get(`brow_${sn}`)!;
      brow.bone.position.copy(brow.restPos);
      brow.bone.position.y += st * 0.03 - (a.act === 'sneak' ? 0.012 : 0);
      this.turn(`brow_${sn}`, 0, side * (st * 0.4 - (a.act === 'sneak' || a.act === 'dig' ? 0.35 : 0)));
    }
    // Mouth: a line that drops open.
    const open = Math.max(st, a.act === 'air' ? Math.max(0, a.fall) * 0.8 : 0);
    this.size('mouth', 1 - open * 0.25, 1 + open * 3.2, 1 - open * 0.2);
    const mouth = this.j.get('mouth')!;
    mouth.bone.position.copy(mouth.restPos);
    mouth.bone.position.y -= open * 0.022;

    // Tail: a wave runs down the chain; it streams up when falling and puffs when startled.
    const rate = walking ? 0 : 2.2;
    for (let i = 1; i <= 7; i++) {
      const wave = (walking ? Math.sin(w * 2 - i * 0.8) : Math.sin(t * rate - i * 0.8)) * (walking ? 0.05 : 0.035) * (0.5 + i * 0.2);
      this.turn(`tail_${i}`, wave + (i === 1 ? this.tailLift * 0.6 : this.tailLift * 0.1) - st * 0.03);
      this.size(`tail_${i}`, i === 1 ? 1 + st * 0.3 : 1);
    }
  }
}
