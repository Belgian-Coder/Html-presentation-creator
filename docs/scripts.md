# Scripts and where they ran

Every script must work on Windows, macOS and Linux. The app is not used on Linux now, so Linux runs are not required.
A shell or Windows-only script needs a Python twin: `tests/test_scripts_portable.py` fails the quick test otherwise.

Last checked 29 December 2026. "Full check" = `python test.py --full` through `eng/build.py validate`.

| Script | PC-MARC | MacBook-Pro | Other runs and limits |
|---|---|---|---|
| `test.py`, `build.py`, `eng/full_check.py`, `eng/build.py` | full check green | full check green | quick test green on Linux (WSL) |
| `scripts/check.py`, `scripts/lint.py`, `tools/find_unused.py`, `tools/lint_*.py` | full check green | full check green | quick test green on Linux (WSL) |
| `deck.py`, `browser.mjs`, `render_check.mjs`, `cue_parity.mjs` (in the skill) | full check green | full check green | |
| `theme_check.mjs` (in the skill), `tools/slide_text_sizes.mjs` | not run | not run | green on the Windows VM |
| `tools/docs_shots.mjs` | not run | not run | `--list` only, on the Windows VM |
| `scripts/push_round.py`, `evals/*/place_files.py` | unit tests in the full check | unit tests in the full check | `--dry-run` green on the Windows VM |
| `tools/speech/make_voices.py` | needs Windows voices | cannot run: needs Windows voices | `--dry-run` green on the Windows VM |
| `scripts/measure_camera_sync.mjs` | not run | not run | ran on the Windows VM and measured sound 340 ms before picture (limit 100) |
| `tools/png_palette.mjs`, `tools/build_ai_runtime.mjs`, `tools/speech/real_speech.mjs`, `scripts/check_shorts_take.mjs`, `eng/request-release.py` | not run | not run | not run: they need input files, downloads or a release |

Old shell versions (`push-round.sh`, `place-files.sh`, `make_voices.ps1`) stay until one release went through the Python ones.
The eval cases still name `place-files.sh` as their `scaffold_script`: whether `claude plugin eval` can start a Python file is not checked.
`scripts/quick_check.cmd` stays while the factory's Windows quick test command names it.
