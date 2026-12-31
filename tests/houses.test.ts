import { describe, expect, it } from 'vitest';
import { CFG } from '../src/config';
import { distXZ, inZone, v } from '../src/sim/geometry';
import { moveOn, readSave } from '../src/sim/game';
import { DT, idle, make } from './housesbot';

const secs = (n: number) => Math.round(n / DT);

describe('the dog that owns a yard', () => {
  it('never leaves its yard, whatever it sees or hears, and never bites across the line', async () => {
    const g = await make(v(4.95, 0.02, -23)), yard = g.level.dogs[0].yard!; g.grumps = []; let out = 0, near = 0, guarded = 0;
    for (let i = 0; i < secs(90); i++) { g.step(DT, { ...idle, meow: i % 400 === 0 }); const d = g.dogs[0]; if (!inZone(d.pos, yard)) out++; if (d.state === 'guard') guarded++; near = Math.max(near, 10 - distXZ(d.pos, g.pos)); }
    expect(out).toBe(0); expect(guarded).toBeGreaterThan(60); expect(near).toBeGreaterThan(9); expect([g.lives, g.condition]).toEqual([9, 100]);
  });
  it('is dangerous one step inside', async () => {
    const g = await make(v(6.3, 0.02, -23)); g.grumps = [];
    for (let i = 0; i < secs(60) && g.condition === 100; i++) g.step(DT, idle);
    expect(g.condition).toBeLessThan(100);
  });
  it('cannot reach the top of the wall', async () => {
    const g = await make(v(11.75, 1.17, -16)); g.grumps = [];
    for (let i = 0; i < secs(60); i++) g.step(DT, { ...idle, meow: i === 60 });
    expect(g.condition).toBe(100); expect(g.pos.y).toBeGreaterThan(1.1);
  });
});

describe('the small loose dog', () => {
  it('keeps to the left side, and cannot follow you up a crate', async () => {
    const g = await make(v(-7.45, 0.8, -13.25)); g.grumps = []; let right = 0; for (let i = 0; i < secs(120); i++) { g.step(DT, { ...idle, meow: i % 900 === 0 }); if (g.dogs[1].pos.x > 0.6) right++; }
    expect(right).toBe(0); expect([g.lives, g.condition]).toEqual([9, 100]);
  });
  it('leaves the crumbled part of the wall to the yard dog, which can reach you there', async () => {
    const g = await make(v(11.75, 0.83, -20.5)); g.grumps = []; for (let i = 0; i < secs(60) && g.condition === 100; i++) g.step(DT, { ...idle, meow: i === 30 }); expect(g.condition).toBe(40);
  });
});

describe('unfriendly people', () => {
  /** Stand beside someone's beat, on open ground by the fallen fence, with the dog out of the way. */
  const beside = async (seed: number) => {
    const g = await make(v(4.4, 0.02, -22.9), seed); g.grumps = g.grumps.slice(0, 1); g.dogs[0].update = () => {};
    Object.assign(g.grumps[0].pos, v(1.5, 0, -23.5)); g.grumps[0].yaw = Math.PI * 1.5; return g;
  };
  it('always shout at least a second before the first stamp, and never take Condition or a life', async () => {
    let stamps = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const g = await beside(seed); let shout = -1, stamp = -1;
      for (let i = 0; i < secs(25); i++) { g.step(DT, idle); for (const e of g.grumpEvents.splice(0)) { if (e.kind === 'shout' && shout < 0) shout = i; if (e.kind === 'stamp' && stamp < 0) stamp = i; } }
      if (stamp >= 0) { stamps++; expect(shout).toBeGreaterThanOrEqual(0); expect((stamp - shout) * DT).toBeGreaterThan(1); }
      expect([g.lives, g.condition]).toEqual([9, 100]);
    }
    expect(stamps).toBeGreaterThan(6);
  });
  it('drive a kitten that does nothing over the line into the yard', async () => {
    let inside = 0;
    for (let seed = 1; seed <= 12; seed++) { const g = await beside(seed), yard = g.level.dogs[0].yard!; for (let i = 0; i < secs(25); i++) { g.step(DT, idle); if (inZone(g.pos, yard)) { inside++; break; } } }
    expect(inside).toBeGreaterThanOrEqual(6);
  });
  it('are always outrun by a sprinting kitten', () => { expect(CFG.grump.chase).toBeLessThan(CFG.kitten.sprint * 0.7); });
  it('lose you under a parked car, and give up', async () => {
    const g = await make(v(2, 0.02, -20)); g.dogs[0].update = () => {};
    let startled = 0; for (let i = 0; i < secs(40); i++) { g.step(DT, { ...idle, crouch: true, meow: i === 120 }); startled += g.events.splice(0).filter((e) => e === 'startled').length; }
    expect(startled).toBe(0); expect(g.grumps.every((x) => !x.busy)).toBe(true);
  });
  it('keep out of the gardens and never walk through a car', async () => {
    let wrong = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const g = await make(v(0, 0.02, -16), seed);
      for (let i = 0; i < secs(60); i++) {
        g.step(DT, { ...idle, forward: 1, yaw: i / 90, meow: i % 500 === 0 }); if (g.phase !== 'playing') g.respawn();
        for (const x of g.grumps) if (Math.abs(x.pos.x) >= 5.2 || g.level.boxes.some((b) => b.min.y < 1 && x.pos.x > b.min.x && x.pos.x < b.max.x && x.pos.z > b.min.z && x.pos.z < b.max.z)) wrong++;
      }
    }
    expect(wrong).toBe(0);
  }, 30_000);
});

describe('the kind stranger', () => {
  const meet = async (lucky: boolean, seed = 3) => {
    const g = await make(undefined, seed); g.lucky = lucky; g.condition = 40; g.fear = 70; g.dogs[0].update = () => {}; g.people = [];
    const gift = g.level.foods[1].at; g.mover.teleport(v(gift.x, 0.02, gift.z - 0.2)); const seen: string[] = []; let calmest = 100;
    for (let i = 0; i < secs(30) && g.phase === 'playing'; i++) { g.step(DT, { ...idle, eat: i > 90 && !g.meal && g.food[1] === 1 }); const now = g.events.splice(0); seen.push(...now); if (now.includes('leave')) calmest = g.fear; }
    return { g, seen, calmest };
  };
  it('puts food down, strokes you until the fear is gone, then walks on', async () => {
    const { g, seen, calmest } = await meet(false);
    expect(seen).toEqual(expect.arrayContaining(['offer', 'foodGone', 'pet', 'leave'])); expect(g.condition).toBeGreaterThanOrEqual(70); expect(calmest).toBeLessThan(5); expect(g.phase).toBe('playing');
  });
  it('takes you home in a lucky run, and only then', async () => {
    const { g, seen } = await meet(true); expect(g.phase).toBe('adopted'); expect(seen).toContain('adopted');
  });
  it('has nothing on the ground before they stop, and is gone once they have fed you', async () => {
    const g = await make(); expect(g.served(1)).toBe(false);
    const { g: after } = await meet(false), save = readSave(JSON.parse(JSON.stringify(after.toSave())))!;
    expect(save.area).toBe('houses'); expect(save.food![1]).toBe(0);
  });
  it('is past the middle of the street, with an unfriendly beat never on top of them, however people are dealt', async () => {
    const spots = new Set<string>(), beats = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const { level } = await make(undefined, seed), k = level.kind!.path[0]; spots.add(`${k.x}`); expect(k.z).toBeLessThan(-26); expect(level.grumps!.length).toBe(3);
      for (const p of level.grumps!) { beats.add(p.path.map((q) => `${q.x},${q.z}`).sort().join()); for (const q of p.path) expect(distXZ(q, k)).toBeGreaterThan(3); }
    }
    expect(spots.size).toBe(3); expect(beats.size).toBe(6);
  });
  it('the lucky run is remembered from area to area and through a save', () => {
    const s = readSave({ version: 2, area: 'road', lives: 5, hisses: [], condition: 80, lucky: true })!;
    expect(moveOn(s, 'houses').lucky).toBe(true); expect(readSave({ ...s, lucky: 'yes' })!.lucky).toBeUndefined();
  });
});
