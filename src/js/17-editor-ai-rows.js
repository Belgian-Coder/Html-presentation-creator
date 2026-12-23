//@ Section 17: the AI assistant's proposal rows, their pure parts (round 241): a word diff of the old and new words (del and ins, with words a screen reader says), the name of the text a change goes to (Title, Point 2, Card 3 text), the texts a request names, and the reason a row still fails the check; round 242: what was asked against what came back, a message that only repeats the request, the named texts no row changes.
//@ uses: ui, escapeHtml, aiWordCount, aiWantsShorter (from 04-texts, 03-helpers, 17-editor-ai-text, 17-editor-ai-requests)
//@ where: editor-only
  /* ---- The proposal as rows (unit-tested in tests/ai-rows-241.test.mjs) ---- */
  /** The words of `before` and `after` compared word by word: { inline (false: too little stays, shown as old line and new line), parts: [{ kind: 'same' | 'del' | 'ins', text, space (a space follows) }] }. */
  function aiDiffParts(before, after) {
    const split = text => String(text || '').replace(/\s+/g, ' ').trim().match(/\S+/g) || [];
    const old = split(before), now = split(after), parts = [], oldKey = old.map(aiPlainWords), nowKey = now.map(aiPlainWords);   // (round 245: C’est and C'est are the same word, as the summary says)
    const push = (kind, word) => { const last = parts[parts.length - 1]; if (last && last.kind === kind) last.text += ' ' + word; else parts.push({ kind, text: word, space: true }); };
    const whole = () => ({ inline: false, parts: (old.length ? [{ kind: 'del', text: old.join(' '), space: false }] : []).concat(now.length ? [{ kind: 'ins', text: now.join(' '), space: false }] : []) });
    if (!old.length || !now.length || old.length * now.length > 40000) return whole();   // (nothing to compare, or too long to compare word by word)
    const n = old.length, m = now.length, table = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) table[i][j] = oldKey[i] === nowKey[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    if (table[0][0] < Math.max(n, m) * 0.4) return whole();   // (most words change: the old line, then the new line, reads better than a word salad)
    let i = 0, j = 0;
    while (i < n && j < m) {
      if (oldKey[i] === nowKey[j]) { push('same', now[j]); i++; j++; }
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
    ['subtitle', 'sub-?titles?|ondertitels?|sous-titres?'], ['eyebrow', 'small labels?(?: above the (?:title|heading))?|eyebrows?|kickers?|bovenkop|bovenregels?|surtitres?'], ['notes', 'speaker notes|notes?|sprekersnotities|notities|notitie'],
    ['title', 'titles?|headings?|headlines?|titels?|koptekst|kopje|kop|titres?|intitulés?'], ['point', 'bullet points?|bullets?|points?|opsommingstekens?|bolletjes?|punten|punt|puces?|éléments? de (?:la )?liste'], ['card', 'cards?|kaarten|kaartjes?|kaart|cartes?'],
    ['quote', 'quotes?|citaten|citaat|citations?'], ['caption', 'captions?|bijschriften|bijschrift|onderschrift|légendes?']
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
    if (/(?<![\p{L}])(?:columns?|kolom(?:men)?|colonnes?|blocks?|blok(?:ken)?|blocs?|sides?|kanten|kant|côtés?|groups?|groep(?:en)?|groupes?)(?![\p{L}])/iu.test(text)) return [];   // (round 242: a column or block holds texts of several kinds: rows cannot be matched to it, so every row counts as asked)
    const kinds = Array.from(new Set(found.map(item => item.kind)));
    if (kinds.length === 1) text.replace(new RegExp('(?<![\\p{L}])(?:and|or|en|of|et|ou|the|de|het|le|la|l[\'’])\\s*(' + ordinals + ')(?![\\p{L}])', 'gu'), (whole, ordinal) => { found.push({ kind: kinds[0], number: AI_ORDINALS[ordinal] }); return whole; });   // ("the first point … and the second": the second point too; round 242: only after and / the, so "…and put it first" names no text)
    return found;
  }
  /** Round 244: the places in `facts` (aiTargetFacts of each text, in order) of the texts the request named (`named`: aiNamedTargets); [] when it named none, or one it named is not on the slide (then the model sees every text). */
  function aiNamedIndexes(named, facts) {
    if (!named.length || named.some(item => !facts.some(each => each && aiRowAsked([item], each)))) return [];
    return facts.map((each, at) => (each && aiRowAsked(named, each) ? at : -1)).filter(at => at >= 0);
  }
  /** Round 245: the texts the request named (`named`: aiNamedTargets) that none of `facts` (aiTargetFacts of the slide's texts) is: the slide has no such text. The speaker notes are not a text of the slide here, and a title without a number is left to the model (a slide's title may be a heading of another level). */
  function aiAbsentTargets(named, facts) {
    return named.filter(item => item.kind !== 'notes' && !(item.kind === 'title' && !item.number) && !facts.some(each => each && aiRowAsked([item], each)));
  }
  /** Round 245: a text the slide does not have, named for "This slide has no …": "point 2", "title", "points" (no number, or the last one). */
  function aiAbsentName(item) {
    if (!(item.number > 0) && (item.kind === 'point' || item.kind === 'card')) return ui(item.kind === 'point' ? 'ai.tPointsNone' : 'ai.tCardsNone');
    const name = aiTargetName({ kind: item.kind, number: item.number > 0 ? item.number : 0 });
    return name.charAt(0).toLowerCase() + name.slice(1);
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
  /** Round 244: the other version of a keys-and-touch pair that `element` is in (the .on-touch beside an .on-keys, or the other way round), or null. */
  function aiPairMate(element, scene) {
    const pair = element && element.closest ? element.closest('.on-keys, .on-touch') : null;
    if (!pair || pair === scene || !scene || !scene.contains(pair)) return null;
    const want = pair.matches('.on-keys') ? '.on-touch' : '.on-keys';
    return [pair.previousElementSibling, pair.nextElementSibling].find(node => node && node.tagName === pair.tagName && node.matches(want)) || null;
  }
  /** The facts of the text `element` of slide `scene` that name it (aiTargetName): { kind, number, part, last, twin (the .on-keys part of a keys-and-touch pair, or null), side }; `texts`: the slide's texts in order. */
  function aiTargetFacts(element, scene, texts) {
    if (!element || !scene) return null;
    const inside = node => !!node && node !== scene && scene.contains(node);
    const facts = { kind: 'text', number: 0, part: '', last: false, twin: null, side: '' };
    const pair = element.closest('.on-keys, .on-touch');
    if (inside(pair)) {   // (a text in two versions, one for keys, one for touch: the pair is one row)
      facts.side = pair.matches('.on-keys') ? 'keys' : 'touch';
      const other = aiPairMate(element, scene);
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

  /* ---- Round 242: what was asked against what came back (unit-tested in tests/ai-242.test.mjs) ---- */
  /** The kinds of change whose words the model wrote: their rows sum up what came back and offer Try again. */
  const AI_RETRY_KINDS = ['rewrite', 'addPoint', 'setNotes'];
  /** Round 243: what came back (aiRowSummary's got key) that starts a row unticked: no words, the same words, a copy of another text, not shorter or longer as asked, punchier but longer. */
  const AI_UNTICK_GOT = ['ai.gotNothing', 'ai.gotSame', 'ai.gotCopied', 'ai.gotCutTooMuch', 'ai.gotCutTooMuchOne', 'ai.gotNotesRepeated', 'ai.gotNotShorter', 'ai.gotNotShorterOne', 'ai.gotNotLonger', 'ai.gotNotLongerOne', 'ai.gotLonger', 'ai.gotLongerOne', 'ai.gotRequest'];
  /** What a request asks of a text, in one word: 'shorter', 'longer', 'punchier', 'notes' or 'rewrite'; `point`: the point-and-ask button pressed, which says it. */
  function aiAskedOf(request, point) {
    if (point && point !== 'translate') return point;
    const text = String(request || '');
    if (aiWantsShorter(text)) return 'shorter';
    if (/(?<![\p{L}])(?:punch\p{L}*|catch(?:y|ier)|snapp(?:y|ier)|pakkend\p{L}*|krachtig\p{L}*|percutant\p{L}*|accrocheu\p{L}*)/iu.test(text)) return 'punchier';
    if (/(?<![\p{L}])(?<!(?:not|no|niet|pas|never|nooit|jamais)\s+)(?:longer|lengthen|expand|langer|uitgebreider|plus longu?e?s?|développe\p{L}*)(?![\p{L}])/iu.test(text)) return 'longer';   // (round 242: "niet langer dan nu", "no longer than now" keep the length: not a longer text)
    if (/(?<![\p{L}])(?:speaker notes|notes?|notities|notitie|sprekersnotities)(?![\p{L}])/iu.test(text)) return 'notes';
    return 'rewrite';
  }
  /** One proposed text summed up for a person: { asked (interface key of what was asked), got: [key, values] (what came back), ok (false: it is not what was asked) }.
      `asked`: aiAskedOf; `before`, `after`: the old and new words; `languages`: { found, want } names of the language the new words read as and of the slide ('' when unknown), `others`, and (round 246) `request`. */
  function aiRowSummary(asked, before, after, languages) {
    const plainText = aiPlainWords, from = aiWordCount(before), to = aiWordCount(after);   // (round 244: ' and ’ are the same words)
    const askedKey = 'ai.ask' + asked[0].toUpperCase() + asked.slice(1), found = languages && languages.found, want = languages && languages.want;
    const one = { 'ai.gotWords': 'ai.gotWordsOne', 'ai.gotNotShorter': 'ai.gotNotShorterOne', 'ai.gotNotLonger': 'ai.gotNotLongerOne', 'ai.gotLonger': 'ai.gotLongerOne', 'ai.gotNew': 'ai.gotNewOne', 'ai.gotCutTooMuch': 'ai.gotCutTooMuchOne',
      'ai.gotNotes': 'ai.gotNotesOne', 'ai.gotNotesMore': 'ai.gotNotesMoreOne', 'ai.gotNotesReworded': 'ai.gotNotesRewordedOne' };   // (round 243: "6 → 1 word"; round 245: "1 more word of notes")
    const counted = { 'ai.gotNotesMore': 'added', 'ai.gotNotesReworded': 'added', 'ai.gotNotes': 'count' };   // (the number the words name: the notes' new words, not all of them)
    const single = (key, values) => counted[key] ? values[counted[key]] === 1 : values.to === 1 || values.count === 1;
    const out = (key, values, ok) => ({ asked: askedKey, got: [one[key] && single(key, values || {}) ? one[key] : key, values || {}], ok });
    if (!to) return out('ai.gotNothing', {}, false);
    if (plainText(before) === plainText(after)) return out('ai.gotSame', {}, false);
    if (languages && languages.request && aiRepeatsRequest(after, before, languages.request)) return out('ai.gotRequest', {}, false);   // (round 246: "Raccourcis" for "Raccourcis le surtitre": the request's own words are no new text)
    if (found && want && found !== want) return out('ai.gotLanguage', { found, want }, false);
    if (asked !== 'notes' && aiCopiedText(before, after, languages && languages.others)) return out('ai.gotCopied', {}, false);   // (round 243: the chapter title or another text of the slide written back is not a rewrite)
    if (asked === 'notes') {
      const added = Math.max(0, to - from), values = { count: to, added, seconds: Math.max(5, Math.round(to * 60 / 130 / 5) * 5) };
      if (from && to > from && aiNotesRepeated(before, after)) return out('ai.gotNotesRepeated', values, false);   // (round 244: the old notes given back once more: nothing new to say, unticked)
      if (from && to > from && aiMostlyReworded(before, after)) return out('ai.gotNotesReworded', values, false);   // (round 243: notes that say the old ones again in other words add little)
      return out(from ? 'ai.gotNotesMore' : 'ai.gotNotes', values, !from || to > from);   // (notes that only say the old ones again add nothing)
    }
    if (!from) return out('ai.gotNew', { count: to }, true);
    if (asked === 'shorter') return to < from ? out('ai.gotWords', { from, to }, true) : out('ai.gotNotShorter', { from, to }, false);
    if (asked === 'longer') return to > from ? out('ai.gotWords', { from, to }, true) : out('ai.gotNotLonger', { from, to }, false);
    if (asked === 'punchier' && to > Math.ceil(from * 1.2)) return out('ai.gotLonger', { from, to }, false);   // (punchier is seldom longer: said, so the person can choose Try again)
    if (asked === 'punchier' && ((from >= 4 && to < from * 0.4) || (from >= 2 && from <= 3 && to <= from / 2))) return out('ai.gotCutTooMuch', { from, to }, false);   // (round 245: "Nu" for "Nu jij": a short text that loses half its words)   // (round 244: "Sla" for "Opslaan bewaart in hetzelfde bestand": under 4 in 10 of the words are left)
    const diff = aiDiffParts(before, after), changed = diff.inline ? diff.parts.filter(part => part.kind === 'del').reduce((sum, part) => sum + aiWordCount(part.text), 0) : from;
    return out(asked === 'punchier' && to < from ? 'ai.gotWords' : 'ai.gotChanged', { changed: Math.max(1, changed), from, to }, true);
  }
  /** Round 243: true when `after` is word for word one of `others` (the chapter title, another text of the slide) and `before` was not: a copy, not a rewrite; round 244: also the start of another text that `before` did not start with; round 245: a start of 3 words or more, or 6 in 10 of that text ("Key numbers" beside "Key numbers for 2026" is a good short text). */
  function aiCopiedText(before, after, others) {
    const key = text => (String(text || '').toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).join(' ');
    const now = key(after), old = key(before);
    if (!now || now === old) return false;
    const start = now.includes(' ') && !(old + ' ').startsWith(now + ' '), count = now.split(' ').length;
    return (others || []).some(other => key(other) === now || (start && (key(other) + ' ').startsWith(now + ' ') && (count >= 3 || count >= key(other).split(' ').length * 0.6)));
  }
  /** Round 246: true when the new words `after` only repeat the request: every word `before` did not have is a word of the request, and 3 in 4 of all its words are
      (words in quotes or after a colon are what the request wants written, not the request itself). */
  function aiRepeatsRequest(after, before, request) {
    const stems = text => (String(text || '').toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).map(word => word.slice(0, 5));
    const asked = new Set(stems(String(request || '').replace(/[\u201c"\u00ab][^\u201d"\u00bb]*[\u201d"\u00bb]/g, ' ').replace(/:[\s\S]*$/, ' ')
      .replace(/(?<![\p{L}])(?:to|about|into|naar|over|à|sur)\s[\s\S]*$/iu, ' '))), now = stems(after), old = new Set(stems(before));   // (round 247: the words after "to", "about", "naar", "sur"… are the content asked for, never a copy of the request; not "en": Dutch "and")
    const fresh = now.filter(word => !old.has(word));
    return asked.size > 0 && fresh.length > 0 && fresh.every(word => asked.has(word)) && now.filter(word => asked.has(word)).length >= Math.ceil(now.length * 0.75);
  }
  /** Round 244: a text's words as they compare: spaces made one, curly and straight quotes the same. */
  function aiPlainWords(text) { return String(text || '').replace(/[\u2018\u2019\u201a\u201b\u2032`]/g, "'").replace(/[\u201c\u201d\u201e\u201f\u2033]/g, '"').replace(/\s+/g, ' ').trim(); }
  /** Round 243: true when the words `after` adds to the notes `before` are mostly words the old notes already had (fewer than 4 in 10 new ones): the old notes said again. */
  function aiMostlyReworded(before, after) {
    const stems = text => (String(text || '').toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter(word => word.length > 3).map(word => word.slice(0, 5));
    const diff = aiDiffParts(before, after), added = stems(diff.inline ? diff.parts.filter(part => part.kind === 'ins').map(part => part.text).join(' ') : after);
    if (added.length < 4) return false;
    const old = new Set(stems(before));
    return added.filter(stem => !old.has(stem)).length < added.length * 0.4;
  }
  /** Round 244: true when the words `after` adds to the notes `before` hold the old notes once more (8 in 10 of their words, in order): the old notes given back again, nothing new. */
  function aiNotesRepeated(before, after) {
    const words = text => (aiPlainWords(text).toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).join(' ');
    const old = words(before), diff = aiDiffParts(old, words(after)), added = diff.inline ? diff.parts.filter(part => part.kind === 'ins').map(part => part.text).join(' ') : '';
    const count = old ? old.split(' ').length : 0;
    if (count < 4 || !added) return false;
    const again = aiDiffParts(old, added);
    return again.inline && again.parts.filter(part => part.kind === 'same').reduce((sum, part) => sum + part.text.split(' ').length, 0) >= count * 0.8;
  }
  /** Round 243: true when the model's message names something no row changes: the chapter title `chapter`, or a kind of text (aiNamedTargets) none of `kinds` is; the status line then says the usual done line. */
  function aiMessageNamesOther(message, chapter, kinds) {
    const text = String(message || ''), title = String(chapter || '').trim();
    if (title.length >= 3 && new RegExp('(?<![\\p{L}\\p{N}])' + title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}\\p{N}])', 'iu').test(text)) return true;
    return aiNamedTargets(text).some(item => !(kinds || []).includes(item.kind));
  }
  /** True when the model's message only says the request again (most of its words are the request's): it is left out of the status line. */
  function aiEchoes(message, request) {
    const words = text => String(text || '').toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
    const said = words(message), asked = new Set(words(request).map(word => word.slice(0, 5)));
    return said.length > 0 && said.length <= 14 && said.filter(word => asked.has(word.slice(0, 5))).length >= Math.ceil(said.length * 0.75);
  }
  /** Round 246: true when a message holds an id of a text or block of the context (t0, b2): words for the model, never for a person. */
  function aiHasIds(message) { return /(?<![\p{L}\p{N}])[tb]\d{1,3}(?![\p{L}\p{N}])/u.test(String(message || '')); }
  /** The texts a request named (aiNamedTargets) that no row changes; `rows`: [{ facts }] (a row without facts, such as a new slide, names no text). */
  function aiMissedTargets(named, rows) { return named.filter(item => !rows.some(row => row.facts && row.facts.kind === item.kind && aiRowAsked([item], row.facts))); }
  /** The name of a text a request named, for a person: "Title", "Point 2", or "a point" when it named no number. */
  function aiNamedName(item) {
    if (!(item.number > 0) && (item.kind === 'point' || item.kind === 'card')) return ui(item.kind === 'point' ? 'ai.tPointAny' : 'ai.tCardAny');
    return aiTargetName({ kind: item.kind, number: item.number > 0 ? item.number : 0 });
  }
