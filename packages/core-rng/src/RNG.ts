/**
 * cyrb128 generates a 128-bit hash from a string seed, returning four 32-bit integers.
 * Used to securely seed the Mulberry32 PRNG.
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
 */
function mulberry32(a: number) {
  return function() {
    let t = a += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
}

export class RNG {
  private nextFloat: () => number;

  /**
   * Initializes the PRNG deterministically using a string seed.
   */
  constructor(seed: string) {
    const seedNumbers = cyrb128(seed);
    // We just use the first 32-bit chunk for the mulberry seed
    this.nextFloat = mulberry32(seedNumbers[0]);
  }

  /**
   * Rolls a die with the specified number of faces.
   * Ex: nextInt(20) returns an integer between 1 and 20.
   */
  nextDie(faces: number): number {
    if (faces < 1) return 0;
    // We use Math.floor which is deterministic in TS
    return Math.floor(this.nextFloat() * faces) + 1;
  }

  /**
   * Returns a raw float between 0 and 1. 
   * WARNING: Floats can occasionally suffer precision drift across JS engines.
   * Prefer nextDie() for actual game logic.
   */
  nextRaw(): number {
    return this.nextFloat();
  }
}
