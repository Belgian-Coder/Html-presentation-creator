//@ aiAssistant continued: the self-check of a plan and asking in named steps (selfCheck, ask, routeTo, beginAsk, endAsk).
//@ inside: const aiAssistant = { ... } (from 17-editor-ai-assistant-ask)
//@ uses: fitTalk, onDeviceAI, aiFailedText, aiOptionsFor, aiBaseLanguage, aiLanguageCheckable, aiWriting, aiRangeAt, aiDeck, outlineSlides, themeLibrary, editor, editorCanvas, editorTools, editorLanguages, editorRoutes, translationMarks, machineTranslation, deckLanguages, slideWordsHtml, motion, playAgain, isTabStop, uiIcon, escapeHtml, ui, showToast, countText, runSafely, LANGUAGE_NAMES, aiParseJson, aiWordCount, aiModelInfoOf, AI_LANGUAGE_ENGLISH, editorCommands, MENUS, MENU_OF, COMMAND_WORDS, aiActionsFor, aiAsksNewSlide, aiRequestLanguage, aiIsQuestion, aiWantsIdeas, aiWantsShorter, aiWantsEvery, aiKeepsLength, aiAsksTiming, aiTotalSeconds, aiScaleTimes, aiAnswerLines, aiHelpItems, aiCapLengths, aiPlansTalk, aiDropTitleClicks, aiRewriteTuple, aiTextLanguage, aiAnswerLanguage, aiRedoTargets, aiMergeRewrites, aiCutAnswer, aiRangeAt, CONFIG, deckLanguages, localAI (from 17-editor-fit-talk, 17-editor-ai-shorter, 17-editor-ai-requests, 17-editor-ai, 17-editor-ai-writing, 17-editor-ai-deck, 17-editor-outline-pictures, 13-themes, 17-editor-core-editor, 17-editor-core, 18-editor-canvas, 19-tools-animations-2, 03-helpers, 04-texts, 03c-interface, 04b-languages, 20c-commands-menu-table, 16-model-helpers, 17-editor-ai-text, 17-editor-languages, 17-editor-routes, 17-editor-translate-run, 05-sync, 03b-icons, 17-editor-ai-local, 20c-commands-menus, 17-editor-ai-assistant, 01-config)
//@ where: editor-only
    /** The problems Check my slides would find in what the actions make: [{ action (number from 1), text }]. */
    async selfCheck(actions, ctx, language, signal) {
      const problems = [], built = [];
      const kinds = aiUnderstood.kindsFor(ctx.request, ctx.scope);
      ['setNotes', 'setTime'].filter(kind => kinds.includes(kind) && !actions.some(action => action.type === kind)).forEach(kind => problems.push({ action: actions.length, text: 'the request also asks for ' + (kind === 'setNotes' ? 'speaker notes: add a setNotes action' : 'the planned time: add a setTime action') }));
      if (aiWantsEvery(ctx.request) && actions.some(action => action.type === 'rewrite')) {
        const missing = ctx.known.targets.filter(target => !actions.some(action => action.type === 'rewrite' && action.target === target));
        if (missing.length) problems.push({ action: actions.length, text: 'the request asks for every text: ' + missing.join(', ') + ' ' + (missing.length === 1 ? 'is' : 'are') + ' missing' });
      }
      const shownCopy = () => { const copy = ctx.scene.cloneNode(true); if (ctx.code) deckLanguages.showIn(copy, ctx.code); return copy; };   // (a translation shown: measured in that language)
      const changed = ctx.scene ? shownCopy() : null, twin = target => { const element = ctx.elements[Number(String(target).slice(1))]; return element && changed ? aiAtPath(changed, aiPathIn(ctx.scene, element)) : null; };
      actions.forEach((action, at) => runSafely('ai self-check', () => {
        if (action.type === 'addSlide' || action.type === 'suggestChart') {
          const made = this.buildSlide(action);
          if (!made) { problems.push({ action: at + 1, subject: action, text: 'this layout could not be made' }); return; }
          if (made.left) problems.push({ action: at + 1, subject: action, text: made.left + ' places of the layout are still empty: give a text for each' });
          if (made.extra) problems.push({ action: at + 1, subject: action, text: made.extra + ' texts more than the layout has places: use fewer texts or another layout' });
          built.push([made.scene, at]);
        } else if (action.type === 'rewrite' && changed) {
          const element = twin(action.target), before = ctx.texts[Number(action.target.slice(1))] || '';
          if (element) element.textContent = action.text;
          const was = before.replace(/\s+/g, ' ').trim();
          if (action.text === was && ctx.proofread) return;   // (round 255: proofreading: the same words are a fine answer; the row is dropped later)
          if (action.text === was) problems.push({ action: at + 1, target: action.target, subject: action, text: action.target + ' has the same words as before: ' + (aiWantsEvery(ctx.request) ? 'the request asks for new words for every text, so write new words for it too' : 'change them as asked, or leave this action out') });
          else if (ctx.keepLength && action.text.length > Math.ceil(was.length * 1.15) + 2) problems.push({ action: at + 1, target: action.target, subject: action, text: 'the new text of ' + action.target + ' has ' + action.text.length + ' letters, the old one ' + was.length + ': keep it as short as before' });
          const element0 = ctx.elements[Number(action.target.slice(1))];
          aiGuardProblems(action, was, element0 ? Array.from(element0.querySelectorAll('kbd'), key => key.textContent) : [], ctx.proofread).forEach(found => problems.push({ action: at + 1, target: action.target, subject: action, text: found.text }));   // (round 253: "press P" or a number left out is an instruction lost; round 255: the output guard, one for every kind; a proofreading fix that rewrote more)
          if (ctx.shorter && action.text.length >= was.length) problems.push({ action: at + 1, target: action.target, subject: action, text: 'the new text of ' + action.target + ' has ' + action.text.length + ' letters, the old one ' + was.length + ': make it shorter, at most ' + Math.max(2, Math.floor(aiWordCount(was) * 0.75)) + ' words' });   // (a small model counts words better than letters)
        }
        if (action.type === 'addSlide' && action.notes) aiGuardProblems({ type: 'setNotes', text: action.notes }, '', [], false).forEach(found => problems.push({ action: at + 1, subject: action, text: 'the new slide\'s ' + found.text.replace(/^the /, '') }));   // (round 255: a new slide's notes get the same guard)
        if (action.type === 'setNotes') aiGuardProblems(action, ctx.point === 'notes' ? '' : ctx.notes, [], false).forEach(found => problems.push({ action: at + 1, subject: action, text: found.text }));   // (round 255: the notes of one slide get the guard of Notes for every slide: stage directions, "This slide shows…", lost keys and numbers; point and ask's Notes keeps the old notes itself)
        const words = [action.title, action.text].concat(action.texts || []).filter(Boolean);
        words.forEach(item => { if (item.split(/\s+/).length > (action.type === 'setNotes' ? 140 : 30)) problems.push({ action: at + 1, subject: action, text: 'a text has ' + item.split(/\s+/).length + ' words: make it shorter' }); });
      }));
      if (changed && actions.some(action => action.type === 'rewrite')) built.push([changed, actions.findIndex(action => action.type === 'rewrite')]);
      if (built.length) {
        const found = editorTools.measureScenes(built.map(([scene]) => scene));
        built.forEach(([scene, at]) => {
          const subjectOf = finding => { if (scene !== changed) return actions[at]; const where = finding[0]; return where ? actions.find(action => action.type === 'rewrite' && (element => !!element && (where === element || where.contains(element)))(twin(action.target))) : undefined; };   // (a new slide: its action; the changed slide: the rewrite whose text is in the part that does not fit)
          (found.get(scene) || []).filter(finding => finding[4] === 'fit' || finding[4] === 'contrast').forEach(finding => problems.push({ action: at + 1, subject: subjectOf(finding), text: finding[4] === 'fit' ? 'a text does not fit its place on the slide: make it shorter' : 'a text is hard to read' }));
          const wordsOn = each => { const copy = each.cloneNode(true); copy.querySelectorAll('aside.speaker-notes').forEach(aside => aside.remove()); return aiWordCount(copy.textContent); };   // (the words on the slide, not its notes)
          const count = wordsOn(scene);
          if (count > editorTools.CHECK_MAX_WORDS && !(scene === changed && count <= wordsOn(shownCopy()))) problems.push({ action: at + 1, subject: scene !== changed ? actions[at] : undefined, text: 'the slide has ' + count + ' words: at most ' + editorTools.CHECK_MAX_WORDS });
        });
      }
      if (!signal.aborted) {   // (each new text on its own: one Dutch rewrite among English ones is found, and only that text is asked again)
        const want = language.code, detector = (await onDeviceAI.check('detector')) === 'available';   // (never a download in the middle of a check)
        for (const [at, action] of actions.entries()) {
          const words = [action.title, action.text].concat(action.texts || []).filter(Boolean).join(' ');
          if (!aiLanguageCheckable(words) || signal.aborted) continue;   // (round 242: a short title says too little about its language: "Presentaties die je leest" was taken for Afrikaans)
          const little = ['nl', 'fr', 'en'].includes(want) ? aiTextLanguage(words, 6) : '';   // (the little words of English, Dutch and French)
          let found = little;
          if (!found && detector) { try { const seen = await onDeviceAI.detect(words, { signal }); if (seen && seen.confidence > 0.7) found = aiBaseLanguage(seen.code); } catch (error) { /* no answer: nothing found */ } }   // (the little words first: they agree with the slide's language more often than the detector on short texts)
          if (!found || found === want) continue;
          const what = action.type === 'rewrite' ? action.target : 'the new text', name = AI_LANGUAGE_ENGLISH[want] || language.name;
          problems.push(Object.assign({ action: at + 1, subject: action, language: true, text: what + ' is in ' + (AI_LANGUAGE_ENGLISH[found] || found) + ', not in ' + name + ': write it in ' + name }, action.type === 'rewrite' ? { target: action.target } : {}));
        }
      }
      return problems;
    },

    /* ---- Asking ---- */
    /** Asks the model (or, for a translation, the translator one text at a time), checks the answer, then lists the changes. */
    async ask(request, point) {
      if (!this.panel) return;
      if (!request) { showToast(ui('ai.needInstruction')); return; }
      const run = this.beginAsk(request, point), { signal, say } = run;
      try {
        say(ui('ai.working'));
        if (!point && !this.panelEnglishSaid && !aiCapabilityAsked(request) && ['nl', 'fr'].includes(aiRequestLanguage(request))) { this.panelEnglishSaid = true; run.note(ui('ai.panelEnglish')); }   // (round 273: the panel's own words are English, said once in a line for a request in another language)
        if (!point && this.routeTo(request, run)) { run.instant = true; if (run.work) await run.work; return; }   // (round 253: "slide 4" opens slide 4 first; a change of layout is Change layout's search)
        if (run.route && run.route.notesEvery && !aiTranslateTarget(request)) { await aiNotesDeck.write(request, run); return; }   // (round 253: notes for every slide, one slide at a time)
        if (run.route && run.route.proofread && run.route.scope === 'deck' && !aiTranslateTarget(request)) { await aiProofDeck.write(request, run); return; }   // (round 255: proofread every slide, one slide at a time)
        const translateTo = aiTranslateTarget(request);
        if (translateTo) {   // (round 251: a translation and more: the translation now, the rest said and kept in the ask field)
          const split = aiSplitTranslation(request);
          if (split.rest && split.restFirst) { run.request = split.rest; await this.askModelFor(split.rest, run); if (!signal.aborted) this.offerRest(split.translation, run); return; }   // (round 252: "Make the title shorter and translate it": the shorter title first, the translation offered next)
          run.request = split.translation;
          await this.translate(translateTo, run.scope, run);
          if (split.rest && !signal.aborted) this.offerRest(split.rest, run);
          return;
        }
        const shorter = aiPlansTalk(request) ? null : aiShorterAsk(request);   // (round 255: "fit the planned times to 20 minutes" plans the times; a talk version is "a 20-minute version")
        if (shorter) { aiShorter.propose(shorter, run); return; }   // (round 251: "10 minutes shorter", "fit in 5 minutes": a talk version the app works out, not the model)
        if ((run.scope === 'deck' && aiAsksTiming(request) && aiTotalSeconds(request)) || aiPlansTalk(request)) { this.planTimes(aiTotalSeconds(request), say); return; }   // (a timing plan is sums: the app makes it from what each slide has to say)
        await this.askModelFor(request, run);
      } catch (error) {
        say(signal.aborted ? ui('ai.stopped') : aiFailedText(error));
      } finally {
        this.endAsk(run);
      }
    },
    /** Round 253: the route of a request: the slide it names is opened (its texts are then the ones asked about; the selection on the slide before is let go), a slide the deck does not have is said, a change of layout opens Change layout with the layout searched for; true when the request was handled here.
        Round 254: a route corrected by the "Understood as" chips (aiUnderstood) is used instead of the words; the route is shown as chips first; a range of slides opens the first.
        Round 255: courtesy is answered and a plain command (delete, hide, duplicate, move or open a slide, a new slide of a layout) is run here, without the model (aiCommands). */
    routeTo(request, run) {
      const scenes = editor.modelScenes(), slides = scenes.map(scene => ({ name: scene.getAttribute('data-name'), title: editorLanguages.headingOf(scene) || editorLanguages.titleOf(scene), backup: scene.hasAttribute('data-backup'), chapter: scene.getAttribute('data-title') || scene.getAttribute('data-name') || '' }));
      const { fixed, route } = aiUnderstood.routeFor(request, { slides, current: scenes.indexOf(editor.selected) + 1, chosen: this.chosenScope || '', selection: !!run.pick, themes: aiEditRun.themes() });
      aiUnderstood.use(request, fixed);
      run.route = route;
      if (route.courtesy) { run.say(ui({ thanks: 'ai.courtesyThanks', hello: 'ai.courtesyHello' }[route.courtesy] || 'ai.courtesyOk')); return true; }   // (round 255: courtesy is answered here, the model is never asked)
      if (route.capability) { run.say(ui('ai.capabilityAnswer')); this.panel.classList.remove('is-model-wanted'); this.drawNoMatch(); return true; }   // (round 273: what can you do, help: said with the chips, the model is never asked)
      if (route.menu) { this.answerHowTo(route.menu, run); return true; }   // (round 291: "save", "afdrukken", "export as pdf", "zoom in": the menu item with Show me, never the model)
      if (route.missing) { run.say(route.number ? ui(aiSlideMissingKey(scenes.length), { number: route.number, count: scenes.length }) : ui('ai.slideNameMissing', { name: route.missingName })); return true; }
      if (route.refusal) { run.say(ui(route.refusal.key, route.refusal.args)); return true; }   // (round 265: a command that cannot be done is said at once, never sent to the model)
      aiUnderstood.draw(run, request, route, slides);
      if (route.fitTalk) { run.say(ui('ai.fitTalkOpened')); if (!fitTalk.isOpen()) fitTalk.open(); return true; }   // (round 308: "make my talk shorter": Fit my talk, no model and no guess about this slide)
      if (route.talk) { run.say(ui('ai.talkOpened')); aiDeck.notes = aiDeck.notes.trim() ? aiDeck.notes.replace(/\s+$/, '') + '\n' + request : request; aiDeck.openNotes(); return true; }   // (round 293: a whole new talk: Slides from my notes, the request in it, never a rewrite of this slide)
      if (route.command && !fixed) { run.work = aiCommands.run(route, run); return true; }   // (round 255: a plain command runs here, one undo step, no model)
      if (route.remove) { run.say(ui('ai.deleteBySlideMenu', { number: scenes.indexOf(editor.selected) + 1 })); return true; }   // (round 260: asked before any slide is opened, nothing moves; round 254: more than one slide, or none named: Slide › Delete this slide does it, with Undo; round 255: "Delete slide 4" is a plain command)
      if (route.slide) {
        const scene = scenes[route.slide - 1];
        if (scene !== editor.selected) { editor.select(scene); run.note(ui('ai.slideOpened', { number: route.slide, title: slides[route.slide - 1].title || slides[route.slide - 1].name })); }
        run.pick = this.pick = null; run.scope = route.scope;
      } else if (fixed) { run.scope = route.scope; if (route.scope !== 'selection') run.pick = this.pick = null; }
      if (route.range) run.note(ui('ai.slideRange', { first: route.range[0], last: route.range[1] }));
      if (route.list) run.note(ui('ai.slideList', { first: route.list[0], second: route.list[1] }));   // (round 255: "slides 3 and 7" is two slides, never 3 to 7)
      if (!route.layout && aiRouteAction(route) !== 'layout') return false;
      editor.openTemplateDialog(true);
      const input = editor.element && editor.element.querySelector('.editor-dialog .layout-find');
      if (input) { input.value = route.layout; input.dispatchEvent(new Event('input', { bubbles: true })); input.focus({ preventScroll: true }); }
      run.say(route.layout ? ui('ai.layoutSearched', { layout: route.layout, number: scenes.indexOf(editor.selected) + 1 }) : ui('ai.layoutOpened', { number: scenes.indexOf(editor.selected) + 1 }));
      return true;
    },
    /** Round 251: the part of a request that was not done (it asked for a translation and more): said, and put in the ask field for the next Ask. */
    offerRest(rest, run) {
      run.note(ui('ai.restNotDone', { rest }));
      const field = this.panel.querySelector('textarea');
      field.value = rest;
      field.dispatchEvent(new Event('input', { bubbles: true }));
    },
    /** The start of a question: the old one stops, the panel is cleared, Ask waits and Stop shows; gives the run: { request, scope, controller, signal, mine, say, note, session, pick, point }. `point`: { point (the button's kind), pick } for point and ask. */
    beginAsk(request, point) {
      this.request = request; this.lastAsked = request; this.pointAsked = !!point;   // (round 293: drawApply keeps the point-and-ask buttons at hand after their answer)   // (round 260: aiLive shows no second Understood as line for it)
      this.stop();
      if (onDeviceAI.usingLocal()) runSafely('ai retry', () => localAI.retry());   // (a load that failed before is tried again: one failure never blocks every later question)
      this.pick = point ? point.pick : this.panel.contains(document.activeElement) && this.pick ? this.pick : this.readPick();   // (point and ask: the text selected when the button was pressed, always)
      const box = this.panel, controller = this.controller = new AbortController(), mine = ++this.askId;
      const progress = box.querySelector('.ai-progress'), log = box.querySelector('.ai-log'), go = box.querySelector('[data-ai="ask"]');
      const say = text => { if (this.askId === mine) progress.textContent = text; };   // (Stop clears the controller first: "Stopped." is still said; a newer question owns the line)
      const note = (text, fold) => {   // (round 265: a long hint shows its first sentence and folds the rest under it)
        if (this.askId !== mine) return;   // (a replaced question writes no line into the newer one's log)
        const line = document.createElement('li'), at = fold ? text.indexOf('. ') : -1;
        if (at < 0) line.textContent = text;
        else { line.className = 'ai-note-fold'; const more = document.createElement('details'), head = document.createElement('summary'); head.textContent = text.slice(0, at + 1); more.append(head, document.createTextNode(text.slice(at + 1))); line.append(more); }
        log.appendChild(line);
      };
      const fromLog = !!document.activeElement && log.contains(document.activeElement);   // (round 255: a button in the conversation, such as Ask again or Forget, goes with it)
      log.innerHTML = ''; box.querySelector('.ai-actions').innerHTML = ''; this.drawApply(false); box.querySelector('.ai-changes').innerHTML = ''; this.result = null; this.applied = []; this.appliedSkipped = 0;
      const fold = box.querySelector('.ai-log-fold'); if (fold) fold.replaceWith(log);   // (round 255: the notes of the last run were folded: the new run's show as they come)
      progress.classList.remove('is-echoed'); box.classList.remove('has-try-line', 'is-model-wanted');   // (round 295: a new question starts with one line of model state; the waiting card asks again when it needs a model)
      box.querySelector('.ai-empty').classList.add('is-compact'); box.classList.remove('is-fresh');   // (round 267: the intro goes, one "Try:" row of chips stays)
      if (document.activeElement === go || (document.activeElement && document.activeElement.matches('[data-ai-point], [data-ai="retry-named"]'))) box.querySelector('textarea').focus({ preventScroll: true });   // (a disabled button cannot keep the keyboard; round 244: nor can a point-and-ask button; round 245: nor the named Try again, which the new question takes away)
      else if (fromLog || document.activeElement === document.body) box.querySelector('textarea').focus({ preventScroll: true });   // (round 255: nor a button in the conversation, such as Ask again or Forget, which the new question clears)   // (a disabled button cannot keep the keyboard; round 244: nor can a point-and-ask button; round 245: nor the named Try again, which the new question takes away)
      go.disabled = true; box.querySelector('[data-ai="stop"]').hidden = false;
      this.drawModel(); this.drawPoint();
      const run = { request, scope: point ? 'selection' : aiChooseScope(this.chosenScope, !!this.pick, request), controller, signal: controller.signal, mine, say, note, session: null, began: Date.now(), pick: this.pick, point: point ? point.point : '' };
      clearInterval(this.ticker);
      this.ticker = setInterval(() => this.tick(run), 1000);   // (the seconds and what the model does, for a long question)
      return run;
    },
    /** Round 293: the result of an instant command, said in the status line, gets its own row in the conversation right after its "Understood as" line (the footer is then for screen readers only), unless a row with Undo, an answer or a card already says it. */
    echoInstant() {
      const box = this.panel, progress = box && box.querySelector('.ai-progress'), log = box && box.querySelector('.ai-log'), text = progress ? progress.textContent.trim() : '';
      if (!log || !text || text === ui('ai.working') || progress.classList.contains('is-echoed') || box.querySelector('.ai-answer, .ai-shorter, .ai-row, .ai-download-ask')) return;
      const line = document.createElement('li'), after = Array.from(log.children).filter(item => item.matches('.ai-asked, .ai-understood')).pop();
      line.className = 'ai-instant-said';
      line.textContent = text;
      if (after) after.after(line); else log.prepend(line);
      progress.classList.add('is-echoed');
    },
    /** The end of a question: its session goes, and Ask and Stop come back unless a newer question owns them. */
    endAsk(run) {
      const box = this.panel, stop = box.querySelector('[data-ai="stop"]');
      if (run.session && this.base && run.session !== this.base.session) runSafely('ai session', () => run.session.destroy());
      if (this.controller === run.controller) this.controller = null;
      if (this.askId === run.mine) {
        clearInterval(this.ticker); this.ticker = 0;
        if (run.instant && !run.signal.aborted) this.echoInstant();   // (round 293: an instant command's result in its own row, next to its question)
        const elapsed = box.querySelector('.ai-elapsed'), go = box.querySelector('[data-ai="ask"]');
        elapsed.hidden = true; elapsed.textContent = '';
        if (document.activeElement === stop) box.querySelector('textarea').focus({ preventScroll: true });   // (Stop hides: the keyboard goes to the ask field, not to the page)
        stop.hidden = true;
        if (run.signal.aborted && onDeviceAI.usingLocal() && localAI.active > 0) {   // (the local model still finishes its step in the worker: Ask waits for it, and the line says so)
          this.stopping = true;
          run.say(ui('ai.stopping'));
          localAI.idle().then(() => { this.stopping = false; this.drawPoint(); if (this.askId !== run.mine) return; go.disabled = false; run.say(run.stoppedText || ui('ai.stopped')); this.drawModel(); });
        } else go.disabled = false;
        if (!this.isOpen() && !run.signal.aborted && this.result && editor.isOpen()) showToast(ui('ai.readyHidden'), null, { label: ui('ai.readyShow'), run: () => { const asked = this.result && this.result.ctx && this.result.ctx.scene; if (asked && asked !== editor.selected && editor.modelScenes().includes(asked)) editor.select(asked); this.open(); } });   // (G7: Show goes to the slide the answer was made for)   // (round 279: the panel was closed while the model worked)
      }
      this.drawModel(); this.drawPoint();
    },
