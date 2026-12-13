//@ Section 17: aiPreview, a result to accept, try again or cancel.
//@ uses: editor, editorLanguages, editorCanvas, escapeHtml, ui, showToast, LANGUAGE_NAMES, runSafely, internetBadge, isOffline, downloadWatch, aiBrowserOf, aiBaseLanguage, aiOptionsFor, modelApiOf, modelAnswerState, modelStateView, modelSaysText, onDeviceModels (from 17-editor-core-editor, 17-editor-languages, 18-editor-canvas, 03-helpers, 04-texts, 03c-interface, 04b-languages, 16-caption-translation, 16-model-helpers, 16-on-device-models)
//@ where: editor-only
  /* ---- A result to look at first: Accept (one undo step), Try again or Cancel ----
     aiPreview.open({ title, intro, original, instruction, make(hooks) → text or { text, detailsHtml }, accept(text), acceptLabel, editable, multiLine }):
     `make` gets { onText, onProgress, signal, instruction } and is run at once (or when Make is pressed, for a tool that
     needs an instruction first). The result streams into a text field the person may still change; Cancel or Esc stops it. */
  const aiPreview = {
    controller: null,
    /** Opens the window of one AI task: its fields, the result and its buttons. */
    open(task) {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(task.title, { icon: 'star' });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = this.boxHtml(task);
      const box = grid.querySelector('.ai-preview');
      const view = {   // the window's parts; `made`: a result came in (Accept may be used)
        result: box.querySelector('.ai-result textarea'), progress: box.querySelector('.ai-progress'), details: box.querySelector('.ai-details'),
        accept: box.querySelector('[data-ai="accept"]'), again: box.querySelector('[data-ai="again"]'), stop: box.querySelector('[data-ai="stop"]'),
        instruction: box.querySelector('.ai-instruction textarea'), made: false,
      };
      const { result, accept, again, instruction } = view;
      if (task.original) box.querySelector('.ai-original p').textContent = task.original;
      if (instruction) { instruction.value = task.instruction || ''; instruction.placeholder = ui(task.instructionPlaceholder || 'ai.instructionPlaceholder'); }
      grid.whenClosed = () => { this.stop(); return null; };   // (Cancel, Esc or Done: whatever runs stops)
      again.disabled = !this.canMake(view);
      box.addEventListener('click', event => {
        const what = event.target.closest('[data-ai]');
        if (!what) return;
        if (what.dataset.ai === 'again') this.run(task, view);
        else if (what.dataset.ai === 'stop') this.stop();
        else if (what.dataset.ai === 'accept' && this.canAccept(task, view)) {
          const text = result.value;
          editor.closeDialog();
          runSafely('ai accept', () => task.accept(text));
        }
      });
      result.addEventListener('input', () => { accept.disabled = !this.canAccept(task, view); });
      if (instruction) {
        setTimeout(() => instruction.focus(), 0);
        instruction.addEventListener('input', () => { if (!this.controller) again.disabled = !this.canMake(view); });
        instruction.addEventListener('keydown', event => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && this.canMake(view)) { event.preventDefault(); this.run(task, view); } });
      } else this.run(task, view);
    },
    /** Accept may be used: a result is in, it is not empty and it differs from the original (a result like the original changes nothing). */
    canAccept(task, view) { return view.made && !!view.result.value.trim() && view.result.value !== (task.original || ''); },
    /** Make waits for an instruction, when the task asks for one. */
    canMake(view) { return !view.instruction || !!view.instruction.value.trim(); },
    /** Runs the task once (a run still going stops first): the text comes into the result as it is made. */
    run(task, view) {
      const { result, progress, details, accept, again, stop, instruction } = view;
      this.stop();
      const controller = this.controller = new AbortController();
      view.made = false; accept.disabled = true; again.disabled = true; stop.hidden = false;
      result.value = ''; details.innerHTML = '';
      progress.textContent = ui('ai.working');
      const hooks = {
        signal: controller.signal, instruction: instruction ? instruction.value.trim() : '',
        onText: text => { if (this.controller === controller) result.value = text; },
        onProgress: share => { if (this.controller === controller) progress.textContent = ui('ai.downloadingShare', { percent: Math.round(share * 100) }); },
      };
      const replaced = () => !!this.controller && this.controller !== controller;   // (a newer run took over this window)
      Promise.resolve().then(() => task.make(hooks)).then(answer => {
        if (replaced() || controller.signal.aborted) return;
        const text = typeof answer === 'string' ? answer : (answer && answer.text) || '';
        result.value = text;
        details.innerHTML = (answer && answer.detailsHtml) || '';
        progress.textContent = text.trim() ? ui('ai.done') : ui('ai.empty');
        view.made = true; accept.disabled = !this.canAccept(task, view);
      }).catch(error => {
        if (replaced()) return;
        progress.textContent = controller.signal.aborted ? ui('ai.stopped') : aiFailedText(error);
      }).finally(() => {
        if (replaced()) return;
        this.controller = null;
        again.disabled = !this.canMake(view); stop.hidden = true;
        if (!accept.disabled) accept.focus();
      });
    },
    /** The window's markup for a task: its tip, the original, the instruction, the result and the buttons. */
    boxHtml(task) {
      return '<div class="ai-box ai-preview">' +
        '<p class="editor-note is-tip">' + escapeHtml(task.intro || ui('ai.previewIntro')) + '</p>' +
        (task.original ? '<div class="ai-original"><b>' + escapeHtml(ui('ai.original')) + '</b><p></p></div>' : '') +
        (task.instruction !== undefined ? '<label class="ai-instruction"><span>' + escapeHtml(ui(task.instructionLabel || 'ai.instruction')) + '</span><textarea rows="2"></textarea></label>' : '') +
        '<p class="ai-progress" role="status" aria-live="polite"></p>' +
        '<label class="ai-result"><span>' + escapeHtml(ui('ai.result')) + '</span><textarea rows="' + (task.multiLine ? 9 : 4) + '"' + (task.editable === false ? ' readonly' : '') + '></textarea></label>' +
        '<div class="ai-details"></div>' +
        '<p class="editor-note ai-warn">' + escapeHtml(ui('ai.checkFacts')) + '</p>' +
        '<div class="editor-buttons"><button type="button" class="is-primary" data-ai="accept" disabled>' + escapeHtml(task.acceptLabel || ui('ai.accept')) + '</button>' +
        '<button type="button" data-ai="again">' + escapeHtml(ui(task.instruction !== undefined ? 'ai.make' : 'ai.tryAgain')) + '</button>' +
        '<button type="button" data-ai="stop" hidden>' + escapeHtml(ui('ai.stop')) + '</button></div></div>';
    },
    /** Stops what runs (the model stops making text). */
    stop() {
      if (this.controller) { const controller = this.controller; this.controller = null; controller.abort(); }
    },
  };
