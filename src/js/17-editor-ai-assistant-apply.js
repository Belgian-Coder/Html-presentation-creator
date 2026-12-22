//@ Section 17: aiAssistant continued: the answer shown, the self-check rounds, the proposal and the change list (Show, Undo per change, following Ctrl+Z and Redo by the undo steps), Apply as one undo step (the object ends here; AI_CHANGE_KINDS is in 17-editor-ai-assistant-changes).
//@ inside: const aiAssistant = { ... } (from 17-editor-ai-assistant-point; the object ends here)
//@ uses: aiDeck, editor, editorCanvas, editorTools, editorLanguages, slideWordsHtml, escapeHtml, ui, showToast, countText, runSafely, LANGUAGE_NAMES, editorCommands, aiAnswerLines, aiProblemsPrompt, aiRedoTargets, aiMergeRewrites, CONFIG (from 17-editor-ai-requests, 17-editor-ai, 17-editor-ai-writing, 17-editor-ai-deck, 17-editor-outline-pictures, 13-themes, 17-editor-core-editor, 17-editor-core, 18-editor-canvas, 19-tools-animations-2, 03-helpers, 04-texts, 03c-interface, 04b-languages, 20c-commands-menu-table, 16-model-helpers, 17-editor-ai-text, 17-editor-languages, 17-editor-routes, 17-editor-translate-run, 05-sync, 03b-icons, 17-editor-ai-local, 20c-commands-menus, 17-editor-ai-assistant, 01-config)
//@ where: editor-only
    /** The model's answer to a question (or its ideas) in the panel, a paragraph a line; its words in the request's language; a Show me button for each menu item it names (`paths`: helpIndex items). */
    showAnswer(text, language, paths) {
      const box = document.createElement('li');
      box.className = 'ai-answer';
      if (language) box.lang = language;
      aiAnswerLines(text).slice(0, 30).forEach(line => { const paragraph = document.createElement('p'); paragraph.textContent = line; box.appendChild(paragraph); });
      (paths || []).filter(item => !editorCommands.isLeftOut(item.id)).slice(0, 3).forEach(item => {   // (round 250: Show me: each real menu path of the answer opens its menu at the item; round 251: none for a command this screen leaves out, such as the timeline on a phone)
        const button = document.createElement('button');
        button.type = 'button'; button.className = 'ai-show-me'; button.lang = 'en'; button.dataset.aiShowMe = item.id;
        button.textContent = ui('ai.showMe', { path: item.path });
        button.addEventListener('click', () => this.showMe(item.id));
        box.appendChild(button);
      });
      this.panel.querySelector('.ai-log').appendChild(box);
    },
    /** Hands the answer's problems back to the model, at most twice, until a check finds none; gives the final answer, the problems that were fixed and `failing` (each action that still fails the check -> the problem). */
    async checkAndFix(answer, askModel, run) {
      const { ctx, language, signal, say, note } = run, fixed = [];
      let left = [];   // (the problems of the answer kept: its rows that still fail start unticked)
      for (let round = 1; round <= 2 && answer.ok.length; round++) {
        say(ui('ai.assistantChecking'));
        const problems = round === 1 || !left.length ? await this.selfCheck(answer.ok, ctx, language, signal) : left;   // (the answer kept was checked at the end of the round before)
        left = problems;
        if (!problems.length) break;
        note(countText(problems.length, 'ai.assistantRoundOne', 'ai.assistantRound', { round }));
        say(ui('ai.assistantFixing'));
        const redo = run.provider === 'local' ? aiRedoTargets(problems) : [];   // (only some rewritten texts are wrong: the local model writes those again, not the whole answer)
        const again = await askModel(aiProblemsPrompt(problems, redo), redo);
        if (redo.length && again.ok.length) { again.ok = aiMergeRewrites(answer.ok, again.ok); again.message = answer.message; again.rejected = (answer.rejected || []).concat(again.rejected || []); }   // (the reply about a few texts is not the reply to the request; what the first answer had refused stays listed)
        again.ok = this.fitLayouts(again.ok, ctx);   // (a fix round's new slide gets a layout that fits its texts too)
        if (!again.ok.length || JSON.stringify(again.ok) === JSON.stringify(answer.ok)) break;   // (the same actions again: one more round would give them a third time)
        if (!again.answer) again.answer = answer.answer;
        if (!again.message) again.message = answer.message;
        const after = await this.selfCheck(again.ok, ctx, language, signal), kind = text => text.replace(/\d+/g, '#');   // (the same problem with other numbers is not fixed)
        if (signal.aborted || after.length > problems.length) break;   // (the new answer is worse, or Stop cut its check short: the one before stays)
        problems.filter(problem => !after.some(other => kind(other.text) === kind(problem.text))).forEach(problem => fixed.push(problem.text));
        answer = again; left = after;
        if (!left.length) break;
      }
      const failing = new Map();
      left.forEach(problem => { if (problem.subject && !problem.language && answer.ok.includes(problem.subject) && !failing.has(problem.subject)) failing.set(problem.subject, problem.text); });
      return { answer, fixed, failing };
    },

    /* ---- The proposal and the change list ---- */
    /** One action as its interface text: [key, values, the {names} that are slide words]. */
    describeParts(action) {
      const short = value => { const text = String(value || ''); return text.length > 90 ? text.slice(0, 88) + '…' : text; };
      if (action.type === 'translateSlide' && action.what) return ['ai.actTranslateText', { what: action.what, slide: short(action.title), language: action.name }, ['slide']];   // (round 244: the selected text by its name)
      if (action.type === 'translateSlide') return [action.items.length === 1 ? 'ai.actTranslateSlideOne' : 'ai.actTranslateSlide', { count: action.items.length, slide: short(action.title), language: action.name }, ['slide']];
      if (action.type === 'addSlide') return ['ai.actAddSlide', { layout: action.layout, title: short(action.title || action.texts[0]) }, ['title']];
      if (action.type === 'rewrite') return ['ai.actRewrite', { text: short(action.text) }, ['text']];
      if (action.type === 'setNotes') return ['ai.actNotes', { text: short(action.text) }, ['text']];
      if (action.type === 'addPoint') return ['ai.actPoint', { text: short(action.text) }, ['text']];
      if (action.type === 'setTime') { const named = action.slide ? this.sceneNamed(action.slide) : null; return [action.slide ? 'ai.actTimeOf' : 'ai.actTime', { seconds: action.seconds, number: named ? editor.modelScenes().indexOf(named) + 1 : '?', slide: named ? short(editorLanguages.headingOf(named) || action.slide) : action.slide }, ['slide']]; }   // (a slide by its number and its own heading: the slides of a chapter share a title)
      if (action.type === 'setClick') { const ctx = this.result && this.result.ctx, words = short(!ctx ? action.target : action.target[0] === 'b' ? (ctx.blocks[Number(action.target.slice(1)) - 1] || { textContent: '' }).textContent.replace(/\s+/g, ' ').trim() : ctx.texts[Number(action.target.slice(1))]); return action.step ? ['ai.actClick', { step: action.step, effect: action.effect || '—', text: words }, ['text']] : ['ai.actClickNone', { text: words }, ['text']]; }
      if (action.type === 'reorder') return ['ai.actReorder', { slide: action.slide, position: action.position }, []];
      if (action.type === 'splitSlide') return ['ai.actSplit', {}, []];
      if (action.type === 'suggestChart') return ['ai.actChart', { title: short(action.title), count: action.data.length }, ['title']];
      return ['ai.actTranslate', { language: LANGUAGE_NAMES[action.language] || action.language }, []];
    },
    /** One action in words. */
    describe(action) { const [key, values] = this.describeParts(action); return ui(key, values); },
    /** One action as HTML: its slide words say their own language. */
    describeHtml(action) { const [key, values, words] = this.describeParts(action); return aiFillHtml(key, values, words); },
    /** The changes made, a heading per slide, each with Show (selects it on the slide) and Undo (this change only). */
    drawChanges() {
      const box = this.panel.querySelector('.ai-changes'), was = document.activeElement, inside = box.contains(was);
      const mark = inside && was.dataset ? (was.dataset.aiShow !== undefined ? '[data-ai-show="' + was.dataset.aiShow + '"]' : was.dataset.aiUndo !== undefined ? '[data-ai-undo="' + was.dataset.aiUndo + '"]' : '') : '';
      if (!this.applied.length) { box.innerHTML = ''; return; }
      const groups = aiGroupBySlide(this.applied.map((change, at) => Object.assign({ at }, change)));
      box.innerHTML = '<h3 class="ai-heading" tabindex="-1">' + escapeHtml(ui('ai.changesMade')) + '</h3>' + groups.map(group => '<section class="ai-change-slide" aria-label="' + escapeHtml(group.title) + '"><h4>' + slideWordsHtml(group.title) + '</h4><ul class="ai-change-list">' +
        group.items.map(change => '<li class="' + (change.undone ? 'is-undone' : '') + '"><span class="ai-change-text">' + (change.html || escapeHtml(change.text)) + '</span><span class="ai-change-buttons">' +
          '<button type="button" data-ai-show="' + change.at + '" aria-label="' + escapeHtml(ui('ai.showChange', { what: change.text })) + '">' + escapeHtml(ui('ai.show')) + '</button>' +
          (change.undone ? '<span class="ai-undone">' + escapeHtml(ui('ai.undone')) + '</span>' : change.undo === false ? '' : '<button type="button" data-ai-undo="' + change.at + '" aria-label="' + escapeHtml(ui('ai.undoChange', { what: change.text })) + '">' + escapeHtml(ui('ai.undo')) + '</button>') + '</span></li>').join('') + '</ul></section>').join('') +
        '<p class="editor-note">' + escapeHtml(ui(this.applied.some(change => change.undone) ? 'ai.undoStepNote' : 'ai.undoAllNote')) + '</p>';
      if (inside) {   // (the button that had the keyboard is gone: the next one, else the heading, takes it)
        const again = (mark && box.querySelector(mark)) || box.querySelector('[data-ai-undo]') || box.querySelector('.ai-heading');
        if (again) again.focus({ preventScroll: true });
      }
    },
    /** True while an undo step is done (aiStepLive); once it has left both lists its answer is kept, it cannot change any more. */
    stepLive(step) {
      if (!step) return false;
      if (this.finalOf.has(step)) return this.finalOf.get(step);
      const live = aiStepLive(step, editor.history, editor.future, CONFIG.editor.undoSteps);
      if (!aiStepIn(editor.history, step) && !aiStepIn(editor.future, step)) this.finalOf.set(step, live);
      return live;
    },
    /** The list follows Ctrl+Z and Redo: a change shows as undone while the undo history says so. */
    followHistory() {
      if (!this.applied.length || this.result) return;
      const states = aiChangeStates(this.applied, this.stepLive(this.appliedStep), step => this.stepLive(step));
      if (states.every((value, at) => value === !!this.applied[at].undone)) return;
      states.forEach((value, at) => { this.applied[at].undone = value; });
      this.drawChanges();
      this.sayApplied();
    },
    /** Show: the slide opens and the changed text is selected on it. */
    show(change) {
      const scene = this.sceneNamed(change.slide);
      if (!scene) { showToast(ui('ai.textGone')); return; }
      const element = change.path ? aiElementOf(change, scene) : null;
      editorTools.goToFinding(scene, element && scene.contains(element) ? element : null);   // (the deck title is not on the slide)
      if (editorCanvas.selected) runSafely('ai show', () => editorCanvas.scrollToSelection());
    },
    /** Runs `work` with `label` as the name of the undo step it makes. */
    withLabel(label, work) {
      editor.nextLabel = label;
      try { return work(); } finally { editor.nextLabel = null; }
    },
    /** Undo for one change only (its own undo step); says so when the words were changed since. */
    undoChange(change) {
      if (change.undone || change.undo === false) return;
      const kind = AI_CHANGE_KINDS[change.kind], scene = this.sceneNamed(change.slide);
      editorCanvas.finishTyping();
      const refusal = kind && kind.undo && (scene || change.kind === 'addSlide') ? kind.undo.call(this, change, scene, ui('ai.history', { tool: ui('ai.undoChangeLabel') })) : 'ai.cannotUndo';
      if (refusal) { showToast(ui(refusal)); return; }
      change.undone = true;
      change.undoStep = editor.history[editor.history.length - 1];
      this.drawChanges();
      this.sayApplied();
      showToast(ui('ai.changeUndone'));
    },
    /** The status line after Apply: how many changes were made and, once some are undone (Undo on a row, Ctrl+Z), how many of them (round 249). */
    sayApplied() {
      const total = this.applied.length, undone = this.applied.filter(change => change.undone).length, skipped = this.appliedSkipped || 0, locked = this.appliedLocked || 0;
      if (!total && !skipped && !locked) return;
      const made = !total ? '' : undone ? countText(total, 'ai.assistantUndoneOne', 'ai.assistantUndoneSome', { undone }) : countText(total, 'ai.assistantAppliedOne', 'ai.assistantApplied');
      this.panel.querySelector('.ai-progress').textContent = [made, skipped ? countText(skipped, 'ai.applySkippedOne', 'ai.applySkipped') : '', locked ? countText(locked, 'ai.applyLockedOne', 'ai.applyLocked') : ''].filter(Boolean).join(' ');
    },
    /** The slide's text was changed while the answer waited: the rows say so (not spoken again), their ticks and Apply go off, Try again stays. */
    markStale() {
      this.panel.querySelectorAll('.ai-row').forEach(row => {
        row.classList.add('is-stale');
        row.querySelectorAll('input[type="checkbox"]').forEach(input => { input.checked = false; input.disabled = true; });
        if (!row.querySelector('.ai-row-stale')) { const note = document.createElement('p'); note.className = 'ai-row-note ai-row-stale'; note.textContent = ui('ai.staleRow'); row.appendChild(note); }
      });
      this.panel.querySelectorAll('.ai-apply-bar button').forEach(button => { if (!button.matches('[data-ai="retry-named"]')) button.disabled = true; });
    },
    /** Does the ticked changes as ONE undo step; the panel then lists what was done, each with Show and Undo. */
    apply() {
      const result = this.result;
      if (!result || this.routeChanged()) return;   // (round 255: a chip changed: Ask again first)
      const kept = new Set(Array.from(this.panel.querySelectorAll('[data-ai-keep]')).filter(input => input.checked).map(input => input.dataset.aiKeep));   // (round 243: Keep mine: that text keeps the translation it has)
      const keepMine = action => { const at = result.actions.indexOf(action); return action.type !== 'translateSlide' || !kept.size ? action : Object.assign({}, action, { items: action.items.filter((item, index) => !kept.has(at + ':' + index)) }); };
      const picked = [].concat(...Array.from(this.panel.querySelectorAll('[data-ai-pick]')).filter(input => input.checked).map(input => input.dataset.aiPick.split(' ').map(at => result.actions[Number(at)]))).filter(Boolean).map(keepMine).filter(action => action.type !== 'translateSlide' || action.items.length);   // (a keys-and-touch pair: one tick box, two actions)
      if (!picked.length) { this.panel.querySelector('.ai-progress').textContent = ui(kept.size && this.panel.querySelector('[data-ai-pick]:checked') ? 'ai.allKept' : 'ai.noneTicked'); return; }   // (rows not asked for start unticked: Apply says why nothing happened)
      const ctx = result.ctx, scene = ctx.scene;
      if (scene && !scene.isConnected && picked.some(action => action.type !== 'translateSlide')) { this.markStale(); showToast(ui('ai.textGone')); return; }
      const fromApply = this.panel.querySelector('.ai-actions').contains(document.activeElement) || this.panel.querySelector('.ai-apply-bar').contains(document.activeElement), lastStep = editor.history[editor.history.length - 1];
      const run = { ctx, scene, after: scene, points: new Map(), addedNow: new Set(), skipped: 0, locked: 0, changes: [], titleOf: each => editorLanguages.headingOf(each) || each.getAttribute('data-name') };   // (round 244: a slide by its own heading in the list of changes: the slides of a chapter share a title)
      run.record = (kind, action, target, extra) => run.changes.push(Object.assign({ kind, slide: target.getAttribute('data-name'), title: run.titleOf(target), text: this.describe(action), html: this.describeHtml(action), path: null }, extra));
      const kindOf = action => Object.keys(AI_CHANGE_KINDS).find(name => AI_CHANGE_KINDS[name].actions.includes(action.type));
      const inPhase = phase => picked.filter(action => kindOf(action) && AI_CHANGE_KINDS[kindOf(action)].phase === phase);
      const each = actions => actions.forEach(action => runSafely('ai action', () => AI_CHANGE_KINDS[kindOf(action)].apply.call(this, action, run)));
      editor.asOneStep(ui('ai.history', { tool: ui('ai.assistantTitle') }), () => {
        const edits = inPhase(1).sort((x, y) => (x.type === 'addPoint') - (y.type === 'addPoint'));   // (new points last: the others' places stay as the model saw them)
        if (edits.length) editor.edit(() => each(edits), { node: scene || undefined, render: false });
        aiSettlePaths(run.changes, scene);   // (after every insert: a point added in the middle of a list moves the places of the others)
        each(inPhase(2));   // (translations: an edit per slide)
        each(inPhase(3));   // (slides moved)
        editor.renderAll();
        each(inPhase(4));   // (a split: drawn first, it needs the list selected on the canvas; still the same undo step)
      });
      const changes = run.changes, translate = picked.find(action => action.type === 'translate') || null;
      if (!this.isOpen()) showToast(countText(changes.length, 'ai.assistantAppliedOne', 'ai.assistantApplied'));   // (the open panel says it in its own status line)
      this.applied = changes;
      const made = editor.history[editor.history.length - 1];
      this.appliedStep = made && made !== lastStep ? made : null;
      changes.forEach(change => { if (change.kind === 'addSlide' && change.made) { change.after = aiSlideSignature(change.made); delete change.made; } });   // (the slide as Apply left it: Undo removes it only while it is still so)
      this.result = null; this.rows = [];
      this.outlineRow(null);
      this.panel.querySelector('.ai-actions').innerHTML = '';
      this.drawApply(false);
      this.drawChanges();
      if (fromApply) { const heading = this.panel.querySelector('.ai-changes .ai-heading'); (heading || this.panel.querySelector('textarea')).focus({ preventScroll: true }); }   // (Apply went away: the keyboard goes to the list of changes)
      this.appliedSkipped = run.skipped;
      this.appliedLocked = run.locked;
      this.sayApplied();
      if (translate) runSafely('ai translate', () => aiDeck.openTranslate({ target: translate.language }));
    },
  };

