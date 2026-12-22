//@ Section 20f: editorNotesPane methods for the note lines: labels, collecting and writing, typing and keys, the click-step menu, time and resizing. Closes `editorNotesPane`.
//@ inside: const editorNotesPane = { ... } (from 20f-editor-notes-pane; the object ends here)
//@ uses: editor, editorCanvas, editorTools, editorTimeline, ui, escapeHtml, clamp, plannedSeconds, formatMinutesSeconds, placeTextCaret, textCaretOffset, runSafely, noteLinesOf, noteLinesText, stepsOf, revealStepOf, NOTES_PANE_WPM, notesPaneSaySeconds, notesPaneDefaultHeight, notesPlainLine, notesPaneStepLabel (from 17-editor-core-editor, 18-editor-canvas-fx, 19-tools-animations-2, 20d-editor-timeline, 04-texts, 03-helpers, 17-editor-keys, 17-editor-core, 20f-editor-notes-pane)
//@ where: editor-only
    /** What a screen reader hears for line `index`: its number and, with a step, its click. */
    lineLabel(index, step) { return ui(step ? 'notesPane.lineAtClick' : 'notesPane.line', { number: index + 1, step }); },
    /** The lines as they are in the row: [{ step, text }]. */
    collect() {
      return this.element ? Array.from(this.element.querySelectorAll('.notes-line')).map(row => ({ step: Number(row.dataset.step) || 0, text: row.querySelector('.notes-text').textContent })) : [];
    },
    /** The row's lines go into the open slide by the canvas's typing path: one undo step per pause, as typing on the slide. Only the lines typed in change
        in the slide (editor.writeNoteLines): bold words, links and lists of the others stay. */
    write() {
      const scene = editorCanvas.scene;
      if (!scene || !editor.selected || this.shownFor !== editor.selected) return;
      editor.writeNoteLines(scene, this.collect());
      editorCanvas.noteTyping(scene.querySelector(':scope > .speaker-notes'));
      this.showTime();
      this.syncField();
    },
    /** The Slide tab's Speaker notes field shows the notes as the row has them (not while it is typed in, unless `focused`: it just got the keyboard). */
    syncField(field, focused) {
      const input = field || (editor.element && editor.element.querySelector('[data-slide-field="notes"]'));
      if (!input || !editor.selected || (!focused && document.activeElement === input)) return;
      const text = this.open && this.shownFor === editor.selected && this.element && this.element.querySelector('.notes-line') ? noteLinesText(this.collect()) : editor.notesToText(editorCanvas.scene || editor.selected);
      if (input.value.split('\n').map(line => line.trim()).filter(Boolean).join('\n') !== text) input.value = text;
    },
    /** The number of clicks of the open slide (a chip names one of them). */
    maxStep() { return editor.selected ? stepsOf(editor.selected) : 0; },
    /** Lines typed or pasted: "2: " makes a line of click 2 only when the slide has that click; else the words stay as typed. */
    typedLines(words) {
      const most = this.maxStep();
      return noteLinesOf(String(words).split('\n').map(notesPlainLine).join('\n')).map(line => line.step > most ? { step: 0, text: line.step + ': ' + line.text } : line);
    },
    /** Typed in a line: "2: " at its start makes the chip of click 2 (when the slide has it); a pasted text with several lines becomes several lines. */
    onInput(event) {
      const text = event.target.closest('.notes-text');
      if (!text) return;
      const row = text.parentElement, words = text.textContent;
      if (words.includes('\n')) { const lines = this.typedLines(words); lines[0] = { step: Number(row.dataset.step) || lines[0].step, text: lines[0].text }; this.replaceLines(row, lines); return; }   // (round 255: a paste of several lines keeps the line's click, as onPaste does)
      if (words.includes('\t')) { this.replaceLines(row, [{ step: Number(row.dataset.step) || 0, text: notesPlainLine(words) }], notesPlainLine(words.slice(0, textCaretOffset(text))).length); return; }   // (round 252: one line pasted from Word: no "·" and tab)
      const found = !Number(row.dataset.step) && /^(\d{1,2}):\s/.exec(words);
      if (found && Number(found[1]) > 0 && Number(found[1]) <= this.maxStep()) {
        this.replaceLines(row, [{ step: Number(found[1]), text: words.slice(found[0].length) }], Math.max(0, textCaretOffset(text) - found[0].length));   // (the caret stays after the words typed with the space)
        return;
      }
      this.write();
    },
    /** Puts `lines` in the place of `row`, with the caret in the last of them (at `offset`, else its end), and writes them. */
    replaceLines(row, lines, offset) {
      const box = row.parentElement, index = Array.from(box.children).indexOf(row), all = this.collect();
      all.splice(index, 1, ...lines);
      const html = all.map((line, at) => this.lineHtml(line, at)).join('');
      try { box.innerHTML = html; } catch (error) { if (!error || error.name !== 'NotFoundError') throw error; box.innerHTML = html; }   // (the blur of the line it replaces ends the typing, which may draw the lines first: once more, the keyboard has left by now)
      placeTextCaret(box.children[index + lines.length - 1].querySelector('.notes-text'), offset === undefined ? Infinity : offset);
      this.write();
      this.light();
    },
    /** Keys in a line: Enter starts a new line, Backspace at its start takes its chip away (or joins it to the line above), ↑ ↓ at its ends go to the
        line above or below, Esc goes back to the slide. */
    onKey(event) {
      if (this.stepList && this.stepList.contains(event.target)) return;
      const chipKey = event.target.closest('.notes-chip');
      if (chipKey && (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); this.openSteps(chipKey.parentElement); return; }
      const text = event.target.closest('.notes-text');
      if (text && event.altKey && !event.ctrlKey && !event.metaKey && event.key === 'ArrowDown' && window.getSelection().isCollapsed && textCaretOffset(text) === 0) { event.preventDefault(); this.openSteps(text.parentElement); return; }   // (Alt+↓ at the start of a line: the list of clicks)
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
    /** Draws `lines` again with the caret in line `index` at `offset`, and writes them (`unwritten`: only draws them). */
    redraw(lines, index, offset, unwritten) {
      const box = this.element.querySelector('.notes-pane-lines');
      const html = lines.map((line, at) => this.lineHtml(line, at)).join('');
      try { box.innerHTML = html; } catch (error) { if (!error || error.name !== 'NotFoundError') throw error; box.innerHTML = html; }   // (a focused line goes: its focusout draws them in between)
      placeTextCaret(box.children[clamp(index, 0, box.children.length - 1)].querySelector('.notes-text'), offset);
      if (!unwritten) this.write();
      this.light();
    },
    /* ---- The list of clicks (round 251): the chip, or Alt+↓ at the start of a line ---- */
    /** The words of the slide's first part shown at click `step` (for the list), '' when none has words. */
    stepWords(step) {
      const scene = editorCanvas.scene || editor.selected;
      const part = scene && Array.from(scene.querySelectorAll('[data-reveal-step]')).find(element => revealStepOf(element) === step && !element.closest('.speaker-notes') && element.textContent.trim());
      return part ? part.textContent : '';
    },
    /** Outlines on the slide the parts shown at click `step` (0: none); a mark of the canvas only (cleanCopy removes it). */
    hint(step) {
      const scene = editorCanvas.scene;
      if (!scene) return;
      scene.querySelectorAll('.is-notes-step-hint').forEach(element => element.classList.remove('is-notes-step-hint'));
      if (step > 0) scene.querySelectorAll('[data-reveal-step]').forEach(element => { if (revealStepOf(element) === step && !element.closest('.speaker-notes')) element.classList.add('is-notes-step-hint'); });
    },
    /** Opens the list of this slide's clicks under line `row` ("No click", "Click 1 · first words…"); a pick sets the line's click as one undo step. */
    openSteps(row) {
      this.closeSteps();
      const box = this.element.querySelector('.notes-pane-lines'), index = Array.from(box.children).indexOf(row), now = Number(row.dataset.step) || 0, most = Math.max(this.maxStep(), now);
      if (index < 0) return;
      const choices = [0];
      for (let step = 1; step <= most; step++) choices.push(step);
      this.stepIndex = index;
      const list = this.stepList = document.createElement('div');
      list.className = 'notes-steps';
      list.setAttribute('role', 'listbox');
      list.setAttribute('aria-label', ui('notesPane.stepsLabel', { number: index + 1 }));
      list.innerHTML = choices.map(step => '<div role="option" tabindex="-1" class="notes-step' + (step > this.maxStep() ? ' is-missing' : '') + '" data-step="' + step + '" aria-selected="' + (step === now) + '">' +
        escapeHtml(step ? notesPaneStepLabel(step, this.stepWords(step), ui('notesPane.click', { step })) : ui('notesPane.noClick')) + '</div>').join('');
      this.element.appendChild(list);
      const chip = row.querySelector('.notes-chip'), anchor = (chip || row.querySelector('.notes-text')).getBoundingClientRect(), pane = this.element.getBoundingClientRect();
      list.style.left = Math.round(anchor.left - pane.left) + 'px';
      const below = pane.bottom - anchor.bottom, above = anchor.top - pane.top;
      if (below >= list.offsetHeight + 4 || below >= above) list.style.top = Math.round(anchor.bottom - pane.top + 2) + 'px';
      else list.style.bottom = Math.round(pane.bottom - anchor.top + 2) + 'px';
      if (chip) chip.setAttribute('aria-expanded', 'true');
      const options = Array.from(list.children), pick = step => this.pickStep(index, step);
      const go = option => { options.forEach(each => each.classList.toggle('is-current', each === option)); option.focus(); this.hint(Number(option.dataset.step)); };
      list.addEventListener('click', event => { const option = event.target.closest('[role="option"]'); if (option) pick(Number(option.dataset.step)); });
      list.addEventListener('pointerover', event => { const option = event.target.closest('[role="option"]'); if (option) this.hint(Number(option.dataset.step)); });
      list.addEventListener('keydown', event => {
        const at = options.indexOf(document.activeElement);
        const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: options.length - 1 }[event.key];
        if (to !== undefined) { event.preventDefault(); event.stopPropagation(); go(options[clamp(to, 0, options.length - 1)]); return; }
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.stopPropagation(); if (at >= 0) pick(Number(options[at].dataset.step)); return; }
        if (event.key === 'Escape' || event.key === 'Tab') { event.preventDefault(); event.stopPropagation(); this.closeSteps(true); }
      });
      list.addEventListener('focusout', event => { if (!list.contains(event.relatedTarget)) requestAnimationFrame(() => { if (this.stepList === list && !list.contains(document.activeElement)) this.closeSteps(); }); });
      go(options.find(option => Number(option.dataset.step) === now) || options[0]);
    },
    /** Closes the list of clicks (`back`: the keyboard goes back to the start of its line). */
    closeSteps(back) {
      const list = this.stepList;
      if (!list) return;
      const index = this.stepIndex;
      this.stepList = null;
      list.remove();
      this.hint(0);
      const row = this.element.querySelector('.notes-pane-lines').children[index];
      if (row && row.querySelector('.notes-chip')) row.querySelector('.notes-chip').setAttribute('aria-expanded', 'false');
      if (back && row) placeTextCaret(row.querySelector('.notes-text'), 0);
    },
    /** Line `index` is said at click `step` (0: no click): one undo step, and the keyboard back at the start of the line. */
    pickStep(index, step) {
      const all = this.collect();
      this.closeSteps();
      if (!all[index]) return;
      if (all[index].step !== step) {
        runSafely('notes typing', () => editorCanvas.finishTyping());   // (the typing before it is a step of its own)
        all[index].step = step;
        if (!all[index].text.trim()) { this.redraw(all, index, 0, true); return; }   // (the slide keeps no empty line: the chip waits in the row for its words)
        this.redraw(all, index, 0);
        runSafely('notes typing', () => editorCanvas.finishTyping());   // (the pick is its own undo step)
      } else placeTextCaret(this.element.querySelector('.notes-pane-lines').children[index].querySelector('.notes-text'), 0);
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
        const startY = event.clientY, startHeight = this.height || this.shownHeight();
        let frame = 0, last = null;
        const move = moved => { last = moved.clientY; if (!frame) frame = requestAnimationFrame(() => { frame = 0; this.height = startHeight + startY - last; this.apply(false); }); };   // (round 255: once a frame, the lines not drawn again)
        const up = () => { handle.removeEventListener('pointermove', move); handle.removeEventListener('pointerup', up); handle.removeEventListener('pointercancel', up); this.remember(); };
        handle.addEventListener('pointermove', move);
        handle.addEventListener('pointerup', up);
        handle.addEventListener('pointercancel', up);
      });
      handle.addEventListener('dblclick', () => { const low = notesPaneDefaultHeight(window.innerHeight), tall = clamp(Math.round(window.innerHeight * .4), low, this.tallest()); this.height = this.shownHeight() > (low + tall) / 2 ? 0 : tall; this.apply(); this.remember(); });   // (a double-click: low, or tall)
      handle.addEventListener('keydown', event => {
        const by = { ArrowUp: 16, ArrowDown: -16, PageUp: 64, PageDown: -64 }[event.key];
        if (!by) return;
        event.preventDefault();
        event.stopPropagation();
        this.height = this.shownHeight() + by;
        this.apply(false);
        this.remember();
      });
    },
  };
