//@ Section 19: editorTools methods for clipboard and keys.
//@ inside: const editorTools = { ... } (from 19-tools-buttons)
//@ uses: editor, editorCanvas, showToast, CONFIG, editorLayers, stage, escapeHtml, clamp, assetRefsOf, hasOwn (from 17-editor-core, 18-editor-canvas, 03c-interface, 01-config, 20-editor-extras, 02-state, 03-helpers, 15-images)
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
      const removes = cut && !blocked;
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
      assetRefsOf(copy).forEach(ref => { if (hasOwn(assets, ref.name)) files[ref.name] = assets[ref.name]; });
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
    /** Paste: the copied elements go after the selection, or freely on the slide, in one undo step. */
    paste() {
      const item = this.clipboardItem();
      if (!item || !item.html) { showToast(ui('cmd.needsClipboardLong')); return; }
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
        const blocks = Array.from(template.content.children).map(block => editorCanvas.freshCopy(block));   // (a new element: unlocked, visible, no comment)
        blocks.forEach(block => {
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
    pastedTotals: new WeakMap(),   // (a pasted table -> the rows its source had, when more than it kept)
    /** A paste as one undo step named "Paste": what came in stays selected and the Element tab shows its settings. */
    /** Turns a table into a chart (one undo step): its first column names the bars, the number columns (up to 4) are the series. A table with no numbers stays. */
    tableAsChart(table) {
      if (!table || !editorCanvas.scene || !editorCanvas.scene.contains(table)) return;
      const rows = Array.from(table.rows).map(row => Array.from(row.cells).map(cell => cell.textContent.replace(/\s+/g, ' ').trim())).filter(row => row.length > 1);
      if (rows.length < 2) { showToast(ui('editor.tableAsChartNone')); return; }
      let width = Math.min(Math.max(...rows.map(row => row.length)), 5);
      const numeric = row => row.slice(1, width).some(cell => parseWrittenNumber(cell).ok);
      const hasHeader = !numeric(rows[0]);
      let head = hasHeader ? rows[0] : [], data = hasHeader ? rows.slice(1) : rows;   // (a first row with no number in it names the series; one with numbers is a bar like the rest)
      if (!data.slice(0, CONFIG.editor.chartTableRows).some(numeric)) { showToast(ui('editor.tableAsChartNone')); return; }
      const unitOf = column => { const cell = data.map(row => row[column] || '').find(text => parseWrittenNumber(text).ok); return cell ? cell.replace(/[\d.,'\s\u00a0\u202f+\-\u2010-\u2013\u2212]+/g, ' ').trim().toLowerCase() : ''; };   // ("€ 1.234,50" is "€", "4,5 %" is "%")
      const units = Array.from({ length: width - 1 }, (unused, c) => unitOf(c + 1)).filter(Boolean);
      let first = '';
      if (width > 2 && new Set(units).size > 1) {   // (euros and percentages on one axis: the percentages would vanish; the first number column is charted alone)
        const column = Array.from({ length: width - 1 }, (unused, c) => c + 1).find(c => data.some(row => parseWrittenNumber(row[c] || '').ok)) || 1;
        first = head[column] || ui('chart.seriesName', { n: 1 });
        rows.forEach((row, n) => { rows[n] = [row[0], row[column] || '']; });
        head = hasHeader ? rows[0] : [];
        data = hasHeader ? rows.slice(1) : rows;
        width = 2;
      }
      const body = data.slice(0, CONFIG.editor.chartTableRows);
      const text = width > 2 ? '| ' + Array.from({ length: width - 1 }, (unused, c) => head[c + 1] || ui('chart.seriesName', { n: c + 1 })).join(' | ') + '\n' + body.map(row => (row[0] || '\u2013') + ' | ' + Array.from({ length: width - 1 }, (unused, c) => row[c + 1] || '0').join(' | ')).join('\n')
        : body.map(row => (row[0] || '\u2013') + ': ' + (row[1] || '0')).join('\n');
      editor.nextLabel = ui('editor.tableAsChartLabel');
      try {
        editorCanvas.change(() => {
          const holder = document.createElement('template');
          holder.innerHTML = editorCanvas.blockHtml('chart');
          const chart = holder.content.querySelector('.chart');
          if (!chart) return;
          editorCanvas.writeChartRows(chart, text);
          chart.querySelectorAll('[data-sample]').forEach(node => node.removeAttribute('data-sample'));
          chart.querySelectorAll('figcaption').forEach(caption => caption.remove());   // (the template's caption is an English example, never the writer's words)
          if (table.hasAttribute('style')) chart.setAttribute('style', table.getAttribute('style'));   // (the same place in the build order)
          if (table.classList.contains('reveal')) chart.classList.add('reveal');
          table.replaceWith(chart);
          editorCanvas.selected = chart;
          this.group = [];
        }, { rerender: true });
      } finally { editor.nextLabel = null; }
      const total = Math.max(data.length, this.pastedTotals.get(table) || 0), notes = [];   // (a table pasted with more rows than it kept: the real total of the source)
      if (total > body.length) notes.push(ui('editor.tableAsChartCut', { shown: body.length, total }));   // (a chart holds a few bars: say how many rows of the table it shows)
      if (first) notes.push(ui('editor.tableAsChartUnits', { name: first }));
      if (notes.length) showToast(notes.join(' '));
      const made = editorCanvas.selected;
      requestAnimationFrame(() => requestAnimationFrame(() => runSafely('room', () => editorCanvas.offerRoom(made, notes.join(' '), true))));   // (a slide with no room left made it a thin strip: the message offers a slide of its own)
    },
    pasteChange(work) {
      editor.nextLabel = ui('cmd.paste');
      try {
        editorCanvas.change(() => { work(); if (editorCanvas.selected && editor.panelTab !== 'code') editor.panelTab = 'element'; }, { rerender: true });
      } finally { editor.nextLabel = null; }
    },
    /** An image pasted from the system clipboard (e.g. a screenshot) becomes a new image block. */
    pasteImage(file) {
      if (editorLayers.refusesInto(editorCanvas.selected && editorCanvas.selected.parentElement !== editorCanvas.scene ? editorCanvas.selected : null, false)) return;
      editorCanvas.readFile(file, dataUrl => this.pasteImageData(file, dataUrl), { kind: 'paste', slide: editor.selected.getAttribute('data-name') });
    },
    /** The pasted picture becomes a new image block (one undo step "Paste"). */
    pasteImageData(file, dataUrl) {
      editorCanvas.decodePicture(dataUrl).then(shown => shown && this.pasteChange(() => {   // (decoded first: its size is known when it is fitted on the slide; one it cannot show is not pasted)
        const assets = editor.modelAssets();
        const name = addAsset(assets, dataUrl, editor.selected.getAttribute('data-name') + '-' + (file.name && editorCanvas.altOfFile(file) ? file.name.replace(/\.[^.]+$/, '') : 'pasted'));   // (a dropped file keeps its name; a clipboard "image.png" stays "pasted")
        writeAssetsOf(editor.model, assets);
        const frame = document.createElement('div');
        frame.className = 'image-frame';
        frame.innerHTML = '<img alt="">';
        frame.firstChild.setAttribute('alt', editorCanvas.altOfFile(file));
        frame.firstChild.setAttribute('data-asset', name);
        frame.firstChild.setAttribute('src', dataUrl);
        let anchor = editorCanvas.selected && editorCanvas.selected.parentElement !== editorCanvas.scene ? editorCanvas.selected : null;
        if (anchor && anchor.matches('li')) anchor = anchor.closest('ul, ol');   // a point of a list selected: the picture goes after the list, not into it
        if (anchor && anchor.parentElement === editorCanvas.scene) anchor = null;
        frame.style.width = '50%';
        editorCanvas.placeBlock(frame, anchor);
        editorCanvas.selected = frame;
        runSafely('picture size', () => editorCanvas.fitNewPicture(frame));   // (a big screenshot would run off the slide)
      })).then(() => mediaShrink.offerFor(dataUrl));   // (a phone photo dropped on the slide: Make smaller is offered)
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
    /** The slide's texts one can type in, in reading order (the form view's order: the outermost typing texts as the slide holds them; no table cells). */
    typingTexts() {
      const scene = editorCanvas.scene;
      if (!scene) return [];
      return Array.from(scene.querySelectorAll('[contenteditable="true"]')).filter(text =>
        !(text.parentElement && text.parentElement.closest('[contenteditable="true"]')) && !text.closest('table, .slide-footer, .speaker-notes, [data-editor-drawing], [data-fx-runtime], svg, [hidden]') &&
        text.getBoundingClientRect().width > 0 && getComputedStyle(text).visibility !== 'hidden');
    },
    /** Tab while typing in a slide text: typing goes on in the next text (Shift: the one before), selected, the caret at its end (example words: all selected).
        The text left gets its own undo step (focusout). False when there is no such text: the usual Tab to the next element then. */
    tabToText(active, back) {
      const texts = this.typingTexts(), from = texts.findIndex(text => text.contains(active));
      const next = from < 0 ? null : texts[from + (back ? -1 : 1)];
      if (!next) return false;
      const path = editorCanvas.pathOf(next);
      active.blur();   // (writes the text back: one undo step)
      const text = next.isConnected ? next : editorCanvas.elementAtPath(path);
      editorCanvas.tabbed = null;   // (not a Tab into the slide from outside: typing goes on)
      if (!text) return true;
      editorCanvas.selectElement(text);
      text.focus();
      const range = document.createRange();
      range.selectNodeContents(text);
      if (!text.matches('[data-sample], .is-sample-text')) range.collapse(false);   // (example words: all selected, so the first letter replaces them)
      window.getSelection().removeAllRanges();
      window.getSelection().addRange(range);
      return true;
    },
    /** True when the keyboard is in a text, a field or the panel (copy, paste and Tab are theirs then). */
    keyboardIsElsewhere() {
      const active = document.activeElement;
      if (!active || active === document.body || active === editor.element) return false;
      if (active.isContentEditable || active.matches('input, textarea, select')) return true;
      return !(editor.element.querySelector('.editor-canvas').contains(active) || active.matches('.editor-slides li[data-index]'));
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
      editor.element.querySelector('.editor-panel-body').addEventListener('pointerdown', event => { if (!editorCommands.startScrub(event) && !editorMotion.onPanelPointerDown(event)) this.startTimelineDrag(event); });   // number labels (20c), the timeline (20b), the bars   // the ruler and the keyframes first (section 20b)
      editor.element.addEventListener('click', event => {
        const entry = event.target.closest('.editor-menu button[data-menu]');
        if (entry) { this.runMenu(entry.dataset.menu); return; }
        const head = event.target.closest('.is-context .menu-sub-head'), command = event.target.closest('.is-context [data-command]');   // (the Align submenu of the right-click menu)
        if (head) { editorCommands.toggleSubmenu(head); return; }
        if (command) { this.closeMenu(); editorCommands.runCommand(command.dataset.command); return; }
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
        if (image && !text.trim()) { event.preventDefault(); if (editorCanvas.selected && editorCanvas.selected.matches('.image-placeholder')) editorCanvas.fillPlaceholder(editorCanvas.selected, image); else this.pasteImage(image); }   // (the selected "Your image here" takes a pasted picture)   // with text too (Excel, PowerPoint): the text
        else if ((ours || !text) && matches) { event.preventDefault(); this.paste(); }
        else if (ours) { event.preventDefault(); showToast(ui('editor.copyAgain')); }   // copied in another tab or file
        else if (text.trim()) { event.preventDefault(); this.pasteText(text); }
      });
    },
    /** Text from elsewhere: rows with tabs (Excel, Google Sheets, a Word table) become a table, lines that start with a
        bullet or a number ("- ", "• ", "1. ") a list, both in the layout after the selection; anything else a new text box
        in the middle of the slide. */
    pasteText(text) {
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
        if (listed) showToast(ui('editor.pastedList'));
        else {
          const pasted = editorCanvas.selected;   // (the new table: the message offers it as a chart)
          this.pastedTable = pasted;   // (a slide that is too full after the paste offers the chart too: js 20c checkOverflow)
          const cut = tabbed && pasted && pasted.matches('table') ? rows.length - 1 - pasted.querySelectorAll('tbody tr').length : 0;
          if (cut > 0) this.pastedTotals.set(pasted, rows.length - 1);   // (more rows than the table keeps: said now, and by Show as chart later)
          showToast(cut > 0 ? ui('editor.pastedTableCut', { shown: rows.length - 1 - cut, total: rows.length - 1 }) : ui('editor.pastedTable'), undefined, { label: ui('editor.pastedTableChart'), run: () => this.tableAsChart(pasted) });
        }
        return;
      }
      this.pasteChange(() => {
        const template = document.createElement('template');
        template.innerHTML = this.freeBlockHtml('textbox');
        const box = template.content.firstElementChild;
        box.removeAttribute('data-fit-text');   // pasted text: its box grows with it (a new empty text box shrinks instead)
        box.style.removeProperty('--h');
        const clean = text.replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
        box.innerHTML = escapeHtml(clean.slice(0, 2000)).replace(/\n/g, '<br>');   // (its lines stay lines)
        if (clean.length > 2000) showToast(ui('editor.pasteCut'));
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
      if (withModifier && key === 'd' && element) { event.preventDefault(); editor.withCommandLabel('duplicate', () => editorCanvas.runAction('duplicate')); return true; }
      if (withModifier && key === 'a' && !event.altKey && !event.shiftKey) { event.preventDefault(); this.selectAll(); return true; }   // every element placed freely on the slide
      if (withModifier && !event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown') && element) { event.preventDefault(); editorCanvas.runAction(event.key === 'ArrowUp' ? 'up' : 'down'); return true; }
      if (event.altKey && !withModifier && (event.key === 'ArrowUp' || event.key === 'ArrowDown') && element) {   // (in the Layers tab: the row moves, as with the keyboard on the row)
        if (editor.panelTab === 'layers') { event.preventDefault(); editorLayers.stepRow(element, event.key === 'ArrowUp' ? -1 : 1); return true; }
        if (event.key === 'ArrowUp') { event.preventDefault(); editorCanvas.runAction('parent'); return true; }
      }
      const active = document.activeElement;
      const canvasText = !!active && active.isContentEditable && editor.element.querySelector('.editor-canvas').contains(active);   // (typing in a slide text: Tab goes to the next element too, selected)
      if (event.key === 'Tab' && !withModifier && !event.altKey && !event.shiftKey && !element && (!active || active === document.body)) {   // the keyboard is nowhere yet: Tab starts at the top bar
        const first = Array.from(editor.element.querySelectorAll('.editor-bar button')).find(button => button.getClientRects().length && !button.disabled);
        if (first) { event.preventDefault(); first.focus(); return true; }
      }
      if (event.key === 'Tab' && !withModifier && !event.altKey && canvasText && this.tabToText(active, event.shiftKey)) { event.preventDefault(); return true; }   // (typing: on to the next text, as in a form; the last one goes on to the next element)
      if (event.key === 'Tab' && !withModifier && !event.altKey && (canvasText || (!editorForm.on && !this.keyboardIsElsewhere() && !active.closest('.editor-slides')))) {   // (a slide in the list keeps Tab for the list)
        const list = this.selectableElements();
        let index = list.indexOf(element);
        if (index < 0 && element) index = list.findLastIndex(item => item.contains(element));   // (a part of an element typed in, e.g. a list item's text: from that element on)
        const inside = index >= 0 && !list.includes(element) && element;   // (a card's text: on past the card's parts before it, e.g. its icon)
        const next = index < 0 ? list[event.shiftKey ? list.length - 1 : 0] : !event.shiftKey && inside ? list.find(item => !item.contains(inside) && inside.compareDocumentPosition(item) & Node.DOCUMENT_POSITION_FOLLOWING) : list[index + (event.shiftKey ? -1 : 1)];
        event.preventDefault();
        editor.keyTravel = true;   // (Tab: the slide area may show its frame, focusRegion)
        if (canvasText) active.blur();
        if (next) editorCanvas.selectElement(next);
        if (next && (!document.activeElement || document.activeElement === document.body)) editor.focusRegion(0, true);   // (the keyboard stays on the slide, so a screen reader is not left on the page; the choice is said: selectElement)
        else if (!next) editor.focusRegion(event.shiftKey ? 1 : 2);   // past the last element: on to the panel (before the first: the slide list), not into the slide's texts
        return true;
      }
      if (event.key === '?' && !withModifier) { event.preventDefault(); editorHelp.shortcuts(); return true; }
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
