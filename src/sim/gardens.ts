import type { Level, Prop } from './alley';
import type { PersonLook } from './people';
import { v, type Box, type Kind, type Zone } from './geometry';

/** Where things happen once the last gate is behind you. `hand` is where the held-out hand hangs. */
export interface HomePlan {
  look: PersonLook; shade: number;
  /** Past this line the gate shuts for good. */ line: number; spawn: { x: number; y: number; z: number };
  /** Where you stand to push the gate. */ push: Spot; /** The gap in the gate, filled whenever it's shut. */ shut: Box;
  inside: Spot; step: Spot; serve: Spot; /** The dish itself, an arm's length from `serve`, where they stand to put it down. */ dish: Spot; kneel: Spot; hand: Spot;
}
type Spot = { x: number; y: number; z: number };

/**
 * Area 5: the last garden, and the house beyond it. The garden runs from z=0 to the gate at z=-32 and belongs to the biggest dog of all.
 * Three ways through: hedge, decking and hedge on the left (hidden, slow, open at the end), straight over the lawn between
 * sunbeds, or crates, shed roof and garden wall on the right, with a tin to push off. Past the gate nothing can hurt you.
 */
export function buildGardens(rng: () => number = Math.random): Level {
  const boxes: Box[] = [], props: Prop[] = [], concealed: Zone[] = [];
  const add = (kind: Kind, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, hidden = false) =>
    boxes.push({ kind, min: v(x0, y0, z0), max: v(x1, y1, z1), hidden });
  /** Something low enough to lie under. */
  const cover = (kind: Kind, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
    add(kind, x0, x1, y0, y1, z0, z1); concealed.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1 });
  };

  // Garden walls all round
  add('wall', -9.3, -9, 0, 2.2, -46, 1.3);
  add('wall', 9, 9.3, 0, 2.2, -46, 1.3);
  add('wall', -9.3, 9.3, 0, 2.2, 1, 1.3);

  // Den: a cardboard box against the back wall
  const den = { minX: -4.3, maxX: -3.74, minZ: -0.6, maxZ: 0.18 };
  add('cardboard', -4.3, -4.27, 0, 0.42, -0.6, 0.15);
  add('cardboard', -3.77, -3.74, 0, 0.42, -0.6, 0.15);
  add('cardboard', -4.3, -3.74, 0, 0.42, 0.15, 0.18);
  add('cardboard', -4.3, -3.74, 0.4, 0.43, -0.6, 0.18);
  concealed.push(den);

  // Left: hedge, decking, hedge
  cover('hedge', -7.8, -6.7, 0.19, 1, -12, -2.6);
  cover('wood', -8.4, -5.2, 0.19, 0.42, -23.5, -15);
  for (const x of [-8.35, -6.85, -5.35]) for (const z of [-23.4, -19.3, -15.2]) add('wood', x, x + 0.1, 0, 0.19, z, z + 0.1);
  cover('hedge', -7.2, -6.1, 0.19, 1, -28.2, -26.2);

  // Middle: two sunbeds, a bed of roses and a bench, with open lawn between them
  cover('wood', -1.9, -0.8, 0.24, 0.34, -9.7, -7.7);
  cover('wood', 1.2, 2.3, 0.24, 0.34, -16.5, -14.5);
  cover('hedge', -1.6, 0.4, 0.19, 0.8, -24.4, -22.8);
  cover('wood', 2.4, 4, 0.36, 0.43, -29.9, -28.8);
  // A brick barbecue, with last night's scraps on the ground beside it
  add('wall', 4.3, 5.4, 0, 0.9, -20.2, -19.2);

  // Right: up the crates to the shed roof and along the wall, all above a very long reach
  add('crate', 7.5, 8.4, 0, 0.5, -6.6, -5.7);
  add('crate', 7.5, 8.4, 0, 1, -7.6, -6.6);
  add('wood', 5.6, 9, 0, 1.5, -11.6, -7.6);
  add('wall', 8.3, 9, 0, 1.5, -25, -11.6);
  add('crate', 8.2, 8.95, 0, 0.75, -25.9, -25);

  const solid = (p: Prop, w: number, h: number, d: number) => {
    props.push(p); add('metal', p.at.x - w / 2, p.at.x + w / 2, p.at.y, p.at.y + h, p.at.z - d / 2, p.at.z + d / 2, true);
  };
  solid({ model: 'metal_trash_can', at: v(-8.4, 0, -13.4), turn: 0.4, scale: v(1, 1.08, 1.18), parts: ['metal_trash_can'] }, 0.6, 1, 0.6);
  solid({ model: 'cardboard_box_01', at: v(5.2, 0, -10), turn: 0.6 }, 0.45, 0.33, 0.45);
  solid({ model: 'trashbag', at: v(5.7, 0, -20.6), turn: 2 }, 0.5, 0.45, 0.45);

  // The last fence. The gate is shut, and heavy: pushed, it gives a gap for a kitten and nothing bigger
  const Z = -32;
  add('fence', -9, -0.5, 0, 1.9, Z - 0.05, Z);
  add('fence', 0.5, 9, 0, 1.9, Z - 0.05, Z);
  add('fence', -0.28, 0.5, 0, 1.9, Z - 0.05, Z, true);

  // The house. The doorway is closed to you until somebody carries you through it
  add('wall', -9, -0.5, 0, 6, -46.3, -46);
  add('wall', 0.5, 9, 0, 6, -46.3, -46);
  add('wall', -0.5, 0.5, 2.1, 6, -46.3, -46);
  add('concrete', -0.95, 0.95, 0, 0.05, -46, -45.2);
  add('wood', -0.5, 0.5, 0, 2.1, -46.2, -46.05, true);
  cover('hedge', -6.5, -2, 0.19, 0.7, -45.6, -45);
  cover('hedge', 2, 6.5, 0.19, 0.7, -45.6, -45);

  // It keeps coming back to the gate: once by the left of the garden, nosing into the gap in the hedges, once by the right
  const post = v(-0.2, 0, -30.4), left = [v(-3.6, 0, -27), v(-3.6, 0, -18), v(-6.9, 0, -13.5), v(0.4, 0, -12.3), v(-0.2, 0, -19)], right = [v(4.8, 0, -26.6), v(6.4, 0, -21.5), v(3.2, 0, -17.2), v(3, 0, -12.4), v(3, 0, -22)];
  // At first it's walking your way, down one side or the other
  const [a, b] = rng() < 0.5 ? [left, right] : [right, left], round = [...a.slice(3), post, ...b, post, ...a.slice(0, 3)];
  const looks: PersonLook[] = ['casual', 'hoodie', 'coat'];

  return {
    area: 'gardens', boxes, props, concealed, den,
    knocks: [{ at: v(5.85, 1.5, -8.3), lands: v(5.05, 0, -8.1) }],
    foods: [{ at: v(3.95, 0, -19.7), amount: 55 }, { at: v(0, 0, -43.1), amount: 60, gift: true, dish: true }],
    puddles: [{ x: -2.4, z: -4.6, w: 1.8, d: 1.3 }, { x: 5.6, z: -14.4, w: 1.7, d: 2 }, { x: 1.4, z: -34.6, w: 1.6, d: 1.2 }],
    bounds: { minX: -9, maxX: 9, minZ: -46, maxZ: 1 },
    exit: { minX: 1, maxX: 0, minZ: 1, maxZ: 0 }, // nobody leaves this one on foot
    spawn: v(-4.02, 0.02, -0.12), spawnYaw: 0,
    dogs: [{ size: 'guard', look: 'guard', yard: { minX: -9, maxX: 9, minZ: Z, maxZ: 1 }, spawn: v(0.4, 0, -21), patrol: round }],
    home: {
      look: looks[Math.min(2, Math.floor(rng() * 3))], shade: Math.floor(rng() * 8), line: Z - 0.75, push: v(-0.39, 0, Z + 0.12), spawn: v(-0.39, 0.02, Z - 0.95),
      shut: { kind: 'fence', min: v(-0.5, 0, Z - 0.05), max: v(-0.28, 1.9, Z), hidden: true },
      inside: v(0, 0.05, -48.2), step: v(0, 0.05, -45.75), serve: v(0, 0, -43.65), dish: v(0, 0, -43.1), kneel: v(0, 0.05, -45.5), hand: v(0, 0, -44.92),
    },
  };
}
