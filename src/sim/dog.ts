import { CFG } from '../config';
import { clamp, distXZ, inZone, lineOfSight, v, wrapAngle, yawTo, type Box, type Vec3, type Zone } from './geometry';
import { NavGrid } from './nav';
import type { Level } from './alley';

export type DogState = 'patrol' | 'investigate' | 'chase' | 'guard' | 'search' | 'hesitate' | 'pin';
export type DogEvent = 'curious' | 'spotted' | 'lost' | 'giveUp' | 'flinch' | 'unimpressed';
export type HissResult = 'startled' | 'ignored' | 'outOfRange';
/** A `lure` is loud and strange enough to pull a dog away from a kitten it can't reach. */
export interface Noise { pos: Vec3; radius: number; lure?: boolean }
export interface Target { pos: Vec3; height: number; speed: number; crouched: boolean; concealed: boolean }

const D = CFG.dog;
export type DogSize = keyof typeof CFG.dogSize;
export type DogTraits = (typeof CFG.dogSize)[DogSize];
/** Where a dog of this size can walk. Dens are off limits to every dog. */
export const dogNav = (level: Level, size: DogSize, yard?: Zone, limits: Box[] = [], floor?: (p: Vec3) => number) => {
  const s = CFG.dogSize[size];
  // On a bridge, only what stands on the deck is in the way, not the pillars under it
  const boxes = !floor ? level.boxes : level.boxes.flatMap((b) => { const f = floor(v((b.min.x + b.max.x) / 2, 0, (b.min.z + b.max.z) / 2)); return b.min.y < f + s.clearance && b.max.y > f + 0.1 ? [{ ...b, min: { ...b.min, y: 0 }, max: { ...b.max, y: 1 } }] : []; });
  return new NavGrid([...boxes, ...limits], yard ?? level.bounds, s.radius, 0.1, s.clearance, [level.den]);
};

/** A dog that acts only on what it has seen, heard or smelled. It never reads the kitten's position directly. */
export class Dog {
  pos: Vec3; yaw = 0; speed = 0;
  state: DogState = 'patrol';
  awareness = 0;
  hisses = 0;
  lastKnown: Vec3 | null = null;
  /** True while a small dog is squeezing along under something low. */
  crawling = false;
  events: DogEvent[] = [];
  /** Height of the floor under a point, for a dog that can climb to somewhere. */
  floor: (p: Vec3) => number = () => 0;
  protected timer = 0; protected bored = 0; private wp = 0; private pause = 0;
  private path: Vec3[] = []; private goal: Vec3 | null = null; private repath = 0;

  constructor(spawn: Vec3, private patrol: Vec3[], private nav: NavGrid, private boxes: Box[], protected rng: () => number = Math.random, readonly traits: DogTraits = CFG.dogSize.medium) {
    this.pos = { ...spawn };
  }

  /** Put the dog back on its rounds. It keeps its memory of hisses. */
  reset(spawn: Vec3) {
    this.pos = { ...spawn };
    this.lastKnown = null; this.awareness = 0; this.bored = 0; this.wp = 0; this.speed = 0; this.crawling = false;
    this.enter('patrol');
  }

  protected enter(s: DogState, time = 0) {
    this.state = s; this.timer = time; this.path = []; this.goal = null; this.repath = 0; this.pause = 0;
  }

  private eye(): Vec3 {
    const n = this.traits.eyeHeight * 0.55;
    return v(this.pos.x - Math.sin(this.yaw) * n, this.pos.y + (this.crawling ? 0.13 : this.traits.eyeHeight), this.pos.z - Math.cos(this.yaw) * n);
  }

  canSee(t: Target): boolean {
    const d = distXZ(this.pos, t.pos);
    if (d > D.viewRange) return false;
    if (d > D.smellRange && Math.abs(wrapAngle(yawTo(this.pos, t.pos) - this.yaw)) > D.viewHalfAngle) return false;
    return [0.55, 0.95].some((k) => lineOfSight(this.eye(), v(t.pos.x, t.pos.y + t.height * k, t.pos.z), this.boxes));
  }

  protected noticeRate(t: Target, darkness: number): number {
    let r = 0.3 + 3 * (1 - distXZ(this.pos, t.pos) / D.viewRange);
    if (t.crouched) r *= 0.5;
    if (t.speed < 0.05) r *= 0.5; else if (t.speed > 2) r *= 1.5;
    if (t.concealed) r *= this.traits.coverFactor;
    if (this.bored > 0) r *= D.boredFactor;
    return r * (1 - darkness * 0.5);
  }

  hiss(from: Vec3): HissResult {
    if (this.state === 'pin' || this.state === 'hesitate' || distXZ(from, this.pos) > CFG.hiss.range || Math.abs(from.y - this.pos.y) > 1.6 ||
      !lineOfSight(v(from.x, from.y + 0.12, from.z), v(this.pos.x, this.pos.y + (this.crawling ? 0.12 : this.traits.eyeHeight * 0.64), this.pos.z), this.boxes)) return 'outOfRange';
    this.lastKnown = { ...from };
    const time = CFG.hiss.durations[this.hisses];
    if (time === undefined) {
      this.events.push('unimpressed');
      if (this.state !== 'chase' && this.state !== 'guard') this.enter('chase');
      return 'ignored';
    }
    this.hisses++;
    this.events.push('flinch');
    this.enter('hesitate', time * this.traits.hissScale);
    return 'startled';
  }

  canCatch(t: Target): boolean {
    const up = t.pos.y - this.pos.y;
    if ((this.state !== 'chase' && this.state !== 'guard') || up > this.traits.reachHeight || up < -0.5 || distXZ(this.pos, t.pos) > this.traits.reach) return false;
    const y = this.pos.y + clamp(up + 0.1, 0.1, this.traits.reachHeight);
    return lineOfSight(v(this.pos.x, y, this.pos.z), v(t.pos.x, t.pos.y + 0.1, t.pos.z), this.boxes);
  }
  get busy() { return this.state === 'chase' || this.state === 'guard' || this.state === 'pin' || this.state === 'hesitate'; }
  /** Another dog barked: go and look where it saw something. */
  alert(at: Vec3) { if (!this.busy) this.hearAt(at); }
  /** Stand back while another dog has the kitten pinned, for as long as that dog does. */
  hold(at: Vec3) { this.lastKnown = { ...at }; this.enter('hesitate', CFG.caught.pinTime + CFG.caught.headStart); }
  pin(at: Vec3) { this.lastKnown = { ...at }; this.enter('pin', CFG.caught.pinTime); }

  private walkTo(goal: Vec3, speed: number, dt: number): boolean {
    this.repath -= dt;
    if (!this.goal || (this.repath <= 0 && distXZ(this.goal, goal) > 0.15)) {
      this.goal = { ...goal }; this.path = this.nav.path(this.pos, goal); this.repath = 0.2;
    }
    while (this.path.length && distXZ(this.pos, this.path[0]) < (this.path.length === 1 && (this.state === 'chase' || this.state === 'guard') ? 0.04 : 0.12)) this.path.shift();
    const next = this.path[0];
    if (!next) { this.speed = 0; return true; }
    this.crawling = this.boxes.some((b) => b.min.y > 0.1 && b.min.y < this.traits.eyeHeight && this.pos.x > b.min.x && this.pos.x < b.max.x && this.pos.z > b.min.z && this.pos.z < b.max.z);
    if (this.crawling) speed = Math.min(speed, D.crawlSpeed);
    const off = wrapAngle(yawTo(this.pos, next) - this.yaw);
    this.yaw = wrapAngle(this.yaw + clamp(off, -D.turnRate * dt, D.turnRate * dt));
    this.speed = speed * (Math.abs(off) > 1.2 ? 0.35 : 1);
    const d = distXZ(this.pos, next), step = Math.min(d, this.speed * dt);
    this.pos.x += ((next.x - this.pos.x) / d) * step;
    this.pos.z += ((next.z - this.pos.z) / d) * step;
    this.pos.y = this.floor(this.pos);
    return false;
  }
  /** Give way so two dogs never stand in the same spot. */
  makeRoom(other: Dog, dt: number) {
    const d = distXZ(this.pos, other.pos), gap = this.traits.radius + other.traits.radius + 0.12;
    if (d >= gap) return;
    const k = Math.min(gap - d, 1.2 * dt), ux = d > 0.01 ? (this.pos.x - other.pos.x) / d : 1, uz = d > 0.01 ? (this.pos.z - other.pos.z) / d : 0;
    const to = v(this.pos.x + ux * k, 0, this.pos.z + uz * k);
    if (this.nav.isFree(to)) this.pos = { ...to, y: this.floor(to) };
  }
  /** Whether a kitten there is within its jaws' reach, on a floor it can get to. */
  private low(p: Vec3) { const up = p.y - this.floor(p); return up < this.traits.reachHeight && up > -0.5; }
  protected face(p: Vec3, dt: number) {
    this.yaw = wrapAngle(this.yaw + clamp(wrapAngle(yawTo(this.pos, p) - this.yaw), -D.turnRate * dt, D.turnRate * dt));
  }

  update(dt: number, t: Target, noises: Noise[], darkness = 0) {
    this.timer -= dt; this.bored = Math.max(0, this.bored - dt);
    if (this.state === 'pin') {
      this.speed = 0;
      if (this.timer <= 0) this.enter('hesitate', CFG.caught.headStart);
      return;
    }
    if (this.state === 'hesitate') {
      this.speed = 0;
      this.face(this.lastKnown ?? t.pos, dt);
      if (this.timer <= 0) this.enter('chase');
      return;
    }

    const sees = this.canSee(t);
    const engaged = this.state === 'chase' || this.state === 'guard';
    if (engaged) {
      if (sees && (!t.concealed || distXZ(this.pos, t.pos) < this.traits.coverSight)) this.lastKnown = { ...t.pos };
    } else {
      this.awareness = clamp(this.awareness + (sees ? this.noticeRate(t, darkness) : -D.awarenessDecay) * dt, 0, 1);
      if (this.awareness >= 1) {
        this.lastKnown = { ...t.pos }; this.events.push('spotted'); this.enter('chase');
      } else if (sees && this.awareness > D.investigateAt) this.hearAt(t.pos);
    }
    for (const n of noises) {
      if (distXZ(n.pos, this.pos) > n.radius) continue;
      if (this.state === 'chase') { if (!sees) this.lastKnown = { ...n.pos }; }
      else if (this.state !== 'guard' || n.lure) this.hearAt(n.pos);
    }

    switch (this.state) {
      case 'patrol':
        if (this.pause > 0) { this.pause -= dt; this.speed = 0; this.yaw += Math.sin(this.pause * 2) * dt * 0.8; break; }
        if (this.walkTo(this.patrol[this.wp], D.patrolSpeed, dt)) {
          this.wp = (this.wp + 1) % this.patrol.length; this.goal = null; this.pause = 0.8 + this.rng() * 1.5;
        }
        break;
      case 'investigate':
        // Ears up and a beat of stillness first: this is the player's warning
        if (this.pause > 0) { this.pause -= dt; this.speed = 0; this.face(this.lastKnown!, dt); }
        else if (this.walkTo(this.lastKnown!, D.investigateSpeed, dt)) this.enter('search', D.searchTime * 0.5);
        break;
      case 'chase':
        if (this.walkTo(this.lastKnown!, this.traits.chaseSpeed, dt)) {
          const reachable = this.nav.isFree(this.lastKnown!) && this.low(this.lastKnown!);
          if (!reachable) this.enter('guard', D.guardTime);
          else if (!sees) { this.events.push('lost'); this.awareness = 0.3; this.enter('search', D.searchTime); }
        }
        break;
      case 'guard':
        this.walkTo(this.lastKnown!, D.investigateSpeed, dt);
        if (this.speed === 0) this.face(this.lastKnown!, dt);
        if (sees && !t.concealed && this.nav.isFree(t.pos) && this.low(t.pos)) this.enter('chase');
        else if (this.timer <= 0) { this.events.push('giveUp'); this.bored = D.boredTime; this.awareness = 0; this.enter('patrol'); }
        break;
      case 'search':
        if (this.timer <= 0) { this.events.push('giveUp'); this.enter('patrol'); break; }
        if (this.pause > 0) { this.pause -= dt; this.speed = 0; this.yaw += Math.sin(this.pause * 4) * dt * 1.6; break; }
        this.searchSpot ??= this.pickSpot();
        if (this.walkTo(this.searchSpot, D.searchSpeed, dt)) { this.searchSpot = null; this.goal = null; this.pause = 0.7; }
        break;
    }
  }
  private searchSpot: Vec3 | null = null;
  private pickSpot(): Vec3 {
    const a = this.rng() * Math.PI * 2, r = 0.6 + this.rng() * 2.4, c = this.lastKnown ?? this.pos;
    return v(c.x + Math.cos(a) * r, 0, c.z + Math.sin(a) * r);
  }
  private hearAt(p: Vec3) {
    this.lastKnown = { ...p };
    if (this.state === 'investigate') return;
    this.events.push('curious');
    this.enter('investigate');
    this.pause = 0.8;
  }
}

/** A dog with ground of its own. Fierce inside the line, it stops at the edge and barks, and never bites across it. */
export class YardDog extends Dog {
  constructor(private yard: Zone, ...rest: ConstructorParameters<typeof Dog>) { super(...rest); }
  owns(p: Vec3) { return inZone(p, this.yard); }
  override canSee(t: Target) {
    const y = this.yard, m = CFG.yard.notice;
    return inZone(t.pos, { minX: y.minX - m, maxX: y.maxX + m, minZ: y.minZ - m, maxZ: y.maxZ + m }) && super.canSee(t);
  }
  override canCatch(t: Target) { return this.owns(t.pos) && super.canCatch(t); }
}
