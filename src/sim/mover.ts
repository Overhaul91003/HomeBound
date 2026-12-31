import RAPIER from '@dimforge/rapier3d-compat';
import { CFG } from '../config';
import type { Ramp } from './alley';
import { v, type Box, type Vec3 } from './geometry';

const K = CFG.kitten;

/** Kitten-sized capsule that slides, steps and crawls through static boxes. Rapier is used for nothing else. */
export class KittenMover {
  crouched = false; grounded = true;
  private world: RAPIER.World; private col: RAPIER.Collider; private cc: RAPIER.KinematicCharacterController;
  private shells: RAPIER.Collider[] = [];
  private constructor(boxes: Box[], spawn: Vec3, ramps: Ramp[]) {
    this.world = new RAPIER.World({ x: 0, y: 0, z: 0 });
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(50, 0.5, 50).setTranslation(0, -0.5, 0));
    for (const b of boxes)
      this.world.createCollider(RAPIER.ColliderDesc.cuboid((b.max.x - b.min.x) / 2, (b.max.y - b.min.y) / 2, (b.max.z - b.min.z) / 2)
        .setTranslation((b.max.x + b.min.x) / 2, (b.max.y + b.min.y) / 2, (b.max.z + b.min.z) / 2));
    for (const r of ramps) {
      const run = Math.abs(r.x1 - r.x0), rise = r.y1 - r.y0, len = Math.hypot(run, rise), tilt = Math.atan2(rise, r.x1 - r.x0), a = tilt / 2;
      const rotation = { x: 0, y: 0, z: Math.sin(a), w: Math.cos(a) }, side = r.x1 > r.x0 ? 1 : -1;
      const slab = (half: number, up: number, z: number, thick: number) => this.world.createCollider(RAPIER.ColliderDesc.cuboid(len / 2, half, thick)
        .setTranslation((r.x0 + r.x1) / 2 - Math.sin(tilt) * up * side, (r.y0 + r.y1) / 2 + Math.cos(tilt) * up * side, z).setRotation(rotation));
      slab(0.06, -0.06, (r.z0 + r.z1) / 2, (r.z1 - r.z0) / 2);
      for (const z of [r.z0, r.z1]) slab(0.45, 0.45, z, 0.025);
    }
    this.col = this.world.createCollider(this.desc(K.standHeight));
    this.cc = this.world.createCharacterController(0.008);
    this.cc.enableAutostep(0.05, 0.03, false);
    this.cc.enableSnapToGround(0.03);
    this.teleport(spawn);
  }
  static async create(boxes: Box[], spawn: Vec3, ramps: Ramp[] = []) { await RAPIER.init(); return new KittenMover(boxes, spawn, ramps); }

  /** Something that wasn't in the way before, such as a gate that has shut. */
  block(b: Box): () => void {
    const c = this.world.createCollider(RAPIER.ColliderDesc.cuboid((b.max.x - b.min.x) / 2, (b.max.y - b.min.y) / 2, (b.max.z - b.min.z) / 2)
      .setTranslation((b.max.x + b.min.x) / 2, (b.max.y + b.min.y) / 2, (b.max.z + b.min.z) / 2)); this.world.step();
    return () => { this.world.removeCollider(c, false); this.world.step(); };
  }

  /** Put solid bodies where the nearest vehicles are, leaving the crawl space beneath them open. */
  vehicles(list: { x: number; z: number; length: number; half: number; height: number }[]) {
    while (this.shells.length < list.length) this.shells.push(this.world.createCollider(RAPIER.ColliderDesc.cuboid(1, 1, 1)));
    this.shells.forEach((s, i) => {
      const c = list[i];
      if (!c) { s.setTranslation({ x: 0, y: -50, z: 0 }); return; }
      s.setHalfExtents({ x: c.length / 2, y: (c.height - 0.19) / 2, z: c.half }); s.setTranslation({ x: c.x, y: (c.height + 0.19) / 2, z: c.z });
    });
  }

  private desc(h: number) { return RAPIER.ColliderDesc.capsule(h / 2 - K.radius, K.radius); }
  get height() { return this.crouched ? K.crouchHeight : K.standHeight; }
  get feet(): Vec3 { const t = this.col.translation(); return v(t.x, t.y - this.height / 2, t.z); }

  teleport(p: Vec3) { this.col.setTranslation({ x: p.x, y: p.y + this.height / 2, z: p.z }); this.world.step(); }

  /** Returns false when there's no headroom to stand up. */
  setCrouched(on: boolean): boolean {
    if (on === this.crouched) return true;
    const f = this.feet, h = on ? K.crouchHeight : K.standHeight;
    const shape = new RAPIER.Capsule(h / 2 - K.radius, K.radius);
    const centre = { x: f.x, y: f.y + h / 2 + 0.012, z: f.z };
    if (!on && this.world.intersectionWithShape(centre, { x: 0, y: 0, z: 0, w: 1 }, shape, undefined, undefined, this.col)) return false;
    this.col.setShape(shape);
    this.crouched = on;
    this.col.setTranslation({ x: f.x, y: f.y + h / 2, z: f.z });
    this.world.step();
    return true;
  }
  move(dx: number, dy: number, dz: number): Vec3 {
    this.cc.computeColliderMovement(this.col, { x: dx, y: dy, z: dz });
    this.grounded = this.cc.computedGrounded();
    const m = this.cc.computedMovement(), t = this.col.translation();
    this.col.setTranslation({ x: t.x + m.x, y: t.y + m.y, z: t.z + m.z });
    this.world.step();
    return v(m.x, m.y, m.z);
  }
}
