#!/usr/bin/env python3
"""Copy Presentation.html from the repository root into ./deck.html for the translate-closing-slides eval.

Side-by-side Python 3.12+ replacement for place-files.sh.
"""

from __future__ import annotations

import argparse
import json
import shutil
import sys
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from pathlib import Path

EXIT_OK = 0
EXIT_ERROR = 1
EXIT_MISSING = 4
EXIT_INTERRUPTED = 130


@dataclass(frozen=True)
class CopyPlan:
    """Declarative plan for copying Presentation.html to deck.html."""

    source: Path
    dest: Path
    source_exists: bool
    dest_exists: bool
    source_size: int | None
    same_file: bool


def _stat_size(path: Path) -> int | None:
    """Return file size in bytes, or None if missing or unreadable."""
    try:
        info = path.stat()
    except OSError:
        return None
    return info.st_size


def build_plan(
    source: Path | None = None,
    dest: Path | None = None,
    *,
    script_path: Path | None = None,
    cwd: Path | None = None,
) -> CopyPlan:
    """Build a side-effect-free copy plan matching place-files.sh."""
    base_script = Path(__file__) if script_path is None else script_path
    resolved_source = (
        source.expanduser().resolve()
        if source is not None
        else (base_script.resolve().parents[5] / "Presentation.html").resolve()
    )
    resolved_dest = (dest.expanduser() if dest is not None else (cwd or Path.cwd()) / "deck.html").resolve()
    src_size = _stat_size(resolved_source)
    dst_size = _stat_size(resolved_dest)
    return CopyPlan(
        source=resolved_source,
        dest=resolved_dest,
        source_exists=src_size is not None and resolved_source.is_file(),
        dest_exists=dst_size is not None,
        source_size=src_size,
        same_file=resolved_source == resolved_dest,
    )


def apply_plan(
    plan: CopyPlan,
    *,
    dry_run: bool = False,
    copy_fn: Callable[[Path, Path], object] = shutil.copy2,
) -> dict[str, object]:
    """Execute a CopyPlan, performing zero writes under dry-run."""
    if not plan.source_exists:
        return {
            "status": "error",
            "exit_code": EXIT_MISSING,
            "dry_run": dry_run,
            "action": "missing_source",
            "source": str(plan.source),
            "dest": str(plan.dest),
            "error": f"source file not found: {plan.source}",
        }
    if plan.same_file:
        return {
            "status": "ok",
            "exit_code": EXIT_OK,
            "dry_run": dry_run,
            "action": "noop_same_file",
            "source": str(plan.source),
            "dest": str(plan.dest),
            "bytes": plan.source_size,
        }
    if dry_run:
        return {
            "status": "ok",
            "exit_code": EXIT_OK,
            "dry_run": True,
            "action": "would_copy",
            "source": str(plan.source),
            "dest": str(plan.dest),
            "bytes": plan.source_size,
            "overwrite": plan.dest_exists,
        }
    try:
        plan.dest.parent.mkdir(parents=True, exist_ok=True)
        copy_fn(plan.source, plan.dest)
    except OSError as exc:
        return {
            "status": "error",
            "exit_code": EXIT_ERROR,
            "dry_run": False,
            "action": "copy_failed",
            "source": str(plan.source),
            "dest": str(plan.dest),
            "error": str(exc),
        }
    return {
        "status": "ok",
        "exit_code": EXIT_OK,
        "dry_run": False,
        "action": "copied",
        "source": str(plan.source),
        "dest": str(plan.dest),
        "bytes": plan.source_size,
        "overwrite": plan.dest_exists,
    }


def build_parser() -> argparse.ArgumentParser:
    """Create the CLI argument parser."""
    parser = argparse.ArgumentParser(
        description="Copy Presentation.html from the repository root to ./deck.html (translate-closing-slides eval)."
    )
    parser.add_argument("--source", type=Path, default=None, help="Override source Presentation.html path.")
    parser.add_argument("--dest", type=Path, default=None, help="Override destination path (default: ./deck.html).")
    parser.add_argument("--dry-run", action="store_true", help="Show the planned copy without writing files.")
    parser.add_argument("--json", action="store_true", dest="as_json", help="Emit a single JSON document to stdout.")
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    """CLI entry point."""
    args = build_parser().parse_args(argv)
    try:
        plan = build_plan(source=args.source, dest=args.dest)
        payload = apply_plan(plan, dry_run=args.dry_run)
    except KeyboardInterrupt:
        if args.as_json:
            print(json.dumps({"status": "error", "exit_code": EXIT_INTERRUPTED, "error": "interrupted"}))
        else:
            print("interrupted", file=sys.stderr)
        return EXIT_INTERRUPTED

    code = int(payload["exit_code"])  # type: ignore[arg-type]
    if args.as_json:
        print(json.dumps(payload))
    elif code != EXIT_OK:
        print(str(payload["error"]), file=sys.stderr)
    elif payload["action"] == "would_copy":
        print(f"DRY RUN: would copy {plan.source} -> {plan.dest}")
    elif payload["action"] == "noop_same_file":
        print(f"no-op: source and destination are identical ({plan.dest})")
    else:
        print(f"copied {plan.source} -> {plan.dest}")
    return code


if __name__ == "__main__":
    raise SystemExit(main())
