#!/usr/bin/env bash
# Run only from a trusted checkout of main. Never push main, force, or merge.
set -euo pipefail

mode=${1:?mode required}
case "$mode" in
  source-watch)
    [[ $# -eq 1 ]] || exit 2
    path=pipeline/watch/state.json
    base=$(git rev-parse HEAD)
    [[ "$base" =~ ^[a-f0-9]{40}$ ]] || exit 2
    branch="automation/source-watch/$base"
    title="CH-watch: reviewed source watcher state"
    ;;
  content-audit)
    [[ $# -eq 2 && "${2:-}" =~ ^[1-9][0-9]*$ ]] || exit 2
    path=CHANGELOG.md
    branch="automation/content-audit/$2"
    title="CH-audit: record content PR #$2"
    ;;
  *) exit 2 ;;
esac
[[ -z "$(git diff --cached --name-only)" ]] || { echo "Unexpected staged changes"; exit 1; }
git add -- "$path"
if git diff --cached --quiet -- "$path"; then
  echo "No state change"
  exit 0
fi
[[ "$(git diff --cached --name-only)" == "$path" ]] || { echo "Unexpected scope"; exit 1; }
git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git commit -m "$title"
revision=$(git rev-parse HEAD)
remote=$(git ls-remote --heads origin "refs/heads/$branch")
if [[ -n "$remote" ]]; then
  git fetch --no-tags origin "refs/heads/$branch"
  # A previous attempt may have pushed the branch but failed to open the PR.
  # Reuse only the exact proposed tree with the same predecessor. Otherwise
  # stop for a human to reconcile; never overwrite another branch's work.
  [[ "$(git rev-parse FETCH_HEAD^{tree})" == "$(git rev-parse HEAD^{tree})" &&
     "$(git rev-parse FETCH_HEAD^)" == "$(git rev-parse HEAD^)" ]] ||
    { echo "Existing automation branch differs; review required"; exit 1; }
  revision=$(git rev-parse FETCH_HEAD)
else
  git push origin "$revision:refs/heads/$branch"
fi
existing=$(gh pr list --state all --base main --head "$branch" --json number,state,headRefOid,isCrossRepository --limit 100)
if [[ "$(jq 'length' <<< "$existing")" == 0 ]]; then
  gh pr create --base main --head "$branch" --title "$title" \
    --body "Automated proposal only. Review exact scope and pass all protected checks before merging. No automatic publication."
else
  [[ "$(jq 'length' <<< "$existing")" == 1 &&
     "$(jq -r '.[0].state' <<< "$existing")" == OPEN &&
     "$(jq -r '.[0].headRefOid' <<< "$existing")" == "$revision" &&
     "$(jq -r '.[0].isCrossRepository' <<< "$existing")" == false ]] ||
    { echo "Existing PR needs manual reconciliation"; exit 1; }
  echo "Exact reviewed proposal already open"
fi
