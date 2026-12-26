//@ Section 20: editorFind, the floating Find and replace bar (Ctrl+H / Ctrl+F): a match count, the matches lit on the slide, previous and next, Replace and Replace all.
//@ uses: editor, editorCanvas, editorForm, editorHelp, editorLanguages, ui, uiIcon, showToast, playAgain, applyInterfaceTexts, translationMarks, deckLanguages, escapeHtml (from 17-editor-core-editor, 18-editor-canvas, 20g-editor-form, 17-editor-languages, 04-texts, 03b-icons, 03c-interface, 17-editor-translate-run, 04b-languages, 03-helpers)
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
    text: '', replaceText: '', notes: false, matchCase: false, wholeWord: false, thisSlide: false, replacing: true,   // (kept while the editor is open)
    matches: [],    // { spot, index }: the places where the words are, in slide order (index: which of them within that text)
    current: -1,    // the match the slide shows
    SKIP: 'script, style, svg, .count-up, .break-timer time, .qr-code, [data-no-edit], [data-fx-runtime]',   // (numbers and drawings a script makes stay as they are)

    /** True while the Find bar shows. */
    isOpen() { return !!this.element && !this.element.hidden; },
    /** Shows the bar with the keyboard in it; `words`, else the words selected on the slide (one line), are what it looks for. */
    open(words) {
      if (!this.element) this.build();
      const picked = String(window.getSelection() || '').trim();
      if (words) this.text = words;
      else if (picked && picked.length < 80 && !/\n/.test(picked)) this.text = picked;
      const wasOpen = this.isOpen();
      editorCanvas.finishTyping();   // (words typed just now are looked in too)
      editorHelp.closeNew();   // (the What's new card would lie over the matches)
      this.element.hidden = false;
      if (!wasOpen) playAgain(this.element, 'is-entering');
      this.element.querySelector('[data-find-field="find"]').value = this.text;
      this.drawOptions();
      this.search(true);
      const field = this.element.querySelector('[data-find-field="find"]');
      field.focus();
      field.select();
    },
    /** Hides the Find bar and the lit matches; the keyboard goes back to the slide. */
    close() {
      if (!this.isOpen()) return;
      this.element.hidden = true;
      this.clearLights();
      if (editorForm.on) editorForm.element.focus({ preventScroll: true }); else editor.focusRegion(0, true);
    },
    /** Once: the bar's box and what it listens to. */
    build() {
      const element = this.element = document.createElement('section');
      element.className = 'editor-find';
      element.hidden = true;
      element.setAttribute('role', 'search');
      element.setAttribute('aria-label', ui('editor.sectionFind'));
      const button = (what, label, inside, extra) => '<button type="button" data-find="' + what + '" data-ui-title="' + label + '" data-ui-aria-label="' + label + '"' + (extra || '') + '>' + inside + '</button>';
      element.innerHTML = button('toggle', 'editor.findShowReplace', uiIcon('swap'), ' aria-expanded="true"') +
        '<div class="editor-find-rows"><div class="editor-find-row">' +
        '<input type="text" class="editor-find-input" data-find-field="find" data-ui-placeholder="editor.find" data-ui-aria-label="editor.find" autocomplete="off" spellcheck="false">' +
        '<span class="editor-find-count" role="status" aria-live="polite"></span>' +
        button('case', 'editor.matchCase', '<span class="editor-find-wide" data-ui="editor.matchCaseShort"></span><span class="editor-find-small" data-ui="editor.matchCaseNarrow"></span>', ' aria-pressed="false"') + button('word', 'editor.findWholeWord', '<span data-ui="editor.findWholeWordShort"></span>', ' aria-pressed="false"') + button('slide', 'editor.findThisSlide', '<span data-ui="editor.findThisSlideShort"></span>', ' aria-pressed="false"') + button('notes', 'editor.findNotes', '<span data-ui="editor.findNotesShort"></span>', ' aria-pressed="false"') +
        button('prev', 'editor.findPrev', uiIcon('chevron', 'is-up')) + button('next', 'editor.findNext', uiIcon('chevron', 'is-down')) + button('close', 'editor.findClose', uiIcon('close')) +
        '</div><div class="editor-find-row is-replace">' +
        '<input type="text" class="editor-find-input" data-find-field="replace" data-ui-placeholder="editor.replaceWith" data-ui-aria-label="editor.replaceWith" autocomplete="off" spellcheck="false">' +
        '<button type="button" data-find="replace" data-ui="editor.findReplace" data-ui-title="editor.findReplaceTitle" data-ui-aria-label="editor.findReplaceTitle"></button><button type="button" data-find="replace-all" data-ui="editor.replaceAll" data-ui-title="editor.replaceAllTitle" data-ui-aria-label="editor.replaceAllTitle"></button>' +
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
    /** Enter: next (Shift+Enter: previous; in Replace with: replace this one); Ctrl+Alt+Enter: Replace all; Esc: closes.
        Tab (round 302): with the Replace row open, Find goes to Replace with, then Replace and Replace all, then the options; the last one goes back to the slide. */
    onKey(event) {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); this.close(); return; }
      if (event.key === 'Tab' && this.replacing && !event.ctrlKey && !event.altKey && this.tabInBar(event)) { event.preventDefault(); event.stopPropagation(); return; }
      if (event.key !== 'Enter' || !event.target.matches('input')) return;
      event.preventDefault();
      if ((event.ctrlKey || event.metaKey) && event.altKey) { event.stopPropagation(); if (!this.replacing) { this.replacing = true; this.drawOptions(); } else this.replaceAll(); return; }   // (Replace all, as in VS Code; from Find alone it first opens the Replace row)
      if (event.target.dataset.findField === 'replace') this.replaceOne(); else this.step(event.shiftKey ? -1 : 1);
    },
    /** Tab in the bar with the Replace row open: the order a person types in (Find, Replace with, its buttons, then the options and close). True when it moved the keyboard. */
    tabInBar(event) {
      const at = selector => this.element.querySelector(selector);
      const usable = list => list.map(at).filter(control => control && !control.disabled && control.getClientRects().length);
      const order = usable(['[data-find-field="find"]', '[data-find-field="replace"]', '[data-find="replace"]', '[data-find="replace-all"]', '[data-find="case"]', '[data-find="word"]', '[data-find="slide"]', '[data-find="notes"]', '[data-find="prev"]', '[data-find="next"]', '[data-find="close"]']);
      const now = order.indexOf(event.target);
      if (now < 0) return false;
      const next = now + (event.shiftKey ? -1 : 1);
      if (next >= order.length) { editor.focusRegion(0, true); return true; }   // (past the last control: back to the slide)
      if (next < 0) return false;   // (before Find: the toggle, as before)
      order[next].focus();
      return true;
    },
    /** A button of the Find bar: close, previous, next, Replace, Replace all. */
    onButton(what) {
      if (what === 'close') this.close();
      else if (what === 'prev' || what === 'next') this.step(what === 'next' ? 1 : -1);
      else if (what === 'replace') this.replaceOne();
      else if (what === 'replace-all') this.replaceAll();
      else if (what === 'toggle') { this.replacing = !this.replacing; this.drawOptions(); }
      else { if (what === 'case') this.matchCase = !this.matchCase; else if (what === 'word') this.wholeWord = !this.wholeWord; else if (what === 'slide') this.thisSlide = !this.thisSlide; else this.notes = !this.notes; this.drawOptions(); this.search(true); }
    },
    /** The toggles show their state; the Replace row shows or hides. */
    drawOptions() {
      const set = (what, on) => this.element.querySelector('[data-find="' + what + '"]').setAttribute('aria-pressed', String(on));
      set('case', this.matchCase); set('word', this.wholeWord); set('slide', this.thisSlide); set('notes', this.notes);
      this.element.querySelector('[data-find="toggle"]').setAttribute('aria-expanded', String(this.replacing));
      this.element.querySelector('.is-replace').hidden = !this.replacing;
      this.element.querySelector('[data-find-field="replace"]').value = this.replaceText;
    },

    /* ---- Looking ---- */
    /** What to look for as a pattern (null: nothing typed). */
    pattern() {
      if (!this.text) return null;
      const body = this.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), edge = this.wholeWord ? ['(?<![\\p{L}\\p{N}_])', '(?![\\p{L}\\p{N}_])'] : ['', ''];   // (whole word: no letter or digit of any language, é ë ç too, next to it)
      return new RegExp(edge[0] + body + edge[1], 'gu' + (this.matchCase ? '' : 'i'));
    },
    /** Whether a text node of a slide (the file's copy or the canvas's) is looked in. */
    isLookedIn(node, canvasCode) {
      const parent = node.parentElement;
      return !!parent && !parent.closest(this.SKIP) && (this.notes || !parent.closest('.speaker-notes')) && !editorTables.writtenBy(parent)
        && (!canvasCode || this.isShownWords(parent, canvasCode));
    },
    /** Light only a translated text. After typing, the model can have a new translation before the canvas is drawn again. */
    isShownWords(element, code) {
      const part = element && element.closest('[data-tr-orig]');
      if (!part || part.matches('td[data-note]')) return false;
      // Older files may hold a refused translation. A write-back tracks attribute presence even for that fallback.
      if (part.localName === 'xmp' && part.hasAttribute('data-tr-' + code) && !deckLanguages.translationOf(part, code)
          && deckLanguages.readUnit(part) === part.getAttribute('data-tr-orig')) return false;
      return editorCanvas.writtenTranslations?.get(part) ?? !!deckLanguages.translationOf(part, code);
    },
    /** The form's fields show copies of the slide texts. Check the translation on the part each field edits. */
    formTexts(code) {
      return editorForm.cards.flatMap(card => Array.from(card.element.querySelectorAll('.editor-form-input[data-form-key^="t:"]')).filter(field =>
        !code || this.isShownWords(editorForm.atPath(field.dataset.formKey.slice(2), card.scene), code)));
    },
    /** True when two text nodes of `block` do not read on: a line break, a block or a part that is never looked in (a counted number, a drawing) stands between them (round 319). */
    isApart(block, before, after) {
      const follows = (one, other) => !!(one.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING);
      return Array.from(block.querySelectorAll('*')).some(part => (!/^(SPAN|B|I|U|S|EM|STRONG|A|MARK|SUB|SUP|CODE|SMALL|ABBR|WBR|BDI|BDO|CITE|DEL|DFN|INS|KBD|Q|SAMP|VAR)$/.test(part.tagName) || part.matches(this.SKIP)) && follows(before, part) && follows(part, after));
    },
    /** The text blocks under `root`: the looked-in text nodes grouped by their nearest non-inline element, so a phrase may cross a styled word. Each: { nodes, text }. */
    blocksOf(walker, canvasCode) {
      const blocks = new Map();
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (!this.isLookedIn(node, canvasCode)) continue;
        let block = node.parentElement;
        while (block.parentElement && !(canvasCode && block.hasAttribute('data-tr-orig')) && /^(SPAN|B|I|U|S|EM|STRONG|A|MARK|SUB|SUP|CODE|SMALL|ABBR|BDI|BDO|CITE|DEL|DFN|INS|KBD|Q|SAMP|VAR)$/.test(block.tagName)) block = block.parentElement;
        const runs = blocks.get(block), last = runs && runs[runs.length - 1];
        if (!runs) blocks.set(block, [[node]]);
        else if (this.isApart(block, last[last.length - 1], node)) runs.push([node]);
        else last.push(node);
      }
      return Array.from(blocks.values()).flat().map(nodes => ({ nodes, text: nodes.map(node => node.nodeValue).join('') }));
    },
    /** A spot over a block's text nodes: `get` is the joined text; `replace` changes the matches (the first node a match touches gets the new words, the rest of its letters leave the next nodes). */
    blockSpot(scene, nodes, done) {
      const get = () => nodes.map(node => node.nodeValue).join('');
      const replace = (pattern, change) => {
        const found = Array.from(get().matchAll(pattern)), words = found.map(match => change(match[0])), written = new Set();   // (the parts whose words changed)
        for (let at = found.length - 1; at >= 0; at--) {   // (from the end: the places before stay right)
          // only the letters that change are written: a kept start or end keeps its own styling, an unchanged match is left alone
          const old = found[at][0], whole = words[at];
          let head = 0, tail = 0;
          while (head < old.length && head < whole.length && old[head] === whole[head]) head++;
          while (tail < old.length - head && tail < whole.length - head && old[old.length - 1 - tail] === whole[whole.length - 1 - tail]) tail++;
          if (head === old.length && head === whole.length) continue;
          const start = found[at].index + head, end = found[at].index + old.length - tail, word = whole.slice(head, whole.length - tail);
          let position = 0, first = true;
          nodes.forEach(node => {
            const value = node.nodeValue, here = position;
            position += value.length;
            const touches = start === end ? first && start >= here && start <= position : start < position && end > here;   // (only new letters: they go where they start)
            if (!touches) return;
            node.nodeValue = value.slice(0, Math.max(start - here, 0)) + (first ? word : '') + value.slice(Math.min(end - here, value.length));
            written.add(node.parentElement);
            first = false;
          });
        }
        written.forEach(element => editorTools.unmarkSample(element));   // (replaced words are the person's words, no example any more)
        if (done) done(written.size > 0);
      };
      return { scene, get, replace, locked: nodes.some(node => editorLayers.isLocked(node.parentElement)) };
    },
    /** A literal block is a single string in either language, including any apparent HTML tags. */
    literalSpot(scene, element, code) {
      const get = () => code ? deckLanguages.xmpText(deckLanguages.translationOf(element, code) ?? '') : element.textContent;
      const replace = (pattern, change) => {
        const before = get(), words = before.replace(pattern, change);
        if (words === before || !editorLanguages.acceptXmp(words)) return;
        if (code) editorLanguages.store(element, code, escapeHtml(words));
        else element.textContent = words;
        editorTools.unmarkSample(element);
      };
      return { scene, get, replace, literal: true, locked: editorLayers.isLocked(element) };
    },
    /** The texts of one slide in the file: its words, its chapter title, its picture descriptions, its chart callouts. Each: { scene, get, set }. */
    spotsOf(scene) {
      const code = editorLanguages.code();
      if (code) return this.translatedSpotsOf(scene, code);
      const spots = this.blocksOf(editor.model.createTreeWalker(scene, NodeFilter.SHOW_TEXT)).map(block => {
        const element = block.nodes[0].parentElement;
        return element.localName === 'xmp' ? this.literalSpot(scene, element) : this.blockSpot(scene, block.nodes);
      });
      const describes = element => element.getAttribute('role') === 'img';   // a picture's description
      [scene].concat(Array.from(scene.querySelectorAll('[alt], [role="img"][aria-label], td[data-note]'))).forEach(element => ['data-title', 'alt', 'aria-label', 'data-note'].forEach(name => {
        const text = element.getAttribute(name);
        if (!text || (name === 'data-title' && element !== scene) || (name === 'aria-label' && !describes(element))) return;
        spots.push({ scene, locked: editorLayers.isLocked(element), get: () => element.getAttribute(name), replace: (pattern, change) => element.setAttribute(name, element.getAttribute(name).replace(pattern, change)) });
      }));
      return spots;
    },
    /** The same for the language shown on the canvas: the words of each part's translation (data-tr-<code>); a part with none shows its greyed original and is left alone. */
    translatedSpotsOf(scene, code) {
      const texts = [], attributes = [];
      editorLanguages.unitsOf(scene).forEach(({ element, kind }) => {
        const value = deckLanguages.translationOf(element, code);
        if (value === null || (kind === 'notes' && !this.notes)) return;
        if (element.localName === 'xmp') { texts.push(this.literalSpot(scene, element, code)); return; }
        if (kind === 'title' || kind === 'alt' || kind === 'note') { attributes.push({ scene, locked: editorLayers.isLocked(element), get: () => element.getAttribute('data-tr-' + code), replace: (pattern, change) => editorLanguages.store(element, code, element.getAttribute('data-tr-' + code).replace(pattern, change)) }); return; }
        const box = editor.model.createElement('div');   // (the translation as markup: its words are looked in, its tags never)
        box.innerHTML = value;
        this.blocksOf(editor.model.createTreeWalker(box, NodeFilter.SHOW_TEXT)).forEach(block => texts.push(Object.assign(this.blockSpot(scene, block.nodes, changed => { editorLanguages.store(element, code, box.innerHTML); if (changed) editorTools.unmarkSample(element); }), { locked: editorLayers.isLocked(element) })));
      });
      return texts.concat(attributes);   // (texts first, as on the canvas: the lit words line up with the matches)
    },
    /** Looks through all slides; the match nearest to the slide shown (from it on) becomes the current one when `first`. */
    scan(first) {
      const pattern = this.pattern(), order = editor.modelScenes(), shown = editor.selectedIndex();
      this.matches = [];
      if (pattern) order.filter(scene => !this.thisSlide || scene === editor.selected).forEach(scene => this.spotsOf(scene).forEach(spot => {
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
    /** Goes to the next (1) or previous (-1) match, round past the ends. */
    step(by) {
      if (this.foundAgain()) { this.show(); return; }   // (typed on a slide meanwhile: the matches are other nodes now)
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
      const slides = new Set(this.matches.map(match => match.spot.scene)).size;   // (the count says how many slides hold the matches; not on a phone, where it stands inside the field)
      line.textContent = !this.text ? '' : count ? ui(slides > 1 && !this.element.closest('.is-narrow') ? 'editor.findOfSlides' : 'editor.findOf', { number: this.current + 1, count, slides }) : ui('editor.findNone');
      line.classList.toggle('is-none', !!this.text && !count);
      this.element.querySelector('[data-find-field="find"]').classList.toggle('is-none', !!this.text && !count);
      ['prev', 'next', 'replace', 'replace-all'].forEach(what => { this.element.querySelector('[data-find="' + what + '"]').disabled = !count; });
      this.clearLights();
      const form = editorForm.on, pattern = this.pattern(), code = editorLanguages.code();
      if (!pattern || !window.CSS || !CSS.highlights || typeof Highlight !== 'function') return;
      const ranges = [], here = this.matches.filter(match => match.spot.scene === editor.selected), match = this.matches[this.current];
      let own = null;
      (form ? this.formTexts(code) : editorCanvas.scene ? [editorCanvas.scene] : []).forEach(root => {
        this.blocksOf(document.createTreeWalker(root, NodeFilter.SHOW_TEXT), form ? '' : code).forEach(({ nodes, text }) => {
          let nth = 0;
          for (const found of text.matchAll(pattern)) {
            const range = new Range(), end = found.index + found[0].length;
            let position = 0;
            nodes.forEach(node => {   // (a match may start in one text node and end in another)
              const length = node.nodeValue.length;
              if (found.index >= position && found.index < position + length) range.setStart(node, found.index - position);
              if (end > position && end <= position + length) range.setEnd(node, end - position);
              position += length;
            });
            ranges.push(range);
            // the current match: on the canvas the texts come first, in the slide's order; in a field the same words in the same text
            if (match && form && nodes[0].parentElement.closest('.is-current') && text === match.spot.get() && nth === match.index) own = own || range;
            nth++;
          }
        });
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
    /** Typing on the slide is written back, which makes the slide's elements anew: the matches are then looked for again. True when that happened. */
    foundAgain() {
      const before = editor.selected;
      editorCanvas.finishTyping();
      if (editor.selected === before && this.matches.every(match => match.spot.scene.isConnected)) return false;   // (also a slide without a match until now)
      this.scan(false);
      return true;
    },
    /** The match's words in the file become the replacement: one undo step. */
    replaceOne() {
      if (this.foundAgain()) { this.show(); return; }   // (the words were typed over meanwhile: the first press shows what is found now)
      const match = this.matches[this.current];
      if (!match) return;
      if (!this.shown) { this.show(); return; }   // (a match not seen yet: the first press shows it; the next one replaces it)
      if (match.spot.locked) { showToast(ui('editor.lockedNote')); return; }
      const pattern = this.pattern(), keep = this.current;
      if (match.spot.literal) {
        let at = 0;
        if (!editorLanguages.acceptXmp(match.spot.get().replace(pattern, found => at++ === match.index ? this.replaceText : found))) return;
      }
      let seen = -1;
      editor.nextLabel = ui('editor.findHistory');
      try {
        editor.edit(() => { match.spot.replace(pattern, found => (++seen === match.index ? this.replaceText : found)); this.readTitles(match.spot.scene); editor.changedNodes.add(match.spot.scene); });
      } finally { editor.nextLabel = null; }
      this.scan(false);
      if (this.matches.length) this.current = (keep + (this.replaceText.match(pattern) || []).length) % this.matches.length;   // (past the new words: "title" -> "titles" does not stay on the same place)
      this.show();
    },
    /** The words of every translated part on `scenes`: a Map of element -> its original as written now. */
    translatedOriginals(scenes) {
      const map = new Map();
      scenes.forEach(scene => [scene].concat(Array.from(scene.querySelectorAll('[data-trans-state]'))).filter(element => element.hasAttribute('data-trans-state')).forEach(element => map.set(element, deckLanguages.readUnit(element))));
      return map;
    },
    /** A title made of separate letters ("IDEA") is read out by its aria-label: it follows the letters, as in cleanCopy. */
    readTitles(scene) {
      scene.querySelectorAll('h1[aria-label], h2[aria-label]').forEach(title => {
        if (!title.hasAttribute('data-edit-attr') && title.textContent.trim()) title.setAttribute('aria-label', title.textContent.replace(/\s+/g, ' ').trim());
      });
    },
    /** Every match on every slide: one undo step. */
    replaceAll() {
      editorCanvas.finishTyping();
      this.scan(false);   // (always: words typed on a slide that had no match count too)
      if (!this.matches.length) { this.paint(); return; }
      const open = this.matches.filter(match => !match.spot.locked), locked = this.matches.length - open.length;
      if (!open.length) { showToast(ui('editor.lockedNote')); return; }
      const pattern = this.pattern(), scenes = new Set(open.map(match => match.spot.scene)), found = { count: open.length, slides: scenes.size };
      const spots = new Set(open.map(match => match.spot));
      for (const spot of spots) if (spot.literal && !editorLanguages.acceptXmp(spot.get().replace(pattern, () => this.replaceText))) return;
      editor.nextLabel = ui('editor.findHistory');
      const only = editor.modelScenes().indexOf([...scenes][0]) + 1;
      editor.nextWhere = found.slides > 1 ? ui('editor.historySlides', { count: found.slides }) : only ? ui('editor.historySlide', { number: only }) : undefined;   // (Undo says "Replace text (4 slides)", or the slide that changed, never the one that is selected)
      const before = this.translatedOriginals(scenes);
      try {
        editor.edit(() => {
          spots.forEach(spot => spot.replace(pattern, () => this.replaceText));
          scenes.forEach(scene => {
            this.readTitles(scene);
            editor.changedNodes.add(scene);
          });
        });
      } finally { editor.nextLabel = null; editor.nextWhere = undefined; }
      let stale = 0;
      before.forEach((words, element) => { if (deckLanguages.readUnit(element) !== words) stale += Object.keys(translationMarks.of(element)).length; });   // (the translations of the words that changed: they stay as they were and are marked as changed)
      showToast(ui('editor.replacedCount' + (found.slides === 1 ? 'One' : ''), found) + (stale > 0 ? ' ' + ui('editor.replacedStale', { count: stale }) : '') + (locked ? ' ' + ui('editor.replacedLocked', { count: locked }) : ''));
      this.search(true);
      this.element.querySelector('[data-find-field="find"]').focus();   // (the Replace all button is off now: the keyboard stays in the bar)
    },
  };
