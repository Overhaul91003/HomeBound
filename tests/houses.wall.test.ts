import { expect, it } from 'vitest';
import { surveyHouses } from './housesbot';

it('the garden wall can be walked, and watching the dog before the crumbled part keeps you out of its jaws', async () => {
  const r = await surveyHouses('wall'), w = await surveyHouses('wall, watching');
  expect(r.through).toBeGreaterThanOrEqual(16); expect(w.through).toBeGreaterThanOrEqual(18); expect(w.bitten).toBeLessThanOrEqual(1);
}, 120_000);
