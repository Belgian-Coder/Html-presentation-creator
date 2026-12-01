//@ Section 19: editorTools methods for clipboard and keys, and several elements (align, spread, move).
//@ inside: const editorTools = { ... } (from 19-tools-panel)
//@ uses: editor, editorCanvas, showToast, CONFIG, editorLayers, stage, escapeHtml, clamp (from 17-editor-core, 18-editor-canvas, 03-helpers, 01-config, 20-editor-extras, 02-state)
//@ where: editor-only
    /* ---- Clipboard and keys (called by editor.onKeyDown when no text has the keyboard) ---- */
    copy(cut) {
      const element = editorCanvas.selected;
      if (!element) return;
      const members = this.group.length > 1 ? this.inDocumentOrder(this.group) : [element];
      // their files travel with them (Save may drop a file no slide uses any more, e.g. after a cut)
      const assets = editor.modelAssets(), files = {};
      const label = this.clipboardLabel() + ' #' + (++this.copyCount).toString(36) + Date.now().toString(36).slice(-4);   // unique per copy
      this.lastCopyLabel = label;
      this.clipboard = { html: members.map(member => this.copyHtml(member, assets, files)).join(''), files, label };
      try { sessionStorage.setItem(DECK_ID + '-editor.clipboard', JSON.stringify(this.clipboard)); }   // survives the reload after Save
      catch (e) { try { sessionStorage.removeItem(DECK_ID + '-editor.clipboard'); } catch (e2) { /* no session storage */ } }   // too large: never leave an older copy there
      const blocked = cut && editorLayers.refusesRemoval(members);   // copied, but a locked element stays (the message says why)
      const removes = cut && !blocked && !editorCanvas.locked();
      if (removes) { if (members.length > 1) this.deleteGroup(); else editorCanvas.runAction('delete'); }
      if (!blocked) showToast(ui(removes ? 'editor.cutDone' : 'editor.copyDone'));
    },
    /** What Copy writes on the system clipboard after the marker: the element's name, or "3 elements". */
    clipboardLabel() {
      return this.group.length > 1 ? ui('editor.groupLabel', { count: this.group.length }) : editorCanvas.selected ? this.labelOf(editorCanvas.selected) : '';
    },
    /** Elements in the order they are in the slide (a copied group pastes in that order). */
    inDocumentOrder(list) {
      return list.slice().sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    },
    /** A clean copy of one element for the clipboard (HTML); the files it uses are added to `files`. */
    copyHtml(element, assets, files) {
      const copy = element.cloneNode(true);
      copy.classList.remove('is-editor-selected');
      [copy].concat(Array.from(copy.querySelectorAll('[contenteditable]'))).forEach(node => { node.removeAttribute('contenteditable'); node.removeAttribute('spellcheck'); });   // (a text selected on the canvas is itself editable)
      copy.querySelectorAll('[data-editor-wrap]').forEach(wrap => wrap.replaceWith(...wrap.childNodes));
      copy.querySelectorAll('.chart-drawing').forEach(drawing => drawing.remove());
      copy.querySelectorAll('.qr-code').forEach(node => { node.innerHTML = ''; });
      editorLanguages.restoreFromCanvas(copy);   // another language shown: the words as written, what was typed kept as its translation (data-tr-<code>)
      [copy].concat(Array.from(copy.querySelectorAll('[class=""]'))).forEach(node => { if (node.getAttribute('class') === '') node.removeAttribute('class'); });
      copy.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
      copy.removeAttribute('id');
      editorCode.carryRules(copy);   // its rules (Code tab) go along, inside it, until it is pasted (section 20e)
      if (editorCanvas.isFree(element) && element.parentElement !== editorCanvas.scene) {
        // --x / --y count from its parent (e.g. .content); a pasted copy goes straight into the slide: count from the slide
        const origin = editorCanvas.freeOrigin(element);
        const sceneOrigin = editorCanvas.boxInStage(editorCanvas.scene);
        copy.style.setProperty('--x', Math.round(editorCanvas.freeValue(element, '--x') + origin.left - sceneOrigin.left - editorCanvas.scene.clientLeft) + 'px');
        copy.style.setProperty('--y', Math.round(editorCanvas.freeValue(element, '--y') + origin.top - sceneOrigin.top - editorCanvas.scene.clientTop) + 'px');
      }
      // src / poster come back through resolveAssets, so they are not stored twice
      [copy].concat(Array.from(copy.querySelectorAll('*'))).forEach(node => ['data-asset', 'data-asset-poster', 'data-asset-background'].forEach(name => {
        const path = node.getAttribute(name);
        if (path && hasOwn(assets, path)) files[path] = assets[path];
      }));
      const withItself = selector => (copy.matches(selector) ? [copy] : []).concat(Array.from(copy.querySelectorAll(selector)));   // an image itself, or one inside
      withItself('[data-asset]').forEach(node => node.removeAttribute('src'));
      withItself('[data-asset-poster]').forEach(node => node.removeAttribute('poster'));
      withItself('[data-asset-background]').forEach(node => {
        node.style.removeProperty('--asset-background');
        if (node.getAttribute('style') === '') node.removeAttribute('style');
      });
      return copy.outerHTML;
    },
    /** The copied element { html, files, label }: from this page, or from before the reload after Save (same tab). */
    clipboardItem() {
      if (this.clipboard) return this.clipboard;
      try { return parseJsonOr(sessionStorage.getItem(DECK_ID + '-editor.clipboard'), null); } catch (e) { return null; }
    },
    /** Free elements pasted or duplicated onto the same spot as another free element (anywhere on the slide)
        move 24 px down and right (together) until no spot is taken, so a copy is never hidden under its original. */
    moveOffOthers(blocks) {
      blocks = [].concat(blocks).filter(Boolean);
      if (!blocks.length) return;
      const others = Array.from(editorCanvas.scene.querySelectorAll('.is-free')).filter(other => blocks.every(block => other !== block && !block.contains(other) && !other.contains(block)));
      const otherBoxes = others.map(other => editorCanvas.boxInStage(other));
      const taken = () => blocks.some(block => {
        const box = editorCanvas.boxInStage(block);
        return otherBoxes.some(otherBox => Math.abs(otherBox.left - box.left) < 2 && Math.abs(otherBox.top - box.top) < 2);
      });
      for (let n = 0; n < 40 && taken(); n++) blocks.forEach(block => ['--x', '--y'].forEach(name => block.style.setProperty(name, (parseFloat(block.style.getPropertyValue(name)) || 0) + 24 + 'px')));
    },
    paste() {
      const item = this.clipboardItem();
      if (!item || !item.html) { showToast(ui('cmd.needsClipboardLong')); return; }
      if (editorCanvas.locked()) return;
      // a block in the layout goes after the selection: never into a container locked in the Layers tab
      const inLayoutAnchor = element => element && !editorCanvas.isFree(element) && element.parentElement !== editorCanvas.scene;
      const firstAnchor = this.group.length > 1 ? (this.inDocumentOrder(this.group).filter(inLayoutAnchor).pop() || null)
        : (editorCanvas.selected && editorCanvas.selected.parentElement !== editorCanvas.scene ? editorCanvas.layoutAnchorOf(editorCanvas.selected) : null);
      const probe = document.createElement('template');
      probe.innerHTML = item.html;
      if (Array.from(probe.content.children).some(block => !block.classList.contains('is-free')) && editorLayers.refusesInto(firstAnchor, false)) return;
      this.pasteChange(() => {
        const assets = editor.modelAssets();
        const missing = Object.keys(item.files || {}).filter(path => !hasOwn(assets, path));
        if (missing.length) { missing.forEach(path => { assets[path] = item.files[path]; }); writeAssetsOf(editor.model, assets); }
        const template = document.createElement('template');
        template.innerHTML = item.html;
        // in the layout: after the selected element (each next one after the one before); placed freely: on the slide
        const inLayout = element => element && !editorCanvas.isFree(element) && element.parentElement !== editorCanvas.scene;
        let anchor = this.group.length > 1 ? (this.inDocumentOrder(this.group).filter(inLayout).pop() || null)   // after the whole group
          : (editorCanvas.selected && editorCanvas.selected.parentElement !== editorCanvas.scene ? editorCanvas.layoutAnchorOf(editorCanvas.selected) : null);   // (never inside a table)
        const blocks = Array.from(template.content.children);
        blocks.forEach(block => {
          editorLayers.unmark(block);   // a copy starts unlocked and visible
          editorReview.stripIds(block);   // (a pasted element is a new one for a reviewer's comment)
          const free = block.classList.contains('is-free');
          editorCanvas.placeBlock(block, free ? null : anchor);
          if (!free && anchor) anchor = block;
          editorCode.adoptRules(block, editorCanvas.scene);   // the rules it carried: on this slide, under a name of its own
          resolveAssets(block, editor.modelAssets());
        });
        this.moveOffOthers(blocks.filter(block => block.classList.contains('is-free')));   // never exactly on top of the original
        editorCanvas.selected = blocks[0] || null;
        this.group = blocks.length > 1 ? blocks : [];   // a pasted group stays selected together
      });
    },
    /** A paste as one undo step named "Paste": what came in stays selected and the Element tab shows its settings. */
    pasteChange(work) {
      editor.nextLabel = ui('cmd.paste');
      try {
        editorCanvas.change(() => { work(); if (editorCanvas.selected && editor.panelTab !== 'code') editor.panelTab = 'element'; }, { rerender: true });
      } finally { editor.nextLabel = null; }
    },
    /** An image pasted from the system clipboard (e.g. a screenshot) becomes a new image block. */
    pasteImage(file) {
      if (editorCanvas.locked() || editorLayers.refusesInto(editorCanvas.selected && editorCanvas.selected.parentElement !== editorCanvas.scene ? editorCanvas.selected : null, false)) return;
      editorCanvas.readFile(file, dataUrl => this.pasteImageData(file, dataUrl), { kind: 'paste', slide: editor.selected.getAttribute('data-name') });
    },
    /** The pasted picture becomes a new image block (one undo step "Paste"). */
    pasteImageData(file, dataUrl) {
      this.pasteChange(() => {
        const assets = editor.modelAssets();
        const name = addAsset(assets, dataUrl, editor.selected.getAttribute('data-name') + '-pasted');
        writeAssetsOf(editor.model, assets);
        const frame = document.createElement('div');
        frame.className = 'image-frame';
        frame.innerHTML = '<img alt="' + escapeHtml(ui('editor.newImageAlt')) + '">';
        frame.firstChild.setAttribute('data-asset', name);
        frame.firstChild.setAttribute('src', dataUrl);
        let anchor = editorCanvas.selected && editorCanvas.selected.parentElement !== editorCanvas.scene ? editorCanvas.selected : null;
        if (anchor && anchor.matches('li')) anchor = anchor.closest('ul, ol');   // a point of a list selected: the picture goes after the list, not into it
        if (anchor && anchor.parentElement === editorCanvas.scene) anchor = null;
        editorCanvas.placeBlock(frame, anchor);
        editorCanvas.selected = frame;
      });
    },
    /** All elements Tab walks through, in the order they are in the slide. */
    selectableElements() {
      const scene = editorCanvas.scene;
      if (!scene) return [];
      const visible = element => {   // not see-through on the still slide (e.g. an item that only appears while the script runs)
        for (let node = element; node && node !== scene; node = node.parentElement) {
          const style = getComputedStyle(node);
          if (style.opacity === '0' || style.visibility === 'hidden' || style.display === 'none') return false;
        }
        return true;
      };
      return Array.from(scene.querySelectorAll('*')).filter(element =>
        !element.closest('svg, .speaker-notes, [hidden]') && !INLINE_TAGS.has(element.tagName) && !element.matches('[data-editor-wrap], .editor-overlay *, .editor-overlay') &&
        element.getBoundingClientRect().width > 0 && visible(element));
    },
    /** True when the keyboard is in a text, a field or the panel (copy, paste and Tab are theirs then). */
    keyboardIsElsewhere() {
      const active = document.activeElement;
      if (!active || active === document.body || active === editor.element) return false;
      if (active.isContentEditable || active.matches('input, textarea, select')) return true;
      return !(editor.element.querySelector('.editor-canvas').contains(active) || active.closest('.editor-slides'));
    },
    /** Copy, cut and paste of elements go through the browser's own clipboard events, so an image or text
        copied elsewhere (a screenshot, a sentence) can be pasted too: an image block or a text box. */
    setUp() {
      if (this.setUpDone) return;
      this.setUpDone = true;
      const canvas = editor.element.querySelector('.editor-canvas');
      canvas.addEventListener('pointerdown', () => { this.focusBeforePointer = document.activeElement; this.pointerDownAt = Date.now(); }, true);
      canvas.addEventListener('contextmenu', event => this.openMenu(event));
      canvas.addEventListener('wheel', event => {   // Ctrl+wheel (or a pinch on a touchpad) zooms the slide, not the page
        if (!(event.ctrlKey || event.metaKey)) return;
        event.preventDefault();
        const pixels = event.deltaY * (event.deltaMode === 1 ? 40 : event.deltaMode === 2 ? 800 : 1);   // lines or pages: in pixels
        this.setZoom(editorCanvas.zoom * clamp(Math.exp(-pixels * 0.0015), 0.8, 1.25), { x: event.clientX, y: event.clientY });   // a pinch sends many small steps
      }, { passive: false });
      editor.element.querySelector('.editor-panel-body').addEventListener('pointerover', event => editorMotion.onQuickHover(event));   // a preset under the pointer plays in a loop (section 20b)
      editor.element.querySelector('.editor-panel-body').addEventListener('pointerleave', () => editorMotion.endQuickHover());   // …until the pointer leaves
      editor.element.querySelector('.editor-panel-body').addEventListener('pointerdown', event => { if (!editorCommands.startScrub(event) && !editorMotion.onPanelPointerDown(event)) this.startTimelineDrag(event); });   // number labels (20c), the timeline (20b), the bars   // the ruler and the keyframes first (section 20b)
      editor.element.addEventListener('click', event => {
        const entry = event.target.closest('.editor-menu button[data-menu]');
        if (entry) { this.runMenu(entry.dataset.menu); return; }
        if (!event.target.closest('.editor-menu, [data-action="bar-more"]')) this.closeMenu();   // ⋯ in the selection bar opens it (section 20c)
      });
      editor.element.addEventListener('pointerdown', event => { if (!event.target.closest('.editor-menu')) this.closeMenu(); }, true);
      editor.element.querySelector('.editor-panel-body').addEventListener('scroll', () => this.closeMenu());
      const usable = () => editor.isOpen() && !this.keyboardIsElsewhere() && editor.element.querySelector('.editor-dialog').hidden && !settingsPanel.isOpen();
      ['copy', 'cut'].forEach(type => document.addEventListener(type, event => {
        if (!usable() || !editorCanvas.selected) return;
        event.preventDefault();
        if (this.playStep >= 0) this.stopPlaying();   // also a cut from a menu (no key press): never from the playing slide
        this.copy(type === 'cut');
        if (event.clipboardData) event.clipboardData.setData('text/plain', CLIPBOARD_MARK + this.lastCopyLabel);
      }));
      document.addEventListener('paste', event => {
        if (!usable() || !editorCanvas.scene) return;
        if (this.playStep >= 0) this.stopPlaying();   // a paste from a menu (no key press): never into the playing slide
        const data = event.clipboardData;
        const image = data && Array.from(data.files || []).find(file => /^image\//.test(file.type));
        const text = data ? data.getData('text/plain') : '';
        const ours = text.startsWith(CLIPBOARD_MARK);
        const item = this.clipboardItem();
        const matches = item && (!text || text.slice(CLIPBOARD_MARK.length) === item.label);   // the marker names what was copied
        if (image && !text.trim()) { event.preventDefault(); this.pasteImage(image); }   // with text too (Excel, PowerPoint): the text
        else if ((ours || !text) && matches) { event.preventDefault(); this.paste(); }
        else if (ours) { event.preventDefault(); showToast(ui('editor.copyAgain')); }   // copied in another tab or file
        else if (text.trim()) { event.preventDefault(); this.pasteText(text); }
      });
    },
    /** Text from elsewhere: rows with tabs (Excel, Google Sheets, a Word table) become a table, lines that start with a
        bullet or a number ("- ", "• ", "1. ") a list, both in the layout after the selection; anything else a new text box
        in the middle of the slide. */
    pasteText(text) {
      if (editorCanvas.locked()) return;
      const plain = String(text).replace(/\r\n?/g, '\n');
      const lines = plain.split('\n').map(line => line.replace(/[ \t]+$/, '')).filter(line => line.trim());
      const marker = /^\s*(?:[-*•▪◦–·\uF0B7]|\d{1,2}[.)])\s+/;   // (Word puts a tab after its bullet or number)
      const listed = lines.length >= 2 && lines.length <= CONFIG.editor.pasteListMax && lines.every(line => marker.test(line));
      const rows = listed ? [] : this.tabRows(plain);
      const tabbed = rows.filter(row => row.length >= 2 && row[0].trim()).length >= 2;   // (code indented with tabs: its first cells are empty)
      if (tabbed || listed) {
        // (pasted points with a point of a list selected: they join that list, after the point; insertAnchor gives the list itself)
        const point = editorCanvas.layoutAnchorOf(editorCanvas.selected);
        let anchor = listed && point && point.matches('li') && point.parentElement && point.parentElement.matches('ul, ol') && !point.parentElement.closest('.is-free') ? point : editorCanvas.insertAnchor();
        const hostList = anchor && anchor.matches('li') && anchor.parentElement.matches('ul, ol') ? anchor.parentElement : null;
        if (hostList && !listed) anchor = hostList;   // a table goes after the list, not into it
        if (editorLayers.refusesInto(anchor, false)) return;   // a locked container: nothing is added
        this.pasteChange(() => {
          const order = editorCanvas.nextOrder();
          const template = document.createElement('template');
          const pointsOf = () => lines.map((line, n) => '<li class="reveal" style="--order:' + (order + n) + '">' + escapeHtml(line.replace(marker, '').trim().slice(0, 500)) + '</li>').join('');
          if (listed && hostList) {   // a list item is selected: the points join that list, after it
            template.innerHTML = pointsOf();
            let after = anchor;
            Array.from(template.content.children).forEach(item => { after.after(item); after = item; });
            editorCanvas.selected = after;
          } else {
            if (tabbed) {   // the first row: the headings
              const kept = rows.slice(0, CONFIG.editor.pasteTableRows + 1).map(row => row.slice(0, CONFIG.editor.pasteTableColumns).map(cell => cell.trim()));
              const width = Math.max(...kept.map(row => row.length));
              const cells = (row, tag) => Array.from({ length: width }, (unused, index) => '<' + tag + '>' + escapeHtml(row[index] || '').replace(/\n/g, '<br>') + '</' + tag + '>').join('');
              template.innerHTML = '<table class="data-table reveal" style="--order:' + order + '"><thead><tr>' + cells(kept[0], 'th') + '</tr></thead><tbody>' +
                kept.slice(1).map(row => '<tr>' + cells(row, 'td') + '</tr>').join('') + '</tbody></table>';
            } else template.innerHTML = '<ul class="big-list">' + pointsOf() + '</ul>';   // one point per line, without its bullet (the list draws its own)
            const block = template.content.firstElementChild;
            editorCanvas.placeBlock(block, anchor);
            editorCanvas.selected = block;
          }
          this.group = [];
        });
        showToast(ui(listed ? 'editor.pastedList' : 'editor.pastedTable'));
        return;
      }
      this.pasteChange(() => {
        const template = document.createElement('template');
        template.innerHTML = this.freeBlockHtml('textbox');
        const box = template.content.firstElementChild;
        box.removeAttribute('data-fit-text');   // pasted text: its box grows with it (a new empty text box shrinks instead)
        box.style.removeProperty('--h');
        box.textContent = text.replace(/\s+/g, ' ').trim().slice(0, 2000);
        editorCanvas.placeBlock(box, null);
        this.fitPastedBox(box);
        this.moveOffOthers(box);
        editorCanvas.selected = box;
      });
    },
    /** A pasted text box that would run off the slide: wider (up to the slide less its margins) and higher up, so all its
        text shows; a text too long even then gets a box as high as the slide allows and shrinks to fit it (down to half). */
    fitPastedBox(box) {
      const margin = 48, room = CONFIG.stage.height - 2 * margin, top = editorCanvas.freeValue(box, '--y');
      const heightAt = width => { box.style.setProperty('--w', width + 'px'); return editorCanvas.boxInStage(box).height; };
      if (top + editorCanvas.boxInStage(box).height <= CONFIG.stage.height - margin) return;
      const widths = [560, 800, 1040, 1280, CONFIG.stage.width - 2 * margin];   // (wide enough to leave some room, else just to fit)
      const width = widths.find(candidate => heightAt(candidate) <= room * 0.6) || widths.find(candidate => heightAt(candidate) <= room) || widths[widths.length - 1];
      let height = heightAt(width);
      if (height > room) {
        box.setAttribute('data-fit-text', 'shrink');
        box.style.setProperty('--h', room + 'px');
        this.refit(box);
        height = room;
      }
      box.style.setProperty('--x', Math.round((CONFIG.stage.width - width) / 2) + 'px');
      box.style.setProperty('--y', Math.round(clamp(top, margin, CONFIG.stage.height - margin - height)) + 'px');
    },
    /** Tab-separated rows as a spreadsheet puts them on the clipboard: a cell in "quotes" may hold tabs and line breaks
        ("" is one quote); empty rows at the end are left out. */
    tabRows(text) {
      const rows = [];
      let row = [], cell = '', quoted = false, index = 0;
      while (index < text.length) {
        const character = text[index];
        if (quoted) {
          if (character === '"' && text[index + 1] === '"') { cell += '"'; index += 2; continue; }
          if (character === '"') { quoted = false; index++; continue; }
          cell += character; index++; continue;
        }
        if (character === '"' && cell === '') { quoted = true; index++; continue; }
        if (character === '\t') { row.push(cell); cell = ''; index++; continue; }
        if (character === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; index++; continue; }
        cell += character; index++;
      }
      if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
      while (rows.length && rows[rows.length - 1].every(value => !value.trim())) rows.pop();
      return rows;
    },
    /** Keys of the editor that work on elements (no text or field has the keyboard); true when used. */
    onKey(event) {
      const withModifier = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      const element = editorCanvas.selected;
      if (withModifier && key === 'd' && element) { event.preventDefault(); editorCanvas.runAction('duplicate'); return true; }
      if (withModifier && key === 'a' && !event.altKey && !event.shiftKey) { event.preventDefault(); this.selectAll(); return true; }   // every element placed freely on the slide
      if (withModifier && !event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown') && element) { event.preventDefault(); editorCanvas.runAction(event.key === 'ArrowUp' ? 'up' : 'down'); return true; }
      if (event.altKey && !withModifier && event.key === 'ArrowUp' && element) { event.preventDefault(); editorCanvas.runAction('parent'); return true; }
      if (event.key === 'Tab' && !withModifier && !event.altKey && !this.keyboardIsElsewhere()) {
        const list = this.selectableElements();
        if (!list.length) return false;
        event.preventDefault();
        const index = list.indexOf(element);
        const next = index < 0 ? list[event.shiftKey ? list.length - 1 : 0] : list[(index + (event.shiftKey ? -1 : 1) + list.length) % list.length];
        editorCanvas.selectElement(next);
        return true;
      }
      if (event.key === '?' && !withModifier) { event.preventDefault(); this.showShortcuts(); return true; }
      if (event.code === 'Digit2' && event.shiftKey && !withModifier && !event.altKey) { event.preventDefault(); this.zoomToSelection(); return true; }   // Shift+2
      if (event.code === 'Digit1' && event.shiftKey && !withModifier && !event.altKey) { event.preventDefault(); this.setZoom(1); return true; }   // Shift+1: the whole slide
      return false;
    },
    /** Ctrl+plus / minus / 0 zoom the slide, not the whole page (also while a text or field has the keyboard). */
    onZoomKey(event) {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || !['=', '+', '-', '_', '0'].includes(event.key)) return false;
      // German, Spanish, Italian keyboards: the key right of P types "+"; with a free element selected (and no text typed in) it is One layer forward
      const typing = document.activeElement && (document.activeElement.isContentEditable || document.activeElement.matches('input, textarea, select'));
      if (event.code === 'BracketRight' && !typing && editorCanvas.selected && editorCanvas.isFree(editorCanvas.selected)) return false;
      event.preventDefault();
      this.setZoom(event.key === '0' ? 1 : editorCanvas.zoom * (event.key === '-' || event.key === '_' ? 1 / 1.25 : 1.25));
      return true;
    },
    /** Help › Keyboard shortcuts (or ?): the keys in groups, everyday ones first, a field that finds a key by its words,
        and the keys while presenting at the end. */
    showShortcuts() {
      const groups = [
        ['editor.keysEveryday', ['ctrlS', 'ctrlShiftS', 'ctrlZ', 'ctrlY', 'ctrlC', 'ctrlX', 'ctrlV', 'ctrlD', 'delete', 'enter', 'f2', 'escape', 'ctrlK', 'ctrlF', 'f7', 'question']],
        ['editor.keysText', ['ctrlShiftSize', 'ctrlShiftAlign']],
        ['editor.keysArrange', ['tab', 'altUp', 'shiftClick', 'arrows', 'ctrlUpDown', 'altDrag', 'ctrlDrag', 'shiftCorner', 'ctrlResize', 'shiftRotate', 'altTurn', 'altHover', 'ctrlAltCV', 'frontBack', 'ctrlG', 'rightClick', 'doubleClick']],
        ['editor.keysSlides', ['pages', 'ctrlM', 'ctrlShiftD', 'overview', 'zoom', 'zoomSelection', 'space', 'grid', 'f5']],
        ['editor.keysKeyboard', ['f6', 'f10', 'shiftF10']],
      ];
      const dialog = editor.openDialog(ui('editor.shortcutsTitle'), { done: true });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<input type="search" class="editor-shortcuts-find" data-ui-placeholder="editor.keysFind" aria-label="' + escapeHtml(ui('editor.keysFind')) + '">' +
        groups.map(([title, names]) => '<section class="editor-shortcuts-group"><h4 class="editor-shortcuts-head">' + escapeHtml(ui(title)) + '</h4><dl class="editor-shortcuts">' +
          names.map(name => '<dt>' + escapeHtml(ui('editor.key_' + name)) + '</dt><dd>' + escapeHtml(ui('editor.key_' + name + 'Text')) + '</dd>').join('') + '</dl></section>').join('') +
        // and the keys while presenting (the Keys drawer's list, section 11): the pen, the spotlight, a black screen…
        '<section class="editor-shortcuts-group"><h4 class="editor-shortcuts-head">' + escapeHtml(ui('editor.shortcutsPresenting')) + '</h4><div class="editor-shortcuts-present keys-drawer-list">' + keyListHtml() + '</div></section>';
      applyInterfaceTexts(grid);
      const find = grid.querySelector('.editor-shortcuts-find');
      find.addEventListener('input', () => {   // a word ("copy", "slide", "pen"): only the keys that say it
        const words = find.value.trim().toLowerCase();
        grid.querySelectorAll('.editor-shortcuts-group').forEach(group => {
          let any = false;
          group.querySelectorAll('dt').forEach(term => { const show = !words || (term.textContent + ' ' + term.nextElementSibling.textContent).toLowerCase().includes(words); term.hidden = term.nextElementSibling.hidden = !show; any = any || show; });
          group.querySelectorAll('.editor-shortcuts-present > div').forEach(row => { const show = !words || row.textContent.toLowerCase().includes(words); row.hidden = !show; any = any || show; });
          group.hidden = !any;
        });
      });
    },

    /* ---- Several elements (Shift+click): align, spread, move and delete together ---- */
    /** Adds or removes an element; the selected element is the first one. True when the click was used. */
    toggleGroup(element) {
      if (!element) return false;
      if (!this.group.length && editorCanvas.selected && editorCanvas.selected !== element) this.group.push(editorCanvas.selected);
      const index = this.group.indexOf(element);
      if (index >= 0) this.group.splice(index, 1); else this.group.push(element);
      this.group = this.group.filter(item => editorCanvas.scene && editorCanvas.scene.contains(item) && !this.group.some(other => other !== item && other.contains(item)));
      if (this.group.length < 2) {   // one left: an ordinary selection
        const only = this.group[0] || null;
        this.group = [];
        editorCanvas.selectElement(only);
      } else {
        if (!this.group.includes(editorCanvas.selected)) editorCanvas.selectElement(this.group[0]);
        // the keyboard leaves the text it was in, so Delete and the arrows work on the group
        const active = document.activeElement;
        if (active && active.isContentEditable && editorCanvas.scene.contains(active)) { editorCanvas.finishTyping(); active.blur(); window.getSelection().removeAllRanges(); }
        editor.panelTab = 'element';
        editor.renderPanel();
      }
      this.drawGroup();
      return true;
    },
    /** Select all: every element placed freely on the slide (a group counts as one; locked and hidden ones are left out).
        like: only those of its kind (the same shape, or the same sort of element). */
    selectAll(like) {
      const scene = editorCanvas.scene;
      if (!scene || editorCanvas.locked()) return;
      const kindOf = item => (item.matches('.shape') ? 'shape:' + item.getAttribute('data-shape') : item.hasAttribute('data-group') ? 'group' : item.matches('.label-box') ? 'label' : item.matches('.note-box') ? 'note' : item.tagName + '.' + (item.classList[0] || ''));
      let items = Array.from(scene.querySelectorAll('.is-free')).filter(item => !item.parentElement.closest('.is-free') && !editorLayers.isLocked(item) && !item.closest('[data-editor-hidden]') && item.getClientRects().length);
      if (like && like.parentElement.closest('.is-free')) { showToast(ui('editor.selectLikeInGroup')); return; }   // (inside a group: the group is what is selected with the others)
      if (like) items = items.filter(item => kindOf(item) === kindOf(like));
      if (!items.length) { showToast(ui('editor.selectAllNone')); return; }
      editorCanvas.finishTyping();
      if (items.length === 1) { this.group = []; editorCanvas.selectElement(items[0]); if (like) showToast(ui('editor.selectLikeOnly')); return; }
      this.group = items;
      editorCanvas.selectElement(like && items.includes(like) ? like : items[0]);
      const active = document.activeElement;   // the keyboard leaves a text it was in: Delete and the arrows work on all of them
      if (active && active.isContentEditable && scene.contains(active)) active.blur();
      editor.panelTab = 'element';
      editor.renderPanel();
      this.drawGroup();
      showToast(ui('editor.selectAllDone', { count: items.length }));
    },
    /** The box drawn on the slide (slide px): the outermost elements that lie wholly inside it are selected (a card,
        not its texts; a group, not its members; locked and hidden ones are left out). add: on top of the selection. */
    selectInBox(box, add) {
      const scene = editorCanvas.scene;
      if (!scene || editorCanvas.locked()) return;
      const inside = item => { const b = editorCanvas.boxInStage(item); return b.width > 0 && b.left >= box.left - 1 && b.top >= box.top - 1 && b.left + b.width <= box.left + box.width + 1 && b.top + b.height <= box.top + box.height + 1; };
      const found = editorLayers.layerElements().filter(item => !item.matches('.content, .slide-footer, .logo, [data-editor-wrap]') && !item.closest('[data-editor-hidden]') &&
        !editorLayers.isLocked(item) && !(item.parentElement && item.parentElement.closest('[data-group]')) && inside(item));
      let items = found.filter(item => !found.some(other => other !== item && other.contains(item)));
      if (add) items = Array.from(new Set((this.group.length ? this.group : editorCanvas.selected && editorCanvas.selected !== scene.querySelector('.content') ? [editorCanvas.selected] : []).concat(items)));
      items = items.filter(item => scene.contains(item) && !items.some(other => other !== item && other.contains(item)));
      if (!items.length) return;
      editorCanvas.finishTyping();
      if (items.length === 1) { this.group = []; editorCanvas.selectElement(items[0]); return; }
      this.group = items;
      editorCanvas.selectElement(items[0]);
      const active = document.activeElement;
      if (active && active.isContentEditable && scene.contains(active)) active.blur();
      editor.panelTab = 'element';
      editor.renderPanel();
      this.drawGroup();
      showToast(ui('editor.selectAllDone', { count: items.length }));
    },
    /** A dashed outline around every element of the group (drawn with the selection). */
    drawGroup() {
      const overlay = editorCanvas.stageElement && editorCanvas.stageElement.querySelector('.editor-overlay');
      if (!overlay) return;
      overlay.querySelectorAll('.editor-group-box').forEach(box => box.remove());
      this.group = this.group.filter(item => editorCanvas.scene && editorCanvas.scene.contains(item));
      if (this.group.length < 2) { editorCommands.placeBar(); return; }
      this.group.forEach(item => {
        const box = editorCanvas.boxInStage(item);
        const outline = document.createElement('div');
        outline.className = 'editor-group-box';
        Object.assign(outline.style, { left: box.left + 'px', top: box.top + 'px', width: box.width + 'px', height: box.height + 'px' });
        overlay.appendChild(outline);
      });
      editorCommands.placeBar();   // several selected: no selection bar (section 20c)
    },
    groupSectionHtml(disabled) {
      if (this.group.length < 2) return '';
      const button = (action, label) => '<button data-action="' + action + '"' + disabled + ' data-ui="' + label + '"></button>';
      const free = this.group.filter(item => editorCanvas.isFree(item)).length;
      return '<h4>' + escapeHtml(ui('editor.groupTitle', { count: this.group.length })) + '</h4>' +
        (free < this.group.length ? '<p class="editor-note">' + escapeHtml(ui('editor.groupNeedsFree', { count: this.group.length - free })) + '</p>' : '') +
        '<div class="editor-buttons">' + button('align-left', 'editor.alignLefts') + button('align-centre', 'editor.alignCentres') + button('align-right', 'editor.alignRights') + '</div>' +
        '<div class="editor-buttons">' + button('align-top', 'editor.alignTops') + button('align-middle', 'editor.alignMiddles') + button('align-bottom', 'editor.alignBottoms') + '</div>' +
        '<div class="editor-buttons">' + button('same-width', 'editor.matchWidth') + button('same-height', 'editor.matchHeight') + '</div>' +
        '<div class="editor-buttons editor-stagger">' + button('arrange-row', 'editor.arrangeRow') + button('arrange-column', 'editor.arrangeColumn') +
        '<input type="number" min="0" max="400" step="4" data-tool-field="arrangeGap" value="' + (this.arrangeGap ?? CONFIG.editor.gridGapPx) + '" title="' + escapeHtml(ui('editor.arrangeGapTooltip')) + '" aria-label="' + escapeHtml(ui('editor.arrangeGapTooltip')) + '"></div>' +
        '<div class="editor-buttons">' + button('arrange-grid', 'editor.arrangeGrid') + (this.group.length === 2 ? button('swap-places', 'editor.swapPlaces') + button('connect-arrow', 'editor.connectArrow') : '') + '</div>' +
        (this.group.length === 2 && this.group.some(item => item.matches('.shape')) ? '<div class="editor-buttons">' + button('follow-shape', 'editor.followShape') + '</div>' : '') +
        '<div class="editor-buttons">' + button('spread-across', 'editor.spreadAcross') + button('spread-down', 'editor.spreadDown') + button('group-delete', 'editor.groupDelete') +
        '<button data-action="group-clear" data-ui="editor.groupClear"></button></div>' +
        '<p class="editor-note" data-ui="editor.groupAppearNote"></p>' +
        '<div class="editor-buttons">' + button('group-appear-sequence', 'editor.groupAppearSequence') + button('group-appear-clicks', 'editor.groupAppearClicks') + button('group-appear-together', 'editor.groupAppearTogether') + '</div>' +
        '<p class="editor-note" data-ui="editor.staggerNote"></p><div class="editor-buttons editor-stagger">' +
        '<input type="number" min="0" max="5000" step="10" data-tool-field="staggerStep" value="' + (this.staggerStep ?? CONFIG.editor.staggerMs) + '" title="' + escapeHtml(ui('editor.staggerStepTooltip')) + '" aria-label="' + escapeHtml(ui('editor.staggerStepTooltip')) + '">' +
        button('stagger-forward', 'editor.staggerForward') + button('stagger-reverse', 'editor.staggerReverse') + button('stagger-middle', 'editor.staggerMiddle') + button('stagger-random', 'editor.staggerRandom') + '</div>' +
        '<div class="editor-buttons">' + button('group-make', 'editor.groupMake') + '</div>';
    },
    /** The freely placed elements of the group with their boxes (stage pixels). */
    freeMembers() {
      return this.group.filter(item => editorCanvas.isFree(item) && !editorLayers.isLocked(item)).map(item => ({ item, box: editorCanvas.boxInStage(item) }));   // a locked one stays
    },
    /** Moves a free element by dx / dy stage pixels (its --x / --y count from its parent: the same scale). */
    shift(item, dx, dy) {
      item.style.setProperty('--x', Math.round(editorCanvas.freeValue(item, '--x') + dx) + 'px');
      item.style.setProperty('--y', Math.round(editorCanvas.freeValue(item, '--y') + dy) + 'px');
    },
    alignGroup(edge) {
      if (editorCanvas.locked()) { showToast(ui('editor.scriptedNote')); return; }
      if (this.group.length < 2) { this.alignOnSlide(edge); return; }
      if (this.refusesInTurnedGroup()) return;
      const members = this.freeMembers();
      if (members.length < 2) { showToast(ui('editor.groupNeedsFree', { count: this.group.length - members.length })); return; }
      const left = Math.min(...members.map(m => m.box.left)), right = Math.max(...members.map(m => m.box.left + m.box.width));
      const top = Math.min(...members.map(m => m.box.top)), bottom = Math.max(...members.map(m => m.box.top + m.box.height));
      editorCanvas.change(() => members.forEach(({ item, box }) => {
        const dx = { left: left - box.left, centre: (left + right) / 2 - (box.left + box.width / 2), right: right - (box.left + box.width) }[edge] || 0;
        const dy = { top: top - box.top, middle: (top + bottom) / 2 - (box.top + box.height / 2), bottom: bottom - (box.top + box.height) }[edge] || 0;
        this.shift(item, dx, dy);
      }));
    },
    /** One element placed freely: lined up on the slide (left, right, top, bottom: at the slide's margin; centre, middle: its middle). */
    alignOnSlide(edge) {
      const item = editorCanvas.selected;
      if (!item || !editorCanvas.isFree(item)) { showToast(ui('editor.alignNeedsFree')); return; }
      if (editorLayers.refuses([item])) return;
      for (let parent = item.parentElement; parent && parent !== editorCanvas.scene; parent = parent.parentElement) if (parseFloat(parent.style.rotate)) { showToast(ui('editor.alignTurnedGroup')); return; }   // (its places count in the turned group's frame)
      const box = editorCanvas.boxInStage(item), pad = getComputedStyle(editorCanvas.scene);
      const width = CONFIG.stage.width, height = CONFIG.stage.height;
      const dx = { left: parseFloat(pad.paddingLeft) - box.left, centre: width / 2 - (box.left + box.width / 2), right: width - parseFloat(pad.paddingRight) - (box.left + box.width) }[edge] || 0;
      const dy = { top: parseFloat(pad.paddingTop) - box.top, middle: height / 2 - (box.top + box.height / 2), bottom: height - parseFloat(pad.paddingBottom) - (box.top + box.height) }[edge] || 0;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
      editorCanvas.change(() => this.shift(item, dx, dy));
    },
    /** Fill: the element's whole box (border included) over the whole slide or one half of it, edge to edge (a picture is
        cropped to it: its frame covers). Its turn stays; inside a turned group it is refused, as Align on the slide. */
    fillArea(area) {
      const item = editorCanvas.selected;
      if (!item || !editorCanvas.isFree(item)) { showToast(ui('editor.alignNeedsFree')); return; }
      if (item.hasAttribute('data-group')) { showToast(ui('editor.fillNoGroup')); return; }   // (its elements would not follow its box)
      if (editorLayers.refuses([item])) return;
      for (let parent = item.parentElement; parent && parent !== editorCanvas.scene; parent = parent.parentElement) if (parseFloat(parent.style.rotate)) { showToast(ui('editor.alignTurnedGroup')); return; }
      const W = CONFIG.stage.width, H = CONFIG.stage.height;
      const target = { slide: [0, 0, W, H], left: [0, 0, W / 2, H], right: [W / 2, 0, W / 2, H], top: [0, 0, W, H / 2], bottom: [0, H / 2, W, H / 2] }[area];
      if (!target) return;
      const [left, top, width, height] = target;
      editorCanvas.change(() => {
        const rotation = item.style.rotate;
        item.style.rotate = '';   // its own box, not the box around its turned shape
        if (getComputedStyle(item).maxWidth !== 'none') item.style.maxWidth = 'none';   // (a text that keeps its lines short would stop before the edge)
        const media = item.matches('img, video') ? item : item.querySelector(':scope > img, :scope > video');
        if (media && !media.style.objectFit && !(media.matches('img') && this.imageZoomOf(media))) media.style.objectFit = 'cover';   // a picture is cropped to the area, not squashed
        const style = getComputedStyle(item);
        const extraW = item.offsetWidth - (parseFloat(style.width) || item.offsetWidth), extraH = item.offsetHeight - (parseFloat(style.height) || item.offsetHeight);   // padding and border
        item.style.setProperty('--w', Math.round(width - extraW) + 'px');
        item.style.setProperty('--h', Math.round(height - extraH) + 'px');
        const origin = editorCanvas.freeOrigin(item);
        item.style.setProperty('--x', Math.round(left - origin.left) + 'px');
        item.style.setProperty('--y', Math.round(top - origin.top) + 'px');
        const box = editorCanvas.boxInStage(item);   // put right once (a parent with a border or padding)
        if (Math.abs(box.left - left) >= .5) item.style.setProperty('--x', Math.round(editorCanvas.freeValue(item, '--x') + left - box.left) + 'px');
        if (Math.abs(box.top - top) >= .5) item.style.setProperty('--y', Math.round(editorCanvas.freeValue(item, '--y') + top - box.top) + 'px');
        this.refit(item);   // (Keep fitting: its text fills the area)
        item.style.rotate = rotation;
      });
    },
    /** Same width / Same height: the others get the whole size (border included) of the element selected first, each around its
        own middle. A picture keeps its proportions (both sides scale); a group (its elements would not follow) is left out; a
        height only goes to what has a height of its own (shapes, images, videos: a text's height follows its words). */
    matchSize(side) {
      const first = editorCanvas.selected;
      if (editorCanvas.locked() || !first || this.group.length < 2) return;
      const keepsRatio = item => item.matches('img, video, .image-frame, .video-frame, [data-keep-ratio]') || !!item.querySelector(':scope > img, :scope > video');
      const hasHeight = item => !!item.style.getPropertyValue('--h') || item.matches('.shape') || keepsRatio(item);
      const targets = this.freeMembers().map(member => member.item).filter(item => item !== first && !item.hasAttribute('data-group') && (side === 'width' || hasHeight(item)));
      if (!targets.length) { showToast(ui('editor.sameSizeNone')); return; }
      const wanted = side === 'width' ? first.offsetWidth : first.offsetHeight;
      editorCanvas.change(() => targets.forEach(item => {
        const style = getComputedStyle(item), outerW = item.offsetWidth, outerH = item.offsetHeight;
        const extraW = outerW - parseFloat(style.width), extraH = outerH - parseFloat(style.height);   // padding and border (--w / --h are the inside)
        let newW = outerW, newH = outerH;
        if (keepsRatio(item)) {   // both sides of the picture by the same factor (its border stays: a polaroid's wide edge too)
          const factor = Math.max(1, wanted - (side === 'width' ? extraW : extraH)) / Math.max(1, side === 'width' ? outerW - extraW : outerH - extraH);
          newW = (outerW - extraW) * factor + extraW; newH = (outerH - extraH) * factor + extraH;
          item.style.setProperty('--w', Math.max(1, Math.round(newW - extraW)) + 'px');
          if (item.style.getPropertyValue('--h')) item.style.setProperty('--h', Math.max(1, Math.round(newH - extraH)) + 'px');
          newW = item.offsetWidth; newH = item.offsetHeight;   // (as it is now laid out: around its middle exactly)
        } else if (side === 'width') { newW = wanted; item.style.setProperty('--w', Math.max(1, Math.round(newW - extraW)) + 'px'); }
        else { newH = wanted; item.style.setProperty('--h', Math.max(1, Math.round(newH - extraH)) + 'px'); }
        this.shift(item, (outerW - newW) / 2, (outerH - newH) / 2);   // around its middle
        this.refit(item);   // (Keep fitting: its text fills the new size)
      }));
    },
    /** Arrange in a grid: in reading order, in rows and columns (about square), each cell as big as the largest element,
        evenly apart (CONFIG.editor.gridGapPx), from the top left of the selection; each sits in the middle of its cell. */
    /** Repeat in a row: one freely placed element and copies of it, `count` in all, side by side (the gap of In a row),
        all of them selected afterwards (to move, stagger or style together). Refused when the row would leave the slide. */
    repeatInRow(count, axis = 'x') {   // axis 'y': one under the other (Repeat in a column)
      const element = editorCanvas.selected;
      if (!element || !editorCanvas.isFree(element) || editorCanvas.locked() || !(count >= 2) || editorLayers.refuses([element])) return;
      for (let parent = element.parentElement; parent && parent !== editorCanvas.scene; parent = parent.parentElement) if (parseFloat(parent.style.rotate)) { showToast(ui('editor.alignTurnedGroup')); return; }   // (its places count in that turned frame)
      const box = editorCanvas.boxInStage(element), gap = clamp(Number(this.arrangeGap ?? CONFIG.editor.gridGapPx), 0, 400);
      const across = axis !== 'y';
      if (across ? box.left + count * box.width + (count - 1) * gap > CONFIG.stage.width + 1 : box.top + count * box.height + (count - 1) * gap > CONFIG.stage.height + 1) { showToast(ui(across ? 'editor.repeatTooWide' : 'editor.repeatTooTall', { count })); return; }
      editor.nextLabel = ui('editor.repeatHistory', { count });
      editorCanvas.change(() => {
        const copies = [];
        let after = element;
        for (let index = 1; index < count; index++) {
          const copy = element.cloneNode(true);
          copy.classList.remove('is-editor-selected');
          copy.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
          copy.removeAttribute('id');
          editorReview.stripIds(copy);   // (the copy is a new element for a reviewer's comment)
          editorLayers.unmark(copy);
          [copy, ...copy.querySelectorAll('[data-morph]')].forEach(node => node.removeAttribute('data-morph'));   // (one glide name per slide)
          editorCanvas.placeBlock(copy, after);
          if (across) this.shift(copy, index * (box.width + gap), 0); else this.shift(copy, 0, index * (box.height + gap));
          copies.push(copy);
          after = copy;
        }
        editorCanvas.selected = element;
        this.group = [element].concat(copies);
      }, { rerender: true });
      editor.nextLabel = null;
    },
    /** layout 'grid' (rows and columns), 'row' (side by side, each its own width) or 'column' (one under the other): this.arrangeGap apart. */
    arrangeGrid(layout = 'grid') {
      if (editorCanvas.locked() || this.refusesInTurnedGroup()) return;
      const members = this.readingOrder(this.freeMembers().map(member => member.item)).map(item => ({ item, box: editorCanvas.boxInStage(item) }));
      const lockedCount = this.group.filter(item => editorLayers.isLocked(item)).length;
      if (members.length < 2) { showToast(lockedCount ? ui('editor.lockedLeftOut', { count: lockedCount }) : ui('editor.groupNeedsFree', { count: this.group.length - members.length })); return; }
      const gap = clamp(Number(this.arrangeGap ?? CONFIG.editor.gridGapPx), 0, 400);
      if (layout === 'row' || layout === 'column') {   // in reading order, from the first one's place; lined up on their middles
        const across = layout === 'row', W = CONFIG.stage.width, H = CONFIG.stage.height;
        const along = m => (across ? m.box.width : m.box.height), side = m => (across ? m.box.height : m.box.width);
        const total = members.reduce((sum, m) => sum + along(m), 0) + gap * (members.length - 1), widest = Math.max(...members.map(side));
        if (total > (across ? W : H)) { showToast(ui('editor.gridTooBig')); return; }
        let position = clamp(Math.min(...members.map(m => (across ? m.box.left : m.box.top))), 0, (across ? W : H) - total);
        const middle = clamp(Math.min(...members.map(m => (across ? m.box.top : m.box.left))) + widest / 2, widest / 2, (across ? H : W) - widest / 2);
        editorCanvas.change(() => members.forEach(m => {
          const x = across ? position : middle - m.box.width / 2, y = across ? middle - m.box.height / 2 : position;
          this.shift(m.item, x - m.box.left, y - m.box.top);
          position += along(m) + gap;
        }));
        if (lockedCount) showToast(ui('editor.lockedLeftOut', { count: lockedCount }));
        return;
      }
      const columns = Math.ceil(Math.sqrt(members.length)), rows = Math.ceil(members.length / columns);
      const cellWidth = Math.max(...members.map(m => m.box.width)), cellHeight = Math.max(...members.map(m => m.box.height));
      const gridWidth = columns * cellWidth + (columns - 1) * gap, gridHeight = rows * cellHeight + (rows - 1) * gap;
      if (gridWidth > CONFIG.stage.width || gridHeight > CONFIG.stage.height) { showToast(ui('editor.gridTooBig')); return; }
      // from the selection's top left, pulled back so the whole grid stays on the slide
      const left = clamp(Math.min(...members.map(m => m.box.left)), 0, CONFIG.stage.width - gridWidth), top = clamp(Math.min(...members.map(m => m.box.top)), 0, CONFIG.stage.height - gridHeight);
      editorCanvas.change(() => members.forEach(({ item, box }, index) => {
        const column = index % columns, row = Math.floor(index / columns);
        const x = left + column * (cellWidth + gap) + (cellWidth - box.width) / 2, y = top + row * (cellHeight + gap) + (cellHeight - box.height) / 2;
        this.shift(item, x - box.left, y - box.top);
      }));
      if (lockedCount) showToast(ui('editor.lockedLeftOut', { count: lockedCount }));
    },
    /** Places count in their parent's frame: in a turned group a move on the slide would go elsewhere. True (and a message) then. */
    refusesInTurnedGroup() {
      const turned = this.group.some(item => { for (let parent = item.parentElement; parent && parent !== editorCanvas.scene; parent = parent.parentElement) if (parseFloat(parent.style.rotate)) return true; return false; });
      if (turned) showToast(ui('editor.alignTurnedGroup'));
      return turned;
    },
    /** Swap places: two selected elements trade places (each keeps its own size; their middles swap). */
    /** → Connect with an arrow (two selected): a new arrow shape from the edge of the one selected first to the edge of the
        other, a little apart from both, turned to point at it. It stays connected: when either moves or changes size, it
        follows (updateConnectors; data-connect="a1 a2" on the arrow, data-anchor on the two). Dragging the arrow itself, or
        Follows the two elements off, makes it an ordinary arrow. */
    connectArrow() {
      if (editorCanvas.locked() || this.group.length !== 2) return;
      const first = editorCanvas.selected && this.group.includes(editorCanvas.selected) ? editorCanvas.selected : this.group[0];
      const second = this.group.find(item => item !== first);
      const geometry = this.connectorGeometry(first, second);
      if (!geometry) { showToast(ui('editor.connectTooClose')); return; }
      editor.nextLabel = ui('editor.connectArrow');
      editorCanvas.change(() => {
        const template = document.createElement('template');
        template.innerHTML = this.freeBlockHtml('arrow');
        const arrow = template.content.firstElementChild;
        editorCanvas.placeBlock(arrow, null);
        const anchorOf = item => {   // a name of its own on the slide (kept in the file)
          if (!item.getAttribute('data-anchor')) {   // higher than any name in the file or on the canvas, also those arrows still point to (never reused)
            const names = [editor.model, editorCanvas.scene].flatMap(root => Array.from(root.querySelectorAll('[data-anchor], [data-connect]')))
              .flatMap(node => [node.getAttribute('data-anchor'), ...String(node.getAttribute('data-connect') || '').split(/\s+/)]);
            const used = names.map(name => parseInt(String(name || '').slice(1), 10) || 0);
            item.setAttribute('data-anchor', 'a' + (Math.max(0, ...used) + 1));
          }
          return item.getAttribute('data-anchor');
        };
        arrow.setAttribute('data-connect', anchorOf(first) + ' ' + anchorOf(second));
        this.applyConnector(arrow, geometry);
        editorCanvas.selected = arrow;
        this.group = [];
      }, { rerender: true });
      editor.nextLabel = null;
    },
    /** Where the arrow from `first` to `second` goes: from edge to edge (a turned element: its own turned edge), or null when too close. */
    connectorGeometry(first, second) {
      const upright = item => { const turn = item.style.rotate; item.style.rotate = ''; const box = editorCanvas.boxInStage(item); item.style.rotate = turn; return Object.assign(box, { turn: (parseFloat(turn) || 0) * Math.PI / 180 }); };
      const boxA = upright(first), boxB = upright(second);
      const a = { x: boxA.left + boxA.width / 2, y: boxA.top + boxA.height / 2 }, b = { x: boxB.left + boxB.width / 2, y: boxB.top + boxB.height / 2 };
      const distance = Math.hypot(b.x - a.x, b.y - a.y);
      if (distance < 1) return null;
      const ux = (b.x - a.x) / distance, uy = (b.y - a.y) / distance;
      const reach = box => {   // from its middle to its edge, that way (in the element's own, turned directions)
        const lx = ux * Math.cos(box.turn) + uy * Math.sin(box.turn), ly = -ux * Math.sin(box.turn) + uy * Math.cos(box.turn);
        return Math.min(Math.abs(lx) > 1e-9 ? box.width / 2 / Math.abs(lx) : Infinity, Math.abs(ly) > 1e-9 ? box.height / 2 / Math.abs(ly) : Infinity);
      };
      const gap = CONFIG.editor.connectGapPx;
      const start = { x: a.x + ux * (reach(boxA) + gap), y: a.y + uy * (reach(boxA) + gap) };
      const end = { x: b.x - ux * (reach(boxB) + gap), y: b.y - uy * (reach(boxB) + gap) };
      const length = (end.x - start.x) * ux + (end.y - start.y) * uy;
      if (length < CONFIG.editor.connectMinPx) return null;
      return { length: Math.round(length), middle: { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 }, angle: Math.round(Math.atan2(uy, ux) * 180 / Math.PI * 10) / 10 };
    },
    applyConnector(arrow, geometry) {
      const height = 40, w = geometry.length, head = CONFIG.editor.connectHeadPx;
      arrow.style.setProperty('--x', Math.round(geometry.middle.x - w / 2) + 'px');
      arrow.style.setProperty('--y', Math.round(geometry.middle.y - height / 2) + 'px');
      arrow.style.setProperty('--w', w + 'px');
      arrow.style.setProperty('--h', height + 'px');
      if (geometry.angle) arrow.style.rotate = geometry.angle + 'deg'; else arrow.style.removeProperty('rotate');
      // its drawing in real pixels: a head of the usual size however long it is (not stretched with the box)
      const svg = arrow.querySelector(':scope > svg');
      if (!svg) return;
      svg.setAttribute('viewBox', '0 0 ' + w + ' ' + height);
      svg.innerHTML = SHAPES.arrow.replace('x1="0" y1="50" x2="92" y2="50"', 'x1="0" y1="' + height / 2 + '" x2="' + (w - 3) + '" y2="' + height / 2 + '"')
        .replace('M80 36 L100 50 L80 64', 'M' + (w - head) + ' ' + (height / 2 - head * .7) + ' L' + w + ' ' + height / 2 + ' L' + (w - head) + ' ' + (height / 2 + head * .7));
    },
    /** Every connected arrow on the canvas follows its two elements (called before each write to the file). One of them
        gone, hidden or too close: it stays as it is. */
    updateConnectors(scene) {
      if (!scene || this.playStep >= 0) return;
      scene.querySelectorAll(':scope > .shape[data-shape="arrow"][data-connect]').forEach(arrow => {
        const [from, to] = String(arrow.getAttribute('data-connect')).split(/\s+/).map(name => scene.querySelector('[data-anchor="' + CSS.escape(name || '') + '"]'));
        if (!from || !to || !from.getClientRects().length || !to.getClientRects().length) return;
        const geometry = this.connectorGeometry(from, to);
        if (!geometry) return;
        this.applyConnector(arrow, geometry);
      });
    },
    swapPlaces() {
      if (editorCanvas.locked() || this.refusesInTurnedGroup()) return;
      const members = this.freeMembers();
      if (this.group.length === 2 && this.group.some(item => editorLayers.isLocked(item))) { showToast(ui('editor.swapLocked')); return; }
      if (this.group.length !== 2 || members.length !== 2) { showToast(ui('editor.swapNeedsTwo')); return; }
      const [a, b] = members, middle = box => ({ x: box.left + box.width / 2, y: box.top + box.height / 2 });
      const ma = middle(a.box), mb = middle(b.box);
      editorCanvas.change(() => { this.shift(a.item, mb.x - ma.x, mb.y - ma.y); this.shift(b.item, ma.x - mb.x, ma.y - mb.y); });
    },
    /** Equal space between the elements, between the first and the last one (left to right, or top to bottom). */
    spreadGroup(axis) {
      const members = this.freeMembers();
      if (members.length < 3 || editorCanvas.locked()) { showToast(ui('editor.spreadNeedsThree')); return; }
      const start = axis === 'x' ? 'left' : 'top', size = axis === 'x' ? 'width' : 'height';
      members.sort((a, b) => a.box[start] - b.box[start]);
      const first = members[0].box, last = members[members.length - 1].box;
      const used = members.reduce((sum, m) => sum + m.box[size], 0);
      const gap = (last[start] + last[size] - first[start] - used) / (members.length - 1);
      let position = first[start];
      editorCanvas.change(() => members.forEach(({ item, box }) => {
        const delta = position - box[start];
        this.shift(item, axis === 'x' ? delta : 0, axis === 'y' ? delta : 0);
        position += box[size] + gap;
      }));
    },
    deleteGroup() {
      if (editorCanvas.locked() || this.group.length < 2 || editorLayers.refusesRemoval(this.group)) return;
      const members = this.group.slice();
      this.group = [];
      editorCanvas.change(() => { members.forEach(item => item.remove()); editorCanvas.selected = null; }, { rerender: true });
      editorCanvas.selectElement(null);
    },
    /** Arrow keys with a group: every freely placed element of it moves. */
    nudgeGroup([dx, dy]) {
      const layout = editorCanvas.groupLayoutMembers();   // items in the layout: placed freely where they are first, so all move
      const moving = () => this.group.filter(item => editorCanvas.isFree(item) && !editorLayers.isLocked(item));   // a locked one stays
      if ((!moving().length && !layout.length) || editorCanvas.locked()) return;
      editorCanvas.change(() => {
        if (layout.length) editorCanvas.freeTogether(layout);
        moving().forEach(item => this.shift(item, dx, dy));
      });
      if (layout.length) showToast(ui('editor.groupFreedToMove'));
    },
    /** Ctrl+D (or Duplicate) with several selected: each gets a copy right after itself; the copies are the new group. */
    duplicateGroup() {
      if (editorCanvas.locked() || this.group.length < 2 || this.group.some(member => editorLayers.refusesInto(member))) return;
      const members = this.inDocumentOrder(this.group);
      editorCanvas.change(() => {
        const copies = members.map(member => {
          const copy = member.cloneNode(true);
          copy.classList.remove('is-editor-selected');
          copy.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
          copy.removeAttribute('id');
          editorReview.stripIds(copy);   // (the copy is a new element for a reviewer's comment)
          editorLayers.unmark(copy);
          [copy, ...copy.querySelectorAll('[data-morph]')].forEach(node => node.removeAttribute('data-morph'));   // (one glide name per slide)
          editorCanvas.placeBlock(copy, member);
          return copy;
        });
        this.moveOffOthers(copies.filter(copy => editorCanvas.isFree(copy)));   // visible next to the originals
        editorCanvas.selected = copies[0];
        this.group = copies;
      }, { rerender: true });
    },
