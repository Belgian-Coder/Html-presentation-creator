//@ Section 18: editorCanvas methods for the clean copy, writing the canvas back into the model, change, appear and leaving, and typing input; third part of 18-editor-canvas; continues in 18-editor-canvas-4.
//@ inside: const editorCanvas = { ... } (from 18-editor-canvas-2)
//@ uses: editor, editorLanguages, runSafely, motion, countUpText, cueAccess, unsplitText, effects, listColumns, fitHeroTitle, WORD_HEADS, typographyWhileTyping, editorFxDrawings, editorTools, editorCode, editorLayoutChip (from 17-editor-core-editor, 17-editor-languages, 03-helpers, 05-sync, 05c-count-ups, 06-behaviours, 07-components-motion, 07-effects-registry, 07-cover-title, 17-editor-typography, 18-editor-canvas-fx, 19-tools-animations-2, 20e-editor-code-tab, 20e-editor-layout-chip)
//@ where: editor-only
    /* ---- Writing the canvas back into the model ---- */
    /** Takes off `copy` what only the canvas or a running effect added (marks, drawings, split words). */
    stripRuntime(copy) {
      copy.querySelectorAll('[data-editor-empty]').forEach(element => element.removeAttribute('data-editor-empty'));   // (canvas-only: "Type here")
      copy.querySelectorAll('.is-sample-text, [data-editor-sample]').forEach(element => { element.classList.remove('is-sample-text'); element.removeAttribute('data-editor-sample'); if (!element.getAttribute('class')) element.removeAttribute('class'); });   // (canvas-only marks)
      copy.classList.remove('is-visible');   // play-through classes (section 19), in case they are still there
      copy.querySelectorAll('.is-editor-selected, .is-editor-dragged, .is-revealed, .is-previewing, .is-dimmed, .is-focus-now, .is-notes-step-hint').forEach(element => element.classList.remove('is-editor-selected', 'is-editor-dragged', 'is-revealed', 'is-previewing', 'is-dimmed', 'is-focus-now', 'is-notes-step-hint'));   // also a running ▶ Preview, Dim the rest
      copy.classList.remove('has-focus', 'is-step-zoomed');
      copy.querySelectorAll('.chart-drawing').forEach(drawing => drawing.remove());
      copy.querySelectorAll('[data-story-at]').forEach(figure => figure.removeAttribute('data-story-at'));   // (the state of a story chart on show: run-time only)
      copy.querySelectorAll('[data-fx-runtime]').forEach(part => part.remove());   // effects: what their script added (section 7)
      copy.querySelectorAll('.fx-live, [data-fx-adjustable], [data-fx-scope]').forEach(element => { element.classList.remove('fx-live'); element.removeAttribute('data-fx-adjustable'); element.removeAttribute('data-fx-scope'); });
      effects.forEach(effect => (effect.canvasFlags || []).forEach(flag => copy.querySelectorAll('.' + flag).forEach(element => element.classList.remove(flag))));   // (the layout classes of canvasDrawing effects: run-time only)
      copy.querySelectorAll('.is-wordy').forEach(row => { row.classList.remove('is-wordy'); if (!row.getAttribute('class')) row.removeAttribute('class'); });   // (long text in a row of cards, figures or steps: markWordyRows, run-time only)
      copy.querySelectorAll('.list-cols-2, .list-cols-3').forEach(list => list.classList.remove('list-cols-2', 'list-cols-3'));   // (a long list's columns: listColumns, run-time only)
      // a count-up as its end number: not one that is counting or rolling (odometer strips) while the canvas plays or is paused
      copy.querySelectorAll('.count-up').forEach(number => { const end = parseFloat(number.dataset.to); if (Number.isFinite(end)) number.textContent = countUpText(number, end); });
      copy.querySelectorAll('[data-split]').forEach(element => unsplitText(element));   // text by word: the plain text (section 7)
      copy.querySelectorAll('[data-draw] [style*="--draw-length"]').forEach(part => { part.style.removeProperty('--draw-length'); if (part.getAttribute('style') === '') part.removeAttribute('style'); });   // (a shape that draws itself: its measured line lengths are run-time only, section 7)
    },
    /** The clean copy. On write-back, remember which canvas texts have a translation in the model until the next redraw. */
    cleanCopy(written) {
      const copy = this.scene.cloneNode(true);
      const units = written && copy.querySelectorAll('[data-tr-orig]');   // (pair with the canvas before cleaning can remove or unwrap elements)
      copy.classList.remove('is-active');
      copy.removeAttribute('inert');
      cueAccess.strip(copy);   // (click items out of the accessibility tree while presenting: not part of the slide)
      copy.querySelectorAll('[data-editor-wrap]').forEach(wrap => wrap.replaceWith(...wrap.childNodes));   // canvas-only spans
      copy.querySelectorAll(':scope > .slide-footer').forEach(footer => footer.remove());   // the footer is written when the page opens
      // an emptied text keeps a mark in the file (data-empty-text), so it stays editable after an undo, a save or a reload; typed in: the mark goes
      copy.querySelectorAll('[contenteditable="true"]:not([data-editor-wrap]), [data-empty-text]').forEach(element => { if (element.textContent.trim()) element.removeAttribute('data-empty-text'); else element.setAttribute('data-empty-text', ''); });
      copy.querySelectorAll('[contenteditable]').forEach(element => { element.removeAttribute('contenteditable'); element.removeAttribute('spellcheck'); });
      this.stripRuntime(copy);
      copy.querySelectorAll('br').forEach(lineBreak => { if (!lineBreak.parentElement.textContent.trim()) lineBreak.remove(); });   // left by an emptied text
      copy.querySelectorAll(':is(h1, h2, h3, h4, h5, h6) :is(span, b, strong, em, mark):is(:not([class]), .highlight):empty').forEach(word => word.remove());   // a word of a heading typed over (its highlight box would stay)
      copy.querySelectorAll('.qr-code').forEach(element => { element.innerHTML = ''; });
      copy.querySelectorAll(':scope > style[data-element-css]').forEach(block => { if (!copy.querySelector('[data-css="' + CSS.escape(block.getAttribute('data-element-css')) + '"]')) block.remove(); });   // its element is gone (section 20e)
      copy.querySelectorAll('[data-asset]').forEach(element => element.removeAttribute('src'));
      copy.querySelectorAll(':scope > .content').forEach(column => this.markFreeHolder(column));   // (a saved class: the column that holds a freely placed part keeps its list close under the heading, css 4)
      copy.querySelectorAll('[data-asset-poster]').forEach(element => element.removeAttribute('poster'));
      [copy].concat(Array.from(copy.querySelectorAll('[data-asset-background]'))).forEach(element => {
        element.style.removeProperty('--asset-background');   // put in by resolveAssets; the file names the asset
        if (element.getAttribute('style') === '') element.removeAttribute('style');
      });
      copy.querySelectorAll('.hero h1, .fx-fill-word, ' + WORD_HEADS).forEach(title => {   // a cover title's (or giant word's, or box heading's) fitted size: worked out where it shows (fitHeroTitle)
        title.style.removeProperty('--title-fit');
        title.style.removeProperty('--title-wrap');
        title.style.removeProperty('--word-fit');
        if (title.getAttribute('style') === '') title.removeAttribute('style');
      });
      copy.querySelectorAll('[class=""]').forEach(element => element.removeAttribute('class'));
      // Chrome types a non-breaking space at the end of a word; a normal space reads better in the file (French typography's before : and inside « » stays, and the one that holds a number together: 10 000, 5 %)
      const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) if (walker.currentNode.nodeValue.includes('\u00a0')) walker.currentNode.nodeValue = walker.currentNode.nodeValue.replace(/(?<!«)\u00a0(?![:;?!»])/g, (space, at, text) => (/\d/.test(text[at - 1] || '') && /[\p{L}\d%‰€$£¥°]/u.test(text[at + 1] || '') ? space : ' '));
      // a title read out as one word ("IDEA", "Thank you") follows its edited letters
      copy.querySelectorAll('.drop-in-words').forEach(title => this.wordsAsSpans(title));
      editorLanguages.restoreFromCanvas(copy);   // another language shown: what was typed is its translation, the words as written come back
      if (written) {
        const attribute = 'data-tr-' + editorLanguages.code();
        this.scene.querySelectorAll('[data-tr-orig]').forEach((part, index) => {
          const unit = units[index];
          written.set(part, copy.contains(unit) && !!unit.getAttribute(attribute));
        });
      }
      copy.querySelectorAll('h1[aria-label], h2[aria-label]').forEach(title => {   // (after that: the name is never a translation's)
        if (!title.hasAttribute('data-edit-attr') && title.textContent.trim()) title.setAttribute('aria-label', title.textContent.replace(/\s+/g, ' ').trim());
      });
      return copy;
    },
    /** A title whose words drop in one by one (.drop-in-words): words typed in as plain text get a span each again, every word its --order. */
    wordsAsSpans(title) {
      const loose = Array.from(title.childNodes).filter(node => node.nodeType === Node.TEXT_NODE && node.nodeValue.trim());
      if (!loose.length) return;   // (as it was: the file's own spans stay byte for byte)
      loose.forEach(node => {
        const parts = node.nodeValue.split(/(\s+)/).filter(Boolean).map(part => /^\s+$/.test(part) ? document.createTextNode(part) : Object.assign(document.createElement('span'), { textContent: part }));
        node.replaceWith(...parts);
      });
      Array.from(title.children).filter(child => child.tagName === 'SPAN').forEach((word, order) => word.style.setProperty('--order', order));
    },
    /** Writes what was typed on the canvas back into the model's slide. */
    writeBack() {
      clearTimeout(this.writeTimer);
      if (this.typingHero) { const hero = this.typingHero; this.typingHero = null; if (hero.isConnected) fitHeroTitle(hero); }   // (the full fit of a cover title, also when a click saves before the pause)
      if (!this.scene || !editor.selected) return;
      if (editorCode.running) { editorTools.stopPlaying(); return; }   // the canvas holds what scripts made (▶ in the Code tab): never written
      runSafely('connectors', () => editorTools.updateConnectors(this.scene));   // connected arrows follow their elements (section 19)
      const written = editorLanguages.code() ? new WeakMap() : null;
      const fresh = editor.model.importNode(this.cleanCopy(written), true);
      this.writtenTranslations = written;
      const was = editor.selected;
      was.replaceWith(fresh);
      editor.selected = fresh;
      editor.changed(fresh);
      runSafely('effect drawings', () => editorFxDrawings.show(this.scene, fresh));   // a typed value: the dial or ring follows it
      runSafely('list columns', () => listColumns(this.scene));   // (a line more or less: a long list takes its columns as when presenting)
    },
    /** A change made on the canvas: undo step, change, write back, redraw. */
    change(changeFunction, options) {
      this.finishTyping();
      editorLayoutChip.hide();   // (the layout tip goes with the first change)
      if (!(options && options.join)) editor.record();   // (join: part of the last undo step)
      this.duplicateFrom = null;
      changeFunction();
      if (this.scene && !(options && options.keepClicks)) editorTools.closeClickGaps(this.scene);   // (a click that lost its last item goes; the later ones move up)
      this.writeBack();
      this.selectedPath = this.selected && this.scene && this.scene.contains(this.selected) ? this.pathOf(this.selected) : null;   // (an element no longer on the slide: none)
      // a duplicate remembers where its original was (smart duplicate); any other change on another element forgets it
      if (this.duplicateFrom) this.lastDuplicate = Object.assign({ slide: editor.selected && editor.selected.getAttribute('data-name'), path: String(this.selectedPath) }, this.duplicateFrom);
      else if (!this.lastDuplicate || this.lastDuplicate.path !== String(this.selectedPath)) this.lastDuplicate = null;
      if (options && options.rerender) editor.renderAll();
      else { this.drawSelection(); editor.redrawSoon(['list', 'panel']); }
      if (options && options.appear) this.appear(editorTools.group.length > 1 ? editorTools.group : [this.selected]);
    },
    /** A new element (Duplicate) pops in instead of jumping into place. */
    appear(elements) {
      if (!motion.reduced) elements.forEach(element => element && element.animate([{ opacity: 0, scale: .9 }, { opacity: 1, scale: 1 }], { duration: 260, easing: 'cubic-bezier(.3,1.5,.5,1)' }));
    },
    /** Delete: call before the change; the function it gives back, after the redraw, shows each element leaving as a faded copy of itself
        (made in the parent it had, so the slide's styles reach it; a copy only on the canvas: cleanCopy drops data-fx-runtime). */
    leaving(elements) {
      if (motion.reduced) return () => {};
      const ghosts = elements.map(element => {
        const ghost = element.cloneNode(true);
        if (!this.isFree(element)) Object.assign(ghost.style, { position: 'absolute', margin: '0', left: element.offsetLeft + 'px', top: element.offsetTop + 'px', width: element.offsetWidth + 'px', height: element.offsetHeight + 'px' });
        ghost.classList.remove('is-editor-selected');
        ghost.setAttribute('data-fx-runtime', '');
        ghost.setAttribute('aria-hidden', 'true');
        ghost.inert = true;
        return { ghost, parentPath: this.pathOf(element.parentElement) };
      });
      return () => ghosts.forEach(({ ghost, parentPath }) => {
        const parent = parentPath.length ? this.elementAtPath(parentPath) : this.scene;
        if (!parent) return;
        parent.appendChild(ghost);
        ghost.animate([{ opacity: 1, scale: 1 }, { opacity: 0, scale: .9 }], { duration: 180, easing: 'cubic-bezier(.5,0,.75,0)' }).onfinish = () => ghost.remove();
      });
    },
    /** Typing on the canvas: French typography in a French text, counted numbers follow, and the text is written back a moment later. */
    onInput(event) {
      if (!event.target.isContentEditable) return;
      const title = event.target.closest('h1[aria-label], h2[aria-label]');
      if (title && !editorLanguages.code() && !title.hasAttribute('data-edit-attr') && title.textContent.trim()) title.setAttribute('aria-label', title.textContent.replace(/\s+/g, ' ').trim());   // (the name a screen reader hears follows the words)
      typographyWhileTyping(event);   // (a French text: the apostrophe and the no-break spaces as you type)
      this.followTypedNumbers(event.target);
      this.noteTyping(event.target);
    },
