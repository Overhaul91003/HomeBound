import { expect, it } from 'vitest';
import { forage } from './bot';

it.each(['small', 'medium', 'big'] as const)('a careful player can sometimes win the bait from a %s dog', async (size) => {
  expect((await forage(size)).ate).toBeGreaterThan(0);
}, 120_000);
