import { distXZ, inZone, v, yawTo, type Vec3 } from '../src/sim/geometry';
import { Game, type Input } from '../src/sim/game';
import { buildHouses } from '../src/sim/houses';
import { KittenMover } from '../src/sim/mover';

export const DT = 1 / 60;
export const idle: Input = { forward: 0, right: 0, sprint: false, crouch: false, jump: false, hiss: false, meow: false, yaw: 0 };
export const dice = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
export async function make(at?: Vec3, seed = 5) {
  const rng = dice(seed * 7919 + 13); for (let i = 0; i < 5; i++) rng();
  const level = buildHouses(rng);
  return new Game(level, await KittenMover.create(level.boxes, at ?? level.spawn), null, rng);
}
export type Way = 'street, right side' | 'hedge, climbing' | 'wall, watching' | 'street' | 'just walk' | 'panic' | 'hedge' | 'wall' | 'bait';
type Step = Vec3 & { low?: boolean; jump?: boolean; eat?: boolean };
const s = (x: number, z: number, o: Partial<Step> = {}): Step => ({ ...v(x, 0, z), ...o });
const ROUTES: Record<Way, Step[]> = {
  street: [s(-4, -1.2), s(0, -3), s(0, -34), s(0, -35.4), s(0, -37, { low: true })],
  'just walk': [s(-4, -1.2), s(4.4, -4), s(4.4, -34), s(0, -35.4), s(0, -37, { low: true })],
  panic: [s(-4, -1.2), s(4.4, -4), s(4.4, -34), s(0, -35.4), s(0, -37, { low: true })],
  hedge: [s(-4, -1.2), s(-5.65, -2.4), s(-5.65, -12, { low: true }), s(-5.65, -14), s(-5.65, -23.2, { low: true }), s(-5.65, -25.2), s(-5.65, -34.7, { low: true }), s(0, -35.4), s(0, -37, { low: true })],
  'street, right side': [], 'hedge, climbing': [], 'wall, watching': [],
  wall: [s(-4, -1.2), s(4.6, -3), s(6.6, -10.5), s(11.55, -11), s(11.55, -12.1, { jump: true }), s(11.55, -13.2, { jump: true }), s(11.62, -14.6, { jump: true }), s(11.75, -18.3), s(11.75, -21.9), s(11.75, -22.9, { jump: true }), s(11.75, -27.1), s(11.55, -29), s(4.5, -34), s(0, -35.4), s(0, -37, { low: true })],
  bait: [s(-4, -1.2), s(0.95, -3), s(0.95, -16.6), s(4.7, -20.8), s(4.85, -21.9), s(5.75, -21.9, { low: true }), s(5.75, -20.3, { eat: true, low: true }), s(5.75, -21.9, { low: true }), s(4.6, -22.2), s(4.4, -34), s(0, -35.4), s(0, -37, { low: true })],
};
ROUTES['street, right side'] = [s(-4, -1.2), s(0.95, -3), s(0.95, -34), s(0, -35.4), s(0, -37, { low: true })]; ROUTES['hedge, climbing'] = ROUTES.hedge; ROUTES['wall, watching'] = ROUTES.wall;
/** One life along a route. The careful ones run from anyone shouting, and hide under a car if there's one near. */
export async function walk(way: Way, seed: number, given?: Game) {
  const g = given ?? (await make(undefined, seed)), route = ROUTES[way], cars = [[2, -7], [-2, -12.5], [2, -20], [-2, -21], [2, -29]].map(([x, z]) => v(x, 0, z));
  // The small dog never comes as far as the cars on the right
  if (way === 'street, right side' || way === 'bait') for (let i = cars.length; i--;) if (cars[i].x < 0) cars.splice(i, 1);
  const yard = g.level.dogs[0].yard!, seen = { shouts: 0, stamps: 0, startled: 0, yard: 0, bites: 0, fed: 0, petted: 0, max: 0, ate: 0 };
  let leg = 0, t = 0, hide: Vec3 | null = null, jumpAt = 0, wait = 0, dogZ = 0, flee = false, tries = 0, perch = false;
  for (; t < 240 && g.phase === 'playing'; t += DT) {
    for (const e of g.events.splice(0)) { if (e === 'startled') seen.startled++; if (e === 'pinned') seen.bites++; if (e === 'foodGone') seen.fed++; if (e === 'pet') seen.petted++; }
    for (const e of g.grumpEvents.splice(0)) { if (e.kind === 'shout') seen.shouts++; if (e.kind === 'stamp') seen.stamps++; }
    g.dogEvents.length = 0; seen.max = Math.max(seen.max, g.fear); seen.ate = Math.max(seen.ate, Math.round((1 - g.food[0]) * 100));
    if (inZone(g.pos, yard) && g.pos.y < 1) seen.yard += DT;
    const p = g.pos, to = route[Math.min(leg, route.length - 1)], after = g.grumps.some((x) => x.busy && distXZ(x.pos, p) < 7) || (g.dogs[1].busy && way === 'street, right side' && distXZ(g.dogs[1].pos, p) < 5), dog = g.dogs[0], heading = dog.pos.z - dogZ; dogZ = dog.pos.z;
    const input = { ...idle };
    if (way === 'street' || way === 'street, right side' || (way === 'bait' && leg <= 4 && p.x < 5.2)) {
      if (after && !hide && Math.min(...cars.map((c) => distXZ(c, p))) < (way === 'street' ? 6 : 8)) hide = cars.reduce((a, b) => (distXZ(b, p) < distXZ(a, p) ? b : a));
      if (hide && !after && (wait += DT) > 2) { hide = null; wait = 0; }
    }
    // Up a crate while the small dog is about, until it has lost interest
    const pest = g.dogs[1];
    if (way === 'hedge, climbing' && !perch && pest.state === 'patrol' && p.x > -6 && p.x < -5.3 && g.target.concealed && distXZ(p, pest.pos) < 6 && t < 200) { g.step(DT, { ...idle, crouch: true }); continue; }
    if (way === 'hedge, climbing') {
      const top = [v(-7.45, 0, -13.25), v(-7.45, 0, -24.55)].find((c) => Math.abs(c.z - p.z) < 1.8), up = p.y > 0.6, gap = distXZ(p, pest.pos);
      if (perch ? pest.state !== 'patrol' || gap < 5 : (pest.state !== 'patrol' || gap < 3) && top) {
        perch = true; if (!top) { perch = false; } else if (up && distXZ(p, top) < 0.2) { g.step(DT, idle); continue; } else {
          const step = v(-6.75, 0, top.z), goal = up || p.y > 0.3 ? top : p.x > -6.1 && Math.abs(p.z - top.z) > 0.2 ? v(-5.65, 0, top.z) : step, jump = g.speed < 0.6 && t > jumpAt; if (jump) jumpAt = t + 0.35;
          g.step(DT, { ...idle, forward: 1, yaw: yawTo(p, goal), jump: jump && p.x < -5.9, sprint: p.x > -6 }); continue;
        }
      } else perch = false;
      if (p.x < -6.05 && !perch) { g.step(DT, { ...idle, forward: 1, yaw: yawTo(p, v(-5.6, 0, p.z)) }); continue; }
    }
    // On the high part of the wall, wait for the dog to be busy at the far end before going down into the gap
    if (way === 'wall, watching' && p.y > 1.05 && p.z < -17.6 && p.z > -18.6 && !(dog.state === 'patrol' && dog.pos.z < -23 && heading <= 0)) { g.step(DT, idle); continue; }
    if (hide) {
      const near = Math.abs(p.x - hide.x) < 1.25 && Math.abs(p.z - hide.z) < 2;
      const goal = near || Math.abs(p.z - hide.z) < 1.7 ? hide : v(p.x, 0, hide.z);
      if (distXZ(p, hide) > 0.25) Object.assign(input, { forward: 1, yaw: yawTo(p, goal), sprint: !near }); input.crouch = near;
      g.step(DT, input); continue;
    }
    // The dog has noticed: leave the food, get out over the line, and try once more later
    if (way === 'bait' && leg >= 5 && leg <= 7 && dog.state !== 'patrol' && inZone(p, yard)) { flee = true; tries += leg < 7 ? 1 : 0; }
    if (flee) {
      if (p.x < 5.15) { flee = false; leg = g.food[0] === 0 || tries > 90 ? 8 : 3; continue; }
      g.step(DT, { ...idle, forward: 1, sprint: true, yaw: yawTo(p, p.z > -21.65 ? v(5.75, 0, -22) : v(4.5, 0, -22.2)) }); continue;
    }
    if (distXZ(p, to) < (to.eat ? 0.12 : 0.2)) {
      if (to.eat && g.food[0] > 0 && dog.state !== 'chase') { g.step(DT, { ...idle, eat: !g.meal }); continue; }
      leg++; continue;
    }
    // Wait at the edge of the yard until the dog is at the other end of it
    if (way === 'bait' && leg === 4 && !(heading > 0 && dog.pos.z > -20.5 && dog.pos.x > 8 && dog.state === 'patrol')) { g.step(DT, idle); continue; }
    // Bolts straight away from whoever is shouting, without looking where that leads
    if (way === 'panic' && after && !inZone(p, yard)) { const from = g.grumps.filter((x) => x.busy).reduce((a, b) => (distXZ(b.pos, p) < distXZ(a.pos, p) ? b : a)); g.step(DT, { ...idle, forward: 1, sprint: true, yaw: yawTo(from.pos, p) }); continue; }
    // Pushed off the pavement: out through the nearest gap, then on
    if ((way === 'just walk' || way === 'panic') && leg === 2 && p.x > 5) {
      const gap = inZone(p, yard) ? (Math.abs(p.z + 17) < Math.abs(p.z + 23) ? -17 : -23) : p.z;
      g.step(DT, { ...idle, forward: 1, yaw: yawTo(p, Math.abs(p.z - gap) > 1.3 ? v(5.8, 0, gap) : v(4.4, 0, p.z)), sprint: true }); continue;
    }
    const jump = !!to.jump && g.speed < 0.6 && t > jumpAt; if (jump) jumpAt = t + 0.35;
    g.step(DT, { ...input, forward: 1, yaw: yawTo(p, to), jump, crouch: !!to.low, sprint: way !== 'just walk' && !to.low && !to.jump && (after || (way === 'bait' && inZone(p, yard) && dog.state !== 'patrol')) });
  }
  return { ...seen, phase: g.phase, t: Math.round(t), at: `${g.pos.x.toFixed(1)},${g.pos.z.toFixed(1)}`, condition: g.condition };
}
export async function surveyHouses(way: Way, n = 20) {
  const runs: Awaited<ReturnType<typeof walk>>[] = []; for (let i = 0; i < n; i++) runs.push(await walk(way, i + 1));
  const sum = (k: 'shouts' | 'startled' | 'fed' | 'petted') => runs.reduce((a, r) => a + r[k], 0);
  const out = { through: runs.filter((r) => r.phase === 'escaped').length, lostLife: runs.filter((r) => r.phase === 'lifeLost').length, bitten: runs.filter((r) => r.bites || r.phase === 'lifeLost').length, drivenIn: runs.filter((r) => r.yard > 0.3).length, shouts: sum('shouts'), startled: sum('startled'), ate: sum('fed'), eatenPercent: Math.round(runs.reduce((a, r) => a + r.ate, 0) / n), petted: sum('petted'), time: Math.round(runs.reduce((a, r) => a + r.t, 0) / n) };
  console.log('HOUSES', way, JSON.stringify(out), runs.filter((r) => r.phase !== 'escaped').map((r) => `${r.phase}@${r.at}`).join(' '));
  return out;
}
