import { expect, it } from 'vitest';
import { v } from '../src/sim/geometry';
import { DT, idle, make, surveyGardens } from './gardensbot';

it('crawling from cover to cover is slow and safe', async () => {
  const r = await surveyGardens('hedge'); expect(r.through).toBeGreaterThanOrEqual(18); expect(r.bitten).toBeLessThanOrEqual(2);
}, 120_000);

it('a dog passing your hiding place is frightening, but never enough to give a still kitten away', async () => {
  const g = await make(v(-7.25, 0.02, -8)), dog = g.dogs[0]; dog.update = () => {}; dog.pos = v(-5.5, 0, -8); g.fear = 0;
  for (let i = 0; i < 60 * 8; i++) g.step(DT, { ...idle, crouch: true });
  expect(g.fear).toBeGreaterThan(40); expect(g.fear).toBeLessThanOrEqual(50); expect(g.events).not.toContain('breathCatch');
  dog.pos = v(6, 0, -28); for (let i = 0; i < 60 * 6; i++) g.step(DT, { ...idle, crouch: true }); expect(g.fear).toBeLessThan(5);
});
