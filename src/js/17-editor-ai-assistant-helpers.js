//@ Section 17: the AI assistant panel's pure helpers: the language a request names, placeholders kept in a translation, the model line, change groups, paths from a slide to an element, the undo steps a change list follows, word-level rewrites that keep formatting.
//@ uses: aiWriting, escapeHtml, ui, slideWordsHtml, aiRangeAt, aiIsQuestion, aiModelInfoOf (from 17-editor-ai-writing, 03-helpers, 04-texts, 04b-languages, 17-editor-ai-text, 17-editor-ai-requests, 17-editor-ai-local)
//@ where: editor-only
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
    if (element.localName === 'title' && !scene.contains(element)) return 'deck-title';   // (the deck title is in the head, not in a slide)
    const path = [];
    for (let node = element; node && node !== scene; node = node.parentElement) path.unshift(Array.prototype.indexOf.call(node.parentElement.children, node));
    return path;
  }
  /** Gives each change that holds its element (`node`) its path from its slide (round 253: notes of another slide from their own), once every insert is done (a point added in the middle of a list moves the places of the others). */
  function aiSettlePaths(changes, scene) {
    const slideOf = node => { for (let at = node; at; at = at.parentElement) if (at === scene) return scene; return node.closest ? node.closest('section.scene') : null; };
    changes.forEach(change => { const own = change.node && slideOf(change.node); if (own) change.path = aiPathIn(own, change.node); });
  }   // (the element stays on the change: Undo finds it even when the others were undone first)
  /** The words of an element, a line break read as a space. */
  function aiSpacedText(element) {
    if (!element.querySelector || !element.querySelector('br')) return element.textContent;
    const copy = element.cloneNode(true);
    copy.querySelectorAll('br').forEach(lineBreak => lineBreak.replaceWith(' '));
    return copy.textContent;
  }
  /** The element a change made: its own element while it is still in the slide, else the one at its path. */
  function aiElementOf(change, scene) { return change.node && change.node.isConnected && scene.contains(change.node) ? change.node : aiAtPath(scene, change.path); }
  /** The element at a path from a slide (null when it is not there). */
  function aiAtPath(scene, path) {
    if (path === 'deck-title') return scene.ownerDocument.querySelector('title');
    let node = scene;
    for (const index of path || []) node = node && node.children[index];
    return node || null;
  }

  /** An interface text as HTML where only the {names} listed in `words` are slide words (they say their own language); the rest is English. */
  function aiFillHtml(key, values, words) {
    return escapeHtml(singular(ui(key), values || {})).replace(/\{(\w+)\}/g, (whole, name) => !values || !Object.prototype.hasOwnProperty.call(values, name) ? whole : (words || []).includes(name) ? slideWordsHtml(String(values[name])) : escapeHtml(String(values[name])));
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
    if (element.matches('h1, h2, h3, h4, h5, h6') && element.querySelector('svg, img, br, [aria-hidden="true"], [data-no-edit]')) {
      aiWriting.writeHeading(element, text);
      return;
    }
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

