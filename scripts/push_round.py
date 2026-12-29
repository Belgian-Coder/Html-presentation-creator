#!/usr/bin/env python3
"""Push a finished round branch to origin/main and clean up its worktrees and branches.

Side-by-side Python 3.12+ replacement for scripts/push-round.sh.
Usage (from any folder):
  C:\\Users\\marcp\\.local\\bin\\python3.12.exe -B scripts/push_round.py wt/r312-int [wt/r312-a ...]
Expected duration: under 30 s. Log: .work/push-round.log (not written under --dry-run).
Exit codes: 0 pushed/planned, 1 runtime error, 2 invalid args/precondition, 3 state conflict,
4 missing git tool, 124 timeout, 130 interrupted.
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import time
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path

EXIT_OK = 0
EXIT_ERROR = 1
EXIT_USAGE = 2
EXIT_CONFLICT = 3
EXIT_MISSING_TOOL = 4
EXIT_TIMEOUT = 124
EXIT_INTERRUPTED = 130

BUDGET_SECONDS = 30
WARNING_SECONDS = 60
DEFAULT_GIT_TIMEOUT = 120


@dataclass(frozen=True)
class GitResult:
    """Captured result of one git command."""

    returncode: int
    stdout: str = ""
    stderr: str = ""


GitRunner = Callable[[list[str], Path, int], GitResult]


@dataclass(frozen=True)
class WorktreeTarget:
    """A round branch and its expected worktree path under .wt/."""

    branch: str
    path: Path


@dataclass(frozen=True)
class PushPlan:
    """Declarative plan produced before running git mutations or writing logs."""

    root: Path
    log_path: Path
    integration_branch: str
    branches: tuple[str, ...]
    worktrees: tuple[WorktreeTarget, ...]
    actions: tuple[str, ...]


@dataclass(frozen=True)
class PushResult:
    """Outcome of executing or dry-running a PushPlan."""

    exit_code: int
    dry_run: bool
    origin_main: str | None
    messages: tuple[str, ...]
    warnings: tuple[str, ...]
    removed_worktrees: tuple[str, ...]
    kept_worktrees: tuple[str, ...]
    deleted_branches: tuple[str, ...]
    kept_branches: tuple[str, ...]
    elapsed_seconds: float
    log_written: bool
    error: str | None = None


def default_root(env: Mapping[str, str] | None = None, script_path: Path | None = None) -> Path:
    """Resolve the repository root from PUSH_ROUND_ROOT or the script location."""
    environ = os.environ if env is None else env
    override = environ.get("PUSH_ROUND_ROOT", "").strip()
    if override:
        return Path(override).expanduser().resolve()
    base = Path(__file__) if script_path is None else script_path
    return base.resolve().parent.parent


def _validate_branch_name(name: str) -> str:
    """Reject empty, option-like, or path-escaping branch names."""
    cleaned = name.strip()
    if not cleaned:
        raise ValueError("branch name must not be empty")
    if cleaned.startswith("-"):
        raise ValueError(f"invalid branch name starting with '-': {cleaned}")
    if any(ch.isspace() for ch in cleaned) or "\x00" in cleaned:
        raise ValueError(f"invalid whitespace or control character in branch name: {cleaned!r}")
    if "\\" in cleaned or cleaned.startswith("/") or cleaned.endswith("/"):
        raise ValueError(f"invalid branch name: {cleaned}")
    parts = cleaned.split("/")
    if any(part in {"", ".", ".."} for part in parts):
        raise ValueError(f"invalid branch path component in: {cleaned}")
    return cleaned


def _worktree_path_for(root: Path, branch: str) -> Path:
    """Compute and verify the expected .wt/<name> path for a round branch."""
    wt_root = (root / ".wt").resolve()
    suffix = branch.removeprefix("wt/")
    if not suffix or ":" in suffix:
        raise ValueError(f"invalid worktree branch suffix for: {branch}")
    candidate = (wt_root / suffix).resolve()
    if candidate == wt_root or not candidate.is_relative_to(wt_root):
        raise ValueError(f"worktree path escapes .wt directory: {branch}")
    return candidate


def build_plan(root: Path, integration_branch: str, extra_branches: Sequence[str] = ()) -> PushPlan:
    """Build a side-effect-free push and cleanup plan."""
    resolved_root = root.expanduser().resolve()
    validated_int = _validate_branch_name(integration_branch)
    ordered_branches: list[str] = [validated_int]
    seen = {validated_int}
    for raw in extra_branches:
        validated = _validate_branch_name(raw)
        if validated not in seen:
            ordered_branches.append(validated)
            seen.add(validated)

    targets = tuple(WorktreeTarget(branch=b, path=_worktree_path_for(resolved_root, b)) for b in ordered_branches)
    actions = [
        "check HEAD is main",
        "check working tree has no tracked uncommitted changes",
        f"verify local branch refs/heads/{validated_int}",
        "git fetch -q origin",
        f"check origin/main is ancestor of {validated_int}",
        f"git merge -q --ff-only {validated_int}",
        "git push -q origin main",
        "git fetch -q origin",
        "git log origin/main --oneline -1",
    ]
    for target in targets:
        actions.append(f"remove clean worktree if present: {target.path}")
        actions.append(f"git branch -q -d {target.branch}")
    actions.append("git worktree prune")

    return PushPlan(
        root=resolved_root,
        log_path=resolved_root / ".work" / "push-round.log",
        integration_branch=validated_int,
        branches=tuple(ordered_branches),
        worktrees=targets,
        actions=tuple(actions),
    )


def run_git(args: list[str], cwd: Path, timeout: int = DEFAULT_GIT_TIMEOUT) -> GitResult:
    """Execute git cleanly with UTF-8 decoding and no console popup on Windows."""
    flags = subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0
    proc = subprocess.run(
        ["git", *args],
        cwd=cwd,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=timeout,
        creationflags=flags,
        check=False,
    )
    return GitResult(returncode=proc.returncode, stdout=proc.stdout, stderr=proc.stderr)


def _append_log(log_path: Path, lines: Sequence[str]) -> str | None:
    """Append lines with LF endings to the push log; return a warning on OSError."""
    if not lines:
        return None
    try:
        log_path.parent.mkdir(parents=True, exist_ok=True)
        with log_path.open("a", encoding="utf-8", newline="\n") as handle:
            for line in lines:
                handle.write(f"{line}\n")
    except OSError as exc:
        return f"could not write log {log_path}: {exc}"
    return None


def _detail_suffix(result: GitResult) -> str:
    """Return a concise stderr/stdout excerpt for git failures."""
    text = (result.stderr or result.stdout).strip()
    return f" ({text})" if text else ""


def _finish(
    *,
    plan: PushPlan,
    exit_code: int,
    dry_run: bool,
    messages: list[str],
    warnings: list[str],
    removed_worktrees: list[str],
    kept_worktrees: list[str],
    deleted_branches: list[str],
    kept_branches: list[str],
    origin_main: str | None,
    started_at: float,
    clock: Callable[[], float],
    error: str | None = None,
) -> PushResult:
    """Build the PushResult and persist log lines only outside dry-run."""
    elapsed = max(0.0, clock() - started_at)
    log_written = False
    if not dry_run:
        log_lines = [*messages, *warnings]
        log_warn = _append_log(plan.log_path, log_lines)
        if log_warn:
            warnings.append(log_warn)
        else:
            log_written = bool(log_lines)
    return PushResult(
        exit_code=exit_code,
        dry_run=dry_run,
        origin_main=origin_main,
        messages=tuple(messages),
        warnings=tuple(warnings),
        removed_worktrees=tuple(removed_worktrees),
        kept_worktrees=tuple(kept_worktrees),
        deleted_branches=tuple(deleted_branches),
        kept_branches=tuple(kept_branches),
        elapsed_seconds=elapsed,
        log_written=log_written,
        error=error,
    )


def apply_plan(  # noqa: C901 (already above 15 on 2026-12-29; make it no worse)
    plan: PushPlan,
    runner: GitRunner = run_git,
    *,
    dry_run: bool = False,
    timeout: int = DEFAULT_GIT_TIMEOUT,
    clock: Callable[[], float] = time.monotonic,
    now_fn: Callable[[], datetime] = datetime.now,
    is_dir_fn: Callable[[Path], bool] = Path.is_dir,
) -> PushResult:
    """Execute a PushPlan via runner, or return the planned steps untouched on dry-run."""
    started_at = clock()
    messages: list[str] = []
    warnings: list[str] = []
    removed_worktrees: list[str] = []
    kept_worktrees: list[str] = []
    deleted_branches: list[str] = []
    kept_branches: list[str] = []
    origin_main: str | None = None

    if dry_run:
        messages.append(f"DRY RUN: would push {plan.integration_branch} from {plan.root}")
        for action in plan.actions:
            messages.append(f"  - {action}")
        return _finish(
            plan=plan,
            exit_code=EXIT_OK,
            dry_run=True,
            messages=messages,
            warnings=warnings,
            removed_worktrees=removed_worktrees,
            kept_worktrees=kept_worktrees,
            deleted_branches=deleted_branches,
            kept_branches=kept_branches,
            origin_main=None,
            started_at=started_at,
            clock=clock,
        )

    stamp = now_fn().strftime("%Y-%m-%d %H:%M:%S")
    messages.append(f"== {stamp} push {plan.integration_branch}")

    def fail(code: int, message: str) -> PushResult:
        messages.append(message)
        return _finish(
            plan=plan,
            exit_code=code,
            dry_run=False,
            messages=messages,
            warnings=warnings,
            removed_worktrees=removed_worktrees,
            kept_worktrees=kept_worktrees,
            deleted_branches=deleted_branches,
            kept_branches=kept_branches,
            origin_main=origin_main,
            started_at=started_at,
            clock=clock,
            error=message,
        )

    def call(args: list[str]) -> GitResult:
        return runner(args, plan.root, timeout)

    try:
        head = call(["rev-parse", "--abbrev-ref", "HEAD"])
        if head.returncode != 0:
            return fail(EXIT_ERROR, f"failed to read current branch{_detail_suffix(head)}")
        if head.stdout.strip() != "main":
            return fail(EXIT_USAGE, "the checkout is not on main")

        status = call(["--no-optional-locks", "status", "--porcelain", "--untracked-files=no"])
        if status.returncode != 0:
            return fail(EXIT_ERROR, f"failed to check git status{_detail_suffix(status)}")
        if status.stdout.strip():
            return fail(EXIT_CONFLICT, "the checkout has uncommitted changes; push stopped")

        verify = call(["rev-parse", "--verify", "--quiet", f"refs/heads/{plan.integration_branch}"])
        if verify.returncode != 0:
            return fail(EXIT_USAGE, f"no branch {plan.integration_branch}")

        fetch_before = call(["fetch", "-q", "origin"])
        if fetch_before.returncode != 0:
            return fail(EXIT_ERROR, f"git fetch origin failed{_detail_suffix(fetch_before)}")

        ancestor = call(["merge-base", "--is-ancestor", "origin/main", plan.integration_branch])
        if ancestor.returncode != 0:
            return fail(EXIT_CONFLICT, f"{plan.integration_branch} does not contain origin/main; merge it first")

        merge = call(["merge", "-q", "--ff-only", plan.integration_branch])
        if merge.returncode != 0:
            return fail(EXIT_CONFLICT, f"fast-forward merge of {plan.integration_branch} failed{_detail_suffix(merge)}")

        push = call(["push", "-q", "origin", "main"])
        if push.returncode != 0:
            return fail(EXIT_ERROR, f"git push origin main failed{_detail_suffix(push)}")

        fetch_after = call(["fetch", "-q", "origin"])
        if fetch_after.returncode != 0:
            return fail(EXIT_ERROR, f"post-push git fetch origin failed{_detail_suffix(fetch_after)}")

        log_res = call(["log", "origin/main", "--oneline", "-1"])
        if log_res.returncode == 0:
            origin_main = log_res.stdout.strip()
            messages.append(f"origin/main: {origin_main}")
        else:
            warnings.append(f"could not read origin/main log{_detail_suffix(log_res)}")

        for target in plan.worktrees:
            if is_dir_fn(target.path):
                wt_status = call(["--no-optional-locks", "-C", str(target.path), "status", "--porcelain"])
                if wt_status.returncode != 0:
                    msg = f"worktree status failed, kept: {target.path}"
                    warnings.append(msg)
                    kept_worktrees.append(str(target.path))
                elif not wt_status.stdout.strip():
                    remove = call(["worktree", "remove", "--force", str(target.path)])
                    if remove.returncode == 0:
                        removed_worktrees.append(str(target.path))
                    else:
                        warnings.append(f"folder stays (locked): {target.path}")
                        kept_worktrees.append(str(target.path))
                else:
                    warnings.append(f"worktree has changes, kept: {target.path}")
                    kept_worktrees.append(str(target.path))

            del_branch = call(["branch", "-q", "-d", target.branch])
            if del_branch.returncode == 0:
                deleted_branches.append(target.branch)
            else:
                warnings.append(f"branch kept (not merged or missing): {target.branch}")
                kept_branches.append(target.branch)

        prune = call(["worktree", "prune"])
        if prune.returncode != 0:
            warnings.append(f"git worktree prune failed{_detail_suffix(prune)}")

        elapsed_int = int(max(0.0, clock() - started_at))
        if elapsed_int > WARNING_SECONDS:
            warnings.append(f"WARNING: took {elapsed_int} s (budget {BUDGET_SECONDS} s)")
        messages.append(f"done in {elapsed_int} s")

        return _finish(
            plan=plan,
            exit_code=EXIT_OK,
            dry_run=False,
            messages=messages,
            warnings=warnings,
            removed_worktrees=removed_worktrees,
            kept_worktrees=kept_worktrees,
            deleted_branches=deleted_branches,
            kept_branches=kept_branches,
            origin_main=origin_main,
            started_at=started_at,
            clock=clock,
        )
    except FileNotFoundError:
        return fail(EXIT_MISSING_TOOL, "git executable not found on PATH")
    except subprocess.TimeoutExpired:
        return fail(EXIT_TIMEOUT, f"git command timed out after {timeout} s")


def result_to_dict(plan: PushPlan, result: PushResult) -> dict[str, object]:
    """Serialize plan and result into a JSON-compatible dictionary."""
    return {
        "status": "ok" if result.exit_code == EXIT_OK else "error",
        "exit_code": result.exit_code,
        "dry_run": result.dry_run,
        "root": str(plan.root),
        "log_path": str(plan.log_path) if result.log_written else None,
        "integration_branch": plan.integration_branch,
        "branches": list(plan.branches),
        "worktrees": [str(target.path) for target in plan.worktrees],
        "actions": list(plan.actions),
        "origin_main": result.origin_main,
        "messages": list(result.messages),
        "warnings": list(result.warnings),
        "removed_worktrees": list(result.removed_worktrees),
        "kept_worktrees": list(result.kept_worktrees),
        "deleted_branches": list(result.deleted_branches),
        "kept_branches": list(result.kept_branches),
        "elapsed_seconds": round(result.elapsed_seconds, 3),
        "error": result.error,
    }


def build_parser() -> argparse.ArgumentParser:
    """Create the CLI argument parser."""
    parser = argparse.ArgumentParser(
        description=(
            "Fast-forward main to an integration branch, push origin/main, "
            "and remove clean round worktrees and merged branches."
        )
    )
    parser.add_argument("integration_branch", help="Integration branch to push, e.g. wt/r312-int.")
    parser.add_argument("extra_branches", nargs="*", help="Additional round branches to clean up.")
    parser.add_argument("--root", type=Path, default=None, help="Repository root (overrides PUSH_ROUND_ROOT).")
    parser.add_argument("--timeout", type=int, default=DEFAULT_GIT_TIMEOUT, help="Per-git-command timeout in seconds.")
    parser.add_argument("--dry-run", action="store_true", help="Print planned actions without writing or running git.")
    parser.add_argument("--json", action="store_true", dest="as_json", help="Emit a single JSON document to stdout.")
    return parser


def _emit_error(message: str, *, as_json: bool, exit_code: int) -> int:
    """Print an error message as JSON or plain stderr text."""
    if as_json:
        print(json.dumps({"status": "error", "exit_code": exit_code, "error": message}))
    else:
        print(message, file=sys.stderr)
    return exit_code


def main(argv: Sequence[str] | None = None, *, runner: GitRunner = run_git) -> int:
    """CLI entry point."""
    parser = build_parser()
    args = parser.parse_args(argv)
    if args.timeout <= 0:
        return _emit_error("--timeout must be a positive integer", as_json=args.as_json, exit_code=EXIT_USAGE)

    root = args.root.expanduser().resolve() if args.root is not None else default_root()
    if not root.is_dir():
        return _emit_error(f"repository root does not exist: {root}", as_json=args.as_json, exit_code=EXIT_USAGE)

    try:
        plan = build_plan(root, args.integration_branch, args.extra_branches)
    except ValueError as exc:
        return _emit_error(str(exc), as_json=args.as_json, exit_code=EXIT_USAGE)

    try:
        result = apply_plan(plan, runner=runner, dry_run=args.dry_run, timeout=args.timeout)
    except KeyboardInterrupt:
        return _emit_error("interrupted", as_json=args.as_json, exit_code=EXIT_INTERRUPTED)

    if args.as_json:
        print(json.dumps(result_to_dict(plan, result)))
    else:
        for line in result.messages:
            print(line)
        for line in result.warnings:
            print(line, file=sys.stderr)
    return result.exit_code


if __name__ == "__main__":
    raise SystemExit(main())
