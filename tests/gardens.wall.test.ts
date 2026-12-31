import { expect, it } from 'vitest';
import { surveyGardens } from './gardensbot';

it('the shed roof and wall are out of reach, even in plain sight', async () => {
  const r = await surveyGardens('wall'); expect(r.through).toBeGreaterThanOrEqual(18); expect(r.bitten).toBeLessThanOrEqual(2); expect(r.seen).toBeGreaterThan(5);
}, 120_000);
