//@ Section 16: captionStage (round 252), a narrated copy on an upright phone: the line being spoken large under the slide, the word being said underlined, the two lines before it fading above; a tap on a line plays from there.
//@ uses: deck, stage, narratedPlay, narratedTranscript, isTouchScreen, mediaCaptions, markInterface, spokenWordAt, ui, currentScene, runSafely (from 02-state, 07-components-media, 16-narrated-play, 16-transcript-captions, 03-helpers, 03c-interface, 16c-read-aloud, 04-texts)
//@ where: shared
  /* ==== Caption stage ====
     A narrated copy (data-narrated) on a phone held upright shows its 16:9 slide small at the top and left the rest of the screen empty, with the
     caption in small type on the slide. Here the line being spoken (narratedTranscript's current line: a caption of a recorded voice, or the line
     of a spoken narration that holds the sentence being said) fills that space in large type, each line in its narration's language. The word being
     said is underlined: a spoken narration names it (onWord), a recorded one has only its captions' times, so its words are spread evenly over them.
     The two lines before it fade above; a tap on any line plays from there (narratedTranscript.jump). The lesson's answer sheet slides over it.
     Run time only: the box and has-caption-stage are never saved. */

  /** True when the caption stage applies: a narrated copy, a finger, held upright, at most 600 px wide. */
  function captionStageApplies(view) { return !!view.narrated && !!view.coarse && view.width <= 600 && view.height > view.width; }
  /** True when the stage shows: it applies, the narration plays with its captions on, a line is being spoken and no clip of the slide shows words (the small box keeps those). */
  function captionStageShows(view) { return captionStageApplies(view) && !!view.playing && !!view.line && !view.clipWords; }
  /** The word of `text` being said at `position` seconds of a caption shown from `start` to `end`, as [from, to] in `text` (a recorded voice has no word
      times: its letters are spread evenly over the caption's time), or null before the caption, after it or without a word. */
  function wordAtTime(text, start, end, position) {
    const source = String(text || '');
    if (!(end > start) || position < start || position >= end || !source.trim()) return null;
    const words = [...source.matchAll(/\S+/g)];
    const letters = words.reduce((sum, word) => sum + word[0].length, 0), due = (position - start) / (end - start) * letters;
    let passed = 0;
    for (const word of words) {
      passed += word[0].length;
      if (due < passed) return [word.index, word.index + word[0].length];
    }
    return null;
  }
  /** The last `count` lines of `lines` up to and including `current` (none when `current` is not one of them). */
  function captionStageLines(lines, current, count) {
    const at = (lines || []).indexOf(current);
    return at < 0 ? [] : lines.slice(Math.max(0, at - count + 1), at + 1);
  }

  const captionStage = {
    box: null,
    line: null,           // the line shown large (a line of narratedTranscript.entries)
    word: '',             // the word underlined now ("from:to"), so a tick that finds the same word does nothing

    /** True when the stage shows now (captionStageShows): the narration plays (or is paused), its captions are on, a line is spoken and no clip's words show. */
    shows() {
      return captionStageShows({ narrated: deck.hasAttribute('data-narrated'), coarse: isTouchScreen(), width: window.innerWidth, height: window.innerHeight,
        playing: narratedPlay.on && !narratedPlay.captionsHidden, line: narratedTranscript.currentLine, clipWords: mediaCaptions.clipWords });
    },
    /** Every tick of the narration: shows or hides the stage when that changed (a clip's words came or went). */
    keep() { if (this.shows() !== deck.classList.contains('has-caption-stage')) this.paint(true); },
    /** Makes the box (once). */
    build() {
      const box = this.box = document.createElement('div');
      box.className = 'caption-stage';
      markInterface(box);   // (its name is English; each line says its own language)
      box.setAttribute('role', 'group');
      box.setAttribute('aria-label', ui('captionStage.label'));
      box.addEventListener('click', event => {
        const button = event.target.closest('.caption-stage-line'), line = button && button.captionLine;
        const entry = line && narratedTranscript.entries.find(one => one.lines.includes(line));
        if (entry) narratedTranscript.jump(entry, line);
      });
      deck.appendChild(box);
      window.addEventListener('resize', () => runSafely('caption stage', () => this.paint(true)));
    },
    /** Draws the stage again when its line changed (`force`: also its place, after a turn or a resize); hides it when it does not apply. */
    paint(force) {
      const on = this.shows();
      deck.classList.toggle('has-caption-stage', on);
      if (!on) { if (this.box) this.box.hidden = true; this.line = null; return; }
      if (!this.box) this.build();
      this.box.hidden = false;
      const current = narratedTranscript.currentLine;
      if (current === this.line && !force) return;
      this.line = current;
      this.word = '';
      this.place();
      const scene = currentScene(), entry = narratedTranscript.entries && narratedTranscript.entries.find(one => one.scene === scene);
      const lines = entry ? captionStageLines(entry.lines, current, 3) : [], lang = entry ? narratedTranscript.lineLang(entry.scene) : '';
      this.box.replaceChildren(...lines.map((line, at) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'caption-stage-line' + (line === current ? ' is-now' : ' is-before' + (lines.length - 1 - at));
        if (lang) button.setAttribute('lang', lang);
        button.toggleAttribute('data-long', line.text.length > 140);   // (a long line is set a little smaller, so it fits)
        button.textContent = line.text;
        button.captionLine = line;
        if (line === current) button.setAttribute('aria-current', 'true');
        return button;
      }));
    },
    /** Puts the box in the room between the slide and the controls bar. */
    place() {
      const slide = stage.getBoundingClientRect(), bar = deck.querySelector(':scope > .controls'), barTop = bar && bar.getClientRects().length ? bar.getBoundingClientRect().top : window.innerHeight;
      this.box.style.setProperty('--caption-stage-top', Math.round(slide.bottom + 12) + 'px');
      this.box.style.setProperty('--caption-stage-bottom', Math.round(window.innerHeight - barTop + 12) + 'px');
    },
    /** Underlines the word [from, to] of the line shown large (null: none). */
    mark(range) {
      const key = range ? range[0] + ':' + range[1] : '';
      if (!this.box || this.box.hidden || key === this.word) return;
      this.word = key;
      const button = this.box.querySelector('.caption-stage-line.is-now');
      if (!button || !this.line) return;
      const text = this.line.text;
      if (!range) { button.textContent = text; return; }
      const said = document.createElement('span');
      said.className = 'is-spoken';
      said.textContent = text.slice(range[0], range[1]);
      button.replaceChildren(text.slice(0, range[0]), said, text.slice(range[1]));
    },
    /** Every tick of a recorded voice: the word due at `position` seconds of the slide (its caption's time, spread over its words). */
    follow(position) {
      const line = this.line, cue = line && narratedPlay.cues.find(one => one.start === line.start);
      if (!cue) { this.mark(null); return; }
      this.mark(wordAtTime(line.text, cue.start, cue.end, position));
    },
    /** A spoken narration is at the word `charIndex` (and `charLength`) of `sentence`: that word of the line shown large. */
    sayWord(sentence, charIndex, charLength) {
      const line = this.line, said = String(sentence || '');
      if (!line) return;
      const words = said.replace(/\s+/g, ' ').trim(), at = line.text.indexOf(words), lead = said.length - said.trimStart().length;
      const word = at < 0 ? null : spokenWordAt(said, charIndex, charLength);
      this.mark(word ? [at + word[0] - lead, at + word[1] - lead] : null);
    },
  };
