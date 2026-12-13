//@ Section 17: the AI assistant's proposal rows, their pure parts (round 241): a word diff of the old and new words (del and ins, with words a screen reader says), the name of the text a change goes to (Title, Point 2, Card 3 text), the texts a request names, and the reason a row still fails the check.
//@ uses: ui, escapeHtml (from 04-texts, 03-helpers)
//@ where: editor-only
  /* ---- The proposal as rows (unit-tested in tests/ai-rows-241.test.mjs) ---- */
  /** The words of `before` and `after` compared word by word: { inline (false: too little stays, shown as old line and new line), parts: [{ kind: 'same' | 'del' | 'ins', text, space (a space follows) }] }. */
  function aiDiffParts(before, after) {
    const split = text => String(text || '').replace(/\s+/g, ' ').trim().match(/\S+/g) || [];
    const old = split(before), now = split(after), parts = [];
    const push = (kind, word) => { const last = parts[parts.length - 1]; if (last && last.kind === kind) last.text += ' ' + word; else parts.push({ kind, text: word, space: true }); };
    const whole = () => ({ inline: false, parts: (old.length ? [{ kind: 'del', text: old.join(' '), space: false }] : []).concat(now.length ? [{ kind: 'ins', text: now.join(' '), space: false }] : []) });
    if (!old.length || !now.length || old.length * now.length > 40000) return whole();   // (nothing to compare, or too long to compare word by word)
    const n = old.length, m = now.length, table = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) table[i][j] = old[i] === now[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    if (table[0][0] < Math.max(n, m) * 0.4) return whole();   // (most words change: the old line, then the new line, reads better than a word salad)
    let i = 0, j = 0;
    while (i < n && j < m) {
      if (old[i] === now[j]) { push('same', now[j]); i++; j++; }
      else if (table[i + 1][j] >= table[i][j + 1]) push('del', old[i++]);
      else push('ins', now[j++]);
    }
    while (i < n) push('del', old[i++]);
    while (j < m) push('ins', now[j++]);
    if (parts.length) parts[parts.length - 1].space = false;
    return { inline: true, parts };
  }
  /** A diff (aiDiffParts) as HTML in the slide's language `lang`: removed words in <del>, added ones in <ins>, each with a hidden English word a screen reader says ("removed:", "added:"). */
  function aiDiffHtml(diff, lang) {
    const said = key => '<span class="sr-only" lang="en">' + escapeHtml(ui(key)) + ' </span>';
    const body = diff.parts.map(part => (part.kind === 'same' ? escapeHtml(part.text) : part.kind === 'del' ? '<del>' + said('ai.removed') + escapeHtml(part.text) + '</del>' : '<ins>' + said('ai.added') + escapeHtml(part.text) + '</ins>') + (part.space ? ' ' : '')).join('');
    return '<span class="ai-diff-text' + (diff.inline ? '' : ' is-lines') + '"' + (lang ? ' lang="' + escapeHtml(lang) + '"' : '') + '>' + body + '</span>';
  }
  /** The interface key of each kind of target text (a part: '' or 'title' / 'text' of a point or a card). */
  const AI_TARGET_KEYS = { title: 'ai.tTitle', subtitle: 'ai.tSubtitle', eyebrow: 'ai.tEyebrow', quote: 'ai.tQuote', source: 'ai.tSource', caption: 'ai.tCaption', notes: 'ai.tNotes', heading: 'ai.tHeading', label: 'ai.tLabel', text: 'ai.tText',
    point: 'ai.tPoint', pointTitle: 'ai.tPointTitle', pointText: 'ai.tPointText', card: 'ai.tCard', cardTitle: 'ai.tCardTitle', cardText: 'ai.tCardText', block: 'ai.tBlock'
  };
  /** The name of a target text for a person, from its facts { kind, number, part, twin }: "Title", "Point 2", "Card 3 text", "Subtitle (keyboard and touch)". */
  function aiTargetName(facts) {
    if (!facts) return '';
    const kind = facts.part && (facts.kind === 'point' || facts.kind === 'card') ? facts.kind + facts.part[0].toUpperCase() + facts.part.slice(1) : facts.kind;
    const name = ui(AI_TARGET_KEYS[kind] || 'ai.tText', { number: facts.number || 1 });
    return facts.twin ? ui('ai.tTwins', { name }) : name;
  }
  /** The words for each kind of text a request can name, in English, Dutch and French (subtitle before title: "sous-titre" holds "titre"). */
  const AI_TARGET_WORDS = [
    ['subtitle', 'sub-?titles?|ondertitels?|sous-titres?'], ['eyebrow', 'eyebrows?|bovenkop|surtitres?'], ['notes', 'speaker notes|notes?|sprekersnotities|notities|notitie'],
    ['title', 'titles?|headings?|headlines?|titels?|titres?|kop'], ['point', 'bullet points?|bullets?|points?|punten|punt|puces?'], ['card', 'cards?|kaarten|kaartjes?|kaart|cartes?'],
    ['quote', 'quotes?|citaat|citations?'], ['caption', 'captions?|bijschrift|légendes?']
  ];
  /** Ordinal words before a text's kind ("the second point", "het tweede punt", "le deuxième point"): their number (-1: the last). */
  const AI_ORDINALS = { first: 1, eerste: 1, premier: 1, première: 1, second: 2, tweede: 2, deuxième: 2, seconde: 2, third: 3, derde: 3, troisième: 3, fourth: 4, vierde: 4, quatrième: 4, fifth: 5, vijfde: 5, cinquième: 5, last: -1, laatste: -1, dernier: -1, dernière: -1 };
  /** The texts a request names: [{ kind, number (0: any of that kind, -1: the last) }]; [] when it names none (then every row is one it asked for). */
  function aiNamedTargets(request) {
    let text = ' ' + String(request || '').toLowerCase() + ' ';
    const found = [], ordinals = Object.keys(AI_ORDINALS).join('|');
    AI_TARGET_WORDS.forEach(([kind, words]) => {
      const pattern = new RegExp('(?<![\\p{L}\\d])(?:(\\d+)(?:st|nd|rd|th|e|de|ste|ème)?\\s+|(' + ordinals + ')\\s+)?(?:' + words + ')(?![\\p{L}])(?:\\s*(?:n[or]\\.?\\s*|#)?(\\d+)(?![\\d]))?', 'gu');
      text = text.replace(pattern, (whole, digits, ordinal, after) => {
        found.push({ kind, number: Number(digits || after || 0) || (ordinal ? AI_ORDINALS[ordinal] : 0) });
        return ' '.repeat(whole.length);   // (a word counted once: "sous-titre" is not also a title)
      });
    });
    return found;
  }
  /** True when a row's target (its facts) is one the request named, or when the request named none (or the row has no text of its own). */
  function aiRowAsked(named, facts) {
    if (!named.length || !facts) return true;
    return named.some(item => item.kind === facts.kind && (!item.number || item.number === facts.number || (item.number === -1 && facts.last)));
  }
  /** The reason the self-check gave for a row, said for a person: the part before the advice, with the model's ids (t2) as "this text". */
  function aiFailReason(text) {
    const said = String(text || '').split(':')[0].replace(/(?<![\p{L}\d])[tb]\d+(?![\p{L}\d])/gu, ui('ai.thisText')).trim();
    return said ? said[0].toUpperCase() + said.slice(1) : '';
  }
  /** The facts of the text `element` of slide `scene` that name it (aiTargetName): { kind, number, part, last, twin (the .on-keys part of a keys-and-touch pair, or null), side }; `texts`: the slide's texts in order. */
  function aiTargetFacts(element, scene, texts) {
    if (!element || !scene) return null;
    const inside = node => !!node && node !== scene && scene.contains(node);
    const facts = { kind: 'text', number: 0, part: '', last: false, twin: null, side: '' };
    const pair = element.closest('.on-keys, .on-touch');
    if (inside(pair)) {   // (a text in two versions, one for keys, one for touch: the pair is one row)
      facts.side = pair.matches('.on-keys') ? 'keys' : 'touch';
      const other = [pair.previousElementSibling, pair.nextElementSibling].find(node => node && node.tagName === pair.tagName && node.matches(facts.side === 'keys' ? '.on-touch' : '.on-keys'));
      if (other) facts.twin = facts.side === 'keys' ? pair : other;
    }
    const place = (node, same) => { const all = Array.from(node.parentElement.children).filter(same), at = all.indexOf(node); return { number: at + 1, last: at === all.length - 1 }; };
    const partIn = box => { const own = (texts || []).filter(item => box.contains(item)); return own.length > 1 ? (own[0] === element ? 'title' : 'text') : ''; };
    if (inside(element.closest('.eyebrow'))) return Object.assign(facts, { kind: 'eyebrow' });
    if (inside(element.closest('.subtitle'))) return Object.assign(facts, { kind: 'subtitle' });
    if (inside(element.closest('.quote-source, cite'))) return Object.assign(facts, { kind: 'source' });
    if (inside(element.closest('figcaption')) || /caption/.test(element.className || '')) return Object.assign(facts, { kind: 'caption' });
    let card = null, cardClass = '';
    for (let node = element; inside(node) && !card; node = node.parentElement) { cardClass = Array.from(node.classList).find(name => /(?:^|-)card$/.test(name)) || ''; if (cardClass) card = node; }
    if (card) return Object.assign(facts, { kind: 'card', part: partIn(card) }, place(card, node => node.classList.contains(cardClass)));
    const item = element.closest('li');
    if (inside(item) && item.parentElement.matches('ul, ol')) {   // (the touch twin of a point counts as that point)
      const counted = node => node.matches('li') && !(node.matches('.on-touch') && node.previousElementSibling && node.previousElementSibling.matches('li.on-keys'));
      const own = counted(item) ? item : item.previousElementSibling;
      return Object.assign(facts, { kind: 'point', part: partIn(item) }, place(own, counted));
    }
    if (inside(element.closest('blockquote, .quote, .quote-body'))) return Object.assign(facts, { kind: 'quote' });
    if (element.matches('h1, h2')) return Object.assign(facts, { kind: 'title' });
    const ofKind = test => { const all = (texts || []).filter(test); return { number: all.indexOf(element) + 1 || 1, last: all[all.length - 1] === element }; };
    if (element.matches('h3, h4, h5, h6')) return Object.assign(facts, { kind: 'heading' }, ofKind(node => node.matches('h3, h4, h5, h6')));
    if (/label/.test(element.className || '')) return Object.assign(facts, { kind: 'label' }, ofKind(node => /label/.test(node.className || '')));
    return Object.assign(facts, ofKind(() => true));
  }
