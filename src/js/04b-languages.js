//@ Section 4b: deckLanguages, the language of the slides (data-tr-CODE written into the slides at start).
//@ uses: root, storage, CONFIG, stage, byId, parseJsonOr, deck, showToast, ui, sync, sendToPeer, dataBlocks, hasOwn, escapeHtml, slideTexts, scenes (from 02-state, 03-helpers, 01-config, 03c-interface, 04-texts, 05-sync, 01b-data-blocks)
//@ where: shared
  /* ===========================================================================
     4b. LANGUAGES OF THE SLIDES (the editor's side is editorLanguages, section 17)
     The slides are written in one language, the one of <html lang>. Another language is stored ON the element it
     translates, as data-tr-<code>="…": the translated text as HTML (for a picture its alt text, for a chart cell its callout (data-note), for a <section> its
     data-title, for the speaker notes <aside> their paragraphs as HTML). The languages of the deck are listed on #deck:
     data-languages='[{"code":"nl","name":"Nederlands"}]'. A slide that is duplicated, moved or deleted takes its
     translations with it; a text that is edited keeps its translation.
     The page shows ONE language: ?lang=nl in the address, else the choice in Settings, else the original. It is put
     into the slides once, at start-up (init), before anything reads them. A change of language reloads the page; the
     other window (presenter and audience) is told with the message 'lang' and does the same, and the snapshot of the
     presenter carries the language too. A text without a translation shows the original, quietly.
     Narration: each narration attribute of a slide has a counterpart per language, its name plus "-<code>"
     (data-narration-nl, data-narration-length-nl, data-narration-steps-nl, data-narration-captions-nl, data-narration-tts-nl,
     data-narration-voice-nl). A slide with a narration in the language shown plays that one (init writes it into the plain
     names); a slide without one plays the original's.
     =========================================================================== */
  const LANGUAGE_NAMES = {
    en: 'English', nl: 'Nederlands', fr: 'Français', de: 'Deutsch', es: 'Español', it: 'Italiano', pt: 'Português', 'pt-br': 'Português (Brasil)',
    ca: 'Català', da: 'Dansk', sv: 'Svenska', no: 'Norsk', nb: 'Norsk bokmål', fi: 'Suomi', is: 'Íslenska', pl: 'Polski', cs: 'Čeština',
    sk: 'Slovenčina', sl: 'Slovenščina', hr: 'Hrvatski', sr: 'Srpski', hu: 'Magyar', ro: 'Română', bg: 'Български', el: 'Ελληνικά',
    tr: 'Türkçe', ru: 'Русский', uk: 'Українська', et: 'Eesti', lv: 'Latviešu', lt: 'Lietuvių', ar: 'العربية', he: 'עברית', fa: 'فارسی',
    hi: 'हिन्दी', bn: 'বাংলা', th: 'ไทย', vi: 'Tiếng Việt', id: 'Bahasa Indonesia', ms: 'Bahasa Melayu', ja: '日本語', ko: '한국어',
    zh: '中文', 'zh-tw': '繁體中文', af: 'Afrikaans', sw: 'Kiswahili',
  };
  /** A narration attribute of another language: "data-narration-captions-nl" gives the plain name and the code. */
  const NARRATION_LANGUAGE = /^(data-narration(?:-(?:length|steps|captions|tts|voice))?)-(?!(?:length|steps|captions|tts|voice|media)(?:-|$))([a-z]{2,3}(?:-[a-z0-9]{2,8})?)$/;
  /** The narration attributes of an element in other languages: [{ name, part ("data-narration-captions"), code }]. */
  function narrationLanguagesOf(element) {
    return Array.from(element.attributes || []).map(attribute => NARRATION_LANGUAGE.exec(attribute.name)).filter(Boolean).map(found => ({ name: found[0], part: found[1], code: found[2] }));
  }
  /** Typed words in a translation are no longer the layout's example: the marks come off the element, what holds it and (not for a slide title) what it holds. */
  function unmarkTranslated(element) {
    const nodes = element.matches('section.scene, .speaker-notes') ? [] : [element, ...element.querySelectorAll('[data-sample], [data-sample-was]')];
    for (let node = element.parentElement; node && !node.matches('section.scene'); node = node.parentElement) nodes.push(node);
    nodes.forEach(node => { node.removeAttribute('data-sample'); node.removeAttribute('data-sample-was'); });
  }

  const deckLanguages = {
    PATTERN: /^[a-z]{2,3}(-[a-z0-9]{2,8})?$/,
    originalCode: (root.getAttribute('lang') || 'en').toLowerCase(),   // the language the slides are written in
    code: '',   // the language this page shows ('' = the original)
    NARRATION: ['data-narration', 'data-narration-length', 'data-narration-steps', 'data-narration-captions', 'data-narration-tts', 'data-narration-voice'],
    narrated: new Set(),   // the slides that play a narration in the language shown (the others play the original's)

    /** The languages written on a deck element (the page's, or the editor's model): [{ code, name }], checked, never throws. */
    parse(deckElement) {
      const data = parseJsonOr(deckElement && deckElement.getAttribute('data-languages'), []);
      if (!Array.isArray(data)) return [];
      const seen = new Set();
      return data.filter(entry => entry && typeof entry.code === 'string' && this.PATTERN.test(entry.code.toLowerCase())).map(entry => {
        const code = entry.code.toLowerCase();
        return { code, name: String(entry.name || '').replace(/[ \t\r\n]+/g, ' ').trim().slice(0, 40) || LANGUAGE_NAMES[code] || code };
      }).filter(entry => !seen.has(entry.code) && seen.add(entry.code));
    },
    /** The languages of this page besides the original: [{ code, name }]. */
    list() { return this.parse(deck).filter(entry => entry.code !== this.originalCode); },
    /** The name of the original language ("English"). */
    originalName() { return this.nameOf(this.originalCode); },
    /** The code of a language of the deck for `wanted` ("nl", "NL", "nl-BE" when only nl is there); '' for the original or an unknown one. */
    find(wanted, among) {
      const text = String(wanted || '').trim().toLowerCase().replace(/_/g, '-');
      if (!text || text === this.originalCode) return '';
      const list = among || this.list();
      const exact = list.find(entry => entry.code === text);
      if (exact) return exact.code;
      const near = list.filter(entry => entry.code.split('-')[0] === text.split('-')[0]);
      return near.length === 1 ? near[0].code : '';
    },
    /** Decode character references once, keeping even unescaped tags from older translations as literal words. */
    xmpText(value) {
      if (!value.includes('&')) return value;
      const box = document.createElement('textarea');
      box.innerHTML = value.replace(/</g, '&lt;');
      return box.value;
    },
    /** A raw text block is saved without escaping, so an end tag would let the following words out. */
    closesXmp(words) { return /<\/xmp(?![^\t\n\f\r />])/i.test(words); },
    /** The translation of an element in a language, or null when it has no usable translation. */
    translationOf(element, code) {
      const value = element.getAttribute('data-tr-' + code);
      if (value && element.localName === 'xmp') {
        const words = this.xmpText(value);
        return this.closesXmp(words) ? null : escapeHtml(words);
      }
      return value ? value : null;
    },
    /** The language code a slide's title is in when that is not the written one: its heading's mark, else the translated slide title's; '' else. */
    titleLang(scene, heading) { return heading ? heading.getAttribute('lang') || '' : this.code && this.translationOf(scene, this.code) ? this.code : ''; },
    /** What an element shows of its kind: a slide its title, a picture its alt text, the page's <title> its text, anything else its inner HTML. */
    readUnit(element) {
      if (element.matches('section.scene')) return element.getAttribute('data-title') || '';
      if (element.localName === 'title') return element.textContent;   // (also a drawing's <svg><title>: never read as HTML)
      if (element.localName === 'xmp') return escapeHtml(element.textContent);   // (literal angle brackets are words, not formatting)
      if (element.tagName === 'IMG') return element.getAttribute('alt') || '';
      if (element.matches('td[data-note]')) return element.getAttribute('data-note');
      return element.innerHTML;
    },
    /** Puts `value` where readUnit reads it. */
    writeUnit(element, value) {
      if (element.matches('style, script, noembed, noframes, noscript, plaintext, iframe')) return;   // (their text is no words: a translation would become rules or a script)
      if (element.localName === 'xmp') {
        const words = this.xmpText(value);
        if (!this.closesXmp(words)) element.textContent = words;
        return;
      }
      if (element.matches('section.scene')) { element.setAttribute('data-title', value); return; }
      if (element.localName === 'title') { element.textContent = value; return; }
      if (element.tagName === 'IMG') { element.setAttribute('alt', value); return; }
      if (element.matches('td[data-note]')) { element.setAttribute('data-note', value); return; }
      element.innerHTML = value;
      // a title read out as one word (aria-label on "IDEA"): its label follows the words
      if (element.matches('h1[aria-label], h2[aria-label]') && !element.hasAttribute('data-edit-attr') && element.textContent.trim()) element.setAttribute('aria-label', element.textContent.replace(/[ \t\r\n]+/g, ' ').trim());
    },
    /** The page's own <title> (in the head; a file saved before round 237 has it in the body), never a drawing's <svg><title>; null when there is none. */
    titleElement() { return document.querySelector('head > title, body > title'); },
    /** Every element of `container` (and the container itself) that has a translation in `code` shows it.
        mark: each translated part also says its language (lang="nl"), so a screen reader speaks it in that language. */
    showIn(container, code, mark) {
      if (!code) return;
      const attribute = 'data-tr-' + code;
      const found = Array.from(container.querySelectorAll('[' + attribute + ']'));
      if (container.hasAttribute && container.hasAttribute(attribute)) found.unshift(container);
      found.forEach(element => {
        const value = this.translationOf(element, code);
        if (value === null) return;
        this.writeUnit(element, value);
        if (element.hasAttribute('data-lang-left')) { element.removeAttribute('data-lang-left'); element.removeAttribute('lang'); }   // (a one-language copy marked these words as untranslated)
        if (mark && !element.matches('section.scene') && !element.hasAttribute('lang')) element.setAttribute('lang', code);
      });
    },
    /** The narration attribute `name` in language `code` ("data-narration-tts-nl"); the name itself for the original (''). */
    narrationName(name, code) { return code ? name + '-' + code : name; },
    /** True when a slide has a narration (recorded or spoken) in language `code` ('' = the original). */
    hasNarration(scene, code) { return scene.hasAttribute(this.narrationName('data-narration', code)) || scene.hasAttribute(this.narrationName('data-narration-tts', code)); },
    /** The ONE fallback rule: the narration a slide plays in language `code` is that language's (code) when it has one, else the original's (''); null: none. */
    narrationSource(scene, code) { return code && this.hasNarration(scene, code) ? code : this.hasNarration(scene, '') ? '' : null; },
    /** Each slide of `container` with a narration in `code` gets it in the plain names (in place of the original's); returns those slides.
        `mark` (the original's code, for a copy in one language): a slide that keeps the original's narration says so in data-narration-lang. */
    showNarration(container, code, mark) {
      const found = [];
      container.querySelectorAll('section.scene').forEach(scene => {
        const source = this.narrationSource(scene, code);
        if (source === '' && mark) scene.setAttribute('data-narration-lang', mark);
        if (source !== code) return;
        found.push(scene);
        this.NARRATION.forEach(name => {
          const value = scene.getAttribute(name + '-' + code);
          if (value === null) scene.removeAttribute(name); else scene.setAttribute(name, value);
        });
      });
      return found;
    },
    /** The language a slide's narration speaks on this page (a copy in one language marks the original's: data-narration-lang). */
    narrationCode(scene) { return scene.getAttribute('data-narration-lang') || (this.narrated.has(scene) ? this.code : this.originalCode); },
    /** True when this slide's narration is in another language than the slides shown (the original's plays). */
    narrationFallback(scene) { return this.hasNarration(scene, '') && this.narrationCode(scene) !== (this.code || this.originalCode); },
    /** The name of a language ("Nederlands"), its code when unknown. */
    nameOf(code) { return LANGUAGE_NAMES[code] || code; },
    /** What the address and Settings ask for: a text, or '' when neither says. The address wins. */
    asked() {
      const found = /[?&]lang=([A-Za-z0-9_-]{2,16})/.exec(location.search + location.hash);
      if (found) return found[1];
      const saved = storage.read(CONFIG.storageKeys.language);
      if (typeof saved === 'string') return saved;
      const deckElement = document.getElementById('deck');
      return (deckElement && deckElement.getAttribute('data-open-language')) || '';   // (a show pack opens in the language it was made in)
    },
    /** At start-up: the language asked for goes into the slides (before they are read for anything else). */
    init() {
      const wanted = this.asked();
      const code = this.find(wanted);
      const inAddress = /[?&]lang=/.test(location.search + location.hash);   // (asked in the address: said even when the deck has no other language)
      if (wanted && !code && wanted.toLowerCase() !== this.originalCode && (this.list().length || inAddress)) showToast(ui('lang.unknown', { code: wanted }));
      this.code = code;
      if (/[?&]lang=/.test(location.hash) && !/[?&]lang=/.test(location.search) && (code || wanted.toLowerCase() === this.originalCode)) {   // (the next slide rewrites the hash: the address keeps the language in its query, so a reload has it)
        try { const url = new URL(location.href); url.searchParams.set('lang', code || this.originalCode); history.replaceState(null, '', url.href); } catch (e) { /* the address cannot be changed here */ }
      }
      document.querySelectorAll('.controls, #settingsPanel').forEach(element => element.setAttribute('lang', 'en'));   // (the interface is English whatever language the slides show: a screen reader speaks it so)
      if (!code) return;
      slideTexts.rememberOriginals(scenes);   // (the Texts drawer's keys of texts without a translation, section 14)
      stage.querySelectorAll('.quiz-answers').forEach(list => Array.from(list.children).forEach(card => { card.untranslated = card.cloneNode(true); }));   // (a saved quiz answer fits the answers in every language: narratedLesson.printOf)
      this.showIn(stage, code, true);
      const title = this.titleElement();
      if (title) this.showIn(title, code);   // (the deck's title in the browser tab: only the title itself, the slides are done)
      this.narrated = new Set(this.showNarration(stage, code));
      root.setAttribute('lang', code);
      // mixed languages: the slides stay in the original language, each translated part says its own (showIn),
      // and the interface is English: a screen reader speaks every part with the right voice
      stage.setAttribute('lang', this.originalCode);
    },
    /** Presents in language `wanted` ('' or unknown: the original). The page reloads with it; the other window is told.
        Returns true when the page is reloading. */
    choose(wanted, fromPeer) {
      if (fromPeer && sync.kind.keepsLanguage) return false;   // (a second language window and the translation in a side-by-side window keep their language)
      const code = this.find(wanted);
      if (code === this.code) return false;
      storage.write(CONFIG.storageKeys.language, code);   // ('' is a choice too: the original wins over data-open-language)
      if (!fromPeer) sendToPeer('lang', { code });
      try {   // the address keeps it, so a reload (and a new audience window) has the same language
        const url = new URL(location.href);
        const opensIn = document.getElementById('deck').getAttribute('data-open-language');   // (the original is named too then: a browser that keeps nothing would open in that language again)
        if (code || opensIn) url.searchParams.set('lang', code || this.originalCode); else url.searchParams.delete('lang');
        url.hash = url.hash.replace(/([?&])lang=[A-Za-z0-9_-]{2,16}(?=&|$)/g, '$1').replace(/([?&])&+/g, '$1').replace(/[?&]$/, '');   // (#numbers?lang=nl: the choice wins)
        history.replaceState(null, '', url.href);
      } catch (e) { /* the address cannot be changed here */ }
      if (!fromPeer && typeof settingsPanel !== 'undefined' && settingsPanel.isOpen()) { try { sessionStorage.setItem(SESSION_KEYS.settingsAfterLanguage, settingsPanel.page); } catch (e) { /* no session storage */ } }   // (Settings comes back after the reload)
      location.reload();
      return true;
    },
    /** Settings: the language list (only when the deck has a second language). */
    renderSettings() {
      const section = byId('languageSection'), select = byId('slideLanguage');
      if (!section || !select) return;
      const list = this.list();
      section.hidden = !list.length;
      const named = entry => { const option = new Option(entry.name, entry.code); option.setAttribute('lang', entry.code); return option; };   // ("Nederlands" says it is Dutch: a screen reader reads each name in its own language)
      select.replaceChildren(new Option(ui('lang.original', { name: this.originalName() }), ''), ...list.map(named));
      select.value = this.code;
    },
  };


  /* ---- Slide words next to the English interface ----
     The interface is English; the slides are in the language shown (<html lang>). Two rules keep a screen reader on the right voice:
     a few words an effect draws ON a slide come from the SLIDE TEXTS block in the slides' language (slideText), and slide words that an
     English part of the interface shows (a title in the presenter view, a chapter in the bar) say their own language (slideWordsSpan, slideWordsHtml). */
  const slideTextTable = { value: null };
  /** The language the slides are shown in ("nl"), as <html lang> says it. */
  function shownLanguage() { return (shownLanguage.as || root.getAttribute('lang') || 'en').toLowerCase(); }
  /** Runs `work` (with no waiting inside) as if the slides were in the language `code`: for a file made in another language than the page shows. */
  function asLanguage(code, work) { const before = shownLanguage.as; shownLanguage.as = code; try { return work(); } finally { shownLanguage.as = before; } }
  /** True when the slides are shown in another language than the interface's English. */
  function slidesNotEnglish() { return shownLanguage().split('-')[0] !== 'en'; }
  /** The language of the SLIDE TEXTS that slideText answers in: the slides' own when the block has it, else English. */
  function slideTextCode() {
    if (!slideTextTable.value) slideTextTable.value = dataBlocks.read('deckSlideTexts', {});
    const base = shownLanguage().split('-')[0];
    return slideTextTable.value[base] && typeof slideTextTable.value[base] === 'object' ? base : 'en';
  }
  /** A word an effect draws on a slide (or says about it), in the slides' language, with {name} parts filled in from `values`; English when that language has none. */
  function slideText(key, values) {
    const code = slideTextCode(), table = slideTextTable.value, own = (table[code] || {})[key], english = (table.en || {})[key];
    const text = typeof own === 'string' ? own : typeof english === 'string' ? english : key;
    return values ? text.replace(/\{(\w+)\}/g, (whole, name) => (hasOwn(values, name) ? String(values[name]) : whole)) : text;
  }
  /** The lang a slide text drawn in the stage must carry ('' when the stage already says it): the stage keeps the original's language while a translation is shown. */
  function slideTextLang() {
    const context = ((stage && stage.getAttribute('lang')) || shownLanguage()).split('-')[0], code = slideTextCode();
    return code === context ? '' : code;
  }
  /** Gives `element` (drawn by an effect in a slide) the language of its slide texts when the stage says another; returns it. */
  function markSlideText(element) {
    const code = slideTextLang();
    if (element && code) element.setAttribute('lang', code);
    return element;
  }
  /** A span with slide words for an English part of the interface: it says their language (the slides' one) when that is not English. */
  function slideWordsSpan(text, className) {
    const span = document.createElement('span');
    span.textContent = text;
    if (className) span.className = className;
    if (slidesNotEnglish()) span.setAttribute('lang', shownLanguage());
    return span;
  }
  /** The HTML of slide words for an English part of the interface: in a span with their language when the slides are not English
      (`language`: the language the words are in, when it is not the one shown, as in the editor). */
  function slideWordsHtml(text, language) {
    const code = language || shownLanguage();
    return code.split('-')[0] !== 'en' ? '<span lang="' + escapeHtml(code) + '">' + escapeHtml(text) + '</span>' : escapeHtml(text);
  }
  /** Whether an interface text says lang="en": the slides are shown in another language, or written in one (a page may carry the written one, as the reading view). */
  function markEnglish() { return slidesNotEnglish() || !/^en/i.test(deckLanguages.originalCode || 'en'); }
  /** The HTML of an interface text whose {name} parts are slide words, for a part in the slides' language (the reading view):
      the English words say lang="en", the slide words their own (just the text when the slides are English). */
  function uiHtml(key, values) {
    const template = escapeHtml(ui(key));
    const filled = template.replace(/\{(\w+)\}/g, (whole, name) => (values && hasOwn(values, name) ? slideWordsHtml(String(values[name])) : whole));
    return markEnglish() ? '<span lang="en">' + filled + '</span>' : filled;
  }
  /** The HTML of a plain interface text (no slide words in it) for a part in the slides' language: it says lang="en" when the slides are not English. */
  function englishHtml(text) { return markEnglish() ? '<span lang="en">' + escapeHtml(text) + '</span>' : escapeHtml(text); }
  /** An interface text cut into parts [text, english] for announce(): the {name} parts listed in `slideNames` are slide words (a title), the rest is English. */
  function uiParts(key, values, slideNames) {
    const template = ui(key), parts = [];
    let last = 0, english = '';
    template.replace(/\{(\w+)\}/g, (whole, name, at) => {
      english += template.slice(last, at);
      last = at + whole.length;
      const value = values && hasOwn(values, name) ? String(values[name]) : whole;
      if (!slideNames.includes(name)) { english += value; return whole; }
      if (english) parts.push([english, true]);
      english = '';
      parts.push([value, false]);
      return whole;
    });
    english += template.slice(last);
    if (english) parts.push([english, true]);
    return parts;
  }
  /** The language of a slide's own part (its notes, a picture): the nearest lang around it (a translated part says its own), else the slides'. */
  function slideLangOf(element) {
    const own = element && element.closest('[lang]');
    return (own ? own.getAttribute('lang') : shownLanguage()).toLowerCase();
  }
  const labelParts = { count: 0 };   // (the ids of the hidden spans that name an element by parts)
  /** Names `element` by parts [text, english] (as uiParts gives): with the slides in another language, aria-labelledby points to its own hidden spans,
      each saying its language; with English slides, a plain aria-label. A mixed aria-label would be read in one voice. */
  function labelByParts(element, parts) {
    const text = parts.map(part => part[0]).join('');
    if (element.dataset.labelParts === text) return element;
    element.dataset.labelParts = text;
    const old = element.querySelector(':scope > .label-parts');
    if (old) old.remove();
    if (!slidesNotEnglish()) { element.removeAttribute('aria-labelledby'); element.setAttribute('aria-label', text); return element; }
    const box = document.createElement('span');
    box.className = 'label-parts';
    box.hidden = true;
    const ids = parts.filter(part => part[0].trim()).map(([words, english]) => {
      const span = box.appendChild(document.createElement('span'));
      span.id = 'label-part-' + (++labelParts.count);
      span.setAttribute('lang', english ? 'en' : shownLanguage());
      span.textContent = words;
      return span.id;
    });
    element.appendChild(box);
    element.removeAttribute('aria-label');
    element.setAttribute('aria-labelledby', ids.join(' '));
    return element;
  }
  /** An interface word for a table of the reading text (a column head such as "Votes"): it stays a text where it is joined to others, and says lang="en" where it stands alone. */
  function interfaceWords(text) { return { english: String(text), toString() { return this.english; } }; }
