import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Traffic, Vehicle } from '../sim/traffic';

const PAINT = ['#2c3541', '#4e1916', '#565a5c', '#141d29', '#383628', '#17181b'];
const glowMap = () => {
  const el = document.createElement('canvas'); el.width = el.height = 64; const c = el.getContext('2d')!, g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(el);
};
const beamMap = () => {
  const el = document.createElement('canvas'); el.width = 64; el.height = 128; const c = el.getContext('2d')!;
  for (const x of [20, 44]) { const g = c.createRadialGradient(x, 6, 2, x, 40, 74); g.addColorStop(0, 'rgba(255,238,200,.55)'); g.addColorStop(0.5, 'rgba(255,238,200,.16)'); g.addColorStop(1, 'rgba(255,238,200,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 128); }
  return new THREE.CanvasTexture(el);
};
type Part = { geometry: THREE.BufferGeometry; material: THREE.MeshStandardMaterial };
interface Shown { root: THREE.Group; tail: THREE.SpriteMaterial; body: THREE.Material; kind: string }

/** Draws every vehicle in the street. Headlights show through the haze long before the car does. */
export class VehiclesView {
  readonly root = new THREE.Group();
  private parts: { car: Part[]; van: Part[] }; private shown = new Map<number, Shown>(); private spare: Shown[] = [];
  private glow = glowMap(); private beam = new THREE.MeshBasicMaterial({ map: beamMap(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  private head = new THREE.SpriteMaterial({ map: this.glow, color: '#fff0cf', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0.9 });
  private beamShape = new THREE.PlaneGeometry(3.4, 9).rotateX(-Math.PI / 2).rotateY(Math.PI);

  constructor(car: THREE.Object3D) { this.parts = { car: this.joinCar(car), van: this.buildVan() }; }

  /** One mesh per material instead of thirteen loose ones. */
  private joinCar(model: THREE.Object3D): Part[] {
    const by = new Map<string, { m: THREE.MeshStandardMaterial; g: THREE.BufferGeometry[] }>();
    model.updateMatrixWorld(true);
    model.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const m = o.material as THREE.MeshStandardMaterial, g = (o.geometry as THREE.BufferGeometry).clone().applyMatrix4(o.matrixWorld);
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
      const e = by.get(m.name) ?? { m, g: [] }; e.g.push(g.index ? g.toNonIndexed() : g); by.set(m.name, e);
    });
    return [...by.values()].map(({ m, g }) => {
      const geometry = mergeGeometries(g)!; geometry.scale(1.1, 1.3, 1.27); geometry.translate(0, 0.04, 0);
      const material = m.clone(); material.color.multiplyScalar(m.name === 'Headlights' || m.name === 'TailLights' ? 1 : 0.45); material.roughness = Math.min(0.5, m.roughness);
      if (m.name === 'LightBlue') material.name = 'paint';
      return { geometry, material };
    });
  }
  private buildVan(): Part[] {
    const mat = (name: string, color: string, roughness: number, metalness = 0) => { const m = new THREE.MeshStandardMaterial({ color, roughness, metalness }); m.name = name; return m; };
    const side = (pts: [number, number][], width: number, bevel: number) => {
      const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(-z, y)));
      const g = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 });
      return g.translate(0, 0, -(width - bevel * 2) / 2).rotateY(Math.PI / 2);
    };
    const wheels: THREE.BufferGeometry[] = [];
    for (const x of [-0.82, 0.82]) for (const z of [-1.55, 1.55]) wheels.push(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 20).rotateZ(Math.PI / 2).translate(x, 0.34, z));
    return [
      { geometry: side([[-2.42, 0.3], [-2.42, 2.1], [1.1, 2.1], [1.75, 1.32], [2.38, 1.12], [2.42, 0.3]], 1.86, 0.05), material: mat('paint', '#8b8d8c', 0.45) },
      { geometry: mergeGeometries([side([[1.12, 1.98], [1.17, 2.06], [1.8, 1.32], [1.72, 1.32]], 1.66, 0.02), side([[0.35, 1.32], [0.35, 1.9], [1.08, 1.9], [1.58, 1.32]], 1.98, 0.01)])!, material: mat('Windows', '#0c1016', 0.1, 0.2) },
      { geometry: mergeGeometries(wheels)!, material: mat('Black', '#121214', 0.9) },
      { geometry: mergeGeometries([-0.72, 0.72].map((x) => new THREE.BoxGeometry(0.28, 0.16, 0.05).translate(x, 0.8, 2.46)))!, material: mat('Headlights', '#fff2d8', 0.3) },
      { geometry: mergeGeometries([-0.82, 0.82].map((x) => new THREE.BoxGeometry(0.12, 0.34, 0.05).translate(x, 0.95, -2.46)))!, material: mat('TailLights', '#7a1a14', 0.4) },
    ];
  }
  private build(c: Vehicle): Shown {
    const root = new THREE.Group(); let body!: THREE.Material;
    for (const p of this.parts[c.kind]) {
      const m = p.material.name === 'paint' ? p.material.clone() : p.material;
      if (p.material.name === 'paint') body = m;
      if (m.name === 'Headlights') { m.emissive.set('#ffe9bd'); m.emissiveIntensity = 2.5; }
      if (m.name === 'TailLights') { m.emissive.set('#ff2a18'); m.emissiveIntensity = 0.9; }
      const o = new THREE.Mesh(p.geometry, m); o.castShadow = o.receiveShadow = true; root.add(o);
    }
    const tail = new THREE.SpriteMaterial({ map: this.glow, color: '#ff3a22', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const y = c.kind === 'van' ? 0.8 : 0.72, z = c.length / 2;
    for (const x of [-0.66, 0.66]) {
      const h = new THREE.Sprite(this.head); h.position.set(x, y, z + 0.06); h.scale.setScalar(0.95); root.add(h);
      const t = new THREE.Sprite(tail); t.position.set(x, y + 0.1, -z - 0.06); t.scale.setScalar(0.5); root.add(t);
    }
    const beam = new THREE.Mesh(this.beamShape, this.beam); beam.position.set(0, 0.03, z + 4.3); beam.renderOrder = 2; root.add(beam);
    this.root.add(root);
    return { root, tail, body, kind: c.kind };
  }
  update(t: Traffic | null) {
    const live = new Set(t?.cars.map((c) => c.id));
    for (const [id, s] of this.shown) if (!live.has(id)) { s.root.visible = false; this.spare.push(s); this.shown.delete(id); }
    for (const c of t?.cars ?? []) {
      const lane = t!.road.lanes[c.lane];
      let s = this.shown.get(c.id);
      if (!s) {
        const i = this.spare.findIndex((x) => x.kind === c.kind);
        s = i >= 0 ? this.spare.splice(i, 1)[0] : this.build(c);
        s.root.visible = true; (s.body as THREE.MeshStandardMaterial).color.set(PAINT[c.colour]); this.shown.set(c.id, s);
      }
      s.root.position.set(c.x, 0, lane.z); s.root.rotation.y = (lane.dir * Math.PI) / 2;
      s.tail.opacity = c.speed < lane.speed * 0.8 ? 1 : 0.4;
    }
  }
}
