#!/usr/bin/env bash
#
# Apply the branch rulesets in tools/rulesets/ to GitHub.
#
# Branch protection configured by clicking in the settings UI is drift-prone:
# there is no record of what was set, when it changed, or why. These rulesets
# live in the repo, so the configuration is reviewable in a PR like any other
# change, and re-applying is one command.
#
# Requires: gh (https://cli.github.com), jq, and a token with admin rights on
# the repo. `gh auth login` as the repo owner is enough.
#
# Usage:
#   ./tools/apply-rulesets.sh              # apply, then set default branch
#   DRY_RUN=1 ./tools/apply-rulesets.sh    # show what would change, touch nothing
#   SET_DEFAULT=0 ./tools/apply-rulesets.sh # skip the default-branch change
#
set -euo pipefail

REPO="${REPO:-serenexus-os/serenexus-os}"
DEFAULT_BRANCH="${DEFAULT_BRANCH:-develop}"
DRY_RUN="${DRY_RUN:-0}"
SET_DEFAULT="${SET_DEFAULT:-1}"

RULESET_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/rulesets" && pwd)"

for bin in gh jq; do
  command -v "$bin" >/dev/null 2>&1 || { echo "error: '$bin' not found on PATH" >&2; exit 1; }
done

gh auth status >/dev/null 2>&1 || { echo "error: run 'gh auth login' first" >&2; exit 1; }

echo "repo:           $REPO"
echo "ruleset dir:    $RULESET_DIR"
[ "$DRY_RUN" = "1" ] && echo "mode:           DRY RUN (no changes)"
echo

apply_ruleset() {
  local file="$1"
  local name existing_id
  name="$(jq -r '.name' "$file")"

  existing_id="$(gh api "repos/$REPO/rulesets" --jq ".[] | select(.name==\"$name\") | .id" 2>/dev/null || true)"

  if [ "$DRY_RUN" = "1" ]; then
    if [ -n "$existing_id" ]; then
      echo "would UPDATE  '$name' (id $existing_id)  <- $(basename "$file")"
    else
      echo "would CREATE  '$name'  <- $(basename "$file")"
    fi
    return
  fi

  if [ -n "$existing_id" ]; then
    echo "updating  '$name' (id $existing_id)"
    gh api --method PUT "repos/$REPO/rulesets/$existing_id" --input "$file" >/dev/null
  else
    echo "creating  '$name'"
    gh api --method POST "repos/$REPO/rulesets" --input "$file" >/dev/null
  fi
}

shopt -s nullglob
files=("$RULESET_DIR"/*.json)
[ ${#files[@]} -gt 0 ] || { echo "error: no ruleset JSON files found in $RULESET_DIR" >&2; exit 1; }

for f in "${files[@]}"; do
  apply_ruleset "$f"
done

if [ "$SET_DEFAULT" = "1" ]; then
  current="$(gh api "repos/$REPO" --jq '.default_branch')"
  if [ "$current" != "$DEFAULT_BRANCH" ]; then
    if [ "$DRY_RUN" = "1" ]; then
      echo "would SET default branch: $current -> $DEFAULT_BRANCH"
    else
      echo "setting default branch: $current -> $DEFAULT_BRANCH"
      gh api --method PATCH "repos/$REPO" -f "default_branch=$DEFAULT_BRANCH" >/dev/null
    fi
  else
    echo "default branch already '$DEFAULT_BRANCH'"
  fi
fi

echo
echo "current rulesets on $REPO:"
gh api "repos/$REPO/rulesets" --jq '.[] | "  \(.id)  \(.enforcement)  \(.name)"'
