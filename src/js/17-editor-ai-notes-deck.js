//@ Section 17: aiNotesDeck (round 253), Notes for every slide in the AI assistant: "write notes for every slide" asks the model one slide at a time (its texts, round 254: its numbers, charts and tables as the reading view reads them, and its notes now; the deck outline by slide headings; about 130 words a minute of its planned time), says "Slide 7 of 26" with Stop, asks once more when notes lose a fact of the old ones or are stage directions, and lists one row per slide (its notes against the old ones; a slide that has notes starts unticked); Apply is one undo step.
//@ uses: aiFailedText, aiAssistant, aiAssistantSchema, aiCapLengths, aiValidateActions, aiOutlineContext, aiNotesPrompt, aiGuardProblems, aiParseJson, aiAskedOf, AI_LANGUAGE_ENGLISH, editor, editorLanguages, readingText, runSafely, ui (from 17-editor-ai-assistant-panel, 17-editor-ai-assistant, 17-editor-ai-route, 17-editor-ai-text, 17-editor-ai-rows, 17-editor-ai, 17-editor-core-editor, 17-editor-languages, 16c-reading-text, 03-helpers, 04-texts)
//@ where: editor-only
  const aiNotesDeck = {
    /** Writes notes for every slide of the talk (not the backup or skipped ones), one slide at a time, then lists them as rows of the assistant's proposal. `run`: the assistant's run (say, note, signal). */
    async write(request, run) {
      const assistant = aiAssistant, { signal, say } = run;
      const model = await assistant.readModel();
      if (model.state === 'unavailable' || (model.state === 'not-set-up' && model.provider === 'local')) { say(model.reason || ui('editor.aiUnavailable')); return; }
      const language = await assistant.languageOf();
      const base = await assistant.readySession(language, run);
      if (!base) return;
      const scenes = editor.modelScenes(), slides = editor.presentedScenes(scenes), code = assistant.shownCode(), name = scene => scene.getAttribute('data-name');
      const heading = scene => editorLanguages.headingOf(scene) || editorLanguages.titleOf(scene);   // (round 254: the slide's own heading, not its chapter title six times over)
      const outline = aiOutlineContext(slides.map(scene => ({ name: name(scene), title: heading(scene), seconds: Number(scene.getAttribute('data-estimate')) || 0 })), '');
      const ctx = Object.assign(assistant.context('deck', request, null), { request, scope: 'deck', point: '', everySlide: true });
      let failed = null;
      const schema = this.schema(base), actions = [], rejected = [], slideLanguage = AI_LANGUAGE_ENGLISH[language.code] || language.name;
      for (const [at, scene] of slides.entries()) {
        if (signal.aborted) break;
        say(ui('ai.notesSlideOf', { number: at + 1, count: slides.length }));
        const aside = speakerNotesOf(scene), old = aside ? assistant.wordsOf(aside, code) : '', keys = aside ? Array.from(aside.querySelectorAll('kbd'), key => key.textContent) : [];
        if (ctx.notesAt) ctx.notesAt.set(name(scene), old);   // (the notes this answer is made from: edited after this, Apply leaves them)
        const prompt = aiNotesPrompt({ number: at + 1, count: slides.length, name: name(scene), title: heading(scene), texts: this.linesOf(scene, code), seconds: Number(scene.getAttribute('data-estimate')) || 0, notes: old }, outline, request, slideLanguage);   // (round 254: numbered as the talk is, the backup slides left out)
        let notes = null;
        try { notes = await this.askOne(base, prompt, schema, signal, old, keys, base.provider); } catch (error) { failed = error; break; }   // (round 255: the model cannot go on (it failed to load, ran out, …): the slides done so far are listed, the reason said)
        if (notes) actions.push(Object.assign(notes.action, { slide: name(scene) }));
        else if (!signal.aborted) rejected.push({ action: { type: 'setNotes', slide: name(scene) }, reason: 'ai.rejectEmpty' });
        if (notes && notes.lost.length) run.note(ui('ai.notesLostFacts', { number: at + 1, facts: notes.lost.join(', ') }));   // (still lost after the second ask: said, the row stays to check)
      }
      if (assistant.askId !== run.mine) return;   // (replaced by a newer question: its rows and lines stay)
      if (signal.aborted) run.stoppedText = actions.length ? ui('ai.notesStopped', { done: actions.length, count: slides.length }) : ui('ai.stopped');   // (round 254: the count stays after the local model's last step)
      if (failed && !actions.length) throw failed;   // (said by the assistant's ask, as any failure)
      if (failed) run.note(aiFailedText(failed));
      if (!actions.length) { say(signal.aborted ? ui('ai.stopped') : ui('ai.assistantNothing')); return; }
      assistant.result = { actions, rejected, message: '', answer: '', ctx, failing: new Map(), asked: aiAskedOf(request, '') };
      assistant.drawActions();
      say(signal.aborted || failed ? ui('ai.notesStopped', { done: actions.length, count: slides.length }) : ui('ai.notesDone', { count: actions.length }));
    },
    /** The lines of a slide for its notes (round 254): the reading view's words of it, so numbers, charts and tables are in them, one line a block (a table row as its cells); the assistant's texts when a translation is shown or nothing is read. */
    linesOf(scene, code) {
      let lines = [];
      if (!code) runSafely('ai notes lines', () => {
        const reading = readingText.read(scene, false), box = document.createElement('template');
        box.innerHTML = reading.html;
        box.content.querySelectorAll('aside, .speaker-notes').forEach(node => node.remove());
        const blocks = Array.from(box.content.querySelectorAll('h1, h2, h3, h4, h5, h6, p, li, tr, dt, dd, figcaption, blockquote, caption')).filter(node => !node.querySelector('h1, h2, h3, h4, h5, h6, p, li, tr, dt, dd, blockquote'));
        lines = blocks.map(node => (node.matches('tr') ? Array.from(node.children, cell => cell.textContent.trim()).join(' | ') : node.textContent).replace(/\s+/g, ' ').trim()).filter((line, at, all) => line && all.indexOf(line) === at).slice(0, 30);
      });
      return lines.length ? lines : aiAssistant.textsOf(scene).map(element => aiAssistant.wordsOf(element, code));
    },
    /** The answer schema of one slide's notes: one setNotes, lengths capped for the browser's model, no answer for the local one. */
    schema(base) {
      const schema = aiAssistantSchema(base.layouts, ['setNotes'], []);
      if (base.provider === 'builtin') aiCapLengths(schema);
      schema.properties.actions.minItems = 1; schema.properties.actions.maxItems = 1;
      if (base.provider === 'local') schema.properties.answer = { type: 'string', enum: [''] };
      return schema;
    },
    /** The setNotes action of an answer, or null. */
    notesIn(answer) { return aiValidateActions((aiParseJson(answer) || {}).actions, { targets: [] }).ok.find(action => action.type === 'setNotes') || null; },
    /** One slide's notes from a fresh copy of the guide session, asked once more when they lose a fact of the old notes (`old`, `keys`: its <kbd> words) or are stage directions: { action: { type: 'setNotes', text }, lost: [facts still lost] }, or null (no notes came back, Stop, this slide too long or over its time: the browser's model gets 90 s a slide). Any other error is thrown: the model cannot go on. */
    async askOne(base, prompt, schema, signal, old, keys, provider) {
      const deadline = provider === 'builtin' && typeof AbortSignal.any === 'function' && typeof AbortSignal.timeout === 'function' ? AbortSignal.any([signal, AbortSignal.timeout(90000)]) : signal;   // (round 255: the browser's model has no answer limit of its own)
      const session = typeof base.session.clone === 'function' ? await base.session.clone({ signal }) : base.session;
      try {
        let action = this.notesIn(await session.prompt(prompt, { responseConstraint: schema, signal: deadline }));
        if (!action) return null;
        let problems = aiGuardProblems(action, old, keys, false);   // (round 255: the output guard, the same for the notes of one slide)
        if (problems.length && !signal.aborted) {   // (round 254: "Press P" dropped, or "Introduce the topic." instead of what the speaker says: asked once more)
          const fix = 'Your notes have problems: ' + problems.map(found => found.text).join('; ') + '. Give the setNotes action again, as JSON.';
          const again = this.notesIn(await session.prompt(fix, { responseConstraint: schema, signal: deadline }));
          const after = again ? aiGuardProblems(again, old, keys, false) : null, weight = found => found.reduce((all, item) => all + Math.max(1, item.facts.length), 0);
          if (after && weight(after) < weight(problems)) { action = again; problems = after; }
        }
        return { action, lost: [].concat(...problems.filter(found => found.kind === 'lost').map(found => found.facts)) };
      } catch (error) {
        if (signal.aborted || (error && ['TimeoutError', 'QuotaExceededError', 'AbortError'].includes(error.name))) return null;   // (Stop, or no answer for this slide: the others still come)
        throw error;
      } finally {
        if (session !== base.session) runSafely('ai session', () => session.destroy());
      }
    },
  };
