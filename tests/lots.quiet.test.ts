import { expect, it } from 'vitest';
import { QUIET, surveyLots } from './lotsbot';

it('the quiet way, hiding: can be survived without hissing', async () => {
  expect((await surveyLots('quiet', QUIET, true)).escaped).toBeGreaterThanOrEqual(6);
}, 120_000);
