import { CFG } from '../config';
import type { Noise, Target } from './dog';
import { clamp, distXZ, lineOfSight, v, wrapAngle, yawTo, type Box, type Vec3 } from './geometry';
import type { NavGrid } from './nav';
import { Person, type PersonPlan } from './people';

const G = CFG.grump, S = CFG.kind;
/** Someone who has a reason to stop: they can turn to you and find their way round parked cars. */
abstract class Stranger extends Person {
  private route: Vec3[] = []; private goal: Vec3 | null = null; private repath = 0;
  constructor(plan: PersonPlan, protected nav: NavGrid, protected boxes: Box[], rng: () => number) { super(plan, rng); }
  protected sees(t: Target, range: number, halfAngle = Math.PI) {
    return !t.concealed && distXZ(this.pos, t.pos) < range && Math.abs(wrapAngle(yawTo(this.pos, t.pos) - this.yaw)) < halfAngle &&
      lineOfSight(v(this.pos.x, 1.55, this.pos.z), v(t.pos.x, t.pos.y + t.height * 0.8, t.pos.z), this.boxes);
  }
  protected turn(to: Vec3, dt: number) { this.yaw = wrapAngle(this.yaw + clamp(wrapAngle(yawTo(this.pos, to) - this.yaw), -5 * dt, 5 * dt)); }
  protected stand(dt: number) { this.speed = Math.max(0, this.speed - 6 * dt); }
  /** Walk there; true once as close as they can get. */
  protected go(to: Vec3, pace: number, dt: number): boolean {
    this.repath -= dt;
    if (!this.goal || (this.repath <= 0 && distXZ(this.goal, to) > 0.2)) { this.goal = { ...to }; this.route = this.nav.path(this.pos, to); this.repath = 0.3; }
    while (this.route.length && distXZ(this.pos, this.route[0]) < 0.12) this.route.shift();
    const next = this.route[0];
    if (!next) { this.speed = 0; return true; }
    this.speed += clamp(pace - this.speed, -4 * dt, 4 * dt); this.turn(next, dt);
    const d = distXZ(this.pos, next), k = Math.min(1, (this.speed * dt) / d);
    this.pos = v(this.pos.x + (next.x - this.pos.x) * k, 0, this.pos.z + (next.z - this.pos.z) * k);
    return false;
  }
}

export type GrumpEvent = { kind: 'mutter' | 'shout' | 'stamp' | 'throw' | 'clatter' | 'satisfied' | 'giveUp'; at: Vec3 };
export type GrumpState = 'beat' | 'glare' | 'drive' | 'stamp' | 'throw';
export interface Missile { from: Vec3; to: Vec3; t: number }

/**
 * Someone who wants you gone. They never touch you: they get behind you, stamp and throw things near you, and what they
 * drive you towards does the rest. Always a glare and a shout first, and always slower than a sprinting kitten.
 */
export class Grump extends Stranger {
  state: GrumpState = 'beat';
  events: GrumpEvent[] = [];
  missile: Missile | null = null;
  private timer = 0; private aware = 0; private unseen = 0; private calm = 0; private patience = 0; private beside = 0; private stampIn = 0; private throwIn = 0; private end = 1; private wait = 0; private mutterIn = 1;
  private say(kind: GrumpEvent['kind'], at: Vec3 = this.pos) { this.events.push({ kind, at: { ...at, y: kind === 'stamp' || kind === 'clatter' ? 0.05 : 1.5 } }); }
  private leave(why: 'satisfied' | 'giveUp') { this.say(why); this.state = 'beat'; this.calm = G.calm; this.aware = 0; }
  get busy() { return this.state !== 'beat'; }
  /** The same person, back where they started, as if they had never seen you. */
  fresh() { return new Grump(this.plan, this.nav, this.boxes, this.rng); }
  private get home() { const [a, b] = this.plan.path; return v((a.x + b.x) / 2, 0, (a.z + b.z) / 2); }

  /** `towards` is where they'd like you to end up; `there` says you already are. `peace` holds while someone kind is looking after you. */
  update(dt: number, t: Target, towards: Vec3, there: boolean, noises: Noise[], peace: boolean) {
    this.calm = Math.max(0, this.calm - dt); this.stampIn -= dt; this.throwIn -= dt; this.timer -= dt; this.mutterIn -= dt;
    if (this.missile && (this.missile.t += dt / G.flight) >= 1) { this.say('clatter', this.missile.to); this.missile = null; }
    const d = distXZ(this.pos, t.pos), pose = this.pose, ease = Math.min(1, 9 * dt);
    pose.foot += ((this.state === 'stamp' ? 1 : 0) - pose.foot) * (this.state === 'stamp' ? ease : Math.min(1, 30 * dt));
    pose.arm += ((this.state === 'throw' || this.state === 'glare' ? 1 : this.state === 'drive' ? 0.45 : 0) - pose.arm) * ease;

    if (this.state === 'beat') {
      if (this.mutterIn <= 0) { this.mutterIn = 3.2 + this.rng() * 2; this.say('mutter'); }
      if (this.wait > 0) { this.wait -= dt; this.stand(dt); }
      else if (this.go(this.plan.path[this.end], this.plan.pace, dt)) { this.end = 1 - this.end; this.wait = 1 + this.rng() * 2; }
      if (peace) this.calm = G.calm; // nobody starts on you the moment a kind hand is gone
      // Up on a wall or in somebody's garden you're no business of theirs
      if (this.calm > 0 || there || Math.abs(t.pos.x) > 6.1) { this.aware = 0; return; }
      const seen = this.sees(t, G.see, 1.2), called = noises.some((n) => n.radius === CFG.noise.meow && distXZ(n.pos, this.pos) < G.hear);
      this.aware = called ? 1 : clamp(this.aware + (seen ? G.notice * (1.4 - d / G.see) * (t.crouched ? 0.5 : 1) : -0.4) * dt, 0, 1);
      if (this.aware >= 1) { this.state = 'glare'; this.timer = G.glare; this.patience = G.patience; this.unseen = 0; this.throwIn = 1.2; this.say('shout'); }
      return;
    }
    if (peace) { this.leave('giveUp'); return; }
    if (this.state === 'stamp' || this.state === 'throw' || this.state === 'glare') {
      this.stand(dt); this.turn(t.pos, dt);
      if (this.timer > 0) return;
      if (this.state === 'stamp') { this.say('stamp'); this.stampIn = G.stampEvery; }
      if (this.state === 'throw') {
        // It lands beyond you, never on you: the noise is meant to send you the other way
        const away = distXZ(t.pos, towards) || 1, to = v(t.pos.x + ((t.pos.x - towards.x) / away) * 0.7, 0, t.pos.z + ((t.pos.z - towards.z) / away) * 0.7);
        this.missile = { from: v(this.pos.x, 1.7, this.pos.z), to, t: 0 }; this.throwIn = G.throwEvery; this.say('throw');
      }
      this.state = 'drive';
      return;
    }
    // Driving
    if (there) { this.leave('satisfied'); return; }
    const seen = this.sees(t, G.see + 3);
    this.patience -= dt;
    this.unseen = seen ? 0 : this.unseen + dt;
    if (this.unseen > G.lose || this.patience <= 0 || distXZ(this.pos, this.home) > G.leash || d > G.see + 3) { this.leave('giveUp'); return; }
    const low = t.pos.y < 0.5;
    // They get round behind you first, and only stamp from the wrong side when they can't
    const ax = t.pos.x - this.pos.x, az = t.pos.z - this.pos.z, bx = towards.x - t.pos.x, bz = towards.z - t.pos.z;
    this.beside = d < G.stampAt ? this.beside + dt : 0;
    const lined = (ax * bx + az * bz) / (Math.hypot(ax, az) * Math.hypot(bx, bz) || 1) > 0.55;
    if (seen && low && d < G.stampAt && this.stampIn <= 0 && (lined || this.beside > 1.2)) { this.state = 'stamp'; this.timer = G.windUp; return; }
    if (seen && d > 2 && this.throwIn <= 0) { this.state = 'throw'; this.timer = G.windUp; return; }
    const off = distXZ(t.pos, towards) || 1, behind = v(t.pos.x + ((t.pos.x - towards.x) / off) * 0.7, 0, t.pos.z + ((t.pos.z - towards.z) / off) * 0.7);
    if ((d < 0.6 && lined) || this.go(behind, G.chase, dt)) { this.stand(dt); this.turn(t.pos, dt); }
  }
}

export type KindState = 'wait' | 'offer' | 'pet' | 'leave';
/** The one person who stops. They put food down, keep still, and stroke you if you let them. */
export class Kind extends Stranger {
  state: KindState = 'wait';
  events: ('offer' | 'pet' | 'leave')[] = [];
  private near = 0; private timer = 0;
  constructor(plan: PersonPlan, nav: NavGrid, boxes: Box[], rng: () => number, private away: Vec3) { super(plan, nav, boxes, rng); }
  get done() { return this.state === 'leave'; }
  get visible() { return !this.done || distXZ(this.pos, this.away) > 0.5; }
  /** True while they have an eye on you: nobody shouts at a kitten who is being looked after. */
  guards(p: Vec3) { return (this.state === 'offer' || this.state === 'pet') && distXZ(p, this.pos) < S.guard; }
  finish() { this.state = 'leave'; this.pos = { ...this.away }; }

  update(dt: number, t: Target, noises: Noise[], eating: boolean) {
    const d = distXZ(this.pos, t.pos);
    this.pose.crouch += ((this.state === 'offer' || this.state === 'pet' ? 1 : 0) - this.pose.crouch) * Math.min(1, 3 * dt);
    if (this.state === 'leave') { this.go(this.away, this.plan.pace, dt); return; }
    this.stand(dt);
    if (this.state === 'wait') {
      const called = noises.some((n) => n.radius === CFG.noise.meow && distXZ(n.pos, this.pos) < S.hear);
      if (called || this.sees(t, S.see)) { this.state = 'offer'; this.events.push('offer'); }
      return;
    }
    if (d < 5) this.turn(t.pos, dt);
    if (this.state === 'offer') {
      // They wait for you to settle beside them; eating their food counts
      this.near = d < S.touch && (eating || t.speed < 0.05) ? this.near + dt : Math.max(0, this.near - dt);
      if (this.near > S.settle) { this.state = 'pet'; this.timer = S.pet; this.events.push('pet'); }
      return;
    }
    this.timer -= dt; this.pose.arm = Math.min(0.6, this.pose.arm + dt);
    if (this.timer <= 0) { this.state = 'leave'; this.pose.arm = 0; this.events.push('leave'); }
  }
}
