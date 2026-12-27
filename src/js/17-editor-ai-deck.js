//@ Section 17: aiDeck (Slides from my notes, Translate the whole deck, the language check, with the browser's own AI) and aiDeckEngine.
//@ uses: notesStart, onDeviceAI, localAI, aiJoinChunk, aiChunks, aiParseJson, editor, aiFailedText, isOffline, outlineSlides, editorLanguages, deckLanguages, LANGUAGE_NAMES, editorCanvas, countText, runSafely, machineTranslation, translationMarks (from 17-editor-outline-notes, 17-editor-core-editor, 17-editor-core, 17-editor-outline-pictures, 17-editor-languages, 04b-languages, 18-editor-canvas, 03-helpers, 17-editor-translate-run, 17-editor-ai, 17-editor-ai-local, 17-editor-ai-text, 03c-interface)
//@ where: editor-only
  /* ---- The browser's own AI, behind one object ----
     Every call goes through the shared module onDeviceAI (17-editor-ai.js: detection, availability, download progress, the
     On-device AI window), so there is one way to find and start the AI. api: 'prompt' (LanguageModel), 'translator'
     (Translator), 'detector' (LanguageDetector). options.onProgress(share) follows a model download. */
  /** Runs `work(item)` (async) for every item, one after the other: { done: [[item, value]] (an empty value left out), failed (items whose work threw), stopped }.
      One failing item is skipped and counted; a stop (AbortError) ends it, with what is done so far. */
  async function aiEachPart(items, work) {
    const done = [];
    let failed = 0;
    for (const item of items) {
      try {
        const value = await work(item);
        if (value) done.push([item, value]);
      } catch (error) {
        if (error && error.name === 'AbortError') return { done, failed, stopped: true };
        failed++;
      }
    }
    return { done, failed, stopped: false };
  }
  const aiDeckEngine = {
    /** True when the browser has the API at all. */
    has(api) { return onDeviceAI.has(api); },
    /** 'available', 'downloadable', 'downloading' or 'unavailable' (also when the browser has no such API). */
    available(api, options) { return onDeviceAI.available(api, options); },
    /** A session, translator or detector (a download first when needed; it needs the click that started it). */
    create(api, options) { return onDeviceAI.create(api, options); },
  };

  /* ---- Slides from my notes, Translate the whole deck, the language check ----
     Slides from my notes: the Prompt API (Chrome: Gemini Nano, Edge: its own small model) answers with JSON that fits SCHEMA; toOutline
     writes it as an outline (with "layout:" lines) and the Slides from an outline window shows it for review: Insert is one undo step there.
     Long notes are read in parts (chunks). Translate the whole deck: the Translator API writes data-tr-<code> on every text
     editorLanguages.unitsOf finds, slide by slide (plan), as ONE undo step at the end. The Language Detector checks pasted notes and the
     deck's texts against <html lang>, offers Language of the slides… when they differ, and picks the source language of a translation. */
  const aiDeck = {
    CHUNK: 3500,     // letters of notes in one question (the small models have a short memory)
    notes: '',       // what was pasted (it comes back when the window opens again)
    controller: null,
    TARGETS: ['nl', 'fr', 'en'],
    SCHEMA: {
      type: 'object', required: ['slides'], additionalProperties: false,
      properties: {
        slides: {
          type: 'array', minItems: 1, maxItems: 40,
          items: {
            type: 'object', required: ['layout', 'title'], additionalProperties: false,
            properties: {
              layout: { type: 'string', enum: ['chapter', 'statement', 'points', 'cards', 'bignumber', 'numbers', 'quote', 'compare', 'steps', 'timeline', 'agenda', 'chart'] },
              title: { type: 'string' },
              points: { type: 'array', maxItems: 8, items: { type: 'string' } },
              numbers: { type: 'array', maxItems: 4, items: { type: 'object', required: ['value', 'label'], additionalProperties: false, properties: { value: { type: 'string' }, label: { type: 'string' } } } },
              quote: { type: 'string' },
              source: { type: 'string' },
              left: { type: 'object', required: ['heading', 'points'], additionalProperties: false, properties: { heading: { type: 'string' }, points: { type: 'array', maxItems: 6, items: { type: 'string' } } } },
              right: { type: 'object', required: ['heading', 'points'], additionalProperties: false, properties: { heading: { type: 'string' }, points: { type: 'array', maxItems: 6, items: { type: 'string' } } } },
              notes: { type: 'string' },
            },
          },
        },
      },
    },

    /* ---- Pure helpers (unit-tested) ---- */
    /** How many slides an unfinished answer holds so far. */
    countSoFar(answer) { return (String(answer).match(/"layout"\s*:/g) || []).length; },
    /** The answer as { slides }: the JSON, or the slides that were complete when it broke off. */
    readAnswer(text) {
      const whole = String(text || '').trim();
      const data = aiParseJson(whole);
      if (data) return { slides: Array.isArray(data.slides) ? data.slides : [] };   // (else broken off: what is complete)
      for (let at = whole.lastIndexOf('}'), tries = 0; at > 0 && tries < 400; at = whole.lastIndexOf('}', at - 1), tries++) {
        try { const data = JSON.parse(whole.slice(0, at + 1) + ']}'); if (data && Array.isArray(data.slides)) return { slides: data.slides }; } catch (error) { /* an earlier end */ }
      }
      return { slides: [] };
    },
    /** The AI's slides as an outline: "# chapter", "## title", a "layout:" line, "- points", number lines, "> quote", "notes:". */
    toOutline(data, max) {
      const one = value => (aiStripTags(value === undefined || value === null ? '' : value) || '').replace(/\s+/g, ' ').trim();
      const point = value => one(value).replace(/^(?:[-*+•>#]+|\d+[.)])\s*/, '');
      const list = value => (Array.isArray(value) ? value : []).map(point).filter(Boolean);
      const lines = [];
      const slides = data && Array.isArray(data.slides) ? data.slides : [];
      slides.slice(0, max || outlineSlides.MAX).forEach(slide => {
        if (!slide || typeof slide !== 'object') return;
        const layout = outlineSlides.LAYOUTS.includes(slide.layout) ? slide.layout : 'points';
        const title = one(slide.title).replace(/^#+\s*/, ''), points = list(slide.points);
        if (lines.length) lines.push('');
        if (layout === 'chapter') lines.push('# ' + (title || points[0] || '…'));
        else {
          lines.push(title ? '## ' + title : '---');
          lines.push('layout: ' + layout);
          if (layout === 'quote' && one(slide.quote)) {
            lines.push('> ' + one(slide.quote).replace(/^[“"']+|[”"']+$/g, ''));
            if (one(slide.source)) lines.push('— ' + one(slide.source).replace(/^[—–-]+\s*/, ''));
          } else if (layout === 'numbers' || layout === 'bignumber') {
            (Array.isArray(slide.numbers) ? slide.numbers : []).forEach(number => { if (number && one(number.value)) lines.push(one(number.value) + ' ' + (one(number.label) || title || '…')); });
            points.forEach(item => lines.push(layout === 'bignumber' ? item : '- ' + item));
          } else if (layout === 'compare') {
            const sides = [slide.left, slide.right].filter(side => side && typeof side === 'object');
            if (sides.length === 2) sides.forEach(side => list(side.points).forEach(item => lines.push('- ' + (one(side.heading) ? one(side.heading).replace(/:/g, '') + ': ' : '') + item)));
            else points.forEach(item => lines.push('- ' + item));
          } else points.forEach(item => lines.push('- ' + item));
        }
        String(slide.notes || '').split(/\n+/).map(one).filter(Boolean).forEach(note => lines.push('notes: ' + note));
      });
      return lines.join('\n');
    },
    /** The language a detector found: the first result that is sure enough (its main code, "nl-BE" is nl), else the fallback. */
    pickLanguage(results, fallback, least) {
      const found = (Array.isArray(results) ? results : []).find(result => result && result.detectedLanguage && result.detectedLanguage !== 'und' && result.confidence >= (least === undefined ? 0.5 : least));
      return found ? String(found.detectedLanguage).toLowerCase().split('-')[0] : fallback;
    },
    /** True when a text has words to translate (not only numbers, signs, web or mail addresses). */
    worthTranslating(text) {
      const words = String(text || '').replace(/<[^>]*>/g, ' ').replace(/https?:\/\/\S+|www\.\S+|\S+@\S+\.\S+/g, ' ');
      return (words.match(/\p{L}/gu) || []).length >= 2;
    },
    /** The work of a translation: rows grouped by slide in order [{ slide, rows: [index] }], and how many are left out
        (nothing to translate, or already translated when `keep`). items: [{ slide, text, done }]. */
    plan(items, keep) {
      const batches = [];
      let skipped = 0, kept = 0;
      items.forEach((item, index) => {
        if (!this.worthTranslating(item.text)) { skipped++; return; }
        if (keep && item.done) { kept++; return; }
        const last = batches[batches.length - 1];
        if (last && last.slide === item.slide) last.rows.push(index); else batches.push({ slide: item.slide, rows: [index] });
      });
      return { batches, skipped, kept, total: batches.reduce((sum, batch) => sum + batch.rows.length, 0) };
    },
    /** The formatting tags of some HTML, in order (a translation that kept them all can keep its HTML). */
    tagsOf(html) { return (String(html).match(/<\/?[a-z][a-z0-9]*/gi) || []).map(tag => tag.toLowerCase()).join(' '); },

    /* ---- The browser's AI ---- */
    /** The Prompt API's options for a language ("expected" inputs and outputs). */
    promptOptions(code) { return { expectedInputs: [{ type: 'text', languages: [code] }], expectedOutputs: [{ type: 'text', languages: [code] }] }; },
    /** What the model is told before the notes. */
    systemPrompt(name) {
      return 'You turn a speaker\'s notes into slides. Answer only with JSON that fits the schema. Write every word in ' + name + ', the language of the notes. ' +
        'One idea per slide; titles under 8 words; points under 12 words, at most 6 per slide. Never invent facts or numbers that are not in the notes. ' +
        'Put what the speaker should say in "notes". Choose the layout that fits: chapter (a section divider: title only), statement (one strong sentence as the title, no points), ' +
        'points (a title and 2-6 points), cards (3-5 short points written "Label: short text"), bignumber (one key figure: numbers[0] with a value like "87%" and its label; points[0] says why it matters), ' +
        'numbers (2-4 figures, each a value and a label), quote (quote and source), compare (left and right, each a heading and its points), steps (2-6 points "Step: what happens"), ' +
        'timeline (2-6 points "When: milestone"), agenda (2-6 chapter names, right after the opening when the talk has chapters), chart (2-12 points "Label: number", only numbers from the notes).';
    },
    /** A language detector's guess for a text: the code, or '' (no detector, too few words, not sure). */
    async detect(text, least) {
      if (!this.worthTranslating(text) || String(text).replace(/\s+/g, '').length < 20) return '';
      try {
        if ((await aiDeckEngine.available('detector', {})) === 'unavailable') return '';
        const detector = await aiDeckEngine.create('detector', {});
        try { return this.pickLanguage(await detector.detect(String(text).slice(0, 4000)), '', least); }
        finally { if (detector.destroy) detector.destroy(); }
      } catch (error) { return ''; }
    },
    /** A name for a code ("nl": Nederlands). */
    nameOf(code) { return LANGUAGE_NAMES[code] || code; },
    /** A line under the text: the language found and, when it is not the language of the slides, the button that sets that. */
    showLanguage(holder, code, differs) {
      holder.replaceChildren();
      holder.hidden = !code;
      if (!code) return;
      const original = editorLanguages.originalCode().split('-')[0];
      const line = document.createElement('span');
      line.textContent = code === original ? ui('editor.aiLanguageSeen', { name: this.nameOf(code) }) : ui(differs, { name: this.nameOf(code), original: editorLanguages.originalName() });
      holder.appendChild(line);
      if (code === original) return;
      const fix = document.createElement('button');
      fix.type = 'button';
      fix.textContent = ui('editor.aiLanguageFix');
      fix.addEventListener('click', () => editorLanguages.openOriginalWindow());
      holder.append(' ', fix);
    },
    /** A window's parts: the status line, the bar and the Stop button, and a test that it is still open. */
    view(box) {
      const status = box.querySelector('.ai-deck-status'), bar = box.querySelector('progress'), stop = box.querySelector('.ai-deck-stop');
      return {
        alive: () => box.isConnected && !editor.element.querySelector('.editor-dialog').hidden,
        say: (text, part) => { status.textContent = text; if (part === undefined) bar.hidden = true; else { bar.hidden = false; if (part === null) bar.removeAttribute('value'); else bar.value = part; } },
        busy: on => { stop.hidden = !on; box.querySelectorAll('.ai-deck-go, textarea, select, input').forEach(control => { control.disabled = on; }); },
      };
    },
    /** The words for an error ('' when it was stopped). */
    errorText(error) {
      if (error && error.name === 'AbortError') return ui('editor.aiStopped');
      return aiFailedText(error);
    },
    /** Before a window works: the state of an API; a note when it cannot run, a word when it downloads first. False when it cannot. */
    async ready(api, options, view) {
      if (!aiDeckEngine.has(api)) { view.say(ui('editor.aiNoApi')); return false; }
      const state = await aiDeckEngine.available(api, options);
      if (state === 'unavailable') return false;
      if (state !== 'available') view.say(ui(isOffline() ? 'ai.offline' : 'editor.aiDownload'));   // (offline: no promise of a download now)
      return true;
    },

    /* ---- Slides from my notes ---- */
    /** Opens the window: the notes, the language found, Make an outline, the progress and Stop. */
    openNotes() {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('editor.aiNotesTitle'), { icon: 'list' });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<div class="reading-box ai-deck"><p class="editor-note is-tip"></p><textarea class="outline-text" rows="12" spellcheck="true"></textarea>' +
        '<p class="editor-note ai-deck-lang" hidden></p><p class="editor-note ai-deck-status" role="status" aria-live="polite"></p><progress max="1" hidden></progress>' +
        '<div class="editor-buttons"><button type="button" class="is-primary ai-deck-go"></button><button type="button" class="ai-deck-plain"></button><button type="button" class="ai-deck-stop" hidden></button></div></div>';
      grid.whenClosed = () => { clearTimeout(timer); if (this.controller) this.controller.abort(); };   // (a download or an answer under way stops too)
      const box = grid.querySelector('.ai-deck'), textarea = box.querySelector('textarea'), go = box.querySelector('.ai-deck-go'), lang = box.querySelector('.ai-deck-lang');
      box.querySelector('.is-tip').textContent = ui('editor.aiNotesIntro');
      textarea.placeholder = ui('editor.aiNotesPlaceholder');
      textarea.setAttribute('aria-label', ui('editor.aiNotesTitle'));
      textarea.value = this.notes;
      go.textContent = ui('editor.aiNotesGo');
      const plain = box.querySelector('.ai-deck-plain');   // (round 256: no model needed: the notes as an outline, by its own rules)
      plain.textContent = ui('notesStart.withoutAi');
      plain.title = ui('notesStart.withoutAiTip');
      plain.addEventListener('click', () => { if (this.controller) this.controller.abort(); if (notesStart.isFreshDeck()) notesStart.open({ text: textarea.value }); else outlineSlides.open({ text: textarea.value }); });
      box.querySelector('.ai-deck-stop').textContent = ui('editor.aiCancel');
      box.querySelector('.ai-deck-stop').addEventListener('click', () => { if (this.controller) this.controller.abort(); });
      const view = this.view(box);
      let detected = '', timer = 0, newest = 0, seen = '', asked = null, pending = null;   // (seen: the notes `detected` is about; asked and pending: the notes being looked at now)
      const check = () => { if (pending && asked === textarea.value) return pending; const mine = ++newest, notes = asked = textarea.value; return pending = this.detect(notes).then(code => { if (mine !== newest) return; detected = code; seen = notes; if (box.isConnected) this.showLanguage(lang, code, 'editor.aiLanguageDiffers'); }); };   // (a slower answer about older notes is dropped)
      textarea.addEventListener('input', () => { this.notes = textarea.value; go.disabled = !textarea.value.trim(); clearTimeout(timer); timer = setTimeout(check, 700); });
      go.disabled = !textarea.value.trim();
      go.addEventListener('click', () => runSafely('ai notes', async () => { clearTimeout(timer); if (seen !== textarea.value) await check(); if (!view.alive()) return; await this.makeOutline(textarea.value, seen === textarea.value ? detected : '', view); }));   // (pressed right after typing: the language of these notes, not of the ones before)
      if (textarea.value.trim()) check();
      this.ready('prompt', this.promptOptions(editorLanguages.originalCode().split('-')[0]), view).then(ok => {
        if (ok || !view.alive()) return;
        if (!box.querySelector('.ai-deck-status').textContent) view.say(ui('editor.aiUnavailable'));
        go.classList.remove('is-primary'); plain.classList.add('is-primary');   // (no model here: making slides without it is the way on)
        plain.after(go);
      });
    },
    /** Reads the notes part by part, streaming (the slides so far show), then opens Slides from an outline with the result. */
    async makeOutline(text, detected, view) {
      if (!text.trim() || view.starting) return;
      const code = detected || editorLanguages.originalCode().split('-')[0];
      let options = this.promptOptions(code), ready = false;
      view.starting = true;   // (a second click while the model is looked up does nothing)
      try {
        if ((await aiDeckEngine.available('prompt', options)) === 'unavailable' && code !== 'en') options = this.promptOptions('en');   // (a language the model does not list: it is asked in English and told the language)
        ready = await this.ready('prompt', options, view);
      } finally { view.starting = false; }
      if (!ready) { if (!view.alive()) return; view.say(ui('editor.aiUnavailable')); return; }
      if (!view.alive()) return;   // (the window closed while the model was looked up)
      const controller = this.controller = new AbortController(), signal = controller.signal;
      const parts = aiChunks(text, this.CHUNK), slides = [];
      let session = null;
      view.busy(true);
      try {
        view.say(ui('editor.aiReading', { part: 1, parts: parts.length }), null);
        session = await aiDeckEngine.create('prompt', Object.assign({}, options, {
          signal, initialPrompts: [{ role: 'system', content: this.systemPrompt(this.nameOf(code)) }],
          onProgress: fraction => view.say(ui('editor.aiDownloading', { percent: Math.round(fraction * 100) }), fraction),
        }));
        for (let at = 0; at < parts.length && slides.length < outlineSlides.MAX; at++) {
          const turn = parts.length > 1 && session.clone ? await session.clone({ signal }) : session;   // (each part on its own: the model's memory is short)
          try {
            const question = (parts.length > 1 ? 'Notes, part ' + (at + 1) + ' of ' + parts.length + ':\n\n' : 'Notes:\n\n') + parts[at];
            let answer = '';
            if (turn.promptStreaming) {
              const reader = turn.promptStreaming(question, { responseConstraint: this.SCHEMA, signal }).getReader();   // (not for await: Safari has no async iterator on a stream)
              for (let step = await reader.read(); !step.done; step = await reader.read()) {
                answer = aiJoinChunk(answer, step.value);
                if (!view.alive()) controller.abort();
                view.say(ui('editor.aiSlidesSoFar', { part: at + 1, parts: parts.length, count: slides.length + this.countSoFar(answer) }), (at + Math.min(0.95, this.countSoFar(answer) / 12)) / parts.length);
              }
            } else answer = await turn.prompt(question, { responseConstraint: this.SCHEMA, signal });
            slides.push(...this.readAnswer(answer).slides);
          } finally {
            if (turn !== session && turn.destroy) runSafely('ai session', () => turn.destroy());
          }
        }
      } catch (error) {
        if (view.alive()) { view.busy(false); view.say(this.errorText(error)); }
        return;
      } finally {
        if (session && session.destroy) runSafely('ai session', () => session.destroy());
        if (this.controller === controller) this.controller = null;   // (a newer run keeps its own Stop)
      }
      if (!view.alive()) return;
      view.busy(false);
      const outline = this.toOutline({ slides });
      if (!outline.trim()) { view.say(ui('editor.aiNothing')); return; }
      outlineSlides.text = outline;   // the existing window shows it: the person checks, changes and inserts (one undo step)
      outlineSlides.open();
    },

    /* ---- Translate the whole deck ---- */
    /** Opens the window: from (detected) and into (nl, fr, en), keep what is there, Translate, the progress and Stop. `options.back`: opened again after Set up… (round 247: the keyboard on the main button). */
    openTranslate(options) {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('editor.aiTranslateTitle'), { icon: 'globe' });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<div class="reading-box ai-deck"><p class="editor-note is-tip"></p>' +
        '<label class="trans-pick"><span data-t="from"></span><select class="ai-deck-from"></select></label> ' +
        '<label class="trans-pick"><span data-t="to"></span><select class="ai-deck-to"></select></label>' +
        '<label class="editor-check"><input type="checkbox" class="ai-deck-keep" checked><span data-t="keep"></span></label>' +
        '<p class="editor-note ai-deck-lang" hidden></p><p class="editor-note ai-deck-status" role="status" aria-live="polite"></p><progress max="1" hidden></progress>' +
        '<div class="editor-buttons"><button type="button" class="is-primary ai-deck-go"></button><button type="button" class="ai-deck-stop" hidden></button><button type="button" class="ai-deck-show" hidden></button><button type="button" class="ai-deck-setup" hidden></button></div></div>';
      grid.whenClosed = () => { if (this.controller) this.controller.abort(); };   // (what is translated already is kept)
      const box = grid.querySelector('.ai-deck'), from = box.querySelector('.ai-deck-from'), to = box.querySelector('.ai-deck-to');
      const setup = box.querySelector('.ai-deck-setup');
      setup.textContent = ui('editor.aiSetUpLocal');
      setup.addEventListener('click', () => {   // (round 246: back to this window, by ‹, Done or once the files are kept; with what was chosen here)
        const chosen = { back: true, target: to.value, keep: box.querySelector('.ai-deck-keep').checked };
        onDeviceAI.openStatus({ back: { label: ui('editor.aiTranslateTitle'), open: () => this.openTranslate(chosen) } });
      });
      box.querySelector('[data-t="from"]').textContent = ui('editor.aiFrom');
      box.querySelector('[data-t="to"]').textContent = ui('editor.aiTo');
      box.querySelector('[data-t="keep"]').textContent = ui('editor.aiKeep');
      box.querySelector('.ai-deck-go').textContent = ui('editor.aiTranslateGo');
      box.querySelector('.ai-deck-stop').textContent = ui('editor.aiCancel');
      box.querySelector('.ai-deck-stop').addEventListener('click', () => { if (this.controller) this.controller.abort(); });
      const original = editorLanguages.originalCode().split('-')[0];
      const fill = (select, codes, chosen) => { select.replaceChildren(...codes.map(code => new Option(this.nameOf(code), code, false, code === chosen))); };
      const sources = Array.from(new Set([original].concat(this.TARGETS)));
      const fillTargets = () => { const keep = to.value; const codes = this.TARGETS.filter(code => code !== from.value && code !== original); fill(to, codes, codes.includes(keep) ? keep : codes[0]); };   // (the slides' own language is no translation)
      const wanted = options && options.target ? options.target.split('-')[0] : '';   // (asked for by the assistant)
      fill(from, sources, original);
      fillTargets();
      if (wanted && Array.from(to.options).some(option => option.value === wanted)) to.value = wanted;
      if (options && options.keep === false) box.querySelector('.ai-deck-keep').checked = false;
      from.addEventListener('change', fillTargets);
      const view = this.view(box);
      box.querySelector('.ai-deck-go').addEventListener('click', () => runSafely('ai translate', () => this.translateDeck(from.value, to.value, box.querySelector('.ai-deck-keep').checked, view, box)));
      // the language check: what the slides are written in, against <html lang>; a different one becomes the source
      const sample = editorLanguages.rows().filter(row => row.kind === 'text' || row.kind === 'title').map(row => deckLanguages.readUnit(row.element).replace(/<[^>]*>/g, ' ')).join(' ').replace(/\s+/g, ' ').slice(0, 3000);
      this.detect(sample, 0.6).then(code => {
        if (!box.isConnected || !code) return;
        if (code !== original && !sources.includes(code)) from.appendChild(new Option(this.nameOf(code), code));
        if (code !== original) { from.value = code; fillTargets(); }
        this.showLanguage(box.querySelector('.ai-deck-lang'), code, 'editor.aiDeckDiffers');
      });
      this.gateTranslate(box, view);
      if (onDeviceAI.usingLocal()) localAI.init().then(() => { if (box.isConnected && !this.controller) this.gateTranslate(box, view); });   // (the kept files are read once: then the window says it again)
      const named = () => { if (!box.isConnected) document.removeEventListener('ai-model-state', named); else box.querySelector('.is-tip').textContent = this.introText(); };
      document.addEventListener('ai-model-state', named);   // (round 247: the model's own name, once read from its file, in the intro)
      grid.whenClosed = () => { if (this.controller) this.controller.abort(); document.removeEventListener('ai-model-state', named); };
      if (options && options.back === true) Promise.resolve(onDeviceAI.usingLocal() ? localAI.init() : null).then(() => requestAnimationFrame(() => {   // (round 247: back from Set up…: Translate when it can run, else Set up… again)
        const go = box.querySelector('.ai-deck-go');
        if (box.isConnected) (!go.disabled ? go : !setup.hidden ? setup : go).focus();
      }));
    },
    /** The intro: what the translator does; with the local model, its own name once known (round 247: never the file's name). */
    introText() {
      const name = onDeviceAI.usingLocal() ? localAI.ownName : '';
      return !onDeviceAI.usingLocal() ? ui('editor.aiTranslateIntro') : name ? ui('editor.aiTranslateIntroLocal', { name }) : ui('editor.aiTranslateIntroLocalNoName');
    },
    /** Round 245: Translate only when a translator can run: with the local model chosen and its files not picked yet, what is missing and a Set up button (never a run that "finishes" with nothing translated). */
    gateTranslate(box, view) {
      const ok = onDeviceAI.canTranslate(), need = onDeviceAI.localSetUpNeeded(), setup = box.querySelector('.ai-deck-setup'), go = box.querySelector('.ai-deck-go');
      box.querySelector('.is-tip').textContent = this.introText();   // (round 245: the local model chosen translates; round 246: no name said before it has one)
      go.disabled = !ok;
      setup.hidden = ok || !need;
      go.classList.toggle('is-primary', !need);   // (round 246: Set up… is the main button while it is the only way on)
      setup.classList.toggle('is-primary', !!need);
      if (onDeviceAI.localPending()) view.say('');   // (round 245: the kept files are still being read: nothing said yet, the window says it when they are)
      else if (!ok) view.say(need ? ui('editor.aiLocalNotSetUp', { reason: need }) : ui('editor.aiNoApi'));
      else if (box.querySelector('.ai-deck-status').textContent) view.say('');
    },
    /** The translation of one part into `target`, as the model stores it, or '' when there is none (machineTranslation.part: formatting, names and the glossary kept). */
    async translatePart(row, translate, target) { return machineTranslation.part(row, translate, target); },
    /** Translates every part slide by slide (a translator per language pair; the same words once), then stores it all as one undo step. */
    async translateDeck(source, target, keep, view, box) {
      if (!source || !target || source === target) { view.say(ui('editor.aiSameLanguage')); return; }
      const pair = { sourceLanguage: source, targetLanguage: target };
      const listed = editorLanguages.nearCode(target);   // (a deck with nl-be takes its Dutch there)
      if (view.starting) return;
      let ready = true;
      view.starting = true;   // (a second click while the translator is looked up does nothing)
      try { ready = onDeviceAI.usingLocal() || await this.ready('translator', pair, view); } finally { view.starting = false; }
      if (!ready) { view.say(ui('editor.aiPairUnavailable', { from: this.nameOf(source), to: this.nameOf(target) })); return; }
      if (!view.alive()) return;   // (the window closed while the translator was looked up)
      const rows = editorLanguages.rows().filter(row => !editorLayers.isLocked(row.element) || /^missing$/.test(translationMarks.status(row.element, listed)));   // (a locked element's translation is never replaced)
      const before = rows.map(({ scene, element }) => ({
        slide: scene, text: deckLanguages.readUnit(element), translated: deckLanguages.translationOf(element, listed),
        done: !/^(missing|outdated)$/.test(translationMarks.status(element, listed)),
      }));
      const work = this.plan(before, keep);
      const controller = this.controller = new AbortController(), signal = controller.signal, results = [], known = new Map();
      let translator = null, failed = 0, stopped = false;   // (a part the translator fails on stays as it is; the rest is kept)
      view.busy(true);
      box.querySelector('.ai-deck-show').hidden = true;
      try {
        translator = await onDeviceAI.translatorFor(Object.assign({}, pair, { signal, onProgress: fraction => view.say(ui('editor.aiDownloading', { percent: Math.round(fraction * 100) }), fraction) }));
        const translate = async text => {
          if (!known.has(text)) known.set(text, String(await translator.translate(text, { signal })).trim());
          if (!view.alive()) controller.abort();
          return known.get(text);
        };
        for (let at = 0; at < work.batches.length; at++) {
          const batch = work.batches[at];
          view.say(ui('editor.aiTranslating', { slide: at + 1, slides: work.batches.length, title: editorLanguages.titleOf(batch.slide) || batch.slide.getAttribute('data-name') }), at / work.batches.length);
          const part = await aiEachPart(batch.rows, index => {
            if (deckLanguages.readUnit(rows[index].element) !== before[index].text) { work.skipped++; return; }
            return this.translatePart(rows[index], translate, target);
          });
          results.push(...part.done);
          failed += part.failed;
          if (part.stopped || signal.aborted) throw new DOMException('Stopped', 'AbortError');
        }
      } catch (error) {
        stopped = !!error && error.name === 'AbortError' && results.length > 0;   // (Stop, or the window closed: what is done is kept, as in the Translations window)
        if (!stopped) { if (view.alive()) { view.busy(false); view.say(this.errorText(error)); } return; }
      } finally {
        if (translator && translator.destroy) runSafely('ai translator', () => translator.destroy());
        if (this.controller === controller) this.controller = null;   // (a newer run keeps its own Stop)
      }
      if (!editor.model) return;   // (the editor closed and its work was thrown away meanwhile)
      const name = editorLanguages.list().some(entry => entry.code === listed) ? editorLanguages.nameOf(listed) : this.nameOf(listed);
      const fresh = results.filter(([index]) => {
        const { element } = rows[index];
        return editor.model.contains(element) && deckLanguages.readUnit(element) === before[index].text &&
          deckLanguages.translationOf(element, listed) === before[index].translated;
      });
      let count = 0;
      if (fresh.length) {
        editor.listPictures = null;
        editor.nextLabel = ui('editor.aiTranslateHistory', { name });
        try {
          editor.edit(() => {
            fresh.forEach(([index, value]) => {
              const row = rows[index];
              if (editorLanguages.store(row.element, listed, value, 'machine')) { count++; editor.changedNodes.add(row.scene); }
            });
            if (count && listed !== editorLanguages.originalCode() && !editorLanguages.list().some(entry => entry.code === listed)) editorLanguages.writeList(editorLanguages.list().concat([{ code: listed, name }]));
          });
        } finally { editor.nextLabel = null; }
      }
      if (!editor.isOpen() && editor.dirty) draftStrip.show();   // (closed during the run: the page offers the work back, as for any other)
      if (!view.alive()) return;
      view.busy(false);
      const summary = count ? countText(count, stopped ? 'editor.aiTranslateStoppedOne' : 'editor.aiTranslateDoneOne', stopped ? 'editor.aiTranslateStopped' : 'editor.aiTranslateDone', { name, skipped: work.skipped + work.kept + results.length - count }) : ui('ai.cmdNothing');
      view.say(summary + (failed ? ' ' + countText(failed, 'editor.aiTranslateFailedOne', 'editor.aiTranslateFailed') : ''), 1);
      if (!editorLanguages.list().some(entry => entry.code === listed)) return;
      const show = box.querySelector('.ai-deck-show');
      show.textContent = ui('editor.aiTranslateShow', { name });
      show.hidden = false;
      show.onclick = () => { editor.closeDialog(); editorLanguages.use(listed); };
    },
  };
