//@ Section 17: translationReview continued: the glossary under the Translations window's bar (words never translated, "from = to" pairs, je or u, tu or vous), one undo step per change.
//@ inside: const translationReview = { ... } (from 17-editor-translate-all; the object ends here)
//@ uses: editorLanguages, machineTranslation, glossaryLines, glossaryFromLines, registerCount, deckLanguages, ui (from 17-editor-languages, 17-editor-translate-run, 17-editor-translate-text, 04b-languages, 04-texts)
//@ where: editor-only
    /* ---- The glossary ---- */
    /** Shows or hides the glossary under the bar: its words for the target language and the register. */
    toggleGlossary(button) {
      const panel = this.box.querySelector('.trans-glossary');
      panel.hidden = !panel.hidden;
      button.setAttribute('aria-expanded', String(!panel.hidden));
      if (panel.hidden) return;
      const code = this.target(), base = code.split('-')[0], glossary = machineTranslation.glossary(), name = editorLanguages.nameOf(code);
      panel.dataset.code = code;
      const choices = { nl: ['je', 'u'], fr: ['vous', 'tu'] }[base];
      panel.innerHTML = '<p class="editor-note"></p><label class="trans-pick trans-glossary-words"><span></span><textarea rows="6" spellcheck="false"></textarea></label>' +
        (choices ? '<label class="trans-pick trans-glossary-register"><span></span><select></select></label><p class="editor-note trans-register-note"></p>' : '') +
        '<div class="editor-buttons"><button type="button" class="is-primary" data-trans="glossary-save"></button></div>';
      panel.querySelector('.editor-note').textContent = ui('editor.transGlossaryIntro', { name });
      panel.querySelector('.trans-glossary-words span').textContent = ui('editor.transGlossaryWords', { name });
      panel.querySelector('textarea').value = glossaryLines(glossary, base);
      panel.querySelector('textarea').placeholder = ui('editor.transGlossaryExample');
      panel.querySelector('[data-trans="glossary-save"]').textContent = ui('editor.transGlossarySave');
      if (choices) {
        panel.querySelector('.trans-glossary-register span').textContent = ui('editor.transRegister');
        panel.querySelector('.trans-glossary-register select').replaceChildren(new Option(ui('editor.transRegisterAny'), ''), ...choices.map(word => new Option(ui('editor.transRegister_' + word), word, false, glossary.register[base] === word)));
        const counts = editorLanguages.rowList.reduce((sum, row) => { const value = deckLanguages.translationOf(row.element, code), found = value ? registerCount(value, code) : { informal: 0, formal: 0 }; return { informal: sum.informal + (found.informal ? 1 : 0), formal: sum.formal + (found.formal ? 1 : 0) }; }, { informal: 0, formal: 0 });
        panel.querySelector('.trans-register-note').textContent = ui('editor.transRegisterSeen_' + base, { informal: counts.informal, formal: counts.formal });
      }
      panel.querySelector('textarea').focus();
    },
    /** Keeps what the glossary panel says (one undo step), then redraws the rows (the register check). */
    saveGlossary() {
      const panel = this.box.querySelector('.trans-glossary'), base = this.target().split('-')[0];
      const glossary = glossaryFromLines(machineTranslation.glossary(), base, panel.querySelector('textarea').value), register = panel.querySelector('.trans-glossary-register select');
      if (register) { if (register.value) glossary.register[base] = register.value; else delete glossary.register[base]; }
      const changed = machineTranslation.writeGlossary(glossary, ui('editor.historyGlossary'));
      this.tell(ui(changed ? 'editor.transGlossarySaved' : 'editor.transGlossarySame'));
      editorLanguages.refresh();
    },
  };
