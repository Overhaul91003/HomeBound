import { CFG } from '../config';
import { v, type Vec3 } from './geometry';

const T = CFG.traffic;

/** One line of vehicles. `dir` is +1 when they drive towards +x. */
export interface Lane { z: number; dir: 1 | -1; speed: number }
export interface RoadPlan { lanes: Lane[]; /** The striped crossing, which stops every lane. */ crossing: { x0: number; x1: number } }
export type Light = 'drive' | 'amber' | 'walk' | 'clear';
export interface Vehicle {
  id: number; lane: number; kind: 'car' | 'van'; colour: number;
  x: number; speed: number; length: number; half: number; height: number;
  /** Seconds until a stopped vehicle may pull away. You hear it rev first. */
  wait: number; committed: boolean; honked: boolean; missed: boolean;
}
export type TrafficEvent = { kind: 'horn' | 'rev' | 'whoosh'; at: Vec3 };

/** Vehicles follow their lane, keep their distance and stop for the crossing. They never look for a kitten in time. */
export class Traffic {
  cars: Vehicle[] = []; light: Light = 'drive'; clock = T.drive * 0.4;
  events: TrafficEvent[] = [];
  private due: number[]; private nextId = 0;

  constructor(readonly road: RoadPlan, private rng: () => number = Math.random) {
    this.due = road.lanes.map((_, i) => i * 0.9);
    for (let i = 0; i < 14 * 60; i++) this.step(1 / 60, null);
    this.events.length = 0;
  }
  /** Seconds of walking time left at the crossing. */
  get walkLeft() { return this.light === 'walk' ? this.clock : 0; }
  at(c: Vehicle): Vec3 { return v(c.x, 0.5, this.road.lanes[c.lane].z); }
  /** Seconds until the front of a vehicle reaches x, or Infinity if it has passed or stands still. */
  eta(c: Vehicle, x: number): number {
    const d = (x - c.x) * this.road.lanes[c.lane].dir - c.length / 2;
    return d < -c.length ? Infinity : c.speed < 0.3 ? Infinity : Math.max(0, d) / c.speed;
  }

  private turnLight(dt: number) {
    this.clock -= dt;
    if (this.clock > 0) return;
    const order: Light[] = ['drive', 'amber', 'walk', 'clear'];
    this.light = order[(order.indexOf(this.light) + 1) % 4]; this.clock = T[this.light];
    if (this.light === 'amber') for (const c of this.cars) c.committed = this.toLine(c) < (c.speed * c.speed) / (2 * T.brake);
    if (this.light === 'drive') for (const c of this.cars) if (c.speed < 0.3) { c.wait = T.revTime + Math.max(0, this.toLine(c)) * 0.09; this.events.push({ kind: 'rev', at: this.at(c) }); }
  }
  /** Distance from the front bumper to the stop line; negative once past it. */
  private toLine(c: Vehicle) {
    const { crossing, lanes } = this.road, dir = lanes[c.lane].dir;
    return ((dir > 0 ? crossing.x0 - 1.2 : crossing.x1 + 1.2) - c.x) * dir - c.length / 2;
  }

  step(dt: number, kitten: Vec3 | null) {
    this.turnLight(dt);
    this.road.lanes.forEach((lane, i) => {
      const mine = this.cars.filter((c) => c.lane === i).sort((a, b) => (b.x - a.x) * lane.dir);
      this.due[i] -= dt;
      const last = mine.at(-1);
      if (this.due[i] <= 0 && (!last || (last.x * lane.dir + T.edge) > last.length + 9)) {
        const van = this.rng() < 0.2;
        this.cars.push({ id: this.nextId++, lane: i, kind: van ? 'van' : 'car', colour: Math.floor(this.rng() * 6), x: -T.edge * lane.dir, speed: lane.speed, length: van ? 5 : 4.2, half: van ? 0.98 : 0.9, height: van ? 2.2 : 1.45, wait: 0, committed: false, honked: false, missed: false });
        this.due[i] = T.gapMin + this.rng() * this.rng() * T.gapSpread * 2;
      }
      mine.forEach((c, k) => {
        c.wait = Math.max(0, c.wait - dt);
        let room = Infinity;
        if (k > 0) room = (mine[k - 1].x - c.x) * lane.dir - mine[k - 1].length / 2 - c.length / 2 - 1.6;
        const line = this.toLine(c);
        if (this.light !== 'drive' && !c.committed && line > -0.5) room = Math.min(room, line);
        let want = Math.min(lane.speed, Math.sqrt(2 * T.brake * 0.7 * Math.max(0, room - 0.2)));
        if (c.wait > 0 || room < 0.25) want = 0;
        if (kitten) {
          // Someone in the road ahead: a horn and a touch of the brakes, never a full stop
          const ahead = (kitten.x - c.x) * lane.dir - c.length / 2;
          if (Math.abs(kitten.z - lane.z) < c.half + 0.25 && kitten.y < 1 && ahead > 0 && ahead < 17 && c.speed > 4) {
            if (!c.honked) { c.honked = true; this.events.push({ kind: 'horn', at: this.at(c) }); }
            want = Math.min(want, lane.speed * 0.72);
          }
        }
        c.speed += Math.max(-T.brakeHard * dt, Math.min(T.accelerate * dt, want - c.speed));
        if (c.speed < 0.02) c.speed = 0;
        c.x += c.speed * lane.dir * dt;
      });
    });
    this.cars = this.cars.filter((c) => c.x * this.road.lanes[c.lane].dir < T.edge + 4);
  }

  /** The moving vehicle this point is being hit by. Under or beside a stopped one is safe until it moves. */
  hit(p: Vec3): Vehicle | undefined {
    return this.cars.find((c) => c.speed > 0.4 && p.y < c.height && Math.abs(p.x - c.x) < c.length / 2 + 0.1 && Math.abs(p.z - this.road.lanes[c.lane].z) < c.half + 0.1);
  }
  /** A fast vehicle brushing past, reported once for each. */
  nearMiss(p: Vec3): Vehicle | undefined {
    const c = this.cars.find((c) => !c.missed && c.speed > 4 && p.y < 1.5 && Math.abs(p.x - c.x) < c.length / 2 && Math.abs(p.z - this.road.lanes[c.lane].z) < c.half + 0.8);
    if (c) { c.missed = true; this.events.push({ kind: 'whoosh', at: this.at(c) }); }
    return c;
  }
}
