import * as THREE from 'three';
import type { Food } from '../sim/alley';

const mat = (color: string, roughness = 0.8, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });

const paint = (size: number, draw: (c: CanvasRenderingContext2D) => void) => {
  const el = document.createElement('canvas'); el.width = el.height = size; draw(el.getContext('2d')!);
  const t = new THREE.CanvasTexture(el); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
};
/** Fixed "random", so the meal looks the same every time. */
const dice = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
/** Greasy brown wrapping paper with torn edges. */
const wrapper = (rnd: () => number) => paint(256, (c) => {
  c.beginPath();
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * Math.PI * 2, edge = 112 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), k = Math.min(edge, 138) - rnd() * 9;
    c.lineTo(128 + Math.cos(a) * k, 128 + Math.sin(a) * k);
  }
  c.closePath(); c.clip(); c.fillStyle = '#6d5a40'; c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 24; i++) { c.fillStyle = `rgba(38,26,12,${0.08 + rnd() * 0.2})`; c.beginPath(); c.ellipse(rnd() * 256, rnd() * 256, 6 + rnd() * 32, 5 + rnd() * 22, rnd() * 3, 0, 7); c.fill(); }
  for (let i = 0; i < 46; i++) { c.strokeStyle = rnd() > 0.5 ? 'rgba(170,146,108,.22)' : 'rgba(25,17,8,.28)'; c.lineWidth = 0.6 + rnd(); c.beginPath(); c.moveTo(rnd() * 256, rnd() * 256); c.lineTo(rnd() * 256, rnd() * 256); c.stroke(); }
});
/** Uneven browning, so pieces of meat don't look like plastic. */
const cooked = (base: string, dark: string, rnd: () => number) => {
  const m = mat('#ffffff', 0.62);
  m.map = paint(128, (c) => { c.fillStyle = base; c.fillRect(0, 0, 128, 128); for (let i = 0; i < 70; i++) { c.globalAlpha = 0.1 + rnd() * 0.28; c.fillStyle = rnd() > 0.35 ? dark : '#e0b88c'; c.beginPath(); c.ellipse(rnd() * 128, rnd() * 128, 2 + rnd() * 13, 1 + rnd() * 4, 0.3, 0, 7); c.fill(); } });
  return m;
};

/** A bowl somebody filled for you. */
export class DishView {
  readonly root = new THREE.Group();
  private meat: THREE.Mesh;
  constructor(food: Food) {
    this.root.position.set(food.at.x, food.at.y, food.at.z);
    const glaze = mat('#c9d3cf', 0.25), rim = mat('#33605e', 0.3); glaze.side = THREE.DoubleSide;
    const side = new THREE.Mesh(new THREE.LatheGeometry([[0, 0.004], [0.05, 0.004], [0.075, 0.012], [0.088, 0.036], [0.082, 0.036], [0.068, 0.016], [0, 0.012]].map(([x, y]) => new THREE.Vector2(x, y)), 48), glaze);
    const edge = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.0032, 8, 56), rim); edge.rotation.x = Math.PI / 2; edge.position.y = 0.036;
    const g = new THREE.SphereGeometry(0.07, 40, 20), a = g.attributes.position;
    for (let k = 0; k < a.count; k++) { const s = 1 + 0.07 * Math.sin(a.getX(k) * 230 + a.getY(k) * 110) + 0.06 * Math.sin(a.getZ(k) * 260 + 2); a.setXYZ(k, a.getX(k) * s, Math.max(0, a.getY(k)) * s * 0.42, a.getZ(k) * s); }
    g.computeVertexNormals(); this.meat = new THREE.Mesh(g, cooked('#a06a45', '#5b3317', dice(31))); this.meat.position.y = 0.016;
    for (const o of [side, edge, this.meat]) { o.castShadow = o.receiveShadow = true; this.root.add(o); }
  }
  update(left: number) { this.root.visible = left >= 0; this.meat.visible = left > 0; this.meat.scale.set(0.55 + 0.45 * left, 0.25 + 0.75 * left, 0.55 + 0.45 * left); }
}

/** Scraps spilled from a torn bag. They vanish bite by bite; the bones and the empty tin stay behind. */
export class FoodView {
  readonly root = new THREE.Group();
  private scraps: THREE.Mesh[] = []; private wisps: THREE.Sprite[] = [];

  constructor(food: Food) {
    this.root.position.set(food.at.x, food.at.y, food.at.z);
    const rnd = dice(97);
    const put = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, turn = 0) => {
      const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.y = turn; o.castShadow = o.receiveShadow = true; this.root.add(o); return o;
    };
    // Black plastic pulled out of the bag, and a greasy sheet of paper under the scraps
    const flat = (w: number, d: number, bump: number, m: THREE.Material, x: number, y: number, z: number, turn: number) => {
      const g = new THREE.PlaneGeometry(w, d, 12, 12), a = g.attributes.position;
      for (let i = 0; i < a.count; i++) a.setZ(i, (Math.sin(a.getX(i) * 61 + a.getY(i) * 23) * Math.sin(a.getY(i) * 47) + 1) * bump);
      g.computeVertexNormals(); g.rotateX(-Math.PI / 2); return put(g, m, x, y, z, turn);
    };
    const plastic = mat('#15161a', 0.35); plastic.side = THREE.DoubleSide;
    const paper = mat('#ffffff', 0.6); paper.map = wrapper(rnd); paper.alphaTest = 0.5; paper.side = THREE.DoubleSide;
    flat(0.26, 0.24, 0.014, plastic, -0.17, 0.004, -0.02, 0.5);
    flat(0.24, 0.2, 0.003, paper, 0.01, 0.005, 0, 0.3);

    // Fish bones
    const bone = mat('#a3967c', 0.65), at = new THREE.Group(); at.position.set(0.05, 0.018, 0.075); at.rotation.y = 0.5; this.root.add(at);
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0016, 0.13, 6), bone); spine.rotation.z = Math.PI / 2; at.add(spine);
    for (let i = 0; i < 8; i++) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.0009, 0.0009, 0.042 - i * 0.003, 4), bone); r.position.x = -0.042 + i * 0.012; r.rotation.x = Math.PI / 2; at.add(r); }
    const skin = mat('#6f6c62', 0.32, 0.3); skin.side = THREE.DoubleSide;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.017, 20, 14), skin); head.scale.set(1.35, 0.55, 0.85); head.position.x = -0.068; at.add(head);
    const white = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 12, 8), mat('#b9b6a4', 0.3)); white.position.set(-0.074, 0.0075, 0.004); at.add(white);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0024, 10, 8), mat('#08090a', 0.15)); pupil.position.set(-0.0745, 0.0106, 0.0042); at.add(pupil);
    const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.quadraticCurveTo(0.014, 0.006, 0.032, 0.02); fin.quadraticCurveTo(0.021, 0, 0.032, -0.02); fin.quadraticCurveTo(0.014, -0.006, 0, 0);
    const tail = new THREE.Mesh(new THREE.ShapeGeometry(fin, 10), skin); tail.rotation.x = -Math.PI / 2; tail.position.x = 0.06; at.add(tail);

    // An open tin
    const tin = mat('#a9adb0', 0.35, 0.85); tin.side = THREE.DoubleSide;
    put(new THREE.CylinderGeometry(0.037, 0.037, 0.028, 56, 1, true), tin, 0.09, 0.02, -0.055);
    put(new THREE.CylinderGeometry(0.036, 0.036, 0.002, 56), tin, 0.09, 0.008, -0.055);
    for (const y of [0.007, 0.034]) put(new THREE.TorusGeometry(0.037, 0.0013, 6, 56), tin, 0.09, y, -0.055).rotation.x = Math.PI / 2;
    const lid = put(new THREE.CylinderGeometry(0.036, 0.036, 0.001, 56), tin, 0.13, 0.05, -0.055); lid.rotation.z = -1.1;

    // What can be eaten: tuna in the tin, then chicken and fish on the paper
    this.scraps.push(put(new THREE.CylinderGeometry(0.034, 0.034, 0.012, 56), cooked('#94664d', '#5e3a29', rnd), 0.09, 0.018, -0.055));
    const meats = [cooked('#a5794c', '#5b3317', rnd), cooked('#8a5230', '#43200d', rnd), cooked('#b39570', '#7a5733', rnd)];
    for (let i = 0; i < 11; i++) {
      const g = new THREE.SphereGeometry(0.014 + (i % 4) * 0.003, 18, 14), a = g.attributes.position;
      for (let k = 0; k < a.count; k++) { const s = 1 + 0.16 * Math.sin(a.getX(k) * 210 + a.getY(k) * 130 + i) + 0.09 * Math.sin(a.getZ(k) * 420 + a.getY(k) * 300 + i * 2); a.setXYZ(k, a.getX(k) * s, a.getY(k) * s * 0.65, a.getZ(k) * s); }
      g.computeVertexNormals();
      const turn = i * 2.4, r = 0.018 + i * 0.0062;
      this.scraps.push(put(g, meats[i % 3], Math.cos(turn) * r - 0.01, 0.013, Math.sin(turn) * r, turn));
    }

    // Scent: faint warm wisps, so a hungry kitten can find it without a marker
    const el = document.createElement('canvas'); el.width = el.height = 64;
    const c = el.getContext('2d')!, g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,214,160,.8)'); g.addColorStop(1, 'rgba(255,214,160,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64);
    const map = new THREE.CanvasTexture(el); map.colorSpace = THREE.SRGBColorSpace;
    for (let i = 0; i < 7; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, opacity: 0 }));
      this.wisps.push(s); this.root.add(s);
    }
  }

  /** `left` below zero means nobody has put it down yet. */
  update(left: number, time: number) {
    this.root.visible = left >= 0;
    const n = Math.ceil(left * this.scraps.length);
    this.scraps.forEach((s, i) => { s.visible = i < n; });
    this.wisps.forEach((s, i) => {
      const k = (time * 0.16 + i / this.wisps.length) % 1;
      s.visible = left > 0;
      s.position.set(Math.sin(k * 7 + i * 0.4) * 0.05 * (1 + k), 0.06 + k * 0.75, Math.cos(k * 5 + i * 0.4) * 0.05 * (1 + k));
      s.scale.set(0.07 + k * 0.1, 0.13 + k * 0.16, 1);
      s.material.opacity = Math.sin(k * Math.PI) * 0.16;
    });
  }
}
