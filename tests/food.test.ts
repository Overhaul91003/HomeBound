import { describe, expect, it } from 'vitest';
import { CFG } from '../src/config';
import { buildAlley, isConcealed } from '../src/sim/alley';
import { distXZ, v, type Vec3 } from '../src/sim/geometry';
import { Game, readSave, type Input, type Save } from '../src/sim/game';
import { KittenMover } from '../src/sim/mover';

const DT = 1 / 60, N = CFG.nourishment, level = buildAlley(), meal = level.foods[0];
const idle: Input = { forward: 0, right: 0, sprint: false, crouch: false, jump: false, hiss: false, meow: false, yaw: 0 };
const byFood = v(meal.at.x + 0.2, 0.02, meal.at.z), byPuddle = v(level.puddles[0].x, 0.02, level.puddles[0].z);
const make = async (at: Vec3, save?: Save, calm = true) => {
  const g = new Game(level, await KittenMover.create(level.boxes, at), save, () => 0.5);
  if (calm) { g.dog.update = () => {}; g.dog.canCatch = () => false; }
  steps(g, 0.3);
  return g;
};
const steps = (g: Game, s: number, i: Partial<Input> = {}) => { for (let n = 0; n < Math.round(s / DT); n++) g.step(DT, { ...idle, ...i }); };
const press = (g: Game, i: Partial<Input> = {}) => g.step(DT, { ...idle, eat: true, ...i });

describe('food is bait', () => {
  it('takes about four seconds and fills most of the belly', async () => {
    const g = await make(byFood), before = g.nourishment;
    press(g); steps(g, 3.8);
    expect(g.meal).not.toBeNull();
    steps(g, 0.4);
    expect(g.meal).toBeNull(); expect(g.food[0]).toBe(0);
    expect(g.nourishment - before).toBeGreaterThan(meal.amount - 2);
    expect(g.inReach).toBeNull();
  });
  it('keeps what was eaten when you break off, and lets you come back for the rest', async () => {
    const g = await make(byFood), before = g.nourishment;
    press(g); steps(g, 2); g.step(DT, { ...idle, forward: 1 });
    expect(g.meal).toBeNull();
    expect(g.food[0]).toBeCloseTo(0.5, 1);
    expect(g.nourishment - before).toBeGreaterThan(meal.amount * 0.45);
    press(g); steps(g, 2.2);
    expect(g.food[0]).toBe(0);
  });
  it('moves off on the very step you ask to', async () => {
    const g = await make(byFood);
    press(g); steps(g, 1);
    g.step(DT, { ...idle, right: 1, sprint: true });
    expect(g.speed).toBeGreaterThan(0.3);
  });
  it('ignores keys still held from walking up, but not a new direction', async () => {
    const g = await make(byFood), held = { forward: 1, yaw: Math.PI / 2 };
    press(g, held); steps(g, 0.5, held);
    expect(g.meal).not.toBeNull();
    g.step(DT, { ...idle, forward: -1, yaw: Math.PI / 2 });
    expect(g.meal).toBeNull();
  });
  it('is never restored by a lost life or a reload', async () => {
    const g = await make(byFood);
    press(g); steps(g, 2);
    const left = g.food[0];
    g.respawn();
    expect(g.food[0]).toBe(left); expect(g.meal).toBeNull();
    const again = await make(byFood, JSON.parse(JSON.stringify(g.toSave())));
    expect(again.food[0]).toBe(left); expect(again.nourishment).toBeCloseTo(g.nourishment, 0);
  });
  it('still loads a save from before food existed', async () => {
    const g = await make(byFood, readSave({ version: 1, lives: 6, hisses: 1, condition: 80 })!);
    expect(g.lives).toBe(6); expect(g.food).toEqual([1]); expect(g.nourishment).toBeGreaterThan(N.low);
  });
  it('sits in the open, right beside the dog’s round', () => {
    expect(isConcealed(meal.at, level)).toBe(false);
    const legs = level.dogs[0].patrol.map((a, i) => [a, level.dogs[0].patrol[(i + 1) % level.dogs[0].patrol.length]]);
    const gap = Math.min(...legs.map(([a, b]) => {
      const k = Math.max(0, Math.min(1, ((meal.at.x - a.x) * (b.x - a.x) + (meal.at.z - a.z) * (b.z - a.z)) / distXZ(a, b) ** 2));
      return distXZ(meal.at, v(a.x + (b.x - a.x) * k, 0, a.z + (b.z - a.z) * k));
    }));
    expect(gap).toBeLessThan(1.2);
  });
  it('can be heard by a close dog but not a distant one', async () => {
    for (const [d, heard] of [[1.8, true], [4, false]] as const) {
      const g = await make(byFood, undefined, false);
      g.dog.canSee = () => false; g.dog.pos = v(g.pos.x + d, 0, g.pos.z);
      Object.assign(CFG.dog, { patrolSpeed: 0 });
      press(g); steps(g, 1.5);
      CFG.dog.patrolSpeed = 0.95;
      expect(g.dog.state !== 'patrol').toBe(heard);
    }
  });
  it('being caught mid-bite ends the meal', async () => {
    const g = await make(byFood, undefined, false);
    press(g); steps(g, 0.5);
    g.dog.pos = v(g.pos.x + 0.3, 0, g.pos.z); g.dog.lastKnown = g.pos; g.dog.state = 'chase'; g.step(DT, idle);
    expect(g.pinned).toBeGreaterThan(0); expect(g.meal).toBeNull();
  });
});

describe('hunger', () => {
  it('water takes the edge off but never fills you up', async () => {
    const g = await make(byPuddle); g.nourishment = 5;
    press(g); steps(g, 12);
    expect(g.nourishment).toBeGreaterThan(N.low); expect(g.nourishment).toBeLessThanOrEqual(N.drinkUpTo);
    expect(g.meal).toBeNull();
  });
  it('slows Energy and stops rest from healing, but never kills', async () => {
    const rest = async (n: number) => { const g = await make(level.spawn); g.nourishment = n; g.condition = 60; g.energy = 0; steps(g, 3); return g; };
    const fed = await rest(80), starved = await rest(0);
    expect(fed.condition).toBeGreaterThan(70); expect(starved.condition).toBe(60);
    expect(starved.energy).toBeLessThan(fed.energy * 0.6); expect(starved.energy).toBeGreaterThan(0);
    steps(starved, 60);
    expect([starved.lives, starved.condition, starved.phase]).toEqual([9, 60, 'playing']);
  });
  it('a full belly lasts several minutes, and hunger is announced once', async () => {
    const g = await make(level.spawn); g.nourishment = 80; g.events.length = 0;
    steps(g, 300); expect(g.hungry).toBe(false);
    steps(g, 180); expect(g.events.filter((e) => e === 'hungry')).toHaveLength(1);
  });
});
