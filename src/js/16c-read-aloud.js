//@ Section 16c: speech (the browser's own voices, speechSynthesis), readAloud (Read aloud of the slide or of the reading view, sentence by sentence) and their pure helpers.
//@ uses: CONFIG, byId, storage, ui, showToast, currentScene, shownTitle, readingText, mediaCaptions, settingsPanel, captionBase, deckLanguages, LANGUAGE_NAMES, isOffline (from 01-config, 03-helpers, 03c-interface, 04-texts, 04b-languages, 07-components-media, 13-settings-panel, 16-caption-helpers, 16c-reading-text)
//@ where: shared
  /* ---- Speech (the browser's voices: speechSynthesis) ----
     Read aloud (Settings › Reading view, and the reading view's own button, key A) reads the words of the slide on screen, one
     sentence at a time; the reading view marks the sentence being read, the slide shows it as a caption. It stops when the slide
     changes. Voices differ per browser and system: a voice on this device works offline, an online one (Edge's natural voices)
     needs the internet; the automatic choice takes a voice on this device first. The rate and a voice per language are kept in
     this browser (CONFIG.storageKeys.speech), never in the file. A spoken narration (data-narration-tts) uses the same voices. */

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
      return list.length ? ui('speech.voicesCount', { local, online: list.length - local, language: name }) : ui('speech.noVoice', { language: name });   // (English in the editor)
    },
    /** Says `sentences` (texts) one after the other; returns its token. options: lang, voice (a name), rate, onSentence(index) when one
        starts, onEnd(error) when all are said ('' ) or speaking failed ('not-allowed': the browser wants a click first). */
    say(sentences, options) {
      this.stop();
      const token = ++this.token, lang = options.lang || 'en', voice = this.voiceFor(lang, options.voice), rate = options.rate || this.rate();
      let at = 0;
      const next = () => {
        if (token !== this.token) return;
        if (at >= sentences.length) { this.token++; this.current = null; if (options.onEnd) options.onEnd(''); return; }
        const index = at, utterance = this.current = new SpeechSynthesisUtterance(sentences[index]);
        if (voice) utterance.voice = voice;
        utterance.lang = voice ? voice.lang : lang;
        utterance.rate = rate;
        utterance.onstart = () => { if (token === this.token && options.onSentence) options.onSentence(index); };
        utterance.onend = () => { if (token === this.token && at === index) { at = index + 1; next(); } };
        utterance.onerror = event => { if (token !== this.token) return; this.token++; this.current = null; if (options.onEnd) options.onEnd(event.error || 'failed'); };
        window.speechSynthesis.speak(utterance);
      };
      if (!this.supported() || !sentences.length) { this.token++; if (options.onEnd) options.onEnd(this.supported() ? '' : 'unsupported'); return token; }
      try { window.speechSynthesis.resume(); } catch (e) { /* not paused */ }
      next();
      return token;
    },
    /** True while the speaking of `token` goes on. */
    speaking(token) { return !!token && token === this.token; },
    /** Stops any speaking. */
    stop() {
      this.token++;
      this.current = null;
      if (this.supported()) { try { window.speechSynthesis.cancel(); } catch (e) { /* nothing to stop */ } }
    },
  };

  /** Read aloud: the slide on screen (its words as the reading view reads them, the sentence as a caption) or the reading view's page (the sentence marked). */
  const readAloud = {
    BLOCKS: 'h2, h3, h4, h5, p, li, dt, dd, th, td, figcaption, caption, blockquote',
    token: 0,
    where: '',            // 'slide' or 'page' while reading
    scene: null,          // the slide being read
    sentences: [],        // [{ text, range, block }] (range: on the page, for the mark)
    marked: null,         // the block of the sentence being read (page)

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
      byId('btnReadAloud').addEventListener('click', () => { settingsPanel.close(); this.toggleSlide(); });
      byId('btnSpeechTest').addEventListener('click', () => { this.stop(); speech.say([shownTitle() || ui('speech.testSentence')], { lang: this.lang() }); });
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
      const texts = [reading.title].concat(this.blocksOf(box).map(block => block.textContent.replace(/\s+/g, ' ').trim()));
      const sentences = texts.filter(Boolean).flatMap(text => speechSentences(text)).map(sentence => ({ text: sentence.text, range: null, block: null }));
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
    /** The sentences of one block with their place on the page (a Range over its text nodes). */
    rangesOf(block) {
      const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT), nodes = [];
      let text = '';
      for (let node = walker.nextNode(); node; node = walker.nextNode()) { nodes.push({ node, start: text.length }); text += node.data; }
      const place = offset => { let found = nodes[0]; nodes.forEach(item => { if (item.start <= offset) found = item; }); return [found.node, Math.min(offset - found.start, found.node.data.length)]; };
      return speechSentences(text).map(sentence => {
        const range = document.createRange();
        range.setStart(...place(sentence.start));
        range.setEnd(...place(sentence.end));
        return { text: sentence.text, range, block };
      });
    },
    /** False (with a message) when this browser has no voices. */
    canSpeak() {
      if (speech.supported()) return true;
      showToast(ui('speech.unsupported'));
      return false;
    },
    /** Reads `sentences` aloud (on the slide or the page `where`), each one marked while it is read. */
    start(where, sentences) {
      this.stop();
      if (!sentences.length) { showToast(ui('speech.nothing')); return; }
      this.where = where;
      this.sentences = sentences;
      this.token = speech.say(sentences.map(sentence => sentence.text), {
        lang: this.lang(),
        onSentence: at => this.mark(at),
        onEnd: error => { this.finish(); if (error && error !== 'interrupted' && error !== 'canceled') showToast(ui(error === 'unsupported' ? 'speech.unsupported' : 'speech.failed')); },
      });
      this.paint();
    },
    /** The sentence `at` is being read: marked on the page, or shown as a caption under the slide. */
    mark(at) {
      const sentence = this.sentences[at];
      if (!sentence) return;
      if (this.where === 'slide') { mediaCaptions.setExtra(sentence.text); return; }
      if (this.marked && this.marked !== sentence.block) this.marked.classList.remove('is-read-aloud');
      this.marked = sentence.block;
      sentence.block.classList.add('is-read-aloud');   // (a browser without highlights still shows the block being read)
      if (window.CSS && CSS.highlights && typeof window.Highlight === 'function') CSS.highlights.set('read-aloud', new Highlight(sentence.range));
      sentence.block.scrollIntoView({ block: 'nearest' });
    },
    /** Reading ended or was stopped: the marks and caption go. */
    finish() {
      if (this.where === 'slide') mediaCaptions.setExtra('');
      if (this.marked) this.marked.classList.remove('is-read-aloud');
      if (window.CSS && CSS.highlights) CSS.highlights.delete('read-aloud');
      this.marked = null;
      this.where = '';
      this.scene = null;
      this.sentences = [];
      this.paint();
    },
    /** Stops reading aloud. */
    stop() {
      if (!this.where) return;
      speech.stop();
      this.finish();
    },
    /** The slide changed (goToSlide): reading the slide stops. */
    onSlide() { if (this.where === 'slide' && currentScene() !== this.scene) this.stop(); },
    /** The reading view's button says Read aloud or Stop reading. */
    paint() {
      const button = document.querySelector('.rv-read');
      if (!button) return;
      const reading = this.where === 'page';
      button.textContent = ui(reading ? 'speech.stopReading' : 'speech.readAloud');
      button.setAttribute('aria-pressed', String(reading));
    },
  };
