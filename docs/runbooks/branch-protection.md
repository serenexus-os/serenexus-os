# Branch protection

Branch protection for this repo is **configuration as code**, not settings
someone clicked once. The rulesets live in `tools/rulesets/` and are applied
by `tools/apply-rulesets.sh`.

This is deliberate. A ruleset configured through the GitHub settings UI has no
record of what was set, when it changed, or why — which is exactly the drift
this project tries to design out everywhere else. A ruleset in a JSON file gets
reviewed in a PR like any other change.

---

## Branch model

```
feature/*  ─┐
fix/*      ─┼─► develop  ─►  main
docs/*     ─┘   (working)    (release)
```

- **`develop`** is the default branch and the working branch. All feature work
  merges here via PR.
- **`main`** is the release branch. Only `develop` merges into it, and only with
  a plain merge commit so release history stays readable.
- Nobody pushes directly to either. Not even the owner — the bypass list is
  empty on purpose. A process you can skip is not a process.

Branch prefixes are in `CONTRIBUTING.md`.

---

## Applying

```bash
# see what would change, touch nothing
DRY_RUN=1 ./tools/apply-rulesets.sh

# apply for real
./tools/apply-rulesets.sh
```

The script is idempotent: it updates a ruleset if one with the same `name`
already exists, and creates it otherwise. It also sets the repo default branch
to `develop`.

Requires `gh` and `jq`, and a `gh auth login` session with admin rights on the
repo.

---

## What is enforced

Both branches carry the same four rules. The only difference is
`allowed_merge_methods`.

| Rule | Effect |
|---|---|
| `deletion` | The branch cannot be deleted. |
| `non_fast_forward` | Force pushes are blocked. History cannot be rewritten. |
| `pull_request` | All changes arrive via PR. **0 required approvals** — the PR flow and its status checks are the point, not a second pair of eyes we do not have yet. Conversation resolution is required. |
| `required_status_checks` | `Lint, Typecheck, Test, Build` and `DCO Sign-Off Check` must pass, and the branch must be up to date with its base before merging. |

### Status check names

The required contexts are the **job `name` fields** from the workflows, not the
file or workflow names:

| Workflow | Job | Context string |
|---|---|---|
| `.github/workflows/ci.yml` | `ci` | `Lint, Typecheck, Test, Build` |
| `.github/workflows/dco.yml` | `dco` | `DCO Sign-Off Check` |

**If you rename a job, the required check silently stops matching** and PRs
either hang waiting for a check that will never report or merge without the
check that was supposed to gate them. Rename a job and this file changes in the
same commit.

Both workflows must also trigger on the protected branch. They currently list
`branches: [main, develop]`. Adding a protected branch without adding it to the
workflow triggers produces required checks that never run.

---

## When CI is broken and you need to merge anyway

Do **not** delete the ruleset and recreate it later — that is how protection
quietly stops existing. Instead, set enforcement to evaluate mode, which logs
violations without blocking:

```bash
gh api --method PUT "repos/serenexus-os/serenexus-os/rulesets/<id>" \
  --input tools/rulesets/develop.json \
  -f enforcement=evaluate
```

Then put it back to `active` the same day. Get the `<id>` from the summary the
apply script prints, or:

```bash
gh api repos/serenexus-os/serenexus-os/rulesets --jq '.[] | "\(.id) \(.name)"'
```

---

## Verifying

After applying:

1. `git push origin develop` directly → **rejected**
2. Open a PR with an unsigned commit → **DCO check fails**, merge blocked
3. Open a PR while CI is red → **merge blocked**
4. Open a PR from a branch behind `develop` → **"update branch" required**
5. `gh api repos/serenexus-os/serenexus-os --jq .default_branch` → `develop`

If any of those five behave differently than stated, the ruleset did not apply
the way this document claims and one of them is wrong. Fix whichever it is.
