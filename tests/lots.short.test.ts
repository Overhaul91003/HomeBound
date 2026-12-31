import { expect, it } from 'vitest';
import { SHORT, surveyLots } from './lotsbot';

it('the short way, hiding: can be survived without hissing', async () => {
  expect((await surveyLots('short', SHORT, true)).escaped).toBeGreaterThanOrEqual(4);
}, 120_000);
