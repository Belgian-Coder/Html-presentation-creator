//@ Section 20e: editorShare, File › Share and export…: one window of cards, one card per outcome, each running an existing save, print or export command.
//@ uses: outputScope, editor, editorCanvas, editorCommands, editorLanguages, editorNarration, readingVersion, escapeHtml, uiIcon, editorReview, editorInk, hasPresenterView, runSafely, copyThemeOnly, COPY_POLICY, copyDestinations, videoCanRecord (from 20e-editor-output-scope, 17-editor-core-editor, 18-editor-canvas, 20c-commands-menus, 17-editor-languages, 17-editor-narration, 17-editor-reading-version, 03-helpers, 03b-icons, 17-editor-review, 17-editor-ink, 13-copy-policy, 20e-editor-video-export, 17-editor-file-shrink)
//@ where: editor-only
  /* ---- File › Share and export… ----
     One card per outcome: an icon, one sentence, a small picture of the file, the choices of that outcome, what the copy holds and
     what stays private, and one Save. A card has variants (the choice row); each variant names the command that does the work (an id of
     COMMANDS, or a function for a choice that goes in as an option) and the serialize options of the copy it makes. The lists of what is
     in and what stays private are read from those options with copyDestinations and COPY_POLICY (13-copy-policy): no rule is copied here.
     The old commands stay in the File menu and in "find an action". */
  const SHARE_CARDS = [
    // safeFirst: the window always opens this card on its first choice (round 244: Send to the audience on Slides only, never on the notes made last time)
    // { id, icon, badge (the file type on the picture; badges: another one for a variant), pic (its shape), variants: [[id, label key, command, serialize options (cueSheet: it also holds the cue sheet), when?]], needs? (why it cannot be made now), fix? ([command, label key]: the tool that makes it possible), language?, more?, go?, opensTab?, saveButton? }
    { id: 'audience', icon: 'send', badge: 'HTML', pic: 'slide', safeFirst: true, go: 'share.audience.save', more: ['export-slides-only', 'share.audience.choose', 'slides'], variants: [
      ['slides', 'share.audience.slides', () => editor.exportWithout({ editor: true, presenter: true }), { withoutEditor: true, withoutPresenter: true, withoutNotes: true }],   // (first: a copy for others carries no speaker notes unless you choose so)
      ['notes', 'share.audience.notes', 'export-clean', { withoutEditor: true }]] },
    { id: 'feedback', icon: 'comment', badge: 'HTML', pic: 'slide', go: 'share.feedback.save', more: ['review-import', 'share.feedback.import'], variants: [
      ['one', 'share.feedback.plain', 'review-copy', { review: true }],
      ['ink', 'share.feedback.withInk', () => editorReview.exportCopy(true), { review: true, withInk: true }, () => editorInk.hasKept()]] },   // (drawings kept from a talk: left out unless chosen)
    // round 298: the narrated lesson is the first card under More formats, always a full card; with no narration yet its button records one (fixInCard)
    { id: 'selfrunning', saysMade: made => editorNarration.exportCopy(made), icon: 'video', badge: 'HTML', pic: 'slide', fixInCard: true, needs: () => (editorNarration.copyHasNarration() ? '' : ui('share.selfrunning.why')), fix: ['narration', 'share.selfrunning.fix'], variants: [['one', '', 'narrated-copy', { narrated: true }]] },
    { id: 'elsewhere', saveButton: '.pack-save', icon: 'package', badge: 'ZIP', pic: 'stack', asks: true, variants: [['one', '', 'show-pack', { withoutEditor: true, cueSheet: true }]] },
    { id: 'language', icon: 'globe', badge: 'HTML', pic: 'slide', language: true, needs: () => (editorLanguages.list().length ? '' : ui('share.language.why')), fix: ['language-add', 'share.language.fix'], variants: [
      ['view', 'share.language.view', sel => editorLanguages.saveOne(sel.language, true), { withoutEditor: true, withoutPresenter: true, withoutNotes: true }],
      ['edit', 'share.language.edit', sel => editorLanguages.saveOne(sel.language, false), { newFile: true }]] },
    { id: 'print', opensTab: true, icon: 'printer', badge: 'PDF', pic: 'page', go: 'share.print', variants: [
      ['slides', 'share.print.slides', 'export-pdf', { previewCopy: true, withoutEditor: true, withoutNotes: true }],
      ['handout', 'share.print.handout', 'print-handout', { previewCopy: true, withoutEditor: true }],
      ['lines', 'share.print.lines', 'print-lines', { previewCopy: true, withoutEditor: true, withoutNotes: true }],
      ['cues', 'share.print.cues', 'print-cues', { previewCopy: true, cueSheet: true }, hasPresenterView]] },
    { id: 'images', icon: 'image', badge: 'PNG', badges: { carousel: 'PDF', pptx: 'PPTX', thumbnail: 'JPEG' }, pic: 'strip', asks: true, variants: [
      ['pictures', 'share.images.pictures', 'save-pictures', { withoutEditor: true, withoutPresenter: true, withoutNotes: true }],
      ['carousel', 'share.images.carousel', 'export-carousel', { previewCopy: true, withoutNotes: true }],
      ['thumbnail', 'share.images.thumbnail', 'export-thumbnail', { previewCopy: true, withoutNotes: true }],
      ['pptx', 'share.images.pptx', 'export-pptx', { withoutEditor: true, withoutPresenter: true, withoutNotes: true }]] },   // (PowerPoint: a picture per slide with its title; the speaker notes only when ticked in its window)
    { id: 'video', opensTab: true, icon: 'video', badge: 'MP4', pic: 'slide', go: 'video.record', needs: () => (videoCanRecord() ? '' : ui('video.unsupported')), variants: [
      ['auto', 'share.video.auto', 'export-video', { previewCopy: true, withoutNotes: true }],
      ['take', 'share.video.take', 'record-take', { previewCopy: true, withoutNotes: true }]] },
    { id: 'reading', saveButton: '.reading-save', icon: 'book', badge: 'HTML', pic: 'page', asks: true, variants: [
      ['plain', 'share.reading.plain', () => editorShare.openReading(false), { withoutEditor: true, withoutPresenter: true, withoutNotes: true }],
      ['notes', 'share.reading.notes', () => editorShare.openReading(true), { withoutEditor: true, withoutPresenter: true }]] },
    { id: 'colleague', icon: 'users', badge: 'HTML', pic: 'slide', variants: [
      ['full', 'share.colleague.full', () => editor.saveAs(true), { newFile: true }],   // (round 304: the slides of the bar; Save as from the File menu keeps every slide)
      ['noPresenter', 'share.colleague.noPresenter', 'export-no-presenter', { withoutPresenter: true }]] },
  ];
  /** Round 287: the cards on the first screen of Share and export, in order; every other card waits under More formats…. */
  const SHARE_FIRST = ['audience', 'print', 'feedback'];
  /** The private things COPY_POLICY can name, by a row's "what" (a 'remove' row: its whole selector; other rows: their first name): the interface text that names it for people (other rows are plumbing). */
  const SHARE_PRIVATE = { 'data-rehearsal-audio': 'share.privRecordings', 'data-transcripts': 'share.privTranscripts', 'data-cues': 'share.privCues', 'data-editor-note': 'share.privComments', deckTables: 'share.privTables', '.speaker-notes': 'share.privNotes', 'svg[data-ink]': 'share.privInk', 'data-estimate': 'share.privEstimates', 'data-spotlight': 'share.privPointer' };

  /** Round 253: true when the deck `doc` holds the private thing a SHARE_PRIVATE entry names (an attribute with a value that is not an empty list, a selector, or the deckTables block with rows); true without a deck to look at. */
  function shareHolds(doc, what) {
    if (!doc) return true;
    if (what === 'deckTables') { const block = doc.getElementById ? doc.getElementById('deckTables') : doc.querySelector('#deckTables'); return !!block && !isEmptyData(block.textContent); }
    if (!/^data-/.test(what)) return !!doc.querySelector(what);
    return Array.from(doc.querySelectorAll('[' + what + ']')).some(element => !/^\s*(\[\s*\]|\{\s*\})?\s*$/.test(element.getAttribute(what)));   // (an empty list, "[]", holds nothing)
  }

  const editorShare = {
    chosen: {},   // card id -> { variant, language }: what was chosen last, while the editor is open
    moreOpen: false,   // true while More formats is open (this editor session only)
    made: {},   // card id -> { variant, language, at }: what was made last from the card, while the editor is open (the "Last made" line)

    pending: null,   // what the last Save asked for, until a file is written
    /** A file was written (a download or a chosen save place): what the last Save asked for is now made. */
    commit(event) {
      const pending = this.pending;
      this.pending = null;
      if (pending && Date.now() - pending.at < 120000) this.recordMade(pending, event && event.detail && event.detail.size, !!(event && event.detail && event.detail.download));
    },
    /** Notes what a card made last (a download knows its size; a file written into a chosen place does not say). */
    recordMade(choice, size, download) {
      this.made[choice.id] = { variant: choice.variant, language: choice.language, at: Date.now(), size: size > 0 ? size : 0, download };
    },
    /** The window: three cards first (Send to the audience, Print or PDF, Get feedback), then "More formats…" holding every other card, the ones that cannot be made yet last (each with the tool that makes it possible); `want` is a card id that must be on show (round 287). */
    open(want) {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('share.title'), { icon: 'send', close: true, wide: true, quietFocus: true });   // (round 293: one close control, the ×; only the first card's button is amber)
      this.keepFocusPlace(dialog);
      const grid = dialog.querySelector('.editor-template-grid');
      const later = SHARE_CARDS.filter(card => !card.fixInCard && card.needs && card.needs());   // (round 298: a fixInCard card stays a full card whose button makes it possible)
      SHARE_CARDS.forEach(card => { if (card.safeFirst && this.chosen[card.id]) this.chosen[card.id].variant = card.variants[0][0]; });   // (round 244: speaker notes go to the audience only when chosen this time)
      const ready = SHARE_CARDS.filter(card => !later.includes(card)), first = SHARE_FIRST.map(id => ready.find(card => card.id === id)).filter(Boolean), rest = ready.filter(card => !first.includes(card));
      if (want && !first.some(card => card.id === want)) this.moreOpen = true;   // (a card in More formats that someone asked for: shown open)
      const cards = (list, from) => '<div class="share-cards" style="--share-cols:' + this.columnsFor(list.length) + '">' + list.map((card, n) => this.cardHtml(card, n + from)).join('') + '</div>';
      grid.innerHTML = '<div class="share-box"><p class="editor-note is-tip">' + escapeHtml(ui('share.intro')) + '</p>' + outputScope.barHtml() + cards(first, 0) +
        (rest.length || later.length ? '<button type="button" class="share-more-toggle" aria-expanded="' + !!this.moreOpen + '" aria-controls="shareMore">' + uiIcon('chevron') + '<span>' + escapeHtml(ui(this.moreOpen ? 'share.fewerFormats' : 'share.moreFormats')) + '</span></button>' +
          '<div class="share-more" id="shareMore"' + (this.moreOpen ? '' : ' hidden') + '>' + (rest.length ? cards(rest, first.length) : '') +
          (later.length ? '<h3 class="share-later-title">' + escapeHtml(ui('share.notReady')) + '</h3><div class="share-later">' + later.map(card => this.laterHtml(card)).join('') + '</div>' : '') + '</div>' : '') +
        '<label class="share-theme-only"><input type="checkbox" class="share-theme-only-box"' + (copyThemeOnly.on() ? ' checked' : '') + '> ' + escapeHtml(ui('share.themeOnly')) + '</label></div>';
      const box = grid.querySelector('.share-box');
      outputScope.bindBar(box, () => box.querySelectorAll('.share-card[data-card]').forEach(element => { const card = SHARE_CARDS.find(entry => entry.id === element.dataset.card); if (card && !element.classList.contains('is-off')) this.refresh(element, card); }));   // (round 304: the slides of every card; an open receipt counts them again)
      this.holdFactsHeight(box);
      box.addEventListener('click', event => {
        const toggle = event.target.closest('.share-more-toggle');
        if (toggle) { this.moreOpen = toggle.getAttribute('aria-expanded') !== 'true'; toggle.setAttribute('aria-expanded', String(this.moreOpen)); toggle.querySelector('span').textContent = ui(this.moreOpen ? 'share.fewerFormats' : 'share.moreFormats'); box.querySelector('.share-more').hidden = !this.moreOpen; return; }   // (one click; kept while the editor is open, never saved)
        const button = event.target.closest('button');
        const element = button && button.closest('.share-card');
        if (!button || button.disabled || button.getAttribute('aria-disabled') === 'true' || !element) return;
        const card = SHARE_CARDS.find(entry => entry.id === element.dataset.card);
        if (button.dataset.fix) { editor.closeDialog(); editorCommands.runCommand(card.fix[0]); }
        else if (button.dataset.choice) { this.selection(card).variant = button.dataset.choice; this.refresh(element, card); }
        else if (button.dataset.more) { editor.closeDialog(); editorCommands.runCommand(card.more[0]); }
        else if (button.dataset.allPrivate) { element.classList.add('is-all-private'); this.refresh(element, card); element.querySelector('.share-facts .is-out span').focus(); }   // (+N more: the whole list)
        else if (button.dataset.again) this.run(card);   // (round 245: Make it again makes what the card shows chosen now; the line says what was made last, the button what it makes when that differs)
        else if (button.dataset.go) this.run(card);
      });
      box.addEventListener('change', event => {
        if (event.target.matches('.share-theme-only-box')) { copyThemeOnly.set(event.target.checked); return; }   // (a setting of this browser for every copy without the editor)
        const element = event.target.closest('.share-card');
        if (element && event.target.matches('select')) { const card = SHARE_CARDS.find(entry => entry.id === element.dataset.card); Object.assign(this.selection(card), { language: event.target.value, languagePicked: true }); this.refresh(element, card); }
      });
    },
    /** After the window closes with the keyboard on the page body (the control that opened it is gone or hidden: the File menu on a small screen, the palette), the keyboard goes to the first visible control of the bar. */
    keepFocusPlace(dialog) {
      new MutationObserver((records, observer) => {
        if (!dialog.hidden) return;
        observer.disconnect();
        setTimeout(() => {   // (after the palette has faded and the keyboard went back by itself)
          if (document.activeElement && document.activeElement !== document.body) return;
          const fallback = Array.from(editor.element.querySelectorAll('.editor-menubar [data-menu-id="file"], .editor-more-button, .editor-bar [data-action="undo"]')).find(item => item.getClientRects().length && !item.closest('[inert], [hidden]'));
          if (fallback) fallback.focus({ preventScroll: true });
        }, 450);
      }).observe(dialog, { attributes: true, attributeFilter: ['hidden'] });
    },
    /** How many equal columns a wide window gives `count` cards, so the last row is never a lone card (9: 3 by 3, 8: 4 by 2, 6: 3 by 2). */
    columnsFor(count) { return (count % 4 !== 0 && count % 3 === 0) || count % 4 === 1 ? 3 : 4; },
    /** The variants of a card that this copy of the editor can do. */
    variantsOf(card) { return card.variants.filter(variant => !variant[4] || variant[4]()); },
    /** What is chosen on a card now (the first choice at first; the language the editor shows). */
    selection(card) {
      const sel = this.chosen[card.id] || (this.chosen[card.id] = { variant: card.variants[0][0], language: card.language ? editorLanguages.code() : '' });
      if (!this.variantsOf(card).some(variant => variant[0] === sel.variant)) sel.variant = this.variantsOf(card)[0][0];
      if (card.language && !sel.languagePicked) sel.language = editorLanguages.code();   // (until a language is picked here: the one the editor shows now)
      return sel;
    },
    /** One card's markup. */
    cardHtml(card, n) {
      const sel = this.selection(card), variants = this.variantsOf(card), why = card.fixInCard && card.needs ? card.needs() : '';   // (round 298: what it still needs, and its fix as the card's button)
      const choices = variants.length > 1 ? '<div class="share-choices ' + (variants.length <= 3 ? 'is-few' : 'is-many') + '" role="group" aria-label="' + escapeHtml(ui('share.' + card.id + '.name')) + '">' +
        variants.map(variant => '<button type="button" data-choice="' + variant[0] + '">' + escapeHtml(ui(variant[1])) + '</button>').join('') + '</div>' : '';
      const language = card.language ? '<label class="editor-field"><span>' + escapeHtml(ui('share.language.label')) + '</span><select>' +
        '<option value="">' + escapeHtml(ui('editor.langOriginal', { name: editorLanguages.originalName() })) + '</option>' +
        editorLanguages.list().map(entry => '<option value="' + escapeHtml(entry.code) + '"' + (entry.code === sel.language ? ' selected' : '') + '>' + escapeHtml(entry.name) + '</option>').join('') + '</select></label>' : '';
      const more = card.more ? '<button type="button" class="share-choose" data-more="1"' + (card.more[2] && card.more[2] !== sel.variant ? ' aria-disabled="true"' : '') + (card.more[2] ? ' data-more-for="' + card.more[2] + '"' : '') + '>' + '<span class="share-choose-label">' + escapeHtml(ui(card.more[1])) + '</span><small class="share-choose-hint">' + (card.more[2] && card.more[2] !== sel.variant ? escapeHtml(ui('share.chooseOnlyFor', { name: ui(card.variants.find(entry => entry[0] === card.more[2])[1]) })) : '') + '</small></button>' : '';
      const element = document.createElement('article');
      element.className = 'share-card';
      element.dataset.card = card.id;
      element.style.setProperty('--n', n);
      element.innerHTML = (n ? '' : '<span class="share-top">' + escapeHtml(ui('share.mostPeople')) + '</span>') + '<div class="share-head"><span class="share-ic">' + uiIcon(card.icon) + '</span><h3>' + escapeHtml(ui('share.' + card.id + '.name')) + '</h3>' +
        '<span class="share-pic is-' + card.pic + '" aria-hidden="true"><i></i><i></i><i></i><b>' + card.badge + '</b></span></div>' +
        '<p class="share-text">' + escapeHtml(ui('share.' + card.id + '.text')) + '</p>' + choices + language + '<ul class="share-facts"></ul>' + this.lastHtml(card) +
        (why ? '<p class="share-why">' + escapeHtml(why) + '</p>' : '') +
        '<div class="share-actions">' + (why ? '<button type="button" class="is-primary" data-fix="1">' + escapeHtml(ui(card.fix[1])) + '</button>' : '<button type="button" class="' + (n ? '' : 'is-primary') + '" data-go="1" aria-label="' + escapeHtml(ui(this.goKey(card)).replace(/\u2026$/, '') + ' \u2013 ' + ui('share.' + card.id + '.name')) + '">' + escapeHtml(ui(this.goKey(card))) + '</button>') + more + '</div>';
      this.refresh(element, card);
      return element.outerHTML;
    },
    /** Round 295: the label of a card's button: its own (Print…), "Choose and save…" when a second window asks which slides and how, else "Save" (the file is written at once). */
    goKey(card) { return card.go || (card.asks ? 'share.saveChoose' : 'share.save'); },
    /** The "Last made at 14:32: Slides only · Make it again" line of a card made before in this session ('' when it was not); round 245: it names what was made. */
    lastHtml(card) {
      const made = this.made[card.id];
      if (!made) return '';
      const time = new Date(made.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), name = this.choiceName(card, made);
      const said = name ? ui(made.download ? 'share.lastDownloadedAs' : 'share.lastMadeAs', { time, name }) : ui(made.download ? 'share.lastDownloaded' : 'share.lastMade', { time });
      return '<p class="share-last"><span>' + escapeHtml(said + (made.size ? ' \u00b7 ' + fileSizeText(made.size) : '')) + '</span><button type="button" data-again="1">' + escapeHtml(ui('share.again')) + '</button></p>';
    },
    /** Round 245: a choice of a card for a person ("Slides only", "Slides and speaker notes, Nederlands"); '' for a card with one choice and no language. */
    choiceName(card, choice) {
      const variant = this.variantsOf(card).length > 1 ? card.variants.find(entry => entry[0] === choice.variant) : null;
      const language = card.language ? (choice.language ? editorLanguages.nameOf(choice.language) : editorLanguages.originalName()) : '';
      return [variant && variant[1] ? ui(variant[1]) : '', language].filter(Boolean).join(', ');
    },
    /** A card that cannot be made yet, in one small line: its name, why, and a button to the tool that makes it possible. */
    laterHtml(card) {
      return '<article class="share-card is-off" data-card="' + card.id + '"><span class="share-ic">' + uiIcon(card.icon) + '</span><div><h3>' + escapeHtml(ui('share.' + card.id + '.name')) + '</h3>' +
        '<p class="share-why">' + escapeHtml(card.needs()) + '</p></div>' + (card.fix ? '<button type="button" data-fix="1">' + escapeHtml(ui(card.fix[1])) + '</button>' : '') + '</article>';
    },
    /** Round 301: a card with choices keeps the height of its longest list of facts (its choices are tried once, then the chosen one is back), so a choice never changes the card's height. */
    holdFactsHeight(box) {
      box.querySelectorAll('.share-cards > .share-card[data-card]').forEach(element => {
        const card = SHARE_CARDS.find(entry => entry.id === element.dataset.card), facts = element.querySelector('.share-facts');
        if (!card || !facts || this.variantsOf(card).length < 2 || !facts.getClientRects().length) return;
        const sel = this.selection(card), keep = sel.variant;
        let tallest = 0;
        this.variantsOf(card).forEach(variant => { sel.variant = variant[0]; this.refresh(element, card); tallest = Math.max(tallest, facts.getBoundingClientRect().height); });
        sel.variant = keep; this.refresh(element, card);
        facts.style.minHeight = tallest + 'px';
      });
    },
    /** Marks the chosen variant and writes what this copy holds and what stays private. */
    refresh(element, card) {
      const sel = this.selection(card), variant = card.variants.find(entry => entry[0] === sel.variant);
      element.querySelectorAll('[data-choice]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.choice === sel.variant)));
      element.querySelectorAll('[data-more-for]').forEach(button => { const off = button.dataset.moreFor !== sel.variant, hint = button.querySelector('.share-choose-hint'); button.setAttribute('aria-disabled', String(off)); if (!off) button.removeAttribute('aria-disabled'); if (hint) hint.textContent = off ? ui('share.chooseOnlyFor', { name: ui(card.variants.find(entry => entry[0] === button.dataset.moreFor)[1]) }) : ''; });   // (Choose slides… belongs to the slides-only choice; round 298: greyed with its reason in view, not gone, so the cards keep their height)
      const badge = (card.badges && card.badges[sel.variant]) || card.badge, mark = element.querySelector('.share-pic b');
      if (mark) mark.textContent = badge;   // (the file type of the chosen variant)
      const kept = this.contents(variant[3]);
      const page = badge === 'HTML' || badge === 'ZIP';   // (only a page someone opens can carry private parts: a print or a picture shows what is on the slide)
      const out = kept.out.map(key => ui(key)), short = out.length > 4 && !element.classList.contains('is-all-private');   // (a long list: the first three and "+N more", never "+1 more")
      const privateText = out.length ? escapeHtml(ui('share.private', { list: (short ? out.slice(0, 3) : out).join(', ') })) + (short ? ' <button type="button" class="share-more-private" data-all-private="1" aria-expanded="false">' + escapeHtml(ui('share.morePrivate', { count: out.length - 3 })) + '</button>' : '') : escapeHtml(ui('share.nothingPrivate'));
      const again = element.querySelector('[data-again]'), made = this.made[card.id];   // (round 245: Make it again makes the choice shown now: said when it is not the one made last)
      if (again && made) again.textContent = made.variant === sel.variant && (made.language || '') === (sel.language || '') ? ui('share.again') : ui('share.againAs', { name: this.choiceName(card, sel) });
      element.querySelector('.share-facts').innerHTML = '<li class="is-in">' + uiIcon('check') + '<span>' + escapeHtml(ui('share.includes', { list: kept.in.map(key => ui(key)).join(', ') })) + '</span></li>' +
        (page || (card.id === 'print' && out.length) ? '<li class="is-out">' + uiIcon('lock') + '<span tabindex="-1">' + privateText + '</span></li>' : '');
    },
    /** What a copy made with these serialize options holds, and what stays private ({ in, out }: interface text keys), read from COPY_POLICY. */
    contents(options) {
      const destinations = copyDestinations(options), file = !destinations.has('preview');   // (a print or a pdf: the page shows slides and notes only)
      const kept = ['share.inSlides'];
      if (file && !destinations.has('noPresenter')) kept.push('share.inPresenter');
      if (!destinations.has('slidesOnly')) kept.push('share.inNotes');
      if (file && !destinations.has('view')) kept.push('share.inEditor');
      if (options.cueSheet) kept.push('share.inCueSheet');
      const model = editor.model && editor.model.querySelector ? editor.model : null;
      if (file && !destinations.has('slidesOnly') && !destinations.has('noNarration') && (shareHolds(model, 'data-estimate') || shareHolds(model, 'data-speaker'))) kept.push('share.inPlan');   // (round 303: the notes come with the plan: each slide's planned time and the chapters' speakers, said so nobody sends the plan by accident)
      const notesChoice = options.narrated && options.notesTranscript === undefined;
      const whatOf = row => (row[1] === 'remove' ? row[2] : row[2].split(' ')[0]);
      const out = COPY_POLICY.filter(row => row[0].split(' ').some(name => destinations.has(name)) && SHARE_PRIVATE[whatOf(row)] && shareHolds(model, whatOf(row))).map(row => SHARE_PRIVATE[whatOf(row)]).filter(key => !(options.cueSheet && key === 'share.privCues') && !(notesChoice && key === 'share.privNotes'));   // (round 253: only what this deck holds: no "your rehearsal recordings" in a deck without any)
      return { in: kept, out: Array.from(new Set(out)).sort((x, y) => (y === 'share.privNotes') - (x === 'share.privNotes')) };   // (the notes first: they are what most people look for)
    },
    /** Save: the window closes and the card's command runs (the same one as in the File menu). */
    run(card) {
      const run = card.variants.find(entry => entry[0] === this.selection(card).variant)[2], sel = this.selection(card);
      const choice = { id: card.id, variant: sel.variant, language: sel.language };
      const made = (size, download) => this.recordMade(choice, size, download);   // (a card that asks first says itself when its file is made)
      this.pending = null;
      if (!card.opensTab && !card.saveButton && !card.saysMade) this.pending = { ...choice, at: Date.now() };
      editor.closeDialog();
      outputScope.run(outputScope.choice(), () => {   // (round 304: the slides of the bar, for this command and the window it opens)
        if (card.saysMade) runSafely('share and export: ' + card.id, () => card.saysMade(made));   // (its command, told where to say that the file is made)
        else if (typeof run === 'function') runSafely('share and export: ' + card.id, () => run(sel));
        else editorCommands.runCommand(run);
      });
      const dialog = this.addBack();
      const button = dialog && card.saveButton && dialog.querySelector(card.saveButton);
      if (button) button.shareMade = (size, variant = choice.variant) => this.recordMade({ ...choice, variant }, size, true);   // (a window with its own Save says when its file is made: another download meanwhile is not this card's)
    },
    /** A window that a card opened gets "‹ Share and export" at its top left: one step back, not only Cancel. */
    addBack() {
      const dialog = editor.element && editor.element.querySelector('.editor-dialog');
      if (!dialog || dialog.hidden) return;
      const back = document.createElement('button');
      back.type = 'button';
      back.className = 'editor-dialog-back';
      back.textContent = '\u2039 ' + ui('share.title');
      back.addEventListener('click', () => { editor.closeDialog(); this.open(); });
      dialog.querySelector('.editor-dialog-head').prepend(back);
      dialog.classList.add('is-from-share');
      return dialog;
    },
    /** Save a reading version…, with its "Include the speaker notes" tick set to the choice. */
    openReading(withNotes) {
      readingVersion.withNotes = withNotes;
      editorCommands.runCommand('reading-version');
    },
  };
  document.addEventListener('deck-file-made', event => editorShare.commit(event));
