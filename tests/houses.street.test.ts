import { expect, it } from 'vitest';
import { surveyHouses } from './housesbot';

it('hiding under just any car on the open street is dangerous: the small dog can reach the left ones', async () => {
  expect((await surveyHouses('street')).through).toBeLessThanOrEqual(12);
}, 120_000);
