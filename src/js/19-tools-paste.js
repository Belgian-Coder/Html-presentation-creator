//@ Section 19: editorTools methods for the clipboard events, pasting text, tab rows and keys, second half of 19-tools-clipboard.
//@ inside: const editorTools = { ... } (from 19-tools-clipboard)
//@ uses: editor, editorCanvas, pastedTables, showToast, CONFIG, editorLayers, stage, escapeHtml, clamp, assetRefsOf, hasOwn (from 17-editor-core-editor, 18-editor-canvas, 19c-table-text, 03c-interface, 01-config, 20-editor-extras, 02-state, 03-helpers, 15-images)
//@ where: editor-only
    /** Puts the copied `files` in `assets`: a missing one under its own name; one whose name now belongs to another file under a new name, given back as { renamed: { old name: new name }, added: how many came in }. */
    pastedFiles(files, assets) {
      const renamed = {}, before = Object.keys(assets).length;
      Object.keys(files).forEach(path => {
        if (!hasOwn(assets, path)) assets[path] = files[path];
        else if (assets[path] !== files[path]) renamed[path] = addAsset(assets, files[path], path.replace(/^img\//, '').replace(/\.[^.]+$/, ''));
      });
      return { renamed, added: Object.keys(assets).length - before };
    },
    /** The files a copied item carries, into the open file; gives { old name: new name } of the ones that got another name. */
    bringFiles(item) {
      const assets = editor.modelAssets(), { renamed, added } = this.pastedFiles(item.files || {}, assets);
      if (added) writeAssetsOf(editor.model, assets);
      return renamed;
    },
    /** A pasted block shows its files, under the names they have here. */
    settleFiles(block, renamed) {
      assetRefsOf(block).filter(ref => hasOwn(renamed, ref.name)).forEach(ref => ref.element.setAttribute(ref.attribute, renamed[ref.name]));
      resolveAssets(block, editor.modelAssets());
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
        if (!event.target.closest('.editor-menu, [data-action="bar-more"], [data-action="touch-slide-more"]')) this.closeMenu();   // ⋯ in the selection bar opens it (section 20c), the slide list's ⋯ the slide's menu
      });
      editor.element.addEventListener('pointerdown', event => { if (!event.target.closest('.editor-menu')) this.closeMenu(); }, true);
      editor.element.querySelector('.editor-panel-body').addEventListener('scroll', () => this.closeMenu());
      const usable = () => editor.isOpen() && !this.keyboardIsElsewhere() && editor.element.querySelector('.editor-dialog').hidden && !settingsPanel.isOpen();
      ['copy', 'cut'].forEach(type => document.addEventListener(type, event => {
        if (!usable()) return;
        if (!editorCanvas.selected) {   // (a slide just clicked in the list: that slide, as with the keyboard in the list)
          if (!editor.picksInHand || String(window.getSelection())) return;
          event.preventDefault();
          if (editor.copySlides(type === 'cut') && event.clipboardData) event.clipboardData.setData('text/plain', CLIPBOARD_MARK + editor.slideClipboardMark);
          return;
        }
        event.preventDefault();
        if (this.playStep >= 0) this.stopPlaying();   // also a cut from a menu (no key press): never from the playing slide
        this.copy(type === 'cut');
        if (event.clipboardData) event.clipboardData.setData('text/plain', CLIPBOARD_MARK + this.lastCopyLabel);
      }));
      document.addEventListener('paste', event => {
        if (!usable() || !editorCanvas.scene) return;
        if (this.playStep >= 0) this.stopPlaying();   // a paste from a menu (no key press): never into the playing slide
        const data = event.clipboardData;
        const text = data ? data.getData('text/plain') : '';
        const { image, otherFiles } = this.pasteKinds(data ? Array.from(data.files || []) : [], text);
        const ours = text.startsWith(CLIPBOARD_MARK);
        const item = this.clipboardItem();
        const matches = item && (!text || text.slice(CLIPBOARD_MARK.length) === item.label);   // the marker names what was copied
        if (ours && editor.slideClipboardMark && text.slice(CLIPBOARD_MARK.length).trim() === editor.slideClipboardMark) { event.preventDefault(); editor.pasteSlides(); editor.picksInHand = true; return; }   // (slides were copied last; the next key is for the pasted one)
        if (otherFiles) { event.preventDefault(); showToast(ui('editor.pasteFileKind')); }   // (a PDF or another file: nothing, never the picture copied before)
        else if (image) { event.preventDefault(); this.pastePicture(image); }   // (with text too (Excel, PowerPoint): the text, unless the text only names the picture)
        else if ((ours || !text) && matches) { event.preventDefault(); this.paste(); }
        else if (ours) { event.preventDefault(); showToast(ui('editor.copyAgain')); }   // copied in another tab or file
        else if (text.trim()) { event.preventDefault(); this.pasteText(text); }
      });
    },
    /** What a paste brings ({ image, otherFiles }): its picture file, when the text with it is empty or only names a picture (a file copied in Finder or Explorer);
        otherFiles is true when it holds only files that cannot be pasted (a PDF), with no words or only their names. */
    pasteKinds(files, text) {
      const picture = files.find(file => /^image\//.test(file.type)) || null, words = String(text || '').trim(), names = files.map(file => file.name).filter(Boolean);
      const fileLike = !!words && !/\n/.test(words) && words.length < 260 && (/^(?:file|https?):\/\/\S+$/i.test(words) || /\.[a-z0-9]{2,5}$/i.test(words));   // (one line: a path, an address or a file name)
      const pictureNamed = !words || names.includes(words) || (fileLike && /\.(?:png|jpe?g|gif|webp|avif|bmp|svg|heic|tiff?)(?:[?#]\S*)?$/i.test(words));
      return { image: picture && pictureNamed ? picture : null, otherFiles: files.length > 0 && !picture && (!words || names.includes(words) || fileLike) };
    },
    /** A picture file pasted: the selected "Your image here" takes it, else it is placed freely; not while the picture pasted before is still being made smaller (it would come twice). */
    pastePicture(image) {
      if (editorCanvas.picturesBusy) { showToast(ui('editor.pictureShrinking')); return; }
      if (editorCanvas.selected && editorCanvas.selected.matches('.image-placeholder')) editorCanvas.fillPlaceholder(editorCanvas.selected, image);
      else this.pasteImage(image);
    },
    /** Text from elsewhere: rows with tabs (Excel, Google Sheets, a Word table) become a table, lines that start with a
        bullet or a number ("- ", "• ", "1. ") a list, both in the layout after the selection; anything else a new text box
        in the middle of the slide. `asked`: the paste question was answered (Table). */
    pasteText(text, asked) {
      if (!asked && !editorCanvas.selected && pastedTables.offer(text)) return;   // (round 252: rows of cells with numbers and nothing selected: "Make a chart from these 3 rows?" first)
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
          let added = [];
          const pointsOf = () => lines.map((line, n) => '<li class="reveal" style="--order:' + (order + n) + '">' + escapeHtml(line.replace(marker, '').trim().slice(0, this.pasteItemMax)) + '</li>').join('');
          if (listed && hostList) {   // a list item is selected: the points join that list, after it
            template.innerHTML = pointsOf();
            let after = anchor;
            added = Array.from(template.content.children);
            added.forEach(item => { after.after(item); after = item; });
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
          const shown = editorCanvas.selected;
          (listed && hostList ? added : shown ? Array.from(shown.querySelectorAll('li, td, th')) : []).forEach(part => { if (!editorLanguages.sameInEveryLanguage(part.textContent)) editorCanvas.markShownLanguage(part); });   // (another language shown: the pasted words are that language's)
        });
        if (listed) {
          const lost = this.pasteLosses(rows, lines.map(line => line.replace(marker, '').trim()));
          showToast(lost.items > 0 ? ui('editor.pastedListCut', { count: lost.items, max: this.pasteItemMax }) : ui('editor.pastedList'));
        } else {
          const pasted = editorCanvas.selected;   // (the new table: the message offers it as a chart)
          this.pastedTable = pasted;   // (a slide that is too full after the paste offers the chart too: js 20c checkOverflow)
          const cut = tabbed && pasted && pasted.matches('table') ? rows.length - 1 - pasted.querySelectorAll('tbody tr').length : 0;
          if (cut > 0) this.pastedTotals.set(pasted, rows.length - 1);   // (more rows than the table keeps: said now, and by Show as chart later)
          const lost = this.pasteLosses(rows, []);   // (columns past the limit are said too, never dropped silently)
          const said = (cut > 0 ? ui('editor.pastedTableCut', { shown: rows.length - 1 - cut, total: rows.length - 1 }) : ui('editor.pastedTable')) +
            (lost.columns > 0 ? ' ' + ui('editor.pastedColumnsCut', { shown: CONFIG.editor.pasteTableColumns, total: CONFIG.editor.pasteTableColumns + lost.columns }) : '');
          showToast(said, undefined, { label: ui('editor.pastedTableChart'), run: () => this.tableAsChart(pasted) });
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
        editorCanvas.markShownLanguage(box);
        editorCanvas.selected = box;
      });
    },
    /** The longest pasted list point, in characters (a longer one is shortened and the message says so). */
    pasteItemMax: 2000,
    /** What a paste as table or list leaves out: the columns past the limit and the points longer than the limit (the message tells both). */
    pasteLosses(rows, items) {
      const widest = rows.reduce((most, row) => Math.max(most, row.length), 0);
      return { columns: Math.max(0, widest - CONFIG.editor.pasteTableColumns), items: items.filter(item => item.length > this.pasteItemMax).length };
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
      if (withModifier && event.altKey && !event.shiftKey && event.key.toLowerCase() === 'l' && !(event.getModifierState && event.getModifierState('AltGraph')) && element) { event.preventDefault(); editorLayers.toggleLockKey(element); return true; }   // (round 302: Ctrl+Alt+L locks or unlocks)
      if (withModifier && event.key === ' ' && !event.altKey && !event.shiftKey && element) { event.preventDefault(); this.keyPick(element); return true; }   // (round 302: Ctrl+Space adds the selected element to the selection or takes it out, as Shift+click)
      if (withModifier && !event.altKey && !event.shiftKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown') && element) { event.preventDefault(); editorCanvas.runAction(event.key === 'ArrowUp' ? 'up' : 'down'); return true; }   // (Ctrl+Shift+arrows: a 1 px nudge, editorKeys.arrowKey)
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
    /** Ctrl+Space on a selected element: it is kept (or let go); with two or more kept they are selected together, as with Shift+click.
        Tab then goes on to another element while the kept ones stay marked; Ctrl+Space adds that one too (round 302). */
    keyPick(element) {
      const scene = editorCanvas.scene;
      let picks = this.keyPicks.filter(item => scene && scene.contains(item));
      if (!picks.length && this.group.length > 1) picks = this.group.slice();   // (a Shift+click selection goes on by keys)
      picks = picks.includes(element) ? picks.filter(item => item !== element) : picks.filter(item => !item.contains(element) && !element.contains(item)).concat(element);
      this.keyPicks = picks;
      editorCanvas.finishTyping();
      if (picks.length >= 2) {
        this.group = picks.slice();
        editorCanvas.selectElement(picks.includes(element) ? element : picks[picks.length - 1]);
        editor.panelTab = 'element';
        editor.renderPanel();
      } else if (this.group.length) { this.group = []; editor.renderPanel(); }   // (the Element tab's group buttons go)
      this.drawGroup();
      showToast(ui(picks.includes(element) ? 'editor.keyPickAdded' : 'editor.keyPickRemoved', { count: picks.length }));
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
