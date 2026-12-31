import { distXZ, v, yawTo, type Vec3 } from '../src/sim/geometry';
import { Game, type Input } from '../src/sim/game';
import { buildLots } from '../src/sim/lots';
import { KittenMover } from '../src/sim/mover';
import { NavGrid } from '../src/sim/nav';

const DT = 1 / 60, level = buildLots();
const nav = new NavGrid(level.boxes, { ...level.bounds, minZ: -37 }, 0.09, 0.03, 0.14);
const idle: Input = { forward: 0, right: 0, sprint: false, crouch: false, jump: false, hiss: false, meow: false, yaw: 0 };
const mid = (z: { minX: number; maxX: number; minZ: number; maxZ: number }) => v((z.minX + z.maxX) / 2, 0, (z.minZ + z.maxZ) / 2);
const covers = level.concealed.map(mid), ducts = covers.slice(6);
export const QUIET = [v(6.7, 0, -2.8), v(6.7, 0, -20.8), v(6.9, 0, -28.2), v(6.9, 0, -32), v(3, 0, -35)], RESCUE = [v(6.7, 0, -2.8), v(6.7, 0, -20.8), v(3, 0, -32.4), v(-5.6, 0, -32.2), v(-6.98, 0, -31), v(-3.6, 0, -32.3), v(3, 0, -35)], SHORT = [v(-0.4, 0, -19), v(0, 0, -24), v(3, 0, -35)];
const low = (p: Vec3) => level.boxes.some((b) => b.min.y > 0.1 && b.min.y < 0.24 && p.x > b.min.x - 0.12 && p.x < b.max.x + 0.12 && p.z > b.min.z - 0.12 && p.z < b.max.z + 0.12);

/** 'hide' uses what each dog can't reach; 'run' just runs. Neither climbs or hisses. */
export async function play(delay: number, route: Vec3[], hide: boolean, given?: Game) {
  let seed = 7 + delay * 13, leg = 0, path: Vec3[] = [], goal: Vec3 | null = null, t = 0, plan = 0;
  const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const g = given ?? new Game(level, await KittenMover.create(level.boxes, level.spawn), null, rng);
  for (; t < 240 && g.phase === 'playing'; t += DT) {
    g.events.length = g.dogEvents.length = 0;
    const p = g.pos;
    const threat = g.dogs.filter((d) => d.state !== 'patrol' || distXZ(p, d.pos) < 4.5);
    // Pull at the crate until it opens, unless a dog is on its way
    if (route === RESCUE && g.atCrate && !threat.some((d) => d.state !== 'patrol')) { g.step(DT, { ...idle, eat: !g.pushing }); goal = null; continue; }
    if (route === RESCUE && leg === 5 && !g.friend) leg = 4;
    while (leg < route.length - 1 && distXZ(p, route[leg]) < 0.25) leg++;
    let want: Vec3 | null = t < delay ? null : route[leg];
    if (hide && t >= delay && threat.length && !(ducts.some((c) => Math.abs(c.x - p.x) < 0.15 && Math.abs(c.z - p.z) < 1.7) && threat.every((d) => d.state === 'patrol'))) {
      const safe = threat.some((d) => d.traits.radius < 0.2) ? [...ducts, covers[5]] : covers;
      want = safe.reduce((a, b) => (distXZ(p, b) < distXZ(p, a) ? b : a));
    }
    if (!want || distXZ(p, want) < 0.15) { g.step(DT, { ...idle, crouch: g.mover.crouched }); goal = null; continue; }
    plan -= DT;
    if (goal !== want || plan < 0) { goal = want; path = nav.path(p, want); plan = 1; }
    while (path.length > 1 && distXZ(p, path[0]) < 0.08) path.shift();
    const next = path[0] ?? want;
    g.step(DT, { ...idle, forward: 1, yaw: yawTo(p, next), crouch: low(p) || low(v(p.x + (next.x - p.x) * Math.min(1, 0.2 / distXZ(p, next)), 0, p.z + (next.z - p.z) * Math.min(1, 0.2 / distXZ(p, next)))), sprint: threat.some((d) => d.state !== 'patrol') });
  }
  return { phase: g.phase, freed: g.friend, bitten: g.condition < 100 || g.lives < 9, t: Math.round(t), z: g.pos.z.toFixed(1) };
}
export async function surveyLots(name: string, route: Vec3[], hide: boolean) {
  const runs = [];
  for (const d of [0, 5, 10, 15, 20, 25, 30, 35, 40, 45]) runs.push(await play(d, route, hide));
  const out = { freed: runs.filter((r) => r.freed).length, escaped: runs.filter((r) => r.phase === 'escaped').length, untouched: runs.filter((r) => r.phase === 'escaped' && !r.bitten).length, runs: runs.map((r) => `${r.phase[0]}${r.t}${r.bitten ? '!' : ''}@${r.z}`).join(' ') };
  console.log('LOTS', name, JSON.stringify(out));
  return out;
}
