import { expect, it } from 'vitest';
import { surveyHouses } from './housesbot';

it('the hedges hide you from people, but the small dog must be dodged by keeping still or climbing', async () => {
  const blind = await surveyHouses('hedge'), r = await surveyHouses('hedge, climbing');
  expect(blind.through).toBeLessThanOrEqual(10); expect(r.startled).toBe(0); expect(r.through).toBeGreaterThanOrEqual(16); expect(r.lostLife).toBeLessThanOrEqual(2);
}, 120_000);
