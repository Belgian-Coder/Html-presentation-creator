//@ Section 20: editorFind, the floating Find and replace bar (Ctrl+H / Ctrl+F): a match count, the matches lit on the slide, previous and next, Replace and Replace all.
//@ uses: editor, editorCanvas, editorForm, escapeHtml, ui, uiIcon, showToast, playAgain, applyInterfaceTexts (from 17-editor-core, 18-editor-canvas, 20g-editor-form, 03-helpers, 04-texts)
//@ where: editor-only
  /* ===========================================================================
     FIND AND REPLACE (editorFind; css/13 "Find and replace bar")
     A small bar floating over the top right of the slide area (as in VS Code). It looks through the texts, chapter titles and
     picture descriptions of every slide (the speaker notes too when asked). The count says "3 of 12"; Enter and Shift+Enter
     go to the next and the previous match (the slide shows it, the matches lit with the CSS Highlight API: no mark goes into
     the slide); Replace changes the one match, Replace all every match: one undo step each.
     =========================================================================== */
  const editorFind = {
    element: null,
    text: '', replaceText: '', notes: false, matchCase: false, replacing: true,   // (kept while the editor is open)
    matches: [],    // { spot, index }: the places where the words are, in slide order (index: which of them within that text)
    current: -1,    // the match the slide shows
    SKIP: 'script, style, svg, .count-up, .break-timer time, .qr-code, [data-no-edit]',   // (numbers and drawings a script makes stay as they are)

    isOpen() { return !!this.element && !this.element.hidden; },
    /** Shows the bar with the keyboard in it; the words selected on the slide (one line) are what it looks for. */
    open() {
      if (!this.element) this.build();
      const picked = String(window.getSelection() || '').trim();
      if (picked && picked.length < 80 && !/\n/.test(picked)) this.text = picked;
      const wasOpen = this.isOpen();
      this.element.hidden = false;
      if (!wasOpen) playAgain(this.element, 'is-entering');
      this.element.querySelector('[data-find-field="find"]').value = this.text;
      this.drawOptions();
      this.search(true);
      const field = this.element.querySelector('[data-find-field="find"]');
      field.focus();
      field.select();
    },
    close() {
      if (!this.isOpen()) return;
      this.element.hidden = true;
      this.clearLights();
      const target = editorForm.on ? editorForm.element : editor.element.querySelector('.editor-canvas');
      if (target && target.focus) target.focus({ preventScroll: true });
    },
    /** Once: the bar's box and what it listens to. */
    build() {
      const element = this.element = document.createElement('section');
      element.className = 'editor-find';
      element.hidden = true;
      element.setAttribute('role', 'search');
      element.setAttribute('aria-label', ui('editor.sectionFind'));
      const button = (what, label, inside, extra) => '<button type="button" data-find="' + what + '" data-ui-title="' + label + '" data-ui-aria-label="' + label + '"' + (extra || '') + '>' + inside + '</button>';
      element.innerHTML = button('toggle', 'editor.findShowReplace', uiIcon('chevron'), ' aria-expanded="true"') +
        '<div class="editor-find-rows"><div class="editor-find-row">' +
        '<input type="text" class="editor-find-input" data-find-field="find" data-ui-placeholder="editor.find" data-ui-aria-label="editor.find" autocomplete="off" spellcheck="false">' +
        '<span class="editor-find-count" role="status" aria-live="polite"></span>' +
        button('case', 'editor.matchCase', 'Aa', ' aria-pressed="false"') + button('notes', 'editor.findNotes', '<span data-ui="editor.findNotesShort"></span>', ' aria-pressed="false"') +
        button('prev', 'editor.findPrev', uiIcon('chevron', 'is-up')) + button('next', 'editor.findNext', uiIcon('chevron', 'is-down')) + button('close', 'editor.findClose', uiIcon('close')) +
        '</div><div class="editor-find-row is-replace">' +
        '<input type="text" class="editor-find-input" data-find-field="replace" data-ui-placeholder="editor.replaceWith" data-ui-aria-label="editor.replaceWith" autocomplete="off" spellcheck="false">' +
        '<button type="button" data-find="replace" data-ui="editor.findReplace"></button><button type="button" data-find="replace-all" data-ui="editor.replaceAll"></button>' +
        '</div></div>';
      applyInterfaceTexts(element);
      editor.element.append(element);
      element.addEventListener('click', event => { const target = event.target.closest('[data-find]'); if (target && !target.disabled) this.onButton(target.dataset.find); });
      element.addEventListener('input', event => {
        const name = event.target.dataset.findField;
        if (name === 'find') { this.text = event.target.value; this.search(true); } else if (name === 'replace') this.replaceText = event.target.value;
      });
      element.addEventListener('keydown', event => this.onKey(event));
    },
    /** Enter: next (Shift+Enter: previous; in Replace with: replace this one); Esc: closes. */
    onKey(event) {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); this.close(); return; }
      if (event.key !== 'Enter' || !event.target.matches('input')) return;
      event.preventDefault();
      if (event.target.dataset.findField === 'replace') this.replaceOne(); else this.step(event.shiftKey ? -1 : 1);
    },
    onButton(what) {
      if (what === 'close') this.close();
      else if (what === 'prev' || what === 'next') this.step(what === 'next' ? 1 : -1);
      else if (what === 'replace') this.replaceOne();
      else if (what === 'replace-all') this.replaceAll();
      else if (what === 'toggle') { this.replacing = !this.replacing; this.drawOptions(); }
      else { if (what === 'case') this.matchCase = !this.matchCase; else this.notes = !this.notes; this.drawOptions(); this.search(true); }
    },
    /** The toggles show their state; the Replace row shows or hides. */
    drawOptions() {
      const set = (what, on) => this.element.querySelector('[data-find="' + what + '"]').setAttribute('aria-pressed', String(on));
      set('case', this.matchCase); set('notes', this.notes);
      this.element.querySelector('[data-find="toggle"]').setAttribute('aria-expanded', String(this.replacing));
      this.element.querySelector('.is-replace').hidden = !this.replacing;
      this.element.querySelector('[data-find-field="replace"]').value = this.replaceText;
    },

    /* ---- Looking ---- */
    /** What to look for as a pattern (null: nothing typed). */
    pattern() { return this.text ? new RegExp(this.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g' + (this.matchCase ? '' : 'i')) : null; },
    /** Whether a text node of a slide (the file's copy or the canvas's) is looked in. */
    isLookedIn(node) {
      const parent = node.parentElement;
      return !!parent && !parent.closest(this.SKIP + ', .is-untranslated') && (this.notes || !parent.closest('.speaker-notes'))
        && !(editorLanguages.code() && parent.closest('.editor-canvas') && !parent.closest('[data-tr-orig]'));   // (a translation shown: only its translated parts are lit, as the count finds them)
    },
    /** The texts of one slide in the file: its words, its chapter title, its picture descriptions. Each: { scene, get, set }. */
    spotsOf(scene) {
      const code = editorLanguages.code();
      if (code) return this.translatedSpotsOf(scene, code);
      const spots = [], walker = editor.model.createTreeWalker(scene, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (this.isLookedIn(node)) spots.push({ scene, get: () => node.nodeValue, set: value => { node.nodeValue = value; } });
      }
      const describes = element => element.getAttribute('role') === 'img';   // a picture's description
      [scene].concat(Array.from(scene.querySelectorAll('[alt], [role="img"][aria-label]'))).forEach(element => ['data-title', 'alt', 'aria-label'].forEach(name => {
        const text = element.getAttribute(name);
        if (!text || (name === 'data-title' && element !== scene) || (name === 'aria-label' && !describes(element))) return;
        spots.push({ scene, get: () => element.getAttribute(name), set: value => element.setAttribute(name, value) });
      }));
      return spots;
    },
    /** The same for the language shown on the canvas: the words of each part's translation (data-tr-<code>); a part with none shows its greyed original and is left alone. */
    translatedSpotsOf(scene, code) {
      const texts = [], attributes = [];
      editorLanguages.unitsOf(scene).forEach(({ element, kind }) => {
        const value = deckLanguages.translationOf(element, code);
        if (value === null || (kind === 'notes' && !this.notes)) return;
        if (kind === 'title' || kind === 'alt') { attributes.push({ scene, get: () => element.getAttribute('data-tr-' + code), set: text => { editorLanguages.store(element, code, text); } }); return; }
        const box = editor.model.createElement('div');   // (the translation as markup: its words are looked in, its tags never)
        box.innerHTML = value;
        const walker = editor.model.createTreeWalker(box, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          const node = walker.currentNode;
          if (this.isLookedIn(node)) texts.push({ scene, get: () => node.nodeValue, set: text => { node.nodeValue = text; editorLanguages.store(element, code, box.innerHTML); } });
        }
      });
      return texts.concat(attributes);   // (texts first, as on the canvas: the lit words line up with the matches)
    },
    /** Looks through all slides; the match nearest to the slide shown (from it on) becomes the current one when `first`. */
    scan(first) {
      const pattern = this.pattern(), order = editor.modelScenes(), shown = editor.selectedIndex();
      this.matches = [];
      if (pattern) order.forEach(scene => this.spotsOf(scene).forEach(spot => {
        const total = (spot.get().match(pattern) || []).length;
        for (let index = 0; index < total; index++) this.matches.push({ spot, index });
      }));
      if (first) this.current = this.matches.findIndex(match => order.indexOf(match.spot.scene) >= shown);
      this.current = this.matches.length ? Math.min(Math.max(this.current, 0), this.matches.length - 1) : -1;
    },
    /** The bar's own typing or option: look again and light the matches (the slide goes to a match only on Enter, Shift+Enter or the arrows). */
    search(first) { this.scan(first); if (first) { const match = this.matches[this.current]; this.shown = !!match && match.spot.scene === editor.selected; } this.paint(true); },   // (already on the slide shown: Enter goes on to the next one)
    /** The editor drew a slide or a change: look again and light the matches (called from editor.renderPanel). */
    refresh() { if (!this.isOpen()) return; this.scan(false); this.paint(); },
    step(by) {
      if (!this.matches.length) return;
      if (this.shown) this.current = (this.current + by + this.matches.length) % this.matches.length;   // (the first match, from typing, is only shown: no step yet)
      this.show();
    },
    /** The slide of the current match comes up (and with it, its matches lit); the count says where we are. */
    show() {
      this.shown = true;
      const match = this.matches[this.current];
      if (match && match.spot.scene !== editor.selected) editor.select(match.spot.scene);   // (drawing it lights the matches)
      else this.paint();
    },

    /* ---- The count and the lit words ---- */
    clearLights() {
      if (!window.CSS || !CSS.highlights) return;
      CSS.highlights.delete('editor-find'); CSS.highlights.delete('editor-find-current');
    },
    /** The count, the buttons, and the matches lit on the slide on the canvas, or in the fields of the form view (`quiet`: nothing scrolls). */
    paint(quiet) {
      const count = this.matches.length, line = this.element.querySelector('.editor-find-count');
      line.textContent = !this.text ? '' : count ? ui('editor.findOf', { number: this.current + 1, count }) : ui('editor.findNone');
      line.classList.toggle('is-none', !!this.text && !count);
      this.element.querySelector('[data-find-field="find"]').classList.toggle('is-none', !!this.text && !count);
      ['prev', 'next', 'replace', 'replace-all'].forEach(what => { this.element.querySelector('[data-find="' + what + '"]').disabled = !count; });
      this.clearLights();
      const form = editorForm.on, pattern = this.pattern();
      if (!pattern || !window.CSS || !CSS.highlights || typeof Highlight !== 'function') return;
      const ranges = [], here = this.matches.filter(match => match.spot.scene === editor.selected), match = this.matches[this.current];
      let own = null;
      (form ? Array.from(editorForm.element.querySelectorAll('.editor-form-input:not(textarea)')) : editorCanvas.scene ? [editorCanvas.scene] : []).forEach(root => {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          const node = walker.currentNode;
          if (!this.isLookedIn(node)) continue;
          let nth = 0;
          for (const found of node.nodeValue.matchAll(pattern)) {
            const range = new Range(); range.setStart(node, found.index); range.setEnd(node, found.index + found[0].length); ranges.push(range);
            // the current match: on the canvas the texts come first, in the slide's order; in a field the same words in the same text
            if (match && form && node.parentElement.closest('.is-current') && node.nodeValue === match.spot.get() && nth === match.index) own = own || range;
            nth++;
          }
        }
      });
      if (!ranges.length) return;
      CSS.highlights.set('editor-find', new Highlight(...ranges));
      if (!form && match && match.spot.scene === editor.selected) own = ranges[here.indexOf(match)];
      if (!own) return;
      CSS.highlights.set('editor-find-current', new Highlight(own));
      const box = own.startContainer.parentElement;
      if (!quiet && box && box.scrollIntoView) box.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    },

    /* ---- Replacing ---- */
    /** The match's words in the file become the replacement: one undo step. */
    replaceOne() {
      const match = this.matches[this.current];
      if (!match) return;
      const pattern = this.pattern(), keep = this.current;
      let seen = -1;
      editorCanvas.finishTyping();
      editor.nextLabel = ui('editor.findHistory');
      try {
        editor.edit(() => { match.spot.set(match.spot.get().replace(pattern, found => (++seen === match.index ? this.replaceText : found))); editor.changedNodes.add(match.spot.scene); });
      } finally { editor.nextLabel = null; }
      this.scan(false);
      this.current = Math.min(keep, this.matches.length - 1);
      this.show();
    },
    /** Every match on every slide: one undo step. */
    replaceAll() {
      if (!this.matches.length) return;
      const pattern = this.pattern(), scenes = new Set(this.matches.map(match => match.spot.scene)), found = { count: this.matches.length, slides: scenes.size };
      editorCanvas.finishTyping();
      editor.nextLabel = ui('editor.findHistory');
      try {
        editor.edit(() => {
          const spots = new Set(this.matches.map(match => match.spot));
          spots.forEach(spot => spot.set(spot.get().replace(pattern, () => this.replaceText)));
          scenes.forEach(scene => {
            // a title made of separate letters ("IDEA") is read out by its aria-label: it follows the letters, as in cleanCopy
            scene.querySelectorAll('h1[aria-label], h2[aria-label]').forEach(title => {
              if (!title.hasAttribute('data-edit-attr') && title.textContent.trim()) title.setAttribute('aria-label', title.textContent.replace(/\s+/g, ' ').trim());
            });
            editor.changedNodes.add(scene);
          });
        });
      } finally { editor.nextLabel = null; }
      showToast(ui('editor.replacedCount' + (found.slides === 1 ? 'One' : ''), found));
      this.search(true);
    },
  };
