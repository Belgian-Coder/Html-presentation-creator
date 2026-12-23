//@ Section 18: editorFxDrawings and the start of `editorCanvas`: its fields, typing and points; continues in 18-editor-canvas-show.
//@ uses: codeSelectionIn, codeReplaceRange, editor, editorTools, runSafely, stage, showToast, ui, effectsIn, settingsPanel, textCaretOffset, scaleThumbnails, editorGrid, editorCommands (from 07-effect-settings-code, 17-editor-core-editor, 19-tools-animations-2, 03-helpers, 02-state, 03c-interface, 04-texts, 07-effects-registry, 13-settings-panel-open, 17-editor-keys, 17-editor-layouts, 19c-grid, 20c-commands-menus)
//@ where: editor-only
  /* ---- Effects drawn at run time, on the canvas (the gauge's dial, the donut's ring, the heatmap's squares, the wheel, the waffle) ----
     The canvas shows a slide as written and never runs effects, so these would show only their texts and their place on
     the slide could not be judged. For an effect marked canvasDrawing, the run-time parts of a still copy (its end state,
     as in the thumbnails) go into the canvas copy at the same places: the slide lays out as when presenting. They take no
     clicks, are hidden from screen readers and are never saved (data-fx-runtime: cleanCopy removes them); the texts the
     author wrote stay editable where they are. */
  const editorFxDrawings = {
    /** Puts the drawings into `scene` (the canvas copy of the model slide `modelScene`); old ones go first. */
    show(scene, modelScene, assets) {
      if (!scene || !modelScene) return;
      scene.querySelectorAll('[data-editor-drawing]').forEach(part => part.remove());
      const pairs = effectsIn(scene);
      if (!pairs.some(([effect]) => effect.canvasDrawing)) return;
      const stillPairs = effectsIn(editorCanvas.stillCopyOf(modelScene, assets || editor.modelAssets()));
      pairs.forEach(([effect, element], index) => {
        const [stillEffect, stillElement] = stillPairs[index] || [];
        if (effect.canvasDrawing && stillEffect === effect) {
          this.moveParts(stillElement, element);
          (effect.canvasFlags || []).forEach(flag => element.classList.toggle(flag, stillElement.classList.contains(flag)));   // (the classes its build puts on the element: the layout counts, see cleanCopy)
        }
      });
    },
    /** The written (not run-time) element children of `parent`. */
    written(parent) { return Array.from(parent.children).filter(child => !child.hasAttribute('data-fx-runtime')); },
    /** Moves the outermost run-time parts of `from` (an effect element of the still copy) to the same places in `to`. */
    moveParts(from, to) {
      const scope = from.getAttribute('data-fx-scope');
      if (scope) to.setAttribute('data-fx-scope', scope);   // (browsers without @scope: the drawing's own rules name the element by this mark; stripRuntime takes it off)
      const parts = Array.from(from.querySelectorAll('[data-fx-runtime]')).filter(part => part.parentElement === from || !part.parentElement.closest('[data-fx-runtime]'));
      parts.forEach(part => {
        const path = [];   // its parent, by its place among the written children at each level
        for (let node = part.parentElement; node !== from; node = node.parentElement) path.unshift(this.written(node.parentElement).indexOf(node));
        let parent = to;
        for (const index of path) parent = parent && this.written(parent)[index];
        if (!parent) return;
        let next = part.nextElementSibling;   // the written element after it: the same one in the canvas copy
        while (next && next.hasAttribute('data-fx-runtime')) next = next.nextElementSibling;
        const before = next ? this.written(parent)[this.written(part.parentElement).indexOf(next)] || null : null;
        part.setAttribute('data-editor-drawing', '');
        part.setAttribute('aria-hidden', 'true');
        part.setAttribute('contenteditable', 'false');
        part.inert = true;
        parent.insertBefore(part, before);
      });
    },
  };

  const editorCanvas = {
    stageElement: null,
    scene: null,             // the copy of the slide on the canvas
    selected: null,          // the selected element in that copy
    nudgeStopped: null,      // the element an arrow key last found at the slide's edge (said once)
    typingRecorded: false,
    typedAt: 0,              // when the last words were typed (a pause of typingPauseMs starts a new undo step)
    typingCaret: null,       // round 247: { host, offset } where the caret was when the typing step began (Ctrl+Z puts it back there, 17-editor-keys noteTypingStart)
    typingPauseMs: 1000,
    typingLabel: null,       // the name of the next typing step ("Paste"), else "Typing"
    writeTimer: null,
    drag: null,
    stopBodyDrag: null,      // ends a press on a free element that is waiting to become a drag (armBodyDrag)
    zoom: 1,                 // 1: the slide fits the canvas; up to 4 (section 19, Zoom)
    placeNear: null,         // a drop point {x, y} (slide pixels) while a dropped picture is placed (placeFree)

    /** Wires the canvas once: presses, double-clicks, typing, drops and the panel's fields. */
    setUp(editorElement) {
      this.stageElement = editorElement.querySelector('.editor-stage');
      const canvas = editorElement.querySelector('.editor-canvas');
      canvas.addEventListener('pointerdown', event => this.onPointerDown(event));
      canvas.addEventListener('click', event => this.onPlaceholderClick(event));
      canvas.addEventListener('dblclick', event => this.onDoubleClick(event));
      canvas.addEventListener('input', event => this.onInput(event));
      canvas.addEventListener('focusout', event => {
        if (!event.target.isContentEditable) return;
        this.finishTyping();
        if (editorGrid.freshRow) setTimeout(() => editorGrid.dropFreshRow());   // (a row added with Tab and left empty goes when the keyboard leaves the table)
        if (!document.hasFocus()) return;   // (another window or tab: the new point waits)
        const fresh = this.freshPoint;   // (a point made with Enter and left empty: it goes again, no empty click in the talk)
        this.freshPoint = null;
        if (fresh && fresh.isConnected && fresh.contains(event.target) && !fresh.textContent.trim()) this.dropFreshPoint(fresh);
      });
      editorElement.addEventListener('keydown', event => { if (event.key === 'Tab') this.tabbed = { at: performance.now(), back: event.shiftKey }; }, true);
      canvas.addEventListener('focusin', event => {   // Tab to the next cell of a table: that cell is selected too (the Table buttons act there)
        if (this.tabbedIntoText(event)) return;
        const cell = event.target.closest && event.target.closest('table.data-table :is(td, th)');
        if (cell && cell.isContentEditable && cell !== this.selected && this.scene && this.scene.contains(cell)) this.selectElement(cell);
        const text = event.target;   // example text: all of it is selected, so the first typing replaces it (a second click puts a normal caret)
        if (text.isContentEditable && text.matches('[data-sample], .is-sample-text')) { const was = text.textContent; setTimeout(() => { if (document.activeElement === text && text.textContent === was) document.getSelection().selectAllChildren(text); }); }   // (not once typing began)
      });
      canvas.addEventListener('paste', event => {   // only plain text comes in
        if (!event.target.closest || !event.target.closest('[contenteditable="true"]')) return;
        event.preventDefault();
        if (editorLayers.refuses([event.target])) return;   // (reached with Tab: a click does not start typing in a locked text)
        if (this.pasteFileInText(event)) return;   // (a screenshot: a picture placed freely, not into the text)
        if (editorGrid.pasteIntoTable(event)) return;   // (cells from Excel into a table: the grid fills from this cell)
        const raw = (event.clipboardData || window.clipboardData).getData('text/plain');
        const code = event.target.closest('.fx-code-body');
        if (code && (/[\r\n]/.test(raw) || this.codeSpansRows())) {   // (round 290: code keeps its lines and indents; the editor's own paste does not run again; a few words in one line stay an in-line paste)
          if (raw.length > 20000) { showToast(ui('editor.codePasteCut')); this.codeCutAt = Date.now(); }   // (the overflow warning that may follow keeps this message: checkOverflow)
          if (this.codeEdit(event.target, raw.slice(0, 20000), ui('cmd.paste'))) { event.stopPropagation(); return; }
        }
        if (!code && raw.length <= 2000 && this.pastePoints(event.target, raw)) return;   // (round 270: several lines into a point of a list are several points, one undo step)
        const text = code ? raw : this.pastedLine(raw);   // one line: a new paragraph would break the layout (in code its spaces and tabs stay)
        if (text.length > 2000) showToast(ui('editor.pasteCut'));   // (as for a slide: the first 2,000 characters)
        this.breakTyping(true);   // (a paste is an undo step of its own: the words typed before it stay when it is taken back)
        this.typingLabel = ui('cmd.paste');
        try { document.execCommand('insertText', false, text.slice(0, 2000)); } finally { this.typingLabel = null; }
        clearTimeout(this.writeTimer);
        this.finishTyping();   // (and the words typed after it are a new step; round 243 final: with the end of typing's own work, Keep fitting, the slide name that follows its heading, the slide list)
      });
      canvas.addEventListener('keydown', event => this.onTypingKey(event));
      canvas.addEventListener('beforeinput', event => { if (event.target.isContentEditable && editorLayers.refuses([event.target])) { event.preventDefault(); event.stopPropagation(); } else if (!this.droppedWords(event)) this.codeBeforeInput(event); });   // (round 290: typing, a drop or a spelling fix over several lines of a code window)
      canvas.addEventListener('cut', event => {   // (round 290: a cut of several lines of a code window: the lines go to the clipboard, then out of the code, one undo step)
        const body = event.target.closest && event.target.closest('.fx-code-body'), at = body && this.codeSpansRows() && codeSelectionIn(body);
        if (!at) return;
        event.preventDefault();
        event.stopPropagation();
        if (editorLayers.refuses([event.target])) return;
        if (event.clipboardData) event.clipboardData.setData('text/plain', codeTextOf(body.closest('.fx-code')).slice(Math.min(...at), Math.max(...at)));
        this.codeEdit(event.target, '', ui('cmd.cut'));
      });
      // the format buttons must not take the text selection away when they are pressed
      editorElement.querySelector('.editor-panel-body').addEventListener('mousedown', event => {
        if (event.target.closest('[data-action="bold"], [data-action="accent"], [data-action="plain"]')) event.preventDefault();
      });
      editorElement.querySelector('.editor-panel-body').addEventListener('focusin', () => { this.recordedInput = null; });   // a new field: a new undo step
      let fitAt = 0, fitTimer = 0;   // (a drag of the window edge: the slide is fitted at once, then at most every 100 ms, and not at all while the canvas area keeps its size)
      const refit = () => {
        fitTimer = 0;
        if (!editor.isOpen() || !this.stageElement) return;
        const beside = !settingsPanel.element.hidden && settingsPanel.element.classList.contains('is-side-sheet');   // (round 264 G6: the Theme and colours sheet is wider or narrower now: the slide area follows it)
        if (beside) editor.fitSlideBesideSheet(true); else if (!this.refitIfResized()) return;
        fitAt = performance.now();
        if (!editor.element.querySelector('.editor-dialog').hidden) scaleThumbnails(editor.element.querySelector('.editor-template-grid'));
      };
      window.addEventListener('resize', () => {
        if (!editor.isOpen()) return;
        runSafely('dock layout', () => editorCommands.applyLayout());   // (the docks and the slide list first, so the slide fits the room they leave, in the same frame)
        if (fitTimer) return;
        const wait = Math.max(0, 100 - (performance.now() - fitAt));
        if (wait === 0) refit(); else fitTimer = setTimeout(refit, wait);   // (the last size always gets its turn)
      });
      editorElement.querySelector('.editor-panel-body').addEventListener('input', event => {
        // keyframe values change while you type; "at %" only when you leave the field (it re-sorts the rows)
        if (event.target.matches('[data-keyframe]') && event.target.dataset.key !== 'at') this.onPanelChange(event);
      });
    },
    /** A paste into a slide text that brings a picture file (a screenshot) or only another file (a PDF): the typing ends and the picture is placed freely,
        or nothing is pasted; the editor's own paste does not run again. True when it took the paste. */
    pasteFileInText(event) {
      const data = event.clipboardData;
      const { image, otherFiles } = editorTools.pasteKinds(data ? Array.from(data.files || []) : [], data ? data.getData('text/plain') : '');
      if (!image && !otherFiles) return false;
      event.stopPropagation();
      if (otherFiles) { showToast(ui('editor.pasteFileKind')); return true; }
      const active = document.activeElement;
      if (active && active.isContentEditable && this.scene && this.scene.contains(active)) { this.finishTyping(); active.blur(); }
      editorTools.pastePicture(image);
      return true;
    },
    /** Round 290: a paste, or Delete or Backspace over a selection of several lines, in a code window: its code is written again with the line breaks
        and indents (codeReplaceRange: a row per line, in its colours), one undo step named `label`; the window stays selected. True when it took it. */
    codeEdit(target, pasted, label) {
      const body = target && target.closest && target.closest('.fx-code-body'), win = body && body.closest('.fx-code');
      if (!win || !this.scene || !this.scene.contains(win)) return false;
      const at = codeSelectionIn(body);
      if (!at) return false;
      const [start, end] = at[0] <= at[1] ? at : [at[1], at[0]];
      this.finishTyping();
      const active = document.activeElement;
      if (active && active.isContentEditable && win.contains(active)) active.blur();
      this.selectElement(win);
      editor.nextLabel = label;
      try { this.change(() => runSafely('code window', () => codeReplaceRange(win, start, end, pasted)), { rerender: true }); } finally { editor.nextLabel = null; }
      return true;
    },
    /** Ctrl+A in a line of a code window selects all its code (the next paste or Delete replaces it); Delete or Backspace over several lines removes them. True when it took the key. */
    codeKey(event) {
      const body = event.target.closest && event.target.closest('.fx-code-body');
      if (!body) return false;
      if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'a') { event.preventDefault(); document.getSelection().selectAllChildren(body); return true; }
      if (!this.codeSpansRows()) return false;   // (inside one line: the browser's own typing and delete)
      const plain = !event.ctrlKey && !event.metaKey && !event.altKey;
      const text = event.key === 'Backspace' || event.key === 'Delete' ? '' : event.key === 'Enter' ? '\n' : plain && event.key.length === 1 ? event.key : null;   // (a typed sign or Enter takes the place of the lines)
      if (text === null) return false;
      event.preventDefault();
      return this.codeEdit(event.target, text, ui('editor.historyTyping'));
    },
    /** True when the selection is not empty and not inside one line of a code window (several lines, or all its code). */
    codeSpansRows() {
      const range = document.getSelection().rangeCount ? document.getSelection().getRangeAt(0) : null;
      const rowOf = node => (node.nodeType === 1 ? node : node.parentElement).closest('.code-line');
      return !!range && !range.collapsed && !(rowOf(range.startContainer) && rowOf(range.startContainer) === rowOf(range.endContainer));
    },
    /** Round 290: an input over several lines of a code window that no key started (an input method's text, a spelling fix, a drop, a delete from a menu): it goes through codeEdit, one undo step. */
    codeBeforeInput(event) {
      const body = event.target.closest && event.target.closest('.fx-code-body'), type = event.inputType || '';
      if (!body || event.isComposing) return;
      const dropped = type === 'insertFromDrop' && event.dataTransfer ? event.dataTransfer.getData('text/plain') : null;
      if (dropped !== null) {   // (a drop: at the drop place; one line into one line stays the browser's own)
        const target = event.getTargetRanges()[0];
        if (!target) { event.preventDefault(); return; }   // (every drop goes in as plain words, never the browser's own rich insert)
        const place = document.createRange();
        place.setStart(target.startContainer, target.startOffset);
        place.setEnd(target.endContainer, target.endOffset);
        document.getSelection().removeAllRanges();
        document.getSelection().addRange(place);
        event.preventDefault();
        this.codeEdit(event.target, dropped, ui('cmd.paste'));
        return;
      }
      if (!this.codeSpansRows()) return;
      const text = type === 'insertText' || type === 'insertReplacementText' ? (event.data !== null ? event.data : event.dataTransfer ? event.dataTransfer.getData('text/plain') : '')
        : type === 'insertParagraph' || type === 'insertLineBreak' ? '\n' : type.startsWith('delete') && type !== 'deleteByDrag' && type !== 'deleteByCut' ? '' : null;
      if (type === 'deleteByDrag') { event.preventDefault(); return; }   // (lines dragged out of the code are copied, not cut in half)
      if (text === null) return;
      event.preventDefault();
      this.codeEdit(event.target, text, ui('editor.historyTyping'));
    },
    /** Words dropped into a slide text (from a web page, another program or the text itself) come in as plain words at the drop place, as with paste: never their HTML, links or pictures. True when it was such a drop. */
    droppedWords(event) {
      const host = event.inputType === 'insertFromDrop' && event.target.closest && event.target.closest('[contenteditable="true"]');
      if (!host || host.closest('.fx-code-body')) return false;
      event.preventDefault();
      const words = event.dataTransfer ? this.pastedLine(event.dataTransfer.getData('text/plain')) : '', target = event.getTargetRanges()[0];
      if (!words || !target) return true;
      const place = document.createRange();
      place.setStart(target.startContainer, target.startOffset);
      place.setEnd(target.endContainer, target.endOffset);
      setTimeout(() => runSafely('drop', () => {   // (after the browser's own drop, which moves the cursor)
        if (!host.isConnected) return;
        host.focus();
        const selection = document.getSelection();
        selection.removeAllRanges();
        selection.addRange(place);
        if (words.length > 2000) showToast(ui('editor.pasteCut'));
        this.breakTyping(true);
        this.typingLabel = ui('cmd.paste');
        try { document.execCommand('insertText', false, words.slice(0, 2000)); } finally { this.typingLabel = null; }
        this.finishTyping();
      }));
      return true;
    },
    /** Tab from outside the slide landed in one of its texts: the slide is one stop, its first element (Shift+Tab: its last) is selected
        and no typing starts (Enter or a double-click does that). True when it did. */
    tabbedIntoText(event) {
      const text = event.target, tab = this.tabbed;
      if (!tab || performance.now() - tab.at > 300 || !text.isContentEditable || !this.scene || !this.scene.contains(text) || editor.element.querySelector('.editor-canvas').contains(event.relatedTarget)) return false;
      this.tabbed = null;
      const list = editorTools.selectableElements(), pick = tab.back ? list[list.length - 1] : list[0];
      text.blur();
      if (pick) this.selectElement(pick);
      editor.keyTravel = true;
      editor.focusRegion(0, true);
      return true;
    },
    /** A key in a text of the slide: Enter finishes the text (or makes the next point), Shift+Enter a new line, Tab and Backspace act on points, Ctrl+B/I/U format. */
    onTypingKey(event) {
      if (!event.target.isContentEditable || event.isComposing || event.keyCode === 229) return;   // typing with an input method: leave it alone
      if (editorLayers.isLocked(event.target)) {   // (reached with Tab: the keyboard may pass, nothing changes)
        const command = event.ctrlKey || event.metaKey;
        if (event.key === 'Tab' && !command && !event.altKey) { editorTools.onKey(event); return; }
        if (['Backspace', 'Delete', 'Enter'].includes(event.key) || (command && ['b', 'i', 'u'].includes(event.key.toLowerCase()))) { event.preventDefault(); editorLayers.refuses([event.target]); return; }
        if (event.key.length === 1 && !command) return;   // (beforeinput refuses it)
      }
      if (this.codeKey(event)) return;   // (a code window: Ctrl+A takes all its lines)
      if (editorGrid.onTableKey(event)) return;   // (a table cell: Enter and the arrows go to the next cell)
      if (event.key === 'Tab' && !event.ctrlKey && !event.altKey && !event.metaKey && this.indentPoint(event)) return;   // (a point of a list: Tab makes it a sub-point, Shift+Tab takes it out)
      if (event.key === 'Tab' && !event.target.closest('table.data-table') && editorTools.onKey(event)) return;   // (Tab in a slide text: on to the next element)
      if (event.key === 'Backspace' && event.target.closest('li') && !event.target.closest('li').textContent.trim() && !event.target.closest('table') && !event.target.closest('li').querySelector('li')) { this.removeEmptyPoint(event); return; }
      if (event.key === 'Backspace' && !event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey && this.backspaceAtStart(event)) return;   // (round 270: at the start of a point: out of the sub-level, or joined to the point above)
      if (event.key === 'Enter' && !event.shiftKey) { this.enterInText(event); return; }
      const key = event.key.toLowerCase();
      if ((event.ctrlKey || event.metaKey) && ['b', 'i', 'u'].includes(key)) {   // the browser's own formatting would add tags the editor does not know
        event.preventDefault();
        this.formatSelection(key);
      }
    },
    /** Backspace in an empty point: it goes, and the cursor is at the end of the point above. */
    removeEmptyPoint(event) {
      event.preventDefault();
      const point = event.target.closest('li'), hadAbove = !!point.previousElementSibling;
      event.target.blur();
      if (point.isConnected) this.removePoint(point);   // (a fresh point already went when the focus left)
      this.focusPointAbove(hadAbove);
    },
    /** The keyboard at the end of the selected point (the one above a point that just went) when there was one. */
    focusPointAbove(hadAbove) {
      const above = hadAbove && this.selected;   // (the point above, selected by removePoint; the slide was drawn again)
      const text = above && above.matches('li') && (above.matches('[contenteditable="true"]') ? above : above.querySelector('[contenteditable="true"]'));
      if (text) { text.focus(); document.getSelection().selectAllChildren(text); document.getSelection().collapseToEnd(); }
    },
    /** Enter in a text: the typing ends; in a point of a list the next point is made (on an empty point the list ends, as in any writing app). */
    enterInText(event) {
      event.preventDefault();
      const point = event.target.closest('li'), text = event.target;
      const hadAbove = !!(point && point.previousElementSibling), caret = point && getSelection().isCollapsed ? textCaretOffset(text) : -1;   // (before the blur: where the point is split, and whether a point is above)
      if (!point && editorTools.tabToText(text, false)) { if (!document.activeElement || document.activeElement === document.body) editor.focusRegion(0, true); return; }   // (round 261: Enter in a one-line text goes on to the next text, as Tab does)
      event.target.blur();
      editor.keyTravel = false;
      if (!point && (!document.activeElement || document.activeElement === document.body)) editor.focusRegion(0, true);   // (the last text: the keys stay on the slide, not on the page behind it)
      if (point && !point.isConnected && !point.textContent.trim() && !point.closest('table')) { this.focusPointAbove(hadAbove); return; }   // (round 270: a fresh empty point went when the keyboard left it: the caret goes to the end of the point above)
      if (!point || point.closest('table') || !point.isConnected || point.querySelector('li') || (text !== point && text.parentElement !== point)) return;   // (a chart of nested points: Enter just ends the typing)
      if (!point.textContent.trim()) { this.removePoint(point); this.focusPointAbove(hadAbove); return; }
      const next = point.nextElementSibling, sample = next && next.matches('li') ? [next, ...next.querySelectorAll('[contenteditable="true"]')].find(part => part.isContentEditable && part.matches('[data-sample], .is-sample-text')) : null;
      if (sample) { this.selectElement(next); sample.focus(); return; }   // (an example line still waits below: Enter goes into it, and typing replaces it, instead of adding a point)
      this.newPointAfter(point, text.tagName, caret, text);
    },

