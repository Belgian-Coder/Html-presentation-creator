# Use the skill with an AI assistant

The skill `animated-presentation` tells an AI assistant how a presentation file works: its slides, notes, click steps, themes and languages. With it, the assistant can translate a deck, add slides or fix notes, and check the file afterwards. It is one folder: `SKILL.md`, `references/` and `scripts/` (Python 3.8 or later, no packages; Node.js for the browser checks).

Add it once per assistant. The editor shows the same steps: **Help › Use with an AI assistant…**, which can also save the skill as a `.zip` without internet.

## Where it lives in this repository

| Path | What |
|---|---|
| `.claude/skills/animated-presentation/` | the skill itself (Claude Code reads it here when you work in this repository) |
| `.claude/.claude-plugin/plugin.json` | the plugin manifest for Claude Code |
| `.claude/plugin.json` | the plugin manifest for Codex and Antigravity (`"skills": "./skills/"`) |
| `.claude-plugin/marketplace.json` | the marketplace `html-presentation-creator` with one plugin, `animated-presentation` (Claude Code and Codex read it) |
| `.claude/skills/animated-presentation/evals/` | the skill's eval cases (`case.yaml`, prompt, graders); they stay next to the skill, where `claude plugin eval` and their `place_files.py` (legacy side-by-side: `place-files.sh`, which finds `Presentation.html` by its path) expect them. So a plugin install copies them too (36 small text files, never loaded as a skill); the `.zip` leaves them out |
| `.agents/skills/animated-presentation/SKILL.md` | a pointer for Codex, Gemini CLI and Antigravity inside this repository; it has no scripts, so never install it elsewhere |

The plugin's root is `.claude/`, the folder that holds `skills/animated-presentation/`. Codex loads only skills inside a `skills/` folder of a plugin, so the plugin cannot start at the skill folder itself.

## Install commands

Run each command once. Each one fetches the skill from GitHub. The manifests carry no version, so an install follows the repository's commits and an update brings the latest skill.

| Assistant | Command |
|---|---|
| Claude Code (terminal) | `claude plugin install animated-presentation --marketplace Belgian-Coder/Html-presentation-creator` |
| Claude Code (inside a session) | `/plugin marketplace add Belgian-Coder/Html-presentation-creator`, then `/plugin install animated-presentation@html-presentation-creator` |
| Codex | `codex plugin marketplace add Belgian-Coder/Html-presentation-creator`, then `codex plugin add animated-presentation@html-presentation-creator` (two commands: Windows PowerShell 5.1 has no `&&`) |
| Gemini CLI | `gemini skills install https://github.com/Belgian-Coder/Html-presentation-creator.git --path .claude/skills/animated-presentation` |
| Antigravity | `agy plugin install https://github.com/Belgian-Coder/Html-presentation-creator/tree/main/.claude` |

## Claude app (claude.ai and the desktop app)

1. In the editor, choose **Help › Use with an AI assistant…** and press **Save the skill (.zip)**. You get `animated-presentation-skill.zip`: one folder, `animated-presentation`, with `SKILL.md` inside.
2. In Claude, open Settings, then Capabilities, and turn on Code execution.
3. Open Plugins in the sidebar. Choose Add, then Upload plugin, and pick the `.zip`.
4. Start a chat, attach your presentation file and paste the first prompt from the editor's window.

In older versions of the Claude app, choose Customize, then Skills, then +, Create skill and Upload a skill. The switch in step 2 may be called Code execution and file creation, or Create and edit files. On a Team or Enterprise plan, an owner must turn on skills first.

The `.zip` is the skill that the open file carries. For a file you got from someone else, install the skill from GitHub with a command above instead: that copy is current.

## Without internet

Save the `.zip` from the editor and unzip it into the assistant's skills folder:

| Assistant | Folder for the unzipped `animated-presentation` folder |
|---|---|
| Claude Code | `~/.claude/skills/` (every project) or `.claude/skills/` next to your file |
| Codex | `~/.agents/skills/` or `.agents/skills/` next to your file |
| Gemini CLI | `~/.gemini/skills/` or `.agents/skills/` next to your file |
| Antigravity | `~/.gemini/config/skills/` or `.agents/skills/` next to your file |

## First prompt

The editor's window writes it with the name of the open file, for example:

> Use the animated-presentation skill on Presentation.html. First check the file with the skill's validate step, then list the slides and tell me what you can change. Keep a backup before you change anything.

## For maintainers

- `python build.py` packs the skill's files that git tracks (without `evals/` and `__pycache__/`; every file must be UTF-8 text) into `src/data/ai-skill.html`, inside the editor-only part of `Presentation.html`. `python build.py --check` fails when the skill changed and the part was not made again.
- Check the manifests after a change:
  - `claude plugin validate .` (the marketplace) and `claude plugin validate .claude` (the plugin)
  - `agy plugin validate .claude`
  - `codex plugin marketplace add <folder>`, then `codex plugin add animated-presentation@html-presentation-creator`, with `CODEX_HOME` set to an empty folder so your own setup stays untouched. Run it from a clean worktree (`git status` shows nothing): a local marketplace copies the folder as it is, untracked files included
- Run the eval cases (`.claude/skills/animated-presentation/evals/`) after a change to the skill. `claude plugin eval` needs a shell sandbox, which Windows lacks, so there run each `prompt.md` (without its front matter) with `claude -p "<prompt>" --plugin-dir <worktree>\.claude --effort medium --output-format stream-json --verbose` in a folder that holds a copy of `Presentation.html` as `deck.html`, and check the result against the case's `graders/`. On Linux or macOS: `claude plugin eval .claude --eval-dir <a folder outside skills/> --scaffold --runs 1`.
- Antigravity cannot install from this marketplace: its marketplaces need a download URL with a checksum. Use the GitHub folder URL above.
