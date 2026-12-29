//@ Section 20g: editorForm methods for showing and updating the cards. Closes the EDITOR-ONLY block, last part of editorForm (after 20g-editor-form-fields).
//@ inside: const editorForm = { ... } (from 20g-editor-form-fields; the object ends here)
//@ uses: editor, editorCanvas, editorGrid, chartRowsText, editorFind, editorEffects, editorControls, editorHelp, editorLanguages, escapeHtml, scenes, editorTables, editorTouch, stage, editorLayers (from 20-editor-extras, 17-editor-core-editor, 18-editor-canvas, 19c-grid, 07-components-charts, 20-editor-find, 18-canvas-buttons-2, 18-canvas-controls, 20e-editor-help, 17-editor-languages, 03-helpers, 02-state, 19c-tables, 18-canvas-effects, 20f-editor-touch-start)
//@ where: editor-only
    /** The card shows the fields of `scene` (the canvas copy for the current slide, else a copy of the file's): anew when its
        fields changed, else only their values. The field that had the keyboard keeps it (with its caret). */
    fillCard(card, scene) {
      card.scene = scene;
      const plan = this.plan(scene), signature = plan.keys.join(',');
      if (card.drawn && card.signature === signature) { this.refreshValues(card); return; }
      const body = card.element.querySelector('.editor-form-body'), html = this.bodyHtml(plan, card);
      const shape = this.plainIds(html).replace(/ data-form-(?:key|list|row|host|fx)="[^"]*"/g, '');   // (the same fields, wherever they sit in the slide)
      const adopt = card.drawn && card.shape === shape;
      const active = document.activeElement;
      const key = adopt ? null : this.focusKey || (active && body.contains(active) && active.dataset.formKey) || null;
      const caret = key && !this.focusKey ? this.caretOf(active) : null;
      if (adopt) this.adoptKeys(body, html);
      else {
        body.innerHTML = html;
        applyInterfaceTexts(body);
        body.querySelectorAll('.is-effect').forEach(group => { editorHelp.markHelp(group); runSafely('form view: effect controls', () => editorControls.upgrade(group)); });   // (the Element tab's controls)
      }
      card.drawn = true;
      card.signature = signature;
      card.shape = shape;
      this.keyEffects(body);
      this.refreshValues(card, true);
      const again = key && body.querySelector('[data-form-key="' + CSS.escape(key) + '"]');
      if (again) {
        again.focus({ preventScroll: true });
        this.setCaret(again, this.focusKey ? null : caret);
        this.keepInView(again);
      }
      this.focusKey = null;
    },
    /** The card keeps its fields but the slide's copy changed (a slide made current): each field takes its new place (the canvas path). */
    adoptKeys(body, html) {
      const fresh = document.createElement('div');
      fresh.innerHTML = html;
      const marked = root => Array.from(root.querySelectorAll('[data-form-key]:not([data-fx-setting], [data-fx-row], [data-form-key^="F:"]), [data-form-list], [data-form-row], [data-form-host], [data-form-fx]'));
      const now = marked(body);
      marked(fresh).forEach((source, at) => FORM_KEYS.forEach(name => { if (source.hasAttribute(name)) now[at].setAttribute(name, source.getAttribute(name)); }));
    },
    /** An effect's fields are found again after a drawing: each setting and each cell of a row by its place (effect, setting, row, cell). */
    keyEffects(body) {
      body.querySelectorAll('[data-form-fx]').forEach(section => {
        section.querySelectorAll('[data-fx-setting]').forEach(input => { input.dataset.formKey = 'F:' + section.dataset.formFx + ':' + input.dataset.fxSetting; });
        section.querySelectorAll('[data-fx-row]').forEach(input => {
          const setting = input.closest('.editor-field').querySelector('[data-fx-setting]').dataset.fxSetting;
          input.dataset.formKey = 'F:' + section.dataset.formFx + ':' + setting + '#' + input.dataset.fxRow + '.' + input.dataset.fxCell;
        });
        section.querySelectorAll('input, select, button, textarea, [tabindex="0"]').forEach((control, at) => { if (!control.dataset.formKey) control.dataset.formKey = 'F:' + section.dataset.formFx + ':control' + at; });   // (sliders, stepper buttons, help dots: the keyboard stays on them after a drawing)
      });
    },
    /** Each field shows what the card's slide holds now (not the one being typed in). `all`: also that one. */
    refreshValues(card, all) {
      const active = document.activeElement;
      card.element.querySelectorAll('[data-form-key]').forEach(input => {
        const key = input.dataset.formKey;
        if (key.startsWith('F:')) return;   // (an effect's fields: drawn anew with the card when a value changes)
        if (!all && input === active && editorCanvas.typingRecorded) return;
        if (key === 'notes') {
          const text = editor.notesToText(card.scene);
          if (input.value.split('\n').map(line => line.trim()).filter(Boolean).join('\n') !== text) input.value = text;
          this.fitNotes(input);
          return;
        }
        const target = this.atPath(key.slice(2), card.scene);
        if (!target) return;
        if (key[0] === 'n') { const value = target.getAttribute('data-to') || '0'; if (input.value !== value) input.value = value; input.removeAttribute('aria-invalid'); return; }
        if (key[0] === 'a') { const value = target.getAttribute(target.getAttribute('data-edit-attr')) || ''; if (input.value !== value) input.value = value; return; }
        if (target.localName === 'xmp') {
          input.sampleHtml = null;
          input.setAttribute('data-placeholder', ui('editor.typeHere'));
          input.style.whiteSpace = 'pre-wrap';
          editorCanvas.literalKeys(input);
          if (input.children.length || input.textContent !== target.textContent) input.textContent = target.textContent;
          return;
        }
        if (input.onpaste) { input.onpaste = input.onkeydown = null; input.style.removeProperty('white-space'); }
        const words = target.textContent.replace(/\s+/g, ' ').trim();
        const sample = !!words && editorTools.isSampleElement(target);
        input.setAttribute('data-placeholder', sample ? words : ui('editor.typeHere'));
        input.sampleHtml = sample ? target.innerHTML : null;   // (a field emptied again: the example text comes back)
        const html = words && !sample ? this.shownHtml(target) : '';
        if (this.fieldHtmlOf(input) !== html) input.innerHTML = this.ownMarked(html);
      });
    },
    /** The words of a canvas text for its field: its own markup (bold, accent words), without the canvas's marks. */
    shownHtml(target) {
      const copy = target.cloneNode(true);
      copy.querySelectorAll('[contenteditable="true"], [spellcheck]').forEach(element => { element.removeAttribute('contenteditable'); element.removeAttribute('spellcheck'); });
      copy.querySelectorAll('.is-editor-selected').forEach(element => element.classList.remove('is-editor-selected'));
      return copy.innerHTML;
    },
    /** The same markup with each element marked as the text's own (data-form-own): what the browser adds while you
        type (a font tag, a span with the style of deleted words) has no mark, and fieldHtmlOf leaves it out. */
    ownMarked(html) {
      const template = document.createElement('template');
      template.innerHTML = html;
      template.content.querySelectorAll('*').forEach(element => element.setAttribute('data-form-own', ''));
      return template.innerHTML;
    },
    /** What a text field holds, tidied: only the text's own markup (and line breaks), no line break at the very end. */
    fieldHtmlOf(input) {
      const copy = input.cloneNode(true);
      Array.from(copy.querySelectorAll('*')).reverse().forEach(element => {   // (inner ones first)
        if (element.tagName === 'DIV' || element.tagName === 'P') element.replaceWith(document.createElement('br'), ...element.childNodes);
        else if (element.tagName !== 'BR' && !element.hasAttribute('data-form-own')) element.replaceWith(...element.childNodes);
      });
      copy.querySelectorAll('[data-form-own]').forEach(element => element.removeAttribute('data-form-own'));
      while (copy.lastChild && ((copy.lastChild.nodeType === Node.ELEMENT_NODE && copy.lastChild.tagName === 'BR') || (copy.lastChild.nodeType === Node.TEXT_NODE && !copy.lastChild.nodeValue))) copy.lastChild.remove();
      while (copy.firstChild && copy.firstChild.nodeType === Node.ELEMENT_NODE && copy.firstChild.tagName === 'BR') copy.firstChild.remove();
      return copy.textContent.trim() ? copy.innerHTML : '';
    },
    /** The small picture of the current slide: a still copy of the canvas slide as it is now (soon: `ms` later). */
    thumbLater(ms = 150) {
      clearTimeout(this.thumbTimer);
      this.thumbTimer = setTimeout(() => this.drawThumb(), ms);
    },
    /** Draws the small picture of the slide in the open card: the canvas slide as the file would hold it (cleanCopy), drawn as the slide list draws its pictures (stillCopyOf), so it has the slide's own layout. */
    drawThumb() {
      clearTimeout(this.thumbTimer);
      const card = this.currentCard();
      if (!card || !editorCanvas.scene) return;
      const copy = editorCanvas.stillCopyOf(editorCanvas.cleanCopy(), editor.modelAssets());
      card.element.querySelector('.editor-thumb-stage').replaceChildren(copy);
      scaleThumbnailsNow(card.element);
    },

    /* ---- Typing in the form ---- */
    /** The speaker notes on a touch screen grow with their words, also in a browser without field-sizing (css/editor-form). */
    fitNotes(input) {
      if (CSS.supports('field-sizing', 'content') || !editor.element.classList.contains('is-touch')) return;
      if (input.scrollHeight > input.clientHeight) input.style.height = input.scrollHeight + 2 + 'px';
    },
    /** A field changed: its value goes into the canvas slide (the canvas's typing path takes it to the file). */
    onInput(input) {
      const key = input.dataset && input.dataset.formKey;
      if (!key || key.startsWith('F:') || !editorCanvas.scene || !input.closest('.editor-form-card.is-current')) return;
      if (key === 'notes') {
        editor.textToNotes(editorCanvas.scene, input.value);
        editorCanvas.noteTyping(editorCanvas.scene.querySelector(':scope > .speaker-notes'));
        this.fitNotes(input);
        return;
      }
      const target = this.atPath(key.slice(2));
      if (!target || editorLayers.isLocked(target)) return;
      if (key[0] === 'n') {
        const value = parseCountUpValue(input.value);
        input.setAttribute('aria-invalid', String(value === null));
        input.title = value === null ? ui('editor.formBadNumber') : '';
        if (value === null) return;
        writeTextItem({ kind: 'number', element: target }, value);
      } else if (key[0] === 'a') {
        writeTextItem({ kind: 'attribute', attribute: target.getAttribute('data-edit-attr'), element: target }, input.value.trim());
      } else if (target.localName === 'xmp') {
        if (!editorCanvas.literalInput(input, target)) return;
      } else {
        const html = this.fieldHtmlOf(input);
        target.innerHTML = html || input.sampleHtml || '';   // (emptied: an example text comes back, a real text is gone)
        target.classList.remove('is-sample-text');
        target.removeAttribute('data-editor-sample');
        if (!html && input.innerHTML) input.innerHTML = '';   // (only a line break left: the hint shows again)
      }
      editorCanvas.noteTyping(target);
      if (key[0] === 't' && input.sampleHtml && !this.fieldHtmlOf(input)) target.setAttribute('data-sample', '');   // (the example came back: an example again)
      this.thumbLater();
    },
    /** A field gave up the keyboard: its typing is one undo step, written into the file now. */
    onLeave() {
      editorCanvas.finishTyping();
      // the panel and the form show the slide as it is now (a number that was no number: the slide's again; the panel's
      // speaker notes); after the keyboard moved on, so the field it went to keeps it when the form is drawn anew
      setTimeout(() => { if (this.on && editor.isOpen()) editor.renderPanel(); }, 0);
      this.thumbLater(0);
    },
    /** Enter: the next field (in a point of a list: a new point after it); Shift+Enter: a new line in the text. */
    onKeyDown(event) {
      const input = event.target;
      if (!input.matches('.editor-form-input') || event.isComposing || event.keyCode === 229) return;   // (typing with an input method: left alone)
      if (input.isContentEditable && (event.ctrlKey || event.metaKey) && ['b', 'i', 'u'].includes(event.key.toLowerCase())) { event.preventDefault(); return; }   // (bold and the like: Slide view)
      if (event.key !== 'Enter' || input.matches('textarea')) return;
      event.preventDefault();
      if (event.shiftKey && input.isContentEditable) { this.insertLineBreak(input); return; }
      const row = input.closest('.editor-form-row');
      if (row && input.isContentEditable && row.querySelectorAll('.editor-form-input').length === 1) {
        this.addPoint(row.closest('[data-form-list]').dataset.formList, row.dataset.formRow);
        return;
      }
      const usable = field => !field.disabled && !field.hidden;
      const fields = Array.from(this.element.querySelectorAll(FORM_FIELDS)).filter(usable);
      let next = fields[fields.indexOf(input) + 1];
      const after = !next && this.cards[this.cards.indexOf(this.cards.find(card => card.element.contains(input))) + 1];   // (the end of a card: the first field of the next one)
      if (after) { if (!after.drawn) this.drawCard(after); next = Array.from(after.element.querySelectorAll(FORM_FIELDS)).find(usable); }
      if (next) next.focus(); else input.blur();
    },
    /** A line break at the caret (a second one at the very end, so the new line shows). */
    insertLineBreak(input) {
      const selection = window.getSelection();
      if (!selection.rangeCount || !input.contains(selection.anchorNode)) return;
      const range = selection.getRangeAt(0);
      range.deleteContents();
      const lineBreak = document.createElement('br');
      range.insertNode(lineBreak);
      let after = lineBreak.nextSibling;
      while (after && after.nodeType === Node.TEXT_NODE && !after.nodeValue) after = after.nextSibling;
      if (!after) lineBreak.after(document.createElement('br'));
      range.setStartAfter(lineBreak);
      range.collapse(true);
      selection.removeAllRanges();
      selection.addRange(range);
      this.onInput(input);
    },
    /** An effect's field changed: written by its setting once the keyboard has moved on (the form is then drawn anew), at once for the grid window (it counts its undo step); always into the slide of its own card; a slide opened meanwhile stays the open one. */
    onEffectChange(input) {
      const hostPath = input.closest('[data-form-fx]') && input.closest('[data-form-fx]').dataset.formFx;
      const label = input.closest('.editor-field'), element = input.closest('.editor-form-card'), card = this.cards.find(item => item.element === element);
      const write = () => {
        const own = this.on && card && this.modelOf(card), open = editor.selected;
        if (!own) return;
        editor.passing = open !== own;   // (only passing by: the example lines of the open slide stay)
        try {
          this.activate(element);
          card.shape = card.signature = '';   // (drawn anew after this: a refused value goes back to what the slide has)
          const host = editor.selected === own && this.atPath(hostPath);
          editor.nextLabel = label ? historyLabel((label.querySelector('span') || label).textContent) : null;
          if (host && !editorLayers.refuses([host])) editorEffects.apply(input, host);
          const next = open !== own && this.cards.find(item => this.modelOf(item) === open);
          if (next) this.activate(next.element);
        } finally { editor.nextLabel = null; editor.passing = false; }
      };
      if (input.dataset && input.dataset.gridWindow) { write(); return; }
      if (this.pending) this.flushPending();   // (an earlier change still waiting goes in first)
      this.pending = write;
      setTimeout(() => { if (this.pending === write) { this.pending = null; write(); } }, 0);
    },
    /** A field's change still waiting (onEffectChange) goes in now: before a view change, undo, redo, save or close. */
    flushPending() {
      const write = this.pending;
      this.pending = null;
      if (write) write();
    },

    /** The slide of the file whose card holds `field` (null: the field is in no card). */
    slideOf(field) {
      const element = field.closest('.editor-form-card'), card = element && this.cards.find(item => item.element === element);
      return card ? this.modelOf(card) : null;
    },
    /** The chart a card's rows `field` belongs to, on its own slide (never the same place of a slide opened meanwhile), or null. */
    chartOf(field) {
      const element = field.closest('.editor-form-card'), card = element && this.cards.find(item => item.element === element);
      return card ? this.atPath(field.dataset.formChart, card.scene) : null;
    },
    /** The rows field of a chart was changed (typed, or by the grid window): the chart is redrawn, one undo step, with what the window left on the field (unit, target line); a slide opened meanwhile stays the open one. */
    onChartRows(input) {
      const element = input.closest('.editor-form-card'), card = element && this.cards.find(item => item.element === element);
      const own = card && this.modelOf(card), open = card && editor.selected, away = !!own && open !== own;
      if (card && !own) return;   // (its slide is gone)
      if (away) editor.passing = true;   // (only passing by: the example lines of the open slide stay)
      try {
        this.activate(element);   // its own slide first (a touch on another card made that one current)
        const figure = this.on && this.atPath(input.dataset.formChart);
        if (figure && figure.matches('figure.chart') && !editorLayers.refuses([figure])) this.pointChange(historyLabel(ui('editor.chartRows')), () => editorCanvas.writeChartGrid(figure, input, input.value));
        const next = away && this.cards.find(item => this.modelOf(item) === open);
        if (next) this.activate(next.element);
      } finally { if (away) editor.passing = false; }
    },

    /* ---- The points of a list ---- */
    /** A button of the form (its card is the current one: touching it made it so). */
    onButton(button) {
      const what = button.dataset.form;
      if (what === 'toggle') this.toggle();
      else if (what === 'slide-view') this.setView(false);
      else if (what === 'unlink-table') {   // the element that follows a table: its link goes, its numbers stay
        const path = button.dataset.formHost || (button.closest('[data-form-fx]') || { dataset: {} }).dataset.formFx;
        const target = path ? this.atPath(path) : null;
        editorTables.unlinkHost(target && target.closest ? target.closest('[data-from-table]') : null);
      }
      else if (what === 'grid') editorGrid.open(button);
      else if (what === 'fill-picture') editorCanvas.fillPlaceholder(this.atPath(button.dataset.formHost));
      else if (what === 'row-more') { const row = button.closest('.editor-form-row'); button.setAttribute('aria-expanded', String(row.classList.toggle('is-tools-open'))); }
      else if (what === 'add') this.addPoint(button.closest('[data-form-list]').dataset.formList, null);
      else if (what === 'up' || what === 'down' || what === 'remove') this.changePoint(what, button.closest('[data-form-list]').dataset.formList, button.closest('.editor-form-row').dataset.formRow);
    },
    /** After Insert: the keyboard goes to the first field of the new element (its words selected), shown above the keyboard. */
    focusInserted(element) {
      if (!this.on || !element) return;
      this.render();
      const card = this.currentCard(), field = card && Array.from(card.element.querySelectorAll('[data-form-key]')).find(input => {
        const key = input.dataset.formKey;
        if (key === 'notes' || key.startsWith('F:')) return false;
        const target = this.atPath(key.slice(2));
        return !!target && (target === element || element.contains(target));
      });
      if (!field) return;   // (the field of the new element: in the current card)
      field.focus({ preventScroll: true });
      if (field.isContentEditable) { const range = document.createRange(); range.selectNodeContents(field); const selection = window.getSelection(); selection.removeAllRanges(); selection.addRange(range); }
      else if (field.select) field.select();
      this.keepInView(field);
    },
    /** The points of a list on the canvas. */
    pointsOf(list) { return Array.from(list.children).filter(child => child.matches('li')); },
    /** When each place in the list appears (its click step, its order): a point that moves takes the place's. */
    placesOf(list) { return this.pointsOf(list).map(item => ({ step: item.getAttribute('data-reveal-step'), order: item.style.getPropertyValue('--order'), reveal: item.classList.contains('reveal') })); },
    /** Gives the points of a list the click step and order of `places`, by position (a moved point keeps the place of its row). */
    givePlaces(list, places) {
      this.pointsOf(list).forEach((item, index) => {
        const place = places[index];
        if (!place) return;
        if (place.step === null) item.removeAttribute('data-reveal-step'); else item.setAttribute('data-reveal-step', place.step);
        if (place.order === '') item.style.removeProperty('--order'); else item.style.setProperty('--order', place.order);
        if (item.getAttribute('style') === '') item.removeAttribute('style');
        item.classList.toggle('reveal', place.step === null && !!place.reveal);   // (never both reveal and a click step)
        if (item.getAttribute('class') === '') item.removeAttribute('class');
      });
    },
    /** The blank text before a node (its line break and indent), or null. */
    gapBefore(node) {
      const gap = node.previousSibling;
      return gap && gap.nodeType === Node.TEXT_NODE && !gap.nodeValue.trim() ? gap : null;
    },
    /** One undo step named `label` that changes the canvas slide; the form is drawn anew. */
    pointChange(label, work) {
      editor.nextLabel = label;
      try { editorCanvas.change(work, { rerender: true }); } finally { editor.nextLabel = null; }
    },
    /** + Add point (or Enter in a point): a copy of the point after it, its first text only "Point n" (an example text:
        the field shows it as its hint, typing replaces it); the places keep when they appear (the new last place one
        click or one step later); the keyboard goes to it. */
    addPoint(listPath, afterPath) {
      const list = this.atPath(listPath);
      if (!list || editorLayers.refuses([list])) return;
      const points = this.pointsOf(list);
      const after = (afterPath && this.atPath(afterPath)) || points[points.length - 1];
      if (!after) return;
      this.pointChange(ui('editor.formHistoryAdd'), () => {
        const lastClick = parseInt(this.placesOf(list).pop().step, 10), together = Number.isFinite(lastClick) && this.placesOf(list).filter(place => parseInt(place.step, 10) === lastClick).length > 1;   // (points that come together on one click: the new one comes with them)
        if (Number.isFinite(lastClick) && !together) editorCanvas.makeRoomForClick(lastClick + 1);   // (what comes after the list, its notes and its cues move one click on)
        const places = this.placesOf(list), last = places[places.length - 1];
        const copy = editorCanvas.freshCopyWithRules(after);   // (no comment, review ids or glide name of the point it copies)
        editorLanguages.restoreFromCanvas(copy);   // (a translation shown: the copy holds the original words, not the shown ones)
        [copy, ...copy.querySelectorAll('*')].forEach(node => Array.from(node.attributes).filter(attribute => /^data-tr-/.test(attribute.name)).forEach(attribute => node.removeAttribute(attribute.name)));   // (a new point has no translation yet)
        [copy, ...copy.querySelectorAll('[data-editor-locked]')].forEach(node => node.removeAttribute('data-editor-locked'));   // (a new point is never locked, also beside a locked one)
        const gap = this.gapBefore(after);
        after.after(copy);
        if (gap) copy.before(document.createTextNode(gap.nodeValue));
        const words = ui('editor.newPoint', { number: points.indexOf(after) + 2 });
        const first = copy.matches('[contenteditable="true"]') ? copy : copy.querySelector('[contenteditable="true"]');
        if (first) first.textContent = words;   // (its small print or bold words go: a new point starts plain)
        editorCanvas.dropPointExtras(copy, first || copy);
        const step = parseInt(last.step, 10), order = parseFloat(last.order);
        places.push({ step: Number.isFinite(step) ? String(together ? step : step + 1) : null, order: Number.isFinite(order) ? String(order + 1) : '', reveal: last.reveal });
        this.givePlaces(list, places);
        this.focusKey = first ? 't:' + this.pathText(first, editorCanvas.scene) : null;
      });
    },
    /** ↑ ↓ × of a point: moved one place (the places keep when they appear), or removed (never the last one). */
    changePoint(what, listPath, itemPath) {
      const list = this.atPath(listPath), item = this.atPath(itemPath);
      if (!list || !item || editorLayers.refuses([list, item]) || (what === 'remove' && editorLayers.refusesRemoval([item]))) return;
      const points = this.pointsOf(list), index = points.indexOf(item);
      if (what === 'remove' && points.length < 2) { showToast(ui('editor.formLastPoint')); return; }
      const other = what === 'up' ? points[index - 1] : what === 'down' ? points[index + 1] : null;
      if (what !== 'remove' && (!other || editorLayers.refuses([other]))) return;   // (the point it changes places with moves too)
      this.pointChange(ui(what === 'remove' ? 'editor.formHistoryRemove' : 'editor.formHistoryMove'), () => {
        const places = this.placesOf(list);
        if (what === 'remove') {
          const gap = this.gapBefore(item);
          if (gap) gap.remove();
          item.remove();
        } else {
          const [upper, lower] = what === 'up' ? [other, item] : [item, other];   // the lower one goes before the upper one
          const gap = this.gapBefore(lower);
          upper.before(lower);
          if (gap) lower.after(gap);
        }
        this.givePlaces(list, places);
      });
    },

    /* ---- Keyboard and caret ---- */
    /** Where the caret is in a field: [start, end] in characters (null: not in it). */
    caretOf(input) {
      if (!input) return null;
      if (input.matches('input, textarea')) { try { return [input.selectionStart, input.selectionEnd]; } catch { return null; } }
      const selection = window.getSelection();
      if (!selection.rangeCount || !input.contains(selection.anchorNode)) return null;
      const range = selection.getRangeAt(0), before = document.createRange();
      before.selectNodeContents(input);
      before.setEnd(range.startContainer, range.startOffset);
      const start = before.toString().length;
      return [start, start + range.toString().length];
    },
    /** Puts the caret back ([start, end]; null: at the end). */
    setCaret(input, caret) {
      if (input.matches('input, textarea')) {
        const end = input.value.length;
        try { input.setSelectionRange(caret ? Math.min(caret[0], end) : end, caret ? Math.min(caret[1], end) : end); } catch { /* (a field without a caret) */ }
        return;
      }
      if (!input.isContentEditable) return;
      const pointAt = offset => {
        const walker = document.createTreeWalker(input, NodeFilter.SHOW_TEXT);
        let left = offset;
        while (walker.nextNode()) {
          const length = walker.currentNode.nodeValue.length;
          if (left <= length) return [walker.currentNode, left];
          left -= length;
        }
        return [input, input.childNodes.length];
      };
      const total = input.textContent.length;
      const [startNode, startOffset] = pointAt(caret ? Math.min(caret[0], total) : total);
      const [endNode, endOffset] = pointAt(caret ? Math.min(caret[1], total) : total);
      const range = document.createRange();
      range.setStart(startNode, startOffset);
      range.setEnd(endNode, endOffset);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    },
    /** How far the bottom of the caret's line is below the top of a textarea, in px (measured in a copy that holds only the words before the caret). */
    caretDepth(input) {
      const copy = input.cloneNode();
      copy.value = input.value.slice(0, input.selectionEnd);
      copy.style.cssText = 'position: absolute; visibility: hidden; overflow: hidden; field-sizing: fixed; height: 0; min-height: 0; width: ' + input.offsetWidth + 'px';
      input.after(copy);
      const depth = copy.scrollHeight;
      copy.remove();
      return depth - input.scrollTop;
    },
    /** The field with the keyboard (and its name above it) inside the visible part of the form, above the keyboard. */
    keepInView(input) {
      if (!this.on || !input || !input.closest || !this.element.contains(input) || document.activeElement !== input) return;
      const view = this.element.getBoundingClientRect(), top = view.top + 8, bottom = view.bottom - 8;
      const row = (input.closest('.editor-form-field, .editor-field') || input).getBoundingClientRect(), box = input.getBoundingClientRect();
      if (input.dataset.formKey === 'notes' && box.height > bottom - top) {   // (a long note: the caret's line; the editor shrinks after the browser's own scroll)
        const caret = box.top + this.caretDepth(input);
        this.element.scrollTop += Math.max(0, caret - bottom) - Math.max(0, top + 40 - caret);
        return;
      }
      if (row.height > bottom - top) { this.element.scrollTop += box.top - top; return; }   // (taller than the room: the field's top)
      if (row.top < top) this.element.scrollTop -= top - row.top;
      else if (row.bottom > bottom) this.element.scrollTop += row.bottom - bottom;
    },
  };
  // All editor fields are defined now, including the Translations window and its file readers.
/* EDITOR-ONLY-END */
