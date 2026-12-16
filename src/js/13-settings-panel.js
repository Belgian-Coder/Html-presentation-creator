//@ Section 13: the settings panel (SETTINGS_GROUPS, SETTINGS_ICONS, foldSearchText, settingsMatch, settingsPanel: opening, wiring the cards, the section list, search, reset; the object continues in 13-settings-panel-2).
//@ uses: printOnWhite, byId, whenIdle, CONFIG, ui, showToast, timePlan, rehearsals, themeLibrary, colorSettings, downloadFile, downloadJson, exportFileName, buildRunReport, importFile, buildPresentationCopy, projectorCheck, colorPicker, textEditor, boothMode, narratedPlay, liveCaptions, captionControls, fileSlug, openWithTexts (from 02-state, 01-config, 03-helpers, 04-texts, 03c-interface, 10-timer, 10-rehearsals, 13-themes, 13-files-import, 13-copy-policy, 13-projector-check, 13-colour-picker, 14-texts, 16-booth-captions, 16-live-captions, 16-caption-translation, 09-controls-modal, 16-narrated-play)
//@ where: shared
  /* ---- The settings panel ---- */
  /** The pages of the panel, in the order of the tasks: the id (data-page of a .settings-page), its icon (UI_ICONS) and the text of its button in the list on the left (a tab strip on a phone).
      Rare cards of a page sit in its closed More fold (details.settings-more in the markup); Quick (round 253) holds tiles, no cards (settingsQuick). */
  const SETTINGS_GROUPS = [['quick', 'sparkles', 'settings.navQuick'], ['talk', 'clock', 'settings.navTalk'], ['devices', 'panel', 'settings.navDevices'], ['voice', 'mic', 'settings.navVoice'], ['look', 'palette', 'settings.navLook'],
    ['files', 'printer', 'settings.navFiles'], ['advanced', 'sliders', 'settings.navAdvanced']];
  /** The picture of each card's heading, by the heading's interface text key. */
  const SETTINGS_ICONS = { 'settings.themeHeading': 'palette', 'route.heading': 'route', 'settings.timesHeading': 'clock', 'rehearse.heading': 'timer', 'settings.readyHeading': 'check', 'settings.spotlightHeading': 'pointer',
    'settings.boothHeading': 'repeat', 'narrated.heading': 'volume', 'settings.clickerHeading': 'keyboard', 'remote.heading': 'phone', 'readview.settingsHeading': 'book', 'lang.heading': 'globe', 'settings.calmHeading': 'pause', 'settings.easyHeading': 'eye',
    'settings.captionsHeading': 'text', 'settings.captionsTranslate': 'globe', 'settings.transcriptHeading': 'file', 'settings.voiceNextHeading': 'mic', 'settings.readAloudHeading': 'volume', 'settings.modelsHeading': 'download',
    'settings.captionsMore': 'sliders', 'connect.title': 'panel', 'settings.projectorHeading': 'eye', 'tech.heading': 'check', 'settings.exportHeading': 'upload', 'settings.textsHeading': 'edit', 'settings.printHeading': 'printer',
    'settings.fileHeading': 'file', 'settings.layoutsHeading': 'deck', 'settings.keptHeading': 'history', 'settings.letterHeading': 'keyboard', 'devices.heading': 'sliders' };
  /** The state a card shows beside its heading, by the heading's text key: [words, needs attention]; '' shows nothing. Read after the cards were drawn. */
  const SETTINGS_STATES = {
    'settings.themeHeading': () => [colorSettings.hasOverrides() || !colorSettings.activeThemeName() ? ui(hasEditor() ? 'theme.customNotSaved' : 'theme.custom') : themeLibrary.labelOf(colorSettings.activeThemeName())],
    'lang.heading': () => [selectedText('slideLanguage')],
    'route.heading': () => [selectedText('routeSelect').split(' \u00b7 ')[0]],   // (the version's name, without its slides and time)
    'settings.timesHeading': () => [ui('settings.stateMinutes', { minutes: timePlan.talkMinutes() || Math.max(1, Math.round(settingsPanel.planTotalSeconds() / 60)) })],
    'rehearse.heading': () => [rehearsals.saved().length ? ui('settings.stateKept', { count: rehearsals.saved().length }) : ''],
    'settings.clickerHeading': () => [ui(Object.values(clicker.learned).some(keys => keys.length) ? 'settings.stateOwnKeys' : 'settings.stateStandardKeys')],
    'settings.captionsHeading': () => captionsState(),
    'settings.captionsTranslate': () => [captionTranslation.targets().map(code => captionTranslation.nameOf(code)).join(', ') || ui('settings.stateOff')],
    'settings.transcriptHeading': () => [[byId('captionsShow').checked && ui('settings.stateOnSlide'), byId('transcriptKeep').checked && ui('settings.stateKeeping')].filter(Boolean).join(' \u00b7 ') || ui('settings.stateOff')],
    'settings.spotlightHeading': () => [spotlightSettings.current().sizePercent + ' %'],
    'settings.calmHeading': () => [switchState('calmMotion')],   // (no state beside the heading: its switch is there; only the chip at the top)
    'settings.boothHeading': () => [ui('settings.stateSeconds', { seconds: boothMode.settings().slideSeconds })],
    'settings.printHeading': () => [printOnWhite.isOn('slides') ? ui('settings.stateOnWhite') : ''],
    'settings.keptHeading': () => { const count = settingsPanel.browserValues().length; return [count ? ui(count === 1 ? 'settings.stateOne' : 'settings.stateItems', { count }) : ui('settings.stateNone'), false, !count]; },   // (the third part: a neutral state, which a narrow card leaves out)
  };
  /** The "What's on now" chips at the top: [heading key of the card it opens, its short name, when it shows (else: whenever its card shows), its words (else: the card's state)]; the rest only when not the usual. */
  /** The chips at the top that are the switch itself: heading key of the card -> id of its switch. */
  const SETTINGS_TOGGLES = { 'settings.calmHeading': 'calmMotion', 'settings.captionsHeading': 'captionsOn' };
  const SETTINGS_NOW = [['settings.timesHeading', 'settings.nowTalk', () => hasPresenterView()], ['route.heading', 'settings.nowVersion', () => !!byId('routeSelect').value], ['lang.heading', 'settings.nowLanguage', () => !!byId('slideLanguage').value, () => selectedText('slideLanguage')],
    ['settings.captionsHeading', 'settings.nowCaptions'], ['settings.themeHeading', 'settings.nowTheme'], ['settings.calmHeading', 'settings.calmHeading', () => byId('calmMotion').checked],
    ['settings.keptHeading', 'settings.nowKept', () => !editorIsOpen() && settingsPanel.browserValues().length > 0]];
  /** The tiles of Settings › Quick (round 253), in order: [id, icon, name key, for whom ('presenter': the presenter's file, 'viewer': a copy for viewing, 'both'), kind, target].
      Kinds: 'switch' turns the input `target` (as its card does), 'card' opens the card whose heading key is `target`, 'button' presses the button `target`; 'theme', 'size' and 'easy' have buttons of their own (settingsQuick). */
  const QUICK_TILES = [
    ['language', 'globe', 'settings.quickLanguage', 'both', 'card', 'lang.heading'], ['captions', 'text', 'settings.nowCaptions', 'both', 'switch', 'captionsOn'],
    ['theme', 'palette', 'settings.nowTheme', 'both', 'theme'], ['size', 'type', 'settings.quickSize', 'viewer', 'size'], ['easy', 'eye', 'settings.easyHeading', 'both', 'easy'],
    ['calm', 'pause', 'settings.calmHeading', 'both', 'switch', 'calmMotion'], ['length', 'clock', 'settings.timesHeading', 'presenter', 'card', 'settings.timesHeading'],
    ['readAloud', 'volume', 'speech.readAloud', 'viewer', 'button', 'btnReadAloud'], ['reading', 'book', 'settings.quickReadingView', 'viewer', 'button', 'btnReadingView'], ['notes', 'edit', 'readview.notebook', 'viewer', 'button', 'btnOpenNotes'],
  ];
  /** The text of the chosen option of the select `id` ('' when there is none). */
  function selectedText(id) { const option = byId(id) && byId(id).selectedOptions[0]; return option ? option.text : ''; }
  /** On or Off, as the switch `id` stands. */
  function switchState(id) { return ui(byId(id).checked ? 'settings.stateOn' : 'settings.stateOff'); }
  /** The live captions' state: Off (Microphone blocked when it stopped for that: attention), On with the language, Needs a download (on, but the language is not on this computer: attention) or Not in this browser. */
  function captionsState() {
    if (!liveCaptions.isSupported()) return [ui('settings.stateUnavailable')];
    if (!liveCaptions.on) return liveCaptions.micBlocked ? [ui('settings.stateMicBlocked'), true] : [ui('settings.stateOff')];
    if (captionControls.downloadLabel()) return [ui('settings.stateNeedsDownload'), true];
    return [ui('settings.stateOn') + ' \u00b7 ' + liveCaptions.languageName()];
  }
  /** A text as the settings search compares it: accents and case left out, every run of other signs (spaces, dashes, quotes, commas) one space, and British spelling as American (colour is color, grey is gray: round 250). */
  function foldSearchText(text) { return String(text || '').normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\bcolou(?=r)/g, 'colo').replace(/\bgrey/g, 'gray'); }
  /** The words typed in the settings search, folded, a plural's last s cut ("animations" finds "animation", "readers" finds "screen reader": round 251; "ss" and words of three letters stay). */
  function settingsSearchWords(query) { return foldSearchText(query).split(' ').filter(Boolean).map(word => (word.length > 3 && /[^s]s$/.test(word) ? word.slice(0, -1) : word)); }
  /** True when every word typed (`query`) starts a word of `text`, case and accents left out ("phone" is not found in "microphone"; an empty query matches everything). */
  function settingsMatch(query, text) {
    const folded = ' ' + foldSearchText(text);
    return settingsSearchWords(query).every(word => folded.includes(' ' + word));
  }
  /** True when two words differ by at most one letter added, left out, changed or swapped with its neighbour (a typo). */
  function withinOneEdit(a, b) {
    if (a === b) return true;
    if (Math.abs(a.length - b.length) > 1) return false;
    let at = 0;
    while (at < a.length && at < b.length && a[at] === b[at]) at++;
    if (at === a.length || at === b.length) return true;
    if (a.length === b.length) return a.slice(at + 1) === b.slice(at + 1) || (a[at] === b[at + 1] && a[at + 1] === b[at] && a.slice(at + 2) === b.slice(at + 2));
    return a.length > b.length ? a.slice(at + 1) === b.slice(at) : a.slice(at) === b.slice(at + 1);
  }
  /** How many of the typed words a loose search finds in `text`: a word that starts one of its words, or a word of four letters or more one typo away from one (or from its start): the fallback when no card holds every word. */
  function settingsLooseCount(query, text) {
    const have = foldSearchText(text).split(' ').filter(Boolean);
    const typed = foldSearchText(query).split(' ').filter(Boolean), all = settingsSearchWords(query), longer = all.some(word => word.length >= 3), typoAt = all.length > 1 ? 5 : 4;   // (with several words a short one is no typo of a name: "dark" is not "mark")
    const finds = word => word.length >= (longer ? 3 : 2) && have.some(known => known.startsWith(word) || (word.length >= typoAt && (withinOneEdit(word, known) || (known.length > word.length && withinOneEdit(word, known.slice(0, word.length))))));
    const count = all.filter((word, at) => finds(word) || finds(typed[at])).length;   // (a word as typed too: a plural's s is cut from "captons", which a typo already spoilt)
    return count >= Math.ceil(all.filter(word => word.length >= (longer ? 3 : 2)).length / 2) ? count : 0;   // (at least half of the words that count)   // (a word as typed too: a plural's s is cut from "captons", which a typo already spoilt)
  }
  /** How well a search result fits `query`, 0 to 7: the row's own name (`label`) is just the words typed 7; every word a whole word of it 6, the start of one 5; of its card's name (`title`) 4 or 3; of its other words (`text`: a hint, a description) 2 or 1; spread over them 1. */
  function settingsScore(query, { label = '', title = '', text = '' } = {}) {
    const typed = foldSearchText(query).split(' ').filter(Boolean), words = settingsSearchWords(query);   // (as typed, and a plural's s cut: "captions" is whole in "Live captions", "animations" in "animation")
    if (!words.length) return 0;
    const fit = source => { const folded = ' ' + foldSearchText(source) + ' '; return Math.min(...words.map((word, at) => (folded.includes(' ' + typed[at] + ' ') || folded.includes(' ' + word + ' ') ? 2 : folded.includes(' ' + word) ? 1 : 0))); };
    const own = fit(label), card = fit(title), rest = fit(text);
    if (own === 2 && foldSearchText(label) === typed.join(' ')) return 7;
    if (own) return 4 + own;
    if (card) return 2 + card;
    if (rest) return rest;
    return settingsMatch(query, label + ' ' + title + ' ' + text) ? 1 : 0;
  }
  /** settingsScore, and for a loose find (a typo, an extra word) a share of a point: below every exact one. */
  function settingsScoreLoose(query, parts) {
    const exact = settingsScore(query, parts), words = settingsSearchWords(query);
    return exact || (words.length ? Math.min(0.9, settingsLooseCount(query, (parts.label || '') + ' ' + (parts.title || '') + ' ' + (parts.text || '')) / (words.length * 2)) : 0);
  }
  /** The units of a settings page (a card, or a fold of cards) in the order a search shows them: best fit first, a fold after the cards named as well (a fold counts 1.5 less), else the page order (round 222: "caption" showed the fold "More caption settings" above the Live captions card). Each unit: { score, index, fold }; returns the units, sorted. */
  function settingsRank(units) {
    return units.slice().sort((a, b) => ((b.score - (b.fold ? 1.5 : 0)) - (a.score - (a.fold ? 1.5 : 0))) || (a.index - b.index));
  }
  /** True when a choice (a select) or a number field of `card` shows `text` as its own value (the whole text, or the part of a choice before " · "; "15 min" beside the field 15): a state badge saying the same is left out. */
  function controlShows(card, text) {
    const same = shown => !!shown && (shown === text || shown.startsWith(text + ' \u00b7'));
    return Array.from(card.querySelectorAll('select, input[type=number]')).some(field => field.matches('select') ? same(field.selectedOptions[0] ? field.selectedOptions[0].text.trim() : '') : !!field.value && (text === field.value || text.startsWith(field.value + ' ')));
  }
  /** Per slide of the time table: true when it opens a chapter (its chapter title differs from the slide before), so the table can name the chapter once above its slides. */
  function estimateGroups(slides) { return slides.map((slide, index) => !index || slide.title !== slides[index - 1].title); }
  const settingsPanel = {
    element: byId('settingsPanel'),
    colorRows: [],        // { token, chip, hex, badge, against, min }
    stopThemePreview: null,   // ends the preview of the theme, palette or font under the pointer (watchGalleryPreview)
    paletteBase: null,    // the accent the palette suggestions start from (null: the accent on screen)
    paletteDark: null,    // true or false: the suggestions are for a dark or a light page (null: as the page is now)
    estimateRows: [],     // one per slide of the plan: { name, row, input, title, realized ("took 1:06") }
    estimateNames: null,  // the slide names the rows were made for (buildEstimateFields makes them again when they change)

    isOpen() { return !this.element.hidden; },
    /** Lays the panel out once, unseen, so the first opening plays without long frames: when the pointer, a finger or the keyboard comes to the Settings button,
        else in an idle moment CONFIG.settingsWarmMs after start-up (round 247: not in the first seconds, when a slow device is still busy with the first slide). */
    warmUp() {
      const button = byId('btnSettings'), types = ['pointerenter', 'focus', 'touchstart'];
      let started = false;
      const start = () => { if (started) return; started = true; if (button) types.forEach(type => button.removeEventListener(type, start)); this.warmNow(); };
      if (button) types.forEach(type => button.addEventListener(type, start, { passive: true }));
      setTimeout(() => whenIdle(start), CONFIG.settingsWarmMs);
    },
    /** The warm-up itself, in an idle moment: the panel drawn and laid out hidden, then hidden again. */
    warmNow() {
      whenIdle(() => {
        if (!this.element.hidden) return;
        this.render();
        Object.assign(this.element.style, { visibility: 'hidden', transition: 'none' });   // (no exit transition: it is gone again at once)
        this.element.hidden = false;
        void this.element.offsetWidth;
        this.element.hidden = true;
        void this.element.offsetWidth;
        this.element.removeAttribute('style');
      });
    },
    /** Opens the panel (openWithTexts makes its fixed texts once). */
    open() { openWithTexts(this, () => this.show()); },
    /** Shows the panel. */
    show() {
      if (this.element.hidden) { this.returnFocus = focusReturn.take(this.element); this.afterClose = modalWindow.claim(); }   // (where the keyboard goes back to; afterClose: the Connect window that sent us here)
      if (this.element.hidden && !editorIsOpen() && (!this.returnFocus || this.returnFocus === deck || !this.returnFocus.getClientRects().length)) this.returnFocus = byId(deck.classList.contains('is-phone-view') && byId('btnPhoneMore').getClientRects().length ? 'btnPhoneMore' : 'btnSettings');   // (opened with S from the slides: Esc goes back to the Settings button, a place on the page; from a phone's ⋯ menu, to the ⋯ button)
      if (this.element.hidden && editorIsOpen()) editor.openThemeStep();   // (one undo step for the colours and theme changed here)
      this.render();
      byId('themeFold').open = colorSettings.hasOverrides();   // (the colours and fonts stay folded until someone changed a colour)
      if (byId('settingsSearch').value) this.search('');
      this.showPage(this.page);   // (the page last shown, from its top; set while still hidden: the panel is laid out once, for its first frame)
      if (this.element.hidden) this.makePageInert();
      this.element.hidden = false;
      byId('btnSettings').setAttribute('aria-expanded', 'true');   // (round 271)
      requestAnimationFrame(() => this.fitNavStrip());
      this.element.firstElementChild.classList.remove('is-finding');
      if (!isTouchScreen() && !this.lowWindow()) { byId('settingsSearch').classList.add('is-fresh'); byId('settingsSearch').focus(); return; }   // (the keyboard starts in Find a setting, with a thin ring until a key is pressed; a touch screen opens no keyboard by itself)
      this.element.querySelector('.settings-card').focus({ preventScroll: true });   // (a touch screen: the dialog itself, without a ring that looks like a pressed button)
    },
    /** What Tab meets first in the panel, as it sits on top (round 251): Find a setting, the state chips, Close; then the page tabs and the page (trapTab). */
    tabHead() { return [byId('settingsSearch'), byId('btnSettingsFind'), ...(byId('settingsNow').inert ? [] : byId('settingsNow').querySelectorAll('button, [tabindex]')), this.element.querySelector('.settings-pin-close'), byId('btnCloseSettings')].filter(Boolean); },
    /** The panel is a modal dialog: the shown page parts beside it (not messages) go inert while it is open, so Tab and a screen reader's reading stay inside. */
    makePageInert() {
      this.inertBehind = Array.from(this.element.parentNode.children).filter(node => node !== this.element && !node.hidden && !node.inert && !node.matches('script, style, template, .toast, #srAnnouncer'));
      this.inertBehind.forEach(node => { node.inert = true; });
    },
    /** Gives the page parts back (the panel closes). */
    restorePage() {
      (this.inertBehind || []).forEach(node => { node.inert = false; });
      this.inertBehind = null;
    },
    /** True in a very low, narrow window (a page zoomed to 200%): the search waits behind the magnifier there (css 10), so it never takes the keyboard on opening. */
    lowWindow() { return matchMedia('(max-height: 450px) and (max-width: 760px)').matches; },
    /** Closes the panel; the keyboard goes back to the control that opened it (`toSlides`: to the slides, as a clicker
        key closed it and goes on to the slides). */
    close(toSlides) {
      if (this.element.hidden) return;
      byId('settingsSections').scrollTop = 0;   // (the next opening starts at the top)
      this.page = 'quick';   // (round 253: Settings opens on Quick every time; a card asked for (openAt) shows its own page)
      if (!byId('settingsSearch').value.trim()) byId('settingsSearchSuggest').hidden = true;   // (the places offered by an empty search: not there at the next opening)
      this.element.hidden = true;
      byId('btnSettings').setAttribute('aria-expanded', 'false');
      this.restorePage();
      this.keptChips.clear();
      this.stopThemePreview();
      this.dropUndoToasts();   // (the Undo messages of Settings go with it)
      if (editorIsOpen()) editor.closeThemeStep();
      clicker.cancel();   // (set-up or test of a clicker stops with the panel: no key press is held back from the talk)
      const target = toSlides ? null : this.returnFocus, after = toSlides ? null : this.afterClose;
      this.returnFocus = this.afterClose = null;
      if (after) after();
      else focusReturn.restore(target);
      controlTips.hide();   // (the focus came back to the gear by a key: no tip of it over the progress dots)
    },

    /** Closes the panel for a window of its own (`run` opens it); when that window closes, the panel opens again at button `id` (like Connect). */
    openBesides(run, id) {
      const back = this.returnFocus, after = this.afterClose, page = this.page;
      this.close(true);
      modalWindow.thenReturn(() => {
        this.page = page;   // (back on the page of the button, not on Quick)
        this.open();
        this.returnFocus = back;   // (Close still goes back to what opened Settings)
        this.afterClose = after;
        byId(id).focus();
      });
      run();
    },
    /** Creates the pickers, the time fields and the button actions once. */
    build() {
      this.buildNav();
      this.buildHeads();
      const card = this.element.querySelector('.settings-card');   // (a phone: Settings is a sheet from the bottom; the handle and the title pull it down, so does a tap beside it)
      [card.querySelector('.sheet-handle'), card.querySelector('.settings-header')].forEach(handle => pullSheet(handle, card, (dy, far) => { if (far && dy > 0) this.close(); }, () => phoneWidth.matches));
      this.buildThemePane();
      this.buildColorPickers();
      colorPicker.build();
      if (!hasPresenterView()) this.element.querySelectorAll('[data-presenter-tool]').forEach(card => { card.hidden = true; });   // (a copy for viewing: no talk length, clicker, projector check or voice Next; they are the presenter's tools)
      if (!hasPresenterView()) this.element.querySelectorAll('[data-ui-viewer]').forEach(text => { text.dataset.ui = text.dataset.uiViewer; });   // (round 253: a viewer's own words, without the presenter view or the projector; the texts are made at the first opening)
      settingsQuick.build();
      this.buildEstimateFields();
      byId('timesFold').addEventListener('toggle', () => this.renderTimes());   // (the time of each slide: drawn when the fold opens)
      byId('routeSelect').addEventListener('change', event => talkRoutes.choose(event.target.value));   // the talk version presented (section 10)
      this.wirePresenting();
      this.wireTheme();
      this.wireTimePlan();
      this.wireFiles();
      clicker.setUp();   // Set up a clicker
      byId('btnProjectorCheck').addEventListener('click', () => { this.close(); projectorCheck.open(); });   // (a preview: nothing saved)
      if (hasPresenterView()) byId('btnTechCheck').addEventListener('click', () => this.openBesides(openTechCheck, 'btnTechCheck'));   // the Tech check
      if (hasPresenterView()) byId('btnConnect').addEventListener('click', () => { this.close(); openConnect('settings'); });   // (closing it comes back here)   // the Connect window (section 12e)
      byId('btnCloseSettings').addEventListener('click', () => this.close());
      byId('settingsSearch').addEventListener('input', event => this.search(event.target.value));
      this.onClick('btnResetBrowser', () => this.resetBrowser());
      this.onClick('btnResetVoice', () => this.resetVoice());
      this.onClick('btnResetPrint', () => this.resetPrint());
      this.wireUndo();
      if (hasEditor()) byId('btnEditorFonts').addEventListener('click', () => { this.close(true); editor.showDeckFonts(); });   // (in the editor the fonts are the file's: All slides › Fonts)
      if (hasEditor()) { byId('btnEditorRoutes').hidden = false; byId('btnEditorRoutes').addEventListener('click', () => { this.close(true); editor.showTalkVersions(); }); }   // (talk versions are made in the editor: one press there)
      // a click outside the card closes the panel (only when the press also started outside it,
      // so selecting text in a field and releasing outside does not close it)
      let pressStartedOutside = false;
      this.element.addEventListener('pointerdown', event => { pressStartedOutside = event.target === this.element; });
      this.element.addEventListener('click', event => {
        if (pressStartedOutside && event.target === this.element) this.close();
      });
    },

    /** Runs `action` when the button `id` is pressed, then draws the panel and the presenter view again. */
    onClick(id, action) {
      byId(id).addEventListener('click', () => { action(); this.render(); updatePresenterView(); });
    },

    /** Wires the presenting cards: spotlight, booth mode, narrated play, slide language, live captions and calm motion. */
    wirePresenting() {
      const onClick = (id, action) => this.onClick(id, action);
      // spotlight: size (% of the slide height), darkness (%) and "show while the mouse moves"
      const onSpotlightChange = (id, eventName, read) => byId(id).addEventListener(eventName, event => {
        const next = Object.assign(spotlightSettings.current(), read(event.target)), file = spotlightSettings.defaults();
        if (Object.keys(file).every(key => file[key] === next[key])) spotlightSettings.reset(); else spotlightSettings.save(next);   // (back at the file's values: nothing kept in this browser)
        this.renderStates();
        pointerTools.applySpotlightSettings();
        this.renderSpotlight();
      });
      onSpotlightChange('spotlightSize', 'input', input => ({ sizePercent: Number(input.value) }));
      onSpotlightChange('spotlightDim', 'input', input => ({ dimPercent: Number(input.value) }));
      onSpotlightChange('spotlightFollow', 'change', input => ({ followEnabled: input.checked }));
      onClick('btnResetLook', () => this.resetLook());

      // booth mode and live captions
      byId('boothSeconds').addEventListener('change', event => {
        const seconds = clamp(parseInt(event.target.value, 10) || CONFIG.booth.slideSeconds, CONFIG.booth.minSeconds, CONFIG.booth.maxSeconds);
        boothMode.saveSeconds(seconds);
        event.target.value = seconds;
      });
      byId('btnStartBooth').addEventListener('click', () => boothMode.start());
      byId('btnStartNarrated').addEventListener('click', () => narratedPlay.toggle());
      byId('slideLanguage').addEventListener('change', event => deckLanguages.choose(event.target.value));   // the language of the slides (section 4b)
      const languageSelect = byId('captionsLanguage');
      CONFIG.captions.languages.forEach(({ code, label }) => languageSelect.append(new Option(label, code)));
      languageSelect.addEventListener('change', () => liveCaptions.saveLanguage(languageSelect.value));
      byId('captionsOn').addEventListener('change', event => { if (event.target.checked) liveCaptions.start(); else liveCaptions.stop(); });
      byId('captionsPause').addEventListener('input', event => { liveCaptions.save({ pauseMs: Number(event.target.value) * 1000 }); this.renderBoothAndCaptions(); });
      byId('captionsPlace').addEventListener('change', event => { liveCaptions.save({ place: event.target.value }); liveCaptions.resend(); });
      byId('captionsNoFillers').addEventListener('change', event => liveCaptions.save({ noFillers: event.target.checked }));   // (the next words heard leave out um and euh)   // (top or bottom of the slide; the slide keeps its size)
      captionControls.wireSettings();   // offline state, download, translated languages (16-caption-translation)
      transcriptKeeper.wireSettings();   // Show captions on the slide, Keep a transcript, Transcripts… (16-transcript-keeper)
      byId('calmMotion').addEventListener('change', event => calmMotion.set(event.target.checked));
      byId('zoomReading').addEventListener('change', event => zoomReading.set(event.target.checked));   // (round 250: at high zoom, the words beside the slide)
      byId('btnEasyReading').addEventListener('click', () => this.easyReading());
      byId('letterKeys').addEventListener('change', event => letterKeys.set(event.target.checked));
    },

    /** Wires the theme buttons: delete, save under a name, reset the colours (the tiles: buildThemePane). */
    wireTheme() {
      const onClick = (id, action) => this.onClick(id, action);
      onClick('btnDeleteTheme', () => {
        const name = colorSettings.activeThemeName();
        if (!themeLibrary.isInBrowser(name)) return;
        const colours = themeLibrary.colorsOf(name);
        themeLibrary.remove(name);
        colorSettings.reset();
        showToast(ui('toast.themeDeleted', { name }), undefined, { label: ui('toast.themeUndo'), run: () => { themeLibrary.save(name, colours); colorSettings.useTheme(name); this.render(); updatePresenterView(); } });
        const undo = document.querySelector('.toast button');
        if (undo) undo.focus({ preventScroll: true });   // (Delete is gone now: the keyboard goes on from Undo)
      });
      byId('themeName').addEventListener('keydown', event => { if (event.key === 'Enter') byId('btnSaveTheme').click(); });
      onClick('btnSaveTheme', () => {
        const typed = byId('themeName').value.trim();
        if (!typed) { showToast(ui('toast.themeNameNeeded')); return; }
        const name = cleanThemeName(typed, ui('theme.defaultName'));
        if (themeLibrary.isBuiltIn(name)) { showToast(ui('toast.themeNameBuiltIn', { name })); return; }
        const replaced = themeLibrary.isInBrowser(name);
        themeLibrary.save(name, colorSettings.currentWithLook());
        colorSettings.useTheme(name);
        byId('themeName').value = '';
        showToast(ui(replaced ? 'toast.themeUpdated' : 'toast.themeSaved', { name }));
      });
      onClick('btnResetColors', () => colorSettings.reset());
    },

    /** Wires the Time card: the talk length, reset the plan, and Plan from (this talk's realized times or rehearsals). */
    wireTimePlan() {
      const onClick = (id, action) => this.onClick(id, action);
      byId('talkMinutes').addEventListener('change', event => {
        timePlan.setTalkMinutes(clamp(Math.round(Number(event.target.value)) || 0, 0, 600));
        this.render();
        updatePresenterView();
      });
      onClick('btnResetEstimates', () => this.resetTalk());
      onClick('btnFitTalk', () => { if (this.fitTalk()) { this.render(); updatePresenterView(); showToast(ui('settings.fitTalkDone', { minutes: timePlan.talkMinutes() })); } });
      onClick('btnUsePlanFrom', () => {
        const source = byId('planSource').value, seconds = this.planSecondsOf(source), count = Object.keys(seconds).length;
        if (!count) { showToast(source === 'talk' ? ui('toast.noRealizedTimes', { seconds: CONFIG.pace.minimumRealizedSeconds }) : ui('rehearse.noTimes')); return; }
        if (!editorIsOpen() && !askToConfirm(ui('settings.confirmPlanFrom', { count }))) return;   // (in the editor Ctrl+Z takes it back)
        showToast(ui('settings.planUsed', { count: applyPlanSeconds(seconds) }));
      });
    },
    /** Spread over N min: the planned times fit the talk length (with the editor open: its talk, one undo step). False without a talk length. */
    fitTalk() {
      if (!editorIsOpen()) return timePlan.fitToTalk();
      if (!timePlan.talkMinutes()) return false;
      editor.fitTimesTo(timePlan.talkMinutes());
      timePlan.load();   // (the times kept in this browser for those slides gave way to the file's)
      return true;
    },
    /** The choices of Plan from: this talk's realized times, the average of the kept rehearsals, each rehearsal (newest first). */
    planSources() {
      const runs = rehearsals.saved();
      return [['talk', ui('settings.planFromTalk')]].concat(runs.length > 1 ? [['average', ui('settings.planFromAverage')]] : [],
        runs.slice().reverse().map(run => ['run:' + run.at, ui('settings.planFromRun', { when: rehearsals.whenText(run.at) })]));
    },
    /** The seconds per slide name of a choice of planSources. */
    planSecondsOf(source) {
      if (source === 'talk') return realizedSecondsByName(buildRunReport());
      const runs = rehearsals.saved();
      return rehearsals.averages(source === 'average' ? runs : runs.filter(run => 'run:' + run.at === source));
    },

    /** Wires the file cards: export and import, print, the cue sheet, Save a copy and the layouts button. */
    wireFiles() {
      const onClick = (id, action) => this.onClick(id, action);
      // export and import
      onClick('btnExportPlan', () => downloadJson('time-plan', buildTimePlanExport()));
      onClick('btnExportReportCsv', () => downloadFile(exportFileName('realized-times', 'csv'), runReportToSpreadsheet(buildRunReport()), 'text/csv'));
      onClick('btnExportReportJson', () => downloadJson('realized-times', buildRunReport()));
      if (byId('btnExportTexts')) onClick('btnExportTexts', () => downloadJson('texts', slideTexts.buildExport()));
      if (byId('btnResetTexts')) onClick('btnResetTexts', () => {
        if (!slideTexts.hasChanges() && !Object.keys(interfaceTexts.overrides()).length) return;
        if (!askToConfirm(ui('confirm.resetTexts'))) return;
        textEditor.resetAll();
      });
      onClick('btnExportTheme', () => {
        const theme = buildThemeExport();
        const slug = fileSlug(theme.name) || 'theme';
        downloadJson('theme-' + slug, theme);
      });
      const fileInput = byId('importFile');
      byId('btnImport').addEventListener('click', () => fileInput.click());
      fileInput.addEventListener('change', () => {
        if (fileInput.files[0]) importFile(fileInput.files[0]);
        fileInput.value = '';   // so the same file can be imported again
      });

      // presentation file
      const printFrom = withNotes => (hasEditor() && editorIsOpen() ? editor.exportPdf(withNotes) : printSlides(withNotes));   // (inside the editor: its own PDF export)
      onClick('btnPrint', () => printFrom({ slides: false, lines: 'lines', notes: true }[byId('printKind').value] ?? false));   // (one Print: slides, handout with writing lines, or with notes)
      onClick('btnPrintInk', () => ink.printPdf());   // the slides with the lines drawn in this talk (section 9)
      onClick('btnClearInk', () => { ink.clearAll(); this.render(); });
      ['Slides', 'Handout'].forEach(kind => { const box = byId('printWhite' + kind); if (box) box.addEventListener('change', () => printOnWhite.set(kind.toLowerCase(), box.checked)); });   // (Print on white, kept in this browser)
      if (hasPresenterView()) {   // the cue sheet: its start time and picture column are kept in this browser
        const cueOptions = () => ({ start: byId('cueStart').value, thumbs: byId('cueThumbs').checked });
        ['cueStart', 'cueThumbs'].forEach(id => byId(id).addEventListener('change', () => presenterView.saveCueOptions(cueOptions())));
        onClick('btnPrintCues', () => presenterView.printCues(cueOptions()));
      }
      onClick('btnSaveCopy', () => {
        try {
          downloadFile(CONFIG.copyFileName, buildPresentationCopy(), 'text/html');
        } catch (error) {
          showToast(ui('toast.saveCopyFailed', { error: error.message }));
        }
      });
      const isEmbedded = window.top !== window;   // inside a web page (e.g. the published artifact) downloads may be blocked
      byId('btnSaveCopy').hidden = isEmbedded;
      byId('saveCopyEmbeddedNote').hidden = !isEmbedded;
      byId('btnShowTemplates').closest('section').hidden = !byId('slideTemplates');   // a copy without the editor has none (Look › More: Slide layouts)
      byId('btnShowTemplates').dataset.ui = SHOW_TEMPLATES ? 'settings.hideTemplates' : 'settings.showTemplates';
      byId('btnShowTemplates').addEventListener('click', () => {
        const hasRealizedTimes = presenterTimer.initialized && scenes.some((scene, index) => paceTracker.spentOn(index) >= 1000);
        if (hasRealizedTimes && !askToConfirm(ui('confirm.reloadForTemplates'))) return;
        const url = new URL(location.href);
        url.hash = '';
        if (SHOW_TEMPLATES) url.searchParams.delete('templates');
        else { url.searchParams.set('templates', '1'); url.hash = 'template-title'; }
        location.href = url.href;
      });
    },

