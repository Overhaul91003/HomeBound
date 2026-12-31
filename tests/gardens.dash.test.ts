import { expect, it } from 'vitest';
import { surveyGardens } from './gardensbot';

it('running straight for the gate fails', async () => {
  const r = await surveyGardens('dash'); expect(r.through).toBeLessThanOrEqual(4); expect(r.bitten).toBeGreaterThanOrEqual(16);
}, 120_000);
