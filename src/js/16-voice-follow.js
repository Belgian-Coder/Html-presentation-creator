//@ Section 16: voiceFollow, the slides follow your voice while live captions run: the note line you say lights up (presenter view, teleprompter), a quiet "Next?" after the last line, and an optional spoken phrase for Next.
//@ uses: CONFIG, state, scenes, presenter, byId, ui, currentScene, cueAccess, goNext, editorIsOpen, sendToPeer, reducedMotionQuery, liveCaptions, captionBase, captionNetKind, setInternetBadge, speechSentences (from 01-config, 02-state, 10-timer, 03-helpers, 04-texts, 06-behaviours, 05-sync, 16-live-captions, 16-caption-helpers, 03c-interface, 16c-read-aloud, 08-navigation-2, 03-helpers-data)
//@ where: shared
  /* ---- The slides follow your voice ----
     While live captions run, the heard words are matched against the current slide's speaker notes (else its words on screen).
     The words stay in this window, in memory, for a few seconds: nothing is stored or sent beyond what live captions already do.
     The pure helpers below are tested in tests/voice-follow.test.mjs. */
  /** The words of a text to compare speech with: lower case, no accents, no punctuation ("l’Équipe" → l, equipe). */
  function voiceWords(text) {
    return foldAccents(String(text || '').toLowerCase()).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  }
  /** The words that tell sentences apart: four letters or more (or all of them when a sentence has fewer than two). */
  function voiceKeyWords(words) {
    const long = words.filter(word => word.length >= 4);
    return long.length >= 2 ? long : words;
  }
  /** The number of letters to change to make `a` into `b` (Levenshtein). */
  function voiceDistance(a, b) {
    let row = Array.from({ length: b.length + 1 }, (_, k) => k);
    for (let i = 1; i <= a.length; i++) {
      const next = [i];
      for (let k = 1; k <= b.length; k++) next[k] = Math.min(row[k] + 1, next[k - 1] + 1, row[k - 1] + (a[i - 1] === b[k - 1] ? 0 : 1));
      row = next;
    }
    return row[b.length];
  }
  /** True when a heard word is a word of the text: the same, or one letter off from five letters (two from eight: "presentatie" heard as "presentaties"). */
  function voiceSameWord(a, b) {
    if (a === b) return true;
    const shortest = Math.min(a.length, b.length);
    if (shortest < 5 || Math.abs(a.length - b.length) > 2) return false;
    return voiceDistance(a, b) <= (shortest >= 8 ? 2 : 1);
  }
  /** How many of `heard` are words of `unit` (both word lists). */
  function voiceHits(unit, heard) { return heard.filter(word => unit.some(other => voiceSameWord(word, other))).length; }
  /** Where the speaker is: the unit (a sentence's words) that the last heard words fit best, looked for from one before `from` to three after,
      and when nothing there fits, once in all units (a skipped part); { unit, score } or null when nothing fits well enough. A tie stays at the nearest unit. */
  function voiceLocate(units, heard, from) {
    const recent = voiceKeyWords(heard).slice(-CONFIG.voice.recentWords);
    if (recent.length < 2) return null;
    const scan = (first, last, step) => {
      let best = null;
      for (let k = Math.max(0, first); k < Math.min(units.length, last); k++) {
        const hits = voiceHits(units[k], recent);
        const score = hits / recent.length - Math.abs(k - from) * step;
        if (hits >= 2 && (!best || score > best.score)) best = { unit: k, score };
      }
      return best && best.score >= CONFIG.voice.minScore ? best : null;
    };
    return scan(from - 1, from + 4, 0.01) || scan(0, units.length, 0.001);   // (far away: a smaller cost for the distance, so a clear fit still counts)
  }
  /** True when a unit has been said: most of its key words were heard, or its last key word was among the last words heard (with some of the rest). */
  function voiceDone(unit, heard) {
    const keys = voiceKeyWords(unit);
    if (!keys.length) return false;
    const share = keys.filter(word => heard.some(other => voiceSameWord(word, other))).length / keys.length;
    const tail = heard.slice(-3).some(word => voiceSameWord(word, keys[keys.length - 1]));
    return share >= CONFIG.voice.doneShare || (tail && share >= 0.4);
  }
  /** True when the words of one final result end with the phrase (its words in order; a long word may be one letter off). */
  function voiceSaidPhrase(heard, phrase) {
    const words = voiceWords(phrase);
    if (!words.length || heard.length < words.length) return false;
    const tail = heard.slice(-words.length);
    return words.every((word, k) => voiceSameWord(tail[k], word));
  }
  /** The share of the words before unit `index` in a list of units (where the teleprompter should be): 0 to 1. */
  function voiceProgress(units, index) {
    const total = units.reduce((sum, unit) => sum + unit.length, 0);
    return total ? units.slice(0, index).reduce((sum, unit) => sum + unit.length, 0) / total : 0;
  }

  const voiceFollow = {
    key: '',          // the slide and click the units are for
    units: [],        // [{ words, step, element }] of this slide (element: the line in the presenter's notes, or null)
    group: [],        // the units of this click (notes tied to clicks) or of the whole slide
    at: 0,            // the place in `group`
    placed: false,    // the voice was placed on a line of this slide or click (until then nothing lights up)
    said: [],         // the final words heard since the place last moved (a few seconds, in memory only)
    nextAt: 0,        // when the spoken Next last worked (cooldown)

    /** The caption choices kept in this browser (shared with the captions). */
    saved() { return liveCaptions.saved(); },
    /** The phrase that means Next: the one typed in Settings, else the one of the language listened for. */
    phrase() { return (this.saved().voicePhrase || '').trim() || CONFIG.voice.phrases[captionBase(liveCaptions.language())] || CONFIG.voice.phrases.en; },
    /** Live captions heard words (`added`: a final piece, `interim`: still being said): follow them, and Next on the phrase. */
    heard(added, interim) {
      if (editorIsOpen()) return;
      const final = voiceWords(added);
      if (final.length && this.saved().voiceNext && this.spokenNext(final)) return;
      this.prepare();
      if (!this.group.length) return;
      this.said = this.said.concat(final).slice(-60);
      const words = this.said.concat(voiceWords(interim));
      const found = voiceLocate(this.group.map(unit => unit.words), words, this.at);
      const moved = !!found && (found.unit !== this.at || !this.placed);
      if (moved) { this.at = found.unit; this.placed = true; this.said = final.slice(-CONFIG.voice.recentWords); this.send(); }
      if (this.placed) this.render(voiceDone(this.group[this.at].words, moved ? final.concat(voiceWords(interim)) : words));   // (after a jump only this result counts, not words from before it)
    },
    /** Next when a final result ends with the phrase (not again within the cooldown); true when it did. */
    spokenNext(final) {
      const now = performance.now();
      if (!voiceSaidPhrase(final, this.phrase()) || now - this.nextAt < CONFIG.voice.cooldownMs) return false;
      this.nextAt = now;
      moveUnlessBlank(goNext);
      return true;
    },
    /** The units of the current slide and click: made again when the slide or the click changed, or the presenter view drew the notes again. */
    prepare() {
      const scene = currentScene(), box = presenter.panel && presenter.panel.querySelector('.presenter-notes');
      const key = state.currentIndex + '|' + state.step;
      const unmarked = !!box && !!scene && !!scene.querySelector('.speaker-notes') && !box.querySelector('.voice-unit');
      if (key === this.key && !unmarked) return;
      this.key = key;
      this.units = scene ? this.unitsOf(scene, box) : [];
      const tied = this.units.some(unit => unit.tied);
      this.group = tied ? this.units.filter(unit => unit.step === state.step) : this.units;
      this.at = 0;
      this.placed = false;
      this.said = [];
    },
    /** The units of a slide: the sentences of its notes (marked in the presenter view's notes when they are on show), else its words on screen now. */
    unitsOf(scene, box) {
      const notes = scene.querySelector('.speaker-notes');
      if (!notes || !notes.textContent.trim()) {
        const blocks = Array.from(scene.querySelectorAll('h1, h2, h3, h4, p, li, figcaption, td, th')).filter(block => !block.closest('.speaker-notes, [data-fx-runtime]') && !block.querySelector('p, li') && !cueAccess.hidden(block));
        return blocks.map(block => ({ words: voiceWords(block.textContent), step: 0, tied: false, element: null })).filter(unit => unit.words.length);
      }
      const units = [];
      let step = 0, tied = false;
      const lines = box ? this.markLines(box) : Array.from(notes.querySelectorAll('p, li')).map(line => ({ line, parts: speechSentences(line.textContent).map(part => ({ text: part.text, element: null })) }));
      lines.forEach(({ line, parts }) => {
        const own = line.closest('[data-note-step]');
        if (own) { step = parseInt(own.getAttribute('data-note-step'), 10) || 0; tied = true; }
        parts.forEach(part => { const words = voiceWords(part.text); if (words.length) units.push({ words, step, tied, element: part.element }); });
      });
      return units;
    },
    /** Marks the sentences of the presenter view's notes (a line of plain text is split into sentences; a formatted line is one unit): [{ line, parts }]. */
    markLines(box) {
      let lines = Array.from(box.querySelectorAll('p, li')).filter(line => !line.querySelector('p, li'));
      if (!lines.length && box.textContent.trim()) lines = [box];
      return lines.map(line => {
        if (line.querySelector('.voice-unit')) return { line, parts: Array.from(line.querySelectorAll('.voice-unit')).map(element => ({ text: element.textContent, element })) };   // (marked already: the same slide at another click)
        if (line.classList.contains('voice-unit') || line.children.length) { line.classList.add('voice-unit'); return { line, parts: [{ text: line.textContent, element: line }] }; }
        const text = line.textContent;
        const parts = speechSentences(text).map(part => { const span = document.createElement('span'); span.className = 'voice-unit'; span.textContent = part.text; return { text: part.text, element: span }; });
        line.replaceChildren(...parts.flatMap((part, k) => (k ? [' ', part.element] : [part.element])));
        return { line, parts };
      });
    },
    /** Lights the line being said in the presenter view and keeps it in view; "Next?" when the last line of the slide or click was said. */
    render(done) {
      const panel = presenter.panel;
      if (!panel) return;
      const current = this.group[this.at] && this.group[this.at].element;
      panel.querySelectorAll('.presenter-notes .voice-unit').forEach(unit => unit.classList.toggle('is-heard', unit === current));
      const ghost = panel.querySelector('.presenter-voice-next');
      if (ghost) ghost.hidden = !(done && this.at === this.group.length - 1);
      const box = panel.querySelector('.presenter-notes');
      if (!current || !box) return;
      const top = current.offsetTop, bottom = top + current.offsetHeight;
      if (top < box.scrollTop + box.clientHeight * 0.15 || bottom > box.scrollTop + box.clientHeight * 0.75) box.scrollTo({ top: Math.max(0, top - box.clientHeight / 3), behavior: reducedMotionQuery.matches ? 'auto' : 'smooth' });
    },
    /** The presenter view was drawn again: "Next?" goes when the slide or the click is not the one it was said for. */
    check() {
      const ghost = presenter.panel && presenter.panel.querySelector('.presenter-voice-next');
      if (ghost && this.key !== state.currentIndex + '|' + state.step) ghost.hidden = true;
    },
    /** The captions stopped: the light and "Next?" go. */
    reset() {
      this.key = '';
      this.units = this.group = [];
      if (!presenter.panel) return;
      presenter.panel.querySelectorAll('.presenter-notes .voice-unit.is-heard').forEach(unit => unit.classList.remove('is-heard'));
      const ghost = presenter.panel.querySelector('.presenter-voice-next');
      if (ghost) ghost.hidden = true;
    },
    /** Tells the teleprompter where in the passage the speaker is (slide, click, share of the words before the line). */
    send() { if (this.group.length) sendToPeer('voice', { index: state.currentIndex, step: state.step, ratio: voiceProgress(this.group.map(unit => unit.words), this.at) }); },

    /** Wires the Settings parts once: the spoken Next switch and its phrase. */
    wireSettings() {
      byId('voiceNext').addEventListener('change', event => liveCaptions.save({ voiceNext: event.target.checked }));
      byId('voicePhrase').addEventListener('change', event => liveCaptions.save({ voicePhrase: event.target.value.trim() }));
    },
    /** Shows the spoken Next setting (with "Needs internet" when the speech recognition does). */
    renderSettings() {
      const box = byId('voiceNext');
      if (!box) return;
      box.checked = !!this.saved().voiceNext;
      box.disabled = !liveCaptions.isSupported();
      const phrase = byId('voicePhrase');
      phrase.placeholder = CONFIG.voice.phrases[captionBase(liveCaptions.language())] || CONFIG.voice.phrases.en;
      if (document.activeElement !== phrase) phrase.value = this.saved().voicePhrase || '';
      setInternetBadge(box.nextElementSibling.firstElementChild, liveCaptions.isSupported() ? captionNetKind(liveCaptions.machine) : '');
    },
  };
