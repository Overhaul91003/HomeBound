import * as THREE from 'three';
import { CFG } from '../config';
import type { Knock } from '../sim/alley';

/** A paint tin that tips off its ledge, bounces and rolls to where it crashes. */
export class TinView {
  readonly root = new THREE.Group();
  constructor(private knock: Knock) {
    const metal = new THREE.MeshStandardMaterial({ color: '#9ea3a6', roughness: 0.4, metalness: 0.8 }), paint = new THREE.MeshStandardMaterial({ color: '#a63f2b', roughness: 0.55 });
    const add = (r: number, h: number, y: number, m: THREE.Material) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 28), m); o.position.y = y; o.castShadow = o.receiveShadow = true; this.root.add(o); };
    add(0.07, 0.15, 0, metal); add(0.0712, 0.085, 0, paint); add(0.074, 0.008, 0.074, metal); add(0.074, 0.008, -0.074, metal);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.0025, 6, 24, Math.PI), metal); handle.position.y = 0.04; handle.rotation.x = 0.5; this.root.add(handle);
    this.update(null);
  }
  update(t: number | null) {
    const { at, lands } = this.knock, k = t === null ? 0 : Math.min(1, t / CFG.knock.fallTime);
    // Falls in the first part, then bounces along the ground
    const fall = Math.min(1, k / 0.36), roll = Math.max(0, (k - 0.36) / 0.64);
    const y = at.y * (1 - fall * fall) + Math.abs(Math.sin(roll * Math.PI * 3)) * 0.22 * (1 - roll);
    const along = fall * 0.16 + roll * 0.84;
    this.root.position.set(at.x + (lands.x - at.x) * along, y + 0.078, at.z + (lands.z - at.z) * along);
    this.root.rotation.set(0, Math.atan2(lands.x - at.x, lands.z - at.z), 0);
    this.root.rotateX(k === 0 ? 0 : (Math.PI / 2) * Math.min(1, k * 4) + along * 14 - (k === 1 ? (14 % Math.PI) : 0));
  }
}
