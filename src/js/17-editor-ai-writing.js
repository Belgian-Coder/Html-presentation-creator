//@ Section 17: aiWriting, the on-device AI writing tools: rewrite, write, summarize, proofread (also every slide in Check my slides), speaker notes and alt text (the prompts and text helpers are in 17-editor-ai-text).
//@ uses: notesOf, aiSlideLimit, AI_LANGUAGE_ENGLISH, aiParseJson, onDeviceAI, aiFailedText, aiPreview, aiChunks, aiShrinkToFit, aiNetKind, editor, editorCanvas, editorCommands, editorTools, outlineSlides, escapeHtml, ui, showToast, downloadFile, currentFileName, countText, LANGUAGE_NAMES, AI_TEXT_TAGS, AI_TEXT_SKIP, aiCleanResult, aiBulletsOf, aiPromptFor, AI_PROOF_SCHEMA, aiProofItems, aiChangesToCorrections, aiApplyCorrections, aiSplitCorrections, aiRangeAt, aiFixRanges, aiOffsetIn, aiProofUnit, aiProofNarrow, aiProofInParts, aiProofSafe, aiProofSpelling, AI_PROOF_SKIP, aiBaseLanguage, editorLanguages (from 10-stills-print, 17-editor-ai, 17-editor-core-editor, 17-editor-core, 18-editor-canvas, 20c-commands-menus, 19-tools-animations-2, 17-editor-outline-pictures, 03-helpers, 04-texts, 03c-interface, 13-files-import, 04b-languages, 17-editor-ai-text, 17-editor-ai-preview)
//@ where: editor-only
  const aiWriting = {
    /** The tools: id -> { label (interface text), apis (the first that works is used), needs ('text', 'image', 'slide', 'deck') }. */
    TOOLS: {
      'ai-shorter': { label: 'ai.toolShorter', apis: ['rewriter', 'prompt'], needs: 'text', how: 'shorter' },
      'ai-clearer': { label: 'ai.toolClearer', apis: ['rewriter', 'prompt'], needs: 'text', how: 'clearer' },
      'ai-formal': { label: 'ai.toolFormal', apis: ['rewriter', 'prompt'], needs: 'text', how: 'formal' },
      'ai-energetic': { label: 'ai.toolEnergetic', apis: ['rewriter', 'prompt'], needs: 'text', how: 'energetic' },
      'ai-proofread': { label: 'ai.toolProofread', apis: ['proofreader', 'prompt'], needs: 'text' },
      'ai-write': { label: 'ai.toolWrite', apis: ['writer', 'prompt'], needs: 'text' },
      'ai-alt': { label: 'ai.toolAlt', apis: ['prompt'], needs: 'image', image: true },
      'ai-title': { label: 'ai.toolTitle', apis: ['summarizer', 'prompt'], needs: 'slide' },
      'ai-takeaway': { label: 'ai.toolTakeaway', apis: ['summarizer', 'prompt'], needs: 'slide' },
      'ai-speaker-notes': { label: 'ai.toolNotes', apis: ['prompt', 'writer'], needs: 'slide' },
      'ai-summary-slide': { label: 'ai.toolSummarySlide', apis: ['summarizer', 'prompt'], needs: 'deck' },
      'ai-handout': { label: 'ai.toolHandout', apis: ['summarizer', 'prompt'], needs: 'deck' },
    },
    /** The commands of aiDeck (17-editor-ai-deck) and the API each needs: hidden in a browser without it. */
    DECK_TOOLS: { 'ai-notes': 'prompt', 'ai-translate': 'translator', 'ai-assistant': 'prompt' },
    /** The ways a Rewrite is asked of the Rewriter: its tone and length, and a word of context. */
    REWRITES: {
      shorter: { tone: 'as-is', length: 'shorter', context: 'Text on a presentation slide. Make it shorter.' },
      clearer: { tone: 'as-is', length: 'as-is', context: 'Text on a presentation slide. Make it clearer and easier to read.' },
      formal: { tone: 'more-formal', length: 'as-is', context: 'Text on a presentation slide. Make it more formal.' },
      energetic: { tone: 'more-casual', length: 'as-is', context: 'Text on a presentation slide. Make it more energetic and engaging.' },
    },
    proof: null,   // Check my slides' proofreading: { running, done, total, items: [{ scene, element, start, end, from, to, explanation }], error }

    /** The API a tool will use now: the first of its list that is there and not unavailable for the language, or ''. */
    apiFor(id) {
      const tool = this.TOOLS[id];
      if (!tool) return '';
      return tool.apis.find(api => onDeviceAI.has(api) && onDeviceAI.usable(api, onDeviceAI.language(), api === 'prompt' && tool.image ? { image: true } : {})) || '';
    },
    /** True for a tool that cannot work in this browser (its command and buttons hide). Asks the browser once in a while. */
    leftOut(id) {
      const deckApi = this.DECK_TOOLS[id];   // (Slides from my notes, Translate the whole deck, the assistant: 17-editor-ai-deck)
      if (!deckApi && !this.TOOLS[id]) return false;
      if ((id === 'ai-assistant' || id === 'ai-translate') && onDeviceAI.usingLocal()) return false;   // (the assistant opens with the local model too, and says plainly when it is not set up)
      if (!this.waiting && onDeviceAI.any()) {
        const first = !onDeviceAI.checkedAt;
        onDeviceAI.refresh();
        if (onDeviceAI.checking) {   // (the first answers in: the panel is drawn again with what works)
          this.waiting = true;
          onDeviceAI.checking.then(() => { this.waiting = false; if (first && editor.isOpen()) editor.renderPanel(); });
        }
      }
      if (id === 'ai-assistant') return !onDeviceAI.usable('prompt', onDeviceAI.language()) && !onDeviceAI.usable('prompt', 'en');   // (a model without Dutch is asked in English and told the slides' language: aiAssistant.languageOf)
      return deckApi ? !onDeviceAI.usable(deckApi, onDeviceAI.language(), onDeviceAI.wantFor(deckApi)) : !this.apiFor(id);
    },
    /** 'first' (the mark "Internet for the first download") while the model a command uses must still be downloaded, else ''. */
    downloadMark(id) {
      const api = this.DECK_TOOLS[id] || this.apiFor(id), image = api === 'prompt' && this.TOOLS[id] && this.TOOLS[id].image;
      const state = api ? onDeviceAI.known(api, onDeviceAI.language(), image ? { image: true } : onDeviceAI.wantFor(api)) : '';
      return aiNetKind(state);
    },
    /** The language of the texts as a name for the model ("Dutch"). */
    languageName() { const code = onDeviceAI.language(); return AI_LANGUAGE_ENGLISH[code] || LANGUAGE_NAMES[code] || code; },

    /* ---- What a tool works on ---- */
    /** The text to work on: the words selected on the slide, else the whole selected text. { host (a canvas element), path, start, end, text } or null. */
    textTarget() {
      const scene = editorCanvas.scene, selection = window.getSelection();
      if (!scene) return null;
      if (selection && selection.rangeCount && !selection.isCollapsed) {
        const range = selection.getRangeAt(0), node = range.commonAncestorContainer;
        const host = (node.nodeType === 1 ? node : node.parentElement).closest('[contenteditable="true"]');
        if (host && scene.contains(host)) {
          const start = aiOffsetIn(host, range.startContainer, range.startOffset), end = aiOffsetIn(host, range.endContainer, range.endOffset);
          if (end > start) return { host, path: editorCanvas.pathOf(host), start, end, text: host.textContent.slice(start, end) };
        }
      }
      const element = editorCanvas.selected;
      if (!element) return null;
      const hosts = element.isContentEditable ? [element] : Array.from(element.querySelectorAll('[contenteditable="true"]'));
      if (hosts.length !== 1) return null;
      const host = hosts[0], text = host.textContent;
      return text.trim() ? { host, path: editorCanvas.pathOf(host), start: 0, end: text.length, text } : null;
    },
    /** The picture to describe: the selected <img> (or the one in a selected frame), or null. */
    imageTarget() {
      const element = editorCanvas.selected;
      if (!element) return null;
      return element.matches('img') ? element : element.querySelector(':scope > img, :scope > .image-frame > img');
    },
    /** The leaf texts of a model slide that hold words. */
    textsOf(scene) {
      return Array.from(scene.querySelectorAll(AI_TEXT_TAGS)).filter(element => !element.closest(AI_TEXT_SKIP) && !element.querySelector(AI_TEXT_TAGS) && /[\p{L}\p{N}]/u.test(element.textContent));
    },
    /** A model slide's words, one text a line (its title first when it has one that the slide does not show). */
    slideText(scene) {
      const lines = this.textsOf(scene).map(element => aiProofUnit(element).text.replace(/\s+/g, ' ').trim());   // (round 252: parts glued letter to letter are read apart)
      const title = (scene.getAttribute('data-title') || '').trim();
      return (title && !lines.includes(title) ? [title] : []).concat(lines).join('\n');
    },
    /** The deck's words: every slide (not the backup or skipped ones), a blank line between slides. */
    deckText() {
      return editor.presentedScenes().map(scene => this.slideText(scene)).filter(Boolean).join('\n\n');
    },

    /* ---- Running a tool ---- */
    /** Starts tool `id`: checks what it needs, then opens the result window. */
    start(id) {
      const tool = this.TOOLS[id];
      if (!tool) return;
      editorCanvas.finishTyping();
      const api = this.apiFor(id);
      if (!api) { showToast(ui('ai.toolMissing')); return; }
      if (tool.needs === 'text') {
        let target = this.textTarget();
        const empty = editorCanvas.selected;
        if (!target && id === 'ai-write' && empty && empty.isContentEditable) target = { host: empty, path: editorCanvas.pathOf(empty), start: 0, end: 0, text: '' };   // (a draft goes into the selected empty text)
        if (!target && id !== 'ai-write') { showToast(ui('ai.needText')); return; }
        if (id === 'ai-write' && !(editorCanvas.selected && (target || editorCanvas.selected.isContentEditable))) { showToast(ui('ai.needText')); return; }
        this.openText(id, tool, api, target);
        return;
      }
      if (tool.needs === 'image') {
        const image = this.imageTarget();
        if (!image) { showToast(ui('ai.needImage')); return; }
        this.openAlt(api, image);
        return;
      }
      if (!editor.selected) return;
      if (tool.needs === 'slide') this.openSlide(id, api, editor.selected);
      else this.openDeck(id, api);
    },
    /** Rewrite, Proofread and Write on a text of the slide. */
    openText(id, tool, api, target) {
      const language = this.languageName(), name = ui(tool.label).replace(/…$/, '');
      let original = target ? target.text : '';
      if (target && id !== 'ai-proofread') original = aiSpacedText(aiRangeAt(target.host, target.start, target.end).cloneContents());   // (a line break reads as a space, never "Bignews")
      const task = { title: name, original, accept: text => this.replaceText(target, text, name) };
      if (id === 'ai-write') {
        Object.assign(task, { instruction: '', multiLine: true, original: original || '' });
        task.make = hooks => {
          if (api === 'writer') return onDeviceAI.run({ api, method: 'write', input: hooks.instruction, want: { tone: 'neutral', length: 'short', context: 'Text for one presentation slide.' }, callOptions: original ? { context: 'The slide now says: ' + original } : {}, onText: hooks.onText, onProgress: hooks.onProgress, signal: hooks.signal }).then(text => aiCleanResult(text));
          const prompt = aiPromptFor('write', { language, instruction: hooks.instruction, slide: editor.selected ? this.slideText(editor.selected) : '' });
          return onDeviceAI.prompt(prompt.system, prompt.user, hooks).then(text => aiCleanResult(text));
        };
        if (!target) task.accept = text => this.insertText(text, name);
      } else if (id === 'ai-proofread') {
        let found = [];
        task.make = hooks => this.proofread(original, api, hooks).then(items => { found = items.map(aiProofNarrow).filter(item => aiProofSafe(item, original) && this.inOneNode(target, item)); return { text: aiApplyCorrections(original, found), detailsHtml: this.correctionsHtml(found) }; });   // (round 252: only the safe corrections are shown and made)
        task.accept = text => text === aiApplyCorrections(original, found) ? this.correctText(target, found, name) : this.replaceText(target, text, name);   // (changed by hand: the whole text is replaced)
        task.acceptLabel = ui('ai.acceptCorrections');
      } else {
        const how = tool.how, rewrite = this.REWRITES[how];
        task.make = hooks => {
          if (api === 'rewriter') return onDeviceAI.run({ api, method: 'rewrite', input: original, want: { tone: rewrite.tone, length: rewrite.length, context: rewrite.context }, onText: hooks.onText, onProgress: hooks.onProgress, signal: hooks.signal }).then(text => aiCleanResult(text));
          const prompt = aiPromptFor('rewrite', { language, how, text: original });
          return onDeviceAI.prompt(prompt.system, prompt.user, hooks).then(text => aiCleanResult(text));
        };
      }
      aiPreview.open(task);
    },
    /** Corrections of `text`: [{ start, end, from, to, explanation }] (Proofreader, else the Prompt API with a JSON answer); `language`: the text's language code (else the AI's language). */
    async proofread(text, api, hooks = {}, language = '') {
      if (api === 'proofreader') {
        const result = await onDeviceAI.run(Object.assign({ api, method: 'proofread', input: text, onProgress: hooks.onProgress, signal: hooks.signal }, language ? { language } : {}));
        return aiProofItems(text, result);
      }
      const prompt = aiPromptFor('proofread', { language: language ? AI_LANGUAGE_ENGLISH[language] || LANGUAGE_NAMES[language] || language : this.languageName(), text });
      const answer = await onDeviceAI.prompt(prompt.system, prompt.user, Object.assign({ schema: AI_PROOF_SCHEMA, onProgress: hooks.onProgress, signal: hooks.signal }, language ? { language } : {}));
      const parsed = aiParseJson(answer);
      return aiChangesToCorrections(text, parsed && parsed.changes);
    },
    /** True when correction `item` of the words worked on falls inside one text node of the canvas (round 252: never across a bold word or a key). */
    inOneNode(target, item) {
      if (!target || !target.host) return true;
      const range = aiRangeAt(target.host, item.start + target.start, item.end + target.start);
      return range.collapsed || range.startContainer === range.endContainer;
    },
    /** The corrections as a list: wrong words struck, the right ones, the reason. */
    correctionsHtml(items) {
      if (!items.length) return '<p class="editor-note">' + escapeHtml(ui('ai.noMistakes')) + '</p>';
      return '<ul>' + items.map(item => '<li><del>' + escapeHtml(item.from) + '</del> → <ins>' + escapeHtml(item.to || '∅') + '</ins>' + (item.explanation ? ' <span>' + escapeHtml(item.explanation) + '</span>' : '') + '</li>').join('') + '</ul>';
    },
    /** Where the words worked on are now: { host, start, end }, or null (a toast says they are gone). */
    findTarget(target) {
      const host = target.host && target.host.isConnected ? target.host : editorCanvas.elementAtPath(target.path);
      let start = target.start;
      if (host && host.textContent.slice(start, target.end) !== target.text) start = host.textContent.indexOf(target.text);   // (the slide was drawn again or changed: the words are found again)
      if (!host || start < 0) { showToast(ui('ai.textGone')); return null; }
      return { host, start, end: start + target.text.length };
    },
    /** Makes Proofread's corrections each in its own place (one undo step): bold, links and other formatting stay. */
    correctText(target, items, label) {
      const found = this.findTarget(target);
      if (!found || editorLayers.refuses([found.host])) return;
      editor.nextLabel = ui('ai.history', { tool: label });
      try { editorCanvas.change(() => { aiFixRanges(found.host, items.map(item => Object.assign({}, item, { start: item.start + found.start, end: item.end + found.start }))); editorTools.unmarkSample(found.host); }); } finally { editor.nextLabel = null; }
    },
    /** Puts `text` in place of the words worked on (one undo step); its formatting outside those words stays. */
    replaceText(target, text, label) {
      if (!target) return;
      const found = this.findTarget(target);
      if (!found || editorLayers.refuses([found.host])) return;   // (a locked text stays as it is)
      const { host, start, end } = found;
      const words = host.matches('li, h1, h2, h3, h4, h5, h6, td, th, .label') ? text.replace(/\s*\n\s*/g, ' ') : text;
      editor.nextLabel = ui('ai.history', { tool: label });
      try {
        editorCanvas.change(() => {
          if (!start && end === host.textContent.length && host.matches('h1, h2, h3, h4, h5, h6')) {
            this.writeHeading(host, words);
            editorTools.unmarkSample(host);
            return;
          }
          const range = aiRangeAt(host, start, end);
          range.deleteContents();
          const lines = words.split(/\n+/);
          const part = host.ownerDocument.createDocumentFragment();
          lines.forEach((line, at) => { if (at) part.appendChild(host.ownerDocument.createElement('br')); part.appendChild(host.ownerDocument.createTextNode(line)); });
          range.insertNode(part);
          host.normalize();
          editorTools.unmarkSample(host);
        });
      } finally { editor.nextLabel = null; }
    },
    /** A new text box with `text` (Write without a text selected). */
    insertText(text, label) {
      editor.nextLabel = ui('ai.history', { tool: label });
      try { editorCanvas.insertBlock('textbox', undefined, text.replace(/\s*\n\s*/g, ' ')); } finally { editor.nextLabel = null; }
    },
    /** Alt text for a picture (Prompt API with the picture). */
    openAlt(api, image) {
      const language = this.languageName(), name = ui('ai.toolAlt').replace(/…$/, '');
      const path = editorCanvas.pathOf(image);
      aiPreview.open({
        title: name, original: image.getAttribute('alt') || '',
        make: async hooks => {
          const prompt = aiPromptFor('alt', { language, slide: editor.selected ? this.slideText(editor.selected).slice(0, 600) : '' });
          const src = image.currentSrc || image.src;
          if (!/^(?:blob:|data:)/i.test(src)) throw new Error(ui('ai.localPictureOnly'));
          const response = await fetch(src, { signal: hooks.signal });
          if (!response.ok) throw new Error(ui('toast.notAnImage'));
          const picture = await response.blob();
          if (!/^image\//i.test(picture.type)) throw new Error(ui('toast.notAnImage'));
          const text = await onDeviceAI.prompt(prompt.system, [{ role: 'user', content: [{ type: 'text', value: prompt.user }, { type: 'image', value: picture }] }], Object.assign({ image: true }, hooks));
          return aiCleanResult(text, 'line').slice(0, 250);
        },
        accept: text => {
          const target = image.isConnected ? image : editorCanvas.elementAtPath(path);
          if (!target) { showToast(ui('ai.textGone')); return; }
          if (editorLayers.refuses([target])) return;
          editor.nextLabel = ui('ai.history', { tool: name });
          try { editorCanvas.change(() => target.setAttribute('alt', text.replace(/\s+/g, ' ').trim())); } finally { editor.nextLabel = null; }
        },
      });
    },
    /** A title, the key takeaway or a speaker notes draft for the model slide `scene`. */
    openSlide(id, api, scene) {
      const language = this.languageName(), slide = this.slideText(scene), name = ui(this.TOOLS[id].label).replace(/…$/, '');
      if (!slide.trim()) { showToast(ui('ai.slideEmpty')); return; }
      const kind = id === 'ai-speaker-notes' ? 'notes' : id === 'ai-title' ? 'line' : 'text';
      const task = { title: name, original: slide, multiLine: id === 'ai-speaker-notes' };
      task.make = hooks => {
        if (api === 'summarizer') return onDeviceAI.run({ api, method: 'summarize', input: slide, want: { type: id === 'ai-title' ? 'headline' : 'tldr', length: 'short', context: 'A slide of a presentation.' }, onText: hooks.onText, onProgress: hooks.onProgress, signal: hooks.signal }).then(text => aiCleanResult(text, kind));
        if (api === 'writer') return onDeviceAI.run({ api, method: 'write', input: 'Speaker notes for this slide: what to say, 3 to 6 sentences.', want: { tone: 'casual', length: 'medium' }, callOptions: { context: slide }, onText: hooks.onText, onProgress: hooks.onProgress, signal: hooks.signal }).then(text => aiCleanResult(text, kind));
        const prompt = aiPromptFor({ 'ai-title': 'title', 'ai-takeaway': 'takeaway', 'ai-speaker-notes': 'notes' }[id], { language, slide, title: scene.getAttribute('data-title') || '' });
        return onDeviceAI.prompt(prompt.system, prompt.user, hooks).then(text => aiCleanResult(text, kind));
      };
      if (id === 'ai-title') task.accept = text => this.setTitle(scene, text, name);
      else if (id === 'ai-speaker-notes') { task.accept = text => this.addNotes(scene, text, name); task.acceptLabel = ui('ai.acceptNotes'); }
      else { task.accept = text => this.insertText(text, name); task.acceptLabel = ui('ai.acceptTextbox'); }
      aiPreview.open(task);
    },
    /** Replace a heading's words without deleting line breaks, formatting or drawings between them. */
    writeHeading(heading, text) {
      const walker = heading.ownerDocument.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
      let placed = false;
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (heading.contains(node.parentElement.closest(AI_TEXT_SKIP + ', [aria-hidden="true"]'))) continue;
        if (!placed && node.data.trim()) { node.data = text; placed = true; }
        else node.data = '';
      }
      if (!placed) heading.append(text);
    },
    /** The slide's title (data-title) and its first heading get `text` (one undo step). */
    setTitle(scene, text, label) {
      if (!scene.isConnected) { showToast(ui('ai.textGone')); return false; }
      const code = editorLanguages.code();   // (a translation on show: the words are that translation, the original stays)
      const heading = Array.from(scene.querySelectorAll('h1, h2')).find(element => !element.closest(AI_TEXT_SKIP));
      if (heading && editorLayers.refuses([heading])) return false;
      editor.nextLabel = ui('ai.history', { tool: label });
      try {
        editor.edit(() => {
          editorLanguages.writeTitle(scene, text);
          if (!heading) return;
          if (code) {
            if (!heading.querySelector('*')) { editorLanguages.store(heading, code, escapeHtml(text)); return; }
            const copy = heading.cloneNode(true);
            this.writeHeading(copy, text);
            editorTools.unmarkSample(copy);
            editorLanguages.store(heading, code, copy.innerHTML);
            return;
          }
          this.writeHeading(heading, text);
          editorTools.unmarkSample(heading);
          if (heading.hasAttribute('aria-label')) heading.setAttribute('aria-label', text);
        }, { node: scene });
      } finally { editor.nextLabel = null; }
      return true;
    },
    /** The draft goes into the slide's speaker notes, after what they hold (one undo step). */
    addNotes(scene, text, label) {
      if (!scene.isConnected) { showToast(ui('ai.textGone')); return; }
      editor.nextLabel = ui('ai.history', { tool: label });
      try {
        editor.edit(() => {
          const doc = scene.ownerDocument, notes = ensureSpeakerNotes(scene), code = editorLanguages.code();
          const lines = text.split(/\n{2,}|\n/).map(line => line.trim()).filter(Boolean);
          if (code) {   // (a translation on show: added to that language's notes, which start as the original's when it has none)
            const before = deckLanguages.translationOf(notes, code);
            editorLanguages.store(notes, code, (before ?? notesOf(scene)) + lines.map(line => '<p>' + escapeHtml(line) + '</p>').join(''));
            return;
          }
          if (!notes.textContent.trim()) notes.textContent = '';
          lines.forEach(line => { const paragraph = doc.createElement('p'); paragraph.textContent = line; notes.appendChild(paragraph); });
        }, { node: scene });
      } finally { editor.nextLabel = null; }
      showToast(ui('ai.notesAdded'));
    },
    /** A summary of the whole deck: key points for a summary slide, or a handout text. Long decks are summarized piece by piece. */
    openDeck(id, api) {
      const deck = this.deckText(), points = id === 'ai-summary-slide', name = ui(this.TOOLS[id].label).replace(/…$/, '');
      const own = points && editorLanguages.code() ? aiBaseLanguage(editorLanguages.originalCode()) : undefined;   // (the new slide's words are the original's: not the translation on show)
      const language = own ? AI_LANGUAGE_ENGLISH[own] || LANGUAGE_NAMES[own] || own : this.languageName();
      if (!deck.trim()) { showToast(ui('ai.slideEmpty')); return; }
      const summarize = (text, hooks, last) => {
        if (api === 'summarizer') return onDeviceAI.run({ api, method: 'summarize', input: text, language: own, want: { type: points || !last ? 'key-points' : 'tldr', length: points ? 'short' : 'long', format: 'plain-text', context: 'A presentation, slide by slide.' }, onText: last ? hooks.onText : null, onProgress: hooks.onProgress, signal: hooks.signal });
        const prompt = aiPromptFor('summary', { language, how: points || !last ? 'points' : 'text', text });
        return onDeviceAI.prompt(prompt.system, prompt.user, Object.assign({}, hooks, { onText: last ? hooks.onText : null, language: own }));
      };
      aiPreview.open({
        title: name, multiLine: true, intro: ui(points ? 'ai.summarySlideIntro' : 'ai.handoutIntro'),
        acceptLabel: ui(points ? 'ai.acceptSlide' : 'ai.acceptHandout'),
        make: async hooks => {
          // what one question may hold, from the model itself (a long deck: summaries of pieces, again until they fit)
          const want = api === 'summarizer' ? { type: 'key-points', length: points ? 'short' : 'long', format: 'plain-text', context: 'A presentation, slide by slide.' } : { system: aiPromptFor('summary', { language, how: 'points', text: '' }).system };
          const max = await onDeviceAI.lettersThatFit(api, own || onDeviceAI.language(), want, { onProgress: hooks.onProgress, signal: hooks.signal }, deck);
          const text = await aiShrinkToFit(deck, max, piece => summarize(piece, hooks, false));
          const result = await summarize(text, hooks, true);
          return points ? aiBulletsOf(result).slice(0, 6).map(point => '- ' + point).join('\n') : aiCleanResult(result, 'notes');
        },
        accept: text => {
          if (points) {
            const slides = outlineSlides.parse('## ' + ui('ai.summaryTitle') + '\n' + aiBulletsOf(text).map(point => '- ' + point).join('\n')).slides;
            if (slides.length) outlineSlides.insert(slides);
            return;
          }
          const fileName = exportStem() + '-summary.txt';
          downloadFile(fileName, text, 'text/plain;charset=utf-8');
          showToast(ui('ai.handoutSaved', { file: fileName }));
        },
      });
    },

    /* ---- Where the tools show ---- */
    /** The Element tab's section: buttons for the tools that work on this element (none when the browser has no AI). */
    sectionHtml(element) {
      const isText = element.isContentEditable || element.querySelectorAll('[contenteditable="true"]').length === 1;
      const isImage = !!(element.matches('img') || element.querySelector(':scope > img, :scope > .image-frame > img'));
      const ids = (isText ? ['ai-shorter', 'ai-clearer', 'ai-formal', 'ai-energetic', 'ai-proofread', 'ai-write'] : []).concat(isImage ? ['ai-alt'] : []).concat(['ai-title', 'ai-speaker-notes']).filter(id => !this.leftOut(id));
      if (!ids.length || !(isText || isImage)) return '';
      return '<h4 data-ui="ai.section"></h4><div class="editor-buttons ai-tools">' + ids.map(id => '<button data-action="ai-run" data-tool="' + id + '">' + escapeHtml(ui(this.TOOLS[id].label)) + '</button>').join('') + '</div>' +
        '<p class="editor-note is-tip">' + escapeHtml(ui('ai.sectionNote')) + '</p>';
    },
    /** The right-click menu's On-device AI submenu ('' when no tool works here). */
    contextRowsHtml() {
      const rows = editorCommands.menuRowHtml(['menu.subAI', ['ai-shorter', 'ai-clearer', 'ai-formal', 'ai-energetic', 'ai-proofread', 'ai-write', 'ai-alt', 'ai-title', 'ai-takeaway', 'ai-speaker-notes']]);
      return rows ? '<hr>' + rows : '';
    },
    /** The buttons of the tools (Element tab) and of the proofreading in Check my slides. True when handled. */
    runAction(action, button) {
      if (action === 'ai-run') { this.start(button && button.dataset.tool); return true; }
      if (action === 'ai-status') { onDeviceAI.openStatus(); return true; }
      if (action === 'ai-proof-deck') { this.proofDeck(); return true; }
      if (action === 'ai-proof-stop') { if (this.proof && this.proof.controller) this.proof.controller.abort(); return true; }
      if (action === 'ai-proof-go') { const item = this.proof && this.proof.items[Number(button.dataset.index)]; if (item) editorTools.goToFinding(item.scene, item.element); return true; }
      if (action === 'ai-proof-fix') { this.fixProof([Number(button.dataset.index)]); return true; }
      if (action === 'ai-proof-fix-all') { this.fixProof(this.proof ? this.proof.items.map((item, at) => (item.spelling ? at : -1)).filter(at => at >= 0) : []); return true; }
      return false;
    },

    /* ---- Check my slides: proofread every slide ---- */
    /** The proofreading part of Check my slides ('' when the browser cannot proofread in this language). */
    checkHtml() {
      if (this.leftOut('ai-proofread')) return '';
      const proof = this.proof;
      let html = '<div class="ai-check"><h5 class="editor-subhead">' + escapeHtml(ui('ai.checkHeading')) + '</h5>';
      if (!proof) return html + '<p class="editor-note">' + escapeHtml(ui('ai.checkIntro')) + '</p><div class="editor-buttons"><button data-action="ai-proof-deck">' + escapeHtml(ui('ai.checkRun')) + '</button></div></div>';
      if (proof.running) html += '<p class="editor-note" role="status">' + escapeHtml(proof.progress || ui('ai.checkProgress', { done: proof.done, total: proof.total })) + '</p><div class="editor-buttons"><button data-action="ai-proof-stop">' + escapeHtml(ui('ai.stop')) + '</button></div>';
      else if (proof.error) html += '<p class="editor-note is-warning">' + escapeHtml(proof.error) + '</p>';
      const items = proof.items;
      if (!proof.running && !items.length && !proof.error) html += '<p class="editor-note">' + escapeHtml(ui('ai.checkNone')) + '</p>';
      html += items.map((item, index) => '<div class="ai-check-item"><p><b>' + escapeHtml((item.scene.getAttribute('data-title') || '').trim() || item.scene.getAttribute('data-name')) + '</b> <del>' + escapeHtml(item.from) + '</del> → <ins>' + escapeHtml(item.to || '∅') + '</ins>' +
        (item.explanation ? '<br><span class="editor-note">' + escapeHtml(item.explanation) + '</span>' : '') + (item.spelling ? '' : '<br><span class="editor-note is-warning">' + escapeHtml(ui('ai.checkBigger')) + '</span>') + '</p><div class="editor-buttons"><button data-action="ai-proof-go" data-index="' + index + '">' + escapeHtml(ui('editor.checkGo')) + '</button><button data-action="ai-proof-fix" data-index="' + index + '">' + escapeHtml(ui('ai.checkFix')) + '</button></div></div>').join('');
      const small = items.filter(item => item.spelling).length;   // (round 252: Fix all makes only the spelling-sized fixes shown above; a bigger one is fixed by its own Fix)
      if (!proof.running) html += '<div class="editor-buttons">' + (small && items.length > 1 ? '<button data-action="ai-proof-fix-all">' + escapeHtml(countText(small, 'ai.checkFixAllOne', 'ai.checkFixAll')) + '</button>' : '') + '<button data-action="ai-proof-deck">' + escapeHtml(ui('ai.checkRunAgain')) + '</button></div>' +
        (small && small < items.length && items.length > 1 ? '<p class="editor-note">' + escapeHtml(ui('ai.checkFixAllNote')) + '</p>' : '');
      return html + '</div>';
    },
    /** The texts Check my slides proofreads on a model slide: its word texts, not the parts of an effect. */
    proofUnits(scene) { return this.textsOf(scene).filter(element => !element.closest(AI_PROOF_SKIP)); },
    /** Proofreads every slide, one slide a request (its texts joined by newlines, each text's parts apart), in the language the texts are written in, drawing the findings as they come. */
    async proofDeck() {
      const api = this.apiFor('ai-proofread');
      if (!api) return;
      if (this.proof && this.proof.controller) this.proof.controller.abort();
      const scenes = editor.modelScenes(), language = aiBaseLanguage(editorLanguages.originalCode());   // (round 252: the model holds the original texts, whatever language the canvas shows)
      const proof = this.proof = { running: true, done: 0, total: scenes.length, items: [], controller: new AbortController() };
      const redraw = () => { if (this.proof === proof && editor.panelTab === 'deck') editor.renderPanel(); };
      let unanswered = 0;
      editor.renderPanel();
      try {
        for (const scene of scenes) {
          if (proof.controller.signal.aborted || this.proof !== proof) break;
          const units = this.proofUnits(scene).map(element => Object.assign({ element }, aiProofUnit(element))), texts = units.map(unit => unit.text);
          if (texts.join('').trim()) {
            let found = [];
            try {
              found = await this.proofread(texts.join('\n'), api, { signal: proof.controller.signal, onProgress: share => { proof.progress = ui('ai.downloadingShare', { percent: Math.round(share * 100) }); redraw(); } }, language);
            } catch (error) {
              if (proof.controller.signal.aborted || !aiSlideLimit(error)) throw error;
              proof.error = ui('ai.proofNoAnswer', { count: ++unanswered });
            }
            proof.progress = '';
            aiSplitCorrections(texts.map(text => text.length), found).forEach((list, at) => {
              const unit = units[at];
              aiProofInParts(unit.parts, list.map(aiProofNarrow)).filter(item => aiProofSafe(item, unit.text)).forEach(item => {
                const node = unit.nodes[item.part];
                proof.items.push(Object.assign({ scene, element: unit.element, node, nodeText: node.data, spelling: aiProofSpelling(item) }, item));
              });
            });
          }
          proof.done++;
          redraw();
        }
      } catch (error) {
        if (!proof.controller.signal.aborted) proof.error = aiFailedText(error);
      }
      const halfWay = proof.controller.signal.aborted && proof.done < proof.total && !proof.items.length;   // (round 318: stopped with nothing found yet: never "No mistakes found", the check is offered again)
      proof.running = false;
      proof.controller = null;
      if (halfWay && this.proof === proof) { this.proof = null; editor.renderPanel(); return; }
      if (this.proof === proof) editor.renderPanel();
    },
    /** Finding `item` after the corrections `done` in its text node: its place moved by what they changed before it; null when one of them touched its words. */
    movedBy(item, done) {
      if (!done.length) return item;
      if (done.some(fix => fix.start < item.end && item.start < fix.end)) return null;
      const shift = done.filter(fix => fix.end <= item.start).reduce((sum, fix) => sum + fix.to.length - (fix.end - fix.start), 0);
      const moved = Object.assign({}, item, { start: item.start + shift, end: item.end + shift, nodeText: item.node.data });
      return moved.nodeText.slice(moved.start, moved.end) === moved.from ? moved : null;
    },
    /** Makes the corrections `indexes` in the slides (one undo step), each inside its own text node (round 252: never across an element); a text changed since is left alone. */
    fixProof(indexes) {
      const proof = this.proof;
      if (!proof || proof.running) return;
      const chosen = indexes.map(at => proof.items[at]).filter(item => item && item.node.isConnected && item.node.data === item.nodeText && item.node.data.slice(item.start, item.end) === item.from);
      if (!chosen.length) { showToast(ui('ai.textGone')); return; }
      const free = chosen.filter(item => !editorLayers.isLocked(item.node.parentElement));
      if (!free.length) { editorLayers.refuses([chosen[0].node.parentElement]); return; }   // (locked texts keep their words)
      chosen.length = 0; chosen.push(...free);
      editor.nextLabel = ui('ai.history', { tool: ui('ai.checkHeading') });
      try {
        editor.edit(() => {
          chosen.slice().sort((a, b) => b.start - a.start).forEach(item => { item.node.replaceData(item.start, item.end - item.start, item.to); editor.changedNodes.add(item.scene); });   // (from the end of each node, so the places before stay right)
        });
      } finally { editor.nextLabel = null; }
      proof.items = proof.items.filter(item => !chosen.includes(item) && item.node.isConnected).map(item => this.movedBy(item, chosen.filter(done => done.node === item.node))).filter(Boolean);   // (a finding left in a changed text node moves with the words before it)
      editor.renderPanel();
      showToast(countText(chosen.length, 'ai.fixedOne', 'ai.fixed'));
    },
  };
