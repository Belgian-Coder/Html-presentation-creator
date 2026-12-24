//@ Section 19: editorTools methods for copy, cut, paste of elements and pictures; continues in 19-tools-paste.
//@ inside: const editorTools = { ... } (from 19-tools-buttons)
//@ uses: editor, editorCanvas, showToast, CONFIG, editorLayers, stage, escapeHtml, clamp, assetRefsOf, hasOwn (from 17-editor-core-editor, 18-editor-canvas, 03c-interface, 01-config, 20-editor-extras, 02-state, 03-helpers, 15-images)
//@ where: editor-only
    /* ---- Clipboard and keys (called by editor.onKeyDown when no text has the keyboard) ---- */
    copy(cut) {
      const element = editorCanvas.selected;
      if (!element) return;
      const members = this.group.length > 1 ? this.inDocumentOrder(this.group) : [cut ? editorCanvas.repeatUnitOf(element) : element];   // (Cut takes what Delete takes: a card's title, the whole card)
      // their files travel with them (Save may drop a file no slide uses any more, e.g. after a cut)
      const assets = editor.modelAssets(), files = {};
      const label = this.clipboardLabel() + ' #' + (++this.copyCount).toString(36) + Date.now().toString(36).slice(-4);   // unique per copy
      this.lastCopyLabel = label;
      const cells = this.copiedCells(members);   // (cells or rows of a table: a table of their own, never a bare cell)
      this.clipboard = { html: (cells ? [cells.table] : members).map(member => this.copyHtml(member, assets, files)).join(''), files, label };
      if (cells) Object.assign(this.clipboard, { cells: cells.texts, wholeRows: cells.wholeRows });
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
      const withItself = selector => (copy.matches(selector) ? [copy] : []).concat(Array.from(copy.querySelectorAll(selector)));   // an image or code itself, or one inside
      copy.querySelectorAll('.chart-drawing').forEach(drawing => drawing.remove());
      withItself('.qr-code').forEach(node => { node.innerHTML = ''; });
      editorLanguages.restoreFromCanvas(copy);   // another language shown: the words as written, what was typed kept as its translation (data-tr-<code>)
      [copy].concat(Array.from(copy.querySelectorAll('[class=""]'))).forEach(node => { if (node.getAttribute('class') === '') node.removeAttribute('class'); });
      copy.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
      copy.removeAttribute('id');
      editorCode.carryRules(copy);   // its rules (Code tab) go along, inside it, until it is pasted (section 20e)
      if (editorCanvas.isFree(element) && element.parentElement !== editorCanvas.scene) {
        // --x / --y count from its parent (e.g. .content); a pasted copy goes straight into the slide: count from the slide
        let node = element, turn = 0, x = editorCanvas.freeValue(element, '--x'), y = editorCanvas.freeValue(element, '--y');
        for (; node.parentElement.hasAttribute && node.parentElement.hasAttribute('data-group'); node = node.parentElement) {   // (out of its groups, a turned one too)
          const out = editorCanvas.outOfGroup(node.parentElement, x, y, element.offsetWidth, element.offsetHeight);
          x = out.x; y = out.y; turn += out.turn;
        }
        const origin = editorCanvas.freeOrigin(node);
        const sceneOrigin = editorCanvas.boxInStage(editorCanvas.scene);
        copy.style.setProperty('--x', Math.round(x + origin.left - sceneOrigin.left - editorCanvas.scene.clientLeft) + 'px');
        copy.style.setProperty('--y', Math.round(y + origin.top - sceneOrigin.top - editorCanvas.scene.clientTop) + 'px');
        if (turn) copy.style.rotate = editorCanvas.angleSum(element.style.rotate, turn);
      }
      // src / poster come back through resolveAssets, so they are not stored twice
      assetRefsOf(copy).forEach(ref => { if (hasOwn(assets, ref.name)) files[ref.name] = assets[ref.name]; });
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
    /** Where pasted blocks of the layout go: after the selection (of several, the last one in the layout) by the rule of insertAnchor; `points` (only list items) join the list of a selected item. null: the slide's content. */
    pasteAnchor(points) {
      const inLayout = element => element && !editorCanvas.isFree(element) && element.parentElement !== editorCanvas.scene;
      const after = this.group.length > 1 ? this.inDocumentOrder(this.group).filter(inLayout).pop()
        : editorCanvas.selected && editorCanvas.selected.parentElement !== editorCanvas.scene ? editorCanvas.selected : null;
      if (!after) return null;
      const point = editorCanvas.layoutAnchorOf(after);
      if (points && point.matches('li') && point.parentElement.matches('ul, ol')) return point;
      return editorCanvas.insertAnchor(after);
    },
    /** Copied parts of a table (cells, rows, its head or body) as { table: a table of only those, texts: the words row by row, wholeRows }; null for anything else. */
    copiedCells(members) {
      const source = members[0].closest('table.data-table');
      if (!source || !members.every(item => item !== source && item.closest('table.data-table') === source)) return null;
      const picked = cell => members.some(item => item.contains(cell)), rows = Array.from(source.rows).filter(row => Array.from(row.cells).some(picked));
      if (!rows.length || members.some(item => item.closest('td, th') && !item.matches('td, th'))) return null;   // (words inside a cell are a text, as ever)
      const table = document.createElement('table');
      table.className = 'data-table';
      rows.forEach(row => {
        const part = row.parentElement.matches('thead') ? 'thead' : 'tbody', body = table.querySelector(part) || table.appendChild(document.createElement(part)), copy = row.cloneNode(false);
        copy.removeAttribute('data-reveal-step');
        Array.from(row.cells).filter(picked).forEach(cell => copy.appendChild(cell.cloneNode(true)));
        body.appendChild(copy);
      });
      return { table, texts: rows.map(row => Array.from(row.cells).filter(picked).map(cell => cell.textContent.trim())), wholeRows: members.every(item => !item.matches('td, th')) };
    },
    /** Pastes copied cells: into the table that has a cell or row selected (rows of the same width as new rows under it, cells over its cells from there on), one cell elsewhere as a text; false: the copy goes in as a table of its own. */
    pasteCells(item) {
      const selected = editorCanvas.selected, table = selected && selected.closest('table.data-table');
      if (!table || selected === table) {
        if (item.cells.length > 1 || item.cells[0].length > 1) return false;
        if (item.cells[0][0]) this.pasteText(item.cells[0][0], true);
        return true;
      }
      if (editorLayers.refuses([selected])) return true;
      const row = selected.closest('tr') || table.rows[0], body = table.tBodies[0];
      if (item.wholeRows && body && row.cells.length === item.cells[0].length) {
        this.pasteChange(() => {
          const holder = document.createElement('template');
          holder.innerHTML = item.html;
          const renamed = this.bringFiles(item);
          Array.from(holder.content.children).forEach(block => editorCode.adoptRules(block, editorCanvas.scene));
          const fresh = Array.from(holder.content.querySelectorAll('tr')).map(each => {
            const copy = editorCanvas.freshCopy(each);
            Array.from(copy.cells).filter(cell => cell.matches('th') && each.parentElement.matches('thead')).forEach(cell => { const plain = document.createElement('td'); plain.innerHTML = cell.innerHTML; cell.replaceWith(plain); });   // (a heading row pasted as a row)
            this.settleFiles(copy, renamed);
            return copy;
          });
          if (row.parentElement === body) row.after(...fresh); else body.prepend(...fresh);
          editorCanvas.selected = fresh[0];
          this.group = [];
        });
        return true;
      }
      const cell = selected.closest('td, th') || row.cells[0];
      editor.nextLabel = ui('cmd.paste');
      try { if (cell) editorGrid.fillTable(cell, item.cells); } finally { editor.nextLabel = null; }
      return true;
    },
    /** Paste: the copied elements go after the selection, or freely on the slide, in one undo step. */
    paste() {
      const item = this.clipboardItem();
      if (!item || !item.html) { showToast(ui('cmd.needsClipboardLong')); return; }
      if (item.cells && this.pasteCells(item)) return;
      // a block in the layout goes after the selection: never into a container locked in the Layers tab
      const probe = document.createElement('template');
      probe.innerHTML = item.html;
      const flowing = Array.from(probe.content.children).filter(block => !block.classList.contains('is-free'));
      const points = flowing.every(block => block.matches('li'));
      if (flowing.length && editorLayers.refusesInto(this.pasteAnchor(points), false)) return;
      this.pasteChange(() => {
        const renamed = this.bringFiles(item);
        const template = document.createElement('template');
        template.innerHTML = item.html;
        // in the layout: after the selected element (each next one after the one before); placed freely: on the slide
        let anchor = this.pasteAnchor(points);   // (never inside a table, a picture frame or a group)
        const blocks = Array.from(template.content.children).map(block => editorCanvas.freshCopy(block));   // (a new element: unlocked, visible, no comment)
        blocks.forEach(block => {
          const free = block.classList.contains('is-free');
          editorCanvas.placeBlock(block, free ? null : anchor);
          if (!free && anchor) anchor = block;
          editorCode.adoptRules(block, editorCanvas.scene);   // the rules it carried: on this slide, under a name of its own
          this.settleFiles(block, renamed);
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
      if (!table || !editorCanvas.scene || !editorCanvas.scene.contains(table) || editorLayers.refuses([table])) return;
      const source = table.cloneNode(true);
      editorLanguages.restoreFromCanvas(source);   // (another language shown: the chart is made from the original words, translations carried)
      const sourceCells = Array.from(source.rows).map(row => Array.from(row.cells)).filter(row => row.length > 1);
      const rows = sourceCells.map(row => row.map(cell => cell.textContent.replace(/\s+/g, ' ').trim()));
      if (rows.length < 2) { showToast(ui('editor.tableAsChartNone')); return; }
      const columns = Math.max(...rows.map(row => row.length));
      let width = Math.min(columns, 5);
      const numeric = row => row.slice(1, width).some(cell => parseWrittenNumber(cell).ok);
      const headed = Array.from(table.rows[0].cells).every(cell => cell.tagName === 'TH');
      const years = !!rows[0][0] && !parseWrittenNumber(rows[0][0]).ok && rows[0].slice(1).every(cell => /^(?:(?:19|20)\d\d|FY\s?\d{2,4})$/i.test(cell));
      const hasHeader = headed || years || !numeric(rows[0]);   // (header cells, or a word and years: names, not values)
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
      const names = width > 2 ? Array.from({ length: width - 1 }, (unused, c) => head[c + 1] || ui('chart.seriesName', { n: c + 1 })) : [];
      const lines = body.map(row => [row[0] || '\u2013'].concat(Array.from({ length: width - 1 }, (unused, c) => row[c + 1] || '0')));
      // (written with stand-ins, then every cell gets the table's own words: a "*", "|" or "[…]" shows as typed)
      const text = width > 2 ? '| ' + names.map(() => 's').join(' | ') + '\n' + lines.map(() => 'r' + ' | 0'.repeat(width - 1)).join('\n') : lines.map(() => 'r: 0').join('\n');
      editor.nextLabel = ui('editor.tableAsChartLabel');
      if (columns > 5 && !first) showToast(ui('grid.cutColumns', { count: editorGrid.colsOf(columns - 5) }));   // (said, never dropped silently)
      try {
        editorCanvas.change(() => {
          const holder = document.createElement('template');
          holder.innerHTML = editorCanvas.blockHtml('chart');
          const chart = holder.content.querySelector('.chart');
          if (!chart) return;
          editorCanvas.writeChartRows(chart, text);
          const written = Array.from(chart.querySelector('table').rows);
          names.forEach((name, s) => { written[0].cells[s + 1].textContent = name; });
          written.slice(names.length ? 1 : 0).forEach((row, n) => lines[n].forEach((words, c) => {
            const part = c ? chartNoteSplit(words) : null, callout = !!part && !!part.note && parseWrittenNumber(part.value).ok;   // ("34 [v2 launch]": the number and its callout)
            row.cells[c].textContent = callout ? part.value : words;
            if (callout) row.cells[c].setAttribute('data-note', part.note);
            if (callout && part.step) row.cells[c].setAttribute('data-note-step', String(part.step));
          }));
          const carry = (from, to) => from && Array.from(from.attributes).filter(attribute => /^data-(?:tr-|trans-state$|editor-note|review-ids$)/.test(attribute.name)).forEach(attribute => to.setAttribute(attribute.name, attribute.value));
          names.forEach((name, s) => carry(hasHeader && sourceCells[0][s + 1], written[0].cells[s + 1]));
          written.slice(names.length ? 1 : 0).forEach((row, n) => carry(sourceCells[n + (hasHeader ? 1 : 0)] && sourceCells[n + (hasHeader ? 1 : 0)][0], row.cells[0]));
          chart.querySelectorAll('[data-sample]').forEach(node => node.removeAttribute('data-sample'));
          chart.querySelectorAll('figcaption').forEach(caption => caption.remove());   // (the template's caption is an English example, never the writer's words)
          if (table.hasAttribute('style')) chart.setAttribute('style', table.getAttribute('style'));   // (the same place in the build order)
          if (table.classList.contains('reveal')) chart.classList.add('reveal');
          if (table.classList.contains('is-free')) chart.classList.add('is-free');
          ['data-editor-note', 'data-editor-note-done', 'data-review-ids', 'data-rid', 'data-editor-name', 'data-editor-hidden', 'data-css', 'data-reveal-step', 'data-reveal-effect', 'data-animation', 'data-editor-step-added'].forEach(name => { if (table.hasAttribute(name)) chart.setAttribute(name, table.getAttribute(name)); });   // (the same click and animation)
          table.replaceWith(chart);
          if (chart.classList.contains('is-free')) editorCanvas.markFreeHolder(chart.parentElement);
          editorCanvas.selected = chart;
          this.group = [];
        }, { rerender: true });
      } finally { editor.nextLabel = null; }
      const total = Math.max(data.length, this.pastedTotals.get(table) || 0), notes = [];   // (a table pasted with more rows than it kept: the real total of the source)
      if (total > body.length) notes.push(ui('editor.tableAsChartCut', { shown: body.length, total }));   // (a chart holds a few bars: say how many rows of the table it shows)
      if (first) notes.push(ui('editor.tableAsChartUnits', { name: first }));
      if (columns > 5 && !first) notes.push(ui('editor.tableAsChartColumns', { count: columns - 5 }));
      if (notes.length) showToast(notes.join(' '));
      const made = editorCanvas.selected;
      requestAnimationFrame(() => requestAnimationFrame(() => runSafely('room', () => editorCanvas.offerRoom(made, notes.join(' '), true))));   // (a slide with no room left made it a thin strip: the message offers a slide of its own)
    },
    /** A paste as one undo step, named `label` (default: Paste). */
    pasteChange(work, label) {
      editor.nextLabel = label || ui('cmd.paste');
      try {
        editorCanvas.change(() => { work(); if (editorCanvas.selected && editor.panelTab !== 'code') editor.panelTab = 'element'; }, { rerender: true });
      } finally { editor.nextLabel = null; }
    },
    /** An image pasted from the system clipboard (e.g. a screenshot) becomes a new picture placed freely; a dropped one goes near `at` (slide pixels, the drop point). */
    pasteImage(file, at = null, dropped = false) {
      if (editorLayers.refusesInto(editorCanvas.selected && editorCanvas.selected.parentElement !== editorCanvas.scene ? editorCanvas.selected : null, false)) return;
      const slide = editor.selected.getAttribute('data-name');
      editorCanvas.readFile(file, dataUrl => this.pasteImageData(file, dataUrl, at, dropped, slide), { kind: 'paste', slide });
    },
    /** Round 255: before a picture read for slide `name` goes in, that slide is the open one again (another one was opened while it was read); false when it is gone. */
    backToSlide(name) {
      if (!name || (editor.selected && editor.selected.getAttribute('data-name') === name)) return !!editor.selected;
      const scene = editor.modelScenes().find(each => each.getAttribute('data-name') === name);
      if (!scene) return false;
      editor.select(scene);
      return !!editorCanvas.scene && editor.selected === scene;
    },
    /** The pasted picture becomes a new image block (one undo step "Paste"; `dropped`: "Add picture"); a dropped one (`at`, slide pixels) after the block above the drop point, or placed freely at it.
        `slide`: the name of the slide it was pasted on (round 255: it lands there, even when another slide was opened while it was read). A pasted picture without words gets a message with Describe this picture (a dropped one has its own tip). */
    pasteImageData(file, dataUrl, at = null, dropped = false, slide = '') {
      const home = slide || (editor.selected && editor.selected.getAttribute('data-name'));
      editorCanvas.decodePicture(dataUrl).then(shown => { if (!shown || !this.backToSlide(home)) return; this.pasteChange(() => {   // (decoded first: its size is known when it is fitted on the slide; one it cannot show is not pasted)
        const assets = editor.modelAssets();
        const name = addAsset(assets, dataUrl, editor.selected.getAttribute('data-name') + '-' + editorCanvas.assetWordsOfFile(file));   // (a dropped file keeps its name; a clipboard "image.png" stays "pasted")
        writeAssetsOf(editor.model, assets);
        const frame = document.createElement('div');
        frame.className = 'image-frame';
        frame.innerHTML = '<img alt="">';
        frame.firstChild.setAttribute('data-popout', 'off');   // (round 306: alt empty, never the file name; a new picture does not open full screen until ticked)
        frame.firstChild.setAttribute('data-asset', name);
        frame.firstChild.setAttribute('src', dataUrl);
        let anchor = at ? editorCanvas.blockAbove(at) : null;   // (pasted: placed freely, never in the text flow where it would push the title up; a selected "Your image here" took it before: pastePicture)
        if (anchor && anchor.matches('li')) anchor = anchor.closest('ul, ol');   // a point of a list: the picture goes after the list, not into it
        if (anchor && anchor.parentElement === editorCanvas.scene) anchor = null;
        frame.style.width = '50%';
        editorCanvas.placeBlock(frame, anchor);
        editorCanvas.selected = frame;
        editorCanvas.placeNear = at;   // (placed freely: at the drop point when that leaves the words free)
        try { runSafely('picture size', () => (at ? editorCanvas.fitNewPicture(frame) : editorCanvas.freePicture(frame, editorCanvas.mostWidthOf(frame)))); } finally { editorCanvas.placeNear = null; }   // (a big screenshot would run off the slide)
      }, dropped ? ui('editor.historyAddPicture') : null); editorCanvas.askForAlt(editorCanvas.selected && editorCanvas.selected.querySelector('img')); mediaShrink.offerFor(dataUrl); });   // (a phone photo dropped on the slide: Make smaller is offered)
    },
    /** Several pictures dropped together (any number from 2): read first, then put where they fit best (galleryChoice.placeFor): a tidy gallery in the
        empty part of the slide (near `at`, the drop point), or, when it has no room off the words, a new slide right after it; one undo step.
        A small chooser over the slide then offers the other places: On this slide, New slide, One slide per photo (galleryChoice, js 20e). */
    pasteGallery(files, at = null) {
      if (files.length < 2) { files.forEach(file => this.pasteImage(file, at, true)); return; }
      if (editorLayers.refusesInto(null, true)) return;
      const slide = editor.selected.getAttribute('data-name');
      Promise.all(files.map(file => new Promise(done => editorCanvas.readFile(file, dataUrl => done({ file, dataUrl }), { kind: 'paste', slide }, () => done(null))))).then(read => {
        const pictures = read.filter(Boolean);
        if (pictures.length === 1) { this.pasteImageData(pictures[0].file, pictures[0].dataUrl, at, true, slide); return; }
        if (!pictures.length) return;
        if (!this.backToSlide(slide)) { editorCanvas.importLost(pictures.map(picture => picture.file.name).join(', ')); return; }   // (another slide was opened meanwhile: they go on the one they were dropped on)
        galleryChoice.start(pictures, slide, at, this.galleryHere(pictures.length, at));
      });
    },
    /** Puts the read `pictures` where `where` says: 'here' (a gallery on the slide `slide`, as `plan` says or worked out now), 'slide' (a new slide of their own) or 'each' (one new slide per photo); one undo step each way (`chosen`: the person picked the place, so the message never says the slide had no room). A promise: done when all are placed. */
    placePhotos(pictures, slide, where, at, plan, chosen) {
      if (where !== 'here') return this.gallerySlide(pictures, slide, where === 'each', chosen);
      this.placeGallery(pictures, plan || this.galleryHere(pictures.length, at), slide, false);
      return Promise.resolve();
    },
    /** The gallery plan for `count` pictures on the open slide (galleryPlan with its obstacles), near `at` (slide pixels, or null). */
    galleryHere(count, at) {
      const { slide: slideBox, blocks, headingEnd } = editorCanvas.freeObstacles(null, true);   // (round 256: a gallery keeps clear of whole text rows: a list under its heading may stand lower now)
      const plan = editorCanvas.galleryPlan(count, { width: slideBox.width, height: slideBox.height }, blocks, headingEnd, at, editorCanvas.freeSpotFor.bind(editorCanvas));
      plan.slideBox = slideBox;
      return plan;
    },
    /** Puts the read `pictures` ({file, dataUrl}) on the open slide as `plan` says, selected together; one undo step (`joined`: part of the step just recorded; `quiet`: no messages, a later slide of the same step says them). */
    placeGallery(pictures, plan, slide, joined, quiet) {
      const slideBox = plan.slideBox;
      editor.nextLabel = ui('editor.historyGallery', { count: pictures.length });
      if (joined) editor.oneStep = { recorded: true };
      try {
        editorCanvas.change(() => {
          const assets = editor.modelAssets();
          const frames = pictures.map(({ file, dataUrl }, index) => {
            const name = addAsset(assets, dataUrl, slide + '-' + editorCanvas.assetWordsOfFile(file));
            const frame = document.createElement('div');
            frame.className = 'image-frame is-free';
            frame.innerHTML = '<img alt="">';
            const image = frame.firstChild;
            image.setAttribute('data-popout', 'off');   // (round 306: alt empty, never the file name; not full screen until ticked)
            image.setAttribute('data-asset', name);
            image.setAttribute('src', dataUrl);
            image.style.objectFit = 'cover';   // (same cells: each picture fills its own, cut to it; Fit in the Element tab shows it whole)
            editorCanvas.placeBlock(frame, null);
            const origin = editorCanvas.freeOrigin(frame), cell = plan.cells[index];
            frame.style.setProperty('--x', Math.round(cell.x + slideBox.left - origin.left) + 'px');
            frame.style.setProperty('--y', Math.round(cell.y + slideBox.top - origin.top) + 'px');
            frame.style.setProperty('--w', plan.cellWidth + 'px');
            frame.style.setProperty('--h', plan.cellHeight + 'px');
            return frame;
          });
          writeAssetsOf(editor.model, assets);
          editorCanvas.selected = frames[0];
          this.group = frames;
          if (editor.panelTab !== 'code') editor.panelTab = 'element';
        }, { rerender: true, appear: true });
      } finally { editor.nextLabel = null; if (joined) editor.oneStep = null; }
      if (quiet) return;
      const first = editorCanvas.selected && editorCanvas.selected.querySelector('img');
      if (galleryChoice.state && first) galleryChoice.state.describe = { slide: editor.selected.getAttribute('data-name'), asset: first.getAttribute('data-asset') };   // (the photo chooser is up: its Alt+T and tip stay; Describe it comes when it goes)
      else editorCanvas.askForAlt(first);   // (one message, for the first: Check my slides lists the others)
      if (plan.crowded) showToast(ui('editor.galleryCrowded'));   // (round 242: no free room for the gallery; it never lands on the words without a word)
      mediaShrink.offerFor(pictures.reduce((big, item) => (item.dataUrl.length > big.dataUrl.length ? item : big)).dataUrl);   // (one message, for the biggest)
    },
    /** A copied slide for a gallery: takes off what belonged to the slide it came from, on it and every part, as the copy policy's slideCopy rows say (narration and transcript, cues, speaker, editor and review notes, review ids, kept drawings, auto-advance, branches, planned time, the notes' translations). */
    cleanCopiedSlide(scene) {
      applyCopyPolicy(scene, new Set(['slideCopy']));
    },
    /** The photos on a slide of their own (`each`: one new slide per photo): copies of the slide right after it that keep only its heading take them, as a gallery; one undo step with the pictures. A promise: done when all are placed (or stopped). */
    gallerySlide(pictures, slide, each, chosen) {
      editorCanvas.finishTyping();
      const groups = each ? pictures.map(picture => [picture]) : [pictures];
      editor.nextLabel = ui(each ? 'editor.historyPhotoSlides' : 'editor.historyGallery', { count: pictures.length });
      const made = [], samplesGone = editor.clearSamplesFirst();   // (their own step first: Undo takes the new slides)
      try {
        editor.edit(() => {
          const first = editor.selected;
          groups.forEach(() => {
            const second = editor.insertSlide(first, made[made.length - 1] || first);
            editorTalkView.joinWith(first, [second]);
            second.querySelectorAll(':scope > .content > *, :scope > .is-free').forEach(child => { if (!child.matches('h1, h2, style, script, template') && !child.querySelector('h1, h2')) child.remove(); });
            second.querySelectorAll(':scope > .speaker-notes').forEach(notes => { notes.innerHTML = ''; });   // (the notes stay with the slide they were written for)
            this.cleanCopiedSlide(second);
            this.closeClickGaps(second);
            editor.changed(second);
            made.push(second);
          });
        }, { render: false });
      } finally { editor.nextLabel = null; }
      editor.saySamplesGone(samplesGone);
      const names = made.map(copy => copy.getAttribute('data-name'));
      // each slide in turn opens and takes its photos (the canvas measures where they fit); the first opens again at the end
      let finished = null;
      const stop = index => { editor.dropSlides(names.slice(index)); finished(); return true; };   // (the slides not filled yet go)
      const fill = index => {
        if (index >= names.length) {
          if (each) { const firstCopy = editor.modelScenes().find(scene => scene.getAttribute('data-name') === names[0]); if (firstCopy) editor.select(firstCopy); }
          showToast(ui(each ? 'editor.galleryEachSlide' : chosen ? 'editor.galleryOwnSlideChosen' : 'editor.galleryOwnSlide', { count: pictures.length }));
          mediaShrink.offerFor(pictures.reduce((big, item) => (item.dataUrl.length > big.dataUrl.length ? item : big)).dataUrl);
          finished();
          return;
        }
        const scene = editor.modelScenes().find(candidate => candidate.getAttribute('data-name') === names[index]);
        if (!scene) { stop(index); return; }
        editor.select(scene);
        requestAnimationFrame(() => requestAnimationFrame(() => runSafely('gallery slide', () => {   // (a failure ends the promise too: the chooser is free again)
          if (!editorCanvas.scene || editorCanvas.scene.dataset.name !== names[index]) { showToast(ui('editor.galleryNotPlaced', { count: pictures.length })); stop(index); return; }   // (another slide opened meanwhile: said, never dropped silently)
          this.placeGallery(groups[index], this.galleryHere(groups[index].length, null), names[index], true, true);
          fill(index + 1);
          return true;
        }, false) || stop(index)));
      };
      return new Promise(resolve => { finished = resolve; fill(0); });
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
