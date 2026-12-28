//@ Section 20e: editorCopyReceipt (round 249), "What leaves with this copy" in each Save a copy… window and on the page cards of Share and export: the slides, files and languages a copy holds, the language it opens in, and what COPY_POLICY took out, row by row, counted on the copy as editor.finishCopy makes it for the save (round 250: the same steps serialize writes).
//@ uses: outputScope, COPY_POLICY, COPY_UNUSED_TEXTS, hasPresenterView, editor, editorLanguages, editorShare, SHARE_CARDS, deckLanguages, dataUrlBytes, fileSizeText, countText, escapeHtml, slideWordsHtml, ui, runSafely (from 20e-editor-output-scope, 13-copy-policy, 17-editor-core-editor, 17-editor-languages, 20e-editor-share, 04b-languages, 03-helpers, 03-helpers-data, 17-editor-core, 04-texts)
//@ where: editor-only
  /* ---- What leaves with this copy ----
     The receipt never keeps its own rules: it asks editor.finishCopy for the copy that Save writes (the same options and steps as serialize), reads the slides, files and
     languages off that copy, and takes the list of what left from applyCopyPolicy's own answer. A new COPY_POLICY row needs one interface text
     here (tests/copy-receipt.test.mjs fails without it). It is worked out only when its fold is opened, and again while it stays open. */
  /** The interface text of each COPY_POLICY row, by the row's "what" (a 'remove' row: its selector; other rows: their first name). Rows only for slideCopy have none (no file copy reaches them), nor the row for every file (an old table that is no one's work). */
  const COPY_RECEIPT_KEYS = {
    'data-rehearsal-audio': 'copy.receipt.recordings', 'data-transcripts': 'copy.receipt.transcripts', 'data-cues': 'copy.receipt.cues',
    'data-talk-minutes': 'copy.receipt.talkMinutes', 'data-languages': 'copy.receipt.languageList', 'data-routes': 'copy.receipt.routes', 'data-optional-chapters': 'copy.receipt.optional', 'data-estimate': 'copy.receipt.estimates', 'data-spotlight': 'copy.receipt.spotlight',
    'data-editor-note': 'copy.receipt.comments', 'data-trans-state': 'copy.receipt.transState', 'data-glossary': 'copy.receipt.glossary', 'data-editor-name': 'copy.receipt.layerNames', 'data-rid': 'copy.receipt.reviewIds',
    'data-from-table': 'copy.receipt.links', '.speaker-notes [data-sample]': 'copy.receipt.sampleTips', 'data-sample': 'copy.receipt.sampleMarks', 'data-speaker': 'copy.receipt.speakers',
    'data-narration-tts': 'copy.receipt.narrationWords', 'data-narration': 'copy.receipt.narration', deckTables: 'copy.receipt.tables', deckAnimations: 'copy.receipt.animations',
    deckCustomJs: 'copy.receipt.customJs', 'template#slideTemplates': 'copy.receipt.layouts', '[data-needs="editor"]': 'copy.receipt.editorHints', '[data-needs="both"]': 'copy.receipt.editorHints', '[data-needs="presenter"]': 'copy.receipt.presenterHints',
    [COPY_UNUSED_TEXTS.view]: 'copy.receipt.unusedTexts', [COPY_UNUSED_TEXTS.noPresenter]: 'copy.receipt.unusedTexts', [COPY_UNUSED_TEXTS.lean]: 'copy.receipt.unusedTexts',   // (the whole list of the row, not its first prefix)
    '.speaker-notes': 'copy.receipt.notes', 'svg[data-ink]': 'copy.receipt.ink', 'editor.': 'copy.receipt.editorTexts',
  };
  /** The receipt's interface text of a COPY_POLICY row (null for a row of every file, or one only a slide copied by the editor reaches). */
  function copyReceiptKey(row) { return COPY_RECEIPT_KEYS[row[1] === 'remove' ? row[2] : row[2].split(' ')[0]] || (row[1] === 'texts' ? COPY_RECEIPT_KEYS[row[2]] : null) || null; }
  /** The receipt lines that are the editor's own parts, not the person's work (round 250): said together as "the editor's own parts". */
  const COPY_RECEIPT_EDITOR_PARTS = ['copy.receipt.transState', 'copy.receipt.reviewIds', 'copy.receipt.links', 'copy.receipt.sampleTips', 'copy.receipt.sampleMarks', 'copy.receipt.speakers', 'copy.receipt.editorHints', 'copy.receipt.presenterHints', 'copy.receipt.editorTexts', 'copy.receipt.unusedTexts'];
  /** The lines of what left a copy, from applyCopyPolicy's answer [{ row, count }] and what serialize took out after it (`left`, editor.finishCopy): [{ key, count, names?, own }] in the table's order; `own` false for the editor's own parts. */
  function copyReceiptOut(removed, left) {
    const out = (removed || []).map(item => ({ key: copyReceiptKey(item.row), count: item.count })).filter(item => item.key);
    const kept = left && left.transcripts || 0, notes = out.find(item => item.key === 'copy.receipt.notes');
    if (notes && kept > 0) notes.count -= kept;   // (round 250: a narrated slide without captions keeps its notes, as its transcript)
    (left && left.said || []).map(name => COPY_RECEIPT_KEYS[name]).filter(key => !out.some(item => item.key === key)).forEach(key => out.push({ key, count: 1 }));   // (what was said on slides that are not in the copy)
    if (left && left.translations) out.push({ key: 'copy.receipt.translations', count: left.translations, names: left.languages });
    if (left && left.themes) out.push({ key: 'copy.receipt.themes', count: left.themes });
    if (left && left.effects) out.push({ key: 'copy.receipt.effects', count: left.effects, size: fileSizeText(left.effectBytes || 0) });   // (round 256, lean copies)
    return out.filter(item => item.count > 0).map(item => Object.assign(item, { own: !COPY_RECEIPT_EDITOR_PARTS.includes(item.key) }));
  }

  const editorCopyReceipt = {
    /** What the copy that serialize writes for `options` holds (read off editor.finishCopy, the same steps): { slides: [{ number, title, lang }], files: { kept, total, size }, languages: [names], codes, opens: name, opensCode, out: [{ key, count, names, own }], transcripts, editing, presenter, notesChoice }. */
    of(options) {
      const { copy, removed, destinations, assets, left } = editor.finishCopy(options);
      const byName = new Map(editor.modelScenes().map(scene => [scene.getAttribute('data-name'), scene]));
      const original = editorLanguages.originalCode(), baked = editor.bakedLanguageOf(options), opens = baked || editor.openLanguageOf(options, destinations), shown = opens === original ? '' : opens;
      const slides = Array.from(copy.querySelectorAll('#stage > section.scene')).map((scene, at) => {
        const own = byName.get(scene.getAttribute('data-name'));
        return { number: at + 1, title: (own && editorLanguages.headingOf(own, shown)) || scene.getAttribute('data-title') || scene.getAttribute('data-name'), lang: shown || original };   // (round 250: in the language the copy opens in)
      });
      const all = editor.modelAssets(), kept = assets || all, names = Object.keys(kept);   // (null: a block that could not be read keeps every file)
      const codes = baked ? [baked] : [original].concat(deckLanguages.parse(copy.getElementById('deck')).map(entry => entry.code).filter(code => code !== original));
      const size = names.reduce((sum, name) => sum + dataUrlBytes(kept[name]), 0), nameOf = code => editorLanguages.nameOf(code === original ? '' : code);
      const notesChoice = !!(options && options.narrated && options.notesTranscript === undefined);   // (round 251: a narrated copy asks at Save whether the notes stay as transcripts: not said as left out yet)
      const out = copyReceiptOut(removed, left).filter(item => !(notesChoice && item.key === 'copy.receipt.notes'));
      out.forEach(item => { if (item.names) item.names = item.names.map(nameOf); });
      return { slides, files: { kept: names.length, total: Object.keys(all).length, size }, languages: codes.map(nameOf), codes, opens: nameOf(opens), opensCode: opens || original, out, transcripts: left.transcripts,
        editing: !destinations.has('view'), presenter: !destinations.has('noPresenter') && hasPresenterView(), notesChoice };   // (round 251: the copy says whether it can be edited and presented with the presenter view)
    },
    /** The receipt as HTML: slides, files, languages, the language it opens in, what is left out (the person's work by name, the editor's own parts in one line), and the list of slides in a fold. */
    html(receipt) {
      const mine = receipt.out.filter(item => item.own).map(item => ui(item.key, { count: item.count, list: (item.names || []).join(', '), size: item.size || '' })), editorOnly = receipt.out.some(item => !item.own), files = receipt.files;
      const out = mine.length ? '<p class="copy-receipt-out"><b>' + escapeHtml(ui('copy.receipt.leftOut')) + '</b> ' + escapeHtml(mine.concat(editorOnly ? [ui('copy.receipt.editorParts')] : []).join(', ')) + '</p>'
        : '<p class="copy-receipt-out">' + escapeHtml(ui(editorOnly ? 'copy.receipt.onlyEditorParts' : 'copy.receipt.nothingLeftOut')) + '</p>';
      return '<ul class="copy-receipt-list"><li>' + escapeHtml(countText(receipt.slides.length, 'copy.receipt.slidesOne', 'copy.receipt.slides')) + '</li>' +
        '<li>' + escapeHtml(files.total ? ui('copy.receipt.files', { kept: files.kept, total: files.total, size: files.kept ? fileSizeText(files.size) : '0 KB' }) : ui('copy.receipt.filesNone')) + '</li>' +
        '<li>' + escapeHtml(ui('copy.receipt.languages', { list: receipt.languages.join(', ') })) + '</li><li>' + escapeHtml(ui('copy.receipt.opensIn', { name: receipt.opens })) + '</li>' +
        '<li>' + escapeHtml(ui('copy.receipt.parts', { editing: ui(receipt.editing ? 'copy.receipt.yes' : 'copy.receipt.no'), presenter: ui(receipt.presenter ? 'copy.receipt.yes' : 'copy.receipt.no') })) + '</li>' +
        (receipt.notesChoice ? '<li>' + escapeHtml(ui('copy.receipt.notesChoice')) + '</li>' : '') +
        (receipt.transcripts ? '<li>' + escapeHtml(countText(receipt.transcripts, 'copy.receipt.transcriptKeptOne', 'copy.receipt.transcriptKept')) + '</li>' : '') + '</ul>' + out +
        '<details class="copy-receipt-slides"><summary>' + escapeHtml(ui('copy.receipt.showSlides')) + '</summary><ol>' +
        receipt.slides.map(slide => '<li>' + escapeHtml(slide.number + '. ') + slideWordsHtml(slide.title, slide.lang) + '</li>').join('') + '</ol></details>';
    },
    /** A new, closed receipt fold (its words come when it opens). */
    foldElement() {
      const fold = document.createElement('details');
      fold.className = 'copy-receipt';
      fold.innerHTML = '<summary>' + escapeHtml(ui('copy.receipt.title')) + '</summary><div class="copy-receipt-body"></div>';
      return fold;
    },
    /** Puts the receipt into `box` before `before` (null: at the end), or finds it there; `options()` gives the serialize options of the copy the window saves. */
    place(box, before, options) {
      let fold = box.querySelector(':scope > details.copy-receipt');
      if (!fold) { fold = this.foldElement(); box.insertBefore(fold, before || null); }
      fold.receiptOptions = options;
      this.refresh(box);
      return fold;
    },
    /** Works the receipt in `box` out again when its fold is open (a choice in the window changed the copy). */
    refresh(box) {
      const fold = box && box.querySelector('details.copy-receipt');
      if (fold && fold.open) this.fill(fold);
    },
    /** Writes the receipt of the copy its window saves now into `fold`. */
    fill(fold) {
      const options = fold.receiptOptions ? fold.receiptOptions() : this.shareOptions(fold.closest('.share-card'));
      const body = fold.querySelector('.copy-receipt-body');
      if (!body) return;
      body.innerHTML = options ? runSafely('copy receipt', () => this.html(this.of(options)), '') : '';
    },
    /** The serialize options of what a Share and export card saves with its choice now (null: the card makes no page, such as a print or a picture). */
    shareOptions(element) {
      const card = element && SHARE_CARDS.find(entry => entry.id === element.dataset.card);
      if (!card) return null;
      const sel = editorShare.selection(card), variant = card.variants.find(entry => entry[0] === sel.variant), options = Object.assign({}, variant[3]);
      if (card.language) options.language = sel.language || editorLanguages.originalCode();   // (Save one language…: that language baked in)
      if (card.id === 'elsewhere') Object.assign(options, { showPack: true, openLanguage: editorLanguages.code() });   // (the show pack's talk copy, as editorShowPack.save writes it)
      const scope = outputScope.serializeScope(outputScope.current(), card.id === 'selfrunning');   // (round 304: the slides of the bar of Share and export; a narrated copy keeps its quizzes' extra help)
      if (scope) options.scope = scope;
      return options;
    },
    /** Adds the receipt to a card of Share and export that saves a page (HTML or ZIP; not the reading version, which is a page of its own). */
    decorateShareCard(element, card) {
      const sel = editorShare.selection(card), badge = (card.badges && card.badges[sel.variant]) || card.badge, actions = element.querySelector('.share-actions');
      if (!/^(HTML|ZIP)$/.test(badge) || card.id === 'reading' || !actions) return;
      const fold = element.querySelector('details.copy-receipt') || actions.appendChild(this.foldElement());   // (in the row of Save: closed, it takes no line of its own, so the cards still fit the screen)
      if (fold.open) this.fill(fold);
    },
  };
  document.addEventListener('toggle', event => { if (event.target.matches && event.target.matches('details.copy-receipt') && event.target.open) editorCopyReceipt.fill(event.target); }, true);   // (toggle does not bubble: caught on its way down; a share card is drawn from its HTML, so no listener of its own)
  if (window.__deckTestHooks) window.__deckCopyReceipt = options => { const receipt = editorCopyReceipt.of(options); return { receipt, text: editorCopyReceipt.html(receipt), html: editor.serialize(options), own: editor.serialize() }; };   // (checking tool: tests/ui_flows.mjs ai250 holds the receipt against the file written with the same options; round 252: only when a test set the flag before the page started)
  const shareCardRefresh = editorShare.refresh;
  editorShare.refresh = function (element, card) { shareCardRefresh.call(this, element, card); runSafely('copy receipt', () => editorCopyReceipt.decorateShareCard(element, card)); };   // (the card's choice changed: an open receipt follows it)
