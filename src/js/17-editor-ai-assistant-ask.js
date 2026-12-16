//@ Section 17: aiAssistant continued: asking: layouts that fit, the guide session, the context, the self-check, ask in named steps.
//@ inside: const aiAssistant = { ... } (from 17-editor-ai-assistant-panel)
//@ uses: onDeviceAI, aiFailedText, aiOptionsFor, aiBaseLanguage, aiLanguageCheckable, aiWriting, aiRangeAt, aiDeck, outlineSlides, themeLibrary, editor, editorCanvas, editorTools, editorLanguages, editorRoutes, translationMarks, machineTranslation, deckLanguages, slideWordsHtml, motion, playAgain, isTabStop, uiIcon, escapeHtml, ui, showToast, countText, runSafely, LANGUAGE_NAMES, aiParseJson, aiWordCount, aiModelInfoOf, AI_LANGUAGE_ENGLISH, editorCommands, MENUS, MENU_OF, COMMAND_WORDS, aiActionsFor, aiAsksNewSlide, aiRequestLanguage, aiIsQuestion, aiWantsIdeas, aiWantsShorter, aiWantsEvery, aiKeepsLength, aiAsksTiming, aiTotalSeconds, aiScaleTimes, aiAnswerLines, aiHelpItems, aiCapLengths, aiPlansTalk, aiDropTitleClicks, aiRewriteTuple, aiTextLanguage, aiAnswerLanguage, aiRedoTargets, aiMergeRewrites, aiCutAnswer, aiRangeAt, CONFIG, deckLanguages, localAI (from 17-editor-ai-requests, 17-editor-ai, 17-editor-ai-writing, 17-editor-ai-deck, 17-editor-outline-pictures, 13-themes, 17-editor-core-editor, 17-editor-core, 18-editor-canvas, 19-tools-animations-2, 03-helpers, 04-texts, 03c-interface, 04b-languages, 20c-commands-menu-table, 16-model-helpers, 17-editor-ai-text, 17-editor-languages, 17-editor-routes, 17-editor-translate-run, 05-sync, 03b-icons, 17-editor-ai-local, 20c-commands-menus, 17-editor-ai-assistant, 01-config)
//@ where: editor-only
    /** The layouts of + New slide: [{ name, category, keywords (the first six), words (all its search words) }] (their data-category and data-keywords). */
    layoutInfo() {
      return editor.layoutScenes().map(scene => ({ name: String(scene.getAttribute('data-name') || '').replace(/^template-/, ''), category: scene.getAttribute('data-category') || '', keywords: String(scene.getAttribute('data-keywords') || '').split(/\s+/).slice(0, 6).join(' '), words: scene.getAttribute('data-keywords') || '' })).filter(item => item.name);
    },
    /** The few layouts whose search words (in English, Dutch and French) fit the request best, with the places a new slide fills, as lines for the model (the guide holds no layout list: it stays short). */
    layoutsFor(request, closing) {
      if (closing) return this.layoutInfo().filter(item => AI_CLOSING_LAYOUTS.includes(item.name)).map(item => { const places = this.textsOf(this.templateOf(item.name)).map(element => /^H[1-6]$/.test(element.tagName) ? 'title' : element.tagName === 'LI' ? 'point' : 'text'); return '- ' + item.name + ': ' + places.length + ' places (' + places.join(', ') + ')'; }).join('\n');   // (round 253: a closing slide: only the layouts that close a talk)
      const asked = new Set((String(request || '').toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter(word => word.length > 3).map(word => word.slice(0, 5)));
      const scored = this.layoutInfo().map((item, at) => ({ item, at, score: (item.words.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter((word, index, all) => all.indexOf(word) === index && asked.has(word.slice(0, 5))).length }));
      const placesOf = item => { const template = this.templateOf(item.name); return template ? this.textsOf(template).map(element => /^H[1-6]$/.test(element.tagName) ? 'title' : element.tagName === 'LI' ? 'point' : 'text') : []; };
      const fits = item => { const count = placesOf(item).length; return count >= 2 && count <= 9; };   // (a layout of many places is seldom filled well by a small model: not offered, still allowed)
      const best = scored.filter(entry => entry.score > 0 && fits(entry.item)).sort((x, y) => y.score - x.score || x.at - y.at).slice(0, 5).map(entry => entry.item);
      ['title-bullets', 'cards', 'compare'].forEach(name => { const item = scored.find(entry => entry.item.name === name); if (item && fits(item.item) && !best.includes(item.item) && best.length < 7) best.push(item.item); });   // (the everyday ones are always offered)
      return best.map(item => { const places = placesOf(item); return '- ' + item.name + (item.category ? ' (' + item.category + ')' : '') + ': ' + places.length + ' places (' + places.join(', ') + ')'; }).join('\n');
    },
    /** The language to write in: its code, and whether the model takes it (else it is asked in English and told the language). */
    async languageOf() {
      const code = onDeviceAI.language();
      const direct = code === 'en' || (await onDeviceAI.check('prompt', code)) !== 'unavailable';
      return { code, ask: direct ? code : 'en', name: aiWriting.languageName() };
    },
    /** The session with the guide (made once per language; its layouts are all the names an addSlide may use). Needs a click for a download. */
    async baseSession(language, hooks) {
      const provider = onDeviceAI.usingLocal() ? 'local' : 'builtin', short = provider === 'local' && await localAI.onCpu();   // (round 250: on the processor, a short guide)
      const key = provider + ' ' + language.ask + ' ' + language.name + (short ? ' short' : '');
      if (this.base && this.base.key === key) return this.base;
      if (this.base) runSafely('ai session', () => this.base.session.destroy());
      this.base = null;
      const options = aiOptionsFor('prompt', language.ask);
      const layouts = this.layoutInfo();
      const info = () => ({ language: language.name, layouts: [], themes: themeLibrary.names().slice(0, 12), short });   // (the layouts that fit come with each request: layoutsFor)
      const session = await onDeviceAI.create('prompt', Object.assign({}, options, { onProgress: hooks.onProgress, initialPrompts: [{ role: 'system', content: aiAssistantGuide(info()) }] }));
      this.base = { key, provider, session, short, layouts: layouts.map(item => item.name) };
      return this.base;
    },
    /** Lets go of the guide session when the other model (Chrome's or the local one) is chosen now. */
    dropStaleBase() {
      if (!this.base || this.base.provider === (onDeviceAI.usingLocal() ? 'local' : 'builtin')) return;
      runSafely('ai session', () => this.base.session.destroy());
      this.base = null;
    },
    /** The texts of a model slide the assistant may change: each text of the Translations list (a heading, a point, a label, an eyebrow; formatting inside stays one text). */
    textsOf(scene) {
      let units = [];
      runSafely('ai texts', () => { units = editorLanguages.unitsOf(scene).filter(unit => unit.kind === 'text' && /[\p{L}\p{N}]/u.test(unit.element.textContent) && !unit.element.closest('table, .chart')).map(unit => unit.element); });
      return units.length ? units : aiWriting.textsOf(scene);
    },
    /** The language the canvas shows ('' : the original). */
    shownCode() { let code = ''; runSafely('ai language', () => { code = editorLanguages.code() || ''; }); return code; },
    /** The words of a model text as the canvas shows them: its translation when the canvas shows one and the text has one. */
    wordsOf(element, code) {
      const shown = code ? deckLanguages.translationOf(element, code) : null;
      if (shown === null) return element.textContent;
      if (element.matches('aside.speaker-notes')) return editorLanguages.noteLines(shown).join('\n');
      const box = document.createElement('template');
      box.innerHTML = shown;
      return box.content.textContent;
    },
    /** What the model is told about the deck now, and what the answer may point to. `request`: the words typed (their language, a question's menu items); `chosen`: the selection the question began with (else the one now); `at`: another slide than the open one (Proofread every slide). */
    context(scope, request, chosen, at) {
      const scene = at || editor.selected, scenes = editor.modelScenes(), code = this.shownCode(), own = chosen || this.pick;
      const pick = scope === 'selection' && own && own.scene === scene ? own : null;   // (selection: only the texts inside what is picked)
      const all = scene ? this.textsOf(scene) : [];
      const elements = all.filter(element => !pick || pick.elements.some(item => item === element || item.contains(element) || element.contains(item)));
      const targets = elements.map((element, at) => 't' + at);
      const holder = element => { const step = element.closest('[data-reveal-step]'); return step && scene.contains(step) ? step : null; };
      const pool = all.filter(element => !element.matches('h1, h2') && !element.closest('.eyebrow'));
      const blockOf = element => { let block = element; for (let node = element.parentElement; node && node !== scene; node = node.parentElement) { if (pool.every(other => node.contains(other))) break; block = node; } return block; };   // (the biggest part around it that does not hold all the slide's texts: a column, a card)
      const blocks = [];
      elements.forEach(element => { const block = blockOf(element); if (block !== element && elements.filter(other => block.contains(other)).length > 1 && !blocks.includes(block)) blocks.push(block); });
      const notesOf = each => { const aside = each.querySelector(':scope > aside.speaker-notes'); return aside ? this.wordsOf(aside, code) : ''; };
      const slideLanguage = AI_LANGUAGE_ENGLISH[aiBaseLanguage(onDeviceAI.language() || 'en')] || 'English';
      const slide = { name: scene ? scene.getAttribute('data-name') : '', title: scene ? editorLanguages.titleOf(scene) : '', seconds: scene ? Number(scene.getAttribute('data-estimate')) || 0 : 0, language: slideLanguage,
        texts: elements.map((element, at) => ({ id: targets[at], block: blocks.includes(blockOf(element)) ? 'b' + (blocks.indexOf(blockOf(element)) + 1) : '', text: this.wordsOf(element, code), step: holder(element) ? holder(element).getAttribute('data-reveal-step') : '', effect: holder(element) ? holder(element).getAttribute('data-reveal-effect') || '' : '' })),
        notes: scene && !(pick && !/(?<![\p{L}])(?:notes?|notities|sprekersnotities|orateur)/iu.test(String(request || ''))) ? notesOf(scene) : '' };   // (a selected text: its words only, not the notes, unless notes are asked for)
      let text = scope === 'deck' ? aiOutlineContext(editor.presentedScenes(scenes).map(each => ({ name: each.getAttribute('data-name'), title: editorLanguages.titleOf(each), seconds: Number(each.getAttribute('data-estimate')) || 0, words: aiWordCount(notesOf(each)) })), slide.name) + '\n' + aiSlideContext(Object.assign({}, slide, { texts: slide.texts.slice(0, 3) })) : aiSlideContext(slide);
      text = 'The deck has ' + scenes.length + ' slides' + (scene ? '; this is slide ' + (scenes.indexOf(scene) + 1) : '') + '.\n' + text;   // (not in the guide: the guide stays the same while the deck is edited)
      if (pick) text += '\nSelected: ' + targets.join(', ') + ' (the person selected ' + (targets.length === 1 ? 'this text' : 'these texts') + '). Change only ' + (targets.length === 1 ? 'it' : 'them') + '.';
      const kinds = aiUnderstood.kindsFor(request, scope), fixed = aiUnderstood.routeOf(request);   // (round 254: a corrected route's kinds)
      const closing = kinds.includes('addSlide') && (fixed ? !!fixed.closing : aiClosingAsked(request) && !(aiNewSlidePlace(request) || {}).chapter);   // (round 254: "at the end of chapter 2" closes no talk)
      if (kinds.includes('addSlide')) text += '\nLayouts for a new slide:\n' + this.layoutsFor(request, closing);
      if (closing && scope !== 'deck') text += '\n' + aiOutlineContext(editor.presentedScenes(scenes).map(each => ({ name: each.getAttribute('data-name'), title: editorLanguages.titleOf(each) })), '') + '\nThe new slide closes the talk: write a call to action for the topic of the deck above (what the audience does next), not the texts of the current slide.';   // (round 253: a closing slide is about the whole talk)
      if (kinds.includes('setClick') && blocks.length) text += '\nTo show a whole block (' + blocks.map((block, at) => 'b' + (at + 1)).join(', ') + ') on one click, give the block as the target of one setClick.';
      if (aiIsQuestion(request)) {
        const items = aiHelpItems(this.helpIndex(), request, this.base && this.base.short ? 5 : 12);   // (round 250: fewer on the processor)
        if (items.length) text += '\nMenu items of the editor that may answer the question:\n' + items.map(item => '- ' + item.path).join('\n');
      }
      return { text, scene, code, closing, notes: slide.notes, picked: pick ? pick.elements : null, elements, blocks, texts: slide.texts.map(item => item.text), steps: slide.texts.map(item => item.step), known: { translated: !!code, layouts: this.base ? this.base.layouts : [], targets: scope === 'deck' ? targets.slice(0, 3) : targets, headings: targets.filter((id, at) => elements[at].matches('h1, h2, h3, h4, h5, h6') && !elements[at].closest('li')), titles: targets.filter((id, at) => (elements[at].matches('h1, h2') && !elements[at].closest('li')) || !!elements[at].closest('.eyebrow')), lastPoint: targets.filter((id, at) => !!elements[at].closest('li')).pop() || '', blocks: scope === 'deck' ? [] : blocks.map((block, at) => 'b' + (at + 1)), slides: scenes.map(each => each.getAttribute('data-name')), slideCount: scenes.length, languages: ['nl', 'fr', 'en'] } };
    },
    /** Every command of the menu bar with its place ("File › Share and export… › Print or save as PDF…") and its search words: [{ path, words }] (made once). */
    helpIndex() {
      if (this.helpItems) return this.helpItems;
      const items = [], label = id => { const command = editorCommands.commandById(id); return command ? ui(command[1]) : ''; };
      const walk = (rows, trail) => rows.forEach(row => {
        if (Array.isArray(row)) walk(row[1], trail.concat(ui(row[0])));
        else if (typeof row === 'string' && row !== '-' && label(row)) items.push({ id: row, path: trail.concat(label(row)).join(' › '), words: (COMMAND_WORDS[row] || '') });
      });
      runSafely('ai help', () => MENUS.forEach(([, name, rows]) => walk(rows, [ui(name)])));
      runSafely('ai help', () => {   // (what only Share and export reaches: listed under it)
        const share = items.find(item => item.id === 'share-export');
        Object.keys(MENU_OF).filter(id => MENU_OF[id] === 'file' && !items.some(item => item.id === id) && label(id)).forEach(id => items.push({ id, path: (share ? share.path : ui('menu.file')) + ' › ' + label(id), words: COMMAND_WORDS[id] || '' }));
      });
      return (this.helpItems = items);
    },

    /* ---- Off-screen checks of a proposal ---- */
    /** A layout of + New slide by name (its model template), or null. */
    templateOf(name) { return editor.templateScenes().find(scene => scene.getAttribute('data-name') === 'template-' + name) || null; },
    /** A new slide as an addSlide or suggestChart asks, built off the slide list (its places filled): { scene, left } (left: example texts not filled). */
    buildSlide(action) {
      const template = action.type === 'addSlide' ? this.templateOf(action.layout) : null;
      if (!template) {
        const lines = action.type === 'suggestChart' ? ['## ' + (action.title || ui('ai.chartTitle')), 'layout: chart'].concat(action.data.map(row => '- ' + row.label + ': ' + row.value))
          : ['## ' + (action.title || action.texts[0] || ''), 'layout: ' + action.layout].concat(action.texts.map(item => '- ' + item));
        const slide = outlineSlides.parse(lines.join('\n')).slides.find(each => each.kind !== 'chapter') || outlineSlides.parse(lines.join('\n')).slides[0];
        return slide ? { scene: outlineSlides.build(slide), left: 0 } : null;
      }
      const scene = editor.model.importNode(template, true);
      scene.removeAttribute('data-category'); scene.removeAttribute('data-keywords');
      const places = this.textsOf(scene), heading = places.find(element => element.matches('h1, h2'));
      const words = action.texts.slice();
      if (heading && action.title) heading.textContent = action.title;
      places.filter(element => element !== heading || !action.title).forEach((element, at) => { if (at < words.length) { element.textContent = words[at]; element.removeAttribute('data-sample'); } });
      if (heading && action.title) heading.removeAttribute('data-sample');
      if (action.title) scene.setAttribute('data-title', action.title);
      const examples = Array.from(scene.querySelectorAll('*')).filter(element => !element.children.length && !element.closest('.speaker-notes, svg, math, script, style, .quiz-correct') && element.textContent.trim() && (element.hasAttribute('data-sample') || editorTools.isSampleText(element.textContent.trim()))).length;   // (round 242: the layout's example words the places above do not reach, such as a table's cells, are still to fill: Apply would mark them as examples)
      return { scene, left: Math.max(0, places.length - (heading && action.title ? 1 : 0) - words.length, examples), extra: Math.max(0, words.length - (places.length - (heading && action.title ? 1 : 0))) };
    },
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
        if (!point && this.routeTo(request, run)) return;   // (round 253: "slide 4" opens slide 4 first; a change of layout is Change layout's search)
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
      const words = aiRoute(request, { slides, current: scenes.indexOf(editor.selected) + 1, chosen: this.chosenScope || '', selection: !!run.pick, themes: aiEditRun.themes() }), fixed = aiUnderstood.fixedRoute(request, slides, words);
      aiUnderstood.use(request, fixed);
      const route = run.route = fixed || words;
      if (route.courtesy) { run.say(ui({ thanks: 'ai.courtesyThanks', hello: 'ai.courtesyHello' }[route.courtesy] || 'ai.courtesyOk')); return true; }   // (round 255: courtesy is answered here, the model is never asked)
      if (route.missing) { run.say(route.number ? ui('ai.slideMissing', { number: route.number, count: scenes.length }) : ui('ai.slideNameMissing', { name: route.missingName })); return true; }
      const translate = !fixed && aiTranslateTarget(request);
      if (translate) route.translate = AI_LANGUAGE_ENGLISH[translate] || LANGUAGE_NAMES[translate] || translate;
      aiUnderstood.draw(run, request, route, slides);
      if (route.command && !fixed) { aiCommands.run(route, run); return true; }   // (round 255: a plain command runs here, one undo step, no model)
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
      this.request = request; this.lastAsked = request;   // (round 260: aiLive shows no second Understood as line for it)
      this.stop();
      if (onDeviceAI.usingLocal()) runSafely('ai retry', () => localAI.retry());   // (a load that failed before is tried again: one failure never blocks every later question)
      this.pick = point ? point.pick : this.panel.contains(document.activeElement) && this.pick ? this.pick : this.readPick();   // (point and ask: the text selected when the button was pressed, always)
      const box = this.panel, controller = this.controller = new AbortController(), mine = ++this.askId;
      const progress = box.querySelector('.ai-progress'), log = box.querySelector('.ai-log'), go = box.querySelector('[data-ai="ask"]');
      const say = text => { if (this.askId === mine) progress.textContent = text; };   // (Stop clears the controller first: "Stopped." is still said; a newer question owns the line)
      const note = text => { const line = document.createElement('li'); line.textContent = text; log.appendChild(line); };
      const fromLog = !!document.activeElement && log.contains(document.activeElement);   // (round 255: a button in the conversation, such as Ask again or Forget, goes with it)
      log.innerHTML = ''; box.querySelector('.ai-actions').innerHTML = ''; this.drawApply(false); box.querySelector('.ai-changes').innerHTML = ''; this.result = null; this.applied = []; this.appliedSkipped = 0;
      const fold = box.querySelector('.ai-log-fold'); if (fold) fold.replaceWith(log);   // (round 255: the notes of the last run were folded: the new run's show as they come)
      box.querySelector('.ai-empty').hidden = true; box.classList.remove('is-fresh');
      if (document.activeElement === go || (document.activeElement && document.activeElement.matches('[data-ai-point], [data-ai="retry-named"]'))) box.querySelector('textarea').focus({ preventScroll: true });   // (a disabled button cannot keep the keyboard; round 244: nor can a point-and-ask button; round 245: nor the named Try again, which the new question takes away)
      else if (fromLog || document.activeElement === document.body) box.querySelector('textarea').focus({ preventScroll: true });   // (round 255: nor a button in the conversation, such as Ask again or Forget, which the new question clears)   // (a disabled button cannot keep the keyboard; round 244: nor can a point-and-ask button; round 245: nor the named Try again, which the new question takes away)
      go.disabled = true; box.querySelector('[data-ai="stop"]').hidden = false;
      this.drawModel(); this.drawPoint();
      const run = { request, scope: point ? 'selection' : aiChooseScope(this.chosenScope, !!this.pick, request), controller, signal: controller.signal, mine, say, note, session: null, began: Date.now(), pick: this.pick, point: point ? point.point : '' };
      clearInterval(this.ticker);
      this.ticker = setInterval(() => this.tick(run), 1000);   // (the seconds and what the model does, for a long question)
      return run;
    },
    /** The end of a question: its session goes, and Ask and Stop come back unless a newer question owns them. */
    endAsk(run) {
      const box = this.panel, stop = box.querySelector('[data-ai="stop"]');
      if (run.session && this.base && run.session !== this.base.session) runSafely('ai session', () => run.session.destroy());
      if (this.controller === run.controller) this.controller = null;
      if (this.askId === run.mine) {
        clearInterval(this.ticker); this.ticker = 0;
        const elapsed = box.querySelector('.ai-elapsed'), go = box.querySelector('[data-ai="ask"]');
        elapsed.hidden = true; elapsed.textContent = '';
        if (document.activeElement === stop) box.querySelector('textarea').focus({ preventScroll: true });   // (Stop hides: the keyboard goes to the ask field, not to the page)
        stop.hidden = true;
        if (run.signal.aborted && onDeviceAI.usingLocal() && localAI.active > 0) {   // (the local model still finishes its step in the worker: Ask waits for it, and the line says so)
          this.stopping = true;
          run.say(ui('ai.stopping'));
          localAI.idle().then(() => { this.stopping = false; this.drawPoint(); if (this.askId !== run.mine) return; go.disabled = false; run.say(run.stoppedText || ui('ai.stopped')); this.drawModel(); });
        } else go.disabled = false;
      }
      this.drawModel(); this.drawPoint();
    },
