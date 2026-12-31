import { readdirSync, readFileSync, statSync } from 'node:fs';
import { expect, it } from 'vitest';
import { CREDITS } from '../src/credits';

const list = [...readFileSync('src/view/recordings.ts', 'utf8').match(/const NAMES = \[([\s\S]*?)\]/)[1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
const register = readFileSync('docs/assets.md', 'utf8').split('\n').filter((l) => l.includes('public/sounds/'));

it('every sound the game asks for is there, and nothing else is shipped', () => {
  expect(readdirSync('public/sounds').sort()).toEqual(list.map((n) => `${n}.mp3`).sort());
  expect(readdirSync('public/sounds').reduce((s, f) => s + statSync(`public/sounds/${f}`).size, 0)).toBeLessThan(3e6);
});
it('every sound has a licence on record, and it is one we may use', () => {
  const covered = register.flatMap((l) => l.split('|')[1].replace('`public/sounds/`', '').split(',').flatMap((x) => { const m = x.trim().match(/^([a-z]+)(\d)–(\d)$/); return m ? Array.from({ length: +m[3] - +m[2] + 1 }, (_, i) => m[1] + (+m[2] + i)) : [x.trim()]; }));
  expect(covered.sort()).toEqual([...list].sort());
  for (const l of register) expect(l.split('|')[4]).toMatch(/^ (CC0|CC BY|Public domain)/);
});
it('everyone whose licence asks for credit is named on the credits screen', () => {
  const said = CREDITS.map((c) => c.join(' ')).join(' ');
  for (const l of register.filter((x) => x.split('|')[4].includes('CC BY'))) expect(said).toContain(l.split('|')[3].trim().split(',')[0]);
});
