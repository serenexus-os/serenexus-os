/**
 * cyrb128 generates a 128-bit hash from a string seed, returning four 32-bit integers.
 * Non-cryptographic hash for seeding PRNGs.
 */
function cyrb128(str: string): [number, number, number, number] {
  let h1 = 1779033703, h2 = 3144134277,
      h3 = 1013904242, h4 = 2773480762;
  for (let i = 0, k; i < str.length; i++) {
      k = str.charCodeAt(i);
      h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
      h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
      h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
      h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  h1 ^= (h2 ^ h3 ^ h4), h2 ^= h1, h3 ^= h1, h4 ^= h1;
  return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
}

/**
 * Mulberry32 is a fast 32-bit PRNG.
 * NOTE: Non-cryptographic (2^32 state space is searchable in seconds).
 * Excellent for fast, reproducible simulation; NOT a commitment scheme CSPRNG.
 */
function mulberry32(a: number) {
  return function(): number {
    let t = a += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return (t ^ t >>> 14) >>> 0; // Unsigned 32-bit int
  };
}

export class RNG {
  private nextUint32: () => number;

  /**
   * Initializes the PRNG deterministically using a string seed.
   */
  constructor(seed: string) {
    const seedNumbers = cyrb128(seed);
    this.nextUint32 = mulberry32(seedNumbers[0]);
  }

  /**
   * Rolls a die with the specified number of faces.
   * Uses Rejection Sampling to eliminate modulo bias.
   */
  nextDie(faces: number): number {
    if (faces < 1) return 0;

    // 2^32 = 4294967296
    const limit = Math.floor(4294967296 / faces) * faces;
    let raw: number;

    do {
      raw = this.nextUint32();
    } while (raw >= limit);

    return (raw % faces) + 1;
  }

  /**
   * Returns a raw float between 0 and 1.
   */
  nextRaw(): number {
    return this.nextUint32() / 4294967296;
  }
}
