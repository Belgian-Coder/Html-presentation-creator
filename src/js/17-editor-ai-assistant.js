//@ Section 17: aiAssistant, the on-device AI assistant (AI › AI assistant…): a guide made from the app itself, answers as checked actions, a self-check loop with Check my slides, Apply as one undo step.
//@ uses: onDeviceAI, aiFailedText, aiOptionsFor, aiBaseLanguage, aiWriting, aiRangeAt, aiDeck, outlineSlides, themeLibrary, editor, editorCanvas, editorTools, escapeHtml, ui, showToast, countText, runSafely, LANGUAGE_NAMES (from 17-editor-ai, 17-editor-ai-writing, 17-editor-ai-deck, 17-editor-outline-pictures, 13-themes, 17-editor-core, 18-editor-canvas, 19-tools-animations-2, 03-helpers, 04-texts, 03c-interface, 04b-languages)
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

  const aiAssistant = {
    base: null,        // { key, session, quota, layouts } the session that holds the guide (cloned for each request)
    controller: null,
    request: '',
    scope: 'slide',
    result: null,      // { actions, rejected, message, log, known, scene, targets }

    /** The layouts of + New slide for the guide: [{ name, category, keywords }] (their data-category and data-keywords). */
    layoutInfo() {
      return editor.templateScenes().map(scene => ({ name: String(scene.getAttribute('data-name') || '').replace(/^template-/, ''), category: scene.getAttribute('data-category') || '', keywords: String(scene.getAttribute('data-keywords') || '').split(/\s+/).slice(0, 6).join(' ') })).filter(item => item.name);
    },
    /** The language to write in: its code, and whether the model takes it (else it is asked in English and told the language). */
    async languageOf() {
      const code = onDeviceAI.language();
      const direct = code === 'en' || (await onDeviceAI.check('prompt', code)) !== 'unavailable';
      return { code, ask: direct ? code : 'en', name: aiWriting.languageName() };
    },
    /** The session with the guide (made once per language; the layout list cut to what fits half the input quota). Needs a click for a download. */
    async baseSession(language, hooks) {
      const key = language.ask + ' ' + language.name;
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
        this.base = { key, session, quota, layouts: layouts.map(item => item.name) };
        return this.base;
      } finally { runSafely('ai session', () => probe.destroy()); }
    },
    /** What the model is told about the deck now, and what the answer may point to. */
    context(scope) {
      const scene = editor.selected, scenes = editor.modelScenes();
      const elements = scene ? aiWriting.textsOf(scene) : [];
      const targets = elements.map((element, at) => 't' + at);
      const slide = { name: scene ? scene.getAttribute('data-name') : '', title: scene ? scene.getAttribute('data-title') || '' : '',
        texts: elements.map((element, at) => ({ id: targets[at], text: element.textContent, step: (element.closest('[data-reveal-step]') || { getAttribute: () => '' }).getAttribute('data-reveal-step') })),
        notes: scene && scene.querySelector(':scope > aside.speaker-notes') ? scene.querySelector(':scope > aside.speaker-notes').textContent : '' };
      const text = scope === 'deck' ? aiOutlineContext(scenes.map(each => ({ name: each.getAttribute('data-name'), title: each.getAttribute('data-title') })), slide.name) + '\n' + aiSlideContext(Object.assign({}, slide, { texts: slide.texts.slice(0, 3) })) : aiSlideContext(slide);
      return { text, scene, elements, texts: elements.map(element => element.textContent), known: { layouts: this.base ? this.base.layouts : [], targets: scope === 'deck' ? targets.slice(0, 3) : targets, slides: scenes.map(each => each.getAttribute('data-name')), slideCount: scenes.length, languages: ['nl', 'fr', 'en'] } };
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

    /* ---- The window ---- */
    open() {
      if (!onDeviceAI.has('prompt')) { showToast(ui('ai.toolMissing')); return; }
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('ai.assistantTitle'), { icon: 'star' });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<div class="ai-box ai-assistant"><p class="editor-note is-tip">' + escapeHtml(ui('ai.assistantIntro')) + '</p>' +
        '<fieldset class="ai-scope"><legend>' + escapeHtml(ui('ai.assistantScope')) + '</legend>' +
        '<label><input type="radio" name="ai-scope" value="slide"' + (this.scope === 'slide' ? ' checked' : '') + '> ' + escapeHtml(ui('ai.scopeSlide')) + '</label>' +
        '<label><input type="radio" name="ai-scope" value="deck"' + (this.scope === 'deck' ? ' checked' : '') + '> ' + escapeHtml(ui('ai.scopeDeck')) + '</label></fieldset>' +
        '<label class="ai-instruction"><span>' + escapeHtml(ui('ai.assistantAsk')) + '</span><textarea rows="3"></textarea></label>' +
        '<div class="editor-buttons"><button type="button" class="is-primary" data-ai="ask">' + escapeHtml(ui('ai.assistantGo')) + '</button><button type="button" data-ai="stop" hidden>' + escapeHtml(ui('ai.stop')) + '</button></div>' +
        '<p class="ai-progress" role="status" aria-live="polite"></p><ul class="ai-log"></ul><div class="ai-actions"></div>' +
        '<p class="editor-note ai-warn">' + escapeHtml(ui('ai.checkFacts')) + '</p></div>';
      const box = grid.querySelector('.ai-assistant'), textarea = box.querySelector('textarea');
      textarea.value = this.request;
      textarea.placeholder = ui('ai.assistantPlaceholder');
      grid.whenClosed = () => { this.stop(); return null; };
      box.addEventListener('change', event => { if (event.target.name === 'ai-scope') this.scope = event.target.value; });
      box.addEventListener('click', event => {
        const what = event.target.closest('[data-ai]');
        if (!what) return;
        if (what.dataset.ai === 'ask') this.ask(box, textarea.value.trim());
        else if (what.dataset.ai === 'stop') this.stop();
        else if (what.dataset.ai === 'apply') this.apply(box);
      });
      textarea.addEventListener('keydown', event => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); this.ask(box, textarea.value.trim()); } });
      if (this.result) this.drawActions(box);
      setTimeout(() => textarea.focus(), 0);
      onDeviceAI.check('prompt', 'en').then(state => {   // (the model cannot run on this device: say so, as Slides from my notes does)
        if (state !== 'unavailable' || !box.isConnected) return;
        box.querySelector('.ai-progress').textContent = ui('editor.aiUnavailable');
        box.querySelector('[data-ai="ask"]').disabled = true;
      });
    },
    /** The model is not on this computer yet: asks in the window, with its size and the disk space it needs (the On-device AI window's words); true for Download. */
    askDownload(box, signal) {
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
        box.querySelector('.ai-progress').after(ask);
        yes.focus();
      });
    },
    /** Stops the question on its way to the model. */
    stop() { if (this.controller) { const controller = this.controller; this.controller = null; controller.abort(); } },
    /** Asks the model, checks its answer, hands problems back (at most twice), then lists the actions. */
    async ask(box, request) {
      if (!request) { showToast(ui('ai.needInstruction')); return; }
      this.request = request;
      this.stop();
      const controller = this.controller = new AbortController(), signal = controller.signal;
      const progress = box.querySelector('.ai-progress'), log = box.querySelector('.ai-log'), stop = box.querySelector('[data-ai="stop"]'), go = box.querySelector('[data-ai="ask"]');
      const say = text => { if (this.controller === controller) progress.textContent = text; };
      const note = text => { const line = document.createElement('li'); line.textContent = text; log.appendChild(line); };
      log.innerHTML = ''; box.querySelector('.ai-actions').innerHTML = '';
      go.disabled = true; stop.hidden = false;
      let session = null;
      try {
        say(ui('ai.working'));
        const language = await this.languageOf();
        if (!this.base && ['downloadable', 'unknown'].includes(await onDeviceAI.check('prompt', language.ask))) {   // (a download of a few gigabytes: only when asked for)
          say('');
          if (!(await this.askDownload(box, signal))) return;
          say(ui('ai.working'));
        }
        const base = await this.baseSession(language, { onProgress: share => say(ui('ai.downloadingShare', { percent: Math.round(share * 100) })) });
        const ctx = this.context(this.scope);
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
        this.drawActions(box);
      } catch (error) {
        say(signal.aborted ? ui('ai.stopped') : aiFailedText(error));
      } finally {
        if (session && this.base && session !== this.base.session) runSafely('ai session', () => session.destroy());
        if (this.controller === controller) this.controller = null;
        go.disabled = false; stop.hidden = true;
      }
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
    /** One action in words. */
    describe(action) {
      const short = value => { const text = String(value || ''); return text.length > 90 ? text.slice(0, 88) + '…' : text; };
      if (action.type === 'addSlide') return ui('ai.actAddSlide', { layout: action.layout, title: short(action.title || action.texts[0]) });
      if (action.type === 'rewrite') return ui('ai.actRewrite', { text: short(action.text) });
      if (action.type === 'setNotes') return ui('ai.actNotes', { text: short(action.text) });
      if (action.type === 'reorder') return ui('ai.actReorder', { slide: action.slide, position: action.position });
      if (action.type === 'splitSlide') return ui('ai.actSplit');
      if (action.type === 'suggestChart') return ui('ai.actChart', { title: short(action.title), count: action.data.length });
      return ui('ai.actTranslate', { language: LANGUAGE_NAMES[action.language] || action.language });
    },
    /** Lists the model's proposed actions, each with a tick box, and the buttons to apply them. */
    drawActions(box) {
      const result = this.result, list = box.querySelector('.ai-actions');
      if (!result) return;
      list.innerHTML = (result.actions.length ? '<ul class="ai-action-list">' + result.actions.map((action, at) => '<li><label><input type="checkbox" checked data-ai-pick="' + at + '"> ' + escapeHtml(this.describe(action)) + '</label></li>').join('') + '</ul>' : '') +
        (result.rejected.length ? '<p class="editor-note">' + escapeHtml(countText(result.rejected.length, 'ai.assistantRejectedOne', 'ai.assistantRejected')) + ' ' + escapeHtml(Array.from(new Set(result.rejected.map(item => ui(item.reason)))).join(' ')) + '</p>' : '') +
        (result.actions.length ? '<div class="editor-buttons"><button type="button" class="is-primary" data-ai="apply">' + escapeHtml(ui('ai.assistantApply')) + '</button></div>' : '');
    },
    /** Does the ticked actions as ONE undo step (Translate opens its window afterwards). */
    apply(box) {
      const result = this.result;
      if (!result) return;
      const picked = Array.from(box.querySelectorAll('[data-ai-pick]')).filter(input => input.checked).map(input => result.actions[Number(input.dataset.aiPick)]);
      if (!picked.length) return;
      const ctx = result.ctx, scene = ctx.scene;
      if (scene && !scene.isConnected) { showToast(ui('ai.textGone')); return; }
      editor.closeDialog();
      let done = 0, translate = null;
      editor.asOneStep(ui('ai.history', { tool: ui('ai.assistantTitle') }), () => {
        let after = scene;
        const changes = picked.filter(action => ['rewrite', 'setNotes', 'addSlide', 'suggestChart'].includes(action.type));
        if (changes.length) editor.edit(() => changes.forEach(action => runSafely('ai action', () => {
          if (action.type === 'rewrite') {
            const element = ctx.elements[Number(action.target.slice(1))];
            if (!element || !element.isConnected || element.textContent !== ctx.texts[Number(action.target.slice(1))]) return;
            const range = aiRangeAt(element, 0, element.textContent.length);
            range.deleteContents(); range.insertNode(element.ownerDocument.createTextNode(action.text)); element.normalize();
            element.removeAttribute('data-sample');
            done++;
          } else if (action.type === 'setNotes' && scene) {
            let notes = scene.querySelector(':scope > aside.speaker-notes');
            if (!notes) { notes = scene.ownerDocument.createElement('aside'); notes.className = 'speaker-notes'; scene.appendChild(notes); }
            notes.textContent = '';
            action.text.split(/\n+/).map(line => line.trim()).filter(Boolean).forEach(line => { const paragraph = scene.ownerDocument.createElement('p'); paragraph.textContent = line; notes.appendChild(paragraph); });
            done++;
          } else {
            const made = this.buildSlide(action);
            if (!made) return;
            after = editor.insertSlide(made.scene, after);
            done++;
          }
        })), { node: scene || undefined, render: false });
        picked.filter(action => action.type === 'reorder').forEach(action => runSafely('ai action', () => {
          const all = editor.modelScenes(), moving = all.find(each => each.getAttribute('data-name') === action.slide);
          if (!moving) return;
          const rest = all.filter(each => each !== moving);
          editor.moveSlide(moving, rest[action.position - 1] || null);
          done++;
        }));
        translate = picked.find(action => action.type === 'translate') || null;
        editor.renderAll();
        if (picked.some(action => action.type === 'splitSlide') && scene && scene.isConnected) runSafely('ai split', () => {   // (drawn first: it needs the list selected on the canvas; still the same undo step)
          const list = editorTools.biggestListOf(scene), [target] = list ? editorTools.canvasTwinsOf(scene, [list]) : [];
          if (target) { editorCanvas.selectElement(target); editorTools.splitSlide(); done++; }
        });
      });
      showToast(countText(done, 'ai.assistantAppliedOne', 'ai.assistantApplied'));
      this.result = null;
      if (translate) runSafely('ai translate', () => aiDeck.openTranslate(translate.language));
    },
  };
