//@ Section 10: rehearsalCoach, the Presenter Coach: speech recognised on this computer during a rehearsal (pace, filler words, slide read aloud, long pauses, silent slides), its report lines and the live pace hint.
//@ uses: storage, CONFIG, hasOwn, rehearsals, liveCaptions, onDeviceLocale, microphone, releaseMicrophone, captionBase, readingText, scenes, presenter, showToast, announce, ui, addNode, captionLanguageLabel, speechModelApi, presenterTimer (from 03-helpers, 01-config, 10-rehearsals, 16-live-captions, 16-microphone, 16c-reading-text, 02-state, 03c-interface, 04-texts, 16-model-helpers, 03-helpers-data, 10-timer)
//@ where: shared
  /* ---- Presenter Coach ----
     With Coach on (Settings › Rehearsals, or Coach in the presenter view's More list; off by default), a rehearsal also listens:
     the browser recognises the speech ON THIS COMPUTER only (processLocally, Chrome and Edge; nothing leaves the computer), in the
     language of the slides (<html lang>), with the chosen microphone. While live captions run, the coach reads their words instead
     of starting a second recognition. Per slide it keeps the number of words, the long pauses and, at the end, the filler words and how
     much of the slide's text was read aloud; the words themselves are never kept. The counts go into the kept rehearsal (localStorage,
     like the times); the Rehearsals report shows words a minute against a calm band, fillers, slides read aloud, long pauses and slides
     without speech. "Show a pace hint" adds a small Slow down / A little faster note by the presenter timer. */
  // Filler words. A hesitation (um, uh, eh, ehm, euh, uhm, hmm, also stretched: "ehhm", "hmmm") always counts, in any language.
  // An ordinary word (so, dus, du coup...) counts only when it stands alone between pauses: a phrase of the recognition, or between signs, of just that word.
  // ("mm" alone is not one: millimetres.)
  const COACH_HESITATION = /^(?:u+[hm]+|e+h+m*|e+u+h+|h+e+u+|h+m+|m{3,}|e+r+m+)$/;
  // Hesitations as one language's recognition writes them (Chrome writes a Flemish "eh" as "iha"); whole words only.
  const COACH_HESITATION_WORDS = { nl: ['iha'] };
  /** True when `word` (lower case) is a hesitation: COACH_HESITATION in any language, or one of COACH_HESITATION_WORDS of `language`. */
  function coachHesitation(word, language) { return COACH_HESITATION.test(word) || (COACH_HESITATION_WORDS[captionBase(language || '')] || []).includes(word); }
  const COACH_FILLERS = {
    nl: ['dus', 'eigenlijk', 'zeg maar', 'gewoon', 'weet je', 'nou'],
    fr: ['ben', 'bah', 'bon', 'du coup', 'en fait', 'voila', 'genre', 'quoi'],
    en: ['so', 'like', 'you know', 'basically', 'actually', 'well', 'i mean'],
  };
  /** The words of a text: lower case, without accents or signs ("Voilà, l’idée!" -> voila, l'idee). */
  function coachWords(text) {
    return foldAccents(String(text || '').toLowerCase()).replace(/[’`]/g, "'").split(/[^\p{L}\p{N}']+/u).filter(Boolean);
  }
  /** The filler words of `language` ('nl-BE', 'fr', ...) in a spoken text whose phrases (pauses) are lines or signs: { filler: count }. */
  function coachFillers(text, language) {
    const found = {}, alone = COACH_FILLERS[captionBase(language)] || [], add = word => { found[word] = (found[word] || 0) + 1; };
    String(text || '').split(/[\n,.;:!?…]+/).forEach(phrase => {
      const rest = [];
      coachWords(phrase).forEach(word => { if (coachHesitation(word, language)) add(word.replace(/(.)\1+/g, '$1')); else rest.push(word); });   // ("ehhm" -> "ehm")
      const said = rest.join(' ');
      if (alone.includes(said)) add(said);
    });
    return found;
  }
  /** A spoken text without its hesitations (um, euh, ehm: coachHesitation, in any language, and those of `language`), for captions that leave them out; a sign after one stays ("d’économies, euh, en moyenne." -> "d’économies, en moyenne."). */
  function withoutFillers(text, language) {
    const kept = [];
    let capital = false;   // (a hesitation that started a sentence: the next word takes its capital, "Euh, bonjour" -> "Bonjour")
    const tokens = String(text || '').split(/\s+/).filter(Boolean);
    tokens.forEach((token, at) => {
      const found = /^([^\p{L}]*)(\p{L}+)([^\p{L}]*)$/u.exec(token), phrase = found && /^eh$/i.test(found[2]) && !found[3] && /^(bien|oui|non|ben|voil[aà]|quoi)\b/i.test(tokens[at + 1] || '');   // (French "eh bien", "eh oui": words, not a hesitation)
      if (!found || phrase || !coachHesitation(found[2].toLowerCase(), language)) { kept.push(capital ? token.replace(/\p{L}/u, letter => letter.toUpperCase()) : token); capital = false; return; }
      if (/^\p{Lu}/u.test(found[2]) && (!kept.length || /[.!?…]$/.test(kept[kept.length - 1]))) capital = true;
      const end = found[3].replace(/[,;:]/g, '');   // (a full stop, ? or ! after it ends the words before it)
      if (end && kept.length && !/[.!?…]$/.test(kept[kept.length - 1])) kept[kept.length - 1] = kept[kept.length - 1].replace(/[,;:]$/, '') + end;
    });
    return kept.join(' ');
  }
  /** The caption line heard without hesitations: the final words and the interim ones, but the interim's last word as it is (a word still
      being spoken, "eh" that becomes "eerste": taken out and back it would flicker); the last `keep` words. `language`: the one spoken. */
  function withoutFillersHeard(finalText, interim, keep, language) {
    const words = String(interim || '').trim().split(/\s+/).filter(Boolean), last = words.pop() || '';
    return mergeCaptionWords(withoutFillers(String(finalText || '') + ' ' + words.join(' '), language), last, keep);
  }
  /** Words a minute: `words` over `ms` less the long pauses `pauseMs` (at least a second); 0 when nothing was said. */
  function coachWpm(words, ms, pauseMs) {
    const talkMs = Math.max(1000, (Number(ms) || 0) - (Number(pauseMs) || 0));
    return words > 0 ? Math.round(words * 60000 / talkMs) : 0;
  }
  /** 'slow', 'calm' or 'fast' against the calm band [low, high] words a minute; '' with fewer than `minWords` words. */
  function coachPace(wpm, words, band, minWords) {
    if (words < minWords) return '';
    return wpm < band[0] ? 'slow' : wpm > band[1] ? 'fast' : 'calm';
  }
  /** How much of the slide's text was read aloud: the share of its runs of three words that were said (0 to 1; 0 for a slide of fewer than `minRuns` runs). */
  function coachOverlap(slideText, spokenText, minRuns = 4) {
    const runsOf = words => { const runs = new Set(); for (let i = 0; i + 2 < words.length; i++) runs.add(words.slice(i, i + 3).join(' ')); return runs; };
    const slide = runsOf(coachWords(slideText));
    if (slide.size < minRuns) return 0;
    const said = runsOf(coachWords(spokenText));
    let hit = 0;
    slide.forEach(run => { if (said.has(run)) hit++; });
    return Math.round(hit / slide.size * 100) / 100;
  }
  /** "eh 3, dus 1": the fillers of { filler: count }, most first ('' when none). */
  function coachFillerList(fillers) {
    return Object.entries(fillers || {}).sort((a, b) => b[1] - a[1]).map(([word, count]) => word + ' ' + count).join(', ');
  }

  const rehearsalCoach = {
    recognition: null,
    stream: null,         // the chosen microphone, given to the recognition (microphone.forSpeech)
    listening: false,     // a rehearsal is being coached
    asking: 0,            // counts the starts: an answer that comes after its rehearsal ended is dropped
    lang: '',
    locale: '',
    slides: {},           // per slide name, while the rehearsal runs: { text, words, pauses, pauseMs, longestMs }
    heardAt: 0,           // when words were last heard (or the slide came): a long gap is a pause
    startedAt: 0,
    recent: [],           // [when, words] of the last words: the live pace
    hintTimer: 0,

    /** The coach's choices in this browser: { on, hint }. */
    options() { return { on: false, hint: false, ...(storage.read(CONFIG.storageKeys.rehearseCoach) || {}) }; },
    /** Saves a change of the coach options and redraws the rehearsal button. */
    setOption(patch) { storage.write(CONFIG.storageKeys.rehearseCoach, { ...this.options(), ...patch }); rehearsals.renderButton(); },
    /** Coach in the presenter view's More list: on or off for the next rehearsal, and says so. */
    toggleWanted() {
      const on = !this.options().on;
      this.setOption({ on });
      showToast(ui(on ? 'coach.on' : 'coach.off'));
    },
    /** The language name for messages ("Nederlands"). */
    languageName(lang) { return captionLanguageLabel(CONFIG.captions.languages, lang, true); },

    /** A rehearsal starts (rehearsals.start): when the coach is on and the language runs on this computer, it listens. */
    async begin() {
      this.end(false);
      if (!this.options().on) return;
      const Recognition = liveCaptions.Recognition(), lang = document.documentElement.lang || 'en', language = this.languageName(lang);
      if (!liveCaptions.canRunLocally()) { rehearsals.note(ui('coach.unsupported')); return; }
      const ticket = ++this.asking;
      const { best } = await onDeviceLocale(Recognition, lang);
      if (ticket !== this.asking || !rehearsals.run) return;
      if (!best || best.state !== 'available') {
        const download = best && ['downloadable', 'downloading', 'unknown'].includes(best.state) ? { label: ui(best.state === 'unknown' ? 'models.tryDownloadName' : 'captions.download', { language, name: language }), run: () => this.install(Recognition, best.locale, language) } : null;
        rehearsals.note(ui(best ? 'coach.notInstalled' : 'coach.unavailable', { language }), download);
        return;
      }
      Object.assign(this, { lang, locale: best.locale, slides: {}, recent: [], listening: true, heardAt: rehearsals.place ? presenterTimer.elapsedMs() : 0, startedAt: performance.now() });
      this.hintTimer = setInterval(() => this.renderHint(), 2000);   // (the hint goes when the voice stops)
      if (!liveCaptions.on) await this.openAndListen();
      if (ticket !== this.asking) return;
      rehearsals.note(ui('coach.listening', { language }));
    },
    /** Live captions went on or off during a rehearsal: the coach reads their words, or listens itself again (never two recognitions, never none). */
    async captionsChanged() {
      if (!this.listening) return;
      if (liveCaptions.on) { this.quiet(); releaseMicrophone(this.stream); this.stream = null; return; }
      if (!this.recognition) await this.openAndListen();
    },
    /** Opens the microphone (when speech takes it) and listens; both are dropped when the rehearsal ended or restarted, or something else listens, meanwhile. */
    async openAndListen() {
      const ticket = this.asking;
      const stream = microphone.forSpeech() ? await microphone.open() : null;
      if (ticket !== this.asking || !this.listening || liveCaptions.on || this.recognition) { releaseMicrophone(stream); return; }
      releaseMicrophone(this.stream);
      this.stream = stream;
      this.listen();
    },
    /** Downloads the language for this computer (a press on the message's button). */
    async install(Recognition, locale, language) {
      let done = false;
      try { done = (await speechModelApi(Recognition).install(locale)) !== false; } catch (error) { done = false; }   // (new or old names: speechModelApi)
      showToast(ui(done ? 'coach.downloaded' : 'coach.downloadFailed', { language }));
    },
    /** (Re)starts the recognition on this computer; it stops by itself after a silence and starts again. */
    listen() {
      this.quiet();
      const recognition = this.recognition = new (liveCaptions.Recognition())();
      recognition.lang = this.locale;
      speechModelApi(liveCaptions.Recognition()).setLocal(recognition, true);
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.onresult = event => {
        if (liveCaptions.on) return;   // (the captions feed the coach themselves)
        let added = '', interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          if (event.results[i].isFinal) added += ' ' + event.results[i][0].transcript;
          else interim += event.results[i][0].transcript;
        }
        this.heard(added, interim);
      };
      recognition.onerror = event => {
        if (['no-speech', 'aborted'].includes(event.error) || recognition !== this.recognition) return;
        showToast(ui(['not-allowed', 'audio-capture'].includes(event.error) ? 'coach.noMicrophone' : 'coach.stopped'));
        this.end(false);
      };
      recognition.onend = () => { if (recognition === this.recognition && this.listening) setTimeout(() => { if (recognition === this.recognition && this.listening) this.listen(); }, 250); };
      const track = this.stream && this.stream.getAudioTracks()[0];
      try { if (track && track.readyState === 'live') recognition.start(track); else recognition.start(); }
      catch (error) {
        releaseMicrophone(this.stream);   // (refused: the default microphone listens, so the chosen one is let go)
        this.stream = null;
        try { recognition.start(); } catch (again) {
          if (again.name !== 'InvalidStateError') { showToast(ui('coach.stopped')); this.end(false); }   // (InvalidStateError: already started)
        }
      }
    },
    /** Ends the recognition that runs (without starting it again). */
    quiet() {
      const old = this.recognition;
      this.recognition = null;
      if (!old) return;
      old.onend = old.onresult = old.onerror = null;
      try { old.abort(); } catch (error) { /* not running */ }
    },
    /** The record of one slide in this rehearsal. */
    slideOf(name) {
      if (!hasOwn(this.slides, name)) this.slides[name] = { text: '', words: 0, pauses: 0, pauseMs: 0, longestMs: 0 };
      return this.slides[name];
    },
    /** A silence (in talk time: pauses of the clock are left out) since the last words (or since the slide came) as long as CONFIG.coach.longPauseMs is a long pause on `slide`. */
    notePause(slide, now) {
      const gap = now - this.heardAt;
      if (gap < CONFIG.coach.longPauseMs) return;
      slide.pauses++;
      slide.pauseMs += gap;
      slide.longestMs = Math.max(slide.longestMs, gap);
    },
    /** Words were recognised (final `added`, still-changing `interim`): they count on the slide being timed. */
    heard(added, interim) {
      if (!this.listening || !rehearsals.place || presenterTimer.paused || !(String(added).trim() || String(interim).trim())) return;   // (a paused clock: nothing counts)
      const now = presenterTimer.elapsedMs(), slide = this.slideOf(rehearsals.place.name);
      this.notePause(slide, now);
      this.heardAt = now;
      const words = coachWords(added).length;
      if (!words) return;
      slide.words += words;
      slide.text += '\n' + added.trim();   // (one line per phrase: a filler word alone on a line stood between pauses)
      this.recent.push([performance.now(), words]);
      this.renderHint();
    },
    /** Another slide comes (rehearsals.follow): the silence at the end of the last one counts there, the new one starts its own. */
    moved() {
      if (!this.listening || !rehearsals.place) return;
      this.notePause(this.slideOf(rehearsals.place.name), presenterTimer.elapsedMs());
      this.heardAt = presenterTimer.elapsedMs();
    },
    /** The rehearsal ends: stops listening; with keep, what was heard per slide: { lang, slides: { name: { words, fillers, pauses, pauseMs, longestMs, read } } } (null when the coach did not listen). */
    end(keep) {
      const was = this.listening;
      if (was && keep && rehearsals.place) this.moved();
      this.listening = false;
      this.asking++;
      this.quiet();
      releaseMicrophone(this.stream);
      this.stream = null;
      clearInterval(this.hintTimer);
      this.recent = [];
      this.renderHint();
      if (!was || !keep) return null;
      const slides = {};
      Object.keys(this.slides).forEach(name => {
        const slide = this.slides[name];
        slides[name] = { words: slide.words, fillers: coachFillers(slide.text, this.lang), pauses: slide.pauses, pauseMs: Math.round(slide.pauseMs), longestMs: Math.round(slide.longestMs), read: slide.words ? coachOverlap(this.slideText(name), slide.text) : 0 };
      });
      this.slides = {};
      return { lang: this.lang, slides };
    },
    /** The words of a slide as the audience reads them (title and text, no notes). */
    slideText(name) {
      const scene = scenes.find(one => one.dataset.name === name);
      if (!scene) return '';
      const reading = readingText.read(scene, false), holder = document.createElement('template');
      holder.innerHTML = reading.html;
      return reading.title + ' ' + holder.content.textContent;
    },
    /** The small pace note by the presenter timer ("Slow down a little"), when asked for and the last half minute was outside the calm band. */
    renderHint() {
      const hint = presenter.panel && presenter.panel.querySelector('.presenter-coach-hint');
      if (!hint) return;
      const now = performance.now(), windowMs = CONFIG.coach.hintWindowMs;
      this.recent = this.recent.filter(([at]) => now - at <= windowMs);
      const words = this.recent.reduce((sum, [, count]) => sum + count, 0), span = Math.min(windowMs, Math.max(10000, now - this.startedAt));
      const pace = this.listening && this.options().hint && presenterTimer.elapsedMs() - this.heardAt < 5000 ? coachPace(Math.round(words * 60000 / span), words, CONFIG.coach.calmWpm, CONFIG.coach.hintWords) : '';
      const text = !pace || pace === 'calm' ? '' : ui(pace === 'fast' ? 'coach.hintFast' : 'coach.hintSlow');
      hint.hidden = !text;
      if (hint.textContent === text) return;
      hint.textContent = text;
      if (text) announce(text, true);   // (a screen reader says a new hint once, not every two seconds)
    },

    /* ---- The report (rehearsals.renderView) ---- */
    /** True when a slide's coach record `coach` (of a visit of `ms`) is worth reporting: words were heard, or it was more than a pass through. */
    counts(coach, ms) { return !!coach && (coach.words > 0 || Number(ms) >= rehearsals.passMs); },
    /** The text of a pace: "142 words a minute (calm)". */
    paceText(wpm, words) {
      const pace = coachPace(wpm, words, CONFIG.coach.calmWpm, CONFIG.coach.minWords);
      return ui('coach.wpm', { wpm }) + (pace ? ' (' + ui('coach.pace.' + pace) + ')' : '');
    },
    /** The coach's summary of the picked run `run` in `holder`: pace against the calm band, fillers, slides read aloud, long pauses, silent slides. */
    renderRun(holder, run) {
      if (!run.coach) return;
      const coached = Object.keys(run.slides).map(name => ({ ms: Number(run.slides[name].ms) || 0, coach: run.slides[name].coach })).filter(item => this.counts(item.coach, item.ms));
      const spoken = coached.filter(item => item.coach.words > 0), sum = (list, valueOf) => list.reduce((total, item) => total + valueOf(item), 0);
      const words = sum(spoken, item => item.coach.words), fillers = {};
      spoken.forEach(item => Object.entries(item.coach.fillers || {}).forEach(([word, count]) => { fillers[word] = (fillers[word] || 0) + count; }));
      const box = addNode(holder, 'div', 'rehearsal-coach');
      addNode(box, 'b', '', ui('coach.title', { low: CONFIG.coach.calmWpm[0], high: CONFIG.coach.calmWpm[1] }));
      const list = addNode(box, 'ul');
      const line = text => addNode(list, 'li', '', text);
      if (!words) { line(ui('coach.nothingHeard')); return; }
      line(this.paceText(coachWpm(words, sum(spoken, item => item.ms), sum(spoken, item => item.coach.pauseMs)), words));
      const fillerCount = Object.values(fillers).reduce((total, count) => total + count, 0);
      line(fillerCount ? ui('coach.fillers', { count: fillerCount, list: coachFillerList(fillers) }) : ui('coach.noFillers'));
      const read = spoken.filter(item => item.coach.read >= CONFIG.coach.readShare).length, pauses = sum(spoken, item => item.coach.pauses || 0);
      if (read) line(ui('coach.readSlides', { count: read }));
      if (pauses) line(ui('coach.pausesRun', { seconds: CONFIG.coach.longPauseMs / 1000, count: pauses, longest: Math.round(Math.max(...spoken.map(item => item.coach.longestMs || 0)) / 1000) }));
      if (coached.length > spoken.length) line(ui('coach.silentSlides', { count: coached.length - spoken.length }));
    },
    /** One slide's coach line in its card, from the newest run that coached it (`timed`: [{ run, slide }] oldest first). */
    renderSlide(card, timed) {
      const found = timed.slice().reverse().find(({ slide }) => this.counts(slide.coach, slide.ms));
      if (!found) return;
      const coach = found.slide.coach, parts = [];
      if (!coach.words) parts.push(ui('coach.silent'));
      else {
        parts.push(this.paceText(coachWpm(coach.words, found.slide.ms, coach.pauseMs), coach.words));
        const fillers = coachFillerList(coach.fillers);
        if (fillers) parts.push(ui('coach.fillersSlide', { list: fillers }));
        if (coach.pauses) parts.push(ui(coach.pauses === 1 ? 'coach.pauseOne' : 'coach.pauses', { count: coach.pauses, longest: Math.round(coach.longestMs / 1000) }));
        if (coach.read >= CONFIG.coach.readShare) parts.push(ui('coach.readAloud'));
      }
      addNode(card, 'p', 'rehearsal-coach-line', ui('coach.slideLine', { when: rehearsals.whenText(found.run.at), parts: parts.join(' · ') }));
    },
    /** The coach's two switches under the Rehearsals view, with a note on privacy. */
    renderOptions(box) {
      const options = this.options();
      [['on', 'coach.option', liveCaptions.canRunLocally() ? 'coach.note' : 'coach.noteUnsupported'], ['hint', 'coach.hintOption', 'coach.hintNote']].forEach(([key, text, note]) => {
        const label = addNode(box, 'label', 'rehearsal-always'), checkbox = addNode(label, 'input');
        checkbox.type = 'checkbox';
        checkbox.checked = !!options[key];
        checkbox.dataset.coach = key;
        checkbox.addEventListener('change', () => this.setOption({ [key]: checkbox.checked }));
        addNode(label, 'span', '', ui(text));
        addNode(box, 'p', 'rehearsal-voice-note', ui(note));   // (each note sits under the switch it explains)
      });
    },
  };
