# HTML presentation creator

**One HTML file that is a complete presentation tool.** Slides, a presenter view and an editor, with no install and no internet. (Three options go online, only on your click: more icons, pictures from the web, and **Download a model** in AI › On-device AI…: a local AI model of 1 to 2.8 GB with its 11 MB runtime, downloaded once and then kept in your browser for offline use.)

![The editor](docs/editor.png)

## Start

- **Try it online:** [open the presentation](https://belgian-coder.github.io/Html-presentation-creator/Presentation.html) in Chrome or Edge. Add `?templates=1` to [see every layout](https://belgian-coder.github.io/Html-presentation-creator/Presentation.html?templates=1).
- **Make your own:** download **[Presentation.html](Presentation.html)** (on GitHub: *Download raw file*) and open it in Chrome or Edge.
- **Which browser:** Chrome or Edge on a computer for everything; Safari and Firefox to watch a copy. Details: **[what works where](docs/BROWSERS.md)**.
- **The demo:** the file opens on a 15-minute tour of the app in 27 slides, with notes to read out. *Settings › Talk › Language of the slides* shows the slides in Dutch or French (the interface stays in English).
- Press **E** to edit. **Ctrl+S** saves into the same file. **F** is full screen. **P** is the presenter view.

Make a copy of the file for each talk. Everything is inside it.

## Highlights

- **100 layouts that move.** Rolling numbers, gauges, a 3D cube, a what-if slider, a sankey flow, a spinning wheel. Type your words over the examples.
- **A real presenter view.** Notes, timer, pace line, next cue, hold screen, and extra windows: a stage monitor, a teleprompter, an operator window and a broadcast overlay.
- **Made for teams and classes.** Talk versions (a 10-minute cut), speakers, translations, review copies with comments, narrated lessons with quizzes.
- **Share in one place.** *File › Share and export…* has a card per goal: audience copy, review copy, show pack, PDF, pictures, a PowerPoint file, a carousel for social media, a video that plays by itself or a take of you presenting, a reading version.
- **Connect the room.** One *Connect* window sets up screens, extra windows, a phone as remote, a clicker and the microphone, and ends with a tech check.
- **AI on your own computer.** In Chrome and Edge the built-in AI shortens texts, drafts notes, translates the deck and proposes slides. Nothing leaves the computer.
- **A check before you present.** One click finds text that does not fit, low contrast, missing descriptions and leftover example texts.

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
| ?, Ctrl+K | every key; in the editor, find any action |

**Settings** (S) has six pages: Talk, Screens and devices, Voice and captions, Look, Sharing and print, and Advanced.

## For contributors

The source is in `src/`; `python build.py` makes `Presentation.html`, `python test.py` runs the checks. Details in [AGENTS.md](AGENTS.md).

## For AI assistants

A skill lets Claude, Codex, Gemini CLI, Antigravity or GitHub Copilot change a presentation for you: translate it, add slides, fix notes.
It is in [`.claude/skills/animated-presentation`](.claude/skills/animated-presentation/SKILL.md). Add it with one command, for example
`claude plugin install animated-presentation --marketplace Belgian-Coder/Html-presentation-creator`; the commands for the other
assistants are in [Use the skill with an AI assistant](docs/AI-ASSISTANTS.md). In the editor, *Help › Use with an AI assistant…*
shows the same steps and saves the skill as a `.zip` for the Claude app. Coding agents read [AGENTS.md](AGENTS.md).

Icons by [Lucide](https://lucide.dev), ISC licence.
