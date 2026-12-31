import { CFG } from '../config';
import { Dog, type DogTraits, type Noise, type Target } from './dog';
import { clamp, distXZ, v, wrapAngle, yawTo, type Box, type Vec3 } from './geometry';
import type { NavGrid } from './nav';
import type { Traffic } from './traffic';

export type PersonLook = 'suit' | 'hoodie' | 'casual' | 'dress' | 'coat';
/** Someone walking back and forth along `path`. `crossAt` is the step on which they need the crossing to say walk. */
export interface PersonPlan { look: PersonLook; shade: number; path: Vec3[]; pace: number; crossAt?: number }

/** Someone with a short beat between two points, and no patience. */
export type GrumpPlan = PersonPlan;

/** An ordinary passer-by. They have somewhere to be, and it isn't here. */
export class Person {
  pos: Vec3; yaw: number; speed = 0;
  /** How far a foot is raised, an arm lifted or the knees bent, 0 to 1. Only the view uses it. */
  readonly pose = { foot: 0, arm: 0, crouch: 0, /** Leaning down with an open hand, towards something small. */ reach: 0 };
  private leg = 1; private way: 1 | -1 = 1; private pause = 0;
  constructor(readonly plan: PersonPlan, protected rng: () => number = Math.random, start = 0) {
    this.pos = { ...plan.path[0] }; this.yaw = yawTo(plan.path[0], plan.path[1]);
    const a = plan.path[0], b = plan.path[1];
    if (plan.crossAt === undefined) this.pos = v(a.x + (b.x - a.x) * start, a.y + (b.y - a.y) * start, a.z + (b.z - a.z) * start);
  }
  /** Turn round at an end, or on to the next point. */
  private next() {
    const n = this.plan.path.length;
    if (this.leg + this.way < 0 || this.leg + this.way >= n) { this.way = this.way === 1 ? -1 : 1; this.pause = 2 + this.rng() * 5; }
    this.leg += this.way;
  }
  step(dt: number, traffic: Traffic | null, hold = false) {
    this.pause = Math.max(0, this.pause - dt);
    const to = this.plan.path[this.leg], from = this.leg - this.way, d = distXZ(this.pos, to);
    const crossing = this.plan.crossAt !== undefined && Math.min(from, this.leg) === this.plan.crossAt;
    const atKerb = crossing && distXZ(this.pos, this.plan.path[from]) < 0.1;
    const wait = hold || this.pause > 0 || (atKerb && traffic !== null && traffic.walkLeft < d / this.plan.pace - 2.5);
    if (atKerb && wait) this.speed = 0; // stop dead at the kerb, never a step past it
    const want = wait ? 0 : this.plan.pace;
    this.speed += clamp(want - this.speed, -4 * dt, 3 * dt);
    if (this.speed < 0.01) { this.speed = 0; if (wait) return; }
    this.yaw = wrapAngle(this.yaw + clamp(wrapAngle(yawTo(this.pos, to) - this.yaw), -4 * dt, 4 * dt));
    const k = d < 1e-6 ? 1 : Math.min(1, (this.speed * dt) / d);
    this.pos = v(this.pos.x + (to.x - this.pos.x) * k, this.pos.y + (to.y - this.pos.y) * k, this.pos.z + (to.z - this.pos.z) * k);
    if (k >= 1) this.next();
  }
}

const L = CFG.lead;
/** A dog out for a walk. It hunts like any other, but only as far as its lead lets it. */
export class LeadDog extends Dog {
  owner: Person;
  constructor(private walk: PersonPlan, nav: NavGrid, boxes: Box[], rng: () => number, traits: DogTraits) {
    super(v(walk.path[0].x, 0, walk.path[0].z), walk.path, nav, boxes, rng, traits);
    this.owner = new Person(walk, rng); this.pos = this.heel();
  }
  private heel(): Vec3 {
    const { pos: p, yaw } = this.owner, s = Math.sin(yaw), c = Math.cos(yaw);
    return v(p.x - s * 0.7 + c * 0.45, 0, p.z - c * 0.7 - s * 0.45);
  }
  override reset() {
    this.owner = new Person(this.walk, this.rng);
    super.reset(this.heel());
  }
  override makeRoom() { /* its owner decides where it walks */ }
  /** It would love to go and look, but it's on a lead. */
  override alert() {}
  override hold() {}
  private calm() { this.events.push('giveUp'); this.bored = L.calmTime; this.awareness = 0; this.enter('patrol'); }
  private go(to: Vec3, speed: number, dt: number) {
    // Never further from the hand than the lead is long
    const o = this.owner.pos, far = distXZ(o, to), k = far > L.length ? L.length / far : 1;
    const goal = v(o.x + (to.x - o.x) * k, 0, o.z + (to.z - o.z) * k), d = distXZ(this.pos, goal);
    if (d < 0.05) { this.speed = 0; return; }
    const move = Math.min(d, speed * dt);
    this.speed = move / dt; this.face(to, dt);
    this.pos = v(this.pos.x + ((goal.x - this.pos.x) / d) * move, 0, this.pos.z + ((goal.z - this.pos.z) / d) * move);
  }
  override update(dt: number, t: Target, _noises: Noise[], darkness = 0) {
    this.timer -= dt; this.bored = Math.max(0, this.bored - dt);
    this.owner.step(dt, null, this.state !== 'patrol');
    if (this.state === 'pin' || this.state === 'hesitate') {
      this.speed = 0;
      if (this.state === 'hesitate') this.face(this.lastKnown ?? t.pos, dt);
      if (this.timer <= 0) this.calm();
      return;
    }
    const sees = this.canSee(t) && distXZ(this.pos, t.pos) < L.notice;
    if (this.state === 'chase') {
      if (sees) this.lastKnown = { ...t.pos };
      this.go(this.lastKnown!, this.traits.chaseSpeed, dt);
      if (this.speed === 0) this.face(this.lastKnown!, dt);
      if (this.timer <= 0) this.calm();
      return;
    }
    this.awareness = clamp(this.awareness + (sees ? this.noticeRate(t, darkness) : -CFG.dog.awarenessDecay) * dt, 0, 1);
    if (this.awareness >= 1) { this.lastKnown = { ...t.pos }; this.events.push('spotted'); this.enter('chase', L.lungeTime); return; }
    const h = this.heel(), d = distXZ(this.pos, h);
    this.go(h, Math.min(2.2, this.owner.speed + d * 2), dt);
    if (this.owner.speed > 0.1) this.yaw = this.owner.yaw;
  }
}
