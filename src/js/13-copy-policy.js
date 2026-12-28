//@ Section 13: buildPresentationCopy, COPY_POLICY (what stays private), narrowToSlides, serializeDocument.
//@ uses: dataBlocks, CONFIG, root, deck, stage, DECK_ID, storage, hasOwn, parseJsonOr, slideRefs, remapSlideRefs, interfaceTexts, ui, spotlightSettings, speakers, isHexColor, themeLibrary, colorSettings, slideTexts, imageSwaps, editor, renumberSlideBanners, talkRoutes, timePlan (from 01b-data-blocks, 01-config, 02-state, 03-helpers, 04-texts, 10-speakers-cues, 13-themes, 14-texts, 15-images, 17-editor-core-editor, 17-editor-layouts, 03-helpers-slide-refs, 09-controls-pointer, 10-talk-routes, 10-timer)
//@ where: shared
  /* ---- Save a copy of the whole presentation with the settings written into it ----
     The page keeps the HTML as it was loaded (originalHtml()). The copy gets the current time plan
     as data-estimate values, all themes in the THEMES block, the spotlight settings as data-spotlight
     on the deck, the changed slide texts in the slides themselves, the interface texts in their
     block, and a new deck id, so the browser starts the copy with exactly these values instead of
     settings saved for the original. */
  function buildPresentationCopy() {
    const copy = new DOMParser().parseFromString(originalHtml(), 'text/html'), broken = dataBlocks.brokenIn(copy);
    applySlideSettingsTo(copy);
    applyGlobalSettingsTo(copy);
    applyCopyPolicy(copy, new Set(['all']));   // (what no copy keeps: an old interface table)
    dataBlocks.restore(copy, broken);   // (a data block that cannot be read keeps its own text: never emptied or reduced)
    giveNewDeckId(copy);
    return serializeDocument(copy);
  }

  /** The settings of single slides, kept in this browser, written into `copy`: time plan (only the times
      this browser changed), changed texts, swapped images. Running it twice changes nothing more. */
  function applySlideSettingsTo(copy) {
    const savedTimes = storage.read(CONFIG.storageKeys.estimates) || {};
    copy.querySelectorAll('section.scene[data-name]').forEach(section => {
      const seconds = savedTimes[section.getAttribute('data-name')];
      if (Number.isFinite(seconds)) section.setAttribute('data-estimate', seconds);
    });
    const talk = storage.read(CONFIG.storageKeys.talkMinutes), copyDeck = copy.getElementById('deck');
    const routes = copyDeck && parseJsonOr(copyDeck.getAttribute('data-routes'), null), versionTimes = route => route && typeof route.id === 'string' && talkRoutes.cleanTimes(storage.read(timePlan.routeKey(route.id)));
    if (Array.isArray(routes) && routes.some(versionTimes)) {   // (round 252: a version's times this browser kept (a rehearsal used as its times) go into its "times")
      routes.forEach(route => { const kept = versionTimes(route); if (kept) route.times = Object.assign({}, route.times, kept); });
      copyDeck.setAttribute('data-routes', JSON.stringify(routes));
    }
    if (Number.isFinite(talk) && copyDeck) { if (talk) copyDeck.setAttribute('data-talk-minutes', talk); else copyDeck.removeAttribute('data-talk-minutes'); }
    slideTexts.writeInto(copy);
    if (dataBlocks.readable('deckAssets', copy)) imageSwaps.writeInto(copy);   // (an ASSETS block that cannot be read is written back as it was: a swap would lose its file, so it stays in this browser)
  }

  /** The settings of the whole presentation written into `copy`: all themes (the one on screen as "active"),
      the spotlight settings and the interface texts (`keepPacked`: a file the author keeps, whose texts this browser did not change, keeps them packed). */
  function applyGlobalSettingsTo(copy, themeName, keepPacked) {
    const themesBlock = copy.getElementById('deckThemes');
    const interfaceTextsBlock = copy.getElementById('deckUiTexts');
    const copyDeck = copy.getElementById('deck');
    if (!themesBlock || !copyDeck || !interfaceTextsBlock) throw new Error(ui('error.copyBlocksMissing'));
    const themes = themeLibrary.all();
    let active = colorSettings.activeThemeName();
    if (themeName && hasOwn(themes, themeName)) {   // New presentation: the theme chosen in the window starts the deck
      active = themeName;
    } else if (colorSettings.hasOverrides() || !active) {
      active = 'Custom';
      for (let n = 2; hasOwn(themes, active); n++) active = 'Custom ' + n;   // never replace an existing theme
      themes[active] = colorSettings.currentWithLook();
    }
    const json = JSON.stringify({ active, themes }, null, 2).replace(/</g, '\\u003c');   // never closes the <script> by accident
    themesBlock.textContent = '\n' + json + '\n';
    copyDeck.setAttribute('data-spotlight', JSON.stringify(spotlightSettings.current()));
    const startColors = themeName && hasOwn(themes, themeName) && isHexColor((themes[themeName] || {})['--color-background']) ? themes[themeName] : colorSettings.current();
    copyDeck.setAttribute('data-backdrop', startColors['--color-background']);   // (the first paint of the copy: the script at the top of the stage)
    const packed = interfaceTextsBlock.getAttribute('type') === 'application/x-gzip-base64';
    if (packed && keepPacked && !Object.keys(interfaceTexts.overrides()).length) return;   // (Save, Save as: the file's own texts, packed as build.py wrote them; build.py --extract and deck.py unpack them)
    interfaceTextsBlock.textContent = '\n' + JSON.stringify(interfaceTexts.merged(), null, 2).replace(/</g, '\\u003c') + '\n';
    if (packed) interfaceTextsBlock.setAttribute('type', 'application/json');   // (a copy for someone else, or texts changed in this browser: plain)
  }

  /* ---- What stays private: ONE table of the private things and the copies they must not reach ----
     A copy is made for a named destination; serialize and New presentation both run applyCopyPolicy on the copy BEFORE the unused
     files are dropped, so a recording, a table or a block that leaves the copy takes its files with it. Destinations:
       view (no editor: also review and narrated copies), share (view without review: no review ids), review, narrated, noPresenter, slidesOnly (no speaker
       notes: also review and narrated), noNarration (slidesOnly or review, not narrated), preview (Play from here), new (New presentation: a fresh deck that keeps only
       theme and layouts), noInk (review without withInk), slideCopy (a slide copied to hold dropped photos: cleanCopiedSlide; only the 'attr', 'attrs' and 'remove' rows reach it),
       lean (view and noPresenter together), all (every copy and the file's own save, also Settings' Save a copy).
     A row: [destinations that drop it, kind, what, only on (a selector, 'attr' and 'attrs' rows)]. 'attr' takes the attributes off every element (the deck too), 'attrs'
     every attribute that is one of the names or starts with one and "-" (its languages: data-narration-nl), 'json' empties a data block (or, 'empty', clears a text
     block), 'remove' takes out the elements of a selector, 'texts' drops the interface texts whose key starts with one of the prefixes,
     'spoken' the words of a computer voice where a recording in the same language plays. */
  const COPY_POLICY = [
    ['all', 'remove', 'script#deckUiTextsLang'],   // (the Dutch and French interface table of files saved before round 231: the interface is English only now)
    ['view slidesOnly noPresenter preview new', 'attr', 'data-rehearsal-audio'],   // (the author's own voice recordings)
    ['view slidesOnly noPresenter preview new', 'attr', 'data-transcripts'],   // (the talk's kept transcripts: the speaker's words, like the notes)
    ['view slidesOnly noPresenter new slideCopy', 'attr', 'data-cues data-speaker-roles'],   // (production cues are private like the speaker notes)
    ['new noNarration', 'attr', 'data-talk-minutes'],   // (the talk's length belongs to the old slides, and it is the speaker's plan like data-estimate)
    ['new', 'attr', 'data-languages'],   // (the old slides' translations: a new deck starts in one language)
    ['new slidesOnly', 'attr', 'data-routes'],   // (talk versions: the old slides', and planning, not for a reviewer, a learner or an audience copy without notes (round 249: slidesOnly also covers review and narrated))
    ['new slidesOnly', 'attr', 'data-optional-chapters'],   // (what may be left out when late: the presenter's planning)
    ['noNarration', 'attr', 'data-estimate', 'section.scene'],   // (round 295: planned seconds are the speaker's plan: not for an audience (slides only) or a reviewer; a narrated copy keeps them, a slide without narration waits that long)
    ['view slidesOnly noPresenter', 'attr', 'data-spotlight'],   // (round 295: the author's own pointer and spotlight settings of this browser: not in an audience, review or narrated copy; round 303: nor in any copy that goes to someone else (with notes, without the presenter view, a print copy): only Save, Save as and Play from here keep them)
    ['view new slideCopy', 'attr', 'data-editor-note data-editor-note-done data-review-ids data-editor-home data-editor-guides'],
    ['view', 'attr', 'data-editor-name'],   // (layer names are the author's own words; a slide copied inside the deck keeps them)
    ['view new slideCopy', 'attr', 'data-trans-state'],   // (which translations a machine made and what original they belong to: for the editor's review)
    ['view new', 'attr', 'data-glossary'],   // (the translation glossary: words never translated, word pairs, je or u)   // (notes and comments for the editor)
    ['share new slideCopy', 'attr', 'data-rid data-rid-next'],   // (the ids that tie a review comment to its element: only a copy for review carries them)
    ['view new', 'attr', 'data-from-table data-from-column data-from-row data-block data-office-table'],   // (the marks that link a slide to a data table or a block)
    ['view preview', 'remove', '.speaker-notes [data-sample]'],   // (a starter's example tip, never edited: not the speaker's words, so not in a copy without the editor, nor in Play from here or a print; the exports drop it with notesWithoutSamples)
    ['view slidesOnly preview', 'attr', 'data-sample data-samples data-editor-step-added'],   // (example-text marks, and a click the editor added with an animation, only matter to the editor)
    ['slideCopy', 'attr', 'data-note-step', '.speaker-notes '],   // (only the notes': a chart's callout keeps its click)
    ['slidesOnly slideCopy', 'attr', 'data-speaker'],   // (who presents which chapter is for the presenters, not for a copy without notes)
    ['narrated', 'spoken', 'data-narration-tts'],   // (spoken words made from the notes, on a slide whose recording is what plays: in each language by itself)
    ['noNarration slideCopy', 'attrs', 'data-narration data-transcript', 'section.scene'],   // (a narration, its spoken words and transcript, in every language: made from the notes, so not in a copy without them nor for a reviewer)
    ['slideCopy', 'attr', 'data-advance data-branch data-rejoin data-estimate', 'section.scene'],   // (the copied slide's own place in the talk: its auto-advance, lesson branches and planned time; data-skip and data-backup stay on purpose: photos that overflow a skipped or backup slide stay skipped or backup with it)
    ['slideCopy', 'attrs', 'data-tr', '.speaker-notes'],   // (the notes' translations: the notes stay with the slide they were written for)
    ['view new', 'json', 'deckTables deckBlocks'],
    ['new', 'json', 'deckAnimations'],
    ['new', 'empty', 'deckCustomJs'],   // (the presentation's own program belongs to the old deck: its slides' scripts go with their slides)
    ['view', 'remove', 'template#slideTemplates'],
    ['view', 'remove', '[data-needs="editor"]'],   // (a line about the editor, "Press E to edit": a copy without the editor has no E)
    ['view noPresenter', 'remove', '[data-needs="both"]'],   // (round 258: the title's "Slides · Presenter view · Editor" names both parts, so a copy without either drops it)
    ['noPresenter', 'remove', '[data-needs="presenter"]'],   // (a line about the presenter view, "press P": a copy without it has no P)
    ['slidesOnly', 'remove', '.speaker-notes'],
    ['noInk slideCopy', 'remove', 'svg[data-ink]'],   // (drawings kept from a talk: a copy for review leaves them out unless it is made With drawings)
    ['view', 'texts', COPY_UNUSED_TEXTS.view],   // (round 283: the keys no code of a copy without the editor reads)
    ['noPresenter', 'texts', COPY_UNUSED_TEXTS.noPresenter],   // (the same for a copy without the presenter view)
    ['lean', 'texts', COPY_UNUSED_TEXTS.lean],   // (and what only a copy without both can do without)
    ['view', 'texts', 'editor. cmd. fx.set. fx.hint. ai.'],   // (shared texts, like the chart kinds of the reading view, have other keys; round 256: the AI texts (ai.) only the editor's code asks for)
  ];

  /** A copy of a slide's notes (`aside`) for an export others read (reading version, PowerPoint notes, the show pack's cue sheet): without the starter's example tips (data-sample, as COPY_POLICY drops them from copies) and, round 246, without the bridge lines (→, the presenter's private cue); null when there are no notes. */
  function notesWithoutSamples(aside) {
    if (!aside) return null;
    const own = aside.cloneNode(true);
    own.querySelectorAll('[data-sample]').forEach(tip => tip.remove());
    return dropBridgeLines(own);
  }

  /** The words a text holds between its quotes, commas, colons and brackets, as a Set: a font family named anywhere in it is one of them whole ("Inter" is not in "Interactive"); in a `font:` shorthand the family after the size ("bold 2rem/1.2 Inter Tight") too. */
  function fontNamesIn(text) {
    const names = new Set();
    String(text).split(/&quot;|&#39;|&apos;|&amp;|[,;:='"\\<>{}()\[\]\n]+/).forEach(part => {
      const name = part.replace(/\s+/g, ' ').trim();
      if (!name) return;
      names.add(name);
      const family = /(?:^| )[\d.]+(?:px|r?em|pt|%|vw|vh|vmin|vmax|ch|ex|cqw|cqh)(?:\/\S+)? (.+)$/.exec(name);   // (round 242: a font shorthand names its family after the size)
      if (family) names.add(family[1]);
    });
    return names;
  }

  /** The fonts block of a copy to share (no editor) with only the fonts it uses: the theme's (as shown now), Easy reading's and any
      font named in its slides, text styles, custom CSS or kept themes. The full file keeps them all, so opening it brings every font back. */
  function usedFontFaces(cssText, copy, customCss) {
    const theme = getComputedStyle(root), block = id => (copy.getElementById(id) || {}).outerHTML || '';
    const custom = customCss === undefined ? block('deckCustomCss') : customCss;
    const named = fontNamesIn(['--font-display', '--font-numbers', '--font-body', '--font-mono'].map(token => theme.getPropertyValue(token)).join(',') + ',' + block('deck') + ',' + block('deckTextStyles') + ',' + block('deckThemes') + ',' + ['deckBlocks', 'deckCustomJs', 'deckAnimations'].map(block).join(',') + ',' + custom);
    ['Red Hat Display', 'Red Hat Text', 'Red Hat Mono'].forEach(name => named.add(name));   // (Settings › Look can still switch to any theme the copy keeps; Easy reading's fonts always stay)
    const baseFonts = ['Bricolage Grotesque', 'Instrument Sans', 'JetBrains Mono', 'KeyArrows'];   // (css/base.css: a kept theme that names no font of its own shows these)
    try {
      const themes = Object.values(JSON.parse(copy.getElementById('deckThemes').textContent).themes);
      if (themes.some(theme => ['--font-display', '--font-body', '--font-mono'].some(token => !theme[token]))) baseFonts.forEach(name => named.add(name));
    } catch (error) { /* no themes block, or one that cannot be read */ }
    return cssText.replace(/@font-face\s*\{[^}]*\}\s*/g, rule => { const family = (rule.match(/font-family:\s*'([^']+)'/) || [])[1]; return !family || named.has(family) ? rule : ''; });
  }

  /** The effects a copy names, from `texts` (its attributes, and the texts of its scripts, styles and templates that are not packed): a Set of the
      words "fx-..." in them (fx-poll, fx-poll-row); null when its own code builds such a name ('fx-' + a name: then every effect may be used). */
  function effectNamesIn(texts) {
    const named = new Set();
    for (const text of texts) {
      if (/fx-['"`$]/.test(text)) return null;
      (String(text).match(/fx-[a-z0-9-]+/g) || []).forEach(token => named.add(token));
    }
    return named;
  }
  /** Round 256 (lean copies): the style sheet pieces of the effects that nothing in a copy names, out of the copy (`copy`: a document; `extra`: texts of
      it held out of the document, editor.buildCopy). build.py packs each effect's own block of the style sheet as a piece with data-fx="fx-NAME";
      a copy without the editor drops the pieces whose effect (or a part of it, fx-NAME-...) no attribute, script or style of the copy names, as it
      drops the editor's code. Returns { count, bytes } of what left. */
  function dropUnusedEffectCss(copy, extra = []) {
    const pieces = Array.from(copy.querySelectorAll('script[data-fx]')).filter(piece => piece.hasAttribute('data-pack'));
    if (!pieces.length) return { count: 0, bytes: 0 };
    const texts = extra.slice();
    copy.querySelectorAll('*').forEach(element => {
      if (element.hasAttribute('data-pack')) return;   // (the packed code itself, and the pieces' own data-fx)
      for (const attribute of element.attributes) texts.push(attribute.value);
      if (/^(script|style|template)$/.test(element.localName) && !/gzip/.test(element.getAttribute('type') || '')) texts.push(element.innerHTML);   // (packed code and data hold no names: never read)
    });
    const named = effectNamesIn(texts);
    if (!named) return { count: 0, bytes: 0 };
    const pieceNames = pieces.map(piece => piece.getAttribute('data-fx'));
    const own = (fx, token) => !pieceNames.some(other => other.length > fx.length && other.startsWith(fx + '-') && (token === other || token.startsWith(other + '-')));   // (fx-code-diff is the code diff's, not fx-code's)
    const used = fx => named.has(fx) || Array.from(named).some(token => token.startsWith(fx + '-') && own(fx, token));
    let count = 0, bytes = 0;
    pieces.forEach(piece => {
      if (used(piece.getAttribute('data-fx'))) return;
      count++;
      bytes += piece.outerHTML.length;
      piece.remove();
    });
    return { count, bytes };
  }

  /** The destinations of a copy (the names COPY_POLICY uses) from serialize's options. */
  function copyDestinations(options) {
    const o = options || {}, names = ['all'];
    if (o.previewCopy) names.push('preview');
    if (o.newDeck) names.push('new');
    if (o.withoutEditor || o.review || o.narrated) names.push('view');
    if (o.narrated) names.push('narrated');
    if (o.review && !o.withInk) names.push('noInk');
    if (o.review) names.push('review'); else if (o.withoutEditor || o.narrated) names.push('share');
    if (o.withoutPresenter || o.review || o.narrated) names.push('noPresenter');
    if (names.includes('view') && names.includes('noPresenter')) names.push('lean');   // (no editor and no presenter view)
    if (o.withoutNotes || o.review || o.narrated) names.push('slidesOnly');
    if ((o.withoutNotes || o.review) && !o.narrated) names.push('noNarration');
    return new Set(names);
  }

  /** True when a data block's text holds nothing: empty, {} or one empty list ({"tables": []}, as the editor writes it after the last one went). */
  function isEmptyData(text) { return /^\s*(\{\s*("\w+"\s*:\s*\[\s*\]\s*)?\})?\s*$/.test(text); }
  /** Takes everything COPY_POLICY lists for these destinations out of `copy`; returns what each row took out of the copy itself (not its layouts) as [{ row, count }], rows that found something only (round 249: the receipt of Save a copy reads it). */
  function applyCopyPolicy(copy, destinations) {
    const scopes = () => [copy, ...Array.from(copy.querySelectorAll('template')).map(template => template.content)], removed = [];
    COPY_POLICY.filter(row => row[0].split(' ').some(name => destinations.has(name))).forEach(row => {
      const [, kind, what, only = ''] = row, list = what.split(' ');
      let count = 0;
      const own = element => { if (!element.getRootNode || element.getRootNode().nodeType !== 11) count++; };   // (counted only in the copy's own slides and blocks, not in a layout it keeps: a template's content is a fragment)
      const inAll = selector => scopes().flatMap(scope => (scope.matches && scope.matches(selector) ? [scope] : []).concat(Array.from(scope.querySelectorAll(selector))));   // (the layouts a copy keeps are part of it: the policy reaches into them too; `copy` may be one slide, which counts too)
      if (kind === 'attrs') inAll(only || '*').forEach(element => { let hit = false; Array.from(element.attributes).forEach(({ name }) => { if (list.some(prefix => name === prefix || name.startsWith(prefix + '-'))) { element.removeAttribute(name); hit = true; } }); if (hit) own(element); });
      else if (kind === 'attr') inAll(list.map(name => only + '[' + name + ']').join(', ')).forEach(element => { own(element); list.forEach(name => element.removeAttribute(name)); });
      else if (kind === 'spoken') inAll('section.scene').forEach(scene => Array.from(scene.attributes).forEach(({ name }) => { if ((name === what || name.startsWith(what + '-')) && scene.getAttribute('data-narration' + name.slice(what.length))) { own(scene); scene.removeAttribute(name); } }));
      else if (kind === 'remove') inAll(what).forEach(element => { own(element); element.remove(); });
      else if (!copy.getElementById) return;   // (one slide: no data blocks, no interface texts)
      else if (kind === 'json' || kind === 'empty') list.forEach(id => { const block = copy.getElementById(id); if (!block) return; if (!isEmptyData(block.textContent)) count++; block.textContent = kind === 'json' ? '\n{}\n' : ''; });
      else {
        const block = copy.getElementById('deckUiTexts'), table = block && block.getAttribute('type') !== 'application/x-gzip-base64' && dataBlocks.readable('deckUiTexts', copy) ? dataBlocks.read('deckUiTexts', null, copy) : null;   // (a packed or broken block is left as it is: never emptied)
        if (table) { const keys = Object.keys(table), left = keys.filter(key => !list.some(prefix => key.startsWith(prefix))); count = keys.length - left.length; block.textContent = '\n' + JSON.stringify(Object.fromEntries(left.map(key => [key, table[key]])), null, 2).replace(/</g, '\\u003c') + '\n'; }   // (a "</script>" in a text never ends the block)
      }
      if (count) removed.push({ row, count });
    });
    // (a translation holds its words as HTML in an attribute: the private attributes go from that text too)
    const hidden = new Set(COPY_POLICY.filter(row => row[1] === 'attr' && !row[3] && row[0].split(' ').some(name => destinations.has(name))).flatMap(row => row[2].split(' ')));
    if (hidden.size) scopes().flatMap(scope => Array.from(scope.querySelectorAll('*'))).forEach(element => Array.from(element.attributes).forEach(({ name, value }) => {
      if (!/^data-tr-/.test(name) || !/data-/i.test(value)) return;
      // (tags are read as the browser reads them: only \t\n\f\r and space split, an unquoted value may hold < quotes and =, a stray quote or bare = is a name of its own; every name and value is taken whole)
      const cleaned = value.replace(/(<!--(?:-?>|[^]*?(?:--!?>|$))|<[!?][^>]*>?|<\/(?![a-z])[^>]*>?)|<\/?[a-z][^\t\n\f\r />]*(?![^\t\n\f\r />])(?:[\t\n\f\r /]*[^\t\n\f\r />][^\t\n\f\r />=]*(?![^\t\n\f\r />=])(?:[\t\n\f\r ]*=[\t\n\f\r ]*(?:"[^"]*"|'[^']*'|[^\t\n\f\r >"'][^\t\n\f\r >]*(?![^\t\n\f\r >])|(?=>))|(?![\t\n\f\r ]*=)))*[\t\n\f\r /]*>/gi,
        (tag, comment) => comment ? '<!---->' : tag.replace(/(^<\/?[^\t\n\f\r />]*)|[\t\n\f\r /]*([^\t\n\f\r />][^\t\n\f\r />=]*)(?:[\t\n\f\r ]*=[\t\n\f\r ]*(?:"[^"]*"|'[^']*'|[^\t\n\f\r >"'][^\t\n\f\r >]*)?)?/g,
          (all, name, attribute, at) => (name || !hidden.has(attribute.toLowerCase()) ? all : /^(?:[\t\n\f\r />]|$)/.test(tag.slice(at + all.length)) ? '' : ' ')));
      if (cleaned !== value) element.setAttribute(name, cleaned);
    }));
    return removed;
  }

  /** Gives the copy its own deck id (the original id plus "-copy-" and a time stamp), so its settings stay apart; `fresh` (a new
      presentation, Start fresh): an id of its own ("deck-" and a time stamp), nothing of the old deck's name. */
  function giveNewDeckId(copy, fresh) {
    const stamp = Date.now().toString(36);
    copy.getElementById('deck').setAttribute('data-deck-id', fresh ? 'deck-' + stamp + Math.random().toString(36).slice(2, 6) : DECK_ID.replace(/-copy-[a-z0-9]+$/, '') + '-copy-' + stamp);
  }

  /** Carry inherited speakers into the copy's order and return the names that still need roles. */
  function keepSpeakers(kept, speakerOf) {
    const speaking = new Set();
    let heard = '';
    kept.forEach(scene => {
      const who = scene.hasAttribute('data-backup') ? '' : speakerOf.get(scene);
      if (!who || who === heard) return;
      scene.setAttribute('data-speaker', heard = who);
      speaking.add(who);
    });
    return speaking;
  }

  /** The SLIDE banner comment right before a slide (blank space between them skipped), or null. */
  function slideBannerOf(scene) {
    let node = scene.previousSibling;
    while (node && node.nodeType === Node.TEXT_NODE && !node.textContent.trim()) node = node.previousSibling;
    return node && node.nodeType === Node.COMMENT_NODE && /SLIDE/.test(node.data) && !/END OF THE SLIDES/.test(node.data) ? node : null;
  }
  /** Puts a slide into the stage before `anchor` (null: at the end), on lines of its own with its banner comment: the one given (a moved slide's own;
      null: none), else a new one. Insert, move, bring back, New and a copy of some slides all go through here; the numbers in the banners are written when the file is saved (renumberSlideBanners). */
  function placeSlide(parent, scene, anchor, banner) {
    const owner = parent.ownerDocument;
    if (banner === undefined) banner = owner.createComment(' ==================== SLIDE ' + scene.getAttribute('data-name') + ' ==================== ');
    parent.insertBefore(owner.createTextNode('\n\n  '), anchor);
    if (banner) {
      parent.insertBefore(banner, anchor);
      parent.insertBefore(owner.createTextNode('\n  '), anchor);
    }
    parent.insertBefore(scene, anchor);
  }

  /** Narrows a copy of the file to the slides named in `names`, in that order (version: the file then presents one talk
      version, so its list of versions goes). The other slides leave with their banner comments, links to them (slideRefs)
      are cut, and the versions list loses their names. `times` (round 304: a version's own planned seconds by slide name) go into the kept
      slides' data-estimate first, so the copy plans the version's time (COPY_POLICY still takes them out of copies without the plan). Returns how many links were cut. */
  function narrowToSlides(copy, names, version, times) {
    const stageElement = copy.getElementById('stage');
    if (!stageElement) return 0;
    const keep = new Set(names);
    const all = Array.from(stageElement.querySelectorAll(':scope > section.scene'));
    const end = Array.from(stageElement.childNodes).find(node => node.nodeType === Node.COMMENT_NODE && /END OF THE SLIDES/.test(node.data)) || null;
    const byName = new Map(all.map(scene => [scene.getAttribute('data-name'), scene]));
    const speakerOf = new Map(speakers.namesOf(all).map((who, at) => [all[at], who]));   // (who speaks each slide in the whole talk, before slides leave)
    // the line breaks between the slides go too: the kept ones come back each on its own lines, the end marker on its own line
    const nodes = Array.from(stageElement.childNodes), firstAt = all.length ? nodes.indexOf(slideBannerOf(all[0]) || all[0]) : -1;
    const spaces = firstAt < 0 ? [] : nodes.slice(firstAt, end ? nodes.indexOf(end) : undefined).filter(node => node.nodeType === Node.TEXT_NODE && !node.textContent.trim());
    spaces.forEach(node => node.remove());
    all.forEach(scene => {
      if (keep.has(scene.getAttribute('data-name'))) return;
      const banner = slideBannerOf(scene);
      if (banner) banner.remove();
      scene.remove();
    });
    names.forEach(name => {   // the kept slides in the asked order, each with its banner, before the end marker
      const scene = byName.get(name);
      if (!scene) return;
      placeSlide(stageElement, scene, end, slideBannerOf(scene));
    });
    if (end) stageElement.insertBefore(copy.createTextNode('\n  '), end);
    const speaking = keepSpeakers(names.map(name => byName.get(name)).filter(Boolean), speakerOf);
    if (times && typeof times === 'object') names.forEach(name => { const scene = byName.get(name), seconds = times[name]; if (scene && Number.isFinite(seconds) && seconds >= 0) scene.setAttribute('data-estimate', String(Math.round(seconds))); });   // (round 304: the version's own times)
    const cut = remapSlideRefs([stageElement], target => keep.has(target) ? target : '').length;
    const deckElement = copy.getElementById('deck');
    const routes = parseJsonOr(deckElement.getAttribute('data-routes'), []);
    if (version || !Array.isArray(routes)) deckElement.removeAttribute('data-routes');
    else {
      const left = routes.filter(route => route && Array.isArray(route.slides)).map(route => Object.assign({}, route, { slides: route.slides.filter(name => keep.has(name)) }, route.times && typeof route.times === 'object' ? { times: Object.fromEntries(Object.entries(route.times).filter(([name]) => keep.has(name))) } : {})).filter(route => route.slides.length);
      if (left.length) deckElement.setAttribute('data-routes', JSON.stringify(left)); else deckElement.removeAttribute('data-routes');
    }
    if (all.some(scene => !keep.has(scene.getAttribute('data-name')))) {   // (what was said on the slides that leave, and their names, leave too)
      ['data-transcripts', 'data-rehearsal-audio'].forEach(name => deckElement.removeAttribute(name));
      if (deckElement.hasAttribute('data-speaker-roles')) {
        const roles = parseJsonOr(deckElement.getAttribute('data-speaker-roles'), null);
        const entries = roles && typeof roles === 'object' && !Array.isArray(roles) ? Object.entries(roles).filter(([name]) => speaking.has(name)) : [];
        if (entries.length) deckElement.setAttribute('data-speaker-roles', JSON.stringify(Object.fromEntries(entries)));
        else deckElement.removeAttribute('data-speaker-roles');
      }
      const optional = parseJsonOr(deckElement.getAttribute('data-optional-chapters'), []), stay = Array.isArray(optional) ? optional.filter(name => keep.has(name)) : [];
      if (stay.length) deckElement.setAttribute('data-optional-chapters', JSON.stringify(stay)); else deckElement.removeAttribute('data-optional-chapters');
    }
    return cut;
  }

  /** Drop masters and tables used only on omitted slides, keeping shared and unused entries. */
  function dropLeftOutData(copy, model, names) {
    const keep = new Set(names), stage = model.getElementById('stage');
    if (!stage) return false;
    const narrowed = Array.from(stage.querySelectorAll('section.scene')).some(scene => !keep.has(scene.getAttribute('data-name')));
    const cutOfficeTables = new Set();
    stage.querySelectorAll('section.scene[data-office-table]').forEach(scene => {
      if (!keep.has(scene.getAttribute('data-name'))) cutOfficeTables.add(scene.getAttribute('data-office-table'));
    });
    let dropped = false;
    const keptTables = new Set(), omittedTables = new Set(), layouts = copy.getElementById('slideTemplates');
    for (const [id, list, mark] of [['deckBlocks', 'blocks', 'data-block'], ['deckTables', 'tables', 'data-from-table']]) {
      const data = dataBlocks.read(id, null, copy);
      if (!data || !Array.isArray(data[list])) {
        const block = copy.getElementById(id);   // An unreadable library cannot be split into public and private entries.
        if (narrowed && block && !isEmptyData(block.textContent)) { block.textContent = '\n{}\n'; dropped = true; }
        continue;
      }
      const here = id === 'deckTables' ? keptTables : new Set(), gone = id === 'deckTables' ? omittedTables : new Set();
      if (layouts) layouts.content.querySelectorAll('[' + mark + ']').forEach(node => here.add(node.getAttribute(mark)));
      stage.querySelectorAll('[' + mark + ']').forEach(node => {
        const slide = node.closest('section.scene');
        const used = !slide || keep.has(slide.getAttribute('data-name')) ? here : gone;
        used.add(node.getAttribute(mark));
      });
      if (id === 'deckBlocks') {
        const links = new Map();
        const holder = copy.createElement('template');
        const refs = attr => Array.from(holder.content.querySelectorAll('[' + attr + ']'), node => node.getAttribute(attr));
        for (const entry of data.blocks) {
          if (!entry || typeof entry.html !== 'string' || !/data-(block|from-table)/i.test(entry.html)) continue;
          holder.innerHTML = entry.html;
          links.set(entry.name, { blocks: refs('data-block'), tables: refs('data-from-table') });
        }
        // Set iteration visits newly added names once, even when masters refer back to each other.
        const follow = (blocks, tables) => {
          for (const name of blocks) {
            const link = links.get(name);
            if (!link) continue;
            link.blocks.forEach(block => blocks.add(block));
            link.tables.forEach(table => tables.add(table));
          }
        };
        follow(gone, omittedTables);
        for (const name of links.keys()) if (!gone.has(name)) here.add(name);   // unused library masters stay
        follow(here, keptTables);
      }
      const left = data[list].filter(entry => {
        if (entry && id === 'deckTables' && cutOfficeTables.has(entry.name)) return false;
        return !entry || !gone.has(entry.name) || here.has(entry.name);
      });
      if (left.length === data[list].length) continue;
      copy.getElementById(id).textContent = '\n' + JSON.stringify({ ...data, [list]: left }, null, 1).replace(/</g, '\\u003c') + '\n';
      dropped = true;
    }
    if (cutOfficeTables.size) {
      // Keep the displayed values and detach links to the discarded Office rows.
      const unlink = root => {
        let changed = false;
        root.querySelectorAll('[data-from-table], [data-office-table]').forEach(node => {
          if (cutOfficeTables.has(node.getAttribute('data-office-table'))) {
            node.removeAttribute('data-office-table');
            changed = true;
          }
          if (!cutOfficeTables.has(node.getAttribute('data-from-table'))) return;
          ['data-from-table', 'data-from-column', 'data-from-row'].forEach(attr => node.removeAttribute(attr));
          changed = true;
        });
        return changed;
      };
      unlink(copy.getElementById('stage'));
      if (layouts) unlink(layouts.content);
      const data = dataBlocks.read('deckBlocks', null, copy);
      if (data && Array.isArray(data.blocks)) {
        const holder = copy.createElement('template');
        const blocks = data.blocks.map(master => {
          if (!master || typeof master.html !== 'string' || !/data-(from-table|office-table)/i.test(master.html)) return master;
          holder.innerHTML = master.html;
          return unlink(holder.content) ? { ...master, html: holder.innerHTML } : master;
        });
        if (blocks.some((block, index) => block !== data.blocks[index])) {
          copy.getElementById('deckBlocks').textContent = '\n' + JSON.stringify({ ...data, blocks }, null, 1).replace(/</g, '\\u003c') + '\n';
        }
      }
    }
    return dropped;
  }

  /** The document as the text of an HTML file. */
  function serializeDocument(copy) {
    if (copy.getElementById('deck')) copy.getElementById('deck').removeAttribute('data-sample-deck');   // (only the file as shipped is the example: every file written from it is someone's own; editorWelcome)
    if (!copy.querySelector('meta[charset]')) {   // make sure "·", "≈" and accents survive
      const meta = copy.createElement('meta');
      meta.setAttribute('charset', 'utf-8');
      copy.head.prepend(meta);
    }
    return '<!doctype html>\n' + copy.documentElement.outerHTML;
  }

