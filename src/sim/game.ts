import { CFG } from '../config';
import { AREAS, isConcealed, isSnug, type Area, type Level } from './alley';
import { Dog, YardDog, dogNav, type DogEvent, type DogSize, type DogTraits, type HissResult, type Noise, type Target } from './dog';
import { LeadDog, Person } from './people';
import { NavGrid } from './nav';
import { Captive, type CaptiveEvent } from './captive';
import { Home, type HomeEvent } from './home';
import { Grump, Kind, type GrumpEvent } from './strangers';
import { Storm, hourOf, rainAt } from './sky';
import { Traffic } from './traffic';
import { clamp, distXZ, inZone, v, type Vec3 } from './geometry';
import type { KittenMover } from './mover';

export interface Input { forward: number; right: number; sprint: boolean; crouch: boolean; jump: boolean; hiss: boolean; meow: boolean; eat?: boolean; yaw: number }
export type GameEvent = 'step' | 'meow' | 'mew' | 'breathCatch' | 'mewHeld' | 'hiss' | 'hissEmpty' | 'land' | 'pinned' | 'lifeLost' | 'gameOver' | 'escaped' | 'eatStart' | 'bite' | 'drinkStart' | 'lap' | 'eatStop' | 'foodGone' | 'full' | 'hungry' | 'nudge' | 'nearMiss' | 'brushed' | 'unheard' | 'startled' | 'offer' | 'pet' | 'leave' | 'adopted';
/** `hisses`: how many each dog of this area has already seen through. */
export interface Save { version: 2; area: Area; lives: number; hisses: number[]; condition: number; nourishment?: number; /** How much of each meal is left, 0 to 1. */ food?: number[]; /** This is one of the rare runs in which the kind stranger takes you home. */ lucky?: true; /** The last gate has shut behind you. */ safe?: true; /** You let the other kitten out. */ friend?: true }
/** Read a stored save of any age, or nothing if it's damaged. */
export function readSave(raw: unknown): Save | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Partial<Omit<Save, 'version' | 'hisses'>> & { version?: number; hisses?: number | number[] };
  const n = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0;
  // Version 1 knew one area and one dog
  const hisses = s.version === 1 ? [s.hisses] : s.hisses, area = s.version === 1 ? 'alley' : AREAS.find((a) => a === s.area);
  if ((s.version !== 1 && s.version !== 2) || !area || !Array.isArray(hisses) || !hisses.every(n)) return null;
  if (!n(s.lives) || s.lives < 1 || s.lives > CFG.lives || !n(s.condition)) return null;
  return { version: 2, area, lives: s.lives, hisses, condition: Math.min(100, s.condition), nourishment: n(s.nourishment) ? s.nourishment : undefined, food: Array.isArray(s.food) && s.food.every(n) ? s.food : undefined, ...(s.lucky === true && { lucky: true as const }), ...(s.friend === true && { friend: true as const }), ...(s.safe === true && area === 'gardens' && { safe: true as const }) };
}
/** What carries over into the next area: everything about the kitten, nothing about the dogs left behind. */
export const moveOn = (s: Save, area: Area): Save => ({ version: 2, area, lives: s.lives, hisses: [], condition: Math.max(s.condition, CFG.respawn.condition), nourishment: Math.max(s.nourishment ?? 0, CFG.respawn.nourishment), ...(s.lucky && { lucky: true as const }), ...(s.friend && { friend: true as const }) });
export type Meal = { kind: 'food'; index: number; at: Vec3 } | { kind: 'water'; at: Vec3 };
export type Phase = 'playing' | 'lifeLost' | 'gameOver' | 'escaped' | 'adopted' | 'home';

const K = CFG.kitten, N = CFG.nourishment;

export class Game {
  phase: Phase = 'playing';
  lives = CFG.lives;
  energy = 100; fear = 0; condition = 100;
  hissCooldown = 0; pinned = 0;
  nourishment = N.start;
  /** How much of each meal is left, 0 to 1. Never refilled, not even by a lost life. */
  food: number[];
  /** What the kitten has its head down in, if anything. */
  meal: Meal | null = null;
  events: GameEvent[] = [];
  /** What each dog just did; `dog` is its place in `dogs`. */
  dogEvents: { dog: number; event: DogEvent }[] = [];
  readonly dogs: Dog[];
  /** Seconds since each tin was nudged, or null while it still stands. */
  knocked: (number | null)[];
  crashes: Vec3[] = [];
  readonly storm = new Storm();
  readonly traffic: Traffic | null; people: Person[];
  /** What took the last life. */
  lostTo: 'dog' | 'car' = 'dog';
  grumps: Grump[]; readonly kind: Kind | null;
  /** Whoever lives in the lit house, in the last area only. */
  readonly home: Home | null; homeEvents: HomeEvent[] = []; private pickedUp: Vec3 | null = null; private unblock: (() => void) | null = null;
  /** The other kitten, in the back lots only, and what it just did. */
  readonly captive: Captive | null; captiveEvents: CaptiveEvent[] = [];
  private saved = false;
  /** You let the other kitten out, on this run. */
  get friend() { return this.saved || !!this.captive?.freed; }
  /** Leaning on the last gate, or pulling at the crate. Moving stops it. */
  pushing = false;
  /** What unfriendly people just did; `who` is their place in `grumps`. */
  grumpEvents: (GrumpEvent & { who: number })[] = [];
  /** Decided once, when a run begins. */
  lucky = false;
  private flinch = { x: 0, z: 0, time: 0 };
  private brush = 0;
  vel = v(0, 0, 0);
  private stride = 0; private winded = false; private mewTimer = CFG.fear.mewInterval; private mewWarn = 0;
  private jumpWanted = 0; private airTime = 0;
  private biteIn = 0; private held = { forward: 0, right: 0 };

  constructor(readonly level: Level, readonly mover: KittenMover, save?: Save | null, rng: () => number = Math.random, size?: DogSize) {
    this.traffic = level.road ? new Traffic(level.road, rng) : null;
    this.people = (level.people ?? []).map((p, i) => new Person(p, rng, 0.12 + 0.19 * (i % 5)));
    this.dogs = level.dogs.map((d) => { const s = size ?? d.size; if (d.lead) return new LeadDog(d.lead, dogNav(level, s), level.boxes, rng, CFG.dogSize[s]); if (d.yard) return new YardDog(d.yard, d.spawn, d.patrol, dogNav(level, s, d.yard), level.boxes, rng, CFG.dogSize[s]); const loose = new Dog(d.spawn, d.patrol, dogNav(level, s, undefined, d.limits, d.floor), level.boxes, rng, { ...CFG.dogSize[s], ...(d.coverFactor && { coverFactor: d.coverFactor }) } as DogTraits); if (d.floor) loose.floor = d.floor; return loose; });
    this.knocked = level.knocks.map(() => null);
    this.food = level.foods.map((_, i) => clamp(save?.food?.[i] ?? 1, 0, 1));
    // Strangers keep to the street and the pavements, and walk round parked cars
    const walk = level.grumps || level.kind ? new NavGrid(level.boxes, { minX: -5.2, maxX: 5.2, minZ: level.bounds.minZ, maxZ: 0.6 }, 0.25, 0.1, 1.7) : null;
    this.grumps = (level.grumps ?? []).map((p) => new Grump(p, walk!, level.boxes, rng));
    this.kind = level.kind ? new Kind(level.kind, walk!, level.boxes, rng, v(4.6, 0, 0.2)) : null;
    // Whoever has already fed you is long gone
    if (this.kind && level.foods.some((f, i) => f.gift && this.food[i] < 1)) this.kind.finish();
    this.lucky = !!save?.lucky; this.saved = !!save?.friend;
    this.captive = level.captive ? new Captive(level.captive, this.saved) : null;
    this.home = level.home ? new Home(level.home, rng) : null;
    if (this.home) {
      level.foods.forEach((f, i) => { if (f.dish) this.food[i] = 1; }); // the last scene always starts from the beginning
      this.unblock = mover.block(level.home!.shut);
      if (save?.safe) { this.home.arrive(true); mover.teleport(level.home!.spawn); }
    }
    if (save) { this.nourishment = clamp(save.nourishment ?? N.start, 0, 100); this.lives = save.lives; this.dogs.forEach((d, i) => { d.hisses = save.hisses[i] ?? 0; }); this.condition = save.condition; }
  }
  /** The dog that matters most right now: the closest one hunting, or else simply the closest. */
  get dog(): Dog {
    const rank = (d: Dog) => distXZ(d.pos, this.pos) + (d.busy ? 0 : 100);
    return this.dogs.reduce((a, b) => (rank(b) < rank(a) ? b : a));
  }
  get speed() { return Math.hypot(this.vel.x, this.vel.z); }
  get pos(): Vec3 { return this.mover.feet; }
  get darkness() { return Math.min(CFG.darknessMax, (CFG.lives - this.lives) * CFG.darknessPerLife); }
  /** Time over the whole journey, 0 at dusk to 1 in the dead of night. */
  get hour() { return hourOf(this.level.area, this.pos.z, this.level.home?.line ?? this.level.bounds.minZ); }
  get rain() { return rainAt(this.hour); }
  get target(): Target {
    const pos = this.pos;
    return { pos, height: this.mover.height, speed: this.speed, crouched: this.mover.crouched, concealed: isConcealed(pos, this.level) };
  }
  get resting() { return inZone(this.pos, this.level.den) && this.speed < 0.05; }
  toSave(): Save { return { version: 2, area: this.level.area, lives: this.lives, hisses: this.dogs.map((d) => d.hisses), condition: this.condition, nourishment: this.nourishment, food: [...this.food], ...(this.lucky && { lucky: true as const }), ...(this.friend && { friend: true as const }), ...(this.home?.safe && { safe: true as const }) }; }
  get hungry() { return this.nourishment < N.low; }

  /** The tin within reach, or -1. */
  get nudgeable(): number {
    const p = this.pos;
    return this.level.knocks.findIndex((k, i) => this.knocked[i] === null && Math.abs(k.at.y - p.y) < 0.2 && distXZ(p, k.at) < CFG.knock.reach);
  }
  /** A gift is only there once someone has put it down. */
  served(i: number) { if (this.level.foods[i].dish) return !!this.home?.served; return !this.level.foods[i].gift || (this.kind !== null && this.kind.state !== 'wait'); }
  /** No room for another bite. */
  get full() { return this.nourishment >= 99; }
  private sniffed = false;
  /** The meal or puddle within reach, if there is one. */
  get inReach(): Meal | null {
    const p = this.pos;
    if (p.y > 0.1 || !this.mover.grounded) return null;
    const index = this.level.foods.findIndex((f, i) => this.served(i) && this.food[i] > 0 && distXZ(p, f.at) < N.reach);
    if (index >= 0) return { kind: 'food', index, at: this.level.foods[index].at };
    // A circle inside the puddle, so the drawn water is always under the kitten's nose
    const wet = this.level.puddles.some((w) => Math.hypot(p.x - w.x, p.z - w.z) < Math.min(w.w, w.d) * 0.35);
    return wet && this.nourishment < N.drinkUpTo - 1 ? { kind: 'water', at: p } : null;
  }

  /** Wake in the den after a lost life. Lives and the dog's memory are never restored. */
  respawn() {
    this.mover.setCrouched(false);
    this.mover.teleport(this.level.spawn);
    this.vel = v(0, 0, 0);
    this.condition = Math.max(this.condition, CFG.respawn.condition);
    this.energy = CFG.respawn.energy; this.fear = CFG.respawn.fear;
    this.nourishment = Math.max(this.nourishment, CFG.respawn.nourishment); this.meal = null; this.pushing = false;
    this.hissCooldown = 0; this.pinned = 0; this.winded = false; this.mewWarn = 0; this.mewTimer = CFG.fear.mewInterval;
    this.dogs.forEach((d, i) => d.reset(this.level.dogs[i].spawn));
    this.knocked = this.level.knocks.map(() => null); this.flinch.time = 0;
    this.grumps = this.grumps.map((g) => g.fresh());
    this.phase = 'playing';
  }

  step(dt: number, input: Input) {
    if (this.phase !== 'playing') return;
    if (this.home?.carrying) { this.carried(dt); return; }
    const noises: Noise[] = [], rain = this.rain;
    if (!this.home?.safe) this.storm.step(dt, rain);
    this.hissCooldown = Math.max(0, this.hissCooldown - dt);
    this.pinned = Math.max(0, this.pinned - dt);
    this.digest(dt, input);
    if (this.pinned === 0) this.eat(dt, input, noises);
    this.gate(dt, input, noises);
    const walk = this.meal || this.pushing ? { ...input, forward: 0, right: 0, jump: false } : input;
    if (this.pinned === 0) this.moveKitten(dt, walk, noises); else this.vel = v(0, 0, 0);
    if (this.pinned === 0) this.voice(input, noises);
    this.tins(dt, input, noises);
    if (this.street(dt)) return;
    if (this.strangers(dt, noises)) return;
    if (this.home && !this.home.safe && this.pos.z < this.home.at.line) { this.home.arrive(); this.mover.block(this.home.at.shut); this.mewWarn = 0; }
    if (this.home) this.visit(dt, input);
    if (this.home?.safe) {
      // The dog may bark at the gate for a while, but it has lost you for good
      const gone: Target = { pos: v(0, 0, 60), height: 0.24, speed: 0, crouched: false, concealed: true };
      for (const d of this.dogs) d.update(dt, gone, [], this.darkness);
      this.dogs.forEach((d, dog) => { for (const event of d.events.splice(0)) this.dogEvents.push({ dog, event }); });
      return;
    }
    this.updateFear(dt, noises);

    // Rain dulls the small sounds you make, and thunder covers them. A crashing tin still carries
    for (const n of noises) if (!n.lure) n.radius = this.storm.carry(n.radius, rain);
    const t = this.target;
    // No loose dog comes near while someone kind is standing over you
    const minded = !!this.kind?.guards(t.pos);
    for (const d of this.dogs) if (minded && !(d instanceof YardDog) && !d.busy) d.update(dt, { ...t, pos: v(0, 0, 60), concealed: true }, [], this.darkness); else d.update(dt, t, noises, this.darkness);
    for (const a of this.dogs) if (a.events.includes('spotted'))
      for (const b of this.dogs) if (b !== a && distXZ(a.pos, b.pos) < CFG.pack.barkRange) b.alert(a.lastKnown!);
    this.dogs.forEach((d, dog) => { for (const event of d.events.splice(0)) this.dogEvents.push({ dog, event }); });
    for (let i = 1; i < this.dogs.length; i++) this.dogs[i].makeRoom(this.dogs[i - 1], dt);

    // A den is always safe, even from a dog long enough to reach in
    const biter = inZone(t.pos, this.level.den) ? undefined : this.dogs.find((d) => d.canCatch(t) && (d.traits.radius < 0.25 || !isSnug(t.pos, this.level)));
    if (biter) this.caught(t.pos, biter);
    else if (inZone(t.pos, this.level.exit)) { this.phase = 'escaped'; this.events.push('escaped'); }
    if (this.resting && this.fear < 40 && !this.hungry) this.condition = Math.min(100, this.condition + CFG.restHeal * dt);
  }

  /** Close enough to the last gate to push it. */
  get atGate() { const h = this.home; return !!h && !h.opened && !h.safe && distXZ(this.pos, h.at.push) < CFG.home.pushReach; }
  /** Close enough to the crate to pull at it. */
  get atCrate() { const c = this.captive; return !!c && !c.freed && this.pos.y < 0.2 && distXZ(this.pos, c.plan.door) < CFG.captive.reach; }
  private gate(dt: number, input: Input, noises: Noise[]) {
    const h = this.home, c = this.captive, near = this.atGate || this.atCrate; if (!h && !c) return;
    const moving = input.forward !== 0 || input.right !== 0;
    if (this.pushing) { if (!moving) this.held = { forward: 0, right: 0 }; }
    const newMove = moving && (input.forward !== this.held.forward || input.right !== this.held.right);
    if (this.pushing && (newMove || input.jump || input.eat || this.pinned > 0 || !near)) this.pushing = false;
    else if (!this.pushing && input.eat && near && !this.meal && this.pinned === 0) { this.pushing = true; this.held = { forward: input.forward, right: input.right }; }
    if (c) {
      if (c.update(dt, { pos: this.pos, pulling: this.pushing, meow: input.meow })) noises.push({ pos: this.pos, radius: CFG.captive.creakNoise });
      if (c.freed) this.pushing = false;
      this.captiveEvents.push(...c.events.splice(0));
    }
    if (!h) return;
    if (h.lean(dt, this.pushing)) noises.push({ pos: this.pos, radius: CFG.home.creakNoise });
    if (h.opened) { this.pushing = false; this.unblock?.(); this.unblock = null; }
  }
  /** The garden of the lit house, and whoever comes out of it. */
  private visit(dt: number, input: Input) {
    const h = this.home!, dish = this.level.foods.findIndex((f) => f.dish), pos = this.pos;
    this.fear = clamp(this.fear + h.update(dt, { pos, speed: this.speed, vel: this.vel, meow: input.meow, hiss: input.hiss, sprint: input.sprint, eating: this.meal?.kind === 'food', dishEmpty: this.food[dish] === 0, full: this.full, sniffed: this.sniffed, fear: this.fear }), 0, 100);
    this.sniffed = false;
    for (const e of h.events.splice(0)) {
      this.homeEvents.push(e);
      const back = (speed: number, time: number, from: Vec3) => { const d = distXZ(from, pos) || 1; this.stopEating(); this.flinch = { x: ((pos.x - from.x) / d) * speed, z: ((pos.z - from.z) / d) * speed, time }; };
      // A door opening right in front of you makes you spring back
      if (e === 'doorOpens' && distXZ(pos, h.at.step) < CFG.home.doorJump) { back(3.3, 0.55, h.pos); this.fear = Math.min(100, this.fear + 25); this.events.push('startled'); }
      if (e === 'falter') back(1.3, 0.3, h.at.hand);
      if (e === 'lifted') { this.pickedUp = pos; this.mover.setCrouched(false); this.vel = v(0, 0, 0); this.meal = null; }
    }
  }
  /** In someone's arms: nothing left to do but look. */
  private carried(dt: number) {
    const h = this.home!;
    this.fear = clamp(this.fear + h.update(dt, { pos: this.pos, speed: 0, vel: this.vel, meow: false, hiss: false, sprint: false, eating: false, dishEmpty: true, full: false, sniffed: false, fear: this.fear }), 0, 100);
    this.mover.teleport(h.held(this.pickedUp!));
    for (const e of h.events.splice(0)) { this.homeEvents.push(e); if (e === 'home') this.phase = 'home'; }
  }

  /** Everyone in the street, dog walkers included. */
  get walkers(): Person[] { return [...this.people, ...this.grumps, ...(this.kind ? [this.kind] : []), ...(this.home ? [this.home] : []), ...this.dogs.flatMap((d) => (d instanceof LeadDog ? [d.owner] : []))]; }

  /** Traffic and passers-by. Returns true if a vehicle has just taken a life. */
  private street(dt: number): boolean {
    const t = this.traffic, p = this.pos;
    if (t) {
      t.step(dt, p);
      const near = t.cars.filter((c) => Math.abs(c.x - p.x) < c.length / 2 + 1 && Math.abs(t.road.lanes[c.lane].z - p.z) < c.half + 1);
      this.mover.vehicles(near.map((c) => ({ ...c, z: t.road.lanes[c.lane].z })));
      if (t.hit(p)) { this.stopEating(); this.loseLife('car'); return true; }
      if (t.nearMiss(p)) { this.fear = Math.min(100, this.fear + CFG.traffic.missFear); this.events.push('nearMiss'); }
    }
    this.brush = Math.max(0, this.brush - dt);
    for (const w of this.people) w.step(dt, t);
    const close = this.walkers.find((w) => !(w instanceof Grump) && w !== this.kind && w !== this.home && w.speed > 0.3 && Math.abs(w.pos.y - p.y) < 0.5 && distXZ(w.pos, p) < CFG.people.brushRange);
    if (close && this.brush === 0) { this.brush = 3; this.fear = Math.min(100, this.fear + CFG.people.brushFear); this.events.push('brushed'); }
    return false;
  }

  /** Everyone who has stopped because of you. Returns true if someone has just taken you home. */
  private strangers(dt: number, noises: Noise[]): boolean {
    const t = this.target, p = t.pos, G = CFG.grump, heard = [...noises];
    const scare = (n: number) => { this.fear = Math.min(100, this.fear + n); };
    const kind = this.kind;
    if (this.grumps.length) {
      const open = this.level.openings!.reduce((a, b) => (distXZ(b, p) < distXZ(a, p) ? b : a));
      const there = this.dogs.some((d) => d instanceof YardDog && d.owns(p)), peace = !!kind?.guards(p);
      this.grumps.forEach((g, who) => {
        g.update(dt, t, open, there, heard, peace);
        for (const e of g.events.splice(0)) {
          this.grumpEvents.push({ ...e, who });
          const d = distXZ(e.at, p);
          if (e.kind === 'shout') { scare(G.shoutFear); noises.push({ pos: e.at, radius: G.shoutNoise }); }
          if (e.kind === 'clatter') { if (d < 2.5) scare(G.throwFear); noises.push({ pos: e.at, radius: G.throwNoise, lure: true }); }
          if (e.kind === 'stamp') {
            noises.push({ pos: e.at, radius: G.stampNoise });
            if (d > G.stampReach || p.y > 0.5 || t.concealed) continue;
            // A kitten can't help jumping away from a boot
            scare(G.stampFear); this.stopEating(); this.events.push('startled');
            // away from it, and towards the nearest gap that looks like shelter
            const gap = distXZ(open, p) || 1, lean = gap < G.bolt ? G.lean : 0, ux = (p.x - e.at.x) / (d || 1) + ((open.x - p.x) / gap) * lean, uz = (p.z - e.at.z) / (d || 1) + ((open.z - p.z) / gap) * lean, k = G.shove / (Math.hypot(ux, uz) || 1);
            this.flinch = { x: ux * k, z: uz * k, time: G.shoveTime };
          }
        }
      });
    }
    if (!kind) return false;
    kind.update(dt, t, heard, this.meal?.kind === 'food' && !!this.level.foods[this.meal.index].gift);
    if (kind.state === 'pet') this.fear = Math.max(0, this.fear - 60 * dt);
    for (const e of kind.events.splice(0)) {
      this.events.push(e);
      if (e === 'pet') this.condition = Math.min(100, this.condition + CFG.kind.heals);
      if (e === 'leave' && this.lucky) { this.phase = 'adopted'; this.events.push('adopted'); return true; }
    }
    return false;
  }

  private tins(dt: number, input: Input, noises: Noise[]) {
    const i = input.eat && !this.meal ? this.nudgeable : -1;
    if (i >= 0) { this.knocked[i] = 0; this.events.push('nudge'); }
    this.knocked.forEach((t, k) => {
      if (t === null || t >= CFG.knock.fallTime) return;
      this.knocked[k] = t + dt;
      if (t + dt < CFG.knock.fallTime) return;
      const pos = this.level.knocks[k].lands;
      noises.push({ pos, radius: CFG.knock.noise, lure: true }); this.crashes.push(pos);
    });
  }

  private digest(dt: number, input: Input) {
    const was = this.hungry, sprinting = input.sprint && this.speed > 2;
    this.nourishment = Math.max(0, this.nourishment - (N.drain + (sprinting ? N.sprintDrain : 0)) * dt);
    if (this.hungry && !was) this.events.push('hungry');
  }

  /** Head down: what is swallowed is kept, and any new movement, hiss, meow or second press stops at once. */
  private eat(dt: number, input: Input, noises: Noise[]) {
    const moving = input.forward !== 0 || input.right !== 0;
    if (!this.meal) {
      if (!input.eat) return;
      const m = this.inReach;
      if (!m) return;
      if (m.kind === 'food' && this.full) { this.events.push('full'); this.sniffed = !!this.level.foods[m.index].dish; return; }
      this.meal = m; this.biteIn = 0.3; this.held = { forward: input.forward, right: input.right };
      this.events.push(m.kind === 'food' ? 'eatStart' : 'drinkStart');
      return;
    }
    // Keys still held from walking up don't count until they are let go
    const newMove = moving && (input.forward !== this.held.forward || input.right !== this.held.right);
    if (!moving) this.held = { forward: 0, right: 0 };
    if (newMove || input.jump || input.hiss || input.meow || input.eat) { this.stopEating(); return; }

    const m = this.meal;
    this.biteIn -= dt;
    if (this.biteIn <= 0) {
      this.biteIn = N.biteEvery;
      noises.push({ pos: this.pos, radius: m.kind === 'food' ? CFG.noise.eat : CFG.noise.drink });
      this.events.push(m.kind === 'food' ? 'bite' : 'lap');
    }
    if (m.kind === 'water') {
      this.nourishment = Math.min(N.drinkUpTo, this.nourishment + N.drinkRate * dt);
      if (this.nourishment >= N.drinkUpTo) this.stopEating();
      return;
    }
    const part = Math.min(this.food[m.index], dt / N.mealTime);
    this.food[m.index] -= part;
    if (this.food[m.index] < 1e-6) this.food[m.index] = 0;
    this.nourishment = Math.min(100, this.nourishment + part * this.level.foods[m.index].amount);
    if (this.food[m.index] === 0) { this.events.push('foodGone'); this.stopEating(); }
    else if (this.nourishment >= 100) { this.events.push('full'); this.stopEating(); }
  }
  private stopEating() { if (this.meal) { this.meal = null; this.events.push('eatStop'); } }

  private moveKitten(dt: number, input: Input, noises: Noise[]) {
    this.mover.setCrouched(input.crouch);
    const crouched = this.mover.crouched;
    const len = Math.hypot(input.forward, input.right), moving = len > 0.01;
    if (this.energy <= 0) this.winded = true;
    if (this.energy >= K.sprintMinEnergy) this.winded = false;
    const sprint = moving && input.sprint && !crouched && !this.winded;
    const top = !moving ? 0 : crouched ? K.sneak : sprint ? K.sprint : K.trot;
    const s = Math.sin(input.yaw), c = Math.cos(input.yaw);
    const f = moving ? input.forward / Math.max(1, len) : 0, r = moving ? input.right / Math.max(1, len) : 0;
    const wx = (-s * f + c * r) * top, wz = (-c * f - s * r) * top;
    const k = Math.min(1, K.accel * dt);
    this.vel.x += (wx - this.vel.x) * k; this.vel.z += (wz - this.vel.z) * k;
    if (this.flinch.time > 0) { this.flinch.time -= dt; this.vel.x = this.flinch.x; this.vel.z = this.flinch.z; }

    // Just after take-off the ground is still within touching distance, so rising always counts as being in the air
    const wasGrounded = this.mover.grounded && this.vel.y <= 0, fall = this.vel.y;
    this.airTime = wasGrounded ? 0 : this.airTime + dt;
    this.jumpWanted = input.jump ? K.jumpEarly : Math.max(0, this.jumpWanted - dt);
    if (this.jumpWanted > 0 && this.vel.y <= 0 && this.airTime <= K.jumpLate && !crouched) { this.vel.y = K.jumpSpeed; this.jumpWanted = 0; this.airTime = K.jumpLate + 1; }
    else this.vel.y = wasGrounded ? -0.5 : this.vel.y - K.gravity * dt;
    const m = this.mover.move(this.vel.x * dt, this.vel.y * dt, this.vel.z * dt);
    this.vel.x = m.x / dt; this.vel.z = m.z / dt;
    if (!moving && this.speed < 0.04) { this.vel.x = 0; this.vel.z = 0; }
    if (this.vel.y > 0 && m.y < this.vel.y * dt * 0.5) this.vel.y = 0;
    if (!wasGrounded && this.mover.grounded && fall < -2) { noises.push({ pos: this.pos, radius: CFG.noise.land }); this.events.push('land'); }

    this.energy = clamp(this.energy + (sprint ? -K.sprintDrain : (this.speed < 0.05 ? K.energyRegenStill : K.energyRegen) * (this.hungry ? N.hungryRegen : 1)) * dt, 0, 100);
    if (this.mover.grounded) this.stride += this.speed * dt;
    if (this.stride > (sprint ? 0.55 : 0.28)) {
      this.stride = 0; this.events.push('step');
      noises.push({ pos: this.pos, radius: crouched ? CFG.noise.sneak : sprint ? CFG.noise.sprint : CFG.noise.trot });
    }
  }

  private voice(input: Input, noises: Noise[]) {
    if (input.meow) { noises.push({ pos: this.pos, radius: CFG.noise.meow }); this.events.push('meow'); if (!this.home && this.walkers.some((w) => distXZ(w.pos, this.pos) < CFG.people.meowRange) && ![...this.grumps, ...(this.kind ? [this.kind] : [])].some((w) => distXZ(w.pos, this.pos) < CFG.kind.hear)) this.events.push('unheard'); }
    if (input.hiss && this.hissCooldown === 0) {
      // One hiss meets every dog close enough to feel it, and each remembers it separately
      const all = this.home?.safe ? [] : this.dogs.map((d) => d.hiss(this.pos));
      const result: HissResult = all.includes('startled') ? 'startled' : all.includes('ignored') ? 'ignored' : 'outOfRange';
      this.events.push(result === 'outOfRange' ? 'hissEmpty' : 'hiss');
      this.hissCooldown = result === 'outOfRange' ? 1 : CFG.hiss.cooldown;
      if (result === 'outOfRange') noises.push({ pos: this.pos, radius: CFG.noise.hiss });
    }
  }

  /** Fear can betray a hiding kitten, but only after a warning that stillness always answers. */
  private updateFear(dt: number, noises: Noise[]) {
    const threat = Math.max(...this.dogs.map(({ pos, state: s }) => {
      const near = clamp(1 - distXZ(this.pos, pos) / 8, 0, 1);
      return s === 'chase' ? 14 + 14 * near : s === 'guard' ? 9 * near : s === 'search' || s === 'investigate' ? 5 * near : 0;
    }));
    this.fear = clamp(this.fear + (threat > 0.5 ? threat : -(isConcealed(this.pos, this.level) ? 9 : 4)) * dt, 0, 100);
    const F = CFG.fear;
    // Even a dog that hasn't noticed you is frightening this close, though never enough to give you away
    if (threat <= 0.5 && this.fear < F.passCap && this.dogs.some((d) => distXZ(d.pos, this.pos) < F.passRange && Math.abs(d.pos.y - this.pos.y) < 1.5)) this.fear = Math.min(F.passCap, this.fear + F.pass * dt);
    if (this.mewWarn > 0) {
      this.mewWarn -= dt;
      const grace = this.mewWarn < F.mewWarning - 0.6;
      if (grace && this.speed > F.stillSpeed) { this.mewWarn = 0; noises.push({ pos: this.pos, radius: CFG.noise.mew }); this.events.push('mew'); }
      else if (this.mewWarn <= 0) this.events.push('mewHeld');
      return;
    }
    if (this.fear > F.mewAbove && !this.dogs.some((d) => d.busy && d.state !== 'guard')) {
      this.mewTimer -= dt;
      if (this.mewTimer <= 0) { this.mewTimer = F.mewInterval; this.mewWarn = F.mewWarning; this.events.push('breathCatch'); }
    }
  }
  private caught(at: Vec3, by: Dog) {
    this.stopEating();
    if (this.condition > CFG.caught.surviveAbove) {
      this.condition -= by.traits.bite;
      this.pinned = CFG.caught.pinTime; this.fear = 90;
      by.pin(at);
      for (const d of this.dogs) if (d !== by && distXZ(d.pos, at) < CFG.pack.holdRange) d.hold(at);
      this.events.push('pinned');
      return;
    }
    this.loseLife('dog');
  }
  private loseLife(to: 'dog' | 'car') {
    this.lostTo = to;
    this.lives--;
    this.phase = this.lives > 0 ? 'lifeLost' : 'gameOver';
    this.events.push(this.phase);
  }
}
