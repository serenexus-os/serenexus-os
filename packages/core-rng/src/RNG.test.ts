import { describe, it, expect } from 'vitest';
import { RNG } from './RNG.js';

describe('RNG (Deterministic Pseudo-Random Number Generator)', () => {
  it('should generate perfectly deterministic sequences from the same seed', () => {
    const seed = 'golden-seed-1234';
    
    const rng1 = new RNG(seed, 1, 'test');
    const sequence1 = Array.from({ length: 100 }, () => rng1.nextDie(20));

    const rng2 = new RNG(seed, 1, 'test');
    const sequence2 = Array.from({ length: 100 }, () => rng2.nextDie(20));

    // The two sequences MUST be perfectly identical
    expect(sequence1).toEqual(sequence2);
  });

  it('should generate different sequences from different seeds', () => {
    const rng1 = new RNG('seed-A', 1, 'test');
    const rng2 = new RNG('seed-B', 1, 'test');

    const sequence1 = Array.from({ length: 10 }, () => rng1.nextDie(20));
    const sequence2 = Array.from({ length: 10 }, () => rng2.nextDie(20));

    // Highly improbable to be identical
    expect(sequence1).not.toEqual(sequence2);
  });

  it('should respect dice face boundaries', () => {
    const rng = new RNG('test-boundaries', 1, 'test');
    
    for (let i = 0; i < 1000; i++) {
      const roll = rng.nextDie(6);
      expect(roll).toBeGreaterThanOrEqual(1);
      expect(roll).toBeLessThanOrEqual(6);
      expect(Number.isInteger(roll)).toBe(true);
    }
  });
});
