import type { CaptivePlan } from './captive';
import type { DogSize } from './dog';
import type { HomePlan } from './gardens';
import type { GrumpPlan, PersonPlan } from './people';
import type { RoadPlan } from './traffic';
import { inZone, v, type Box, type Kind, type Vec3, type Zone } from './geometry';

export type PropModel = 'covered_car' | 'car' | 'metal_trash_can' | 'trashbag' | 'old_tyre' | 'utility_box_01' | 'cardboard_box_01' | 'modular_industrial_pipes_01';
/** A model to draw. It never affects play; solid props also need a hidden box. */
export interface Prop { model: PropModel; at: Vec3; turn?: number; tilt?: number; scale?: Vec3; parts?: string[]; lift?: Record<string, number> }
/** Something to eat. `amount` is the Nourishment in the whole meal. A `gift` isn't there until someone puts it down. */
export interface Food { at: Vec3; amount: number; gift?: boolean; /** Served in a proper bowl. */ dish?: boolean }
export interface Puddle { x: number; z: number; w: number; d: number }
/** Which dog this is, where it starts and its round. `look` names an entry in the view's cast. */
export interface DogPlan { size: DogSize; look: 'alley' | 'lotsSmall' | 'lotsBig' | 'street' | 'guard'; spawn: Vec3; patrol: Vec3[]; /** Whoever is holding the lead, if anyone. */ lead?: PersonPlan; /** The only ground it will hunt on, if it has a yard of its own. */ yard?: Zone; /** Extra lines it won't cross, and how high the floor is, for a dog that uses a bridge. */ limits?: Box[]; /** How well this one notices a hidden kitten, if not like others its size. */ coverFactor?: number; floor?: (p: Vec3) => number }
/** A slope rising along x from (x0, y0) to (x1, y1), with railings on both sides. */
export interface Ramp { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }
/** A tin on a ledge: nudged from `at`, it crashes at `lands`. */
export interface Knock { at: Vec3; lands: Vec3 }
export const AREAS = ['alley', 'lots', 'road', 'houses', 'gardens'] as const;
export type Area = (typeof AREAS)[number];
export interface Level {
  area: Area; dogs: DogPlan[]; knocks: Knock[];
  ramps?: Ramp[]; road?: RoadPlan; people?: PersonPlan[]; grumps?: GrumpPlan[]; kind?: PersonPlan; openings?: Vec3[]; home?: HomePlan; captive?: CaptivePlan;
  boxes: Box[]; props: Prop[]; foods: Food[]; puddles: Puddle[]; bounds: Zone; concealed: (Zone & { /** Height of the floor there. */ y?: number; /** Too small for a big dog to get its head in. */ snug?: boolean })[]; den: Zone; exit: Zone;
  spawn: Vec3; spawnYaw: number;
}

/** Area 1. The kitten starts at z=0 and must reach the hole in the far fence at z=-29. */
export function buildAlley(): Level {
  const boxes: Box[] = [], props: Prop[] = [];
  const add = (kind: Kind, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, hidden = false) =>
    boxes.push({ kind, min: v(x0, y0, z0), max: v(x1, y1, z1), hidden });

  // Building walls
  add('wall', -4.3, -4, 0, 7, -33, 1.3);
  add('wall', 4, 4.3, 0, 7, -33, 1.3);
  add('wall', -4.3, 4.3, 0, 7, 1, 1.3);
  add('wall', -4.3, 4.3, 0, 7, -33, -32.7);

  // Den: a cardboard box, open towards the alley
  add('cardboard', -3.3, -3.27, 0, 0.42, -0.6, 0.15);
  add('cardboard', -2.77, -2.74, 0, 0.42, -0.6, 0.15);
  add('cardboard', -3.3, -2.74, 0, 0.42, 0.15, 0.18);
  add('cardboard', -3.3, -2.74, 0.4, 0.43, -0.6, 0.18);

  // Skip on wheels: a crawl space 19 cm high
  add('metal', 2.3, 3.8, 0.19, 1.3, -6.4, -4.2);
  for (const [x, z] of [[2.3, -6.4], [3.7, -6.4], [2.3, -4.3], [3.7, -4.3]]) add('tyre', x, x + 0.1, 0, 0.19, z, z + 0.1);

  // Climbable crates; the top is beyond a dog's reach
  add('crate', -3.9, -3.2, 0, 0.38, -6.6, -5.9);
  add('crate', -3.9, -3.2, 0, 0.76, -7.3, -6.6);
  add('crate', -3.9, -3.2, 0, 1.14, -8, -7.3);

  // Bins with a kitten-sized passage behind them
  add('metal', 3.0, 3.6, 0, 1.0, -9.7, -9.0, true);
  add('metal', 3.0, 3.6, 0, 1.0, -10.6, -9.9, true);
  add('metal', 3.0, 3.6, 0, 1.0, -11.5, -10.8, true);
  const can = (z: number, rusty: boolean, turn: number) => props.push({ model: 'metal_trash_can', at: v(3.3, 0, z), turn, scale: v(1, 1.08, 1.18), parts: rusty ? ['metal_trash_can_rust'] : ['metal_trash_can'] });
  can(-9.35, false, 0.1); can(-10.25, true, 0.15); can(-11.15, false, 3);
  props.push({ model: 'trashbag', at: v(3.3, 0.66, -9.35), scale: v(0.85, 0.8, 0.85) });

  // Rubbish against the walls
  const solid = (p: Prop, w: number, h: number, d: number) => {
    props.push(p);
    add('metal', p.at.x - w / 2, p.at.x + w / 2, p.at.y, p.at.y + h, p.at.z - d / 2, p.at.z + d / 2, true);
  };
  solid({ model: 'trashbag', at: v(3.68, 0, -7.0), turn: 0.4 }, 0.5, 0.5, 0.45);
  solid({ model: 'trashbag', at: v(3.7, 0, -7.55), turn: 2.1, scale: v(1.1, 0.9, 1.1) }, 0.5, 0.45, 0.45);
  // The bait: a torn bag whose scraps spill out right beside the dog's round
  solid({ model: 'trashbag', at: v(-1.02, 0, -8.25), turn: 1.2, scale: v(0.95, 0.8, 0.95) }, 0.42, 0.4, 0.42);
  for (let i = 0; i < 3; i++) solid({ model: 'old_tyre', at: v(-3.62 + i * 0.03, i * 0.16, -9.6), tilt: Math.PI / 2, turn: i }, 0.58, 0.16, 0.58);
  solid({ model: 'cardboard_box_01', at: v(-2.1, 0, 0.55), turn: 0.35, scale: v(1.15, 1.15, 1.15) }, 0.45, 0.38, 0.55);
  solid({ model: 'cardboard_box_01', at: v(-3.6, 0, -25.6), turn: 1.2 }, 0.5, 0.33, 0.42);
  solid({ model: 'utility_box_01', at: v(3.76, 0, -14.6), turn: -Math.PI / 2 }, 0.44, 1.12, 0.52);
  for (const [x, z] of [[-3.89, -3.3], [3.89, -19.4]]) {
    add('metal', x - 0.1, x + 0.1, 0, 2, z - 0.1, z + 0.1, true);
    for (let i = 0; i < 4; i++) props.push({ model: 'modular_industrial_pipes_01', at: v(x, 1 + i * 1.93, z), parts: ['modular_industrial_pipes_01_pipe02'] });
  }

  const car = (cx: number, cz: number) => {
    add('car', cx - 0.9, cx + 0.9, 0.19, 0.85, cz - 2.1, cz + 2.1, true);
    add('car', cx - 0.75, cx + 0.75, 0.85, 1.4, cz - 1.1, cz + 1.2, true);
    for (const sx of [-0.88, 0.68]) for (const sz of [-1.6, 1.05])
      add('tyre', cx + sx, cx + sx + 0.2, 0, 0.55, cz + sz, cz + sz + 0.55, true);
  };
  car(-1.4, -13);
  props.push({ model: 'covered_car', at: v(-1.44, 0, -13.02), lift: { covered_car: 0.06 } });
  car(2.4, -23);
  props.push({ model: 'car', at: v(2.4, 0.04, -23), scale: v(1.1, 1.3, 1.27) });

  // Mid fence: open gate for dogs (right), hole for kittens (left)
  add('fence', -4, -3.5, 0, 1.8, -18.05, -18);
  add('fence', -3.5, -3.15, 0.19, 1.8, -18.05, -18);
  add('fence', -3.15, 0.8, 0, 1.8, -18.05, -18);
  add('fence', 2.2, 4, 0, 1.8, -18.05, -18);

  // Leaning timber: a long low tunnel with two ends
  add('wood', -3.9, -3.0, 0.19, 0.3, -24.5, -21);
  add('wood', -3.02, -2.95, 0, 0.3, -23.8, -21.7);

  // Far fence and the way out
  add('fence', -4, -0.2, 0, 2.2, -29.05, -29);
  add('fence', -0.2, 0.2, 0.19, 2.2, -29.05, -29);
  add('fence', 0.2, 4, 0, 2.2, -29.05, -29);

  return {
    area: 'alley', knocks: [],
    boxes, props,
    foods: [{ at: v(-0.64, 0, -8.2), amount: 45 }],
    puddles: [[-0.6, -3.4, 2.2, 1.5], [1.4, -7.6, 1.7, 2.4], [0.9, -14.2, 1.5, 2.6], [-2.6, -19.6, 1.8, 1.3], [0, -21.5, 2, 2.8], [-1.2, -27, 2.6, 1.5]].map(([x, z, w, d]) => ({ x, z, w, d })),
    bounds: { minX: -4, maxX: 4, minZ: -29, maxZ: 1 },
    concealed: [
      { minX: 2.3, maxX: 3.8, minZ: -6.4, maxZ: -4.2 },
      { minX: -2.3, maxX: -0.5, minZ: -15.1, maxZ: -10.9 },
      { minX: 1.5, maxX: 3.3, minZ: -25.1, maxZ: -20.9 },
      { minX: -3.9, maxX: -2.95, minZ: -24.5, maxZ: -21 },
      { minX: 3.6, maxX: 4, minZ: -11.5, maxZ: -9 },
      { minX: -3.3, maxX: -2.74, minZ: -0.6, maxZ: 0.18 },
    ],
    den: { minX: -3.3, maxX: -2.74, minZ: -0.6, maxZ: 0.18 },
    exit: { minX: -4, maxX: 4, minZ: -32.7, maxZ: -29.2 },
    spawn: v(-3.02, 0.02, -0.12), spawnYaw: 0,
    dogs: [{ size: 'medium', look: 'alley', spawn: v(0, 0, -26), patrol: [v(1.4, 0, -19.5), v(1.4, 0, -16), v(1, 0, -9), v(-1, 0, -5), v(1.6, 0, -13), v(1.4, 0, -19.5), v(-1.8, 0, -20), v(-1.6, 0, -26), v(0.6, 0, -27.5)] }],
  };
}
/** Under-cover zones only count near the ground, not when standing on a car roof. */
/** Inside something only a small dog could reach into. */
export const isSnug = (p: Vec3, level: Level) => level.concealed.some((z) => z.snug && p.y < (z.y ?? 0) + 0.15 && p.y > (z.y ?? 0) - 0.3 && inZone(p, z));
export const isConcealed = (p: Vec3, level: Level) =>
  level.concealed.some((z) => p.y < (z.y ?? 0) + 0.15 && p.y > (z.y ?? 0) - 0.3 && p.x >= z.minX && p.x <= z.maxX && p.z >= z.minZ && p.z <= z.maxZ);
