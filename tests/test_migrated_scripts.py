"""Offline unit tests for migrated Python 3.12+ scripts and repo configuration."""

from __future__ import annotations

import contextlib
import importlib.util
import io
import json
import py_compile
import subprocess
import sys
import tempfile
import unittest
import xml.etree.ElementTree as ET
from datetime import datetime
from pathlib import Path
from types import ModuleType
from unittest import mock

ROOT = Path(__file__).resolve().parent.parent
PYTHON_EXE = sys.executable

PUSH_ROUND_PATH = ROOT / "scripts" / "push_round.py"
MAKE_VOICES_PATH = ROOT / "tools" / "speech" / "make_voices.py"
EVAL_CASES = (
    "deck-settings-and-order",
    "new-short-deck",
    "team-slide-with-clicks",
    "translate-closing-slides",
)
PLACE_FILES_PATHS = {
    case: ROOT / ".claude" / "skills" / "animated-presentation" / "evals" / case / "place_files.py"
    for case in EVAL_CASES
}
ALL_NEW_FILES = (
    PUSH_ROUND_PATH,
    MAKE_VOICES_PATH,
    *PLACE_FILES_PATHS.values(),
    Path(__file__).resolve(),
)


def _load_module(name: str, path: Path) -> ModuleType:
    """Import a script file dynamically with sys.modules registered before exec_module."""
    spec = importlib.util.spec_from_file_location(name, path)
    if spec is None or spec.loader is None:
        raise RuntimeError(f"cannot load module spec for {path}")
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    return module


push_round = _load_module("migrated_push_round", PUSH_ROUND_PATH)
make_voices = _load_module("migrated_make_voices", MAKE_VOICES_PATH)
place_files_mods = {
    case: _load_module(f"migrated_place_files_{idx}", path)
    for idx, (case, path) in enumerate(PLACE_FILES_PATHS.items())
}


class FakeGitRunner:
    """Programmable fake git runner recording every invocation."""

    def __init__(self, responses: dict[tuple[str, ...], object] | None = None) -> None:
        self.responses = dict(responses or {})
        self.calls: list[tuple[list[str], Path]] = []

    def __call__(self, args: list[str], cwd: Path, timeout: int = 120) -> object:
        self.calls.append((list(args), cwd))
        key = tuple(args)
        if key in self.responses:
            value = self.responses[key]
            if isinstance(value, BaseException):
                raise value
            return value
        return push_round.GitResult(0, "", "")


def _happy_git_responses(wt_paths: dict[str, Path] | None = None) -> dict[tuple[str, ...], object]:
    """Return baseline git responses for a clean fast-forward round push."""
    responses: dict[tuple[str, ...], object] = {
        ("rev-parse", "--abbrev-ref", "HEAD"): push_round.GitResult(0, "main\n"),
        ("--no-optional-locks", "status", "--porcelain", "--untracked-files=no"): push_round.GitResult(0, ""),
        ("rev-parse", "--verify", "--quiet", "refs/heads/wt/r312-int"): push_round.GitResult(0, "abc123\n"),
        ("fetch", "-q", "origin"): push_round.GitResult(0, ""),
        ("merge-base", "--is-ancestor", "origin/main", "wt/r312-int"): push_round.GitResult(0, ""),
        ("merge", "-q", "--ff-only", "wt/r312-int"): push_round.GitResult(0, ""),
        ("push", "-q", "origin", "main"): push_round.GitResult(0, ""),
        ("log", "origin/main", "--oneline", "-1"): push_round.GitResult(0, "deadbeef Merge round 312\n"),
        ("worktree", "prune"): push_round.GitResult(0, ""),
    }
    for wt_path in (wt_paths or {}).values():
        responses[("--no-optional-locks", "-C", str(wt_path), "status", "--porcelain")] = push_round.GitResult(0, "")
        responses[("worktree", "remove", "--force", str(wt_path))] = push_round.GitResult(0, "")
    return responses


class FakeTtsRunner:
    """Fake TTS backend recording synthesize calls without touching Windows speech APIs."""

    def __init__(self, voices: list[object], *, error: BaseException | None = None) -> None:
        self._voices = voices
        self._error = error
        self.list_calls = 0
        self.synth_calls: list[object] = []

    def list_voices(self) -> list[object]:
        self.list_calls += 1
        return list(self._voices)

    def synthesize(self, item: object) -> None:
        self.synth_calls.append(item)
        if self._error is not None:
            raise self._error
        item.out_path.write_bytes(b"RIFFfakewav")


class FileEncodingAndCompileTests(unittest.TestCase):
    """Verify UTF-8 without BOM, LF endings, trailing newline, and clean syntax compilation."""

    def test_new_files_are_utf8_no_bom_lf(self) -> None:
        checked = (*ALL_NEW_FILES, ROOT / "ruff.toml")
        for path in checked:
            with self.subTest(path=str(path)):
                raw = path.read_bytes()
                self.assertFalse(raw.startswith(b"\xef\xbb\xbf"), f"BOM found in {path}")
                self.assertNotIn(b"\r", raw, f"CR found in {path}")
                self.assertTrue(raw.endswith(b"\n"), f"missing trailing LF in {path}")
                raw.decode("utf-8")

    def test_scripts_compile_to_temp_cfile_without_pycache(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            for idx, path in enumerate(ALL_NEW_FILES):
                with self.subTest(path=str(path)):
                    cfile = Path(tmp) / f"mod_{idx}.pyc"
                    py_compile.compile(str(path), cfile=str(cfile), doraise=True)
                    self.assertTrue(cfile.is_file())


class CliHelpTests(unittest.TestCase):
    """Verify --help works cleanly from a different working directory for all 6 scripts."""

    def test_all_scripts_help_from_other_cwd(self) -> None:
        scripts = (PUSH_ROUND_PATH, MAKE_VOICES_PATH, *PLACE_FILES_PATHS.values())
        with tempfile.TemporaryDirectory() as tmp:
            for script in scripts:
                with self.subTest(script=str(script)):
                    proc = subprocess.run(
                        [PYTHON_EXE, "-B", str(script), "--help"],
                        cwd=tmp,
                        capture_output=True,
                        text=True,
                        encoding="utf-8",
                        timeout=30,
                        check=False,
                    )
                    self.assertEqual(proc.returncode, 0, msg=proc.stderr)
                    self.assertIn("usage:", proc.stdout.lower())


class PushRoundTests(unittest.TestCase):
    """Unit tests for scripts/push_round.py."""

    def test_default_root_env_override_and_fallback(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            resolved = push_round.default_root(env={"PUSH_ROUND_ROOT": tmp})
            self.assertEqual(resolved, Path(tmp).resolve())
        self.assertEqual(push_round.default_root(env={}), ROOT.resolve())

    def test_build_plan_deduplicates_and_validates_branches(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            plan = push_round.build_plan(root, "wt/r312-int", ["wt/r312-a", "wt/r312-int", "topic/x"])
            self.assertEqual(plan.branches, ("wt/r312-int", "wt/r312-a", "topic/x"))
            self.assertEqual(
                [t.path for t in plan.worktrees],
                [root / ".wt" / "r312-int", root / ".wt" / "r312-a", root / ".wt" / "topic" / "x"],
            )
            bad_names = ("", "   ", "-D", "wt/a b", "wt/../escape", "/abs", "wt/", "wt\\win", "wt/C:evil")
            for bad in bad_names:
                with self.subTest(branch=bad), self.assertRaises(ValueError):
                    push_round.build_plan(root, bad)

    def test_dry_run_makes_zero_git_calls_and_writes_nothing(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            plan = push_round.build_plan(root, "wt/r312-int", ["wt/r312-a"])
            runner = FakeGitRunner()
            result = push_round.apply_plan(plan, runner=runner, dry_run=True)
            self.assertEqual(result.exit_code, 0)
            self.assertTrue(result.dry_run)
            self.assertFalse(result.log_written)
            self.assertEqual(runner.calls, [])
            self.assertFalse((root / ".work").exists())

    def test_cli_dry_run_json_from_other_cwd_writes_nothing(self) -> None:
        with tempfile.TemporaryDirectory() as root_tmp, tempfile.TemporaryDirectory() as cwd_tmp:
            buf = io.StringIO()
            with contextlib.redirect_stdout(buf):
                code = push_round.main(
                    ["--root", root_tmp, "--dry-run", "--json", "wt/r312-int", "wt/r312-a"],
                    runner=FakeGitRunner(),
                )
            self.assertEqual(code, 0)
            data = json.loads(buf.getvalue())
            self.assertEqual(data["status"], "ok")
            self.assertTrue(data["dry_run"])
            self.assertIsNone(data["log_path"])
            self.assertEqual(list(Path(root_tmp).iterdir()), [])
            self.assertEqual(list(Path(cwd_tmp).iterdir()), [])

    def test_happy_path_runs_expected_sequence_and_writes_lf_log(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            wt_int = root / ".wt" / "r312-int"
            wt_a = root / ".wt" / "r312-a"
            wt_int.mkdir(parents=True)
            wt_a.mkdir(parents=True)
            runner = FakeGitRunner(_happy_git_responses({"wt/r312-int": wt_int, "wt/r312-a": wt_a}))
            plan = push_round.build_plan(root, "wt/r312-int", ["wt/r312-a"])
            ticks = iter([10.0, 12.5, 13.0])
            result = push_round.apply_plan(
                plan,
                runner=runner,
                clock=lambda: next(ticks),
                now_fn=lambda: datetime(2026, 12, 27, 15, 30, 0),  # noqa: DTZ001 (push_round stamps local time: this is its fixed answer)
            )
            self.assertEqual(result.exit_code, 0)
            self.assertEqual(result.origin_main, "deadbeef Merge round 312")
            self.assertEqual(result.removed_worktrees, (str(wt_int), str(wt_a)))
            self.assertEqual(result.deleted_branches, ("wt/r312-int", "wt/r312-a"))
            self.assertEqual(result.warnings, ())
            self.assertTrue(result.log_written)
            commands = [args for args, _ in runner.calls]
            self.assertLess(
                commands.index(["merge-base", "--is-ancestor", "origin/main", "wt/r312-int"]),
                commands.index(["merge", "-q", "--ff-only", "wt/r312-int"]),
            )
            self.assertLess(
                commands.index(["merge", "-q", "--ff-only", "wt/r312-int"]),
                commands.index(["push", "-q", "origin", "main"]),
            )
            self.assertEqual(commands[-1], ["worktree", "prune"])
            raw_log = plan.log_path.read_bytes()
            self.assertNotIn(b"\r", raw_log)
            text_log = raw_log.decode("utf-8")
            self.assertIn("== 2026-12-27 15:30:00 push wt/r312-int", text_log)
            self.assertIn("origin/main: deadbeef Merge round 312", text_log)

    def test_precondition_and_conflict_refusals(self) -> None:
        cases = [
            (
                "not_on_main",
                {("rev-parse", "--abbrev-ref", "HEAD"): push_round.GitResult(0, "feature\n")},
                push_round.EXIT_USAGE,
                "not on main",
            ),
            (
                "dirty_checkout",
                {
                    ("--no-optional-locks", "status", "--porcelain", "--untracked-files=no"): push_round.GitResult(
                        0, " M README.md\n"
                    )
                },
                push_round.EXIT_CONFLICT,
                "uncommitted changes",
            ),
            (
                "missing_branch",
                {("rev-parse", "--verify", "--quiet", "refs/heads/wt/r312-int"): push_round.GitResult(1, "")},
                push_round.EXIT_USAGE,
                "no branch wt/r312-int",
            ),
            (
                "fetch_failed",
                {("fetch", "-q", "origin"): push_round.GitResult(128, "", "network down")},
                push_round.EXIT_ERROR,
                "git fetch origin failed",
            ),
            (
                "not_descendant_of_origin_main",
                {
                    ("merge-base", "--is-ancestor", "origin/main", "wt/r312-int"): push_round.GitResult(1, ""),
                },
                push_round.EXIT_CONFLICT,
                "does not contain origin/main",
            ),
            (
                "ff_only_failed",
                {("merge", "-q", "--ff-only", "wt/r312-int"): push_round.GitResult(128, "", "Not possible to ff")},
                push_round.EXIT_CONFLICT,
                "fast-forward merge",
            ),
            (
                "push_failed",
                {("push", "-q", "origin", "main"): push_round.GitResult(1, "", "rejected")},
                push_round.EXIT_ERROR,
                "git push origin main failed",
            ),
            (
                "git_missing",
                {("rev-parse", "--abbrev-ref", "HEAD"): FileNotFoundError("git")},
                push_round.EXIT_MISSING_TOOL,
                "git executable not found",
            ),
            (
                "git_timeout",
                {("fetch", "-q", "origin"): subprocess.TimeoutExpired(["git"], 120)},
                push_round.EXIT_TIMEOUT,
                "timed out",
            ),
        ]
        for label, override, expected_code, expected_text in cases:
            with self.subTest(case=label), tempfile.TemporaryDirectory() as tmp:
                root = Path(tmp).resolve()
                responses = _happy_git_responses()
                responses.update(override)
                runner = FakeGitRunner(responses)
                plan = push_round.build_plan(root, "wt/r312-int")
                result = push_round.apply_plan(plan, runner=runner)
                self.assertEqual(result.exit_code, expected_code)
                self.assertIn(expected_text, result.error or "")
                called = [args for args, _ in runner.calls]
                if label != "push_failed":
                    self.assertNotIn(["push", "-q", "origin", "main"], called)
                self.assertNotIn(["worktree", "prune"], called)

    def test_cleanup_keeps_dirty_unreadable_locked_worktrees_and_warns_on_slow_run(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            wt_dirty = root / ".wt" / "dirty"
            wt_err = root / ".wt" / "err"
            wt_locked = root / ".wt" / "locked"
            for folder in (wt_dirty, wt_err, wt_locked):
                folder.mkdir(parents=True)
            responses = _happy_git_responses()
            responses.update(
                {
                    ("--no-optional-locks", "-C", str(wt_dirty), "status", "--porcelain"): push_round.GitResult(
                        0, "?? note.txt\n"
                    ),
                    ("--no-optional-locks", "-C", str(wt_err), "status", "--porcelain"): push_round.GitResult(
                        128, "", "not a git repo"
                    ),
                    ("--no-optional-locks", "-C", str(wt_locked), "status", "--porcelain"): push_round.GitResult(0, ""),
                    ("worktree", "remove", "--force", str(wt_locked)): push_round.GitResult(1, "", "locked"),
                    ("branch", "-q", "-d", "wt/err"): push_round.GitResult(1, "", "not fully merged"),
                }
            )
            runner = FakeGitRunner(responses)
            plan = push_round.build_plan(root, "wt/r312-int", ["wt/dirty", "wt/err", "wt/locked"])
            ticks = iter([0.0, 65.0, 65.0])
            result = push_round.apply_plan(plan, runner=runner, clock=lambda: next(ticks))
            self.assertEqual(result.exit_code, 0)
            self.assertEqual(result.removed_worktrees, ())
            self.assertEqual(result.kept_worktrees, (str(wt_dirty), str(wt_err), str(wt_locked)))
            self.assertIn("wt/err", result.kept_branches)
            self.assertTrue(any("worktree has changes" in w for w in result.warnings))
            self.assertTrue(any("worktree status failed" in w for w in result.warnings))
            self.assertTrue(any("folder stays (locked)" in w for w in result.warnings))
            self.assertTrue(any("branch kept" in w for w in result.warnings))
            self.assertTrue(any("WARNING: took 65 s" in w for w in result.warnings))
            called = [args for args, _ in runner.calls]
            self.assertNotIn(["worktree", "remove", "--force", str(wt_dirty)], called)
            self.assertNotIn(["worktree", "remove", "--force", str(wt_err)], called)

    def test_cli_validation_errors(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            buf = io.StringIO()
            with contextlib.redirect_stdout(buf):
                code = push_round.main(["--root", tmp, "--json", "--", "-bad"], runner=FakeGitRunner())
            self.assertEqual(code, push_round.EXIT_USAGE)
            self.assertEqual(json.loads(buf.getvalue())["exit_code"], push_round.EXIT_USAGE)

            buf_escape = io.StringIO()
            with contextlib.redirect_stdout(buf_escape):
                code_escape = push_round.main(["--root", tmp, "--json", "wt/../escape"], runner=FakeGitRunner())
            self.assertEqual(code_escape, push_round.EXIT_USAGE)
            self.assertEqual(json.loads(buf_escape.getvalue())["exit_code"], push_round.EXIT_USAGE)

            buf2 = io.StringIO()
            with contextlib.redirect_stdout(buf2):
                code2 = push_round.main(
                    ["--root", str(Path(tmp) / "missing"), "--json", "wt/r1"],
                    runner=FakeGitRunner(),
                )
            self.assertEqual(code2, push_round.EXIT_USAGE)

            buf3 = io.StringIO()
            with contextlib.redirect_stdout(buf3):
                code3 = push_round.main(["--root", tmp, "--timeout", "0", "--json", "wt/r1"], runner=FakeGitRunner())
            self.assertEqual(code3, push_round.EXIT_USAGE)


class MakeVoicesTests(unittest.TestCase):
    """Unit tests for tools/speech/make_voices.py."""

    def test_parse_langs_variants_and_validation(self) -> None:
        self.assertEqual(make_voices.parse_langs(None), ["en", "nl", "fr"])
        self.assertEqual(make_voices.parse_langs(["en, nl", "FR", "en"]), ["en", "nl", "fr"])
        for bad in (["../secret"], ["en;rm"], [" , "], ["en/us"]):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                make_voices.parse_langs(bad)

    def test_ssml_escapes_xml_preserves_utf8_and_inserts_breaks(self) -> None:
        text = "Bonjour à tous & <équipe> \"test\" 'ok'\r\n  \r\nÉconomies: 30%."
        ssml = make_voices.build_ssml(text, "fr-FR", pause_ms=2500)
        self.assertIn("&amp;", ssml)
        self.assertIn("&lt;équipe&gt;", ssml)
        self.assertIn("&quot;test&quot;", ssml)
        self.assertIn("&apos;ok&apos;", ssml)
        self.assertIn("<break time='2500ms'/>", ssml)
        root = ET.fromstring(ssml)
        self.assertEqual(root.attrib["{http://www.w3.org/XML/1998/namespace}lang"], "fr-FR")
        with self.assertRaises(ValueError):
            make_voices.build_ssml("hi", "en-US", pause_ms=-1)

    def test_real_talk_files_produce_valid_xml_ssml(self) -> None:
        talks_dir = ROOT / "tools" / "speech" / "talks"
        talks = make_voices.load_talks(talks_dir, ["en", "nl", "fr"])
        for lang, text in talks.items():
            ssml = make_voices.build_ssml(text, f"{lang}-{lang.upper()}")
            root = ET.fromstring(ssml)
            self.assertEqual(len(list(root)), 2)

    def test_output_filename_and_voice_matching(self) -> None:
        self.assertEqual(
            make_voices.output_filename("en", "en-US", "Microsoft David Desktop"),
            "en-en-US-DavidDesktop.wav",
        )
        self.assertEqual(make_voices.voice_slug("Microsoft / \\ *"), "Voice")
        self.assertEqual(make_voices.voice_slug(": / \\ *"), "Voice")
        voices = [
            make_voices.Voice("en-US", "Microsoft David", "Male"),
            make_voices.Voice("ENG-GB", "Other", "Male"),
            make_voices.Voice("nl-NL", "Microsoft Frank", "Male"),
            make_voices.Voice("EN-gb", "Microsoft Hazel", "Female"),
        ]
        self.assertEqual([v.display_name for v in make_voices.match_voices(voices, "en")], ["Microsoft David", "Microsoft Hazel"])
        self.assertEqual(make_voices.match_voices(voices, "fr"), [])

    def test_dry_run_and_apply_with_fake_runner(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp).resolve()
            talks_dir = base / "talks"
            out_dir = base / "out"
            talks_dir.mkdir()
            (talks_dir / "en.txt").write_text("Hello one.\n\nHello two.", encoding="utf-8")
            (talks_dir / "fr.txt").write_text("Bonjour à tous.", encoding="utf-8")
            voices = [
                make_voices.Voice("en-US", "Microsoft David", "Male"),
                make_voices.Voice("en-GB", "Microsoft Hazel", "Female"),
            ]
            talks = make_voices.load_talks(talks_dir, ["en", "fr"])
            plan = make_voices.build_plan(out_dir, talks_dir, ["en", "fr"], talks, voices)
            self.assertEqual(len(plan.items), 2)
            self.assertEqual(plan.missing_langs, ("fr",))

            dry_runner = FakeTtsRunner(voices)
            dry_result = make_voices.apply_plan(plan, dry_runner, dry_run=True)
            self.assertEqual(dry_result.exit_code, 0)
            self.assertTrue(dry_result.dry_run)
            self.assertEqual(dry_runner.synth_calls, [])
            self.assertFalse(out_dir.exists())
            self.assertEqual(dry_result.missing_langs, ("fr",))

            live_runner = FakeTtsRunner(voices)
            live_result = make_voices.apply_plan(plan, live_runner, dry_run=False)
            self.assertEqual(live_result.exit_code, 0)
            self.assertEqual(len(live_runner.synth_calls), 2)
            expected_files = [out_dir / "en-en-US-David.wav", out_dir / "en-en-GB-Hazel.wav"]
            for path in expected_files:
                self.assertTrue(path.is_file())
            self.assertEqual(live_result.records[0].gender, "Male")
            self.assertEqual(live_result.records[0].locale, "en-US")
            self.assertTrue(any("no Windows voice installed" in m for m in live_result.messages))

    def test_error_exit_codes_and_cli_json(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp).resolve()
            talks_dir = base / "talks"
            out_dir = base / "out"
            talks_dir.mkdir()
            (talks_dir / "en.txt").write_text("Hi.", encoding="utf-8")
            voice = make_voices.Voice("en-US", "Microsoft Zira", "Female")
            talks = make_voices.load_talks(talks_dir, ["en"])
            plan = make_voices.build_plan(out_dir, talks_dir, ["en"], talks, [voice])

            for exc, expected in (
                (FileNotFoundError("powershell.exe"), make_voices.EXIT_MISSING_TOOL),
                (subprocess.TimeoutExpired(["powershell.exe"], 120), make_voices.EXIT_TIMEOUT),
                (RuntimeError("bridge error"), make_voices.EXIT_ERROR),
            ):
                with self.subTest(exc=type(exc).__name__):
                    res = make_voices.apply_plan(plan, FakeTtsRunner([voice], error=exc))
                    self.assertEqual(res.exit_code, expected)

            buf = io.StringIO()
            with contextlib.redirect_stdout(buf):
                code = make_voices.main(
                    ["--out", str(out_dir / "dry"), "--talks-dir", str(talks_dir), "--langs", "en", "--dry-run", "--json"],
                    runner=FakeTtsRunner([voice]),
                )
            self.assertEqual(code, 0)
            payload = json.loads(buf.getvalue())
            self.assertEqual(payload["status"], "ok")
            self.assertTrue(payload["dry_run"])
            self.assertEqual(len(payload["generated"]), 1)
            self.assertFalse((out_dir / "dry").exists())

            buf_missing = io.StringIO()
            with contextlib.redirect_stdout(buf_missing):
                code_missing = make_voices.main(
                    ["--out", str(out_dir), "--talks-dir", str(talks_dir), "--langs", "de", "--json"],
                    runner=FakeTtsRunner([voice]),
                )
            self.assertEqual(code_missing, make_voices.EXIT_MISSING_TOOL)

    def test_powershell_runner_parses_single_dict_and_cleans_temp_on_failure(self) -> None:
        runner = make_voices.PowerShellTtsRunner(timeout=15)
        with mock.patch.object(
            make_voices,
            "_invoke_ps_bridge",
            return_value={"language": "en-US", "display_name": "Microsoft David", "gender": "Male"},
        ):
            voices = runner.list_voices()
        self.assertEqual(voices, [make_voices.Voice("en-US", "Microsoft David", "Male")])

        with tempfile.TemporaryDirectory() as tmp:
            out_dir = Path(tmp)
            item = make_voices.SynthItem(
                lang="en",
                voice=voices[0],
                talk_path=out_dir / "en.txt",
                out_path=out_dir / "out.wav",
                ssml="<speak/>",
            )
            with mock.patch.object(make_voices, "_invoke_ps_bridge", side_effect=RuntimeError("boom")), \
                    self.assertRaises(RuntimeError):
                runner.synthesize(item)
            self.assertEqual(list(out_dir.iterdir()), [])


class PlaceFilesTests(unittest.TestCase):
    """Unit tests covering all 4 eval place_files.py scripts."""

    def test_all_four_resolve_repo_root_and_copy_safely(self) -> None:
        for case, mod in place_files_mods.items():
            with self.subTest(case=case), tempfile.TemporaryDirectory() as tmp:
                base = Path(tmp).resolve()
                default_plan = mod.build_plan(cwd=base)
                self.assertEqual(default_plan.source, (ROOT / "Presentation.html").resolve())
                self.assertEqual(default_plan.dest, (base / "deck.html").resolve())

                src = base / "fixture.html"
                src.write_text("<html>ok</html>\n", encoding="utf-8", newline="\n")
                nested_dest = base / "sub" / "deck.html"
                plan = mod.build_plan(source=src, dest=nested_dest)

                copied_calls: list[tuple[Path, Path]] = []
                dry_payload = mod.apply_plan(
                    plan, dry_run=True, copy_fn=lambda a, b, calls=copied_calls: calls.append((a, b))
                )
                self.assertEqual(dry_payload["exit_code"], 0)
                self.assertEqual(dry_payload["action"], "would_copy")
                self.assertEqual(copied_calls, [])
                self.assertFalse(nested_dest.parent.exists())

                copy_payload = mod.apply_plan(plan, dry_run=False)
                self.assertEqual(copy_payload["exit_code"], 0)
                self.assertEqual(copy_payload["action"], "copied")
                self.assertEqual(nested_dest.read_text(encoding="utf-8"), "<html>ok</html>\n")

                overwrite_plan = mod.build_plan(source=src, dest=nested_dest)
                overwrite_payload = mod.apply_plan(overwrite_plan, dry_run=False)
                self.assertTrue(overwrite_payload["overwrite"])

                same_plan = mod.build_plan(source=src, dest=src)
                same_payload = mod.apply_plan(same_plan, dry_run=False)
                self.assertEqual(same_payload["exit_code"], 0)
                self.assertEqual(same_payload["action"], "noop_same_file")

                missing_plan = mod.build_plan(source=base / "missing.html", dest=nested_dest)
                missing_payload = mod.apply_plan(missing_plan, dry_run=False)
                self.assertEqual(missing_payload["exit_code"], 4)
                self.assertEqual(missing_payload["action"], "missing_source")

                def _fail_copy(_a: Path, _b: Path) -> None:
                    raise OSError("disk full")

                err_payload = mod.apply_plan(plan, dry_run=False, copy_fn=_fail_copy)
                self.assertEqual(err_payload["exit_code"], 1)
                self.assertEqual(err_payload["action"], "copy_failed")

                cli_dest = base / "cli" / "deck.html"
                buf_dry = io.StringIO()
                with contextlib.redirect_stdout(buf_dry):
                    code_dry = mod.main(["--source", str(src), "--dest", str(cli_dest), "--dry-run", "--json"])
                self.assertEqual(code_dry, 0)
                self.assertEqual(json.loads(buf_dry.getvalue())["action"], "would_copy")
                self.assertFalse(cli_dest.parent.exists())

                buf_live = io.StringIO()
                with contextlib.redirect_stdout(buf_live):
                    code_live = mod.main(["--source", str(src), "--dest", str(cli_dest), "--json"])
                self.assertEqual(code_live, 0)
                self.assertEqual(json.loads(buf_live.getvalue())["action"], "copied")
                self.assertTrue(cli_dest.is_file())


if __name__ == "__main__":
    unittest.main()
