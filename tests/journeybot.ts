import { AREAS, buildAlley, type Area } from '../src/sim/alley';
import { buildGardens } from '../src/sim/gardens';
import { Game, moveOn, readSave, type Save } from '../src/sim/game';
import { buildHouses } from '../src/sim/houses';
import { buildLots } from '../src/sim/lots';
import { KittenMover } from '../src/sim/mover';
import { buildRoad } from '../src/sim/road';
import { play as alley } from './bot';
import { visit, walk as garden } from './gardensbot';
import { walk as houses } from './housesbot';
import { play as lots, QUIET, SHORT } from './lotsbot';
import { cross } from './roadbot';

const LEVELS = { alley: buildAlley, lots: buildLots, road: buildRoad, houses: buildHouses, gardens: buildGardens };
const dice = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
/** careful: hides and takes the long way. hungry: the same, but goes for the food. bold: straight through. */
export type Player = 'careful' | 'hungry' | 'bold';
const once = async (who: Player, area: Area, seed: number, g: Game, tries: number) => {
  const wait = (seed * 3) % 11;
  if (who === 'bold' && tries > 1) who = 'hungry'; // nobody makes the same mistake nine times
  if (area === 'alley') await alley(wait, who !== 'bold', 'medium', who === 'hungry', g);
  if (area === 'lots') await lots(wait, who === 'bold' ? SHORT : QUIET, who !== 'bold', g);
  if (area === 'road') await cross(who === 'bold' ? 'careful gaps' : who === 'hungry' ? 'crossing' : 'bridge, hiding', seed, wait, g);
  if (area === 'houses') await houses(who === 'bold' ? 'just walk' : who === 'hungry' ? 'bait' : 'hedge, climbing', seed, g);
  if (area === 'gardens') { if (!g.home!.safe) await garden(who === 'bold' ? 'dash' : who === 'hungry' ? 'bait' : 'hedge', seed, g); if (g.home!.safe && g.phase === 'playing') await visit(who === 'bold' ? 'rushes' : 'gentle', seed, 240, g); }
};
/** One run from the first box to the front door, storing and reading back the save exactly as the page does. */
export async function journey(who: Player, seed: number) {
  let save: Save | null = null, time = 0; const log: string[] = [], rng = dice(seed * 7919 + 13);
  for (let i = 0; i < 5; i++) rng();
  for (const area of AREAS) {
    const level = LEVELS[area](rng), g: Game = new Game(level, await KittenMover.create(level.boxes, level.spawn, level.ramps), save, rng), before = g.lives; let tries = 0;
    const step = g.step.bind(g); let clock = 0, hungry = 0, calm = 0; g.step = (dt, i) => { clock += dt; if (g.hungry) hungry += dt; if (g.fear < 10) calm += dt; step(dt, i); };
    for (;;) {
      await once(who, area, seed + tries * 17, g, tries); tries++;
      if (g.phase === 'lifeLost') { g.respawn(); continue; }
      if (g.phase !== 'playing' || tries >= 12) break;
      // Ran out of patience: back to the box, as a player would
      g.mover.setCrouched(false); g.mover.teleport(level.spawn);
    }
    time += clock;
    log.push(`${area} ${Math.round(clock)}s x${tries} lost${before - g.lives} cond${Math.round(g.condition)} food${Math.round(g.nourishment)} hungry${Math.round((hungry / clock) * 100)}% calm${Math.round((calm / clock) * 100)}%`);
    if (g.phase !== 'escaped') return { end: g.phase, area, lives: g.lives, time: Math.round(time), log };
    const next = AREAS[AREAS.indexOf(area) + 1], sent = moveOn(g.toSave(), next);
    save = readSave(JSON.parse(JSON.stringify(sent)));
    if (JSON.stringify(save) !== JSON.stringify(JSON.parse(JSON.stringify(sent)))) throw new Error(`save changed on the way to ${next}`);
  }
  throw new Error('left the last garden without an ending');
}
export async function surveyJourney(who: Player, n = 5) {
  const runs = []; for (let i = 1; i <= n; i++) runs.push(await journey(who, i));
  console.log(`JOURNEY ${who}\n` + runs.map((r) => `  ${r.end} in ${r.area}, lives ${r.lives}, ${r.time}s\n    ${r.log.join('\n    ')}`).join('\n'));
  return runs;
}
