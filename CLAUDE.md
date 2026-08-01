# CLAUDE.md — working agreement for AI agents on SereneXus OS

Read this fully before touching anything. It is not style guidance. Most of what
follows exists because the rule was already broken once, and the cost is recorded
in `docs/EXTERNAL-PASS-2026-07-30.md` and `HANDOFF.md`.

---

## 1. What this project is

SereneXus OS is an open, modular virtual tabletop backbone intended to run **any**
game system. Three properties define it, and every other decision is downstream:

1. **Auditable rolls.** Every die is derived, not drawn. Given the session root
   and the log, anyone can recompute every roll and prove it was not tampered
   with.
2. **Event-sourced state.** Game state is a fold over an ordered event log.
   Replaying the log must produce byte-identical state, on any machine, at any
   time, forever.
3. **Rule-agnostic core.** The engine knows nothing about D&D, PF2e, or any
   system. Game systems are sandboxed data packages, not branches in engine code.

**The engine is replayed.** That single fact generates every hard rule below.

---

## 2. The determinism laws

These apply to the four engine packages: `core-domain`, `core-rng`,
`dice-engine`, `rules-runtime`. ESLint enforces them (`eslint.config.js`, last
block — it is last on purpose, because a later block wins).

| Never | Why | Instead |
|---|---|---|
| `Date.now()`, `new Date()` | Reads the wall clock. The log becomes unreproducible and the **first run always looks fine**. | Take a `logicalClock` argument. Derive timestamps from reduced state. |
| `Math.random()`, `crypto.randomUUID()` | Draws real entropy. Same failure class. | All randomness comes from `RNG(root, seq, purpose)`. Ids derive from `seq`. |
| `localeCompare()` | Consults runtime ICU data. Two engines can order the same two ids differently. Replay diverges with **no error message**. | Plain `<` / `>` byte comparison. |
| `any` | These packages are the audit trail. An untyped payload is how a malformed event reaches the log without a compile error. | `unknown`, then narrow. |

If you find yourself wanting to disable one of these rules, you have found a
design problem, not a lint problem. Stop and say so.

### Corollaries that lint cannot catch

- **A value arriving from outside the engine can still be a wall clock.**
  `Combatant.tiebreaker` and `BaseEntity.createdAt` are plain numbers. If either
  is ever populated from `Date.now()` at a call site outside the four packages,
  ordering becomes non-reproducible and nothing fails. Treat any number that
  feeds a sort as suspect.
- **The reducer must never roll.** `Reducer.reduceEvents` does not take a root,
  and that is the property enforced by signature rather than discipline. If you
  are about to thread a root through "just for this one case", you are about to
  make replay a lie.
- **Sort comparators must return 0 only for genuinely identical things.**
  Falling back to the sort's stability is a promise about the JS runtime, not
  about our program. `EffectPipeline.compareChanges` and
  `CombatTracker.sortCombatants` are the patterns to copy.

---

## 3. Where the code actually is

20 packages. Four of them contain real code (~1,200 lines total). Do not mistake
the package count for progress.

**Real:**

| Package | Contents |
|---|---|
| `core-domain` | Events, actors, effects, combat state. The type layer everything else depends on. |
| `core-rng` | Hand-rolled SHA-256 + HMAC, addressable `RNG(root, seq, purpose)` with rejection sampling. |
| `dice-engine` | Dice notation parser → AST → evaluator. No `eval`, ever. |
| `rules-runtime` | `Reducer`, `ActionEvaluator`, `EffectPipeline`, `TargetingValidator`. |

**Stubs (one line, `export {}`):** `api-contracts`, `asset-pipeline`,
`import-uvtt`, `package-schema`, `renderer-2d`, `rules-sdk`, `scene-engine`,
`test-fixtures`, `ui-kit`.

**Skeletons:** `apps/api` (51 lines), `apps/web` (Next.js starter),
`apps/worker` (2 lines). All three rulesets (`serenexus-native`, `dnd-srd-5-2`,
`apex-brut-5e`) are 4-line stubs with real manifests.

---

## 4. Commands

```bash
pnpm verify        # lint → typecheck → check:clone → check:orphans → test
pnpm test          # vitest across all packages
pnpm build         # tsc --build
pnpm dev           # turbo run dev
```

`pnpm verify` is the gate. Nothing is "done" until it passes.

**Turbo caches aggressively.** A run reporting `>>> FULL TURBO` with 100% cache
hits did not execute anything — it replayed logs from an earlier run. That is
usually correct, but it proves "inputs unchanged since the last green run", not
"green right now". Before trusting a result as a baseline, or after touching a
root-level config file that turbo's input globs may not track:

```bash
pnpm turbo run test --force
```

### Platform trap

`node_modules` holds **darwin-arm64** native binaries for turbo, rollup, and
esbuild. Any Linux environment — a container, a VM, a remote agent sandbox — will
fail to run `turbo` or `vitest` against this tree. This has now blocked two
separate review passes. If you are on Linux, **say so and stop**; do not claim
tests pass, and do not `pnpm install` over the tree to fix it. Dean runs the
suite natively on macOS.

---

## 5. Testing rules

**Two layers of dice testing. They are not the same thing, and blurring them is
how a snapshot starts being cited as an authority.**

- `sha256.test.ts` uses **published** vectors (FIPS 180-4, RFC 4231). These prove
  the primitive is *correct*.
- `RNG.golden.test.ts` uses vectors **generated from this implementation**. These
  prove the composition has not *changed*. They cannot prove correctness, and the
  file says so. Leave that comment in place.

**Never regenerate a failing golden vector to make the suite green.** If a row
goes red, the derivation changed, which means every log ever recorded no longer
replays. That is a versioned, deliberate act with a migration — never a fix.

**Distributional tests cannot detect a broken hash.** `node
tools/demo-hash-mutation.mjs` flips one constant inside SHA-256 and shows the
resulting dice score a chi-square of 8.74 against a critical value of 36.19 — a
fairness suite calls them *fair*. Mutating a hash produces *different* dice, not
*worse* dice. Run this the next time someone proposes deleting the golden table
as redundant.

**`tsc --noEmit` must cover test files.** Vitest transpiles with esbuild, which
strips types without checking them. A test that only ever runs through esbuild
can assert the opposite of what the types permit — and one of ours did, which is
precisely why the `string[]` vs object bug survived twenty passing tests.

**The property tests are the valuable ones.** Purity, determinism, prefix replay
(reducing in two halves equals reducing all at once, *at every split point*),
forward compatibility, root-swap isolation. Prefix replay is the core
event-sourcing property: if it breaks, a mid-session snapshot silently diverges
from a full replay and nothing else in the system would notice.

**A detector nobody has watched fail is not a detector.** Every guard needs a
test that goes red when the guard is removed. The previous roll ledger returned
empty on every possible log and twenty tests never noticed.

---

## 6. The two checks

Both are ~30 lines, both are in CI, and both retire a bug class rather than an
incident. Do not weaken either to make a build pass.

- **`check:clone`** — asserts every file referenced by a package script is
  tracked by git. "Works locally, broken on a fresh clone" is a bug class: a
  script added to `package.json` but never `git add`ed leaves CI green for you
  and red for everyone else.
- **`check:orphans`** — flags exported runtime values with no production caller.
  A test proves a function is correct; it proves nothing about whether anything
  *calls* it. The call graph is the thing tests cannot see.

`check:orphans` deliberately ignores `interface` and `type`. An earlier version
included them and reported 21 findings, nearly all noise, because every
`DomainEvent` union member is referenced only inside its own file. **A noisy
check gets disabled.** If you add to the ALLOW list, say why in the commit
message.

---

## 7. Code conventions

**Closed unions with `never` guards.** `EffectField`, `ModifierMode`,
`TurnPhase`, `EffectTrigger`, the dice AST node types, the operator set. Adding a
member is a compile error until every switch handles it. If you close a union but
leave the implementation splitting strings at runtime, you have paid the cost and
skipped the payoff — that exact mismatch cost ten type errors.

**Silence is the enemy.** Every reducer branch that cannot do its job throws
`Corrupt log detected on event <id>`. It does not return quietly. The
`string`-vs-object bug survived as long as it did because the handler ran, found
nothing, and succeeded.

**Roll identity is `(seq, purpose)`, never a formatted string.** Seed-shopping
detection works by finding a gap in a sequence. A string id has no sequence, so
there is no hole to find.

**TypeScript:** strict mode, explicit return types on exported functions,
`import type` for type-only imports, `readonly` where it applies.

**Every switch over a union ends in a `never` guard.** `noFallthroughCasesInSwitch`
does *not* catch a fallthrough when the outer case has statements — ESLint caught
that one, in `dice-engine/src/evaluator.ts`, where an unrecognised operator fell
out of an inner switch and called `evaluateRoll()` on a `Math` node.

---

## 8. Git and workflow

- **Conventional Commits**, scoped to package names without the `@serenexus/`
  prefix: `feat(core-domain): ...`, `fix(rules-runtime): ...`.
- **DCO sign-off is required on every commit.** Use `git commit -s`. There is a
  `dco.yml` workflow that will fail the PR without it.
- **Never commit directly to `main`.** Work happens on branches. A `develop`
  branch now exists; `CONTRIBUTING.md` still describes branching off `main`. That
  discrepancy is unresolved — ask before assuming either model.
- **Commit before handing off.** Uncommitted work that later commits depend on
  produces a history where the tree builds and no individual commit does. This
  has happened twice. If you finish a unit of work, commit it.
- **An ADR is required** for changes to storage/schema, event semantics, security
  or permissions, ruleset runtime behavior, public API, or licensing. See
  `docs/adr/`.

### End of every task

Per Dean's standing instruction: **when a task is complete, spin up a fresh agent
with no context from the working session and have it audit the result.** Verify
before moving on. A self-review by the agent that wrote the code is not an audit.

---

## 9. Licensing and content

- Engine is **AGPL-3.0-or-later**. Each package carries its own `LICENSE` — check
  it before moving code between packages.
- Rulesets carry content licenses of their own. `dnd-srd-5-2` is CC-BY-4.0 with a
  required attribution notice in its manifest.
- PF2e material is under the **ORC License**. ORC requires both an attribution
  notice *and* the identification of **Reserved Material** — trademarks, art,
  proper names, and setting elements that must **not** be reproduced. This is a
  content-pipeline constraint, not a notice you paste into a manifest. Any
  extraction pipeline over Paizo books must filter Reserved Material by design.
- `docs/PACKAGE_POLICY.md` governs what a distributed package may do. The two
  that matter most to engine work: **packages get no direct RNG** (they receive a
  core-issued roll capability) and **evaluation must be deterministic**.

---

## 10. Open decisions — do not silently resolve these

These need a human. If your work touches one, surface it rather than picking.

1. **`DegreeOfSuccess` is hardcoded to `SUCCESS`.** `ActionEvaluator` returns it
   unconditionally with a "to be resolved later" comment. No test exercises
   degrees at all — and for a PF2e-first target, crit success/failure is the one
   thing that has to be right.
2. **Does `EffectModified` stay a `statePatch` merge?** It works and it is typed,
   but a patch bag is a schema-less corner in an otherwise typed model. The
   alternative is a typed union of specific modifications. Decide before content
   authors depend on the loose shape.
3. **Where does `createdAt` come from?** `EffectPipeline` uses it as a sort
   tiebreak. It should be the `seq` of the creating event, not a wall clock.
4. **The event store is unwired.** `schema.sql` exists and `UNIQUE (stream_id,
   seq)` is exactly right — **that constraint is the optimistic concurrency
   control**, not just an integrity check. Two writers race, one insert wins, the
   loser must re-read and retry. So `commit` needs a "conflict, retry" result,
   not just success/rejection. Design that return shape before building a client
   against it. And never order events by a serial column or `created_at`; `seq`
   is domain data that the database happens to store.
5. **Seed-shopping threat model.** `ActionEvaluator.unresolved()` finds
   allocations with no matching `DiceRolled`. It does **not** detect a gap in the
   `seq` sequence. A server that shops seeds and simply omits `RollAllocated` for
   its discards leaves a clean ledger. Confirm what is actually being defended
   against before extending this.

---

## 11. The one thing to carry forward

The previous handoff document described the `Date.now()` bug in the past tense,
as a lesson learned. The code still had it in **six places** when the next pass
started. Not through carelessness — because a lesson in a document has to be
remembered, and `Date.now()` is simply what your hands type when you need a
timestamp.

Everything in this file that is worth anything is the same move repeated: convert
a thing someone would otherwise have to remember into a thing the build remembers
for them. When you find yourself writing a rule into a comment, ask whether it can
be a type, a lint rule, or a test instead.

That conversion is most of what separates an engine that stays correct from one
that was correct once.
