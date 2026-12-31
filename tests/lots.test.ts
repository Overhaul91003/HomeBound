import { describe, expect, it } from 'vitest';
import { CFG } from '../src/config';
import { isConcealed } from '../src/sim/alley';
import { Dog, dogNav, type DogSize } from '../src/sim/dog';
import { distXZ, v, yawTo, type Vec3 } from '../src/sim/geometry';
import { Game, moveOn, readSave, type Input } from '../src/sim/game';
import { buildLots } from '../src/sim/lots';
import { KittenMover } from '../src/sim/mover';
import { NavGrid } from '../src/sim/nav';

const DT = 1 / 60, level = buildLots();
const idle: Input = { forward: 0, right: 0, sprint: false, crouch: false, jump: false, hiss: false, meow: false, yaw: 0 };
const make = async (at: Vec3 = level.spawn, calm = false) => {
  const g = new Game(level, await KittenMover.create(level.boxes, at), null, () => 0.5);
  if (calm) for (const d of g.dogs) { d.update = () => {}; d.canCatch = () => false; }
  return g;
};
const steps = (g: Game, s: number, i: Partial<Input> = {}) => { for (let n = 0; n < Math.round(s / DT); n++) g.step(DT, { ...idle, ...i }); };
/** Walk through points; tap jump once whenever progress stops, as a person would. */
const follow = (g: Game, points: Vec3[], o: Partial<Input> = {}) => {
  for (const p of points) {
    let stuck = 0;
    for (let n = 0; n < 2700 && distXZ(g.pos, p) > 0.12; n++) {
      stuck = g.speed < 0.25 && g.mover.grounded ? stuck + 1 : 0;
      g.step(DT, { ...idle, forward: 1, yaw: yawTo(g.pos, p), jump: stuck === 12, ...o });
      if (stuck > 12) stuck = 0;
      if (g.phase !== 'playing') return;
    }
  }
};
describe('the kitten in the crate', () => {
  const at = v(-6.98, 0.02, -31);
  it('answers a call, and is let out by pulling and holding still', async () => {
    const g = await make(at, true), c = g.captive!; steps(g, 0.2); g.step(DT, { ...idle, meow: true }); steps(g, 1); expect(g.captiveEvents).toContain('cry');
    expect(g.atCrate).toBe(true); g.step(DT, { ...idle, eat: true }); steps(g, 1.5); expect(g.pushing).toBe(true); expect(c.pull).toBeGreaterThan(0.4); expect(g.captiveEvents).toContain('creak');
    steps(g, 3, { right: 1 }); expect(c.freed).toBe(false); expect(c.pull).toBe(0); // letting go lets it slip back
    follow(g, [at]); g.step(DT, { ...idle, eat: true }); steps(g, 3.4); expect(c.freed).toBe(true); expect(g.toSave().friend).toBe(true); expect(g.pushing).toBe(false);
    steps(g, 8); expect(c.state).toBe('gone'); expect(c.pos.z).toBeLessThan(-34.5); expect(g.atCrate).toBe(false);
  });
  it('is remembered all the way home, and through a lost life', async () => {
    const g = await make(at, true); g.step(DT, { ...idle, eat: true }); steps(g, 3.4); g.respawn(); expect(g.friend).toBe(true);
    const next = moveOn(g.toSave(), 'road'); expect(readSave(JSON.parse(JSON.stringify(next)))!.friend).toBe(true); expect(moveOn(next, 'houses').friend).toBe(true);
    const again = new Game(level, await KittenMover.create(level.boxes, level.spawn), g.toSave()); expect(again.captive!.state).toBe('gone');
    expect((await make()).toSave().friend).toBeUndefined();
  });
  it('is worth a risk: the creaking brings a dog that is in the same yard', async () => {
    const g = await make(at); g.dogs[0].pos = v(-1.5, 0, -28); g.dogs[1].update = () => {}; g.dogs[0].yaw = Math.PI; let came = false;
    g.step(DT, { ...idle, eat: true }); for (let i = 0; i < 200; i++) { g.step(DT, idle); came ||= g.dogs[0].state !== 'patrol'; } expect(came).toBe(true);
  });
  it('can be reached on foot, and its crate blocks nobody\'s way', () => {
    for (const nav of [big, small]) expect(nav.isFree(v(-5.6, 0, -31))).toBe(true);
    const k = new NavGrid(level.boxes, { ...level.bounds, minZ: -37 }, 0.09, 0.03, 0.14); expect(k.path(level.spawn, v(-6.98, 0, -31)).length).toBeGreaterThan(0); expect(k.isFree(v(-6.98, 0, -31))).toBe(true);
  });
});
const [big, small] = level.dogs.map((d) => dogNav(level, d.size));

describe('the ways through', () => {
  it('left: up the crates, along the dock and ledge, over the wall and down', async () => {
    const g = await make(v(-7.55, 0.02, -2), true);
    follow(g, [v(-7.55, 0, -3.05), v(-7.55, 0, -3.75), v(-7.55, 0, -4.6), v(-7.7, 0, -11.75)]);
    expect(g.pos.y).toBeGreaterThan(CFG.dogSize.big.reachHeight);
    // The gap to the ledge needs a running jump
    let jumped = false;
    for (let i = 0; i < 240 && g.pos.z > -14; i++) { const j: boolean = !jumped && g.pos.z < -11.85; jumped ||= j; g.step(DT, { ...idle, forward: 1, sprint: true, yaw: yawTo(g.pos, v(-7.75, 0, -16)), jump: j }); }
    expect(g.pos.y).toBeGreaterThan(CFG.dogSize.big.reachHeight);
    follow(g, [v(-7.7, 0, -24.8)]);
    expect(g.pos.y).toBeGreaterThan(CFG.dogSize.big.reachHeight);
    follow(g, [v(-7.6, 0, -25.4), v(-7.6, 0, -26.1), v(-7.4, 0, -27.2)]);
    expect(g.pos.y).toBeLessThan(0.05);
  });
  it('right: through every duct and the hole in the wall', async () => {
    const g = await make(v(6.7, 0.02, -2.6), true);
    follow(g, [v(6.7, 0, -20.8)], { crouch: true, jump: false });
    expect(g.pos.z).toBeLessThan(-20.6);
  });
  it('out: the hole in the far fence ends the area', async () => {
    const g = await make(v(3, 0.02, -33.4), true);
    steps(g, 3, { forward: 1, crouch: true });
    expect(g.phase).toBe('escaped');
  });
  it('every climbable stack can be climbed', async () => {
    for (const [x, z] of [[1.84, -13.2], [1.44, -29.6]]) {
      const g = await make(v(x, 0.02, z), true);
      follow(g, [v(x, 0, z - 0.75), v(x, 0, z - 1.45), v(x, 0, z - 2.15)]);
      expect(g.pos.y).toBeGreaterThan(1.35);
    }
  });
});

describe('two dogs, two answers', () => {
  const catches = (size: DogSize, from: Vec3, at: Vec3, height = 0.14) => {
    const d = new Dog(from, level.dogs[0].patrol, dogNav(level, size), level.boxes, () => 0.5, CFG.dogSize[size]);
    d.lastKnown = { ...at }; d.state = 'chase';
    const t = { pos: at, height, speed: 0, crouched: true, concealed: isConcealed(at, level) };
    for (let i = 0; i < 10 / DT; i++) { d.update(DT, t, []); if (d.canCatch(t)) return true; }
    return false;
  };
  it('under a car beats the big dog, not the small one', () => {
    const at = v(-3.2, 0, -9.5), from = v(-0.8, 0, -9.5);
    expect([catches('big', from, at), catches('small', from, at)]).toEqual([false, true]);
  });
  it('the middle crate beats the small dog, not the big one', () => {
    const at = v(1.84, 0.9, -14.65), from = v(0.3, 0, -14.6);
    expect([catches('big', from, at, 0.24), catches('small', from, at, 0.24)]).toEqual([true, false]);
  });
  it('ducts, the ledge and the top crate beat both', () => {
    for (const [at, from] of [[v(6.7, 0, -9.4), v(5.6, 0, -11.6)], [v(-7.7, 1.4, -18), v(-6.4, 0, -17)], [v(1.84, 1.4, -15.35), v(0.3, 0, -15)]])
      expect([catches('big', from, at), catches('small', from, at)]).toEqual([false, false]);
  });
  it('each dog can walk its whole round, and only the small one fits the hole in the wall', () => {
    level.dogs.forEach((d, i) => { const nav = i ? small : big; for (const p of [d.spawn, ...d.patrol]) expect(distXZ(nav.path(d.spawn, p).at(-1) ?? d.spawn, p), `${d.size} ${JSON.stringify(p)}`).toBeLessThan(0.25); });
    expect([big.isFree(v(6.7, 0, -20.1)), small.isFree(v(6.7, 0, -20.1))]).toEqual([false, true]);
    expect([big.isFree(level.spawn), small.isFree(level.spawn)]).toEqual([false, false]);
  });
});

describe('hunting as a pack', () => {
  it('a bark brings the other dog to look, but only within earshot', async () => {
    for (const [away, comes] of [[8, true], [18, false]] as const) {
      const g = await make(v(0, 0.02, -4));
      g.dogs[0].pos = v(0, 0, -4 - away); g.dogs[0].canSee = () => false;
      g.dogs[1].pos = v(0, 0, -5.5); g.dogs[1].yaw = Math.PI; g.dogs[1].awareness = 0.99;
      if (!comes) g.dogs[0].pos = v(0, 0, -5.5 - away);
      steps(g, 0.05);
      expect(g.dogs[1].state).toBe('chase'); expect(g.dogs[0].state).toBe(comes ? 'investigate' : 'patrol');
    }
  });
  it('one catch never turns into two: the other dog holds off', async () => {
    const g = await make(v(0, 0.02, -5));
    g.dogs.forEach((d, i) => { d.pos = v(i ? 0.35 : -0.5, 0, -5); d.lastKnown = g.pos; d.state = 'chase'; });
    steps(g, CFG.caught.pinTime + 1.5);
    expect([g.lives, g.phase]).toEqual([9, 'playing']); expect(g.condition).toBe(40);
  });
  it('one hiss counts once for each dog that is close', async () => {
    const g = await make(v(0, 0.02, -5));
    g.dogs[0].pos = v(-1.2, 0, -6); g.dogs[1].pos = v(1.2, 0, -6);
    g.step(DT, { ...idle, hiss: true });
    expect(g.dogs.map((d) => d.hisses)).toEqual([1, 1]); expect(g.toSave().hisses).toEqual([1, 1]);
  });
  it('dogs never stand inside each other', async () => {
    const g = await make();
    g.dogs[1].pos = v(0, 0, -10); g.dogs[0].pos = v(0.05, 0, -10);
    steps(g, 1.5);
    expect(distXZ(g.dogs[0].pos, g.dogs[1].pos)).toBeGreaterThan(0.35);
  });
});

describe('the den', () => {
  it('is safe even with the big dog at the door', async () => {
    const g = await make(v(-4.02, 0.02, -0.3));
    g.dogs[0].pos = v(-4, 0, -0.95); g.dogs[0].lastKnown = g.pos; g.dogs[0].state = 'chase';
    steps(g, 20);
    expect([g.condition, g.lives]).toEqual([100, 9]); expect(g.dogs[0].state).not.toBe('chase');
  });
});

describe('the tin on the ledge', () => {
  it('pulls a dog off guard and towards the crash', async () => {
    const tin = level.knocks[0], g = await make(v(tin.at.x - 0.3, tin.at.y + 0.02, tin.at.z));
    steps(g, 0.2);
    const d = g.dogs[0]; g.dogs[1].pos = v(4, 0, -18); g.dogs[1].update = () => {};
    d.pos = v(-5.7, 0, -9.2); d.lastKnown = g.pos; d.state = 'chase';
    steps(g, 1);
    expect(d.state).toBe('guard');
    g.step(DT, { ...idle, eat: true }); steps(g, CFG.knock.fallTime + 0.1);
    expect(g.crashes).toHaveLength(1); expect(d.state).toBe('investigate');
    const before = distXZ(d.pos, tin.lands); steps(g, 3);
    expect(distXZ(d.pos, tin.lands)).toBeLessThan(before - 1);
    expect(g.nudgeable).toBe(-1); g.respawn(); expect(g.knocked[0]).toBeNull();
  });
});

describe('moving between areas', () => {
  it('carries the kitten over but starts fresh with new dogs', () => {
    const s = moveOn({ version: 2, area: 'alley', lives: 5, hisses: [3], condition: 40, nourishment: 80, food: [0] }, 'lots');
    expect(s).toEqual({ version: 2, area: 'lots', lives: 5, hisses: [], condition: CFG.respawn.condition, nourishment: 80 });
  });
  it('reads old saves and refuses damaged ones', () => {
    expect(readSave({ version: 1, lives: 6, hisses: 2, condition: 80 })).toMatchObject({ version: 2, area: 'alley', lives: 6, hisses: [2] });
    for (const bad of [null, 5, {}, { version: 2, area: 'moon', lives: 3, hisses: [], condition: 50 }, { version: 2, area: 'lots', lives: 0, hisses: [], condition: 50 }, { version: 2, area: 'lots', lives: 3, hisses: 'x', condition: 50 }])
      expect(readSave(bad)).toBeNull();
  });
});
