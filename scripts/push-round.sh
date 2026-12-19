#!/usr/bin/env bash
# Pushes a finished round: fast-forwards improve-loop to the integration branch, pushes it to improve-loop and main,
# keeps the owner's uncommitted AGENTS.md section, then removes the round's clean worktrees and merged branches.
# Usage (from any folder): bash D:/Projects/Html-presentation-creator/scripts/push-round.sh wt/r312-int [wt/r312-a ...]
# Expected duration: under 30 s. Log: .work/push-round.log. Exit code 0 = pushed.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
LOG="$ROOT/.work/push-round.log"
mkdir -p "$ROOT/.work/r158"
exec > >(tee -a "$LOG") 2>&1
START=$(date +%s)
INT="${1:?give the integration branch, e.g. wt/r312-int}"; shift || true
PATCH="$ROOT/.work/r158/AGENTS.owner.patch"
echo "== $(date '+%F %T') push $INT"
[ "$(git rev-parse --abbrev-ref HEAD)" = improve-loop ] || { echo "not on improve-loop"; exit 1; }
git rev-parse --verify -q "$INT" >/dev/null || { echo "no branch $INT"; exit 1; }
if [ -n "$(git diff AGENTS.md)" ]; then git diff AGENTS.md > "$PATCH"; fi
git checkout -- AGENTS.md
status=0
{ git merge -q --ff-only "$INT" && git fetch -q origin && git merge-base --is-ancestor origin/main HEAD \
  && git push -q origin improve-loop improve-loop:main && git branch -f main HEAD; } || status=$?
if [ -s "$PATCH" ]; then git apply --3way "$PATCH" && git reset -q AGENTS.md || { echo "OWNER PATCH DID NOT APPLY: see $PATCH"; status=2; }; fi
grep -q "Windows and macOS source workflow" AGENTS.md || { echo "OWNER SECTION MISSING in AGENTS.md"; status=2; }
[ "$status" -eq 0 ] || { echo "push failed (exit $status)"; exit "$status"; }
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
echo "done in $(( $(date +%s) - START )) s"
