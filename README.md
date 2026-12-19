# HTML presentation creator

**One HTML file that is a complete presentation tool.** Slides, a presenter view and an editor, with no install and no internet. (A few options go online, only on your click: more icons, pictures from the web, and the first download of an AI model or a caption language. A local AI model is 1 to 2.8 GB with its 11 MB runtime, downloaded once and then kept in your browser.)

![The editor](docs/editor.png)

## Start

- **Try it online:** [open the presentation](https://belgian-coder.github.io/Html-presentation-creator/Presentation.html) in Chrome or Edge. Add `?templates=1` to [see every layout](https://belgian-coder.github.io/Html-presentation-creator/Presentation.html?templates=1).
- **Make your own:** download **[Presentation.html](Presentation.html)** (on GitHub: *Download raw file*) and open it in Chrome or Edge.
- **Which browser:** Chrome or Edge on a computer for everything. Safari and Firefox show a copy; a phone is a remote or a viewer. The file needs Chrome or Edge 111, Firefox 113 or Safari 16.4 or newer. Details: **[what works where](docs/BROWSERS.md)**.
- **The demo:** the file opens on a 15-minute tour of the app in 27 slides, with notes to read out. *Settings › Talk › Language of the slides* shows the slides in Dutch or French (the interface stays in English).
- Press **E** to edit. **Ctrl+S** saves into the same file. **F** is full screen. **P** is the presenter view. **S** is Settings.

**Your own talk:** open the file, press **E**, choose **Start a new talk**, then **Create my talk**. Your first **Ctrl+S** saves it as a file of its own, named after its title; `Presentation.html` keeps the example. Open your new file to present and rehearse it. Everything is inside that one file.

## Highlights

- **100 layouts and 10 themes.** Rolling numbers, gauges, a 3D cube, a what-if slider, a sankey flow, a spinning wheel. Type your words over the examples. *Theme and colours…* changes the look of every slide; *Theme from a brand…* builds themes from your logo.
- **A real presenter view.** Notes, timer, pace line, next cue, click dots, hold screen, and extra windows: a stage monitor, a teleprompter, a reading view, an operator window and a broadcast overlay.
- **Production cues.** Write cues for sound, lights or a demo on a slide. The operator window shows *Stand by* and *Go* at the right click.
- **Talk versions.** One file holds a 10-minute cut, the full talk and a workshop. Chapters can be marked as *can be left out*, and the presenter view suggests them when you run late.
- **Rehearsals.** Record a run, compare it with the plan, and let the coach count your pace and filler words.
- **Languages.** Write the slides in English, Dutch or French (or add others), translate every text in one window, and present in any of them. The interface stays in English.
- **Narrated lessons.** Record your voice per slide. *File › Share and export…* saves a copy that plays by itself, with quizzes, feedback, a transcript and extra help for wrong answers.
- **Review copies.** Send a copy for comments. Reviewers pin comments on the slide; you import their file and each comment lands on its element.
- **Share in one place.** *File › Share and export…* has a card per goal: audience copy, review copy, show pack, print or PDF, pictures, a PowerPoint file, a carousel for social media, a video, a take of you presenting, a reading version.
- **Phone presenting.** A phone pairs over the local Wi-Fi as a remote, or presents on its own with a one-column view, big Next button and your notes.
- **Accessibility.** Keyboard and screen-reader support, a reading view, alt-text checks, High contrast and Easy reading, calm and reduced motion, and a check of contrast and text fit before you present.
- **On-device AI.** In Chrome and Edge the built-in AI shortens texts, drafts notes, translates the deck and proposes slides. An optional local model (1 to 2.8 GB, downloaded once) suits Dutch and French better. The AI runs on your computer and your slides do not leave it.
- **A check before you present.** One click finds text that does not fit, low contrast, missing descriptions and leftover example texts.

![The presenter view](docs/presenter-view.png)

## Read more

The **[guide](docs/GUIDE.md)** is organised by task: present a talk, connect the room, extra windows, edit, layouts, charts, timing and rehearsals, narrated lessons, languages, review, share, accessibility, on-device AI, settings, keys and troubleshooting.

| Key | Does |
|---|---|
| → ← or a clicker | next / back |
| F, P, E, S | full screen, presenter view, editor, settings |
| L, Z | spotlight, zoom |
| D, Shift+D | pen, highlighter |
| H | hold the audience on this slide (presenter view) |
| B, W | black screen, white screen |
| Ctrl (held), Ctrl+L | laser pointer |
| ?, Ctrl+K | every key; in the editor, find any action |

**Settings** (S) has seven pages: Quick, Talk, Screens and devices, Voice and captions, Look, Sharing and print, and Advanced.

## For contributors

The source is in `src/`; `python build.py` makes `Presentation.html`, `python test.py` runs the checks. Details in [AGENTS.md](AGENTS.md).

## For AI assistants

A skill lets Claude, Codex, Gemini CLI, Antigravity or GitHub Copilot change a presentation for you: translate it, add slides, fix notes.
It is in [`.claude/skills/animated-presentation`](.claude/skills/animated-presentation/SKILL.md). Add it with one command, for example
`claude plugin install animated-presentation --marketplace Belgian-Coder/Html-presentation-creator`; the commands for the other
assistants are in [Use the skill with an AI assistant](docs/AI-ASSISTANTS.md). In the editor, *Help › Use with an AI assistant…*
shows the same steps and saves the skill as a `.zip` for the Claude app. Coding agents read [AGENTS.md](AGENTS.md).

Icons by [Lucide](https://lucide.dev), ISC licence.
