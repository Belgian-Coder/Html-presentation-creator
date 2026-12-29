"""Run the formatter, build and analyzer checks of a project side by side and print a short answer.

Each project copies this file into its scripts folder, with a checks.json beside it:

    {"base": "origin/main", "checks": [
      {"name": "layout", "run": ["dotnet", "csharpier", "check", "."], "fix": ["dotnet", "csharpier", "format", "."]},
      {"name": "build", "run": ["dotnet", "build", "--nologo", "-v", "q", "-tl:off"], "after": "layout"}
    ]}

check.py            run all checks; green prints one line, red one line per finding
                    Every finding in a file you changed is printed, also a warning. A warning on a line you changed is red.
check.py --fix      let the formatters repair the layout first (never on a commit that is tested or released)
check.py --only X   run one check
check.py --accept   write the present number of silenced findings as the most that is allowed
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
import time
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import NamedTuple

MOST_LINES = 20
MOST_TEXT = 160
FIRST_PLACES = 3
SAME_RULE = 4  # from this many places on, one rule becomes one line

COLOURS = re.compile(r"\x1b\[[0-9;]*m")
FINDINGS = (
    # C#: path(12,5): error CS0168: text [project]
    re.compile(
        r"^\s*(?P<file>[^\s(][^(]*)\((?P<line>\d+)(?:,\d+)*\): (?P<level>error|warning) (?P<rule>\w+): (?P<text>.*?)(?: \[[^\]]+\])?$"
    ),
    # Ruff: path:12:5: F401 text. Biome: x path:12:5: lint/style/useConst: text. markdownlint: path:12:5 error MD001/name text
    re.compile(
        r"^\s*(?:[^\w\s./]\s+)?(?P<file>(?:[A-Za-z]:)?[^:\s][^:]*):(?P<line>\d+)(?::\d+)?:? (?:(?P<level>error|warning) )?(?P<rule>[A-Za-z]+\d+|unformatted|[\w-]+(?:/[\w-]+)+)\S*:? (?P<text>.*)$"
    ),
    # CSharpier: Error ./path - Was not formatted.
    re.compile(r"^(?P<level>Error) (?P<file>\S.*?) - (?P<text>Was not formatted)\.$"),
    # A build error without a place: CSC : error CS2001: text
    re.compile(r"^\s*(?P<file>[\w.]+) ?: (?P<level>error|warning) (?P<rule>\w+): (?P<text>.*?)(?: \[[^\]]+\])?$"),
)
SILENCED = re.compile(
    r"#pragma warning disable|\[(?:assembly: ?)?SuppressMessage|# ?noqa|# ?type: ?ignore|biome-ignore|eslint-disable|@ts-(?:ignore|expect-error)|@Suppress\(|SuppressMessageAttribute\(|markdownlint-disable"
)
CODE = {".cs", ".razor", ".py", ".js", ".cjs", ".mjs", ".ts", ".tsx", ".jsx", ".css", ".ps1", ".psm1", ".kt", ".kts"}


class Finding(NamedTuple):
    file: str
    line: int
    rule: str
    text: str
    level: str


def relative(path: str, root: Path) -> str:
    """The path as it stands in the project, with forward slashes."""
    try:
        return Path(path).resolve().relative_to(root).as_posix() if Path(path).is_absolute() else Path(path).as_posix()
    except ValueError:
        return Path(path).as_posix()


def findings(output: str, root: Path) -> list[Finding]:
    """Each finding once, errors first, then in the order of file and line."""
    seen: set[Finding] = set()
    for raw in COLOURS.sub("", output).splitlines():
        hit = next((m for pattern in FINDINGS if (m := pattern.match(raw))), None)
        if hit:
            part = hit.groupdict()
            seen.add(
                Finding(
                    relative(part["file"].strip(), root),
                    int(part.get("line") or 0),
                    part.get("rule") or "layout",
                    part["text"].strip()[:MOST_TEXT],
                    (part.get("level") or "error").lower(),
                )
            )
    return sorted(seen, key=lambda f: (f.level != "error", f.file, f.line, f.rule, f.text))


def changed(root: Path, base: str | None) -> dict[str, set[int]]:
    """The lines that this work changed, per file: since it left the base branch, and what is not committed yet."""
    start = "HEAD"
    if base:
        code, common = run(["git", "merge-base", "HEAD", base], root)
        if code:
            raise SystemExit(f"RED base: git does not know {base}: {common.strip()[:MOST_TEXT]}")
        start = common.strip()
    diff = ["git", "-c", "core.quotePath=false", "diff", "-U0", "--no-color", "--no-ext-diff", "--relative"]
    code, text = run([*diff, "--src-prefix=a/", "--dst-prefix=b/", start], root)
    if code:
        raise SystemExit(f"RED changed files: {text.strip()[:MOST_TEXT]}")
    lines: dict[str, set[int]] = defaultdict(set)
    name = ""
    for row in text.splitlines():
        if row.startswith("+++ "):
            name = row[6:].rstrip("\t") if row.startswith("+++ b/") else ""
        elif name and (part := re.match(r"@@ -\S+ \+(\d+)(?:,(\d+))? @@", row)):
            first = int(part[1])
            lines[name].update(range(first, first + int(part[2] or 1)))
    for new in filter(None, run(["git", "ls-files", "-z", "--others", "--exclude-standard"], root)[1].split("\0")):
        lines[new] = set(range(len((root / new).read_bytes().splitlines()) + 1))
    return lines


def here(found: list[Finding]) -> list[str]:
    """All findings in the changed files: one line per file and rule, with each line number."""
    places: dict[tuple[str, str], list[Finding]] = defaultdict(list)
    for one in found:
        places[one.file, one.rule].append(one)
    return [
        f"{file}:{','.join(str(n) for n in sorted({f.line for f in same}))} {rule} {same[0].text}"
        for (file, rule), same in places.items()
    ]


def short(found: list[Finding]) -> list[str]:
    """One line per finding, and one line for a rule that stands in many places."""
    per_rule = defaultdict(list)
    for one in found:
        per_rule[one.rule].append(one)
    lines = []
    for one in found:
        same = per_rule[one.rule]
        if len(same) < SAME_RULE:
            lines.append(f"{one.file}:{one.line} {one.rule} {one.text}")
        elif one is same[0]:
            places = ", ".join(f"{f.file}:{f.line}" for f in same[:FIRST_PLACES])
            lines.append(f"{one.rule} x{len(same)} {one.text} | {places}, ...")
    return lines


def run(command: list[str], root: Path) -> tuple[int, str]:
    """The exit code and all output. A program that is not there is red, never passed over."""
    hidden = subprocess.CREATE_NO_WINDOW if sys.platform == "win32" else 0
    if command[0] == "python":  # this one: a computer may have no "python" on its PATH
        command = [sys.executable, *command[1:]]
    try:
        done = subprocess.run(
            command, cwd=root, stdin=subprocess.DEVNULL, capture_output=True, creationflags=hidden, check=False
        )
    except OSError as error:
        return 127, f"{command[0]} cannot start: {error}"
    return done.returncode, (done.stdout + done.stderr).decode("utf-8", "replace")


def silenced(root: Path) -> dict[str, int]:
    """How many findings are silenced in the code, per file that Git knows."""
    code, listed = run(["git", "ls-files", "-z"], root)
    if code:
        raise SystemExit(f"RED silenced: git ls-files failed: {listed.strip()[:MOST_TEXT]}")
    count: Counter[str] = Counter()
    for name in filter(None, listed.split("\0")):
        path = root / name
        if path.suffix in CODE and path.is_file() and path.resolve() != Path(__file__).resolve():
            count[name] = len(SILENCED.findall(path.read_text("utf-8", "replace")))
    return {name: number for name, number in sorted(count.items()) if number}


def more_silenced(root: Path, kept: Path) -> list[str]:
    """One line with the files that silence more findings than was accepted."""
    allowed = json.loads(kept.read_text("utf-8")) if kept.is_file() else {}
    more = [
        f"{name} {number} (was {allowed.get(name, 0)})"
        for name, number in silenced(root).items()
        if number > allowed.get(name, 0)
    ]
    if not more:
        return []
    rest = f", and {len(more) - FIRST_PLACES} more files" if len(more) > FIRST_PLACES else ""
    return [f"silenced: repair the finding instead of silencing it: {', '.join(more[:FIRST_PLACES])}{rest}"]


def in_order(checks: list[dict], root: Path) -> dict[str, tuple[int, str]]:
    """Run checks side by side. One with 'after' waits, and is left out when that one is red."""
    done: dict[str, tuple[int, str]] = {}
    names = {c["name"] for c in checks}
    left = list(checks)
    with ThreadPoolExecutor() as pool:
        while left:
            ready = [c for c in left if c.get("after") not in names or c["after"] in done]
            if not ready:
                raise SystemExit("RED checks.json: checks wait for each other")
            blocked = [c for c in ready if done.get(c.get("after"), (0, ""))[0]]
            for check in blocked:
                done[check["name"]] = (1, f"not run: {check['after']} is red")
            going = [c for c in ready if c not in blocked]
            for check, result in zip(going, pool.map(lambda c: run(c["run"], root), going), strict=True):
                done[check["name"]] = result
            left = [c for c in left if c not in ready]
    return done


def report(
    results: dict[str, tuple[int, str]],
    extra: list[str],
    root: Path,
    log: Path,
    seconds: float,
    mine: dict[str, set[int]] | None = None,
) -> int:
    """Print the short answer, and keep all output in the log. 'mine' holds the changed lines per file."""
    mine = mine or {}
    log.parent.mkdir(parents=True, exist_ok=True)
    log.write_text("\n".join(f"== {n} exit {c}\n{o}" for n, (c, o) in results.items()), "utf-8")
    now, later, elsewhere, failed = [], [], [], []
    red = [name for name, (code, _) in results.items() if code]
    for name, (code, output) in results.items():
        found = findings(output, root)
        wrong = [f for f in found if code and f.level == "error"]
        soft = [f for f in found if f not in wrong]
        if code and not wrong:
            tail = [t.strip()[:MOST_TEXT] for t in COLOURS.sub("", output).splitlines() if t.strip()][-3:]
            failed += [f"{name}: exit {code}", *tail]
        touched = [f for f in soft if f.line in mine.get(f.file, ())]
        if touched and not code:
            red.append(name)
        now += [f for f in wrong if f.file in mine] + touched
        elsewhere += [f for f in wrong if f.file not in mine]
        later += [f for f in soft if f.file in mine and f not in touched]
    # What stands in the changed files is never cut off.
    print("\n".join([*extra, *here(now), *failed]), end="\n" if extra or now or failed else "")
    others = short(elsewhere)
    print("".join(f"{line}\n" for line in others[:MOST_LINES]), end="")
    if len(others) > MOST_LINES:
        print(f"and {len(others) - MOST_LINES} more")
    if later:
        print("\n".join(["Older, in files you changed. Repair what you understand now:", *here(later)]))
    if extra:
        red.append("silenced")
    if red:
        print(f"RED {', '.join(red)}. All output: {relative(str(log), root)}")
        return 1
    print(f"OK {', '.join([*results, 'silenced'])}, {seconds:.0f} s")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--root", type=Path, default=Path.cwd(), help="folder of the project (default: here)")
    parser.add_argument("--config", type=Path, default=Path(__file__).with_name("checks.json"))
    parser.add_argument("--log", type=Path, help="file for all output (default: .checks/last.log in the project)")
    parser.add_argument("--only", help="name of the one check to run")
    parser.add_argument("--fix", action="store_true", help="run the repair of each check first")
    parser.add_argument("--accept", action="store_true", help="accept the present number of silenced findings")
    parser.add_argument("--dry-run", action="store_true", help="only show what would run or be written")
    args = parser.parse_args()
    root = args.root.resolve()
    kept = args.config.with_name("checks-silenced.json")
    if args.accept:
        text = json.dumps(silenced(root), indent=2) + "\n"
        print(text if args.dry_run else f"OK {kept.name} written")
        if not args.dry_run:
            kept.write_text(text, "utf-8", newline="\n")
        return 0
    config = json.loads(args.config.read_text("utf-8"))
    checks = config["checks"]
    if args.only:
        checks = [c for c in checks if c["name"] == args.only]
    if not checks:
        print("RED no check to run")
        return 1
    if args.dry_run:
        for check in checks:
            print(f"{check['name']}: {' '.join(check.get('fix', []) if args.fix else check['run'])}")
        return 0
    start = time.monotonic()
    if args.fix:
        for check in checks:
            if "fix" in check and (result := run(check["fix"], root))[0]:
                return report({f"{check['name']} fix": result}, [], root, args.log or root / ".checks/last.log", 0)
    results = in_order(checks, root)
    extra = [] if args.only else more_silenced(root, kept)
    mine = changed(root, config.get("base"))
    return report(results, extra, root, args.log or root / ".checks/last.log", time.monotonic() - start, mine)


if __name__ == "__main__":
    sys.exit(main())
