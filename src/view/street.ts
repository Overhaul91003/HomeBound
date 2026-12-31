import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Level, Ramp } from '../sim/alley';
import type { Light } from '../sim/traffic';

export interface StreetKit {
  scene: THREE.Scene; rnd: () => number;
  slab: (w: number, h: number, d: number, perMetre: number, shift?: number) => THREE.BufferGeometry;
  paint: (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => THREE.CanvasTexture;
  concrete: THREE.Material; asphalt: THREE.Material; iron: THREE.MeshStandardMaterial;
}
const basic = (color: string, k = 1, fog = true) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), fog });

/** Paving slabs, worn and damp: one tile of the picture is 1.8 m across. */
export function paving({ paint, rnd }: Pick<StreetKit, 'paint' | 'rnd'>) {
  const slabs = (seed: string, seam: string, bump: boolean) => paint(512, 512, (c) => {
    c.fillStyle = seam; c.fillRect(0, 0, 512, 512);
    for (let r = 0; r < 3; r++) for (let q = -1; q < 3; q++) { const x = q * 171 + (r % 2) * 85, l = 38 + rnd() * 9; c.fillStyle = bump ? seed : `hsl(222,5%,${l}%)`; c.fillRect(x + 2.5, r * 171 + 2.5, 166, 166); if (q === -1 && !bump) { c.fillRect(x + 512 + 2.5, r * 171 + 2.5, 166, 166); } }
    for (let i = 0; i < 5200; i++) { const k = rnd(); c.fillStyle = k > 0.5 ? `rgba(255,250,240,${rnd() * 0.07})` : `rgba(0,0,0,${rnd() * 0.13})`; c.fillRect(rnd() * 512, rnd() * 512, 1 + rnd() * 3, 1 + rnd() * 3); }
    if (!bump) for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(12,12,16,${0.05 + rnd() * 0.12})`; c.beginPath(); c.ellipse(60 + rnd() * 390, 60 + rnd() * 390, 6 + rnd() * 46, 4 + rnd() * 30, rnd() * 3, 0, 7); c.fill(); }
  });
  const map = slabs('', '#1c1c1f', false), bumpMap = slabs('#c8c8c8', '#202020', true); bumpMap.colorSpace = THREE.NoColorSpace;
  for (const t of [map, bumpMap]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
  return new THREE.MeshStandardMaterial({ map, bumpMap, bumpScale: 1.5, roughness: 0.62, color: '#8d8d92' });
}
/** The road and everything along it. Returns what has to change as the lights do. */
export function dressStreet(kit: StreetKit, level: Level): (light: Light, time: number) => void {
  const { scene, rnd, slab, paint, concrete, asphalt, iron } = kit, { crossing } = level.road!;
  // Hundreds of small fixed pieces, joined into one mesh for each material
  const batches = new Map<THREE.Material, { g: THREE.BufferGeometry[]; cast: boolean }>();
  const add = (m: THREE.Material, g: THREE.BufferGeometry, x = 0, y = 0, z = 0, cast = false) => {
    const b = batches.get(m) ?? { g: [], cast }; b.g.push(g.translate(x, y, z)); b.cast ||= cast; batches.set(m, b);
  };
  const box = (m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, cast = false) => add(m, new THREE.BoxGeometry(w, h, d), x, y, z, cast);

  // --- Ground ---
  const pavement = paving(kit);
  add(asphalt, slab(124, 0.1, 14, 0.42), 0, -0.05, -11.9);
  add(pavement, slab(124, 0.1, 6.2, 0.55), 0, -0.05, -1.8); add(pavement, slab(124, 0.1, 11.6, 0.55), 0, -0.05, -24.7);
  add(pavement, slab(124, 0.02, 1.6, 0.55), 0, 0.008, -11.9);
  const kerb = new THREE.MeshStandardMaterial({ color: '#55555a', roughness: 0.85 }), white = new THREE.MeshStandardMaterial({ color: '#96958d', roughness: 0.85 });
  for (const z of [-4.9, -11.1, -12.7, -18.9]) for (let x = -61; x < 61; x += 1.02) box(kerb, 1, 0.03, 0.15, x, 0.012, z);
  const line = (w: number, d: number, x: number, z: number) => add(white, new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), x, 0.006, z);
  for (const z of [-8.05, -15.75]) for (let x = -58; x < 60; x += 5) if (x < crossing.x0 - 3.5 || x > crossing.x1 + 3.5) line(2.2, 0.13, x, z);
  for (let z = -5.4; z > -18.8; z -= 1) if (z > -10.9 || z < -12.9) line(crossing.x1 - crossing.x0, 0.52, (crossing.x0 + crossing.x1) / 2, z);
  line(0.3, 6, crossing.x0 - 1, -8); line(0.3, 6, crossing.x1 + 1, -15.8);

  // --- Shops behind the kitten: lit windows with shapes in them, no readable signs ---
  const windows = [0, 1, 2].map((k) => paint(256, 192, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 192); g.addColorStop(0, ['#ffdc9e', '#cfe3ee', '#f5b98a'][k]); g.addColorStop(1, ['#a8662c', '#5d7f92', '#7c3a30'][k]); c.fillStyle = g; c.fillRect(0, 0, 256, 192);
    for (const y of [70, 118, 166]) { c.fillStyle = 'rgba(30,18,10,.75)'; c.fillRect(8, y, 240, 4); for (let x = 12; x < 240;) { const w = 7 + rnd() * 20, h = 10 + rnd() * 27; c.fillStyle = `hsla(${rnd() * 360},22%,${14 + rnd() * 26}%,.85)`; c.fillRect(x, y - h, w, h); x += w + 2 + rnd() * 12; } }
  }));
  const lit = windows.map((map) => new THREE.MeshBasicMaterial({ map })), dark = new THREE.MeshStandardMaterial({ color: '#10141b', roughness: 0.1, metalness: 0.1, envMapIntensity: 2 });
  const warm = basic('#ffb868', 1.4), canvas = ['#5d2f2b', '#2f4a44', '#4b4538'].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, side: THREE.DoubleSide }));
  for (let i = -10; i <= 10; i++) {
    const x = i * 5.6, open = i !== 0 && rnd() > 0.25;
    if (i === 0) { box(iron, 1.5, 2.3, 0.05, x, 1.15, 0.97); } // the den's doorway
    else {
      add(open ? lit[Math.abs(i) % 3] : dark, new THREE.PlaneGeometry(3.1, 1.75).rotateY(Math.PI), x - 0.5, 1.45, 0.975);
      for (const [w, h, dx, y] of [[3.3, 0.09, -0.5, 0.55], [3.3, 0.09, -0.5, 2.35], [0.08, 1.8, -2.08, 1.45], [0.08, 1.8, 1.08, 1.45], [0.05, 1.8, -0.5, 1.45]]) box(iron, w, h, 0.07, x + dx, y, 0.95);
      box(iron, 0.95, 2.15, 0.05, x + 1.8, 1.08, 0.96); add(open ? warm : dark, new THREE.PlaneGeometry(0.6, 0.8).rotateY(Math.PI), x + 1.8, 1.55, 0.93);
      add(canvas[Math.abs(i) % 3], new THREE.PlaneGeometry(3.7, 1.15).rotateX(Math.PI / 2 + 0.42), x - 0.4, 2.62, 0.46, true);
    }
    for (const y of [4.1, 5.9]) for (const dx of [-1.3, 1.3]) { box(rnd() > 0.72 ? warm : dark, 0.95, 1.2, 0.02, x + dx, y, 0.985); box(concrete, 1.15, 0.09, 0.12, x + dx, y - 0.65, 0.95); box(iron, 0.04, 1.2, 0.03, x + dx, y, 0.97); }
  }
  // --- Houses beyond the garden fence ---
  for (let i = -8; i <= 8; i++) {
    const x = i * 7;
    for (const [dx, y] of [[-2, 1.6], [-2, 4.2], [1.9, 4.2]]) { box(rnd() > 0.55 ? warm : dark, 1.2, 1.3, 0.03, x + dx, y, -29.98); box(white, 1.4, 0.1, 0.1, x + dx, y - 0.7, -29.95); box(white, 0.05, 1.3, 0.04, x + dx, y, -29.95); }
    box(canvas[Math.abs(i) % 3], 0.95, 2.05, 0.06, x + 1.9, 1.03, -29.96);
  }
  const bark = new THREE.MeshStandardMaterial({ color: '#2b241e', roughness: 1 }), leaf = new THREE.MeshStandardMaterial({ color: '#25331f', roughness: 1, flatShading: true });
  for (const x of [-19, -9.5, 5.5, 14.5, 27, -31]) {
    add(bark, new THREE.CylinderGeometry(0.1, 0.17, 3, 8), x, 1.5, -26.6, true);
    for (let k = 0; k < 7; k++) add(leaf, new THREE.IcosahedronGeometry(0.7 + rnd() * 0.5, 1), x + (rnd() - 0.5) * 1.7, 3.1 + rnd() * 1.4, -26.6 + (rnd() - 0.5) * 1.5, true);
  }

  // --- Street lamps, each with its pool of light ---
  const bulb = basic('#ffd79c', 2.4), pool = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: paint(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,190,110,.34)'); g.addColorStop(1, 'rgba(255,190,110,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }) });
  for (const [z, reach, from] of [[-4.5, -1.3, -54], [-19.3, 1.3, -47]]) for (let x = from; x < 60; x += 14) {
    add(iron, new THREE.CylinderGeometry(0.045, 0.07, 5.2, 10), x, 2.6, z, true); box(iron, 0.05, 0.05, Math.abs(reach), x, 5.15, z + reach / 2);
    box(bulb, 0.2, 0.06, 0.4, x, 5.1, z + reach); add(pool, new THREE.PlaneGeometry(8.5, 8.5).rotateX(-Math.PI / 2), x, 0.02, z + reach * 0.6);
  }
  for (const [x, z] of [[2, -5.8], [-12, -5.8], [9, -18]]) { const l = new THREE.PointLight('#ffbd78', 20, 13, 1.6); l.position.set(x, 4.8, z); scene.add(l); }

  // --- Footbridge railings and ramps ---
  const bars = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 0.16)), slope = Math.atan2(y1 - y0, len), turn = Math.atan2(-(z1 - z0), x1 - x0);
    for (let i = 0; i <= n; i++) { const k = i / n, post = i % 8 === 0; box(iron, post ? 0.05 : 0.014, 0.9, post ? 0.05 : 0.014, x0 + (x1 - x0) * k, y0 + (y1 - y0) * k + 0.45, z0 + (z1 - z0) * k); }
    for (const h of [0.08, 0.9]) add(iron, new THREE.BoxGeometry(Math.hypot(len, y1 - y0), 0.04, 0.05).rotateZ(slope).rotateY(turn), (x0 + x1) / 2, (y0 + y1) / 2 + h, (z0 + z1) / 2, true);
  };
  for (const b of level.boxes) if (b.kind === 'rail') { const x = (b.min.x + b.max.x) / 2, z = (b.min.z + b.max.z) / 2; if (b.max.x - b.min.x > 0.2) bars(b.min.x, b.min.y, z, b.max.x, b.min.y, z); else bars(x, b.min.y, b.min.z, x, b.min.y, b.max.z); }
  for (const r of level.ramps ?? [] as Ramp[]) {
    const run = r.x1 - r.x0, rise = r.y1 - r.y0;
    add(concrete, slab(Math.hypot(run, rise), 0.12, r.z1 - r.z0, 0.6).translate(0, -0.06, 0).rotateZ(Math.atan(rise / run)), (r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2, (r.z0 + r.z1) / 2, true);
    for (const z of [r.z0, r.z1]) bars(r.x0, r.y0, z, r.x1, r.y1, z);
    for (const k of [0.45, 0.75]) box(concrete, 0.3, rise * k, 0.8, r.x0 + run * k, (rise * k) / 2 - 0.06, (r.z0 + r.z1) / 2, true);
  }
  // --- Traffic lights: one pole at each stop line, walking signals on the island ---
  const lamp = { red: basic('#ff3320', 0.1), amber: basic('#ffae20', 0.1), green: basic('#3dff7a', 0.1), stop: basic('#ff3320', 0.1), go: basic('#5dffa0', 0.1) };
  const signal = (x: number, z: number, dir: 1 | -1) => {
    add(iron, new THREE.CylinderGeometry(0.05, 0.05, 3, 10), x, 1.5, z, true); box(iron, 0.2, 0.85, 0.28, x, 2.85, z, true);
    for (const [k, m] of [lamp.red, lamp.amber, lamp.green].entries()) add(m, new THREE.CircleGeometry(0.095, 18).rotateY((-dir * Math.PI) / 2), x - dir * 0.105, 3.12 - k * 0.26, z);
  };
  signal(crossing.x0 - 0.6, -4.6, 1); signal(crossing.x0 - 0.6, -11.5, 1); signal(crossing.x1 + 0.6, -19.2, -1); signal(crossing.x1 + 0.6, -12.3, -1);
  for (const x of [7.2, 10.8]) add(iron, new THREE.CylinderGeometry(0.05, 0.06, 0.95, 10), x, 0.475, -11.93, true);
  for (const z of [-4.75, -12.1, -11.7, -19.05]) {
    const s = z === -4.75 || z === -12.1 ? 1 : -1, y = 1.9;
    if (z === -4.75 || z === -19.05) add(iron, new THREE.CylinderGeometry(0.04, 0.05, 2.2, 10), crossing.x1 + 0.35, 1.1, z, true); else add(iron, new THREE.CylinderGeometry(0.04, 0.05, 2.2, 10), crossing.x0 - 0.35, 1.1, z, true);
    const x = z === -4.75 || z === -19.05 ? crossing.x1 + 0.35 : crossing.x0 - 0.35;
    box(iron, 0.24, 0.5, 0.14, x, y, z);
    add(lamp.stop, new THREE.CircleGeometry(0.08, 16).rotateY(s > 0 ? Math.PI : 0), x, y + 0.12, z - s * 0.08); add(lamp.go, new THREE.CircleGeometry(0.08, 16).rotateY(s > 0 ? Math.PI : 0), x, y - 0.12, z - s * 0.08);
  }

  // --- City behind the houses ---
  const skyline = paint(2048, 384, (c) => { c.fillStyle = '#161c26'; c.fillRect(0, 150, 2048, 234); for (let x = 0; x < 2048;) { const w = 40 + rnd() * 60, h = 225 + rnd() * 150; c.fillStyle = '#19202b'; c.fillRect(x, 384 - h, w, h); for (let wx = x + 8; wx < x + w - 10; wx += 13) for (let wy = 392 - h; wy < 370; wy += 17) if (rnd() > 0.85) { c.fillStyle = rnd() > 0.3 ? '#c98c46' : '#6f7f99'; c.fillRect(wx, wy, 5, 7); } x += w + rnd() * 10; } });
  const city = new THREE.Mesh(new THREE.PlaneGeometry(130, 24), new THREE.MeshBasicMaterial({ map: skyline, transparent: true, fog: false })); city.position.set(0, 9, -52); scene.add(city);

  for (const [m, { g, cast }] of batches) {
    const joined = mergeGeometries(g.map((x) => (x.index ? x.toNonIndexed() : x)))!, o = new THREE.Mesh(joined, m);
    o.castShadow = cast; o.receiveShadow = true; if (m === pool) o.renderOrder = 1; scene.add(o);
  }
  const set = (m: THREE.MeshBasicMaterial, color: string, on: boolean) => m.color.set(color).multiplyScalar(on ? 2.2 : 0.08);
  return (light, time) => {
    set(lamp.red, '#ff3320', light === 'walk' || light === 'clear'); set(lamp.amber, '#ffae20', light === 'amber'); set(lamp.green, '#3dff7a', light === 'drive');
    set(lamp.go, '#5dffa0', light === 'walk'); set(lamp.stop, '#ff3320', light !== 'walk' && (light !== 'clear' || time % 0.6 < 0.3));
  };
}
