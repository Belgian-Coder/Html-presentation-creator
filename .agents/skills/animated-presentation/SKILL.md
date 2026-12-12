---
name: animated-presentation
description: Edit, translate, check and repair a one-file animated HTML presentation (Presentation.html, or any .html with div#deck and section.scene slides) without opening its built-in editor. Use it for slide texts, new, moved or deleted slides, speaker notes, timings, click steps, themes and colours, pictures, footers, languages of the slides, validating the file, and finding out why an edit does not show.
---

# Animated presentation (Codex)

The skill lives in `.claude/skills/animated-presentation/` (Claude Code and GitHub Copilot read it there). Read its `SKILL.md` and follow it;
its `scripts/` and `references/` are in that folder.

In this repository `Presentation.html` is built from `src/`: read `AGENTS.md`, start with `src/INDEX.md`, change the parts in `src/`,
run `python build.py`, then `python test.py`. Do not edit `Presentation.html` by hand: its code is packed, so read code in `src/`.
