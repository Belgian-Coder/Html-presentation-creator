//@ Section 17: aiProofDeck (round 255), Proofread every slide in the AI assistant: "proofread every slide" asks the model one slide at a time (only spelling, grammar and typing mistakes, every other word kept), says "Proofreading: slide 7 of 26" with Stop, and lists one row per fixed text, each naming its slide (the review window from six rows); no mistakes on any slide: one line for the whole talk; Apply is one undo step.
//@ uses: aiSlideLimit, aiFailedText, aiAssistant, aiAskedOf, aiRequestLanguage, aiRewriteTuple, aiSmallFix, editor, runSafely, ui (from 17-editor-ai, 17-editor-ai-assistant-panel, 17-editor-ai-rows, 17-editor-ai-requests, 17-editor-ai-guard, 17-editor-core-editor, 03-helpers, 04-texts)
//@ where: editor-only
  /** The line that tells the model to proofread one slide of the talk. */
  const AI_PROOF_LINE = '\nProofread: fix only spelling, grammar and typing mistakes. Give a rewrite only for a text with a mistake, every other word kept. No mistakes: no actions.';
  const aiProofDeck = {
    /** Proofreads every slide of the talk (not the backup or skipped ones), one slide at a time, then lists the fixes as rows of the assistant's proposal. `run`: the assistant's run (say, note, signal). */
    async write(request, run) {
      const assistant = aiAssistant, { signal, say } = run;
      const model = await assistant.readModel();
      if (model.state === 'unavailable' || (model.state === 'not-set-up' && model.provider === 'local')) { say(model.reason || ui('editor.aiUnavailable')); return; }
      const language = await assistant.languageOf();
      const base = await assistant.readySession(language, run, { perSlide: true });
      if (!base) return;
      const slides = editor.presentedScenes(editor.modelScenes()), typed = aiRequestLanguage(request);
      const whole = Object.assign(assistant.context('deck', request, null), { request, scope: 'deck', point: '', proofread: true, everySlide: true, elements: [], texts: [], steps: [], blocks: [] });
      const actions = [], failing = new Map();
      let failed = null, checked = 0, unanswered = 0;
      for (const [at, scene] of slides.entries()) {
        if (signal.aborted) break;
        say(ui('ai.proofSlideOf', { number: at + 1, count: slides.length }));
        const ctx = Object.assign(assistant.context('slide', request, null, scene), { request, scope: 'slide', point: '', shorter: false, keepLength: false, proofread: true });
        if (!ctx.texts.length) { checked++; continue; }
        ctx.text += AI_PROOF_LINE;
        ctx.known.layouts = base.layouts;
        let found = null;
        try { found = await this.askOne(base, ctx, language, typed, signal); } catch (error) {
          if (signal.aborted) break;
          if (aiSlideLimit(error)) { unanswered++; continue; }
          failed = error;
          break;
        }
        if (signal.aborted) break;
        const offset = whole.elements.length, name = scene.getAttribute('data-name');
        whole.elements.push(...ctx.elements); whole.texts.push(...ctx.texts); whole.steps.push(...ctx.steps);
        if (!found) { unanswered++; continue; }
        checked++;
        found.ok.forEach(action => {
          const moved = Object.assign({}, action, { target: 't' + (offset + Number(action.target.slice(1))), slide: name });   // (one numbering for the whole talk; the row names its slide)
          actions.push(moved);
          if (found.failing.has(action)) failing.set(moved, found.failing.get(action));
        });
      }
      if (assistant.askId !== run.mine) return;   // (replaced by a newer question: its rows and lines stay)
      if (signal.aborted) run.stoppedText = ui('ai.proofStopped', { done: checked, count: slides.length });
      if (failed && !actions.length) throw failed;   // (said by the assistant's ask, as any failure)
      if (failed) run.note(aiFailedText(failed));
      if (unanswered && !checked && !signal.aborted) { say(ui('ai.proofNoAnswer', { count: unanswered })); return; }
      if (unanswered) run.note(ui('ai.proofNoAnswer', { count: unanswered }));
      if (!actions.length) { say(signal.aborted ? ui('ai.proofStopped', { done: checked, count: slides.length }) : ui('ai.proofCleanAll', { count: checked })); return; }
      whole.known = Object.assign({}, whole.known, { targets: whole.elements.map((element, at) => 't' + at) });
      assistant.result = { actions, rejected: [], message: '', answer: '', ctx: whole, failing, asked: aiAskedOf(request, '') };
      assistant.drawActions();
      say(signal.aborted || failed ? ui('ai.proofStopped', { done: checked, count: slides.length }) : ui('ai.proofDone', { count: actions.length }));
    },
    /** One slide's fixes from a fresh copy of the guide session, checked as the assistant checks a proofreading of one slide: { ok: [rewrite], failing }, or null (no answer in time). Any other error is thrown. */
    async askOne(base, ctx, language, typed, signal) {
      const assistant = aiAssistant, session = typeof base.session.clone === 'function' ? await base.session.clone({ signal }) : base.session;
      try {
        const schema = assistant.schemaFor(base, ['rewrite'], ctx), asker = assistant.modelAsker(session, schema, ctx, base.provider, signal);
        const askAgain = (text, redo) => asker.ask(text, redo.length && base.provider === 'local' ? aiRewriteTuple(assistant.schemaFor(base, ['rewrite'], ctx), redo) : null);
        const first = await asker.ask(assistant.firstPrompt(ctx, ctx.request, language, typed));
        const quiet = () => {};   // (the status line keeps "slide 7 of 26")
        const checked = await assistant.checkAndFix(first, askAgain, { ctx, language, signal, say: quiet, note: quiet, provider: base.provider });
        const answer = assistant.finishAnswer(checked.answer, ['rewrite'], ctx, typed), was = action => String(ctx.texts[Number(action.target.slice(1))] || '');
        const ok = answer.ok.filter(action => action.type === 'rewrite' && action.text !== was(action).replace(/\s+/g, ' ').trim() && aiSmallFix(was(action), action.text));   // (a text given back as it was is no change; one rewritten more than its mistakes is no fix)
        return asker.timedOut() && !ok.length ? null : { ok, failing: checked.failing || new Map() };
      } finally {
        if (session !== base.session) runSafely('ai session', () => session.destroy());
      }
    },
  };
