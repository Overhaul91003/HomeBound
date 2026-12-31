import { expect, it } from 'vitest';
import { surveyRoad } from './roadbot';

it('watching for gaps and using the crossing work, at some risk', async () => {
  for (const way of ['careful gaps', 'crossing'] as const) { const r = await surveyRoad(way); expect(r.over).toBeGreaterThanOrEqual(15); expect(r.bitten).toBeGreaterThanOrEqual(2); }
}, 120_000);
it('running out without looking usually costs a life', async () => {
  expect((await surveyRoad('just run')).hitByCar).toBeGreaterThanOrEqual(8);
}, 120_000);
