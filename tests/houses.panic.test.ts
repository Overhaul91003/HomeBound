import { expect, it } from 'vitest';
import { surveyHouses } from './housesbot';

it('running blindly from them can land you in the yard', async () => {
  const r = await surveyHouses('panic'); expect(r.drivenIn).toBeGreaterThanOrEqual(4); expect(r.lostLife).toBeLessThanOrEqual(4);
}, 120_000);
