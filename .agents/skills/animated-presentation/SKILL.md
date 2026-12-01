---
name: animated-presentation
description: Edit, translate, check or repair Presentation.html (a one-file animated presentation with slides, presenter view and editor) without opening its editor. Use it for texts, new or reordered slides, notes, timings, themes, animations, click steps and validation.
---

# Animated presentation (Codex)

The full skill lives in `.claude/skills/animated-presentation/` (Claude Code and GitHub Copilot read it there).
Read `.claude/skills/animated-presentation/SKILL.md` and follow it (in this repository `Presentation.html` is built from `src/`: see AGENTS.md). Its scripts and references are in that folder:

- `scripts/deck.py`: read, change and validate the file (Python, no packages)
- `scripts/render_check.mjs`: open the file in Chrome or Edge and report problems
- `scripts/theme_check.mjs`: run the editor's Check my slides in every theme (`--templates`: the layouts too)
- `references/`: the file format and every feature
