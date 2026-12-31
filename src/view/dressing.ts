import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { Level, PropModel } from '../sim/alley';
import type { Box } from '../sim/geometry';
import type { Light } from '../sim/traffic';
import { dressStreet } from './street';
import { dressHouses } from './houses';
import { dressGardens, type HomeLive } from './gardens';

const MODELS: PropModel[] = ['covered_car', 'car', 'metal_trash_can', 'trashbag', 'old_tyre', 'utility_box_01', 'cardboard_box_01', 'modular_industrial_pipes_01'];
const SURFACES = ['red_brick_03', 'worn_asphalt', 'weathered_planks', 'green_metal_rust', 'cracked_concrete_wall'] as const;
type Surface = (typeof SURFACES)[number];
export interface SetAssets { models: Record<PropModel, GLTF>; surfaces: Record<Surface, THREE.MeshStandardMaterial> }

export async function loadSet(): Promise<SetAssets> {
  const base = import.meta.env.BASE_URL, gltf = new GLTFLoader(), tex = new THREE.TextureLoader();
  const load = async (n: string, color = false) => {
    const t = await tex.loadAsync(`${base}textures/${n}.webp`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const models = Promise.all(MODELS.map(async (m) => [m, await gltf.loadAsync(`${base}models/${m}.glb`)] as const));
  const surfaces = Promise.all(SURFACES.map(async (s) => {
    const [map, normalMap, arm] = await Promise.all([load(`${s}_diff`, true), load(`${s}_nor`), load(`${s}_arm`)]);
    return [s, new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap: arm, metalnessMap: arm, aoMap: arm, metalness: 1, roughness: 1 })] as const;
  }));
  return { models: Object.fromEntries(await models) as SetAssets['models'], surfaces: Object.fromEntries(await surfaces) as SetAssets['surfaces'] };
}

/** Repeatable "random" so the alley looks the same every time. */
const dice = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

/** Box whose texture keeps the same real-world size on every face. `along` turns the grain to follow the longest side. */
function slab(w: number, h: number, d: number, perMetre: number, shift = 0) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < uv.count; i++) { const [a, b] = dims[Math.floor(i / 4)]; uv.setXY(i, uv.getX(i) * a * perMetre + shift, uv.getY(i) * b * perMetre + shift * 0.37); }
  return g;
}
function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const el = document.createElement('canvas'); el.width = w; el.height = h; draw(el.getContext('2d')!);
  const t = new THREE.CanvasTexture(el); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** What still has to change once an area is standing: traffic lights on the road, or the gate and door at the house. */
export interface Live { lights?: (light: Light, time: number) => void; home?: HomeLive }
/** Build everything you see that stands still. */
export function dress(scene: THREE.Scene, level: Level, { models, surfaces }: SetAssets): Live {
  const rnd = dice(41), { maxX, minZ } = level.bounds;
  const put = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, cast = true) => {
    const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; scene.add(o); return o;
  };
  const tint = (s: Surface, color: string, roughness = 1) => { const m = surfaces[s].clone(); m.color.set(color); m.roughness = roughness; return m; };
  const brick = tint('red_brick_03', '#b9a59b'), planks = tint('weathered_planks', '#fff2df'), crate = tint('weathered_planks', '#ffdfae');
  const skip = tint('green_metal_rust', '#ffffff', 0.8), concrete = tint('cracked_concrete_wall', '#8e8c88');
  const iron = new THREE.MeshStandardMaterial({ color: '#23262a', roughness: 0.6, metalness: 0.7 });
  const rubber = new THREE.MeshStandardMaterial({ color: '#17171a', roughness: 0.9 });
  const card = new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide, map: paint(256, 256, (c) => {
    c.fillStyle = '#a27c4f'; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i += 4) { c.fillStyle = `rgba(60,38,16,${0.05 + rnd() * 0.08})`; c.fillRect(i, 0, 2, 256); }
    for (let i = 0; i < 14; i++) { c.fillStyle = `rgba(50,32,14,${rnd() * 0.16})`; c.beginPath(); c.ellipse(rnd() * 256, rnd() * 256, 10 + rnd() * 40, 8 + rnd() * 24, rnd() * 3, 0, 7); c.fill(); }
  }) });

  // --- Solid shapes ---------------------------------------------------------
  const boards: { x: number; y: number; z: number; w: number; h: number; d: number }[] = [];
  const drawBox = (b: Box) => {
    if (b.kind === 'rail' || b.kind === 'hedge') return;
    const w = b.max.x - b.min.x, h = b.max.y - b.min.y, d = b.max.z - b.min.z;
    const x = (b.max.x + b.min.x) / 2, y = (b.max.y + b.min.y) / 2, z = (b.max.z + b.min.z) / 2;
    if (b.kind === 'fence' && d > w) { // running away from you rather than across
      const n = Math.max(1, Math.round(d / 0.15));
      for (let i = 0; i < n; i++) boards.push({ x: x + (rnd() - 0.5) * 0.012, y: y + rnd() * 0.02, z: b.min.z + (i + 0.5) * (d / n), w: 0.03, h: h + rnd() * 0.05, d: d / n - 0.006 });
      for (const at of [b.max.y - 0.25, 0.25]) put(slab(0.04, 0.09, d, 0.8), planks, x + 0.035, at, z);
      return;
    }
    if (b.kind === 'fence') {
      const n = Math.max(1, Math.round(w / 0.15));
      for (let i = 0; i < n; i++) boards.push({ x: b.min.x + (i + 0.5) * (w / n), y: y + rnd() * 0.02, z: z + (rnd() - 0.5) * 0.012, w: w / n - 0.006, h: h + rnd() * 0.05, d: 0.03 });
      put(slab(w, 0.09, 0.04, 0.8), planks, x, b.max.y - 0.3, z - 0.035); if (b.min.y === 0) put(slab(w, 0.09, 0.04, 0.8), planks, x, 0.42, z - 0.035);
      return;
    }
    if (b.kind === 'wall') { put(slab(w, h, d, 0.62), brick, x, y, z, false); return; }
    if (b.kind === 'crate') {
      put(slab(w - 0.03, h - 0.02, d - 0.03, 1.1, rnd()), crate, x, y, z);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(slab(0.06, h, 0.06, 1.1, rnd()), crate, x + sx * (w / 2 - 0.03), y, z + sz * (d / 2 - 0.03));
      const tiers = Math.round(h / 0.38);
      for (let i = 0; i <= tiers; i++) for (const sx of [-1, 1]) put(slab(0.025, 0.05, d, 1.1, rnd()), crate, x + sx * (w / 2 - 0.012), Math.min(h - 0.025, Math.max(0.025, i * 0.38)), z);
      for (let i = 0; i <= tiers; i++) for (const sz of [-1, 1]) put(slab(w, 0.05, 0.025, 1.1, rnd()), crate, x, Math.min(h - 0.025, Math.max(0.025, i * 0.38)), z + sz * (d / 2 - 0.012));
      return;
    }
    const m = b.kind === 'metal' ? skip : b.kind === 'tyre' ? rubber : b.kind === 'cardboard' ? card : b.kind === 'concrete' ? concrete : planks;
    put(slab(w, h, d, b.kind === 'cardboard' ? 2 : 0.8), m, x, y, z);
  };
  for (const b of level.boxes) if (!b.hidden) drawBox(b);
  const inst = new THREE.InstancedMesh(slab(1, 1, 1, 1), planks, boards.length), mtx = new THREE.Matrix4(), tone = new THREE.Color();
  // One narrow strip of plank texture per board, so the grain isn't stretched
  const uv = inst.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 0.12);
  boards.forEach((b, i) => { inst.setMatrixAt(i, mtx.makeScale(b.w, b.h, b.d).setPosition(b.x, b.y, b.z)); inst.setColorAt(i, tone.setScalar(0.65 + rnd() * 0.4)); });
  inst.castShadow = inst.receiveShadow = true; scene.add(inst);

  // --- Models -----------------------------------------------------------------
  for (const p of level.props) {
    const src = models[p.model].scene, holder = new THREE.Group();
    for (const child of src.children) {
      if (p.parts && !p.parts.some((n) => child.name === n)) continue;
      const c = child.clone(true);
      if (p.lift?.[child.name]) c.position.y += p.lift[child.name];
      holder.add(c);
    }
    if (!holder.children.length) throw new Error(`Nothing to draw for ${p.model}`);
    // Parts picked out of a set sit off to one side, so centre them
    if (p.parts) { const mid = new THREE.Box3().setFromObject(holder).getCenter(new THREE.Vector3()); for (const c of holder.children) { c.position.x -= mid.x; c.position.z -= mid.z; } }
    holder.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.castShadow = true; o.receiveShadow = true;
      if (p.model === 'car' && !Array.isArray(o.material)) { o.material = o.material.clone(); o.material.color.multiplyScalar(0.4); }
    });
    const outer = new THREE.Group(); holder.rotation.x = p.tilt ?? 0; if (p.tilt) holder.position.y = 0.08;
    outer.add(holder); outer.position.set(p.at.x, p.at.y, p.at.z); outer.rotation.y = p.turn ?? 0;
    if (p.scale) outer.scale.set(p.scale.x, p.scale.y, p.scale.z);
    scene.add(outer);
  }

  const makeDen = () => {
    // Den: opened flaps and an old blanket
    const dx = (level.den.minX + level.den.maxX) / 2;
    for (const s of [-1, 1]) { const f = put(slab(0.24, 0.4, 0.012, 2), card, dx + s * 0.36, 0.2, level.den.minZ - 0.08); f.rotation.y = s * 0.75; }
    const cloth = new THREE.PlaneGeometry(0.46, 0.66, 14, 18), cp = cloth.attributes.position;
    for (let i = 0; i < cp.count; i++) cp.setZ(i, 0.004 + Math.abs(Math.sin(cp.getX(i) * 17 + cp.getY(i) * 9)) * 0.007);
    cloth.computeVertexNormals(); put(cloth, new THREE.MeshStandardMaterial({ color: '#4a2a28', roughness: 1 }), dx, 0.001, level.den.minZ + 0.4, false).rotation.x = -Math.PI / 2;
  };

  // --- Ground: worn asphalt, still wet from earlier rain --------------------------
  if (level.area !== 'road' && level.area !== 'houses' && level.area !== 'gardens') put(slab(maxX * 2 + 0.7, 0.1, 6 - minZ, 0.42), tint('worn_asphalt', '#8d9096', 0.72), 0, -0.05, (minZ - 3) / 2, false);
  const blob = paint(256, 256, (c) => { for (let i = 0; i < 9; i++) { const x = 70 + rnd() * 116, y = 70 + rnd() * 116, r = 30 + rnd() * 38, g = c.createRadialGradient(x, y, r * 0.55, x, y, r); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); } });
  const water = new THREE.MeshPhysicalMaterial({ color: '#07090c', roughness: 0.07, metalness: 0, specularIntensity: 0.22, envMap: scene.environment, envMapIntensity: 1.6, opacity: 0.9, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  water.alphaMap = paint(256, 256, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, 256, 256); c.drawImage(blob.image as HTMLCanvasElement, 0, 0); });
  for (const { x, z, w, d } of level.puddles) {
    const p = put(new THREE.PlaneGeometry(w, d), water, x, 0.003, z, false); p.rotation.x = -Math.PI / 2; p.rotation.z = rnd() * 0.8; p.renderOrder = 1;
  }

  if (level.area === 'road') {
    makeDen();
    return { lights: dressStreet({ scene, rnd, slab, paint, concrete, iron, asphalt: tint('worn_asphalt', '#7d8086', 0.7) }, level) };
  }

  if (level.area === 'houses') {
    makeDen();
    dressHouses({ scene, rnd, slab, paint, concrete, iron, asphalt: tint('worn_asphalt', '#7d8086', 0.7) }, level);
    return {};
  }

  if (level.area === 'gardens') {
    makeDen();
    return { home: dressGardens({ scene, rnd, slab, paint, concrete, iron, planks, asphalt: brick }, level) };
  }

  // --- Building details, all above or thinner than anything the kitten can bump into ---
  for (const s of [-1, 1]) put(slab(0.03, 0.42, 1 - minZ + 4, 0.5), concrete, s * (maxX - 0.01), 0.21, (minZ - 3) / 2, false);
  const glass = new THREE.MeshStandardMaterial({ color: '#10141b', roughness: 0.08, metalness: 0.1, envMapIntensity: 2 });
  const lit = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb868').multiplyScalar(1.5) }), dim = new THREE.MeshBasicMaterial({ color: '#8a5d2e' });
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) for (const y of [2.7, 5.2]) {
    const z = -2.6 - i * 4.4 + (s > 0 ? 1.4 : 0), roll = rnd(), x = s * (maxX - 0.015);
    if (level.area === 'lots' && s < 0 && y < 4 && z < -4 && z > -12.5) continue; // the shutter is here
    put(new THREE.BoxGeometry(0.02, 1.35, 0.95), roll > 0.86 ? lit : roll > 0.74 ? dim : glass, x, y, z, false);
    put(slab(0.12, 0.08, 1.2, 0.6), concrete, x - s * 0.04, y - 0.72, z, false);
    put(slab(0.06, 0.12, 1.15, 0.6), concrete, x - s * 0.02, y + 0.73, z, false);
    for (const [dy, dz, h, w] of [[0, 0, 1.35, 0.04], [0, 0, 0.04, 0.95], [0, -0.47, 1.35, 0.05], [0, 0.47, 1.35, 0.05]]) put(new THREE.BoxGeometry(0.045, h, w), iron, x - s * 0.01, y + dy, z + dz, false);
  }
  const bar = (w: number, h: number, d: number, x: number, y: number, z: number) => put(new THREE.BoxGeometry(w, h, d), iron, x, y, z);
  if (level.area === 'alley') {
    // Fire escape
    for (const y of [2.6, 5.1]) {
      for (let i = 0; i < 12; i++) bar(0.9, 0.03, 0.09, 3.52, y, -15.2 - i * 0.2);
      for (const z of [-15.1, -17.5]) for (const h of [0.45, 0.9]) bar(0.9, 0.03, 0.03, 3.52, y + h, z);
      for (const h of [0.45, 0.9]) bar(0.03, 0.03, 2.4, 3.08, y + h, -16.3);
      for (let i = 0; i < 7; i++) bar(0.025, 0.9, 0.025, 3.08, y + 0.45, -15.1 - i * 0.4);
    }
    for (const z of [-15.35, -15.7]) bar(0.03, 1.5, 0.03, 3.12, 1.85, z);
    for (let i = 0; i < 6; i++) bar(0.025, 0.025, 0.35, 3.12, 1.2 + i * 0.25, -15.52);
  }
  // Cables sagging across the alley
  for (const [z, y] of [[-6, 5.6], [-12.5, 6.2], [-20.5, 5.4]]) {
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-maxX, y, z), new THREE.Vector3(0, y - 1.1, z - 0.4), new THREE.Vector3(maxX, y + 0.3, z - 1));
    put(new THREE.TubeGeometry(curve, 20, 0.012, 5), rubber, 0, 0, 0, false);
  }
  // Lamp over the den, with its pool of light
  const lx = level.den.minX + 0.1, lz = level.den.minZ - 0.6;
  if (level.area === 'alley') bar(0.75, 0.04, 0.04, lx - 0.4, 3.05, lz); else bar(0.04, 0.04, 2.3, lx, 3.05, lz + 1.1);
  const hood = put(new THREE.ConeGeometry(0.2, 0.16, 20, 1, true), iron, lx, 2.98, lz); hood.material = iron.clone(); hood.material.side = THREE.DoubleSide;
  put(new THREE.SphereGeometry(0.07, 14, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd9a0').multiplyScalar(2.2) }), lx, 2.92, lz, false);
  const beam = new THREE.Mesh(new THREE.ConeGeometry(1.35, 2.9, 32, 1, true), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    map: paint(4, 128, (c) => { const g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#5a4022'); g.addColorStop(0.75, '#0d0905'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 4, 128); }) }));
  beam.position.set(lx, 1.5, lz); scene.add(beam);
  // Skip: lids and ribs
  const tub = level.boxes.find((b) => b.kind === 'metal' && !b.hidden)!, tx = tub.min.x, tz = (tub.min.z + tub.max.z) / 2;
  for (const x of [tx + 0.38, tx + 1.12]) { const l = put(new THREE.BoxGeometry(0.72, 0.04, 2.24), rubber, x, 1.33, tz); l.rotation.z = -0.03; }
  for (let i = 0; i < 5; i++) put(slab(0.03, 0.95, 0.07, 1), skip, tx - 0.01, 0.75, tz - 1 + i * 0.5);
  put(slab(0.05, 0.07, 2.24, 1), skip, tx - 0.015, 1.24, tz);
  if (level.area === 'lots') {
    // Loading dock: roller shutter, worn yellow edge, brick wall capped with concrete
    const slats = paint(16, 256, (c) => { for (let y = 0; y < 256; y += 16) { const g = c.createLinearGradient(0, y, 0, y + 16); g.addColorStop(0, '#6c747b'); g.addColorStop(0.6, '#454c53'); g.addColorStop(1, '#1d2126'); c.fillStyle = g; c.fillRect(0, y, 16, 16); } });
    const shutter = new THREE.MeshStandardMaterial({ map: slats, roughness: 0.55, metalness: 0.45 });
    put(new THREE.BoxGeometry(0.04, 2.3, 3.4), shutter, -7.975, 2.52, -7.9, false);
    for (const z of [-6.15, -9.65]) put(new THREE.BoxGeometry(0.08, 2.4, 0.1), iron, -7.96, 2.56, z, false);
    put(new THREE.BoxGeometry(0.1, 0.22, 3.6), iron, -7.95, 3.78, -7.9, false);
    const yellow = new THREE.MeshStandardMaterial({ color: '#a8842a', roughness: 0.9 });
    for (let i = 0; i < 16; i++) put(new THREE.BoxGeometry(0.012, 0.09, 0.3), i % 2 ? yellow : rubber, -6.196, 1.29, -4.35 - i * 0.485, false);
    for (const z of [-5.4, -8, -10.7]) put(new THREE.BoxGeometry(0.06, 0.5, 0.22), rubber, -6.18, 0.85, z);
    for (const b of level.boxes) if (b.kind === 'wall' && b.max.y === 1.4) put(slab(b.max.x - b.min.x, 0.03, 0.31, 0.8), concrete, (b.min.x + b.max.x) / 2, 1.387, -20.125, false);
    // Cable ducts: a lip at every open end, so the way in reads from a distance
    const lip = new THREE.MeshStandardMaterial({ color: '#a9a59b', roughness: 0.95 });
    for (const z of level.concealed.slice(6)) for (const e of [z.minZ, z.maxZ]) {
      const x = (z.minX + z.maxX) / 2;
      put(new THREE.BoxGeometry(0.44, 0.05, 0.05), lip, x, 0.235, e); for (const s of [-1, 1]) put(new THREE.BoxGeometry(0.06, 0.24, 0.05), lip, x + s * 0.19, 0.12, e);
    }
    // Weeds along the walls and in the cracks
    const blade = new THREE.ConeGeometry(0.006, 1, 3); blade.translate(0, 0.5, 0);
    const weeds = new THREE.InstancedMesh(blade, new THREE.MeshStandardMaterial({ color: '#4d5c36', roughness: 1 }), 900), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < 900;) {
      const side = rnd(), x0 = side < 0.4 ? 7.55 + rnd() * 0.4 : side < 0.6 ? -7.6 + rnd() * 1.2 : 4.6 + rnd() * 0.9, z0 = side < 0.4 ? -2 - rnd() * 31 : side < 0.6 ? -28 - rnd() * 4 : -4 - rnd() * 15;
      for (let k = 0; k < 12; k++, i++) { q.setFromEuler(e.set((rnd() - 0.5) * 0.9, rnd() * 6, (rnd() - 0.5) * 0.9)); weeds.setMatrixAt(i, m.compose(new THREE.Vector3(x0 + (rnd() - 0.5) * 0.14, 0, z0 + (rnd() - 0.5) * 0.14), q, new THREE.Vector3(1, 0.06 + rnd() * 0.16, 1))); }
    }
    weeds.receiveShadow = true; scene.add(weeds);
    // Far beyond the road, one house with a light on
    const far = (color: string) => new THREE.MeshBasicMaterial({ color, fog: false }), hx = 2.6, hz = -48;
    put(new THREE.BoxGeometry(5, 6, 3), far('#10151d'), hx, 3, hz, false);
    const roof = put(new THREE.CylinderGeometry(0.1, 3.7, 2.2, 4, 1), far('#0c1017'), hx, 7.1, hz, false); roof.rotation.y = Math.PI / 4; roof.scale.z = 0.7;
    put(new THREE.PlaneGeometry(0.95, 1.15), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc271').multiplyScalar(1.7), fog: false }), hx - 0.6, 4.95, hz + 1.52, false);
    for (const [w, h] of [[0.95, 0.06], [0.06, 1.15]]) put(new THREE.PlaneGeometry(w, h), far('#10151d'), hx - 0.6, 4.95, hz + 1.54, false);
  }
  makeDen();
  // Litter
  const paper = new THREE.MeshStandardMaterial({ color: '#b9b3a4', roughness: 1, side: THREE.DoubleSide });
  for (let i = 0; i < 26; i++) {
    const side = rnd() > 0.5 ? 1 : -1, g = new THREE.PlaneGeometry(0.05 + rnd() * 0.12, 0.05 + rnd() * 0.1, 3, 3), a = g.attributes.position;
    for (let k = 0; k < a.count; k++) a.setZ(k, rnd() * 0.012);
    g.computeVertexNormals(); const p = put(g, paper, side * (maxX / 2 + rnd() * (maxX / 2 - 0.1)), 0.004, -1 - rnd() * 27, false); p.rotation.set(-Math.PI / 2, 0, rnd() * 6);
  }
  // City beyond the far fence
  const skyline = paint(1024, 384, (c) => {
    for (let x = 0; x < 1024;) { const w = 40 + rnd() * 50, h = 250 + rnd() * 125; c.fillStyle = '#19202b'; c.fillRect(x, 384 - h, w, h);
      for (let wx = x + 8; wx < x + w - 10; wx += 13) for (let wy = 392 - h; wy < 370; wy += 17) if (rnd() > 0.83) { c.fillStyle = rnd() > 0.3 ? '#c98c46' : '#6f7f99'; c.fillRect(wx, wy, 5, 7); } x += w + rnd() * 8; } });
  const city = new THREE.Mesh(new THREE.PlaneGeometry(46, 17), new THREE.MeshBasicMaterial({ map: skyline, transparent: true, fog: false })); city.position.set(0, 7, minZ - 21); scene.add(city);
  return {};
}
