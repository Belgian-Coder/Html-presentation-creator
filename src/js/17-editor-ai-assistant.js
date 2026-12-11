//@ Section 17: aiAssistant, the on-device AI assistant (AI › AI assistant…) as a docked panel: scope chip (selection, slide, all slides), model line, a guide made from the app itself, answers as checked actions, translation driven by the app, a self-check loop with Check my slides, Apply as one undo step with a change list (Show, Undo) per slide.
//@ uses: onDeviceAI, aiFailedText, aiOptionsFor, aiBaseLanguage, aiWriting, aiRangeAt, aiDeck, outlineSlides, themeLibrary, editor, editorCanvas, editorTools, editorLanguages, editorRoutes, translationMarks, machineTranslation, deckLanguages, slideWordsHtml, motion, playAgain, isTabStop, uiIcon, escapeHtml, ui, showToast, countText, runSafely, LANGUAGE_NAMES (from 17-editor-ai, 17-editor-ai-writing, 17-editor-ai-deck, 17-editor-outline-pictures, 13-themes, 17-editor-core, 18-editor-canvas, 19-tools-animations-2, 03-helpers, 04-texts, 03c-interface, 04b-languages)
//@ where: editor-only
  /* ---- The AI assistant (Prompt API, Chrome and Edge) ----
     1. Guide: a short system prompt made from the app: what a slide is, the layouts (name, kind, search words of the
        templates), the themes, the rules (short texts, one idea a slide, typography of en/nl/fr) and one example; the
        layout list is cut to what fits the model's input quota (measured with measureInputUsage).
     2. Actions, not free text: the model answers JSON (responseConstraint, AI_ASSISTANT_ACTIONS) that aiValidateActions
        checks against the deck; the window lists them with a tick each; Apply does the ticked ones as ONE undo step.
     3. Self-check: the slides an answer would make (or change) are built off screen and measured as Check my slides does
        (fit, contrast, too many words, example texts left, the language); problems go back to the model, at most twice.
     4. Context per request: the slide shown, or the titles of the deck; a base session with the guide is kept and cloned. */
  const AI_ASSISTANT_ACTIONS = ['addSlide', 'rewrite', 'setNotes', 'reorder', 'splitSlide', 'suggestChart', 'translate'];
  /** The layouts Slides from an outline makes by itself (an addSlide may name these too). */
  const AI_OUTLINE_KINDS = ['chapter', 'statement', 'points', 'cards', 'bignumber', 'numbers', 'quote', 'compare', 'steps', 'timeline', 'agenda', 'chart'];

  /** The system prompt. `info`: { language (a name), layouts: [{ name, category, keywords }], themes: [names], slideCount }. */
  function aiAssistantGuide(info) {
    const layouts = (info.layouts || []).map(item => '- ' + item.name + (item.category ? ' (' + item.category + ')' : '') + (item.keywords ? ': ' + item.keywords : '')).join('\n');
    return [
      'You are the assistant inside a presentation editor. The deck has ' + (info.slideCount || 0) + ' slides. Each slide has a name (its id), a title, texts, speaker notes and click steps (texts that appear on a click).',
      'You never chat. You answer only with JSON: {"message": one short sentence, "actions": [...]}. Allowed actions:',
      '- {"type":"addSlide","layout":L,"title":T,"texts":[...]}: a new slide after the current one; texts fill the layout\'s places in order.',
      '- {"type":"rewrite","target":"t2","text":T}: new words for one text of the current slide (its id from the context).',
      '- {"type":"setNotes","text":T}: speaker notes of the current slide (what to say, 3 to 6 sentences).',
      '- {"type":"reorder","slide":name,"position":n}: move a slide to place n (1 is first).',
      '- {"type":"splitSlide"}: split the current slide\'s longest list over two slides.',
      '- {"type":"suggestChart","title":T,"data":[{"label":..,"value":number}]}: a new chart slide.',
      '- {"type":"translate","language":"nl"|"fr"|"en"}: offer to translate the whole deck.',
      'Rules: write slide texts in ' + (info.language || 'English') + '. One idea per slide. Titles at most 8 words, other texts at most 20 words, at most 6 texts a slide. Concrete words, no filler, no made-up numbers.',
      'Typography: English “curly quotes”; Dutch ‘…’ or “…”, no space before : ; ! ?; French « … » with a space inside, and a space before : ; ! ?.',
      'Layouts (name (kind): when to use):\n' + (layouts || '- ' + AI_OUTLINE_KINDS.join(', ')),
      'Also allowed as layout: ' + AI_OUTLINE_KINDS.join(', ') + '.',
      info.themes && info.themes.length ? 'Themes of the deck: ' + info.themes.join(', ') + ' (themes are chosen by the person, not by you).' : '',
      'Example. Context: slide "intro", title "Why now", texts t0 "Why now", t1 "Costs rise every year and the old system is slow and nobody likes it". Request: make it punchier and add notes.',
      'Answer: {"message":"Shorter point and notes.","actions":[{"type":"rewrite","target":"t1","text":"Costs rise. The old system holds us back."},{"type":"setNotes","text":"Start with last year\'s bill. Then show how much time the old system costs each week."}]}',
    ].filter(Boolean).join('\n');
  }
  /** The JSON schema the answer must follow (`layouts`: the names an addSlide may use). */
  function aiAssistantSchema(layouts) {
    return {
      type: 'object', required: ['actions'],
      properties: {
        message: { type: 'string' },
        actions: {
          type: 'array', maxItems: 12,
          items: {
            type: 'object', required: ['type'],
            properties: {
              type: { type: 'string', enum: AI_ASSISTANT_ACTIONS },
              layout: { type: 'string', enum: Array.from(new Set(layouts.concat(AI_OUTLINE_KINDS))) },
              title: { type: 'string' }, texts: { type: 'array', items: { type: 'string' }, maxItems: 8 },
              target: { type: 'string' }, text: { type: 'string' }, slide: { type: 'string' }, position: { type: 'number' },
              data: { type: 'array', maxItems: 12, items: { type: 'object', properties: { label: { type: 'string' }, value: { type: 'number' } }, required: ['label', 'value'] } },
              language: { type: 'string', enum: ['nl', 'fr', 'en'] },
            },
          },
        },
      },
    };
  }
  /** The current slide for the model: its name, title, texts with ids (t0, t1, …), notes and click steps. `slide`: { name, title, texts: [{ id, text, step }], notes }. */
  function aiSlideContext(slide) {
    const texts = slide.texts.map(item => item.id + (item.step ? ' (click ' + item.step + ')' : '') + ': ' + item.text.replace(/\s+/g, ' ').trim()).join('\n');
    return 'Current slide "' + slide.name + '", title "' + (slide.title || '') + '".\nTexts:\n' + (texts || '(none)') + (slide.notes ? '\nNotes: ' + slide.notes.replace(/\s+/g, ' ').trim().slice(0, 600) : '');
  }
  /** The deck as titles for the model: one line a slide ("3. name: title"), the current one marked. */
  function aiOutlineContext(slides, current) {
    return 'The deck (slide number, name: title):\n' + slides.map((slide, at) => (at + 1) + '. ' + slide.name + ': ' + (slide.title || '') + (slide.name === current ? '  <- current' : '')).join('\n');
  }
  /** The model's JSON (also inside ``` marks), or null. */
  function aiParseJson(text) {
    const raw = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
    try { return JSON.parse(raw); } catch (error) { /* look for the outer braces */ }
    const start = raw.indexOf('{'), end = raw.lastIndexOf('}');
    if (start < 0 || end <= start) return null;
    try { return JSON.parse(raw.slice(start, end + 1)); } catch (error) { return null; }
  }
  /** The actions that can be done, made tidy, and those that cannot, with the reason (an interface text key).
      `known`: { layouts: [names], targets: [ids], slides: [names], slideCount, languages: [codes] }. */
  function aiValidateActions(actions, known) {
    const ok = [], rejected = [];
    const text = (value, max) => String(value == null ? '' : value).replace(/\s+/g, ' ').trim().slice(0, max);
    const layouts = new Set((known.layouts || []).concat(AI_OUTLINE_KINDS));
    (Array.isArray(actions) ? actions : []).forEach(action => {
      const type = action && action.type;
      const reject = reason => rejected.push({ action, reason });
      if (!AI_ASSISTANT_ACTIONS.includes(type)) return reject('ai.rejectType');
      if (type === 'addSlide') {
        const layout = String(action.layout || '').replace(/^template-/, '');
        if (!layouts.has(layout)) return reject('ai.rejectLayout');
        const title = text(action.title, 120), texts = (Array.isArray(action.texts) ? action.texts : []).map(item => text(item, 400)).filter(Boolean).slice(0, 8);
        if (!title && !texts.length) return reject('ai.rejectEmpty');
        return ok.push({ type, layout, title, texts });
      }
      if (type === 'rewrite') {
        const target = String(action.target || ''), words = text(action.text, 600);
        if (!(known.targets || []).includes(target)) return reject('ai.rejectTarget');
        if (!words) return reject('ai.rejectEmpty');
        return ok.push({ type, target, text: words });
      }
      if (type === 'setNotes') {
        const words = String(action.text || '').trim().slice(0, 3000);
        return words ? ok.push({ type, text: words }) : reject('ai.rejectEmpty');
      }
      if (type === 'reorder') {
        const position = Math.round(Number(action.position));
        if (!(known.slides || []).includes(action.slide)) return reject('ai.rejectSlide');
        if (!(position >= 1 && position <= (known.slideCount || 0))) return reject('ai.rejectPosition');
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
  /** The languages' English names, for the chips and messages. */
  const AI_LANGUAGE_ENGLISH = { nl: 'Dutch', fr: 'French', en: 'English', de: 'German', es: 'Spanish', it: 'Italian', pt: 'Portuguese' };
  /** What stays as it is in a translation: {author}, {{name}}, ${x}, %s, [[x]], web and e-mail addresses and file names. */
  const AI_MASK_PATTERN = /\{\{[^{}]{1,40}\}\}|\{[A-Za-z_][\w.-]{0,40}\}|\$\{[^{}]{1,40}\}|%\d*\$?[sdif]|\[\[[^[\]]{1,40}\]\]|(?:https?:\/\/|www\.)[^\s<>"]+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+|(?<![\p{L}\p{N}])[\w-]+(?:\.[\w-]+)*\.(?:html?|pptx?|docx?|xlsx?|pdf|csv|png|jpe?g|gif|svg|webp|mp4|webm|mp3|wav|js|mjs|css|json|md|txt|zip|py)(?![\p{L}\p{N}])/giu;

  /** The code of the first language a request names ('' when none). */
  function aiLanguageIn(request) {
    const text = String(request || '').toLowerCase();
    return Object.keys(AI_LANGUAGE_WORDS).find(code => AI_LANGUAGE_WORDS[code].some(word => new RegExp('(?<![\\p{L}])' + word + '(?![\\p{L}])', 'u').test(text))) || '';
  }
  /** The language to translate into when the request asks for a translation ("translate to Dutch", "make this Dutch", "vertaal naar het Frans"), else ''. */
  function aiTranslateTarget(request) {
    const text = String(request || '').toLowerCase(), code = aiLanguageIn(text);
    if (!code) return '';
    if (/(?<![\p{L}])(?:translat\p{L}*|vertaal\p{L}*|vertalen|traduis\p{L}*|traduire|traduction|übersetz\p{L}*)(?![\p{L}])/u.test(text)) return code;
    const words = AI_LANGUAGE_WORDS[code].join('|');
    return new RegExp('(?<![\\p{L}])(?:make|turn|put|convert|change|maak|zet|mets|rends)\\s+(?:this|it|these|them|that|all|everything|dit|dat|deze|alles)?\\s*(?:(?:slide|text|deck|selection|presentation|dia|tekst)\\s+)?(?:in|into|to|naar|en|op)?\\s*(?:the\\s+|het\\s+)?(?:' + words + ')(?![\\p{L}])', 'u').test(text) ? code : '';
  }
  /** The scope a request works on: the one the person chose, else the selection when there is one, "all slides" when the words say so, else the slide. */
  function aiChooseScope(chosen, hasSelection, request) {
    if (chosen === 'selection') return hasSelection ? 'selection' : 'slide';
    if (chosen === 'slide' || chosen === 'deck') return chosen;
    if (/(?<![\p{L}])(?:all|every|whole|entire|alle|hele|toutes|tous)\s+(?:the\s+|de\s+|les\s+)?(?:slides?|deck|presentation|dia'?s|diapositives|presentatie)(?![\p{L}])/iu.test(String(request || ''))) return 'deck';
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
    const known = ['ready', 'downloading', 'loading', 'warming', 'busy', 'unavailable', 'not-set-up'];
    return { name: (info && info.name) || '', device: info && info.device === 'gpu' ? 'GPU' : info && info.device === 'cpu' ? 'CPU' : '', state: info && known.includes(info.state) ? info.state : 'unavailable',
      percent: info && typeof info.progress === 'number' ? Math.max(0, Math.min(100, Math.round(info.progress * 100))) : null, reason: (info && info.reason) || '' };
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
  /** Which of the changes Apply made are taken back, from the undo history: `state` is { length (steps now), appliedAt (steps when Apply ended), labelOk (the step Apply made is still there) }. A change is undone when Ctrl+Z went past Apply, or its own Undo step is still in the history. */
  function aiChangeStates(changes, state) {
    const gone = state.length < state.appliedAt || !state.labelOk;
    return changes.map(change => gone || (typeof change.undoneAt === 'number' && state.length >= change.undoneAt));
  }

  const aiAssistant = {
    askId: 0,          // the number of the newest ask (an older one that ends later leaves the buttons alone)
    listening: false,  // the model-state listener is added once
    appliedAt: 0,      // the undo steps there were when Apply ended
    appliedLabel: '',  // the label of the step Apply made
    base: null,        // { key, session, quota, layouts } the session that holds the guide (cloned for each request)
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

    /** The layouts of + New slide for the guide: [{ name, category, keywords }] (their data-category and data-keywords). */
    layoutInfo() {
      return editor.layoutScenes().map(scene => ({ name: String(scene.getAttribute('data-name') || '').replace(/^template-/, ''), category: scene.getAttribute('data-category') || '', keywords: String(scene.getAttribute('data-keywords') || '').split(/\s+/).slice(0, 6).join(' ') })).filter(item => item.name);
    },
    /** The language to write in: its code, and whether the model takes it (else it is asked in English and told the language). */
    async languageOf() {
      const code = onDeviceAI.language();
      const direct = code === 'en' || (await onDeviceAI.check('prompt', code)) !== 'unavailable';
      return { code, ask: direct ? code : 'en', name: aiWriting.languageName() };
    },
    /** The session with the guide (made once per language; the layout list cut to what fits half the input quota). Needs a click for a download. */
    async baseSession(language, hooks) {
      const provider = onDeviceAI.usingLocal() ? 'local' : 'builtin';
      const key = provider + ' ' + language.ask + ' ' + language.name;
      if (this.base && this.base.key === key) return this.base;
      if (this.base) runSafely('ai session', () => this.base.session.destroy());
      this.base = null;
      const options = aiOptionsFor('prompt', language.ask);
      let layouts = this.layoutInfo();
      const info = () => ({ language: language.name, layouts, themes: themeLibrary.names().slice(0, 12), slideCount: editor.modelScenes().length });
      const probe = await onDeviceAI.create('prompt', Object.assign({}, options, { onProgress: hooks.onProgress }));
      try {
        const quota = probe.inputQuota || probe.contextWindow || 0;
        const measure = text => (typeof probe.measureInputUsage === 'function' ? probe.measureInputUsage(text) : typeof probe.measureContextUsage === 'function' ? probe.measureContextUsage(text) : Promise.resolve(text.length / 4));
        if (quota) {
          let used = await measure(aiAssistantGuide(info()));
          while (used > quota * 0.5 && layouts.length > 6) {   // (half the quota for the guide: the rest for the slide, the request and the answer)
            layouts = layouts.slice(0, Math.floor(layouts.length * 0.7));
            used = await measure(aiAssistantGuide(info()));
          }
        }
        const session = await onDeviceAI.create('prompt', Object.assign({}, options, { initialPrompts: [{ role: 'system', content: aiAssistantGuide(info()) }] }));
        this.base = { key, provider, session, quota, layouts: layouts.map(item => item.name) };
        return this.base;
      } finally { runSafely('ai session', () => probe.destroy()); }
    },
    /** Lets go of the guide session when the other model (Chrome's or the local one) is chosen now. */
    dropStaleBase() {
      if (!this.base || this.base.provider === (onDeviceAI.usingLocal() ? 'local' : 'builtin')) return;
      runSafely('ai session', () => this.base.session.destroy());
      this.base = null;
    },
    /** What the model is told about the deck now, and what the answer may point to. */
    context(scope) {
      const scene = editor.selected, scenes = editor.modelScenes();
      const pick = scope === 'selection' && this.pick && this.pick.scene === scene ? this.pick : null;   // (selection: only the texts inside what is picked)
      const elements = (scene ? aiWriting.textsOf(scene) : []).filter(element => !pick || pick.elements.some(item => item === element || item.contains(element)));
      const targets = elements.map((element, at) => 't' + at);
      const slide = { name: scene ? scene.getAttribute('data-name') : '', title: scene ? scene.getAttribute('data-title') || '' : '',
        texts: elements.map((element, at) => ({ id: targets[at], text: element.textContent, step: (element.closest('[data-reveal-step]') || { getAttribute: () => '' }).getAttribute('data-reveal-step') })),
        notes: scene && scene.querySelector(':scope > aside.speaker-notes') ? scene.querySelector(':scope > aside.speaker-notes').textContent : '' };
      const text = scope === 'deck' ? aiOutlineContext(scenes.map(each => ({ name: each.getAttribute('data-name'), title: each.getAttribute('data-title') })), slide.name) + '\n' + aiSlideContext(Object.assign({}, slide, { texts: slide.texts.slice(0, 3) })) : aiSlideContext(slide);
      return { text: text + (pick ? '\nOnly the texts listed are selected: do not change other texts.' : ''), scene, picked: pick ? pick.elements : null, elements, texts: elements.map(element => element.textContent), known: { layouts: this.base ? this.base.layouts : [], targets: scope === 'deck' ? targets.slice(0, 3) : targets, slides: scenes.map(each => each.getAttribute('data-name')), slideCount: scenes.length, languages: ['nl', 'fr', 'en'] } };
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
      const places = aiWriting.textsOf(scene), heading = places.find(element => element.matches('h1, h2'));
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
      const changed = ctx.scene ? ctx.scene.cloneNode(true) : null, changedTexts = changed ? aiWriting.textsOf(changed) : [];
      actions.forEach((action, at) => runSafely('ai self-check', () => {
        if (action.type === 'addSlide' || action.type === 'suggestChart') {
          const made = this.buildSlide(action);
          if (!made) { problems.push({ action: at + 1, text: 'this layout could not be made' }); return; }
          if (made.left) problems.push({ action: at + 1, text: made.left + ' places of the layout are still empty: give a text for each' });
          if (made.extra) problems.push({ action: at + 1, text: made.extra + ' texts more than the layout has places: use fewer texts or another layout' });
          built.push([made.scene, at]);
        } else if (action.type === 'rewrite' && changed) {
          const element = changedTexts[Number(action.target.slice(1))];
          if (element) element.textContent = action.text;
        }
        const words = [action.title, action.text].concat(action.texts || []).filter(Boolean);
        words.forEach(item => { if (item.split(/\s+/).length > (action.type === 'setNotes' ? 140 : 30)) problems.push({ action: at + 1, text: 'a text has ' + item.split(/\s+/).length + ' words: make it shorter' }); });
      }));
      if (changed && actions.some(action => action.type === 'rewrite')) built.push([changed, actions.findIndex(action => action.type === 'rewrite')]);
      if (built.length) {
        const found = editorTools.measureScenes(built.map(([scene]) => scene));
        built.forEach(([scene, at]) => {
          (found.get(scene) || []).filter(finding => finding[4] === 'fit' || finding[4] === 'contrast').forEach(finding => problems.push({ action: at + 1, text: finding[4] === 'fit' ? 'a text does not fit its place on the slide: make it shorter' : 'a text is hard to read' }));
          const count = (scene.textContent.match(/[\p{L}\p{N}]+/gu) || []).length;
          if (count > editorTools.CHECK_MAX_WORDS) problems.push({ action: at + 1, text: 'the slide has ' + count + ' words: at most ' + editorTools.CHECK_MAX_WORDS });
        });
      }
      const all = actions.map(action => [action.title, action.text].concat(action.texts || []).filter(Boolean).join(' ')).join(' ');
      if (all.length > 40 && !signal.aborted && (await onDeviceAI.check('detector')) === 'available') {   // (never a download in the middle of a check)
        try {
          const found = await onDeviceAI.detect(all, { signal });
          if (found && found.confidence > 0.7 && aiBaseLanguage(found.code) !== language.code) problems.push({ action: 1, text: 'the texts are in ' + (LANGUAGE_NAMES[aiBaseLanguage(found.code)] || found.code) + ', not in ' + language.name });
        } catch (error) { /* no detector: the language is not checked */ }
      }
      return problems;
    },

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
      const texts = aiWriting.textsOf(scene).filter(element => element === twin || twin.contains(element));
      if (!texts.length) return null;
      const first = texts[0].textContent.replace(/\s+/g, ' ').trim();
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

    /* ---- The model: name, device and state ---- */
    /** The model line: onDeviceAI.modelInfo() when the engine has it, else the browser's own model and its availability. */
    async readModel() {
      if (typeof onDeviceAI.modelInfo === 'function') {
        try { const info = onDeviceAI.modelInfo(); if (info) return info; } catch (error) { /* the line says the browser's own model */ }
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
      bar.hidden = line.percent === null || state !== 'downloading';
      if (!bar.hidden) bar.value = line.percent / 100;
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
        '<div class="ai-body" tabindex="-1" role="region" aria-label="' + escapeHtml(ui('ai.assistantConversation')) + '"><div class="ai-empty"><p class="editor-note is-tip">' + escapeHtml(ui('ai.assistantIntro')) + '</p><div class="ai-chips" role="group" aria-label="' + escapeHtml(ui('ai.quickStart')) + '"></div></div>' +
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

    /* ---- Asking ---- */
    /** Asks the model (or, for a translation, the translator one text at a time), checks the answer, then lists the changes. */
    async ask(request) {
      if (!this.panel) return;
      if (!request) { showToast(ui('ai.needInstruction')); return; }
      this.request = request;
      this.stop();
      this.pick = this.panel.contains(document.activeElement) && this.pick ? this.pick : this.readPick();
      const scope = aiChooseScope(this.chosenScope, !!this.pick, request);
      const controller = this.controller = new AbortController(), signal = controller.signal, box = this.panel, mine = ++this.askId;
      const progress = box.querySelector('.ai-progress'), log = box.querySelector('.ai-log'), stop = box.querySelector('[data-ai="stop"]'), go = box.querySelector('[data-ai="ask"]');
      const say = text => { if (this.controller === controller) progress.textContent = text; };
      const note = text => { const line = document.createElement('li'); line.textContent = text; log.appendChild(line); };
      log.innerHTML = ''; box.querySelector('.ai-actions').innerHTML = ''; box.querySelector('.ai-changes').innerHTML = ''; this.result = null; this.applied = [];
      box.querySelector('.ai-empty').hidden = true;
      if (document.activeElement === go) box.querySelector('textarea').focus({ preventScroll: true });   // (a disabled button cannot keep the keyboard)
      go.disabled = true; stop.hidden = false;
      this.drawModel();
      let session = null;
      try {
        say(ui('ai.working'));
        const translateTo = aiTranslateTarget(request);
        if (translateTo) { await this.translate(translateTo, scope, { say, note, signal }); return; }
        const model = await this.readModel();
        if (model.state === 'unavailable' || (model.state === 'not-set-up' && model.provider === 'local')) { say(model.reason || ui('editor.aiUnavailable')); return; }   // (the model cannot run on this device: said, as Slides from my notes does)
        const language = await this.languageOf();
        if (!this.base && ['downloadable', 'unknown'].includes(await onDeviceAI.check('prompt', language.ask))) {   // (a download of a few gigabytes: only when asked for)
          say('');
          if (!(await this.askDownload(signal))) return;
          say(ui('ai.working'));
        }
        if (this.warming) await this.warming;
        const base = await this.baseSession(language, { onProgress: share => say(ui('ai.downloadingShare', { percent: Math.round(share * 100) })) });
        const ctx = this.context(scope);
        session = typeof base.session.clone === 'function' ? await base.session.clone({ signal }) : base.session;
        const schema = aiAssistantSchema(base.layouts);
        const askModel = async text => {
          const answer = await session.prompt(text, { responseConstraint: schema, signal });
          const parsed = aiParseJson(answer) || {};
          return Object.assign(aiValidateActions(parsed.actions, ctx.known), { message: String(parsed.message || '') });
        };
        say(ui('ai.assistantThinking'));
        let answer = await askModel(ctx.text + '\n\nRequest: ' + request + (language.ask !== language.code ? '\n(Write the slide texts in ' + language.name + '.)' : ''));
        const checked = await this.checkAndFix(answer, askModel, { ctx, language, signal, say, note });
        answer = checked.answer;
        if (checked.fixed.length) note(ui('ai.assistantFixed', { list: Array.from(new Set(checked.fixed)).join('; ') }));
        this.result = { actions: answer.ok, rejected: answer.rejected, message: answer.message, ctx };
        say(answer.ok.length ? answer.message || ui('ai.done') : ui('ai.assistantNothing'));
        this.drawActions();
      } catch (error) {
        say(signal.aborted ? ui('ai.stopped') : aiFailedText(error));
      } finally {
        if (session && this.base && session !== this.base.session) runSafely('ai session', () => session.destroy());
        if (this.controller === controller) this.controller = null;
        if (this.askId === mine) {   // (a newer question owns the buttons now)
          if (document.activeElement === stop) box.querySelector('textarea').focus({ preventScroll: true });   // (Stop hides: the keyboard goes to the ask field, not to the page)
          go.disabled = false; stop.hidden = true;
        }
        this.drawModel();
      }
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
    /** The list follows Ctrl+Z and Redo: a change shows as undone while the undo history says so. */
    followHistory() {
      if (!this.applied.length || this.result) return;
      const step = editor.history[this.appliedAt - 1];
      const states = aiChangeStates(this.applied, { length: editor.history.length, appliedAt: this.appliedAt, labelOk: !!step && step.label === this.appliedLabel });
      if (states.every((value, at) => value === !!this.applied[at].undone)) return;
      states.forEach((value, at) => { this.applied[at].undone = value; });
      this.drawChanges();
    },
    /** Show: the slide opens and the changed text is selected on it. */
    show(change) {
      const scene = this.sceneNamed(change.slide);
      if (!scene) { showToast(ui('ai.textGone')); return; }
      const element = change.path ? aiAtPath(scene, change.path) : null;
      editorTools.goToFinding(scene, element);
      if (editorCanvas.selected) runSafely('ai show', () => editorCanvas.scrollToSelection());
    },
    /** Undo for one change only (its own undo step); says so when the words were changed since. */
    undoChange(change) {
      if (change.undone || change.undo === false) return;
      const scene = this.sceneNamed(change.slide);
      editorCanvas.finishTyping();
      const label = ui('ai.history', { tool: ui('ai.undoChangeLabel') });
      let ok = false;
      if (change.kind === 'addSlide') {
        const all = editor.modelScenes();
        if (scene && all.length > 1) {
          const index = all.indexOf(scene);
          editor.nextLabel = label;
          try { editor.edit(() => { editor.detachSlide(scene); editorRoutes.dropMissing(); }, { render: false }); } finally { editor.nextLabel = null; }
          editor.select(editor.modelScenes()[Math.min(index, editor.modelScenes().length - 1)]);
          ok = true;
        }
      } else if (change.kind === 'reorder') {
        const rest = editor.modelScenes().filter(each => each !== scene);
        if (scene && editor.modelScenes().indexOf(scene) === change.to) { editor.nextLabel = label; try { editor.moveSlide(scene, rest[change.from] || null); } finally { editor.nextLabel = null; } ok = true; }
      } else if (scene && change.kind === 'notes') {
        const notes = scene.querySelector(':scope > aside.speaker-notes'), now = notes ? notes.outerHTML : '';
        if (now === change.after) {
          editor.nextLabel = label;
          try { editor.edit(() => { if (!change.before) { if (notes) notes.remove(); } else { const box = document.createElement('template'); box.innerHTML = change.before; const old = editor.model.importNode(box.content.firstElementChild, true); if (notes) notes.replaceWith(old); else scene.appendChild(old); } }, { node: scene }); } finally { editor.nextLabel = null; }
          ok = true;
        }
      } else if (scene && change.kind === 'rewrite') {
        const element = aiAtPath(scene, change.path);
        if (element && element.innerHTML === change.after) {
          editor.nextLabel = label;
          try { editor.edit(() => { element.innerHTML = change.before; }, { node: scene }); } finally { editor.nextLabel = null; }
          ok = true;
        }
      } else if (scene && change.kind === 'translate') {
        const mine = change.items.filter(item => { const element = aiAtPath(scene, item.path); return element && element.getAttribute('data-tr-' + change.language) === item.after; });
        if (mine.length) {
          editor.nextLabel = label;
          const last = change.addedLanguage && !this.applied.some(other => other !== change && other.kind === 'translate' && other.language === change.language && other.addedLanguage && !other.undone);   // (the last change that brought the language takes it from the list again)
          try {
            editor.edit(() => {
              mine.forEach(item => {
                const element = aiAtPath(scene, item.path);
                if (item.before === null) element.removeAttribute('data-tr-' + change.language); else element.setAttribute('data-tr-' + change.language, item.before);
                if (item.stateBefore === null) element.removeAttribute(translationMarks.ATTRIBUTE); else element.setAttribute(translationMarks.ATTRIBUTE, item.stateBefore);
              });
              if (last && !editor.model.querySelector('[data-tr-' + change.language + ']')) editorLanguages.writeList(editorLanguages.list().filter(entry => entry.code !== change.language));
            }, { node: scene });
          } finally { editor.nextLabel = null; }
          ok = true;
        }
      }
      if (!ok) { showToast(ui('ai.cannotUndo')); return; }
      change.undone = true;
      change.undoneAt = editor.history.length;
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
      const changes = [], titleOf = each => editorLanguages.titleOf(each) || each.getAttribute('data-name'), addedNow = new Set(), fromApply = this.panel.querySelector('.ai-actions').contains(document.activeElement);
      let translate = null, skipped = 0;
      editor.asOneStep(ui('ai.history', { tool: ui('ai.assistantTitle') }), () => {
        let after = scene;
        const edits = picked.filter(action => ['rewrite', 'setNotes', 'addSlide', 'suggestChart'].includes(action.type));
        if (edits.length) editor.edit(() => edits.forEach(action => runSafely('ai action', () => {
          if (action.type === 'rewrite') {
            const element = ctx.elements[Number(action.target.slice(1))];
            if (!element || !element.isConnected || element.textContent !== ctx.texts[Number(action.target.slice(1))]) return;
            const before = element.innerHTML, path = aiPathIn(scene, element), range = aiRangeAt(element, 0, element.textContent.length);
            range.deleteContents(); range.insertNode(element.ownerDocument.createTextNode(action.text)); element.normalize();
            element.removeAttribute('data-sample');
            changes.push({ kind: 'rewrite', slide: scene.getAttribute('data-name'), title: titleOf(scene), text: this.describe(action), html: this.describeHtml(action), path, before, after: element.innerHTML });
          } else if (action.type === 'setNotes' && scene) {
            let notes = scene.querySelector(':scope > aside.speaker-notes');
            const before = notes ? notes.outerHTML : '';
            if (!notes) { notes = scene.ownerDocument.createElement('aside'); notes.className = 'speaker-notes'; scene.appendChild(notes); }
            notes.textContent = '';
            action.text.split(/\n+/).map(line => line.trim()).filter(Boolean).forEach(line => { const paragraph = scene.ownerDocument.createElement('p'); paragraph.textContent = line; notes.appendChild(paragraph); });
            changes.push({ kind: 'notes', slide: scene.getAttribute('data-name'), title: titleOf(scene), text: this.describe(action), html: this.describeHtml(action), path: aiPathIn(scene, notes), before, after: notes.outerHTML });
          } else {
            const made = this.buildSlide(action);
            if (!made) return;
            after = editor.insertSlide(made.scene, after);
            changes.push({ kind: 'addSlide', slide: after.getAttribute('data-name'), title: titleOf(after), text: this.describe(action), html: this.describeHtml(action), path: null });
          }
        })), { node: scene || undefined, render: false });
        picked.filter(action => action.type === 'translateSlide').forEach(action => runSafely('ai translate', () => {
          const target = this.sceneNamed(action.slide);
          if (!target) return;
          const items = [], fresh = action.items.filter(item => { const element = aiAtPath(target, item.path); return element && deckLanguages.readUnit(element) === item.words; });   // (a text edited since the translation began is not given the old words' translation)
          skipped += action.items.length - fresh.length;
          if (!fresh.length) return;
          editor.edit(() => {
            if (!editorLanguages.list().some(entry => entry.code === action.language) && action.language !== editorLanguages.originalCode()) { editorLanguages.writeList(editorLanguages.list().concat([{ code: action.language, name: aiDeck.nameOf(action.language) }])); addedNow.add(action.language); }   // (the language joins data-languages on #deck)
            fresh.forEach(item => {
              const element = aiAtPath(target, item.path);
              const attribute = 'data-tr-' + action.language;
              items.push({ path: item.path, before: element.getAttribute(attribute), stateBefore: element.getAttribute(translationMarks.ATTRIBUTE), after: item.value });
              editorLanguages.store(element, action.language, item.value, 'machine');   // (never the original: only data-tr-<code>)
            });
          }, { node: target, render: false });
          if (items.length) changes.push({ kind: 'translate', slide: action.slide, title: titleOf(target), text: this.describe(Object.assign({}, action, { items })), html: this.describeHtml(Object.assign({}, action, { items })), path: items[0].path, language: action.language, items, addedLanguage: addedNow.has(action.language) });
        }));
        picked.filter(action => action.type === 'reorder').forEach(action => runSafely('ai action', () => {
          const all = editor.modelScenes(), moving = all.find(each => each.getAttribute('data-name') === action.slide);
          if (!moving) return;
          const rest = all.filter(each => each !== moving);
          editor.moveSlide(moving, rest[action.position - 1] || null);
          changes.push({ kind: 'reorder', slide: action.slide, title: titleOf(moving), text: this.describe(action), html: this.describeHtml(action), path: null, from: all.indexOf(moving), to: editor.modelScenes().indexOf(moving) });
        }));
        translate = picked.find(action => action.type === 'translate') || null;
        editor.renderAll();
        if (picked.some(action => action.type === 'splitSlide') && scene && scene.isConnected) runSafely('ai split', () => {   // (drawn first: it needs the list selected on the canvas; still the same undo step)
          const list = editorTools.biggestListOf(scene), [target] = list ? editorTools.canvasTwinsOf(scene, [list]) : [];
          if (target) { editorCanvas.selectElement(target); editorTools.splitSlide(); changes.push({ kind: 'split', slide: scene.getAttribute('data-name'), title: titleOf(scene), text: this.describe({ type: 'splitSlide' }), html: this.describeHtml({ type: 'splitSlide' }), path: null, undo: false }); }
        });
      });
      if (!this.isOpen()) showToast(countText(changes.length, 'ai.assistantAppliedOne', 'ai.assistantApplied'));   // (the open panel says it in its own status line)
      this.applied = changes;
      this.appliedAt = editor.history.length;
      const made = editor.history[editor.history.length - 1];
      this.appliedLabel = made ? made.label : '';
      this.result = null;
      this.panel.querySelector('.ai-actions').innerHTML = '';
      this.drawChanges();
      if (fromApply) { const heading = this.panel.querySelector('.ai-changes .ai-heading'); (heading || this.panel.querySelector('textarea')).focus({ preventScroll: true }); }   // (Apply went away: the keyboard goes to the list of changes)
      if (changes.length || skipped) this.panel.querySelector('.ai-progress').textContent = (changes.length ? countText(changes.length, 'ai.assistantAppliedOne', 'ai.assistantApplied') : '') + (skipped ? ' ' + countText(skipped, 'ai.applySkippedOne', 'ai.applySkipped') : '');
      if (translate) runSafely('ai translate', () => aiDeck.openTranslate(translate.language));
    },
  };
