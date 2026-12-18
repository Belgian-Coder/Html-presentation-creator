//@ Section 13: the settings panel, helpers: SETTINGS_GROUPS, SETTINGS_ICONS, SETTINGS_STATES, the quick tiles, foldSearchText, settingsMatch, settingsScore and the other search helpers (the object settingsPanel starts in 13-settings-panel-open).
//@ uses: printOnWhite, byId, ui, timePlan, rehearsals, themeLibrary, colorSettings, boothMode, liveCaptions, captionControls (from 02-state, 01-config, 03-helpers, 04-texts, 03c-interface, 10-timer, 10-rehearsals, 13-themes, 13-files-import, 13-copy-policy, 13-projector-check, 13-colour-picker, 14-texts, 16-booth-captions, 16-live-captions, 16-caption-translation, 09-controls-modal, 16-narrated-play)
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
    'settings.fileHeading': 'file', 'settings.layoutsHeading': 'deck', 'settings.keptHeading': 'history', 'settings.letterHeading': 'keyboard', 'settings.menusHeading': 'menu', 'devices.heading': 'sliders' };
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
    ['version', 'route', 'route.quickName', 'viewer', 'card', 'route.heading'], ['language', 'globe', 'settings.quickLanguage', 'both', 'card', 'lang.heading'], ['captions', 'text', 'settings.nowCaptions', 'both', 'switch', 'captionsOn'],
    ['theme', 'palette', 'settings.quickLightDark', 'both', 'theme'], ['size', 'type', 'settings.quickSize', 'viewer', 'size'], ['easy', 'eye', 'settings.easyHeading', 'both', 'easy'],
    ['calm', 'pause', 'settings.calmHeading', 'both', 'switch', 'calmMotion'], ['length', 'clock', 'settings.timesHeading', 'presenter', 'card', 'settings.timesHeading'],
    ['rehearse', 'timer', 'rehearse.heading', 'presenter', 'card', 'rehearse.heading'], ['tech', 'check', 'tech.heading', 'presenter', 'card', 'tech.heading'], ['print', 'file', 'settings.quickPrint', 'presenter', 'card', 'settings.printHeading'],   // (round 286: the presenter's page holds the next things a presenter looks for, not a mostly empty page)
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
  function foldSearchText(text) { return foldAccents(text).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\bcolou(?=r)/g, 'colo').replace(/\bgrey/g, 'gray'); }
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
