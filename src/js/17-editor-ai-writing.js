//@ Section 17: aiWriting, the on-device AI writing tools: rewrite, write, summarize, proofread (also every slide in Check my slides), speaker notes and alt text; their prompts and how a result is read.
//@ uses: onDeviceAI, aiFailedText, aiPreview, aiChunks, editor, editorCanvas, editorCommands, editorTools, outlineSlides, escapeHtml, ui, showToast, downloadFile, currentFileName, countText, runSafely, LANGUAGE_NAMES (from 17-editor-ai, 17-editor-core, 18-editor-canvas, 20c-commands-menus, 19-tools-animations-2, 17-editor-outline-pictures, 03-helpers, 04-texts, 03c-interface, 13-files-import, 04b-languages)
//@ where: editor-only
  /* ---- Writing tools with the on-device AI (round 60A) ----
     On the words selected on the slide (or the whole selected text): Rewrite (shorter, clearer, more formal, more
     energetic), Write (a draft from a short instruction), Proofread (with the reasons); for the slide: a title, the key
     takeaway, a speaker notes draft; for a picture: alt text; for the deck: a summary slide, a handout summary. Each shows
     its result first (aiPreview: Accept is one undo step, Try again, Cancel). A tool uses its own API (Rewriter, Writer,
     Summarizer, Proofreader) and the Prompt API when that one is missing; it hides when neither works for the language.
     Found in the Element tab, the right-click menu, the AI menu and Ctrl+K. Check my slides can proofread every
     slide (Proofreader, else the Prompt API): each finding with Go and Fix. */

  /** Leaf texts of a slide that hold words (not notes, drawings, code or parts a script makes). */
  const AI_TEXT_TAGS = 'h1, h2, h3, h4, h5, h6, p, li, blockquote, figcaption, td, th, dt, dd, .label';
  const AI_TEXT_SKIP = '.speaker-notes, template, svg, script, style, code, pre, [data-fx-runtime], [data-no-edit], .count-up, .qr-code, .slide-footer, [data-editor-drawing]';

  /** A model's answer made tidy: no "Here is…" opening, no quotes or markdown around it. `kind`: 'line' (a title or alt text: one line), 'notes' (paragraphs), else a text. */
  function aiCleanResult(text, kind) {
    let out = String(text || '').replace(/\r/g, '').trim();
    out = out.replace(/^(?:sure[,!.]?\s*)?(?:here(?:'s| is| are)[^:\n]*|voici[^:\n]*|hier is[^:\n]*):\s*/i, '');
    out = out.replace(/^(?:title|titel|titre|alt text|alt-tekst|texte alternatif)\s*:\s*/i, '');
    if (kind === 'line') out = out.split('\n').map(line => line.trim()).filter(Boolean)[0] || '';
    out = out.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/__([^_]+)__/g, '$1').replace(/^#+\s*/gm, '');
    if (kind === 'line') out = out.replace(/^[-*•]\s+/, '');
    out = out.trim();
    const pairs = [['"', '"'], ['“', '”'], ['„', '“'], ['«', '»'], ["'", "'"], ['‘', '’']];
    for (const [open, close] of pairs) if (out.length > 1 && out.startsWith(open) && out.endsWith(close)) { out = out.slice(open.length, -close.length).trim(); break; }
    if (kind === 'line') out = out.replace(/\s+/g, ' ').replace(/[.]$/, '');
    if (kind === 'notes') out = out.replace(/\n{3,}/g, '\n\n');
    return out;
  }
  /** The points of a list the model wrote ("- a", "* b", "1. c", or plain lines): ['a', 'b', 'c'] without markdown. */
  function aiBulletsOf(text) {
    return String(text || '').split(/\r?\n/).map(line => line.trim().replace(/^(?:[-*•]|\d+[.)])\s+/, '').replace(/\*\*([^*]+)\*\*/g, '$1').trim()).filter(line => line && !/:$/.test(line));
  }
  /** The instructions (`system`) and the request (`user`) for the Prompt API, for one task. `values`: { text, language (a name), instruction, slide, title, how }. */
  function aiPromptFor(task, values = {}) {
    const lang = values.language || 'English';
    const base = 'You help someone write a presentation. Answer in ' + lang + '. Give only the result: no introduction, no quotes, no comments.';
    const rewrite = {
      shorter: 'Make the text shorter: keep the meaning, drop filler words. At most half as long.',
      clearer: 'Make the text clearer and easier to read: short sentences, everyday words, the main point first.',
      formal: 'Make the text more formal and professional. Keep it about as long.',
      energetic: 'Make the text more energetic and engaging: active verbs, direct, positive. Keep it about as long.',
    };
    if (task === 'rewrite') return { system: base + ' ' + (rewrite[values.how] || rewrite.clearer) + ' It is text on a slide: keep it short.', user: values.text };
    if (task === 'write') return { system: base + ' Write text for one slide: short and concrete, at most 40 words, no heading.' + (values.slide ? ' The slide now says:\n' + values.slide : ''), user: values.instruction };
    if (task === 'title') return { system: base + ' Write one short title (at most 8 words) for the slide whose text the user gives. No full stop at the end.', user: values.slide };
    if (task === 'takeaway') return { system: base + ' Write the one key takeaway of the slide whose text the user gives: one sentence, at most 20 words.', user: values.slide };
    if (task === 'notes') return { system: base + ' Write speaker notes for the slide whose text the user gives: what to say, in 3 to 6 short sentences, spoken style, adding an example or a reason. Do not repeat the slide word for word.', user: (values.title ? 'Title: ' + values.title + '\n' : '') + values.slide };
    if (task === 'alt') return { system: base + ' Write alt text for the picture: what it shows that matters on this slide, at most 125 characters. Do not start with "Image of" or "Picture of".', user: values.slide ? 'The slide says: ' + values.slide : 'Describe the picture.' };
    if (task === 'proofread') return { system: 'You proofread text in ' + lang + ': spelling, grammar and punctuation only, not style. List every mistake with the wrong words exactly as written, the right words, and a short reason in ' + lang + '. Give an empty list when there is none.', user: values.text };
    if (task === 'summary') return { system: base + ' Summarize the presentation whose slides the user gives in ' + (values.how === 'points' ? '3 to 6 short key points, one per line, each starting with "- "' : 'one or two short paragraphs for a handout') + '.', user: values.text };
    return { system: base, user: values.text || '' };
  }
  /** The JSON schema the Prompt API's proofreading answer must follow. */
  const AI_PROOF_SCHEMA = { type: 'object', properties: { changes: { type: 'array', items: { type: 'object', properties: { wrong: { type: 'string' }, right: { type: 'string' }, why: { type: 'string' } }, required: ['wrong', 'right'] } } }, required: ['changes'] };
  /** The Proofreader's answer as corrections of `text`: [{ start, end, from, to, type, explanation }] in order, only those that fit the text. */
  function aiProofItems(text, result) {
    const list = result && Array.isArray(result.corrections) ? result.corrections : [];
    return list.map(item => {
      const start = Number(item.startIndex), end = Number(item.endIndex);
      if (!(start >= 0 && end >= start && end <= text.length) || typeof item.correction !== 'string') return null;
      const type = Array.isArray(item.types) ? item.types[0] : item.type;
      return { start, end, from: text.slice(start, end), to: item.correction, type: type || '', explanation: String(item.explanation || '') };
    }).filter(item => item && item.from !== item.to).sort((a, b) => a.start - b.start).filter((item, at, all) => !at || item.start >= all[at - 1].end);
  }
  /** The Prompt API's list of changes ({ wrong, right, why }) as corrections of `text`: each found where it is written (after the one before). */
  function aiChangesToCorrections(text, changes) {
    const out = [];
    let from = 0;
    (Array.isArray(changes) ? changes : []).forEach(change => {
      const wrong = String((change && change.wrong) || ''), right = String((change && change.right) || '');
      if (!wrong || wrong === right) return;
      let at = text.indexOf(wrong, from);
      if (at < 0) at = text.indexOf(wrong);
      if (at < 0 || out.some(item => at < item.end && at + wrong.length > item.start)) return;
      out.push({ start: at, end: at + wrong.length, from: wrong, to: right, type: '', explanation: String(change.why || '') });
      from = at + wrong.length;
    });
    return out.sort((a, b) => a.start - b.start);
  }
  /** `text` with the corrections made (from the end, so the places stay right). */
  function aiApplyCorrections(text, items) {
    return items.slice().sort((a, b) => b.start - a.start).reduce((out, item) => out.slice(0, item.start) + item.to + out.slice(item.end), text);
  }
  /** Corrections of texts joined by one newline, back to each text: [[corrections of text 0], …] with places inside that text (one across two texts is left out). */
  function aiSplitCorrections(lengths, items) {
    const starts = [];
    lengths.reduce((at, length) => { starts.push(at); return at + length + 1; }, 0);
    const out = lengths.map(() => []);
    items.forEach(item => {
      const unit = starts.findIndex((start, at) => item.start >= start && item.end <= start + lengths[at]);
      if (unit >= 0) out[unit].push(Object.assign({}, item, { start: item.start - starts[unit], end: item.end - starts[unit] }));
    });
    return out;
  }
  /** Which of text nodes of `lengths` holds `offset`: { node, at }. A start goes into the node that begins there (a word in bold stays bold), an end into the node it closes; past the end: the end of the last node. */
  function aiNodePoint(lengths, offset, isStart) {
    let at = 0;
    for (let node = 0; node < lengths.length; node++) {
      if (isStart ? offset < at + lengths[node] : offset <= at + lengths[node]) return { node, at: offset - at };
      at += lengths[node];
    }
    return lengths.length ? { node: lengths.length - 1, at: lengths[lengths.length - 1] } : null;
  }
  /** A Range from `start` to `end` characters into `host`'s text, over its text nodes (formatting inside stays). */
  function aiRangeAt(host, start, end) {
    const range = host.ownerDocument.createRange();
    const walker = host.ownerDocument.createTreeWalker(host, 4), nodes = [];   // (4: text nodes)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) nodes.push(node);
    const lengths = nodes.map(node => node.data.length);
    const from = aiNodePoint(lengths, start, true), to = end > start ? aiNodePoint(lengths, end, false) : from;
    if (!from) { range.selectNodeContents(host); return range; }
    range.setStart(nodes[from.node], from.at);
    range.setEnd(nodes[to.node], to.at);
    return range;
  }
  /** Makes the corrections `items` ({ start, end, to }, places in `host`'s text) from the end backwards, so the places stay right; formatting around them stays. */
  function aiFixRanges(host, items) {
    items.slice().sort((a, b) => b.start - a.start).forEach(item => {
      const range = aiRangeAt(host, item.start, item.end);
      range.deleteContents();
      if (item.to) range.insertNode(host.ownerDocument.createTextNode(item.to));
    });
    host.normalize();
  }
  /** How many characters of `host`'s text come before (`node`, `offset`). */
  function aiOffsetIn(host, node, offset) {
    const range = host.ownerDocument.createRange();
    range.selectNodeContents(host);
    range.setEnd(node, offset);
    return range.toString().length;
  }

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
      if (!this.waiting && onDeviceAI.any()) {
        const first = !onDeviceAI.checkedAt;
        onDeviceAI.refresh();
        if (onDeviceAI.checking) {   // (the first answers in: the panel is drawn again with what works)
          this.waiting = true;
          onDeviceAI.checking.then(() => { this.waiting = false; if (first && editor.isOpen()) editor.renderPanel(); });
        }
      }
      return deckApi ? !onDeviceAI.usable(deckApi, onDeviceAI.language(), onDeviceAI.wantFor(deckApi)) : !this.apiFor(id);
    },
    /** 'first' (the mark "Internet for the first download") while the model a command uses must still be downloaded, else ''. */
    downloadMark(id) {
      const api = this.DECK_TOOLS[id] || this.apiFor(id), image = api === 'prompt' && this.TOOLS[id] && this.TOOLS[id].image;
      const state = api ? onDeviceAI.known(api, onDeviceAI.language(), image ? { image: true } : onDeviceAI.wantFor(api)) : '';
      return state === 'downloadable' || state === 'downloading' ? 'first' : '';
    },
    /** True when a tool needing `needs` (or any) may show. */
    anyFor(needs) { return Object.keys(this.TOOLS).some(id => (!needs || this.TOOLS[id].needs === needs) && !this.leftOut(id)); },
    /** The language of the texts as a name for the model ("Dutch"). */
    languageName() { const code = onDeviceAI.language(); return { en: 'English', nl: 'Dutch', fr: 'French', de: 'German', es: 'Spanish', it: 'Italian', pt: 'Portuguese', ja: 'Japanese' }[code] || LANGUAGE_NAMES[code] || code; },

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
      const lines = this.textsOf(scene).map(element => element.textContent.replace(/\s+/g, ' ').trim());
      const title = (scene.getAttribute('data-title') || '').trim();
      return (title && !lines.includes(title) ? [title] : []).concat(lines).join('\n');
    },
    /** The deck's words: every slide (not the backup or skipped ones), a blank line between slides. */
    deckText() {
      return editor.modelScenes().filter(scene => !scene.hasAttribute('data-backup') && !scene.hasAttribute('data-skip')).map(scene => this.slideText(scene)).filter(Boolean).join('\n\n');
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
        const target = this.textTarget();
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
      const original = target ? target.text : '';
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
        task.make = hooks => this.proofread(original, api, hooks).then(items => { found = items; return { text: aiApplyCorrections(original, items), detailsHtml: this.correctionsHtml(items) }; });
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
    /** Corrections of `text`: [{ start, end, from, to, explanation }] (Proofreader, else the Prompt API with a JSON answer). */
    async proofread(text, api, hooks = {}) {
      if (api === 'proofreader') {
        const result = await onDeviceAI.run({ api, method: 'proofread', input: text, onProgress: hooks.onProgress, signal: hooks.signal });
        return aiProofItems(text, result);
      }
      const prompt = aiPromptFor('proofread', { language: this.languageName(), text });
      const answer = await onDeviceAI.prompt(prompt.system, prompt.user, { schema: AI_PROOF_SCHEMA, onProgress: hooks.onProgress, signal: hooks.signal });
      let parsed = null;
      try { parsed = JSON.parse(String(answer).replace(/^```(?:json)?|```$/g, '')); } catch (error) { parsed = null; }
      return aiChangesToCorrections(text, parsed && parsed.changes);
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
      if (!found) return;
      editor.nextLabel = ui('ai.history', { tool: label });
      try { editorCanvas.change(() => aiFixRanges(found.host, items.map(item => Object.assign({}, item, { start: item.start + found.start, end: item.end + found.start })))); } finally { editor.nextLabel = null; }
    },
    /** Puts `text` in place of the words worked on (one undo step); its formatting outside those words stays. */
    replaceText(target, text, label) {
      if (!target) return;
      const found = this.findTarget(target);
      if (!found) return;
      const { host, start, end } = found;
      const words = host.matches('li, h1, h2, h3, h4, h5, h6, td, th, .label') ? text.replace(/\s*\n\s*/g, ' ') : text;
      editor.nextLabel = ui('ai.history', { tool: label });
      try {
        editorCanvas.change(() => {
          const range = aiRangeAt(host, start, end);
          range.deleteContents();
          const lines = words.split(/\n+/);
          const part = host.ownerDocument.createDocumentFragment();
          lines.forEach((line, at) => { if (at) part.appendChild(host.ownerDocument.createElement('br')); part.appendChild(host.ownerDocument.createTextNode(line)); });
          range.insertNode(part);
          host.normalize();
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
          const picture = await (await fetch(image.currentSrc || image.src)).blob();
          const text = await onDeviceAI.prompt(prompt.system, [{ role: 'user', content: [{ type: 'text', value: prompt.user }, { type: 'image', value: picture }] }], Object.assign({ image: true }, hooks));
          return aiCleanResult(text, 'line').slice(0, 250);
        },
        accept: text => {
          const target = image.isConnected ? image : editorCanvas.elementAtPath(path);
          if (!target) { showToast(ui('ai.textGone')); return; }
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
    /** The slide's title (data-title) and its first heading get `text` (one undo step). */
    setTitle(scene, text, label) {
      if (!scene.isConnected) { showToast(ui('ai.textGone')); return; }
      editor.nextLabel = ui('ai.history', { tool: label });
      try {
        editor.edit(() => {
          scene.setAttribute('data-title', text);
          const heading = Array.from(scene.querySelectorAll('h1, h2')).find(element => !element.closest(AI_TEXT_SKIP));
          if (heading && !heading.querySelector('*')) heading.textContent = text;
          else if (heading) { const range = aiRangeAt(heading, 0, heading.textContent.length); range.deleteContents(); range.insertNode(scene.ownerDocument.createTextNode(text)); }
          if (heading && heading.hasAttribute('aria-label')) heading.setAttribute('aria-label', text);
        }, { node: scene });
      } finally { editor.nextLabel = null; }
    },
    /** The draft goes into the slide's speaker notes, after what they hold (one undo step). */
    addNotes(scene, text, label) {
      if (!scene.isConnected) { showToast(ui('ai.textGone')); return; }
      editor.nextLabel = ui('ai.history', { tool: label });
      try {
        editor.edit(() => {
          const doc = scene.ownerDocument;
          let notes = scene.querySelector(':scope > aside.speaker-notes');
          if (!notes) { notes = doc.createElement('aside'); notes.className = 'speaker-notes'; scene.appendChild(notes); }
          if (!notes.textContent.trim()) notes.textContent = '';
          text.split(/\n{2,}|\n/).map(line => line.trim()).filter(Boolean).forEach(line => { const paragraph = doc.createElement('p'); paragraph.textContent = line; notes.appendChild(paragraph); });
        }, { node: scene });
      } finally { editor.nextLabel = null; }
      showToast(ui('ai.notesAdded'));
    },
    /** A summary of the whole deck: key points for a summary slide, or a handout text. Long decks are summarized piece by piece. */
    openDeck(id, api) {
      const deck = this.deckText(), language = this.languageName(), points = id === 'ai-summary-slide', name = ui(this.TOOLS[id].label).replace(/…$/, '');
      if (!deck.trim()) { showToast(ui('ai.slideEmpty')); return; }
      const summarize = (text, hooks, last) => {
        if (api === 'summarizer') return onDeviceAI.run({ api, method: 'summarize', input: text, want: { type: points || !last ? 'key-points' : 'tldr', length: points ? 'short' : 'long', format: 'plain-text', context: 'A presentation, slide by slide.' }, onText: last ? hooks.onText : null, onProgress: hooks.onProgress, signal: hooks.signal });
        const prompt = aiPromptFor('summary', { language, how: points || !last ? 'points' : 'text', text });
        return onDeviceAI.prompt(prompt.system, prompt.user, Object.assign({}, hooks, { onText: last ? hooks.onText : null }));
      };
      aiPreview.open({
        title: name, multiLine: true, intro: ui(points ? 'ai.summarySlideIntro' : 'ai.handoutIntro'),
        acceptLabel: ui(points ? 'ai.acceptSlide' : 'ai.acceptHandout'),
        make: async hooks => {
          const pieces = aiChunks(deck, 3500);
          let text = pieces[0];
          if (pieces.length > 1) {
            const parts = [];
            for (const piece of pieces) parts.push(await summarize(piece, hooks, false));
            text = parts.join('\n');
          }
          const result = await summarize(text, hooks, true);
          return points ? aiBulletsOf(result).slice(0, 6).map(point => '- ' + point).join('\n') : aiCleanResult(result, 'notes');
        },
        accept: text => {
          if (points) {
            const slides = outlineSlides.parse('## ' + ui('ai.summaryTitle') + '\n' + aiBulletsOf(text).map(point => '- ' + point).join('\n')).slides;
            if (slides.length) outlineSlides.insert(slides);
            return;
          }
          const fileName = currentFileName().replace(/\.html?$/i, '') + '-summary.txt';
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
      if (action === 'ai-proof-fix-all') { this.fixProof(this.proof ? this.proof.items.map((item, at) => at) : []); return true; }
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
        (item.explanation ? '<br><span class="editor-note">' + escapeHtml(item.explanation) + '</span>' : '') + '</p><div class="editor-buttons"><button data-action="ai-proof-go" data-index="' + index + '">' + escapeHtml(ui('editor.checkGo')) + '</button><button data-action="ai-proof-fix" data-index="' + index + '">' + escapeHtml(ui('ai.checkFix')) + '</button></div></div>').join('');
      if (!proof.running) html += '<div class="editor-buttons">' + (items.length > 1 ? '<button data-action="ai-proof-fix-all">' + escapeHtml(countText(items.length, 'ai.checkFixAllOne', 'ai.checkFixAll')) + '</button>' : '') + '<button data-action="ai-proof-deck">' + escapeHtml(ui('ai.checkRunAgain')) + '</button></div>';
      return html + '</div>';
    },
    /** Proofreads every slide, one slide a request (its texts joined by newlines), drawing the findings as they come. */
    async proofDeck() {
      const api = this.apiFor('ai-proofread');
      if (!api) return;
      if (this.proof && this.proof.controller) this.proof.controller.abort();
      const scenes = editor.modelScenes();
      const proof = this.proof = { running: true, done: 0, total: scenes.length, items: [], controller: new AbortController() };
      editor.renderPanel();
      try {
        for (const scene of scenes) {
          if (proof.controller.signal.aborted || this.proof !== proof) break;
          const units = this.textsOf(scene), texts = units.map(element => element.textContent);
          if (texts.join('').trim()) {
            const found = await this.proofread(texts.join('\n'), api, { signal: proof.controller.signal, onProgress: share => { proof.progress = ui('ai.downloadingShare', { percent: Math.round(share * 100) }); editor.renderPanel(); } });
            proof.progress = '';
            aiSplitCorrections(texts.map(text => text.length), found).forEach((list, at) => list.forEach(item => proof.items.push(Object.assign({ scene, element: units[at], text: texts[at] }, item))));
          }
          proof.done++;
          if (this.proof === proof) editor.renderPanel();
        }
      } catch (error) {
        if (!proof.controller.signal.aborted) proof.error = aiFailedText(error);
      }
      proof.running = false;
      proof.controller = null;
      if (this.proof === proof) editor.renderPanel();
    },
    /** Makes the corrections `indexes` in the slides (one undo step); a text changed since is left alone. */
    fixProof(indexes) {
      const proof = this.proof;
      if (!proof || proof.running) return;
      const chosen = indexes.map(at => proof.items[at]).filter(item => item && item.element.isConnected && item.element.textContent === item.text);
      if (!chosen.length) { showToast(ui('ai.textGone')); return; }
      editor.nextLabel = ui('ai.history', { tool: ui('ai.checkHeading') });
      try {
        editor.edit(() => {
          const byText = new Map();
          chosen.forEach(item => { if (!byText.has(item.element)) byText.set(item.element, []); byText.get(item.element).push(item); });
          byText.forEach((list, element) => { aiFixRanges(element, list); editor.changedNodes.add(list[0].scene); });
        });
      } finally { editor.nextLabel = null; }
      proof.items = proof.items.filter(item => !chosen.includes(item) && item.element.isConnected && !chosen.some(done => done.element === item.element));   // (other findings in a changed text: their places moved, check again)
      editor.renderPanel();
      showToast(countText(chosen.length, 'ai.fixedOne', 'ai.fixed'));
    },
  };
