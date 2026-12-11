//@ Section 4b: deckLanguages, the language of the slides (data-tr-CODE written into the slides at start).
//@ uses: root, storage, CONFIG, stage, byId, parseJsonOr, deck, showToast, ui, sync, sendToPeer (from 02-state, 03-helpers, 01-config, 03c-interface, 04-texts, 05-sync)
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
    /** The translation of an element in a language (HTML, or text for an alt or a title), or null when it has none. */
    translationOf(element, code) {
      const value = element.getAttribute('data-tr-' + code);
      return value ? value : null;
    },
    /** What an element shows of its kind: a slide its title, a picture its alt text, the page's <title> its text, anything else its inner HTML. */
    readUnit(element) {
      if (element.matches('section.scene')) return element.getAttribute('data-title') || '';
      if (element.tagName === 'TITLE') return element.textContent;
      if (element.tagName === 'IMG') return element.getAttribute('alt') || '';
      if (element.matches('td[data-note]')) return element.getAttribute('data-note');
      return element.innerHTML;
    },
    /** Puts `value` where readUnit reads it. */
    writeUnit(element, value) {
      if (element.matches('section.scene')) { element.setAttribute('data-title', value); return; }
      if (element.tagName === 'TITLE') { element.textContent = value; return; }
      if (element.tagName === 'IMG') { element.setAttribute('alt', value); return; }
      if (element.matches('td[data-note]')) { element.setAttribute('data-note', value); return; }
      element.innerHTML = value;
      // a title read out as one word (aria-label on "IDEA"): its label follows the words
      if (element.matches('h1[aria-label], h2[aria-label]') && !element.hasAttribute('data-edit-attr') && element.textContent.trim()) element.setAttribute('aria-label', element.textContent.replace(/[ \t\r\n]+/g, ' ').trim());
    },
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
      const found = /[?&]lang=([A-Za-z_-]{2,12})/.exec(location.search + location.hash);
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
      document.querySelectorAll('.controls, #settingsPanel').forEach(element => element.setAttribute('lang', 'en'));   // (the interface is English whatever language the slides show: a screen reader speaks it so)
      if (!code) return;
      this.showIn(stage, code, true);
      this.showIn(document.head, code);   // (the deck's title in the browser tab)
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
      storage.write(CONFIG.storageKeys.language, code || null);
      if (!fromPeer) sendToPeer('lang', { code });
      try {   // the address keeps it, so a reload (and a new audience window) has the same language
        const url = new URL(location.href);
        if (code) url.searchParams.set('lang', code); else url.searchParams.delete('lang');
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
      select.replaceChildren(new Option(ui('lang.original', { name: this.originalName() }), ''), ...list.map(entry => new Option(entry.name, entry.code)));
      select.value = this.code;
    },
  };

