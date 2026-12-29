//@ Section 20f: editorNotesPane, the speaker notes under the slide (round 250): a row under the slide (View › Notes under the slide, Ctrl+Alt+N) with the notes as lines, "At click N" chips (a button: the list of this slide's clicks), and the time to say them against the slide's planned time; the pure helpers notesPaneSaySeconds and notesPaneStepLabel; the note lines continue in 20f-editor-notes-lines.
//@ uses: CONFIG, editor, editorCommands, editorCanvas, editorLanguages, plainTextEditable, editorTools, editorTimeline, ui, escapeHtml, uiIcon, clamp, plannedSeconds, formatMinutesSeconds, placeTextCaret, textCaretOffset, runSafely, showToast, noteLinesOf, noteLinesText, stepsOf, revealStepOf, editorForm, editorOutline (from 17-editor-core-editor, 18-editor-canvas, 19-tools-animations-2, 20d-editor-timeline, 17-editor-languages, 17-editor-outline-view, 04-texts, 03-helpers, 03b-icons, 17-editor-keys, 03c-interface, 17-editor-core, 20g-editor-form)
//@ where: editor-only
  /* ---- Notes under the slide (round 250) ----
     A row under the slide, as in PowerPoint, for the speaker notes of the open slide. Each paragraph is a line; a line for a click step
     ("2: text" in the Slide tab's field, data-note-step in the file) starts with an "At click 2" chip. Typing "2: " at the start of a line
     makes the chip when the slide has a click 2 ("10:30" stays words), Backspace at the start of a line takes it away. The chip is a button
     (round 251): it, or Alt+↓ at the start of a line, opens the list of the slide's clicks; a chip of a click the slide does not have shows a dot. The chip lights up while ▶ Play or the Animations timeline shows that
     click. The head says how long the notes take to say (140 words a minute) against the slide's planned time, amber when longer.
     The words go into the slide by the canvas's typing path (as the Form view's notes field): one undo step per pause in the typing.
     Open or closed and the height are kept in this browser; nothing of it is in the file. Hidden below about 760 x 440, and in a compact (touch) layout lower than 700. */
  const NOTES_PANE_KEY = 'presentation-editor.notes-pane';
  const NOTES_PANE_WPM = 140;   // (words a minute: a calm talk)
  /** The seconds it takes to say `text` at `wpm` words a minute, up to whole 5 seconds; 0 without words. */
  function notesPaneSaySeconds(text, wpm) {
    const words = (String(text || '').match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) || []).length;
    return words ? Math.max(5, Math.ceil(words / wpm * 60 / 5) * 5) : 0;
  }
  /** The row's height before one is chosen (round 253): 18% of the window's height `windowHeight`, at least 120 px and at most 240 px. */
  function notesPaneDefaultHeight(windowHeight) { return Math.round(clamp((Number(windowHeight) || 0) * .18, 120, 240)); }
  /** The room under a slide fitted to the width of a canvas `width` x `height` px (16 px around it; `stage` the slide's design size), in px: what the notes row can take
      without making the slide smaller (round 254: at 1366 x 768 the row was 103 px for lines that need 111, with 50 px unused under the slide). */
  function notesPaneRoomUnder(width, height, stage) { return Math.max(0, Math.floor(height - ((width - 32) * stage.height / stage.width + 32))); }
  /** A typed or pasted line as plain words (round 252): Word's bullet and tab at its start ("·\tPoint", "o\tSub-point") are left out, other tabs become one space. */
  function notesPlainLine(line) { return String(line).replace(/^\s*[•·▪◦‣§o*\-–\uF0B7]\t\s*/, '').replace(/[ \t]*\t[ \t]*/g, ' '); }
  /** A click step's name in the list of the chip: "Click 2 · first words…" (the words of the slide's first part shown at that click, up to 40 characters). */
  function notesPaneStepLabel(step, words, clickName) {
    const text = String(words || '').replace(/\s+/g, ' ').trim();
    return clickName + (text ? ' · ' + (text.length > 40 ? text.slice(0, 39).trim() + '…' : text) : '');
  }
  const editorNotesPane = {
    open: false,
    height: 0,       // (0: none chosen, the window's share: notesPaneDefaultHeight)
    element: null,
    shownFor: null,   // the slide whose notes are drawn
    stepList: null,   // the open list of clicks (openSteps), and the line it is for
    stepIndex: -1,
    editable: 'true', // the lines' contenteditable: 'plaintext-only' where the browser has it (plainTextEditable)
    /** Reads the open state and height kept in this browser and builds the row in the editor `editorElement` (each time the editor is built). */
    setUp(editorElement) {
      this.atFirst = !this.chosen();   // (round 256: never opened or closed by hand in this browser: the row opens by itself where the slide leaves room for it, openWhenRoom)
      try { const kept = JSON.parse(localStorage.getItem(NOTES_PANE_KEY) || '{}'); this.open = !!kept.open; if (Number(kept.height) > 0 && !(Number(kept.height) === 120 && !kept.v)) this.height = Number(kept.height); } catch (e) { /* the defaults */ }   // (round 253: a height of 120 kept before v 2 is the old default, not a choice: once, the new default instead)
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
      lines.addEventListener('click', event => {
        const chip = event.target.closest('.notes-chip');
        if (chip) { this.openSteps(chip.parentElement); return; }
        if (event.target === lines) { const all = lines.querySelectorAll('.notes-text'); if (all.length) placeTextCaret(all[all.length - 1], Infinity); }   // (a click under the last line: at its end)
      });
      lines.addEventListener('pointerover', event => { const chip = event.target.closest('.notes-chip'); if (chip) this.hint(Number(chip.parentElement.dataset.step)); });   // (a chip pointed at or focused: the click's parts outlined on the slide)
      lines.addEventListener('pointerout', event => { if (event.target.closest('.notes-chip') && !this.stepList) this.hint(0); });
      lines.addEventListener('focusin', event => { const chip = event.target.closest('.notes-chip'); if (chip) this.hint(Number(chip.parentElement.dataset.step)); });
      lines.addEventListener('focusout', event => { if (event.target.closest('.notes-chip') && !this.stepList) this.hint(0); });
      editorElement.addEventListener('focusin', event => { if (event.target.matches && event.target.matches('[data-slide-field="notes"]')) this.syncField(event.target, true); });   // (the Slide tab's field shows what the row typed)
      pane.addEventListener('focusout', event => { if (!pane.contains(event.relatedTarget)) runSafely('notes typing', () => editorCanvas.finishTyping()); });   // (the words go in when the keyboard leaves the notes)
      this.listenToResize(pane.querySelector('.notes-pane-resize'));
      this.shownFor = null;
      if (!this.listening) { this.listening = true; window.addEventListener('resize', () => { if (this.open && this.element && editor.isOpen()) this.apply(false); }); }   // (a smaller window: the row is made lower, the slide keeps half the room)
      this.apply();
    },
    /** The first time (round 256): the row opens by itself when at least 140 px are free under the slide (a large window), and that is kept as the choice. */
    openWhenRoom() {
      if (document.hidden) { requestAnimationFrame(() => { if (editor.isOpen()) runSafely('notes row at first', () => this.openWhenRoom()); }); return; }   // (a hidden tab: the slide strip is filled only with its first frame, measured after it)
      const atFirst = this.atFirst;
      this.atFirst = false;
      if (!atFirst || this.open || this.chosen() || this.roomUnder() < 140) return;
      this.open = true;
      this.apply();
      if (!this.shown()) { this.open = false; this.apply(); return; }   // (a window too small for the row: it stays closed, and nothing is kept)
      this.remember();
      runSafely('dock layout', () => editorCommands.applyLayout());
    },
    /** True when the row was opened or closed by hand once in this browser (or storage cannot tell). */
    chosen() { try { return localStorage.getItem(NOTES_PANE_KEY) !== null; } catch (e) { return true; } },
    /** Keeps the open state and height in this browser. */
    remember() { try { localStorage.setItem(NOTES_PANE_KEY, JSON.stringify({ open: this.open, height: this.height, v: 2 })); } catch (e) { /* not kept */ } },
    /** The row's height now, in px (the chosen one, or the window's share). */
    shownHeight() { return parseFloat(editor.element && editor.element.style.getPropertyValue('--notes-height')) || this.height || notesPaneDefaultHeight(window.innerHeight); },
    /** True when the row can show: open, and a window of at least about 760 x 440 (the css hides it below). */
    shown() { return this.open && !!this.element && this.element.isConnected && !!this.element.getClientRects().length; },
    /** Applies the open state and the height to the editor; the slide is fitted again to the room left. `redraw` false (a drag of the edge, a window resized): the lines stay as they are. */
    apply(redraw = true) {
      if (!editor.element || !this.element) return;
      const most = this.tallest(), shown = clamp(this.height || Math.max(notesPaneDefaultHeight(window.innerHeight), this.roomUnder()), 80, most);   // (none chosen: the share of the window, or the room the slide leaves when it is more)
      if (this.height) this.height = clamp(this.height, 80, Math.max(80, Math.round(window.innerHeight * .45)));   // (the height asked for stays for a larger window again)
      editor.element.style.setProperty('--notes-height', shown + 'px');
      const panelNow = editor.element.classList.contains('has-notes-pane') !== this.open;
      editor.element.classList.toggle('has-notes-pane', this.open);
      if (panelNow && editor.panelTab === 'slide' && editor.selected) runSafely('notes field', () => editor.renderPanel());   // (the Slide tab folds its notes field while the row shows them, round 253)
      const handle = this.element.querySelector('.notes-pane-resize');
      handle.setAttribute('aria-valuenow', String(shown));
      handle.setAttribute('aria-valuemax', String(most));
      requestAnimationFrame(() => { if (editor.isOpen() && editorCanvas.stageElement) editorCanvas.refitIfResized(); });
      if (this.open) this.render(redraw);   // (round 255: not drawn again at every pixel of a drag)
    },
    /** The room under the slide in the canvas now (notesPaneRoomUnder), 0 when the canvas is not laid out. */
    roomUnder() {
      const canvas = editor.element && editor.element.querySelector('.editor-canvas');
      return canvas && canvas.clientWidth ? notesPaneRoomUnder(canvas.clientWidth, canvas.clientHeight, CONFIG.stage) : 0;
    },
    /** The row's height without the room under the slide (the chosen one, or the window's share), 0 when it is closed: what the slide list's choice of thin or wide counts with. */
    baseHeight() { return this.shown() ? clamp(this.height || notesPaneDefaultHeight(window.innerHeight), 80, this.tallest()) : 0; },
    /** The tallest the row may be: 45% of the window, and never more than half the slide's area, so the slide keeps half of it (at least 80 px). */
    tallest() {
      const scroll = editor.element && editor.element.querySelector('.editor-canvas-scroll'), area = scroll && scroll.parentElement && scroll.parentElement.clientHeight;
      return Math.max(80, Math.round(Math.min(window.innerHeight * .45, area ? area * .5 : Infinity)));
    },
    /** Opens or closes the row (View › Notes under the slide, Ctrl+Alt+N); opened by a key, the keyboard goes into the notes. */
    toggle(open = !this.open, byKey) {
      if (!this.element) return;
      const had = this.element.contains(document.activeElement);
      this.open = open;
      this.remember();
      this.apply();
      runSafely('dock layout', () => editorCommands.applyLayout());   // (round 254: the row's height counts in the choice of a thin or wide slide list)
      if (open && byKey) this.focusLines();
      if (!open && had) editor.focusRegion(0, true);
      if (open && !this.shown()) showToast(ui('notesPane.tooSmall'));
    },
    /** Slide › Speaker notes… (round 251): opens the row and puts the keyboard in it; false (and the row as it was) where it cannot show, for the Slide tab's field instead. */
    reveal() {
      if (!this.element || editorForm.on || editorOutline.on) return false;
      const was = this.open;
      if (!was) { this.open = true; this.apply(); }
      if (this.shown()) { if (!was) this.remember(); return this.focusLines() || true; }
      if (!was) { this.open = false; this.apply(); }
      return false;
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
      const same = !!this.shownFor && (this.shownFor === scene || this.shownFor.getAttribute('data-name') === scene.getAttribute('data-name'));   // (a write-back puts a new <section> in place of the same slide)
      if (same) this.shownFor = scene;   // (else write() takes the row for another slide's, and what is typed next is lost)
      const inside = box.contains(active) && active.matches('.notes-text');
      if (inside && editorCanvas.typingRecorded && same) return;   // (typing: the row is ahead of the file)
      const text = editor.notesToText(scene);
      this.syncField();
      if (!force && same && noteLinesText(this.collect().filter(line => !line.step || line.text.trim())) === text) { this.showTime(); this.light(); return; }
      const at = inside ? { line: Array.from(box.querySelectorAll('.notes-text')).indexOf(active), offset: textCaretOffset(active) } : null;
      const lines = noteLinesOf(text);
      let redrawn = false;
      try { box.innerHTML = lines.map((line, index) => this.lineHtml(line, index)).join(''); redrawn = true; } catch (error) { if (error && error.name === 'NotFoundError') return; throw error; } finally { if (!redrawn && at) { const drawn = box.querySelectorAll('.notes-text'); if (drawn.length) placeTextCaret(drawn[clamp(at.line, 0, drawn.length - 1)], at.offset); } }   // (round 255: the blur of the line it replaced ended the typing, which drew the lines already; round 270: the keyboard goes back into the line)
      this.shownFor = scene;
      this.syncField();   // (again: the row holds the file's words now)
      if (at) { const texts = box.querySelectorAll('.notes-text'); placeTextCaret(texts[clamp(at.line, 0, texts.length - 1)], at.offset); }
      this.showTime();
      this.light();
    },
    /** One line: its "At click N" chip (a button with the list of clicks; a dot when the slide has no such click) and its words, editable as plain text. */
    lineHtml(line, index) {
      const steps = this.maxStep(), missing = line.step > steps, tip = missing ? ui(steps > 1 ? 'notesPane.missingStep' : steps ? 'notesPane.missingStepOne' : 'notesPane.missingStepNone', { step: line.step, count: steps }) : ui('notesPane.chipTip');
      const chip = line.step ? '<button type="button" class="notes-chip' + (missing ? ' is-missing' : '') + '" aria-haspopup="listbox" aria-expanded="false" title="' + escapeHtml(tip) + '" aria-label="' +
        escapeHtml(ui('notesPane.atClick', { step: line.step }) + '. ' + tip) + '">' + escapeHtml(ui('notesPane.atClick', { step: line.step })) + '</button>' : '';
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
      if (!words.includes('\n')) { document.execCommand('insertText', false, notesPlainLine(words)); return; }
      const selection = window.getSelection(), caret = textCaretOffset(text), end = selection.isCollapsed ? caret : caret + selection.toString().length;
      const before = text.textContent.slice(0, caret), after = text.textContent.slice(end), row = text.parentElement;
      const pasted = this.typedLines(words), last = pasted[pasted.length - 1], lastLength = last.text.length;
      pasted[0] = { step: Number(row.dataset.step) || pasted[0].step, text: before + pasted[0].text };   // (two lines at least: the first joins the words before the caret, the last those after it)
      last.text += after;
      this.replaceLines(row, pasted, lastLength);
    },
