import { hmacSha256 } from './sha256.js';

/**
 * Deterministic, addressable RNG.
 * Replaces the sequential Mulberry32 PRNG to eliminate state inference
 * and order-dependent evaluation vulnerabilities.
 */
export class RNG {
  private root: string;
  private seq: number;
  private purpose: string;
  private i: number = 0;

  /**
   * Initializes the RNG for a specific purpose within a sequence.
   */
  constructor(root: string, seq: number, purpose: string) {
    this.root = root;
    this.seq = seq;
    this.purpose = purpose;
  }

  /**
   * Rolls a die with the specified number of faces.
   * Uses Rejection Sampling and HMAC-SHA256 for unbiased, cryptographic determinism.
   */
  nextDie(faces: number): number {
    if (!Number.isInteger(faces) || faces < 2 || faces > 1000) {
      throw new Error(`Invalid faces: ${faces}`);
    }

    // 2^32 = 4294967296
    const limit = Math.floor(4294967296 / faces) * faces;
    let raw = 0;
    let attempts = 0;

    do {
      if (attempts++ > 100) throw new Error("RNG rejection loop hung");
      
      // Injective encoding: seq|purposeLen:purpose|faces|i|attempts
      const msg = `${this.seq}|${this.purpose.length}:${this.purpose}|${faces}|${this.i}|${attempts}`;
      const hashBytes = hmacSha256(this.root, msg);
      
      const view = new DataView(hashBytes.buffer, hashBytes.byteOffset, hashBytes.byteLength);
      raw = view.getUint32(0, false);
    } while (raw >= limit);

    this.i++;
    return (raw % faces) + 1;
  }
}
