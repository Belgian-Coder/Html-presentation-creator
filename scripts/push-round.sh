#!/usr/bin/env bash
# Pushes a finished round: fast-forwards main to the round's integration branch, pushes origin/main,
# then removes the round's clean worktrees and merged branches.
# Usage (from any folder): bash D:/Projects/Html-presentation-creator/scripts/push-round.sh wt/r312-int [wt/r312-a ...]
# Expected duration: under 30 s. Log: .work/push-round.log. Exit code 0 = pushed.
set -euo pipefail
ROOT="${PUSH_ROUND_ROOT:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
cd "$ROOT"
mkdir -p "$ROOT/.work"
LOG="$ROOT/.work/push-round.log"
exec > >(tee -a "$LOG") 2>&1
START=$(date +%s)
INT="${1:?give the integration branch, e.g. wt/r312-int}"; shift || true
echo "== $(date '+%F %T') push $INT"
[ "$(git rev-parse --abbrev-ref HEAD)" = main ] || { echo "the checkout is not on main"; exit 1; }
[ -z "$(git status --porcelain --untracked-files=no)" ] || { echo "the checkout has uncommitted changes; push stopped"; exit 1; }
git rev-parse --verify -q "$INT" >/dev/null || { echo "no branch $INT"; exit 1; }
git fetch -q origin
git merge-base --is-ancestor origin/main "$INT" || { echo "$INT does not contain origin/main; merge it first"; exit 1; }
git merge -q --ff-only "$INT"
git push -q origin main
git fetch -q origin
echo "origin/main: $(git log origin/main --oneline -1)"
for b in "$INT" "$@"; do
  w="$ROOT/.wt/${b#wt/}"
  if [ -d "$w" ]; then
    if [ -z "$(git -C "$w" status --porcelain)" ]; then git worktree remove --force "$w" 2>/dev/null || echo "folder stays (locked): $w"; else echo "worktree has changes, kept: $w"; fi
  fi
  git branch -q -d "$b" 2>/dev/null || echo "branch kept (not merged or missing): $b"
done
git worktree prune
ELAPSED=$(( $(date +%s) - START ))
[ "$ELAPSED" -le 60 ] || echo "WARNING: took $ELAPSED s (budget 30 s)"
echo "done in $ELAPSED s"
