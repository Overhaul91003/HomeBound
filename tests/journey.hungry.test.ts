import { expect, it } from 'vitest';
import { surveyJourney } from './journeybot';

it('a hungry player can go from the first box to the front door', async () => {
  const runs = await surveyJourney('hungry');
  expect(runs.filter((r) => r.end === 'home').length).toBeGreaterThanOrEqual(4);
}, 120_000);
