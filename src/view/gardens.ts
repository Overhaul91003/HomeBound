import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Level } from '../sim/alley';
import type { Home } from '../sim/home';
import { hedges } from './houses';
import { paving, type StreetKit } from './street';

const glow = (color: string, k = 1, fog = true) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), fog });
/** Everything in this area that moves by itself. */
export type HomeLive = (home: Home | null, dt: number) => void;

/** The last garden, and the lit house past its gate. */
export function dressGardens(kit: StreetKit & { planks: THREE.Material }, level: Level): HomeLive {
  const { scene, rnd, slab, paint, concrete, iron, planks } = kit, home = level.home!, gateZ = home.shut.min.z + 0.025;
  const batches = new Map<THREE.Material, { g: THREE.BufferGeometry[]; cast: boolean }>();
  const add = (m: THREE.Material, g: THREE.BufferGeometry, x = 0, y = 0, z = 0, cast = false) => { const b = batches.get(m) ?? { g: [], cast }; b.g.push(g.translate(x, y, z)); b.cast ||= cast; batches.set(m, b); };
  const box = (m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, cast = false) => add(m, new THREE.BoxGeometry(w, h, d), x, y, z, cast);
  const flat = (color: string, roughness = 0.9) => new THREE.MeshStandardMaterial({ color, roughness });
  const solo = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, into: THREE.Object3D = scene) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; into.add(o); return o; };

  // --- Ground: a long lawn, worn bare where a heavy dog has paced ---
  const blades = paint(512, 512, (c) => {
    c.fillStyle = '#26321b'; c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 15000; i++) { c.globalAlpha = 0.15 + rnd() * 0.5; c.strokeStyle = ['#51643a', '#10170b', '#5d5a34', '#3d4d2b', '#66774a'][Math.floor(rnd() * 5)]; c.lineWidth = 0.7 + rnd() * 1.4; const x = rnd() * 512, y = rnd() * 512, a = rnd() * 6.3, l = 4 + rnd() * 13; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
  });
  blades.wrapS = blades.wrapT = THREE.RepeatWrapping; blades.anisotropy = 8;
  const ground = new THREE.PlaneGeometry(18, 47).rotateX(-Math.PI / 2), guv = ground.attributes.uv; for (let i = 0; i < guv.count; i++) guv.setXY(i, guv.getX(i) * 18, guv.getY(i) * 47);
  add(new THREE.MeshStandardMaterial({ map: blades, roughness: 1, envMapIntensity: 0.4 }), ground, 0, 0, -22.5);
  // The worn track covers x -9..9 and z 1..-46, so the dog's round can be drawn straight on to it
  const track = paint(512, 1024, (c) => {
    const at = (x: number, z: number): [number, number] => [((x + 9) / 18) * 512, ((1 - z) / 47) * 1024], round = [...level.dogs[0].patrol, level.dogs[0].patrol[0]];
    c.lineCap = c.lineJoin = 'round'; c.strokeStyle = '#4b3f31';
    for (const [w, a] of [[26, 0.16], [17, 0.22], [9, 0.3]]) { c.globalAlpha = a; c.lineWidth = w; c.beginPath(); round.forEach((p, i) => (i ? c.lineTo(...at(p.x, p.z)) : c.moveTo(...at(p.x, p.z)))); c.stroke(); }
    const [gx, gz] = at(-0.2, -30.6), g = c.createRadialGradient(gx, gz, 6, gx, gz, 44); g.addColorStop(0, '#4b3f31'); g.addColorStop(1, 'rgba(75,63,49,0)'); c.globalAlpha = 0.95; c.fillStyle = g; c.fillRect(gx - 50, gz - 50, 100, 100);
    c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 9000; i++) { c.globalAlpha = rnd() * 0.7; c.fillRect(rnd() * 512, rnd() * 1024, 1 + rnd() * 2, 1 + rnd() * 2); }
  });
  const wear = new THREE.Mesh(new THREE.PlaneGeometry(18, 47).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: track, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 })); wear.position.set(0, 0.002, -22.5); wear.receiveShadow = true; scene.add(wear);
  const pavement = paving(kit), white = flat('#b4b1a6', 0.8);
  add(pavement, slab(18, 0.02, 2.6, 0.55), 0, -0.006, -0.3);
  for (let i = 0; i < 13; i++) add(pavement, slab(0.72, 0.03, 0.62, 0.55, rnd()).rotateY((rnd() - 0.5) * 0.12), (rnd() - 0.5) * 0.12, -0.006, gateZ - 0.75 - i * 1.02);

  // --- Garden furniture. Everything solid is already there; these are its legs and slats ---
  const teak = flat('#6d5338', 0.85), cloth = flat('#5b6a68', 0.95), soot = flat('#17171a', 0.9);
  for (const b of level.boxes) if (b.kind === 'wood' && b.max.y === 0.34) {
    const x = (b.min.x + b.max.x) / 2, z = (b.min.z + b.max.z) / 2, w = b.max.x - b.min.x, d = b.max.z - b.min.z;
    for (const s of [-1, 1]) for (const e of [-1, 1]) box(teak, 0.05, 0.3, 0.05, x + s * (w / 2 - 0.05), 0.15, z + e * (d / 2 - 0.12), true);
    box(cloth, w - 0.12, 0.05, d - 0.1, x, 0.365, z, true); add(cloth, new THREE.BoxGeometry(w - 0.12, 0.05, 0.62).rotateX(-0.6), x, 0.52, z + d / 2 - 0.28, true);
  }
  for (const b of level.boxes) if (b.kind === 'wood' && b.max.y === 0.43) {
    const x = (b.min.x + b.max.x) / 2, z = b.min.z;
    for (const e of [b.min.x + 0.1, b.max.x - 0.1]) { box(teak, 0.07, 0.9, 0.07, e, 0.45, z + 0.04, true); box(teak, 0.07, 0.38, 0.07, e, 0.19, b.max.z - 0.05, true); box(teak, 0.06, 0.05, b.max.z - z, e, 0.62, (z + b.max.z) / 2, true); }
    for (const y of [0.58, 0.72, 0.86]) box(teak, b.max.x - b.min.x, 0.09, 0.03, x, y, z + 0.03, true);
  }
  // Decking boards, and a rail post or two
  for (let x = -8.32; x < -5.2; x += 0.16) box(teak, 0.145, 0.016, 8.5, x, 0.424, -19.25);
  // Barbecue: a grill over soot
  box(soot, 0.9, 0.02, 0.8, 4.85, 0.905, -19.7); for (let i = 0; i < 9; i++) box(iron, 0.8, 0.012, 0.012, 4.85, 0.95, -20.03 + i * 0.082); for (const s of [-1, 1]) box(iron, 0.012, 0.012, 0.7, 4.85 + s * 0.4, 0.95, -19.7);
  // Shed: felt roof, door, a small dark window
  box(soot, 3.44, 0.015, 4.04, 7.3, 1.5, -9.6); box(teak, 0.03, 1.3, 0.85, 5.585, 0.68, -9.1); for (const y of [0.3, 1.05]) box(iron, 0.02, 0.05, 0.6, 5.565, y, -9.05);
  box(flat('#10141b', 0.1), 0.02, 0.5, 0.7, 5.59, 0.95, -10.7); for (const [h, w, dy, dz] of [[0.05, 0.8, 0.27, 0], [0.05, 0.8, -0.27, 0], [0.55, 0.05, 0, 0], [0.55, 0.05, 0, 0.37], [0.55, 0.05, 0, -0.37]]) box(white, 0.05, h, w, 5.585, 0.95 + dy, -10.7 + dz);
  for (const b of level.boxes) if (b.kind === 'wall' && b.max.y === 1.5) add(concrete, slab(b.max.x - b.min.x + 0.05, 0.03, b.max.z - b.min.z + 0.05, 0.8), (b.min.x + b.max.x) / 2, 1.487, (b.min.z + b.max.z) / 2, true);
  for (const x of [-9.15, 9.15]) add(concrete, slab(0.4, 0.05, 47.3, 0.8), x, 2.22, -22.4);
  // A dog's things: a chewed ball and a steel bowl by the gate
  add(flat('#8d3b2c', 0.6), new THREE.SphereGeometry(0.05, 18, 12), 1.3, 0.05, -29.4, true); add(iron, new THREE.CylinderGeometry(0.12, 0.15, 0.08, 28), 1, 0.04, -31.3, true);

  // --- Plants ---
  hedges(kit, level, add);
  const petals = ['#8a2f3c', '#a88f52', '#93566f'].map((c) => flat(c, 0.7));
  for (let i = 0; i < 46; i++) { const roses = i < 22; add(petals[i % 3], new THREE.IcosahedronGeometry(0.035 + rnd() * 0.02, 0), roses ? -1.5 + rnd() * 1.8 : (rnd() < 0.5 ? -1 : 1) * (2.1 + rnd() * 4.3), roses ? 0.8 + rnd() * 0.05 : 0.7 + rnd() * 0.05, roses ? -24.3 + rnd() * 1.4 : -45.55 + rnd() * 0.5); }
  const blade = new THREE.ConeGeometry(0.004, 1, 3).translate(0, 0.5, 0), tufts = 13000, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const grass = new THREE.InstancedMesh(blade, new THREE.MeshStandardMaterial({ color: '#4c5f35', roughness: 1 }), tufts);
  for (let i = 0; i < tufts; i++) {
    let x = -8.9 + rnd() * 17.8; const z = -1.9 - rnd() * 43; if (z < gateZ && Math.abs(x) < 0.5) x += x < 0 ? -0.6 : 0.6;
    q.setFromEuler(e.set((rnd() - 0.5) * 0.8, rnd() * 6, (rnd() - 0.5) * 0.8)); const edge = Math.abs(x) > 8.2 ? 2 : 1;
    grass.setMatrixAt(i, m4.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(1, (0.025 + rnd() * 0.06) * edge, 1)));
  }
  grass.receiveShadow = true; scene.add(grass);
  const bark = flat('#2b241e', 1), leaf = new THREE.MeshStandardMaterial({ color: '#25331f', roughness: 1, flatShading: true });
  for (const [x, z] of [[-10.6, -9], [10.8, -17], [-10.8, -27], [10.7, -36], [-6.8, -37]]) {
    add(bark, new THREE.CylinderGeometry(0.1, 0.18, 3.2, 9), x, 1.6, z, true);
    for (let k = 0; k < 9; k++) add(leaf, new THREE.IcosahedronGeometry(0.7 + rnd() * 0.55, 1), x + (rnd() - 0.5) * 2, 3.4 + rnd() * 1.6, z + (rnd() - 0.5) * 2, true);
  }

  // --- The gate, hung on the right-hand post ---
  for (const x of [-0.56, 0.56]) { box(teak, 0.12, 2.1, 0.12, x, 1.05, gateZ, true); box(teak, 0.17, 0.04, 0.17, x, 2.12, gateZ, true); }
  const gate = new THREE.Group(); gate.position.set(0.5, 0, gateZ); scene.add(gate);
  for (let i = 0; i < 7; i++) solo(slab(0.136, 1.78 + (i % 2) * 0.012, 0.028, 1.1, rnd()), planks, -0.072 - i * 0.142, 0.94, 0, gate);
  for (const y of [0.35, 1.5]) { solo(slab(0.98, 0.1, 0.035, 0.9), planks, -0.5, y, 0.032, gate); solo(new THREE.BoxGeometry(0.34, 0.035, 0.012), iron, -0.17, y, 0.056, gate); }
  solo(slab(1.46, 0.09, 0.03, 0.9), planks, -0.5, 0.92, 0.03, gate).rotation.z = 0.86;

  // --- The house ---
  const warm = glow('#ffc37a', 1.35), low = glow('#8a5d2e'), dark = new THREE.MeshStandardMaterial({ color: '#10141b', roughness: 0.1, metalness: 0.1, envMapIntensity: 2 }), front = -45.99;
  const window = (x: number, y: number, w: number, h: number, m: THREE.Material) => {
    box(m, w, h, 0.02, x, y, front); box(white, w + 0.24, 0.09, 0.16, x, y - h / 2 - 0.04, front + 0.05);
    for (const k of [-0.5, 0, 0.5]) box(white, 0.06, h + 0.06, 0.06, x + k * w, y, front + 0.02); for (const k of [-0.5, 0.14, 0.5]) box(white, w, 0.05, 0.06, x, y + k * h, front + 0.02);
  };
  window(-3.6, 1.55, 1.9, 1.3, warm); window(3.6, 1.55, 1.9, 1.3, low); window(3.6, 4.4, 1.4, 1.25, dark); window(-7.2, 4.4, 1.3, 1.25, dark); window(7.2, 1.55, 1.1, 1.3, dark);
  // The window you have been able to see since the back lots: it shines through any weather
  window(-1.9, 4.4, 1.4, 1.25, glow('#ffc271', 1.8, false));
  const curtain = flat('#7d4a35', 1); for (const s of [-1, 1]) box(curtain, 0.32, 1.28, 0.012, -3.6 + s * 0.78, 1.55, front + 0.014);
  add(flat('#191c22', 1), new THREE.CylinderGeometry(0.1, 13.2, 3.2, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.42), 0, 7.6, -49); box(white, 18.4, 0.16, 0.4, 0, 6.02, -45.9);
  add(iron, new THREE.CylinderGeometry(0.045, 0.045, 6, 10), 8.6, 3, front + 0.06);
  // Porch: a little roof, a lamp, a mat, two pots
  add(flat('#23262c', 0.8), new THREE.BoxGeometry(2.3, 0.06, 1.15).rotateX(0.2), 0, 2.56, -45.5, true); for (const s of [-1, 1]) { box(white, 0.07, 0.07, 0.9, s * 1.02, 2.4, -45.55, true); add(white, new THREE.BoxGeometry(0.06, 0.06, 0.8).rotateX(-0.8), s * 1.02, 2.12, -45.75, true); }
  for (const s of [-1, 1]) box(white, 0.09, 2.14, 0.12, s * 0.545, 1.07, front + 0.03); box(white, 1.18, 0.1, 0.12, 0, 2.15, front + 0.03);
  box(flat('#4a3a2a', 1), 0.8, 0.012, 0.42, 0, 0.056, -45.5);
  for (const s of [-1, 1]) { add(flat('#7b4430', 0.9), new THREE.CylinderGeometry(0.15, 0.11, 0.26, 24), s * 1.25, 0.13, -45.55, true); for (let i = 0; i < 6; i++) add(leaf, new THREE.IcosahedronGeometry(0.09 + rnd() * 0.05, 0), s * 1.25 + (rnd() - 0.5) * 0.18, 0.33 + rnd() * 0.12, -45.55 + (rnd() - 0.5) * 0.18, true); }
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), glow('#ffd9a0', 2.2)); bulb.position.set(0.8, 1.95, -45.86); scene.add(bulb); box(iron, 0.05, 0.05, 0.16, 0.8, 2.05, -45.93);

  // --- Inside: a small warm hall, and a basket that nobody has slept in yet ---
  const paper = new THREE.MeshStandardMaterial({ color: '#b98f62', roughness: 1, side: THREE.DoubleSide }), board = flat('#7a5434', 0.6), skirting = flat('#d9cdb6', 0.7);
  box(board, 3, 0.04, 4.2, 0, 0.03, -48.35); box(paper, 3, 0.04, 4.2, 0, 2.5, -48.35); for (const s of [-1, 1]) { box(paper, 0.04, 2.5, 4.2, s * 1.5, 1.27, -48.35); box(skirting, 0.03, 0.14, 4.2, s * 1.47, 0.12, -48.35); box(paper, 1, 2.5, 0.03, s * 1, 1.27, -46.32); } box(paper, 3, 2.5, 0.04, 0, 1.27, -50.4); box(skirting, 3, 0.14, 0.03, 0, 0.12, -50.37);
  const rug = paint(128, 256, (c) => { c.fillStyle = '#6d2f2b'; c.fillRect(0, 0, 128, 256); c.strokeStyle = '#c79a5e'; c.lineWidth = 6; c.strokeRect(10, 10, 108, 236); c.lineWidth = 2; c.strokeRect(22, 22, 84, 212); for (let i = 0; i < 5; i++) { c.save(); c.translate(64, 48 + i * 40); c.rotate(Math.PI / 4); c.strokeRect(-12, -12, 24, 24); c.restore(); } });
  add(new THREE.MeshStandardMaterial({ map: rug, roughness: 1 }), new THREE.PlaneGeometry(1, 2.4).rotateX(-Math.PI / 2), 0, 0.054, -48.1);
  const wicker = flat('#a5763f', 0.9), wool = flat('#d8c4a0', 1);
  add(wicker, new THREE.CylinderGeometry(0.34, 0.28, 0.18, 32, 1, true), 0.85, 0.14, -49.6, true); wicker.side = THREE.DoubleSide; for (const y of [0.09, 0.15, 0.225]) add(wicker, new THREE.TorusGeometry(0.31 + y * 0.12, 0.017, 8, 36).rotateX(Math.PI / 2), 0.85, y, -49.6, true); add(wool, new THREE.SphereGeometry(0.29, 24, 14).scale(1, 0.28, 1), 0.85, 0.13, -49.6);
  box(board, 0.8, 0.04, 0.32, -1.1, 0.8, -49.7); for (const s of [-1, 1]) box(board, 0.05, 0.75, 0.28, -1.1 + s * 0.35, 0.42, -49.7); add(glow('#ffd9a0', 1.5), new THREE.CylinderGeometry(0.1, 0.16, 0.2, 24, 1, true), -1.1, 1.08, -49.7); add(iron, new THREE.CylinderGeometry(0.02, 0.06, 0.2, 14), -1.1, 0.92, -49.7);
  for (const [x, w, h, c] of [[0.1, 0.5, 0.65, '#54706b'], [0.75, 0.38, 0.38, '#a86a3c']] as const) { box(skirting, w + 0.08, h + 0.08, 0.02, x, 1.5, -50.37); box(flat(c), w, h, 0.02, x, 1.5, -50.355); }

  const door = new THREE.Group(); door.position.set(-0.5, 0.05, -46.12); scene.add(door);
  const paintwork = flat('#2f5a58', 0.5), pane = glow('#ffc37a', 0.15);
  solo(new THREE.BoxGeometry(1, 2.05, 0.045), paintwork, 0.5, 1.025, 0, door); for (const [x, y, w, h] of [[0.28, 0.5, 0.3, 0.6], [0.72, 0.5, 0.3, 0.6]]) solo(new THREE.BoxGeometry(w, h, 0.02), paintwork, x, y, 0.024, door);
  for (const x of [0.28, 0.72]) solo(new THREE.BoxGeometry(0.28, 0.62, 0.052), pane, x, 1.42, 0, door).castShadow = false;
  solo(new THREE.SphereGeometry(0.032, 16, 12), new THREE.MeshStandardMaterial({ color: '#a5874b', roughness: 0.3, metalness: 0.9 }), 0.92, 1.02, 0.05, door);

  // --- Neighbours' roofs beyond the walls ---
  const night = glow('#10151d', 1, false), roofs = glow('#0c1017', 1, false);
  for (const [x, z, w] of [[-17, -14, 7], [17, -8, 8], [-18, -30, 8], [18, -26, 7], [-17, -50, 7], [17, -48, 7]]) { box(night, 4, 5, w, x, 2.5, z); add(roofs, new THREE.CylinderGeometry(0.1, w * 0.74, 2.3, 4, 1).rotateY(Math.PI / 4).scale(0.6, 1, 1), x, 6.1, z); }

  const pool = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: paint(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,190,110,.4)'); g.addColorStop(1, 'rgba(255,190,110,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }) });
  add(pool, new THREE.PlaneGeometry(6, 6).rotateX(-Math.PI / 2), -3.6, 0.02, -43.6); add(pool, new THREE.PlaneGeometry(5, 5).rotateX(-Math.PI / 2), 0, 0.022, -44.2);
  // Light laid across the step and the path once the door is open
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, map: paint(64, 128, (c) => { const g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(255,196,120,.6)'); g.addColorStop(1, 'rgba(255,196,120,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(20, 0); c.lineTo(44, 0); c.lineTo(64, 128); c.lineTo(0, 128); c.fill(); }) }));
  spill.position.set(0, 0.026, -42.7); spill.renderOrder = 1; scene.add(spill);

  for (const [mat, { g, cast }] of batches) { const o = new THREE.Mesh(mergeGeometries(g.map((x) => (x.index ? x.toNonIndexed() : x)))!, mat); o.castShadow = cast; o.receiveShadow = true; if (mat === pool) o.renderOrder = 1; scene.add(o); }

  const porch = new THREE.PointLight('#ffc07a', 6, 9, 1.6), hall = new THREE.PointLight('#ffb765', 0, 11, 1.5), yard = new THREE.PointLight('#9fb4e0', 5, 16, 1.4);
  porch.position.set(0.7, 1.9, -44.7); hall.position.set(0, 2.1, -47.6); yard.position.set(-1, 5, -17); scene.add(porch, hall, yard);
  let lit = 0;
  return (h, dt) => {
    gate.rotation.y = -(h?.gate ?? 0) * 0.72;
    const swing = h?.door ?? 0, e2 = swing * swing * (3 - 2 * swing); door.rotation.y = e2 * 1.75;
    lit += ((h?.lamp ? 1 : 0) - lit) * (1 - Math.exp(-5 * dt));
    hall.intensity = 15 * lit; pane.color.set('#ffc37a').multiplyScalar(0.12 + lit * 1.2); (spill.material as THREE.MeshBasicMaterial).opacity = e2 * 0.3;
  };
}
