//@ Section 17: machine translation's pure helpers: formatting and names kept safe as placeholders (protectForTranslation, restoreTranslation), the per-deck glossary, the outdated check (translationHash, translationStates), first-letter case, French spacing in HTML, the je/u and tu/vous count.
//@ uses: frenchTypography, aiTextLanguage, AI_LANGUAGE_ENGLISH (from 17-editor-typography, 17-editor-ai-requests, 17-editor-ai)
//@ where: editor-only
  /* ---- Machine translation, the pure part (unit-tested in tests/translate-text.test.mjs) ----
     The browser's translator gets a whole text at once, its formatting as placeholders it keeps (tested with Chrome's own:
     <g1>…</g1> around a formatted part, <x2/> for a thing that must stay as it is), so a highlighted word is translated
     inside its sentence. Kept as they are: web and e-mail addresses, file names, keys (Ctrl+S, "press E"), codes (H2O, v2),
     inline code, and the glossary's "never translate" words; a glossary pair "slide = dia" puts its own word in. The
     translation's state per language is data-trans-state on the element ("nl:3k9x1a:mt fr:3k9x1a"): a hash of the original
     it was made from (an edited original shows the translation as changed) and :mt while a machine translation is not checked. */
  const TRANSLATE_KEEP_WHOLE = /^(code|kbd|samp|var|math|svg|script|style)$/i;
  const TRANSLATE_VOID = /^(br|wbr|img|hr|input)$/i;
  const TRANSLATE_PLACEHOLDER = /<\s*(\/)?\s*([gx])\s*(\d+)\s*(\/)?\s*>/gi;
  /** The patterns of words that are never translated, in the order they are looked for. */
  const TRANSLATE_KEPT_PATTERNS = [
    /(?:https?:\/\/|www\.)[^\s<>"]*[^\s<>".,;:!?)]/giu,   // (web addresses)
    /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/gu,   // (e-mail addresses)
    /(?<![\p{L}\p{N}@])[\w-]+(?:\.[\w-]+)*\.(?:com|org|net|io|be|nl|fr|eu|dev|app|edu|gov|co|uk|de|lu|ch|ca)(?:\/[^\s<>"]*[^\s<>".,;:!?)])?(?![\p{L}\p{N}])/gu,   // (a domain without http)
    /(?<![\p{L}\p{N}])[\w-]+\.(?:html?|pptx?|docx?|xlsx?|pdf|csv|png|jpe?g|gif|svg|webp|mp4|webm|mp3|wav|js|mjs|css|json|md|txt|xlf|xliff|zip|py|vtt|srt)(?![\p{L}\p{N}])/giu,   // (file names)
    /(?<![\p{L}\p{N}])(?:Ctrl|Cmd|Alt|Shift|Option|Meta|⌘|⌥|⇧)(?:\s*\+\s*(?:[A-Za-z0-9]|F\d{1,2}|Enter|Esc|Tab|Space|Delete|Backspace|Home|End|PageUp|PageDown|Ctrl|Cmd|Alt|Shift|Option|[←→↑↓]))+(?![\p{L}\p{N}])/gu,   // (keys pressed together)
    /(?<![\p{L}\p{N}\-.'’+])[B-HJ-TV-XZ](?![\p{L}\p{N}\-'’+]|\.[\p{L}\p{N}])/gu,   // (a key: "press E"; A, I and U are words)
    /(?<![\p{L}\p{N}])[A-Za-z]+\d+[\w.]*(?<!\.)(?![\p{L}\p{N}])/gu,   // (codes: H2O, MP4, v2.1)
  ];

  /** Text of HTML without its entities (&amp; &lt; &#39; &nbsp; …), as a person reads it. */
  function translateDecode(text) {
    const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
    return String(text).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, name) => name[0] === '#' ? (code => (code > 0 && code <= 0x10FFFF ? String.fromCodePoint(code) : ''))(name[1] === 'x' || name[1] === 'X' ? parseInt(name.slice(2), 16) : Number(name.slice(1))) : (named[name.toLowerCase()] !== undefined ? named[name.toLowerCase()] : all));
  }
  /** Text made safe as HTML text again (& < > only: quotes and apostrophes stay as letters). */
  function translateEncode(text) { return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  /** A word for a regular expression, every sign taken literally. */
  function translateEscapeRegExp(text) { return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  /** `word` written in the case of `like` (all capitals, a first capital, or as it is). */
  function translateCaseLike(word, like) {
    if (like.length > 1 && like === like.toUpperCase() && like !== like.toLowerCase()) return word.toUpperCase();
    return like[0] && like[0] !== like[0].toLowerCase() ? word.charAt(0).toUpperCase() + word.slice(1) : word;
  }

  /** Some HTML ready for the translator: { text, slots } with tags as <gN>…</gN>, kept words as <xN/>; rules: { keep: [words], terms: [[from, to]], dropTags }.
      dropTags: inline formatting left out (the words alone), for a second try when the translator lost a placeholder. */
  function protectForTranslation(html, rules) {
    const options = rules || {}, slots = [], parts = [], stack = [];
    const slot = (kind, text, close) => { slots.push({ kind, html: text, close: close || '' }); return slots.length; };
    const source = String(html);
    const tagPattern = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w-]*)\b[^>]*?(\/?)>/g;
    let at = 0, found;
    while ((found = tagPattern.exec(source))) {
      if (found.index > at) parts.push({ text: source.slice(at, found.index) });
      at = tagPattern.lastIndex;
      const [whole, closing, name, selfClosing] = found;
      if (!name) { parts.push({ tag: '<x' + slot('x', whole) + '/>' }); continue; }   // (a comment)
      if (!closing && TRANSLATE_KEEP_WHOLE.test(name)) {   // (code, keys, formulas: kept whole, never translated)
        const inner = new RegExp('<(/?)' + name + '\\b[^>]*?(/?)>', 'gi');
        inner.lastIndex = at;
        let depth = selfClosing ? 0 : 1, end = selfClosing ? at : source.length, next;
        while (depth && (next = inner.exec(source))) {
          if (!next[2]) depth += next[1] ? -1 : 1;
          if (!depth) end = inner.lastIndex;
        }
        parts.push({ tag: '<x' + slot('x', source.slice(found.index, end)) + '/>' });
        at = tagPattern.lastIndex = end;
        continue;
      }
      if (options.dropTags) { if (TRANSLATE_VOID.test(name)) parts.push({ text: ' ' }); continue; }
      if (selfClosing || TRANSLATE_VOID.test(name)) { parts.push({ tag: '<x' + slot('x', whole) + '/>' }); continue; }
      if (!closing) {
        const id = slot('g', whole), part = { tag: '<g' + id + '>' };
        stack.push({ name: name.toLowerCase(), id, part });
        parts.push(part);
        continue;
      }
      const open = stack.length && stack[stack.length - 1].name === name.toLowerCase() ? stack.pop() : null;
      if (open) { slots[open.id - 1].close = whole; parts.push({ tag: '</g' + open.id + '>' }); }
      else parts.push({ tag: '<x' + slot('x', whole) + '/>' });   // (a closing tag without its opening one: kept where it is)
    }
    if (at < source.length) parts.push({ text: source.slice(at) });
    stack.forEach(({ id, part }) => { slots[id - 1].kind = 'x'; part.tag = '<x' + id + '/>'; });   // (an opening tag without a matching close is a kept mark)
    // the words that stay: each found piece becomes a mark n (no later pattern can see into it), then <xN/>
    const keepWords = (options.keep || []).filter(word => String(word).trim()).sort((a, b) => b.length - a.length)
      .map(word => new RegExp('(?<![\\p{L}\\p{N}])' + translateEscapeRegExp(String(word).trim()) + '(?![\\p{L}\\p{N}])', 'gu'));
    const terms = (options.terms || []).filter(pair => pair && String(pair[0]).trim() && String(pair[1]).trim()).sort((a, b) => b[0].length - a[0].length);
    const patterns = TRANSLATE_KEPT_PATTERNS.slice(0, 5).concat(keepWords, terms.map(pair => new RegExp('(?<![\\p{L}\\p{N}])' + translateEscapeRegExp(String(pair[0]).trim()) + '(?![\\p{L}\\p{N}])', 'giu')), TRANSLATE_KEPT_PATTERNS.slice(5));
    const termOf = patterns.map((pattern, index) => { const term = index - 5 - keepWords.length; return term >= 0 && term < terms.length ? terms[term] : null; });
    const text = parts.map(part => {
      if (part.tag) return part.tag;
      let words = translateDecode(part.text);
      patterns.forEach((pattern, index) => {
        words = words.split(/(\d+)/).map(piece => /^\d+$/.test(piece) ? piece : piece.replace(pattern, match => {
          const term = termOf[index];
          return '' + slot('x', translateEncode(term ? translateCaseLike(String(term[1]).trim(), match) : match)) + '';
        })).join('');
      });
      return words.replace(/(\d+)/g, '<x$1/>');
    }).join('');
    return { text: text.replace(/[ \t\r\n]+/g, ' ').trim(), slots };
  }

  /** The translator's answer with the placeholders turned back into the original tags and kept words: { html, ok }
      (ok false when a placeholder is lost, doubled or out of order: the caller tries again without the formatting). */
  function restoreTranslation(text, slots) {
    const used = new Set(), stack = [], opened = [];
    let html = '', at = 0, ok = true, found;
    const pattern = new RegExp(TRANSLATE_PLACEHOLDER.source, 'gi');
    const source = String(text);
    while ((found = pattern.exec(source))) {
      html += translateEncode(source.slice(at, found.index));
      at = pattern.lastIndex;
      const closing = !!found[1], kind = found[2].toLowerCase(), id = Number(found[3]), entry = slots[id - 1];
      if (!entry || entry.kind !== kind) { ok = false; continue; }
      if (kind === 'x') { if (used.has(id)) { ok = false; continue; } used.add(id); html += entry.html; continue; }
      if (!closing) { if (used.has(id)) { ok = false; continue; } used.add(id); stack.push(id); opened.push(html.length); html += entry.html; continue; }
      if (stack[stack.length - 1] !== id) { ok = false; continue; }
      stack.pop();
      const openAt = opened.pop(), inner = html.slice(openAt + entry.html.length);
      if (!inner.trim()) ok = false;   // (its words went elsewhere: "<b> </b>")
      html = html.slice(0, openAt) + (/^\s/.test(inner) ? ' ' : '') + entry.html + inner.trim() + entry.close + (/\s$/.test(inner) ? ' ' : '');   // (the translator's spaces inside a part go outside it)
    }
    html += translateEncode(source.slice(at));
    if (stack.length || used.size !== slots.length) ok = false;
    return { html: html.replace(/[ \t\r\n]+/g, ' ').replace(/(<\/[a-z][\w-]*>) (?=[.,;!?)])/gi, '$1').trim(), ok };
  }

  /* ---- The Translations window's field with chips: a translation with formatting shows its tags as chips that cannot be typed into ---- */
  /** HTML cut at its tags and comments: [{ raw, tag }] (tag true for a tag); joined again it is the same HTML, byte for byte. */
  function splitFormatting(html) {
    const source = String(html), parts = [], pattern = /<!--[\s\S]*?-->|<\/?[a-zA-Z][\w-]*\b[^>]*>/g;
    let at = 0, found;
    while ((found = pattern.exec(source))) {
      if (found.index > at) parts.push({ raw: source.slice(at, found.index), tag: false });
      parts.push({ raw: found[0], tag: true });
      at = pattern.lastIndex;
    }
    if (at < source.length) parts.push({ raw: source.slice(at), tag: false });
    return parts;
  }
  /** The short name on a chip: "b" and "/b" for <b> and </b>, a span's first class ("highlight"), "↵" for a line break, "…" for a comment. */
  function formattingChipLabel(raw) {
    const found = /^<(\/?)([a-zA-Z][\w-]*)/.exec(String(raw)), kind = /\bclass\s*=\s*["']?\s*([\w-]+)/i.exec(String(raw));
    if (!found) return '…';
    if (/^br$/i.test(found[2])) return '↵';
    return /^span$/i.test(found[2]) && kind ? kind[1] : found[1] + found[2].toLowerCase();
  }
  /** Round 308: the interface text that names a chip's formatting for a translator ("highlight", "key-cap", "/b": Highlight, Key, Bold); a mark it does not know is "formatting". */
  function formattingChipName(label) {
    const name = String(label || '').replace(/^\//, '').toLowerCase();
    const keys = { b: 'editor.transMarkBold', strong: 'editor.transMarkBold', i: 'editor.transMarkItalic', em: 'editor.transMarkItalic', a: 'editor.transMarkLink', kbd: 'editor.transMarkKey', 'key-cap': 'editor.transMarkKey', keycap: 'editor.transMarkKey', highlight: 'editor.transMarkHighlight', accent: 'editor.transMarkHighlight', mark: 'editor.transMarkHighlight', 'dot-sep': 'editor.transMarkSeparator', '↵': 'editor.transMarkLineBreak', '…': 'editor.transMarkComment' };
    return keys[name] || 'editor.transMarkOther';
  }
  /** The chips' names of `parts` (splitFormatting's; '' for words): a closing tag is named after its opening one ("highlight" … "/highlight"). */
  function formattingChipLabels(parts) {
    const open = [];
    return parts.map(part => {
      if (!part.tag) return '';
      const label = formattingChipLabel(part.raw);
      if (/^<\//.test(part.raw)) { const opener = open.pop(); return '/' + (opener || label.slice(1)); }
      if (!/^<!--|\/>$/.test(part.raw) && !TRANSLATE_VOID.test(label === '↵' ? 'br' : label)) open.push(label);
      return label;
    });
  }
  /** The HTML of a chip field from what it holds now: `tokens` ([{ text } or { part }] in order, a chip naming its part of `parts`, splitFormatting's).
      A chip gives its tag as it was; a text that still reads as the text part after the chip before it (`decode`: that part's HTML as text) keeps
      that part's own HTML, so a field nobody changed gives the same HTML back; other text is written as HTML (&, < and > encoded). */
  function joinFormatting(parts, tokens, decode) {
    let html = '', after = -1;
    tokens.forEach(token => {
      if (token.part !== undefined) { html += parts[token.part] ? parts[token.part].raw : ''; after = token.part; return; }
      const own = parts[after + 1];
      html += own && !own.tag && decode(own.raw) === token.text ? own.raw : translateEncode(token.text);
    });
    return html;
  }

  /** The formatting of a translation made with placeholders (`taggedText`, the translator's answer) put on the translation of the same
      words without them (`plainHtml`): the translator words a sentence best without marks, above all from Dutch ("geen <g1>gewone</g1>
      presentatie" came back as "pas <g1>ordinaire</g1> Présentation"). Each formatted part must be found exactly once, as whole words; else null. */
  function formattingOnPlain(plainHtml, taggedText, slots) {
    const pattern = /<\s*g\s*(\d+)\s*>([\s\S]*?)<\s*\/\s*g\s*\1\s*>/gi, parts = [];
    let found, html = String(plainHtml);
    while ((found = pattern.exec(String(taggedText)))) {
      const inner = found[2].replace(/\s+/g, ' ').trim(), entry = slots[Number(found[1]) - 1];
      if (!entry || entry.kind !== 'g' || !inner || /<\s*\/?\s*[gx]\s*\d/i.test(inner)) return null;   // (empty, or a part inside a part: the placeholders' answer is used)
      parts.push([translateEncode(inner), entry]);
    }
    if (!parts.length || parts.length !== slots.filter(slot => slot.kind === 'g').length) return null;
    for (const [inner, entry] of parts) {
      const words = new RegExp('(?<![\\p{L}\\p{N}])' + translateEscapeRegExp(inner) + '(?![\\p{L}\\p{N}])', 'giu');
      let depth = 0, hits = 0;
      html = html.split(/(<!--[\s\S]*?-->|<[^>]*>)/).map((piece, at) => {   // (only in the words: never in a tag, a comment, code or a key)
        if (!(at % 2)) return depth ? piece : piece.replace(words, match => { hits++; return entry.html + match + entry.close; });
        const tag = /^<(\/?)([a-zA-Z][\w-]*)/.exec(piece);
        if (tag && TRANSLATE_KEEP_WHOLE.test(tag[2]) && !/\/>$/.test(piece)) depth = Math.max(0, depth + (tag[1] ? -1 : 1));
        return piece;
      }).join('');
      if (hits !== 1) return null;
    }
    return html;
  }
  /** Short texts of one slide as one numbered line for the translator ("1. See it 2. Present it"): each gives the others context. */
  function numberedJoin(items) { return items.map((item, at) => (at + 1) + '. ' + item).join(' '); }
  /** The translator's answer to numberedJoin cut back into its items (null when the numbers did not come back 1, 2, 3 … in order); a full stop the original has not is dropped. */
  function numberedSplit(text, originals) {
    const parts = String(text).trim().split(/(?:^|\s)(\d+)\.\s+/), items = [];
    if (parts[0].trim() || parts.length !== originals.length * 2 + 1) return null;
    for (let at = 0; at < originals.length; at++) {
      let item = parts[2 + at * 2].trim();
      if (Number(parts[1 + at * 2]) !== at + 1) return null;
      if (!/[.!?…]$/.test(String(originals[at]).trim())) item = item.replace(/[.;,]$/, '').trim();
      if (!item) return null;
      items.push(item);
    }
    return items;
  }
  /** True for a text worth sending with its slide's other short texts: a few words, no kept parts, no numbering of its own. */
  function shortForBatch(protectedText) { const text = protectedText.text; return !protectedText.slots.length && text.length <= 60 && text.split(/\s+/).length <= 6 && !/\d+\.\s/.test(text) && (text.match(/\p{L}/gu) || []).length >= 2; }

  /** Where the first letter of the words of some HTML is (tags and kept placeholders skipped): its index, or -1. */
  function translateFirstLetter(html) {
    const source = String(html);
    let inTag = false;
    for (let at = 0; at < source.length; at++) {
      const char = source[at];
      if (char === '<') inTag = true;
      else if (char === '>') inTag = false;
      else if (char === '&') { const end = source.indexOf(';', at); if (end > at && end - at < 10) at = end; }
      else if (!inTag && /\p{L}/u.test(char)) return at;
      else if (!inTag && /\p{N}/u.test(char)) return -1;   // (a number first: nothing to match)
    }
    return -1;
  }
  /** The translation with its first letter in the case of the original's ("Slides" stays "Dia's", "layouts that move" stays "lay-outs die bewegen"); a name in capitals is left alone. */
  function translateMatchCase(original, translated) {
    const from = translateFirstLetter(original), to = translateFirstLetter(translated);
    if (from < 0 || to < 0) return translated;
    const first = String(original)[from], letter = translated[to];
    const upper = first !== first.toLowerCase(), isUpper = letter !== letter.toLowerCase();
    if (upper && !isUpper) return translated.slice(0, to) + letter.toUpperCase() + translated.slice(to + 1);
    const word = (translated.slice(to).match(/^[\p{L}\p{N}'’-]+/u) || [''])[0];
    if (!upper && isUpper && !/\p{Lu}/u.test(word.slice(1))) return translated.slice(0, to) + letter.toLowerCase() + translated.slice(to + 1);
    return translated;
  }
  /** French spacing and apostrophes (frenchTypography) in the words of some HTML, never in its tags and never inside code, keys, formulas or drawings. */
  function frenchTypographyHtml(html) {
    const SKIP = /^(code|kbd|samp|var|pre|math|svg|script|style)$/i;
    let depth = 0;
    return String(html).split(/(<[^>]*>)/).map(piece => {
      if (piece.startsWith('<')) {
        const tag = /^<(\/?)([a-zA-Z][\w-]*)/.exec(piece);
        if (tag && SKIP.test(tag[2]) && !/\/>$/.test(piece)) depth = Math.max(0, depth + (tag[1] ? -1 : 1));
        return piece;
      }
      return depth ? piece : frenchTypography(piece);
    }).join('');
  }

  /** A short fingerprint of an original text: the same words, formatting, links and pictures give the same hash (spaces, &nbsp; and other attributes do not count).
      `withTargets` false: the older fingerprint without where links and pictures point (older saved files carry it). */
  function translationHash(html, withTargets = true) {
    const target = rest => !withTargets ? '' : (rest.match(/\s(?:href|src|data-asset)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi) || []).map(pair => ' ' + pair.trim().replace(/\s*=\s*['"]?/, '=').replace(/['"]$/, '')).join('');   // (where a link or picture points: a translation keeps its own copy)
    const text = String(html).replace(/<(\/?)([a-zA-Z][\w-]*)([^>]*)>/g, (all, slash, name, rest) => '<' + slash + name.toLowerCase() + target(rest) + '>').replace(/&nbsp;| | /g, ' ').replace(/\s+/g, ' ').replace(/> </g, '><').trim();
    let hash = 0x811c9dc5;
    for (let at = 0; at < text.length; at++) { hash ^= text.charCodeAt(at); hash = Math.imul(hash, 0x01000193); }
    return (hash >>> 0).toString(36);
  }
  /** data-trans-state read: { code: { hash, machine } }. */
  function translationStates(value) {
    const states = {};
    String(value || '').split(/\s+/).filter(Boolean).forEach(token => { const [code, hash, flag] = token.split(':'); if (code && hash) states[code] = { hash, machine: flag === 'mt' }; });
    return states;
  }
  /** The states of an element with one for each code of `translated` that has none (a file from before the marks, or a translation typed in the HTML): made by a person from the original whose hash is `hash`. */
  function translationStatesFilled(states, translated, hash) {
    const next = Object.assign({}, states);
    translated.forEach(code => { if (!next[code]) next[code] = { hash, machine: false }; });
    return next;
  }
  /** data-trans-state written from { code: { hash, machine } } ('' when there is none). */
  function translationStateText(states) { return Object.keys(states).sort().map(code => code + ':' + states[code].hash + (states[code].machine ? ':mt' : '')).join(' '); }
  /** True when `stored` is the older fingerprint (without link and picture targets) of `originalHtml` as it is now: the original did not change. */
  function translationHashIsOld(originalHtml, stored) { return stored !== translationHash(originalHtml) && stored === translationHash(originalHtml, false); }
  /** The state of one translation: 'missing', 'outdated' (the original changed since), 'machine' (not checked yet) or 'done'. `hash`: a cached translationHash. */
  function translationStatus(originalHtml, translation, state, hash = translationHash) {
    if (translation === null || translation === undefined || translation === '') return 'missing';
    if (state && state.hash !== hash(originalHtml) && !translationHashIsOld(originalHtml, state.hash)) return 'outdated';
    return state && state.machine ? 'machine' : 'done';
  }

  /** The glossary of a deck from its data-glossary JSON: { keep: [words], terms: { code: [[from, to]] }, register: { code: 'je' | 'u' | 'tu' | 'vous' } }. */
  function glossaryParse(json) {
    let value = null;
    try { value = JSON.parse(json || 'null'); } catch (error) { value = null; }
    const glossary = { keep: [], terms: {}, register: {} };
    if (!value || typeof value !== 'object') return glossary;
    if (Array.isArray(value.keep)) glossary.keep = value.keep.filter(word => typeof word === 'string' && word.trim()).map(word => word.trim());
    if (value.terms && typeof value.terms === 'object') Object.keys(value.terms).forEach(code => {
      const pairs = Array.isArray(value.terms[code]) ? value.terms[code].filter(pair => Array.isArray(pair) && typeof pair[0] === 'string' && typeof pair[1] === 'string' && pair[0].trim() && pair[1].trim()) : [];
      if (pairs.length) glossary.terms[code] = pairs.map(pair => [pair[0].trim(), pair[1].trim()]);
    });
    if (value.register && typeof value.register === 'object') Object.keys(value.register).forEach(code => { if (/^(je|u|tu|vous)$/.test(value.register[code])) glossary.register[code] = value.register[code]; });
    return glossary;
  }
  /** The glossary as data-glossary JSON ('' when it is empty). */
  function glossaryJson(glossary) {
    const terms = Object.keys(glossary.terms || {}).filter(code => glossary.terms[code].length), register = Object.keys(glossary.register || {}).filter(code => glossary.register[code]);
    if (!(glossary.keep || []).length && !terms.length && !register.length) return '';
    const out = {};
    if ((glossary.keep || []).length) out.keep = glossary.keep;
    if (terms.length) out.terms = Object.fromEntries(terms.map(code => [code, glossary.terms[code]]));
    if (register.length) out.register = Object.fromEntries(register.map(code => [code, glossary.register[code]]));
    return JSON.stringify(out);
  }
  /** The glossary's lines for one language, as a person edits them: a word alone (never translated), then "from = to" pairs. */
  function glossaryLines(glossary, code) { return (glossary.keep || []).concat(((glossary.terms || {})[code] || []).map(pair => pair[0] + ' = ' + pair[1])).join('\n'); }
  /** The glossary with the lines typed for `code` (a word alone: never translated, in every language; "from = to", "from → to" or "from => to": this language's pair; # a comment). */
  function glossaryFromLines(glossary, code, text) {
    const keep = [], pairs = [];
    String(text).split(/\r?\n/).map(line => line.trim()).filter(line => line && !line.startsWith('#')).forEach(line => {
      const pair = /^(.+?)\s*(?:=>|→|=)\s*(.+)$/.exec(line);
      if (pair) pairs.push([pair[1].trim(), pair[2].trim()]);
      else if (!keep.includes(line)) keep.push(line);
    });
    const terms = Object.assign({}, glossary.terms);
    if (pairs.length) terms[code] = pairs; else delete terms[code];
    return { keep, terms, register: Object.assign({}, glossary.register) };
  }
  /** The rules protectForTranslation takes for one language: { keep, terms }. */
  function glossaryRules(glossary, code) { return { keep: glossary.keep || [], terms: ((glossary.terms || {})[String(code).split('-')[0]] || (glossary.terms || {})[code] || []) }; }

  /** The words of a text that say "you", counted by register: { informal, formal } (Dutch je/jij/jouw against u/uw; French tu/toi/ton against vous/votre). */
  function registerCount(text, code) {
    const words = translateDecode(String(text).replace(/<[^>]*>/g, ' ')).toLowerCase().split(/[^\p{L}’']+/u).filter(Boolean);
    const base = String(code).split('-')[0], lists = { nl: [['je', 'jij', 'jou', 'jouw', 'jullie'], ['u', 'uw']], fr: [['tu', 'toi', 'ton', 'ta', 'tes', 'te'], ['vous', 'votre', 'vos']] }[base];
    if (!lists) return { informal: 0, formal: 0 };
    const elided = base === 'fr' ? (translateDecode(String(text)).toLowerCase().match(/(?<![\p{L}])t[’'](?=\p{L})/gu) || []).length : 0;   // (French t' before a vowel: "t'aider")
    return { informal: words.filter(word => lists[0].includes(word)).length + elided, formal: words.filter(word => lists[1].includes(word)).length };
  }
  /** True when a translation speaks to the audience in the other register than the one chosen ('je' or 'u', 'tu' or 'vous'). */
  function registerMismatch(text, code, register) {
    if (!register) return false;
    const count = registerCount(text, code);
    return /^(je|tu)$/.test(register) ? count.formal > 0 : count.informal > 0;
  }
  /** Round 245: the time a run of `count` texts takes at `msEach` milliseconds a text, for a person: [key, values] ("about 40 s", "about 3 min"; under 10 s: "a few seconds"). */
  function translateEtaOf(count, msEach) {
    const seconds = Math.max(0, count) * Math.max(0, msEach) / 1000;
    if (seconds < 10) return ['editor.transEtaFew', {}];
    if (seconds < 60) return ['editor.transEtaSeconds', { seconds: Math.round(seconds / 5) * 5 }];
    return ['editor.transEtaMinutes', { minutes: Math.round(seconds / 60) }];
  }
  /** The time one text of a run takes, in ms, for the texts still left: the guess until three are done; then measured from the first text done (the model's start is no text's time),
      round 246: per letter when the run counts them (`charsSince`: letters done after the first, `charsLeft`: letters still to do), and blended with the guess until about ten are done, so it does not swing. */
  function translatePaceOf(live, now, guess) {
    if (!live || live.done < 3 || !live.first) return guess;
    const left = live.total - live.done, perText = (now - live.first) / (live.done - 1);
    const measured = live.charsSince > 0 && left > 0 && live.charsLeft > 0 ? (now - live.first) / live.charsSince * live.charsLeft / left : perText;
    return guess + (measured - guess) * Math.min(1, (live.done - 1) / 10);
  }
  /** Round 247: the little words of the languages the translation check reads (a text in one of them has many; a word two languages share counts for both). */
  const TRANSLATION_WORDS = {
    en: 'the this that these and of to a an it for with my your our how is are was be can will not we you they what which on in at by from or as all more one has have there here when then into about',
    nl: 'de het een van en in is niet met voor op dat dit deze die zijn je jouw u uw wat hoe ook of naar bij maar om te er nog wordt worden als aan door hier geen ze we wij ons onze',
    fr: 'le la les un une et de des du est pas pour avec sur dans que qui ce cette ces vous votre vos nous il elle on au aux en plus ne se sont par son sa ses tout ici ou mais',
    de: 'der die das und in am an ist nicht ein eine einen einem mit für von zu auf den dem des im sie ich wir ihr du es sich auch oder wie was wenn dann aus bei nach um noch nur dieser diese dieses kein keine sind wird werden hier über mehr',
    es: 'el la los las un una y de del en que es por para con no su sus se lo al como más pero este esta son está tu sin sobre también cada muy aquí ya o hay',
    it: 'il lo la i gli le un una e di in del della che è per con non su sono come più ma questo questa anche nel nella al alla ogni si tu tuo qui senza da dei delle',
  };
  /** Round 247: how many little words of each language of TRANSLATION_WORDS a text holds: { en: 3, de: 7, ... }. */
  function translationLanguageScores(text) {
    const words = String(text || '').toLowerCase().match(/[\p{L}’']+/gu) || [], scores = {};
    Object.keys(TRANSLATION_WORDS).forEach(code => { const list = new Set(TRANSLATION_WORDS[code].split(' ')); scores[code] = words.filter(word => list.has(word)).length; });
    return scores;
  }
  /** Round 246, the translation check: why a machine translation `translation` of `source` (both plain words) may be off, as { key, values } of an interface text, or null.
      A code such as t0 that the original has not, the same words (3 or more, letter case kept: "E-mail" and "E-Mail" differ; round 247), still the original's language, or a length far from the original's.
      Round 247: "still the original's language" only when the target is a language the check knows and the original's little words clearly outnumber the target's (German was taken for English). */
  function translationLookOf(source, translation, sourceCode, targetCode) {
    const text = String(translation || '').replace(/\s+/g, ' ').trim(), original = String(source || '').replace(/\s+/g, ' ').trim();
    const from = String(sourceCode || '').split('-')[0], to = String(targetCode || '').split('-')[0];
    if (!text || !original || from === to) return null;
    const id = (text.match(/(?<![\p{L}\p{N}])[tb]\d{1,3}(?![\p{L}\p{N}])/u) || [])[0];
    if (id && !new RegExp('(?<![\\p{L}\\p{N}])' + id + '(?![\\p{L}\\p{N}])', 'u').test(original)) return { key: 'editor.transLook_ids', values: { id } };
    const words = value => (value.match(/[\p{L}]+/gu) || []);
    if (words(original).length >= 3 && text === original) return { key: 'editor.transLook_same', values: {} };   // (one or two words, "Live demo", "Q&A", often stay)
    if (TRANSLATION_WORDS[from] && TRANSLATION_WORDS[to] && words(text).length >= 4) {
      const scores = translationLanguageScores(text), mine = scores[from], theirs = scores[to];
      if (mine >= 2 && mine >= 2 * theirs + 1) return { key: 'editor.transLook_source', values: { language: AI_LANGUAGE_ENGLISH[from] || from } };
    }
    const ratio = text.length / original.length;
    if (original.length >= 12 && ratio < 0.4) return { key: 'editor.transLook_short', values: {} };
    if ((original.length >= 12 && ratio > 2.5) || (original.length < 12 && text.length > 40 && ratio > 4)) return { key: 'editor.transLook_long', values: {} };
    return null;
  }
