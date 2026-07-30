// Minimal pure JS SHA-256 for deterministic addressable RNG

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]);

function rotr(n: number, b: number) {
  return (n >>> b) | (n << (32 - b));
}

/**
 * The length field written below is 32 bits, but SHA-256 specifies 64. That is
 * correct for every message shorter than 2^32 bits (512 MiB) and silently
 * WRONG above it - the high word would be dropped and two different messages
 * could hash alike. Prose saying "cannot happen here" on an exported function
 * is an assumption about callers, so this is a guard instead.
 */
const MAX_MESSAGE_BYTES = 0x1fffffff; // 2^29 - 1 bytes = just under 2^32 bits

export function sha256(message: string | Uint8Array): Uint8Array {
  const msgBytes = typeof message === 'string' ? new TextEncoder().encode(message) : message;
  const msgLen = msgBytes.length;
  if (msgLen > MAX_MESSAGE_BYTES) {
    throw new Error(
      `sha256: message of ${msgLen} bytes exceeds the ${MAX_MESSAGE_BYTES}-byte limit of this implementation's 32-bit length field`,
    );
  }
  const bitLen = msgLen * 8;
  const padLen = (56 - ((msgLen + 1) % 64) + 64) % 64;
  
  const padded = new Uint8Array(msgLen + 1 + padLen + 8);
  padded.set(msgBytes);
  padded[msgLen] = 0x80;
  
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 4, bitLen, false);
  
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
  ]);
  
  const W = new Uint32Array(64);
  
  for (let i = 0; i < padded.length; i += 64) {
    for (let t = 0; t < 16; t++) {
      W[t] = view.getUint32(i + t * 4, false);
    }
    for (let t = 16; t < 64; t++) {
      const s0 = rotr(W[t - 15] as number, 7) ^ rotr(W[t - 15] as number, 18) ^ ((W[t - 15] as number) >>> 3);
      const s1 = rotr(W[t - 2] as number, 17) ^ rotr(W[t - 2] as number, 19) ^ ((W[t - 2] as number) >>> 10);
      W[t] = ((W[t - 16] as number) + s0 + (W[t - 7] as number) + s1) >>> 0;
    }
    
    let a = H[0] as number, b = H[1] as number, c = H[2] as number, d = H[3] as number, 
        e = H[4] as number, f = H[5] as number, g = H[6] as number, h = H[7] as number;
    
    for (let t = 0; t < 64; t++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + (K[t] as number) + (W[t] as number)) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    
    H[0] = (H[0] as number + a) >>> 0;
    H[1] = (H[1] as number + b) >>> 0;
    H[2] = (H[2] as number + c) >>> 0;
    H[3] = (H[3] as number + d) >>> 0;
    H[4] = (H[4] as number + e) >>> 0;
    H[5] = (H[5] as number + f) >>> 0;
    H[6] = (H[6] as number + g) >>> 0;
    H[7] = (H[7] as number + h) >>> 0;
  }
  
  const result = new Uint8Array(32);
  const outView = new DataView(result.buffer);
  for (let i = 0; i < 8; i++) {
    outView.setUint32(i * 4, H[i] as number, false);
  }
  
  return result;
}

/**
 * HMAC-SHA-256 (RFC 2104).
 *
 * Accepts Uint8Array as well as string for both arguments. A string-only
 * signature cannot express a binary key, which meant the published RFC 4231
 * test vectors - whose keys are byte sequences like 0xaa x 131 - could not be
 * run against this function at all. An untestable primitive under the dice is
 * the one place in an RPG engine with no external oracle.
 */
export function hmacSha256(key: string | Uint8Array, message: string | Uint8Array): Uint8Array {
  const blockSize = 64;
  let keyBytes: Uint8Array = typeof key === 'string' ? new TextEncoder().encode(key) : key;
  
  if (keyBytes.length > blockSize) {
    keyBytes = sha256(keyBytes);
  }
  
  const paddedKey = new Uint8Array(blockSize);
  paddedKey.set(keyBytes);
  
  const oKeyPad = new Uint8Array(blockSize);
  const iKeyPad = new Uint8Array(blockSize);
  for (let i = 0; i < blockSize; i++) {
    oKeyPad[i] = (paddedKey[i] as number) ^ 0x5c;
    iKeyPad[i] = (paddedKey[i] as number) ^ 0x36;
  }
  
  const msgBytes = typeof message === 'string' ? new TextEncoder().encode(message) : message;

  const innerMsg = new Uint8Array(blockSize + msgBytes.length);
  innerMsg.set(iKeyPad);
  innerMsg.set(msgBytes, blockSize);
  const innerHash = sha256(innerMsg);
  
  const outerMsg = new Uint8Array(blockSize + innerHash.length);
  outerMsg.set(oKeyPad);
  outerMsg.set(innerHash, blockSize);
  
  return sha256(outerMsg);
}
