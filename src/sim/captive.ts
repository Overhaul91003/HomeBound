import { CFG } from '../config';
import { distXZ, v, wrapAngle, yawTo, type Box, type Vec3 } from './geometry';

/** A crate with a kitten shut inside. `door` is where you stand to pull it open; `away` is how it runs once it's out. */
export interface CaptivePlan { crate: Box; door: Vec3; away: Vec3[] }
export type CaptiveEvent = 'cry' | 'creak' | 'free' | 'gone';
const C = CFG.captive;

/** The one other kitten. It can't be hurt and never leads a dog to you; getting it out is what's risky. */
export class Captive {
  state: 'trapped' | 'out' | 'gone' = 'trapped';
  events: CaptiveEvent[] = [];
  /** How far the crate door has been pulled, 0 to 1. */
  pull = 0;
  pos: Vec3; yaw: number; speed = 0;
  private cryIn = 2; private creakIn = 0; private leg = 0; private pause = C.look;
  constructor(readonly plan: CaptivePlan, freed = false) {
    const c = plan.crate; this.pos = v((c.min.x + c.max.x) / 2, 0, (c.min.z + c.max.z) / 2); this.yaw = yawTo(this.pos, plan.door);
    if (freed) { this.state = 'gone'; this.pull = 1; }
  }
  get freed() { return this.state !== 'trapped'; }
  /** One tick. Returns true when the crate creaks loudly enough to be heard. */
  update(dt: number, k: { pos: Vec3; pulling: boolean; meow: boolean }): boolean {
    if (this.state === 'trapped') {
      const near = distXZ(k.pos, this.pos);
      this.cryIn -= dt;
      // It answers if you call, and cries by itself now and then
      if (near < C.hear && k.meow) this.cryIn = Math.min(this.cryIn, 0.7);
      if (this.cryIn <= 0) { this.cryIn = C.cryEvery; if (near < C.hear && !k.pulling) this.events.push('cry'); }
      this.pull = Math.max(0, this.pull + (k.pulling ? dt / C.pull : -dt * C.slip));
      this.creakIn = k.pulling ? this.creakIn - dt : 0;
      if (this.pull >= 1) { this.pull = 1; this.state = 'out'; this.events.push('free'); return false; }
      if (k.pulling && this.creakIn <= 0) { this.creakIn = C.creakEvery; this.events.push('creak'); return true; }
      return false;
    }
    if (this.state === 'gone') return false;
    // One look at you, then it runs
    if (this.pause > 0) { this.pause -= dt; this.yaw = wrapAngle(this.yaw + wrapAngle(yawTo(this.pos, k.pos) - this.yaw) * Math.min(1, 6 * dt)); return false; }
    const to = this.plan.away[this.leg], d = distXZ(this.pos, to), step = C.run * dt; this.speed = C.run;
    this.yaw = wrapAngle(this.yaw + wrapAngle(yawTo(this.pos, to) - this.yaw) * Math.min(1, 12 * dt));
    if (d <= step) { if (++this.leg >= this.plan.away.length) { this.state = 'gone'; this.speed = 0; this.events.push('gone'); } return false; }
    this.pos = v(this.pos.x + ((to.x - this.pos.x) / d) * step, 0, this.pos.z + ((to.z - this.pos.z) / d) * step);
    return false;
  }
}
