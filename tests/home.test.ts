import { describe, expect, it } from 'vitest';
import { distXZ, v } from '../src/sim/geometry';
import { readSave } from '../src/sim/game';
import { DT, SAFE, idle, make, visit, type Manner } from './gardensbot';

const secs = (n: number) => Math.round(n / DT);

describe('the last gate', () => {
  it('has to be pushed, creaks, and swings back if you let go early', async () => {
    const g = await make(v(-0.39, 0.02, -31.75)), h = g.home!; g.dogs[0].update = () => {}; g.dogs[0].pos = v(8, 0, -2);
    for (let i = 0; i < secs(3); i++) g.step(DT, { ...idle, forward: 1 }); expect(g.pos.z).toBeGreaterThan(-32); expect(g.atGate).toBe(true);
    g.step(DT, { ...idle, eat: true }); for (let i = 0; i < secs(1.5); i++) g.step(DT, idle);
    expect(g.pushing).toBe(true); expect(h.gate).toBeGreaterThan(0.5); expect(g.homeEvents).toContain('creak');
    for (let i = 0; i < secs(2.5); i++) g.step(DT, { ...idle, right: i < 20 ? 1 : 0 }); expect(h.gate).toBe(0); expect(h.opened).toBe(false);
  });
  it('lets a kitten through, then shuts for good and ends the danger', async () => {
    const g = await make(v(-0.39, 0.02, -31.75)); g.dogs[0].pos = v(6, 0, -20); g.fear = 80; g.home!.opened = false;
    g.step(DT, { ...idle, eat: true }); for (let i = 0; i < secs(2.7); i++) g.step(DT, idle); expect(g.home!.opened).toBe(true);
    for (let i = 0; i < secs(4); i++) g.step(DT, { ...idle, forward: 1 });
    expect(g.home!.safe).toBe(true); expect(g.homeEvents).toContain('gate'); expect(g.toSave().safe).toBe(true);
    for (let i = 0; i < secs(6); i++) g.step(DT, { ...idle, forward: 1, sprint: true, yaw: Math.PI });
    expect(g.pos.z).toBeLessThan(-32); const lives = g.lives, condition = g.condition;
    for (let i = 0; i < secs(60); i++) g.step(DT, { ...idle, hiss: i % 700 === 0 });
    expect([g.lives, g.condition]).toEqual([lives, condition]); expect(g.dogs[0].pos.z).toBeGreaterThan(-32); expect(g.dogs[0].busy).toBe(false); expect(g.fear).toBeLessThan(5);
  });
  it('is remembered by a save, and only in this area', async () => {
    expect(readSave(SAFE)!.safe).toBe(true); expect(readSave({ ...SAFE, area: 'road' })!.safe).toBeUndefined();
    const g = await make(undefined, 5, SAFE); expect(g.pos.z).toBeLessThan(-32.7); expect(g.home!.state).toBe('quiet');
  });
});

describe('the lit house', () => {
  it('stays shut until you call, and reminds you once that you can', async () => {
    const g = await make(undefined, 5, SAFE); for (let i = 0; i < secs(40); i++) g.step(DT, idle);
    expect(g.home!.state).toBe('quiet'); expect(g.homeEvents.filter((e) => e === 'callOut')).toHaveLength(1);
  });
  const all: Manner[] = ['gentle', 'rushes', 'hisses', 'bolts', 'at the door', 'full', 'keeps trotting'];
  it.each(all)('takes in a kitten that %s, and never costs it anything', async (manner) => {
    for (const seed of [1, 2, 3]) {
      const r = await visit(manner, seed); if (seed === 1) console.log('HOME', manner, r.t, 's, most fear', Math.round(r.scared), r.seen.join(' '));
      expect(r.g.phase).toBe('home'); expect(r.kept).toBe(true); expect(r.end.z).toBeLessThan(-46.5); expect(r.top).toBeGreaterThan(1);
    }
  });
  it('slows down for bad manners, and says why', async () => {
    const good = await visit('gentle');
    for (const [manner, event] of [['rushes', 'tooFast'], ['hisses', 'hissedAt'], ['bolts', 'bolted'], ['keeps trotting', 'falter']] as const) { const r = await visit(manner); expect(r.seen).toContain(event); expect(r.t).toBeGreaterThan(good.t); }
    expect(good.seen).not.toEqual(expect.arrayContaining(['tooFast']));
  });
  it('never picks you up unless you came to the hand yourself', async () => {
    const g = await make(undefined, 3, SAFE), h = g.home!; for (let i = 0; i < secs(180); i++) g.step(DT, { ...idle, meow: i === 60 });
    expect(h.state).toBe('wait'); expect(distXZ(g.pos, h.pos)).toBeGreaterThan(5);
  });
  it('never needs you to eat: a full kitten that only wanders about, or sniffs the dish, is still taken in', async () => {
    for (const way of ['wanders', 'sniffs', 'hungry but wary'] as const) {
      const g = await make(undefined, 3, SAFE), h = g.home!; g.nourishment = way === 'hungry but wary' ? 40 : 100;
      h.arrive(true); h.state = 'wait'; h.pos = { ...h.at.step }; g.mover.teleport(v(way === 'sniffs' ? 0 : 1.6, 0.02, way === 'sniffs' ? -42.85 : -43)); let t = 0;
      for (; t < 20 && h.state === 'wait'; t += DT) g.step(DT, way === 'sniffs' ? { ...idle, eat: t > 0.5 && t < 0.52 } : { ...idle, forward: 1, crouch: true, yaw: t * 2 });
      expect(h.state, way).toBe('kneel'); expect(t, way).toBeLessThan(way === 'sniffs' ? 1.5 : way === 'wanders' ? 4 : 9);
    }
  });
  it('counts sitting on any side of the dish', async () => {
    for (const [x, z] of [[0, -42.6], [0, -43.6], [0.5, -43.1], [-0.5, -43.1]]) {
      const g = await make(undefined, 3, SAFE), h = g.home!; g.nourishment = 40; h.arrive(true); h.state = 'wait'; h.pos = { ...h.at.step }; g.mover.teleport(v(x, 0.02, z));
      for (let i = 0; i < secs(3.4); i++) g.step(DT, idle); expect(h.state, `${x},${z}`).toBe('kneel');
    }
  });
  it('says again what to do whenever you are left standing', async () => {
    for (const state of ['quiet', 'wait', 'hand'] as const) {
      const g = await make(undefined, 3, SAFE), h = g.home!; h.arrive(true); h.state = state; h.pos = { ...h.at.step }; g.homeEvents.length = 0; g.mover.teleport(v(5, 0.02, -35));
      for (let i = 0; i < secs(45); i++) g.step(DT, idle); expect(g.homeEvents.filter((e) => e === 'remind').length, state).toBe(3);
    }
  });
  it('fear grows as you come closer and fades when you stop', async () => {
    const g = await make(undefined, 3, SAFE), h = g.home!; h.arrive(true); h.state = 'hand'; h.pos = { ...h.at.kneel }; g.mover.teleport(v(0, 0.02, -43)); g.fear = 45;
    for (let i = 0; i < secs(1.4); i++) g.step(DT, { ...idle, forward: 1, crouch: true }); const near = g.fear; expect(near).toBeGreaterThan(60);
    for (let i = 0; i < secs(2); i++) g.step(DT, { ...idle, crouch: true }); expect(g.fear).toBeLessThan(near - 20);
  });
});
