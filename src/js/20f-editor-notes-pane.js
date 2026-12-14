//@ Section 20f: editorNotesPane, the speaker notes under the slide (round 250): a row under the slide (View › Notes under the slide, Ctrl+Alt+N) with the notes as lines, "At click N" chips, and the time to say them against the slide's planned time; the pure helpers notesPaneLinesOf, notesPaneTextOf and notesPaneSaySeconds.
//@ uses: editor, editorCanvas, editorLanguages, plainTextEditable, editorTools, editorTimeline, ui, escapeHtml, uiIcon, clamp, plannedSeconds, formatMinutesSeconds, placeTextCaret, textCaretOffset, runSafely, showToast (from 17-editor-core-editor, 18-editor-canvas, 19-tools-animations-2, 20d-editor-timeline, 17-editor-languages, 17-editor-outline-view, 04-texts, 03-helpers, 03b-icons, 17-editor-keys, 03c-interface)
//@ where: editor-only
  /* ---- Notes under the slide (round 250) ----
     A row under the slide, as in PowerPoint, for the speaker notes of the open slide. Each paragraph is a line; a line for a click step
     ("2: text" in the Slide tab's field, data-note-step in the file) starts with an "At click 2" chip. Typing "2:" at the start of a line
     makes the chip, Backspace at the start of a line takes it away. The chip lights up while ▶ Play or the Animations timeline shows that
     click. The head says how long the notes take to say (140 words a minute) against the slide's planned time, amber when longer.
     The words go into the slide by the canvas's typing path (as the Form view's notes field): one undo step per pause in the typing.
     Open or closed and the height are kept in this browser; nothing of it is in the file. Hidden below about 760 x 440. */
  const NOTES_PANE_KEY = 'presentation-editor.notes-pane';
  const NOTES_PANE_WPM = 140;   // (words a minute: a calm talk)
  /** The lines of a notes text ("2: words" lights up at click 2): [{ step, text }], step 0 for a line without a click. */
  function notesPaneLinesOf(text) {
    return String(text || '').split('\n').map(line => { const found = /^\s*(\d{1,2})\s*:\s?(.*)$/.exec(line); return found && Number(found[1]) > 0 ? { step: Number(found[1]), text: found[2] } : { step: 0, text: line }; });
  }
  /** The notes text of `lines` ([{ step, text }]): "2: words" for a line at click 2; empty lines at the end left out. */
  function notesPaneTextOf(lines) {
    const rows = lines.map(line => (line.step ? line.step + ': ' : '') + String(line.text).replace(/\n/g, ' '));
    while (rows.length && !rows[rows.length - 1].trim()) rows.pop();
    return rows.join('\n');
  }
  /** The seconds it takes to say `text` at `wpm` words a minute, up to whole 5 seconds; 0 without words. */
  function notesPaneSaySeconds(text, wpm) {
    const words = (String(text || '').match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) || []).length;
    return words ? Math.max(5, Math.ceil(words / wpm * 60 / 5) * 5) : 0;
  }
  const editorNotesPane = {
    open: false,
    height: 120,
    element: null,
    shownFor: null,   // the slide whose notes are drawn
    editable: 'true', // the lines' contenteditable: 'plaintext-only' where the browser has it (plainTextEditable)
    /** Reads the open state and height kept in this browser and builds the row in the editor `editorElement` (each time the editor is built). */
    setUp(editorElement) {
      try { const kept = JSON.parse(localStorage.getItem(NOTES_PANE_KEY) || '{}'); this.open = !!kept.open; if (Number(kept.height) > 0) this.height = Number(kept.height); } catch (e) { /* the defaults */ }
      this.editable = plainTextEditable();
      const pane = this.element = document.createElement('section');
      pane.className = 'editor-notes-pane';
      pane.setAttribute('aria-label', ui('editor.slideNotes'));
      pane.innerHTML = '<div class="notes-pane-resize" role="separator" tabindex="0" aria-orientation="horizontal" aria-valuemin="80" aria-label="' + escapeHtml(ui('notesPane.resize')) + '" title="' + escapeHtml(ui('notesPane.resize')) + '"></div>' +
        '<div class="notes-pane-head"><b>' + escapeHtml(ui('editor.slideNotes')) + '</b><span class="notes-pane-time"></span>' +
        '<button type="button" class="notes-pane-close" title="' + escapeHtml(ui('notesPane.close')) + '" aria-label="' + escapeHtml(ui('notesPane.close')) + '">' + uiIcon('close') + '</button></div>' +
        '<div class="notes-pane-lines" role="group" aria-label="' + escapeHtml(ui('editor.slideNotes')) + '"></div>';
      editorElement.appendChild(pane);
      pane.querySelector('.notes-pane-close').addEventListener('click', () => this.toggle(false));
      const lines = pane.querySelector('.notes-pane-lines');
      lines.addEventListener('input', event => this.onInput(event));
      lines.addEventListener('keydown', event => this.onKey(event));
      lines.addEventListener('paste', event => this.onPaste(event));
      lines.addEventListener('click', event => { if (event.target === lines) { const all = lines.querySelectorAll('.notes-text'); if (all.length) placeTextCaret(all[all.length - 1], Infinity); } });   // (a click under the last line: at its end)
      pane.addEventListener('focusout', event => { if (!pane.contains(event.relatedTarget)) runSafely('notes typing', () => editorCanvas.finishTyping()); });   // (the words go in when the keyboard leaves the notes)
      this.listenToResize(pane.querySelector('.notes-pane-resize'));
      this.shownFor = null;
      this.apply();
    },
    /** Keeps the open state and height in this browser. */
    remember() { try { localStorage.setItem(NOTES_PANE_KEY, JSON.stringify({ open: this.open, height: this.height })); } catch (e) { /* not kept */ } },
    /** True when the row can show: open, and a window of at least about 760 x 440 (the css hides it below). */
    shown() { return this.open && !!this.element && this.element.isConnected && !!this.element.getClientRects().length; },
    /** Applies the open state and the height to the editor; the slide is fitted again to the room left. */
    apply() {
      if (!editor.element || !this.element) return;
      this.height = clamp(this.height, 80, Math.max(80, Math.round(window.innerHeight * .45)));
      editor.element.style.setProperty('--notes-height', this.height + 'px');
      editor.element.classList.toggle('has-notes-pane', this.open);
      const handle = this.element.querySelector('.notes-pane-resize');
      handle.setAttribute('aria-valuenow', String(this.height));
      handle.setAttribute('aria-valuemax', String(Math.max(80, Math.round(window.innerHeight * .45))));
      requestAnimationFrame(() => { if (editor.isOpen() && editorCanvas.stageElement) editorCanvas.refitIfResized(); });
      if (this.open) this.render(true);
    },
    /** Opens or closes the row (View › Notes under the slide, Ctrl+Alt+N); opened by a key, the keyboard goes into the notes. */
    toggle(open = !this.open, byKey) {
      if (!this.element) return;
      const had = this.element.contains(document.activeElement);
      this.open = open;
      this.remember();
      this.apply();
      if (open && byKey) this.focusLines();
      if (!open && had) editor.focusRegion(0, true);
      if (open && !this.shown()) showToast(ui('notesPane.tooSmall'));
    },
    /** Puts the keyboard at the end of the first line (F6, Ctrl+Alt+N); false when the row does not show. */
    focusLines() {
      if (!this.shown()) return false;
      const first = this.element.querySelector('.notes-text');
      if (!first) return false;
      placeTextCaret(first, Infinity);
      return document.activeElement === first;
    },
    /** Draws the open slide's notes as lines (`force`: also while the keyboard is in them, an undo for instance); typing in them is never redrawn under the caret. */
    render(force) {
      if (!this.open || !this.element || !editor.selected) return;
      const box = this.element.querySelector('.notes-pane-lines'), scene = editor.selected, active = document.activeElement;
      const inside = box.contains(active) && active.matches('.notes-text');
      if (inside && editorCanvas.typingRecorded && this.shownFor === scene) return;   // (typing: the row is ahead of the file)
      const text = editor.notesToText(scene);
      if (!force && this.shownFor === scene && notesPaneTextOf(this.collect()) === text) { this.showTime(); this.light(); return; }
      const at = inside ? { line: Array.from(box.querySelectorAll('.notes-text')).indexOf(active), offset: textCaretOffset(active) } : null;
      const lines = notesPaneLinesOf(text);
      box.innerHTML = lines.map((line, index) => this.lineHtml(line, index)).join('');
      this.shownFor = scene;
      if (at) { const texts = box.querySelectorAll('.notes-text'); placeTextCaret(texts[clamp(at.line, 0, texts.length - 1)], at.offset); }
      this.showTime();
      this.light();
    },
    /** One line: its "At click N" chip (when it has a step) and its words, editable as plain text. */
    lineHtml(line, index) {
      const chip = line.step ? '<span class="notes-chip" aria-hidden="true">' + escapeHtml(ui('notesPane.atClick', { step: line.step })) + '</span>' : '';
      return '<div class="notes-line" data-step="' + (line.step || 0) + '">' + chip + '<span class="notes-text" contenteditable="' + this.editable + '" role="textbox" spellcheck="true"' + this.langAttribute() + ' aria-label="' + escapeHtml(this.lineLabel(index, line.step)) + '"' +
        (index ? '' : ' data-placeholder="' + escapeHtml(ui('notesPane.placeholder')) + '"') + '>' + escapeHtml(line.text) + '</span></div>';
    },
    /** The lang attribute of a line: the language the slides are shown in (spelling and a screen reader follow it), as the Form view's fields. */
    langAttribute() {
      const code = editorLanguages.code() || (editor.model && editor.model.documentElement.getAttribute('lang')) || '';
      return code ? ' lang="' + escapeHtml(code) + '"' : '';
    },
    /** A paste where the lines are not plain-text only (Firefox before 136): plain words only, and several lines become several lines. */
    onPaste(event) {
      const text = event.target.closest && event.target.closest('.notes-text');
      if (!text || this.editable === 'plaintext-only') return;
      event.preventDefault();
      const words = ((event.clipboardData && event.clipboardData.getData('text/plain')) || '').replace(/\r\n?/g, '\n');
      if (!words.includes('\n')) { document.execCommand('insertText', false, words); return; }
      const selection = window.getSelection(), caret = textCaretOffset(text), end = selection.isCollapsed ? caret : caret + selection.toString().length;
      const before = text.textContent.slice(0, caret), after = text.textContent.slice(end), row = text.parentElement;
      const pasted = notesPaneLinesOf(words), last = pasted[pasted.length - 1], lastLength = last.text.length;
      pasted[0] = { step: Number(row.dataset.step) || pasted[0].step, text: before + pasted[0].text };   // (two lines at least: the first joins the words before the caret, the last those after it)
      last.text += after;
      this.replaceLines(row, pasted, lastLength);
    },
    /** What a screen reader hears for line `index`: its number and, with a step, its click. */
    lineLabel(index, step) { return ui(step ? 'notesPane.lineAtClick' : 'notesPane.line', { number: index + 1, step }); },
    /** The lines as they are in the row: [{ step, text }]. */
    collect() {
      return this.element ? Array.from(this.element.querySelectorAll('.notes-line')).map(row => ({ step: Number(row.dataset.step) || 0, text: row.querySelector('.notes-text').textContent })) : [];
    },
    /** The row's lines go into the open slide by the canvas's typing path: one undo step per pause, as typing on the slide. */
    write() {
      const scene = editorCanvas.scene;
      if (!scene || !editor.selected || this.shownFor !== editor.selected) return;
      editor.textToNotes(scene, notesPaneTextOf(this.collect()));
      editorCanvas.noteTyping(scene.querySelector(':scope > .speaker-notes'));
      this.showTime();
    },
    /** Typed in a line: "2:" at its start makes the chip of click 2; a pasted text with several lines becomes several lines. */
    onInput(event) {
      const text = event.target.closest('.notes-text');
      if (!text) return;
      const row = text.parentElement, words = text.textContent;
      if (words.includes('\n')) { this.replaceLines(row, notesPaneLinesOf(words)); return; }
      const found = !Number(row.dataset.step) && /^(\d{1,2}):\s?/.exec(words);
      if (found && Number(found[1]) > 0) {
        this.replaceLines(row, [{ step: Number(found[1]), text: words.slice(found[0].length) }], 0);
        return;
      }
      this.write();
    },
    /** Puts `lines` in the place of `row`, with the caret in the last of them (at `offset`, else its end), and writes them. */
    replaceLines(row, lines, offset) {
      const box = row.parentElement, index = Array.from(box.children).indexOf(row), all = this.collect();
      all.splice(index, 1, ...lines);
      box.innerHTML = all.map((line, at) => this.lineHtml(line, at)).join('');
      placeTextCaret(box.children[index + lines.length - 1].querySelector('.notes-text'), offset === undefined ? Infinity : offset);
      this.write();
      this.light();
    },
    /** Keys in a line: Enter starts a new line, Backspace at its start takes its chip away (or joins it to the line above), ↑ ↓ at its ends go to the
        line above or below, Esc goes back to the slide. */
    onKey(event) {
      const text = event.target.closest('.notes-text');
      if (!text || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
      const row = text.parentElement, rows = Array.from(row.parentElement.children), index = rows.indexOf(row), all = this.collect();
      const selection = window.getSelection(), collapsed = selection.isCollapsed, caret = textCaretOffset(text), length = text.textContent.length;
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); runSafely('notes typing', () => editorCanvas.finishTyping()); editor.focusRegion(0, true); return; }
      if (event.key === 'Enter' && (!event.shiftKey || this.editable !== 'plaintext-only')) {   // (Shift+Enter too where the lines are not plain-text only: no line break inside a line)
        event.preventDefault();
        const end = collapsed ? caret : caret + selection.toString().length;
        all.splice(index, 1, { step: all[index].step, text: text.textContent.slice(0, caret) }, { step: 0, text: text.textContent.slice(end) });
        this.redraw(all, index + 1, 0);
        return;
      }
      if (event.key === 'Backspace' && collapsed && caret === 0) {
        if (all[index].step) { event.preventDefault(); all[index].step = 0; this.redraw(all, index, 0); return; }
        if (index > 0) { event.preventDefault(); const join = all[index - 1].text.length; all[index - 1].text += all[index].text; all.splice(index, 1); this.redraw(all, index - 1, join); }
        return;
      }
      if (event.key === 'ArrowUp' && collapsed && caret === 0 && index > 0) { event.preventDefault(); placeTextCaret(rows[index - 1].querySelector('.notes-text'), Infinity); return; }
      if (event.key === 'ArrowDown' && collapsed && caret === length && index < rows.length - 1) { event.preventDefault(); placeTextCaret(rows[index + 1].querySelector('.notes-text'), 0); }
    },
    /** Draws `lines` again with the caret in line `index` at `offset`, and writes them. */
    redraw(lines, index, offset) {
      const box = this.element.querySelector('.notes-pane-lines');
      box.innerHTML = lines.map((line, at) => this.lineHtml(line, at)).join('');
      placeTextCaret(box.children[clamp(index, 0, box.children.length - 1)].querySelector('.notes-text'), offset);
      this.write();
      this.light();
    },
    /** The time the notes take to say, against the slide's planned time; amber when longer. */
    showTime() {
      const time = this.element && this.element.querySelector('.notes-pane-time');
      if (!time || !editor.selected) return;
      const say = notesPaneSaySeconds(this.collect().map(line => line.text).join(' '), NOTES_PANE_WPM), planned = plannedSeconds(editor.selected);
      const long = !!say && planned > 0 && say > planned;
      time.textContent = !say ? '' : ui(planned ? 'notesPane.timePlanned' : 'notesPane.time', { say: formatMinutesSeconds(say), planned: formatMinutesSeconds(planned) });
      time.classList.toggle('is-long', long);
      time.title = long ? ui('notesPane.timeLong') : ui('notesPane.timeHint', { wpm: NOTES_PANE_WPM });
    },
    /** Lights the chips of the click that ▶ Play, or the Animations timeline, shows. */
    light() {
      if (!this.element || !this.open) return;
      const step = editorTools.playStep >= 0 ? editorTools.playStep : editorTimeline.open ? editorTimeline.section || 0 : 0;
      this.element.querySelectorAll('.notes-line').forEach(row => row.classList.toggle('is-now', step > 0 && Number(row.dataset.step) === step));
    },
    /** The top edge: dragged, or ↑ ↓ with the keyboard, it makes the row taller or lower (kept in this browser). */
    listenToResize(handle) {
      handle.addEventListener('pointerdown', event => {
        if (event.button !== 0) return;
        event.preventDefault();
        handle.setPointerCapture(event.pointerId);
        const startY = event.clientY, startHeight = this.height;
        const move = moved => { this.height = startHeight + startY - moved.clientY; this.apply(); };
        const up = () => { handle.removeEventListener('pointermove', move); handle.removeEventListener('pointerup', up); handle.removeEventListener('pointercancel', up); this.remember(); };
        handle.addEventListener('pointermove', move);
        handle.addEventListener('pointerup', up);
        handle.addEventListener('pointercancel', up);
      });
      handle.addEventListener('keydown', event => {
        const by = { ArrowUp: 16, ArrowDown: -16, PageUp: 64, PageDown: -64 }[event.key];
        if (!by) return;
        event.preventDefault();
        event.stopPropagation();
        this.height += by;
        this.apply();
        this.remember();
      });
    },
  };
