#!/usr/bin/env node
/**
 * Flags exported symbols that only tests reference.
 *
 * A test proves a function is correct. It proves nothing about whether
 * anything CALLS it. On a sibling project an entire correct, carefully
 * designed, 38-test timing module turned out to be reachable from nothing but
 * its own tests — because the reducer that would have used it did not exist
 * yet. Nobody noticed for two weeks.
 *
 * Exit 1 on findings. Add a name to ALLOW when it is deliberately public API
 * with no in-repo caller yet — and say why.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, extname, basename } from 'node:path';

const ALLOW = new Set([
  // Consumed by apps/ or by ruleset packages rather than by engine src.
  'RNG', 'sha256', 'hmacSha256', 'DiceParser', 'DiceEvaluator',
  'Reducer', 'ActionEvaluator', 'EffectPipeline', 'TargetingValidator',
  'sortCombatants',
]);

const PKGS = ['core-domain', 'core-rng', 'dice-engine', 'rules-runtime']
  .map((p) => join('packages', p, 'src'));

const SKIP = new Set(['node_modules', 'dist', '.turbo', '.next', 'coverage']);

function walk(dir, out = []) {
  for (const e of readdirSync(dir)) {
    if (SKIP.has(e)) continue; // build output re-declares every export
    const p = join(dir, e);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (p.endsWith('.ts') && !p.endsWith('.d.ts')) out.push(p);
  }
  return out;
}

const files = PKGS.flatMap((d) => { try { return walk(d); } catch { return []; } });
const isTest = (f) => basename(f).includes('.test.');
const srcFiles = files.filter((f) => !isTest(f));
const testFiles = files.filter(isTest);

// Consumers outside the engine count as real callers: a type used only by
// apps/api is wired up, not orphaned. Scanned separately so a symbol used
// nowhere at all can still be told apart from one used only by tests.
const CONSUMERS = ['apps', 'rulesets', 'packages'];
const consumerFiles = CONSUMERS.flatMap((d) => { try { return walk(d); } catch { return []; } })
  .filter((f) => !files.includes(f) && !isTest(f));

/**
 * Runtime values only - class, function, const, let, enum.
 *
 * Deliberately NOT interface/type. A first pass included them and reported 21
 * findings, nearly all noise: every member of the DomainEvent union is
 * referenced only inside its own file, because consumers name the union rather
 * than the member. That is correct code. Types also vanish at runtime, so a
 * dead one costs nothing.
 *
 * A dead FUNCTION is the bug this check exists for: correct, well-tested, and
 * called by nothing.
 */
const EXPORT_RE =
  /^export\s+(?:declare\s+)?(?:abstract\s+)?(?:class|function|const|let|enum)\s+([A-Za-z_$][\w$]*)/gm;

const findings = [];
for (const file of srcFiles) {
  const text = readFileSync(file, 'utf8');
  for (const m of text.matchAll(EXPORT_RE)) {
    const name = m[1];
    if (ALLOW.has(name)) continue;
    const word = new RegExp(`\\b${name}\\b`, 'g');
    const srcHits = srcFiles
      .filter((f) => f !== file)
      .reduce((n, f) => n + (readFileSync(f, 'utf8').match(word)?.length ?? 0), 0);
    if (srcHits > 0) continue;
    const consumerHits = consumerFiles
      .reduce((n, f) => n + (readFileSync(f, 'utf8').match(word)?.length ?? 0), 0);
    if (consumerHits > 0) continue;
    const testHits = testFiles
      .reduce((n, f) => n + (readFileSync(f, 'utf8').match(word)?.length ?? 0), 0);
    findings.push({ file, name, testHits });
  }
}

if (findings.length) {
  console.error('check:orphans — exports with no production caller:\n');
  for (const f of findings) {
    const how = f.testHits > 0
      ? `${f.testHits} test references, 0 in production`
      : 'NO references anywhere - fully dead';
    console.error(`  ${f.file}: ${f.name}  (${how})`);
  }
  console.error('\nEither wire it up, delete it, or add it to ALLOW with a reason.');
  process.exit(1);
}
console.log('check:orphans ok — no test-only exports.');
