# HTML presentation creator

**Animated slides, presenter view and editor in one offline HTML file.**

**Try it online:** [open the presentation](https://belgian-coder.github.io/Html-presentation-creator/Presentation.html) in Chrome or Edge. Add `?templates=1` to [see every layout](https://belgian-coder.github.io/Html-presentation-creator/Presentation.html?templates=1).

![The editor](docs/editor.png)

## Highlights

- **94 layouts that move.** Rolling numbers, a 3D cube, a what-if slider, a sankey flow, a bar race. Type your words over the examples.
- **A real presenter view.** Notes, timer, pace line, next cue, hold screen, and extra windows: stage monitor, teleprompter, operator window.
- **A coach while you rehearse.** It counts your pace, filler words and long pauses, and shows where you read the slide aloud. All on your own computer.
- **Live captions in other languages.** Your words appear as captions while you speak, translated for the room if you like. Slides, notes and narration can carry several languages too.
- **Share it the way you need.** An audience copy, a review copy, a PDF, a PowerPoint file, a carousel for social media, or a video.

## Start

- **Make your own:** download **[Presentation.html](Presentation.html)** (on GitHub: *Download raw file*) and open it in Chrome or Edge.
- **Which browser:** Chrome or Edge on a computer for everything; Safari and Firefox to watch a copy. Details: **[what works where](docs/BROWSERS.md)**.
- Press **E** to edit. **Ctrl+S** saves into the same file. **F** is full screen. **P** is the presenter view.

Make a copy of the file for each talk. Everything is inside it.

![The presenter view](docs/presenter-view.png)

## Read more

The **[guide](docs/GUIDE.md)** is organised by task: present a talk, connect the room, extra windows, edit, layouts, charts, timing and rehearsals, narrated lessons, languages, review, share, accessibility, keys, settings, troubleshooting and on-device AI.

| Key | Does |
|---|---|
| → ← or a clicker | next / back |
| F, P, E, S | full screen, presenter view, editor, settings |
| L, Z | spotlight, zoom |
| D, H | pen, highlighter |
| B, W | black screen, white screen |
| Ctrl (held), Ctrl+L | laser pointer |

## For contributors

The source is in `src/`; `python build.py` makes `Presentation.html`, `python test.py` runs the checks. Details in [AGENTS.md](AGENTS.md).

## For AI assistants

A skill lets Claude, Codex or GitHub Copilot change a presentation for you: translate it, add slides, fix notes.
It is in [`.claude/skills/animated-presentation`](.claude/skills/animated-presentation/SKILL.md); Codex finds it
through [`.agents/skills`](.agents/skills/animated-presentation/SKILL.md). Coding agents read [AGENTS.md](AGENTS.md).

Icons by [Lucide](https://lucide.dev), ISC licence.
