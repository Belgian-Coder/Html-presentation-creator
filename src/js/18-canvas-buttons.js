//@ Section 18: editorCanvas methods for Element tab buttons, files, insert a block; editorEffects (Effect fields). Closes `editorCanvas`.
//@ inside: const editorCanvas = { ... } (from 18-canvas-element; the object ends here)
//@ uses: editor, escapeHtml, showToast, editorTools, editorLayers, clamp, agenda, editorCanvas, mediaInventory, mediaShrink (from 17-editor-core, 03-helpers, 19-tools-animations, 20-editor-extras, 07-components-media, 18-editor-canvas, 17-editor-links-media, 17-editor-shrink)
//@ where: editor-only
    /* ---- Buttons of the Element tab ---- */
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
            this.change(() => {
              if (!heavy) element.style.fontWeight = '700';
              else { element.style.removeProperty('font-weight'); if ((parseInt(getComputedStyle(element).fontWeight, 10) || 400) >= 650) element.style.fontWeight = '400'; }
              if (!element.getAttribute('style')) element.removeAttribute('style');
            });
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
      if (!this.typingRecorded) { editor.record(); this.typingRecorded = true; }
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
      reader.onload = () => editor.whenModelFree().then(free => {   // (not while a save writes)
        if (free) onDataUrl(reader.result);
        else editorHeldImports.hold(replay, file.name, reader.result);   // the page reloads: kept for after it
      });
      reader.readAsDataURL(file);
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
        case 'paste': editorTools.pasteImageData(file, dataUrl); return true;
        default: return false;
      }
    },
    /** The replay of a media element on the slide: which one it is among its kind (a picture: img) and what it shows now. */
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
    /** The new file becomes the picture or video of `media` (one undo step). `captions` (a clip that had captions): { mode: 'keep' | 'replace' | 'clear', fileName, cues }. */
    useReplacementMedia(media, file, dataUrl, captions) {
      const crossfade = media.matches('img') ? this.crossfadeFrom(media) : () => {};
      const index = this.scene ? Array.from(this.scene.querySelectorAll('img')).indexOf(media) : -1;
      this.change(() => {
        const assets = editor.modelAssets();
        const name = addAsset(assets, dataUrl, editor.selected.getAttribute('data-name') + '-' + file.name.replace(/\.[^.]+$/, ''));
        writeAssetsOf(editor.model, assets);
        media.setAttribute('data-asset', name);
        media.setAttribute('src', dataUrl);
        media.removeAttribute('data-asset-poster');   // the old video's still picture would not match
        media.removeAttribute('poster');
        if (captions && captions.mode === 'clear') media.querySelectorAll(':scope > track').forEach(old => old.remove());
        if (captions && captions.mode === 'replace' && Array.isArray(captions.cues)) editorCaptions.setTrack(media, captions.fileName || 'captions.vtt', captions.cues);
      }, { rerender: true });
      crossfade();
      if (media.matches('img')) this.refitPicture(index, file.size);
      const image = media.matches('img') && this.selected && (this.selected.matches('img') ? this.selected : this.selected.querySelector('img'));
      if (image && !image.complete) image.addEventListener('load', () => this.drawSelection(), { once: true });   // (the outline was drawn around the picture before it had its size)
    },
    /** A chosen picture (the index-th on the slide) once it is decoded: its frame fits the slide again (no new undo step: it belongs
        to the choosing), and one over largePictureBytes offers Make smaller…. */
    refitPicture(index, bytes) {
      const image = this.scene && this.scene.querySelectorAll('img')[index];
      const offer = () => { if (bytes > CONFIG.editor.largePictureBytes) showToast(ui('editor.pictureBig', { size: (bytes / 1048576).toFixed(1) }), null, { label: ui('editor.pictureBigShrink'), run: () => { mediaInventory.open(); mediaShrink.open(); } }); };
      if (!image) { offer(); return; }
      image.decode().then(() => {
        const frame = image.closest('.image-frame');
        if (!frame || !image.isConnected || this.isFree(frame) || !frame.parentElement.matches('.content')) return;
        const before = frame.style.width;
        this.fitNewPicture(frame);
        if (frame.style.width === before) return;
        this.writeBack();
        this.drawSelection(); editor.renderSlideList(); editor.renderPanel();
        editorCommands.checkOverflow();
      }).catch(() => {}).then(offer);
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
        image: '<div class="image-frame reveal" style="--order:' + order + '; width: 50%"><img data-asset="img/placeholder.svg" style="aspect-ratio: auto 1600 / 1000" alt="' + escapeHtml(ui('editor.newImageAlt')) + '"></div>',
        video: '<div class="video-frame reveal" style="--order:' + order + '" data-hint="' + escapeHtml(ui('editor.newVideoHint')) + '"><video class="slide-video" data-asset="" muted playsinline preload="auto"></video></div>',   // (data-hint: the words under the play button)
        // a sound: a speaker with its name (the file's name, can be typed over); it plays with the slide or on a click (section 7)
        sound: '<div class="sound-badge reveal" style="--order:' + order + '"><span class="sound-icon" aria-hidden="true">🔊</span><span class="sound-name">' + escapeHtml(ui('editor.blockSound').replace(/…$/, '')) + '</span><audio class="slide-audio" data-asset="" preload="auto"></audio></div>',
      };
      return blocks[kind] || '';
    },
    /** + / − row or column of the table the selection is in (after / at the selected cell; else at the end). One undo step;
        a table keeps its heading row, one row and one column. */
    editTable(what) {
      const element = this.selected;
      const table = element && element.closest('table.data-table');
      if (!table || editorLayers.refuses([table])) return;
      const cell = element.closest('td, th'), row = element.closest('tr');   // a cell, a row (Alt+↑), or the table: at its end
      const rows = Array.from(table.rows), bodyRows = Array.from(table.tBodies[0] ? table.tBodies[0].rows : []);
      const rowIndex = row ? rows.indexOf(row) : rows.length - 1, columnIndex = cell ? cell.cellIndex : rows[0].cells.length - 1;
      const columns = rows[0] ? rows[0].cells.length : 0;
      if (what === 'remove-row' && (bodyRows.length < 2 || rowIndex < 1)) { showToast(ui('editor.tableKeepRow')); return; }
      if (what === 'remove-column' && columns < 2) { showToast(ui('editor.tableKeepColumn')); return; }
      this.change(() => {
        let next = null;   // the cell selected afterwards
        if (what === 'add-row') {
          const after = rowIndex < 1 ? bodyRows[0] && bodyRows[0].previousElementSibling : rows[rowIndex];
          const row = document.createElement('tr');
          for (let i = 0; i < columns; i++) { const td = document.createElement('td'); row.appendChild(td); }
          if (after && after.parentElement === table.tBodies[0]) after.after(row); else table.tBodies[0].prepend(row);
          // it appears like the row before it (or the first one): on the next click (the later clicks move up), or rising in after it
          const like = row.previousElementSibling || row.nextElementSibling;
          const step = like ? revealStepOf(like) : 0;
          if (step) {
            const next = row.previousElementSibling ? step + 1 : step;
            this.scene.querySelectorAll('[data-reveal-step], [data-play-step]').forEach(node => {
              if (node.closest('.speaker-notes')) return;
              const attribute = node.hasAttribute('data-reveal-step') ? 'data-reveal-step' : 'data-play-step';
              const value = parseInt(node.getAttribute(attribute), 10) || 0;
              if (value >= next) node.setAttribute(attribute, value + 1);
            });
            this.scene.querySelectorAll('.speaker-notes [data-note-step]').forEach(line => { const value = parseInt(line.getAttribute('data-note-step'), 10) || 0; if (value >= next) line.setAttribute('data-note-step', value + 1); });
            this.setAppear(row, 'click');
            row.setAttribute('data-reveal-step', next);
          } else if (like && like.classList.contains('reveal')) {
            this.setAppear(row, 'slide');
            row.style.setProperty('--order', clamp((parseFloat(like.style.getPropertyValue('--order')) || 0) + (row.previousElementSibling ? 1 : 0), 0, 40));
          }
          next = row.cells[Math.max(0, columnIndex)];
        } else if (what === 'add-column') {
          rows.forEach(row => {
            const fresh = document.createElement(row.parentElement.tagName === 'THEAD' ? 'th' : 'td');
            fresh.textContent = row.parentElement.tagName === 'THEAD' ? ui('editor.newColumn', { number: columns + 1 }) : '';
            const at = row.cells[Math.min(columnIndex, row.cells.length - 1)];
            if (at) at.after(fresh); else row.appendChild(fresh);
            if (row === rows[rowIndex]) next = fresh;
          });
        } else if (what === 'remove-row') {
          const row = rows[rowIndex];
          const neighbour = row.nextElementSibling || row.previousElementSibling;
          row.remove();
          next = neighbour && neighbour.cells[Math.min(columnIndex, neighbour.cells.length - 1)];
        } else {
          rows.forEach(row => { if (row.cells[columnIndex]) row.cells[columnIndex].remove(); });
          const row = rows[rowIndex];
          next = row && row.cells[Math.min(columnIndex, row.cells.length - 1)];
        }
        this.selected = next || table;
      }, { rerender: true });
    },
    /** A copy of an element that is a new one: no selection mark, ids, layer marks, comments or review ids, and no glide
        name the slide already has (one per slide). Used by Duplicate, Repeat, group Duplicate and Paste. */
    freshCopy(element) {
      const copy = element.cloneNode(true);
      copy.classList.remove('is-editor-selected');
      [copy, ...copy.querySelectorAll('[id], [data-morph]')].forEach(node => {
        node.removeAttribute('id');
        if (node.hasAttribute('data-morph') && this.scene.querySelector('[data-morph="' + CSS.escape(node.getAttribute('data-morph')) + '"]')) node.removeAttribute('data-morph');
      });
      [copy, ...copy.querySelectorAll('[data-editor-note], [data-editor-note-done], [data-review-ids]')].forEach(node => ['data-editor-note', 'data-editor-note-done', 'data-review-ids'].forEach(name => node.removeAttribute(name)));
      editorReview.stripIds(copy);
      editorLayers.unmark(copy);
      return copy;
    },
    /** Puts a new block after `anchor`, or at the end of the slide's content (a free block: of the slide itself,
        before the speaker notes), on a line of its own with the right indentation, so the file stays readable. */
    placeBlock(block, anchor) {
      const parent = anchor ? anchor.parentElement : block.classList.contains('is-free') ? this.scene : (this.scene.querySelector(':scope > .content') || this.scene);
      let depth = 0;
      for (let node = parent; node && node !== this.scene; node = node.parentElement) depth++;
      const newline = () => document.createTextNode('\n' + ' '.repeat(4 + depth * 2));
      if (anchor) { anchor.after(newline(), block); return block; }
      const notes = parent === this.scene ? parent.querySelector(':scope > .speaker-notes, :scope > .slide-footer') : null;   // (before the notes and the canvas-only footer)
      let before = notes || (parent.lastChild && parent.lastChild.nodeType === Node.TEXT_NODE && !parent.lastChild.textContent.trim() ? parent.lastChild : null);
      if (notes && notes.previousSibling && notes.previousSibling.nodeType === Node.TEXT_NODE && !notes.previousSibling.textContent.trim()) before = notes.previousSibling;
      parent.insertBefore(newline(), before);
      parent.insertBefore(block, before);
      return block;
    },
    /** Where a new block goes: after the selected element, or (null) at the end of the slide. Not after an element placed
        on the slide itself, and not inside a freely placed one (after the image in its frame). */
    insertAnchor(element = this.selected) {
      let selected = this.layoutAnchorOf(element);
      if (selected && selected.matches('li') && selected.parentElement) selected = selected.parentElement;   // (a point of a list: after the list)
      if (!selected || selected.parentElement === this.scene) return null;
      return selected.parentElement.closest('.is-free') ? null : selected;
    },
    /** The items of a block that holds several of the same kind (a list's points, cards, numbers, steps, milestones,
        columns): the children of the most common tag, two or more. Not the slide's own column, not a text
        made of pieces, not a number with its unit, not a table (its rows have their own buttons), not a group (it appears as one). */
    /** Count up: the first number in a text of its own (not in a number block already), as [text node, match]. */
    countableNumberOf(element) {
      if (!element || !(element.isContentEditable || element.querySelector(':scope > [contenteditable="true"]')) || element.querySelector('.count-up') || element.closest('.count-up')) return null;
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        // groups of 3 after 1 to 3 digits ("1,200", "12 345", "1.234,56"), or a plain number with decimals ("2026", "0.125", "1,5")
        const match = /\d{1,3}(?:[.,\u202f ]\d{3})+(?:[.,]\d+)?(?!\d)|\d+(?:[.,]\d+)?/.exec(walker.currentNode.nodeValue);
        if (match) return [walker.currentNode, match];
      }
      return null;
    },
    /** That number becomes <span class="count-up" data-to="…"> (its thousands separator and decimals kept), so it counts up when it appears. */
    countUpNumber() {
      const element = this.selected, found = this.countableNumberOf(element);
      if (!found || editorLayers.refuses([element])) return;
      const [node, match] = found, token = match[0];
      // the decimal mark: the last separator when it differs from the one before it ("1.234,56"), when it is the only one and
      // not followed by exactly 3 digits ("1,5"), or after a lone 0 ("0.125"); the separators before it group the thousands
      const marks = token.match(/[.,\u202f ]/g) || [];
      const last = token.match(/([.,])(\d+)$/);
      const isDecimal = !!last && (marks.length > 1 ? marks[marks.length - 1] !== marks[0] : last[2].length !== 3 || /^0[.,]/.test(token));
      const decimals = isDecimal ? last[2].length : 0;
      const whole = decimals ? token.slice(0, -(decimals + 1)) : token;
      const grouping = (whole.match(/[.,\u202f ](?=\d{3})/) || [''])[0];
      const value = parseFloat(whole.replace(/[.,\u202f ]/g, '') + (decimals ? '.' + last[2] : ''));
      if (!Number.isFinite(value)) return;
      this.change(() => {
        const after = node.splitText(match.index);
        after.splitText(token.length);
        const span = document.createElement('span');
        span.className = 'count-up';
        span.setAttribute('data-to', String(value));
        if (decimals) span.setAttribute('data-decimals', String(decimals));
        if (grouping) span.setAttribute('data-separator', grouping === '\u202f' ? ' ' : grouping);
        if (decimals && last[1] === ',') span.setAttribute('data-decimal', ',');   // (a decimal comma stays one)
        span.textContent = token;
        after.replaceWith(span);
      }, { rerender: true });
      showToast(ui('editor.countUpDone', { number: token }));
    },
    /** Stop counting: the number is plain text again. */
    countUpOff() {
      const element = this.selected, number = element && (element.matches('.count-up') ? element : element.querySelector('.count-up'));
      if (!number || editorLayers.refuses([element])) return;
      this.change(() => { number.replaceWith(document.createTextNode(number.textContent)); element.normalize(); });
    },
    itemsOf(element) {
      if (!element || element.isContentEditable || element.parentElement === this.scene || element.matches('table, thead, tbody, tr, td, th, [data-group], .speaker-notes, svg, svg *') ||
        element.querySelector(':scope > .count-up')) return [];
      const children = Array.from(element.children).filter(child => !child.matches('style, script, template, br, svg, .speaker-notes, .slide-footer, [data-editor-hidden]') && child.getClientRects().length);
      if (children.every(child => INLINE_TAGS.has(child.tagName))) return [];   // a text in pieces (a heading with a highlighted word)
      const kindOf = child => child.tagName;   // (by tag: one stat with a class of its own still belongs to its row)
      const counts = new Map();
      children.forEach(child => counts.set(kindOf(child), (counts.get(kindOf(child)) || 0) + 1));
      const [kind, count] = Array.from(counts).sort((a, b) => b[1] - a[1])[0] || [];
      return count >= 2 ? children.filter(child => kindOf(child) === kind) : [];
    },
    itemsAppearHtml(element) {
      if (this.itemsOf(element).length < 2) return '';
      const button = (action, label) => '<button data-action="' + action + '" data-ui="' + label + '"></button>';
      return '<p class="editor-note">' + escapeHtml(ui('editor.itemsAppear', { count: this.itemsOf(element).length })) + '</p><div class="editor-buttons">' +
        button('items-sequence', 'editor.tableRowsSequence') + button('items-clicks', 'editor.tableRowsClicks') + button('items-together', 'editor.itemsTogether') + button('items-plain', 'editor.itemsPlain') + '</div>';
    },
    /** Its items one after another (with the slide), each on a click, together on one click, or with the block itself. */
    itemsAppear(mode) {
      const element = this.selected, items = this.itemsOf(element);
      if (items.length < 2 || editorLayers.refuses([element].concat(items))) return;
      if (items.some(item => item.querySelector('[data-reveal-step]'))) { showToast(ui('editor.itemsHaveClicks')); return; }   // (their own clicks would be lost in theirs)
      if (mode === 'plain') {
        const plain = items.filter(item => !item.hasAttribute('data-animation'));   // an animation of its own keeps its click (it plays on it)
        if (plain.length < items.length) showToast(ui('editor.groupAppearSkipped', { count: items.length - plain.length }));
        if (plain.length) this.change(() => { plain.forEach(item => this.setAppear(item, 'always')); });
        return;
      }
      const clickBlock = element.closest('[data-reveal-step]');
      if (mode === 'sequence' && clickBlock) { showToast(ui('editor.itemsClickBlock')); return; }   // (they would rise in while the block still waits for its click)
      // the block appears on a click: its items start on that click (the first one, or all together, appears with it)
      if (clickBlock && !items.some(item => item.hasAttribute('data-reveal-step'))) items.filter(item => !item.hasAttribute('data-animation')).forEach(item => item.setAttribute('data-reveal-step', revealStepOf(clickBlock)));
      editorTools.group = items;
      editorTools.appearGroup(mode);
      editorTools.group = [];
      editorTools.drawGroup();
    },
    /** How the rows of the selected table appear: one after another with the slide, one per click (as for several selected
        elements, section 19), or with the table itself (plain). */
    tableRowsAppear(mode) {
      const table = this.selected && this.selected.closest('table.data-table');
      if (!table) return;
      const rows = Array.from(table.tBodies[0] ? table.tBodies[0].rows : []);
      if (mode === 'plain') {
        this.change(() => { rows.forEach(row => this.setAppear(row, 'always')); });
        return;
      }
      if (rows.length < 2) { showToast(ui('editor.tableRowsNeedTwo')); return; }
      if (mode === 'sequence' && table.hasAttribute('data-reveal-step')) { showToast(ui('editor.tableRowsClickTable')); return; }   // (they would rise in while the table still waits for its click)
      editorTools.group = rows;
      editorTools.appearGroup(mode);
      editorTools.group = [];
      editorTools.drawGroup();
    },
    /** Where a new or pasted block goes after: a cell or row of a table means the table (a block never goes inside it). */
    layoutAnchorOf(element) { return (element && element.closest('table.data-table')) || element; },
    /** A new block of `kind` in the model, placed after the selected element (or freely at `at`); null when there is no such block. */
    newBlock(kind, at) {
      const html = this.blockHtml(kind, at);
      if (!html) return null;
      const template = document.createElement('template');
      template.innerHTML = html;
      const block = template.content.firstElementChild;
      const isFree = block.classList.contains('is-free');   // --x / --y count from the slide itself
      const anchor = isFree ? null : this.insertAnchor();
      return this.placeBlock(block, anchor);
    },
    /** A new video or sound block holding the chosen file (one undo step). */
    insertMediaFile(kind, file, dataUrl, place) {
      this.change(() => {
        const block = place();
        const assets = editor.modelAssets();
        const name = addAsset(assets, dataUrl, editor.selected.getAttribute('data-name') + '-' + kind);
        writeAssetsOf(editor.model, assets);
        if (kind === 'sound') { const label = block.querySelector('.sound-name'); if (label) label.textContent = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '); }
        const video = block.querySelector('video, audio');
        video.setAttribute('data-asset', name);
        video.setAttribute('src', dataUrl);
        this.selected = block;
      }, { rerender: true });
    },
    /** Inserts a block; `at` (slide pixels) places a text box or shape there; `words` is its text (in the same undo step).
        A new text box gets the keyboard, its text selected. */
    insertBlock(kind, at, words) {
      if (kind === 'icon-art' && !editorIcons.pending) { editorIcons.open('insert'); return; }   // the library window first (section 19b); it comes back here with its pick
      if (kind === 'image' && this.selected && this.selected.matches('.image-placeholder')) { this.fillPlaceholder(this.selected); return; }   // (a placeholder selected: the picture goes there)
      const free = FREE_TEXTS.includes(kind) || hasOwn(SHAPES, kind) || kind === 'icon-art';   // placed freely: on the slide itself
      if (!free && editorLayers.refusesInto(this.insertAnchor(), false)) return;
      const place = () => this.newBlock(kind, at);
      if (kind === 'video' || kind === 'sound') {
        showToast(ui(kind === 'video' ? 'editor.chooseVideo' : 'editor.chooseSound'));   // (the file chooser comes next: say what to choose)
        this.pickFile(kind === 'video' ? 'video/mp4,video/webm' : 'audio/*', file => this.readFile(file, dataUrl => this.insertMediaFile(kind, file, dataUrl, place),
          { kind: 'insert-media', slide: editor.selected.getAttribute('data-name'), media: kind }));
        return;
      }
      this.change(() => {
        if (kind === 'image') {
          const assets = editor.modelAssets();
          if (!hasOwn(assets, 'img/placeholder.svg')) { assets['img/placeholder.svg'] = PLACEHOLDER_IMAGE; writeAssetsOf(editor.model, assets); }
        }
        const block = place();
        if (block) {
          resolveAssets(block, editor.modelAssets());
          this.selected = block;
          if (words) block.textContent = words;
          if (kind === 'image') runSafely('picture size', () => this.fitNewPicture(block));
        }
      }, { rerender: true });
      if (this.selected && editor.panelTab !== 'element') { editor.panelTab = 'element'; editor.renderPanel(); }   // the new element's settings
      // a new shape (in the middle of the slide) over the slide's texts: say how to get it out of the way
      if ((hasOwn(SHAPES, kind) || (this.selected && this.isFree(this.selected))) && this.selected && this.scene && runSafely('covers', () => {
        const box = this.selected.getBoundingClientRect(), content = this.scene.querySelector(':scope > .content');
        return !!content && Array.from(content.children).some(block => { const r = block.getBoundingClientRect(); return block.getClientRects().length && r.left < box.right && r.right > box.left && r.top < box.bottom && r.bottom > box.top; });
      }, false)) showToast(ui(editorForm.on ? 'editor.coversTextForm' : hasOwn(SHAPES, kind) ? 'editor.shapeCoversText' : 'editor.freeCoversText'));
      // a picture: the file chooser opens at once (cancelled: the placeholder stays, ✂ Replace… later)
      if (kind === 'image' && this.selected && this.selected.querySelector('img')) this.runAction('replace-image');
      this.lastInsert = kind;
      if (editorForm.on) { runSafely('form view', () => editorForm.focusInserted(this.selected)); return; }   // (the form shows, not the slide: its new field gets the keyboard)
      const text = FREE_TEXTS.includes(kind) && this.selected;
      if (text && text.isContentEditable) {   // type at once: the first key replaces "New text"
        text.focus();
        const range = document.createRange();
        range.selectNodeContents(text);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
      }
    },
  };

  /* ---- Effect settings (Element tab › Effect): the fields an effect declares in `settings` (section 7, EFFECT SETTINGS) ----
     Shown when the selected element is an effect, is inside one, or holds one as a direct child (a poll's list). A change
     runs the setting's write on the canvas in one undo step; the slide is then drawn again from the file. */
  /** The short explanation (ui key, shown behind the ⓘ) of a field that has no note of its own, by its key. */
  const FX_NOTES = { value: 'fx.note.value', clicks: 'fx.note.clicks', weeks: 'fx.note.weeks', zoom: 'fx.note.zoom', stagger: 'fx.note.stagger', best: 'fx.note.best', kind: 'fx.note.kind', chart: 'fx.note.chart', prefix: 'fx.note.affix', suffix: 'fx.note.affix', unit: 'fx.note.affix' };
  const editorEffects = {
    /** The effect with settings and its element for `element`: itself or the nearest one around it, else a direct child.
        `element` may be on the canvas or on a slide copy of the form view (section 20g): the slide is the section around it. */
    find(element) {
      const scene = element && element.closest && element.closest('section.scene');
      if (!scene) return null;
      const withSettings = effects.filter(effect => effect.settings && effect.settings.length);
      for (let node = element; node && node !== scene; node = node.parentElement) {
        const effect = withSettings.find(item => node.matches(item.selector));
        if (effect) return { effect, element: node };
      }
      for (const child of element.children) {
        const effect = withSettings.find(item => child.matches(item.selector));
        if (effect) return { effect, element: child };
      }
      return null;
    },
    /** The Effect section of the Element tab ('' when the selection is no effect with settings): a Preview, then the fields in two groups
        (Content: texts and lists; Options: numbers, clicks, choices), each headed when both exist. The form view (`inForm`) has no Preview. */
    sectionHtml(element, inForm) {
      const found = this.find(element);
      if (!found) return '';
      const { effect, element: host } = found;
      const linked = this.linkedTable(host);   // (the table the numbers of this element come from: '' for none)
      let said = false;
      const groups = { content: '', options: '' };
      effect.settings.forEach(setting => {
        const value = runSafely('effect ' + effect.name + ' (setting ' + setting.key + ')', () => setting.read(host), null);
        if (value === null || value === undefined) return;
        const fed = !!(linked && setting.fromTable);   // (written from the table: shown, not typed)
        const attributes = ' data-fx-setting="' + escapeHtml(setting.key) + '"' + (fed ? ' readonly aria-readonly="true"' : '');
        let input;
        if (setting.type === 'list') {
          const grid = setting.grid && Object.assign({ min: setting.min, max: setting.max }, setting.grid);   // (the cells of a row; rows() reads it)
          input = '<textarea rows="' + clamp(value.length + 1, 3, 10) + '" spellcheck="false"' + attributes + ' data-fx-min="' + setting.min + '" data-fx-max="' + setting.max + '"' + (grid ? ' data-grid="' + escapeHtml(JSON.stringify(grid)) + '"' : '') + '>' + escapeHtml(value.join('\n')) + '</textarea>' +
            (grid && !fed ? editorGrid.buttonHtml(grid) : '');   // (Edit as a grid…)
        } else if (setting.type === 'choice') {
          input = '<select' + attributes + '>' + setting.options(host).map(([optionValue, text]) =>
            '<option value="' + escapeHtml(optionValue) + '"' + (optionValue === String(value) ? ' selected' : '') + '>' + escapeHtml(text) + '</option>').join('') + '</select>';
        } else if (setting.type === 'number' || setting.type === 'clicks') {
          const step = setting.step || 1, slides = setting.type === 'number' && (setting.max - setting.min) / step <= 200;   // (a short range: a slider; else a stepper)
          input = '<input type="number" min="' + setting.min + '" max="' + setting.max + '" step="' + step + '" value="' + escapeHtml(String(value)) + '"' + attributes +
            (slides ? ' data-slider="' + setting.min + ',' + setting.max + ',' + setting.min + '"' : ' data-step-by="' + step + '"') + '>';
        } else {
          input = '<input type="text" value="' + escapeHtml(String(value)) + '"' + attributes + '>';
        }
        const note = setting.note || FX_NOTES[setting.key];
        let html = editor.field(setting.label, input, note ? ui(note) : '');
        if (fed && !said) {   // from table X, read-only, with Unlink (in the form view: its own button)
          said = true;
          html += '<p class="editor-note">' + escapeHtml(ui('data.linkedField', { name: linked })) + '</p><div class="editor-buttons"><button type="button" ' + (inForm ? 'data-form="unlink-table"' : 'data-action="data-unlink"') + ' data-ui="data.unlink"></button></div>';
        }
        // what the effect cannot use of the values (a negative slice of a donut): said under the field, never silently dropped
        const problems = setting.problems ? runSafely('effect ' + effect.name + ' (setting ' + setting.key + ')', () => setting.problems(host), []) : [];
        (problems || []).forEach(text => { html += '<p class="editor-note is-warning" data-fx-problem>' + escapeHtml(text) + '</p>'; });
        groups[setting.type === 'list' || setting.type === 'text' ? 'content' : 'options'] += html;
      });
      const head = key => '<h5 class="editor-subhead">' + escapeHtml(ui(key)) + '</h5>';
      const both = groups.content && groups.options;
      return '<h4 data-ui="fx.set.section"></h4>' + (effect.hint ? '<p class="editor-note is-tip">' + escapeHtml(ui(effect.hint)) + '</p>' : '') + (inForm ? '' : this.previewHtml()) +
        (both ? head('fx.group.content') : '') + groups.content + (both ? head('fx.group.options') : '') + groups.options;
    },
    /** The Preview field: the Play effect button and, while it plays, the slide in a small box (layoutPreview, section 17, plays it). */
    previewHtml() {
      const on = this.playing;
      return '<div class="editor-field fx-preview"><span>' + escapeHtml(ui('fx.previewLabel')) + '</span>' +
        '<div class="fx-preview-box"' + (on ? '' : ' hidden') + '><div class="editor-thumb still-slide"><div class="editor-thumb-stage"></div></div></div>' +
        '<button type="button" class="fx-play" data-action="fx-play" aria-pressed="' + on + '">' + uiIcon('play') + '<span class="fx-when-off">' + escapeHtml(ui('fx.play')) + '</span>' + uiIcon('stop') + '<span class="fx-when-on">' + escapeHtml(ui('fx.stop')) + '</span></button>' +
        '<small>' + escapeHtml(ui('fx.previewNote')) + '</small></div>';
    },
    playing: false,   // the Preview is on: it starts again after every redraw of the panel, so it follows the changes made
    /** After the panel (or the form view's effect fields) is drawn (editorControls.upgrade): the Preview goes on or ends, and each list field becomes rows. */
    upgrade(body) {
      const preview = body.querySelector('.fx-preview');
      if (preview && this.playing) this.startPreview(preview);
      else if (!body.closest('.editor-form')) this.endPreview();   // (the form has no Preview: the one of the panel goes on)
      body.querySelectorAll('textarea[data-fx-setting]').forEach(area => this.rows(area));
    },
    /** The Play effect button: the slide plays in the box (pressed again: stops). */
    togglePlay(button) {
      this.playing = !this.playing;
      if (this.playing) this.startPreview(button.closest('.fx-preview')); else this.endPreview();
    },
    /** Plays the selected slide (as edited so far) in the Preview box: its effects and its clicks, round after round. */
    startPreview(preview) {
      const box = preview.querySelector('.fx-preview-box'), stage = box.querySelector('.editor-thumb-stage');
      layoutPreview.stop();
      box.hidden = false;
      stage.replaceChildren(editorCanvas.stillCopyOf(editor.selected, editor.modelAssets()));
      scaleThumbnailsNow(box);
      layoutPreview.remember(box, editor.selected);
      layoutPreview.start(box);
      preview.querySelector('.fx-play').setAttribute('aria-pressed', 'true');
    },
    /** The Preview stops and its box closes (nothing runs any more). */
    endPreview() {
      this.playing = false;
      const box = layoutPreview.button;
      if (!box || !box.classList.contains('fx-preview-box')) return;
      layoutPreview.stop();
      box.hidden = true;
      const play = box.parentElement.querySelector('.fx-play');
      if (play) play.setAttribute('aria-pressed', 'false');
    },
    /** A list field as rows: a grip (drag, or Alt+↑ ↓ in a row), the line, a remove button, and Add row under them. A list with a shape
        (data-grid: label and value, name | note | place, ...) shows each row as separate cells, a number cell as a number field.
        The textarea stays, hidden: it holds the lines and takes the change, so undo, the grid window and the limits work as before. */
    rows(area) {
      const field = area.closest('.editor-field'), name = field.firstElementChild.textContent, lines = area.value.split('\n');
      const spec = area.dataset.grid ? JSON.parse(area.dataset.grid) : null;
      const cells = lines.map(line => (spec ? editorGrid.split(line, spec).cells : [line])), columns = spec ? editorGrid.columnsOf(spec, cells.map(row => row.length)) : 1;
      const locked = area.readOnly, min = Number(area.dataset.fxMin), max = Number(area.dataset.fxMax);
      const headOf = column => (spec && spec.heads && spec.heads[column] ? ui(spec.heads[column]) : spec && spec.mode === 'pair' ? ui(['grid.label', 'grid.value', 'grid.note'][column]) : '');
      const cell = (value, at, column) => {   // (a number cell only while it holds a plain number: "12%" stays text, nothing is lost)
        const number = spec && (spec.numbers || []).includes(column) && /^(-?\d+(\.\d+)?)?$/.test(value), head = headOf(column);
        return '<input type="' + (number ? 'number" step="any" inputmode="decimal' : 'text" spellcheck="false') + '" data-fx-row="' + at + '" data-fx-cell="' + column + '" value="' + escapeHtml(value) + '"' + (head ? ' placeholder="' + escapeHtml(head) + '"' : '') +
          ' aria-label="' + escapeHtml(head ? ui('fx.row.cell', { name, n: at + 1, head }) : ui('fx.row.label', { name, n: at + 1 })) + '"' + (locked ? ' readonly' : '') + '>';
      };
      const widths = columns > 1 ? 'minmax(0, 1.6fr) repeat(' + (columns - 1) + ', minmax(0, 1fr))' : 'minmax(0, 1fr)';
      const names = columns > 1 ? Array.from({ length: columns }, (x, column) => headOf(column)) : [];   // (the column names, once above the rows)
      const heads = names.some(Boolean) ? '<div class="fx-heads" aria-hidden="true">' + (locked ? '' : '<span class="fx-grip" style="visibility: hidden"></span>') + '<span class="fx-cells" style="grid-template-columns: ' + widths + '">' + names.map(head => '<span>' + escapeHtml(head) + '</span>').join('') + '</span>' +
        (locked ? '' : '<button type="button" class="is-icon" tabindex="-1" disabled style="visibility: hidden"></button>') + '</div>' : '';
      const row = (line, at) => '<div class="fx-row" role="listitem">' + (locked ? '' : '<span class="fx-grip" title="' + escapeHtml(ui('editor.dragReorder')) + '">' + uiIcon('grip') + '</span>') +
        '<span class="fx-cells" style="grid-template-columns: ' + widths + '">' + Array.from({ length: columns }, (x, column) => cell(line[column] || '', at, column)).join('') + '</span>' +
        (locked ? '' : '<button type="button" class="is-icon" data-fx-remove="' + at + '" aria-label="' + escapeHtml(ui('fx.row.remove', { n: at + 1 })) + '" title="' + escapeHtml(ui('fx.row.removeTip')) + '"' + (lines.length <= min ? ' disabled' : '') + '>' + uiIcon('close') + '</button>') + '</div>';
      const box = document.createElement('div');
      box.className = 'fx-rows';
      box.setAttribute('role', 'list');
      box.setAttribute('aria-label', name);
      box.innerHTML = heads + cells.map(row).join('') + (locked ? '' : '<button type="button" class="fx-add"' + (lines.length >= max ? ' disabled' : '') + '>' + uiIcon('plus') + '<span>' + escapeHtml(ui('fx.row.add')) + '</span></button>');
      area.hidden = true;
      area.after(box);
      const values = () => Array.from(box.querySelectorAll('.fx-row')).map(item => {   // (the lines the rows make: the same text format as before)
        const inputs = Array.from(item.querySelectorAll('input')).map(input => input.value);
        return spec ? editorGrid.join({ cells: inputs }, spec) : inputs[0];
      });
      const commit = list => { area.value = list.join('\n'); area.dispatchEvent(new Event('change', { bubbles: true })); };
      const move = (from, to) => { const list = values(); list.splice(to, 0, list.splice(from, 1)[0]); commit(list); };
      box.addEventListener('input', event => { area.value = values().join('\n'); event.stopPropagation(); });
      box.addEventListener('change', event => { event.stopPropagation(); commit(values()); });
      box.addEventListener('click', event => {
        const remove = event.target.closest('[data-fx-remove]');
        if (remove) commit(values().filter((value, at) => at !== Number(remove.dataset.fxRemove)));
        else if (event.target.closest('.fx-add')) { const list = values(); commit(list.concat(list[list.length - 1])); }   // (a copy of the last line: it shows how a line is written)
      });
      box.addEventListener('keydown', event => {
        const at = Number(event.target.dataset.fxRow);
        if (!event.altKey || !['ArrowUp', 'ArrowDown'].includes(event.key) || Number.isNaN(at)) return;
        event.preventDefault();
        const to = at + (event.key === 'ArrowUp' ? -1 : 1);
        if (to >= 0 && to < lines.length) move(at, to);
      });
      box.addEventListener('pointerdown', event => {   // the grip: the row lifts and drops where the line shows (editorTools.dragRow, one helper for every list row)
        const grip = event.target.closest('.fx-grip');
        if (!grip || event.button !== 0) return;
        event.preventDefault();
        editorTools.dragRow(event, grip.closest('.fx-row'), Array.from(box.querySelectorAll('.fx-row')), move);
      });
    },
    /** The name of the data table whose numbers the effect's element shows ('' when it is not linked). */
    linkedTable(host) {
      const linked = host && host.closest ? host.closest('[data-from-table]') : null;
      return linked ? linked.getAttribute('data-from-table') : '';
    },
    /** A field changed: the value is checked, then written by its setting (one undo step) and the slide drawn again.
        `element`: the effect's element on the canvas (the form view, section 20g); else the selection's. */
    apply(input, element) {
      const found = this.find(element || editorCanvas.selected);
      const setting = found && found.effect.settings.find(item => item.key === input.dataset.fxSetting);
      if (!setting) return;
      if (setting.fromTable && this.linkedTable(found.element)) { showToast(ui('data.linkedField', { name: this.linkedTable(found.element) })); editor.renderPanel(); return; }   // (the table writes these lines)
      let value = input.value;
      if (setting.type === 'number' || setting.type === 'clicks') {
        const number = parseFloat(value);
        if (!Number.isFinite(number)) { showToast(ui('editor.badNumber')); editor.renderPanel(); return; }
        value = clamp((setting.step || 1) < 1 ? Math.round(number * 100) / 100 : Math.round(number), setting.min, setting.max);
      } else if (setting.type === 'list') {
        value = String(value).split('\n').map(line => line.trim()).filter(Boolean);
        if (value.length < setting.min) { showToast(ui('fx.set.tooFew', { min: setting.min })); editor.renderPanel(); return; }
        if (value.length > setting.max) { showToast(ui('fx.set.tooMany', { max: setting.max })); value = value.slice(0, setting.max); }
      } else {
        value = String(value).trim();
      }
      const before = runSafely('effect ' + found.effect.name + ' (setting ' + setting.key + ')', () => setting.read(found.element), null);
      if (JSON.stringify(before) === JSON.stringify(value)) { editor.renderPanel(); return; }   // nothing changed: no undo step
      editorCanvas.change(() => runSafely('effect ' + found.effect.name + ' (setting ' + setting.key + ')', () => setting.write(found.element, value)), { rerender: true });
    },
  };
