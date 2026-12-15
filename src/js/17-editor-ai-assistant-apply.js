//@ Section 17: aiAssistant continued: the answer shown, the self-check rounds, the proposal and the change list (Show, Undo per change, following Ctrl+Z and Redo by the undo steps), Apply as one undo step; then AI_CHANGE_KINDS, the table of change kinds (apply and undo of each).
//@ inside: const aiAssistant = { ... } (from 17-editor-ai-assistant-point; the object ends here)
//@ uses: onDeviceAI, aiFailedText, aiOptionsFor, aiBaseLanguage, aiWriting, aiRangeAt, aiDeck, outlineSlides, themeLibrary, editor, editorCanvas, editorTools, editorLanguages, editorRoutes, translationMarks, machineTranslation, deckLanguages, slideWordsHtml, motion, playAgain, isTabStop, uiIcon, escapeHtml, ui, showToast, countText, runSafely, LANGUAGE_NAMES, aiParseJson, aiWordCount, aiModelInfoOf, noteLinesOf, AI_LANGUAGE_ENGLISH, editorCommands, MENUS, MENU_OF, COMMAND_WORDS, aiActionsFor, aiAsksNewSlide, aiRequestLanguage, aiIsQuestion, aiWantsIdeas, aiWantsShorter, aiWantsEvery, aiKeepsLength, aiAsksTiming, aiTotalSeconds, aiScaleTimes, aiAnswerLines, aiHelpItems, aiCapLengths, aiPlansTalk, aiProblemsPrompt, aiRedoTargets, aiMergeRewrites, aiRangeAt, CONFIG, deckLanguages, localAI (from 17-editor-ai-requests, 17-editor-ai, 17-editor-ai-writing, 17-editor-ai-deck, 17-editor-outline-pictures, 13-themes, 17-editor-core-editor, 17-editor-core, 18-editor-canvas, 19-tools-animations-2, 03-helpers, 04-texts, 03c-interface, 04b-languages, 20c-commands-menu-table, 16-model-helpers, 17-editor-ai-text, 17-editor-languages, 17-editor-routes, 17-editor-translate-run, 05-sync, 03b-icons, 17-editor-ai-local, 20c-commands-menus, 17-editor-ai-assistant, 01-config)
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
        if (after.length > problems.length) break;   // (the new answer is worse: the one before stays)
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
      editorTools.goToFinding(scene, element);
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
      const total = this.applied.length, undone = this.applied.filter(change => change.undone).length, skipped = this.appliedSkipped || 0;
      if (!total && !skipped) return;
      const made = !total ? '' : undone ? countText(total, 'ai.assistantUndoneOne', 'ai.assistantUndoneSome', { undone }) : countText(total, 'ai.assistantAppliedOne', 'ai.assistantApplied');
      this.panel.querySelector('.ai-progress').textContent = [made, skipped ? countText(skipped, 'ai.applySkippedOne', 'ai.applySkipped') : ''].filter(Boolean).join(' ');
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
      if (scene && !scene.isConnected && picked.some(action => action.type !== 'translateSlide')) { showToast(ui('ai.textGone')); return; }
      const fromApply = this.panel.querySelector('.ai-actions').contains(document.activeElement) || this.panel.querySelector('.ai-apply-bar').contains(document.activeElement), lastStep = editor.history[editor.history.length - 1];
      const run = { ctx, scene, after: scene, points: new Map(), addedNow: new Set(), skipped: 0, changes: [], titleOf: each => editorLanguages.headingOf(each) || each.getAttribute('data-name') };   // (round 244: a slide by its own heading in the list of changes: the slides of a chapter share a title)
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
      this.sayApplied();
      if (translate) runSafely('ai translate', () => aiDeck.openTranslate(translate.language));
    },
  };

  /** Speaker notes made of lines of text, as paragraphs of `aside` (its words before go); notes that start with all the words the aside has keep its parts as they are (a list, a line with its click step, a keys-only line) and get the new lines after them.
      A line is read as the notes pane writes it (noteLinesOf): "2: words" is a line at click 2 (data-note-step), "\2: words" the words "2: words". */
  function aiFillNotes(aside, text) {
    const flat = words => String(words).replace(/\s+/g, ' ').trim(), kept = Array.from(aside.children).filter(part => part.textContent.trim());
    const lines = String(text).split(/\n+/).map(line => noteLinesOf(line.trim())[0]).filter(line => line.text.trim()).map(line => ({ step: line.step, text: line.text.trim() }));
    const add = line => { const paragraph = aside.ownerDocument.createElement('p'); paragraph.textContent = line.text; if (line.step) paragraph.setAttribute('data-note-step', String(line.step)); aside.appendChild(paragraph); };
    const old = flat(kept.map(part => part.textContent).join(' ')), upTo = kept.length ? lines.findIndex((line, at) => flat(lines.slice(0, at + 1).map(each => each.text).join(' ')) === old) : -1;   // (round 242: the old notes as the first lines, however they were split into lines: a list's items, a line break)
    if (upTo >= 0) { lines.slice(upTo + 1).forEach(add); return; }   // (notes added for a selected text: point and ask; the same notes again change nothing)
    aside.textContent = '';
    lines.forEach(add);
  }
  /** Puts back the attribute `name` as it was (null: none). */
  function aiPutAttribute(element, name, value) { if (value === null || value === undefined) element.removeAttribute(name); else element.setAttribute(name, value); }

  /** The kinds of change Apply makes, by the kind a change records: the actions that make it, its phase in Apply (1: one edit together, 2: an edit
      per slide, 3: slides moved, 4: after the redraw), `apply(action, run)` (records the change in run.changes) and `undo(change, scene, label)`
      ('' when done, else the interface text that says why not). Both run with `this` the assistant. */
  const AI_CHANGE_KINDS = {
    time: {
      actions: ['setTime'], phase: 1,
      apply(action, run) {
        const target = action.slide ? this.sceneNamed(action.slide) : run.scene;
        if (!target) return;
        const before = target.getAttribute('data-estimate');
        target.setAttribute('data-estimate', String(action.seconds));
        editor.changedNodes.add(target);   // (a slide other than the current one: Undo and Redo read it again)
        run.record('time', action, target, { before, after: String(action.seconds) });
      },
      undo(change, scene, label) {
        if (scene.getAttribute('data-estimate') !== change.after) return 'ai.cannotUndo';
        this.withLabel(label, () => editor.edit(() => aiPutAttribute(scene, 'data-estimate', change.before), { node: scene }));
        return '';
      },
    },
    click: {
      actions: ['setClick'], phase: 1,
      apply(action, run) {
        const { ctx, scene } = run, element = action.target[0] === 'b' ? ctx.blocks[Number(action.target.slice(1)) - 1] : ctx.elements[Number(action.target.slice(1))];
        if (!element || !element.isConnected) return;
        const item = action.target[0] === 'b' ? element : element.parentElement && element.parentElement.matches('li') && element.parentElement.children.length === 1 && !element.parentElement.textContent.replace(element.textContent, '').trim() ? element.parentElement : element;   // (a point's words in a span: the point gets the click)
        const before = { step: item.getAttribute('data-reveal-step'), effect: item.getAttribute('data-reveal-effect'), reveal: item.classList.contains('reveal'), order: item.style.getPropertyValue('--order') };
        if (action.step) { item.classList.remove('reveal'); item.style.removeProperty('--order'); item.setAttribute('data-reveal-step', String(action.step)); if (action.effect) item.setAttribute('data-reveal-effect', action.effect); else item.removeAttribute('data-reveal-effect'); }   // (never reveal and a click step on one element)
        else { item.removeAttribute('data-reveal-step'); item.removeAttribute('data-reveal-effect'); }
        if (!item.getAttribute('style')) item.removeAttribute('style');
        run.record('click', action, scene, { node: item, before, after: { step: item.getAttribute('data-reveal-step'), effect: item.getAttribute('data-reveal-effect') } });
      },
      undo(change, scene, label) {
        const element = aiElementOf(change, scene);
        if (!element || element.getAttribute('data-reveal-step') !== change.after.step || element.getAttribute('data-reveal-effect') !== change.after.effect) return 'ai.cannotUndo';
        this.withLabel(label, () => editor.edit(() => {
          aiPutAttribute(element, 'data-reveal-step', change.before.step || null); aiPutAttribute(element, 'data-reveal-effect', change.before.effect || null);
          element.classList.toggle('reveal', change.before.reveal);
          if (change.before.order) element.style.setProperty('--order', change.before.order);
        }, { node: scene }));
        return '';
      },
    },
    rewrite: {
      actions: ['rewrite'], phase: 1,
      apply(action, run) {
        const { ctx } = run, scene = action.slide ? this.sceneNamed(action.slide) : run.scene, element = ctx.elements[Number(action.target.slice(1))];   // (round 255: Proofread every slide names its slide)
        if (!scene) return;
        if (scene !== run.scene) editor.changedNodes.add(scene);   // (a slide other than the current one: Undo and Redo read it again)
        if (!element || !element.isConnected || this.wordsOf(element, ctx.code) !== ctx.texts[Number(action.target.slice(1))]) { run.skipped++; return; }   // (edited meanwhile: left as it is, and counted in the message)
        const extra = { node: element };
        if (ctx.code) {   // (the canvas shows a translation: the new words are that translation; the original stays)
          const attribute = 'data-tr-' + ctx.code, holder = element.cloneNode(false), shown = deckLanguages.translationOf(element, ctx.code);
          holder.innerHTML = shown === null ? element.innerHTML : shown;
          aiRewriteIn(holder, action.text);
          Object.assign(extra, { language: ctx.code, before: element.getAttribute(attribute), stateBefore: element.getAttribute(translationMarks.ATTRIBUTE) });
          editorLanguages.store(element, ctx.code, holder.innerHTML, 'machine');
          extra.after = element.getAttribute(attribute);
        } else {
          extra.before = element.innerHTML;
          aiRewriteIn(element, action.text);
          element.removeAttribute('data-sample');
          extra.after = element.innerHTML;
        }
        run.record('rewrite', action, scene, extra);
      },
      undo(change, scene, label) {
        const element = aiElementOf(change, scene);
        if (change.language) {
          if (!element || element.getAttribute('data-tr-' + change.language) !== change.after) return 'ai.cannotUndo';
          this.withLabel(label, () => editor.edit(() => { aiPutAttribute(element, 'data-tr-' + change.language, change.before); aiPutAttribute(element, translationMarks.ATTRIBUTE, change.stateBefore); }, { node: scene }));
          return '';
        }
        if (!element || element.innerHTML !== change.after) return 'ai.cannotUndo';
        this.withLabel(label, () => editor.edit(() => { element.innerHTML = change.before; }, { node: scene }));
        return '';
      },
    },
    notes: {
      actions: ['setNotes'], phase: 1,
      apply(action, run) {
        const { ctx } = run, scene = action.slide ? this.sceneNamed(action.slide) : run.scene;   // (round 253: Notes for every slide names its slide)
        if (!scene) return;
        if (scene !== run.scene) editor.changedNodes.add(scene);   // (a slide other than the current one: Undo and Redo read it again)
        const old = speakerNotesOf(scene), before = old ? old.outerHTML : '';
        const notes = ensureSpeakerNotes(scene);
        if (ctx.code) editorLanguages.store(notes, ctx.code, editorLanguages.notesHtml(action.text.split(/\n+/).map(line => line.trim()).filter(Boolean).join('\n')), 'machine');   // (the canvas shows a translation: the notes in that language)
        else aiFillNotes(notes, action.text);
        run.record('notes', action, scene, { node: notes, before, after: notes.outerHTML });
      },
      undo(change, scene, label) {
        const notes = scene.querySelector(':scope > aside.speaker-notes');
        if ((notes ? notes.outerHTML : '') !== change.after) return 'ai.cannotUndo';
        this.withLabel(label, () => editor.edit(() => {
          if (!change.before) { if (notes) removeSpeakerNotes(scene); return; }
          const box = document.createElement('template');
          box.innerHTML = change.before;
          const old = editor.model.importNode(box.content.firstElementChild, true);
          if (notes) notes.replaceWith(old); else scene.appendChild(old);
        }, { node: scene }));
        return '';
      },
    },
    addPoint: {
      actions: ['addPoint'], phase: 1,
      apply(action, run) {
        const { ctx, scene } = run;
        let element = ctx.elements[Number(action.after.slice(1))];
        if (!element || !element.isConnected) return;
        if (element.matches('h1, h2, h3, h4, h5, h6') && !element.closest('li')) return;   // (a heading is not a point: a second heading would be made)
        let item = element.closest('li') && scene.contains(element.closest('li')) ? element.closest('li') : element;
        const where = /(?<![\p{L}])(?:after|before|below|above|between|na|voor|tussen|onder|boven|après|avant|entre|sous)(?![\p{L}])/iu.test(ctx.request || '');
        const last = item.matches('li') && item.parentElement ? Array.from(item.parentElement.children).filter(child => child.matches('li')).pop() : null;
        if (!where && last && last !== item) { element = aiAtPath(last, aiPathIn(item, element)) || element; item = last; }   // (one more point, no place named: at the end of the list)
        const copy = item.cloneNode(true);
        const words = item === element ? copy : aiAtPath(copy, aiPathIn(item, element));
        if (!words) return;
        words.textContent = action.text;
        [copy].concat(Array.from(copy.querySelectorAll('*'))).forEach(node => Array.from(node.attributes).forEach(attribute => { if (/^data-tr-|^data-sample$|^id$|^data-rid$|^data-editor-note$|^data-editor-name$|^data-review-ids$/.test(attribute.name) || attribute.name === translationMarks.ATTRIBUTE) node.removeAttribute(attribute.name); }));
        if (item.hasAttribute('data-reveal-step')) copy.setAttribute('data-reveal-step', String(Math.min(20, Math.max(0, ...Array.from(scene.querySelectorAll('[data-reveal-step]'), node => Number(node.getAttribute('data-reveal-step')) || 0)) + 1)));   // (the new point comes on the next click)
        (run.points.get(item) || item).after(copy);   // (a second point after the same one goes after the first new one)
        run.points.set(item, copy);
        run.record('addPoint', action, scene, { node: copy, after: copy.outerHTML });
      },
      undo(change, scene, label) {
        const element = aiElementOf(change, scene);
        if (!element || element.outerHTML !== change.after) return 'ai.cannotUndo';
        this.withLabel(label, () => editor.edit(() => element.remove(), { node: scene }));
        return '';
      },
    },
    addSlide: {
      actions: ['addSlide', 'suggestChart'], phase: 1,
      apply(action, run) {
        const made = this.buildSlide(action);
        if (!made) return;
        if (action.notes) {   // (the new slide's own notes: never the current slide's)
          const aside = ensureSpeakerNotes(made.scene);
          Array.from(aside.attributes).forEach(attribute => { if (/^data-(tr-|sample)/.test(attribute.name)) aside.removeAttribute(attribute.name); });
          aiFillNotes(aside, action.notes);
        }
        if (action.at && !run.placed) { run.after = this.sceneNamed(action.at) || run.after; run.placed = true; }   // (round 251: "after slide 3": the first new slide goes there, the next ones after it)
        const first = action.first && !run.placed ? editor.modelScenes()[0] : null;
        run.after = editor.insertSlide(made.scene, first ? null : run.after);
        if (first) { first.before(run.after); run.placed = true; }   // (round 252: "before slide 1": the first new slide becomes slide 1, the next ones after it)
        run.record('addSlide', action, run.after, { made: run.after });
      },
      undo(change, scene, label) {
        const all = editor.modelScenes();
        if (scene && change.after && aiSlideSignature(scene) !== change.after) return 'ai.slideChanged';   // (edited by hand since: never thrown away)
        if (!scene || all.length < 2) return 'ai.cannotUndo';
        const index = all.indexOf(scene);
        this.withLabel(label, () => editor.edit(() => { editor.detachSlide(scene); editorRoutes.dropMissing(); }, { render: false }));
        editor.select(editor.modelScenes()[Math.min(index, editor.modelScenes().length - 1)]);
        return '';
      },
    },
    translate: {
      actions: ['translateSlide'], phase: 2,
      apply(action, run) {
        const target = this.sceneNamed(action.slide);
        if (!target) return;
        const items = [], fresh = action.items.filter(item => { const element = aiAtPath(target, item.path); return element && deckLanguages.readUnit(element) === item.words; });   // (a text edited since the translation began is not given the old words' translation)
        run.skipped += action.items.length - fresh.length;
        if (!fresh.length) return;
        editor.edit(() => {
          if (!editorLanguages.list().some(entry => entry.code === action.language) && action.language !== editorLanguages.originalCode()) { editorLanguages.writeList(editorLanguages.list().concat([{ code: action.language, name: aiDeck.nameOf(action.language) }])); run.addedNow.add(action.language); }   // (the language joins data-languages on #deck)
          fresh.forEach(item => {
            const element = aiAtPath(target, item.path);
            items.push({ path: item.path, before: element.getAttribute('data-tr-' + action.language), stateBefore: element.getAttribute(translationMarks.ATTRIBUTE), after: item.value });
            editorLanguages.store(element, action.language, item.value, 'machine');   // (never the original: only data-tr-<code>)
          });
        }, { node: target, render: false });
        if (items.length) run.record('translate', Object.assign({}, action, { items }), target, { slide: action.slide, path: items[0].path, language: action.language, items, addedLanguage: run.addedNow.has(action.language) });
      },
      undo(change, scene, label) {
        const mine = change.items.filter(item => { const element = aiAtPath(scene, item.path); return element && element.getAttribute('data-tr-' + change.language) === item.after; });
        if (!mine.length) return 'ai.cannotUndo';
        const last = change.addedLanguage && !this.applied.some(other => other !== change && other.kind === 'translate' && other.language === change.language && other.addedLanguage && !other.undone);   // (the last change that brought the language takes it from the list again)
        this.withLabel(label, () => editor.edit(() => {
          mine.forEach(item => {
            const element = aiAtPath(scene, item.path);
            aiPutAttribute(element, 'data-tr-' + change.language, item.before);
            aiPutAttribute(element, translationMarks.ATTRIBUTE, item.stateBefore);
          });
          if (last && !editor.model.querySelector('[data-tr-' + change.language + ']')) editorLanguages.writeList(editorLanguages.list().filter(entry => entry.code !== change.language));
        }, { node: scene }));
        return '';
      },
    },
    reorder: {
      actions: ['reorder'], phase: 3,
      apply(action, run) {
        const all = editor.modelScenes(), moving = all.find(each => each.getAttribute('data-name') === action.slide);
        if (!moving) return;
        const rest = all.filter(each => each !== moving);
        editor.moveSlide(moving, rest[action.position - 1] || null);
        run.record('reorder', action, moving, { from: all.indexOf(moving), to: editor.modelScenes().indexOf(moving) });
      },
      undo(change, scene, label) {
        if (editor.modelScenes().indexOf(scene) !== change.to) return 'ai.cannotUndo';
        const rest = editor.modelScenes().filter(each => each !== scene);
        this.withLabel(label, () => editor.moveSlide(scene, rest[change.from] || null));
        return '';
      },
    },
    split: {
      actions: ['splitSlide'], phase: 4,
      apply(action, run) {
        const scene = run.scene;
        if (!scene || !scene.isConnected) return;
        const list = editorTools.biggestListOf(scene), [target] = list ? editorTools.canvasTwinsOf(scene, [list]) : [];
        if (!target) return;
        editorCanvas.selectElement(target);
        editorTools.splitSlide();
        run.record('split', { type: 'splitSlide' }, scene, { undo: false });   // (no Undo of its own: Ctrl+Z takes it back with the rest)
      },
    },
  };
