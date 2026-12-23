//@ Section 16: narratedTranscript, the captions of every slide as a searchable list.
//@ uses: deck, scenes, mainSlideCount, state, clamp, ownNoteText, stepsOf, titleOf, slideHeadingOf, ui, goToSlide, goToStep, narratedPlay, narratedLesson, fitStageToWindow, deckLanguages, languageNameInInterface, markInterface, uiHtml, shownLanguage (from 03c-interface, 02-state, 03-helpers, 04-texts, 08-navigation, 16-booth-captions, 16-lesson-paths, 21-audience-window, 04b-languages, 03-helpers-slide-refs, 08-navigation-2, 16-narrated-play)
//@ where: shared
     the viewer never saw stay out of it otherwise; "@2 text" = the line belongs to click step 2). The search box filters the lines and
     marks the words found. A press on a line goes to that slide, shows the click steps that were showing at that moment
     (data-narration-steps) and plays the narration from there. The line being spoken follows the playback (aria-current). */
  const narratedTranscript = {
    entries: null,        // [{ scene, index, title, lines: [{ start, text, step, button }] }]
    panel: null,
    input: null,
    body: null,
    status: null,
    button: null,
    opened: false,
    query: '',
    shown: [],            // the lines on the panel now, in order
    currentLine: null,    // the line being spoken
    wideMin: 900,         // from this window width the panel sits beside the slide (CSS: max-width 899px is the full-screen sheet)
    width: 400,           // its width beside the slide (CSS .narrated-transcript)
    inerted: [],          // what the full-screen sheet made inert, to give back on close
    returnTo: null,       // what had the keyboard before the panel opened

    /** Makes the button and the (closed) panel of a narrated copy. */
    setUp() {
      const button = this.button = document.createElement('button');
      button.type = 'button';
      button.className = 'narrated-transcript-button';
      button.textContent = ui('transcript.button');
      button.title = ui('transcript.tooltip');
      button.setAttribute('aria-expanded', 'false');
      button.setAttribute('aria-controls', 'narratedTranscript');
      markInterface(button);
      button.addEventListener('click', () => this.toggle());
      const panel = this.panel = document.createElement('aside');
      panel.id = 'narratedTranscript';
      panel.className = 'narrated-transcript';
      panel.hidden = true;
      markInterface(panel);   // (round 252: the panel is English; each line says its narration's language)
      panel.setAttribute('aria-label', ui('transcript.title'));
      panel.innerHTML = '<header><h2></h2><button type="button" class="transcript-close"></button></header><input type="search" autocomplete="off"><p class="transcript-status" role="status" aria-live="polite"></p><div class="transcript-body"></div>';
      panel.querySelector('h2').textContent = ui('transcript.title');
      const close = panel.querySelector('.transcript-close');
      close.textContent = '×';
      close.setAttribute('aria-label', ui('transcript.close'));
      close.title = ui('transcript.close');
      close.addEventListener('click', () => this.close());
      this.input = panel.querySelector('input');
      this.input.setAttribute('aria-label', ui('transcript.search'));
      this.input.placeholder = ui('transcript.searchPlaceholder');
      this.input.addEventListener('input', () => { this.query = this.input.value.trim(); this.render(); });
      this.status = panel.querySelector('.transcript-status');
      this.body = panel.querySelector('.transcript-body');
      this.body.addEventListener('focusin', event => { const line = event.target.closest && event.target.closest('.transcript-line'); if (line) this.rove(line); });
      deck.append(button, panel);
      window.addEventListener('resize', () => { if (this.opened) this.layout(); });
      this.entries = this.build();
    },
    /** Every slide of the talk that has words: its caption lines, else its notes. */
    build() {
      const entries = [];
      const info = narratedLesson.info;
      scenes.forEach((scene, index) => {
        const extra = !!info && info.remedial.has(index);   // (extra help: listed after its quiz, once the viewer has seen it)
        if (!extra && (index >= mainSlideCount || isSkipped(scene))) return;
        const lines = this.linesOf(scene);
        if (lines.length) entries.push({ scene, index, title: slideHeadingOf(scene), chapter: titleOf(scene), lines, extra, order: extra ? info.owner.get(index) + .5 + index / 10000 : index });
      });
      if (info && info.remedial.size) entries.sort((first, second) => first.order - second.order);
      return entries;
    },
    /** The lines of one slide as [{ start (seconds, or null), text, step (the click step showing at that time) }]. */
    linesOf(scene) {
      const cues = narratedPlay.cuesOf(scene);
      if (cues.length) {
        const length = parseFloat(scene.getAttribute('data-narration-length')) || cues[cues.length - 1].end;
        const plan = narratedPlay.planOf(scene, length);
        return cues.map(cue => ({ start: cue.start, text: cue.text.replace(/\s+/g, ' ').trim(), step: plan.steps.filter(time => time <= cue.start + 0.05).length, button: null }));
      }
      const spoken = this.spokenOf(scene);
      const translated = deckLanguages.code ? scene.getAttribute('data-transcript-' + deckLanguages.code) : null;   // (the notes in the language shown)
      const baked = spoken || (translated !== null ? translated : scene.getAttribute('data-transcript'));   // (spoken words are what is heard: they win over the notes)
      const raw = baked !== null
        ? baked.split('\n').map(text => { const found = /^@(\d+)\s+([\s\S]*)$/.exec(text); return found ? { step: Number(found[1]), text: found[2] } : { step: 0, text }; })
        : Array.from(scene.querySelectorAll('aside.speaker-notes p:not([data-sample]), aside.speaker-notes li:not([data-sample])')).map(item => ({ step: parseInt(item.getAttribute('data-note-step'), 10) || 0, text: ownNoteText(item) }));   // (round 246: a bridge line is the presenter's cue, not a caption; round 247: also one after a <br>)
      const top = stepsOf(scene);
      let said = 0;   // (a spoken narration: each line knows its own sentences, so two equal lines stay apart)
      return raw.map(line => {
        const count = spoken && typeof speechSentences === 'function' ? speechSentences(line.text).length : 0;
        return { start: null, text: line.text.replace(/\s+/g, ' ').trim(), step: clamp(line.step, 0, top), button: null, sentence: count ? (said += count) - count : -1, count };
      }).filter(line => line.text);
    },

    /** The words of a slide's spoken narration (same "@2 " lines), '' without one; a recording wins over it. */
    spokenOf(scene) { return scene.hasAttribute('data-narration') ? '' : scene.getAttribute('data-narration-tts') || ''; },

    /** The panel from the lines that match the search (all of them without one), the words found marked. */
    render() {
      const query = this.query.toLowerCase();
      this.body.textContent = '';
      this.shown = [];
      let count = 0, fallback = '';
      const list = document.createElement('ol');
      this.entries.forEach(entry => {
        const lines = entry.lines.filter(line => !query || line.text.toLowerCase().includes(query));
        entry.lines.forEach(line => { line.button = null; });
        if (!lines.length || (entry.extra && !narratedLesson.progress.seen.includes(entry.scene.dataset.name))) return;   // (extra help the viewer has not met is not in their transcript)
        const built = this.slideItem(entry, lines, query);
        if (built.fallback) fallback = built.fallback;
        count += built.count;
        list.appendChild(built.item);
      });
      this.body.appendChild(list);
      const hint = ui(isTouchScreen() ? 'transcript.hintTouch' : 'transcript.hint') + (fallback ? ' ' + ui('transcript.otherLanguage', { language: languageNameInInterface(fallback), code: fallback.toUpperCase() }) : '');
      this.status.textContent = !this.entries.length ? ui('transcript.empty') : !query ? hint : count ? ui('transcript.matches', { count }) : ui('transcript.noMatches');
      const keep = this.currentLine;
      this.currentLine = null;
      this.setCurrent(keep);
      const first = this.currentLine && this.currentLine.button ? this.currentLine : this.shown[0];
      if (first && first.button) first.button.tabIndex = 0;
    },
    /** One slide's block of the transcript: its heading and the lines that match; gives the item, how many lines it holds and the language its narration fell back to ('' none). */
    slideItem(entry, lines, query) {
      let count = 0, fallback = '';
      const item = document.createElement('li');
      item.className = 'transcript-slide' + (entry.index === state.currentIndex ? ' is-current' : '');
      item.dataset.slide = String(entry.index);
      const heading = document.createElement('h3');
      heading.innerHTML = entry.extra ? uiHtml('transcript.extraSlide', { title: entry.title }) : uiHtml('transcript.slide', { number: entry.index + 1, title: entry.title });   // (the title in the slides' language)
      if (entry.chapter && entry.chapter !== entry.title) { const chapter = document.createElement('small'); chapter.className = 'transcript-chapter'; chapter.textContent = entry.chapter; heading.append(' ', chapter); }   // (round 298: the slide's own heading first, its chapter small after it)
      if (deckLanguages.narrationFallback(entry.scene)) { fallback = deckLanguages.narrationCode(entry.scene); heading.append(' \u00b7 ' + fallback.toUpperCase()); }   // (its narration is the original's: its code here, the language's name once in the status line)
      const sub = document.createElement('ul');
      const timed = entry.lines.some(line => line.start !== null);   // (a slide whose lines have no time: no empty time column)
      lines.forEach(line => {
        const row = document.createElement('li');
        const button = line.button = document.createElement('button');
        button.type = 'button';
        button.className = 'transcript-line';
        button.tabIndex = -1;
        if (timed) {
          const time = document.createElement('time');   // (a line without a time among timed ones: an empty one keeps the words in line)
          if (line.start !== null) time.textContent = formatMinutesSeconds(Math.floor(line.start)); else time.setAttribute('aria-hidden', 'true');
          button.appendChild(time);
        }
        const words = document.createElement('span'), lang = this.lineLang(entry.scene);
        if (lang.split('-')[0] !== (this.panel.getAttribute('lang') || shownLanguage()).split('-')[0]) words.setAttribute('lang', lang);
        this.mark(words, line.text, query);
        button.appendChild(words);
        button.addEventListener('click', () => this.jump(entry, line));
        row.appendChild(button);
        sub.appendChild(row);
        this.shown.push(line);
        count++;
      });
      item.append(heading, sub);
      return { item, count, fallback };
    },
    /** The language of a slide's transcript lines: the language shown for its own translated transcript or a narration in it, else its narration's (the original's). */
    lineLang(scene) {
      if (deckLanguages.code && scene.hasAttribute('data-transcript-' + deckLanguages.code) && !scene.getAttribute('data-narration-captions') && !this.spokenOf(scene)) return shownLanguage();
      return deckLanguages.hasNarration(scene, '') || deckLanguages.narrated.has(scene) ? deckLanguages.narrationCode(scene) || shownLanguage() : shownLanguage();
    },
    /** Puts `text` in `element` with the words of `query` (lower case) inside <mark>. */
    mark(element, text, query) {
      if (!query) { element.textContent = text; return; }
      const lower = text.toLowerCase();
      let at = 0, found;
      while ((found = lower.indexOf(query, at)) >= 0) {
        element.appendChild(document.createTextNode(text.slice(at, found)));
        const mark = document.createElement('mark');
        mark.textContent = text.slice(found, found + query.length);
        element.appendChild(mark);
        at = found + query.length;
      }
      element.appendChild(document.createTextNode(text.slice(at)));
    },
    /** The one line of the list that can be reached with Tab (arrows move it). */
    rove(button) {
      this.shown.forEach(line => { if (line.button) line.button.tabIndex = line.button === button ? 0 : -1; });
    },

    /** The slide changed: its heading is the current one; nothing is spoken yet. */
    onSlide() {
      if (!this.panel) return;
      this.setCurrent(null);
      this.body.querySelectorAll('.transcript-slide').forEach(item => item.classList.toggle('is-current', Number(item.dataset.slide) === state.currentIndex));
      const item = this.body.querySelector('.transcript-slide.is-current h3');
      if (this.opened && item && document.activeElement !== this.input) this.reveal(item);
    },
    /** Every 50 ms from the player: the line being spoken at `position` seconds of `scene`. */
    follow(scene, position) {
      if (!this.entries) return;
      const entry = this.entries.find(one => one.scene === scene);
      let found = null;
      if (entry) entry.lines.forEach(line => { if (line.start !== null && line.start <= position + 0.02) found = line; });
      this.setCurrent(found);
    },
    /** A spoken narration began `text` on `scene` (its onSentence): the line that holds that sentence is the current one. */
    speaking(scene, text, at) {
      const entry = this.entries && this.entries.find(one => one.scene === scene), words = text.replace(/\s+/g, ' ').trim();
      if (entry) this.setCurrent(entry.lines.find(line => line.sentence >= 0 && at >= line.sentence && at < line.sentence + line.count) || entry.lines.find(line => line.text.includes(words)) || null);
    },
    /** Marks a line as the current one (aria-current) and keeps it in view. */
    setCurrent(line) {
      if (this.currentLine === line) return;
      if (this.currentLine && this.currentLine.button) this.currentLine.button.removeAttribute('aria-current');
      this.currentLine = line;
      captionStage.paint();   // (an upright phone shows the line large under the slide)
      if (line && line.button) {
        line.button.setAttribute('aria-current', 'true');
        if (this.opened && document.activeElement !== this.input) this.reveal(line.button);
      }
    },
    /** Scrolls the list so `element` shows. */
    reveal(element) {
      const box = this.body.getBoundingClientRect(), at = element.getBoundingClientRect();
      if (at.top < box.top + 24 || at.bottom > box.bottom - 24) this.body.scrollTop += at.top - box.top - box.height / 3;
    },

    /** A press on a line: that slide, the click steps of that moment, the narration from there. */
    jump(entry, line) {
      const scene = entry.scene;
      if (state.currentIndex !== entry.index) goToSlide(entry.index);
      const step = narratedLesson.holdsAnswer(scene) ? narratedLesson.answerStep(scene) : line.step;   // (a quiz keeps its answer until it was chosen)
      if (state.step !== step) goToStep(step);
      if (!narratedPlay.on) narratedPlay.start();
      const play = narratedPlay;
      const at = line.start !== null ? line.start : play.audioDone ? 0 : null;   // (a line without a time, after the recording ended or beside an answered quiz: from the beginning)
      if (at !== null && play.on && play.audio) {
        const audio = play.audio;
        if (audio.readyState === 0) audio.addEventListener('loadedmetadata', () => { audio.currentTime = at; }, { once: true });   // (not loaded yet: Safari refuses the jump)
        else audio.currentTime = at;
        play.audioDone = false;
        play.finished = false;
        play.gapMs = 0;
        play.due = play.plan.steps.filter(time => time <= at + 0.05).length;
        play.pressed = state.step;
        if (!play.paused && !play.waiting) { const again = play.audio.play(); if (again && again.catch) again.catch(() => {}); }
      }
      if (play.on && play.tts && play.scene === scene) {   // (a spoken narration: from the sentence that starts the line)
        const from = line.sentence >= 0 ? line.sentence : play.tts.findIndex(sentence => line.text.includes(sentence.text.replace(/\s+/g, ' ').trim()));
        if (from >= 0) { play.ttsAt = from; play.ttsDone = false; play.finished = false; if (!play.paused) play.speakFrom(from); }
      }
      this.setCurrent(line);
      if (this.fullScreen()) this.close();
    },

    /** True when the panel covers the whole screen (a phone or a narrow window). */
    fullScreen() { return window.innerWidth < this.wideMin; },
    /** Wide: the slide scales into the room left beside the panel. Narrow: the panel is a dialog and the rest of the page is inert while it is open. */
    layout() {
      const wide = this.opened && !this.fullScreen();
      document.documentElement.style.setProperty('--transcript-room', wide ? this.width + 'px' : '0px');
      this.contain(this.opened && this.fullScreen());
      fitStageToWindow();
    },
    /** Makes everything but the panel inert (a full-screen transcript: no tabbing into the lesson behind it); on = false gives it back. */
    contain(on) {
      this.inerted.forEach(node => { node.inert = false; });
      this.inerted = [];
      if (on) { this.panel.setAttribute('role', 'dialog'); this.panel.setAttribute('aria-modal', 'true'); }
      else { this.panel.removeAttribute('role'); this.panel.removeAttribute('aria-modal'); }
      if (!on) return;
      for (let node = this.panel; node && node.parentElement; node = node.parentElement) {
        Array.from(node.parentElement.children).forEach(sibling => {
          if (sibling === node || sibling.inert || /^(HEAD|SCRIPT|STYLE|LINK|TEMPLATE)$/.test(sibling.tagName)) return;
          sibling.inert = true;
          this.inerted.push(sibling);
        });
      }
    },

    /** Opens the transcript, or closes it when it is open. */
    toggle() { if (this.opened) this.close(); else this.open(); },
    /** Opens the transcript panel and puts the focus in it. */
    open() {
      if (!this.panel || this.opened) return;
      this.returnTo = document.activeElement;
      this.opened = true;
      this.panel.hidden = false;
      deck.classList.add('has-transcript');
      this.button.setAttribute('aria-expanded', 'true');
      this.layout();
      this.render();
      this.onSlide();
      if (isTouchScreen()) this.panel.querySelector('header button').focus({ preventScroll: true });   // (a phone: no keyboard popping up over the lines)
      else this.input.focus();
    },
    /** Closes the transcript panel; the focus goes back where it was. */
    close() {
      if (!this.opened) return;
      const hadFocus = this.panel.contains(document.activeElement);
      this.opened = false;
      this.panel.hidden = true;
      deck.classList.remove('has-transcript');
      this.button.setAttribute('aria-expanded', 'false');
      this.layout();   // (the slide gets its room back; a full-screen sheet gives the page back)
      const back = this.returnTo && this.returnTo.isConnected && this.returnTo !== document.body ? this.returnTo : this.button;
      this.returnTo = null;
      if (hadFocus) back.focus({ preventScroll: true });
    },
    /** The key handler asks first: T opens and closes; while the focus is in the panel the keys are its own (Esc closes, up and down move between lines). */
    onKey(event) {
      if (!narratedLesson.on || !this.panel || event.ctrlKey || event.altKey || event.metaKey) return false;
      const active = document.activeElement, inside = this.opened && this.panel.contains(active);
      if (!inside) {
        if ((event.key === 't' || event.key === 'T') && !(active && active.matches('input, textarea, select, [contenteditable]'))) { event.preventDefault(); this.toggle(); return true; }
        return false;
      }
      if (event.key === 'Escape') { event.preventDefault(); this.close(); return true; }
      const at = this.shown.findIndex(line => line.button === active);
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        const target = this.shown[at < 0 ? 0 : clamp(at + (event.key === 'ArrowDown' ? 1 : -1), 0, this.shown.length - 1)];
        if (at < 0 && event.key === 'ArrowUp') return true;
        event.preventDefault();
        if (target && target.button) { this.rove(target.button); target.button.focus(); }
        return true;
      }
      if ((event.key === 'Enter' || event.key === ' ') && active.matches('button')) { event.preventDefault(); if (!event.repeat) active.click(); }   // (a line or a button of the panel is pressed, never Next or pause)
      return true;   // (typing and Tab belong to the panel)
    },
  };

