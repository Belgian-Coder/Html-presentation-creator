//@ Section 17: aiNotesDeck (round 253), Notes for every slide in the AI assistant: "write notes for every slide" asks the model one slide at a time (its texts, the deck outline, about 130 words a minute of its planned time), says "Slide 7 of 26" with Stop, and lists one row per slide (its notes against the old ones; a slide that has notes starts unticked); Apply is one undo step.
//@ uses: aiAssistant, aiAssistantSchema, aiCapLengths, aiValidateActions, aiOutlineContext, aiNotesPrompt, aiParseJson, aiAskedOf, AI_LANGUAGE_ENGLISH, editor, editorLanguages, runSafely, ui (from 17-editor-ai-assistant-panel, 17-editor-ai-assistant, 17-editor-ai-route, 17-editor-ai-text, 17-editor-ai-rows, 17-editor-ai, 17-editor-core-editor, 17-editor-languages, 03-helpers, 04-texts)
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
      const outline = aiOutlineContext(slides.map(scene => ({ name: name(scene), title: editorLanguages.titleOf(scene), seconds: Number(scene.getAttribute('data-estimate')) || 0 })), '');
      const ctx = Object.assign(assistant.context('deck', request, null), { request, scope: 'deck', point: '', everySlide: true });
      const schema = this.schema(base), actions = [], rejected = [], slideLanguage = AI_LANGUAGE_ENGLISH[language.code] || language.name;
      for (const [at, scene] of slides.entries()) {
        if (signal.aborted) break;
        say(ui('ai.notesSlideOf', { number: at + 1, count: slides.length }));
        const prompt = aiNotesPrompt({ number: scenes.indexOf(scene) + 1, count: scenes.length, name: name(scene), title: editorLanguages.headingOf(scene) || editorLanguages.titleOf(scene), texts: assistant.textsOf(scene).map(element => assistant.wordsOf(element, code)), seconds: Number(scene.getAttribute('data-estimate')) || 0 }, outline, request, slideLanguage);
        const notes = await this.askOne(base, prompt, schema, signal);
        if (notes) actions.push(Object.assign(notes, { slide: name(scene) }));
        else if (!signal.aborted) rejected.push({ action: { type: 'setNotes', slide: name(scene) }, reason: 'ai.rejectEmpty' });
      }
      if (!actions.length) { say(signal.aborted ? ui('ai.stopped') : ui('ai.assistantNothing')); return; }
      assistant.result = { actions, rejected, message: '', answer: '', ctx, failing: new Map(), asked: aiAskedOf(request, '') };
      assistant.drawActions();
      say(signal.aborted ? ui('ai.notesStopped', { done: actions.length, count: slides.length }) : ui('ai.notesDone', { count: actions.length }));
    },
    /** The answer schema of one slide's notes: one setNotes, lengths capped for the browser's model, no answer for the local one. */
    schema(base) {
      const schema = aiAssistantSchema(base.layouts, ['setNotes'], []);
      if (base.provider === 'builtin') aiCapLengths(schema);
      schema.properties.actions.minItems = 1; schema.properties.actions.maxItems = 1;
      if (base.provider === 'local') schema.properties.answer = { type: 'string', enum: [''] };
      return schema;
    },
    /** One slide's notes from a fresh copy of the guide session: { type: 'setNotes', text }, or null (no notes came back, an error, or Stop). */
    async askOne(base, prompt, schema, signal) {
      const session = typeof base.session.clone === 'function' ? await base.session.clone({ signal }) : base.session;
      try {
        const answer = await session.prompt(prompt, { responseConstraint: schema, signal });
        const checked = aiValidateActions((aiParseJson(answer) || {}).actions, { targets: [] });
        return checked.ok.find(action => action.type === 'setNotes') || null;
      } catch (error) {
        return null;   // (Stop, or no answer for this slide: the others still come)
      } finally {
        if (session !== base.session) runSafely('ai session', () => session.destroy());
      }
    },
  };
