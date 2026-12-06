//@ Section 18: editorCanvas methods for Element tab buttons, files, insert a block; editorEffects (Effect fields), first half.
//@ inside: const editorCanvas = { ... } (from 18-canvas-element-2)
//@ uses: editor, escapeHtml, showToast, editorTools, editorLayers, clamp, agenda, editorCanvas, mediaInventory, mediaShrink (from 17-editor-core, 03-helpers, 03c-interface, 19-tools-animations-2, 20-editor-extras, 07-components-media, 18-editor-canvas, 17-editor-links-media, 17-editor-shrink, 07-components-agenda-morph)
//@ where: editor-only
    /* ---- Buttons of the Element tab ---- */
    /** Click `next` and every later click move one up (what shows on them, played media and note lines): room for a new click. */
    makeRoomForClick(next) {
      this.scene.querySelectorAll('[data-reveal-step], [data-play-step]').forEach(node => {
        if (node.closest('.speaker-notes')) return;
        const attribute = node.hasAttribute('data-reveal-step') ? 'data-reveal-step' : 'data-play-step';
        const value = parseInt(node.getAttribute(attribute), 10) || 0;
        if (value >= next) node.setAttribute(attribute, value + 1);
      });
      this.scene.querySelectorAll('.speaker-notes [data-note-step]').forEach(line => { const value = parseInt(line.getAttribute('data-note-step'), 10) || 0; if (value >= next) line.setAttribute('data-note-step', value + 1); });
    },
    runAction(action, button) {
      const element = this.selected;
      const actions = {
        parent: () => { if (element && element.parentElement !== this.scene) this.selectElement(element.parentElement); },
        'select-part': () => {   // a part of the path at the top of the Element tab: that many levels up
          let node = element;
          for (let up = Number(button && button.dataset.depth) || 0; up > 0 && node && node.parentElement && node.parentElement !== this.scene; up--) node = node.parentElement;
          if (node && node !== element) this.selectElement(node);
        },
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
        up: () => { const before = this.previousBlock(element); if (before) this.change(() => before.before(element)); },
        down: () => { const after = this.nextBlock(element); if (after) this.change(() => after.after(element)); },
        duplicate: () => (element && editorTools.group.length < 2 && element.matches('table.data-table :is(tr, td, th, thead, tbody)') ? showToast(ui('editor.tableUseButtons')) : editorTools.group.length > 1 ? editorTools.duplicateGroup() : editorLayers.refusesInto(element) ? null : this.change(() => {
          const copy = editorCanvas.freshCopy(element);
          this.placeBlock(copy, element);
          // Ctrl+D on the copy you just moved: the next one goes as far again (a row or a grid in a few presses)
          const last = this.lastDuplicate, here = { x: this.freeValue(element, '--x'), y: this.freeValue(element, '--y') };
          const step = last && this.isFree(element) && last.slide === (editor.selected && editor.selected.getAttribute('data-name')) && last.path === String(this.selectedPath) ? { x: here.x - last.x, y: here.y - last.y } : null;
          const next = step && { x: Math.round(here.x + step.x), y: Math.round(here.y + step.y) };
          const onSlide = next && next.x >= 0 && next.y >= 0 && next.x + element.offsetWidth <= CONFIG.stage.width && next.y + element.offsetHeight <= CONFIG.stage.height;   // (off the slide: next to it as usual)
          if (onSlide && (step.x || step.y)) ['x', 'y'].forEach(axis => copy.style.setProperty('--' + axis, next[axis] + 'px'));
          else if (this.isFree(copy)) editorTools.moveOffOthers(copy);   // visible next to the original
          this.selected = copy;
          this.duplicateFrom = this.isFree(element) ? here : null;
        }, { rerender: true, appear: true })),
        delete: () => {
          if (element && element.matches('table.data-table tr')) { this.editTable('remove-row'); return; }   // a row: − Row
          if (element && element.matches('table.data-table :is(td, th)')) {   // a cell: its text goes (the table keeps its shape)
            this.change(() => { element.textContent = ''; });
            return;
          }
          if (!element || editorLayers.refusesRemoval([element])) return;
          if (!editor.nextLabel || editor.nextLabel === ui('cmd.delete')) editor.nextLabel = ui('editor.historyDelete', { what: editorTools.labelOf(element) });   // ("Deleted “The numbers”")
          const leave = this.leaving([element]);
          this.change(() => { element.remove(); this.selected = null; }, { rerender: true });
          this.selectElement(null);
          leave();
          showToast(ui('editor.deletedUndo'));   // (how to get it back)
        },
        'fill-placeholder': () => this.fillPlaceholder(element && element.closest('.image-placeholder')),
        'insert-date': () => this.insertDate(),
        'anim-after-previous': () => this.startAfterPrevious(element),
        'image-circle': () => editorCommands.applySetting('element', 'data-tool-field', 'borderRadius', '50%'),   // the same as Corners › Circle, lower in the panel
        'replace-image': () => this.pickFile('image/*', file => this.replaceMedia(element.matches('img') ? element : element.querySelector('img'), file)),
        'replace-video': () => this.pickFile('video/mp4,video/webm', file => this.replaceMedia(element.matches('video') ? element : element.querySelector('video'), file)),
        'replace-sound': () => this.pickFile('audio/*', file => this.replaceMedia(element.querySelector('audio'), file)),
        'device-screen': () => this.pickFile('image/*,video/mp4,video/webm', file => this.readFile(file, dataUrl => this.useDeviceScreen(element, file, dataUrl), { kind: 'device-screen', slide: editor.selected.getAttribute('data-name') })),
        captions: () => editorCaptions.choose(editorCaptions.mediaOf(element)),
        'captions-remove': () => editorCaptions.remove(editorCaptions.mediaOf(element)),
        'captions-edit': () => captionEditor.open(editorCaptions.mediaOf(element)),   // (round 23A)
        insert: () => this.insertBlock(editor.element.querySelector('[data-insert-kind]').value),
        bold: () => {
          // no words selected: the whole element bold (again: not bold), as Highlight does for its colour (v214)
          const picked = window.getSelection();
          const words = picked.rangeCount && !picked.isCollapsed && element && element.contains(picked.getRangeAt(0).commonAncestorContainer);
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
        accent: () => {
          // words selected in it: those words; none: the whole element in the accent colour (again: its own colour back)
          const selection = window.getSelection();
          const words = selection.rangeCount && !selection.isCollapsed && element && element.contains(selection.getRangeAt(0).commonAncestorContainer);
          if (words || !element) { this.formatSelection('highlight'); editorCommands.hideTextBar(); return; }
          if (editorLayers.refuses([element])) return;   // (a locked element says so itself)
          const on = element.style.color !== 'var(--color-accent)';
          this.change(() => { element.style.color = on ? 'var(--color-accent)' : ''; if (!element.getAttribute('style')) element.removeAttribute('style'); });
          showToast(ui(on ? 'editor.accentWhole' : 'editor.accentWholeOff'));
        },
        plain: () => {
          // no words selected: the whole element's own colour and weight back (what Bold and Highlight did to all of it)
          const picked = window.getSelection();
          const words = picked.rangeCount && !picked.isCollapsed && element && element.contains(picked.getRangeAt(0).commonAncestorContainer);
          if (!words && element && (element.style.color || element.style.fontWeight)) {
            if (editorLayers.refuses([element])) return;
            this.change(() => { element.style.removeProperty('color'); element.style.removeProperty('font-weight'); if (!element.getAttribute('style')) element.removeAttribute('style'); });
            showToast(ui('editor.plainWhole'));
            return;
          }
          if (!words && element) { showToast(ui('editor.plainAlready')); return; }   // (nothing of its own to take away)
          this.formatSelection(null); editorCommands.hideTextBar();
        },
        'add-keyframe': () => this.editKeyframes(frames => {
          const last = frames[frames.length - 1];
          const previous = frames[frames.length - 2] || last;
          frames.splice(frames.length - 1, 0, Object.assign({}, last, { at: Math.round((previous.at + last.at) / 2) }));
        }),
        'remove-keyframe': () => this.editKeyframes(frames => { if (frames.length > 2) frames.splice(Number(button.dataset.index), 1); }),
        'preview-animation': () => this.previewAnimation(),
        'copy-animation': () => {
          const definitions = editor.animations();
          const name = element.getAttribute('data-animation');
          let copyName = animationName(name + '-copy');
          for (let n = 2; hasOwn(definitions, copyName); n++) copyName = animationName(name + '-copy-' + n);
          definitions[copyName] = JSON.parse(JSON.stringify(definitions[name]));
          this.change(() => { editor.saveAnimations(definitions); element.setAttribute('data-animation', copyName); }, { rerender: true });
        },
      };
      if (element && ['up', 'down'].includes(action) && editorLayers.refuses([element])) return;   // locked in the Layers tab
      if (actions[action] && (element || action === 'insert' || action === 'insert-date')) runSafely('editor: ' + action, actions[action]);   // (these need no selection)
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
    editKeyframes(changeFrames) {
      const definitions = editor.animations();
      const name = this.selected.getAttribute('data-animation');
      if (!definitions[name]) return;
      editor.record();
      const frames = sortedKeyframes(definitions[name]);
      changeFrames(frames);
      definitions[name].keyframes = frames;
      editor.saveAnimations(definitions);
      editor.changed(editor.selected);
      editor.renderPanel();
    },
    previousBlock(element) { let node = element.previousElementSibling; while (node && node.matches('.speaker-notes, svg, style, script')) node = node.previousElementSibling; return node; },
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
      if (!this.typingRecorded) {
        const label = kind === 'size' ? (value > 1 ? 'editor.historyBigger' : 'editor.historySmaller') : { b: 'editor.historyBold', i: 'editor.historyItalic', u: 'editor.historyUnderline', s: 'editor.historyStrike' }[kind];
        const named = label && !editor.nextLabel;   // (the step says "Text bigger" or "Bold", not "Change")
        if (named) editor.nextLabel = ui(label);
        editor.record();
        if (named) editor.nextLabel = null;
        this.typingRecorded = true;
      }
      if (kind === null) {
        // the bold or accent the words sit in is taken away (with its whole run), then the words themselves
        const start = range.startContainer.nodeType === Node.ELEMENT_NODE ? range.startContainer : range.startContainer.parentElement;
        const wrapper = start.closest('b, strong, i, em, s, u, sup, sub, small, mark, span, a');
        if (wrapper && host.contains(wrapper) && wrapper !== host) {
          wrapper.replaceWith(...wrapper.childNodes);
        } else {
          const text = range.toString();
          range.deleteContents();
          range.insertNode(document.createTextNode(text));
        }
        host.querySelectorAll('span:empty, b:empty, strong:empty, small:empty, em:empty, s:empty, u:empty, sup:empty, sub:empty, a:empty').forEach(empty => empty.remove());
      } else if (kind === 'size' || kind === 'colour') {
        // a size or colour of their own: on a span around exactly these words (made once, then changed: the words stay selected for the next click)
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
      } else {
        const inLink = node => { const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement; const link = element && element.closest('a'); return link && host.contains(link) ? link : null; };
        const oldLink = kind === 'link' && inLink(range.startContainer);
        if (oldLink && oldLink === inLink(range.endContainer)) {   // words in a link already: that link gets the new address (never a link in a link)
          oldLink.setAttribute('href', value);
          if (value.startsWith('#')) { oldLink.removeAttribute('target'); oldLink.removeAttribute('rel'); }
          else { oldLink.setAttribute('target', '_blank'); oldLink.setAttribute('rel', 'noopener'); }
          host.normalize();
          this.finishTyping();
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
        if (kind === 'link') host.querySelectorAll('a:empty').forEach(empty => empty.remove());
      }
      host.normalize();
      this.finishTyping();
    },

    /* ---- Files: images, videos, the logo ---- */
    pickFile(accept, onFile) {
      const picker = document.createElement('input');
      picker.type = 'file';
      picker.accept = accept;
      picker.addEventListener('change', () => { if (picker.files[0]) onFile(picker.files[0]); });
      picker.click();
    },
    /** A chosen file becomes a data URL in the ASSETS block of the model; the element names it. `replay` ({ kind, slide, ... },
        see replayImport) says where it goes: a file that finishes while a Save reloads the page is kept and put there after it. */
    readFile(file, onDataUrl, replay) {
      if (file.size > CONFIG.editor.largeFileBytes && !askToConfirm(ui('editor.largeFile', { size: Math.round(file.size / 1048576) }))) return;
      const reader = new FileReader();
      const take = () => editor.whenModelFree().then(free => {   // (not while a save writes)
        if (free) onDataUrl(reader.result);
        else editorHeldImports.hold(replay, file.name, reader.result);   // the page reloads: kept for after it
      });
      // a picture this browser cannot show (an iPhone HEIC, a damaged PNG) is refused with a message: the placeholder or old picture stays
      reader.onload = () => { if (this.isPictureFile(file)) this.decodePicture(reader.result).then(shown => { if (shown) take(); }); else take(); };
      reader.onerror = () => showToast(ui('editor.pictureCannotShow'));
      reader.readAsDataURL(file);
    },
    /** True for a file that is a picture by its type or its name (also a HEIC the browser gives no type). */
    isPictureFile(file) {
      return /^image\//i.test(file.type || '') || /\.(png|jpe?g|gif|webp|avif|bmp|svg|heic|heif|tiff?)$/i.test(file.name || '');
    },
    /** Decodes a picture once: true when this browser can show it; false (and a message) when it cannot. */
    decodePicture(dataUrl) {
      const probe = new Image();
      probe.src = dataUrl;
      return probe.decode().then(() => probe.naturalWidth > 0, () => false).then(shown => {
        if (!shown) showToast(ui('editor.pictureCannotShow'));
        return shown;
      });
    },
    /** A file held over a Save's reload ({ kind, slide, fileName, dataUrl, ... }, editorHeldImports) goes where it was meant, one undo
        step. False when that place is gone (the slide, the picture or the file's name changed): the person picks it again. */
    replayImport(entry) {
      const slide = entry.slide ? editor.modelScenes().find(scene => scene.getAttribute('data-name') === entry.slide) : null;
      if (entry.slide) {
        if (!slide) return false;
        if (editor.selected !== slide) editor.select(slide);
      }
      const file = { name: entry.fileName }, dataUrl = entry.dataUrl;
      const places = entry.tag ? Array.from(this.scene ? this.scene.querySelectorAll(entry.tag) : []) : [];
      const target = places[entry.index];
      switch (entry.kind) {
        case 'replace-everywhere': if (!hasOwn(editor.modelAssets(), entry.name)) return false; mediaInventory.replaceEverywhere(entry.name, dataUrl); return true;
        case 'relink': mediaInventory.relink(entry.name, dataUrl); return true;
        case 'replace-media': if (!target || (target.getAttribute('data-asset') || '') !== entry.asset) return false; this.useReplacementMedia(target, file, dataUrl, entry.captions ? { mode: entry.captions, fileName: entry.captionFile, cues: entry.captionCues } : undefined); return true;
        case 'logo': if (!editor.modelStage().querySelector(':scope > .logo img')) return false; this.useLogoFile(dataUrl); return true;
        case 'placeholder': if (!target) return false; this.useForPlaceholder(target, file, dataUrl); return true;
        case 'insert-media': this.insertMediaFile(entry.media, file, dataUrl, () => this.newBlock(entry.media)); return true;
        case 'background': editorTools.setBackgroundPicture(editor.selected, dataUrl); return true;
        case 'background-video': editorTools.setBackgroundVideo(editor.selected, dataUrl, entry.size); return true;
        case 'paste': editorTools.pasteImageData(file, dataUrl); return true;
        default: return false;
      }
    },
    /** The replay of a media element on the slide: which one it is among its kind (a picture: img) and what it shows now. */
    /** A screenshot or clip becomes the screen of the device around `element` (one undo step): of both screens, or of the one the
        selection is in. A picture scrolls as the drawn page did; a clip fills the screen and loops without sound with the slide. */
    useDeviceScreen(element, file, dataUrl) {
      const device = element && (element.closest('.fx-device') || element.querySelector('.fx-device'));
      if (!device) return;
      const isClip = /^data:video\//i.test(dataUrl), only = element.closest('.fx-laptop, .fx-phone-wrap');
      const put = () => this.change(() => {
        const assets = editor.modelAssets();
        const name = addAsset(assets, dataUrl, editor.selected.getAttribute('data-name') + '-screen-' + file.name.replace(/\.[^.]+$/, ''));
        writeAssetsOf(editor.model, assets);
        Array.from(device.querySelectorAll('.fx-screen')).filter(screen => !only || only.contains(screen)).forEach(screen => {
          const page = screen.ownerDocument.createElement(isClip ? 'video' : 'img');
          page.className = isClip ? 'fx-page slide-video' : 'fx-page';
          page.setAttribute('data-asset', name);
          page.setAttribute('src', dataUrl);
          if (isClip) ['muted', 'loop', 'playsinline'].forEach(flag => page.setAttribute(flag, '')); else page.setAttribute('alt', '');
          if (isClip) page.setAttribute('preload', 'auto');
          screen.replaceChildren(page);
        });
      }, { rerender: true });
      if (isClip) put(); else this.decodePicture(dataUrl).then(shown => { if (shown) put(); });
    },
    mediaReplay(media) {
      const tag = media.tagName.toLowerCase();
      return { kind: 'replace-media', slide: editor.selected.getAttribute('data-name'), tag, index: Array.from(this.scene.querySelectorAll(tag)).indexOf(media), asset: media.getAttribute('data-asset') || '' };
    },
    replaceMedia(media, file) {
      if (!media) return;
      const hasCaptions = media.matches('video, audio') && !!media.querySelector(':scope > track[data-asset]');
      if (!hasCaptions) { this.readFile(file, dataUrl => this.useReplacementMedia(media, file, dataUrl), this.mediaReplay(media)); return; }
      // the old clip has captions: keep them, choose new ones, or clear them (asked first; the clip and the captions are one undo step)
      this.askCaptionsOfReplaced(media, captions => {
        const replay = Object.assign(this.mediaReplay(media), { captions: captions.mode, captionFile: captions.fileName || '', captionCues: captions.cues || null });
        this.readFile(file, dataUrl => this.useReplacementMedia(media, file, dataUrl, captions), replay);
      });
    },
    /** A clip with captions is replaced: Keep, Choose new captions or Remove. `done` gets { mode: 'keep' | 'replace' | 'clear', fileName, cues }; closing the window cancels. */
    askCaptionsOfReplaced(media, done) {
      const dialog = editor.openDialog(ui('editor.captionsOldTitle'), { icon: 'alert' });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '';
      const note = document.createElement('p');
      note.className = 'editor-note';
      note.style.gridColumn = '1 / -1';
      note.textContent = ui('editor.captionsOldNote');
      const buttons = document.createElement('div');
      buttons.className = 'editor-buttons';
      buttons.style.gridColumn = '1 / -1';
      const choose = (mode, file) => {
        if (mode !== 'replace') { editor.closeDialog(); done({ mode }); return; }
        if (file.size > mediaCaptions.MAX_BYTES) { showToast(ui('editor.captionsTooBig', { file: file.name })); return; }
        file.text().then(text => {
          const cues = mediaCaptions.parse(text);
          if (!cues.length) { showToast(ui('editor.captionsEmpty', { file: file.name })); return; }
          editor.closeDialog();
          done({ mode, fileName: file.name, cues });
        }).catch(() => showToast(ui('editor.captionsEmpty', { file: file.name })));
      };
      [['keep', 'editor.captionsOldKeep'], ['replace', 'editor.captionsOldNew'], ['clear', 'editor.captionsOldClear']].forEach(([mode, key]) => {
        const button = document.createElement('button');
        button.dataset.captionsChoice = mode;
        button.classList.toggle('is-primary', mode === 'keep');   // (the safe choice)
        button.textContent = ui(key);
        // (the new captions file is asked for straight from this click)
        button.addEventListener('click', () => { if (mode === 'replace') this.pickFile('.vtt,.srt,text/vtt,application/x-subrip,text/plain', file => choose(mode, file)); else choose(mode); });
        buttons.appendChild(button);
      });
      grid.append(note, buttons);
    },
    /** The new file becomes the picture or video of `media` (one undo step). `captions` (a clip that had captions): { mode: 'keep' | 'replace' | 'clear', fileName, cues }.
        A picture is decoded first, so its frame can fit the slide inside the same step; one over largePictureBytes offers Make smaller…. */
    useReplacementMedia(media, file, dataUrl, captions) {
      if (!media.matches('img')) { this.applyReplacement(media, file, dataUrl, captions); return; }
      this.decodePicture(dataUrl).then(shown => {
        if (!shown || !media.isConnected) return;
        this.applyReplacement(media, file, dataUrl, captions);
        mediaShrink.offerFor(dataUrl);
      });
    },
    applyReplacement(media, file, dataUrl, captions) {
      const isPicture = media.matches('img');
      const crossfade = isPicture ? this.crossfadeFrom(media) : () => {};
      const fitted = !this.contentOverflows();   // (a slide that was too full already keeps the picture's width)
      const fresh = media.getAttribute('data-asset') === 'img/placeholder.svg';   // (a newly inserted picture, not one already chosen)
      const ownAlt = isPicture && !this.altIsFileName(media);   // (an alt the author wrote stays; one made from the old file's name follows the new file)
      const joins = fresh && editor.history[editor.history.length - 1] === this.placeholderStep;   // (Insert › Picture: the file joins the insert's undo step)
      this.change(() => {
        const assets = editor.modelAssets();
        const name = addAsset(assets, dataUrl, editor.selected.getAttribute('data-name') + '-' + file.name.replace(/\.[^.]+$/, ''));
        writeAssetsOf(editor.model, assets);
        media.setAttribute('data-asset', name);
        media.setAttribute('src', dataUrl);
        if (isPicture && !ownAlt) media.setAttribute('alt', this.altOfFile(file));
        if (isPicture) {   // the old picture's crop, zoom and shape do not fit the new one
          ['object-view-box', '--view-box', 'aspect-ratio'].forEach(property => media.style.removeProperty(property));
          media.removeAttribute('data-crop');
          if (!media.getAttribute('style')) media.removeAttribute('style');
        }
        media.removeAttribute('data-asset-poster');   // the old video's still picture would not match
        media.removeAttribute('poster');
        if (captions && captions.mode === 'clear') media.querySelectorAll(':scope > track').forEach(old => old.remove());
        if (captions && captions.mode === 'replace' && Array.isArray(captions.cues)) editorCaptions.setTrack(media, captions.fileName || 'captions.vtt', captions.cues);
        const frame = isPicture && media.closest('.image-frame');
        if (frame && ((fresh && this.isFree(frame)) || (fitted && frame.parentElement.matches('.content')))) this.fitNewPicture(frame);   // (a new free one: kept on the slide, at most half its height; one the person placed stays as it is)
      }, { rerender: true, join: joins });
      crossfade();
    },
    /** A replaced picture crossfades: call this before the change; the function it gives back, after the redraw, lays a copy of the
        old picture over the new one and fades it out while the new one fades in (a copy only on the canvas: cleanCopy drops data-fx-runtime). */
    crossfadeFrom(image) {
      if (motion.reduced || !this.scene) return () => {};
      const index = Array.from(this.scene.querySelectorAll('img')).indexOf(image), box = this.boxInStage(image), look = getComputedStyle(image);
      const ghost = image.cloneNode(true);
      Object.assign(ghost.style, { position: 'absolute', margin: '0', left: box.left + 'px', top: box.top + 'px', width: box.width + 'px', height: box.height + 'px', objectFit: look.objectFit, objectPosition: look.objectPosition, borderRadius: look.borderRadius, pointerEvents: 'none' });
      ghost.setAttribute('data-fx-runtime', '');
      ghost.setAttribute('aria-hidden', 'true');
      ghost.classList.remove('is-editor-selected');
      return () => {
        const fresh = this.scene && this.scene.querySelectorAll('img')[index];
        if (!fresh) return;
        this.scene.appendChild(ghost);
        const timing = { duration: 420, easing: 'cubic-bezier(.4,0,.2,1)' };
        ghost.animate([{ opacity: 1 }, { opacity: 0 }], Object.assign({ fill: 'forwards' }, timing)).onfinish = () => ghost.remove();
        fresh.animate([{ opacity: 0 }, { opacity: 1 }], timing);
      };
    },
    replaceLogo(file) {
      this.readFile(file, dataUrl => this.useLogoFile(dataUrl), { kind: 'logo' });
    },
    useLogoFile(dataUrl) {
      editor.edit(() => {
        const assets = editor.modelAssets();
        const name = addAsset(assets, dataUrl, 'logo');
        writeAssetsOf(editor.model, assets);
        const logo = editor.modelStage().querySelector(':scope > .logo img');
        if (logo) { logo.setAttribute('data-asset', name); logo.removeAttribute('src'); }
      }, { node: editor.modelStage().querySelector(':scope > .logo') });
    },

    /* ---- Insert a block ---- */
    blockHtml(kind, at) {
      const free = editorTools.freeBlockHtml(kind, at);   // text box and shapes: placed freely (at a point, or in the middle)
      if (free) return free;
      const order = this.nextOrder();
      const reveal = n => 'class="reveal" style="--order:' + (order + n) + '"';
      const fromTemplate = (templateName, selector) => {
        const template = editor.templateScenes().find(scene => scene.getAttribute('data-name') === templateName);
        const block = template && template.querySelector(selector);
        return block ? block.outerHTML : '';
      };
      const allSlides = editor.modelScenes(), after = allSlides.slice(allSlides.indexOf(editor.selected) + 1);
      const otherSlides = (after.length ? after : allSlides.filter(scene => scene !== editor.selected)).slice(0, 3);   // (the slides that follow the agenda)
      const blocks = {
        heading: '<h2 ' + reveal(0) + '>' + escapeHtml(ui('editor.newHeading')) + '</h2>',
        text: '<p class="subtitle reveal" style="--order:' + order + '">' + escapeHtml(ui('editor.newText')) + '</p>',
        eyebrow: '<div class="eyebrow reveal" style="--order:' + order + '">' + escapeHtml(ui('editor.newEyebrow')) + '</div>',
        list: '<ul class="big-list">' + [0, 1, 2].map(n => '<li ' + reveal(n) + '>' + escapeHtml(ui('editor.newPoint', { number: n + 1 })) + '</li>').join('') + '</ul>',
        cards: '<div class="cards">' + [0, 1, 2].map(n => '<div class="card ' + 'reveal" style="--order:' + (order + n) + '"><b>' + escapeHtml(ui('editor.newCardTitle')) + '</b><span>' + escapeHtml(ui('editor.newCardText')) + '</span></div>').join('') + '</div>',
        numbers: '<div class="stats">' + [42, 7, 98].map((value, n) => '<div class="stat ' + (n === 0 ? 'key-figure ' : '') + 'reveal" style="--order:' + (order + n) + '"><div class="stat-value"><span class="count-up" data-to="' + value + '">' + value + '</span></div><div class="stat-label">' + escapeHtml(ui('editor.newNumberLabel')) + '</div></div>').join('') + '</div>',
        chart: fromTemplate('template-chart', '.chart').replace(/ data-unit="[^"]*"/, ''),   // (no unit: plain numbers stay plain; Unit adds one)
        columns: '<div class="columns">' + [0, 1].map(n => '<div class="column reveal" style="--order:' + (order + n) + '"><h3>' + escapeHtml(ui('editor.newColumnTitle', { number: n + 1 })) + '</h3><p>' + escapeHtml(ui('editor.newColumnText')) + '</p></div>').join('') + '</div>',
        steps: '<ol class="process-steps">' + [1, 2, 3, 4].map(n => '<li class="reveal" style="--order:' + (order + n - 1) + '"><b>' + escapeHtml(ui('editor.newStep', { number: n })) + '</b><span>' + escapeHtml(ui('editor.newStepText')) + '</span></li>').join('') + '</ol>',
        roadmap: '<ol class="roadmap">' + [['Q1', 1], ['Q2', 2], ['Q3', 3], ['Q4', 4]].map(([when, n]) => '<li class="reveal" style="--order:' + (order + n - 1) + '"><time>' + when + '</time><b>' + escapeHtml(ui('editor.newMilestone', { number: n })) + '</b><span>' + escapeHtml(ui('editor.newStepText')) + '</span></li>').join('') + '</ol>',
        ring: '<div class="progress-ring reveal" style="--order:' + order + '; --value: 70"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="ring-track" cx="60" cy="60" r="52" pathLength="100"/>' +
          '<circle class="ring-fill" cx="60" cy="60" r="52" pathLength="100" stroke-dasharray="70 100"/></svg><span class="progress-value" data-no-edit>70 %</span><span class="progress-label">' + escapeHtml(ui('editor.newProgressLabel')) + '</span></div>',
        table: '<table class="data-table reveal" style="--order:' + order + '"><thead><tr>' + [1, 2, 3].map(n => '<th>' + escapeHtml(ui('editor.newColumn', { number: n })) + '</th>').join('') + '</tr></thead><tbody>' +
          [1, 2].map(row => '<tr>' + [1, 2, 3].map(n => '<td>' + escapeHtml(ui(n === 1 ? 'editor.newRow' : 'editor.newCell', { number: row })) + '</td>').join('') + '</tr>').join('') + '</tbody></table>',
        progress: '<div class="progress reveal" style="--order:' + order + '; --value: 70%"><span class="progress-label">' + escapeHtml(ui('editor.newProgressLabel')) + '</span>' +
          '<span class="progress-track"><span class="progress-fill"></span></span><span class="progress-value" data-no-edit>70 %</span></div>',   // (the number follows Filled (%), Element tab)
        quote: '<blockquote class="quote reveal" style="--order:' + order + '">' + escapeHtml(ui('editor.newQuote')) + '</blockquote>',
        qr: fromTemplate('template-qr', '.qr-block'),
        break: fromTemplate('template-break', '.break-timer'),
        agenda: '<div class="agenda">' + otherSlides.map((scene, n) => '<button class="agenda-item reveal" style="--order:' + (order + n) + '" data-goto="' + escapeHtml(scene.getAttribute('data-name')) + '"><span class="agenda-number">' +
          String(n + 1).padStart(2, '0') + '</span><b>' + escapeHtml(scene.getAttribute('data-title') || '') + '</b><small>' + escapeHtml(ui('editor.newAgendaNote')) + '</small></button>').join('') + '</div>',
        image: '<div class="image-frame reveal" style="--order:' + order + '; width: 50%"><img data-asset="img/placeholder.svg" style="aspect-ratio: auto 1600 / 1000" alt=""></div>',
        video: '<div class="video-frame reveal" style="--order:' + order + '" data-hint="' + escapeHtml(ui('editor.newVideoHint')) + '"><video class="slide-video" data-asset="" muted playsinline preload="auto"></video></div>',   // (data-hint: the words under the play button)
        // a sound: a speaker with its name (the file's name, can be typed over); it plays with the slide or on a click (section 7)
        sound: '<div class="sound-badge reveal" style="--order:' + order + '"><span class="sound-icon" aria-hidden="true">🔊</span><span class="sound-name">' + escapeHtml(ui('editor.blockSound').replace(/…$/, '')) + '</span><audio class="slide-audio" data-asset="" preload="auto"></audio></div>',
      };
      return blocks[kind] || '';
    },
