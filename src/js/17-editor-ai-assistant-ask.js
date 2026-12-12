//@ Section 17: aiAssistant continued: asking: layouts that fit, the guide session, the context, the self-check, ask in named steps, translation, blocks, timing plans.
//@ inside: const aiAssistant = { ... } (from 17-editor-ai-assistant-panel)
//@ uses: onDeviceAI, aiFailedText, aiOptionsFor, aiBaseLanguage, aiWriting, aiRangeAt, aiDeck, outlineSlides, themeLibrary, editor, editorCanvas, editorTools, editorLanguages, editorRoutes, translationMarks, machineTranslation, deckLanguages, slideWordsHtml, motion, playAgain, isTabStop, uiIcon, escapeHtml, ui, showToast, countText, runSafely, LANGUAGE_NAMES, aiParseJson, aiWordCount, aiModelInfoOf, AI_LANGUAGE_ENGLISH, editorCommands, MENUS, MENU_OF, COMMAND_WORDS, aiActionsFor, aiAsksNewSlide, aiRequestLanguage, aiIsQuestion, aiWantsIdeas, aiWantsShorter, aiWantsEvery, aiKeepsLength, aiAsksTiming, aiTotalSeconds, aiScaleTimes, aiAnswerLines, aiHelpItems, aiCapLengths, aiPlansTalk, aiDropTitleClicks, aiRewriteTuple, aiTextLanguage, aiAnswerLanguage, aiRedoTargets, aiMergeRewrites, aiCutAnswer, aiRangeAt, CONFIG, deckLanguages, localAI (from 17-editor-ai-requests, 17-editor-ai, 17-editor-ai-writing, 17-editor-ai-deck, 17-editor-outline-pictures, 13-themes, 17-editor-core, 18-editor-canvas, 19-tools-animations-2, 03-helpers, 04-texts, 03c-interface, 04b-languages, 20c-editor-commands, 20c-commands-menu-table)
//@ where: editor-only
    /** The layouts of + New slide: [{ name, category, keywords (the first six), words (all its search words) }] (their data-category and data-keywords). */
    layoutInfo() {
      return editor.layoutScenes().map(scene => ({ name: String(scene.getAttribute('data-name') || '').replace(/^template-/, ''), category: scene.getAttribute('data-category') || '', keywords: String(scene.getAttribute('data-keywords') || '').split(/\s+/).slice(0, 6).join(' '), words: scene.getAttribute('data-keywords') || '' })).filter(item => item.name);
    },
    /** The few layouts whose search words (in English, Dutch and French) fit the request best, with the places a new slide fills, as lines for the model (the guide holds no layout list: it stays short). */
    layoutsFor(request) {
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
      const provider = onDeviceAI.usingLocal() ? 'local' : 'builtin';
      const key = provider + ' ' + language.ask + ' ' + language.name;
      if (this.base && this.base.key === key) return this.base;
      if (this.base) runSafely('ai session', () => this.base.session.destroy());
      this.base = null;
      const options = aiOptionsFor('prompt', language.ask);
      const layouts = this.layoutInfo();
      const info = () => ({ language: language.name, layouts: [], themes: themeLibrary.names().slice(0, 12) });   // (the layouts that fit come with each request: layoutsFor)
      const session = await onDeviceAI.create('prompt', Object.assign({}, options, { onProgress: hooks.onProgress, initialPrompts: [{ role: 'system', content: aiAssistantGuide(info()) }] }));
      this.base = { key, provider, session, layouts: layouts.map(item => item.name) };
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
    /** What the model is told about the deck now, and what the answer may point to. `request`: the words typed (their language, a question's menu items). */
    context(scope, request) {
      const scene = editor.selected, scenes = editor.modelScenes(), code = this.shownCode();
      const pick = scope === 'selection' && this.pick && this.pick.scene === scene ? this.pick : null;   // (selection: only the texts inside what is picked)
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
      const kinds = aiActionsFor(request, scope);
      if (kinds.includes('addSlide')) text += '\nLayouts for a new slide:\n' + this.layoutsFor(request);
      if (kinds.includes('setClick') && blocks.length) text += '\nTo show a whole block (' + blocks.map((block, at) => 'b' + (at + 1)).join(', ') + ') on one click, give the block as the target of one setClick.';
      if (aiIsQuestion(request)) {
        const items = aiHelpItems(this.helpIndex(), request, 12);
        if (items.length) text += '\nMenu items of the editor that may answer the question:\n' + items.map(item => '- ' + item.path).join('\n');
      }
      return { text, scene, code, notes: slide.notes, picked: pick ? pick.elements : null, elements, blocks, texts: slide.texts.map(item => item.text), steps: slide.texts.map(item => item.step), known: { translated: !!code, layouts: this.base ? this.base.layouts : [], targets: scope === 'deck' ? targets.slice(0, 3) : targets, headings: targets.filter((id, at) => elements[at].matches('h1, h2, h3, h4, h5, h6') && !elements[at].closest('li')), titles: targets.filter((id, at) => (elements[at].matches('h1, h2') && !elements[at].closest('li')) || !!elements[at].closest('.eyebrow')), lastPoint: targets.filter((id, at) => !!elements[at].closest('li')).pop() || '', blocks: scope === 'deck' ? [] : blocks.map((block, at) => 'b' + (at + 1)), slides: scenes.map(each => each.getAttribute('data-name')), slideCount: scenes.length, languages: ['nl', 'fr', 'en'] } };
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
      return { scene, left: Math.max(0, places.length - (heading && action.title ? 1 : 0) - words.length), extra: Math.max(0, words.length - (places.length - (heading && action.title ? 1 : 0))) };
    },
    /** The problems Check my slides would find in what the actions make: [{ action (number from 1), text }]. */
    async selfCheck(actions, ctx, language, signal) {
      const problems = [], built = [];
      const kinds = aiActionsFor(ctx.request, ctx.scope);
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
          if (!made) { problems.push({ action: at + 1, text: 'this layout could not be made' }); return; }
          if (made.left) problems.push({ action: at + 1, text: made.left + ' places of the layout are still empty: give a text for each' });
          if (made.extra) problems.push({ action: at + 1, text: made.extra + ' texts more than the layout has places: use fewer texts or another layout' });
          built.push([made.scene, at]);
        } else if (action.type === 'rewrite' && changed) {
          const element = twin(action.target), before = ctx.texts[Number(action.target.slice(1))] || '';
          if (element) element.textContent = action.text;
          const was = before.replace(/\s+/g, ' ').trim();
          if (action.text === was) problems.push({ action: at + 1, target: action.target, text: action.target + ' has the same words as before: ' + (aiWantsEvery(ctx.request) ? 'the request asks for new words for every text, so write new words for it too' : 'change them as asked, or leave this action out') });
          else if (ctx.keepLength && action.text.length > Math.ceil(was.length * 1.15) + 2) problems.push({ action: at + 1, target: action.target, text: 'the new text of ' + action.target + ' has ' + action.text.length + ' letters, the old one ' + was.length + ': keep it as short as before' });
          if (ctx.shorter && action.text.length >= was.length) problems.push({ action: at + 1, target: action.target, text: 'the new text of ' + action.target + ' has ' + action.text.length + ' letters, the old one ' + was.length + ': make it shorter, at most ' + Math.max(2, Math.floor(aiWordCount(was) * 0.75)) + ' words' });   // (a small model counts words better than letters)
        }
        const words = [action.title, action.text].concat(action.texts || []).filter(Boolean);
        words.forEach(item => { if (item.split(/\s+/).length > (action.type === 'setNotes' ? 140 : 30)) problems.push({ action: at + 1, text: 'a text has ' + item.split(/\s+/).length + ' words: make it shorter' }); });
      }));
      if (changed && actions.some(action => action.type === 'rewrite')) built.push([changed, actions.findIndex(action => action.type === 'rewrite')]);
      if (built.length) {
        const found = editorTools.measureScenes(built.map(([scene]) => scene));
        built.forEach(([scene, at]) => {
          (found.get(scene) || []).filter(finding => finding[4] === 'fit' || finding[4] === 'contrast').forEach(finding => problems.push({ action: at + 1, text: finding[4] === 'fit' ? 'a text does not fit its place on the slide: make it shorter' : 'a text is hard to read' }));
          const wordsOn = each => { const copy = each.cloneNode(true); copy.querySelectorAll('aside.speaker-notes').forEach(aside => aside.remove()); return aiWordCount(copy.textContent); };   // (the words on the slide, not its notes)
          const count = wordsOn(scene);
          if (count > editorTools.CHECK_MAX_WORDS && !(scene === changed && count <= wordsOn(shownCopy()))) problems.push({ action: at + 1, text: 'the slide has ' + count + ' words: at most ' + editorTools.CHECK_MAX_WORDS });
        });
      }
      const all = actions.map(action => [action.title, action.text].concat(action.texts || []).filter(Boolean).join(' ')).join(' ');
      if (all.length > 40 && !signal.aborted) {
        let found = null;
        if ((await onDeviceAI.check('detector')) === 'available') {   // (never a download in the middle of a check)
          try { const seen = await onDeviceAI.detect(all, { signal }); if (seen && seen.confidence > 0.7) found = aiBaseLanguage(seen.code); } catch (error) { /* no answer: the little words tell */ }
        }
        if (!found && ['nl', 'fr', 'en'].includes(language.code)) found = aiTextLanguage(all);   // (no detector, as in Firefox or with the local model alone: the little words of English, Dutch and French)
        if (found && found !== language.code) problems.push({ action: 1, text: 'the slide texts are in ' + (AI_LANGUAGE_ENGLISH[found] || found) + ', not in ' + (AI_LANGUAGE_ENGLISH[language.code] || language.name) + ': write them in ' + (AI_LANGUAGE_ENGLISH[language.code] || language.name) });
      }
      return problems;
    },

    /* ---- Asking ---- */
    /** Asks the model (or, for a translation, the translator one text at a time), checks the answer, then lists the changes. */
    async ask(request) {
      if (!this.panel) return;
      if (!request) { showToast(ui('ai.needInstruction')); return; }
      const run = this.beginAsk(request), { signal, say } = run;
      try {
        say(ui('ai.working'));
        const translateTo = aiTranslateTarget(request);
        if (translateTo) { await this.translate(translateTo, run.scope, run); return; }
        if ((run.scope === 'deck' && aiAsksTiming(request) && aiTotalSeconds(request)) || aiPlansTalk(request)) { this.planTimes(aiTotalSeconds(request), say); return; }   // (a timing plan is sums: the app makes it from what each slide has to say)
        await this.askModelFor(request, run);
      } catch (error) {
        say(signal.aborted ? ui('ai.stopped') : aiFailedText(error));
      } finally {
        this.endAsk(run);
      }
    },
    /** The start of a question: the old one stops, the panel is cleared, Ask waits and Stop shows; gives the run: { request, scope, controller, signal, mine, say, note, session }. */
    beginAsk(request) {
      this.request = request;
      this.stop();
      if (onDeviceAI.usingLocal()) runSafely('ai retry', () => localAI.retry());   // (a load that failed before is tried again: one failure never blocks every later question)
      this.pick = this.panel.contains(document.activeElement) && this.pick ? this.pick : this.readPick();
      const box = this.panel, controller = this.controller = new AbortController(), mine = ++this.askId;
      const progress = box.querySelector('.ai-progress'), log = box.querySelector('.ai-log'), go = box.querySelector('[data-ai="ask"]');
      const say = text => { if (this.askId === mine) progress.textContent = text; };   // (Stop clears the controller first: "Stopped." is still said; a newer question owns the line)
      const note = text => { const line = document.createElement('li'); line.textContent = text; log.appendChild(line); };
      log.innerHTML = ''; box.querySelector('.ai-actions').innerHTML = ''; box.querySelector('.ai-changes').innerHTML = ''; this.result = null; this.applied = [];
      box.querySelector('.ai-empty').hidden = true;
      if (document.activeElement === go) box.querySelector('textarea').focus({ preventScroll: true });   // (a disabled button cannot keep the keyboard)
      go.disabled = true; box.querySelector('[data-ai="stop"]').hidden = false;
      this.drawModel();
      return { request, scope: aiChooseScope(this.chosenScope, !!this.pick, request), controller, signal: controller.signal, mine, say, note, session: null };
    },
    /** The end of a question: its session goes, and Ask and Stop come back unless a newer question owns them. */
    endAsk(run) {
      const box = this.panel, stop = box.querySelector('[data-ai="stop"]');
      if (run.session && this.base && run.session !== this.base.session) runSafely('ai session', () => run.session.destroy());
      if (this.controller === run.controller) this.controller = null;
      if (this.askId === run.mine) {
        if (document.activeElement === stop) box.querySelector('textarea').focus({ preventScroll: true });   // (Stop hides: the keyboard goes to the ask field, not to the page)
        box.querySelector('[data-ai="ask"]').disabled = false; stop.hidden = true;
      }
      this.drawModel();
    },
    /** The model asked for the request: the session ready, the answer checked and fixed, then the proposal listed. */
    async askModelFor(request, run) {
      const { scope, signal, say, note } = run;
      const model = await this.readModel();
      if (model.state === 'unavailable' || (model.state === 'not-set-up' && model.provider === 'local')) { say(model.reason || ui('editor.aiUnavailable')); return; }   // (the model cannot run on this device: said, as Slides from my notes does)
      const code = this.shownCode(), allKinds = aiActionsFor(request, scope), kinds = code ? allKinds.filter(kind => !AI_ORIGINAL_ONLY.includes(kind)) : allKinds;
      if (code && allKinds.length && !kinds.length) { say(ui('ai.translatedOnly', { language: editorLanguages.nameOf(code), original: editorLanguages.originalName() })); return; }   // (new words with no original: refused, and why)
      const language = await this.languageOf();
      const base = await this.readySession(language, run);
      if (!base) return;
      const ctx = Object.assign(this.context(scope, request), { request, scope, shorter: aiWantsShorter(request), keepLength: aiKeepsLength(request) });   // (read after the download question: the slide may have changed while it waited)
      ctx.known.layouts = base.layouts;
      const asker = this.modelAsker(run.session, this.schemaFor(base, kinds, ctx), ctx, base.provider, signal);
      const askAgain = (text, redo) => asker.ask(text, redo.length && base.provider === 'local' ? aiRewriteTuple(this.schemaFor(base, ['rewrite'], ctx), redo) : null);   // (a fix of a few texts: the local model writes only their rewrites)
      say(ui('ai.assistantThinking'));
      const typed = aiRequestLanguage(request), question = aiIsQuestion(request) || aiWantsIdeas(request);
      let answer = await asker.ask(this.firstPrompt(ctx, request, language, typed));
      if (!question && !answer.ok.length && kinds.length && !signal.aborted) {   // (words came back but no change: asked once more, for the actions)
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
      answer.ok = this.fitLayouts(answer.ok, ctx);   // (a layout with more or fewer places than the texts: one of the offered layouts that fits them, before any fix round)
      const checked = await this.checkAndFix(answer, askAgain, { ctx, language, signal, say, note, provider: base.provider });
      answer = this.finishAnswer(checked.answer, kinds, ctx, typed);
      if (checked.fixed.length) note(ui('ai.assistantFixed', { list: Array.from(new Set(checked.fixed)).join('; ') }));
      if (answer.answer && (question || !answer.ok.length || aiWantsIdeas(request))) this.showAnswer(answer.answer, typed);
      else answer.answer = '';
      this.result = { actions: answer.ok, rejected: answer.rejected, message: answer.message, answer: answer.answer, ctx };
      say(answer.ok.length ? answer.message || ui('ai.assistantDone') : answer.answer ? answer.message || ui('ai.answerShown') : asker.timedOut() ? ui('ai.assistantTimedOut') : ui('ai.assistantNothing'));   // (the status line is the live region: it says an answer is there)
      this.drawActions();
    },
    /** The guide session (a download only when the person says yes) and this question's copy of it in `run.session`; null when the person said no. */
    async readySession(language, run) {
      const { signal, say } = run;
      const word = this.base ? '' : await onDeviceAI.check('prompt', language.ask);
      if (signal.aborted) { say(ui('ai.stopped')); return null; }   // (Stop during the check: no download card opens afterwards)
      if (!this.base && ['downloadable', 'unknown'].includes(word)) {   // (a download of a few gigabytes: only when asked for)
        say('');
        if (!(await this.askDownload(signal))) { if (signal.aborted) say(ui('ai.stopped')); return null; }
        say(ui('ai.working'));
      }
      if (this.warming) await this.warming;
      const base = await this.baseSession(language, { onProgress: share => say(ui('ai.downloadingShare', { percent: Math.round(share * 100) })) });
      run.session = typeof base.session.clone === 'function' ? await base.session.clone({ signal }) : base.session;
      return base;
    },
    /** The answer's JSON schema: only the kinds the request asks for, only the ids on the slide, lengths capped for the browser's model; for the local model, a rewrite of the selection or of every text is one fixed rewrite per text. */
    schemaFor(base, kinds, ctx) {
      const schema = aiAssistantSchema(base.layouts, kinds.length ? kinds : ['rewrite'], ctx.known.targets.concat(ctx.known.blocks || []));
      if (base.provider === 'builtin') aiCapLengths(schema);   // (the browser's model has no answer limit: caps on each text keep it from running on until its quota is gone)
      if (!kinds.length) schema.properties.actions.maxItems = 0;   // (a question or ideas: an answer, no change)
      else {
        schema.properties.actions.minItems = 1;   // (a change was asked for: at least one action, not only words)
        if (base.provider === 'local') schema.properties.answer = { type: 'string', enum: [''] };   // (a change has no answer: the local model wrote the slide out again there, which doubled its time)
        if (ctx.picked && ctx.known.targets.length === 1 && kinds.length === 1) schema.properties.actions.maxItems = 1;   // (one selected text, new words for it: one answer, not a list of tries)
        if (base.provider === 'local' && kinds.length === 1 && kinds[0] === 'rewrite' && (ctx.picked || aiWantsEvery(ctx.request)) && ctx.known.targets.length && ctx.known.targets.length <= 8) aiRewriteTuple(schema, ctx.known.targets);   // (new words for the selection or for every text: one rewrite each, in order, nothing left out; the local model's grammar takes a tuple)
      }
      return schema;
    },
    /** Asks the session with the schema `whole` (or the one given to that ask) and checks each answer: { ask(text, schema?) -> { ok, rejected, message, answer }, timedOut() }; the browser's model gets one deadline of 90 s for the whole question. */
    modelAsker(session, whole, ctx, provider, signal) {
      const deadline = provider === 'builtin' && typeof AbortSignal.any === 'function' && typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(90000) : null;   // (the asks, the once more and the fix rounds together)
      let timedOut = false;
      const ask = async (text, only) => {
        let answer = '', schema = only || whole;
        if (timedOut) return { ok: [], rejected: [], message: '', answer: '' };   // (the time is up: no more rounds)
        if (!deadline) answer = await session.prompt(text, { responseConstraint: schema, signal });
        else {   // (the browser's model has no answer limit and can loop until its quota is gone, minutes later: a question gets 90 s, then counts as no answer)
          try { answer = await session.prompt(text, { responseConstraint: schema, signal: AbortSignal.any([signal, deadline]) }); } catch (error) { if (signal.aborted || !error || error.name !== 'TimeoutError') throw error; timedOut = true; }
        }
        const parsed = aiParseJson(answer) || aiCutAnswer(answer) || {};   // (an answer cut off at the token limit: its words are still shown)
        return Object.assign(aiValidateActions(parsed.actions, ctx.known), { message: String(parsed.message || ''), answer: String(parsed.answer || '').trim() });
      };
      return { ask, timedOut: () => timedOut };
    },
    /** The first prompt: the context, the request, its language and the slide's, and what kind of answer it wants. */
    firstPrompt(ctx, request, language, typed) {
      const typedName = typed ? AI_LANGUAGE_ENGLISH[typed] : '', slideName = AI_LANGUAGE_ENGLISH[language.code] || language.name;
      const told = typedName && typed !== language.code ? '\n(The request is in ' + typedName + ', the slide in ' + slideName + ': write every text for the slide' + (aiActionsFor(request, ctx.scope).includes('setNotes') ? ', and the speaker notes,' : '') + ' in ' + slideName + ', not in ' + typedName + '.)' : language.ask !== language.code ? '\n(Write the slide texts in ' + language.name + '.)' : '';
      return ctx.text + '\n\nRequest' + (typedName ? ' (in ' + typedName + '; write "message" and "answer" in ' + typedName + ')' : '') + ': ' + request + told + (aiIsQuestion(request) ? '\n(This is a question: answer it in "answer", with the menu path; no actions.)' : aiWantsIdeas(request) ? '\n(Write all the ideas asked for in "answer", each idea on its own line; no actions.)' : '');
    },
    /** The checked answer made whole: no click on the title unless asked, blocks, times that add up, a planned time from the notes when one was asked for and none came, no reply in another language. */
    finishAnswer(answer, kinds, ctx, typed) {
      answer.ok = this.fitTimes(this.wholeBlocks(aiDropTitleClicks(answer.ok, ctx.known.titles, ctx.request, ctx.steps), ctx.request, ctx), ctx.request, ctx);   // (a click on the title nobody asked for goes: the title shows with the slide)
      if (kinds.includes('setTime') && ctx.scope !== 'deck' && !answer.ok.some(action => action.type === 'setTime')) {   // (the time it takes to say the notes, as a speaker does at about 130 words a minute)
        const words = aiWordCount((answer.ok.find(action => action.type === 'setNotes') || {}).text || ctx.notes || '');
        if (words) answer.ok.push({ type: 'setTime', slide: '', seconds: Math.max(15, Math.round((words * 60 / 130 + 5) / 5) * 5) });
      }
      if (typed && answer.message && aiRequestLanguage(answer.message) && aiRequestLanguage(answer.message) !== typed) answer.message = '';   // (a reply in another language than the request's: the panel's own words instead)
      return answer;
    },
    /** Translates the texts of the scope, the app driving it: one text a request, placeholders and file names masked and put back, the result a change per slide (nothing is written until Apply). */
    async translate(target, scope, run) {
      const { say, signal } = run, source = editorLanguages.originalCode().split('-')[0], name = AI_LANGUAGE_ENGLISH[target] || LANGUAGE_NAMES[target] || target;
      if (target === source) { say(ui('ai.translateSame', { language: name })); return; }
      const model = await this.readModel();
      if (!onDeviceAI.has('translator') && (model.state === 'unavailable' || (model.state === 'not-set-up' && model.provider === 'local'))) { say(model.reason || ui('editor.aiUnavailable')); return; }   // (no translator and no model to ask: said, not "nothing came back")
      const ctx = this.context(scope);
      let rows = aiPickRows(editorLanguages.rows().filter(row => !row.wordless), scope, ctx.scene, ctx.picked);
      if (scope !== 'selection') rows = rows.filter(row => /^(missing|outdated)$/.test(translationMarks.status(row.element, target)));   // (what is translated, and unchanged since, stays)
      if (!rows.length) { say(ui('ai.translateNothing', { language: name })); return; }
      const known = new Map();
      const translateText = async text => {
        if (!known.has(text)) {
          const masked = aiMaskPlaceholders(text);
          let back = null;
          for (let attempt = 0; attempt < 2 && !(back && back.ok && back.text); attempt++) {   // (a model may lose a mark once: one more try, then the text is left)
            const raw = String(await onDeviceAI.translate(masked.text, source, target, { signal, onProgress: share => say(ui('ai.downloadingShare', { percent: Math.round(share * 100) })) })).trim();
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
          const words = deckLanguages.readUnit(row.element), path = aiPathIn(row.scene, row.element);   // (the words as they are when the translation starts: Apply checks they are still these)
          const value = await machineTranslation.part(row, translateText, target);
          if (!value) continue;
          if (!slides.has(row.scene)) slides.set(row.scene, []);
          slides.get(row.scene).push({ path, kind: row.kind, value, words });
          done++;
        } catch (error) {
          if (error && error.name === 'AbortError') throw error;
          failed++;
          firstError = firstError || error;
        }
      }
      if (!done && firstError) { say(aiFailedText(firstError)); return; }   // (nothing came back: the first reason, not "nothing to do")
      const actions = Array.from(slides.entries()).map(([scene, items]) => ({ type: 'translateSlide', language: target, name, slide: scene.getAttribute('data-name'), title: editorLanguages.titleOf(scene) || scene.getAttribute('data-name'), items }));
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
      const live = editor.presentedScenes().map(scene => scene.getAttribute('data-name'));
      live.filter(name => !named.some(item => item.slide === name)).forEach(name => { const scene = this.sceneNamed(name); named.push({ slide: name, seconds: Number(scene && scene.getAttribute('data-estimate')) || 30 }); });   // (a slide the plan left out keeps its share)
      const fitted = aiScaleTimes(named, total);
      return actions.filter(action => action.type !== 'setTime').concat(fitted.map(item => ({ type: 'setTime', slide: item.slide, seconds: item.seconds })));
    },
    /** A timing plan made by the app: every slide shown in the talk gets a share of `total` seconds by what it has to say (its words, its notes, its clicks); the result is a proposal. */
    planTimes(total, say) {
      const live = editor.presentedScenes();
      const times = live.map(scene => {
        const notes = scene.querySelector(':scope > aside.speaker-notes'), words = aiWordCount(scene.textContent) - aiWordCount(notes ? notes.textContent : '');
        return { slide: scene.getAttribute('data-name'), seconds: 10 + words * 0.4 + aiWordCount(notes ? notes.textContent : '') * 0.6 + scene.querySelectorAll('[data-reveal-step]').length * 2 };
      });
      const ctx = this.context('deck', '');
      this.result = { actions: aiScaleTimes(times, total).map(item => ({ type: 'setTime', slide: item.slide, seconds: item.seconds })), rejected: [], message: '', ctx };
      const minutes = Math.round(total / 6) / 10;
      say(ui('ai.planMade', { time: total < 60 ? ui('ai.planSeconds', { count: total }) : ui(minutes === 1 ? 'ai.planMinuteOne' : 'ai.planMinutes', { count: minutes }), count: live.length }));
      this.drawActions();
    },
