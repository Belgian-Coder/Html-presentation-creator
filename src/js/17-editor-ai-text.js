//@ Section 17: the text helpers of the on-device AI writing tools (aiWriting, 17-editor-ai-writing): their prompts, how a result is cleaned and read, proofreading corrections and where they fall in a text.
//@ uses: nothing
//@ where: editor-only
  /* ---- Writing tools with the on-device AI ----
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
  /** The model's JSON (also inside ``` marks), or null. */
  function aiParseJson(text) {
    const raw = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
    try { return JSON.parse(raw); } catch (error) { /* look for the outer braces */ }
    const start = raw.indexOf('{'), end = raw.lastIndexOf('}');
    if (start < 0 || end <= start) return null;
    try { return JSON.parse(raw.slice(start, end + 1)); } catch (error) { return null; }
  }
  /** Round 243: a local model's translation made clean: a leading language label ("Dutch:") and quotes around the whole answer go. */
  function aiCleanTranslation(answer, language) {
    let text = String(answer || '').trim();
    if (language) text = text.replace(new RegExp('^' + String(language).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*:\\s*', 'i'), '');
    const pair = /^(["“«])([\s\S]*)(["”»])$/.exec(text);
    if (pair && !/["“”«»]/.test(pair[2]) && ['""', '“”', '«»'].includes(pair[1] + pair[3])) text = pair[2].trim();
    return text;
  }
  /** How many words a text has (letters and digits; punctuation does not count). */
  function aiWordCount(text) { return (String(text || '').match(/[\p{L}\p{N}]+/gu) || []).length; }
