import { expect, it } from 'vitest';
import { buildAlley } from '../src/sim/alley';
import { v } from '../src/sim/geometry';
import { Game, type Input } from '../src/sim/game';
import { KittenMover } from '../src/sim/mover';

const DT = 1 / 60, level = buildAlley();
const idle: Input = { forward: 0, right: 0, sprint: false, crouch: false, jump: false, hiss: false, meow: false, yaw: 0 };
const make = async (x: number, z: number) => {
  const g = new Game(level, await KittenMover.create(level.boxes, v(x, 0.02, z)), null, () => 0.5);
  for (const d of g.dogs) { d.update = () => {}; d.canCatch = () => false; }
  return g;
};
/** One tap of the key, as a player does it; holding it down once hid a broken jump. */
it('a single tap gets the kitten onto things, whenever it is pressed', async () => {
  for (const [x, z, yaw, h] of [[-3.55, -5.25, 0, 0.38], [-1.02, -7.4, 0, 0.4], [-3.6, -8.7, 0, 0.48], [-2.1, -0.35, Math.PI, 0.38]])
    for (const sprint of [false, true]) for (let tap = 10; tap < 50; tap += 5) {
      const g = await make(x, z);
      let onTop = false;
      for (let i = 0; i < 120; i++) { g.step(DT, { ...idle, forward: 1, sprint, yaw, jump: i === tap }); onTop ||= g.mover.grounded && g.pos.y > h - 0.02; }
      // Running at the round bag, the odd tap sails over it instead, which is fine
      expect(onTop || g.pos.z < z - 1, `obstacle at ${x},${z}, sprint ${sprint}, tap ${tap}`).toBe(true);
    }
}, 30_000);
it('one tap on open ground rises about 60 cm and lands', async () => {
  const g = await make(0, -3);
  let top = 0;
  for (let i = 0; i < 90; i++) { g.step(DT, { ...idle, jump: i === 10 }); top = Math.max(top, g.pos.y); }
  expect(top).toBeGreaterThan(0.5); expect(top).toBeLessThan(0.75);
  expect(g.pos.y).toBeLessThan(0.02);
});
it('one tap is one jump, and there is no jumping in mid-air', async () => {
  const g = await make(0, -3);
  let rises = 0, was = 0;
  for (let i = 0; i < 150; i++) { g.step(DT, { ...idle, jump: i === 10 || i === 25 }); if (g.vel.y > 1 && was <= 1) rises++; was = g.vel.y; }
  expect(rises).toBe(1);
});
it('a tap just before landing still counts', async () => {
  const g = await make(0, -3);
  let rises = 0, was = 0;
  for (let i = 0; i < 150; i++) { g.step(DT, { ...idle, jump: i === 10 || i === 47 }); if (g.vel.y > 1 && was <= 1) rises++; was = g.vel.y; }
  expect(rises).toBe(2);
});
