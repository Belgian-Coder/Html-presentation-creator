//@ Section 17: draftStrip, the strip over the presentation after the editor closed with unsaved work: Back to my changes, Save, Discard (round 286).
//@ uses: editor, deck, ui, askChoice, boundFreshFile, currentFileName (from 17-editor-core-editor, 02-state, 04-texts, 17-editor-storage, 17-editor-core)
//@ where: editor-only
  /* ---- Unsaved work after the editor closed (round 286) ----
     The page always shows the file as it is saved: its slides and its theme. Work not saved yet waits in the editor (and as a draft
     in this browser); this strip says so and offers it back, until it is saved or discarded. It fades with the controls bar while
     presenting (#deck.is-idle), so the audience does not see it. Round 301: a fresh talk saved into a file of its own (this tab keeps the
     example) gets the strip too, saved or not: it names the file to open. */
  /** Round 301: why this tab would not present the talk the editor holds: 'elsewhere' (a fresh talk saved into a file of its own, while this tab keeps the example),
      'fresh' (a fresh talk of the example, not saved yet), else '' (this file is the talk: unsaved changes present the saved file at once, the draft strip says so). Pure: tests/r301b.test.mjs. */
  function unshownWork({ model, bound, fresh }) {
    if (!model) return '';
    if (bound) return 'elsewhere';
    return fresh ? 'fresh' : '';
  }
  const draftStrip = {
    element: null,
    /** Shows the strip (made the first time). */
    show() {
      if (!this.element) {
        const strip = document.createElement('div');
        strip.className = 'draft-strip';
        strip.setAttribute('role', 'region');
        strip.setAttribute('aria-label', ui('editor.draftStripLabel'));
        strip.setAttribute('lang', 'en');
        strip.innerHTML = '<span class="draft-strip-text"></span><button type="button" class="is-primary" data-draft="back"></button><button type="button" data-draft="save"></button><button type="button" data-draft="discard"></button>';
        strip.querySelector('[data-draft="back"]').textContent = ui('editor.draftStripBack');
        strip.querySelector('[data-draft="save"]').textContent = ui('editor.closeAskSave');
        strip.querySelector('[data-draft="discard"]').textContent = ui('editor.draftStripDiscard');
        strip.addEventListener('click', event => { const button = event.target.closest('[data-draft]'); if (button) this.run(button.dataset.draft); });
        deck.appendChild(strip);
        this.element = strip;
      }
      const bound = boundFreshFile(), elsewhere = bound ? ui('editor.draftStripElsewhere', { file: bound.name, current: currentFileName() }) : '';
      const text = !bound ? ui(editor.draftFailed ? 'editor.draftStripNoDraft' : 'editor.draftStrip') : editor.dirty && editor.draftFailed ? elsewhere + ' ' + ui('editor.draftStripNotKept') : elsewhere;   // (round 301: the talk lives in its own file: this tab shows the example)
      this.element.querySelector('.draft-strip-text').textContent = text;
      this.element.querySelector('[data-draft="back"]').textContent = ui(bound ? 'editor.draftStripBackTalk' : 'editor.draftStripBack');
      this.element.querySelector('[data-draft="save"]').hidden = this.element.querySelector('[data-draft="discard"]').hidden = !editor.dirty;   // (nothing to save or discard: the talk is in its file)
      this.element.hidden = false;
      if (typeof showControlsBriefly === 'function') showControlsBriefly(true);   // (an idle page shows its controls, and the strip with them)
      announce(text, true);   // (a screen reader is told the work waits)
    },
    /** Hides the strip (the editor opened, or the work was discarded). */
    hide() { if (this.element) this.element.hidden = true; },
    /** A button of the strip: the editor with the work again, Save (the editor opens and saves), or Discard (asked once). */
    async run(what) {
      if (what === 'back') { editor.open(); return; }
      if (what === 'save') { await editor.open(); if (editor.isOpen()) await editor.save(); return; }   // (round 301: done when the save is: the guard goes on after it)
      const choice = await askChoice(ui('editor.discardAsk'), [['keep', 'editor.discardAskNo'], ['discard', 'editor.discardAskYes']], 'keep');
      if (choice === 'discard') editor.discardWork();
    },
  };
