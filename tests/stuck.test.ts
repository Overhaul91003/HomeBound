import { expect, it } from 'vitest';
import { CFG } from '../src/config';
import { buildAlley, isConcealed } from '../src/sim/alley';
import { Dog, dogNav } from '../src/sim/dog';
import { v } from '../src/sim/geometry';

const level = buildAlley();
const spots = { den: level.spawn, car: v(-1.4, 0, -13), skip: v(3, 0, -5.3), crates: v(-3.55, 1.14, -7.65), bins: v(3.8, 0, -10.2), timber: v(-3.4, 0, -22.7), farCar: v(2.4, 0, -23) };
/** Ten minutes beside a kitten who hides, meowing now and then: the dog must always go back to its rounds. */
it.each(['small', 'medium', 'big'] as const)('a %s dog never gets stuck', (size) => {
  const nav = dogNav(level, size), worst: Record<string, number> = {};
  for (const [name, pos] of Object.entries(spots)) {
    let seed = 11;
    const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const d = new Dog(level.dogs[0].spawn, level.dogs[0].patrol, nav, level.boxes, rng, CFG.dogSize[size]);
    const t = { pos, height: 0.14, speed: 0, crouched: true, concealed: isConcealed(pos, level) };
    let away = 0, still = 0, max = 0;
    for (let i = 0; i < 600 * 60; i++) {
      d.update(1 / 60, t, i % 5400 === 5399 ? [{ pos, radius: CFG.noise.meow }] : []);
      if (d.canCatch(t)) d.reset(level.dogs[0].spawn);
      away = d.state === 'patrol' ? 0 : away + 1 / 60;
      still = d.speed === 0 && d.state === 'patrol' ? still + 1 / 60 : 0;
      max = Math.max(max, away, still);
    }
    worst[name] = Math.round(max);
  }
  console.log(size, JSON.stringify(worst));
  expect(Math.max(...Object.values(worst))).toBeLessThan(60);
}, 60000);
