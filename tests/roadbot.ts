import { distXZ, v, yawTo, type Vec3 } from '../src/sim/geometry';
import { Game, type Input } from '../src/sim/game';
import { KittenMover } from '../src/sim/mover';
import { buildRoad } from '../src/sim/road';

export const DT = 1 / 60, road = buildRoad();
export const idle: Input = { forward: 0, right: 0, sprint: false, crouch: false, jump: false, hiss: false, meow: false, yaw: 0 };
export const dice = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
export const make = async (at: Vec3 = road.spawn, seed = 5) => new Game(road, await KittenMover.create(road.boxes, at, road.ramps), null, dice(seed));
/** Would a kitten sprinting north from here be clear of every vehicle in the lanes ahead, up to `until`? */
const gapNow = (g: Game, until: number) => g.traffic!.cars.every((c) => {
  const lane = g.traffic!.road.lanes[c.lane], away = g.pos.z - lane.z;
  if (away < -1.2 || lane.z < until) return true;
  // A queue at the lights, or one just pulling away, is nothing to walk into
  if (c.speed < lane.speed * 0.7 && Math.abs(c.x - g.pos.x) < 14) return false;
  const enter = Math.max(0, (away - 1.2) / 2.9), leave = (away + 1.4) / 2.7, eta = g.traffic!.eta(c, g.pos.x);
  const pass = eta + (c.length + 0.6) / Math.max(1, c.speed);
  return eta > leave + 0.5 || pass < enter - 0.2;
});
export type Way = 'careful gaps' | 'crossing' | 'bridge' | 'bridge, hiding' | 'just run';
/** How far along the bridge a point is, from the foot of the near ramp to the foot of the far one. */
const along = (p: Vec3) => (p.z > -4.5 && p.z < -3.1 && p.x > -16 ? -5 - p.x : p.z < -19.1 && p.z > -20.5 && p.x > -16 ? 26.6 + p.x + 16 : p.x < -15.9 && p.x > -17.5 && p.z < -3.1 && p.z > -20.5 ? 11 - 3.8 - p.z - 0.4 : p.z > -4.9 ? -distXZ(p, v(-5, 0, -3.8)) : 37.6 + distXZ(p, v(-5, 0, -19.8)));
/** Crosses by the bridge, listening for the stray and slipping into a box until it has gone by. */
async function sneakOver(g: Game, delay: number) {
  const stray = g.dogs[1], beds = road.concealed.filter((z) => z.y).map((z) => v((z.minX + z.maxX) / 2, 3, (z.minZ + z.maxZ) / 2)), points = [v(0, 0, -0.8), v(-3.2, 0, -1.4), v(-4.4, 0, -3.8), v(-16.7, 0, -3.8), v(-16.7, 0, -19.8), v(-4.4, 0, -19.8), v(-3, 0, -23.4), v(-3, 0, -25)];
  let leg = 0, t = 0, last = along(stray.pos), way = 0, bed: Vec3 | null = null, hides = 0;
  for (; t < 240 && g.phase === 'playing'; t += DT) {
    g.events.length = g.dogEvents.length = 0; if (g.traffic) g.traffic.events.length = 0;
    const p = g.pos, me = along(p), it = along(stray.pos), gap = it - me; if (Math.abs(it - last) > 0.004) way = Math.sign(it - last); last = it;
    const calm = stray.state === 'patrol', up = p.y > 2.9;
    if (t < delay) { g.step(DT, idle); continue; }
    // The same goes for one that is still on the far pavement: from the last box, let it come up and go by
    if (!bed && up && gap > 0 && ((gap < 17 && (way < 0 || !calm)) || (p.z < -15.5 && p.z > -17.5))) { const near = beds.filter((b) => along(b) < it - 1.5).sort((a, b) => distXZ(a, p) - distXZ(b, p))[0]; if (near) { bed = near; hides++; } }
    if (bed) {
      if (calm && (gap < -3.5 || gap > 12 || (gap > 3 && way > 0 && it < 26)) && !(gap > 0 && bed.z < -15)) { bed = null; continue; }
      const inside = Math.abs(p.z - bed.z) < 0.12, to = inside ? bed : v(-16.75, 0, bed.z);
      if (distXZ(p, bed) < 0.09) g.step(DT, { ...idle, crouch: true }); else g.step(DT, { ...idle, forward: 1, yaw: yawTo(p, to), crouch: distXZ(p, bed) < 0.7, sprint: distXZ(p, bed) > 0.9 && !calm }); continue;
    }
    // Not up the ramp while it is on its way down, and out of its road if it is
    if (!bed && !up && p.y > 0.1 && p.z > -5 && gap < 18 && gap > 0 && way < 0 && me < 8) { leg = 2; g.step(DT, { ...idle, forward: 1, yaw: yawTo(p, v(-4.2, 0, -3.8)) }); continue; }
    if (leg === 2 && ((it > 0 && it < 24 && way < 0) || (it <= 0 && distXZ(p, stray.pos) < 7))) { const den = v(-0.02, 0, 0.36), at = Math.abs(p.x - den.x) < 0.15 ? den : v(den.x, 0, -0.8); g.step(DT, distXZ(p, den) < 0.15 ? { ...idle, crouch: true } : { ...idle, forward: 1, yaw: yawTo(p, at) }); continue; }
    const to = points[leg]; if (distXZ(p, to) < 0.15) { leg++; continue; }
    g.step(DT, { ...idle, forward: 1, yaw: yawTo(p, to), crouch: p.z < -23.2, sprint: !calm && !up });
  }
  return { phase: g.phase, by: g.lostTo, bitten: g.condition < 100, t: Math.round(t), z: g.pos.z.toFixed(1), hides };
}
export async function cross(way: Way, seed: number, delay: number, given?: Game) {
  const g = given ?? (await make(road.spawn, seed));
  if (way === 'bridge, hiding') return sneakOver(g, delay);
  const x = way === 'crossing' ? 9 : way === 'bridge' ? -4 : 1.6;
  const points: Vec3[] = way === 'bridge'
    ? [v(0, 0, -0.8), v(-4.4, 0, -3.8), v(-16.7, 0, -3.8), v(-16.7, 0, -19.8), v(-4.4, 0, -19.8), v(-3, 0, -23.4), v(-3, 0, -25)]
    : [v(0, 0, -0.8), v(x, 0, way === 'crossing' ? 0.1 : -1), v(x, 0, -4.7), v(x, 0, -12), v(x, 0, -19.6), v(-3, 0, -23.4), v(-3, 0, -25)];
  let leg = 0, t = 0;
  for (; t < 200 && g.phase === 'playing'; t += DT) {
    g.events.length = g.dogEvents.length = 0; if (g.traffic) g.traffic.events.length = 0;
    const p = g.pos, to = points[Math.min(leg, points.length - 1)];
    if (distXZ(p, to) < 0.15) { leg++; continue; }
    const atKerb = way !== 'bridge' && (leg === 3 || leg === 4) && Math.abs(p.z - points[leg - 1].z) < 0.2;
    const dog = g.dogs.find((d) => d.busy) ?? g.dogs[0], loose = Math.min(...g.dogs.map((d) => distXZ(p, d.pos)));
    let go = t > delay;
    if (way === 'careful gaps' && atKerb) go &&= gapNow(g, points[leg].z);
    // From the island you can see who is waiting on the other side
    const stray = g.dogs[1], watched = stray.pos.z < -18.9 && stray.pos.y < 1.5 && distXZ(stray.pos, v(x, 0, -21)) < 11;
    if (way !== 'just run' && atKerb && leg === 4 && t < 120) go &&= !watched;
    if (way === 'careful gaps' && atKerb && leg === 3) go &&= loose > 3;
    if (way === 'crossing' && leg === 2 && Math.abs(p.z - 0.1) < 0.2) go &&= g.traffic!.walkLeft > 9.5 && loose > 4;
    if (way === 'crossing' && leg === 3 && atKerb) go &&= g.traffic!.walkLeft > 5;
    // Waiting on the near side with the stray coming along the pavement: into the nearest box until it has gone
    const box = x === 9 ? v(11.51, 0, 0.5) : v(-0.02, 0, 0.36), roams = stray.pos.z > -4.6 && stray.pos.y < 1.5;
    if (way !== 'just run' && way !== 'bridge' && p.z > -4.9 && roams && distXZ(p, stray.pos) < 12) { g.step(DT, distXZ(p, box) < 0.12 ? { ...idle, crouch: true } : { ...idle, forward: 1, sprint: distXZ(p, box) > 1, yaw: yawTo(p, Math.abs(p.x - box.x) < 0.12 ? box : v(box.x, 0, -0.5)) }); if (leg > 1) leg = 1; continue; }
    const onRoad = p.z < -4.8 && p.z > -19 && way !== 'bridge';
    g.step(DT, { ...idle, forward: go ? 1 : 0, yaw: yawTo(p, to), sprint: go && (onRoad || atKerb || dog.state === 'chase'), crouch: p.z < -23.2 });
  }
  return { phase: g.phase, by: g.lostTo, bitten: g.condition < 100, t: Math.round(t), z: g.pos.z.toFixed(1) };
}
export async function surveyRoad(way: Way) {
  const runs = [];
  for (let i = 0; i < 20; i++) runs.push(await cross(way, 11 + i * 37, i * 1.7));
  const out = { over: runs.filter((r) => r.phase === 'escaped').length, hitByCar: runs.filter((r) => r.phase === 'lifeLost' && r.by === 'car').length, bitten: runs.filter((r) => r.bitten).length, runs: runs.map((r) => `${r.phase[0]}${r.t}@${r.z}`).join(' ') };
  console.log('ROAD', way, JSON.stringify(out));
  return out;
}
