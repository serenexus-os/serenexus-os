# External pass on SereneXus OS — what changed and why

**2026-07-30.** Four commits on `main`, on top of `fdb1786`. Written by an
outside reviewer working from another event-sourced VTT engine, so the
reasoning is "we hit this and here is what it cost" rather than style
preference.

Read the commits in order — each is self-contained and the messages carry the
reasoning. This document is the map.

```
52bcb9f  chore: arm the determinism rules, and two checks that retire a bug class
f8547fb  test: realign tests with the types, and cover the replay properties
9e42d29  fix(core-domain,rules-runtime): let effects enter state, and reject corrupt logs
a68bd25  fix(rules-runtime): address effect state through a closed field table
fdb1786  (your last commit)
```

---

## Two caveats, up front

**1. I could not run your tests.** `node_modules` holds macOS-native rollup
binaries and I was working through a Linux VM, so `vitest` fails to load before
it reaches a test. **Every change below is verified by `tsc --noEmit` and
`eslint` only.** Please run `pnpm test` before trusting any of it. I rewrote a
lot of test code; the shapes typecheck and the assertions are reasoned, but
"typechecks" is not "passes".

**2. These commits sit on top of your uncommitted working tree.** When I
started, you had in-flight edits to `RNG.ts`, `ActiveEffect.ts`, `Actor.ts`,
`CombatTracker.ts`, `parser.ts`, plus a new `schema.sql` — all still
uncommitted, and all of it good. I did not commit your work; that is yours to
describe. But my commits *depend* on it (`EffectField`, `seq` on `EventBase`,
`TurnPhase`), so:

- The working tree is correct and green right now.
- Checking out any of my four commits on a clean tree will **not** compile,
  because the types they use are still only in your working tree.

Commit your in-flight work and everything is consistent again. Just don't
`git bisect` across this range until you have.

---

## Verified state after the pass

```
typecheck core-domain    0 errors
typecheck core-rng       0 errors
typecheck dice-engine    0 errors
typecheck rules-runtime  0 errors
eslint packages/*/src    0 errors
check:clone              ok
check:orphans            ok
```

Before the pass, `tsc --noEmit` reported 40+ errors across `rules-runtime` and
`dice-engine`, including two in production code.

---

## `a68bd25` — effects address state through a closed field table

**The drift.** You changed `EffectChange.path: string` to
`EffectChange.field: EffectField`, a closed union. That was the right call.
But `EffectPipeline` still split a dot-notated path at runtime and walked the
object, so the type was closed and the implementation still treated it as
free-form. `tsc` had ten errors here.

**What it now does.** `resolve(state, field)` returns a `{get, set}` slot and is
exhaustive over `EffectField` with a `never` guard. Adding a member to the union
is now a **compile error** here until it is handled. That is the payoff of
closing the union, and without this change you had the cost without the payoff.

**Three other things in the same commit:**

- **`localeCompare` is gone from the sort tiebreak.** It consults the runtime's
  ICU data and collation rules, so two engines — or the same engine under a
  different locale — can order the same two effect ids differently. In an
  event-sourced system that is a replay divergence with no error message. It is
  now a plain `<` / `>` byte comparison.
- **The comparator returns 0 only for identical ids.** Previously, distinct
  effects could compare equal and ordering fell back to the sort's stability —
  which is a promise about the runtime rather than about your program.
- **A non-numeric change value throws** instead of silently producing `NaN` and
  poisoning every downstream number.

**Tests.** Rewritten for the new shape, plus four cases that weren't covered:
order-independence (three effects in three different input orders must produce
one answer), no-mutation of the base state, resource addressing through
`hp` / `hp.max`, and the non-numeric rejection.

---

## `9e42d29` — effects can now enter state, and corrupt logs are rejected

**The functional hole.** The reducer handled `EffectModified` and
`EffectDeleted` but had **no `EffectCreated` handler** — a comment said
"would go here". So an effect could be modified and deleted but never created.
`ResourceConsumed` was emitted by the evaluator and likewise never reduced.

**Added:**

- **`EffectCreated`** — appends the effect. Rejects a duplicate id, and rejects
  a payload whose `effectId`/`targetId` disagree with its own `effectData`.
  Replaying a log must not stack duplicates; ids are allocated once.
- **`ResourceConsumed`** — decrements the named pool, clamped at zero, and
  throws if the actor has no such pool.
- **`RollAllocated` / `DiceRolled`** — listed explicitly with no state change,
  so the omission reads as deliberate rather than forgotten.

**Changed from silent to loud:**

`EffectModified` and `EffectDeleted` previously did nothing when the effect
wasn't found. That silence is exactly what hid the earlier `string[]` vs
object bug — the handler ran, found nothing, and returned successfully. Both now
throw a `Corrupt log detected` error naming the event, matching how
`DamageApplied` already behaved.

`EffectModified` also now validates `payload.targetId`, which its own comment
described as *"Required for routing/validation"* and which nothing read.

**Two `any`s removed from the audit trail:** `EffectCreatedEvent.effectData` is
now `ActiveEffect`, and `EffectModifiedEvent.statePatch` is
`Record<string, unknown>` matching `ActiveEffect.state`. An untyped payload on a
domain event is how a malformed event reaches the log without a compile error —
you had a live example of that earlier, where `ResourceConsumed` events were
being constructed without `id`, `v`, or `timestamp` and `eventsGenerated: any[]`
let it through.

**Also:** `DamageApplied` now guards a missing `hp` pool instead of assuming it
exists (two `noUncheckedIndexedAccess` errors in production code).

---

## `f8547fb` — tests realigned, and the replay properties covered

**Why they were broken.** Your source moved and the tests didn't. `tsc --noEmit`
reported 40+ errors while `vitest` passed — because **vitest transpiles with
esbuild and strips types without checking them.** A test that only ever runs
through esbuild can assert the opposite of what the types permit, and one of
yours did: `Reducer.test.ts` pushed an object into `Actor.effects`, typed
`string[]`, which is precisely why the string/object bug survived.

This is the single cheapest gate available to you. `tsc --noEmit` over `src/**`
including tests is already wired into your CI; it just needed to pass.

**Mechanical fixes:** `seq` on every event fixture, effects moved to
`GameState`, `phase` as `TurnPhase`, guarded indexed access. `dice.test.ts`'s
mock RNG kept `seq`/`idx` as own properties and referenced itself, colliding
with `RNG`'s private `seq` — it uses a closure now.

**New coverage, all of it about determinism rather than arithmetic:**

| Test | What it protects |
|---|---|
| purity | the base state is never mutated |
| determinism | the same log twice yields the same state |
| **prefix replay** | reducing in two halves equals reducing all at once, **at every split point** |
| forward compatibility | an unknown event type is ignored, not thrown on |
| anti-tamper, both branches | `hpBefore` mismatch and arithmetic mismatch each throw |
| duplicate create / modify-missing / targetId mismatch | the new guards actually fire |

**Prefix replay is the one to keep.** It is the core event-sourcing property: if
it fails, a snapshot taken mid-session silently diverges from a replay of the
whole log, and nothing else in the system would notice. It is cheap now and
very hard to retrofit once you have real logs.

---

## `52bcb9f` — determinism rules armed, plus two checks

### ESLint, scoped to the four engine packages

Placed **last** in the flat config, because a later block wins and the general
block was overriding these.

| Banned | Why |
|---|---|
| `Date.now`, `new Date` | Engine code is replayed. Reading the wall clock produces a log that cannot be reproduced, and the first run always looks fine. `Date.now()` for event ids already shipped in `ActionEvaluator` once — your own handoff documents it as fixed in the past tense. |
| `Math.random`, `crypto.randomUUID` | Same class: entropy and ids must be derivable from the root and `seq`. |
| `localeCompare` | Runtime ICU data decides the order. |
| `any` (error, not warn) | These four packages are the audit trail. |

A rule enforced by memory is a rule that comes back. You have the receipt.

### Arming those found two real bugs

**`dice-engine/src/evaluator.ts` — a switch fallthrough.**

```ts
case 'Math': {
  switch (node.operator) {
    case '+': return left + right;
    ...
    case '/': return Math.floor(left / right);
  }          // <- no default. Falls out of the inner switch...
}

case 'Roll': {
  return this.evaluateRoll(node);   // ...and lands here, with a Math node.
}
```

An unrecognised operator fell out of the inner switch and execution continued
into `case 'Roll'`, calling `evaluateRoll()` on a `Math` node. `tsconfig` has
`noFallthroughCasesInSwitch: true` and did not catch it, because the outer case
*does* have statements; ESLint's `no-fallthrough` did. Both switches are now
exhaustive with `never` guards, so a new operator or node type fails to compile.

**`core-rng/src/sha256.ts` — four `as any as Uint8Array` casts** on a function
that already returns `Uint8Array`, plus a `let keyBytes: any`. Removed. Harmless
today, but `as any as T` in a crypto primitive is the kind of thing that stops
being harmless quietly.

### `check:clone`

Asserts every file referenced by a package script is tracked by git.

"Works locally, broken on a fresh clone" is a bug class, not an incident. A
script added to `package.json` but never `git add`ed leaves CI green for you and
red for everyone else — or worse, green for everyone because the step silently
no-ops. We shipped that three separate times on a sibling project: an empty
directory git wouldn't track, two packages never added, and a verify step
calling a file that didn't exist in the repo.

### `check:orphans`

Flags exported runtime values with no production caller.

A test proves a function is correct. It proves nothing about whether anything
*calls* it. On our project an entire correct, carefully designed, 38-test timing
module — clock, expiry, recurrence, concentration — turned out to be reachable
from nothing but its own tests, because the reducer that would have used it
didn't exist. Nobody noticed for two weeks. The call graph is the thing tests
cannot see.

**A note on how this check was tuned, because it is the interesting part.** The
first version included `interface` and `type` and reported 21 findings, nearly
all noise — every member of the `DomainEvent` union is referenced only inside
its own file, because consumers name the union rather than the member. That is
correct code. A noisy check gets disabled, so it is now restricted to runtime
values, where the bug class actually lives. Build output is excluded too; `dist`
re-declares every export and made the first run report zero findings.

Both are wired into `.github/workflows/ci.yml` and into a new
`pnpm verify` = `lint → typecheck → check:clone → check:orphans → test`.

---

## What I deliberately did not touch

- **Your in-flight working tree.** `RNG.ts`, `sha256.ts`, `ActiveEffect.ts`,
  `Actor.ts`, `CombatTracker.ts`, `parser.ts`, `schema.sql`. All good work, all
  yours to commit and describe.
- **`apps/web`, `apps/api`, `rulesets/`.** Out of scope for an engine pass.
- **The RNG's cryptographic properties.** Your new `hmacSha256` + addressable
  per-die derivation is the right architecture and it is a large improvement
  over the sequential Mulberry32. I did not review the SHA-256 implementation
  itself — a hand-rolled hash needs a golden-vector test against the published
  FIPS 180-4 vectors, not a code review. See below.
- **Anything requiring judgment about PF2e or your product.** Not mine to make.

---

## Still open, ranked

Everything here is from the audit and remains unaddressed. Roughly in order of
how expensive it gets if you defer it.

1. **Golden vectors for `sha256`/`hmacSha256`.** This is the highest-value test
   you do not have. We mutated one constant inside our SHA-256 and the entire
   suite passed — including twenty-one statistical fairness tests, some with 20
   million samples. They were right to pass: **mutating the hash produces
   *different* dice, not *worse* dice.** No distributional test can ever detect
   it. Only a committed table of (input → exact expected output) rows can. Use
   the published FIPS 180-4 and RFC 4231 vectors for the primitives, then commit
   your own (root, seq, purpose, faces, i) → exact dice rows.

2. **The root-swap test.** Reduce a log. Change the root to something completely
   unrelated. Reduce the same log again. **The two states must be byte-identical.**
   If anything differs, something in the reduce path is touching randomness.
   Ten lines, and it is the test that makes "the reducer must not roll" a fact
   rather than a comment.

3. **`RollAllocated` still has no producer** — `check:orphans` won't catch it
   because it's a type. And as typed it cannot do its job: seed-shopping
   detection works by finding a **gap in a sequence**, and `rollId: string` has
   no sequence. Make roll identity `(seq, purpose)`.

4. **`ActionIntent.seed`** is documented as "provided by the server" but sits on
   the client-submitted shape. If a client can set it, players choose their own
   dice. Pass it as a separate argument so the type system prevents the mistake —
   which is what `ActionEvaluator.evaluate(..., rootSeed, startSeq, ...)` now
   does; the field on the intent is the leftover.

5. **`Lifetime.endTriggers: string[]`** is the last stringly-typed field in the
   effect model. `'DamageTaken'` vs `'damageTaken'` silently never fires, and a
   trigger that never fires looks exactly like one that isn't due yet.

6. **`Combatant.initiative`** has no tiebreak. Two combatants on the same
   initiative sort by whatever the comparator does with a `0` return.

7. **The event store.** `schema.sql` is a good start and `UNIQUE (stream_id,
   seq)` is exactly right — that constraint *is* your optimistic concurrency
   control, and it will change what `commit` has to return. Worth designing that
   return shape before you build the client.

---

## The one thing I'd take from this if I took nothing else

Your handoff document described the `Date.now()` bug in the past tense, as a
lesson learned. The code still had it in six places. Not because anyone was
careless — because a lesson in a document is a lesson that has to be remembered,
and the thing you type when you need a timestamp is `Date.now()`.

The three checks added here — typed tests, `check:clone`, `check:orphans` — are
each about thirty lines, and each one converts a lesson you'd otherwise have to
remember into a lesson the build remembers for you. That conversion is most of
what separates an engine that stays correct from one that was correct once.
