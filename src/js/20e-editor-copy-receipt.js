//@ Section 20e: editorCopyReceipt (round 249), "What leaves with this copy" in each Save a copy… window and on the page cards of Share and export: the slides, files and languages a copy holds, the language it opens in, and what COPY_POLICY took out, row by row, counted on the copy as editor.buildCopy makes it for the save.
//@ uses: COPY_POLICY, editor, editorLanguages, editorShare, SHARE_CARDS, deckLanguages, pruneAssetsOf, dataUrlBytes, fileSizeText, countText, escapeHtml, slideWordsHtml, ui, runSafely (from 13-copy-policy, 17-editor-core-editor, 17-editor-languages, 20e-editor-share, 04b-languages, 15-images, 03-helpers, 03-helpers-data, 17-editor-core, 04-texts)
//@ where: editor-only
  /* ---- What leaves with this copy ----
     The receipt never keeps its own rules: it asks editor.buildCopy for the copy that Save writes (the same options), reads the slides, files and
     languages off that copy, and takes the list of what left from applyCopyPolicy's own answer. A new COPY_POLICY row needs one interface text
     here (tests/copy-receipt.test.mjs fails without it). It is worked out only when its fold is opened, and again while it stays open. */
  /** The interface text of each COPY_POLICY row, by the row's "what" (a 'remove' row: its selector; other rows: their first name). Rows only for slideCopy have none (no file copy reaches them), nor the row for every file (an old table that is no one's work). */
  const COPY_RECEIPT_KEYS = {
    'data-rehearsal-audio': 'copy.receipt.recordings', 'data-transcripts': 'copy.receipt.transcripts', 'data-cues': 'copy.receipt.cues',
    'data-talk-minutes': 'copy.receipt.talkMinutes', 'data-languages': 'copy.receipt.languageList', 'data-routes': 'copy.receipt.routes', 'data-optional-chapters': 'copy.receipt.optional',
    'data-editor-note': 'copy.receipt.comments', 'data-trans-state': 'copy.receipt.transState', 'data-glossary': 'copy.receipt.glossary', 'data-rid': 'copy.receipt.reviewIds',
    'data-from-table': 'copy.receipt.links', '.speaker-notes [data-sample]': 'copy.receipt.sampleTips', 'data-sample': 'copy.receipt.sampleMarks', 'data-note-step': 'copy.receipt.speakers',
    'data-narration-tts': 'copy.receipt.narrationWords', 'data-narration': 'copy.receipt.narration', deckTables: 'copy.receipt.tables', deckAnimations: 'copy.receipt.animations',
    deckCustomJs: 'copy.receipt.customJs', 'template#slideTemplates': 'copy.receipt.layouts', '[data-needs="editor"]': 'copy.receipt.editorHints', '[data-needs="presenter"]': 'copy.receipt.presenterHints',
    '.speaker-notes': 'copy.receipt.notes', 'svg[data-ink]': 'copy.receipt.ink', 'editor.': 'copy.receipt.editorTexts',
  };
  /** The receipt's interface text of a COPY_POLICY row (null for a row of every file, or one only a slide copied by the editor reaches). */
  function copyReceiptKey(row) { return COPY_RECEIPT_KEYS[row[1] === 'remove' ? row[2] : row[2].split(' ')[0]] || null; }
  /** The lines of what left a copy, from applyCopyPolicy's answer [{ row, count }]: [{ key, count }] in the table's order. */
  function copyReceiptOut(removed) { return (removed || []).map(item => ({ key: copyReceiptKey(item.row), count: item.count })).filter(item => item.key); }

  const editorCopyReceipt = {
    /** What a copy made with serialize `options` holds: { slides: [{ number, title }], files: { kept, total, size }, languages: [names], opens: name, out: [{ key, count }] }. */
    of(options) {
      const { copy, broken, removed, destinations } = editor.buildCopy(options);
      const byName = new Map(editor.modelScenes().map(scene => [scene.getAttribute('data-name'), scene]));
      const slides = Array.from(copy.querySelectorAll('#stage > section.scene')).map((scene, at) => {
        const own = byName.get(scene.getAttribute('data-name'));
        return { number: at + 1, title: (own && editorLanguages.headingOf(own)) || scene.getAttribute('data-title') || scene.getAttribute('data-name') };
      });
      const all = editor.modelAssets(), kept = broken.has('deckAssets') ? all : pruneAssetsOf(copy, Object.assign({}, all));   // (as serialize prunes: a block that cannot be read keeps every file)
      const original = editorLanguages.originalCode(), baked = editor.bakedLanguageOf(options), opens = baked || editor.openLanguageOf(options, destinations);
      const codes = baked ? [baked] : [original].concat(deckLanguages.parse(copy.getElementById('deck')).map(entry => entry.code).filter(code => code !== original));
      const size = Object.keys(kept).reduce((sum, name) => sum + dataUrlBytes(kept[name]), 0);
      return { slides, files: { kept: Object.keys(kept).length, total: Object.keys(all).length, size }, languages: codes.map(code => editorLanguages.nameOf(code === original ? '' : code)), opens: editorLanguages.nameOf(opens === original ? '' : opens), out: copyReceiptOut(removed) };
    },
    /** The receipt as HTML: slides, files, languages, the language it opens in, what is left out, and the list of slides in a fold. */
    html(receipt) {
      const out = receipt.out.map(item => ui(item.key, { count: item.count })), files = receipt.files;
      return '<ul class="copy-receipt-list"><li>' + escapeHtml(countText(receipt.slides.length, 'copy.receipt.slidesOne', 'copy.receipt.slides')) + '</li>' +
        '<li>' + escapeHtml(files.total ? ui('copy.receipt.files', { kept: files.kept, total: files.total, size: files.kept ? fileSizeText(files.size) : '0 KB' }) : ui('copy.receipt.filesNone')) + '</li>' +
        '<li>' + escapeHtml(ui('copy.receipt.languages', { list: receipt.languages.join(', ') })) + '</li><li>' + escapeHtml(ui('copy.receipt.opensIn', { name: receipt.opens })) + '</li></ul>' +
        (out.length ? '<p class="copy-receipt-out"><b>' + escapeHtml(ui('copy.receipt.leftOut')) + '</b> ' + escapeHtml(out.join(', ')) + '</p>' : '<p class="copy-receipt-out">' + escapeHtml(ui('copy.receipt.nothingLeftOut')) + '</p>') +
        '<details class="copy-receipt-slides"><summary>' + escapeHtml(ui('copy.receipt.showSlides')) + '</summary><ol>' +
        receipt.slides.map(slide => '<li>' + escapeHtml(slide.number + '. ') + slideWordsHtml(slide.title) + '</li>').join('') + '</ol></details>';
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
  const shareCardRefresh = editorShare.refresh;
  editorShare.refresh = function (element, card) { shareCardRefresh.call(this, element, card); runSafely('copy receipt', () => editorCopyReceipt.decorateShareCard(element, card)); };   // (the card's choice changed: an open receipt follows it)
