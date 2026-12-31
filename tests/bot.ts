import { buildAlley, isConcealed } from '../src/sim/alley';
import { distXZ, v, yawTo, type Vec3 } from '../src/sim/geometry';
import type { DogSize } from '../src/sim/dog';
import { Game, type Input } from '../src/sim/game';
import { KittenMover } from '../src/sim/mover';
import { NavGrid } from '../src/sim/nav';

const DT = 1 / 60, level = buildAlley();
const kittenNav = new NavGrid(level.boxes, { ...level.bounds, minZ: -32 }, 0.09, 0.03, 0.14);
const covers = level.concealed.map((z) => v((z.minX + z.maxX) / 2, 0, (z.minZ + z.maxZ) / 2));
const idle: Input = { forward: 0, right: 0, sprint: false, crouch: false, jump: false, hiss: false, meow: false, yaw: 0 };

/** A careful player: trot between hiding places, bolt for cover when noticed, wait for the dog to leave. */
export async function play(startDelay: number, careful: boolean, size: DogSize, forage = false, given?: Game) {
  let seed = 7 + startDelay * 13;
  const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const g = given ?? new Game(level, await KittenMover.create(level.boxes, level.spawn), null, rng, size);
  const exit = v(0, 0, -30), meal = v(level.foods[0].at.x + 0.2, 0, level.foods[0].at.z);
  let goal: Vec3 | null = null, path: Vec3[] = [], chases = 0, t = 0;
  for (; t < 300 && g.phase === 'playing'; t += DT) {
    g.events.length = 0;
    for (const e of g.dogEvents.splice(0)) if (e.event === 'spotted') chases++;
    const p = g.pos, hot = g.dog.state !== 'patrol';
    let want: Vec3 | null = t < startDelay ? null : forage && g.food[0] > 0 ? meal : exit;
    if (careful && t >= startDelay) {
      const near = distXZ(p, g.dog.pos) < 5;
      if (hot || near) want = [...covers].sort((a, b) => distXZ(p, a) - distXZ(p, b))[0];
    }
    if (want === meal && distXZ(p, meal) < 0.15) { g.step(DT, { ...idle, crouch: g.mover.crouched, eat: !g.meal }); goal = null; continue; }
    if (!want || distXZ(p, want) < 0.15) { g.step(DT, { ...idle, crouch: g.mover.crouched }); goal = null; continue; }
    if (goal !== want) { goal = want; path = kittenNav.path(p, want); }
    while (path.length > 1 && distXZ(p, path[0]) < 0.08) path.shift();
    const next = path[0] ?? want;
    // Stay on your feet until the cover is right in front of you
    const far = distXZ(p, next) || 1, ahead = v(p.x + (next.x - p.x) * Math.min(1, 0.2 / far), 0, p.z + (next.z - p.z) * Math.min(1, 0.2 / far));
    const low = [p, ahead].some((q) => isConcealed(v(q.x, 0, q.z), level)) || Math.abs(p.z + 18) < 0.5 || p.z < -28.4;
    g.step(DT, { ...idle, forward: 1, yaw: yawTo(p, next), crouch: low, sprint: hot });
  }
  return { phase: g.phase, lives: g.lives, condition: Math.round(g.condition), chases, eaten: 1 - g.food[0], t: Math.round(t) };
}
/** The same careful player, but one who wants the bait before leaving. */
export async function forage(size: DogSize) {
  const runs = [];
  for (const d of [0, 5, 10, 15, 20, 25, 30, 35, 40, 45]) runs.push(await play(d, true, size, true));
  const out = { ate: runs.filter((r) => r.eaten === 1).length, bites: runs.map((r) => r.eaten.toFixed(1)).join(' '), escaped: runs.filter((r) => r.phase === 'escaped').length, bitten: runs.filter((r) => r.condition < 100 || r.lives < 9).length, chases: runs.reduce((n, r) => n + r.chases, 0) };
  console.log('forager', size, JSON.stringify(out));
  return out;
}
export async function survey(size: DogSize) {
  type Run = Awaited<ReturnType<typeof play>>;
  const careful: Run[] = [], reckless: Run[] = [];
  for (const d of [0, 5, 10, 15, 20, 25, 30, 35, 40, 45]) { careful.push(await play(d, true, size)); reckless.push(await play(d, false, size)); }
  const sum = (r: Run[]) => ({ escaped: r.filter((x) => x.phase === 'escaped').length, untouched: r.filter((x) => x.phase === 'escaped' && x.condition === 100).length, seconds: r.map((x) => x.t).join(' ') });
  const out = { hider: sum(careful), runner: sum(reckless) };
  console.log(size, JSON.stringify(out));
  return out;
}
