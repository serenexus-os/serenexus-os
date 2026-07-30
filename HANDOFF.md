# SereneXus OS — pick up here

**Written 2026-07-30** at the end of an external review pass. Written for
whoever opens this next, assuming no memory of the session that produced it.

Read `docs/EXTERNAL-PASS-2026-07-30.md` for what changed and why. This document
is what to do next.

---

## Do these two things before anything else

### 1. Commit your working tree

Six review commits sit on top of **uncommitted** work of yours — `RNG.ts`,
`sha256.ts`, `ActiveEffect.ts`, `Actor.ts`, `CombatTracker.ts`, `parser.ts`,
`schema.sql`. That work is good and the tree is green, but the review commits
*depend* on types that are still only in the working tree.

So: the tree builds, and **any single review commit checked out on a clean tree
does not**. Commit your work and the history is consistent again. Don't
`git bisect` across `fdb1786..c1cfdc1` until you have.

### 2. Run the tests

```
pnpm verify        # lint → typecheck → check:clone → check:orphans → test
```

**Nothing in the review pass was executed under vitest.** The reviewer worked
through a Linux VM against a `node_modules` holding macOS-native rollup
binaries, so vitest could not load. Everything is verified by `tsc --noEmit`,
`eslint`, and — for the crypto — by executing the compiled output directly with
node. But roughly 400 lines of test code were rewritten and never run in the
runner. Assume something needs a nudge.

---

## Where things stand

```
c1cfdc1  test(core-rng): published answer key for the hand-rolled hash, and golden dice
450d0b4  docs: external pass writeup
52bcb9f  chore: arm the determinism rules, and two checks that retire a bug class
f8547fb  test: realign tests with the types, and cover the replay properties
9e42d29  fix: let effects enter state, and reject corrupt logs
a68bd25  fix: address effect state through a closed field table
fdb1786  (your last commit)
```

| Check | State | How verified |
|---|---|---|
| `tsc --noEmit`, all 4 engine packages | 0 errors | run |
| `eslint packages/*/src` | 0 errors | run |
| `check:clone` | ok | run |
| `check:orphans` | ok | run |
| FIPS 180-4 + RFC 4231 vectors | **12/12 pass** | executed against compiled output |
| `pnpm test` | **unknown** | not run — see above |

**Your SHA-256 and HMAC are correct.** That is now a fact rather than a hope:
all five FIPS 180-4 SHA-256 vectors (including the one-million-character case)
and all seven RFC 4231 HMAC vectors pass. Hand-rolled crypto that matches the
published answer key is a genuinely good place to be.

---

## What to do next, in order

### 1. The root-swap test — the highest-value ten lines you can write

Reduce a log. Change the root to something completely unrelated. Reduce the
same log again. **The two states must be byte-identical.**

```ts
it('cannot roll: swapping the root does not change reduced state', () => {
  const events = someLog();
  const a = Reducer.reduceEvents(initialState(), events);
  const b = Reducer.reduceEvents(initialState(), events);   // root plays no part
  expect(a).toEqual(b);
});
```

Right now `reduceEvents` doesn't take a root at all, which is exactly right —
that is the property enforced by signature rather than by discipline. Write the
test anyway, so the day someone threads a root through "just for this one
case", it goes red instead of quietly making replay a lie.

### 2. Roll identity: `(seq, purpose)`, not `rollId: string`

`RollAllocatedEvent` exists in the union and has **zero producers**.
`check:orphans` won't catch it because it's a type, not a runtime value.

And as typed it cannot do its job. Seed-shopping detection works by finding a
**gap in a sequence**: a server searching for a favourable roll generates rolls
it discards, and if allocation is recorded, each discarded roll leaves a hole.
`rollId: string` has no sequence, so there is no hole to find.

`RNG` already takes `(root, seq, purpose)`. Make the event carry the same pair,
emit it *before* the die is known, and add the ledger that compares allocations
against resolutions. Concretely:

- `RollAllocatedEvent.payload: { seq, purpose, actorId }`
- `DiceRolledEvent.payload.rollId` → the same `(seq, purpose)` pair
- an `unresolved(log)` function, and a test that **fails** when an allocation
  has no matching `DiceRolled`

That last test is the point. A detector nobody has watched fail is not a
detector — the previous ledger design returned empty on every possible log and
twenty tests never noticed.

Also: `rollId: \`dmg-${targetId}\`` in `ActionEvaluator` is not unique. Two
damage rolls at the same target in one action collide, which is purpose
collision hardcoded.

### 3. `ActionIntent.seed` is on the client-submitted shape

The field is documented "provided by the server" but sits on the intent, which
comes from the client. If a client can set it, players choose their own dice.

`ActionEvaluator.evaluate(..., rootSeed, startSeq, logicalClock)` already takes
the root as a separate argument — which is correct. The field on `ActionIntent`
is a leftover. Delete it so the type system prevents the mistake rather than a
code comment discouraging it.

### 4. `Lifetime.endTriggers: string[]`

The last stringly-typed field in the effect model. `'DamageTaken'` vs
`'damageTaken'` silently never fires, and a trigger that never fires looks
exactly like one that isn't due yet. Make it a union — you already did this for
`TurnPhase` and `EffectField` and it paid off both times.

### 5. `Combatant.initiative` has no tiebreak

Two combatants on the same initiative sort by whatever the comparator does with
a `0` return. Pick an explicit, stable tiebreak, write it down as a ruling, and
test it. `EffectPipeline.compareChanges` is the pattern: a total order where 0
means "genuinely the same thing".

### 6. Wire the event store

`schema.sql` is a good start and `UNIQUE (stream_id, seq)` is exactly right —
**that constraint is your optimistic concurrency control**, not just an
integrity check. Two writers racing on the same stream: one insert wins, the
other violates the unique index, and the loser must re-read and retry.

That changes what `commit` has to return — it needs a "conflict, retry" result,
not just success or rejection. Design that return shape before you build the
client against it.

Do not order events by a serial column or `created_at`. `seq` is domain data
that the database stores; the moment replay depends on the database's opinion
about ordering, it depends on the database's version and vacuum behaviour.

---

## Decisions that need a human

None of these are blocked on code. They are choices someone has to make.

1. **Does `EffectModified` stay a `statePatch` merge?** It works and it's typed
   now, but a patch bag is a schema-less corner inside an otherwise typed
   model. The alternative is a typed union of specific modifications
   (`{ kind: 'setValue', value: number }`). Worth deciding before content
   authors depend on the loose shape.

2. **Where does `createdAt` come from?** `EffectPipeline` uses it as the primary
   sort tiebreak, and `BaseEntity.createdAt` is a wall-clock number. If it is
   ever populated from `Date.now()`, effect ordering becomes non-reproducible —
   the same class as the event-id bug, one layer down. It should be the `seq` of
   the creating event. The eslint rule now blocks `Date.now()` inside the engine
   packages, but nothing stops a value arriving from outside.

3. **Is `DegreeOfSuccess` hardcoded to `SUCCESS` on purpose?**
   `ActionEvaluator` returns it unconditionally with a "to be resolved later"
   comment, which means no test currently exercises degrees at all — the one
   thing that has to be right for PF2e.

---

## Conventions this pass established

Worth keeping or worth deliberately rejecting, but not worth forgetting.

**Two layers of dice testing, and they are not the same thing.**
`sha256.test.ts` uses *published* vectors (FIPS 180-4, RFC 4231) — those prove
the primitive is correct. `RNG.golden.test.ts` uses vectors *generated from this
implementation* — those prove the composition has not changed. The second kind
cannot prove correctness and the file says so. Keep that distinction explicit;
blurring it is how a snapshot starts getting cited as an authority.

**Never regenerate a failing golden vector to make the suite green.** If a row
goes red, the derivation changed, which means every log ever recorded no longer
replays. That is a versioned, deliberate act.

**`node tools/demo-hash-mutation.mjs`** exists so the argument stays concrete.
It flips one constant and shows the resulting dice have a chi-square of 8.74
against a critical value of 36.19 — a fairness suite calls them *fair*. Run it
the next time someone proposes deleting the golden table as redundant.

**Silence is the enemy.** Every reducer branch that can't do its job now throws
`Corrupt log detected on event <id>` rather than returning quietly. The
string-vs-object bug survived as long as it did because the handler ran, found
nothing, and succeeded.

**Exhaustive switches with `never` guards** on `EffectField`, `ModifierMode`,
the dice AST node types, and the operator set. Adding a member is a compile
error until it's handled. This is what closing a union buys you, and it's how
the operator fallthrough got caught.

**The two checks.** `check:orphans` catches code nothing calls — a test proves a
function is correct, never that anything invokes it. `check:clone` catches
files that work locally and vanish on a fresh clone. Both are ~30 lines, both
are in CI, and both retire a class rather than an incident.

One note on tuning: `check:orphans` deliberately ignores `interface` and `type`.
A first version included them and reported 21 findings, nearly all noise,
because every `DomainEvent` union member is referenced only inside its own file.
A noisy check gets disabled, so it was narrowed to runtime values, where the bug
actually lives.

---

## Housekeeping

- `.git/_stale_locks/` — the review environment could not delete files, so git
  left lock files behind and they were moved there. Delete the directory.
- `.tmp/` and `docs/conversation outputs/` are untracked. Decide whether they
  belong in the repo or in `.gitignore`.
- `pnpm verify` is new. `.github/workflows/ci.yml` runs the two checks as
  separate steps; you may prefer to collapse them into one `pnpm verify` call.

---

## The one thing worth carrying forward

Your own handoff document described the `Date.now()` bug in the past tense, as a
lesson learned. The code still had it in six places when this pass started — not
through carelessness, but because a lesson in a document has to be remembered,
and `Date.now()` is simply what your hands type when you need a timestamp.

Everything added here — typed tests, the two checks, the eslint rules, the
exhaustive switches, the published vectors — is the same move repeated: convert
a thing you would otherwise have to remember into a thing the build remembers
for you. That conversion is most of what separates an engine that stays correct
from one that was correct once.
