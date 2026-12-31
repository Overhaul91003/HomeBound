import { expect, it } from 'vitest';
import { surveyGardens } from './gardensbot';

it('strolling through usually fails', async () => {
  const r = await surveyGardens('just walk'); expect(r.through).toBeLessThanOrEqual(10); expect(r.bitten).toBeGreaterThanOrEqual(14);
}, 120_000);
