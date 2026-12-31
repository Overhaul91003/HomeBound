import { beforeAll, describe, expect, it } from 'vitest';
import { CFG } from '../src/config';
import { buildAlley, isConcealed } from '../src/sim/alley';
import { Dog, type Target } from '../src/sim/dog';
import { distXZ, v, yawTo, type Vec3 } from '../src/sim/geometry';
import { Game, type Input } from '../src/sim/game';
import { KittenMover } from '../src/sim/mover';
import { NavGrid } from '../src/sim/nav';

const DT = 1 / 60;
const idle: Input = { forward: 0, right: 0, sprint: false, crouch: false, jump: false, hiss: false, meow: false, yaw: 0 };
const level = buildAlley();
const nav = new NavGrid(level.boxes, level.bounds);
const target = (pos: Vec3, o: Partial<Target> = {}): Target =>
  ({ pos, height: 0.24, speed: 0, crouched: false, concealed: isConcealed(pos, level), ...o });
const dogAt = (p: Vec3, look?: Vec3) => {
  const d = new Dog(p, level.dogs[0].patrol, nav, level.boxes, () => 0.5);
  if (look) d.yaw = yawTo(p, look);
  return d;
};
const run = (d: Dog, s: number, t: Target, stop?: () => boolean) => {
  for (let i = 0; i < s / DT; i++) { d.update(DT, t, []); if (stop?.()) return i * DT; }
  return s;
};
let make: (at?: Vec3, save?: ConstructorParameters<typeof Game>[2]) => Promise<Game>;
beforeAll(() => {
  make = async (at, save) => {
    const g = new Game(level, await KittenMover.create(level.boxes, at ?? level.spawn), save, () => 0.5);
    return g;
  };
});
const steps = (g: Game, s: number, i: Partial<Input> = {}, stop?: () => boolean) => {
  for (let n = 0; n < s / DT; n++) { g.step(DT, { ...idle, ...i }); if (stop?.()) return; }
};
/** Keep the dog out of the way for movement tests. */
const calm = (g: Game) => { g.dog.update = () => {}; g.dog.canCatch = () => false; return g; };

describe('hissing', () => {
  it('works three times per dog, weaker each time, then never again', () => {
    const k = v(0, 0, -8.5), d = dogAt(v(0, 0, -10), k), times: number[] = [];
    for (let i = 0; i < 3; i++) {
      expect(d.hiss(k)).toBe('startled');
      times.push(run(d, 5, target(k), () => d.state !== 'hesitate'));
    }
    CFG.hiss.durations.forEach((s, i) => expect(times[i]).toBeCloseTo(s, 1));
    d.pos = v(0, 0, -10);
    expect(d.hiss(k)).toBe('ignored');
    expect(d.state).toBe('chase');
  });
  it('is not spent out of range or through a wall', () => {
    const d = dogAt(v(0, 0, -10));
    expect(d.hiss(v(0, 0, -5))).toBe('outOfRange');
    d.pos = v(-1, 0, -17);
    expect(d.hiss(v(-1, 0, -18.6))).toBe('outOfRange');
    expect(d.hisses).toBe(0);
  });
  it('has a cooldown so it cannot be chained', async () => {
    const g = await make(v(0, 0.02, -8.5));
    g.dog.pos = v(0, 0, -10);
    g.step(DT, { ...idle, hiss: true });
    steps(g, 1, { hiss: true });
    expect(g.dog.hisses).toBe(1);
  });
  it('is remembered after a lost life and in a save', async () => {
    const g = await make();
    g.dog.hisses = 2; g.respawn();
    expect(g.dog.hisses).toBe(2);
    expect((await make(undefined, g.toSave())).dog.hisses).toBe(2);
  });
});

describe('dog senses', () => {
  it('does not see behind itself or through walls', () => {
    expect(dogAt(v(0, 0, -10), v(0, 0, -20)).canSee(target(v(0, 0, -6)))).toBe(false);
    expect(dogAt(v(-1, 0, -16.5), v(-1, 0, -20)).canSee(target(v(-1, 0, -20)))).toBe(false);
    expect(dogAt(v(0, 0, -10), v(0, 0, -6)).canSee(target(v(0, 0, -6)))).toBe(true);
  });
  it('investigates where a noise was, not where the kitten is', () => {
    const d = dogAt(v(1.4, 0, -16), v(1.4, 0, -10)), noise = v(1, 0, -9), hidden = target(v(-3, 0, -0.1));
    d.update(DT, hidden, [{ pos: noise, radius: 12 }]);
    expect(d.state).toBe('investigate');
    run(d, 12, hidden, () => d.state === 'search');
    expect(distXZ(d.pos, noise)).toBeLessThan(0.4);
  });
  it('loses a hidden kitten, searches, then gives up', () => {
    const d = dogAt(v(1, 0, -9), v(0, 0, -5));
    d.lastKnown = v(0, 0, -5); d.state = 'chase';
    const t = target(v(-1, 0, -20)); // on the far side of the mid fence
    run(d, 5, t, () => d.state === 'search');
    expect(d.state).toBe('search');
    expect(run(d, 20, t, () => d.state === 'patrol')).toBeLessThan(15);
  });
  it('cannot reach the middle of the car crawl space, guards it, then leaves', () => {
    const t = target(v(-1.4, 0, -13), { crouched: true, height: 0.14 });
    const d = dogAt(v(1, 0, -13), t.pos);
    d.lastKnown = { ...t.pos }; d.state = 'chase';
    let caught = false, guarded = false;
    run(d, 14, t, () => { caught ||= d.canCatch(t); guarded ||= d.state === 'guard'; return guarded && d.state === 'patrol'; });
    expect({ caught, guarded, state: d.state }).toEqual({ caught: false, guarded: true, state: 'patrol' });
  });
  it('can walk its whole patrol', () => {
    const d = dogAt(level.dogs[0].spawn), seen = new Set<number>();
    run(d, 120, target(v(-3, 0, -0.1)), () => { level.dogs[0].patrol.forEach((p, i) => distXZ(p, d.pos) < 0.4 && seen.add(i)); return seen.size === level.dogs[0].patrol.length; });
    expect(seen.size).toBe(level.dogs[0].patrol.length);
  });
});

describe('kitten body', () => {
  it('fits under the skip only when crouched, and cannot stand up inside', async () => {
    const g = calm(await make(v(1.8, 0.02, -5.3)));
    steps(g, 2, { forward: 1, yaw: -Math.PI / 2 });
    expect(g.pos.x).toBeLessThan(2.3);
    steps(g, 2.5, { forward: 1, yaw: -Math.PI / 2, crouch: true });
    expect(g.pos.x).toBeGreaterThan(2.7);
    steps(g, 0.2);
    expect(g.mover.crouched).toBe(true);
  });
  it('can climb the crates beyond the reach of a dog', async () => {
    const g = calm(await make(v(-3.55, 0.02, -5.3)));
    steps(g, 6, { forward: 1, jump: true }, () => g.pos.y > 1.1 && g.mover.grounded);
    expect(g.pos.y).toBeGreaterThan(CFG.dogSize.medium.reachHeight);
  });
  it('squeezes through the mid fence and out of the far fence', async () => {
    const g = calm(await make(v(-3.32, 0.02, -17.5)));
    steps(g, 3, { forward: 1, crouch: true });
    expect(g.pos.z).toBeLessThan(-18.3);
    g.mover.teleport(v(0, 0.02, -28.6));
    steps(g, 3, { forward: 1, crouch: true });
    expect(g.phase).toBe('escaped');
  });
  it('runs out of breath when sprinting', async () => {
    const g = calm(await make(v(0, 0.02, 0)));
    steps(g, 6, { forward: 1, sprint: true });
    expect(g.energy).toBeLessThan(20);
    expect(g.speed).toBeLessThan(2);
  });
});

describe('being caught and nine lives', () => {
  const grab = (g: Game) => { g.dog.pos = v(g.pos.x + 0.3, 0, g.pos.z); g.dog.lastKnown = g.pos; g.dog.state = 'chase'; g.step(DT, idle); };
  it('a healthy kitten survives one catch and loses a life on the second', async () => {
    const g = await make(v(0, 0.02, -8));
    grab(g);
    expect([g.lives, g.condition, g.phase]).toEqual([9, 40, 'playing']);
    steps(g, 1.3); grab(g);
    expect([g.lives, g.phase]).toEqual([8, 'lifeLost']);
  });
  it('wakes safely in the den without restoring lives, and ends after nine', async () => {
    const g = await make(v(0, 0.02, -8));
    for (let left = 8; left >= 0; left--) {
      g.mover.teleport(v(0, 0.02, -8)); g.condition = 40; grab(g);
      expect(g.lives).toBe(left);
      if (left) {
        g.respawn();
        expect(g.condition).toBeGreaterThan(CFG.caught.surviveAbove);
        steps(g, 0.5);
        expect(g.phase).toBe('playing');
      }
    }
    expect(g.phase).toBe('gameOver');
  });
  it('leaves an idle kitten in the den alone for two minutes', async () => {
    const g = await make();
    steps(g, 120);
    expect([g.lives, g.condition]).toEqual([9, 100]);
  });
});

describe('fear', () => {
  const scared = async () => {
    const g = calm(await make(v(0.5, 0.02, -17)));
    const out: string[] = [];
    const go = (s: number, i: Partial<Input>) => steps(g, s, i, () => { g.fear = 90; out.push(...g.events.splice(0)); return false; });
    return { go, out };
  };
  it('staying still always holds the mew in', async () => {
    const { go, out } = await scared();
    go(10, {});
    expect(out).toContain('breathCatch'); expect(out).toContain('mewHeld'); expect(out).not.toContain('mew');
  });
  it('moving through the warning lets it out', async () => {
    const { go, out } = await scared();
    go(9, { forward: 1, yaw: Math.PI });
    expect(out).toContain('mew');
  });
});
