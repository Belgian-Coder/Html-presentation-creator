//@ Section 17: outlineLayouts (the extra layouts of Slides from an outline) and aiDeck (Slides from my notes, Translate the whole deck, the language check, with the browser's own AI).
//@ uses: editor, aiFailedText, isOffline, outlineSlides, editorLanguages, deckLanguages, LANGUAGE_NAMES, editorCanvas, showToast, countText, escapeHtml, runSafely, parseWrittenNumber (from 17-editor-core, 17-editor-outline-pictures, 17-editor-languages, 04b-languages, 18-editor-canvas, 03c-interface, 03-helpers, 05b-numbers)
//@ where: editor-only
  /* ---- The layouts a "layout:" line of an outline asks for ----
     Slides from an outline makes chapters, points, cards, numbers and quotes by itself; a "layout: timeline" line under a slide's
     title asks for one of these (outlineSlides.fitLayout checks that what the slide holds fits). Points of the form
     "Label: text" give a step its name, a milestone its time, a comparison its column and a chart its row. */
  const outlineLayouts = {
    /** "Label: rest" (or "Label — rest") split at the first mark: [label, rest]; [text, ''] when there is none. */
    split(text, max) {
      const found = new RegExp('^(.{1,' + (max || 40) + '}?)\\s*(?::| — | – | - )\\s*(.+)$').exec(String(text).trim());
      return found ? [found[1].trim(), found[2].trim()] : [String(text).trim(), ''];
    },
    /** The points of a comparison in two columns: by their "Heading: item" labels when there are exactly two, else half and half. */
    columns(points) {
      const labelled = points.map(point => this.split(point, 30)), heads = [];
      labelled.forEach(([head, rest]) => { if (rest && !heads.includes(head)) heads.push(head); });
      if (heads.length === 2 && labelled.every(([head, rest]) => rest && heads.includes(head))) return heads.map(head => ({ heading: head, points: labelled.filter(item => item[0] === head).map(item => item[1]) }));
      const half = Math.ceil(points.length / 2);
      return [{ heading: '', points: points.slice(0, half) }, { heading: '', points: points.slice(half) }];
    },
    /** A chart row "Label: 34%" as { label, value (the number as the chart reads it), unit }; null when it is no row. */
    chartRow(point) {
      const found = /^(.+?):\s*([-−]?\d[\d.,]*)\s*(%?)$/.exec(String(point).trim());
      if (!found) return null;
      const number = parseWrittenNumber(found[2].replace('−', '-'));
      return number.ok ? { label: found[1].trim(), value: String(number.value), unit: found[3] } : null;
    },
    /** The parts of a number that counts up: its sign before, the counter, its unit after (as the outline's number cards make them). */
    numberParts(doc, number) {
      const parts = [];
      if (number.prefix) parts.push(doc.createTextNode(number.prefix));
      const counter = doc.createElement('span');
      counter.className = 'count-up';
      counter.setAttribute('data-to', number.to);
      if (number.decimals) counter.setAttribute('data-decimals', String(number.decimals));
      if (number.group) counter.setAttribute('data-separator', number.group === ' ' ? ' ' : number.group);
      if (number.decimals && number.mark === ',') counter.setAttribute('data-decimal', ',');
      counter.textContent = number.value;
      parts.push(counter);
      if (number.suffix) parts.push(doc.createTextNode(number.suffix));
      return parts;
    },
    /** Fills a copy of a layout for one of these kinds; false for the outline's own kinds (or a layout that lacks its parts). */
    fill(kind, scene, slide, tools) {
      if (kind === 'bignumber') return this.fillBigNumber(scene, slide, tools);
      if (kind === 'steps' || kind === 'timeline') return this.fillSteps(kind, slide, tools);
      if (kind === 'agenda') return this.fillAgenda(slide, tools);
      if (kind === 'compare') return this.fillCompare(scene, slide, tools);
      if (kind === 'chart') return this.fillChart(scene, slide, tools);
      return false;
    },
    /** The eyebrow of a filled layout, and the slide's title in its heading. */
    titled(slide, { eyebrow, setText, heading }) { eyebrow(); if (heading) setText(heading, slide.title); },
    /** A big number: the number, its label as the heading, the slide's title above it and its points under it. */
    fillBigNumber(scene, slide, { one, setText, heading }) {
      const label = one('.eyebrow'), big = one('.section-number'), line = one('p.subtitle'), number = slide.numbers[0];
      if (!big || !number) return false;
      if (label && slide.title) label.textContent = slide.title; else if (label) label.remove();
      big.replaceChildren(...this.numberParts(scene.ownerDocument, number));
      setText(heading, number.label);
      if (line && slide.points.length) line.textContent = slide.points.join(' '); else if (line) line.remove();
      return true;
    },
    /** Steps or a timeline: a step a point (a timeline's point starts with its time), each on its own click. */
    fillSteps(kind, slide, tools) {
      const { one, setText, refill } = tools;
      const list = one(kind === 'steps' ? '.process-steps' : '.roadmap'), model = list && list.querySelector('li');
      if (!model) return false;
      this.titled(slide, tools);
      refill(list, model, slide.points, (copy, point, index) => {
        copy.setAttribute('data-reveal-step', String(index + 1));
        copy.removeAttribute('data-confetti');
        let body = point;
        if (kind === 'timeline') {
          const [when, rest] = this.split(point, 20), time = copy.querySelector('time');
          if (rest) body = rest;
          if (time && rest) time.textContent = when; else if (time) time.remove();
        }
        const [name, detail] = this.split(body, 60);
        setText(copy.querySelector('b'), name);
        const line = copy.querySelector('span');
        if (line && detail) line.textContent = detail; else if (line) line.remove();
      });
      return true;
    },
    /** An agenda: a numbered line a point. */
    fillAgenda(slide, tools) {
      const { one, setText, refill } = tools;
      const box = one('.agenda'), model = box && box.querySelector('.agenda-item');
      if (!model) return false;
      this.titled(slide, tools);
      refill(box, model, slide.points, (copy, point, index) => {
        copy.setAttribute('style', '--order:' + (index + 2));
        copy.removeAttribute('data-goto');
        copy.removeAttribute('data-until');
        const [name, detail] = this.split(point, 60);
        setText(copy.querySelector('.agenda-number'), String(index + 1).padStart(2, '0'));
        setText(copy.querySelector('b'), name);
        const small = copy.querySelector('small');
        if (small && detail) small.textContent = detail; else if (small) small.remove();
      });
      return true;
    },
    /** Two columns compared: each column's heading and points. */
    fillCompare(scene, slide, tools) {
      const { refill } = tools;
      const boxes = Array.from(scene.querySelectorAll('.compare-column'));
      if (boxes.length < 2) return false;
      this.titled(slide, tools);
      this.columns(slide.points).forEach((column, index) => {
        const head = boxes[index].querySelector('h3'), list = boxes[index].querySelector('ul'), model = list && list.querySelector('li');
        if (head && column.heading) head.textContent = column.heading;
        if (model) refill(list, model, column.points, (copy, point) => { copy.textContent = point; });
      });
      return true;
    },
    /** A chart: a bar a point ("label: value"); all in % gives the chart a % unit. */
    fillChart(scene, slide, tools) {
      const { one, refill } = tools, doc = scene.ownerDocument;
      const figure = one('figure.chart'), table = figure && figure.querySelector('table'), rows = slide.points.map(point => this.chartRow(point)).filter(Boolean);
      const body = table && (table.querySelector('tbody') || table), model = body && body.querySelector('tr');
      if (!model || !rows.length) return false;
      this.titled(slide, tools);
      const caption = figure.querySelector('figcaption');
      if (caption) caption.remove();
      if (rows.every(row => row.unit === '%')) figure.setAttribute('data-unit', '%'); else figure.removeAttribute('data-unit');
      refill(body, model, rows, (copy, row) => {
        copy.removeAttribute('class');
        const name = doc.createElement('th'), value = doc.createElement('td');
        name.textContent = row.label;
        value.textContent = row.value;
        copy.replaceChildren(name, value);
      });
      return true;
    },
    /** The agenda lines of new slides go to the slide with the same title (a chapter divider first; new slides before the rest of the deck); a chapter runs to the next one's start. */
    linkAgenda(inserted) {
      const words = text => String(text || '').replace(/\s+/g, ' ').trim().toLowerCase();
      const all = editor.modelScenes();
      inserted.forEach(agenda => {
        const items = Array.from(agenda.querySelectorAll('.agenda-item:not([data-goto])'));
        if (!items.length) return;
        const targets = items.map(item => {
          const name = words((item.querySelector('b') || item).textContent);
          const same = scene => scene !== agenda && words(scene.getAttribute('data-title')) === name, divider = scene => same(scene) && scene.querySelector('.section-number') && !scene.querySelector('.count-up');
          const found = inserted.find(divider) || inserted.find(same) || all.find(divider) || all.find(same);   // (a chapter divider of that name first)
          return found ? all.indexOf(found) : -1;
        });
        items.forEach((item, index) => {
          const at = targets[index];
          if (at < 0) return;
          const next = targets.filter(other => other > at).sort((a, b) => a - b)[0];
          item.setAttribute('data-goto', all[at].getAttribute('data-name'));
          const until = next !== undefined ? all[next - 1] : inserted.includes(all[at]) ? inserted[inserted.length - 1] : all[at];
          if (until && until !== all[at]) item.setAttribute('data-until', until.getAttribute('data-name'));
        });
      });
    },
  };

  /* ---- The browser's own AI, behind one object ----
     Every call goes through the shared module onDeviceAI (17-editor-ai.js: detection, availability, download progress, the
     On-device AI window), so there is one way to find and start the AI. api: 'prompt' (LanguageModel), 'translator'
     (Translator), 'detector' (LanguageDetector). options.onProgress(share) follows a model download. */
  /** Runs `work(item)` (async) for every item, one after the other: { done: [[item, value]] (an empty value left out), failed (items whose work threw) }.
      One failing item is skipped and counted; a stop (AbortError) ends it all. */
  async function aiEachPart(items, work) {
    const done = [];
    let failed = 0;
    for (const item of items) {
      try {
        const value = await work(item);
        if (value) done.push([item, value]);
      } catch (error) {
        if (error && error.name === 'AbortError') throw error;
        failed++;
      }
    }
    return { done, failed };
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
    /** Notes cut into parts of at most `max` letters, at empty lines, else at sentences, else hard. */
    chunks(text, max) {
      const limit = max || this.CHUNK, parts = [];
      let current = '';
      const add = piece => {
        if (current && current.length + 2 + piece.length > limit) { parts.push(current); current = ''; }
        if (piece.length <= limit) { current = current ? current + '\n\n' + piece : piece; return; }
        const sentences = piece.match(/[^.!?\n]+[.!?]*\s*|\n/g) || [piece];
        sentences.forEach(sentence => {
          for (let at = 0; at < sentence.length; at += limit) {
            const bit = sentence.slice(at, at + limit);
            if (current && current.length + bit.length > limit) { parts.push(current.trim()); current = ''; }
            current += bit;
          }
        });
      };
      String(text || '').replace(/\r\n?/g, '\n').split(/\n\s*\n/).map(piece => piece.trim()).filter(Boolean).forEach(add);
      if (current.trim()) parts.push(current.trim());
      return parts;
    },
    /** The answer so far: a stream that sends the whole text each time (older browsers) or only the new part. */
    grow(answer, chunk) { return answer && String(chunk).startsWith(answer) ? String(chunk) : answer + String(chunk); },
    /** How many slides an unfinished answer holds so far. */
    countSoFar(answer) { return (String(answer).match(/"layout"\s*:/g) || []).length; },
    /** The answer as { slides }: the JSON, or the slides that were complete when it broke off. */
    readAnswer(text) {
      const whole = String(text || '').trim();
      try { const data = JSON.parse(whole); return { slides: data && Array.isArray(data.slides) ? data.slides : [] }; } catch (error) { /* broken off: what is complete */ }
      for (let at = whole.lastIndexOf('}'), tries = 0; at > 0 && tries < 400; at = whole.lastIndexOf('}', at - 1), tries++) {
        try { const data = JSON.parse(whole.slice(0, at + 1) + ']}'); if (data && Array.isArray(data.slides)) return { slides: data.slides }; } catch (error) { /* an earlier end */ }
      }
      return { slides: [] };
    },
    /** The AI's slides as an outline: "# chapter", "## title", a "layout:" line, "- points", number lines, "> quote", "notes:". */
    toOutline(data, max) {
      const one = value => String(value === undefined || value === null ? '' : value).replace(/\s+/g, ' ').trim();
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
        const found = this.pickLanguage(await detector.detect(String(text).slice(0, 4000)), '', least);
        if (detector.destroy) detector.destroy();
        return found;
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
        '<div class="editor-buttons"><button type="button" class="is-primary ai-deck-go"></button><button type="button" class="ai-deck-stop" hidden></button></div></div>';
      const box = grid.querySelector('.ai-deck'), textarea = box.querySelector('textarea'), go = box.querySelector('.ai-deck-go'), lang = box.querySelector('.ai-deck-lang');
      box.querySelector('.is-tip').textContent = ui('editor.aiNotesIntro');
      textarea.placeholder = ui('editor.aiNotesPlaceholder');
      textarea.setAttribute('aria-label', ui('editor.aiNotesTitle'));
      textarea.value = this.notes;
      go.textContent = ui('editor.aiNotesGo');
      box.querySelector('.ai-deck-stop').textContent = ui('editor.aiCancel');
      box.querySelector('.ai-deck-stop').addEventListener('click', () => { if (this.controller) this.controller.abort(); });
      const view = this.view(box);
      let detected = '', timer = 0;
      const check = () => this.detect(textarea.value).then(code => { detected = code; if (box.isConnected) this.showLanguage(lang, code, 'editor.aiLanguageDiffers'); });
      textarea.addEventListener('input', () => { this.notes = textarea.value; go.disabled = !textarea.value.trim(); clearTimeout(timer); timer = setTimeout(check, 700); });
      go.disabled = !textarea.value.trim();
      go.addEventListener('click', () => runSafely('ai notes', () => this.makeOutline(textarea.value, detected, view)));
      if (textarea.value.trim()) check();
      this.ready('prompt', this.promptOptions(editorLanguages.originalCode().split('-')[0]), view).then(ok => { if (!ok && view.alive() && !box.querySelector('.ai-deck-status').textContent) view.say(ui('editor.aiUnavailable')); });
    },
    /** Reads the notes part by part, streaming (the slides so far show), then opens Slides from an outline with the result. */
    async makeOutline(text, detected, view) {
      if (!text.trim()) return;
      const code = detected || editorLanguages.originalCode().split('-')[0];
      let options = this.promptOptions(code);
      if ((await aiDeckEngine.available('prompt', options)) === 'unavailable' && code !== 'en') options = this.promptOptions('en');   // (a language the model does not list: it is asked in English and told the language)
      if (!(await this.ready('prompt', options, view))) { if (!view.alive()) return; view.say(ui('editor.aiUnavailable')); return; }
      const controller = this.controller = new AbortController(), signal = controller.signal;
      const parts = this.chunks(text), slides = [];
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
          const question = (parts.length > 1 ? 'Notes, part ' + (at + 1) + ' of ' + parts.length + ':\n\n' : 'Notes:\n\n') + parts[at];
          let answer = '';
          if (turn.promptStreaming) {
            for await (const chunk of turn.promptStreaming(question, { responseConstraint: this.SCHEMA, signal })) {
              answer = this.grow(answer, chunk);
              if (!view.alive()) controller.abort();
              view.say(ui('editor.aiSlidesSoFar', { part: at + 1, parts: parts.length, count: slides.length + this.countSoFar(answer) }), (at + Math.min(0.95, this.countSoFar(answer) / 12)) / parts.length);
            }
          } else answer = await turn.prompt(question, { responseConstraint: this.SCHEMA, signal });
          slides.push(...this.readAnswer(answer).slides);
          if (turn !== session && turn.destroy) turn.destroy();
        }
      } catch (error) {
        if (view.alive()) { view.busy(false); view.say(this.errorText(error)); }
        return;
      } finally {
        if (session && session.destroy) session.destroy();
        this.controller = null;
      }
      if (!view.alive()) return;
      view.busy(false);
      const outline = this.toOutline({ slides });
      if (!outline.trim()) { view.say(ui('editor.aiNothing')); return; }
      outlineSlides.text = outline;   // the existing window shows it: the person checks, changes and inserts (one undo step)
      outlineSlides.open();
    },

    /* ---- Translate the whole deck ---- */
    /** Opens the window: from (detected) and into (nl, fr, en), keep what is there, Translate, the progress and Stop. */
    openTranslate() {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('editor.aiTranslateTitle'), { icon: 'globe' });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<div class="reading-box ai-deck"><p class="editor-note is-tip"></p>' +
        '<label class="trans-pick"><span data-t="from"></span><select class="ai-deck-from"></select></label> ' +
        '<label class="trans-pick"><span data-t="to"></span><select class="ai-deck-to"></select></label>' +
        '<label class="editor-check"><input type="checkbox" class="ai-deck-keep" checked><span data-t="keep"></span></label>' +
        '<p class="editor-note ai-deck-lang" hidden></p><p class="editor-note ai-deck-status" role="status" aria-live="polite"></p><progress max="1" hidden></progress>' +
        '<div class="editor-buttons"><button type="button" class="is-primary ai-deck-go"></button><button type="button" class="ai-deck-stop" hidden></button><button type="button" class="ai-deck-show" hidden></button></div></div>';
      const box = grid.querySelector('.ai-deck'), from = box.querySelector('.ai-deck-from'), to = box.querySelector('.ai-deck-to');
      box.querySelector('.is-tip').textContent = ui('editor.aiTranslateIntro');
      box.querySelector('[data-t="from"]').textContent = ui('editor.aiFrom');
      box.querySelector('[data-t="to"]').textContent = ui('editor.aiTo');
      box.querySelector('[data-t="keep"]').textContent = ui('editor.aiKeep');
      box.querySelector('.ai-deck-go').textContent = ui('editor.aiTranslateGo');
      box.querySelector('.ai-deck-stop').textContent = ui('editor.aiCancel');
      box.querySelector('.ai-deck-stop').addEventListener('click', () => { if (this.controller) this.controller.abort(); });
      const original = editorLanguages.originalCode().split('-')[0];
      const fill = (select, codes, chosen) => { select.replaceChildren(...codes.map(code => new Option(this.nameOf(code), code, false, code === chosen))); };
      const sources = Array.from(new Set([original].concat(this.TARGETS)));
      const fillTargets = () => { const keep = to.value; const codes = this.TARGETS.filter(code => code !== from.value); fill(to, codes, codes.includes(keep) ? keep : codes[0]); };
      fill(from, sources, original);
      fillTargets();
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
      if (!aiDeckEngine.has('translator')) { view.say(ui('editor.aiNoApi')); box.querySelector('.ai-deck-go').disabled = true; }
    },
    /** The translation of one part, as the model stores it (escaped text, clean HTML, notes as paragraphs), or '' when there is none. */
    async translatePart(row, translate) {
      const html = deckLanguages.readUnit(row.element);
      if (row.kind === 'notes') {
        const lines = [];
        for (const line of editorLanguages.noteLines(html)) {
          const step = /^(\d+):\s*(.*)$/.exec(line);
          const words = step ? step[2] : line;
          lines.push((step ? step[1] + ': ' : '') + (this.worthTranslating(words) ? await translate(words) : words));
        }
        return editorLanguages.notesHtml(lines.join('\n'));
      }
      if (row.kind !== 'text') return editorLanguages.fromText(row.kind, await translate(html));
      if (!editorLanguages.TAG_TEST.test(html)) return editorLanguages.fromText('text', await translate(editorLanguages.toText('text', html)));
      const kept = editorLanguages.cleanHtml(await translate(html));   // (formatting kept when the translator kept every tag; else the words alone)
      if (this.tagsOf(kept) === this.tagsOf(editorLanguages.cleanHtml(html))) return kept;
      const plain = document.createElement('template');
      plain.innerHTML = html;
      return escapeHtml(await translate(plain.content.textContent.replace(/\s+/g, ' ').trim()));
    },
    /** Translates every part slide by slide (a translator per language pair; the same words once), then stores it all as one undo step. */
    async translateDeck(source, target, keep, view, box) {
      if (!source || !target || source === target) { view.say(ui('editor.aiSameLanguage')); return; }
      const pair = { sourceLanguage: source, targetLanguage: target };
      if (!(await this.ready('translator', pair, view))) { view.say(ui('editor.aiPairUnavailable', { from: this.nameOf(source), to: this.nameOf(target) })); return; }
      const rows = editorLanguages.rows();
      const work = this.plan(rows.map(row => ({ slide: row.scene, text: deckLanguages.readUnit(row.element), done: deckLanguages.translationOf(row.element, target) !== null })), keep);
      const controller = this.controller = new AbortController(), signal = controller.signal, results = [], known = new Map();
      let translator = null, failed = 0;   // (a part the translator fails on stays as it is; the rest is kept)
      view.busy(true);
      box.querySelector('.ai-deck-show').hidden = true;
      try {
        translator = await aiDeckEngine.create('translator', Object.assign({}, pair, { signal, onProgress: fraction => view.say(ui('editor.aiDownloading', { percent: Math.round(fraction * 100) }), fraction) }));
        const translate = async text => {
          if (!known.has(text)) known.set(text, String(await translator.translate(text, { signal })).trim());
          if (!view.alive()) controller.abort();
          return known.get(text);
        };
        for (let at = 0; at < work.batches.length; at++) {
          const batch = work.batches[at];
          view.say(ui('editor.aiTranslating', { slide: at + 1, slides: work.batches.length, title: editorLanguages.titleOf(batch.slide) || batch.slide.getAttribute('data-name') }), at / work.batches.length);
          const part = await aiEachPart(batch.rows, index => this.translatePart(rows[index], translate));
          part.done.forEach(([index, value]) => results.push([rows[index], value]));
          failed += part.failed;
          if (signal.aborted) throw new DOMException('Stopped', 'AbortError');
        }
      } catch (error) {
        if (view.alive()) { view.busy(false); view.say(this.errorText(error)); }
        return;
      } finally {
        if (translator && translator.destroy) translator.destroy();
        this.controller = null;
      }
      if (!view.alive()) return;
      view.busy(false);
      const name = editorLanguages.list().some(entry => entry.code === target) ? editorLanguages.nameOf(target) : this.nameOf(target);
      let count = 0;
      editor.listPictures = null;
      editor.nextLabel = ui('editor.aiTranslateHistory', { name });
      try {
        editor.edit(() => {
          if (target !== editorLanguages.originalCode() && !editorLanguages.list().some(entry => entry.code === target)) editorLanguages.writeList(editorLanguages.list().concat([{ code: target, name }]));
          results.forEach(([row, value]) => { if (editor.model.contains(row.element) && editorLanguages.store(row.element, target, value)) { count++; editor.changedNodes.add(row.scene); } });
        });
      } finally { editor.nextLabel = null; }
      view.say(ui('editor.aiTranslateDone', { count, name, skipped: work.skipped + work.kept }) + (failed ? ' ' + countText(failed, 'editor.aiTranslateFailedOne', 'editor.aiTranslateFailed') : ''), 1);
      const show = box.querySelector('.ai-deck-show');
      show.textContent = ui('editor.aiTranslateShow', { name });
      show.hidden = false;
      show.onclick = () => { editor.closeDialog(); editorLanguages.use(target); };
    },
  };
