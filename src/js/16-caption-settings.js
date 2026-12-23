//@ Section 16: liveCaptions methods for the settings, the shown line and the caption box (second half of 16-live-captions).
//@ inside: const liveCaptions = { ... } (from 16-live-captions; the object ends here)
//@ uses: CONFIG, stage, deck, storage, showToast, ui, sync, sendToPeer, readingView, captionBase, captionView, captionSpot, mergeCaptionWords, captionTranslation, microphone, transcriptKeeper, captionSizeOf, captionSizeStep, applyCaptionScale
//@ where: shared
    /** The silence (ms) after which the next words start a new line: chosen in Settings, else CONFIG.captions.newLineAfterMs. */
    pauseMs() { const saved = Number(this.saved().pauseMs); return saved >= 500 ? saved : CONFIG.captions.newLineAfterMs; },
    /** Forgets the words on show (and their translations): the next words start a new line. */
    newLine() { transcriptKeeper.cut(true); this.segments = []; this.finalText = ''; this.lineAt = 0; this.shownAt = 0; this.lineNo++; this.rolls = {}; captionTranslation.reset(); },
    /** True when the captions leave out hesitations such as um and euh (Settings › Live captions › Hide um and euh). */
    hidesFillers() { return !!this.saved().noFillers; },
    /** 'translated' when the presenter chose to show only the translations (Settings › Live captions), else ''. */
    only() { return this.saved().translatedOnly && captionTranslation.supported() && captionTranslation.targets().length ? 'translated' : ''; },   // (no translation ready yet, e.g. still downloading: the quiet dot, never the spoken words)
    /** Where the captions sit on the slide: 'bottom' (default) or 'top' (Settings › Live captions › Place). */
    placeChoice() { return this.saved().place === 'top' ? 'top' : 'bottom'; },
    /** The caption size chosen in Settings › Live captions or with the buttons and keys: 's', 'm' (default), 'l' or 'xl'. */
    sizeChoice() { return captionSizeOf(this.saved().size); },
    /** Takes the caption size one step smaller (-1) or bigger (1): saved, sent on, shown in the box and Settings, and said in a small toast. */
    stepSize(direction, fromButton = false) { this.setSize(captionSizeStep(this.sizeChoice(), direction), fromButton); },
    /** Keeps the caption size (s, m, l or xl) from the buttons, the keys or Settings; every caption box follows. */
    setSize(size, fromButton = false) {
      const next = captionSizeOf(size), name = ui('settings.captionsSize' + next.toUpperCase());
      this.save({ size: next }); applyCaptionScale(next); this.resend();
      const select = byId('captionsSize'); if (select) select.value = next;
      this.paintSizeLabel();
      const bar = stage.querySelector('.live-captions');
      if (bar && bar.classList.contains('is-shown') && bar.querySelector('.cap-tools')) { if (!fromButton) this.revealTools(bar, 2500); }   // (the size shows between the buttons: no toast far away)
      else showToast(ui('toast.captionSize', { size: name }));
    },
    /** Shows the A- and A+ buttons (with the size between them) for `ms`, then lets them fade. */
    revealTools(bar, ms = 4000) {
      bar.classList.add('is-tools'); clearTimeout(this.toolsTimer);
      this.toolsTimer = setTimeout(() => bar.classList.remove('is-tools'), ms);
    },
    /** Writes the chosen size's name between the A- and A+ buttons. */
    paintSizeLabel() {
      const label = stage.querySelector('.live-captions .cap-size');
      if (label) label.textContent = ui('settings.captionsSize' + this.sizeChoice().toUpperCase());
    },
    /** True while captions are on or on show (the keys for the size work then). */
    showing() { return this.on || deck.classList.contains('has-live-captions'); },
    /** The rows each language may take in the box: 1, or 2 (default; Settings › Live captions). */
    rowsChoice() { return Number(this.saved().rows) === 1 ? 1 : 2; },
    /** The choices Settings › Voice and captions puts back with its Reset (the transcript and the spoken Next stay as they are). */
    CHOICES: ['language', 'pauseMs', 'place', 'size', 'rows', 'noFillers', 'targets', 'translatedOnly'],
    /** Those choices as this browser keeps them now ({} when none). */
    choices() { const saved = this.saved(); return Object.fromEntries(this.CHOICES.filter(key => hasOwn(saved, key)).map(key => [key, saved[key]])); },
    /** Keeps exactly the choices `values` (one left out goes back to the start's), listens again when the language changed and shows the words in the new way. */
    async putChoices(values) {
      const language = this.language(), kept = this.saved();
      this.CHOICES.forEach(key => { delete kept[key]; });
      Object.assign(kept, values);
      storage.write(CONFIG.storageKeys.captions, Object.keys(kept).length ? kept : null);
      applyCaptionScale(this.sizeChoice()); this.paintSizeLabel();   // (the size on screen follows Reset and its Undo)
      if (this.language() !== language) {
        const was = this.on;
        if (was) this.stop();
        const token = this.startToken;
        await this.checkLocal();
        if (was && token === this.startToken) this.start();
      }
      captionTranslation.check();
      this.resend();
    },
    /** The part of `text` (in language `lang`) the box shows: rolled up in whole pieces (captionRoll), never a word at a time. */
    rolled(lang, text) {
      const roll = this.rolls[lang] = captionRoll(text, this.rolls[lang], CONFIG.captions.showWords, CONFIG.captions.rollWords);
      return roll.text;
    },
    /** Shows the line heard (with its translations, as captionView pairs them) here and in the other windows; it disappears after a moment of silence. */
    show(text) {
      this.shown = text;
      const showWords = CONFIG.captions.showWords;
      microphone.heard(mergeCaptionWords('', text, showWords));
      const lang = captionBase(this.language()), only = this.only(), pair = text ? captionTranslation.pair : null;
      const age = performance.now() - (pair ? pair.at : this.lineAt || performance.now());
      const view = captionView({ text, pair, targets: captionTranslation.ready().length, only, age, waitMs: CONFIG.captions.pairWaitMs, behind: !!pair && this.shownAt > pair.at });
      this.shownAt = !text ? 0 : view.text === text ? this.heardAt : pair && view.text === pair.source ? pair.at : this.shownAt;
      if (!transcriptKeeper.shown()) { this.clear(); return; }   // (Show captions on the slide is off: heard, translated and kept, never shown)
      const caption = { text: this.rolled('', view.text), lang, lines: view.lines.map(line => ({ lang: line.lang, text: this.rolled(line.lang, line.text) })), only, listening: view.listening, place: this.placeChoice(),
        line: this.lineNo, size: this.sizeChoice(), rows: this.rowsChoice(), langs: (only === 'translated' ? 0 : 1) + captionTranslation.ready().length };
      this.cleared = false;
      this.display(caption);
      sendToPeer('caption', caption);
      clearTimeout(this.viewTimer);
      if (text && view.text !== text && only !== 'translated') this.viewTimer = setTimeout(() => this.resend(), Math.max(30, CONFIG.captions.pairWaitMs - age + 10));   // (the newest words wait for their translation, at most pairWaitMs)
    },
    /** Takes the captions off the slide here and in the other windows (once: then nothing more is sent). */
    clear() {
      clearTimeout(this.viewTimer);
      if (this.cleared) return;
      this.cleared = true;
      this.display(null);
      sendToPeer('caption', {});
    },
    /** The words again with new translations (a translation arrived after them, a choice changed): only while they are on show or were
        heard less than CONFIG.captions.hideAfterMs ago (an old line never comes back, e.g. at the end of a download). */
    resend() {
      const bar = stage.querySelector('.live-captions'), fresh = performance.now() - this.heardAt < CONFIG.captions.hideAfterMs;
      if (this.on && this.shown && (fresh || (bar && bar.classList.contains('is-shown')))) this.show(this.shown);
    },
    /** Puts a caption in the bar of this window (also for a message from the other window). caption: { text (the original, '' none), hold (a
        narration's: it goes by itself), lines ([{ lang, text }] translations), lang, only ('' or 'translated'), listening (the quiet dot), place,
        line (the line's number: a new line may take a new place, the words of one line never jump), size ('s', 'm', 'l', 'xl'), rows (1 or 2 per language, 0 no limit: a narration's),
        langs (how many languages may show: the place keeps room for them) }. */
    display(caption) {
      const { text = '', hold = false, lines = [], lang = '', only = '', listening = false, place = 'bottom', line, size, rows = 0, langs = 1 } = caption || {};
      if (size) applyCaptionScale(size);   // (a message from the presenting window: this window follows its size)
      readingView.caption(caption || {});   // (the reading view shows them in big type)
      let bar = stage.querySelector('.live-captions');
      if (!bar) {
        bar = document.createElement('div');
        bar.className = 'live-captions';
        if (!sync.isAudience) { bar.append(this.sizeTools()); bar.addEventListener('click', () => this.revealTools(bar)); }   // (a tap shows the size buttons for a moment)
        stage.appendChild(bar);
      }
      const wasShown = bar.classList.contains('is-shown'), look = String(size || '') + String(rows);
      if (bar.dataset.look !== look) { bar.dataset.look = look; bar.dataset.rows = rows; }
      paintCaption(bar, text, lang, lines, only, listening);
      const shown = !!(text || (lines && lines.length) || listening), key = [line, place, look].join(' ');
      bar.classList.toggle('is-shown', shown);
      deck.classList.toggle('has-live-captions', shown);   // (the key hint pill steps aside)
      if (shown && !wasShown && this.introTools) { this.introTools = false; if (bar.querySelector('.cap-tools')) this.revealTools(bar); }   // (a start of captions: the size buttons show for 4 s, so people find them)
      if (shown && (!wasShown || bar.dataset.line !== key || this.outgrown(bar))) { bar.dataset.line = key; this.place(bar, place, langs); }   // (once per line: the box never jumps mid-sentence, unless it no longer fits its band)
      clearTimeout(this.hideTimer);
      if (shown && !hold) this.hideTimer = setTimeout(() => { bar.classList.remove('is-shown'); deck.classList.remove('has-live-captions'); }, CONFIG.captions.hideAfterMs);   // (hold: the narration's captions go away by themselves)
    },
    /** The small A- and A+ buttons of the caption box (shown on hover, focus or a tap; run-time only: the box is never saved). */
    sizeTools() {
      const tools = document.createElement('span');
      tools.className = 'cap-tools';
      tools.setAttribute('role', 'group');
      tools.setAttribute('aria-label', ui('captions.sizeTools'));
      [['\u2212', -1, 'captions.smaller'], ['', 0, ''], ['+', 1, 'captions.bigger']].forEach(([mark, step, key]) => {
        if (!step) { const label = document.createElement('span'); label.className = 'cap-size'; label.setAttribute('aria-hidden', 'true'); label.textContent = ui('settings.captionsSize' + this.sizeChoice().toUpperCase()); tools.append(label); return; }
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = 'A' + mark;
        button.setAttribute('aria-label', ui(key));
        button.title = ui(key);
        button.addEventListener('click', event => { event.stopPropagation(); this.stepSize(step, true); });
        tools.append(button);
      });
      return tools;
    },
    /** True when the bar sits in a band and grew taller than that band (a translation came under it): it is placed again. */
    outgrown(bar) { return /^band/.test(bar.dataset.spot || '') && bar.offsetHeight > this.bandRoom; },
    /** Puts the bar over the slide at the chosen place, or in the window's empty band above or below the slide when it fits there (captionSpot),
        with room for `langs` languages of the chosen rows. In a band the words are set larger (the slide's scale makes them tiny on a phone or a 4:3 screen). */
    place(bar, place, langs = 1) {
      const box = stage.getBoundingClientRect(), outer = (stage.parentElement || document.body).getBoundingClientRect();
      const scale = box.height / stage.offsetHeight || 1, zoomed = stage.classList.contains('is-zoomed') || stage.hasAttribute('data-step-zoomed');   // (a zoomed slide clips what is outside it)
      const free = zoomed ? { above: 0, below: 0 } : { above: (box.top - Math.max(outer.top, 0)) / scale, below: (Math.min(outer.bottom, window.innerHeight) - box.bottom) / scale };
      const room = deck.classList.contains('is-idle') ? 0 : 100 / scale;   // (the controls bar at the window's foot)
      const capScale = parseFloat(document.documentElement.style.getPropertyValue('--caption-scale')) || 1, font = parseFloat(getComputedStyle(bar).fontSize) / (parseFloat(bar.style.getPropertyValue('--cap-zoom')) || 1) / capScale * scale;   // (the words' size on screen at the slide's scale)
      const wanted = Math.min(28, Math.max(16, 0.032 * Math.min(window.innerWidth, window.innerHeight))) * capScale;   // (in a band the words are set to a size on screen, times the chosen size)
      bar.style.setProperty('--cap-zoom', String(Math.min(3 * capScale, Math.max(1, wanted / (font || wanted)))));
      bar.dataset.spot = place === 'top' ? 'band-top' : 'band-bottom';
      bar.classList.add('is-measuring');   // (each language at its full rows: the box at its tallest)
      const shownRows = Math.max(1, bar.querySelectorAll('.cap-text').length), height = bar.offsetHeight * Math.max(1, langs / shownRows);
      bar.classList.remove('is-measuring');
      const spot = captionSpot(place, free, height, room);
      if (!/^band/.test(spot)) bar.style.setProperty('--cap-zoom', String(Math.min(1.6 * capScale, parseFloat(bar.style.getPropertyValue('--cap-zoom')))));   // (over the slide the words stay readable on a phone too, but grow less so they leave the slide's own words)
      bar.dataset.spot = spot;
      const docked = deck.classList.contains('is-phone-view') && !deck.classList.contains('is-presenter');   // (a phone held upright: the words sit as a strip just above the Back / Next bar, never on the seam between slide and words)
      if (docked) {
        bar.dataset.dock = '1';
        bar.style.setProperty('--cap-dock', ((box.bottom - (window.innerHeight - 96)) / scale) + 'px');
        bar.classList.add('is-measuring');
        const tall = bar.offsetHeight, limit = 0.22 * window.innerHeight / scale;
        if (tall > limit && tall > 0) bar.style.setProperty('--cap-zoom', String(Math.max(0.3, parseFloat(bar.style.getPropertyValue('--cap-zoom')) * limit / tall)));
        const words = deck.querySelector(':scope > .phone-text');
        deck.style.setProperty('--cap-reserve', Math.max(28, Math.ceil((words ? words.getBoundingClientRect().bottom : window.innerHeight - 72) - (window.innerHeight - 96 - Math.min(tall, limit) * scale) + 8)) + 'px');   // (the phone words keep clear above the strip: the room it takes at its tallest)
        bar.classList.remove('is-measuring');
      } else delete bar.dataset.dock;
      if (!docked && !/^band/.test(spot)) {   // (over the slide: at most 40% of its height, so the big sizes never hide the picture; the size buttons go under the box when there is no room above it)
        bar.classList.add('is-measuring');
        const tall = bar.offsetHeight, limit = 0.4 * stage.offsetHeight;
        if (tall > limit && tall > 0) bar.style.setProperty('--cap-zoom', String(Math.max(0.3, parseFloat(bar.style.getPropertyValue('--cap-zoom')) * limit / tall)));
        bar.classList.remove('is-measuring');
      }
      bar.classList.remove('tools-below');
      if (!docked && (spot === 'bottom' || spot === '')) { const tools = bar.querySelector('.cap-tools'), top = bar.getBoundingClientRect().top; if (tools && top < (tools.offsetHeight + 8) * scale + Math.max(outer.top, 0)) bar.classList.add('tools-below'); }
      this.bandRoom = (place === 'top' ? free.above : free.below - room) - 16;
    },
  };
  applyCaptionScale(liveCaptions.sizeChoice());   // (this window's size, at start: a narration's caption box reads it too)
