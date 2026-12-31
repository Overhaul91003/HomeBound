import { expect, it } from 'vitest';
import { CFG } from '../src/config';
import { isConcealed } from '../src/sim/alley';
import { Dog, dogNav } from '../src/sim/dog';
import { v } from '../src/sim/geometry';
import { buildLots } from '../src/sim/lots';

const level = buildLots();
const spots = { den: level.spawn, car: v(-3.2, 0, -9.5), skip: v(2.6, 0, -8.3), stack: v(1.84, 1.4, -15.35), dock: v(-7, 1.36, -8), ledge: v(-7.7, 1.4, -18), duct: v(6.7, 0, -14), duct4: v(6.7, 0, -18.2), farCar: v(-3, 0, -25.5), timber: v(7.4, 0, -24.7), lastDuct: v(6.9, 0, -30) };
/** Five minutes beside a kitten who hides and meows now and then: each dog must always go back to its round. */
it.each(level.dogs)('the $size dog never gets stuck', ({ size, spawn, patrol }) => {
  const nav = dogNav(level, size), worst: Record<string, number> = {};
  for (const [name, pos] of Object.entries(spots)) {
    let seed = 11, away = 0, max = 0;
    const d = new Dog(spawn, patrol, nav, level.boxes, () => ((seed = (seed * 16807) % 2147483647) / 2147483647), CFG.dogSize[size]);
    const t = { pos, height: 0.14, speed: 0, crouched: true, concealed: isConcealed(pos, level) };
    for (let i = 0; i < 300 * 60; i++) {
      d.update(1 / 60, t, i % 5400 === 5399 ? [{ pos, radius: CFG.noise.meow }] : []);
      if (d.canCatch(t)) d.reset(spawn);
      away = d.state === 'patrol' ? 0 : away + 1 / 60; max = Math.max(max, away);
    }
    worst[name] = Math.round(max);
  }
  console.log('STUCK', size, JSON.stringify(worst));
  expect(Math.max(...Object.values(worst))).toBeLessThan(60);
}, 60_000);
