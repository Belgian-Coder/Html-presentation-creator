//@ Section 17: aiAssistant continued: the answer's schema, the model's turns, the answer checked and fixed, translation, whole blocks, layouts and timing plans.
//@ inside: const aiAssistant = { ... } (from 17-editor-ai-assistant-ask-2)
//@ uses: aiNamedIndexes, aiNamedTargets, aiAbsentTargets, aiTargetFacts, aiTargetName, aiTrimToAsked, onDeviceAI, aiFailedText, editor, editorLanguages, translationMarks, machineTranslation, deckLanguages, ui, countText, runSafely, LANGUAGE_NAMES, aiParseJson, aiWordCount, AI_LANGUAGE_ENGLISH, aiActionsFor, aiUnderstood, aiRequestLanguage, aiIsQuestion, aiWantsIdeas, aiWantsEvery, aiTotalSeconds, aiScaleTimes, aiCapLengths, aiDropTitleClicks, aiRewriteTuple, aiCutAnswer, localAI (from 17-editor-ai-requests, 17-editor-ai, 17-editor-core-editor, 03-helpers, 04-texts, 04b-languages, 17-editor-ai-rows, 17-editor-languages, 17-editor-translate-run)
//@ where: editor-only
    /** The answer's JSON schema: only the kinds the request asks for, only the ids on the slide, lengths capped for the browser's model; for the local model, a rewrite of the selection or of every text is one fixed rewrite per text. */
    schemaFor(base, kinds, ctx) {
      const named = ctx.named && ctx.named.length && kinds.length === 1 && kinds[0] === 'rewrite' ? ctx.named : null;   // (round 244: the texts the request names, the only targets)
      const schema = aiAssistantSchema(base.layouts, kinds.length ? kinds : ['rewrite'], named || ctx.known.targets.concat(ctx.known.blocks || []));
      if (base.provider === 'builtin') aiCapLengths(schema);   // (the browser's model has no answer limit: caps on each text keep it from running on until its quota is gone)
      if (ctx.closing) schema.properties.actions.items.properties.layout.enum = AI_CLOSING_LAYOUTS.filter(name => base.layouts.includes(name));   // (round 253: a closing slide: only the layouts that close a talk)
      if (!kinds.length) schema.properties.actions.maxItems = 0;   // (a question or ideas: an answer, no change)
      else {
        schema.properties.actions.minItems = 1;   // (a change was asked for: at least one action, not only words)
        if (base.provider === 'local') schema.properties.answer = { type: 'string', enum: [''] };   // (a change has no answer: the local model wrote the slide out again there, which doubled its time)
        if (ctx.picked && ctx.known.targets.length === 1 && kinds.length === 1) schema.properties.actions.maxItems = 1;   // (one selected text, new words for it: one answer, not a list of tries)
        if (base.provider === 'local' && kinds.length === 1 && kinds[0] === 'rewrite' && (ctx.picked || aiWantsEvery(ctx.request)) && ctx.known.targets.length && ctx.known.targets.length <= 8) aiRewriteTuple(schema, ctx.known.targets);   // (new words for the selection or for every text: one rewrite each, in order, nothing left out; the local model's grammar takes a tuple)
        else if (named && base.provider === 'local' && named.length <= 8) aiRewriteTuple(schema, named);   // (round 244: one rewrite for each named text, nothing else)
        else if (named) schema.properties.actions.maxItems = named.length;
      }
      return schema;
    },
    /** Round 244: the ids (t0, t1…) of the texts a request names ("the title", "point 2", in English, Dutch or French), for a request about the slide without a selection; [] when it names none, every text, or a text the slide does not have. */
    namedIds(ctx) {
      if (ctx.picked || ctx.scope === 'deck' || !ctx.scene || aiWantsEvery(ctx.request)) return [];
      const all = this.textsOf(ctx.scene), facts = ctx.elements.map(element => aiTargetFacts(element, ctx.scene, all));
      return aiNamedIndexes(aiNamedTargets(ctx.request), facts).map(at => ctx.known.targets[at]).filter(Boolean);
    },
    /** Round 245: the texts a request about the slide names that the slide does not have ("point 2" on a slide with one point); [] when it names none, or for a selection, the deck or every text. */
    absentNamed(ctx) {
      if (!ctx || ctx.picked || ctx.scope === 'deck' || !ctx.scene || aiWantsEvery(ctx.request || '')) return [];
      const all = this.textsOf(ctx.scene);
      return aiAbsentTargets(aiNamedTargets(ctx.request || ''), (ctx.elements || []).map(element => aiTargetFacts(element, ctx.scene, all)));
    },
    /** Asks the session with the schema `whole` (or the one given to that ask) and checks each answer: { ask(text, schema?) -> { ok, rejected, message, answer }, timedOut() }; the browser's model gets one deadline of 90 s for the whole question, the local model stops when it goes quiet (localAI.answer). */
    modelAsker(session, whole, ctx, provider, signal) {
      const deadline = provider === 'builtin' && typeof AbortSignal.any === 'function' && typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(90000) : null;   // (the asks, the once more and the fix rounds together)
      let timedOut = false;
      const ask = async (text, only) => {
        let answer = '', schema = only || whole;
        if (timedOut) return { ok: [], rejected: [], message: '', answer: '' };   // (the time is up: no more rounds)
        try { answer = await session.prompt(text, { responseConstraint: schema, signal: deadline ? AbortSignal.any([signal, deadline]) : signal }); }   // (the browser's model has no answer limit and can loop until its quota is gone, minutes later: a question gets 90 s, then counts as no answer)
        catch (error) { if (signal.aborted || !error || error.name !== 'TimeoutError') throw error; timedOut = true; }   // (also the local model that stopped writing: no answer, said as a time-out)
        const parsed = aiParseJson(answer) || aiCutAnswer(answer) || {};   // (an answer cut off at the token limit: its words are still shown)
        return Object.assign(aiValidateActions(parsed.actions, ctx.known), { message: String(parsed.message || ''), answer: String(parsed.answer || '').trim() });
      };
      return { ask, timedOut: () => timedOut };
    },
    /** The first prompt: the context, the request, its language and the slide's, and what kind of answer it wants. */
    firstPrompt(ctx, request, language, typed) {
      const typedName = typed ? AI_LANGUAGE_ENGLISH[typed] : '', slideName = AI_LANGUAGE_ENGLISH[language.code] || language.name;
      const told = typedName && typed !== language.code ? '\n(The request is in ' + typedName + ', the slide in ' + slideName + ': write every text for the slide' + (aiActionsFor(request, ctx.scope).includes('setNotes') ? ', and the speaker notes,' : '') + ' in ' + slideName + ', not in ' + typedName + '.)' : language.ask !== language.code ? '\n(Write the slide texts in ' + language.name + '.)' : typed !== language.code && !aiIsQuestion(request) && !aiWantsIdeas(request) ? '\n(Write every text for the slide in ' + slideName + ', whatever language the request is in.)' : '';   // (a request whose language the little words do not tell: still the slide's language; a question or a list of ideas is answered in the panel, not on the slide)
      return ctx.text + '\n\nRequest' + (typedName ? ' (in ' + typedName + '; write "message" and "answer" in ' + typedName + ')' : '') + ': ' + request + told + (aiIsQuestion(request) ? '\n(This is a question: answer it in "answer", with the menu path; no actions.)' : aiWantsIdeas(request) ? '\n(Write all the ideas asked for in "answer", each idea on its own line; no actions.)' : '');
    },
    /** The checked answer made whole: only as many new slides as asked and no repeated new points, no click on the title unless asked, blocks, times that add up, a planned time from the notes when one was asked for and none came, the place a new slide goes when the request names one, no reply in another language. */
    finishAnswer(answer, kinds, ctx, typed) {
      answer.ok = this.fitTimes(this.wholeBlocks(aiDropTitleClicks(aiTrimToAsked(answer.ok, ctx.request), ctx.known.titles, ctx.request, ctx.steps), ctx.request, ctx), ctx.request, ctx);   // (round 242: one slide when one is asked, no repeated new points)   // (a click on the title nobody asked for goes: the title shows with the slide)
      if (kinds.includes('setTime') && ctx.scope !== 'deck' && !answer.ok.some(action => action.type === 'setTime')) {   // (the time it takes to say the notes, as a speaker does at about 130 words a minute)
        const words = aiWordCount((answer.ok.find(action => action.type === 'setNotes') || {}).text || ctx.notes || '');
        if (words) answer.ok.push({ type: 'setTime', slide: '', seconds: Math.max(15, Math.round((words * 60 / 130 + 5) / 5) * 5) });
      }
      const scenes = editor.modelScenes(), asked = aiUnderstood.placeFor(ctx.request);
      const where = asked && asked.chapter && !asked.slide ? aiChapterEndPlace(asked, scenes.map(scene => ({ chapter: scene.getAttribute('data-title') || scene.getAttribute('data-name') || '', backup: scene.hasAttribute('data-backup') })), scenes.indexOf(editor.selected) + 1) : asked;   // (round 254: "at the end of chapter 2": after its last slide)
      if (where && where.chapter && !where.slide && where.missing && answer.ok.some(action => action.type === 'addSlide' || action.type === 'suggestChart')) answer.message = ui('ai.chapterMissing', { number: where.chapter, count: where.count }) + (answer.message ? ' ' + answer.message : '');
      const place = where && !where.here && !where.end && !(where.chapter && !where.slide) ? where : null, added = answer.ok.filter(action => action.type === 'addSlide' || action.type === 'suggestChart');   // (round 254: "at the end", or the place the chips set)
      if (place && added.length && place.slide > scenes.length) answer.message = ui(aiSlideMissingKey(scenes.length, true), { number: place.slide, count: scenes.length }) + (answer.message ? ' ' + answer.message : '');   // (round 252: "after slide 99" is said, not dropped in silence)
      else if (place) added.forEach(action => { if (place.after) action.at = scenes[place.after - 1].getAttribute('data-name'); else action.first = true; });   // (round 251: "after slide 3": the new slide goes there, not after the current one; round 252: "before slide 1": at the start)
      else if ((ctx.closing && !(where && where.here)) || (where && where.end)) { const last = scenes.filter(scene => !scene.hasAttribute('data-backup')).pop(); if (last) added.forEach(action => { action.at = last.getAttribute('data-name'); }); }   // (round 253: a closing slide goes at the end, before the backup slides)
      if (typed && answer.message && aiRequestLanguage(answer.message) && aiRequestLanguage(answer.message) !== typed) answer.message = '';   // (a reply in another language than the request's: the panel's own words instead)
      return answer;
    },
    /** Round 250: the rows of a slide's translation that a request names (the title, point 2, the notes); all of `rows` when it names none. */
    namedRows(rows, ctx, request) {
      const notes = /(?<![\p{L}])(?:notes?|notities|sprekersnotities)(?![\p{L}])/iu.test(String(request || '')), ids = this.namedIds(Object.assign({}, ctx, { request, scope: 'slide' }));
      if (!ids.length && !notes) return aiNamedTargets(request).some(item => item.kind === 'title' && !item.number) ? rows.filter(row => row.kind === 'title') : rows;   // ("the title" on a slide without a heading: the slide's title only)
      const elements = ids.map(id => ctx.elements[Number(id.slice(1))]).filter(Boolean);
      return rows.filter(row => (notes && row.kind === 'notes') || elements.some(element => element === row.element || element.contains(row.element)));
    },
    /** Translates the texts of the scope, the app driving it: one text a request, placeholders and file names masked and put back, the result a change per slide (nothing is written until Apply). */
    async translate(target, scope, run) {
      const { say, signal } = run, source = editorLanguages.originalCode().split('-')[0], name = AI_LANGUAGE_ENGLISH[target] || LANGUAGE_NAMES[target] || target;
      if (target === source) { say(ui('ai.translateSame', { language: name })); return; }
      const listed = editorLanguages.nearCode(target);   // (a deck with nl-be takes its Dutch there)
      const model = await this.readModel();
      if ((onDeviceAI.usingLocal() || !onDeviceAI.has('translator')) && (model.state === 'unavailable' || (model.state === 'not-set-up' && model.provider === 'local'))) { say(model.reason || ui('editor.aiUnavailable')); return; }   // (no translator and no model to ask: said, not "nothing came back")
      if (run.point && !(run.pick && run.pick.scene === editor.selected)) { say(ui('ai.pointGone')); return; }
      const ctx = this.context(scope, '', run.pick);
      let rows = aiPickRows(editorLanguages.rows().filter(row => !row.wordless), scope, ctx.scene, ctx.picked);
      const absent = scope === 'slide' && !ctx.picked ? this.absentNamed(Object.assign({}, ctx, { request: run.request, scope: 'slide' })) : [];   // ("translate point 7" on a slide with two points: said, the other texts stay)
      if (absent.length) { say(ui('ai.noSuchText', { name: absent.map(aiAbsentName).join(', ') })); return; }
      if (scope === 'slide' && !ctx.picked) rows = this.namedRows(rows, ctx, run.request);   // (round 250: "Zet de titel in het Frans": the title only)
      if (scope !== 'selection') rows = rows.filter(row => /^(missing|outdated)$/.test(translationMarks.status(row.element, listed)));   // (what is translated, and unchanged since, stays)
      if (!rows.length) { say(ui('ai.translateNothing', { language: name })); return; }
      const known = new Map();
      const translateText = async text => {
        if (!known.has(text)) {
          const masked = aiMaskPlaceholders(text);
          let back = null;
          const same = answer => !!answer && answer.text.trim().toLowerCase() === String(text).trim().toLowerCase() && /\p{L}{3}/u.test(text);   // (round 243: the words given back untranslated)
          for (let attempt = 0; attempt < 2 && !(back && back.ok && back.text && !same(back)); attempt++) {   // (a model may lose a mark or answer with the words it was given once: one more try, then the text is left)
            const raw = String(await onDeviceAI.translate(masked.text, source, target, { signal, chosen: true, onProgress: share => say(ui('ai.downloadingShare', { percent: Math.round(share * 100) })) })).trim();
            back = aiRestorePlaceholders(raw, masked.tokens);
          }
          if (!back.ok || !back.text) throw new Error(ui('ai.translateLost'));
          known.set(text, back.text);
        }
        return known.get(text);
      };
      const slides = new Map();
      let done = 0, failed = 0, firstError = null;
      for (const row of rows) {
        if (signal.aborted) throw new DOMException('Stopped', 'AbortError');
        say(ui('ai.translating', { number: done + failed + 1, count: rows.length, language: name }));
        try {
          const words = deckLanguages.readUnit(row.element), path = aiPathIn(row.scene, row.element), old = deckLanguages.translationOf(row.element, listed);   // (the words as they are when the translation starts: Apply checks they are still these; round 243: the translation it replaces, shown struck through)
          const value = await machineTranslation.part(row, translateText, listed);
          if (!value) continue;
          if (!slides.has(row.scene)) slides.set(row.scene, []);
          slides.get(row.scene).push({ path, kind: row.kind, value, words, old: old === null ? '' : old });
          done++;
        } catch (error) {
          if (error && error.name === 'AbortError') throw error;
          failed++;
          firstError = firstError || error;
        }
      }
      if (signal.aborted) throw new DOMException('Stopped', 'AbortError');   // (Stop or a newer question during the last text: no proposal)
      if (!done && firstError) { say(aiFailedText(firstError)); return; }   // (nothing came back: the first reason, not "nothing to do")
      const what = scope === 'selection' && ctx.scene ? Array.from(new Set(rows.map(row => aiTargetName(aiTargetFacts(row.element, ctx.scene, this.textsOf(ctx.scene)))).filter(Boolean))) : [];   // (round 244: a selected text is named, "Point 1", not the chapter)
      const actions = Array.from(slides.entries()).map(([scene, items]) => Object.assign({ type: 'translateSlide', language: listed, name, slide: scene.getAttribute('data-name'), title: editorLanguages.headingOf(scene) || scene.getAttribute('data-name'), items }, what.length && what.length <= 2 ? { what: what.join(', ') } : {}));   // (the slide by its own heading: the slides of a chapter share a title)
      this.result = { actions, rejected: [], message: '', ctx, source };
      say(done ? countText(done, 'ai.translateDoneOne', 'ai.translateDone', { language: name }) + (failed ? ' ' + countText(failed, 'ai.translateFailedOne', 'ai.translateFailed') : '') : ui('ai.assistantNothing'));
      this.drawActions();
    },
    /** A new slide whose layout has more or fewer places than the texts the model wrote gets the first offered layout (layoutsFor, best fit first) whose places they fill exactly, else a title and a list ("points"), so no example words are left on it; a slide without a title takes its first text as the title. */
    fitLayouts(actions, ctx) {
      const offered = (String(ctx.text).split('\nLayouts for a new slide:\n')[1] || '').split('\n').map(line => (/^- ([a-z0-9-]+)/.exec(line) || [])[1]).filter(Boolean);
      const fits = action => { let made = null; runSafely('ai layout', () => { made = this.buildSlide(action); }); return !!made && !made.left && !made.extra; };
      return actions.map(action => {
        if (action.type === 'addSlide' && !action.title && action.texts.length > 1) action = Object.assign({}, action, { title: action.texts[0], texts: action.texts.slice(1) });   // (a slide needs a title: the first text is it)
        if (action.type !== 'addSlide' || !this.templateOf(action.layout) || fits(action)) return action;
        const name = offered.concat(['points']).find(each => each !== action.layout && fits(Object.assign({}, action, { layout: each })));   // ("points", a title and a list, takes any number of texts)
        return name ? Object.assign({}, action, { layout: name }) : action;
      });
    },
    /** Click steps on one text of a column (or card) become the whole column's, when the request speaks of columns, cards or blocks and the model named one text of each. */
    wholeBlocks(actions, request, ctx) {
      if (!ctx.blocks || !ctx.blocks.length || !/(?<![\p{L}])(?:columns?|kolom\p{L}*|colonnes?|cards?|kaart\p{L}*|cartes?|blocks?|blok\p{L}*|blocs?|groups?|groep\p{L}*|groupes?|sections?)(?![\p{L}])/iu.test(String(request || ''))) return actions;
      const clicks = actions.filter(action => action.type === 'setClick' && action.target[0] === 't');
      const blockOf = action => ctx.blocks.findIndex(block => block.contains(ctx.elements[Number(action.target.slice(1))]));
      const seen = clicks.map(blockOf);
      if (!clicks.length || seen.includes(-1) || new Set(seen).size !== seen.length) return actions;   // (two texts of one block: the model meant them one by one)
      return actions.map(action => clicks.includes(action) ? Object.assign({}, action, { target: 'b' + (blockOf(action) + 1) }) : action);
    },
    /** The planned times of a timing plan made to add up to the total the request names ("a 10-minute talk"): the model guesses the shares, the app does the sum. */
    fitTimes(actions, request, ctx) {
      const total = aiTotalSeconds(request), times = actions.filter(action => action.type === 'setTime');
      if (!total || times.length < 2) return actions;
      const current = ctx.scene ? ctx.scene.getAttribute('data-name') : '', named = [];
      times.forEach(action => { const slide = action.slide || current; if (!named.some(item => item.slide === slide)) named.push({ slide, seconds: action.seconds }); });   // (the current slide named and unnamed is one slide)
      const live = aiSlideOfRequest(request, []) ? [] : editor.presentedScenes().map(scene => scene.getAttribute('data-name'));   // (slides named by number: the total is theirs alone)
      live.filter(name => !named.some(item => item.slide === name)).forEach(name => { const scene = this.sceneNamed(name); named.push({ slide: name, seconds: Number(scene && scene.getAttribute('data-estimate')) || 30 }); });   // (a slide the plan left out keeps its share)
      const fitted = aiScaleTimes(named, total);
      return actions.filter(action => action.type !== 'setTime').concat(fitted.map(item => ({ type: 'setTime', slide: item.slide, seconds: item.seconds })));
    },
    /** A timing plan made by the app: every slide shown in the talk gets a share of `total` seconds by what it has to say (its words, its notes, its clicks); the result is a proposal. */
    planTimes(total, say) {
      const live = editor.presentedScenes();
      const times = live.map(scene => {
        const notes = speakerNotesOf(scene), words = aiWordCount(scene.textContent) - aiWordCount(notes ? notes.textContent : '');
        return { slide: scene.getAttribute('data-name'), seconds: 10 + words * 0.4 + aiWordCount(notes ? notes.textContent : '') * 0.6 + scene.querySelectorAll('[data-reveal-step]').length * 2 };
      });
      const ctx = this.context('deck', '');
      this.result = { actions: aiScaleTimes(times, total).map(item => ({ type: 'setTime', slide: item.slide, seconds: item.seconds })), rejected: [], message: '', ctx, scope: 'deck' };
      const minutes = Math.round(total / 6) / 10;
      say(ui('ai.planMade', { time: total < 60 ? ui('ai.planSeconds', { count: total }) : ui(minutes === 1 ? 'ai.planMinuteOne' : 'ai.planMinutes', { count: minutes }), count: live.length }));
      this.drawActions();
      this.signature = ''; this.refresh();   // (the scope chip says Whole talk while the plan is on show)
    },
