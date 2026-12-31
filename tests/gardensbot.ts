import { distXZ, inZone, v, yawTo, type Vec3 } from '../src/sim/geometry';
import { Game, type Input, type Save } from '../src/sim/game';
import { buildGardens } from '../src/sim/gardens';
import { KittenMover } from '../src/sim/mover';

export const DT = 1 / 60;
export const idle: Input = { forward: 0, right: 0, sprint: false, crouch: false, jump: false, hiss: false, meow: false, yaw: 0 };
const dice = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
export async function make(at?: Vec3, seed = 5, save: Save | null = null) {
  const rng = dice(seed * 7919 + 13); for (let i = 0; i < 5; i++) rng();
  const level = buildGardens(rng);
  return new Game(level, await KittenMover.create(level.boxes, at ?? level.spawn), save, rng);
}
export const SAFE: Save = { version: 2, area: 'gardens', lives: 4, hisses: [], condition: 70, safe: true };

export type Way = 'hedge' | 'wall' | 'lawn' | 'dash' | 'just walk' | 'bait';
type Step = Vec3 & { low?: boolean; jump?: boolean; eat?: boolean; push?: boolean; hide?: boolean; run?: boolean; gate?: boolean };
const s = (x: number, z: number, o: Partial<Step> = {}): Step => ({ ...v(x, 0, z), ...o });
const GATE = [s(-0.39, -31.75, { run: true, gate: true }), s(-0.39, -33.2)], BED1 = s(-1.35, -8.7, { low: true, hide: true }), BED2 = s(1.75, -15.5, { low: true, hide: true }), ROSES = s(-0.6, -23.6, { low: true, hide: true });
const ROUTES: Record<Way, Step[]> = {
  hedge: [s(-4, -1.2), s(-7.25, -2.2), s(-7.25, -11.7, { low: true, hide: true }), s(-7.25, -14.7, { run: true }), s(-7.25, -15.6, { low: true }), s(-6.1, -23.1, { low: true, hide: true }), s(-6.65, -25.7, { run: true }), s(-6.65, -27.6, { low: true, hide: true }), ...GATE],
  wall: [s(-4, -1.2), s(3, -3), s(7.95, -5.2), s(7.95, -6.1, { jump: true }), s(7.95, -7.1, { jump: true }), s(7.95, -8.2, { jump: true }), s(6.1, -8.4, { push: true }), s(8.65, -11), s(8.65, -24.7, { hide: true }), s(8.55, -26.4, { run: true }), s(2.2, -30.6, { run: true }), ...GATE],
  lawn: [s(-4, -1.2), BED1, BED2, ROSES, ...GATE],
  dash: [s(-4, -1.2), s(-3, -7, { run: true }), s(-3, -23, { run: true }), ...GATE],
  'just walk': [s(-4, -1.2), s(-2.2, -20), s(-0.39, -31.75, { gate: true }), s(-0.39, -33.2)],
  bait: [s(-4, -1.2), BED1, BED2, s(3.9, -19.5, { eat: true }), BED2, ROSES, ...GATE],
};
/** One life through the garden. The careful ones lie low until the dog is far off and facing away. */
export async function walk(way: Way, seed: number, given?: Game) {
  const g = given ?? (await make(undefined, seed)), route = ROUTES[way], dog = g.dogs[0], seen = { bites: 0, chases: 0, ate: 0, crash: 0 };
  let leg = 0, t = 0, jumpAt = 0, was = 'patrol', best = 0, since = 0;
  for (; t < 300 && g.phase === 'playing' && !g.home!.safe; t += DT) {
    for (const e of g.events.splice(0)) if (e === 'pinned') seen.bites++;
    for (const e of g.dogEvents.splice(0)) if (e.event === 'spotted') seen.chases++;
    seen.crash += g.crashes.splice(0).length; seen.ate = Math.round((1 - g.food[0]) * 100);
    if (leg !== best) { best = leg; since = t; } if (t - since > 110) break; // stuck, or waiting for a chance that never comes
    const p = g.pos, to = route[Math.min(leg, route.length - 1)], prev = route[leg - 1], input = { ...idle }, far = distXZ(dog.pos, p);
    const ahead = route[leg + 1] ?? to, away = dog.state === 'patrol' && far > 7 && Math.min(distXZ(dog.pos, ahead), distXZ(dog.pos, to)) > 5.5;
    if (distXZ(p, to) < (to.eat ? 0.12 : to.hide ? 0.25 : 0.2)) {
      if (to.push && g.nudgeable >= 0) { g.step(DT, { ...idle, eat: true }); continue; }
      if (to.eat && g.food[0] > 0 && dog.state === 'patrol' && far > 5) { g.step(DT, { ...idle, eat: !g.meal }); continue; }
      if (to.hide && !away) { g.step(DT, { ...idle, crouch: !!to.low }); continue; }
      if (to.gate && !g.home!.opened) { g.step(DT, { ...idle, eat: !g.pushing }); continue; }
      leg++; continue;
    }
    // Seen in the open: back under whatever is nearest
    if (way === 'lawn' || way === 'bait') {
      if (dog.state === 'chase' && was !== 'chase' && leg > 1 && leg < route.length - 1 && !to.hide) leg = Math.max(1, leg - 1);
      was = dog.state;
    }
    const jump = !!to.jump && g.speed < 0.6 && t > jumpAt; if (jump) jumpAt = t + 0.35;
    const chased = dog.state === 'chase', under = !!prev?.low && !!to.low && way === 'hedge' && !to.run, near = g.level.concealed.some((z) => p.x > z.minX - 0.3 && p.x < z.maxX + 0.3 && p.z > z.minZ - 0.3 && p.z < z.maxZ + 0.3);
    Object.assign(input, { forward: 1, yaw: yawTo(p, to), jump, crouch: under || (way === 'hedge' && !!to.low) || (!!to.low && near), sprint: way !== 'just walk' && !to.jump && (to.run || chased) });
    g.step(DT, input);
  }
  return { ...seen, through: g.home!.safe, phase: g.phase, t: Math.round(t), at: `${g.pos.x.toFixed(1)},${g.pos.y.toFixed(1)},${g.pos.z.toFixed(1)}` };
}
export async function surveyGardens(way: Way, n = 20) {
  const runs: Awaited<ReturnType<typeof walk>>[] = []; for (let i = 0; i < n; i++) runs.push(await walk(way, i + 1));
  const out = { through: runs.filter((r) => r.through).length, lostLife: runs.filter((r) => r.phase === 'lifeLost').length, bitten: runs.filter((r) => r.bites || r.phase === 'lifeLost').length, seen: runs.filter((r) => r.chases).length, ate: Math.round(runs.reduce((a, r) => a + r.ate, 0) / n), time: Math.round(runs.reduce((a, r) => a + r.t, 0) / n) };
  console.log('GARDENS', way, JSON.stringify(out), runs.filter((r) => !r.through).map((r) => `${r.phase}@${r.at}`).join(' '));
  return out;
}

export type Manner = 'gentle' | 'rushes' | 'hisses' | 'bolts' | 'at the door' | 'full' | 'keeps trotting';
/** The last scene, played well or badly. */
export async function visit(manner: Manner, seed = 3, give = 240, given?: Game) {
  const g = given ?? (await make(undefined, seed, SAFE)), h = g.home!, seen: string[] = [], dish = h.at.serve, door = v(0, 0, -44.6);
  let t = 0, met = 0, bolting = 0, hissed = 0, top = 0, scared = 0; if (manner === 'full') g.nourishment = 100;
  const lives = g.lives;
  const go = (to: Vec3, o: Partial<Input> = {}) => g.step(DT, { ...idle, forward: 1, yaw: yawTo(g.pos, to), ...o });
  for (; t < give && g.phase === 'playing'; t += DT) {
    seen.push(...g.homeEvents.splice(0)); g.events.length = 0; top = Math.max(top, g.pos.y); if (h.state === 'hand') scared = Math.max(scared, g.fear);
    const p = g.pos;
    if (h.state === 'quiet') { const near = manner === 'at the door' ? door : v(0, 0, -41.5); if (distXZ(p, near) > 0.3) go(near); else g.step(DT, { ...idle, meow: true }); continue; }
    if (h.state === 'opening' || h.state === 'bring' || h.state === 'back') { if (manner === 'rushes' && h.state !== 'opening' && met < 200) { met++; go(h.pos, { sprint: true }); } else if (distXZ(p, dish) < 1.1) go(v(p.x + (p.x > 0 ? 1 : -1), 0, p.z + 2)); else g.step(DT, idle); continue; }
    if (h.state === 'wait' || h.state === 'kneel') {
      if (manner === 'hisses' && hissed < 2 && g.hissCooldown === 0) { hissed++; g.step(DT, { ...idle, hiss: true }); continue; }
      if (h.state === 'kneel') { g.step(DT, idle); continue; }
      if (distXZ(p, dish) > 0.22) go(v(dish.x, 0, dish.z + 0.15)); else g.step(DT, { ...idle, eat: manner !== 'full' && !g.meal && g.food[1] > 0 }); continue;
    }
    if (h.state === 'hand') {
      if (manner === 'bolts' && bolting < 170) { bolting++; go(v(3, 0, -34), { sprint: true }); continue; }
      const d = distXZ(p, h.at.hand);
      if (manner !== 'keeps trotting' && (g.fear > 74 || d < 0.2)) { g.step(DT, idle); continue; }
      if (d < 0.2) g.step(DT, idle); else go(h.at.hand, { crouch: manner !== 'keeps trotting' }); continue;
    }
    g.step(DT, idle);
  }
  return { g, seen, t: Math.round(t), top, scared, kept: g.lives === lives && g.condition === 70, end: g.pos, inGarden: inZone(g.pos, { minX: -9, maxX: 9, minZ: -46, maxZ: -32 }) };
}
