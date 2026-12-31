import { describe, expect, it } from 'vitest';
import { v } from '../src/sim/geometry';
import { placement } from '../src/view/audio';

const ear = v(0, 0.2, 0);
describe('placing the dog by ear', () => {
  it('pans to the correct side, and follows the head as it turns', () => {
    expect(placement(ear, 0, v(-5, 0, 0)).pan).toBeLessThan(-0.6);
    expect(placement(ear, 0, v(5, 0, 0)).pan).toBeGreaterThan(0.6);
    expect(placement(ear, Math.PI / 2, v(-5, 0, 0)).pan).toBeCloseTo(0);
    expect(placement(ear, Math.PI, v(-5, 0, 0)).pan).toBeGreaterThan(0.6);
  });
  it('muffles what is behind', () => {
    expect(placement(ear, 0, v(0, 0, 6)).cutoff).toBeLessThan(placement(ear, 0, v(0, 0, -6)).cutoff / 4);
  });
  it('gets steadily louder as the dog approaches', () => {
    const g = [20, 12, 6, 3, 1].map((d) => placement(ear, 0, v(0, 0, -d)).gain);
    expect([...g].sort((a, b) => a - b)).toEqual(g);
  });
});
