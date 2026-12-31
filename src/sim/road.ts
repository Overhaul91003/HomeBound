import type { Level, Prop } from './alley';
import { v, type Box, type Kind, type Vec3 } from './geometry';

/**
 * Area 3: a dual carriageway. The kitten starts on the near pavement at z=0 and leaves through the hedge at z=-24.
 * Three ways over: straight across in the gaps (short, deadly, with food waiting on the island), the striped crossing
 * (cars stop, but it's busy and a dog on a lead walks past it), or the footbridge (safe from cars, long).
 * A big loose stray makes its round of both pavements and the footbridge. It knows better than to step into the road.
 */
const DECK = 3.05, RAMP = { x0: -5, x1: -16 };
/** The bridge's floor where there is one, and the ground everywhere else. */
export const roadFloor = (p: Vec3) => {
  const near = p.z >= -4.4 && p.z <= -3.2, far = p.z >= -20.4 && p.z <= -19.2;
  if (p.x >= -17.4 && p.x <= RAMP.x1 && p.z >= -20.4 && p.z <= -3.2) return DECK;
  return (near || far) && p.x > RAMP.x1 && p.x < RAMP.x0 ? (DECK * (p.x - RAMP.x0)) / (RAMP.x1 - RAMP.x0) : 0;
};
export function buildRoad(): Level {
  const boxes: Box[] = [], props: Prop[] = [];
  const add = (kind: Kind, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, hidden = false) =>
    boxes.push({ kind, min: v(x0, y0, z0), max: v(x1, y1, z1), hidden });
  const solid = (p: Prop, w: number, h: number, d: number) => {
    props.push(p);
    add('metal', p.at.x - w / 2, p.at.x + w / 2, p.at.y, p.at.y + h, p.at.z - d / 2, p.at.z + d / 2, true);
  };
  // Shops behind, houses ahead; the street itself runs on out of sight
  add('wall', -62, 62, 0, 7, 1, 1.3);
  add('wall', -62, 62, 0, 6, -30.3, -30);
  add('concrete', -22.2, -22, 0, 5, -31, 1.3, true);
  add('concrete', 22, 22.2, 0, 5, -31, 1.3, true);

  // Den: a cardboard box in a shop doorway
  add('cardboard', -0.3, -0.27, 0, 0.42, -0.1, 0.65);
  add('cardboard', 0.23, 0.26, 0, 0.42, -0.1, 0.65);
  add('cardboard', -0.3, 0.26, 0, 0.42, 0.65, 0.68);
  add('cardboard', -0.3, 0.26, 0.4, 0.43, -0.1, 0.68);

  // The island between the carriageways: two planters with a gap, and posts at the crossing
  add('concrete', -6, -1.2, 0, 0.32, -12.35, -11.45);
  add('concrete', 2.6, 6.2, 0, 0.32, -12.35, -11.45);
  for (const x of [7.2, 10.8]) add('metal', x - 0.07, x + 0.07, 0, 0.95, -12, -11.86, true);

  // Footbridge: a ramp up, a deck over all four lanes, a ramp down
  add('concrete', -17.4, -16, 2.9, 3.05, -20.4, -3.2);
  add('rail', -17.45, -17.4, 3.05, 3.95, -20.4, -3.2);
  add('rail', -16, -15.95, 3.05, 3.95, -19.2, -4.4);
  add('rail', -17.4, -16, 3.05, 3.95, -3.2, -3.15);
  add('rail', -17.4, -16, 3.05, 3.95, -20.45, -20.4);
  for (const z of [-4.2, -11.9, -19.4]) add('concrete', -16.95, -16.45, 0, 2.9, z - 0.25, z + 0.25);

  // Boxes somebody sleeps in, along the deck: open at the side, just big enough to let a dog go by
  const beds = [[-6.3, 0], [-11.6, 1], [-16.9, 0]].map(([z, east]) => {
    const x0 = east ? -16.42 : -17.38, x1 = x0 + 0.4, back = east ? x1 : x0;
    for (const e of [z - 0.36, z + 0.33]) add('cardboard', x0, x1, DECK, DECK + 0.4, e, e + 0.03);
    add('cardboard', back - (east ? 0.03 : 0), back + (east ? 0 : 0.03), DECK, DECK + 0.4, z - 0.33, z + 0.33); add('cardboard', x0, x1, DECK + 0.38, DECK + 0.41, z - 0.36, z + 0.36);
    return { minX: x0, maxX: x1, minZ: z - 0.36, maxZ: z + 0.36, y: DECK, snug: true };
  });
  // One more on the far pavement, where the bridge comes down
  add('cardboard', -7.6, -7.57, 0, 0.42, -23.8, -23.2); add('cardboard', -7, -6.97, 0, 0.42, -23.8, -23.2); add('cardboard', -7.6, -6.97, 0.4, 0.43, -23.8, -23.2); add('cardboard', -7.6, -6.97, 0, 0.42, -23.83, -23.8);

  // And one near the crossing, for whoever is waiting for the lights
  add('cardboard', 11.2, 11.23, 0, 0.42, 0.2, 0.8); add('cardboard', 11.8, 11.83, 0, 0.42, 0.2, 0.8); add('cardboard', 11.2, 11.83, 0.4, 0.43, 0.2, 0.8); add('cardboard', 11.2, 11.83, 0, 0.42, 0.8, 0.83);

  // Where the loose dog won't go: over a railing, or off a kerb into the traffic
  const line = (x0: number, x1: number, z0: number, z1: number): Box => ({ kind: 'rail', min: v(x0, 0, z0), max: v(x1, 0.5, z1), hidden: true });
  const limits = [
    line(-15.95, 22, -19, -4.8), line(-22, -17.4, -19, -4.8), line(-17.45, -5, -3.2, -3.17), line(-15.98, -5, -4.43, -4.4), line(-15.98, -5, -19.2, -19.17), line(-17.45, -5, -20.43, -20.4),
    line(-17.45, -17.4, -20.4, -3.2), line(-16, -15.95, -19.2, -4.4),
  ];

  // Street furniture to hide behind or under
  add('wood', -8.6, -6.8, 0.3, 0.36, -0.2, 0.3);
  for (const x of [-8.5, -7]) add('metal', x, x + 0.1, 0, 0.3, -0.15, 0.25);
  solid({ model: 'metal_trash_can', at: v(4.6, 0, 0.45), turn: 0.4, scale: v(1, 1.08, 1.18), parts: ['metal_trash_can'] }, 0.6, 1, 0.6);
  solid({ model: 'trashbag', at: v(5.25, 0, 0.55), turn: 2.1 }, 0.5, 0.45, 0.45);
  solid({ model: 'cardboard_box_01', at: v(-1.2, 0, 0.6), turn: 0.3 }, 0.45, 0.33, 0.45);
  solid({ model: 'utility_box_01', at: v(13, 0, 0.7), turn: Math.PI }, 0.52, 1.12, 0.44);
  solid({ model: 'metal_trash_can', at: v(1.5, 0, -23.4), turn: 1.4, scale: v(1, 1.08, 1.18), parts: ['metal_trash_can_rust'] }, 0.6, 1, 0.6);
  add('wood', 11.2, 13, 0.3, 0.36, -23.4, -22.9);
  for (const x of [11.3, 12.8]) add('metal', x, x + 0.1, 0, 0.3, -23.35, -22.95);

  // Garden fence, and the way through
  add('fence', -22, -3.2, 0, 1.7, -24.05, -24);
  add('fence', -3.2, -2.8, 0.19, 1.7, -24.05, -24);
  add('fence', -2.8, 22, 0, 1.7, -24.05, -24);

  return {
    area: 'road', boxes, props,
    foods: [{ at: v(0.7, 0, -11.9), amount: 45 }],
    puddles: [{ x: -4.5, z: -1.2, w: 1.8, d: 1.2 }, { x: 4, z: -21.6, w: 2, d: 1.3 }],
    knocks: [],
    bounds: { minX: -22, maxX: 22, minZ: -24, maxZ: 1 },
    concealed: [
      { minX: -0.3, maxX: 0.26, minZ: -0.1, maxZ: 0.68 },
      { minX: -8.6, maxX: -6.8, minZ: -0.2, maxZ: 0.3 },
      { minX: 11.2, maxX: 13, minZ: -23.4, maxZ: -22.9 },
      { minX: -7.6, maxX: -6.97, minZ: -23.8, maxZ: -23.2, snug: true }, { minX: 11.2, maxX: 11.83, minZ: 0.2, maxZ: 0.8, snug: true }, ...beds,
    ],
    den: { minX: -0.3, maxX: 0.26, minZ: -0.1, maxZ: 0.68 },
    exit: { minX: -22, maxX: 22, minZ: -30, maxZ: -24.2 },
    spawn: v(-0.02, 0.02, 0.36), spawnYaw: 0,
    ramps: [
      { x0: -5, x1: -16, y0: 0, y1: 3.05, z0: -4.4, z1: -3.2 },
      { x0: -5, x1: -16, y0: 0, y1: 3.05, z0: -20.4, z1: -19.2 },
    ],
    road: {
      lanes: [{ z: -6.5, dir: 1, speed: 8.5 }, { z: -9.6, dir: 1, speed: 10 }, { z: -14.2, dir: -1, speed: 10 }, { z: -17.3, dir: -1, speed: 8.5 }],
      crossing: { x0: 7.6, x1: 10.4 },
    },
    people: [
      { look: 'suit', shade: 0, pace: 1.5, path: [v(-26, 0, -2.2), v(26, 0, -2.2)] },
      { look: 'dress', shade: 1, pace: 1.25, path: [v(26, 0, -1.3), v(-26, 0, -1.3)] },
      { look: 'casual', shade: 2, pace: 1.4, path: [v(24, 0, -22.2), v(-24, 0, -22.2)] },
      { look: 'coat', shade: 3, pace: 1.2, path: [v(-24, 0, -21.4), v(24, 0, -21.4)] },
      { look: 'hoodie', shade: 4, pace: 1.45, crossAt: 1, path: [v(15, 0, -3), v(8.5, 0, -4.6), v(8.5, 0, -19.3), v(17, 0, -21)] },
      { look: 'casual', shade: 5, pace: 1.35, crossAt: 1, path: [v(3, 0, -21.2), v(9.5, 0, -19.3), v(9.5, 0, -4.6), v(19, 0, -2.8)] },
      { look: 'coat', shade: 5, pace: 1.15, path: [v(-4, 0, -3.8), v(-16.7, 3.05, -3.8), v(-16.7, 3.05, -19.8), v(-4, 0, -19.8), v(3, 0, -20.6)] },
    ],
    // It walks the near pavement, past the crossing and back
    dogs: [{ size: 'medium', look: 'street', spawn: v(15, 0, -3.2), patrol: [], lead: { look: 'hoodie', shade: 7, pace: 0.95, path: [v(15, 0, -3.4), v(-3, 0, -3.4)] } },
      { size: 'big', look: 'lotsBig', coverFactor: 0.06, limits, floor: roadFloor, spawn: v(-1, 0, -21.6), patrol: [v(-4, 0, -19.8), v(-16.7, 0, -19.8), v(-16.7, 0, -3.8), v(-4, 0, -3.8), v(1, 0, -1.8), v(5, 0, -1.8), v(-2, 0, -2), v(-4, 0, -3.8), v(-16.7, 0, -3.8), v(-16.7, 0, -19.8), v(-4, 0, -19.8), v(1, 0, -21.6), v(6, 0, -21.4), v(-1, 0, -22)] }],
  };
}
