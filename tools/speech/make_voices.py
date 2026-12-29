#!/usr/bin/env python3
"""Speak each test talk (talks/<lang>.txt) with every installed Windows OneCore voice into a WAV file.

Side-by-side Python 3.12+ replacement for tools/speech/make_voices.ps1.
Uses Windows PowerShell 5.1 (powershell.exe, not pwsh) as the WinRT SpeechSynthesizer bridge.
A blank line in a talk inserts a 2.5 s break (captions start a new line after it).
Writes <lang>-<locale>-<Voice>.wav (read by tools/speech/real_speech.mjs).
"""

from __future__ import annotations

import argparse
import base64
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path
from typing import Protocol
from xml.sax.saxutils import escape as xml_escape

EXIT_OK = 0
EXIT_ERROR = 1
EXIT_USAGE = 2
EXIT_MISSING_TOOL = 4
EXIT_TIMEOUT = 124
EXIT_INTERRUPTED = 130

DEFAULT_LANGS = ("en", "nl", "fr")
DEFAULT_PAUSE_MS = 2500
DEFAULT_TIMEOUT = 120
LANG_PATTERN = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
INVALID_FILENAME_CHARS = re.compile(r'[<>:"/\\|?*\x00-\x1f]')

_PS_BRIDGE_SCRIPT = "\n".join(
    [
        "$ErrorActionPreference = 'Stop'",
        "$utf8 = [Text.UTF8Encoding]::new($false)",
        "$reader = [IO.StreamReader]::new([Console]::OpenStandardInput(), $utf8)",
        "$payload = $reader.ReadToEnd() | ConvertFrom-Json",
        "Add-Type -AssemblyName System.Runtime.WindowsRuntime",
        "$null = [Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media, ContentType = WindowsRuntime]",
        "$null = [Windows.Storage.Streams.DataReader, Windows.Storage.Streams, ContentType = WindowsRuntime]",
        "$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {",
        "  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and",
        "  $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'",
        "} | Select-Object -First 1",
        "function Wait-Async($op, [Type]$type) {",
        "  $t = $asTask.MakeGenericMethod($type).Invoke($null, @($op))",
        "  $t.Wait(-1) | Out-Null",
        "  $t.Result",
        "}",
        "$out = [Console]::OpenStandardOutput()",
        "function Write-Json($obj) {",
        "  $b = $utf8.GetBytes((ConvertTo-Json -InputObject $obj -Compress -Depth 4))",
        "  $out.Write($b, 0, $b.Length)",
        "  $out.Flush()",
        "}",
        "if ($payload.action -eq 'list_voices') {",
        "  $list = @([Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices | ForEach-Object {",
        "    [ordered]@{ language = [string]$_.Language; display_name = [string]$_.DisplayName; gender = [string]$_.Gender }",
        "  })",
        "  Write-Json $list",
        "} elseif ($payload.action -eq 'synthesize') {",
        "  $synth = New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer",
        "  $v = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices | Where-Object {",
        "    $_.Language -eq $payload.locale -and $_.DisplayName -eq $payload.display_name",
        "  } | Select-Object -First 1",
        "  if (-not $v) { throw \"Voice not found: $($payload.locale) / $($payload.display_name)\" }",
        "  $synth.Voice = $v",
        "  $stream = Wait-Async ($synth.SynthesizeSsmlToStreamAsync([string]$payload.ssml)) "
        "([Windows.Media.SpeechSynthesis.SpeechSynthesisStream])",
        "  $dr = New-Object Windows.Storage.Streams.DataReader($stream.GetInputStreamAt(0))",
        "  $size = [uint32]$stream.Size",
        "  Wait-Async ($dr.LoadAsync($size)) ([uint32]) | Out-Null",
        "  $bytes = New-Object byte[] $size",
        "  $dr.ReadBytes($bytes)",
        "  [IO.File]::WriteAllBytes([string]$payload.temp_path, $bytes)",
        "  Write-Json ([ordered]@{ bytes = [int]$size })",
        "} else {",
        "  throw \"Unknown action: $($payload.action)\"",
        "}",
    ]
)


@dataclass(frozen=True)
class Voice:
    """Metadata describing one installed Windows OneCore voice."""

    language: str
    display_name: str
    gender: str = ""


@dataclass(frozen=True)
class SynthItem:
    """One planned speech synthesis output file."""

    lang: str
    voice: Voice
    talk_path: Path
    out_path: Path
    ssml: str


@dataclass(frozen=True)
class VoicePlan:
    """Declarative plan listing all WAV files to generate and languages lacking voices."""

    out_dir: Path
    talks_dir: Path
    langs: tuple[str, ...]
    pause_ms: int
    items: tuple[SynthItem, ...]
    missing_langs: tuple[str, ...]


@dataclass(frozen=True)
class VoiceRecord:
    """Metadata for one generated (or planned) voice WAV file."""

    file: str
    lang: str
    locale: str
    voice: str
    gender: str
    talk: str


@dataclass(frozen=True)
class VoiceRunResult:
    """Outcome of running or dry-running a VoicePlan."""

    exit_code: int
    dry_run: bool
    records: tuple[VoiceRecord, ...]
    missing_langs: tuple[str, ...]
    messages: tuple[str, ...]
    warnings: tuple[str, ...]
    error: str | None = None


class TtsRunner(Protocol):
    """Protocol implemented by the real PowerShell WinRT bridge and fake test runners."""

    def list_voices(self) -> list[Voice]: ...

    def synthesize(self, item: SynthItem) -> None: ...


def _find_powershell51() -> str | None:
    """Locate Windows PowerShell 5.1 (powershell.exe, never pwsh)."""
    system_root = os.environ.get("SYSTEMROOT") or os.environ.get("WINDIR") or ""
    if system_root:
        candidate = Path(system_root) / "System32" / "WindowsPowerShell" / "v1.0" / "powershell.exe"
        if candidate.is_file():
            return str(candidate)
    return shutil.which("powershell.exe")


def _encode_ps_command(script: str) -> str:
    """Encode a PowerShell script as UTF-16LE base64 for -EncodedCommand."""
    return base64.b64encode(script.encode("utf-16-le")).decode("ascii")


def _invoke_ps_bridge(payload: dict[str, object], *, timeout: int = DEFAULT_TIMEOUT) -> object:
    """Run the embedded PowerShell 5.1 WinRT bridge with a JSON payload on stdin."""
    if os.name != "nt":
        raise FileNotFoundError("Windows PowerShell 5.1 is required for OneCore speech synthesis")
    exe = _find_powershell51()
    if not exe:
        raise FileNotFoundError("powershell.exe (Windows PowerShell 5.1) was not found")

    cmd = [
        exe,
        "-NoProfile",
        "-NonInteractive",
        "-ExecutionPolicy",
        "Bypass",
        "-EncodedCommand",
        _encode_ps_command(_PS_BRIDGE_SCRIPT),
    ]
    proc = subprocess.run(
        cmd,
        input=json.dumps(payload, ensure_ascii=False),
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=timeout,
        creationflags=subprocess.CREATE_NO_WINDOW,
        check=False,
    )
    if proc.returncode != 0:
        detail = (proc.stderr or proc.stdout).strip()
        raise RuntimeError(f"PowerShell speech bridge failed (exit {proc.returncode}): {detail}")
    raw = proc.stdout.strip()
    if not raw:
        return []
    try:
        return json.loads(raw)
    except ValueError as exc:
        raise RuntimeError(f"PowerShell speech bridge returned invalid JSON: {raw[:200]}") from exc


class PowerShellTtsRunner:
    """Default TTS backend using Windows PowerShell 5.1 WinRT SpeechSynthesizer."""

    def __init__(self, *, timeout: int = DEFAULT_TIMEOUT) -> None:
        self._timeout = timeout

    def list_voices(self) -> list[Voice]:
        """Return all installed Windows OneCore voices."""
        data = _invoke_ps_bridge({"action": "list_voices"}, timeout=self._timeout)
        entries = [data] if isinstance(data, dict) else (data if isinstance(data, list) else [])
        voices: list[Voice] = []
        for entry in entries:
            if not isinstance(entry, dict):
                continue
            language = str(entry.get("language", "")).strip()
            display_name = str(entry.get("display_name", "")).strip()
            gender = str(entry.get("gender", "")).strip()
            if language and display_name:
                voices.append(Voice(language=language, display_name=display_name, gender=gender))
        return voices

    def synthesize(self, item: SynthItem) -> None:
        """Synthesize item.ssml to a temp file and atomically replace item.out_path."""
        fd, temp_name = tempfile.mkstemp(prefix=".voice-", suffix=".tmp", dir=item.out_path.parent)
        os.close(fd)
        temp_path = Path(temp_name)
        try:
            _invoke_ps_bridge(
                {
                    "action": "synthesize",
                    "locale": item.voice.language,
                    "display_name": item.voice.display_name,
                    "ssml": item.ssml,
                    "temp_path": str(temp_path),
                },
                timeout=self._timeout,
            )
            os.replace(temp_path, item.out_path)
        finally:
            if temp_path.exists():
                try:
                    temp_path.unlink()
                except OSError:
                    pass


def parse_langs(raw_langs: Sequence[str] | None) -> list[str]:
    """Parse comma-separated or repeated language codes, validating safe names."""
    if not raw_langs:
        return list(DEFAULT_LANGS)
    parsed: list[str] = []
    seen: set[str] = set()
    for entry in raw_langs:
        for token in entry.split(","):
            lang = token.strip().lower()
            if not lang:
                continue
            if not LANG_PATTERN.fullmatch(lang):
                raise ValueError(f"invalid language code: {token!r}")
            if lang not in seen:
                parsed.append(lang)
                seen.add(lang)
    if not parsed:
        raise ValueError("at least one language code is required")
    return parsed


def escape_ssml_text(value: str) -> str:
    """Escape text for XML/SSML matching .NET SecurityElement.Escape."""
    return xml_escape(value, {'"': "&quot;", "'": "&apos;"})


def build_ssml(text: str, locale: str, *, pause_ms: int = DEFAULT_PAUSE_MS) -> str:
    """Build SSML with a pause break at each blank line in the talk text."""
    if pause_ms < 0:
        raise ValueError("pause_ms must be non-negative")
    stripped = text.strip()
    paragraphs = [escape_ssml_text(part.strip()) for part in re.split(r"\r?\n\s*\r?\n", stripped) if part.strip()]
    escaped_locale = escape_ssml_text(locale)
    body = f"<break time='{pause_ms}ms'/>".join(paragraphs)
    return f"<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='{escaped_locale}'>{body}</speak>"


def voice_slug(display_name: str) -> str:
    """Strip leading 'Microsoft ', whitespace, and filename-unsafe characters."""
    without_prefix = re.sub(r"^Microsoft\s+", "", display_name.strip())
    compact = re.sub(r"\s+", "", without_prefix)
    safe = INVALID_FILENAME_CHARS.sub("", compact).replace("..", "")
    return safe or "Voice"


def output_filename(lang: str, locale: str, display_name: str) -> str:
    """Format the WAV filename expected by tools/speech/real_speech.mjs."""
    safe_locale = INVALID_FILENAME_CHARS.sub("", locale.strip()).replace("..", "")
    return f"{lang}-{safe_locale}-{voice_slug(display_name)}.wav"


def match_voices(voices: Sequence[Voice], lang: str) -> list[Voice]:
    """Select voices whose BCP-47 language starts with '<lang>-' (case-insensitive)."""
    prefix = f"{lang.lower()}-"
    return [voice for voice in voices if voice.language.lower().startswith(prefix)]


def load_talks(talks_dir: Path, langs: Sequence[str]) -> dict[str, str]:
    """Read UTF-8 talk texts for each requested language without modifying disk."""
    texts: dict[str, str] = {}
    for lang in langs:
        talk_path = talks_dir / f"{lang}.txt"
        texts[lang] = talk_path.read_text(encoding="utf-8")
    return texts


def build_plan(
    out_dir: Path,
    talks_dir: Path,
    langs: Sequence[str],
    talk_texts: dict[str, str],
    voices: Sequence[Voice],
    *,
    pause_ms: int = DEFAULT_PAUSE_MS,
) -> VoicePlan:
    """Build a pure, side-effect-free synthesis plan from talk texts and voices."""
    resolved_out = out_dir.expanduser().resolve()
    resolved_talks = talks_dir.expanduser().resolve()
    items: list[SynthItem] = []
    missing_langs: list[str] = []

    for lang in langs:
        talk_path = resolved_talks / f"{lang}.txt"
        matched = match_voices(voices, lang)
        if not matched:
            missing_langs.append(lang)
            continue
        text = talk_texts[lang]
        for voice in matched:
            filename = output_filename(lang, voice.language, voice.display_name)
            ssml = build_ssml(text, voice.language, pause_ms=pause_ms)
            items.append(
                SynthItem(
                    lang=lang,
                    voice=voice,
                    talk_path=talk_path,
                    out_path=resolved_out / filename,
                    ssml=ssml,
                )
            )

    return VoicePlan(
        out_dir=resolved_out,
        talks_dir=resolved_talks,
        langs=tuple(langs),
        pause_ms=pause_ms,
        items=tuple(items),
        missing_langs=tuple(missing_langs),
    )


def _record_for(item: SynthItem) -> VoiceRecord:
    """Build the output metadata record for a synthesis item."""
    return VoiceRecord(
        file=str(item.out_path),
        lang=item.lang,
        locale=item.voice.language,
        voice=item.voice.display_name,
        gender=item.voice.gender,
        talk=str(item.talk_path),
    )


def apply_plan(plan: VoicePlan, runner: TtsRunner, *, dry_run: bool = False) -> VoiceRunResult:
    """Execute a VoicePlan via runner, performing zero writes or synthesis under dry-run."""
    messages: list[str] = []
    warnings: list[str] = []
    records: list[VoiceRecord] = []

    if dry_run:
        for item in plan.items:
            records.append(_record_for(item))
            messages.append(
                f"DRY RUN: {item.lang}  {item.voice.language}  {item.voice.display_name}  -> {item.out_path}"
            )
        for lang in plan.missing_langs:
            messages.append(f"{lang}  no Windows voice installed (Settings > Time & language > Speech > Add voices)")
        return VoiceRunResult(
            exit_code=EXIT_OK,
            dry_run=True,
            records=tuple(records),
            missing_langs=plan.missing_langs,
            messages=tuple(messages),
            warnings=tuple(warnings),
        )

    try:
        if plan.items:
            plan.out_dir.mkdir(parents=True, exist_ok=True)
        for item in plan.items:
            runner.synthesize(item)
            records.append(_record_for(item))
            messages.append(f"{item.lang}  {item.voice.language}  {item.voice.display_name}  -> {item.out_path}")
        for lang in plan.missing_langs:
            messages.append(f"{lang}  no Windows voice installed (Settings > Time & language > Speech > Add voices)")
    except FileNotFoundError as exc:
        return VoiceRunResult(
            exit_code=EXIT_MISSING_TOOL,
            dry_run=False,
            records=tuple(records),
            missing_langs=plan.missing_langs,
            messages=tuple(messages),
            warnings=tuple(warnings),
            error=str(exc),
        )
    except subprocess.TimeoutExpired:
        return VoiceRunResult(
            exit_code=EXIT_TIMEOUT,
            dry_run=False,
            records=tuple(records),
            missing_langs=plan.missing_langs,
            messages=tuple(messages),
            warnings=tuple(warnings),
            error="speech synthesis timed out",
        )
    except (OSError, RuntimeError) as exc:
        return VoiceRunResult(
            exit_code=EXIT_ERROR,
            dry_run=False,
            records=tuple(records),
            missing_langs=plan.missing_langs,
            messages=tuple(messages),
            warnings=tuple(warnings),
            error=str(exc),
        )

    return VoiceRunResult(
        exit_code=EXIT_OK,
        dry_run=False,
        records=tuple(records),
        missing_langs=plan.missing_langs,
        messages=tuple(messages),
        warnings=tuple(warnings),
    )


def result_to_dict(plan: VoicePlan, result: VoiceRunResult) -> dict[str, object]:
    """Serialize plan and result into a JSON-compatible dictionary."""
    return {
        "status": "ok" if result.exit_code == EXIT_OK else "error",
        "exit_code": result.exit_code,
        "dry_run": result.dry_run,
        "out_dir": str(plan.out_dir),
        "talks_dir": str(plan.talks_dir),
        "langs": list(plan.langs),
        "pause_ms": plan.pause_ms,
        "generated": [record.__dict__ for record in result.records],
        "missing_langs": list(result.missing_langs),
        "messages": list(result.messages),
        "warnings": list(result.warnings),
        "error": result.error,
    }


def build_parser() -> argparse.ArgumentParser:
    """Create the CLI argument parser."""
    script_dir = Path(__file__).resolve().parent
    default_out = (script_dir / ".." / ".." / ".work" / "speech" / "voices").resolve()
    default_talks = (script_dir / "talks").resolve()
    parser = argparse.ArgumentParser(
        description=(
            "Speak each test talk (talks/<lang>.txt) with every installed Windows OneCore voice "
            "into <lang>-<locale>-<Voice>.wav files."
        )
    )
    parser.add_argument("--out", type=Path, default=default_out, help="Output folder for generated WAV files.")
    parser.add_argument("--talks-dir", type=Path, default=default_talks, help="Folder containing <lang>.txt files.")
    parser.add_argument(
        "--langs",
        nargs="+",
        default=list(DEFAULT_LANGS),
        help="Languages to synthesize (space- or comma-separated, default: en nl fr).",
    )
    parser.add_argument("--pause-ms", type=int, default=DEFAULT_PAUSE_MS, help="Pause duration for blank lines (ms).")
    parser.add_argument("--timeout", type=int, default=DEFAULT_TIMEOUT, help="Per-bridge-call timeout in seconds.")
    parser.add_argument("--dry-run", action="store_true", help="List planned WAV outputs without writing anything.")
    parser.add_argument("--json", action="store_true", dest="as_json", help="Emit a single JSON document to stdout.")
    return parser


def _emit_error(message: str, *, as_json: bool, exit_code: int) -> int:
    """Print an error message as JSON or plain stderr text."""
    if as_json:
        print(json.dumps({"status": "error", "exit_code": exit_code, "error": message}))
    else:
        print(message, file=sys.stderr)
    return exit_code


def main(argv: Sequence[str] | None = None, *, runner: TtsRunner | None = None) -> int:
    """CLI entry point."""
    parser = build_parser()
    args = parser.parse_args(argv)
    if args.pause_ms < 0:
        return _emit_error("--pause-ms must be non-negative", as_json=args.as_json, exit_code=EXIT_USAGE)
    if args.timeout <= 0:
        return _emit_error("--timeout must be a positive integer", as_json=args.as_json, exit_code=EXIT_USAGE)

    try:
        langs = parse_langs(args.langs)
    except ValueError as exc:
        return _emit_error(str(exc), as_json=args.as_json, exit_code=EXIT_USAGE)

    talks_dir = args.talks_dir.expanduser().resolve()
    try:
        talk_texts = load_talks(talks_dir, langs)
    except FileNotFoundError as exc:
        return _emit_error(f"missing talk file: {exc.filename}", as_json=args.as_json, exit_code=EXIT_MISSING_TOOL)
    except OSError as exc:
        return _emit_error(f"could not read talk file: {exc}", as_json=args.as_json, exit_code=EXIT_ERROR)

    active_runner: TtsRunner = PowerShellTtsRunner(timeout=args.timeout) if runner is None else runner
    try:
        voices = active_runner.list_voices()
        plan = build_plan(args.out, talks_dir, langs, talk_texts, voices, pause_ms=args.pause_ms)
        result = apply_plan(plan, active_runner, dry_run=args.dry_run)
    except FileNotFoundError as exc:
        return _emit_error(str(exc), as_json=args.as_json, exit_code=EXIT_MISSING_TOOL)
    except subprocess.TimeoutExpired:
        return _emit_error(
            f"speech voice discovery timed out after {args.timeout} s", as_json=args.as_json, exit_code=EXIT_TIMEOUT
        )
    except KeyboardInterrupt:
        return _emit_error("interrupted", as_json=args.as_json, exit_code=EXIT_INTERRUPTED)
    except (OSError, RuntimeError, ValueError) as exc:
        return _emit_error(str(exc), as_json=args.as_json, exit_code=EXIT_ERROR)

    if args.as_json:
        print(json.dumps(result_to_dict(plan, result)))
    else:
        for line in result.messages:
            print(line)
        for line in result.warnings:
            print(line, file=sys.stderr)
        if result.error:
            print(result.error, file=sys.stderr)
    return result.exit_code


if __name__ == "__main__":
    raise SystemExit(main())
