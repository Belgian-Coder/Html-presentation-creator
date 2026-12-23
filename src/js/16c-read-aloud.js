//@ Section 16c: speech (the browser's own voices, speechSynthesis), readAloud (Read aloud of the slide, of the reading view, or of the words under or beside the slide with the word being said underlined) and their pure helpers.
//@ uses: CONFIG, byId, storage, ui, showToast, announce, currentScene, shownTitle, readingText, mediaCaptions, settingsPanel, captionBase, deckLanguages, LANGUAGE_NAMES, isOffline, phoneView, deck, state, uiIcon, escapeHtml, markInterface (from 01-config, 03-helpers, 03c-interface, 04-texts, 04b-languages, 07-components-media, 13-settings-panel, 16c-reading-text, 02-state, 03-helpers-data, 16c-phone-view, 03b-icons)
//@ where: shared
  /* ---- Speech (the browser's voices: speechSynthesis) ----
     Read aloud (Settings › Reading view, and the reading view's own button, key A) reads the words of the slide on screen, one
     sentence at a time; the reading view marks the sentence being read, the slide shows it as a caption. It stops when the slide
     changes. Voices differ per browser and system: a voice on this device works offline, an online one (Edge's natural voices)
     needs the internet; the automatic choice takes a voice on this device first. The rate and a voice per language are kept in
     this browser (CONFIG.storageKeys.speech), never in the file. A spoken narration (data-narration-tts) uses the same voices.
     Round 251: the words under the slide on a phone (⋯ › Read aloud) and beside it at high zoom (its own button, Alt+R) are read block by block, each
     in its own language, the word being said underlined (.is-spoken); Next reads the new click's words, Space pauses, the speed (0.8, 1, 1.25) is kept. */

  /** The sentences of `text` as [{ text, start, end }] (offsets into `text`): split after . ! ? … and at line ends; a sentence longer than
      `max` characters is split again after a comma, semicolon or colon, else at a space (some voices stop after about 15 seconds). */
  function speechSentences(text, max = 220) {
    const source = String(text || ''), pieces = [];
    const push = (start, end) => {
      while (start < end && /\s/.test(source[start])) start++;
      while (end > start && /\s/.test(source[end - 1])) end--;
      if (start >= end) return;
      if (end - start <= max) { pieces.push({ text: source.slice(start, end), start, end }); return; }
      const head = source.slice(start, start + max);
      let cut = Math.max(head.lastIndexOf(', '), head.lastIndexOf('; '), head.lastIndexOf(': ')) + 1;
      if (cut <= max / 3) cut = head.lastIndexOf(' ');
      if (cut <= max / 3) cut = max;
      push(start, start + cut);
      push(start + cut, end);
    };
    let from = 0;
    for (const match of source.matchAll(/[.!?…]+["'”’»)\]]*(?=\s|$)|\n/g)) {
      push(from, match.index + match[0].length);
      from = match.index + match[0].length;
    }
    push(from, source.length);
    return pieces;
  }
  /** The voice for `lang` among [{ name, lang, localService, default }]: the one named `wanted` when it speaks that language; else a voice on
      this device first, then one of the same region (nl-BE), then the browser's default; null when no voice speaks the language.
      `offline`: only voices on this device (an online voice cannot speak without the internet). */
  function pickSpeechVoice(voices, lang, wanted, offline) {
    const base = captionBase(lang), full = String(lang || '').toLowerCase().replace('_', '-');
    const fits = (voices || []).filter(voice => voice && captionBase(voice.lang) === base && (voice.localService || !offline));
    const named = wanted ? fits.find(voice => voice.name === wanted) : null;
    if (named) return named;
    const score = voice => (voice.localService ? 4 : 0) + (full.includes('-') && String(voice.lang).toLowerCase().replace('_', '-') === full ? 2 : 0) + (voice.default ? 1 : 0);
    return fits.map((voice, at) => ({ voice, at, score: score(voice) })).sort((first, second) => second.score - first.score || first.at - second.at).map(item => item.voice)[0] || null;
  }
  /** A spoken narration (data-narration-tts: lines; "@2 " in front of a line that belongs to click step 2) as sentences [{ text, step }]:
      `step` is the click step shown when the sentence starts. Without any mark the slide's `steps` click steps are spread over the sentences. */
  function speechScript(text, steps) {
    const lines = String(text || '').split('\n').map(line => { const found = /^\s*@(\d+)\s+([\s\S]*)$/.exec(line); return found ? { step: Number(found[1]), text: found[2] } : { step: null, text: line }; });
    const marked = lines.some(line => line.step !== null), sentences = [];
    let step = 0;
    lines.forEach(line => {
      if (line.step !== null) step = Math.max(step, Math.min(line.step, steps));
      speechSentences(line.text).forEach(sentence => sentences.push({ text: sentence.text, step }));
    });
    if (!marked && steps > 0) sentences.forEach((sentence, at) => { sentence.step = Math.min(steps, Math.floor(at * (steps + 1) / sentences.length)); });
    return sentences;
  }
  /** Speaker notes [{ text, step }] as the text of a spoken narration: one line each, "@2 " in front of a line of click step 2. */
  function narrationFromNotes(items) {
    return (items || []).map(item => ({ text: String(item.text || '').replace(/\s+/g, ' ').trim(), step: Number(item.step) || 0 })).filter(item => item.text)
      .map(item => (item.step > 0 ? '@' + item.step + ' ' : '') + item.text).join('\n');
  }

  /** The word a voice is at in `text` as [start, end]: from `charIndex`, `charLength` letters when the voice says how many (Safari does not), else to the end of the word
      (letters, digits, an apostrophe or a hyphen inside it); null when `charIndex` is not in the text or no word starts there. */
  function spokenWordAt(text, charIndex, charLength) {
    const source = String(text || ''), at = Number(charIndex);
    if (!(at >= 0) || at >= source.length) return null;
    if (charLength > 0) return [at, Math.min(source.length, at + charLength)];
    const word = /^[\p{L}\p{N}]+(?:['\u2019\-][\p{L}\p{N}]+)*/u.exec(source.slice(at));
    return word ? [at, at + word[0].length] : null;
  }
  /** The words to say of a block's text parts [{ text, hidden }] (in order): a part hidden from screen readers (aria-hidden="true", such as a myth or fact tag
      that its words say again) becomes spaces of its length, so it is not said and the offsets still match the block's text (the word mark); a `pause` part
      (the space after a quiz answer's letter) starts with a comma in place of its first space: "A, Un dossier", the same length. */
  function spokenTextOf(parts) { return (parts || []).map(part => (part.hidden ? ' '.repeat(String(part.text).length) : part.pause && /^\s/.test(part.text) ? ',' + String(part.text).slice(1) : String(part.text))).join(''); }
  /** The next of `speeds` after `now` (round again after the last; the first when `now` is not one of them). */
  function nextReadingSpeed(speeds, now) { const at = speeds.indexOf(now); return speeds[at < 0 ? 0 : (at + 1) % speeds.length]; }

  /** The browser's voices: the list, the viewer's rate and voice per language, and saying sentences one by one. */
  const speech = {
    KEY: CONFIG.storageKeys.speech,
    RATES: [.75, .9, 1, 1.15, 1.3, 1.5],
    token: 0,             // the speaking now (a new say or stop changes it: old events are ignored)
    current: null,        // the sentence being said (held: Chrome may drop an utterance nobody holds, and its end never comes)

    /** True when this browser can speak; voices() lists its voices. */
    supported() { return typeof window.speechSynthesis === 'object' && !!window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function'; },
    /** The voices this browser can speak with. */
    voices() { try { return this.supported() ? window.speechSynthesis.getVoices() : []; } catch (e) { return []; } },
    /** The voices once the browser has listed them (Chrome lists them a moment after the start). */
    ready() {
      if (!this.supported() || this.voices().length) return Promise.resolve(this.voices());
      return new Promise(resolve => {
        const done = () => { clearTimeout(timer); window.speechSynthesis.removeEventListener('voiceschanged', done); resolve(this.voices()); };
        const timer = setTimeout(done, 2000);
        window.speechSynthesis.addEventListener('voiceschanged', done);
      });
    },
    /** The viewer's read-aloud choices in this browser: speed and a voice per language. */
    prefs() { const saved = storage.read(this.KEY); return saved && typeof saved === 'object' ? saved : {}; },
    /** The chosen speaking rate (one of RATES). */
    rate() { const rate = Number(this.prefs().rate); return this.RATES.includes(rate) ? rate : 1; },
    /** Keeps the speaking rate. */
    setRate(rate) { storage.write(this.KEY, Object.assign(this.prefs(), { rate })); },
    /** The voice this viewer chose for a language ('' = automatic). */
    chosen(lang) { const voices = this.prefs().voices || {}; return typeof voices[captionBase(lang)] === 'string' ? voices[captionBase(lang)] : ''; },
    /** Keeps the voice chosen for a language; voiceFor picks the voice to use. */
    choose(lang, name) { const prefs = this.prefs(); prefs.voices = Object.assign({}, prefs.voices, { [captionBase(lang)]: name }); storage.write(this.KEY, prefs); },
    /** The voice for a language (the wanted one when it fits). */
    voiceFor(lang, wanted) { return pickSpeechVoice(this.voices(), lang, wanted || this.chosen(lang), isOffline()); },
    /** "Name · on this device" or "Name · Needs internet" (the words of the Needs internet mark). */
    label(voice) { return voice.name + ' · ' + ui(voice.localService ? 'speech.onDevice' : 'net.always'); },
    /** The voices of a language, on this device first. */
    voicesOf(lang) { return this.voices().filter(voice => captionBase(voice.lang) === captionBase(lang)).sort((first, second) => Number(second.localService) - Number(first.localService)); },
    /** A select of the voices of `lang`: Automatic first, then each voice (on this device or online); `value` is chosen when it is there. */
    fillSelect(select, lang, value) {
      const list = this.voicesOf(lang), auto = pickSpeechVoice(this.voices(), lang, '');
      select.replaceChildren(new Option(ui('speech.voiceAuto', { name: auto ? auto.name : '–' }), ''), ...list.map(voice => new Option(this.label(voice), voice.name)));
      select.value = list.some(voice => voice.name === value) ? value : '';
    },
    /** "2 voices on this device, 1 online (needs the internet)" for a language. */
    summary(lang) {
      const list = this.voicesOf(lang), local = list.filter(voice => voice.localService).length;
      const name = LANGUAGE_NAMES[captionBase(lang)] || captionBase(lang);
      return list.length ? ui('speech.voicesCount', { local, online: list.length - local, language: name }) : ui('speech.noVoice', { language: name });
    },
    /** Says `sentences` one after the other (texts, or { text, lang } for one in a language of its own: its own voice); returns its token. options: lang, voice (a name), rate, onSentence(index) when one
        starts, onWord(index, charIndex, charLength) at each word the voice reaches (not every voice tells), onEnd(error) when all are said ('' ) or speaking failed ('not-allowed': the browser wants a click first). */
    say(sentences, options) {
      this.stop();
      const token = ++this.token, lang = options.lang || 'en', voice = this.voiceFor(lang, options.voice), rate = options.rate || this.rate();
      let at = 0;
      const next = () => {
        if (token !== this.token) return;
        if (at >= sentences.length) { this.token++; this.current = null; if (options.onEnd) options.onEnd(''); return; }
        const index = at, item = sentences[index], wait = item && typeof item === 'object' && item.pause && !item.waited ? item.pause : 0;
        if (wait) { item.waited = true; setTimeout(next, wait); return; }   // (round 271: a short pause before this sentence, as between the title and the words of Listen to this slide)
        const own = item && typeof item === 'object' && item.lang && captionBase(item.lang) !== captionBase(lang) ? item.lang : '';
        const said = own ? this.voiceFor(own) : voice, utterance = this.current = new SpeechSynthesisUtterance(item && typeof item === 'object' ? item.text : item);
        if (said) utterance.voice = said;
        utterance.lang = said ? said.lang : own || lang;   // (a block in another language: its own voice, else the browser's for that language)
        utterance.rate = rate;
        utterance.onstart = () => { if (token === this.token && options.onSentence) options.onSentence(index); };
        utterance.onboundary = event => { if (token === this.token && options.onWord && event.name !== 'sentence') options.onWord(index, event.charIndex, event.charLength); };
        utterance.onend = () => { if (token === this.token && at === index) { at = index + 1; next(); } };
        utterance.onerror = event => { if (token !== this.token) return; this.token++; this.current = null; if (options.onEnd) options.onEnd(event.error || 'failed'); };
        window.speechSynthesis.speak(utterance);
      };
      if (!this.supported() || !sentences.length) { this.token++; if (options.onEnd) options.onEnd(this.supported() ? '' : 'unsupported'); return token; }
      try { window.speechSynthesis.resume(); } catch (e) { /* not paused */ }
      this.paused = false;
      next();
      return token;
    },
    /** True while the speaking of `token` goes on. */
    speaking(token) { return !!token && token === this.token; },
    /** Pauses the speaking (`on`) or goes on with it. */
    pause(on) {
      if (!this.supported()) return;
      try { if (on) window.speechSynthesis.pause(); else window.speechSynthesis.resume(); } catch (e) { /* nothing to pause */ }
      this.paused = !!on;
    },
    /** Stops any speaking. */
    stop() {
      this.token++;
      this.current = null;
      this.paused = false;
      if (this.supported()) { try { window.speechSynthesis.cancel(); } catch (e) { /* nothing to stop */ } }
    },
  };

  /** Read aloud: the slide on screen (its words as the reading view reads them, the sentence as a caption) or the reading view's page (the sentence marked). */
  const readAloud = {
    BLOCKS: 'h2, h3, h4, h5, p, li, dt, dd, th, td, figcaption, caption, blockquote, .phone-choice, .phone-vote',   // (round 252: the quiz and poll answers of the words are buttons, read too)
    token: 0,
    where: '',            // 'slide' or 'page' while reading
    scene: null,          // the slide being read
    sentences: [],        // [{ text, range, block }] (range: on the page, for the mark); the words': [{ text, start, block, lang }] (start: in the block's text)
    marked: null,         // the block of the sentence being read (page)
    SPEEDS: [.8, 1, 1.25],   // the words' speeds (round 251), kept in CONFIG.storageKeys.readAloud
    SKIP: '.phone-read, .phone-next, .phone-more, .phone-start, .phone-rotate-row, .phone-upcoming, .phone-vote-hint, [aria-hidden="true"]',   // (the words' own hints and what is still to come: not read)
    follow: false,        // Read aloud of the words is on: every new click or slide is read too, until Stop
    wordsKey: '',         // the slide and click whose words were read last ("3:1")
    spoken: null,         // the span round the word being said (.is-spoken)
    at: -1,               // the sentence of the words being read
    rowFocus: '',         // the button of the Read aloud row the keyboard is on (a redraw puts it back there)

    /** True while reading. */
    on() { return !!this.where && speech.speaking(this.token); },
    /** The language of the words on screen. */
    lang() { return document.documentElement.lang || deckLanguages.originalCode || 'en'; },
    /** At start-up: the Settings row (shown only when the browser can speak). */
    init() {
      const row = byId('speechRow');
      if (!row) return;
      if (!speech.supported()) return;
      row.hidden = false;
      const voice = byId('speechVoice'), rate = byId('speechRate');
      speech.RATES.forEach(value => rate.appendChild(new Option(ui('speech.rateValue', { percent: Math.round(value * 100) }), String(value))));
      rate.value = String(speech.rate());
      rate.addEventListener('change', () => speech.setRate(Number(rate.value)));
      voice.addEventListener('change', () => { speech.choose(this.lang(), voice.value); this.fill(); });
      const fill = () => this.fill();
      speech.ready().then(fill);
      window.speechSynthesis.addEventListener('voiceschanged', fill);
      byId('btnReadAloud').addEventListener('click', () => { settingsPanel.close(); if (narratedPlay.on && !narratedPlay.paused) narratedPlay.togglePause(); this.toggleSlide(); });   // (one voice at a time: the narration waits, Space goes on)
      byId('btnSpeechTest').addEventListener('click', () => { this.stop(); speech.say([shownTitle() || ui('speech.testSentence')], { lang: this.lang(), onEnd: () => narratedPlay.speakAgain() }); });   // (a narration the test cut off goes on)
    },
    /** The voice select and the note of Settings, for the language on screen. */
    fill() {
      const select = byId('speechVoice'), note = byId('speechVoicesNote');
      if (!select) return;
      speech.fillSelect(select, this.lang(), speech.chosen(this.lang()));
      note.textContent = speech.summary(this.lang());
    },

    /** Reads the slide aloud, or stops when it is reading. */
    toggleSlide() { if (this.where === 'slide' && this.on()) this.stop(); else this.readSlide(); },
    /** Reads the words of the slide on screen that the audience can see now. */
    readSlide() {
      const scene = currentScene();
      if (!scene || !this.canSpeak()) return;
      const reading = readingText.read(scene, true), box = document.createElement('div');
      box.innerHTML = reading.html;
      const written = stage.getAttribute('lang') || '', headLang = deckLanguages.titleLang(scene, reading.heading);   // (a translation is shown: a part without one is in the written language)
      const parts = [{ text: reading.title, lang: headLang || written }].concat(this.blocksOf(box).map(block => ({ text: block.textContent.replace(/\s+/g, ' ').trim(), lang: this.markedLang(block) || written })));
      const sentences = parts.filter(part => part.text).flatMap(part => speechSentences(part.text).map(sentence => ({ text: sentence.text, lang: part.lang, range: null, block: null })));
      this.scene = scene;
      this.start('slide', sentences);
    },
    /** Alt+D: says the slide on screen in words through the screen reader's live region (title, then what the audience sees now; no speech of its own). */
    describeSlide() {
      const scene = currentScene();
      if (!scene) return;
      const reading = readingText.read(scene, true), box = document.createElement('div');
      box.innerHTML = reading.html;
      const words = [reading.title].concat(this.blocksOf(box).map(block => block.textContent.replace(/\s+/g, ' ').trim())).filter(Boolean).join('. ');
      if (words) announce(words.slice(0, 1200), false); else announce(ui('describe.none'), true);
    },
    /** Reads a page of the reading view aloud, or stops when it is reading. */
    togglePage(page) { if (this.where === 'page' && this.on()) this.stop(); else this.readPage(page); },
    /** Reads the reading view's page (its title and words, not the picture), marking the sentence being read. */
    readPage(page) {
      if (!page || !this.canSpeak()) return;
      const blocks = this.blocksOf(page).filter(block => !block.closest('.rv-slide, .rv-count, .rv-more'));
      this.start('page', blocks.flatMap(block => this.rangesOf(block)));
    },
    /** The innermost text blocks of `root`, in reading order. */
    blocksOf(root) { return Array.from(root.querySelectorAll(this.BLOCKS)).filter(block => !block.querySelector(this.BLOCKS) && block.textContent.trim()); },
    /** The language of most letters of `block`, by the mark nearest to each piece of text ('' none): a translated part is often marked inside its block, after a number. */
    markedLang(block) {
      const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT), letters = new Map();
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const marked = node.parentElement && node.parentElement.closest('[lang]'), lang = marked ? marked.getAttribute('lang') : '';
        letters.set(lang, (letters.get(lang) || 0) + (node.data.match(/\p{L}/gu) || []).length);
      }
      let best = '', most = 0;
      letters.forEach((count, lang) => { if (count > most) { best = lang; most = count; } });
      return best;
    },
    /** The sentences of one block with their place on the page (a Range over its text nodes). */
    rangesOf(block) {
      const lang = this.markedLang(block);   // (a part in another language than the page: read with its own voice)
      const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT), nodes = [];
      let text = '';
      for (let node = walker.nextNode(); node; node = walker.nextNode()) { nodes.push({ node, start: text.length }); text += node.data; }
      const place = offset => { let found = nodes[0]; nodes.forEach(item => { if (item.start <= offset) found = item; }); return [found.node, Math.min(offset - found.start, found.node.data.length)]; };
      return speechSentences(text).map(sentence => {
        const range = document.createRange();
        range.setStart(...place(sentence.start));
        range.setEnd(...place(sentence.end));
        return { text: sentence.text, range, block, lang };
      });
    },
    /** False (with a message) when this browser has no voices. */
    canSpeak() {
      if (speech.supported()) return true;
      showToast(ui('speech.unsupported'));
      return false;
    },
    /** Reads `sentences` aloud (on the slide, the page or the words: `where`), each one marked while it is read; `quiet`: no message when there is nothing to read. */
    start(where, sentences, quiet) {
      this.stop();
      if (!sentences.length) { if (!quiet) showToast(ui('speech.nothing')); return; }
      this.where = where;
      this.sentences = sentences;
      const words = where === 'words';
      this.token = speech.say(sentences.map(sentence => (sentence.lang || sentence.pause ? { text: sentence.text, lang: sentence.lang, pause: sentence.pause } : sentence.text)), {
        lang: this.lang(),
        rate: words ? this.speed() : 0,
        onSentence: at => this.mark(at),
        onWord: words ? (at, index, length) => this.markWord(at, index, length) : null,
        onEnd: error => {
          const failed = error && error !== 'interrupted' && error !== 'canceled';
          if (failed && words) { this.follow = false; this.wordsKey = ''; }   // (speaking fails: the next click or slide does not try again)
          this.finish();
          if (failed) showToast(ui(error === 'unsupported' ? 'speech.unsupported' : 'speech.failed'));
        },
      });
      this.paint();
    },
    /** The sentence `at` is being read: marked on the page, or shown as a caption under the slide. */
    mark(at) {
      const sentence = this.sentences[at];
      if (!sentence) return;
      if (this.where === 'ear') return;   // (Listen to this slide: the presenter's ears only, no caption for the audience)
      if (this.where === 'slide') { mediaCaptions.setExtra(sentence.text); return; }
      if (this.where === 'words') { this.at = at; this.unmarkWord(); if (sentence.block.isConnected) sentence.block.scrollIntoView({ block: 'nearest' }); return; }
      if (this.marked && this.marked !== sentence.block) this.marked.classList.remove('is-read-aloud');
      this.marked = sentence.block;
      sentence.block.classList.add('is-read-aloud');   // (a browser without highlights still shows the block being read)
      if (window.CSS && CSS.highlights && typeof window.Highlight === 'function') CSS.highlights.set('read-aloud', new Highlight(sentence.range));
      sentence.block.scrollIntoView({ block: 'nearest' });
    },
    /** Reading ended or was stopped: the marks and caption go. */
    finish() {
      if (this.where === 'slide') mediaCaptions.setExtra('');
      this.unmarkWord();
      if (this.marked) this.marked.classList.remove('is-read-aloud');
      if (window.CSS && CSS.highlights) CSS.highlights.delete('read-aloud');
      this.marked = null;
      this.where = '';
      this.scene = null;
      this.sentences = [];
      this.at = -1;
      this.paint();
      this.paintWords();
    },
    /** Stops reading aloud. */
    stop() {
      if (!this.where) return;
      speech.stop();
      this.finish();
    },
    /** The slide changed (goToSlide): reading the slide stops; reading the words stops too, and goes on with the new slide's words once they are drawn (drawnWords). */
    onSlide() { if ((this.where === 'slide' || this.where === 'ear' || this.where === 'words') && currentScene() !== this.scene) this.stop(); },
    /** A click step on the same slide (showCurrentStep): Listen to this slide stops, its words and notes are the ones of the click before. */
    onStep() { if (this.where === 'ear') this.stop(); },
    /** The reading view's button says Read aloud or Stop reading. */
    paint() {
      document.querySelectorAll('.presenter-listen').forEach(row => row.setAttribute('aria-pressed', String(this.where === 'ear')));   // (the presenter view's Listen to this slide row)
      const button = document.querySelector('.rv-read');
      if (!button) return;
      const reading = this.where === 'page';
      button.textContent = ui(reading ? 'speech.stopReading' : 'speech.readAloud');
      button.setAttribute('aria-pressed', String(reading));
    },
  
    /** The words' reading speed kept in this browser (one of SPEEDS; 1 at first). */
    speed() { const kept = storage.read(CONFIG.storageKeys.readAloud), speed = Number(kept && kept.speed); return this.SPEEDS.includes(speed) ? speed : 1; },
    /** The next speed (0.8, 1, 1.25, round again), kept and said; a reading goes on at it from the sentence it is at. */
    nextSpeed() {
      const speed = nextReadingSpeed(this.SPEEDS, this.speed());
      storage.write(CONFIG.storageKeys.readAloud, speed === 1 ? null : { speed });
      announce(ui('speech.speedNow', { n: String(speed) }), true);
      if (this.where === 'words' && this.on()) { const left = this.sentences.slice(Math.max(this.at, 0)), scene = this.scene; this.start('words', left, true); this.scene = scene; }
      else this.paintWords();
    },
    /** Read aloud of the words under or beside the slide: on (reads them, and every new click or slide after) or off. */
    toggleWords() {
      if (this.follow) { this.stopWords(); return; }
      if (!phoneView.on || !this.canSpeak()) return;
      this.follow = true;
      this.readWords(false);
      this.paintWords();
    },
    /** Read aloud of the words goes off. */
    stopWords() {
      if (!this.follow && this.where !== 'words') return;
      this.follow = false;
      this.wordsKey = '';
      if (this.where === 'words') this.stop(); else this.paintWords();
    },
    /** True while the words are being read (Space pauses and goes on then). */
    readsWords() { return this.where === 'words' && this.on(); },
    /** Space while the words are read: pauses, or goes on. */
    pauseWords() { speech.pause(!speech.paused); this.paintWords(); },
    /** Reads the words of the phone view, each block in its own language; `fresh`: only the lines the last click brought (.phone-now), when there are some. */
    readWords(fresh) {
      const box = phoneView.box, scene = currentScene();
      if (!box || !box.isConnected || !scene) return;
      let blocks = this.blocksOf(box).filter(block => !block.closest(this.SKIP));
      const lit = blocks.filter(block => block.closest('.phone-now'));
      if (fresh && lit.length) blocks = lit;
      this.wordsKey = state.currentIndex + ':' + state.step;
      this.start('words', blocks.flatMap(block => { const lang = this.langOf(block); return speechSentences(this.spokenText(block)).map(sentence => ({ text: sentence.text, start: sentence.start, block, lang })); }), true);
      this.scene = scene;
    },
    /** The words of `block` to say (spokenTextOf): its text with the parts inside it that are aria-hidden="true" left out. */
    spokenText(block) {
      const parts = [], walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const hidden = node.parentElement && node.parentElement.closest('[aria-hidden="true"]');
        const pause = block.matches('.phone-choice') && !!node.previousSibling && node.previousSibling.nodeName === 'I';   // (the space after the letter)
        parts.push({ text: node.data, hidden: !!hidden && block.contains(hidden), pause });
      }
      return spokenTextOf(parts);
    },
    /** The language of a block of the words when it has one of its own (lang on it or round it, or on the one part it holds), else '' (the slides' language). */
    langOf(block) {
      const round = block.closest('[lang]'), inner = block.querySelector(':scope > [lang]:only-child');
      const own = round && round !== document.documentElement ? round : inner && inner.textContent.trim() === block.textContent.trim() ? inner : null;
      return own ? own.getAttribute('lang') : '';
    },
    /** The voice is at a word of the sentence `at`: that word gets a span .is-spoken (the one before loses it). */
    markWord(at, charIndex, charLength) {
      const sentence = this.sentences[at];
      this.unmarkWord();
      if (!sentence || !sentence.block.isConnected) return;
      const word = spokenWordAt(sentence.text, charIndex, charLength);
      if (!word) return;
      const from = sentence.start + word[0], to = sentence.start + word[1], walker = document.createTreeWalker(sentence.block, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(), start = 0; node; start += node.data.length, node = walker.nextNode()) {
        if (from < start || from >= start + node.data.length) continue;
        if (to > start + node.data.length) return;   // (a word across two parts, "<b>Off</b>line": no mark rather than a broken one)
        const range = document.createRange(), span = document.createElement('span');
        range.setStart(node, from - start);
        range.setEnd(node, to - start);
        span.className = 'is-spoken';
        range.surroundContents(span);
        this.spoken = span;
        return;
      }
    },
    /** The word mark goes: its text is put back as it was. */
    unmarkWord() {
      const span = this.spoken;
      this.spoken = null;
      if (!span || !span.parentNode) return;
      const parent = span.parentNode;
      span.replaceWith(...span.childNodes);
      parent.normalize();
    },
    /** The words were drawn again (phoneView.draw): the Read aloud row goes on top, and while it is on, a new click or slide is read (only the new lines of a click). */
    drawnWords(box) {
      this.paintWords(box);
      if (!this.follow || !phoneView.on) return;
      const key = state.currentIndex + ':' + state.step;
      if (key === this.wordsKey) return;   // (the same words drawn again, after a turn or a zoom: the reading goes on; the old words' marks went with them)
      const same = this.wordsKey.split(':')[0] === String(state.currentIndex) && state.step > Number(this.wordsKey.split(':')[1]);
      this.readWords(same);
    },
    /** The Read aloud row at the top of the words (beside the slide at high zoom always, on a phone while it is on): Read aloud or Stop reading, and the speed. */
    paintWords(box = phoneView.box) {
      if (!box || !box.isConnected) return;
      let row = box.querySelector(':scope > .phone-read');
      if (!speech.supported() || !(this.follow || deck.classList.contains('is-zoom-reading'))) { if (row) row.remove(); return; }
      if (!row) {
        row = document.createElement('div');
        row.className = 'phone-read';
        row.setAttribute('role', 'group');
        row.setAttribute('aria-label', ui('speech.readAloud'));
        markInterface(row);   // (English whatever language the slides are in)
        row.innerHTML = '<button type="button" class="phone-read-go"></button><button type="button" class="phone-read-speed"></button>';
        row.addEventListener('click', event => { if (event.target.closest('.phone-read-go')) this.toggleWords(); else if (event.target.closest('.phone-read-speed')) this.nextSpeed(); });
        row.addEventListener('focusin', event => { this.rowFocus = event.target.className; });
        row.addEventListener('focusout', event => { if (event.relatedTarget) this.rowFocus = ''; });   // (a redraw takes the row away with no next place: the keyboard comes back to it)
        box.prepend(row);
        const lost = this.rowFocus && (!document.activeElement || document.activeElement === document.body) ? row.querySelector('.' + this.rowFocus.split(' ')[0]) : null;
        if (lost) lost.focus({ preventScroll: true });
      }
      const go = row.querySelector('.phone-read-go'), speed = row.querySelector('.phone-read-speed'), now = String(this.speed());
      go.innerHTML = uiIcon(this.follow ? 'stop' : 'volume') + '<span>' + escapeHtml(ui(this.follow ? 'speech.stopReading' : 'speech.readAloud')) + '</span>';
      go.title = ui('speech.wordsKey');
      speed.hidden = !this.follow;
      speed.textContent = ui('speech.speedButton', { n: now });
      speed.setAttribute('aria-label', ui('speech.speedLabel', { n: now }));
      row.classList.toggle('is-paused', this.where === 'words' && speech.paused);
    },
  };
