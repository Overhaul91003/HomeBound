import { CFG } from '../config';
import { clamp, distXZ, v, wrapAngle, yawTo, type Vec3 } from './geometry';
import type { HomePlan } from './gardens';
import { Person } from './people';

const H = CFG.home;
/** away: still in the dog's garden. quiet: the door is shut. The rest is one person being very patient. */
export type HomeState = 'away' | 'quiet' | 'opening' | 'bring' | 'back' | 'wait' | 'kneel' | 'hand' | 'touch' | 'lift' | 'carry';
export type HomeEvent = 'creak' | 'gateGives' | 'gate' | 'callOut' | 'lamp' | 'doorOpens' | 'giveRoom' | 'foodDown' | 'stepBack' | 'kneels' | 'tooFast' | 'hissedAt' | 'bolted' | 'falter' | 'nearlyThere' | 'remind' | 'touched' | 'lifted' | 'home';
/** What the kitten is doing, as far as someone watching it could tell. */
export interface Guest { pos: Vec3; speed: number; vel: { x: number; z: number }; meow: boolean; hiss: boolean; sprint: boolean; eating: boolean; dishEmpty: boolean; /** Too full to eat. */ full: boolean; /** Tried the dish anyway. */ sniffed: boolean; fear: number }

/**
 * The person in the lit house. Nothing here can hurt you and nothing can be failed: hurrying, hissing or running only makes
 * them wait. The one thing in the way is the kitten's own fear, which grows with every step closer and fades when it's still.
 */
export class Home extends Person {
  state: HomeState = 'away';
  events: HomeEvent[] = [];
  /** How far the door and the gate have swung, 0 shut to 1 open. */
  door = 0; gate = 0;
  /** True once the gate has been pushed far enough to squeeze through. */
  opened = false;
  /** Seconds they still hold still, because you startled each other. */
  hold = 0;
  private creakIn = 0;
  private timer = 0; private still = 0; private last = Infinity; private falterIn = 0; private told = false; private company = 0; private remindIn: number = H.remindEvery;
  constructor(readonly at: HomePlan, rng: () => number) {
    super({ look: at.look, shade: at.shade, pace: 0.8, path: [at.inside, at.step] }, rng); this.yaw = Math.PI;
  }
  get safe() { return this.state !== 'away'; }
  get visible() { return this.door > 0; }
  get lamp() { return this.safe && this.state !== 'quiet'; }
  get served() { return this.state === 'back' || this.state === 'wait' || this.state === 'kneel' || this.state === 'hand' || this.state === 'touch' || this.state === 'lift' || this.state === 'carry'; }
  /** True while they have you in their arms and your paws are off the ground. */
  get carrying() { return this.state === 'lift' || this.state === 'carry'; }
  /** Where the kitten is while it's being held. `from` is where it was picked up. */
  held(from: Vec3): Vec3 {
    const k = this.state === 'lift' ? clamp(this.timer / H.lift, 0, 1) : 1, e = k * k * (3 - 2 * k), s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    const x = this.pos.x - s * 0.34, z = this.pos.z - c * 0.34;
    return v(from.x + (x - from.x) * e, from.y + (this.pos.y + 1.12 - from.y) * e, from.z + (z - from.z) * e);
  }
  private enter(s: HomeState) { this.state = s; this.timer = 0; this.still = 0; this.told = false; this.last = Infinity; this.company = 0; this.remindIn = H.remindEvery; }
  /** One tick of the gate, with a kitten leaning on it or not. Returns true each time it creaks. */
  lean(dt: number, on: boolean): boolean {
    if (this.opened || this.safe) return false;
    this.gate = clamp(this.gate + (on ? dt / H.push : -dt * H.pushBack), 0, 1);
    if (this.gate >= 1) { this.opened = true; this.events.push('gateGives'); }
    this.creakIn = on ? this.creakIn - dt : 0;
    if (!on || this.creakIn > 0) return false;
    this.creakIn = H.creakEvery; this.events.push('creak'); return true;
  }
  /** The gate shuts behind you, and that is the end of the danger. */
  arrive(quietly = false) { this.enter('quiet'); if (quietly) this.gate = 0; else this.events.push('gate'); }
  /** Walk in a straight line, facing the way they go or keeping their eyes on `watch`. True on arrival. */
  private to(p: Vec3, pace: number, dt: number, watch?: Vec3): boolean {
    const d = distXZ(this.pos, p); this.look(watch ?? p, d < 0.05 && !watch ? 0 : dt);
    if (d < 0.02) { this.speed = 0; return true; }
    this.speed = Math.min(pace, this.speed + 2.5 * dt); const k = Math.min(1, (this.speed * dt) / d);
    this.pos = v(this.pos.x + (p.x - this.pos.x) * k, this.pos.y + (p.y - this.pos.y) * k, this.pos.z + (p.z - this.pos.z) * k);
    return false;
  }
  private look(p: Vec3, dt: number, rate = 3) { this.yaw = wrapAngle(this.yaw + clamp(wrapAngle(yawTo(this.pos, p) - this.yaw), -rate * dt, rate * dt)); }

  /** One tick. Returns how much the kitten's Fear changes. */
  update(dt: number, k: Guest): number {
    this.timer += dt; this.falterIn = Math.max(0, this.falterIn - dt);
    if (this.safe) this.gate = Math.max(0, this.gate - dt / H.gateTime);
    const open = this.state !== 'away' && this.state !== 'quiet' && (this.state !== 'opening' || this.timer > H.doorAt);
    this.door = clamp(this.door + (open ? dt : -dt) / H.doorTime, 0, 1);
    const ease = (now: number, want: number, rate: number) => now + (want - now) * Math.min(1, rate * dt), pose = this.pose;
    const low = this.state === 'kneel' || this.state === 'hand' || this.state === 'touch' || (this.state === 'bring' && this.still > 0);
    pose.crouch = ease(pose.crouch, low ? 1 : 0, 2.6);
    pose.arm = ease(pose.arm, this.hold > 0 ? 0 : this.state === 'hand' || this.state === 'touch' ? H.reachOut : this.carrying ? 0.42 : 0, 2.6);
    pose.reach = ease(pose.reach, this.hold <= 0 && (this.state === 'hand' || this.state === 'touch') ? 1 : 0, 2);
    if (this.state === 'away') return 0;

    // Never leave anyone standing about wondering what to do
    if (this.state === 'quiet' || this.state === 'bring' || this.state === 'wait' || this.state === 'hand') {
      this.remindIn = k.eating ? H.remindEvery : this.remindIn - dt;
      if (this.remindIn <= 0) { this.remindIn = H.remindEvery; this.events.push('remind'); }
    }
    const near = distXZ(k.pos, this.pos), calm = -(k.speed < 0.05 ? H.stillCalm : H.calm) * dt;
    if (this.state === 'quiet') {
      if (k.meow) { this.enter('opening'); this.events.push('lamp'); }
      else if (this.timer > H.callAfter && !this.told) { this.told = true; this.events.push('callOut'); }
      return calm;
    }
    // Startling each other: they stop where they are and give you a moment
    const wary = this.state !== 'opening' && !this.carrying && this.state !== 'touch';
    if (wary) {
      const closing = ((this.pos.x - k.pos.x) * k.vel.x + (this.pos.z - k.pos.z) * k.vel.z) / (near || 1);
      if (k.hiss && near < H.hissRange) { if (this.hold <= 0) this.events.push('hissedAt'); this.hold = H.hissHold; }
      else if (closing > H.rush && near < H.rushRange) { if (this.hold <= 0) this.events.push('tooFast'); this.hold = H.rushHold; }
      if (k.sprint && k.speed > 2 && closing < 0 && near > H.bolt && (this.state === 'wait' || this.state === 'kneel' || this.state === 'hand')) { this.events.push('bolted'); this.enter('back'); return H.boltFear; }
      if (this.hold > 0) { this.hold -= dt; this.speed = 0; this.look(k.pos, dt); this.last = distXZ(k.pos, this.at.hand); return calm; }
    }
    switch (this.state) {
      case 'opening':
        if (this.timer - dt <= H.doorAt && this.timer > H.doorAt) this.events.push('doorOpens');
        if (this.timer > H.doorAt + H.doorTime * 0.7 && this.to(this.at.step, 0.8, dt) && this.timer > H.doorAt + 3) this.enter('bring');
        return 0;
      case 'bring':
        // They won't put it down on top of you
        if (this.still === 0 && distXZ(k.pos, this.at.serve) < H.room) { this.speed = 0; this.look(k.pos, dt); if (!this.told && this.timer > 1) { this.told = true; this.events.push('giveRoom'); } return calm; }
        if (this.still === 0 && !this.to(this.at.serve, 0.6, dt, k.pos)) return calm;
        this.still += dt; this.look(v(this.at.serve.x, 0, this.at.serve.z + 1), dt);
        if (this.still > H.serve) { this.events.push('foodDown'); this.enter('back'); }
        return calm;
      case 'back':
        if (this.to(this.at.step, 0.5, dt, k.pos)) { this.events.push('stepBack'); this.enter('wait'); }
        return calm;
      case 'wait':
        this.look(k.pos, dt);
        // Eating counts, and so does simply staying near the dish for a while
        this.still = !k.eating && k.speed < 0.05 && distXZ(k.pos, this.at.dish) < H.settleRange ? this.still + dt : 0;
        // So does being about without eating, sooner if you have no room for it. The meal is never a condition
        if (!k.eating && Math.min(near, distXZ(k.pos, this.at.dish)) < H.companyRange) this.company += dt;
        if (k.sniffed || this.company > (k.full ? H.settle : H.company) || (k.dishEmpty && !k.eating ? this.still > 0.6 : this.still > H.settle)) { this.enter('kneel'); this.events.push('kneels'); }
        return calm;
      case 'kneel':
        this.look(k.pos, dt); if (this.to(this.at.kneel, 0.4, dt, k.pos) && this.timer > H.kneel) this.enter('hand');
        return k.fear < H.startFear ? 20 * dt : 0;
      case 'hand': {
        const d = distXZ(k.pos, this.at.hand), step = this.last === Infinity ? 0 : this.last - d; this.last = d;
        this.look(k.pos, dt, 0.6);
        if ((d < H.touch || near < H.touch) && k.speed < 0.05) {
          if (k.fear < H.brave) { this.enter('touch'); this.events.push('touched'); return 0; }
          if (!this.told) { this.told = true; this.events.push('nearlyThere'); }
        }
        if (k.speed < 0.05) return calm;
        const fright = Math.max(0, step) * (k.speed > 0.8 ? H.trotFear : H.sneakFear);
        if (k.fear + fright >= H.falterAt && step > 0 && this.falterIn === 0) { this.falterIn = 2; this.events.push('falter'); }
        return fright;
      }
      case 'touch':
        if (this.timer > H.stroke) { this.enter('lift'); this.events.push('lifted'); }
        return -45 * dt;
      case 'lift':
        if (this.timer >= H.lift) this.enter('carry');
        return -45 * dt;
      case 'carry':
        this.look(this.at.inside, dt, 1.7);
        if (Math.abs(wrapAngle(yawTo(this.pos, this.at.inside) - this.yaw)) < 0.25 || this.speed > 0) { if (this.to(this.at.inside, 0.75, dt)) this.events.push('home'); }
        return -45 * dt;
    }
  }
}
