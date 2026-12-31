import { expect, it } from 'vitest';
import { RESCUE, surveyLots } from './lotsbot';

it('the kitten in the crate can be freed, and the player still gets out', async () => {
  const r = await surveyLots('rescue', RESCUE, true);
  expect(r.freed).toBeGreaterThanOrEqual(6); expect(r.escaped).toBeGreaterThanOrEqual(5);
}, 120_000);
