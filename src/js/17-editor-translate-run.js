//@ Section 17: translationMarks (data-trans-state: machine-translated and changed-since texts) and machineTranslation (the glossary, one text translated with its formatting and names kept, a run over many texts with stop and per-text errors).
//@ uses: editor, editorLanguages, deckLanguages, aiDeck, onDeviceAI, aiBaseLanguage, translationHash, translationHashIsOld, translationStates, translationStateText, translationStatesFilled, translationStatus, protectForTranslation, restoreTranslation, translateEncode, translateDecode, translateMatchCase, frenchTypographyHtml, formattingOnPlain, glossaryParse, glossaryJson, glossaryRules, numberedJoin, numberedSplit, shortForBatch, TRANSLATE_PLACEHOLDER (from 17-editor-core-editor, 17-editor-languages, 04b-languages, 17-editor-ai-deck, 17-editor-ai, 17-editor-translate-text, 16-model-helpers)
//@ where: editor-only
  /** A run's undo steps as the end line counts them (`steps`: texts per step, machineTranslation.storeLive): a step that holds only copies of words counted in another step (0: twin rows) is merged into its neighbour, so no step says "the last 0 texts". */
  function runStepCounts(steps) { return (steps || []).filter(count => count > 0); }
  /* ---- The state of a translation (data-trans-state, editor-only: COPY_POLICY drops it from copies without the editor) ----
     Every translation stored through editorLanguages.store notes the hash of the original it was made from, and :mt when a
     machine made it. A person who types or checks it takes the :mt away; an original edited later no longer matches the
     hash, so the translation shows as changed until it is translated or checked again. A translation without the mark (an
     older file, or typed by hand in the HTML) gets one when the editor opens (markUnmarked): checked, made from the original as it is then. */
  const translationMarks = {
    ATTRIBUTE: 'data-trans-state',
    /** The states on an element: { code: { hash, machine } }. */
    of(element) { return translationStates(element.getAttribute(this.ATTRIBUTE)); },
    /** Writes the states on an element (no state: the attribute goes). */
    write(element, states) { const text = translationStateText(states); if (text) element.setAttribute(this.ATTRIBUTE, text); else element.removeAttribute(this.ATTRIBUTE); },
    /** After a translation in `code` was stored or removed: the hash of the original as it is now, and whether a machine made it. */
    note(element, code, machine) {
      const states = this.of(element);
      if (deckLanguages.translationOf(element, code) === null) delete states[code];
      else { const html = deckLanguages.readUnit(element); states[code] = { hash: this.hashOf(element, html), machine: !!machine }; }
      this.write(element, states);
    },
    /** True while the translation in `code` is a machine's that nobody checked. */
    isMachine(element, code) { const state = this.of(element)[code]; return !!(state && state.machine); },
    /** 'missing', 'outdated', 'machine' or 'done' for an element's translation in `code`. */
    status(element, code) { return translationStatus(deckLanguages.readUnit(element), deckLanguages.translationOf(element, code), this.of(element)[code], html => this.hashOf(element, html)); },
    hashes: new WeakMap(),   // element -> [its original, that original's hash] (the Translations window asks for every row at each change)
    /** The hash of an element's original `html`, worked out again only when its words changed. */
    hashOf(element, html) {
      const known = this.hashes.get(element);
      if (known && known[0] === html) return known[1];
      const hash = translationHash(html);
      this.hashes.set(element, [html, hash]);
      return hash;
    },
    /** A person checked the translation: no machine mark, and it belongs to the original as it is now. True when that changed something. */
    approve(element, code) {
      const before = element.getAttribute(this.ATTRIBUTE);
      if (deckLanguages.translationOf(element, code) === null) return false;
      this.note(element, code, false);
      return before !== element.getAttribute(this.ATTRIBUTE);
    },
    /** Gives every translation under `root` in the deck's languages that has no state one: checked, made from the original as it is now (an edit after it shows as changed). */
    markUnmarked(root, codes) {
      if (!codes.length) return;
      root.querySelectorAll(codes.map(code => '[data-tr-' + code + ']').join(',')).forEach(element => {
        const states = this.of(element), original = deckLanguages.readUnit(element), translated = codes.filter(code => !states[code] && deckLanguages.translationOf(element, code) !== null);
        const old = Object.keys(states).filter(code => translationHashIsOld(original, states[code].hash));   // (a mark of the older fingerprint, without link targets: made new, the state kept)
        old.forEach(code => { states[code] = { hash: this.hashOf(element, original), machine: states[code].machine }; });
        if (translated.length || old.length) this.write(element, translationStatesFilled(states, translated, this.hashOf(element, original)));
      });
    },
    /** Remove a language: its states go from every element under `root` (the translations themselves are removed by the caller). */
    dropLanguage(root, code) {
      root.querySelectorAll('[' + this.ATTRIBUTE + ']').forEach(element => { const states = this.of(element); if (states[code]) { delete states[code]; this.write(element, states); } });
    },
  };

  /* ---- Machine translation with the browser's Translator ----
     part() translates one row of the Translations window as the model stores it: a text with its formatting as placeholders
     (protectForTranslation), names and addresses kept, the glossary's words, the first letter's case, French spacing. A text
     whose placeholders come back broken is tried again without formatting, then as plain words. run() works through rows
     with one translator (created in the click: a model download needs it), the same words translated once, an error on one
     text noted and passed (the rest goes on), Stop keeping what is done; the caller stores each result as it comes (storeLive), all of them ONE undo step. */
  const machineTranslation = {
    job: null,   // the run in progress: { controller, code, ... }
    parsed: null,   // the glossary read last: { json, glossary }
    /** The deck's glossary (data-glossary on #deck). */
    glossary() {
      const json = editor.model.getElementById('deck').getAttribute('data-glossary') || '';
      if (!this.parsed || this.parsed.json !== json) this.parsed = { json, glossary: glossaryParse(json) };   // (read once per change: every row of the Translations window asks)
      return this.parsed.glossary;
    },
    /** Writes the glossary (one undo step); false when nothing changed. */
    writeGlossary(glossary, label) {
      const deckElement = editor.model.getElementById('deck'), json = glossaryJson(glossary);
      if ((deckElement.getAttribute('data-glossary') || '') === json) return false;
      editor.nextLabel = label;
      try { editor.edit(() => { if (json) deckElement.setAttribute('data-glossary', json); else deckElement.removeAttribute('data-glossary'); }); } finally { editor.nextLabel = null; }
      return true;
    },
    /** True when the browser has a translator at all. */
    has() { return onDeviceAI.canTranslate(); },
    /** Plain words of some HTML (tags out, entities read). */
    plainOf(html) { return translateDecode(String(html).replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim(); },
    /** One piece of HTML translated: { html, kept } (kept: its formatting came back whole). Words that only hold kept things stay as they are. */
    async piece(html, translate, rules, target) {
      const first = protectForTranslation(html, rules);
      if (!aiDeck.worthTranslating(first.text.replace(TRANSLATE_PLACEHOLDER, ' '))) return { html: first.slots.length ? restoreTranslation(first.text, first.slots).html : html, kept: true };   // (only kept words: a glossary pair still puts its word in)
      const attempt = async protectedText => protectedText.slots.length ? restoreTranslation(await translate(protectedText.text), protectedText.slots) : { html: translateEncode(await translate(protectedText.text)), ok: true };
      let result = await attempt(first), kept = true;
      if (first.slots.some(slot => slot.kind === 'g')) {   // (formatting: the words translated without it read better; the formatting goes on them when its words are found there)
        const plain = await attempt(protectForTranslation(html, Object.assign({}, rules, { dropTags: true })));
        const formatted = plain.ok ? formattingOnPlain(plain.html, await translate(first.text), first.slots) : null;
        if (formatted !== null) result = { html: formatted, ok: true };
        else if (!result.ok && plain.ok) { result = plain; kept = false; }
      }
      if (!result.ok) {   // (a placeholder lost or doubled: again without the formatting, the names still kept; else the plain words)
        kept = false;
        result = await attempt(protectForTranslation(html, Object.assign({}, rules, { dropTags: true })));
        if (!result.ok) result = { html: translateEncode(await translate(this.plainOf(html))), ok: true };
      }
      if (rules?.literal) return { html: result.html, kept };
      let out = translateMatchCase(html, result.html);
      if (String(target).split('-')[0] === 'fr') out = frenchTypographyHtml(out);
      return { html: out, kept };
    },
    /** Speaker notes: each paragraph (or list line) translated on its own, its click step and formatting kept. */
    async notes(html, translate, rules, target) {
      const box = document.createElement('template');
      box.innerHTML = html;
      const lines = noteLineNodes(wrapLooseNoteWords(box.content));   // (round 319: every line, also a heading, a quote or bare words)
      if (!lines.length) return (await this.piece(html, translate, rules, target)).html;
      for (const line of lines) line.innerHTML = (await this.piece(line.innerHTML, translate, rules, target)).html;
      return box.innerHTML;
    },
    /** The translation of one row of the Translations window into `code`, as the model stores it ('' when there are no words). */
    async part(row, translate, code) {
      const rules = glossaryRules(this.glossary(), code), html = deckLanguages.readUnit(row.element);
      if (row.kind === 'notes') return editorLanguages.cleanHtml(await this.notes(html, translate, rules, code));
      if (row.kind === 'xmp') {
        const words = editorLanguages.toText(row.kind, html);
        const done = await this.piece(translateEncode(words), translate, { ...rules, literal: true }, code);
        return editorLanguages.fromText(row.kind, translateDecode(done.html));
      }
      if (row.kind !== 'text') return editorLanguages.fromText(row.kind, translateDecode((await this.piece(translateEncode(html), translate, rules, code)).html));   // (a title, an alt text, a callout: plain words)
      const done = (await this.piece(html, translate, rules, code)).html;
      return editorLanguages.TAG_TEST.test(done) ? editorLanguages.cleanHtml(done) : done;
    },
    /** The short texts of one slide (titles, labels, list items) translated together as a numbered line, so each has the others as context;
        their translations go into `known` (the cache translate reads), so part() finds them. Nothing happens when the numbers do not come back. */
    async primeSlide(rows, translator, signal, known, code) {
      const rules = glossaryRules(this.glossary(), code), texts = [];
      rows.forEach(row => {
        if (row.kind !== 'text' && row.kind !== 'title') return;
        const html = deckLanguages.readUnit(row.element), protectedText = protectForTranslation(row.kind === 'text' ? html : translateEncode(html), rules);
        if (shortForBatch(protectedText) && !known.has(protectedText.text) && !texts.includes(protectedText.text)) texts.push(protectedText.text);
      });
      if (texts.length < 2) return;
      try {
        const items = numberedSplit(String(await translator.translate(numberedJoin(texts), { signal })), texts);
        if (items) texts.forEach((text, at) => known.set(text, items[at]));
      } catch (error) { if (signal.aborted) throw error; }   // (one by one then)
    },
    /** Starts a translator from the deck's language into `code`: call it first in the click (the model download needs that click). */
    start(code, onProgress) {
      const controller = new AbortController(), source = aiBaseLanguage(editorLanguages.originalCode()), target = aiBaseLanguage(code);
      const translator = Promise.resolve().then(() => onDeviceAI.translatorFor({ sourceLanguage: source, targetLanguage: target, signal: controller.signal, onProgress }));   // (round 244: the local model when it is chosen; round 245: one that is not set up rejects)
      translator.catch(() => {});   // (looked at by run)
      const followers = editorLanguages.box && code === editorLanguages.target ? editorLanguages.twinFollowers : null;   // (the window's groups of the same words as the run starts: the language shown may change)
      this.job = { controller, code, source, target, translator, followers, stepId: 0, steps: [], before: new Map() };
      return this.job;
    },
    /** Stops the run in progress (what is done is kept). `undone`: Undo or Redo stopped it (the end line says so). */
    stop(undone) { if (this.job) { if (undone) this.job.undone = true; this.job.controller.abort(); } },
    /** Translates the rows: { done: [[row, value, original]], failed: [row], stopped, error } (error: the translator could not start).
        report({ at, total, row }) before each text; finished(row, value, original) after each text that came back (round 245: the caller may store it at once, storeLive). The model is not changed here. */
    async run(job, rows, report, finished) {
      const signal = job.controller.signal, known = new Map(), done = [], failed = [];
      rows.forEach(row => job.before.set(row.element, deckLanguages.translationOf(row.element, job.code)));   // (what each row had when the run began: one typed meanwhile is kept)
      let translator;
      try { translator = await job.translator; } catch (error) { if (this.job === job) this.job = null; return { done, failed, stopped: signal.aborted, error }; }
      const translate = async text => {
        if (!known.has(text)) known.set(text, String(await translator.translate(text, { signal })).trim());
        return known.get(text);
      };
      try {
        for (let at = 0; at < rows.length && !signal.aborted; at++) {
          const row = rows[at], original = deckLanguages.readUnit(row.element);
          if (report) report({ at, total: rows.length, row });
          if ((!at || rows[at - 1].scene !== row.scene) && !translator.local) await this.primeSlide(rows.filter(item => item.scene === row.scene), translator, signal, known, job.code).catch(() => {});
          try {
            if (deckLanguages.readUnit(row.element) !== original) continue;
            const value = await this.part(row, translate, job.code);
            if (value) { done.push([row, value, original]); if (finished) finished(row, value, original); }
          } catch (error) {
            if (signal.aborted || (error && error.name === 'AbortError')) break;
            failed.push(row);
            job.lastError = error;
          }
        }
      } finally {
        if (translator && translator.destroy) { try { translator.destroy(); } catch (error) { /* already gone */ } }
        if (this.job === job) this.job = null;
      }
      return { done, failed, stopped: signal.aborted };
    },
    /** Round 245: stores one text of a run as soon as it is done, marked as machine-translated; true when it was stored. The run's texts are ONE undo step: the first
        records it, the next ones join it while it is still the last step (a change made between them starts a new one). A text whose original changed, or whose
        translation was typed since the run began, is left out. */
    storeLive(job, row, value, original, label) {
      const element = row.element;
      if ((job.controller && job.controller.signal.aborted) || !editor.model || !editor.model.contains(element) || deckLanguages.readUnit(element) !== original || !editorLanguages.list().some(entry => entry.code === job.code)) return false;   // (round 245: Undo or Redo stops the run, editor.restore; a text that came back just then is not stored)
      if (job.before.has(element) && deckLanguages.translationOf(element, job.code) !== job.before.get(element)) return false;
      const now = deckLanguages.translationOf(element, job.code);
      const shown = html => translateDecode(html).replace(/[ \t\r\n]+/g, ' ').replace(/^ | $/g, '');   // (as the slide shows it: a non-breaking space is not an ordinary one)
      const samePlain = now !== null && !['xmp', 'alt', 'title', 'note'].includes(row.kind) && !/[<>]/.test(now + value) && shown(now) === shown(value);   // (those kinds are not HTML: compared as they are)
      if ((now === value || samePlain) && translationMarks.status(element, job.code) === 'machine') { job.same = (job.same || 0) + 1; return false; }   // (Try again got the same result back: nothing to store, no undo step)
      let stored = false;
      const followers = job.followers;
      const counts = !(followers && followers.has(element)) ? 1 : 0;   // (round 247: a group of the same words counts once, as the window counts it)
      const change = () => { stored = editorLanguages.store(element, job.code, value, 'machine'); if (stored) editor.changedNodes.add(row.scene); };
      const last = editor.history[editor.history.length - 1], steps = job.steps || (job.steps = []);
      editor.listPictures = null;
      if (job.stepId && last && last.id === job.stepId) { change(); if (stored) { editor.changed(row.scene); if (steps.length) steps[steps.length - 1] += counts; else steps.push(counts); } }
      else {
        editor.nextLabel = label;
        try { editor.edit(change, { render: false }); } finally { editor.nextLabel = null; }
        job.stepId = (editor.history[editor.history.length - 1] || {}).id || 0;
        if (stored) steps.push(counts);   // (round 246: the run's undo steps and how many texts each holds, for the end line)
      }
      if (stored) { const now = deckLanguages.translationOf(element, job.code); job.before.set(element, now); (job.stored = job.stored || []).push([row.id + '|' + row.kind, now]); }
      return stored;
    },
    /** How many texts the run stored are still in the deck as it stored them (Undo may have taken them back): counted from the model, not from the run. */
    keptOf(job) {
      if (!job.stored || !job.stored.length) return 0;
      const now = new Map(editorLanguages.rows().map(row => [row.id + '|' + row.kind, row.element]));
      const followers = job.followers;
      return job.stored.filter(([key, value]) => { const element = now.get(key); return !!element && deckLanguages.translationOf(element, job.code) === value && !(followers && followers.has(element)); }).length;   // (round 247: a group of the same words once)
    },
  };
