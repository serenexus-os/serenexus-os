#!/usr/bin/env node
/**
 * Proves the golden vectors bite.
 *
 * Flips ONE constant inside the compiled SHA-256, then re-runs the published
 * FIPS vector. The point is not that the hash breaks - obviously it does. The
 * point is what does NOT break: dice derived from the mutated hash remain
 * perfectly uniform, so every statistical fairness test still passes.
 *
 * Mutating the hash produces different dice, not worse dice. That is why the
 * committed vectors exist, and it is the reason nobody should ever look at a
 * passing fairness suite and conclude the golden table is redundant.
 *
 * Run:  node tools/demo-hash-mutation.mjs
 * Needs: pnpm --filter @serenexus/core-rng build
 */
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BUILT = 'packages/core-rng/dist/sha256.js';
const FIPS_ABC = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
const hex = (u8) => Buffer.from(u8).toString('hex');

let source;
try {
  source = readFileSync(BUILT, 'utf8');
} catch {
  console.error(`Build first: pnpm --filter @serenexus/core-rng build  (missing ${BUILT})`);
  process.exit(2);
}

const dir = mkdtempSync(join(tmpdir(), 'sha-mutation-'));
const mutantPath = join(dir, 'sha256.js');
const mutant = source.replace('0x428a2f98', '0x428a2f99');
if (mutant === source) {
  console.error('Could not find the constant to mutate — did the implementation change?');
  process.exit(2);
}
writeFileSync(mutantPath, mutant);

const real = await import('../' + BUILT.replace('packages/', 'packages/'));
const fake = await import(mutantPath);

const realHex = hex(real.sha256('abc'));
const fakeHex = hex(fake.sha256('abc'));

console.log('Mutation: K[0] 0x428a2f98 -> 0x428a2f99  (one bit)\n');
console.log(`  real SHA256("abc")  ${realHex}`);
console.log(`  fake SHA256("abc")  ${fakeHex}`);
console.log(`\n  real matches the FIPS 180-4 vector: ${realHex === FIPS_ABC}`);
console.log(`  fake matches the FIPS 180-4 vector: ${fakeHex === FIPS_ABC}`);

// Now the part that matters: are the mutated dice detectably bad?
const faces = 20;
const counts = new Array(faces + 1).fill(0);
for (let i = 0; i < 60000; i++) {
  const digest = fake.hmacSha256('root', `1|6:attack|20|${i}|1`);
  const raw = new DataView(digest.buffer, digest.byteOffset, digest.byteLength).getUint32(0, false);
  const limit = Math.floor(4294967296 / faces) * faces;
  if (raw >= limit) continue;
  counts[(raw % faces) + 1]++;
}
const observed = counts.slice(1);
const total = observed.reduce((a, b) => a + b, 0);
const expected = total / faces;
const chi2 = observed.reduce((s, o) => s + ((o - expected) ** 2) / expected, 0);

console.log(`\n  chi-square of ${total} dice from the MUTATED hash: ${chi2.toFixed(2)}`);
console.log(`  critical value at p=0.01, 19 df:                  36.19`);
console.log(`  a fairness test would call these dice: ${chi2 < 36.19 ? 'FAIR' : 'suspicious'}`);
console.log('\nThe dice are different. They are not worse. Only the committed');
console.log('vectors can tell the difference — which is what they are for.');
