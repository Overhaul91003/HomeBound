import { expect, it } from 'vitest';
import { surveyJourney } from './journeybot';

it('a bold player can go from the first box to the front door', async () => {
  const runs = await surveyJourney('bold');
  expect(runs.filter((r) => r.end === 'home').length).toBeGreaterThanOrEqual(1);
}, 120_000);
