import { describe, expect, it } from 'vitest';
import { AREAS } from '../src/sim/alley';
import { Storm, hourOf, rainAt } from '../src/sim/sky';
import { v } from '../src/sim/geometry';
import { DT, SAFE, idle, make } from './gardensbot';

describe('the journey from dusk to night', () => {
  it('only ever gets later, without a jump between areas', () => {
    let last = -1; for (const a of AREAS) for (let z = 0; z >= -30; z -= 5) { const h = hourOf(a, z, -30); expect(h).toBeGreaterThanOrEqual(last); expect(h - Math.max(0, last)).toBeLessThan(0.05); last = h; }
    expect(last).toBe(1);
  });
  it('starts to rain halfway along the street of houses, and pours in the last garden', () => {
    expect(rainAt(hourOf('road', -30, -30))).toBe(0); expect(rainAt(hourOf('houses', -10, -30))).toBe(0);
    expect(rainAt(hourOf('houses', -30, -30))).toBeGreaterThan(0.4); expect(rainAt(hourOf('gardens', -20, -30))).toBe(1);
  });
  it('flashes before it thunders, seldom, and never without heavy rain', () => {
    const s = new Storm(), log: { t: number; e: string }[] = []; for (let t = 0; t < 300; t += DT) { s.step(DT, 1); for (const e of s.events.splice(0)) log.push({ t, e }); }
    expect(log.length).toBeGreaterThan(14); log.forEach((x, i) => expect(x.e).toBe(i % 2 ? 'thunder' : 'flash'));
    const f = log.filter((x) => x.e === 'flash'); for (let i = 1; i < f.length; i++) expect(f[i].t - f[i - 1].t).toBeGreaterThan(15);
    const dry = new Storm(); for (let t = 0; t < 300; t += DT) dry.step(DT, 0.4); expect(dry.events).toEqual([]);
  });
  it('covers small sounds while it rolls, but never a sprint', async () => {
    const heard = async (rumble: number, sprint: boolean, z = -20) => { const g = await make(v(-3, 0.02, z)), d = g.dogs[0]; let far = 0; d.pos = v(6, 0, -2); g.storm.rumble = rumble; d.update = (_dt, _t, n) => { for (const x of n) far = Math.max(far, x.radius); }; for (let i = 0; i < 60; i++) g.step(DT, { ...idle, forward: 1, sprint }); return far; };
    const trot = await heard(0, false); expect(trot).toBeLessThan(2.4); expect(await heard(9, false)).toBeLessThan(trot * 0.5); expect(await heard(9, true)).toBe(await heard(0, true));
  });
  it('leaves you in peace once the last gate has shut', async () => {
    const g = await make(undefined, 5, SAFE); for (let i = 0; i < 60 * 60; i++) g.step(DT, idle); expect(g.storm.events).toEqual([]);
  });
});
