//@ Section 19: editorTools methods for Check my slides, part 4: canvas twins, Go and Fix, example and empty texts.
//@ inside: const editorTools = { ... } (from 19-tools-check-result)
//@ uses: editor, deck, countText, ui, editorCanvas, mediaInventory, mediaShrink, editorCommands, editorCaptions, showToast, editorLayers, followQrLink, qrShortLink, editorLanguages, onlyLittleWords (from 17-editor-core-editor, 02-state, 17-editor-core, 04-texts, 18-editor-canvas-fx, 17-editor-links-media, 17-editor-shrink, 20c-commands-menus, 17-editor-captions, 03c-interface, 20-editor-extras, 07-qr-code, 17-editor-languages)
//@ where: editor-only
    canvasTwinsOf(scene, elements) {
      elements.forEach((element, number) => element.setAttribute('data-check-target', String(number)));
      try {
        editor.select(scene);
      } finally {
        elements.forEach(element => element.removeAttribute('data-check-target'));
      }
      const twins = elements.map((element, number) => (editorCanvas.scene && editorCanvas.scene.querySelector('[data-check-target="' + number + '"]')) || null);
      document.querySelectorAll('[data-check-target]').forEach(copy => copy.removeAttribute('data-check-target'));   // (the slide list's small copies have it too)
      return twins;
    },
    /** Go: that slide, the row's first element selected. */
    checkGo(index) {
      const group = this.checkTargets && this.checkTargets[index];
      if (group && group.kind === 'translation') editorLanguages.openWindow(false, group.items[0][6]);   // (texts not translated: the Translations window, on the first unfinished language)
      else if (group) this.goToFinding(group.items[0][0], group.items[0][1]);
    },
    /** A finding's slide shown and its element (a model element, or null) selected on the canvas. */
    goToFinding(scene, element) {
      if (!scene || !scene.isConnected || (element && !element.isConnected)) { editor.renderPanel(); return; }
      const [target] = this.canvasTwinsOf(scene, element ? [element] : []);
      if (target) editorCanvas.selectElement(target);
    },
    /** Fix (Check my slides): goes to the row, then repairs all its findings as its button says, as ONE undo step; back
        to the list, checked again. */
    checkFix(index, fix) {
      const group = this.checkTargets && this.checkTargets[index];
      if (!group || !group.scene || !group.scene.isConnected) { editor.renderPanel(); return; }
      const entry = this.groupFixes(group).find(([name]) => name === fix);
      const items = entry ? entry[1].filter(item => item[1] && item[1].isConnected) : [];
      if (!items.length) { editor.renderPanel(); return; }
      if (fix === 'big') { mediaInventory.open(); mediaShrink.open(); return; }   // (the tool shows every big picture)
      if (fix === 'advance') { this.fixAdvance(group.scene); return; }   // (the slide's own wait: no element to select)
      if (fix === 'rename') { this.renameDuplicate(group.scene); this.backToCheck(index); return; }   // (the slide's own name: no element to select)
      if (fix === 'centre') { this.centreInRoom(group.scene); this.backToCheck(index); return; }   // (the slide's column: no element to select)
      if (fix === 'alt' || fix === 'split' || fix === 'video' || fix === 'picture' || items.length === 1) {   // one finding (or Describe it: the first)
        this.goToFinding(group.scene, items[0][1]);
        if (!editorCanvas.selected) return;
        if (fix === 'alt') { editorCommands.revealSetting('element', { attribute: 'data-element-field', value: 'alt', nth: 0 }); return; }   // (the words are yours to write)
        if (fix === 'video') { editorCanvas.runAction('replace-video'); return; }
        if (fix === 'picture') { editorCanvas.runAction('replace-image'); return; }   // (the file is yours to choose)
        if (fix === 'delete') { editorCanvas.runAction('delete'); this.backToCheck(index); return; }   // (the broken picture goes, one undo step)
        if (fix === 'captions') { editorCaptions.choose(editorCaptions.mediaOf(editorCanvas.selected)); return; }   // (the file is yours to choose)
        if (fix === 'shrink') this.shrinkToFit();
        else if (fix === 'split') this.splitSlide();
        else if (fix === 'colour') this.fixContrast();
        else if (fix === 'remove') { const done = this.removeSampleTexts([editorCanvas.selected], ui('editor.checkFixRemove')); if (done) showToast(this.sampleFixMessage(done)); }
        else if (fix === 'drop') { const done = this.dropEmptyTexts([editorCanvas.selected], ui('editor.checkFixRemove')); if (done) showToast(this.emptyFixMessage(done)); }
      } else {
        const targets = this.canvasTwinsOf(group.scene, items.map(item => item[1])).filter(Boolean);
        if (!targets.length) { editor.renderPanel(); return; }
        let message = '';
        editor.asOneStep(ui(this.CHECK_FIXES_ALL[fix], { count: targets.length }), () => {
          if (fix === 'remove') {
            const done = this.removeSampleTexts(targets);
            if (done) message = this.sampleFixMessage(done);
            return;
          }
          if (fix === 'drop') {
            const done = this.dropEmptyTexts(targets);
            if (done) message = this.emptyFixMessage(done);
            return;
          }
          if (fix === 'delete') {
            const held = target => editorLayers.isLocked(target) || !!target.querySelector('[data-editor-locked]');
            const free = targets.filter(target => !held(target)), locked = targets.filter(held);
            free.map(target => editorCanvas.pathOf(target)).reverse().forEach(path => { const target = editorCanvas.elementAtPath(path); if (target) { editorCanvas.selectElement(target); editorCanvas.runAction('delete'); } });   // (last first: the paths of the others stay right, and a redraw after one delete cannot leave a stale element)
            if (locked.length) editorLayers.refusesRemoval(locked);   // (the locked message, and no "deleted" after it)
            else message = ui('editor.checkDeletedAll', { count: targets.length });
            return;
          }
          let left = 0;   // (texts the fix could not repair: said honestly, as the single Fix does)
          targets.forEach(target => {   // (each fix changes the canvas in place, so the other targets stay where they are)
            editorCanvas.selected = target;
            const result = fix === 'shrink' ? this.shrinkToFit(true) : this.fixContrast(true);
            if (result !== 'done' && result !== 'fits' && result !== true) left++;
          });
          // (the words for what is left: one text alone, 1 of several, or several)
          const [alone, oneLeft, manyLeft] = fix === 'shrink' ? ['editor.checkShrinkLeftSingle', 'editor.checkShrinkLeftOne', 'editor.checkShrinkLeft']
            : ['editor.checkColourLeftSingle', 'editor.checkColourLeftOne', 'editor.checkColourLeft'];
          message = !left ? ui('editor.checkFixedAll', { count: targets.length })
            : targets.length === 1 ? ui(alone) : countText(left, oneLeft, manyLeft, { count: targets.length, left });
        });
        editorCanvas.selectElement(null);
        if (message) showToast(message);
      }
      this.backToCheck(index);
    },
    /** Check my slides' Rename (round 275): a slide that shares its name with an earlier one gets the name with -2 (-3 ...) after it, as one undo step. */
    renameDuplicate(scene) {
      const taken = new Set(editor.modelScenes().map(each => each.getAttribute('data-name'))), base = scene.getAttribute('data-name');
      let number = 2;
      while (taken.has(base + '-' + number)) number++;
      editor.settingsEdit(ui('editor.checkFixRename'), () => { editor.changedNodes.add(scene); scene.setAttribute('data-name', base + '-' + number); });
      showToast(ui('editor.checkRenamed', { name: base + '-' + number }));
    },
    /** Check my slides' Centre in the free room (round 256): the slide's column gets the saved class centre-room (css 4: what follows the heading
        stands at the optical centre of the free room, at most 120 px lower). One undo step. */
    centreInRoom(scene) {
      const column = scene.querySelector(':scope > .content');
      if (!column) return;
      editor.settingsEdit(ui('editor.checkFixCentre'), () => { editor.changedNodes.add(scene); column.classList.add('centre-room'); });
      showToast(ui('editor.checkCentred'));
    },
    /** The list drawn again after a Fix (the panel keeps its scroll: js 17 deckScroll); the keyboard goes to the next row's first button, else to the summary. */
    backToCheck(index) {
      editor.panelTab = 'deck';
      editor.renderPanel();
      const rows = editor.element.querySelectorAll('.editor-check-item'), row = rows[Math.min(index, rows.length - 1)];
      ((row && (row.querySelector('[data-action="check-fix"]') || row.querySelector('button'))) || editor.element.querySelector('.editor-check-summary')).focus();   // (a talk version or narration row has no button)
    },
    /** Example texts away (Check my slides' Remove): a whole part of the layout (a heading, a line, a free text box) is
        removed; a text inside a structure (a card, a list, a table) is only emptied, so the layout keeps its shape and
        the empty text stays on the canvas, ready to type in. Its translations go with it; a text whose example words are
        only in a translation loses them there; the link written beside a QR code that has its address shows that address.
        One change; { removed, emptied }, or null when refused. */
    removeSampleTexts(targets, label) {
      // (examples left only in a translation: the text itself is the person's own, also a heading of little words such as "See all")
      const translated = targets.filter(target => !this.isSampleElement(target) || this.isSampleInShownTranslationOnly(target));
      const linked = targets.filter(target => !translated.includes(target) && this.qrCodeOfLink(target));
      targets = Array.from(new Set(targets.filter(target => !translated.includes(target) && !linked.includes(target)).map(target => this.soleLineOf(target) || this.exampleHeadingOf(target) || target)));
      const emptied = targets.filter(target => this.sampleKeepsPlace(target)), removed = targets.filter(target => !emptied.includes(target));
      if (editorLayers.refusesRemoval(removed) || (emptied.length + translated.length + linked.length && editorLayers.refuses(emptied.concat(translated, linked)))) return null;
      if (label) editor.nextLabel = label;
      try {
        editorCanvas.change(() => {
          translated.forEach(target => this.dropSampleTranslations(target));
          linked.forEach(target => { const code = this.qrCodeOfLink(target), address = code.getAttribute('data-qr'); followQrLink(code, '', address); this.dropSampleTranslations(target.parentElement, qrShortLink(address)); });
          emptied.forEach(target => { target.textContent = ''; target.setAttribute('data-empty-text', ''); this.clearTranslations(target); });   // (the mark keeps it editable after a save; typing in it takes the mark away)
          removed.forEach(target => { if (this.isPhraseInLine(target)) { this.tidyLineAround(target); this.dropSampleTranslations(target.parentElement); } target.remove(); });
        }, { rerender: true });
      } finally { if (label) editor.nextLabel = null; }
      return { removed: removed.length + translated.length + linked.length, emptied: emptied.length };
    },
    /** The QR code a written link (.qr-link) belongs to, when that code holds a real address; else null. */
    qrCodeOfLink(element) {
      const group = element.matches('.qr-link') && element.closest('.thanks-qr, .qr-block'), code = group && group.querySelector('[data-qr]');
      return code && this.qrIsLink(code.getAttribute('data-qr').trim()) ? code : null;
    },
    /** The translation attributes of an element (data-tr-<code>, and the canvas's data-tr-orig). */
    translationAttributesOf(element) { return Array.from(element.attributes).filter(attribute => attribute.name.startsWith('data-tr-') && attribute.name !== 'data-tr-marked'); },
    /** An emptied text's translations go too (on a canvas showing a translation, its original becomes empty as well). */
    clearTranslations(element) {
      this.translationAttributesOf(element).forEach(attribute => { if (attribute.name === 'data-tr-orig') attribute.value = ''; else element.removeAttribute(attribute.name); });
    },
    /** The example parts (data-sample) out of an element's translations (a QR code's written link becomes `link`); a translation left without words goes.
        On a canvas that shows a translation (data-tr-orig) they go from the shown words too, else cleanCopy writes them back. */
    dropSampleTranslations(element, link) {
      const strip = html => {
        const box = document.createElement('template');
        box.innerHTML = html;
        box.content.querySelectorAll('[data-sample]').forEach(part => { if (link && part.matches('.qr-link')) { part.textContent = link; part.removeAttribute('data-sample'); } else part.remove(); });
        return box.innerHTML.replace(/[\s\u00a0]{2,}/g, ' ').trim();
      };
      this.translationAttributesOf(element).forEach(attribute => {
        if (!attribute.value.includes('data-sample')) return;
        const html = strip(attribute.value);
        if (html || attribute.name === 'data-tr-orig') attribute.value = html; else element.removeAttribute(attribute.name);
      });
      if (element.hasAttribute('data-tr-orig') && element.querySelector('[data-sample]')) element.innerHTML = strip(element.innerHTML);
    },
    /** True on a canvas showing a translation that has example words while the text behind it (data-tr-orig) is the person's own. */
    isSampleInShownTranslationOnly(element) {
      const original = element.getAttribute('data-tr-orig');
      if (original === null || original.includes('data-sample') || element.closest('[data-sample]') || !element.querySelector('[data-sample]')) return false;
      const box = document.createElement('template');
      box.innerHTML = original;
      return !this.isSampleText(box.content.textContent, true);
    },
    /** The example words still in an element's translations (their data-sample parts), or '': Check my slides looks in every language. */
    sampleInTranslation(element) {
      for (const attribute of this.translationAttributesOf(element)) {
        if (!attribute.value.includes('data-sample')) continue;
        const box = document.createElement('template');
        box.innerHTML = attribute.value;
        const words = Array.from(box.content.querySelectorAll('[data-sample]')).map(part => part.textContent.trim()).join(' ').trim();
        if (words) return words;
      }
      return '';
    },
    /** The heading an example phrase finishes ("Voici <l'équipe>", "Scannez pour les <diapos>"): when the rest of it is only
        little words, the heading is one example and goes as a whole (the phrase alone would leave "Voici"); else null. */
    exampleHeadingOf(element) {
      const line = element.parentElement;
      if (!this.isPhraseInLine(element) || !line.matches('h1, h2, h3')) return null;
      return this.onlyLittleWords(line.textContent.replace(element.textContent, '')) ? line : null;
    },
    /** True when `text` has only little words of the language shown (articles, prepositions, conjunctions, a lead-in like "Here is"). */
    onlyLittleWords(text) { return onlyLittleWords(text, editorLanguages.code() || editorLanguages.originalCode()); },
    /** True for an example text that keeps its place when it goes: a table cell, the slide's heading or quote, or a text
        inside a part of the layout (a card's title, a list's point); not an optional line (an eyebrow, a note) or a
        freely placed box. */
    sampleKeepsPlace(element) {
      if (element.matches('td, th, h1, h2, blockquote')) return true;
      if (this.isPhraseInLine(element)) return false;   // (a highlighted phrase among other words: it goes, the line keeps the rest)
      if (editorCanvas.isFree(element)) return false;
      const block = this.fitBlockOf(element);
      return !!block && block !== element;
    },
    /** True for a phrase inside a line that has other words (the highlighted part of a heading, a bold word in a quote). */
    isPhraseInLine(element) {
      const line = element.parentElement;
      if (!line || !element.matches('span, b, strong, i, em, mark, u') || !line.matches('h1, h2, h3, h4, h5, h6, blockquote, p')) return false;
      return Array.from(line.childNodes).some(node => node !== element && (node.nodeType === Node.TEXT_NODE || node.nodeType === Node.ELEMENT_NODE) && node.textContent.trim());
    },
    /** The line (heading, quote, paragraph) when a phrase is all it holds: that line is what Remove empties, not the phrase. */
    soleLineOf(element) {
      const line = element.parentElement;
      return line && element.matches('span, b, strong, i, em, mark, u') && line.matches('h1, h2, h3, h4, h5, h6, blockquote, p') && !this.isPhraseInLine(element) ? line : null;
    },
    /** Before a phrase goes out of its line: the space it leaves behind goes too (at the end of the line, or at its start). */
    tidyLineAround(phrase) {
      const before = phrase.previousSibling, after = phrase.nextSibling;
      const textAfter = after && after.textContent.trim();
      if (before && before.nodeType === Node.TEXT_NODE && !textAfter) before.nodeValue = before.nodeValue.replace(/[\s\u00a0]+$/, '');
      else if (after && after.nodeType === Node.TEXT_NODE && !before) after.nodeValue = after.nodeValue.replace(/^[\s\u00a0]+/, '');
    },
    /** The texts of a slide that Check my slides emptied (data-empty-text) and nobody typed in since: they show as nothing. */
    emptyTextsOf(scene) {
      return Array.from(scene.querySelectorAll('[data-empty-text]')).filter(element => !element.textContent.trim() && !element.closest('.speaker-notes'));
    },
    /** The card or list point an emptied text sits in: the nearest element (inside the slide's block) among two or more
        siblings like it (the same tag and first class: cards, points, steps, agenda items); null when there is none. */
    emptyItemOf(element) {
      const block = this.fitBlockOf(element);
      if (!block) return null;
      for (let node = element; node; node = node.parentElement) {
        const parent = node.parentElement;
        if (!parent || node === block.parentElement) return null;
        const alike = parent && Array.from(parent.children).filter(child => child.tagName === node.tagName && child.classList[0] === node.classList[0]);
        if (!node.matches('td, th, tr, thead, tbody') && alike.length >= 2) return node;
        if (node === block) return null;
      }
      return null;
    },
    /** What Remove takes away for an empty text: its card or point when that holds no words at all, a table row with no
        words (never the last one), the text itself when it is an optional part (an eyebrow, a note, a phrase among words);
        null when it holds a place (a heading, a cell next to other words, a card with other words). */
    emptyGoneOf(target) {
      const item = this.emptyItemOf(target);
      if (item && !item.textContent.trim() && !item.querySelector('img, video, audio, canvas, .qr-code')) return item;
      const row = target.closest('tbody > tr');
      if (row) return row.parentElement.children.length >= 2 && !row.textContent.trim() ? row : null;
      return this.sampleKeepsPlace(target) ? null : target;
    },
    /** Remove for empty texts (Check my slides): a card or list point whose texts are all empty goes as a whole (a block
        left with nothing in it goes too); an empty optional line (an eyebrow, a note) goes; an empty text that holds a
        place (a heading, a table cell, a card that still has other words) stays. One change; { removed, left }, or null
        when refused. */
    dropEmptyTexts(targets, label) {
      const gone = new Set();
      let left = 0;
      targets.forEach(target => {
        const away = this.emptyGoneOf(target);
        if (away) gone.add(away); else left++;
      });
      new Set(Array.from(gone).filter(element => element.matches('tbody > tr')).map(row => row.parentElement)).forEach(body => {   // (all rows empty: the first one stays)
        if (Array.from(body.children).every(row => gone.has(row))) { const first = body.children[0]; gone.delete(first); left += targets.filter(target => first.contains(target)).length; }
      });
      const removed = Array.from(gone).filter(element => !Array.from(gone).some(other => other !== element && other.contains(element)));
      if (!removed.length) return { removed: 0, texts: 0, left };
      if (editorLayers.refusesRemoval(removed)) return null;
      const texts = targets.length - left;
      if (label) editor.nextLabel = label;
      try {
        editorCanvas.change(() => {
          const parents = new Set(removed.map(element => element.parentElement));
          removed.forEach(element => element.remove());
          // (a list or row of cards with nothing left, also when only its drawn frame is left)
          parents.forEach(parent => { if (parent && !parent.textContent.trim() && Array.from(parent.children).every(child => child.matches('svg.context-frame')) && !parent.matches('.content, section.scene')) parent.remove(); });
        }, { rerender: true });
      } finally { if (label) editor.nextLabel = null; }
      return { removed: removed.length, texts, left };
    },
    /** What Remove did with empty texts, in words. */
    emptyFixMessage(done) {
      if (!done.removed) return countText(done.left, 'editor.checkEmptyKeptOne', 'editor.checkEmptyKept');
      return done.left ? countText(done.left, 'editor.checkEmptySomeOne', 'editor.checkEmptySome', { count: done.texts, left: done.left }) : ui('editor.checkEmptyRemoved', { count: done.texts });
    },
    /** What Remove did, in words. */
    sampleFixMessage(done) {
      if (done.removed && done.emptied) return countText(done.emptied, 'editor.checkSampleBothOne', 'editor.checkSampleBoth', { removed: done.removed, emptied: done.emptied });
      return done.emptied ? countText(done.emptied, 'editor.checkSampleEmptiedOne', 'editor.checkSampleEmptied') : ui('editor.checkSampleRemoved', { count: done.removed });
    },
