# HTML presentation creator

**One HTML file that is a complete presentation tool.** Slides, a presenter view and an editor, with no install, no internet and no PowerPoint.

![The editor](docs/editor.png)

## Start

- **Try it online:** [open the presentation](https://belgian-coder.github.io/Html-presentation-creator/Presentation.html) in Chrome or Edge. Add `?templates=1` to [see every layout](https://belgian-coder.github.io/Html-presentation-creator/Presentation.html?templates=1).
- **Make your own:** download **[Presentation.html](Presentation.html)** (on GitHub: *Download raw file*) and open it in Chrome or Edge.
- **Which browser:** Chrome or Edge on a computer for everything; Safari and Firefox to watch a copy. Details: **[what works where](docs/BROWSERS.md)**.
- Press **E** to edit. **Ctrl+S** saves into the same file. **F** is full screen. **P** is the presenter view.

Make a copy of the file for each talk. Everything is inside it.

## Highlights

- **87 layouts that move.** Rolling numbers, gauges, a 3D cube, a what-if slider, a sankey flow, a spinning wheel. Type your words over the examples.
- **A real presenter view.** Notes, timer, pace line, next cue, hold screen, and extra windows: a stage monitor, a teleprompter, an operator window and a broadcast overlay.
- **Made for teams and classes.** Talk versions (a 10-minute cut), speakers, translations, review copies with comments, narrated lessons with quizzes.
- **Safe to share.** Save a copy without the editor, a reading version for screen readers, PDF, PNG pictures or a show pack for a backup operator.
- **A check before you present.** One click finds text that does not fit, low contrast, missing descriptions and leftover example texts.

![The presenter view](docs/presenter-view.png)

## Read more

The **[guide](docs/GUIDE.md)** is organised by task: present a talk, extra windows, edit, layouts, charts, versions, narrated lessons, languages, review, share, accessibility, keys, settings and troubleshooting.

| Key | Does |
|---|---|
| → ← or a clicker | next / back |
| F, P, E, S | full screen, presenter view, editor, settings |
| L, Z | spotlight, zoom |
| D, H | pen, highlighter |
| B | black screen |

## For contributors

The source is in `src/`; `python build.py` makes `Presentation.html`, `python test.py` runs the checks. Details in [AGENTS.md](AGENTS.md).

## For AI assistants

A skill lets Claude, Codex or GitHub Copilot change a presentation for you: translate it, add slides, fix notes.
It is in [`.claude/skills/animated-presentation`](.claude/skills/animated-presentation/SKILL.md); Codex finds it
through [`.agents/skills`](.agents/skills/animated-presentation/SKILL.md). Coding agents read [AGENTS.md](AGENTS.md).

Icons by [Lucide](https://lucide.dev), ISC licence.
