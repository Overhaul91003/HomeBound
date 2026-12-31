import { expect, it } from 'vitest';
import { surveyGardens } from './gardensbot';

it('the scraps are worth it, at a risk', async () => {
  const r = await surveyGardens('bait'); expect(r.through).toBeGreaterThanOrEqual(14); expect(r.ate).toBeGreaterThan(50); expect(r.seen).toBeGreaterThan(8);
}, 120_000);
