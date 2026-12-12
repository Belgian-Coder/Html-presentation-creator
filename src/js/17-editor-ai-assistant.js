//@ Section 17: aiAssistant, the on-device AI assistant (AI › AI assistant…) as a docked panel: scope chip (selection, slide, all slides), model line, a guide made from the app itself, answers as checked actions, translation driven by the app, a self-check loop with Check my slides, Apply as one undo step with a change list (Show, Undo) per slide.
//@ uses: onDeviceAI, aiFailedText, aiOptionsFor, aiBaseLanguage, aiWriting, aiRangeAt, aiDeck, outlineSlides, themeLibrary, editor, editorCanvas, editorTools, editorLanguages, editorRoutes, translationMarks, machineTranslation, deckLanguages, slideWordsHtml, motion, playAgain, isTabStop, uiIcon, escapeHtml, ui, showToast, countText, runSafely, LANGUAGE_NAMES, aiParseJson, aiWordCount, aiModelInfoOf, AI_LANGUAGE_ENGLISH, editorCommands, MENUS, MENU_OF, COMMAND_WORDS, aiActionsFor, aiAsksNewSlide, aiRequestLanguage, aiIsQuestion, aiWantsIdeas, aiWantsShorter, aiWantsEvery, aiKeepsLength, aiAsksTiming, aiTotalSeconds, aiScaleTimes, aiAnswerLines, aiHelpItems, aiCapLengths, aiPlansTalk, aiRangeAt, CONFIG, deckLanguages, localAI (from 17-editor-ai-requests, 17-editor-ai, 17-editor-ai-writing, 17-editor-ai-deck, 17-editor-outline-pictures, 13-themes, 17-editor-core, 18-editor-canvas, 19-tools-animations-2, 03-helpers, 04-texts, 03c-interface, 04b-languages, 20c-editor-commands, 20c-commands-menu-table)
//@ where: editor-only
  /* ---- The AI assistant (Prompt API, Chrome and Edge) ----
     1. Guide: a short system prompt made from the app: what a slide is, the actions, the themes, the rules (short
        texts, one idea a slide, typography of en/nl/fr) and examples; it holds no layout list: each request that may
        add a slide brings the few layouts that fit it (layoutsFor).
     2. Actions, not free text: the model answers JSON (responseConstraint, AI_ASSISTANT_ACTIONS) that aiValidateActions
        checks against the deck; the window lists them with a tick each; Apply does the ticked ones as ONE undo step.
     3. Self-check: the slides an answer would make (or change) are built off screen and measured as Check my slides does
        (fit, contrast, too many words, example texts left, the language); problems go back to the model, at most twice.
     4. Context per request: the slide shown, or the titles of the deck; a base session with the guide is kept and cloned. */
  const AI_ASSISTANT_ACTIONS = ['addSlide', 'rewrite', 'addPoint', 'setNotes', 'setTime', 'setClick', 'reorder', 'splitSlide', 'suggestChart', 'translate'];
  /** The layouts Slides from an outline makes by itself (an addSlide may name these too). */
  const AI_OUTLINE_KINDS = ['chapter', 'statement', 'points', 'cards', 'bignumber', 'numbers', 'quote', 'compare', 'steps', 'timeline', 'agenda', 'chart'];
  /** The actions that make new words in the original language: not done while the canvas shows a translation (the new words would have no original). */
  const AI_ORIGINAL_ONLY = ['addSlide', 'addPoint', 'splitSlide', 'suggestChart'];
  /** The click effects a setClick may name (the Element tab's list, without "none"). */
  const AI_CLICK_EFFECTS = ['grow', 'from-left', 'from-right', 'rise', 'drop', 'zoom', 'wipe', 'wipe-down', 'iris', 'spin', 'pop', 'blur', 'flip', 'highlight', 'strike', 'underline', 'circled', 'tick', 'shake', 'pulse', 'jump', 'glow'];

  /** The system prompt. `info`: { language (a name), layouts: [{ name, category, keywords }], themes: [names], slideCount }. */
  function aiAssistantGuide(info) {
    const layouts = (info.layouts || []).map(item => '- ' + item.name + (item.category ? ' (' + item.category + ')' : '') + (item.keywords ? ': ' + item.keywords : '')).join('\n');
    return [
      'You are the assistant inside a presentation editor. The deck has ' + (info.slideCount || 0) + ' slides. A slide has a name, a title, texts (ids t0, t1, …), speaker notes, a planned time in seconds and click steps (a text appears on click N, with a click effect).',
      'You answer only with JSON: {"message": one short sentence, "answer": text or "", "actions": [...]}.',
      '- "message" and "answer" are in the language of the request. Texts you write on slides are in the language of the slide, unless a translation is asked.',
      '- Do only what the request asks: no other actions. Change only the texts the request is about.',
      '- A question (how do I, where is) or a request for ideas: write the answer in "answer" (ideas: each on its own line, a short title, a colon and one sentence) and give no actions.',
      'Actions:',
      '- {"type":"rewrite","target":"t2","text":T}: new words for text t2 of the current slide.',
      '- {"type":"addPoint","after":"t3","text":T}: one more point after point t3, made like it.',
      '- {"type":"setNotes","text":T}: the speaker notes of the current slide (what to say, short paragraphs).',
      '- {"type":"setTime","seconds":N,"slide":name}: the planned time of a slide in seconds (no slide: the current one).',
      '- {"type":"setClick","target":"t4","step":N,"effect":E}: text t4 (or a block b1 of several texts, such as a column) appears on click N (1, 2, 3 …) with click effect E; step 0: shown with the slide.',
      '- {"type":"addSlide","layout":L,"title":T,"texts":[...],"notes":N}: a new slide after the current one; texts fill the layout\'s places in order; notes (optional): what to say on it.',
      '- {"type":"reorder","slide":name,"position":n}: move a slide to place n (1 is first).',
      '- {"type":"splitSlide"}: split the current slide\'s longest list over two slides.',
      '- {"type":"suggestChart","title":T,"data":[{"label":..,"value":number}]}: a new chart slide.',
      '- {"type":"translate","language":"nl"|"fr"|"en"}: offer to translate the whole deck.',
      'Rules: write slide texts in ' + (info.language || 'English') + ' (or the language given with the slide). One idea per slide. Titles at most 8 words, other texts at most 20 words, at most 6 texts a slide. Concrete words, no filler, no made-up numbers. Shorter means fewer letters than before.',
      'Typography: English “curly quotes”; Dutch ‘…’ or “…”, no space before : ; ! ?; French « … » with a space inside, and a space before : ; ! ?.',
      'Click effects: ' + AI_CLICK_EFFECTS.join(', ') + '.',
      layouts ? 'Layouts (name (kind): when to use):\n' + layouts : 'Layouts: the request lists the ones that fit (name: the places a new slide fills, in order); fill every place.',
      'Also allowed as layout: ' + AI_OUTLINE_KINDS.join(', ') + '.',
      info.themes && info.themes.length ? 'Themes of the deck: ' + info.themes.join(', ') + ' (themes are chosen by the person, not by you).' : '',
      'Example. Context: slide "intro", title "Why now", texts t0 "Why now", t1 "Costs rise every year and the old system is slow and nobody likes it". Request: make it punchier and add notes.',
      'Answer: {"message":"Shorter point and notes.","answer":"","actions":[{"type":"rewrite","target":"t1","text":"Costs rise. The old system holds us back."},{"type":"setNotes","text":"Start with last year\'s bill. Then show how much time the old system costs each week."}]}',
      'Example. Texts t1 [b1]: Old way, t2 [b1]: Slow, t3 [b2]: New way, t4 [b2]: Fast. Request: the old way on click 1, the new way on click 2.',
      'Answer: {"message":"Two clicks.","answer":"","actions":[{"type":"setClick","target":"b1","step":1,"effect":"rise"},{"type":"setClick","target":"b2","step":2,"effect":"rise"}]}',
      'Example. Request (in Dutch): Hoe deel ik mijn dia\'s? Menu items: File › Share and export…',
      'Answer: {"message":"Zo deel je je dia\'s.","answer":"Kies File › Share and export… en kies daar hoe je deelt.","actions":[]}',
    ].filter(Boolean).join('\n');
  }
  /** The JSON schema the answer must follow: `layouts` the names an addSlide may use, `kinds` the only types of action allowed (the request's), `targets` the only ids a text or block may have. */
  function aiAssistantSchema(layouts, kinds, targets) {
    return {
      type: 'object', required: ['message', 'answer', 'actions'],
      properties: {
        message: { type: 'string' },
        answer: { type: 'string' },
        actions: {
          type: 'array', maxItems: 30,
          items: {
            type: 'object', required: ['type'],
            properties: {
              type: { type: 'string', enum: kinds && kinds.length ? kinds : AI_ASSISTANT_ACTIONS },
              layout: { type: 'string', enum: Array.from(new Set(layouts.concat(AI_OUTLINE_KINDS))) },
              title: { type: 'string' }, texts: { type: 'array', items: { type: 'string' }, maxItems: 8 },
              target: targets && targets.length ? { type: 'string', enum: targets } : { type: 'string' }, after: targets && targets.length ? { type: 'string', enum: targets } : { type: 'string' }, text: { type: 'string' }, notes: { type: 'string' }, slide: { type: 'string' }, position: { type: 'number' },
              seconds: { type: 'integer' }, step: { type: 'integer' }, effect: { type: 'string', enum: AI_CLICK_EFFECTS.concat(['none']) },
              data: { type: 'array', maxItems: 12, items: { type: 'object', properties: { label: { type: 'string' }, value: { type: 'number' } }, required: ['label', 'value'] } },
              language: { type: 'string', enum: ['nl', 'fr', 'en'] },
            },
          },
        },
      },
    };
  }
  /** The current slide for the model: its name, title, planned time, texts with ids (t0, t1, …), their click steps, and notes.
      `slide`: { name, title, seconds, language (a name), texts: [{ id, text, step, effect }], notes }. */
  function aiSlideContext(slide) {
    const texts = slide.texts.map(item => item.id + (item.block ? ' [' + item.block + ']' : '') + (item.step ? ' (click ' + item.step + (item.effect ? ', ' + item.effect : '') + ')' : '') + ': ' + item.text.replace(/\s+/g, ' ').trim()).join('\n');
    return (slide.language ? 'The slide is in ' + slide.language + '.\n' : '') + 'Current slide "' + slide.name + '", title "' + (slide.title || '') + '"' + (slide.seconds ? ', planned time ' + slide.seconds + ' s' : '') + '.\nTexts' + (slide.texts.some(item => item.block) ? ' ([b1]: the block a text is in, such as a column or a card)' : '') + ':\n' + (texts || '(none)') +
      (slide.notes ? '\nNotes: ' + slide.notes.replace(/\s+/g, ' ').trim().slice(0, 600) : '');
  }
  /** The deck as titles for the model: one line a slide ("3. name: title (40 s)"), the current one marked. */
  function aiOutlineContext(slides, current) {
    return 'The deck (slide number, name: title):\n' + slides.map((slide, at) => (at + 1) + '. ' + slide.name + ': ' + (slide.title || '') + (slide.seconds ? ' (' + slide.seconds + ' s' + (slide.words ? ', notes ' + slide.words + ' words' : '') + ')' : '') + (slide.name === current ? '  <- current' : '')).join('\n');
  }
  /** The actions that can be done, made tidy, and those that cannot, with the reason (an interface text key).
      `known`: { layouts: [names], targets: [ids], slides: [names], slideCount, languages: [codes] }. */
  function aiValidateActions(actions, known) {
    const ok = [], rejected = [];
    const idKind = { t: (known.targets || []).length > 0, b: (known.blocks || []).length > 0 };   // (an id of the kinds the context sent: all slides send only t0 to t2, "t5:" is still an id)
    const text = (value, max) => String(value == null ? '' : value).replace(/\s+/g, ' ').trim().replace(/^(t\d+|b\d+)(?:\s*\[b\d+\])?(?:\s*\([^)]*\))?\s*:\s*/, (whole, id) => idKind[id[0]] ? '' : whole).slice(0, max);   // (an id of the context copied in front of the words is dropped; "T1 : chiffre d'affaires" is words)
    const layouts = new Set((known.layouts || []).concat(AI_OUTLINE_KINDS));
    (Array.isArray(actions) ? actions : []).forEach(action => {
      const type = action && action.type;
      const reject = reason => rejected.push({ action, reason });
      if (!AI_ASSISTANT_ACTIONS.includes(type)) return reject('ai.rejectType');
      if (known.translated && AI_ORIGINAL_ONLY.includes(type)) return reject('ai.rejectTranslated');
      if (type === 'addSlide') {
        const layout = String(action.layout || '').replace(/^template-/, '');
        if (!layouts.has(layout)) return reject('ai.rejectLayout');
        const title = text(action.title, 120), texts = (Array.isArray(action.texts) ? action.texts : []).map(item => text(item, 400)).filter(Boolean).slice(0, 8);
        if (!title && !texts.length) return reject('ai.rejectEmpty');
        const notes = String(action.notes || '').trim().slice(0, 3000);
        return ok.push(Object.assign({ type, layout, title, texts }, notes ? { notes } : {}));
      }
      if (type === 'rewrite' || type === 'addPoint') {
        const target = String((type === 'rewrite' ? action.target : action.after || action.target) || ''), words = text(action.text, 600);
        if (!(known.targets || []).includes(target) || (type === 'addPoint' && (known.headings || []).includes(target))) return reject('ai.rejectTarget');   // (a point is never added after a heading)
        if (!words) return reject('ai.rejectEmpty');
        if (type === 'rewrite' && ok.some(item => item.type === 'rewrite' && item.target === target)) return reject('ai.rejectTwice');
        return ok.push(type === 'rewrite' ? { type, target, text: words } : { type, after: target, text: words });
      }
      if (type === 'setNotes') {
        const words = String(action.text || '').trim().slice(0, 3000);
        if (!words) return reject('ai.rejectEmpty');
        return ok.some(item => item.type === 'setNotes') ? reject('ai.rejectTwice') : ok.push({ type, text: words });
      }
      if (type === 'setTime') {
        const seconds = Math.round(Number(action.seconds)), slide = action.slide ? String(action.slide) : '';
        if (slide && !(known.slides || []).includes(slide)) return reject('ai.rejectSlide');
        if (!(seconds >= 5 && seconds <= 3600)) return reject('ai.rejectSeconds');
        if (ok.some(item => item.type === 'setTime' && item.slide === slide)) return reject('ai.rejectTwice');
        return ok.push({ type, slide, seconds });
      }
      if (type === 'setClick') {
        const target = String(action.target || ''), step = Math.round(Number(action.step)), effect = String(action.effect || '').toLowerCase();
        if (!(known.targets || []).concat(known.blocks || []).includes(target)) return reject('ai.rejectTarget');
        if (!(step >= 0 && step <= 20)) return reject('ai.rejectStep');
        if (effect && effect !== 'none' && !AI_CLICK_EFFECTS.includes(effect)) return reject('ai.rejectEffect');
        if (ok.some(item => item.type === 'setClick' && item.target === target)) return reject('ai.rejectTwice');
        return ok.push({ type, target, step, effect: step && effect !== 'none' ? effect : '' });
      }
      if (type === 'reorder') {
        const position = Math.round(Number(action.position));
        if (!(known.slides || []).includes(action.slide)) return reject('ai.rejectSlide');
        if (!(position >= 1 && position <= (known.slideCount || 0))) return reject('ai.rejectPosition');
        if (ok.some(item => item.type === 'reorder' && item.slide === action.slide)) return reject('ai.rejectTwice');
        return ok.push({ type, slide: action.slide, position });
      }
      if (type === 'splitSlide') return ok.some(item => item.type === 'splitSlide') ? reject('ai.rejectTwice') : ok.push({ type });
      if (type === 'suggestChart') {
        const data = (Array.isArray(action.data) ? action.data : []).filter(row => row && text(row.label, 60) && Number.isFinite(Number(row.value))).map(row => ({ label: text(row.label, 60), value: Number(row.value) })).slice(0, 12);
        return data.length >= 2 ? ok.push({ type, title: text(action.title, 120), data }) : reject('ai.rejectData');
      }
      const language = String(action.language || '').toLowerCase();
      return (known.languages || ['nl', 'fr', 'en']).includes(language) ? ok.push({ type, language }) : reject('ai.rejectLanguage');
    });
    return { ok, rejected };
  }
  /** The follow-up prompt that hands the problems the app found back to the model. `problems`: [{ action (its number, from 1), text }]. */
  function aiProblemsPrompt(problems) {
    return 'The editor checked your actions and found problems:\n' + problems.map(problem => '- action ' + problem.action + ': ' + problem.text).join('\n') +
      '\nGive the whole answer again as JSON, with these problems fixed (shorter texts, all places filled, the right language). Keep what was fine.';
  }
  /* ---- The panel's pure helpers (unit-tested in tests/ai-assistant-panel.test.mjs) ---- */
  /** The words that name a language in a request, by code (English, Dutch and French; the model never decides the language). */
  const AI_LANGUAGE_WORDS = {
    nl: ['dutch', 'nederlands', 'néerlandais', 'neerlandais', 'flemish', 'vlaams'],
    fr: ['french', 'français', 'francais', 'frans'], en: ['english', 'engels', 'anglais'],
    de: ['german', 'deutsch', 'duits', 'allemand'],
    es: ['spanish', 'español', 'spaans', 'espagnol'],
    it: ['italian', 'italiano', 'italiaans', 'italien'],
    pt: ['portuguese', 'português', 'portugees', 'portugais']
  };
  /** What stays as it is in a translation: {author}, {{name}}, ${x}, %s, [[x]], web and e-mail addresses and file names. */
  const AI_MASK_PATTERN = /\{\{[^{}]{1,40}\}\}|\{[A-Za-z_][\w.-]{0,40}\}|\$\{[^{}]{1,40}\}|%\d*\$?[sdif]|\[\[[^[\]]{1,40}\]\]|(?:https?:\/\/|www\.)[^\s<>"]+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+|(?<![\p{L}\p{N}])[\w-]+(?:\.[\w-]+)*\.(?:html?|pptx?|docx?|xlsx?|pdf|csv|png|jpe?g|gif|svg|webp|mp4|webm|mp3|wav|js|mjs|css|json|md|txt|zip|py)(?![\p{L}\p{N}])/giu;

  /** The code of the language a request asks for ('' when none): the one after to, into, naar, en or vers ("from Dutch to French": French), else the last one named. */
  function aiLanguageIn(request) {
    const text = String(request || '').toLowerCase(), found = [];
    Object.keys(AI_LANGUAGE_WORDS).forEach(code => AI_LANGUAGE_WORDS[code].forEach(word => {
      for (const match of text.matchAll(new RegExp('(?<![\\p{L}])' + word + '(?![\\p{L}])', 'gu'))) found.push({ code, at: match.index, target: /(?<![\p{L}])(?:to|into|naar|en|vers)\s+(?:the\s+|het\s+|l['’])?$/u.test(text.slice(0, match.index)) });
    }));
    found.sort((x, y) => x.at - y.at);
    const target = found.filter(item => item.target).pop() || found.pop();
    return target ? target.code : '';
  }
  /** The language to translate into when the request asks for a translation ("translate to Dutch", "make this Dutch", "vertaal naar het Frans"), else ''. */
  function aiTranslateTarget(request) {
    const text = String(request || '').toLowerCase(), code = aiLanguageIn(text);
    if (!code || aiIsQuestion(text)) return '';   // ("how do I translate …?" asks for the way, not for a translation)
    if (/(?<![\p{L}])(?:translat\p{L}*|vertaal\p{L}*|vertalen|traduis\p{L}*|traduire|traduction|übersetz\p{L}*)(?![\p{L}])/u.test(text)) return code;
    const words = AI_LANGUAGE_WORDS[code].join('|');
    return new RegExp('(?<![\\p{L}])(?:make|turn|put|convert|change|maak|zet|mets|rends)\\s+(?:this|it|these|them|that|all|everything|dit|dat|deze|alles)?\\s*(?:(?:slide|text|deck|selection|presentation|dia|tekst)\\s+)?(?:in|into|to|naar|en|op)?\\s*(?:the\\s+|het\\s+)?(?:' + words + ')(?![\\p{L}])', 'u').test(text) ? code : '';
  }
  /** The scope a request works on: the one the person chose, else the selection when there is one, "all slides" when the words say so, else the slide. */
  function aiChooseScope(chosen, hasSelection, request) {
    if (chosen === 'selection') return hasSelection ? 'selection' : 'slide';
    if (chosen === 'slide' || chosen === 'deck') return chosen;
    if (/(?<![\p{L}])(?:all|every|each|whole|entire|alle|elke|iedere|hele|toutes|tous|chaque)\s+(?:the\s+|de\s+|les\s+)?(?:slides?|deck|presentation|dia(?:'|’)?s?|diapositives?|presentatie|présentation)(?![\p{L}])/iu.test(String(request || ''))) return 'deck';
    return hasSelection ? 'selection' : 'slide';
  }
  /** The text with each placeholder swapped for a numbered mark the translator keeps: { text, tokens }. */
  function aiMaskPlaceholders(text) {
    const tokens = [];
    const masked = String(text).replace(AI_MASK_PATTERN, found => { tokens.push(found); return '<x' + (100 + tokens.length) + '/>'; });
    return { text: masked, tokens };
  }
  /** The translation with every mark turned back into its placeholder: { text, ok } (ok false when a mark was lost, doubled or made up). */
  function aiRestorePlaceholders(text, tokens) {
    let out = String(text), ok = true;
    tokens.forEach((token, at) => {
      const mark = new RegExp('<\\s*x\\s*' + (101 + at) + '\\s*/?\\s*>', 'gi');
      if ((out.match(mark) || []).length !== 1) ok = false;
      out = out.replace(mark, () => token);
    });
    return { text: out, ok: ok && !/<\s*x\s*1\d\d\s*\/?\s*>/i.test(out) };
  }
  /** The rows of the Translations list a scope covers: all, the slide's, or those inside the picked elements. */
  function aiPickRows(rows, scope, scene, picked) {
    if (scope === 'deck') return rows.slice();
    if (scope === 'slide') return rows.filter(row => row.scene === scene);
    return rows.filter(row => (picked || []).some(item => item === row.element || (item !== row.scene && item.contains(row.element))));
  }
  /** The model line for the panel from onDeviceAI.modelInfo(): { name, device ('GPU', 'CPU' or ''), state, percent (or null), reason }. */
  function aiModelLine(info) {
    const known = aiModelInfoOf(info);   // (its state and progress already made safe)
    return { name: known.name, device: known.device === 'gpu' ? 'GPU' : known.device === 'cpu' ? 'CPU' : '', state: known.state, percent: known.progress === null ? null : Math.round(known.progress * 100), reason: known.reason || '' };
  }
  /** What the browser's availability word means for the panel when the model line is not there (state of the browser's own model). */
  function aiStateOfAvailability(word) { return word === 'available' ? 'ready' : word === 'downloading' ? 'downloading' : word === 'unavailable' ? 'unavailable' : 'not-set-up'; }
  /** The changes grouped by slide in their order of first appearance: [{ slide, title, items }]. */
  function aiGroupBySlide(changes) {
    const groups = [];
    changes.forEach(change => {
      let group = groups.find(item => item.slide === change.slide);
      if (!group) { group = { slide: change.slide, title: change.title || change.slide, items: [] }; groups.push(group); }
      group.items.push(change);
    });
    return groups;
  }
  /** The child numbers from a slide down to an element (the same walk finds it again after a redraw). */
  function aiPathIn(scene, element) {
    const path = [];
    for (let node = element; node && node !== scene; node = node.parentElement) path.unshift(Array.prototype.indexOf.call(node.parentElement.children, node));
    return path;
  }
  /** Gives each change that holds its element (`node`) its path from the slide, once every insert is done (a point added in the middle of a list moves the places of the others). */
  function aiSettlePaths(changes, scene) { changes.forEach(change => { if (change.node) change.path = aiPathIn(scene, change.node); }); }   // (the element stays on the change: Undo finds it even when the others were undone first)
  /** The element a change made: its own element while it is still in the slide, else the one at its path. */
  function aiElementOf(change, scene) { return change.node && change.node.isConnected && scene.contains(change.node) ? change.node : aiAtPath(scene, change.path); }
  /** The element at a path from a slide (null when it is not there). */
  function aiAtPath(scene, path) {
    let node = scene;
    for (const index of path || []) node = node && node.children[index];
    return node || null;
  }

  /** An interface text as HTML where only the {names} listed in `words` are slide words (they say their own language); the rest is English. */
  function aiFillHtml(key, values, words) {
    return escapeHtml(ui(key)).replace(/\{(\w+)\}/g, (whole, name) => !values || !Object.prototype.hasOwnProperty.call(values, name) ? whole : (words || []).includes(name) ? slideWordsHtml(String(values[name])) : escapeHtml(String(values[name])));
  }
  /** True when an undo step is in `list`: the same object, or the copy Undo and Redo make of it (the same time and label). */
  function aiStepIn(list, step) { return !!step && list.some(each => each === step || (each.time === step.time && each.label === step.label)); }
  /** True while an undo step is done: it is in the history; not while Ctrl+Z holds it for Redo, nor after a new edit dropped it; a step that fell off the oldest end of a full history stays done. */
  function aiStepLive(step, history, future, limit) {
    if (!step) return false;
    if (aiStepIn(history, step)) return true;
    if (aiStepIn(future, step)) return false;
    return history.length >= limit && !history.some(each => each.time < step.time);
  }
  /** Which of the changes Apply made are taken back: all of them when the Apply step is not done (`applied` false), else each one whose own Undo step is done (`live(step)`). */
  function aiChangeStates(changes, applied, live) { return changes.map(change => !applied || (!!change.undoStep && live(change.undoStep))); }
  /** Where the words of `before` and `after` differ, word by word: { start, end (places in `before`), text (the words that go there) }, or null when the words are the same. */
  function aiChangedRange(before, after) {
    const tokens = text => Array.from(String(text).matchAll(/\S+/gu), found => ({ word: found[0], start: found.index, end: found.index + found[0].length }));
    const old = tokens(before), now = tokens(after);
    let head = 0, tail = 0;
    while (head < old.length && head < now.length && old[head].word === now[head].word) head++;
    while (tail < old.length - head && tail < now.length - head && old[old.length - 1 - tail].word === now[now.length - 1 - tail].word) tail++;
    const gone = old.slice(head, old.length - tail), come = now.slice(head, now.length - tail);
    if (!gone.length && !come.length) return null;
    const words = come.length ? String(after).slice(come[0].start, come[come.length - 1].end) : '';
    if (gone.length && words) return { start: gone[0].start, end: gone[gone.length - 1].end, text: words };
    if (gone.length) return head ? { start: old[head - 1].end, end: gone[gone.length - 1].end, text: '' } : { start: gone[0].start, end: tail ? old[old.length - tail].start : gone[gone.length - 1].end, text: '' };   // (words taken out: with the space before them)
    if (head) return { start: old[head - 1].end, end: old[head - 1].end, text: ' ' + words };   // (words put in after a word that stays)
    return old.length ? { start: old[0].start, end: old[0].start, text: words + ' ' } : { start: 0, end: String(before).length, text: words };
  }
  /** Puts `text` in place of `element`'s words, changing only the words that differ: the formatting of the words that stay (a bold word) stays. */
  function aiRewriteIn(element, text) {
    const change = aiChangedRange(element.textContent, text);
    if (!change) return;
    const range = aiRangeAt(element, change.start, change.end);
    range.deleteContents();
    if (change.text) range.insertNode(element.ownerDocument.createTextNode(change.text));
    element.normalize();
  }

  const aiAssistant = {
    askId: 0,          // the number of the newest ask (an older one that ends later leaves the buttons alone)
    listening: false,  // the model-state listener is added once
    appliedStep: null, // the undo step Apply made (the change list follows it through Ctrl+Z and Redo)
    finalOf: new WeakMap(),   // an undo step that left both the history and the redo list -> whether it stayed done (it never comes back)
    base: null,        // { key, provider, session, layouts } the session that holds the guide (cloned for each request)
    controller: null,
    request: '',
    chosenScope: null, // the scope the person picked on the chip (null: it follows the selection and the words)
    result: null,      // { actions, rejected, message, ctx } the proposal not applied yet
    applied: [],       // the changes the last Apply made: [{ kind, slide, title, text, path, undone, ... }]
    panel: null,       // the docked panel (made once)
    opener: null,      // what had the keyboard before the panel opened
    watch: 0,          // the timer that follows the slide and the selection while the panel is open
    pick: null,        // the selection as model elements: { scene, elements, count, label }
    signature: '',     // what the scope chip last showed
    modelAsk: 0,       // the newest read of the model line
    helpItems: null,   // the menu bar's commands with their place, for questions (made once)

    /* ---- What it works on (the scope chip) and what it looked at ---- */
    /** The slide in the model with this name, or null. */
    sceneNamed(name) { return editor.modelScenes().find(scene => scene.getAttribute('data-name') === name) || null; },
    /** What is selected on the slide, as model elements: { scene, elements (the picked element), count (texts in it), label } or null (nothing with words). */
    readPick() {
      const scene = editor.selected;
      if (!scene || !editorCanvas.scene) return null;
      let from = null;
      try { const target = aiWriting.textTarget(); from = target ? target.host : editorCanvas.selected; } catch (error) { from = editorCanvas.selected; }
      let twin = null;
      for (let node = from; node && node !== editorCanvas.scene && !twin; node = node.parentElement) twin = editorTools.modelTwinOf(node, editorCanvas.scene, scene);
      if (!twin) return null;
      const texts = this.textsOf(scene).filter(element => element === twin || twin.contains(element) || element.contains(twin));   // (a click on the words inside a point picks that point)
      if (!texts.length) return null;
      const first = this.wordsOf(texts[0], this.shownCode()).replace(/\s+/g, ' ').trim();
      return { scene, elements: [twin], count: texts.length, quoted: texts.length === 1, label: texts.length === 1 ? '“' + (first.length > 40 ? first.slice(0, 38) + '…' : first) + '”' : countText(texts.length, 'ai.lookedTextsOne', 'ai.lookedTexts') };
    },
    /** The scope in use now (the chip's choice, else automatic). */
    scopeNow() { return aiChooseScope(this.chosenScope, !!this.pick, this.panel ? this.panel.querySelector('textarea').value : this.request); },
    /** The panel's scope chip, the "looked at" line and the quick-start chips follow the slide and the selection (called every moment the panel is open). */
    refresh() {
      const panel = this.panel;
      if (!panel || panel.hidden) return;
      if (!editor.isOpen() || !panel.isConnected) { this.close(true); return; }
      this.followHistory();
      this.coverBehind();
      const inside = panel.contains(document.activeElement);
      if (!inside || !this.pick || this.pick.scene !== editor.selected) this.pick = this.readPick();
      const scope = this.scopeNow(), select = panel.querySelector('.ai-scope-select'), scene = editor.selected;
      const name = scene ? editorLanguages.titleOf(scene) || scene.getAttribute('data-name') : '';
      const looked = scope === 'selection' && this.pick ? aiFillHtml('ai.lookedSelection', { name, what: this.pick.label }, this.pick.quoted ? ['name', 'what'] : ['name']) : scope === 'deck' ? aiFillHtml('ai.lookedDeck', { count: editor.modelScenes().length }, []) : aiFillHtml('ai.lookedSlide', { name }, ['name']);
      const key = [scope, !!this.pick, looked].join('|');
      if (key === this.signature) return;
      this.signature = key;
      select.querySelector('[value="selection"]').disabled = !this.pick;
      select.value = scope;
      panel.querySelector('.ai-looked').innerHTML = looked;
    },

    /** On a phone the panel is a bottom sheet over the slide area: the parts it covers take no keyboard or touch while it is open (inert); `off` gives them back. */
    coverBehind(off) {
      const box = !off && this.isOpen() && editor.element && editor.element.matches('.is-sheet, .is-narrow') ? this.panel.getBoundingClientRect() : null;
      if (!editor.element) return;
      editor.element.querySelectorAll(':scope > :is(.editor-canvas, .editor-form, .editor-timeline, .editor-bottom)').forEach(part => {
        const rect = box ? part.getBoundingClientRect() : null;
        const covered = !!rect && rect.height > 0 && rect.bottom > box.top && rect.top < box.bottom;
        if (covered && !part.inert) { part.inert = true; part.setAttribute('data-ai-inert', ''); }
        else if (!covered && part.hasAttribute('data-ai-inert')) { part.inert = false; part.removeAttribute('data-ai-inert'); }
      });
    },

    /* ---- The model: name, device and state ---- */
    /** The model line: onDeviceAI.modelInfo() when the engine has it, else the browser's own model and its availability. */
    async readModel() {
      if (typeof onDeviceAI.modelInfo === 'function') {
        let info = null;
        try { info = onDeviceAI.modelInfo(); } catch (error) { /* the line says the browser's own model */ }
        if (info && info.provider === 'builtin' && info.state === 'unavailable' && onDeviceAI.language() !== 'en' && (await onDeviceAI.check('prompt', 'en')) === 'available') info = Object.assign({}, info, { state: 'ready', reason: null });   // (no model for the slides' language: the assistant asks it in English: languageOf)
        if (info) return info;
      }
      let word = 'unknown';
      try { word = await onDeviceAI.check('prompt', onDeviceAI.language()); } catch (error) { word = 'unavailable'; }
      return { provider: 'builtin', name: ui('ai.modelBuiltin'), device: null, state: aiStateOfAvailability(word), progress: null, reason: null };
    },
    /** Draws the model line: its name, GPU or CPU, its state in words, a progress bar while it downloads. */
    async drawModel() {
      const panel = this.panel;
      if (!panel || panel.hidden) return;
      const asked = ++this.modelAsk, info = await this.readModel();
      if (asked !== this.modelAsk || !panel.isConnected) return;
      const line = aiModelLine(info), busy = !!this.controller && line.state === 'ready';
      const state = busy ? 'busy' : line.state;
      const words = { ready: 'ai.modelReady', downloading: 'ai.modelDownloading', loading: 'ai.modelLoading', warming: 'ai.modelWarming', busy: 'ai.modelBusy', unavailable: 'ai.modelUnavailable', 'not-set-up': 'ai.modelNotSetUp' }[state];
      panel.querySelector('.ai-model-name').textContent = line.name || ui('ai.modelBuiltin');
      const device = panel.querySelector('.ai-model-device');
      device.textContent = line.device; device.hidden = !line.device;
      const stateElement = panel.querySelector('.ai-model-state');
      stateElement.className = 'ai-model-state is-' + state;
      if (stateElement.textContent !== ui(words)) stateElement.textContent = ui(words);   // (the live region speaks a change of state, not each percent)
      const bar = panel.querySelector('.ai-model-bar');
      const measured = line.percent !== null && (state === 'downloading' || state === 'warming');
      bar.hidden = !(measured || state === 'loading');
      if (measured) bar.value = line.percent / 100; else bar.removeAttribute('value');   // (loading: a bar that moves without a share)
      const reason = panel.querySelector('.ai-model-reason');
      reason.textContent = line.reason && state !== 'ready' ? line.reason : ''; reason.hidden = !reason.textContent;
    },

    /* ---- The docked panel ---- */
    /** The panel's box: model line, scope chip, what it looked at, the empty state with quick-start chips, the log, the changes and the ask field. */
    build() {
      const panel = this.panel = document.createElement('aside');
      panel.className = 'editor-assistant';
      panel.hidden = true;
      panel.tabIndex = -1;
      panel.setAttribute('role', 'region');
      panel.setAttribute('aria-labelledby', 'aiAssistantTitle');
      panel.innerHTML = '<div class="ai-resize" role="separator" aria-orientation="vertical" tabindex="0" aria-label="' + escapeHtml(ui('ai.resize')) + '" aria-valuemin="280" aria-valuemax="640"></div>' +
        '<header class="ai-head"><b id="aiAssistantTitle">' + escapeHtml(ui('ai.assistantTitle')) + '</b><span class="ai-head-buttons">' +
        '<button type="button" class="ai-width" data-ai="wider" aria-label="' + escapeHtml(ui('ai.wider')) + '" title="' + escapeHtml(ui('ai.wider')) + '">&#8249;</button><button type="button" class="ai-width" data-ai="narrower" aria-label="' + escapeHtml(ui('ai.narrower')) + '" title="' + escapeHtml(ui('ai.narrower')) + '">&#8250;</button>' +
        '<button type="button" data-ai="close" aria-label="' + escapeHtml(ui('ai.close')) + '" title="' + escapeHtml(ui('ai.close')) + '">' + uiIcon('close') + '</button></span></header>' +
        '<div class="ai-model"><span class="ai-model-name"></span><span class="ai-model-device" hidden></span><span class="ai-model-state" role="status" aria-live="polite"></span>' +
        '<progress class="ai-model-bar" max="1" hidden aria-label="' + escapeHtml(ui('ai.modelProgress')) + '"></progress><span class="ai-model-reason" hidden></span></div>' +
        '<div class="ai-body" tabindex="0" role="region" aria-label="' + escapeHtml(ui('ai.assistantConversation')) + '"><div class="ai-empty"><p class="editor-note is-tip">' + escapeHtml(ui('ai.assistantIntro')) + '</p><div class="ai-chips" role="group" aria-label="' + escapeHtml(ui('ai.quickStart')) + '"></div></div>' +
        '<ul class="ai-log"></ul><div class="ai-actions"></div><div class="ai-changes"></div></div>' +
        '<p class="ai-progress" role="status" aria-live="polite"></p>' +
        '<div class="ai-compose"><div class="ai-scope-row"><label>' + escapeHtml(ui('ai.assistantScope')) + ' <select class="ai-scope-select"><option value="selection">' + escapeHtml(ui('ai.scopeSelection')) + '</option><option value="slide">' + escapeHtml(ui('ai.scopeSlide')) + '</option><option value="deck">' + escapeHtml(ui('ai.scopeDeck')) + '</option></select></label>' +
        '<span class="ai-looked"></span></div><textarea rows="3" aria-label="' + escapeHtml(ui('ai.assistantAsk')) + '" placeholder="' + escapeHtml(ui('ai.assistantPlaceholder')) + '"></textarea>' +
        '<div class="editor-buttons"><button type="button" class="is-primary" data-ai="ask">' + escapeHtml(ui('ai.assistantGo')) + '</button><button type="button" data-ai="stop" hidden>' + escapeHtml(ui('ai.stop')) + '</button></div>' +
        '<p class="editor-note ai-warn">' + escapeHtml(ui('ai.checkFacts')) + '</p></div>';
      editor.element.append(panel);
      const textarea = panel.querySelector('textarea');
      textarea.value = this.request;
      panel.addEventListener('click', event => {
        const chip = event.target.closest('[data-ai-chip]');
        if (chip) { textarea.value = chip.dataset.aiChip; textarea.focus({ preventScroll: true }); this.ask(textarea.value.trim()); return; }
        const what = event.target.closest('[data-ai]');
        if (what) {
          if (what.dataset.ai === 'ask') this.ask(textarea.value.trim());
          else if (what.dataset.ai === 'stop') this.stop();
          else if (what.dataset.ai === 'apply') this.apply();
          else if (what.dataset.ai === 'close') this.close();
          else if (what.dataset.ai === 'wider') this.widen(40);
          else if (what.dataset.ai === 'narrower') this.widen(-40);
          return;
        }
        const change = event.target.closest('[data-ai-show], [data-ai-undo]');
        if (!change) return;
        const entry = this.applied[Number((change.dataset.aiShow || change.dataset.aiUndo))];
        if (!entry) return;
        if (change.dataset.aiShow !== undefined) this.show(entry); else this.undoChange(entry);
      });
      panel.addEventListener('change', event => { if (event.target.matches('.ai-scope-select')) { this.chosenScope = event.target.value; this.signature = ''; this.refresh(); } });
      panel.addEventListener('keydown', event => this.onKey(event, textarea));
      textarea.addEventListener('input', () => { this.request = textarea.value; this.refresh(); });
      panel.querySelector('.ai-resize').setAttribute('aria-valuenow', String(parseInt(getComputedStyle(editor.element).getPropertyValue('--assistant-width'), 10) || 380));
      this.buildResizer(panel.querySelector('.ai-resize'));
      if (!this.listening) { this.listening = true; document.addEventListener('ai-model-state', () => { this.dropStaleBase(); this.drawModel(); }); }
    },
    /** Esc closes the panel; Ctrl+Enter asks. */
    onKey(event, textarea) {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); this.close(); return; }
      if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && event.target === textarea) { event.preventDefault(); if (!this.controller) this.ask(textarea.value.trim()); }   // (not while a question is on its way: its Stop button is the way out)
    },
    /** The edge of the panel that sets its width: drag it, the left and right arrow keys (Home: narrowest, End: widest), or the Wider and Narrower buttons. */
    buildResizer(handle) {
      const set = width => {
        const room = editor.element.getBoundingClientRect().width, limit = Math.max(280, Math.min(640, Math.round(room * 0.55)));
        const next = Math.max(280, Math.min(limit, Math.round(width)));
        editor.element.style.setProperty('--assistant-width', next + 'px');
        handle.setAttribute('aria-valuenow', String(next));
        handle.setAttribute('aria-valuemax', String(limit));
        editorCanvas.refitIfResized();
      };
      const now = () => this.panel.getBoundingClientRect().width;
      handle.addEventListener('pointerdown', event => {
        event.preventDefault();
        handle.setPointerCapture(event.pointerId);
        const move = at => set(editor.element.getBoundingClientRect().right - at.clientX);
        const stop = () => { handle.removeEventListener('pointermove', move); handle.removeEventListener('pointerup', stop); handle.removeEventListener('pointercancel', stop); };
        handle.addEventListener('pointermove', move); handle.addEventListener('pointerup', stop); handle.addEventListener('pointercancel', stop);
      });
      this.widen = by => set(now() + by);   // (the Wider and Narrower buttons: a click, no drag needed)
      handle.addEventListener('keydown', event => {
        if (event.key === 'Home' || event.key === 'End') { event.preventDefault(); event.stopPropagation(); set(event.key === 'Home' ? 280 : 640); return; }
        const by = event.key === 'ArrowLeft' ? 24 : event.key === 'ArrowRight' ? -24 : 0;
        if (!by) return;
        event.preventDefault(); event.stopPropagation();
        set(now() + by);
      });
    },
    /** The quick-start chips of the empty state: write notes, make shorter, translate into another language of the talk. */
    drawChips() {
      const original = editorLanguages.originalCode().split('-')[0], other = ['nl', 'fr', 'en'].find(code => code !== original) || 'en';
      const chips = [[ui('ai.chipNotes'), ui('ai.chipNotesAsk')], [ui('ai.chipShorter'), ui('ai.chipShorterAsk')], [ui('ai.chipTranslate', { language: AI_LANGUAGE_ENGLISH[other] }), ui('ai.chipTranslateAsk', { language: AI_LANGUAGE_ENGLISH[other] })]];
      this.panel.querySelector('.ai-chips').innerHTML = chips.map(([label, ask]) => '<button type="button" class="ai-chip" data-ai-chip="' + escapeHtml(ask) + '">' + escapeHtml(label) + '</button>').join('');
    },
    /** Opens the panel beside the slide (AI › AI assistant…); the keyboard goes to the ask field, and Esc gives it back. */
    open() {
      if (!editor.isOpen()) return;
      const unusable = !onDeviceAI.has('prompt') && !(typeof onDeviceAI.modelInfo === 'function' && (onDeviceAI.modelInfo() || {}).provider);
      if (unusable) { showToast(ui('ai.toolMissing')); return; }
      editorCanvas.finishTyping();
      if (!this.panel || !this.panel.isConnected) this.build();
      const panel = this.panel, was = !panel.hidden;
      if (!was) this.opener = document.activeElement && document.activeElement !== document.body && !panel.contains(document.activeElement) ? document.activeElement : null;
      panel.hidden = false;
      editor.element.classList.add('has-assistant');
      if (!was && !motion.reduced) playAgain(panel, 'is-entering');
      this.signature = ''; this.pick = null;
      this.drawChips();
      this.refresh();
      this.drawModel();
      this.warmUp();
      if (this.result) this.drawActions(); else this.drawChanges();
      clearInterval(this.watch);
      this.watch = setInterval(() => this.refresh(), 400);
      editorCanvas.refitIfResized();
      panel.querySelector('textarea').focus({ preventScroll: true });
    },
    /** Starts the local model and its guide in the background when the panel opens, so the first question does not wait for them. */
    warmUp() {
      if (this.warming || this.base || !onDeviceAI.usingLocal()) return;
      const info = onDeviceAI.modelInfo();
      if (!info || info.state === 'not-set-up' || info.state === 'unavailable') return;
      this.warming = this.languageOf().then(language => this.baseSession(language, {})).catch(() => null).finally(() => { this.warming = null; });
    },
    /** Hides the panel; a question on its way stops; the keyboard goes back to what had it before (the slide when that is gone). */
    close(quiet) {
      const panel = this.panel;
      if (!panel || panel.hidden) return;
      this.stop();
      clearInterval(this.watch);
      this.watch = 0;
      panel.hidden = true;
      this.coverBehind(true);
      if (editor.element) editor.element.classList.remove('has-assistant');
      if (editor.isOpen()) editorCanvas.refitIfResized();
      const opener = this.opener;
      this.opener = null;
      if (quiet || !editor.isOpen()) return;
      if (opener && opener.isConnected && isTabStop(opener)) opener.focus({ preventScroll: true });
      else editor.focusRegion(0, true);
    },
    /** True while the panel shows. */
    isOpen() { return !!this.panel && this.panel.isConnected && !this.panel.hidden; },
    /** The model is not on this computer yet: asks in the panel, with its size and the disk space it needs; true for Download. */
    askDownload(signal) {
      return new Promise(resolve => {
        const ask = document.createElement('div');
        ask.className = 'ai-download-ask';
        ask.setAttribute('role', 'group');
        ask.innerHTML = '<p><b></b></p><p class="editor-note"></p><div class="editor-buttons"><button type="button" class="is-primary"></button><button type="button"></button></div>';
        ask.querySelector('b').textContent = ui('ai.assistantDownloadAsk');
        ask.querySelector('.editor-note').textContent = ui('ai.sizeNote');
        const [yes, no] = ask.querySelectorAll('button');
        yes.textContent = ui('ai.download');
        no.textContent = ui('editor.cancel');
        const done = answer => { ask.remove(); resolve(answer); };
        yes.addEventListener('click', () => done(true));
        no.addEventListener('click', () => done(false));
        signal.addEventListener('abort', () => done(false), { once: true });
        this.panel.querySelector('.ai-progress').after(ask);
        yes.focus();
      });
    },
    /** Stops the question on its way to the model. */
    stop() { if (this.controller) { const controller = this.controller; this.controller = null; controller.abort(); } },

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
      const info = () => ({ language: language.name, layouts: [], themes: themeLibrary.names().slice(0, 12), slideCount: editor.modelScenes().length });   // (the layouts that fit come with each request: layoutsFor)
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
      let text = scope === 'deck' ? aiOutlineContext(scenes.filter(each => !each.hasAttribute('data-backup') && !each.hasAttribute('data-skip')).map(each => ({ name: each.getAttribute('data-name'), title: editorLanguages.titleOf(each), seconds: Number(each.getAttribute('data-estimate')) || 0, words: aiWordCount(notesOf(each)) })), slide.name) + '\n' + aiSlideContext(Object.assign({}, slide, { texts: slide.texts.slice(0, 3) })) : aiSlideContext(slide);
      if (pick) text += '\nSelected: ' + targets.join(', ') + ' (the person selected ' + (targets.length === 1 ? 'this text' : 'these texts') + '). Change only ' + (targets.length === 1 ? 'it' : 'them') + '.';
      const kinds = aiActionsFor(request, scope);
      if (kinds.includes('addSlide')) text += '\nLayouts for a new slide:\n' + this.layoutsFor(request);
      if (kinds.includes('setClick') && blocks.length) text += '\nTo show a whole block (' + blocks.map((block, at) => 'b' + (at + 1)).join(', ') + ') on one click, give the block as the target of one setClick.';
      if (aiIsQuestion(request)) {
        const items = aiHelpItems(this.helpIndex(), request, 12);
        if (items.length) text += '\nMenu items of the editor that may answer the question:\n' + items.map(item => '- ' + item.path).join('\n');
      }
      return { text, scene, code, notes: slide.notes, picked: pick ? pick.elements : null, elements, blocks, texts: slide.texts.map(item => item.text), known: { translated: !!code, layouts: this.base ? this.base.layouts : [], targets: scope === 'deck' ? targets.slice(0, 3) : targets, headings: targets.filter((id, at) => elements[at].matches('h1, h2, h3, h4, h5, h6') && !elements[at].closest('li')), blocks: scope === 'deck' ? [] : blocks.map((block, at) => 'b' + (at + 1)), slides: scenes.map(each => each.getAttribute('data-name')), slideCount: scenes.length, languages: ['nl', 'fr', 'en'] } };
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
          if (action.text === was) problems.push({ action: at + 1, text: action.target + ' has the same words as before: ' + (aiWantsEvery(ctx.request) ? 'the request asks for new words for every text, so write new words for it too' : 'change them as asked, or leave this action out') });
          else if (ctx.keepLength && action.text.length > Math.ceil(was.length * 1.15) + 2) problems.push({ action: at + 1, text: 'the new text of ' + action.target + ' has ' + action.text.length + ' letters, the old one ' + was.length + ': keep it as short as before' });
          if (ctx.shorter && action.text.length >= before.replace(/\s+/g, ' ').trim().length) problems.push({ action: at + 1, text: 'the new text of ' + action.target + ' has ' + action.text.length + ' letters, the old one ' + before.replace(/\s+/g, ' ').trim().length + ': make it shorter' });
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
      if (all.length > 40 && !signal.aborted && (await onDeviceAI.check('detector')) === 'available') {   // (never a download in the middle of a check)
        try {
          const found = await onDeviceAI.detect(all, { signal });
          if (found && found.confidence > 0.7 && aiBaseLanguage(found.code) !== language.code) problems.push({ action: 1, text: 'the slide texts are in ' + (AI_LANGUAGE_ENGLISH[aiBaseLanguage(found.code)] || found.code) + ', not in ' + (AI_LANGUAGE_ENGLISH[language.code] || language.name) + ': write them in ' + (AI_LANGUAGE_ENGLISH[language.code] || language.name) });
        } catch (error) { /* no detector: the language is not checked */ }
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
      const ctx = Object.assign(this.context(scope, request), { request, scope, shorter: aiWantsShorter(request), keepLength: aiKeepsLength(request) });
      const allKinds = aiActionsFor(request, scope), kinds = ctx.code ? allKinds.filter(kind => !AI_ORIGINAL_ONLY.includes(kind)) : allKinds;
      if (ctx.code && allKinds.length && !kinds.length) { say(ui('ai.translatedOnly', { language: editorLanguages.nameOf(ctx.code), original: editorLanguages.originalName() })); return; }   // (new words with no original: refused, and why)
      const language = await this.languageOf();
      const base = await this.readySession(language, run);
      if (!base) return;
      ctx.known.layouts = base.layouts;
      const asker = this.modelAsker(run.session, this.schemaFor(base, kinds, ctx), ctx, base.provider, signal);
      say(ui('ai.assistantThinking'));
      const typed = aiRequestLanguage(request), question = aiIsQuestion(request) || aiWantsIdeas(request);
      let answer = await asker.ask(this.firstPrompt(ctx, request, language, typed));
      if (!question && !answer.ok.length && kinds.length && !signal.aborted) {   // (words came back but no change: asked once more, for the actions)
        say(ui('ai.assistantFixing'));
        const again = await asker.ask('No action came back. Give the actions that do the request (' + kinds.join(', ') + '), as JSON.');
        if (again.ok.length) answer = again;
      }
      if (question) { answer.ok = []; answer.rejected = []; }   // (a question changes nothing)
      const checked = await this.checkAndFix(answer, asker.ask, { ctx, language, signal, say, note });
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
      if (!this.base && ['downloadable', 'unknown'].includes(await onDeviceAI.check('prompt', language.ask))) {   // (a download of a few gigabytes: only when asked for)
        say('');
        if (!(await this.askDownload(signal))) return null;
        say(ui('ai.working'));
      }
      if (this.warming) await this.warming;
      const base = await this.baseSession(language, { onProgress: share => say(ui('ai.downloadingShare', { percent: Math.round(share * 100) })) });
      run.session = typeof base.session.clone === 'function' ? await base.session.clone({ signal }) : base.session;
      return base;
    },
    /** The answer's JSON schema: only the kinds the request asks for, only the ids on the slide, lengths capped for the browser's model. */
    schemaFor(base, kinds, ctx) {
      const schema = aiAssistantSchema(base.layouts, kinds.length ? kinds : ['rewrite'], ctx.known.targets.concat(ctx.known.blocks || []));
      if (base.provider === 'builtin') aiCapLengths(schema);   // (the browser's model has no answer limit: caps on each text keep it from running on until its quota is gone)
      if (!kinds.length) schema.properties.actions.maxItems = 0;   // (a question or ideas: an answer, no change)
      else {
        schema.properties.actions.minItems = 1;   // (a change was asked for: at least one action, not only words)
        if (ctx.picked && ctx.known.targets.length === 1 && kinds.length === 1) schema.properties.actions.maxItems = 1;   // (one selected text, new words for it: one answer, not a list of tries)
      }
      return schema;
    },
    /** Asks the session with the schema and checks each answer: { ask(text) -> { ok, rejected, message, answer }, timedOut() }; the browser's model gets one deadline of 90 s for the whole question. */
    modelAsker(session, schema, ctx, provider, signal) {
      const deadline = provider === 'builtin' && typeof AbortSignal.any === 'function' && typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(90000) : null;   // (the asks, the once more and the fix rounds together)
      let timedOut = false;
      const ask = async text => {
        let answer = '';
        if (timedOut) return { ok: [], rejected: [], message: '', answer: '' };   // (the time is up: no more rounds)
        if (!deadline) answer = await session.prompt(text, { responseConstraint: schema, signal });
        else {   // (the browser's model has no answer limit and can loop until its quota is gone, minutes later: a question gets 90 s, then counts as no answer)
          try { answer = await session.prompt(text, { responseConstraint: schema, signal: AbortSignal.any([signal, deadline]) }); } catch (error) { if (signal.aborted || !error || error.name !== 'TimeoutError') throw error; timedOut = true; }
        }
        const parsed = aiParseJson(answer) || {};
        return Object.assign(aiValidateActions(parsed.actions, ctx.known), { message: String(parsed.message || ''), answer: String(parsed.answer || '').trim() });
      };
      return { ask, timedOut: () => timedOut };
    },
    /** The first prompt: the context, the request, its language and the slide's, and what kind of answer it wants. */
    firstPrompt(ctx, request, language, typed) {
      const typedName = typed ? AI_LANGUAGE_ENGLISH[typed] : '', slideName = AI_LANGUAGE_ENGLISH[language.code] || language.name;
      const told = typedName && typed !== language.code ? '\n(The request is in ' + typedName + ', the slide in ' + slideName + ': texts on the slide stay in ' + slideName + '.)' : language.ask !== language.code ? '\n(Write the slide texts in ' + language.name + '.)' : '';
      return ctx.text + '\n\nRequest' + (typedName ? ' (in ' + typedName + '; write "message" and "answer" in ' + typedName + ')' : '') + ': ' + request + told + (aiIsQuestion(request) ? '\n(This is a question: answer it in "answer", with the menu path; no actions.)' : aiWantsIdeas(request) ? '\n(Write all the ideas asked for in "answer", each idea on its own line; no actions.)' : '');
    },
    /** The checked answer made whole: blocks, times that add up, a planned time from the notes when one was asked for and none came, no reply in another language. */
    finishAnswer(answer, kinds, ctx, typed) {
      answer.ok = this.fitTimes(this.wholeBlocks(answer.ok, ctx.request, ctx), ctx.request, ctx);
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
      const live = editor.modelScenes().filter(scene => !scene.hasAttribute('data-backup') && !scene.hasAttribute('data-skip')).map(scene => scene.getAttribute('data-name'));
      live.filter(name => !named.some(item => item.slide === name)).forEach(name => { const scene = this.sceneNamed(name); named.push({ slide: name, seconds: Number(scene && scene.getAttribute('data-estimate')) || 30 }); });   // (a slide the plan left out keeps its share)
      const fitted = aiScaleTimes(named, total);
      return actions.filter(action => action.type !== 'setTime').concat(fitted.map(item => ({ type: 'setTime', slide: item.slide, seconds: item.seconds })));
    },
    /** A timing plan made by the app: every slide shown in the talk gets a share of `total` seconds by what it has to say (its words, its notes, its clicks); the result is a proposal. */
    planTimes(total, say) {
      const live = editor.modelScenes().filter(scene => !scene.hasAttribute('data-backup') && !scene.hasAttribute('data-skip'));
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
    /** The model's answer to a question (or its ideas) in the panel, a paragraph a line; its words in the request's language. */
    showAnswer(text, language) {
      const box = document.createElement('li');
      box.className = 'ai-answer';
      if (language) box.lang = language;
      aiAnswerLines(text).slice(0, 30).forEach(line => { const paragraph = document.createElement('p'); paragraph.textContent = line; box.appendChild(paragraph); });
      this.panel.querySelector('.ai-log').appendChild(box);
    },
    /** Hands the answer's problems back to the model, at most twice, until a check finds none; gives the final answer and the problems that were fixed. */
    async checkAndFix(answer, askModel, run) {
      const { ctx, language, signal, say, note } = run, fixed = [];
      for (let round = 1; round <= 2 && answer.ok.length; round++) {
        say(ui('ai.assistantChecking'));
        const problems = await this.selfCheck(answer.ok, ctx, language, signal);
        if (!problems.length) break;
        note(countText(problems.length, 'ai.assistantRoundOne', 'ai.assistantRound', { round }));
        say(ui('ai.assistantFixing'));
        const again = await askModel(aiProblemsPrompt(problems));
        if (!again.ok.length) break;
        if (!again.answer) again.answer = answer.answer;
        const left = await this.selfCheck(again.ok, ctx, language, signal);
        problems.filter(problem => !left.some(other => other.text === problem.text)).forEach(problem => fixed.push(problem.text));
        answer = again;
        if (!left.length) break;
      }
      return { answer, fixed };
    },

    /* ---- The proposal and the change list ---- */
    /** One action as its interface text: [key, values, the {names} that are slide words]. */
    describeParts(action) {
      const short = value => { const text = String(value || ''); return text.length > 90 ? text.slice(0, 88) + '…' : text; };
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
    /** Lists the proposed changes, each with a tick box, and the button that applies them. */
    drawActions() {
      const result = this.result, list = this.panel.querySelector('.ai-actions');
      this.panel.querySelector('.ai-changes').innerHTML = '';
      if (!result) { list.innerHTML = ''; return; }
      const from = result.source || editorLanguages.originalCode().split('-')[0];
      const detail = action => action.type === 'translateSlide' ? '<details><summary>' + escapeHtml(ui('ai.showTexts')) + '</summary><ul class="ai-diff">' + action.items.map(item => '<li><del lang="' + escapeHtml(from) + '">' + escapeHtml(machineTranslation.plainOf(item.words)) + '</del> <ins lang="' + escapeHtml(action.language) + '">' + escapeHtml(machineTranslation.plainOf(item.value)) + '</ins></li>').join('') + '</ul></details>' : '';
      list.innerHTML = '<h4 class="ai-heading" aria-level="2">' + escapeHtml(ui('ai.proposal')) + '</h4>' + (result.actions.length ? '<ul class="ai-action-list">' + result.actions.map((action, at) => '<li><label><input type="checkbox" checked data-ai-pick="' + at + '"> ' + this.describeHtml(action) + '</label>' + detail(action) + '</li>').join('') + '</ul>' : '') +
        (result.rejected.length ? '<p class="editor-note">' + escapeHtml(countText(result.rejected.length, 'ai.assistantRejectedOne', 'ai.assistantRejected')) + ' ' + escapeHtml(Array.from(new Set(result.rejected.map(item => ui(item.reason)))).join(' ')) + '</p>' : '') +
        (result.actions.length ? '<div class="editor-buttons"><button type="button" class="is-primary" data-ai="apply">' + escapeHtml(ui('ai.assistantApply')) + '</button></div>' : '');
    },
    /** The changes made, a heading per slide, each with Show (selects it on the slide) and Undo (this change only). */
    drawChanges() {
      const box = this.panel.querySelector('.ai-changes'), was = document.activeElement, inside = box.contains(was);
      const mark = inside && was.dataset ? (was.dataset.aiShow !== undefined ? '[data-ai-show="' + was.dataset.aiShow + '"]' : was.dataset.aiUndo !== undefined ? '[data-ai-undo="' + was.dataset.aiUndo + '"]' : '') : '';
      if (!this.applied.length) { box.innerHTML = ''; return; }
      const groups = aiGroupBySlide(this.applied.map((change, at) => Object.assign({ at }, change)));
      box.innerHTML = '<h4 class="ai-heading" tabindex="-1" aria-level="2">' + escapeHtml(ui('ai.changesMade')) + '</h4>' + groups.map(group => '<section class="ai-change-slide" aria-label="' + escapeHtml(group.title) + '"><h4 aria-level="3">' + slideWordsHtml(group.title) + '</h4><ul class="ai-change-list">' +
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
      showToast(ui('ai.changeUndone'));
    },
    /** Does the ticked changes as ONE undo step; the panel then lists what was done, each with Show and Undo. */
    apply() {
      const result = this.result;
      if (!result) return;
      const picked = Array.from(this.panel.querySelectorAll('[data-ai-pick]')).filter(input => input.checked).map(input => result.actions[Number(input.dataset.aiPick)]);
      if (!picked.length) return;
      const ctx = result.ctx, scene = ctx.scene;
      if (scene && !scene.isConnected && picked.some(action => action.type !== 'translateSlide')) { showToast(ui('ai.textGone')); return; }
      const fromApply = this.panel.querySelector('.ai-actions').contains(document.activeElement), lastStep = editor.history[editor.history.length - 1];
      const run = { ctx, scene, after: scene, points: new Map(), addedNow: new Set(), skipped: 0, changes: [], titleOf: each => editorLanguages.titleOf(each) || each.getAttribute('data-name') };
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
      changes.forEach(change => { if (change.kind === 'addSlide' && change.made) { change.after = change.made.outerHTML; delete change.made; } });   // (the slide as Apply left it: Undo removes it only while it is still so)
      this.result = null;
      this.panel.querySelector('.ai-actions').innerHTML = '';
      this.drawChanges();
      if (fromApply) { const heading = this.panel.querySelector('.ai-changes .ai-heading'); (heading || this.panel.querySelector('textarea')).focus({ preventScroll: true }); }   // (Apply went away: the keyboard goes to the list of changes)
      if (changes.length || run.skipped) this.panel.querySelector('.ai-progress').textContent = (changes.length ? countText(changes.length, 'ai.assistantAppliedOne', 'ai.assistantApplied') : '') + (run.skipped ? ' ' + countText(run.skipped, 'ai.applySkippedOne', 'ai.applySkipped') : '');
      if (translate) runSafely('ai translate', () => aiDeck.openTranslate(translate.language));
    },
  };

  /** Speaker notes made of lines of text, as paragraphs of `aside` (its words before go). */
  function aiFillNotes(aside, text) {
    aside.textContent = '';
    String(text).split(/\n+/).map(line => line.trim()).filter(Boolean).forEach(line => { const paragraph = aside.ownerDocument.createElement('p'); paragraph.textContent = line; aside.appendChild(paragraph); });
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
        const { ctx, scene } = run, element = ctx.elements[Number(action.target.slice(1))];
        if (!element || !element.isConnected || this.wordsOf(element, ctx.code) !== ctx.texts[Number(action.target.slice(1))]) return;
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
        const { ctx, scene } = run;
        if (!scene) return;
        let notes = scene.querySelector(':scope > aside.speaker-notes');
        const before = notes ? notes.outerHTML : '';
        if (!notes) { notes = scene.ownerDocument.createElement('aside'); notes.className = 'speaker-notes'; scene.appendChild(notes); }
        if (ctx.code) editorLanguages.store(notes, ctx.code, editorLanguages.notesHtml(action.text.split(/\n+/).map(line => line.trim()).filter(Boolean).join('\n')), 'machine');   // (the canvas shows a translation: the notes in that language)
        else aiFillNotes(notes, action.text);
        run.record('notes', action, scene, { node: notes, before, after: notes.outerHTML });
      },
      undo(change, scene, label) {
        const notes = scene.querySelector(':scope > aside.speaker-notes');
        if ((notes ? notes.outerHTML : '') !== change.after) return 'ai.cannotUndo';
        this.withLabel(label, () => editor.edit(() => {
          if (!change.before) { if (notes) notes.remove(); return; }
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
          let aside = made.scene.querySelector(':scope > aside.speaker-notes');
          if (!aside) { aside = made.scene.ownerDocument.createElement('aside'); aside.className = 'speaker-notes'; made.scene.appendChild(aside); }
          Array.from(aside.attributes).forEach(attribute => { if (/^data-(tr-|sample)/.test(attribute.name)) aside.removeAttribute(attribute.name); });
          aiFillNotes(aside, action.notes);
        }
        run.after = editor.insertSlide(made.scene, run.after);
        run.record('addSlide', action, run.after, { made: run.after });
      },
      undo(change, scene, label) {
        const all = editor.modelScenes();
        if (scene && change.after && scene.outerHTML !== change.after) return 'ai.slideChanged';   // (edited by hand since: never thrown away)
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
