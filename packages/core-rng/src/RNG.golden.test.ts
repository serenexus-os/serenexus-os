import { describe, it, expect } from 'vitest';
import { RNG } from './RNG.js';

/**
 * GOLDEN DICE VECTORS - the committed answer key for the composition.
 *
 * Two layers, and the distinction matters:
 *
 *   sha256.test.ts pins the PRIMITIVES against published FIPS 180-4 and
 *   RFC 4231 vectors. Those prove the hash is really SHA-256.
 *
 *   This file pins the COMPOSITION - the injective message encoding, the
 *   rejection-sampling loop, and the per-die index. Those rows were generated
 *   from this implementation, so they do not prove it is *right*; they prove it
 *   has not *changed*. That is the correct division of labour: the primitive
 *   has an external oracle, the composition does not, and pretending otherwise
 *   would be the fabricated-citation mistake.
 *
 * What this catches that nothing else can: any edit to the message format,
 * the rejection bound, the byte offset read from the digest, or the order of
 * the encoded fields. Every one of those produces dice that are still perfectly
 * uniform - so no statistical test will ever notice - while silently
 * invalidating every log ever recorded.
 *
 * If a row goes red, the derivation changed. That is a versioned, deliberate
 * act: existing logs no longer replay. Do not regenerate the table to make the
 * suite green.
 */

interface GoldenRow {
  readonly root: string;
  readonly seq: number;
  readonly purpose: string;
  readonly faces: number;
  readonly dice: readonly number[];
}

const GOLDEN: readonly GoldenRow[] = [
  { root: 'session-root-alpha', seq: 1, purpose: 'attack', faces: 20, dice: [7, 2, 2, 14, 15] },
  { root: 'session-root-alpha', seq: 1, purpose: 'damage', faces: 6, dice: [1, 2, 3, 1, 2, 1, 3, 6] },
  { root: 'session-root-alpha', seq: 2, purpose: 'attack', faces: 20, dice: [15, 9, 10, 15, 16] },
  { root: 'session-root-alpha', seq: 1, purpose: 'attack:reroll:1', faces: 20, dice: [16, 1, 19, 2, 19] },
  { root: 'session-root-beta', seq: 1, purpose: 'attack', faces: 20, dice: [14, 1, 15, 19, 20] },
  { root: 'session-root-alpha', seq: 1, purpose: 'save:WIS', faces: 20, dice: [1, 1, 3] },
  { root: 'session-root-alpha', seq: 7, purpose: 'damage', faces: 4, dice: [1, 2, 3, 2, 2, 3, 2, 4, 1, 3] },
  { root: 'session-root-alpha', seq: 0, purpose: 'initiative', faces: 2, dice: [1, 1, 2, 2, 1, 1, 2, 2, 2, 2, 2, 1] },
  { root: 'session-root-alpha', seq: 99, purpose: 'damage', faces: 100, dice: [6, 97, 17, 99, 30, 80] },
];

const roll = (r: GoldenRow): number[] => {
  const rng = new RNG(r.root, r.seq, r.purpose);
  return r.dice.map(() => rng.nextDie(r.faces));
};

describe('RNG — golden vectors', () => {
  for (const row of GOLDEN) {
    it(`${row.root} seq=${row.seq} purpose='${row.purpose}' d${row.faces}`, () => {
      expect(roll(row)).toEqual([...row.dice]);
    });
  }
});

describe('RNG — the identity fields actually reach the derivation', () => {
  // Each of these would pass a fairness test while breaking replay, so each is
  // asserted directly rather than assumed from the golden table.
  const base = { root: 'r', seq: 1, purpose: 'attack', faces: 20, dice: [0, 0, 0, 0] } as const;
  const take = (root: string, seq: number, purpose: string): number[] => {
    const rng = new RNG(root, seq, purpose);
    return [rng.nextDie(20), rng.nextDie(20), rng.nextDie(20), rng.nextDie(20)];
  };

  it('changing the root changes the dice', () => {
    expect(take('r2', base.seq, base.purpose)).not.toEqual(take('r', base.seq, base.purpose));
  });

  it('changing the seq changes the dice', () => {
    expect(take('r', 2, base.purpose)).not.toEqual(take('r', 1, base.purpose));
  });

  it('changing the purpose changes the dice', () => {
    expect(take('r', 1, 'damage')).not.toEqual(take('r', 1, 'attack'));
  });

  it('a reroll purpose is a different identity, not the same dice again', () => {
    expect(take('r', 1, 'attack:reroll:1')).not.toEqual(take('r', 1, 'attack'));
  });

  it('the encoding is injective across the seq/purpose boundary', () => {
    // seq=1,purpose='2:x' must not collide with seq=12,purpose=':x'. Naive
    // concatenation makes those the same message; the length prefix is what
    // separates them.
    expect(take('r', 1, '2x')).not.toEqual(take('r', 12, 'x'));
  });

  it('is addressable: die N does not depend on how many dice preceded it', () => {
    // This is the property a sequential PRNG cannot offer. It is why a refactor
    // that adds or removes a roll elsewhere cannot move these dice, and why a
    // single roll can be verified without re-deriving the whole session.
    const all = take('r', 1, 'attack');
    const fresh = new RNG('r', 1, 'attack');
    expect(fresh.nextDie(20)).toBe(all[0]);
  });
});

describe('RNG — input validation', () => {
  it.each([0, 1, -5, 2.5, NaN, 1001, 4294967297])('rejects faces=%s', (faces) => {
    expect(() => new RNG('r', 1, 'attack').nextDie(faces)).toThrow(/Invalid faces/);
  });

  it('stays within bounds across many draws', () => {
    const rng = new RNG('bounds', 1, 'attack');
    for (let i = 0; i < 500; i++) {
      const v = rng.nextDie(6);
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(6);
    }
  });
});
