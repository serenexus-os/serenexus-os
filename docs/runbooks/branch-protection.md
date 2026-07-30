# Branch Protection Setup

This runbook documents the recommended branch protection settings for the `main` branch.

> **Note**: These settings must be applied manually via the GitHub repository settings UI after the repository is created.

## Settings: `main` Branch

### Repository Ruleset

Navigate to **Settings → Rules → Rulesets → New branch ruleset**

#### General Settings
- **Ruleset Name**: `Protect main`
- **Enforcement status**: `Active`
- **Bypass list**: Leave empty (Do not allow bypassing)

#### Target branches
- Click **Add target** → **Include default branch** (which targets `main`)

#### Branch rules
Check the following rules and configure their sub-settings:

- [x] **Restrict deletions**
- [x] **Block force pushes**
- [x] **Require a pull request before merging**
  - Required approvals: `1`
  - [x] Dismiss stale pull request approvals when new commits are pushed
  - [x] Require review from Code Owners
  - [x] Require conversation resolution before merging
- [x] **Require status checks to pass**
  - [x] Require branches to be up to date before merging
  - Click **Add status check** and enter:
    - `ci` (the GitHub Actions workflow)
    - `DCO` (if the app is installed)

### Required Status Checks

The following checks must pass before a PR can be merged:

1. **CI / Lint, Typecheck, Test, Build** — the main CI workflow

### DCO Check

Install the [DCO GitHub App](https://github.com/apps/dco) on the repository to enforce DCO sign-off on all PRs.

## Verification

After applying these settings:

1. Try pushing directly to `main` — should be rejected
2. Create a PR without the required checks passing — should block merge
3. Create a PR with an unsigned commit — DCO check should fail
