import type { Level, Prop } from './alley';
import type { GrumpPlan, PersonLook } from './people';
import { v, type Box, type Kind, type Vec3, type Zone } from './geometry';

/**
 * Area 4: a quiet street of houses running away from the kitten, from z=0 to the fence at z=-36.
 * Three ways along: the open street (short, past people who don't want you there), under the hedges on the left
 * (hidden, slow), or up the crates and along the garden wall on the right, over the head of the dog that owns the yard.
 * A small loose dog noses round the left gardens and pavement, and comes as far as the left-hand cars for a noise: it can follow you under things, but it can't climb.
 * Who stands where is dealt afresh each time the street is built.
 */
export function buildHouses(rng: () => number = Math.random): Level {
  const boxes: Box[] = [], props: Prop[] = [], concealed: Zone[] = [];
  const add = (kind: Kind, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, hidden = false) =>
    boxes.push({ kind, min: v(x0, y0, z0), max: v(x1, y1, z1), hidden });
  const pick = <T,>(list: T[]): T => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];

  // House fronts either side, a garden wall behind
  add('wall', -12.3, -12, 0, 6, -36, 1.3);
  add('wall', 12, 12.3, 0, 6, -36, 1.3);
  add('wall', -12.3, 12.3, 0, 2.2, 1, 1.3);

  // Den: a cardboard box on the left pavement
  const den = { minX: -4.3, maxX: -3.74, minZ: -0.6, maxZ: 0.18 };
  add('cardboard', -4.3, -4.27, 0, 0.42, -0.6, 0.15);
  add('cardboard', -3.77, -3.74, 0, 0.42, -0.6, 0.15);
  add('cardboard', -4.3, -3.74, 0, 0.42, 0.15, 0.18);
  add('cardboard', -4.3, -3.74, 0.4, 0.43, -0.6, 0.18);
  concealed.push(den);

  // Left: hedges with a crawl space, broken by two driveways
  for (const [z0, z1] of [[-11.8, -3], [-23, -14.2], [-34.5, -25.4]]) {
    add('hedge', -6, -5.3, 0.19, 1, z0, z1);
    concealed.push({ minX: -6, maxX: -5.3, minZ: z0, maxZ: z1 });
  }
  // In the breaks, something to climb: the only place the small dog can't follow
  for (const z of [-13.6, -24.9]) { add('crate', -7.1, -6.4, 0, 0.38, z, z + 0.7); add('crate', -7.8, -7.1, 0, 0.76, z, z + 0.7); }
  for (const z of [-3, -18.4, -30]) add('fence', -12, -6, 0, 1.5, z - 0.05, z);

  // Right: the dog's yard, walled at each end, its front fence open at the drive and where it has fallen down
  const yard: Zone = { minX: 5.3, maxX: 11.9, minZ: -26.9, maxZ: -14.1 };
  add('wall', 5.2, 12, 0, 1.15, -14.1, -13.8);
  add('wall', 5.2, 12, 0, 1.15, -27.2, -26.9);
  // It has crumbled in the middle: down there, the dog can reach you
  add('wall', 11.5, 12, 0, 1.15, -26.9, -22.4); add('wall', 11.66, 12, 0, 0.8, -22.4, -18.6); add('wall', 11.5, 12, 0, 1.15, -18.6, -14.1);
  add('hedge', 11.9, 12, 0.8, 1.5, -22.4, -18.6);
  for (const [z0, z1] of [[-15.5, -14.1], [-21.2, -18.5], [-26.9, -25.3]]) add('fence', 5.2, 5.25, 0, 1, z0, z1);
  add('hedge', 9.2, 10.8, 0.19, 0.9, -23.6, -22);
  concealed.push({ minX: 9.2, maxX: 10.8, minZ: -23.6, maxZ: -22 });
  // Its kennel, with the food in the gap between it and the fence: out of the dog's sight, but not of its hearing
  add('wood', 6.3, 7.5, 0, 0.85, -20.9, -19.6);
  // A board across the far end hides you from the drive, and is low enough to hop over
  add('wood', 5.26, 6.3, 0, 0.45, -19.5, -19.45);
  // Up to the wall, and down again
  add('crate', 11.2, 11.95, 0, 0.38, -12.4, -11.7);
  add('crate', 11.2, 11.95, 0, 0.76, -13.8, -12.4);
  add('crate', 11.2, 11.95, 0, 0.6, -28, -27.2);

  // Cars parked along both kerbs
  const car = (cx: number, cz: number, covered = false) => {
    add('car', cx - 0.9, cx + 0.9, 0.19, 0.85, cz - 2.1, cz + 2.1, true);
    add('car', cx - 0.75, cx + 0.75, 0.85, 1.4, cz - 1.1, cz + 1.2, true);
    for (const sx of [-0.88, 0.68]) for (const sz of [-1.6, 1.05]) add('tyre', cx + sx, cx + sx + 0.2, 0, 0.55, cz + sz, cz + sz + 0.55, true);
    concealed.push({ minX: cx - 0.9, maxX: cx + 0.9, minZ: cz - 2.1, maxZ: cz + 2.1 });
    props.push(covered ? { model: 'covered_car', at: v(cx - 0.04, 0, cz - 0.02), lift: { covered_car: 0.06 } } : { model: 'car', at: v(cx, 0.04, cz), scale: v(1.1, 1.3, 1.27) });
  };
  car(2, -7); car(-2, -12.5, true); car(2, -20); car(-2, -21); car(2, -29, true);

  const solid = (p: Prop, w: number, h: number, d: number) => {
    props.push(p); add('metal', p.at.x - w / 2, p.at.x + w / 2, p.at.y, p.at.y + h, p.at.z - d / 2, p.at.z + d / 2, true);
  };
  solid({ model: 'metal_trash_can', at: v(-4.9, 0, -13), turn: 0.4, scale: v(1, 1.08, 1.18), parts: ['metal_trash_can'] }, 0.6, 1, 0.6);
  solid({ model: 'metal_trash_can', at: v(5.7, 0, -5), turn: 1.4, scale: v(1, 1.08, 1.18), parts: ['metal_trash_can_rust'] }, 0.6, 1, 0.6);
  solid({ model: 'trashbag', at: v(5.7, 0, -5.7), turn: 2 }, 0.5, 0.45, 0.45);
  solid({ model: 'trashbag', at: v(-4.9, 0, -24), turn: 0.7 }, 0.5, 0.45, 0.45);
  solid({ model: 'cardboard_box_01', at: v(8.5, 0, -30), turn: 0.6 }, 0.45, 0.33, 0.45);

  // The fence at the end, and the way through
  add('fence', -12, -0.2, 0, 1.9, -36.05, -36);
  add('fence', -0.2, 0.2, 0.19, 1.9, -36.05, -36);
  add('fence', 0.2, 12, 0, 1.9, -36.05, -36);

  // --- Who is out tonight: one unfriendly beat on each side of the street, and somebody kind near the end ---
  const looks: PersonLook[] = ['suit', 'hoodie', 'casual', 'dress', 'coat'];
  // The one on the left always passes a break in the hedges
  const beat = (a: Vec3, b: Vec3): GrumpPlan => ({ look: pick(looks), shade: Math.floor(rng() * 8), pace: 0.8, path: rng() < 0.5 ? [a, b] : [b, a] });
  const left = pick([[-11, -17], [-21.5, -28]]), right = pick([[-12.5, -18], [-20.5, -26]]), middle = pick([[-9.5, -15.5], [-19, -25]]);
  const grumps = [beat(v(3.3, 0, right[0]), v(3.3, 0, right[1])), beat(v(0, 0, middle[0]), v(0, 0, middle[1])), beat(v(-4, 0, left[0]), v(-4, 0, left[1]))];
  const spot = pick(left[0] === -21.5 ? [v(4, 0, -31.5), v(1.2, 0, -33)] : [v(-3.9, 0, -32), v(4, 0, -31.5), v(1.2, 0, -33)]);
  const facing = v(spot.x * 0.6, 0, spot.z + 0.7), step = Math.hypot(facing.x - spot.x, facing.z - spot.z);
  const gift = v(spot.x + ((facing.x - spot.x) / step) * 0.75, 0, spot.z + ((facing.z - spot.z) / step) * 0.75);

  return {
    area: 'houses', boxes, props, knocks: [], concealed, den,
    foods: [{ at: v(5.78, 0, -20.2), amount: 55 }, { at: gift, amount: 40, gift: true }],
    puddles: [{ x: 0.2, z: -5, w: 1.8, d: 1.3 }, { x: -3.8, z: -9, w: 1.3, d: 1.9 }, { x: -0.2, z: -28, w: 1.6, d: 2.2 }],
    bounds: { minX: -12, maxX: 12, minZ: -36, maxZ: 1 },
    exit: { minX: -12, maxX: 12, minZ: -40, maxZ: -36.2 },
    spawn: v(-4.02, 0.02, -0.12), spawnYaw: 0,
    dogs: [{ size: 'medium', look: 'street', yard, spawn: v(9, 0, -16), patrol: [v(6.6, 0, -16.6), v(8.3, 0, -20.2), v(6.8, 0, -23.4), v(8.4, 0, -25.6), v(8.6, 0, -21.2), v(9.8, 0, -15.6)] },
      { size: 'small', look: 'lotsSmall', coverFactor: 0.08, limits: [{ kind: 'rail', min: v(0.6, 0, -36), max: v(12, 0.5, 1), hidden: true }], spawn: v(-8.5, 0, -33), patrol: [v(-9, 0, -27.5), v(-8.5, 0, -24), v(-4.5, 0, -24.2), v(-4.3, 0, -18), v(-4.4, 0, -13.2), v(-8.6, 0, -12.4), v(-9, 0, -6), v(-8.6, 0, -12.6), v(-9, 0, -16.5), v(-8.6, 0, -13), v(-4.4, 0, -13.4), v(-4.4, 0, -24.2), v(-8.5, 0, -25.5), v(-8.5, 0, -33)] }],
    people: [
      { look: 'dress', shade: 1, pace: 1.25, path: [v(4.6, 0, 0.4), v(4.6, 0, -35.4)] },
      { look: 'casual', shade: 2, pace: 1.4, path: [v(-4.6, 0, -35.4), v(-4.6, 0, -1.6)] },
      { look: 'coat', shade: 3, pace: 1.15, path: [v(3.5, 0, -35.4), v(3.5, 0, 0.4)] },
    ],
    grumps, kind: { look: pick(looks), shade: Math.floor(rng() * 8), pace: 1.1, path: [spot, facing] },
    // Where unfriendly people would like you to go
    openings: [v(6.2, 0, -17), v(6.2, 0, -23)],
  };
}
