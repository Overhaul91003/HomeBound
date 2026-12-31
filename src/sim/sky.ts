import { AREAS, type Area } from './alley';
import { clamp } from './geometry';

/** The time over the whole journey, 0 at dusk to 1 in the dead of night. It moves on as you walk, not as you wait. */
export const hourOf = (area: Area, z: number, minZ: number) => (AREAS.indexOf(area) + clamp(z / minZ, 0, 1)) / AREAS.length;
/** How hard it's raining, 0 to 1: a few drops halfway along the street of houses, pouring in the last garden. */
export const rainAt = (hour: number) => clamp((hour - 0.68) / 0.2, 0, 1);

/** Thunder, once the rain has set in. The flash always comes first, and the rumble covers small sounds. */
export class Storm {
  events: ('flash' | 'thunder')[] = [];
  /** Seconds of rumbling left. */
  rumble = 0;
  private next = 9; private behind = 0; private seed: number;
  constructor(seed = 11) { this.seed = seed; }
  private roll() { return (this.seed = (this.seed * 16807) % 2147483647) / 2147483647; }
  step(dt: number, rain: number) {
    this.rumble = Math.max(0, this.rumble - dt);
    if (this.behind > 0 && (this.behind -= dt) <= 0) { this.events.push('thunder'); this.rumble = 4; }
    if (rain < 0.6 || (this.next -= dt) > 0) return;
    this.next = 19 + this.roll() * 17; this.behind = 0.9 + this.roll() * 2; this.events.push('flash');
  }
  /** How far a sound that would reach `radius` still carries. Weather hides trotting, creeping and eating, never a sprint or a creaking gate. */
  carry(radius: number, rain: number) { return radius > 4 ? radius : radius * (1 - 0.15 * rain) * (this.rumble > 0 ? 0.45 : 1); }
}
