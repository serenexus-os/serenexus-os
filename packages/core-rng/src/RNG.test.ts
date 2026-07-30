import { describe, it, expect } from 'vitest';
import { RNG } from './RNG.js';
import { hmacSha256 } from './sha256.js';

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

  describe('RFC 4231 HMAC-SHA-256 Golden Vectors', () => {
    function bytesToHex(bytes: Uint8Array): string {
      return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
    }

    it('passes RFC 4231 Test Case 1', () => {
      const key = new Uint8Array(Array(20).fill(0x0b));
      const data = new TextEncoder().encode('Hi There');
      const expected = 'b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7';
      expect(bytesToHex(hmacSha256(key, data))).toBe(expected);
    });

    it('passes RFC 4231 Test Case 2', () => {
      const key = 'Jefe';
      const data = 'what do ya want for nothing?';
      const expected = '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843';
      expect(bytesToHex(hmacSha256(key, data))).toBe(expected);
    });

    it('passes RFC 4231 Test Case 3', () => {
      const key = new Uint8Array(Array(20).fill(0xaa));
      const data = new Uint8Array(Array(50).fill(0xdd));
      const expected = '773ea91e36800e46854db8ebd09181a72959098b3ef8c122d9635514ced565fe';
      expect(bytesToHex(hmacSha256(key, data))).toBe(expected);
    });
  });
});
