import { expect, it } from 'vitest';
import { survey } from './bot';

it('the alley can be finished without hissing against a big dog', async () => {
  const r = await survey('big');
  expect(Math.max(r.hider.escaped, r.runner.escaped)).toBeGreaterThanOrEqual(6);
}, 60000);
