//@ Section 12c: confidence monitor and teleprompter windows.
//@ uses: ui, slideHeadingOf, titleOf, presenter, deck, applyInterfaceTexts, peerWindow, sendToPeer, root, isDarkColor, currentScene, state, reducedMotionQuery, isTouchScreen, notesOf, shownLanguage, slidesNotEnglish, markInterface (from 04-texts, 10-timer, 02-state, 05-sync, 13-themes, 03-helpers, 04b-languages, 03c-interface)
//@ where: presenter-only
  /* ---- What the audience sees, as one small flag: on hold, white or black (confidence monitor, teleprompter, operator window) ---- */
  const audienceFlag = {
    TEXTS: { held: 'conf.held', white: 'conf.white', blank: 'conf.blank' },
    /** The flag's markup, with the window's own flag class. */
    html(className) { return '<span class="' + className + ' audience-flag" role="status" hidden></span>'; },
    /** 'held', 'white', 'blank', or '' while the audience sees the slide (the hold first: it covers the rest). */
    state(held) { return held ? 'held' : isWhite() ? 'white' : isBlank() ? 'blank' : ''; },
    /** Shows `state` in the flag inside `box`. */
    render(box, state) {
      const flag = box.querySelector('.audience-flag');
      flag.hidden = !state;
      flag.textContent = state ? ui(this.TEXTS[state]) : '';
    },
  };

  /* ---- The confidence monitor (view 'confidence') ---- */
  const confidenceMonitor = {
    box: null,
    data: null,          // the presenter's last confidence message
    receivedAt: 0,       // when it came (performance.now())
    askedAt: 0,          // when this window last asked the presenter for the state
    closedAt: 0,         // when the presenter's window was found closed (the clocks stand still from then on)
    openedAt: 0,         // when this window started (the clock of a monitor opened by hand)
    shown: {},           // what is on screen: the parts only change when their words do
    interval: 0,

    /** Builds the screen and keeps it up to date. */
    setUp() {
      this.openedAt = performance.now();
      const box = this.box = document.createElement('div');
      box.className = 'confidence';
      box.innerHTML =
        '<div class="conf-top">' +
          '<div class="conf-who"><div class="conf-count"></div><div class="conf-speaker" hidden><small data-ui="conf.speaker"></small><b></b></div></div>' +
          '<div class="conf-flags"><span class="conf-flag conf-flag-lost" role="status" hidden data-ui="conf.lost"></span>' + audienceFlag.html('conf-flag') + '</div>' +
          '<div class="conf-clock"><div class="conf-left"><b>--:--</b><small></small></div><div class="conf-elapsed"><b>00:00</b><small data-ui="conf.elapsed"></small></div></div>' +
        '</div>' +
        '<div class="conf-message" role="status" aria-live="assertive" hidden></div>' +
        '<div class="conf-main" role="main"><div class="conf-chapter" hidden></div><h1 class="conf-title"></h1><div class="conf-notes" hidden></div></div>' +
        '<div class="conf-next">' +
          '<div class="conf-next-text"><div class="conf-label"><span data-ui="presenter.nextLabel"></span><span class="conf-clicks" hidden></span></div><div class="conf-cue"></div></div>' +
          '<div class="conf-next-thumb still-slide"></div>' +
        '</div>';
      deck.appendChild(box);
      applyInterfaceTexts(box);
      window.addEventListener('resize', () => this.refresh());
      this.interval = setInterval(() => { this.askPresenter(); this.refresh(); }, 250);
      this.refresh();
    },
    /** Says "I am here" to the presenter when nothing came for 2 s: the presenter answers from its message handler with the state, also when its
        window is hidden and its own timers are slowed down to one tick a minute. */
    askPresenter() {
      const now = performance.now();
      if (now - Math.max(this.receivedAt, this.askedAt) < 2000 || !peerWindow()) return;
      this.askedAt = now;
      sendToPeer('presence');
    },
    /** The presenter's message: the timer, the speaker, the message to the speaker. */
    receive(payload) {
      this.data = payload;
      this.receivedAt = performance.now();
      this.refresh();
    },
    /** The theme's colours for the stage: a dark background always (a light theme is turned round), the accent only where it can be read. */
    colours() {
      const style = getComputedStyle(root);
      const read = token => style.getPropertyValue(token).trim();
      let back = read('--color-background'), text = read('--color-text');
      if (!isDarkColor(back)) [back, text] = [text, back];   // (a light theme: its dark variant, text and background turned round)
      const legible = colour => (colour && isDarkColor(colour) !== isDarkColor(back) ? colour : text);
      return { '--conf-bg': back, '--conf-fg': text, '--conf-accent': legible(read('--color-accent')), '--conf-rose': legible(read('--color-rose')), '--conf-teal': legible(read('--color-teal')) };
    },
    /** Sets a part's text only when it changed; true when it did. */
    put(name, value, apply) {
      if (this.shown[name] === value) return false;
      this.shown[name] = value;
      apply(value);
      return true;
    },
    /** The time in milliseconds a number from the presenter has now (the presenter's seconds run on here, so the clock never jumps). */
    now(value, direction) {
      if (this.data && !peerWindow()) this.closedAt = this.closedAt || performance.now(); else this.closedAt = 0;
      const gone = this.data && !this.data.paused ? (this.closedAt || performance.now()) - this.receivedAt : 0;   // (the clock goes on from the last state, as the presenter's does; it stops only when the presenter's window is gone)
      return value + direction * gone;
    },
    STALE_MS: 90000,   // no message of the presenter for this long (it answers every ~2 s, even when hidden): "Connection lost"
    /** True when the presenter's window is closed, or has said nothing for a long while. */
    stale() { return !!this.data && (!peerWindow() || performance.now() - this.receivedAt > this.STALE_MS); },
    /** Draws the confidence monitor from the latest state: slide, next slide, notes, time and message. */
    refresh() {
      const box = this.box, scene = currentScene();
      if (!box || !scene) return;
      const index = state.currentIndex;
      const colours = this.colours();
      this.put('colours', JSON.stringify(colours), () => Object.keys(colours).forEach(name => box.style.setProperty(name, colours[name])));
      // the slide
      this.put('count', isBackupSlide(index) ? slideCounterText(index) : ui('conf.slideOf', { number: slideNumberText(index), total: talkLength() }), text => { box.querySelector('.conf-count').textContent = text; });
      const title = slideHeadingOf(scene), chapter = titleOf(scene);   // (the slide's own heading large, its chapter small above it: Next shows the heading too)
      this.put('chapter', chapter !== title ? chapter : '', words => { const part = box.querySelector('.conf-chapter'); part.hidden = !words; part.textContent = words; });
      if (this.put('title', title + '|' + box.clientWidth + 'x' + box.clientHeight, () => { box.querySelector('.conf-title').textContent = title; })) this.fitTitle();
      const speaker = this.data ? this.data.speaker : '';
      this.put('speaker', speaker, name => {
        const part = box.querySelector('.conf-speaker');
        part.hidden = !name;
        part.querySelector('b').textContent = name;
      });
      this.refreshClock(box);
      // what the audience sees
      this.put('lost', this.stale(), lost => { box.querySelector('.conf-flag-lost').hidden = !lost; box.classList.toggle('is-stale', lost); });
      this.put('audience', audienceFlag.state(this.data && this.data.held), value => audienceFlag.render(box, value));
      // the message to the speaker
      const message = this.data ? this.data.message : '';
      this.put('message', message, text => {
        const part = box.querySelector('.conf-message');
        part.hidden = !text;
        part.textContent = text;
        part.classList.remove('is-new');
        if (text) { forceReflow(part); part.classList.add('is-new'); }
        this.shown.title = null;   // (the room for the title changed: it fits again at the next look)
      });
      this.refreshNext(box, index, scene);
    },
    /** The clock: time spent and, with a plan, the time left (red when over, amber in the last minute). */
    refreshClock(box) {
      const elapsed = this.data && this.data.elapsed !== null ? Math.max(0, this.now(this.data.elapsed, 1)) : performance.now() - this.openedAt;
      this.put('elapsed', formatDuration(elapsed), text => { box.querySelector('.conf-elapsed b').textContent = text; });
      const hasPlan = !!(this.data && this.data.hasPlan && this.data.leftMs !== null);
      const left = hasPlan ? this.now(this.data.leftMs, -1) : 0;
      const countdown = countdownText(left), over = hasPlan && countdown.over;
      this.put('left', hasPlan ? countdown.text + '|' + over + '|' + (left < 60000) : '', value => {
        const part = box.querySelector('.conf-left');
        part.hidden = !value;
        if (!value) return;
        const [text] = value.split('|');
        part.querySelector('b').textContent = text;
        part.querySelector('small').textContent = ui(over ? 'conf.over' : 'conf.left');
        part.classList.toggle('is-over', over);
        part.classList.toggle('is-low', !over && left < 60000);
      });
    },
    /** The next click, the next slide's picture and, when the presenter ticked "Show notes on the confidence monitor", the notes. */
    refreshNext(box, index, scene) {
      const stepsToCome = stepsLeft();
      const isLastClick = nextSlideIndex(index) < 0 && !stepsToCome;
      const nextOnly = !isLastClick && !stepsToCome && !agenda.cue() && nextSlideIndex(index) >= 0;   // (no click left: the label says Next, the line only names the slide, no "goes to")
      const cue = isLastClick ? ui(isBackupSlide(index) ? 'presenter.lastBackupSlide' : 'presenter.lastSlide') : (nextOnly ? slideNumberText(nextSlideIndex(index)) + '. ' + slideHeadingOf(scenes[nextSlideIndex(index)]) : (nextClickCue() || ui('cue.goesOn')));
      this.put('cue', cue + '|' + stepsToCome + '|' + isLastClick, () => {
        box.querySelector('.conf-cue').textContent = cue;
        const badge = box.querySelector('.conf-clicks');
        badge.hidden = !stepsToCome;   // (the cue above already says the slide goes on)
        badge.textContent = ui(clicksBadgeOf(stepsToCome, false).key, { clicks: stepsToCome });
      });
      const next = agenda.nextIndex() >= 0 ? agenda.nextIndex() : nextSlideIndex(index);
      const click = stepsToCome ? state.step + 1 : 0;   // the presenter view's rule: the next click while the slide has one, else the next slide
      this.put('preview', index + '|' + next + '|' + click + '|' + box.clientWidth, () => {
        const label = box.querySelector('.conf-next-text .conf-label [data-ui]'), key = click ? 'presenter.nextClickLabel' : 'presenter.nextLabel';
        if (label) { label.setAttribute('data-ui', key); label.textContent = ui(key); }
        this.drawPreview(next, click);
      });
      // the notes, only when the presenter ticked "Show notes on the confidence monitor"
      const showNotes = !!(this.data && this.data.showNotes);
      if (this.put('notes', showNotes + '|' + index + '|' + (showNotes ? notesOf(scene) : ''), () => this.drawNotes(showNotes, scene))) this.shown.title = null;
      if (showNotes) this.lightStep(state.step);
    },
    /** The title as large as fits its place (shrinks until it does). */
    fitTitle() {
      const title = this.box.querySelector('.conf-title'), room = this.box.querySelector('.conf-main');
      title.style.fontSize = '';
      let size = parseFloat(getComputedStyle(title).fontSize);
      for (let round = 0; round < 14 && title.scrollHeight > room.clientHeight * (this.shown.notes && this.shown.notes.startsWith('true') ? .5 : 1) + 1 && size > 28; round++) {
        size *= .9;
        title.style.fontSize = size + 'px';
      }
    },
    /** The next click or the next slide as a still copy in its box (or the end of the talk). */
    drawPreview(next, click) {
      const box = this.box.querySelector('.conf-next-thumb');
      box.replaceChildren();
      if (next < 0 && !click) {
        const end = document.createElement('div');
        end.className = 'conf-next-end';
        end.textContent = ui(isBackupSlide(state.currentIndex) ? 'presenter.lastBackupSlide' : 'presenter.endOfPresentation');
        box.appendChild(end);
        return;
      }
      const previewStage = document.createElement('div');
      previewStage.className = 'conf-next-stage';
      previewStage.appendChild(click ? makeStillCopy(state.currentIndex, click) : makeStillCopy(next, 0));   // (the next slide as it opens: no answers or later clicks)
      box.appendChild(previewStage);
      previewStage.style.transform = 'scale(' + box.clientWidth / CONFIG.stage.width + ')';
    },
    /** Shows the notes of `scene` in the confidence monitor, or hides them. */
    drawNotes(show, scene) {
      const part = this.box.querySelector('.conf-notes');
      part.hidden = !show;
      part.dataset.step = '';
      part.innerHTML = show ? notesOf(scene) || '<p class="notes-empty">' + escapeHtml(ui('conf.noNotes')) + '</p>' : '';
    },
    /** Lights the notes line of the current click. */
    lightStep(step) {
      const part = this.box.querySelector('.conf-notes');
      if (part.dataset.step === String(step)) return;
      part.dataset.step = step;
      part.querySelectorAll('[data-note-step]').forEach(line => line.classList.toggle('is-current-step', parseInt(line.dataset.noteStep, 10) === step));
    },
  };

  /* ---- The teleprompter (view 'prompter') ----
     More › Teleprompter… (or ?view=prompter): a window for the speaker with ONLY the passage to say now, in very large type
     (white on black), on top of the slide that the presenter shows. The passage is the speaker notes of the slide; a notes line
     with data-note-step="2" is said at click 2, a line without it goes with the click before it (click 0 at the start), and a
     slide with no tied lines shows all its notes at every click. The text scrolls by itself, so the last line is read when the
     time for the passage is nearly used: that time is the rehearsed average of the slide (Settings › Rehearsals), else its planned
     time, else the words at a reading pace; it is shared over the clicks by their words. Manual speed, mirror (for beam-splitter
     glass), size and side margins are kept in this browser. Space, Enter and PageDown pause or resume the scrolling in THIS window
     only (no key here moves a slide), so does a button in the presenter view; it answers the presenter's ping with its pause. */
  const prompter = {
    box: null,
    view: null,          // the clipped window of the text (mirrored as a whole)
    body: null,          // the lines of the passage; moved up by translateY
    data: null,          // the presenter's last confidence message (only to know that the presenter is there)
    receivedAt: 0,
    askedAt: 0,
    shown: {},           // what is on screen: the parts only change when their words do
    paused: false,
    position: 0,         // pixels the text has moved up
    range: 0,            // pixels it can move: the height of the passage less one line
    lineHeight: 100,
    budget: 0,           // seconds planned for this passage
    paceKey: '',         // 'prompter.paceRehearsed', 'prompter.pacePlanned' or 'prompter.paceReading'
    lastFrame: 0,
    voice: null,         // where the presenter's voice is: { key: 'slide|click', ratio, at } (the slides follow your voice, 16-voice-follow)
    settings: { scale: 1, margin: 6, mirror: false, auto: true, level: 5 },
    STALE_MS: 90000,   // as the confidence monitor: a busy presenter window may answer late
    KEY: DECK_ID + '-deck.prompter',

    /** The settings kept in this browser, each one checked. */
    load() {
      const saved = storage.read(this.KEY) || {};
      const number = (value, low, high, fallback) => (Number.isFinite(value) ? clamp(value, low, high) : fallback);
      this.settings = { scale: number(saved.scale, .5, 3, 1), margin: number(saved.margin, 0, 30, 6), mirror: saved.mirror === true, auto: saved.auto !== false, level: Math.round(number(saved.level, 1, 10, 5)) };
    },
    /** Keeps the teleprompter settings in this browser. */
    save() { storage.write(this.KEY, this.settings); },

    /** Builds the screen and keeps it going. */
    setUp() {
      this.load();
      const box = this.box = document.createElement('div');
      box.className = 'prompter';
      box.innerHTML =
        '<div class="pt-view" role="main"><div class="pt-body"></div></div><div class="pt-line" aria-hidden="true"></div>' +
        '<div class="pt-top"><span class="pt-where"></span><span class="pt-flag pt-flag-paused" role="status" hidden data-ui="prompter.paused"></span>' +
          '<span class="pt-flag pt-flag-lost" role="status" hidden data-ui="prompter.lost"></span>' + audienceFlag.html('pt-flag') + '<span class="pt-pace"></span></div>' +
        '<div class="pt-help" data-ui="' + (isTouchScreen() ? 'prompter.helpTouch' : 'prompter.help') + '"></div>';   // (a finger has no keys: one line, tap)
      deck.appendChild(box);
      applyInterfaceTexts(box);
      this.view = box.querySelector('.pt-view');
      this.body = box.querySelector('.pt-body');
      markInterface(box);   // (the prompter's own words are English; the notes it scrolls are the slides' language)
      if (slidesNotEnglish()) this.body.setAttribute('lang', shownLanguage());
      box.addEventListener('click', () => this.toggle());   // (a click or a tap in the window pauses too)
      box.addEventListener('pointerdown', () => this.showHelp());
      this.showHelp();
      window.addEventListener('resize', () => { this.shown.layout = null; this.refresh(); });
      setInterval(() => { this.askPresenter(); this.refresh(); }, 250);
      requestAnimationFrame(now => this.frame(now));
      this.applySettings();
      this.refresh();
    },
    /** Asks a presenter window that is hidden (its timers run once a minute) for a sign of life, as the confidence monitor does. */
    askPresenter() { confidenceMonitor.askPresenter.call(this); },
    /** The key help shows for 5 seconds (at the start, and after a key or a press), then fades. */
    showHelp() {
      this.box.classList.remove('is-help-gone');
      clearTimeout(this.helpTimer);
      this.helpTimer = setTimeout(() => this.box.classList.add('is-help-gone'), 5000);
    },
    /** The presenter's message (every second): the prompter only needs to know the presenter is there. */
    receive(payload) {
      this.data = payload;
      this.receivedAt = performance.now();
    },
    /** True when the presenter's window is closed, or has said nothing for a long while. */
    stale() { return !!this.data && (!peerWindow() || performance.now() - this.receivedAt > this.STALE_MS); },
    /** The presenter's live captions placed the voice at a line: the text follows it (instead of the clock) for a while. */
    follow(payload) { this.voice = { key: payload.index + '|' + payload.step, ratio: Number(payload.ratio) || 0, at: performance.now() }; },
    /** The place the voice asks for in pixels, or -1 when the voice was not heard on this passage lately. */
    voiceTarget() {
      const voice = this.voice;
      if (!voice || voice.key !== state.currentIndex + '|' + state.step || performance.now() - voice.at > 15000) return -1;
      return Math.min(this.range, voice.ratio * (this.range + this.lineHeight));
    },
    /** What the presenter's ping gets back: whether the scrolling is paused. */
    answer() { return { paused: this.paused }; },
    /** A command of the presenter view's button: 'toggle', 'pause', 'resume' or 'restart'. */
    command(payload) {
      const what = payload && payload.command;
      if (what === 'toggle') this.toggle();
      else if (what === 'pause' || what === 'resume') this.setPaused(what === 'pause');
      else if (what === 'restart') this.restart();
    },
    /** Pauses or resumes the teleprompter. */
    toggle() { this.setPaused(!this.paused); },
    /** Pauses or resumes the teleprompter and tells the presenter. */
    setPaused(paused) {
      this.paused = !!paused;
      setTimeout(() => sendToPeer('prompter-ack', { paused: this.paused }), 0);   // (the presenter's button follows this answer; after the message that asked has been handled)
      this.box.querySelector('.pt-flag-paused').hidden = !this.paused;
      this.box.classList.toggle('is-paused', this.paused);
    },
    /** The passage starts again from its first line. */
    restart() { this.position = 0; this.paint(); },

    /** The keys of this window; true when the key was used. No key moves a slide: this window follows the presenter. */
    onKey(event) {
      if (!this.box || event.ctrlKey || event.metaKey || event.altKey) return false;
      this.showHelp();
      const key = event.key, settings = this.settings;
      let used = true;
      if (key === ' ' || key === 'Enter' || key === 'PageDown') this.toggle();
      else if (key === 'PageUp' || key === 'Home') this.restart();
      else if (key === 'ArrowUp' || key === 'ArrowDown') { this.position = clamp(this.position + (key === 'ArrowDown' ? 1 : -1) * this.lineHeight, 0, this.range); this.paint(); }
      else if (key === '+' || key === '=') settings.scale = Math.round(Math.min(3, settings.scale + .1) * 10) / 10;
      else if (key === '-' || key === '_') settings.scale = Math.round(Math.max(.5, settings.scale - .1) * 10) / 10;
      else if (key === ']') settings.margin = Math.min(30, settings.margin + 2);
      else if (key === '[') settings.margin = Math.max(0, settings.margin - 2);
      else if (key === 'm' || key === 'M') settings.mirror = !settings.mirror;
      else if (key === 'a' || key === 'A') settings.auto = !settings.auto;
      else if (key === '.' || key === ',') { settings.auto = false; settings.level = clamp(settings.level + (key === '.' ? 1 : -1), 1, 10); }
      else used = false;
      if (!used) return false;
      event.preventDefault();
      this.save();
      this.applySettings();
      return true;
    },
    /** Size, margins and mirror on the screen, and the passage laid out again (it keeps its place by proportion). */
    applySettings() {
      const settings = this.settings;
      this.box.style.setProperty('--pt-scale', settings.scale);
      this.box.style.setProperty('--pt-margin', settings.margin + 'vw');
      this.view.classList.toggle('is-mirrored', settings.mirror);
      this.box.classList.toggle('is-mirrored', settings.mirror);   // (the reading mark goes to the other side)
      this.shown.layout = null;
      this.refresh();
    },

    /** The words of a passage and of the whole notes: the lines said at click `step`. */
    passageOf(scene, step) {
      const notes = scene.querySelector('.speaker-notes');
      const parts = [], tip = node => node.nodeType === 1 && node.hasAttribute('data-sample');   // (a starter's example tip is not read out)
      const loose = node => (node.nodeType === 3 ? !!node.textContent.trim() : /^(a|abbr|b|cite|code|em|i|kbd|mark|q|s|small|span|strong|sub|sup|u)$/.test(node.localName));
      let line = null;   // (words outside a paragraph are read out too, in their place: they make a line of their own)
      Array.from(notes ? notes.childNodes : []).forEach(node => {
        if (node.nodeType === 8 || tip(node)) return;
        if (loose(node) || (line && node.nodeType === 3)) { if (!line) { line = document.createElement('p'); parts.push(line); } line.appendChild(node.cloneNode(true)); return; }
        if (node.nodeType !== 1) return;
        line = null;
        if (node.localName !== 'br') parts.push(node);
      });
      let current = 0, tied = false;
      const lines = parts.map(part => {
        if (part.hasAttribute('data-note-step')) { current = parseInt(part.getAttribute('data-note-step'), 10) || 0; tied = true; }
        return { part, step: current, words: (part.textContent.match(/\S+/g) || []).length };
      });
      const chosen = tied ? lines.filter(line => line.step === step) : lines;
      return { parts: chosen.map(line => line.part), words: chosen.reduce((sum, line) => sum + line.words, 0), totalWords: lines.reduce((sum, line) => sum + line.words, 0), hasNotes: !!lines.length };
    },
    /** Seconds for a passage: the slide's rehearsed average, else its planned time, shared by words; else the words at 150 a minute. */
    budgetOf(scene, index, passage) {
      const measured = runSafely('prompter pace', () => rehearsals.measured(rehearsals.saved())[scene.dataset.name], null);
      let slideSeconds = 0, key = 'prompter.paceReading';
      if (measured && measured.planCount) { slideSeconds = measured.planMs / 1000; key = 'prompter.paceRehearsed'; }
      else if (timePlan.seconds[index] > 0) { slideSeconds = timePlan.seconds[index]; key = 'prompter.pacePlanned'; }
      const share = passage.totalWords ? passage.words / passage.totalWords : 1;
      let seconds = slideSeconds ? slideSeconds * share : 0;
      if (!seconds) { seconds = passage.words / 2.5; key = 'prompter.paceReading'; }
      return { seconds: Math.max(4, seconds), key };
    },
    /** Pixels a second: the rest of the text over the time for the passage (auto), or the chosen lines a minute (manual). */
    speed() {
      if (this.settings.auto) return this.range / Math.max(3, this.budget * .85);
      return this.settings.level * .1 * this.lineHeight;
    },
    /** One animation frame: the text moves on unless paused. */
    frame(now) {
      requestAnimationFrame(next => this.frame(next));
      const seconds = this.lastFrame ? Math.min(.25, (now - this.lastFrame) / 1000) : 0;
      this.lastFrame = now;
      if (this.paused || this.range <= 0 || !seconds) return;
      const target = this.voiceTarget();
      if (target >= 0) this.position = reducedMotionQuery.matches ? target : this.position + (target - this.position) * Math.min(1, seconds * 3);   // (the voice leads: glide to its line, or jump with reduced motion)
      else this.position = Math.min(this.range, this.position + this.speed() * seconds);
      this.paint();
    },
    /** Moves the text to the scroll position. */
    paint() { this.body.style.transform = 'translateY(' + -Math.round(this.position) + 'px)'; },
    /** Sets a part only when its value changed; true when it did. */
    put(name, value, apply) {
      if (this.shown[name] === value) return false;
      this.shown[name] = value;
      apply(value);
      return true;
    },
    /** Looks at the slide and click the window is on: a new passage when they changed, the words of the corner. */
    refresh() {
      const scene = currentScene(), box = this.box;
      if (!scene || !box) return;
      const index = state.currentIndex, step = state.step;
      const passageKey = index + '|' + step + '|' + notesOf(scene);
      const changed = this.put('passage', passageKey, () => this.showPassage(scene, index, step));
      const resized = this.put('layout', box.clientWidth + 'x' + box.clientHeight + '|' + this.settings.scale + '|' + this.settings.margin + '|' + this.body.offsetHeight, () => {});
      if (changed || resized) this.measure();
      const clicks = stepsOf(scene);
      const where = isBackupSlide(index)   // (a backup slide is named as the presenter view names it)
        ? slideCounterText(index) + (clicks ? ' · ' + (step ? ui('notebook.click', { number: step }) : ui('rehearse.clickStart')) : '')
        : ui(clicks ? (step ? 'prompter.whereClick' : 'prompter.whereStart') : 'prompter.where', { number: slideNumberText(index), total: talkLength(), step });
      this.put('where', where, text => { box.querySelector('.pt-where').textContent = text; });
      const pace = this.settings.auto ? ui(this.paceKey, { time: formatMinutesSeconds(Math.round(this.budget)) }) : ui('prompter.paceManual', { level: this.settings.level });
      this.put('pace', pace + '|' + this.settings.mirror, () => { box.querySelector('.pt-pace').textContent = pace + (this.settings.mirror ? ' · ' + ui('prompter.mirrored') : ''); });
      this.put('lost', this.stale(), lost => { box.querySelector('.pt-flag-lost').hidden = !lost; });
      this.put('audience', audienceFlag.state(this.data && this.data.held), value => audienceFlag.render(box, value));
    },
    /** Puts the passage of this slide and click on the screen. */
    showPassage(scene, index, step) {
      const passage = this.passageOf(scene, step);
      const lines = passage.parts.map(part => { const copy = part.cloneNode(true); copy.removeAttribute('data-note-step'); copy.classList.remove('is-current-step'); return copy; });
      if (!lines.length) {
        const empty = document.createElement('p');
        empty.className = 'pt-empty';
        empty.textContent = ui(passage.hasNotes ? 'prompter.nothingHere' : 'prompter.noNotes');
        lines.push(empty);
      }
      this.body.replaceChildren(...lines);
      this.position = 0;
      this.range = 0;
      const budget = this.budgetOf(scene, index, passage);
      this.budget = passage.words ? budget.seconds : 0;
      this.paceKey = budget.key;
      this.shown.pace = null;
    },
    /** How far the text can move (the height of the lines, without the padding, less one line); the place is kept by proportion when the type or the window changed. */
    measure() {
      const before = this.range > 0 ? this.position / this.range : 0;
      this.lineHeight = parseFloat(getComputedStyle(this.body).lineHeight) || 100;
      const style = getComputedStyle(this.body), last = this.body.lastElementChild;   // (the padding above and below is not text: only the lines count)
      const textHeight = last ? last.offsetTop + last.offsetHeight - (parseFloat(style.paddingTop) || 0) : 0;
      this.range = Math.max(0, textHeight - this.lineHeight);
      this.position = clamp(before * this.range, 0, this.range);
      this.paint();
    },
  };
