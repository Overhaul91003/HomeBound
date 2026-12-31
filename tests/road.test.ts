import { describe, expect, it } from 'vitest';
import { CFG } from '../src/config';
import { distXZ, v } from '../src/sim/geometry';
import { readSave } from '../src/sim/game';
import { LeadDog, Person } from '../src/sim/people';
import { roadFloor } from '../src/sim/road';
import { Traffic } from '../src/sim/traffic';
import { DT, dice, idle, make, road } from './roadbot';

const fresh = (seed = 3) => new Traffic(road.road!, dice(seed));
const run = (t: Traffic, s: number, each: () => void = () => {}) => { for (let i = 0; i < s * 60; i++) { t.step(DT, null); each(); } };

describe('traffic', () => {
  it('never drives through the car in front, and keeps coming', () => {
    const t = fresh(), ids = new Set<number>(); let tight = Infinity;
    run(t, 240, () => {
      for (const c of t.cars) ids.add(c.id);
      for (let l = 0; l < 4; l++) { const q = t.cars.filter((c) => c.lane === l).sort((a, b) => a.x - b.x); for (let i = 1; i < q.length; i++) tight = Math.min(tight, q[i].x - q[i - 1].x - (q[i].length + q[i - 1].length) / 2); }
    });
    expect(tight).toBeGreaterThan(0.5); expect(ids.size).toBeGreaterThan(60);
  });
  it('is never moving on the crossing while people may walk', () => {
    const t = fresh(9), { x0, x1 } = road.road!.crossing; let bad = 0, walks = 0;
    run(t, 300, () => { if (t.light !== 'walk') return; walks++; if (t.cars.some((c) => Math.abs(c.x - (x0 + x1) / 2) < (x1 - x0) / 2 + c.length / 2 && c.speed > 0.2)) bad++; });
    expect(walks).toBeGreaterThan(1000); expect(bad).toBe(0);
  });
  it('can always be seen coming: at least three seconds from the edge of sight', () => {
    for (const l of road.road!.lanes) expect(34 / l.speed).toBeGreaterThan(3);
  });
  it('leaves gaps long enough to sprint one carriageway, again and again', () => {
    const t = fresh(4); let open = 0, spells = 0, was = false;
    run(t, 240, () => { const ok = t.cars.filter((c) => c.lane < 2).every((c) => t.eta(c, 1.6) > 2.6 && !(Math.abs(c.x - 1.6) < 3)); if (ok && !was) spells++; was = ok; if (ok) open++; });
    expect(spells).toBeGreaterThan(8); expect(open / 60).toBeGreaterThan(20);
  });
});

describe('the kitten in the road', () => {
  const car = (x: number, speed: number) => ({ id: 999, lane: 0, kind: 'car' as const, colour: 0, x, speed, length: 4.2, half: 0.9, height: 1.45, wait: 0, committed: true, honked: false, missed: false });
  it('a moving car takes a life however healthy you are, after a horn', async () => {
    const g = await make(v(0, 0.02, -6.5)); g.traffic!.cars = [car(-16, 8.5)];
    let horn = false;
    for (let i = 0; i < 300 && g.phase === 'playing'; i++) { g.step(DT, idle); horn ||= g.traffic!.events.some((e) => e.kind === 'horn'); }
    expect([g.phase, g.lostTo, g.lives, horn]).toEqual(['lifeLost', 'car', 8, true]);
    g.respawn(); expect(distXZ(g.pos, road.spawn)).toBeLessThan(0.1);
  });
  it('standing between two lanes frightens but never kills', async () => {
    const g = await make(v(0, 0.02, -8.05)); let scares = 0;
    for (let i = 0; i < 60 * 60; i++) { g.step(DT, idle); scares += g.events.splice(0).filter((e) => e === 'nearMiss').length; }
    expect(g.phase).toBe('playing'); expect(scares).toBeGreaterThan(3);
  });
  it('a stopped car is solid but can be crawled under, and is safe until it moves', async () => {
    const g = await make(v(0, 0.02, -5)); const c = { ...car(0, 0), wait: 1e9 }; g.traffic!.cars = [c]; g.dogs[0].update = () => {};
    const only = () => { g.traffic!.cars = [c]; };
    for (let i = 0; i < 120; i++) { only(); g.step(DT, { ...idle, forward: 1 }); }
    expect(g.pos.z).toBeGreaterThan(-5.6);
    for (let i = 0; i < 180; i++) { only(); g.step(DT, { ...idle, forward: 1, crouch: true }); }
    expect(g.pos.z).toBeLessThan(-6); expect(g.phase).toBe('playing');
    c.wait = 0; for (let i = 0; i < 60 && g.phase === 'playing'; i++) { only(); g.step(DT, { ...idle, crouch: true }); }
    expect(g.lostTo).toBe('car'); expect(g.phase).toBe('lifeLost');
  });
  it('the bridge passes safely over the traffic', async () => {
    const g = await make(v(-16.7, 3.1, -9.6)); for (const d of g.dogs) d.update = () => {};
    for (let i = 0; i < 60 * 30; i++) g.step(DT, idle);
    expect(g.phase).toBe('playing'); expect(g.pos.y).toBeGreaterThan(3);
  });
});

describe('the dog on a lead', () => {
  it('never gets further from its owner than the lead', async () => {
    const g = await make(v(9, 0.02, 0.4)), d = g.dogs[0] as LeadDog; let far = 0, barks = 0;
    for (let i = 0; i < 60 * 60; i++) { g.step(DT, idle); far = Math.max(far, distXZ(d.pos, d.owner.pos)); barks += g.dogEvents.splice(0).filter((e) => e.event === 'spotted').length; }
    expect(far).toBeLessThan(CFG.lead.length + 0.05); expect(barks).toBeGreaterThan(0);
    // Hugging the shop fronts keeps you out of its reach
    expect(g.condition).toBe(100);
  });
  it('does bite if you walk into its reach, then its owner drags it off', async () => {
    const g = await make(v(9, 0.02, -3.2)); g.dogs[0].awareness = 0;
    for (let i = 0; i < 60 * 30 && g.condition === 100; i++) g.step(DT, idle);
    expect(g.condition).toBe(40); expect(g.lives).toBe(9);
    for (let i = 0; i < 60 * 2; i++) g.step(DT, idle);
    expect(g.dogs[0].state).toBe('patrol'); expect(g.phase).toBe('playing');
  });
});

describe('the loose stray', () => {
  it('walks both pavements and the bridge, always on its floor, and never steps into the road', async () => {
    const g = await make(v(0, 0.02, 0.36)), d = g.dogs[1]; const been = new Set<string>(); let wrong = 0;
    for (let i = 0; i < 60 * 240; i++) { d.update(DT, { pos: v(0, 0, 60), height: 0.24, speed: 0, crouched: false, concealed: true }, []); const p = d.pos;
      been.add(p.y > 3 ? 'deck' : p.z > -5 ? 'near' : p.z < -19 ? 'far' : 'road'); if (p.y !== roadFloor(p)) wrong++; }
    expect([...been].sort()).toEqual(['deck', 'far', 'near']); expect(wrong).toBe(0);
  });
  it('cannot get its head into a box on the bridge, but catches you beside it', async () => {
    for (const inside of [true, false]) {
      const g = await make(v(inside ? -17.18 : -16.7, 3.07, inside ? -11.9 + 5.6 : -9)), d = g.dogs[1]; d.pos = v(-16.6, 3.05, -13); d.lastKnown = { ...g.pos }; d.state = 'chase';
      for (let i = 0; i < 60 * 12; i++) g.step(DT, { ...idle, crouch: true }); expect(g.condition === 100).toBe(inside);
    }
  });
});

describe('people', () => {
  it('only step onto the crossing when it is safe, and get over in time', () => {
    const t = fresh(6), walkers = road.people!.filter((p) => p.crossAt !== undefined).map((p) => new Person(p, dice(8)));
    let bad = 0; const crossed = new Set<number>();
    run(t, 300, () => walkers.forEach((w, i) => { w.step(DT, t); if (w.pos.z < -5 && w.pos.z > -18.8) { crossed.add(i); if (t.light === 'drive' || t.light === 'amber') bad++; if (t.cars.some((c) => c.speed > 0.4 && Math.abs(c.x - w.pos.x) < c.length / 2 && Math.abs(road.road!.lanes[c.lane].z - w.pos.z) < 1.1)) bad++; } }));
    expect(crossed.size).toBe(2); expect(bad).toBe(0);
  });
  it('brush past without stopping, and do not hear you', async () => {
    const g = await make(v(0, 0.02, -2.2)); const seen = new Set<string>();
    for (let i = 0; i < 60 * 60; i++) { g.step(DT, { ...idle, meow: g.walkers.some((w) => distXZ(w.pos, g.pos) < 2) }); g.events.splice(0).forEach((e) => seen.add(e)); if (g.phase !== 'playing') break; }
    expect([...seen]).toContain('brushed'); expect([...seen]).toContain('unheard'); expect(g.lostTo === 'car' && g.phase !== 'playing').toBe(false);
  });
});
it('saves remember the road', () => {
  expect(readSave({ version: 2, area: 'road', lives: 4, hisses: [1], condition: 70 })).toMatchObject({ area: 'road', lives: 4 });
});
