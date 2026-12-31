import * as THREE from 'three';
import type { Captive, CaptivePlan } from '../sim/captive';

/** The other kitten: small, grey and white, built from a few faceted shapes to sit beside the dogs. */
export class FriendView {
  readonly root = new THREE.Group();
  private body = new THREE.Group(); private head = new THREE.Group(); private legs: THREE.Mesh[] = []; private tail: THREE.Group; private lids: THREE.Mesh[] = [];
  constructor() {
    const mat = (color: string, roughness = 1) => new THREE.MeshStandardMaterial({ color, roughness, flatShading: true });
    const grey = mat('#6f7178'), dark = mat('#43454c'), white = mat('#e4e0d8'), pink = mat('#b9787a'), eye = new THREE.MeshStandardMaterial({ color: '#d9c25a', roughness: 0.15, emissive: '#8f7f2c', emissiveIntensity: 0.55 }), pupil = new THREE.MeshStandardMaterial({ color: '#08080a', roughness: 0.1 });
    const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, into: THREE.Object3D) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; into.add(o); return o; };
    const ball = (r: number, sx = 1, sy = 1, sz = 1, detail = 2) => new THREE.IcosahedronGeometry(r, detail).scale(sx, sy, sz);
    // Faces -Z, like everything else
    add(ball(0.06, 0.92, 0.95, 1.65), grey, 0, 0.125, 0.01, this.body); add(ball(0.05, 0.86, 0.9, 1.05), white, 0, 0.115, -0.055, this.body);
    for (const z of [-0.03, 0.01, 0.05]) add(new THREE.TorusGeometry(0.0535 - Math.abs(z - 0.01) * 0.12, 0.004, 4, 14, Math.PI), dark, 0, 0.127, z, this.body);
    for (const x of [-1, 1]) for (const z of [-0.055, 0.075]) { const g = new THREE.CylinderGeometry(0.014, 0.011, 0.09, 7).translate(0, -0.045, 0), l = add(g, grey, x * 0.03, 0.092, z, this.body); add(ball(0.015, 1, 0.62, 1.3, 1), white, 0, -0.084, -0.004, l); this.legs.push(l); }
    this.head.position.set(0, 0.178, -0.088); this.body.add(this.head);
    add(ball(0.049, 1.06, 0.92, 0.96), grey, 0, 0, 0, this.head); add(ball(0.024, 1.15, 0.8, 0.9, 1), white, 0, -0.014, -0.036, this.head); add(ball(0.0055, 1.2, 0.8, 0.8, 1), pink, 0, -0.005, -0.058, this.head);
    for (const x of [-1, 1]) {
      const ear = add(new THREE.ConeGeometry(0.019, 0.042, 4), grey, x * 0.029, 0.045, 0.004, this.head); ear.rotation.set(-0.12, 0.6, -x * 0.28); add(new THREE.ConeGeometry(0.011, 0.028, 4), pink, 0, -0.003, -0.006, ear);
      add(ball(0.0118, 1, 1, 0.6), eye, x * 0.02, 0.008, -0.041, this.head); add(ball(0.0072, 0.8, 1.1, 0.5), pupil, x * 0.0205, 0.008, -0.0465, this.head); this.lids.push(add(ball(0.0128, 1.05, 1.05, 0.68), grey, x * 0.02, 0.0085, -0.0415, this.head));
    }
    this.tail = new THREE.Group(); this.tail.position.set(0, 0.14, 0.1); this.body.add(this.tail);
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(), new THREE.Vector3(0, 0.005, 0.07), new THREE.Vector3(0, 0.08, 0.1)); add(new THREE.TubeGeometry(curve, 8, 0.009, 6), grey, 0, 0, 0, this.tail); add(ball(0.0105, 1, 1.5, 1, 1), dark, 0, 0.08, 0.1, this.tail);
    this.root.add(this.body);
  }
  /** `asleep` curls it up, 0 to 1. */
  pose(x: number, y: number, z: number, yaw: number, speed: number, time: number, low = 0, asleep = 0) {
    this.root.position.set(x, y, z); this.root.rotation.y = yaw;
    const run = Math.min(1, speed / 2), beat = time * 17;
    this.body.position.y = Math.abs(Math.sin(beat)) * 0.022 * run - low * 0.045 - asleep * 0.065; this.body.rotation.set(Math.sin(beat) * 0.12 * run, asleep * 0.7, 0); this.body.scale.y = 1 + Math.sin(time * (asleep ? 1.5 : 3.4)) * 0.018;
    this.legs.forEach((l, i) => { l.rotation.x = Math.sin(beat + (i % 2 ? Math.PI : 0) + (i > 1 ? 0.5 : 0)) * 0.95 * run + (low + asleep) * (i % 2 ? 1.2 : -1.25); });
    this.head.rotation.set(asleep * -0.55, asleep * -0.9 + Math.sin(time * 0.7) * 0.16 * (1 - run) * (1 - asleep), asleep * 0.25); this.head.position.y = 0.178 - asleep * 0.045;
    this.tail.rotation.set(-0.5 * run, Math.sin(time * 1.3) * 0.25 + asleep * 1.9, 0);
    // Now and then it blinks
    const shut = asleep > 0.5 || time % 4.1 < 0.12; for (const l of this.lids) l.visible = shut;
  }
}

/** The crate it's shut in: open slats, so you can see somebody is there, and a front that slides aside. */
export class CrateView {
  readonly root = new THREE.Group();
  private front = new THREE.Group(); private kitten = new FriendView();
  constructor(private plan: CaptivePlan) {
    const { min, max } = plan.crate, w = max.x - min.x, h = max.y, d = max.z - min.z, wood = new THREE.MeshStandardMaterial({ color: '#8a6a45', roughness: 0.95 }), old = new THREE.MeshStandardMaterial({ color: '#6b5135', roughness: 1 });
    const box = (m: THREE.Material, sx: number, sy: number, sz: number, x: number, y: number, z: number, into: THREE.Object3D) => { const o = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; into.add(o); };
    const cage = new THREE.Group(); cage.position.set((min.x + max.x) / 2, 0, (min.z + max.z) / 2);
    box(old, w, 0.02, d, 0, 0.01, 0, cage); for (let i = 0; i < 5; i++) box(i % 2 ? old : wood, w, 0.018, d / 5 - 0.025, 0, h - 0.01, -d / 2 + (i + 0.5) * (d / 5), cage);
    for (const x of [-1, 1]) for (const z of [-1, 1]) box(wood, 0.035, h, 0.035, x * (w / 2 - 0.018), h / 2, z * (d / 2 - 0.018), cage);
    for (const y of [0.07, 0.19, 0.31]) { for (const z of [-1, 1]) box(wood, w, 0.055, 0.014, 0, y, z * (d / 2 - 0.006), cage); box(wood, 0.014, 0.055, d, -w / 2 + 0.006, y, 0, cage); }
    // The gap in the front is at eye level, for both of you
    for (const y of [0.055, 0.265, 0.345]) box(wood, 0.014, 0.05, d - 0.02, 0, y, 0, this.front);
    for (const z of [-1, 1]) box(old, 0.02, 0.36, 0.04, 0.012, 0.19, z * (d / 2 - 0.06), this.front);
    this.front.position.set(w / 2, 0, 0); cage.add(this.front); this.root.add(cage, this.kitten.root);
  }
  update(c: Captive | null, time: number) {
    if (!c) return;
    const open = c.pull, d = this.plan.crate.max.z - this.plan.crate.min.z;
    this.front.position.z = -open * d * 0.86; this.front.rotation.x = Math.sin(time * 40) * 0.012 * (open > 0 && open < 1 ? 1 : 0);
    this.kitten.root.visible = c.state !== 'gone';
    this.kitten.pose(c.pos.x, 0.02, c.pos.z, c.yaw, c.speed, time, c.state === 'trapped' ? 0.75 - open * 0.75 : 0);
  }
}
