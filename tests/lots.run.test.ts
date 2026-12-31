import { expect, it } from 'vitest';
import { SHORT, surveyLots } from './lotsbot';

it('the short way, just running: can be survived without hissing', async () => {
  expect((await surveyLots('run', SHORT, false)).escaped).toBeGreaterThanOrEqual(1);
}, 120_000);
