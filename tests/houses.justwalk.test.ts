import { expect, it } from 'vitest';
import { surveyHouses } from './housesbot';

it('ignoring unfriendly people gets you driven into the yard', async () => {
  const r = await surveyHouses('just walk'); expect(r.drivenIn).toBeGreaterThanOrEqual(4); expect(r.startled).toBeGreaterThan(10);
}, 120_000);
