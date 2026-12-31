import { type Level, type Prop } from './alley';
import { v, type Box, type Kind } from './geometry';

/**
 * Area 2: two yards behind the shops, split by a brick wall. The kitten starts at z=0 and leaves by the hole at z=-34.
 * Three ways north: over the loading dock and along the ledge (left, a climb), straight through the open middle (short,
 * watched), or through the cable ducts (right, slow). The small dog follows you under things but can't climb; the big
 * one reaches high but can't get under anything. Only the ducts and the high ledge are safe from both.
 */
export function buildLots(): Level {
  const boxes: Box[] = [], props: Prop[] = [];
  const add = (kind: Kind, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, hidden = false) =>
    boxes.push({ kind, min: v(x0, y0, z0), max: v(x1, y1, z1), hidden });
  const solid = (p: Prop, w: number, h: number, d: number) => {
    props.push(p);
    add('metal', p.at.x - w / 2, p.at.x + w / 2, p.at.y, p.at.y + h, p.at.z - d / 2, p.at.z + d / 2, true);
  };

  // Buildings around the yards
  add('wall', -8.3, -8, 0, 7, -38.3, 1.3);
  add('wall', 8, 8.3, 0, 7, -38.3, 1.3);
  add('wall', -8.3, 8.3, 0, 7, 1, 1.3);
  add('wall', -8.3, 8.3, 0, 3.2, -38.3, -38);

  // Den: a cardboard box, open towards the yard
  add('cardboard', -4.3, -4.27, 0, 0.42, -0.6, 0.15);
  add('cardboard', -3.77, -3.74, 0, 0.42, -0.6, 0.15);
  add('cardboard', -4.3, -3.74, 0, 0.42, 0.15, 0.18);
  add('cardboard', -4.3, -3.74, 0.4, 0.43, -0.6, 0.18);

  // Left, the high way: crates, loading dock, then a ledge that runs on over the dividing wall
  add('crate', -7.9, -7.2, 0, 0.45, -3.4, -2.7);
  add('crate', -7.9, -7.2, 0, 0.9, -4.1, -3.4);
  add('concrete', -8, -6.2, 0, 1.36, -12, -4.1);
  add('concrete', -8, -7.5, 0, 1.4, -25, -12.8);
  add('crate', -7.95, -7.25, 0, 0.9, -25.75, -25.05);
  add('crate', -7.95, -7.25, 0, 0.45, -26.45, -25.75);

  // Right, the quiet way: ducts too tight for any dog, with open ground between them
  const duct = (x: number, z0: number, z1: number) => {
    add('concrete', x - 0.2, x - 0.13, 0, 0.23, z0, z1);
    add('concrete', x + 0.13, x + 0.2, 0, 0.23, z0, z1);
    add('concrete', x - 0.13, x + 0.13, 0.165, 0.23, z0, z1);
  };
  const ducts: [number, number, number][] = [[6.7, -6.4, -3.2], [6.7, -11, -7.8], [6.7, -15.6, -12.4], [6.7, -19.4, -17], [6.9, -31.6, -28.6]];
  for (const d of ducts) duct(...d);
  add('fence', 5.0, 5.05, 0, 1.3, -10.2, -5);
  add('fence', 5.0, 5.05, 0, 1.3, -17.4, -13);

  // Middle, the short way: a covered car, a skip and a climbable stack
  const car = (cx: number, cz: number) => {
    add('car', cx - 0.9, cx + 0.9, 0.19, 0.85, cz - 2.1, cz + 2.1, true);
    add('car', cx - 0.75, cx + 0.75, 0.85, 1.4, cz - 1.1, cz + 1.2, true);
    for (const sx of [-0.88, 0.68]) for (const sz of [-1.6, 1.05])
      add('tyre', cx + sx, cx + sx + 0.2, 0, 0.55, cz + sz, cz + sz + 0.55, true);
  };
  car(-3.2, -9.5);
  props.push({ model: 'covered_car', at: v(-3.24, 0, -9.52), lift: { covered_car: 0.06 } });
  add('metal', 1.9, 3.4, 0.19, 1.3, -9.4, -7.2);
  for (const [x, z] of [[1.9, -9.4], [3.3, -9.4], [1.9, -7.3], [3.3, -7.3]]) add('tyre', x, x + 0.1, 0, 0.19, z, z + 0.1);
  const stack = (x: number, z: number) => [0.45, 0.9, 1.4].forEach((h, i) => add('crate', x, x + 0.7, 0, h, z - 0.7 * (i + 1), z - 0.7 * i));
  stack(1.49, -13.6);
  stack(1.09, -30);

  // Brick wall between the yards: a gate for dogs, a hole for kittens and small dogs
  add('wall', -7.5, -1.4, 0, 1.4, -20.25, -20);
  add('wall', 0.6, 6.45, 0, 1.4, -20.25, -20);
  add('wall', 6.45, 6.95, 0.19, 1.4, -20.25, -20);
  add('wall', 6.95, 8, 0, 1.4, -20.25, -20);

  // Second yard: a parked car, a covered one, leaning timber, and the bait out in the middle
  car(-3, -25.5);
  props.push({ model: 'car', at: v(-3, 0.04, -25.5), scale: v(1.1, 1.3, 1.27) });
  car(4.3, -26);
  props.push({ model: 'covered_car', at: v(4.26, 0, -26.02), lift: { covered_car: 0.06 } });
  add('wood', 6.95, 7.9, 0.19, 0.3, -27, -22.4);
  add('wood', 6.9, 6.97, 0, 0.3, -26.2, -23.2);
  solid({ model: 'trashbag', at: v(-0.38, 0, -26.05), turn: 1.2, scale: v(0.95, 0.8, 0.95) }, 0.42, 0.4, 0.42);

  // Clutter against the walls
  solid({ model: 'utility_box_01', at: v(7.74, 0, -1.6), turn: -Math.PI / 2 }, 0.44, 1.12, 0.52);
  solid({ model: 'cardboard_box_01', at: v(-2.9, 0, 0.55), turn: 0.35, scale: v(1.15, 1.15, 1.15) }, 0.45, 0.38, 0.55);
  solid({ model: 'cardboard_box_01', at: v(5.5, 0, 0.5), turn: 1.2 }, 0.5, 0.33, 0.42);
  for (let i = 0; i < 3; i++) solid({ model: 'old_tyre', at: v(-5.7 + i * 0.03, i * 0.16, -12.6), tilt: Math.PI / 2, turn: i }, 0.58, 0.16, 0.58);
  for (let i = 0; i < 2; i++) solid({ model: 'old_tyre', at: v(-6.6 + i * 0.03, i * 0.16, -19.4), tilt: Math.PI / 2, turn: i }, 0.58, 0.16, 0.58);
  for (const [i, x] of [-6.9, -6, -5.1].entries()) {
    add('metal', x - 0.3, x + 0.3, 0, 1, -33.55, -32.95, true);
    props.push({ model: 'metal_trash_can', at: v(x, 0, -33.25), turn: i * 1.3, scale: v(1, 1.08, 1.18), parts: [i === 1 ? 'metal_trash_can_rust' : 'metal_trash_can'] });
  }
  solid({ model: 'trashbag', at: v(-4.3, 0, -33.4), turn: 2.1 }, 0.5, 0.45, 0.45);

  // Somebody's crate in the far corner, off every way through, with a kitten shut in it
  add('crate', -7.85, -7.15, 0, 0.42, -31.3, -30.7, true);

  // Far fence and the way out to the road
  add('fence', -8, 2.8, 0, 2.2, -34.05, -34);
  add('fence', 2.8, 3.2, 0.19, 2.2, -34.05, -34);
  add('fence', 3.2, 8, 0, 2.2, -34.05, -34);

  return {
    area: 'lots',
    boxes, props,
    // Out of the crate, over to the hole in the far fence, and through
    captive: { crate: { kind: 'crate', min: v(-7.85, 0, -31.3), max: v(-7.15, 0.42, -30.7), hidden: true }, door: v(-6.98, 0, -31), away: [v(-6.6, 0, -31.2), v(-3.6, 0, -32.3), v(2.4, 0, -33.2), v(3, 0, -34.6), v(3, 0, -37)] },
    foods: [{ at: v(0, 0, -26), amount: 45 }],
    puddles: [[-1.2, -4.6, 2.4, 1.8], [3.9, -11.6, 1.8, 2.2], [-4.6, -16.4, 2.6, 1.8], [5.6, -21.8, 1.8, 1.4], [-5.6, -29.6, 2.2, 2.6]].map(([x, z, w, d]) => ({ x, z, w, d })),
    knocks: [
      { at: v(-6.36, 1.36, -9.2), lands: v(-0.6, 0, -4.4) },
      { at: v(-7.62, 1.4, -21.6), lands: v(-5.6, 0, -31) },
    ],
    bounds: { minX: -8, maxX: 8, minZ: -34, maxZ: 1 },
    concealed: [
      { minX: -4.1, maxX: -2.3, minZ: -11.6, maxZ: -7.4 },
      { minX: 1.9, maxX: 3.4, minZ: -9.4, maxZ: -7.2 },
      { minX: -3.9, maxX: -2.1, minZ: -27.6, maxZ: -23.4 },
      { minX: 3.4, maxX: 5.2, minZ: -28.1, maxZ: -23.9 },
      { minX: 6.95, maxX: 7.9, minZ: -27, maxZ: -22.4 },
      { minX: -4.3, maxX: -3.74, minZ: -0.6, maxZ: 0.18 },
      ...ducts.map(([x, z0, z1]) => ({ minX: x - 0.13, maxX: x + 0.13, minZ: z0, maxZ: z1 })),
    ],
    den: { minX: -4.3, maxX: -3.74, minZ: -0.6, maxZ: 0.18 },
    exit: { minX: -8, maxX: 8, minZ: -38, maxZ: -34.2 },
    spawn: v(-4.02, 0.02, -0.12), spawnYaw: 0,
    dogs: [
      // The big one walks the long way round both yards
      { size: 'big', look: 'lotsBig', spawn: v(0, 0, -30), patrol: [v(0.4, 0, -28), v(-0.8, 0, -22.5), v(-0.4, 0, -18), v(-1, 0, -13), v(0, 0, -7), v(0.6, 0, -13), v(-0.4, 0, -18), v(-0.4, 0, -22.5), v(1.6, 0, -24), v(2.4, 0, -29.2)] },
      // The small one fusses around the first yard and squeezes along the duct side
      { size: 'small', look: 'lotsSmall', spawn: v(4.2, 0, -16), patrol: [v(4.2, 0, -11), v(5.8, 0, -11.6), v(5.8, 0, -4), v(3.8, 0, -4.4), v(-0.8, 0, -10), v(-5.2, 0, -14), v(-3, 0, -18.4), v(3.4, 0, -18.4)] },
    ],
  };
}
