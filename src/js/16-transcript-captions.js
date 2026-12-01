//@ Section 16: narratedTranscript and liveCaptions.
//@ uses: CONFIG, narratedLesson, narratedPlay, state, deck, showToast, settingsPanel, clamp (from 01-config, 16-lesson-paths, 16-booth-captions, 02-state, 03-helpers, 13-settings)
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
      button.addEventListener('click', () => this.toggle());
      const panel = this.panel = document.createElement('aside');
      panel.id = 'narratedTranscript';
      panel.className = 'narrated-transcript';
      panel.hidden = true;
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
      panel.addEventListener('touchend', event => event.stopPropagation());   // (a swipe in the panel is no slide change)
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
        if (index >= mainSlideCount && !extra) return;
        const lines = this.linesOf(scene);
        if (lines.length) entries.push({ scene, index, title: titleOf(scene), lines, extra, order: extra ? info.owner.get(index) + .5 + index / 10000 : index });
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
      const baked = scene.getAttribute('data-transcript');
      const raw = baked !== null
        ? baked.split('\n').map(text => { const found = /^@(\d+)\s+([\s\S]*)$/.exec(text); return found ? { step: Number(found[1]), text: found[2] } : { step: 0, text }; })
        : Array.from(scene.querySelectorAll('aside.speaker-notes p, aside.speaker-notes li')).map(item => ({ step: parseInt(item.getAttribute('data-note-step'), 10) || 0, text: item.textContent }));
      const top = stepsOf(scene);
      return raw.map(line => ({ start: null, text: line.text.replace(/\s+/g, ' ').trim(), step: clamp(line.step, 0, top), button: null })).filter(line => line.text);
    },

    /** The panel from the lines that match the search (all of them without one), the words found marked. */
    render() {
      const query = this.query.toLowerCase();
      this.body.textContent = '';
      this.shown = [];
      let count = 0;
      const list = document.createElement('ol');
      this.entries.forEach(entry => {
        const lines = entry.lines.filter(line => !query || line.text.toLowerCase().includes(query));
        entry.lines.forEach(line => { line.button = null; });
        if (!lines.length || (entry.extra && !narratedLesson.progress.seen.includes(entry.scene.dataset.name))) return;   // (extra help the viewer has not met is not in their transcript)
        const item = document.createElement('li');
        item.className = 'transcript-slide' + (entry.index === state.currentIndex ? ' is-current' : '');
        item.dataset.slide = String(entry.index);
        const heading = document.createElement('h3');
        heading.textContent = entry.extra ? ui('transcript.extraSlide', { title: entry.title }) : ui('transcript.slide', { number: entry.index + 1, title: entry.title });
        const sub = document.createElement('ul');
        lines.forEach(line => {
          const row = document.createElement('li');
          const button = line.button = document.createElement('button');
          button.type = 'button';
          button.className = 'transcript-line';
          button.tabIndex = -1;
          const time = document.createElement('time');   // (a line from the notes has no time: an empty one keeps the words in line)
          if (line.start !== null) time.textContent = Math.floor(line.start / 60) + ':' + String(Math.floor(line.start % 60)).padStart(2, '0'); else time.setAttribute('aria-hidden', 'true');
          button.appendChild(time);
          const words = document.createElement('span');
          this.mark(words, line.text, query);
          button.appendChild(words);
          button.addEventListener('click', () => this.jump(entry, line));
          row.appendChild(button);
          sub.appendChild(row);
          this.shown.push(line);
          count++;
        });
        item.append(heading, sub);
        list.appendChild(item);
      });
      this.body.appendChild(list);
      this.status.textContent = !this.entries.length ? ui('transcript.empty') : !query ? ui('transcript.hint') : count ? ui('transcript.matches', { count }) : ui('transcript.noMatches');
      const keep = this.currentLine;
      this.currentLine = null;
      this.setCurrent(keep);
      const first = this.currentLine && this.currentLine.button ? this.currentLine : this.shown[0];
      if (first && first.button) first.button.tabIndex = 0;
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
    /** Marks a line as the current one (aria-current) and keeps it in view. */
    setCurrent(line) {
      if (this.currentLine === line) return;
      if (this.currentLine && this.currentLine.button) this.currentLine.button.removeAttribute('aria-current');
      this.currentLine = line;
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
      if (line.start !== null && play.on && play.audio) {
        play.audio.currentTime = line.start;
        play.audioDone = false;
        play.finished = false;
        play.gapMs = 0;
        play.due = play.plan.steps.filter(time => time <= line.start + 0.05).length;
        play.pressed = state.step;
        if (!play.paused && !play.waiting && !narratedLesson.holdsAnswer(scene)) { const again = play.audio.play(); if (again && again.catch) again.catch(() => {}); }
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

    toggle() { if (this.opened) this.close(); else this.open(); },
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
      this.input.focus();
    },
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

  /* ---- Live captions ---- */
  const liveCaptions = {
    recognition: null,
    on: false,
    hideTimer: null,
    finalText: '',

    isSupported() { return !!(window.SpeechRecognition || window.webkitSpeechRecognition); },
    language() {
      const saved = storage.read(CONFIG.storageKeys.captions) || {};
      return typeof saved.language === 'string' ? saved.language : CONFIG.captions.languages[0].code;
    },
    saveLanguage(code) {
      storage.write(CONFIG.storageKeys.captions, { language: code });
      if (this.on) { this.stop(); this.start(); }
    },

    start() {
      if (this.on || sync.isAudience) return;
      if (!this.isSupported()) { showToast(ui('toast.captionsUnsupported')); return; }
      const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognition = this.recognition = new Recognition();
      recognition.lang = this.language();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.onresult = event => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const text = event.results[i][0].transcript;
          if (event.results[i].isFinal) this.finalText = (this.finalText + ' ' + text).trim();
          else interim += text;
        }
        const words = (this.finalText + ' ' + interim).trim().split(/\s+/);
        this.finalText = this.finalText.split(/\s+/).slice(-CONFIG.captions.keepWords).join(' ');
        this.show(words.slice(-CONFIG.captions.showWords).join(' '));
      };
      recognition.onerror = event => {
        const messages = { 'not-allowed': 'toast.captionsNoMicrophone', 'service-not-allowed': 'toast.captionsNoMicrophone', 'audio-capture': 'toast.captionsNoMicrophone',
          network: 'toast.captionsNoInternet', 'language-not-supported': 'toast.captionsLanguage' };
        if (messages[event.error]) { this.stop(); showToast(ui(messages[event.error])); }
      };
      // it stops by itself after a pause: start again, but give up when it keeps stopping at once
      let quickEnds = 0, startedAt = performance.now();
      recognition.onend = () => {
        if (!this.on) return;
        quickEnds = performance.now() - startedAt < 1500 ? quickEnds + 1 : 0;
        if (quickEnds >= CONFIG.captions.maxQuickRestarts) { this.stop(); showToast(ui('toast.captionsStopped')); return; }
        startedAt = performance.now();
        try { recognition.start(); } catch (e) { /* already started */ }
      };
      this.on = true;
      this.finalText = '';
      try { recognition.start(); } catch (e) { /* already started */ }
      settingsPanel.render();
    },
    stop() {
      this.on = false;
      if (this.recognition) {
        this.recognition.onend = null;
        try { this.recognition.stop(); } catch (e) { /* not running */ }
        this.recognition = null;
      }
      this.show('');
      if (settingsPanel.isOpen()) settingsPanel.render();
    },
    /** Shows the caption here and in the other window; it disappears after a moment of silence. */
    show(text) {
      this.display(text);
      sendToPeer('caption', { text });
    },
    /** Puts the text in the caption bar of this window (also called for a message from the other window). */
    display(text, hold) {
      readingView.caption(text, hold);   // (the reading view shows them in big type, round 34A)
      let bar = stage.querySelector('.live-captions');
      if (!bar) {
        bar = document.createElement('div');
        bar.className = 'live-captions';
        bar.setAttribute('aria-live', 'polite');
        stage.appendChild(bar);
      }
      bar.textContent = String(text || '');
      bar.classList.toggle('is-shown', !!text);
      clearTimeout(this.hideTimer);
      if (text && !hold) this.hideTimer = setTimeout(() => bar.classList.remove('is-shown'), CONFIG.captions.hideAfterMs);   // (hold: the narration's captions go away by themselves)
    },
  };
