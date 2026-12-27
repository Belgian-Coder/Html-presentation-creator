//@ Section 17: aiAssistant continued: asking the model, the How-to answer, no match, the quote of the request, the ticker paused, the session made ready.
//@ inside: const aiAssistant = { ... } (from 17-editor-ai-assistant-check)
//@ uses: aiAbsentName, aiWithMenuPath, aiCheckMenuPaths, onDeviceAI, editor, editorLanguages, ui, countText, AI_LANGUAGE_ENGLISH, aiWritesText, aiUnderstood, aiRequestLanguage, aiIsQuestion, aiWantsIdeas, aiWantsShorter, aiKeepsLength, aiHelpItems, aiHelpWeak, aiBareNewSlide, aiCommands, aiRelatedChips, aiRewriteTuple, aiAnswerLanguage, localAI (from 17-editor-ai-requests, 17-editor-ai-help, 17-editor-ai-commands, 17-editor-ai-impossible, 17-editor-ai, 17-editor-core-editor, 04-texts, 17-editor-ai-rows, 17-editor-languages)
//@ where: editor-only
    /** The model asked for the request: the session ready, the answer checked and fixed, then the proposal listed. */
    async askModelFor(request, run) {
      const { scope, signal, say, note } = run;
      const model = await this.readModel();
      if (this.askId !== run.mine) return;   // (replaced by a newer question: nothing more is shown)
      if (model.state !== 'ready' && aiHowToAsked(request) && !run.point) { this.answerHowTo(request, run); return; }   // (round 273: "how do I …" with no model ready: the menu item, never the download card; round 293: "where is …" too, and whatever is selected)
      if (model.state !== 'ready' && !run.point && aiBareNewSlide(request)) { run.instant = true; aiCommands.newSlide({ layout: '' }, run.route || {}, run); return; }   // (round 291: "Add a slide after this one" with no model: + New slide there, never the download card)
      if (model.state !== 'ready' && !run.point && !run.pick && !(run.route && run.route.proofread) && !aiUnderstood.routeOf(request) && !aiWritesText(request)) { say(ui('ai.noMatch')); this.panel.classList.remove('is-model-wanted'); this.drawNoMatch(); return; }   // (round 267: no model works and no instant command or writing words match: said, never a Rewrite and a download card; a ready model gets every request)
      if (model.state === 'unavailable' || (model.state === 'not-set-up' && model.provider === 'local')) { this.panel.classList.add('is-model-wanted'); say(model.reason || ui('editor.aiUnavailable')); note(ui('ai.noModelWorksNow'), true); return; }   // (round 255: what works without a model, said plainly)   // (the model cannot run on this device: said, as Slides from my notes does)
      const code = this.shownCode(), allKinds = run.point === 'notes' ? ['setNotes'] : aiUnderstood.kindsFor(request, scope), kinds = code ? allKinds.filter(kind => !AI_ORIGINAL_ONLY.includes(kind)) : allKinds;
      if (code && allKinds.length && !kinds.length) { say(ui('ai.translatedOnly', { language: editorLanguages.nameOf(code), original: editorLanguages.originalName() })); return; }   // (new words with no original: refused, and why)
      const asked = editor.selected && editor.selected.getAttribute('data-name');
      const language = await this.languageOf();
      const base = await this.readySession(language, run);
      if (!base) { if (this.askId === run.mine) { this.panel.querySelectorAll('.ai-log :is(.ai-understood, .ai-asked)').forEach(line => line.remove()); this.panel.classList.remove('is-model-wanted'); } return; }   // (round 291: a newer question that took the card away keeps its own lines)   // (round 267: Not now: no stale "Understood as Rewrite", and the model card folds back to one line)
      if ((run.point || (scope === 'selection' && run.pick)) && !(run.pick && run.pick.scene === editor.selected)) { say(ui('ai.pointGone')); return; }   // (point and ask, or a request about the selection, works on the text selected then: another slide now is never asked about instead)
      const proofread = !run.point && !!(run.route && run.route.proofread);   // (round 255: proofreading: only mistakes change, no change is a fine answer)
      const at = asked ? this.sceneNamed(asked) : null;   // (the slide the question was asked on, also when another one is open now)
      if (asked && !at) { say(ui('ai.pointGone')); return; }
      const ctx = Object.assign(this.context(scope, request, run.pick, at), { request, scope, point: run.point || '', shorter: !proofread && (aiWantsShorter(request) || run.point === 'shorter'), keepLength: aiKeepsLength(request), proofread });
      if (proofread) ctx.text += '\nProofread: fix only spelling, grammar and typing mistakes. Give a rewrite only for a text with a mistake, every other word kept. No mistakes: no actions.';   // (read after the download question: the slide may have changed while it waited)
      ctx.known.layouts = base.layouts;
      const absent = kinds.length === 1 && kinds[0] === 'rewrite' ? this.absentNamed(ctx) : [];
      if (absent.length) { say(ui('ai.noSuchText', { name: absent.map(aiAbsentName).join(', ') })); return; }   // (round 245: "make point 2 shorter" on a slide without point 2: said, and the model is not asked, so no other text changes)
      ctx.named = kinds.length === 1 && kinds[0] === 'rewrite' ? this.namedIds(ctx) : [];   // (round 244: "make the title shorter": only the title is offered, as for a selection)
      if (ctx.named.length) ctx.text += '\nNamed: ' + ctx.named.join(', ') + ' (the request names ' + (ctx.named.length === 1 ? 'this text' : 'these texts') + '). Change only ' + (ctx.named.length === 1 ? 'it' : 'them') + '.';
      const asker = this.modelAsker(run.session, this.schemaFor(base, kinds, ctx), ctx, base.provider, signal);
      const askAgain = (text, redo) => asker.ask(text, redo.length && base.provider === 'local' ? aiRewriteTuple(this.schemaFor(base, ['rewrite'], ctx), redo) : null);   // (a fix of a few texts: the local model writes only their rewrites)
      say(base.provider === 'local' && localAI.warmingNow ? ui('ai.readingGuide') : ui('ai.assistantThinking'));   // (round 251: the first question waits for the guide the model reads once)
      const typed = aiRequestLanguage(request), question = aiIsQuestion(request) || aiWantsIdeas(request);
      let answer = await asker.ask(this.firstPrompt(ctx, request, language, typed));
      if (!question && !answer.ok.length && kinds.length && !proofread && !signal.aborted) {   // (words came back but no change: asked once more, for the actions)
        say(ui('ai.assistantFixing'));
        const again = await asker.ask('No action came back. Give the actions that do the request (' + kinds.join(', ') + '), as JSON.');
        if (again.ok.length) answer = again;
      }
      const menus = ctx.text.split('\nMenu items of the editor')[1] || '', saidIn = text => aiAnswerLanguage(text, menus);
      if (question && typed && answer.answer && !signal.aborted && saidIn(answer.answer) && saidIn(answer.answer) !== typed) {   // (an answer in another language than the question's: asked once more)
        say(ui('ai.assistantFixing'));
        const said = saidIn(answer.answer), again = await asker.ask('Your answer is in ' + AI_LANGUAGE_ENGLISH[said] + '. The question is in ' + AI_LANGUAGE_ENGLISH[typed] + ': give the whole answer again in ' + AI_LANGUAGE_ENGLISH[typed] + ', as JSON.');
        if (again.answer && saidIn(again.answer) !== said) answer = again;
      }
      if (question) { answer.ok = []; answer.rejected = []; }   // (a question changes nothing)
      if (aiIsQuestion(request) && !answer.answer && !signal.aborted) {   // (round 251: no answer came back: the menu item that fits the question best, with Show me)
        const best = aiHelpItems(this.helpIndex(), request, 1);
        if (best.length) { answer.answer = ui('ai.mayHelp', { path: best[0].path }); answer.paths = best; answer.helped = true; }
      }
      if (aiIsQuestion(request) && answer.answer && !answer.helped) {   // (round 242: an answer that names none of the fitting menu items gets the best one; round 250: a path the menus do not have becomes that one, or goes)
        const best = aiHelpItems(this.helpIndex(), request, 1), checked = aiCheckMenuPaths(answer.answer, this.helpIndex(), best[0] || null);
        answer.answer = aiWithMenuPath(checked.text, best);
        answer.paths = aiCheckMenuPaths(answer.answer, this.helpIndex(), null).paths;   // (the real paths of the final words: each gets Show me)
      }
      answer.ok = this.fitLayouts(answer.ok, ctx);   // (a layout with more or fewer places than the texts: one of the offered layouts that fits them, before any fix round)
      const checked = await this.checkAndFix(answer, askAgain, { ctx, language, signal, say, note, provider: base.provider });
      if (this.askId !== run.mine) return;   // (replaced: its answer never goes over the newer question's)
      if (signal.aborted && !asker.timedOut()) { say(ui('ai.stopped')); return; }   // (Stop during the check: no proposal)
      answer = this.finishAnswer(checked.answer, kinds, ctx, typed);
      if (proofread) answer.ok = answer.ok.filter(action => !(action.type === 'rewrite' && action.text === String(ctx.texts[Number(action.target.slice(1))] || '').replace(/\s+/g, ' ').trim()) && !(action.type === 'rewrite' && !aiSmallFix(String(ctx.texts[Number(action.target.slice(1))] || ''), action.text)));   // (round 255: a text given back as it was is no change; one rewritten more than its mistakes is no fix)
      if (checked.fixed.length) note(countText(new Set(checked.fixed).size, 'ai.assistantFixedOne', 'ai.assistantFixed'));   // (how many, never the check's own words to the model)
      if (run.point === 'notes') this.keepOldNotes(answer.ok, ctx);
      if (answer.answer && (question || !answer.ok.length || aiWantsIdeas(request))) this.showAnswer(answer.answer, answer.helped ? 'en' : typed, answer.paths);
      else answer.answer = '';
      this.result = { actions: answer.ok, rejected: answer.rejected, message: answer.message, answer: answer.answer, ctx, failing: checked.failing, asked: aiAskedOf(request, run.point) };
      this.drawActions();
      say(answer.ok.length ? this.doneLine(answer.message, request) : proofread && !signal.aborted && !asker.timedOut() ? ui('ai.proofClean', { number: editor.modelScenes().indexOf(editor.selected) + 1 }) : answer.answer ? (base.provider === 'local' ? ui('ai.answerShown') : answer.message || ui('ai.answerShown')) : asker.timedOut() ? (base.provider === 'local' ? ui('ai.localTimedOut', { seconds: Math.round((Date.now() - (run.began || Date.now())) / 1000) }) : ui('ai.assistantTimedOut')) : ui('ai.assistantNothing'));   // (round 250: the local model has no 90 s deadline: the seconds it really took; its own message is often a broken echo, "Answer the question in English.": the plain line)   // (the status line is the live region: it says an answer is there)
    },
    /** "How do I …" with no model ready (round 291: also save, print, export, zoom asked plainly): the menu item that fits best with Show me, else "I could not find that" or what the assistant can do, with the chips. */
    answerHowTo(request, run) {
      run.instant = true;   // (round 293: its result, when no answer card shows, gets its own row)
      const best = aiHelpItems(this.helpIndex(), request, 1);
      this.panel.classList.remove('is-model-wanted');
      if (best.length && !aiHelpWeak(best[0], request)) { this.showAnswer(ui('ai.mayHelp', { path: best[0].path }), 'en', best); run.say(ui('ai.answerShown')); this.panel.querySelector('.ai-progress').classList.add('is-echoed'); return; }   // (round 295: that sentence is for screen readers: the answer is on screen)
      run.say(ui(best.length ? 'ai.howToNotFound' : 'ai.capabilityAnswer'));   // (round 291: a menu item that fits only "add" or "new" is no answer)
      this.drawNoMatch();
    },
    /** After a request nothing matched: the quick-start chips as a "Try:" line in the conversation (round 291: the ones that fit its words first, four at most). */
    drawNoMatch() {
      const line = document.createElement('li'), label = document.createElement('span');
      line.className = 'ai-try-line';   // (round 295: a row of chips, no bullet)
      label.textContent = ui('ai.tryLabel') + ' ';
      line.append(label);
      const related = aiRelatedChips(this.request).map(key => [ui(key), ui(key)]), chips = related.concat(this.chipList().filter(([text]) => !related.some(([same]) => same === text))).slice(0, 4);   // (round 291: chips that fit the words first)
      chips.forEach(([text, ask]) => { const chip = document.createElement('button'); chip.type = 'button'; chip.className = 'ai-chip'; chip.dataset.aiChip = ask; chip.textContent = text; line.append(chip, ' '); });
      this.panel.querySelector('.ai-log').appendChild(line);
      this.panel.classList.add('has-try-line');   // (round 295: this line is the one list of chips: the "Try:" row above folds)
    },
    /** Round 289: the question asked, quoted at the top of the conversation (above "Understood as"), once a run. */
    quoteAsked(run) {
      const log = this.panel.querySelector('.ai-log');
      if (!log || log.querySelector('.ai-asked')) return;
      const line = document.createElement('li'), label = document.createElement('span'), words = document.createElement('q');
      line.className = 'ai-asked'; label.className = 'ai-asked-label'; label.textContent = ui('ai.youAsked');
      words.textContent = run.request;
      line.append(label, ' ', words);
      log.prepend(line);
    },
    /** Round 289: stops the seconds while the download question waits (hidden), and starts them again from 0 after Download. */
    pauseTicker(run, pause) {
      if (this.askId !== run.mine) return;
      clearInterval(this.ticker); this.ticker = 0;
      const elapsed = this.panel.querySelector('.ai-elapsed');
      if (elapsed) { elapsed.hidden = true; elapsed.textContent = ''; }
      if (pause || run.signal.aborted) return;
      run.began = Date.now();
      this.ticker = setInterval(() => this.tick(run), 1000);
    },
    /** Prepare the guide and, unless each slide gets its own copy, the question's session. */
    async readySession(language, run, { perSlide = false } = {}) {
      const { signal, say } = run;
      const word = this.base ? '' : await onDeviceAI.check('prompt', language.ask);
      if (signal.aborted) { say(ui('ai.stopped')); return null; }   // (Stop during the check: no download card opens afterwards)
      if (!this.base && ['downloadable', 'unknown'].includes(word)) {   // (a download of a few gigabytes: only when asked for)
        say(''); this.panel.classList.add('is-model-wanted');
        run.note(ui('ai.noModelWorksNow'), true);   // (round 255: what works now without a model, said before the download is offered)
        this.quoteAsked(run);   // (round 289: the question stays in view above "Understood as" while the card waits)
        this.pauseTicker(run, true);   // (round 289: no seconds counted while the person chooses)
        const yes = await this.askDownload(signal);
        this.pauseTicker(run, false);
        if (!yes) { if (signal.aborted) say(ui('ai.stopped')); return null; }
        say(ui('ai.working'));
      }
      if (this.warming) await this.warming;
      if (signal.aborted) { say(ui('ai.stopped')); return null; }
      const base = await this.baseSession(language, { signal, onProgress: share => say(ui('ai.downloadingShare', { percent: Math.round(share * 100) })) });
      if (signal.aborted) { say(ui('ai.stopped')); return null; }   // (Stop while the model loads: it is not asked)
      if (!perSlide) {
        run.session = typeof base.session.clone === 'function' ? await base.session.clone({ signal }) : base.session;
        run.ownsSession = run.session !== base.session;
      }
      return base;
    },
