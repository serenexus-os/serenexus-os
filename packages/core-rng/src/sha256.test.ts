import { describe, it, expect } from 'vitest';
import { sha256, hmacSha256 } from './sha256.js';

/**
 * PUBLISHED ANSWER KEY for the hand-rolled primitives under the dice.
 *
 * Why this file matters more than it looks:
 *
 * Every other rule in an RPG engine has an external oracle - the rulebook says
 * a longsword deals 1d8 and you can check. Randomness has none. And the failure
 * mode is unusually cruel: on a sibling project a single mutated constant inside
 * SHA-256 passed the ENTIRE test suite, including twenty-one statistical
 * fairness tests, some with twenty million samples.
 *
 * They were right to pass. Mutating the hash produces DIFFERENT dice, not WORSE
 * dice - still uniform, still independent, still passing every distributional
 * test anyone can write. No statistical test can ever detect it.
 *
 * The only thing that catches it is a committed table of exact expected outputs.
 * These vectors are not ours: they are FIPS 180-4 (SHA-256) and RFC 4231
 * (HMAC-SHA-256), which is what makes them an answer key rather than a snapshot
 * of whatever the code happened to do.
 *
 * Do not "update" a failing vector. If one of these goes red, the implementation
 * changed, and that is the entire point.
 *
 * Verify the check itself bites: `node tools/demo-hash-mutation.mjs`.
 */

const hex = (bytes: Uint8Array): string =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

const repeat = (byte: number, n: number): Uint8Array => new Uint8Array(n).fill(byte);

describe('sha256 — FIPS 180-4 published vectors', () => {
  it('hashes the empty message', () => {
    expect(hex(sha256(''))).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    );
  });

  it('hashes "abc" (one-block message)', () => {
    expect(hex(sha256('abc'))).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('hashes a 448-bit message (padding fills the block exactly)', () => {
    expect(hex(sha256('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq'))).toBe(
      '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
    );
  });

  it('hashes an 896-bit message (padding spills into a second block)', () => {
    // The two padding cases above and here are the ones a hand-rolled
    // implementation gets wrong: 55 bytes fits, 56 does not.
    expect(
      hex(
        sha256(
          'abcdefghbcdefghicdefghijdefghijkefghijklfghijklmghijklmnhijklmnoijklmnopjklmnopqklmnopqrlmnopqrsmnopqrstnopqrstu',
        ),
      ),
    ).toBe('cf5b16a778af8380036ce59e7b0492370b249b11e8f07a51afac45037afee9d1');
  });

  it('hashes one million "a" (multi-block, exercises the length field)', () => {
    expect(hex(sha256('a'.repeat(1_000_000)))).toBe(
      'cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0',
    );
  });

  it('refuses a message longer than its 32-bit length field can describe', () => {
    // Not reachable in play; the point is that the limit is enforced rather
    // than described in a comment on an exported function.
    const huge = { length: 0x20000000 } as unknown as Uint8Array;
    expect(() => sha256(huge)).toThrow(/exceeds/);
  });
});

describe('hmacSha256 — RFC 4231 published vectors', () => {
  it('case 1: 20-byte key, short data', () => {
    expect(hex(hmacSha256(repeat(0x0b, 20), 'Hi There'))).toBe(
      'b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7',
    );
  });

  it('case 2: short text key', () => {
    expect(hex(hmacSha256('Jefe', 'what do ya want for nothing?'))).toBe(
      '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843',
    );
  });

  it('case 3: binary key and binary data', () => {
    expect(hex(hmacSha256(repeat(0xaa, 20), repeat(0xdd, 50)))).toBe(
      '773ea91e36800e46854db8ebd09181a72959098b3ef8c122d9635514ced565fe',
    );
  });

  it('case 4: 25-byte incrementing key', () => {
    const key = Uint8Array.from({ length: 25 }, (_, i) => i + 1);
    expect(hex(hmacSha256(key, repeat(0xcd, 50)))).toBe(
      '82558a389a443c0ea4cc819899f2083a85f0faa3e578f8077a2e3ff46729665b',
    );
  });

  it('case 5: truncation case (RFC publishes only the first 128 bits)', () => {
    expect(hex(hmacSha256(repeat(0x0c, 20), 'Test With Truncation')).slice(0, 32)).toBe(
      'a3b6167473100ee06e0c796c2955552b',
    );
  });

  it('case 6: key longer than the block size, so it is hashed first', () => {
    expect(
      hex(hmacSha256(repeat(0xaa, 131), 'Test Using Larger Than Block-Size Key - Hash Key First')),
    ).toBe('60e431591ee0b67f0d8a26aacbf5b77f8e0bc6213728c5140546040f0ee37f54');
  });

  it('case 7: oversized key and oversized data', () => {
    expect(
      hex(
        hmacSha256(
          repeat(0xaa, 131),
          'This is a test using a larger than block-size key and a larger than block-size data. The key needs to be hashed before being used by the HMAC algorithm.',
        ),
      ),
    ).toBe('9b09ffa71b942fcb27635fbcd5b0e944bfdc63644f0713938a7f51535c3a35e2');
  });

  it('treats a string key and the same bytes identically', () => {
    // The signature accepts both; they must not diverge, or a root supplied one
    // way replays differently when supplied the other.
    const asText = hmacSha256('Jefe', 'msg');
    const asBytes = hmacSha256(new TextEncoder().encode('Jefe'), 'msg');
    expect(hex(asText)).toBe(hex(asBytes));
  });
});
