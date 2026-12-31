import { expect, it } from 'vitest';
import { surveyHouses } from './housesbot';

it('hiding only under the right-hand cars gets you down the open street', async () => {
  const r = await surveyHouses('street, right side'); expect(r.through).toBeGreaterThanOrEqual(16); expect(r.lostLife).toBeLessThanOrEqual(3);
}, 120_000);
