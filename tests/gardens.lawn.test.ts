import { expect, it } from 'vitest';
import { surveyGardens } from './gardensbot';

it('the lawn can be crossed from sunbed to sunbed by anyone patient', async () => {
  const r = await surveyGardens('lawn'); expect(r.through).toBeGreaterThanOrEqual(16); expect(r.bitten).toBeLessThanOrEqual(8);
}, 120_000);
