export interface Vec3 { x: number; y: number; z: number }
export type Kind = 'wall' | 'crate' | 'metal' | 'car' | 'tyre' | 'cardboard' | 'fence' | 'wood' | 'concrete' | 'rail' | 'hedge';
/** `hidden` boxes are solid but not drawn: a model stands in their place. */
export interface Box { min: Vec3; max: Vec3; kind: Kind; hidden?: boolean }
export interface Zone { minX: number; maxX: number; minZ: number; maxZ: number }

export const v = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
export const distXZ = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.z - b.z);
export const inZone = (p: Vec3, z: Zone) => p.x >= z.minX && p.x <= z.maxX && p.z >= z.minZ && p.z <= z.maxZ;
export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Yaw 0 looks down -Z, matching three.js cameras. */
export const yawTo = (from: Vec3, to: Vec3) => Math.atan2(-(to.x - from.x), -(to.z - from.z));
export const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export function segmentHitsBox(a: Vec3, b: Vec3, box: Box): boolean {
  let t0 = 0, t1 = 1;
  for (const k of ['x', 'y', 'z'] as const) {
    const d = b[k] - a[k];
    if (Math.abs(d) < 1e-9) {
      if (a[k] <= box.min[k] || a[k] >= box.max[k]) return false;
      continue;
    }
    let lo = (box.min[k] - a[k]) / d, hi = (box.max[k] - a[k]) / d;
    if (lo > hi) [lo, hi] = [hi, lo];
    t0 = Math.max(t0, lo); t1 = Math.min(t1, hi);
    if (t0 >= t1) return false;
  }
  return true;
}
export const lineOfSight = (a: Vec3, b: Vec3, boxes: Box[]) => !boxes.some((x) => segmentHitsBox(a, b, x));
