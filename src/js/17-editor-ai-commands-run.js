//@ Section 17: aiCommands, running the AI assistant's plain commands (round 255; the requests are read by aiPlainCommand in 17-editor-ai-commands): each change is one undo step, said in the panel with Undo and Redo.
//@ uses: toastGate, aiNewSlidePlace, aiAssistant, editor, editorLanguages, editorTalkView, escapeHtml, ui, showToast (from 17-editor-ai-assistant-panel, 17-editor-core-editor, 17-editor-languages, 17-editor-routes-view, 04-texts)
//@ where: editor-only
  /* ---- Running a plain command ---- */
  const aiCommands = {
    last: null,   // { step, text }: the newest change a plain command made (what "undo" takes back)
    steps: [],   // round 291: every change the plain commands made, oldest first: a second "undo" takes back the one before
    /** Runs the plain command of `route` (route.command) in the editor: one undo step, said in the panel's status line with an Undo button; nothing is asked of the model. */
    run(route, run) {
      toastGate.quiet = true; toastGate.last = '';   // (E7, round 257: the panel's status line and Undo say it; no second message over the slide)
      let work = null;
      try { work = this.runCommand(route, run); } finally { if (!work || !work.then) toastGate.quiet = false; }
      if (work && work.then) work.then(() => { toastGate.quiet = false; }, () => { toastGate.quiet = false; });   // (round 262: a theme change waits for its fade)
      return work;
    },
    /** The work of run. */
    runCommand(route, run) {
      const scenes = editor.modelScenes(), opened = scenes[route.command.slide - 1] || editor.selected;
      const command = route.command.shows && opened && opened.hasAttribute('data-skip') ? Object.assign({}, route.command, { kind: 'show' }) : route.command;   // (round 260: "Show this slide" on a hidden slide shows it again)
      if (command.all) command.slides = scenes.map((each, at) => (each.hasAttribute('data-skip') ? at + 1 : 0)).filter(Boolean);   // ("Show all hidden slides": the hidden ones now)
      if (command.all && !command.slides.length) { run.say(ui('ai.cmdNoneHidden')); return; }
      const scene = command.all ? scenes[command.slides[0] - 1] : opened;
      const before = { length: editor.history.length, last: editor.history[editor.history.length - 1] };   // (done offers Undo only when this command added a step)
      const number = scenes.indexOf(scene) + 1, title = () => editorLanguages.headingOf(scene) || editorLanguages.titleOf(scene) || scene.getAttribute('data-name');
      if (command.kind === 'newLayout') return this.newSlide(command, route, run);
      if (command.kind === 'undo') return this.undoLast(run);
      if (command.kind === 'redo') return this.redoLast(run);
      if (command.same && command.kind !== 'goto') { run.say(ui('ai.cmdSameTitle', { title: command.sameName, slides: aiSlideNumbers(command.same) })); return; }   // (never the first of two by guess)
      if (!scene) return;
      if (['rename', 'theme', 'note', 'time', 'textSize'].includes(command.kind)) return aiEditRun.run(command, scene, number, run, before, this);   // (round 262)
      if (command.kind === 'goto') { editor.select(scene); run.say(ui('ai.slideOpened', { number, title: title() })); return; }
      if (command.kind === 'delete') {
        if (scenes.length < 2) { run.say(ui('editor.lastSlideStays')); return; }
        const name = title();
        editor.slidePicks = null; editor.select(scene); editor.deleteSlide();
        this.done(run, ui('ai.cmdDeleted', { number, title: name }), before);
        return;
      }
      if (command.kind === 'hide' || command.kind === 'show') {
        const hide = command.kind === 'hide', targets = (command.slides || [command.slide]).map(number => scenes[number - 1]).filter(Boolean), several = targets.length > 1, changing = targets.filter(each => each.hasAttribute('data-skip') !== hide);
        const words = aiSlideNumbers(command.slides || [number]);
        if (!changing.length) { editor.select(targets[0] || scene); run.say(several ? ui(hide ? 'ai.cmdHiddenAlreadyMany' : 'ai.cmdShownAlreadyMany', { slides: words }) : ui(hide ? 'ai.cmdHiddenAlready' : 'ai.cmdShownAlready', { number, title: title() })); return; }
        if (hide && !aiShownAfterHide(scenes, changing)) { editor.select(targets[0] || scene); run.say(ui('ai.cmdHideLastShown')); return; }   // (round 295: the talk keeps a slide to present)
        const label = editor.nextLabel;
        editor.nextLabel = ui(hide ? 'editor.slideSkip' : 'ai.historyShowSlide');
        try { editor.edit(() => changing.forEach(each => { each.toggleAttribute('data-skip', hide); editor.changedNodes.add(each); }), { node: changing[0] }); } finally { editor.nextLabel = label; }   // (round 258: every slide of "slides 3 to 5" in one undo step)
        editor.select(targets[0] || scene); editor.renderAll();
        this.done(run, several ? ui(hide ? 'ai.cmdHiddenMany' : 'ai.cmdShownMany', { slides: words }) : ui(hide ? 'ai.cmdHidden' : 'ai.cmdShown', { number, title: title() }), before);
        return;
      }
      if (command.kind === 'duplicate') {
        const sources = (command.slides || [command.slide]).map(each => scenes[each - 1]).filter(Boolean), times = command.times || 1;
        if (sources.length * times > 30) { run.say(ui('ai.cmdTooManyCopies', { count: sources.length * times })); return; }   // (round 258: at most 30 copies in one step)
        editor.slidePicks = null; editor.select(sources[0] || scene);
        if (sources.length < 2 && times < 2) { editor.duplicateSlide(false); this.done(run, ui('ai.cmdDuplicated', { number, copy: editor.modelScenes().indexOf(editor.selected) + 1 }), before); return; }
        let first = null, count = 0;
        const open = editor.selected, asTyped = open.cloneNode(true);   // (the copies keep the example points the original loses on leaving, as Duplicate does)
        editor.clearSamplesFirst();   // (their own step first: Undo takes the copies)
        const label = editor.nextLabel;
        editor.nextLabel = ui('editor.historyDuplicateSlides', { count: sources.length * times });
        try {
          editor.edit(() => {
            const pairs = [];
            let after = sources[sources.length - 1];
            sources.forEach(source => { for (let again = 0; again < times; again++) { after = editor.insertSlide(source === open ? asTyped : source, after); editor.dropOwnMarks(after); pairs.push([source, after]); first = first || after; count++; editor.changedNodes.add(after); } });
            editorTalkView.joinCopies(pairs);   // (round 314: each copy joins every talk version of its original, right after it, and the version you work in: the same undo step)
          }, { render: false });   // (round 258: several slides, or a slide twice: copies after the last one, one undo step)
        } finally { editor.nextLabel = label; }
        editor.stepAt(first); editor.select(first);
        this.done(run, ui('ai.cmdDuplicatedMany', { count, slides: aiSlideNumbers(command.slides || [number]), copy: editor.modelScenes().indexOf(first) + 1 }), before);
        return;
      }
      if (command.kind === 'swap') { this.swap(scene, scenes[command.second - 1], run, before); return; }
      if (command.kind === 'move') {
        const target = aiMoveTarget(number, command.where, scenes.length, scenes.reduce((last, each, at) => (each.hasAttribute('data-backup') ? last : at + 1), 0) || scenes.length);
        if (!target) { editor.select(scene); run.say(ui(command.where ? 'ai.cmdNoMove' : 'ai.cmdMoveWhere', { number })); return; }
        editor.moveSlide(scene, target.before ? scenes[target.before - 1] : null);
        editor.select(scene);
        this.done(run, ui('ai.cmdMoved', { number, position: editor.modelScenes().indexOf(scene) + 1, title: title() }), before);
      }
    },
    /** Undo (round 258): takes back the newest change a plain command made when nothing came after it (else says so, and changes nothing), or presses the newest Undo the panel still lists when no plain command is left to undo; success is said only when the step really went.
        Round 291: the changes are a stack (`steps`): "undo" again takes back the change before, as long as it is the editor's newest step. */
    undoLast(run) {
      const stack = (this.steps || []).filter(entry => editor.history.includes(entry.step));
      if (this.last && editor.history.includes(this.last.step) && !stack.some(entry => entry.step === this.last.step)) stack.push(this.last);
      this.steps = stack; this.last = stack[stack.length - 1] || null;   // (already taken back, by Ctrl+Z or the line's Undo: gone from the stack)
      const last = this.last;
      if (last) {
        if (editor.history[editor.history.length - 1] !== last.step) { run.say(ui('ai.cmdUndoLater')); return; }   // (never take back an older change silently)
        stack.pop(); this.last = stack[stack.length - 1] || null; editor.undo();
        run.say(editor.history.includes(last.step) ? ui('ai.cmdUndoLater') : ui('ai.cmdUndone', { text: last.text }));
        return;
      }
      const buttons = this.panelUndoButtons(), button = buttons[buttons.length - 1];
      if (button) { button.click(); run.say(button.isConnected ? ui('ai.cmdUndoLater') : ui('ai.cmdUndoneLast')); return; }   // (a button that stays was refused)
      run.say(ui('ai.cmdNothingToUndo'));
    },
    /** Redo (round 291): the step Undo took back last is done again (Edit › Redo), said in the panel; a plain command's step comes back on the stack, so "undo" takes it back again. */
    redoLast(run) {
      if (!editor.future.length) { run.say(ui('ai.cmdNothingToRedo')); return; }
      editor.redo();
      const step = editor.history[editor.history.length - 1];
      const said = toastGate.last || ui('ai.cmdRedone'), prefix = ui('editor.redid', { what: '' });
      run.say(said);
      if (step) this.keepStep({ step, text: said.startsWith(prefix) ? said.slice(prefix.length) : said });   // (G9: "undo" then says "Undone: Hid slide 3", never "Undone: Done again: …"; round 293: the same pruning and limit as every command)
      this.clearAsk();   // (round 293: done, as a command that changed slides: a second Enter must not run it again)
    },
    /** Round 293: one change of a command kept for "undo": the steps the editor no longer has go, at most 50 stay; it is the newest. */
    keepStep(entry) {
      this.last = entry;
      this.steps = (this.steps || []).filter(each => editor.history.includes(each.step)).concat(entry).slice(-50);
    },
    /** Empties the ask field (and its live line) once a command is done. */
    clearAsk() {
      const ask = aiAssistant.panel && aiAssistant.panel.querySelector('textarea');
      if (ask && ask.value) { ask.value = ''; ask.dispatchEvent(new Event('input', { bubbles: true })); }
    },
    /** The Undo buttons of the panel that still work, oldest first. */
    panelUndoButtons() { return aiAssistant.panel ? Array.from(aiAssistant.panel.querySelectorAll('[data-ai-command-undo], [data-ai-undo]')).filter(button => !button.disabled && !button.hidden) : []; },
    /** Swaps two slides in one undo step: the later one goes in front of the earlier, the earlier in front of the slide that came after the later. */
    swap(one, other, run, before) {
      if (!one || !other || one === other) { run.say(ui('ai.cmdNothing')); return; }
      const scenes = editor.modelScenes(), early = scenes.indexOf(one) < scenes.indexOf(other) ? one : other, late = early === one ? other : one, next = scenes[scenes.indexOf(late) + 1] || null;
      const put = (scene, target) => {   // (as Move does: the slide goes before the blank lines that lead to the anchor)
        const banner = editor.detachSlide(scene);
        let anchor = target ? (slideBannerOf(target) || target) : editor.endOfSlidesMarker();
        while (anchor && anchor.previousSibling && anchor.previousSibling.nodeType === Node.TEXT_NODE && !anchor.previousSibling.textContent.trim()) anchor = anchor.previousSibling;
        placeSlide(editor.modelStage(), scene, anchor, banner);
      };
      const label = editor.nextLabel, numbers = [scenes.indexOf(one) + 1, scenes.indexOf(other) + 1];
      editor.nextLabel = ui('ai.historySwapSlides');
      try { editor.edit(() => { const handOver = editor.chapterMarks([early, late]); put(late, early); put(early, next); handOver(); editor.changedNodes.add(early); editor.changedNodes.add(late); }, { node: early }); } finally { editor.nextLabel = label; }
      editor.select(one);
      this.done(run, ui('ai.cmdSwapped', { number: numbers[0], second: numbers[1] }), before);
    },
    /** A new slide of a layout: + New slide opens with the layout searched for, at the place the request names (the end, after slide N, or after the open slide). */
    newSlide(command, route, run) {
      const scenes = editor.modelScenes(), place = route.place || aiNewSlidePlace(run.request) || null;
      const talk = scenes.filter(scene => !scene.hasAttribute('data-backup')), after = !place || place.here ? editor.selected : place.end ? talk[talk.length - 1] || scenes[scenes.length - 1] : scenes[place.after - 1] || editor.selected;
      editor.openTemplateDialog(false);
      editor.addGap = { after, newChapter: false };   // (after the window opened: opening it ends an older gap)
      const input = editor.element && editor.element.querySelector('.editor-dialog .layout-find');
      if (input && command.layout) { input.value = command.layout; input.dispatchEvent(new Event('input', { bubbles: true })); input.focus({ preventScroll: true }); }
      run.say(command.layout ? ui('ai.newLayoutSearched', { layout: command.layout, number: scenes.indexOf(after) + 1 }) : ui('ai.newSlideOpened', { number: scenes.indexOf(after) + 1 }));   // (round 291: "Add a slide" with no model: + New slide, a layout to pick)
    },
    /** Says what a command did in the status line, with an Undo button that takes back exactly that step (and says so); `before` ({ length, last }: the history before the command): no Undo when the command added no step. */
    done(run, text, before) {
      if (aiAssistant.askId !== run.mine) return;   // (a newer question owns the log, the status line and the ask field)
      const step = editor.history[editor.history.length - 1], log = aiAssistant.panel && aiAssistant.panel.querySelector('.ai-log');
      const changed = !!step && !(before && editor.history.length <= before.length && step === before.last);
      run.say(changed ? text : toastGate.last ? ui('ai.cmdNothingWhy', { reason: toastGate.last }) : ui('ai.cmdNothing'));   // (a refusal toast was held back: nothing changed, and it says why)
      if (!log || !changed) return;
      const status = aiAssistant.panel.querySelector('.ai-progress'); if (status) status.classList.add('is-echoed');   // (round 267: the conversation line says it with Undo: the status line is then only for screen readers)
      this.keepStep({ step, text });   // (round 258: "undo" in the ask box takes back this step: the panel's own lines are cleared at every question; round 291: and the one before, at a second "undo")
      this.clearAsk();   // (E1, round 257: a command that changed slides is done: a second Enter must not run it again on another slide)
      const line = document.createElement('li');
      line.className = 'ai-command-done';
      line.innerHTML = '<span></span> <button type="button" data-ai-command-undo>' + escapeHtml(ui('toast.undoAction')) + '</button>';
      line.querySelector('span').textContent = text;
      line.querySelector('button').addEventListener('click', event => {
        if (editor.history[editor.history.length - 1] !== step) { showToast(ui('ai.cmdUndoLater')); return; }
        editor.undo();
        this.steps = (this.steps || []).filter(entry => entry.step !== step);
        if (this.last && this.last.step === step) this.last = this.steps[this.steps.length - 1] || null;
        event.currentTarget.remove();
        line.querySelector('span').textContent = ui('ai.cmdUndone', { text });
        aiAssistant.panel.querySelector('textarea').focus({ preventScroll: true });   // (the button went: the keyboard goes to the ask field)
      });
      log.appendChild(line);
    },
  };
