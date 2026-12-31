import { expect, it } from 'vitest';
import { surveyHouses } from './housesbot';

it('the food behind the kennel can be had by watching the dog', async () => {
  const r = await surveyHouses('bait'); expect(r.eatenPercent).toBeGreaterThan(60); expect(r.bitten).toBeLessThanOrEqual(5);
}, 120_000);
