//@ Section 17: editor methods continued: sample words in the starter's language, New presentation, New here, Play from here, Export as PDF and the cue sheet.
//@ inside: const editor = { ... } (from 17-editor-new)
//@ uses: outputScope, presentGuarded, unshownWork, boundFreshFile, freshFileName, currentFileName, askChoice, draftStrip, runSafely, giveNewDeckId, packedJsonNow, editor, showToast, editorCanvas, editorTools, editorRoutes, presenterView, hasPresenterView, placeSlide, themeLibrary, CONFIG, uiIcon, escapeHtml, scaleThumbnails, colorSettings, editorHelp, editorFirstRun, editorTalkView, pinFreshName (from 17-editor-core-editor, 03c-interface, 18-editor-canvas, 19-tools-animations-2, 17-editor-routes, 10b-presenter-more, 03-helpers, 13-copy-policy, 13-themes, 01-config, 03b-icons, 17-editor-layouts, 03-helpers-data, 20e-editor-help, 20e-editor-first-run, 17-editor-routes-view, 17-editor-core)
//@ where: editor-only
    /** The SAMPLE WORDS block: { languages: ['fr', 'nl'], words: { 'English text': ['texte', 'tekst'] } }, read once per block. */
    sampleWords() {
      const block = this.model.getElementById('deckSampleWords');
      if (!this.sampleWordsRead || this.sampleWordsRead.block !== block) {
        const data = packedJsonNow('deckSampleWords', this.model, {}) || {};
        this.sampleWordsRead = { block, languages: Array.isArray(data.languages) ? data.languages : [], words: data.words && typeof data.words === 'object' ? data.words : {} };
      }
      return this.sampleWordsRead;
    },
    /** The English sample text `text` in the slide language `code` (`before`: the text just before it in the same line, for a word that depends on it); null when there is none. */
    sampleWord(text, code, before) {
      const { languages, words } = this.sampleWords(), at = languages.indexOf(String(code || '').split('-')[0]);
      if (at < 0) return null;
      const key = String(text).replace(/\s+/g, ' ').trim();
      const row = (before && words[before + '|' + key]) || words[key];
      return Array.isArray(row) && typeof row[at] === 'string' ? row[at] : null;
    },
    /** The names of the + New slide layouts, lower case, in English and in the slide language `code` (what a new slide is called before its heading is typed). */
    layoutNames(code) {
      const names = this.templateScenes().map(template => (template.getAttribute('data-title') || '').replace(/^Template: /, '').trim()).map(name => name.charAt(0).toUpperCase() + name.slice(1));   // (as a new slide is named: 17-editor-slides)
      return names.concat(names.map(name => this.sampleWord(name, code)).filter(Boolean)).map(name => name.toLowerCase());
    },
    /** Every text of `root` (a slide made from a layout or a starter) that is an English sample text is written in the slide language `code` (its spaces kept). */
    translateSamples(root, code) {
      if (!root || this.sampleWords().languages.indexOf(String(code || '').split('-')[0]) < 0) return;
      const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT), nodes = [];
      while (walker.nextNode()) if (walker.currentNode.nodeValue.trim() && !walker.currentNode.parentElement.closest('style, script, svg, code, pre')) nodes.push(walker.currentNode);
      const lineOf = node => node.parentElement.closest('h1, h2, h3, h4, p, li, figcaption, blockquote, td, th, div');
      let previous = null;
      nodes.forEach(node => {
        const english = node.nodeValue.replace(/\s+/g, ' ').trim();
        const word = this.sampleWord(english, code, previous && previous.line === lineOf(node) ? previous.english : '');
        if (word !== null) node.nodeValue = (/^[?!.,:;]/.test(word) ? '' : node.nodeValue.match(/^\s*/)[0]) + word + node.nodeValue.match(/\s*$/)[0];   // ("?" right after the word before it)
        previous = { english, line: lineOf(node) };
      });
      root.querySelectorAll('table.data-table :is(td, th)').forEach(cell => { if (cell.children.length === 0) cell.textContent = sampleNumberIn(cell.textContent, code); });   // ("12.4" and "+14%" in a layout's table: "12,4" and "+14 %" in French)
      root.querySelectorAll('.count-up[data-unit]').forEach(number => { const sign = /[$\u20ac\u00a3\u00a5]/.exec(number.textContent); if (sign) number.setAttribute('data-unit', sign[0]); });   // (a price "$9" written "9 €": its unit follows)
      root.querySelectorAll('td[data-note]').forEach(cell => { const word = this.sampleWord(cell.getAttribute('data-note'), code); if (word !== null) cell.setAttribute('data-note', word); });   // (a chart's callouts)
      root.querySelectorAll('[data-label], [data-hint], [data-target-label], [aria-label], img[alt]').forEach(element => ['data-label', 'data-hint', 'data-target-label', 'aria-label', 'alt'].forEach(name => { const word = element.hasAttribute(name) && this.sampleWord(element.getAttribute(name), code); if (word) element.setAttribute(name, word); }));   // (a label, a hint, a spoken text and a picture description in the slide language)
      root.querySelectorAll('.drop-in-words[aria-label]').forEach(heading => { heading.setAttribute('aria-label', heading.textContent.replace(/\s+/g, ' ').trim()); });   // (its words were written above: the spoken text follows them)
      root.querySelectorAll('[data-qr]').forEach(qr => { const word = this.sampleWord(qr.getAttribute('data-qr'), code); if (word !== null) qr.setAttribute('data-qr', word); });   // (a QR code's example address too: "Votre lien", as the link written beside it)
    },
    /** The title of a new presentation in the language chosen for its slides. */
    newDeckTitle() { return this.sampleWord('New presentation', this.starterLang) || ui('editor.newTitle'); },
    /** The slides of a starter made in the document doc, their planned times scaled to `minutes` (when given); Blank (or a starter that gives none) is one title slide. */
    startSlides(doc, starterId, minutes) {
      let slides = starterId ? this.starterScenes(doc, starterId) : [];
      if (!slides.length) {
        const title = doc.getElementById('slideTemplates') && doc.getElementById('slideTemplates').content.querySelector('section[data-name="template-title"]');
        const first = title ? doc.importNode(title, true) : doc.createElement('section');
        first.setAttribute('data-name', 'title');
        first.setAttribute('data-title', this.newDeckTitle());
        first.classList.add('scene');
        first.removeAttribute('data-category');   // (a layout's own marks, as a starter's slides drop them)
        first.removeAttribute('data-keywords');
        first.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));
        first.querySelectorAll('[data-goto^="template-"]').forEach(link => link.removeAttribute('data-goto'));
        this.translateSamples(first, this.starterLang);
        editorTools.markLayoutSamples(first);
        slides = [first];
      }
      if (slides[0]) slides[0].setAttribute('data-opening', 'cinematic');   // a new deck opens with the cinematic title opening (section 8)
      if (starterId && minutes > 0) Object.entries(this.fittedTimes(slides, minutes)).forEach(([name, seconds]) => slides.find(slide => slide.getAttribute('data-name') === name).setAttribute('data-estimate', String(seconds)));
      return slides;
    },
    /** New presentation, the window's last row (round 286: one window, no second step): the talk length and the two ways to start, in this file
        (its slides are replaced, one undo step) or in a new file, for the starter chosen above. The first card is the main one: a new file from the welcome tile, else this file. */
    addNewHowRow(grid) {
      const card = (kind, icon, title) => '<button type="button" class="new-how-card new-' + kind + '" aria-describedby="new' + kind + 'Note">' + uiIcon(icon) + '<b>' + escapeHtml(ui(title)) + '</b><small id="new' + kind + 'Note"></small></button>';
      const first = this.modelScenes()[0], eyebrow = first && first.querySelector('.eyebrow'), isDemo = !!eyebrow && /^HTML presentation creator/i.test(eyebrow.textContent.trim());   // (the shipped demo: nothing of it is worth keeping beside the new talk)
      this.newIsDemo = isDemo;   // (round 301: the demo's main card is "Create my talk", and its note says where the talk is saved)
      const cards = [card('file', 'filePlus', 'editor.newAsFile'), card('here', 'rotateCcw', isDemo ? 'editor.newHereDemo' : 'editor.newHere')];
      if (!this.newFromWelcome || isDemo) cards.reverse();   // (the demo is always started over in this file)
      const row = document.createElement('div');
      row.className = 'new-how';
      row.innerHTML = '<div class="new-how-pick">' + this.field('editor.newTalkMinutes', '<input type="number" min="1" max="600" step="1" class="new-minutes">', ui('editor.newTalkMinutesNote')) + '</div><div class="new-how-cards">' + cards.join('') + '</div>';
      row.querySelector('.new-how-card').classList.add('is-main');   // (the main way: its own look, round 251)
      if (isDemo) row.querySelector('.new-how-card.new-file').classList.add('is-quiet');   // (a quiet second choice)
      row.querySelector('.new-file small').textContent = ui('editor.newAsFileInfo');
      grid.appendChild(row);
      const minutes = () => {   // (the talk length asked: the slides' times are scaled to it; the starter's own length left as it was is no choice, so the talk's length stays the plan's and follows its slides)
        const asked = Math.max(0, Math.round(parseFloat(row.querySelector('.new-minutes').value) || 0));
        return asked === this.starterMinutes(this.newStarter) ? 0 : asked;
      };
      row.querySelector('.new-here').addEventListener('click', () => this.newHere(this.newStarter, this.starterTheme || '', minutes()));
      row.querySelector('.new-file').addEventListener('click', () => { const chosen = minutes(), id = this.newStarter, theme = this.starterTheme || ''; this.closeDialog(); this.newPresentationFile(id, theme, chosen); });
      if (grid.newDblclick) grid.removeEventListener('dblclick', grid.newDblclick);   // (the grid is reused: one listener, for this row only)
      grid.newDblclick = event => { if (row.isConnected && event.target.closest('.starter-tile[data-action="new-start"]')) row.querySelector('.new-how-card.is-main').click(); };
      grid.addEventListener('dblclick', grid.newDblclick);   // (a double click on a starter: started the main way)
    },
    /** A starter tile pressed in New presentation: it is the one chosen (Blank at first); the talk length and the note of Start fresh follow it. */
    pickStarter(tile, chosen) {
      const grid = tile.closest('.editor-template-grid'), id = tile.dataset.starter || '', count = this.modelScenes().length;
      this.newStarter = id;
      grid.querySelectorAll('.starter-tile[data-action="new-start"]').forEach(other => other.setAttribute('aria-pressed', String(other === tile)));
      const field = grid.querySelector('.new-minutes'), note = grid.querySelector('.new-here small');
      if (field) field.value = String(this.starterMinutes(id) || 10);
      if (field && field.getAttribute('aria-describedby')) document.getElementById(field.getAttribute('aria-describedby')).textContent = ui(id ? 'editor.newTalkMinutesNote' : 'editor.newTalkMinutesBlankNote');
      if (note) note.textContent = this.newIsDemo ? ui('editor.newHowIntroDemo') : ui('editor.newHowIntro' + (id ? '' : 'Blank') + (count === 1 ? 'One' : ''), { count });
      const row = grid.querySelector('.new-how');
      if (chosen && row && editorTouch.compact) row.scrollIntoView({ block: 'nearest', behavior: motion.reduced ? 'auto' : 'smooth' });   // (round 318: a phone or tablet: the talk length and Create my talk were below the starters, out of sight)
    },
    /** Start fresh in this file: every slide is replaced by the starter's (and the theme chosen is used); one undo step. `made` (round 256, a talk from notes): { fill() puts the
        new slides in and returns the first, title, label, done } instead of the starter's slides. */
    newHere(starterId, themeName, minutes, made) {
      this.closeDialog();
      editorHelp.closeNew();   // (the What's new card never stays over a new talk and its message)
      editorCanvas.finishTyping();
      const slides = made ? [] : this.startSlides(this.model, starterId, minutes);
      const stageModel = this.model.getElementById('stage');
      const end = Array.from(stageModel.childNodes).find(node => node.nodeType === Node.COMMENT_NODE && /END OF THE SLIDES/.test(node.data)) || null;
      this.nextLabel = made ? made.label : ui('editor.historyNewHere');
      this.nextThemeChange = !!(themeName && themeLibrary.colorsOf(themeName));   // (Undo takes the theme back with the slides)
      try {
        this.edit(() => {
          this.modelScenes().forEach(scene => this.detachSlide(scene));
          this.dropTalkBlocks();   // (before the new slides: made.fill may keep data tables of its own)
          slides.forEach(slide => { placeSlide(stageModel, slide, end); });
          if (made) made.fill();
          this.startTalk(minutes);
          this.useStarterLang(this.model);
          this.model.getElementById('deck').setAttribute('data-smart-transitions', '');   // (a new deck picks its transitions: section 8)
          this.model.title = (made && made.title) || this.newDeckTitle();   // (the old title belongs to the old slides; the first heading typed names it: followHeading)
          this.model.querySelector('title').getAttributeNames().forEach(name => this.model.querySelector('title').removeAttribute(name));   // (and so do its translations)
          if (themeName && themeLibrary.colorsOf(themeName)) colorSettings.useTheme(themeName);
        }, { render: false });
      } finally { this.nextLabel = null; this.nextThemeChange = false; }
      this.bindNewTalk();
      this.select(this.modelScenes()[0]);
      this.renderStatus();
      this.undoToast(made ? made.done : ui(freshFileName() ? 'editor.newHereDoneFresh' : 'editor.newHereDone'));   // (round 301: a fresh talk of the example is told where its first Save puts it)   // (its Undo takes back this step only: never a later one)
      editorFirstRun.start();   // (the First steps pill beside Save, until Share it or Hide)
    },
    /** The data tables, blocks, own animations and program of the talk that was here go (the 'new' rows of COPY_POLICY); Undo brings them back. */
    dropTalkBlocks() {
      ['deckTables', 'deckBlocks', 'deckAnimations', 'deckCustomJs'].forEach(id => { const block = this.model.getElementById(id); if (block) block.textContent = id === 'deckCustomJs' ? '\n' : '\n{}\n'; });
    },
    /** Everything on the deck that belongs to the talk that was here (inside an undo step). */
    dropTalkData() {
      this.dropTalkBlocks();
      this.dropTalkMarks();
    },
    /** The deck's attributes that belong to the old slides. */
    dropTalkMarks() {
      editorReview.keepCounter();
      ['data-routes', 'data-optional-chapters', 'data-cues', 'data-speaker-roles', 'data-rehearsal-audio', 'data-transcripts', 'data-glossary', 'data-editor-guides', 'data-editor-home', 'data-review-ids', 'data-rid-next'].forEach(name => this.model.getElementById('deck').removeAttribute(name));
    },
    /** Inside an undo step: another talk is in this file now. Its own id (the old deck's settings in this browser do not follow it) and talk length `minutes` (0: none). */
    startTalk(minutes) {
      this.dropTalkMarks();
      giveNewDeckId(this.model, true);   // (Undo brings the old id back)
      this.setTalkAttribute(minutes);
    },
    /** After that step: the two-tab lock is named after the new id, and the first save suggests a name of its own (round 291, freshFileName). */
    bindNewTalk() {
      this.rememberFresh();
      editorTabLock.rebind();
      this.freshDeckId = this.model.getElementById('deck').getAttribute('data-deck-id');
      this.freshNameSlide = null;
      pinFreshName();
    },
    /** What a fresh talk's Save knows is kept under its id, so Undo of a later new talk brings it back (restoreFresh). */
    rememberFresh() {
      if (this.freshDeckId) (this.freshTalks || (this.freshTalks = new Map())).set(this.freshDeckId, { slide: this.freshNameSlide, file: this.freshFile });
    },
    /** After Undo or Redo: the deck id is that of another fresh talk, so its name rule and its own file are back. */
    restoreFresh() {
      const id = this.model.getElementById('deck').getAttribute('data-deck-id'), kept = id !== this.freshDeckId && this.freshTalks && this.freshTalks.get(id);
      if (!kept) return;
      this.rememberFresh();
      this.freshDeckId = id;
      this.freshNameSlide = kept.slide;
      if (kept.file) { this.freshFile = kept.file; this.fileHandle = kept.file.handle; }
    },
    /** The new deck `doc` is written in the language chosen in the New presentation window (<html lang>) and has no translations yet (the old deck's languages stay with its slides). */
    useStarterLang(doc) {
      const code = this.starterLang;
      doc.getElementById('deck').removeAttribute('data-languages');
      if (code && deckLanguages.PATTERN.test(code)) doc.documentElement.setAttribute('lang', code);
    },
    /** New presentation as a new file: the theme, templates and texts of this file with one title slide, or with the slides of a starter (a copy like any other: serialize with the `new` destination). */
    async newPresentationFile(starterId, themeName, minutes) {
      showToast(ui('editor.newInfo'));   // the save window opens straight from the click; this file stays as it is
      const reshape = copy => {
        const copyStage = copy.getElementById('stage');
        copyStage.querySelectorAll(':scope > section.scene').forEach(scene => scene.remove());
        copyStage.querySelectorAll(':scope > *').forEach(node => { if (!node.matches('.logo, .spotlight')) node.remove(); });
        Array.from(copyStage.childNodes).forEach(node => {
          if ((node.nodeType === Node.COMMENT_NODE && /SLIDE/.test(node.data) && !/END OF THE SLIDES/.test(node.data)) || (node.nodeType === Node.TEXT_NODE && !node.textContent.trim())) node.remove();
        });
        const slides = this.startSlides(copy, starterId, minutes);
        const end = Array.from(copyStage.childNodes).find(node => node.nodeType === Node.COMMENT_NODE && /END OF THE SLIDES/.test(node.data)) || null;
        slides.forEach(slide => { placeSlide(copyStage, slide, end); copyStage.insertBefore(copy.createTextNode('\n\n  '), end); });
        copy.title = this.newDeckTitle();
        Array.from(copy.querySelector('title').attributes).forEach(({ name }) => copy.querySelector('title').removeAttribute(name));   // (the old title's translations)
        copy.getElementById('deck').removeAttribute('data-saved-at');   // (never saved yet)
        this.useStarterLang(copy);
        copy.getElementById('deck').setAttribute('data-smart-transitions', '');   // (a new deck picks its transitions: section 8)
      };
      await this.writeNewFile('new-presentation.html', this.serialize({ newDeck: true, reshape, theme: themeName || '', talkMinutes: minutes }));   // this presentation and its edits stay as they are
    },
    /** Opens a preview copy of the work as it is now in a new tab at `hash` (`options`: more serialize options, such as a print copy without the editor); its address is freed after a minute. Returns the tab (null when blocked). */
    openPreviewTab(hash, options) {
      return this.openHtmlTab(this.serialize(Object.assign({ previewCopy: true }, options)), hash);
    },
    /** Opens `html` in a new tab at `hash`; its address is freed after a minute. Returns the new window (null when the browser blocks it). */
    openHtmlTab(html, hash) {
      const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
      const opened = window.open(url + hash, '_blank');
      setTimeout(() => URL.revokeObjectURL(url), CONFIG.editor.previewUrlMs);
      return opened;
    },
    /** Play from here: the edited presentation in a new tab, on the chosen slide (`start`: another slide, as Ready to present's first slide). */
    playFromHere(start = this.selected) {
      editorCanvas.finishTyping();
      const version = editorTalkView.routeQuery();   // (round 304: the talk version you work in, "#slide?route=id": the preview presents it)
      const opened = this.openPreviewTab('#' + (start ? start.getAttribute('data-name') : '') + (version ? '?' + version : ''));
      this.lastPreview = opened;   // (the preview may ask this tab for the presenter view: handlePeerMessage)
      // texts emptied by Check my slides show as nothing: said once, for the slide it starts on
      const empty = start ? editorTools.emptyTextsOf(start).length : 0;
      if (!opened) showToast(ui('toast.popupBlockedTab'));
      else if (empty) showToast(ui(empty === 1 ? 'editor.playEmptyText' : 'editor.playEmptyTexts', { count: empty }));
      else showToast(editorTalkView.playNote(start) || ui('editor.playOpened'));   // (nothing changes here: say where it went and how to come back; round 305: and which version, or that this slide is left out of it)
    },

    /** Round 301: why this tab would not present the work (unshownWork, 17-editor-draft-strip), from the editor's state now. */
    unshownReason() {
      const bound = boundFreshFile();
      return unshownWork({ model: !!this.model, bound: bound ? bound.name : '', fresh: freshFileName() });
    },
    /** Round 301: presenting asked for (presentGuarded, 10-presenter-bridges) while this tab holds the example and the talk is not this file (unshownReason): a question
        first and true (`go` waits for the answer); false when `go` may run at once. `kind`: 'rehearse' or 'present'; `options.fromPreview`: asked by the preview tab, so no "Preview in a new tab". */
    askBeforePresenting(kind, go, options = {}) {
      const reason = this.unshownReason();
      if (!reason) return false;
      if (this.isOpen()) editorCanvas.finishTyping();
      const bound = boundFreshFile(), words = { what: ui(kind === 'rehearse' ? 'guard.whatRehearse' : 'guard.whatPresent'), file: bound ? bound.name : freshFileName() || currentFileName(), current: currentFileName() };
      const choices = (reason === 'fresh' ? [['save', 'guard.saveTalk'], ['preview', 'guard.preview'], ['stay', 'editor.cancel']] : [['preview', 'guard.preview'], ['stay', 'guard.ok']])
        .filter(([choice]) => !(choice === 'preview' && options.fromPreview));   // (the preview tab asked: it is that preview already, never a second one)
      askChoice(ui('guard.' + reason, words), choices, 'stay').then(choice => runSafely('present check', async () => {
        if (choice === 'preview') this.playFromHere(this.modelScenes()[0]);
        if (choice !== 'save') return;
        if (this.isOpen()) await this.save(); else await draftStrip.run('save');
        if (!this.reloading && !this.dirty) presentGuarded(go, kind, options);   // (saved: go on, through the guard again: a talk saved into a file of its own is presented from that file)
      }));
      return true;
    },
    /** File › Share and export… as PDF: the work as it is now (also unsaved) in a new tab that opens the browser's print window
        by itself (#print-pdf, section 23): there, choose "Save as PDF" as the printer. One slide per page. */
    exportPdf(handout, picked) {   // handout: two slides a page with their speaker notes (File › Share and export… › Handout); 'lines': with writing lines instead of notes; picked: the slides (outputScope)
      editorCanvas.finishTyping();
      if (!picked) { outputScope.askPrint(chosen => this.exportPdf(handout, chosen)); return; }   // (round 304: with talk versions, this version or All slides first; Share and export's card has chosen)
      const opened = this.openPreviewTab((handout === 'lines' ? '#print-lines' : handout ? '#print-handout' : '#print-pdf') + '?white=' + (printOnWhite.isOn(handout ? 'handout' : 'slides') ? 1 : 0),   // (the copy prints on white as Settings says here)
        Object.assign({ withoutEditor: true, withoutNotes: handout !== true }, outputScope.previewOptions(picked)));   // (a print tab: no editor, comments or tables; the notes only for the handout with notes; only the slides chosen, in their order, named after the version)
      if (!opened) showToast(ui('toast.popupBlockedTab'));
      else showToast(ui('editor.exportPdfNote'));
    },

    /** File › Share and export… › Cue sheet: the talk version, an optional start time and the picture column; then the cue sheet of
        the work as it is now (also unsaved) opens in a new tab that prints it (#print-cues, section 23). It follows the version chosen. */
    printCueSheet() {
      editorCanvas.finishTyping();
      if (!hasPresenterView()) { showToast(ui('cuesheet.noPresenterView')); return; }
      const dialog = this.openDialog(ui('cuesheet.title'), { icon: 'clipboardList' });
      const grid = dialog.querySelector('.editor-template-grid');
      const saved = presenterView.cueOptions();
      grid.innerHTML = '<div class="reading-box"><p class="editor-note is-tip"></p>' +
        '<label class="editor-field"><span class="cue-version-label"></span><select class="cue-version"></select></label>' +
        '<div class="editor-field" role="group" aria-labelledby="cueStartEditorLabel"><span class="cue-start-label" id="cueStartEditorLabel"></span><input type="time" class="cue-start"></div>' +   // (a group, not a label: Chrome names a labelled time field's parts "Hours Hours")
        '<label class="editor-check"><input type="checkbox" class="cue-thumbs"><span></span></label>' +
        '<div class="editor-buttons"><button type="button" class="is-primary cue-go"></button></div></div>';
      const box = grid.querySelector('.reading-box'), version = box.querySelector('.cue-version'), start = box.querySelector('.cue-start'), thumbs = box.querySelector('.cue-thumbs');
      box.querySelector('.editor-note').textContent = ui('cuesheet.intro');
      box.querySelector('.cue-version-label').textContent = ui('cuesheet.version');
      box.querySelector('.cue-start-label').textContent = ui('cuesheet.startLabel');
      thumbs.nextElementSibling.textContent = ui('cuesheet.withPictures');
      version.replaceChildren(new Option(ui('route.fullTalk'), ''), ...editorRoutes.routes().map(route => new Option(route.name, route.id)));
      const wanted = outputScope.current().route;   // (round 304: the outputs' version, Share and export's bar or the one the editor works in)
      version.value = wanted ? wanted.id : '';
      start.value = saved.start;
      thumbs.checked = saved.thumbs;
      const go = box.querySelector('.cue-go');
      go.textContent = ui('cuesheet.print');
      go.addEventListener('click', () => {
        const options = { start: start.value, thumbs: thumbs.checked };
        presenterView.saveCueOptions(options);
        const address = '#print-cues?route=' + encodeURIComponent(version.value) + '&start=' + encodeURIComponent(options.start) + '&thumbs=' + (options.thumbs ? '1' : '0');
        const opened = this.openPreviewTab(address, { stem: exportStem(editorRoutes.routes().find(route => route.id === version.value) || null) });   // (round 304: its PDF title names the version)
        this.closeDialog();
        showToast(ui(opened ? 'editor.exportPdfNote' : 'toast.popupBlockedTab'));
      });
      version.focus();
    },

