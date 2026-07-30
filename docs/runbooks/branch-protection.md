# Branch Protection Setup

This runbook documents the recommended branch protection settings for the `main` branch.

> **Note**: These settings must be applied manually via the GitHub repository settings UI after the repository is created.

## Settings: `main` Branch

### Branch Protection Rules

Navigate to **Settings → Branches → Add branch protection rule**

| Setting | Value |
|---------|-------|
| Branch name pattern | `main` |
| Require a pull request before merging | ✅ |
| Require approvals | ✅ (1 approval) |
| Dismiss stale pull request approvals when new commits are pushed | ✅ |
| Require review from Code Owners | ✅ |
| Require status checks to pass before merging | ✅ |
| Required status checks | `ci` (the GitHub Actions workflow) |
| Require branches to be up to date before merging | ✅ |
| Require conversation resolution before merging | ✅ |
| Do not allow bypassing the above settings | ✅ |
| Restrict who can push to matching branches | ✅ |
| Allow force pushes | ❌ |
| Allow deletions | ❌ |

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
