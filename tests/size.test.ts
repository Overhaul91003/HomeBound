import { describe, expect, it } from 'vitest';
import { CFG } from '../src/config';
import { buildAlley, isConcealed } from '../src/sim/alley';
import { Dog, dogNav, type DogSize, type Target } from '../src/sim/dog';
import { distXZ, inZone, v, yawTo, type Vec3 } from '../src/sim/geometry';

const DT = 1 / 60, level = buildAlley();
const chaser = (size: DogSize, from: Vec3, at: Vec3) => {
  const d = new Dog(from, level.dogs[0].patrol, dogNav(level, size), level.boxes, () => 0.5, CFG.dogSize[size]);
  d.yaw = yawTo(from, at); d.lastKnown = { ...at }; d.state = 'chase';
  return d;
};
const target = (pos: Vec3): Target => ({ pos, height: 0.14, speed: 0, crouched: true, concealed: isConcealed(pos, level) });
const catches = (size: DogSize, from: Vec3, at: Vec3, s = 8) => {
  const d = chaser(size, from, at), t = target(at);
  for (let i = 0; i < s / DT; i++) { d.update(DT, t, []); if (d.canCatch(t)) return true; }
  return false;
};
describe('size changes the hunt', () => {
  it('only the small dog can follow under the car', () => {
    const under = v(-1.4, 0, -13), from = v(1, 0, -13);
    expect([catches('small', from, under), catches('medium', from, under), catches('big', from, under)]).toEqual([true, false, false]);
  });
  it('only the big dog can reach the top crate', () => {
    const top = v(-3.55, 1.14, -7.65), from = v(-1, 0, -7.5);
    expect([catches('small', from, top), catches('medium', from, top), catches('big', from, top)]).toEqual([false, false, true]);
  });
  it('no dog can catch a kitten in the back of the den, or walk in', () => {
    for (const s of ['small', 'medium', 'big'] as const) {
      expect(catches(s, v(-2, 0, -2), level.spawn)).toBe(false);
      expect(dogNav(level, s).isFree(level.spawn)).toBe(false);
    }
  });
  it('only the small dog uses the kitten hole in the mid fence', () => {
    const hole = v(-3.3, 0, -18.05);
    expect((['small', 'medium', 'big'] as const).map((s) => dogNav(level, s).isFree(hole))).toEqual([true, false, false]);
  });
  it('a kitten can outrun only the small dog', () => {
    expect(CFG.dogSize.small.chaseSpeed).toBeLessThan(CFG.kitten.sprint);
    expect(CFG.dogSize.medium.chaseSpeed).toBeGreaterThan(CFG.kitten.sprint);
  });
  it('every size can walk its whole patrol', () => {
    for (const s of ['small', 'medium', 'big'] as const) {
      const nav = dogNav(level, s);
      let at = level.dogs[0].spawn;
      for (const p of level.dogs[0].patrol) { at = nav.path(at, p).at(-1)!; expect(distXZ(at, p)).toBeLessThan(0.25); expect(inZone(at, level.den)).toBe(false); }
    }
  });
  it('a hiss holds the small dog for longer', () => {
    const time = (s: DogSize) => {
      const k = v(0, 0, -8.5), d = chaser(s, v(0, 0, -10), k); d.hiss(k);
      let n = 0; while (d.state === 'hesitate') { d.update(DT, target(k), []); n++; }
      return n * DT;
    };
    expect(time('small')).toBeGreaterThan(time('medium') * 1.4);
  });
});
