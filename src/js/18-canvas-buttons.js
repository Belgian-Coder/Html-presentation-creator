//@ Section 18: editorCanvas methods for the Element tab's buttons (runAction), chart colours, keyframes and text formatting.
//@ inside: const editorCanvas = { ... } (from 18-canvas-element-animations)
//@ uses: editorEffects, editor, ui, editorGrid, editorTools, showToast, editorLayers, editorCanvas, CONFIG, editorCommands, editorCaptions, captionEditor, animationName, hasOwn, runSafely, chartSeriesShown, escapeHtml, chartResolve, chartColour, chartHeaderRow, chartRowsOf, chartCleanColour, sortedKeyframes, clamp, revealStepOf (from 18-canvas-effects, 17-editor-core-editor, 04-texts, 19c-grid, 19-tools-animations-2, 03c-interface, 20-editor-extras, 18-editor-canvas, 01-config, 20c-commands-menus, 17-editor-captions, 07-components-motion, 03-helpers, 07-components-charts-4, 07-fx-charts-3, 07-components-charts)
//@ where: editor-only
    /* ---- Buttons of the Element tab ---- */
    /** Click `next` and every later click move one up (what shows on them, played media and note lines): room for a new click. */
    makeRoomForClick(next, scene = this.scene) {
      scene.querySelectorAll('[data-reveal-step], [data-play-step]').forEach(node => {
        if (node.closest('.speaker-notes')) return;
        ['data-reveal-step', 'data-play-step'].forEach(attribute => {   // (a video can have both: it appears, then plays)
          const value = parseInt(node.getAttribute(attribute), 10) || 0;
          if (value >= next) node.setAttribute(attribute, value + 1);
        });
      });
      scene.querySelectorAll('.speaker-notes [data-note-step]').forEach(line => { const value = parseInt(line.getAttribute('data-note-step'), 10) || 0; if (value >= next) line.setAttribute('data-note-step', value + 1); });
      editorTools.followClicks(scene, step => (step >= next ? step + 1 : step));
    },
    /** A button of the Element tab was pressed: its action runs on the selected element (Insert and Today's date need none). */
    runAction(action, button) {
      const element = this.selected;
      const actions = {
        parent: () => { if (element && element.parentElement !== this.scene) this.selectElement(element.parentElement); },
        'select-part': () => {   // a part of the path at the top of the Element tab: that many levels up
          let node = element;
          for (let up = Number(button && button.dataset.depth) || 0; up > 0 && node && node.parentElement && node.parentElement !== this.scene; up--) node = node.parentElement;
          if (node && node !== element) this.selectElement(node);
        },
        'table-as-chart': () => editorTools.tableAsChart(element && element.closest('table.data-table')),
        'table-add-row': () => this.editTable('add-row'), 'table-add-column': () => this.editTable('add-column'),
        'table-remove-row': () => this.editTable('remove-row'), 'table-remove-column': () => this.editTable('remove-column'),
        'table-highlight-row': () => { const row = element && element.closest('table.data-table tbody tr'); if (row) this.change(() => row.classList.toggle('is-highlight')); },
        'fx-play': () => editorEffects.togglePlay(button),   // the Effect section's Play effect (below)
        'chart-colour-open': () => this.chartColourToggle(button),
        'chart-colour-set': () => {
          editor.nextLabel = ui('editor.historyChartColour');
          this.change(() => this.setChartColour(element, Number(button.dataset.series), button.dataset.value), { rerender: true });
          const again = editor.element.querySelector('[data-action="chart-colour-open"][data-series="' + button.dataset.series + '"]');   // (the focus comes back to the section's button)
          if (again) again.focus();
        },
        'edit-grid': () => editorGrid.open(button),   // a list field as a grid (js 19c)
        'count-up-on': () => this.countUpNumber(), 'count-up-off': () => this.countUpOff(),
        'items-sequence': () => this.itemsAppear('sequence'), 'items-clicks': () => this.itemsAppear('clicks'), 'items-together': () => this.itemsAppear('together'), 'items-plain': () => this.itemsAppear('plain'),
        'table-rows-sequence': () => this.tableRowsAppear('sequence'), 'table-rows-clicks': () => this.tableRowsAppear('clicks'), 'table-rows-plain': () => this.tableRowsAppear('plain'),
        'auto-height': () => { if (element) this.change(() => { element.style.removeProperty('--h'); if (!element.getAttribute('style')) element.removeAttribute('style'); }); },
        up: () => { const unit = this.repeatUnitOf(element), before = this.previousBlock(unit); if (before) this.change(() => before.before(unit)); },
        down: () => { const unit = this.repeatUnitOf(element), after = this.nextBlock(unit); if (after) this.change(() => after.after(unit)); },
        duplicate: () => this.duplicateSelected(this.repeatUnitOf(element)),
        delete: () => this.deleteSelected(this.repeatUnitOf(element)),
        'fill-placeholder': () => this.fillPlaceholder(element && element.closest('.image-placeholder')),
        'insert-date': () => this.insertDate(),
        'anim-after-previous': () => this.startAfterPrevious(element),
        'replace-image': () => { const image = element.matches('img') ? element : element.querySelector('img'); this.pickFile('image/*', file => this.replaceMedia(image, file), () => { if (image.getAttribute('data-asset') === 'img/placeholder.svg' && image.isConnected) showToast(ui('editor.pictureNotChosen')); }); },   // (round 306: no file chosen: say where the picture can be chosen later)
        'replace-video': () => this.pickFile('video/mp4,video/webm', file => this.replaceMedia(element.matches('video') ? element : element.querySelector('video'), file)),
        'replace-sound': () => this.pickFile('audio/*', file => this.replaceMedia(element.querySelector('audio'), file)),
        'device-screen': () => this.pickFile('image/*,video/mp4,video/webm', file => this.chooseDeviceScreen(element, file)),
        captions: () => editorCaptions.choose(editorCaptions.mediaOf(element)),
        'captions-remove': () => editorCaptions.remove(editorCaptions.mediaOf(element)),
        'captions-edit': () => captionEditor.open(editorCaptions.mediaOf(element)),
        insert: () => this.insertBlock(editor.element.querySelector('[data-insert-kind]').value),
        bold: () => this.boldSelected(element),
        accent: () => this.accentSelected(element),
        strikethrough: () => this.formatSelected(element, 's'), superscript: () => this.formatSelected(element, 'sup'), subscript: () => this.formatSelected(element, 'sub'),   // (round 284: Format menu and Ctrl+K)
        plain: () => this.plainSelected(element),
        'add-keyframe': () => this.editKeyframes(frames => {
          const last = frames[frames.length - 1];
          const previous = frames[frames.length - 2] || last;
          frames.splice(frames.length - 1, 0, Object.assign({}, last, { at: Math.round((previous.at + last.at) / 2) }));
        }),
        'remove-keyframe': () => this.editKeyframes(frames => { if (frames.length > 2) frames.splice(Number(button.dataset.index), 1); }),
        'preview-animation': () => this.previewAnimation(),
        'copy-animation': () => this.copyAnimation(element),
      };
      // locked in the Layers tab (the other actions that change it ask on their own)
      if (element && ['up', 'down', 'table-highlight-row', 'table-as-chart', 'chart-colour-set', 'auto-height', 'edit-grid', 'captions', 'captions-remove', 'captions-edit', 'copy-animation'].includes(action) && editorLayers.refuses([element])) return;
      if (actions[action] && (element || action === 'insert' || action === 'insert-date')) runSafely('editor: ' + action, actions[action]);   // (these need no selection)
    },
    /** True when words are selected inside `element` (else Bold, Highlight and Plain work on the whole element). */
    wordsSelectedIn(element) {
      const selection = window.getSelection();
      return !!(selection.rangeCount && !selection.isCollapsed && element && element.contains(selection.getRangeAt(0).commonAncestorContainer));
    },
    /** Duplicate: a copy after the element (Ctrl+D again on a moved copy goes as far again), a group as a group; table parts use their buttons. */
    duplicateSelected(element) {
      if (element && editorTools.group.length < 2 && element.matches('table.data-table :is(tr, td, th, thead, tbody)')) { showToast(ui('editor.tableUseButtons')); return; }
      if (editorTools.group.length > 1) { editorTools.duplicateGroup(); return; }
      if (editorLayers.refusesInto(element)) return;
      this.change(() => {
        const copy = editorCanvas.freshCopyWithRules(element);
        this.placeBlock(copy, element);
        const clickStep = this.isFree(element) ? 0 : revealStepOf(element);
        if (clickStep && Array.from(element.parentElement.children).filter(item => revealStepOf(item) === clickStep).length <= 2) { this.makeRoomForClick(clickStep + 1); copy.setAttribute('data-reveal-step', clickStep + 1); }   // (a point of a click-by-click list: the copy comes on the next click)
        // Ctrl+D on the copy you just moved: the next one goes as far again (a row or a grid in a few presses)
        const last = this.lastDuplicate, here = { x: this.freeValue(element, '--x'), y: this.freeValue(element, '--y') };
        const step = last && this.isFree(element) && last.slide === (editor.selected && editor.selected.getAttribute('data-name')) && last.path === String(this.selectedPath) ? { x: here.x - last.x, y: here.y - last.y } : null;
        const next = step && { x: Math.round(here.x + step.x), y: Math.round(here.y + step.y) };
        const onSlide = next && next.x >= 0 && next.y >= 0 && next.x + element.offsetWidth <= CONFIG.stage.width && next.y + element.offsetHeight <= CONFIG.stage.height;   // (off the slide: next to it as usual)
        if (onSlide && (step.x || step.y)) ['x', 'y'].forEach(axis => copy.style.setProperty('--' + axis, next[axis] + 'px'));
        else if (this.isFree(copy)) editorTools.moveOffOthers(copy);   // visible next to the original
        this.selected = copy;
        this.duplicateFrom = this.isFree(element) ? here : null;
      }, { rerender: true, appear: true });
    },
    /** Delete: a table row goes as − Row, a cell loses its text, anything else is removed (with a toast on how to undo it). */
    deleteSelected(element) {
      if (element && element.matches('table.data-table tr')) { this.editTable('remove-row'); return; }   // a row: − Row
      if (element && element.matches('table.data-table :is(td, th)')) {   // a cell: its text goes (the table keeps its shape)
        if (editorLayers.refuses([element])) return;
        this.change(() => { element.textContent = ''; });
        return;
      }
      if (!element || editorLayers.refusesRemoval([element])) return;
      if (!editor.nextLabel || editor.nextLabel === ui('cmd.delete')) editor.nextLabel = ui('editor.historyDelete', { what: editorTools.labelOf(element) });   // ("Deleted “The numbers”")
      const leave = this.leaving([element]);
      this.change(() => { element.remove(); this.selected = null; }, { rerender: true });
      this.selectElement(null);
      leave();
      editor.undoToast(ui('editor.deletedUndo'));   // (how to get it back)
    },
    /** Bold: the selected words, or the whole element when no words are selected (again: not bold). */
    boldSelected(element) {
      const words = this.wordsSelectedIn(element);
      if (!words && element) {
        if (editorLayers.refuses([element])) return;
        const heavy = (parseInt(getComputedStyle(element).fontWeight, 10) || 400) >= 650;
        if (heavy && !element.style.fontWeight) { showToast(ui('editor.boldByDesign')); return; }   // (a heading: bold already)
        editor.nextLabel = ui(heavy ? 'editor.historyBoldOff' : 'editor.historyBold');
        this.change(() => {
          if (!heavy) element.style.fontWeight = '700';
          else { element.style.removeProperty('font-weight'); if ((parseInt(getComputedStyle(element).fontWeight, 10) || 400) >= 650) element.style.fontWeight = '400'; }
          if (!element.getAttribute('style')) element.removeAttribute('style');
        });
        editor.nextLabel = null;
        showToast(ui(heavy ? 'editor.boldWholeOff' : 'editor.boldWhole'));
        return;
      }
      // words in a text that is bold already (a heading): Bold shows no change, so say what does stand out there
      const selection = window.getSelection(), anchor = selection.anchorNode && (selection.anchorNode.nodeType === Node.ELEMENT_NODE ? selection.anchorNode : selection.anchorNode.parentElement);
      const heavy = !!anchor && !anchor.closest('b, strong') && (parseInt(getComputedStyle(anchor).fontWeight, 10) || 400) >= 650;
      this.formatSelection('b');
      editorCommands.hideTextBar();
      if (heavy) showToast(ui('editor.boldAlready'));
    },
    /** Struck, raised or lowered: the selected words (a toast says when none are). */
    formatSelected(element, kind) {
      if (!this.wordsSelectedIn(element)) { showToast(ui('editor.selectWordsFirst')); return; }
      this.formatSelection(kind); editorCommands.hideTextBar();
    },
    /** Highlight: the selected words, or the whole element in the accent colour (again: its own colour back). */
    accentSelected(element) {
      const words = this.wordsSelectedIn(element);
      if (words || !element) { this.formatSelection('highlight'); editorCommands.hideTextBar(); return; }
      if (editorLayers.refuses([element])) return;   // (a locked element says so itself)
      const on = element.style.color !== 'var(--color-accent)';
      this.change(() => { element.style.color = on ? 'var(--color-accent)' : ''; if (!element.getAttribute('style')) element.removeAttribute('style'); });
      showToast(ui(on ? 'editor.accentWhole' : 'editor.accentWholeOff'));
    },
    /** Plain: the selected words lose their formatting, or the whole element its own colour and weight. */
    plainSelected(element) {
      const words = this.wordsSelectedIn(element);
      if (!words && element && (element.style.color || element.style.fontWeight)) {
        if (editorLayers.refuses([element])) return;
        this.change(() => { element.style.removeProperty('color'); element.style.removeProperty('font-weight'); if (!element.getAttribute('style')) element.removeAttribute('style'); });
        showToast(ui('editor.plainWhole'));
        return;
      }
      if (!words && element) { showToast(ui('editor.plainAlready')); return; }   // (nothing of its own to take away)
      this.formatSelection(null); editorCommands.hideTextBar();
    },
    /** A copy of the element's own animation under a new name, used by this element only. */
    copyAnimation(element) {
      const definitions = editor.animations();
      const name = element.getAttribute('data-animation');
      const named = suffix => animationName(name.slice(0, 40 - suffix.length) + suffix);   // (room for the suffix: a cut-off number would give the same name for ever)
      let copyName = named('-copy');
      for (let n = 2; hasOwn(definitions, copyName); n++) copyName = named('-copy-' + n);
      definitions[copyName] = JSON.parse(JSON.stringify(definitions[name]));
      this.change(() => { editor.saveAnimations(definitions); element.setAttribute('data-animation', copyName); }, { rerender: true });
    },
    /** The row of section colours of a chart: a swatch per series (its colour as drawn); a press opens that section's choices (the theme's chart colours, its own, a colour picker). */
    chartColoursHtml(figure, series) {
      const shown = chartSeriesShown(figure), token = k => ui('editor.chartColourN', { n: k });   // (named by number: the theme's colours have no other name)
      const swatch = (value, s, label, now, extra) => '<button type="button" class="ctl-swatch' + (value ? '' : ' is-none') + '" data-action="chart-colour-set" data-series="' + s + '" data-value="' + escapeHtml(value) + '" style="--swatch: ' + escapeHtml(value ? chartResolve(figure, value) : 'transparent') + '" title="' + escapeHtml(label) + '" aria-label="' + escapeHtml(label) + '" aria-pressed="' + now + '"' + (extra || '') + '></button>';
      return '<div class="editor-field chart-colours"><span data-ui="editor.chartSectionColours"></span><div class="ctl-swatches">' + series.map((item, s) =>
        '<button type="button" class="ctl-swatch" data-action="chart-colour-open" data-series="' + s + '" style="--swatch: ' + escapeHtml(shown[s]) + '" title="' + escapeHtml(item.name) + '" aria-label="' + escapeHtml(ui('editor.chartSectionColour', { name: item.name })) + '" aria-expanded="false"></button>').join('') + '</div>' +
        series.map((item, s) => '<div class="ctl-swatches chart-colour-pop" data-series="' + s + '" hidden role="group" aria-label="' + escapeHtml(ui('editor.chartSectionColour', { name: item.name })) + '">' + swatch('', s, ui('editor.chartColourAuto'), !item.colour) +
          Array.from({ length: 8 }, (x, k) => swatch('var(--chart-' + (k + 1) + ')', s, token(k + 1), item.colour === 'var(--chart-' + (k + 1) + ')')).join('') +
          '<input type="color" class="ctl-custom' + (/^#/.test(item.colour) ? ' is-chosen' : '') + '" data-element-field="chartColour" data-series="' + s + '" value="' + (/^#[0-9a-f]{6}$/i.test(item.colour) ? item.colour : '#4f8cff') + '" title="' + escapeHtml(ui('editor.chartColourChoose')) + '" aria-label="' + escapeHtml(ui('editor.chartColourChoose')) + '"></div>').join('') + '</div>';
    },
    /** Opens the choices of the pressed section (and closes the others). */
    chartColourToggle(button) {
      const open = !button.getAttribute('aria-expanded') || button.getAttribute('aria-expanded') === 'false';
      button.closest('.chart-colours').querySelectorAll('[data-action="chart-colour-open"]').forEach(other => other.setAttribute('aria-expanded', String(open && other === button)));
      button.closest('.chart-colours').querySelectorAll('.chart-colour-pop').forEach(pop => { pop.hidden = !(open && pop.dataset.series === button.dataset.series); });
    },
    /** The colour of section `s` of the chart: written on its header cell (a header row is made when the table has none); '' goes back to the theme's colour. */
    setChartColour(figure, s, colour) {
      let head = Array.from(figure.querySelectorAll('table tr')).find(chartHeaderRow);
      if (!head) {
        const table = figure.querySelector('table');
        head = table.insertBefore(document.createElement('thead'), table.firstChild).appendChild(document.createElement('tr'));
        head.append(document.createElement('th'), ...chartSeriesOf(figure, chartRowsOf(figure)).map(item => Object.assign(document.createElement('th'), { textContent: item.name })));
      }
      const cell = head.querySelectorAll('th')[s + 1];
      if (cell) this.setOrRemove(cell, 'data-colour', chartCleanColour(colour));
    },
    /** Changes the keyframes of the selected element's animation in one undo step (`changeFrames` gets the sorted frames). */
    editKeyframes(changeFrames) {
      const definitions = editor.animations();
      let name = this.selected.getAttribute('data-animation');
      if (!definitions[name] || editorLayers.refuses([this.selected])) return;
      editor.record();
      name = this.ownIfOthersLocked(definitions, this.selected);
      const frames = sortedKeyframes(definitions[name]);
      changeFrames(frames);
      definitions[name].keyframes = frames;
      editor.saveAnimations(definitions);
      editor.changed(editor.selected);
      editor.renderPanel();
    },
    /** The block before `element` among its siblings (speaker notes, drawings and code skipped). */
    previousBlock(element) { let node = element.previousElementSibling; while (node && node.matches('.speaker-notes, svg, style, script')) node = node.previousElementSibling; return node; },
    /** The block after `element` among its siblings (speaker notes, drawings and code skipped). */
    nextBlock(element) { let node = element.nextElementSibling; while (node && node.matches('.speaker-notes, svg, style, script')) node = node.nextElementSibling; return node; },

    /** Bold, italic, accent (amber), a link or plain for the selected words of the text being typed.
        kind: 'b' (bold), 'i' (italic), 's' (struck through), 'highlight' (accent), 'link' (value: the address),
        'marker' (a highlighter stroke), 'size' (value: times bigger, e.g. 1.2 or 1/1.2), 'colour' (value: a CSS colour; '' the text's own) or null (plain). */
    formatSelection(kind, value) {
      const selection = window.getSelection();
      if (!selection.rangeCount || selection.isCollapsed) { showToast(ui('editor.selectWordsFirst')); return; }
      const range = selection.getRangeAt(0);
      const host = (range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE ? range.commonAncestorContainer : range.commonAncestorContainer.parentElement).closest('[contenteditable="true"]');
      if (!host || !this.scene.contains(host)) { showToast(ui('editor.selectWordsFirst')); return; }
      this.recordFormatStep(kind, value);
      if (kind === null) this.clearFormat(range, host);
      else if (kind === 'size' || kind === 'colour') this.formatSpan(kind, value, range, host, selection);
      else this.wrapWords(kind, value, range, host);
      host.normalize();
      this.finishTyping();
    },
    /** One undo step before the first format of this typing, named "Bold", "Text bigger" … when it has a name of its own. */
    recordFormatStep(kind, value) {
      if (this.typingRecorded && Date.now() - this.typedAt > this.typingPauseMs) this.breakTyping(true);   // (round 261: words typed before a pause are their own step; the format is the next one)
      if (this.typingRecorded) return;
      const label = kind === 'size' ? (value > 1 ? 'editor.historyBigger' : 'editor.historySmaller') : { b: 'editor.historyBold', i: 'editor.historyItalic', u: 'editor.historyUnderline', s: 'editor.historyStrike' }[kind];
      const named = label && !editor.nextLabel;   // (the step says "Text bigger" or "Bold", not "Change")
      if (named) editor.nextLabel = ui(label);
      editor.record();
      if (named) editor.nextLabel = null;
      this.typingRecorded = true;
    },
    /** Plain: the bold or accent the words sit in is taken away (with its whole run), else the words themselves lose their formatting. */
    clearFormat(range, host) {
      const start = range.startContainer.nodeType === Node.ELEMENT_NODE ? range.startContainer : range.startContainer.parentElement;
      const wrapper = start.closest('b, strong, i, em, s, u, sup, sub, small, mark, span, a');
      if (wrapper && host.contains(wrapper) && wrapper !== host) {
        wrapper.replaceWith(...wrapper.childNodes);
      } else {
        const words = range.extractContents();   // (only the formatting goes: line breaks and counted numbers stay)
        Array.from(words.querySelectorAll('b, strong, i, em, s, u, sup, sub, small, mark, span:not(.count-up), a')).forEach(part => { if (!part.closest('.count-up')) part.replaceWith(...part.childNodes); });
        range.insertNode(words);
      }
      host.querySelectorAll('span:empty, b:empty, strong:empty, small:empty, em:empty, s:empty, u:empty, sup:empty, sub:empty, a:empty').forEach(empty => empty.remove());
    },
    /** A size or colour of their own: on a span around exactly these words (made once, then changed: the words stay selected for the next click). */
    formatSpan(kind, value, range, host, selection) {
      const element = range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE ? range.commonAncestorContainer : range.commonAncestorContainer.parentElement;
      // (class text-format: the slide's own rules for spans in cards, titles … never reach it, css/05)
      let span = element.closest('span.text-format');
      if (!span || span === host || !host.contains(span) || span.textContent.trim() !== range.toString().trim()) {
        span = document.createElement('span');
        span.className = 'text-format';
        const words = range.extractContents();
        if (kind === 'colour') words.querySelectorAll('span.text-format[style]').forEach(inner => {   // older colours inside: the new one decides (sizes inside stay: they grow along)
          inner.style.removeProperty('color');
          if (!inner.getAttribute('style')) inner.replaceWith(...inner.childNodes);
        });
        span.appendChild(words);
        range.insertNode(span);
      }
      if (kind === 'size') {
        const size = Math.round(clamp((parseFloat(span.style.fontSize) || 1) * value, 0.4, 4) * 100) / 100;
        if (Math.abs(size - 1) < 0.01) span.style.removeProperty('font-size'); else span.style.fontSize = size + 'em';
      } else if (value) span.style.color = value;
      else span.style.removeProperty('color');
      const again = document.createRange();   // the words stay selected: click again
      if (!span.getAttribute('style')) {   // back to the text's own: no span left
        const first = span.firstChild, last = span.lastChild;
        span.replaceWith(...span.childNodes);
        if (first) { again.setStartBefore(first); again.setEndAfter(last); }
      } else again.selectNodeContents(span);
      selection.removeAllRanges();
      selection.addRange(again);
    },
    /** Bold, italic, struck, underlined, raised, lowered, a link, a marker stroke or the accent: the words go into a new element of that kind
        (words already in one link: that link gets the new address, never a link in a link). */
    liftOut(node, outer) {
      for (;;) {
        const level = node.parentElement, rest = document.createRange(), after = level.cloneNode(false);
        rest.setStartAfter(node);
        rest.setEnd(level, level.childNodes.length);
        after.appendChild(rest.extractContents());
        level.after(node);
        if (after.textContent) node.after(after);
        if (!level.textContent) level.remove();
        if (level === outer) return;
        const keep = level.cloneNode(false);   // (the other formatting around the words stays on them)
        keep.append(...node.childNodes);
        node.appendChild(keep);
      }
    },
    wrapWords(kind, value, range, host) {
      const inLink = node => { const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement; const link = element && element.closest('a'); return link && host.contains(link) ? link : null; };
      const oldLink = kind === 'link' && inLink(range.startContainer);
      if (oldLink && oldLink === inLink(range.endContainer)) {
        oldLink.setAttribute('href', value);
        if (value.startsWith('#')) { oldLink.removeAttribute('target'); oldLink.removeAttribute('rel'); }
        else { oldLink.setAttribute('target', '_blank'); oldLink.setAttribute('rel', 'noopener'); }
        return;
      }
      let wrapper;
      if (kind === 'b') wrapper = document.createElement('b');
      else if (kind === 'i') wrapper = document.createElement('em');
      else if (kind === 's') wrapper = document.createElement('s');
      else if (['u', 'sup', 'sub'].includes(kind)) wrapper = document.createElement(kind);   // underlined, raised (m²), lowered (CO₂)
      else if (kind === 'link') {   // opens in a new tab when presenting; only web, mail or a slide of this file (#name)
        wrapper = document.createElement('a');
        wrapper.setAttribute('href', value);
        if (!value.startsWith('#')) { wrapper.setAttribute('target', '_blank'); wrapper.setAttribute('rel', 'noopener'); }
      } else if (kind === 'marker') wrapper = Object.assign(document.createElement('span'), { className: 'marker' });   // a highlighter stroke behind the words (css/05)
      else wrapper = Object.assign(document.createElement('span'), { className: 'highlight' });
      const words = range.extractContents();
      if (kind === 'link') words.querySelectorAll('a').forEach(link => link.replaceWith(...link.childNodes));   // (part of) another link: the new one only
      wrapper.appendChild(words);
      range.insertNode(wrapper);
      const same = { b: 'b, strong', i: 'em, i', s: 's', u: 'u', sup: 'sup', sub: 'sub', link: 'a' }[kind], outer = same && wrapper.parentElement.closest(same);
      if (outer && outer !== host && host.contains(outer)) {   // (already bold, underlined, …: off for these words; a link never goes inside a link)
        this.liftOut(wrapper, outer);
        if (kind !== 'link') wrapper.replaceWith(...wrapper.childNodes);
      }
      if (kind === 'link') host.querySelectorAll('a:empty').forEach(empty => empty.remove());
    },

