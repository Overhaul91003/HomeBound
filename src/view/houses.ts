import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Level } from '../sim/alley';
import { paving, type StreetKit } from './street';

const glow = (color: string, k = 1, fog = true) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), fog });

type Add = (m: THREE.Material, g: THREE.BufferGeometry, x?: number, y?: number, z?: number, cast?: boolean) => void;
/** Hedges: solid leaf with a ragged edge, and stems you can weave between. */
export function hedges({ scene, rnd }: Pick<StreetKit, 'scene' | 'rnd'>, level: Level, add: Add) {
  const box = (m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, cast = false) => add(m, new THREE.BoxGeometry(w, h, d), x, y, z, cast);
  const flat = (color: string, roughness = 0.9) => new THREE.MeshStandardMaterial({ color, roughness });
  const deep = flat('#28361c', 1), stem = flat('#30261c', 1), leaves: THREE.Matrix4[] = [], q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3();
  for (const b of level.boxes) if (b.kind === 'hedge') {
    const w = b.max.x - b.min.x, h = b.max.y - b.min.y, d = b.max.z - b.min.z, x = (b.min.x + b.max.x) / 2, y = (b.min.y + b.max.y) / 2, z = (b.min.z + b.max.z) / 2;
    box(deep, w - 0.08, h - 0.05, d - 0.08, x, y + 0.01, z, true);
    for (let k = b.min.z + 0.25; k < b.max.z; k += 0.55) for (const s of [-0.18, 0.18]) add(stem, new THREE.CylinderGeometry(0.008, 0.014, 0.26, 6), x + s * w + (rnd() - 0.5) * 0.1, 0.12, k + rnd() * 0.2);
    const n = Math.round(2 * (w * d + (w + d) * h) * 210);
    for (let i = 0; i < n; i++) {
      const at = new THREE.Vector3((rnd() - 0.5) * w, (rnd() - 0.5) * h, (rnd() - 0.5) * d), face = rnd() * (w * d * 1.4 + 2 * (w + d) * h);
      if (face < w * d) at.y = h / 2; else if (face < w * d * 1.4) at.y = -h / 2; else if (face < w * d * 1.4 + 2 * d * h) at.x = ((rnd() < 0.5 ? -1 : 1) * w) / 2; else at.z = ((rnd() < 0.5 ? -1 : 1) * d) / 2;
      q.setFromEuler(e.set(rnd() * 6, rnd() * 6, rnd() * 6)); const s = 0.75 + rnd() * 0.7;
      leaves.push(new THREE.Matrix4().compose(at.add(new THREE.Vector3(x, y, z)), q, one.set(s, s, s)));
    }
  }
  const leafShape = new THREE.PlaneGeometry(0.045, 0.075, 1, 2), lp = leafShape.attributes.position;
  for (let i = 0; i < lp.count; i++) { if (Math.abs(lp.getY(i)) > 0.01) lp.setX(i, lp.getX(i) * 0.25); else lp.setZ(i, 0.008); }
  leafShape.computeVertexNormals();
  const foliage = new THREE.InstancedMesh(leafShape, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.75, side: THREE.DoubleSide }), leaves.length), tone = new THREE.Color();
  leaves.forEach((m, i) => { foliage.setMatrixAt(i, m); foliage.setColorAt(i, tone.setHSL(0.24 + rnd() * 0.05, 0.28 + rnd() * 0.12, 0.07 + rnd() * 0.08)); });
  foliage.receiveShadow = true; scene.add(foliage);
}

/** The street of houses: lawns, hedges, front doors, and one lit window beyond the last fence. */
export function dressHouses(kit: StreetKit, level: Level) {
  const { scene, rnd, slab, paint, concrete, asphalt, iron } = kit, yard = level.dogs[0].yard!;
  const batches = new Map<THREE.Material, { g: THREE.BufferGeometry[]; cast: boolean }>();
  const add = (m: THREE.Material, g: THREE.BufferGeometry, x = 0, y = 0, z = 0, cast = false) => {
    const b = batches.get(m) ?? { g: [], cast }; b.g.push(g.translate(x, y, z)); b.cast ||= cast; batches.set(m, b);
  };
  const box = (m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, cast = false) => add(m, new THREE.BoxGeometry(w, h, d), x, y, z, cast);
  const flat = (color: string, roughness = 0.9) => new THREE.MeshStandardMaterial({ color, roughness });

  // --- Ground: road, pavements, lawns and drives ---
  const speckle = (base: string, marks: [string, number][]) => { const t = paint(256, 256, (c) => { c.fillStyle = base; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 5200; i++) { const [m, a] = marks[Math.floor(rnd() * marks.length)]; c.globalAlpha = rnd() * a; c.fillStyle = m; c.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 2, 1 + rnd() * 5); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const lawn = new THREE.MeshStandardMaterial({ map: speckle('#2c3821', [['#51643a', 0.6], ['#141b0e', 0.7], ['#5d5a34', 0.3]]), roughness: 1 });
  const dirt = new THREE.MeshStandardMaterial({ map: speckle('#4a3f32', [['#6d5f4b', 0.6], ['#231c15', 0.7], ['#36402a', 0.5]]), roughness: 1 });
  const pavement = paving(kit), long = 46, mid = -19;
  add(asphalt, slab(6, 0.1, long, 0.42), 0, -0.05, mid);
  for (const s of [-1, 1]) {
    add(pavement, slab(2.2, 0.1, long, 0.55), s * 4.1, -0.05, mid);
    add(s < 0 ? lawn : dirt, slab(6.8, 0.1, s < 0 ? long : yard.maxZ - yard.minZ, 0.5), s * 8.6, -0.05, s < 0 ? mid : (yard.minZ + yard.maxZ) / 2);
  }
  for (const [z0, z1] of [[-27, -42], [4, -14]]) add(lawn, slab(6.8, 0.1, z0 - z1, 0.5), 8.6, -0.05, (z0 + z1) / 2);
  const kerb = flat('#55555a', 0.85), white = flat('#96958d', 0.85), stone = flat('#6b655b', 0.95);
  for (const x of [-3.06, 3.06]) for (let z = 3; z > -42; z -= 1.02) box(kerb, 0.15, 0.03, 1, x, 0.012, z);
  for (const z of [-13, -24.2]) add(pavement, slab(6.7, 0.02, 2.2, 0.55), -8.6, 0.002, z);
  add(pavement, slab(4.2, 0.02, 2.8, 0.55), 7.3, 0.002, -17);
  // The line the dog won't cross: a row of edging stones along the front of its yard
  for (let z = yard.maxZ; z > yard.minZ; z -= 0.33) box(stone, 0.1, 0.022 + rnd() * 0.01, 0.29, 5.24 + rnd() * 0.015, 0.012, z - 0.16);

  // --- The fallen stretch of fence, and what a dog does to a yard ---
  const old = flat('#6a563f', 1);
  for (let i = 0; i < 15; i++) { const g = new THREE.BoxGeometry(0.95, 0.016, 0.12).rotateY((rnd() - 0.5) * 0.35); add(old, g, 5.85 + rnd() * 0.12, 0.012 + rnd() * 0.012, -21.45 - i * 0.26, true); }
  add(dirt, new THREE.CylinderGeometry(0.34, 0.55, 0.05, 18), 7.4, 0.01, -18.9);
  const bowl = flat('#7a2d28', 0.4); add(bowl, new THREE.CylinderGeometry(0.13, 0.16, 0.07, 28), 10.6, 0.035, -15.2, true); add(flat('#0c0e11', 0.1), new THREE.CylinderGeometry(0.115, 0.115, 0.004, 28), 10.6, 0.072, -15.2);
  // Kennel roof and doorway
  for (const s of [-1, 1]) add(old, new THREE.BoxGeometry(0.86, 0.03, 1.46).rotateZ(-s * 0.55), 6.9 + s * 0.35, 1.04, -20.25, true);
  add(old, new THREE.CylinderGeometry(0.001, 0.62, 0.38, 3, 1).scale(1, 1, 0.03), 6.9, 1.02, -20.87);
  box(flat('#050506'), 0.012, 0.52, 0.46, 7.506, 0.27, -20.25); add(flat('#050506'), new THREE.CircleGeometry(0.23, 20, 0, Math.PI).rotateY(Math.PI / 2), 7.513, 0.53, -20.25);
  // A post and its worn chain, long since broken
  add(iron, new THREE.CylinderGeometry(0.03, 0.03, 0.5, 10), 9.9, 0.25, -18.4, true);
  for (let i = 0; i < 24; i++) add(iron, new THREE.TorusGeometry(0.018, 0.0045, 6, 10).rotateX(i % 2 ? Math.PI / 2 : 0.5), 9.86 - i * 0.03, 0.012, -18.4 + Math.sin(i * 0.45) * 0.12);

  hedges(kit, level, add);
  const q = new THREE.Quaternion(), e = new THREE.Euler();

  // --- Grass blades on the lawns ---
  const blade = new THREE.ConeGeometry(0.004, 1, 3).translate(0, 0.5, 0), tufts = 5200;
  const grass = new THREE.InstancedMesh(blade, new THREE.MeshStandardMaterial({ color: '#4c5f35', roughness: 1 }), tufts), m = new THREE.Matrix4();
  for (let i = 0; i < tufts; i++) {
    const left = rnd() < 0.55, x = left ? -6.1 - rnd() * 5.8 : 5.4 + rnd() * 6.5; let z = -rnd() * 36;
    if (!left && z < yard.maxZ && z > yard.minZ) z = rnd() < 0.5 ? -rnd() * 13 : -27.4 - rnd() * 8.4;
    if (left && Math.min(Math.abs(z + 13), Math.abs(z + 24.2)) < 1.15) z -= 2.6;
    q.setFromEuler(e.set((rnd() - 0.5) * 0.8, rnd() * 6, (rnd() - 0.5) * 0.8)); grass.setMatrixAt(i, m.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(1, 0.03 + rnd() * 0.075, 1)));
  }
  grass.receiveShadow = true; scene.add(grass);

  // --- House fronts: doors, steps, windows, a few with someone home ---
  const warm = glow('#ffb868', 1.25), low = glow('#8a5d2e'), dark = new THREE.MeshStandardMaterial({ color: '#10141b', roughness: 0.1, metalness: 0.1, envMapIntensity: 2 });
  const doors = ['#4b2422', '#24393d', '#3b3a2a', '#2b2c3b'].map((c) => flat(c, 0.6)), brass = new THREE.MeshStandardMaterial({ color: '#a5874b', roughness: 0.35, metalness: 0.9 });
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const x = s * 11.985, z = -4 - i * 9.4 + (s > 0 ? 1.6 : 0), inYard = s > 0 && z < yard.maxZ && z > yard.minZ;
    const window = (dz: number, y: number, w: number, h: number) => {
      const roll = rnd(); box(roll > 0.72 ? warm : roll > 0.55 ? low : dark, 0.02, h, w, x, y, z + dz); box(white, 0.12, 0.08, w + 0.2, x - s * 0.05, y - h / 2 - 0.04, z + dz);
      for (const k of [-0.5, 0, 0.5]) box(white, 0.05, h + 0.06, 0.05, x - s * 0.01, y, z + dz + k * w); for (const k of [-0.5, 0.12, 0.5]) box(white, 0.05, 0.05, w, x - s * 0.01, y + k * h, z + dz);
    };
    window(2.3, 1.95, 1.7, 1.25); window(2.3, 4.5, 1.3, 1.2); window(-1.4, 4.5, 1.3, 1.2);
    box(doors[(i + (s > 0 ? 2 : 0)) % 4], 0.05, 2.05, 0.92, x, 1.17, z - 1.4); box(white, 0.09, 0.09, 1.12, x, 2.25, z - 1.4); for (const k of [-0.51, 0.51]) box(white, 0.09, 2.1, 0.09, x, 1.17, z - 1.4 + k);
    if (!inYard) box(concrete, 0.7, 0.14, 1.3, x - s * 0.34, 0.07, z - 1.4, true);
    add(brass, new THREE.SphereGeometry(0.035, 12, 8), x - s * 0.05, 1.15, z - 1.05);
    add(iron, new THREE.CylinderGeometry(0.045, 0.045, 6, 10), x - s * 0.03, 3, z + 4.2);
  }
  box(white, 24, 0.12, 0.35, 0, 2.23, 1.15);
  for (const b of level.boxes) if (b.kind === 'wall' && (b.max.y === 1.15 || b.max.y === 0.8)) { const w = b.max.x - b.min.x, d = b.max.z - b.min.z; add(concrete, slab(w + 0.05, 0.03, d + 0.05, 0.8), (b.min.x + b.max.x) / 2, b.max.y - 0.013, (b.min.z + b.max.z) / 2, true); }

  // --- Trees, and street lamps with their pools of light ---
  const bark = flat('#2b241e', 1), leaf = new THREE.MeshStandardMaterial({ color: '#25331f', roughness: 1, flatShading: true });
  for (const [x, z] of [[-9.5, -8.5], [-9, -20.5], [-9.6, -33], [8.6, -8], [9.4, -33]]) {
    add(bark, new THREE.CylinderGeometry(0.09, 0.16, 3, 9), x, 1.5, z, true);
    for (let k = 0; k < 8; k++) add(leaf, new THREE.IcosahedronGeometry(0.65 + rnd() * 0.5, 1), x + (rnd() - 0.5) * 1.7, 3.1 + rnd() * 1.4, z + (rnd() - 0.5) * 1.7, true);
  }
  const bulb = glow('#ffd79c', 2.4), pool = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: paint(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,190,110,.34)'); g.addColorStop(1, 'rgba(255,190,110,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }) });
  for (const [x, z] of [[-3.35, -9], [3.35, -16.8], [-3.35, -26], [3.35, -34]]) {
    const s = x < 0 ? 1 : -1; add(iron, new THREE.CylinderGeometry(0.045, 0.07, 4.8, 10), x, 2.4, z, true); box(iron, 0.9, 0.05, 0.05, x + s * 0.45, 4.75, z);
    box(bulb, 0.4, 0.06, 0.2, x + s * 0.9, 4.7, z); add(pool, new THREE.PlaneGeometry(8, 8).rotateX(-Math.PI / 2), x + s * 0.6, 0.02, z);
    const l = new THREE.PointLight('#ffbd78', 17, 12, 1.6); l.position.set(x + s * 0.9, 4.4, z); scene.add(l);
  }

  // --- Beyond the last fence: dark roofs, and one window with the light on ---
  const far = (c: string) => glow(c, 1, false), night = far('#10151d'), roofs = far('#0c1017');
  for (const [x, w, h] of [[-13, 8, 5], [-3.4, 6, 5.6], [5.5, 7, 4.8], [15, 8, 5.4]]) { box(night, w, h, 3, x, h / 2, -52); const g = new THREE.CylinderGeometry(0.1, w * 0.74, 2.4, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.6); add(roofs, g, x, h + 1.2, -52); }
  add(glow('#ffc271', 1.8, false), new THREE.PlaneGeometry(1, 1.25), -2.6, 4, -50.4); box(night, 1, 0.06, 0.02, -2.6, 4, -50.38); box(night, 0.06, 1.25, 0.02, -2.6, 4, -50.38);

  for (const [mat, { g, cast }] of batches) {
    const o = new THREE.Mesh(mergeGeometries(g.map((x) => (x.index ? x.toNonIndexed() : x)))!, mat);
    o.castShadow = cast; o.receiveShadow = true; if (mat === pool) o.renderOrder = 1; scene.add(o);
  }
}
