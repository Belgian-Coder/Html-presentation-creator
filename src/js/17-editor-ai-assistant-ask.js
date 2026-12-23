//@ Section 17: aiAssistant continued: asking: layouts that fit, the guide session, the context (the self-check and asking in named steps are in 17-editor-ai-assistant-check).
//@ inside: const aiAssistant = { ... } (from 17-editor-ai-assistant-open)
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
      const stopper = new AbortController(), stop = () => stopper.abort();   // (its own signal: a later Stop never destroys the finished session)
      if (hooks.signal) hooks.signal.addEventListener('abort', stop);
      let session;
      try { session = await onDeviceAI.create('prompt', Object.assign({}, options, { onProgress: hooks.onProgress, signal: stopper.signal, initialPrompts: [{ role: 'system', content: aiAssistantGuide(info()) }] })); }
      finally { if (hooks.signal) hooks.signal.removeEventListener('abort', stop); }
      this.base = { key, provider, session, short, layouts: layouts.map(item => item.name) };
      return this.base;
    },
    /** Lets go of the guide session when the other model (Chrome's or the local one) is chosen now. */
    dropStaleBase() {
      if (!this.base || this.base.provider === (onDeviceAI.usingLocal() ? 'local' : 'builtin')) return;
      runSafely('ai session', () => this.base.session.destroy());
      this.base = null;
    },
    /** The texts of a model slide the assistant may change: each text of the Translations list (a heading, a point, a label, an eyebrow; formatting inside stays one text); round 293: never a Code window's lines, title or language (source code is no prose). */
    textsOf(scene) {
      let units = [];
      runSafely('ai texts', () => { units = editorLanguages.unitsOf(scene).filter(unit => unit.kind === 'text' && /[\p{L}\p{N}]/u.test(unit.element.textContent) && !unit.element.closest(AI_NOT_PROSE)).map(unit => unit.element); });
      return units.length ? units : aiWriting.textsOf(scene);
    },
    /** The language the canvas shows ('' : the original). */
    shownCode() { let code = ''; runSafely('ai language', () => { code = editorLanguages.code() || ''; }); return code; },
    /** The words of a model text as the canvas shows them: its translation when the canvas shows one and the text has one. */
    wordsOf(element, code) {
      const shown = code ? deckLanguages.translationOf(element, code) : null;
      if (element.matches('aside.speaker-notes')) return shown === null ? noteLinesText(noteLinesOfNotes(element)) : editorLanguages.noteLines(shown).join('\n');
      if (shown === null) return aiSpacedText(element);
      const box = document.createElement('template');
      box.innerHTML = shown;
      return aiSpacedText(box.content);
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
      const notesOf = each => { const aside = speakerNotesOf(each); return aside ? this.wordsOf(aside, code) : ''; };
      const slideLanguage = AI_LANGUAGE_ENGLISH[aiBaseLanguage(onDeviceAI.language() || 'en')] || 'English';
      const slide = { name: scene ? scene.getAttribute('data-name') : '', title: scene ? editorLanguages.titleOf(scene) : '', seconds: scene ? Number(scene.getAttribute('data-estimate')) || 0 : 0, language: slideLanguage,
        texts: elements.map((element, at) => ({ id: targets[at], block: blocks.includes(blockOf(element)) ? 'b' + (blocks.indexOf(blockOf(element)) + 1) : '', text: this.wordsOf(element, code), step: holder(element) ? holder(element).getAttribute('data-reveal-step') : '', effect: holder(element) ? holder(element).getAttribute('data-reveal-effect') || '' : '' })),
        notes: scene && !(pick && !/(?<![\p{L}])(?:notes?|notities|sprekersnotities|orateur)/iu.test(String(request || ''))) ? notesOf(scene) : '' };   // (a selected text: its words only, not the notes, unless notes are asked for)
      let text = scope === 'deck' ? aiOutlineContext(editor.presentedScenes(scenes).map(each => ({ name: each.getAttribute('data-name'), title: editorLanguages.titleOf(each), seconds: Number(each.getAttribute('data-estimate')) || 0, words: aiWordCount(notesOf(each)) })), slide.name) + '\n' + aiSlideContext(Object.assign({}, slide, { texts: slide.texts.slice(0, 3) })) : aiSlideContext(slide);
      text = 'The deck has ' + scenes.length + ' slides' + (scene ? '; this is slide ' + (scenes.indexOf(scene) + 1) : '') + '.\n' + text;   // (not in the guide: the guide stays the same while the deck is edited)
      if (/^\d{1,2}: /m.test(slide.notes)) text += '\nA notes line that starts with "2:" comes on click 2: keep that number at the start of its line.';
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
      const notesAt = new Map(scenes.map(each => [each.getAttribute('data-name'), notesOf(each)]));   // (the notes as asked about: Apply leaves notes edited since)
      return { text, scene, code, closing, notesAt, notes: slide.notes, picked: pick ? pick.elements : null, elements, blocks, texts: slide.texts.map(item => item.text), steps: slide.texts.map(item => item.step), known: { old: slide.texts.map(item => item.text).concat(slide.notes).join('\n'), translated: !!code, layouts: this.base ? this.base.layouts : [], targets: scope === 'deck' ? targets.slice(0, 3) : targets, headings: targets.filter((id, at) => elements[at].matches('h1, h2, h3, h4, h5, h6') && !elements[at].closest('li')), titles: targets.filter((id, at) => (elements[at].matches('h1, h2') && !elements[at].closest('li')) || !!elements[at].closest('.eyebrow')), lastPoint: targets.filter((id, at) => !!elements[at].closest('li')).pop() || '', blocks: scope === 'deck' ? [] : blocks.map((block, at) => 'b' + (at + 1)), slides: scenes.map(each => each.getAttribute('data-name')), slideCount: scenes.length, languages: ['nl', 'fr', 'en'] } };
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
