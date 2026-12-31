import { expect, it } from 'vitest';
import { surveyRoad } from './roadbot';

it('the footbridge is no free way over: walk it blindly and the stray gets you, hide and it goes by', async () => {
  expect((await surveyRoad('bridge')).over).toBeLessThanOrEqual(8);
  const r = await surveyRoad('bridge, hiding'); expect(r.over).toBeGreaterThanOrEqual(17); expect(r.bitten).toBeLessThanOrEqual(5);
}, 120_000);
