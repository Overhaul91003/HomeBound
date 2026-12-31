import { distXZ, inZone, v, type Box, type Vec3, type Zone } from './geometry';

const CELL = 0.2;

/** Walkability grid for a dog-sized body, with breadth-first search over the reachable area. */
export class NavGrid {
  readonly cols: number; readonly rows: number;
  private blocked: Uint8Array;
  constructor(boxes: Box[], private bounds: Zone, radius = 0.22, low = 0.1, high = 0.6, offLimits: Zone[] = []) {
    this.cols = Math.round((bounds.maxX - bounds.minX) / CELL);
    this.rows = Math.round((bounds.maxZ - bounds.minZ) / CELL);
    this.blocked = new Uint8Array(this.cols * this.rows);
    const solid = boxes.filter((b) => b.min.y < high && b.max.y > low);
    for (let i = 0; i < this.blocked.length; i++) {
      const p = this.centre(i);
      if (offLimits.some((z) => inZone(p, z)) || p.x - radius < bounds.minX || p.x + radius > bounds.maxX || p.z - radius < bounds.minZ || p.z + radius > bounds.maxZ ||
        solid.some((b) => p.x > b.min.x - radius && p.x < b.max.x + radius && p.z > b.min.z - radius && p.z < b.max.z + radius))
        this.blocked[i] = 1;
    }
  }
  centre(i: number): Vec3 {
    return v(this.bounds.minX + ((i % this.cols) + 0.5) * CELL, 0, this.bounds.minZ + (Math.floor(i / this.cols) + 0.5) * CELL);
  }
  isFree(p: Vec3): boolean {
    const c = Math.floor((p.x - this.bounds.minX) / CELL), r = Math.floor((p.z - this.bounds.minZ) / CELL);
    return c >= 0 && r >= 0 && c < this.cols && r < this.rows && !this.blocked[r * this.cols + c];
  }
  private nearestFree(p: Vec3): number {
    let best = -1, bd = Infinity;
    for (let i = 0; i < this.blocked.length; i++) {
      if (this.blocked[i]) continue;
      const d = distXZ(p, this.centre(i));
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  clearLine(a: Vec3, b: Vec3): boolean {
    const n = Math.max(1, Math.ceil(distXZ(a, b) / (CELL / 2)));
    for (let i = 0; i <= n; i++) if (!this.isFree(v(a.x + ((b.x - a.x) * i) / n, 0, a.z + ((b.z - a.z) * i) / n))) return false;
    return true;
  }
  /** Path to the reachable cell closest to `to`; it may stop short when the target is somewhere a dog can't fit. */
  path(from: Vec3, to: Vec3): Vec3[] {
    const start = this.nearestFree(from);
    if (start < 0) return [];
    const prev = new Int32Array(this.blocked.length).fill(-2);
    const queue = [start];
    prev[start] = -1;
    let best = start, bd = distXZ(this.centre(start), to);
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q], d = distXZ(this.centre(i), to);
      if (d < bd - 1e-6) { bd = d; best = i; }
      const c = i % this.cols, r = Math.floor(i / this.cols);
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nc = c + dc, nr = r + dr, n = nr * this.cols + nc;
        if (nc < 0 || nr < 0 || nc >= this.cols || nr >= this.rows || this.blocked[n] || prev[n] !== -2) continue;
        prev[n] = i;
        queue.push(n);
      }
    }
    const raw: Vec3[] = [];
    for (let i = best; i !== -1; i = prev[i]) raw.push(this.centre(i));
    raw.reverse();
    // Straighten the staircase into direct runs
    const out: Vec3[] = [];
    for (let i = 0; i < raw.length - 1;) {
      let j = raw.length - 1;
      while (j > i + 1 && !this.clearLine(raw[i], raw[j])) j--;
      out.push(raw[j]);
      i = j;
    }
    return out.length ? out : raw;
  }
}
