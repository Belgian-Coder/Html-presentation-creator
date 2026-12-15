//@ Section 17: the AI assistant's pure helpers (aiAssistant, in 17-editor-ai-assistant-panel, -ask and -apply): the guide (system prompt), the answer schema, the actions checked against the deck, the language a request names, placeholders kept in a translation, the model line, change groups, paths from a slide to an element, the undo steps a change list follows, word-level rewrites that keep formatting.
//@ uses: escapeHtml, ui, slideWordsHtml, aiRangeAt, aiIsQuestion, aiModelInfoOf (from 03-helpers, 04-texts, 04b-languages, 17-editor-ai-text, 17-editor-ai-requests, 17-editor-ai-local)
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

  /** The system prompt. `info`: { language (a name), layouts: [{ name, category, keywords }], themes: [names] }. It never names what changes as the deck is edited (the number of slides comes with each request), so the local model can keep what it read of it. */
  function aiAssistantGuide(info) {
    if (info.short) return aiShortGuide(info);
    const layouts = (info.layouts || []).map(item => '- ' + item.name + (item.category ? ' (' + item.category + ')' : '') + (item.keywords ? ': ' + item.keywords : '')).join('\n');
    return [
      'You are the assistant inside a presentation editor. A slide has a name, a title, texts (ids t0, t1, …), speaker notes, a planned time in seconds and click steps (a text appears on click N, with a click effect).',
      'You answer only with JSON, on one line (no line breaks, no indents): {"message": one short sentence, "answer": text or "", "actions": [...]}. A change has "answer": "".',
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
  /** Round 250: the guide for the local model on the processor (CPU, one thread: every word of the guide costs time): the answer's form, the actions in a few words, the rules and one example. `info` as aiAssistantGuide's. */
  function aiShortGuide(info) {
    return [
      'You are the assistant of a presentation editor. A slide has texts t0, t1, … (on click N or with the slide), speaker notes and a planned time.',
      'Answer only JSON on one line: {"message": short sentence, "answer": text or "", "actions": [...]}. "message" and "answer" in the language of the request; slide texts in ' + (info.language || 'English') + ' unless a translation is asked.',
      'Do only what is asked. A question: the answer in "answer", no actions.',
      'Actions: rewrite {target, text}; addPoint {after, text}; setNotes {text}; setTime {seconds, slide}; setClick {target (a text or block b1), step, effect}; addSlide {layout, title, texts, notes}; reorder {slide, position}; splitSlide; suggestChart {title, data [{label, value}]}; translate {language}.',
      'Titles at most 8 words, other texts at most 20. No made-up numbers. Shorter means fewer letters.',
      'Example. Texts t1 "Costs rise and the old system is slow". Request: punchier, and notes.',
      'Answer: {"message":"Done.","answer":"","actions":[{"type":"rewrite","target":"t1","text":"Costs rise. The old system holds us back."},{"type":"setNotes","text":"Start with last year\'s bill."}]}',
      'Example. Menu item: File › Share and export…. Request: Hoe deel ik mijn dia\'s?',   // (round 251: a Dutch question answered in Dutch, with the real menu path)
      'Answer: {"message":"","answer":"Kies File › Share and export… en kies hoe je deelt.","actions":[]}',
    ].join('\n');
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
      `known`: { layouts: [names], targets: [ids], slides: [names], slideCount, languages: [codes], headings, lastPoint (the last point of a list: where one more point goes when the model names a heading) }. */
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
        let target = String((type === 'rewrite' ? action.target : action.after || action.target) || ''), words = text(action.text, 600);
        if (type === 'addPoint' && (known.headings || []).includes(target) && known.lastPoint) target = known.lastPoint;   // (one more point "after the title": at the end of the list, as a person means it)
        if (!(known.targets || []).includes(target) || (type === 'addPoint' && (known.headings || []).includes(target))) return reject('ai.rejectTarget');   // (a point is never added after a heading)
        if (!words) return reject('ai.rejectEmpty');
        if (type === 'rewrite' && ok.some(item => item.type === 'rewrite' && item.target === target)) return reject('ai.rejectTwice');
        return ok.push(type === 'rewrite' ? { type, target, text: words } : { type, after: target, text: words });
      }
      if (type === 'setNotes') {
        const words = String(action.text || '').trim().replace(/^(?:\*\*)?(?:speaker\s*notes?|notes?\s+(?:de\s+l['’]orateur|du\s+présentateur|for\s+the\s+speaker)|notes|sprekers?\s*notities?|notities)(?:\*\*)?\s*:\s*(?:\*\*)?\s*/iu, '').trim().slice(0, 3000);   // (round 250: without a label the model put in front: "Speaker notes:", "Sprekersnotities:", "Notes :"; a note that starts "Note: …" or "Notitie: …" keeps it)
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
  /** The follow-up prompt that hands the problems the app found back to the model. `problems`: [{ action (its number, from 1), text }]; `redo`: the texts asked for again on their own (then only their rewrites come back). */
  function aiProblemsPrompt(problems, redo) {
    return 'The editor checked your actions and found problems:\n' + problems.map(problem => '- action ' + problem.action + ': ' + problem.text).join('\n') +
      (redo && redo.length ? '\nGive new rewrite actions for ' + redo.join(', ') + ' only, as JSON, with these problems fixed: new words, not the words the text has now.'
        : '\nGive the whole answer again as JSON, with these problems fixed (shorter texts, all places filled, the right language). Keep what was fine.');
  }
  /** The texts a fix round may ask for on their own: the targets of the problems when every problem is about one rewritten text ([] when any problem is about something else). `problems`: [{ target? }]. */
  function aiRedoTargets(problems) {
    return problems.length && problems.every(problem => problem.target) ? Array.from(new Set(problems.map(problem => problem.target))) : [];
  }
  /** The actions of an answer with the rewrites of `fresh` in place of the ones of the same texts (a fix round that asked for a few texts again). */
  function aiMergeRewrites(actions, fresh) {
    const byTarget = new Map(fresh.filter(action => action.type === 'rewrite').map(action => [action.target, action]));
    return actions.map(action => (action.type === 'rewrite' && byTarget.has(action.target) ? byTarget.get(action.target) : action));
  }
  /* ---- The panel's pure helpers (unit-tested in tests/ai-assistant-panel.test.mjs) ---- */
  /** The words that name a language in a request, by code (English, Dutch and French; the model never decides the language). */
  const AI_LANGUAGE_WORDS = {
    nl: ['dutch', 'nederlands', 'néerlandais', 'neerlandais', 'flemish', 'vlaams', 'niederländisch', 'niederländische'],
    fr: ['french', 'français', 'francais', 'frans', 'französisch', 'französische'], en: ['english', 'engels', 'anglais', 'englisch', 'englische'],
    de: ['german', 'deutsch', 'deutsche', 'duits', 'allemand'],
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
      for (const match of text.matchAll(new RegExp('(?<![\\p{L}])' + word + '(?![\\p{L}])', 'gu'))) found.push({ code, at: match.index, target: /(?<![\p{L}])(?:to|into|naar|en|vers|ins|auf|in)\s+(?:the\s+|het\s+|l['’])?$/u.test(text.slice(0, match.index)) });
    }));
    found.sort((x, y) => x.at - y.at);
    const target = found.filter(item => item.target).pop() || found.pop();
    return target ? target.code : '';
  }
  /** Words that ask for other words, not the same words in another language (aiTranslateTarget): shorter, punchier, korter, plus court… */
  const AI_REWRITE_WORDS = /(?<![\p{L}])(?:short(?:er)?|long(?:er)?|simpler|simple|clearer|punchier|catchier|crisper|snappier|tighter|friendlier|formal(?:ly)?|informal|concise|bolder|kort(?:er)?|lang(?:er)?|eenvoudiger|simpeler|duidelijker|krachtiger|pakkender|beknopter|vlotter|court(?:e|es|s)?|long(?:ue|ues|s)?|clair(?:e|es|s)?|percutant(?:e|es|s)?|concis(?:e|es)?|accrocheu(?:r|se|rs|ses))(?![\p{L}])/u;
  /** The language to translate into when the request asks for a translation ("translate to Dutch", "make this Dutch", "vertaal naar het Frans", "Zet de titel van deze dia in het Frans", "Mets ce titre en anglais"), else ''. */
  function aiTranslateTarget(request) {
    const text = String(request || '').toLowerCase(), code = aiLanguageIn(text);
    if (!code || aiIsQuestion(text)) return '';   // ("how do I translate …?" asks for the way, not for a translation)
    if (/(?<![\p{L}])(?:translat\p{L}*|vertaal\p{L}*|vertalen|traduis\p{L}*|traduire|traduction|übersetz\p{L}*)(?![\p{L}])/u.test(text)) return code;
    const words = AI_LANGUAGE_WORDS[code].join('|');
    const verb = '(?:make|turn|put|convert|change|set|maak|zet|mets|mettez|met|rends|passe|schrijf|write|écris|ecris)', words5 = '(?:\\s+[\\p{L}\\p{N}’\'-]+){0,5}?';   // (round 250: up to five words between, "Zet de titel van deze dia in het Frans")
    const found = new RegExp('(?<![\\p{L}])' + verb + '(' + words5 + ')\\s+(?:(?:in|into|to|naar|en|op)\\s+)?(?:the\\s+|het\\s+|l[\'’])?(?:' + words + ')(?![\\p{L}])', 'u').exec(text);
    if (!found || /(?<![\p{L}])(?:and|then|et|puis|dan|add|voeg|ajoute)(?![\p{L}])/u.test(found[1])) return '';   // ("make the title shorter and add French notes": two requests, no translation)
    if (AI_REWRITE_WORDS.test(found[1])) return '';   // ("make the title shorter in French", "rends le titre plus court en anglais": a rewrite in that language, no translation)
    return /^\s*(?:schrijf|write|écris|ecris)/u.test(found[0]) && /(?<![\p{L}])(?:notes?|notities|sprekersnotities|new|nieuwe?|nouvelle|nouveau|a|an|een|une?|more|meer|plus)(?![\p{L}])/u.test(found[1]) ? '' : code;   // ("write notes in French", "schrijf een nieuwe titel in het Frans": new words, not a translation)
  }
  /** The scope a request works on: the one the person chose, else the selection when there is one, "all slides" when the words say so, else the slide. */
  function aiChooseScope(chosen, hasSelection, request) {
    if (chosen === 'selection') return hasSelection ? 'selection' : 'slide';
    if (chosen === 'slide' || chosen === 'deck') return chosen;
    if (/(?<![\p{L}])(?:all|every|each|whole|entire|alle|elke|iedere|hele|toutes|tous|chaque)\s+(?:the\s+|de\s+|les\s+)?(?:slides?|deck|presentation|dia(?:'|’)?s?|diapositives?|diapos?|presentatie|présentation)(?![\p{L}])/iu.test(String(request || ''))) return 'deck';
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
  /** Gives each change that holds its element (`node`) its path from its slide (round 253: notes of another slide from their own), once every insert is done (a point added in the middle of a list moves the places of the others). */
  function aiSettlePaths(changes, scene) {
    const slideOf = node => { for (let at = node; at; at = at.parentElement) if (at === scene) return scene; return node.closest ? node.closest('section.scene') : null; };
    changes.forEach(change => { const own = change.node && slideOf(change.node); if (own) change.path = aiPathIn(own, change.node); });
  }   // (the element stays on the change: Undo finds it even when the others were undone first)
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
  /** A slide's markup without its example points (data-sample: leaving the slide drops them) and without the space between tags, to tell whether the words were changed by hand. */
  function aiSlideSignature(scene) {
    const copy = scene.cloneNode(true);
    Array.from(copy.querySelectorAll('[data-sample]')).forEach(node => { (node.closest('li') || node).remove(); });
    return copy.outerHTML.replace(/>\s+</g, '><');
  }
  /** True when an undo step is in `list`: the same object, or the copy Undo and Redo make of it (the same id, given when the step is recorded). */
  function aiStepIn(list, step) { return !!step && list.some(each => each === step || (step.id !== undefined && each.id === step.id)); }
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
  /** Takes the empty formatting elements (an emptied <b></b>) out of `element`, the innermost first. */
  function aiDropEmptyFormatting(element) {
    Array.from(element.querySelectorAll('b,i,u,s,em,strong,mark,sub,sup,code')).reverse().forEach(inner => { if (!inner.textContent && !inner.querySelector('img,br,svg,video,audio,canvas')) inner.remove(); });
  }
  /** Where formatting whose words all go comes back in the new words (round 241): `spans` [{ start, count }] in words of the `goneCount` words that go; gives [{ from, count, index (of the span) }] in words of the `newCount` new ones, in order, never overlapping
      (formatting at the end stays at the end, at the start at the start, else at the same share of the way; its share of the words is kept, at least one word). */
  function aiPlaceFormatting(goneCount, newCount, spans) {
    const placed = [];
    if (!goneCount || !newCount) return placed;
    spans.forEach((span, index) => {
      const count = Math.max(1, Math.min(newCount, Math.round(span.count * newCount / goneCount)));
      const from = span.start + span.count >= goneCount ? newCount - count : span.start === 0 ? 0 : Math.max(0, Math.min(newCount - count, Math.round(span.start * newCount / goneCount)));
      const before = placed[placed.length - 1];
      if (!before || from >= before.from + before.count) placed.push({ from, count, index });
    });
    return placed;
  }
  /** Puts `text` in place of `element`'s words, changing only the words that differ: the formatting of the words that stay (a bold word) stays, and formatting whose words all change (an accent span) holds the new words in its place (aiPlaceFormatting). */
  function aiRewriteIn(element, text) {
    const change = aiChangedRange(element.textContent, text);
    if (!change) return;
    const doc = element.ownerDocument, words = value => (String(value).match(/\S+/g) || []).length;
    const offsetOf = node => { const range = doc.createRange(); range.setStart(element, 0); range.setEndBefore(node); return range.toString().length; };
    const covered = [];
    if (change.text) Array.from(element.querySelectorAll('span, b, strong, i, em, mark, u, s, sub, sup, small, a')).forEach(node => {   // (formatting wholly inside the words that go, the outermost)
      if (!node.textContent.trim() || covered.some(item => item.node.contains(node))) return;
      const start = offsetOf(node), end = start + node.textContent.length;
      if (start >= change.start && end <= change.end) covered.push({ node, start: words(element.textContent.slice(change.start, start)), count: words(node.textContent) });
    });
    const placed = aiPlaceFormatting(words(element.textContent.slice(change.start, change.end)), words(change.text), covered);
    const range = aiRangeAt(element, change.start, change.end);
    range.deleteContents();
    const home = covered.find(item => item.node.contains(range.startContainer));
    if (home) { range.setStartBefore(home.node); range.collapse(true); }   // (the words go next to the emptied formatting, not inside it)
    if (change.text && placed.length) {
      const tokens = Array.from(change.text.matchAll(/\S+/g), found => ({ start: found.index, end: found.index + found[0].length })), piece = doc.createDocumentFragment();
      let cursor = 0;
      placed.forEach(spot => {
        const first = tokens[spot.from], last = tokens[spot.from + spot.count - 1];
        piece.append(doc.createTextNode(change.text.slice(cursor, first.start)));
        const holder = covered[spot.index].node.cloneNode(false);
        Array.from(holder.attributes).forEach(attribute => { if (/^(?:data-tr-|data-sample$|data-rid$|id$)/.test(attribute.name)) holder.removeAttribute(attribute.name); });   // (its old words' translation and marks do not fit the new words)
        holder.textContent = change.text.slice(first.start, last.end);
        piece.append(holder);
        cursor = last.end;
      });
      piece.append(doc.createTextNode(change.text.slice(cursor)));
      range.insertNode(piece);
    } else if (change.text) range.insertNode(doc.createTextNode(change.text));
    covered.forEach(item => { if (item.node.isConnected && !item.node.textContent) item.node.remove(); });
    aiDropEmptyFormatting(element);
    element.normalize();
  }

