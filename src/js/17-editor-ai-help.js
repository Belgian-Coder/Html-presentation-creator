//@ Section 17: the AI assistant's help helpers (round 251, from 17-editor-ai-requests): the menu items that may answer a question (whole words, accents folded, Dutch, French and German words read as the menus' English), every menu path of an answer checked step by step against the menu bar, and the best path added when an answer names none.
//@ where: editor-only
  /* ---- Questions about the editor (pure helpers, unit-tested in tests/ai-250.test.mjs and tests/ai-251.test.mjs) ---- */
  /** Words of a request in another language, with the English words the menus use (a small list for finding menu items; round 250: add, print, handout, new; round 251: German, and the keys without accents, as aiHelpWord folds them). */
  const AI_HELP_WORDS = { versie: 'version', oudere: 'earlier', ancienne: 'earlier', vorige: 'earlier', precedente: 'earlier', vertaal: 'translate', vertalen: 'translate', traduire: 'translate', traduis: 'translate', thema: 'theme', theme: 'theme',
    kleur: 'colour', kleuren: 'colours', couleur: 'colour', couleurs: 'colours', afdrukken: 'print', printen: 'print', imprimer: 'print', opslaan: 'save', bewaren: 'save', enregistrer: 'save', notities: 'notes', dia: 'slide', "dia's": 'slides', diapositive: 'slide', diapositives: 'slides',
    animatie: 'animation', klik: 'click', clic: 'click', tijd: 'time', duree: 'time', taal: 'language', langue: 'language', foto: 'picture', afbeelding: 'picture', photo: 'picture', geluid: 'sound', son: 'sound', delen: 'share', partager: 'share', deel: 'share',
    presentator: 'presenter', presentateur: 'presenter', ondertitels: 'captions', 'sous-titres': 'captions', lettertype: 'font', police: 'font', terugzetten: 'restore', herstellen: 'restore', retrouver: 'restore', hele: 'whole', toute: 'whole', presentatie: 'deck',
    toevoegen: 'add', voeg: 'add', ajouter: 'add', ajoute: 'add', ajoutez: 'add', druk: 'print', 'hand-out': 'handout', 'hand-outs': 'handout', handouts: 'handout', nieuwe: 'new', nieuw: 'new', nouvelle: 'new', nouveau: 'new',
    folie: 'slide', folien: 'slides', hinzufugen: 'add', fuge: 'add', teilen: 'share', drucken: 'print', speichern: 'save', ubersetzen: 'translate', farbe: 'colour', farben: 'colours', notizen: 'notes', bild: 'picture', zeit: 'time', sprache: 'language',
    schriftart: 'font', untertitel: 'captions', neue: 'new', neu: 'new', wiederherstellen: 'restore', ton: 'sound', ubergang: 'transition', overgang: 'transition', zeitleiste: 'timeline', tijdlijn: 'timeline', chronologie: 'timeline',
    sla: 'save', bewaar: 'save', sauvegarder: 'save', sauvegarde: 'save', enregistre: 'save', imprime: 'print', print: 'print', image: 'picture', images: 'pictures', afbeeldingen: 'pictures', plaatje: 'picture', fotos: 'pictures', vertaling: 'translate', traduction: 'translate', dupliceer: 'duplicate', dupliquer: 'duplicate', verberg: 'hide', masquer: 'hide', verwijder: 'delete', supprimer: 'delete',   // (round 291: "hoe sla ik dit op", "comment ajouter une image")
    tabel: 'table', tabellen: 'tables', tableau: 'table', tableaux: 'tables', grafiek: 'chart', grafieken: 'charts', graphique: 'chart', graphiques: 'charts', diagramme: 'chart',
    exporteer: 'export', exporteren: 'export', exporter: 'export', exporte: 'export', exportez: 'export', afdruk: 'print', imprimez: 'print', enregistrez: 'save', sauver: 'save',
    tekst: 'text', teksten: 'texts', texte: 'text', textes: 'texts', titel: 'title', titre: 'title', achtergrond: 'background', fond: 'background', 'arriere-plan': 'background', pictogram: 'icon', icoon: 'icon', icone: 'icon',
    zoeken: 'find', zoek: 'find', rechercher: 'find', cherche: 'find', vervangen: 'replace', vervang: 'replace', remplacer: 'replace', verbergen: 'hide', cacher: 'hide', overgangen: 'transitions', indeling: 'layout',
    presentatorweergave: 'presenter', sprekersnotities: 'notes', opname: 'record', enregistrement: 'record', opnemen: 'record', ondertiteling: 'captions', inzoomen: 'zoom' };   // (round 293: tables, charts, export, print and save, and other common Dutch and French words)
  /** Words of a question that say nothing about which menu item answers it (question words, "make", "my", "slides", "use", "press"): left out when the items are scored (in English, Dutch, French and German, without accents). */
  const AI_HELP_SKIP = new Set(['how', 'what', 'where', 'which', 'can', 'could', 'make', 'get', 'the', 'and', 'with', 'from', 'this', 'that', 'my', 'slides', 'slide', 'file', 'hoe', 'wat', 'waar', 'welke', 'kan', 'kun', 'maak', 'mijn', 'van', 'het', 'een', 'naar', 'dia', "dia's", 'dia’s', 'bestand', 'comment',
    'faire', 'est-ce', 'que', 'mes', 'doe', 'ik', 'moet', 'puis-je', 'peut-on', 'dois-je', 'mon', 'des', 'les', 'une', 'diapositives', 'diapositive', 'fichier', 'change', 'verander', 'use', 'open', 'choose', 'press', 'click', 'go', 'gebruik', 'utiliser', 'wie', 'kann', 'ich', 'meine', 'mein', 'eine', 'einen', 'der', 'die', 'das', 'und', 'mit', 'folie', 'folien', 'datei']);
  /** A word folded for the help lists: lower case, without accents (NFD), "vidéo" is "video". */
  function aiHelpFold(word) { return String(word || '').toLowerCase().normalize('NFD').replace(/\p{M}+/gu, ''); }
  /** A word without a plural's s ("colours" is "colour", "process" stays). */
  function aiHelpStem(word) { return word.length > 3 && /[^s]s$/.test(word) ? word.slice(0, -1) : word; }
  /** True when two help words are the same word: equal, or one starts the other and both have 6 letters or more ("transition" never matches "transcripts"). */
  function aiHelpSame(a, b) { return a === b || (Math.min(a.length, b.length) >= 6 && (a.startsWith(b) || b.startsWith(a))); }
  /** The words of a question that may name a menu item, in the menus' English: folded, the little words left out, the other languages' words read as English, a plural's s taken off; words of at least `least` letters (3 when not given). */
  function aiHelpTerms(text, least) { return (aiHelpFold(text).match(/[\p{L}\p{N}’'-]+/gu) || []).filter(word => !AI_HELP_SKIP.has(word)).map(word => AI_HELP_WORDS[word] || word).filter(word => word.length >= (least || 3) && !AI_HELP_SKIP.has(word)).map(aiHelpStem); }
  /** The menu items most likely to answer a question: `items` [{ path, words }], best first, at most `count` (round 251: whole words, a prefix only from 6 letters, accents folded). */
  function aiHelpItems(items, request, count) {
    const alike = word => AI_HELP_ALIKE[word] || word;   // (round 253: "add" asks for the menu's "New slide" too)
    const asked = aiHelpTerms(request).map(alike);   // (round 242: the question's own little words, "how", "make", "comment", never pick a menu item)
    const wide = (aiHelpFold(request).match(/[\p{L}\p{N}’'-]+/gu) || []).map(word => alike(aiHelpStem(AI_HELP_WORDS[word] || word)));   // (for a tie only: with "slide", so "ajouter une diapositive" is New slide before New presentation…)
    const hit = word => asked.some(term => aiHelpSame(term, word));
    const wordsOf = text => new Set((aiHelpFold(text).match(/[\p{L}\p{N}-]+/gu) || []).filter(word => word.length > 2).map(aiHelpStem).map(alike));
    const sets = items.map(item => wordsOf(item.path + ' ' + item.words)), often = {};
    sets.forEach(set => set.forEach(word => { often[word] = (often[word] || 0) + 1; }));
    const named = items.map(item => wordsOf(item.path.split(' › ').pop()));   // (the item's own name: a word there counts twice, so "Print or save as PDF…" comes before the menu that holds it)
    const share = at => named[at].size ? Array.from(named[at]).filter(word => wide.some(term => aiHelpSame(term, word))).length / named[at].size : 0;
    return items.map((item, at) => ({ item, at, score: Array.from(sets[at]).filter(hit).reduce((sum, word) => sum + Math.log(1 + items.length / often[word]) * (named[at].has(word) ? 2 : 1), 0) }))   // (a rare word, such as "pdf", counts more than "slide")
      .filter(entry => entry.score > 0).sort((x, y) => y.score - x.score || share(y.at) - share(x.at) || x.at - y.at).slice(0, count).map(entry => entry.item);   // (round 250: a tie goes to the item whose own name the question covers most: "Add a slide" before "Add slides from another presentation file")
  }
  /** Round 291: true when the best menu item for a how-to question (`item`: { path, words }, or null) shares none of the question's own words, only the generic verbs (add, new, change …): "Comment ajouter une image ?" is no File › New presentation. */
  function aiHelpWeak(item, request) {
    const generic = new Set(['add', 'new', 'change', 'remove', 'delete', 'show', 'set', 'put', 'use', 'get', 'see', 'find', 'want']), terms = aiHelpTerms(request).filter(term => !generic.has(term));
    if (!item || !terms.length) return true;
    const words = (aiHelpFold(item.path + ' ' + item.words).match(/[\p{L}\p{N}-]+/gu) || []).map(aiHelpStem);
    return !terms.some(term => words.some(word => aiHelpSame(term, word)));
  }
  /** Words that name the same menu step (round 253: the editor's "Add slide" is "New slide", so a made-up "Ajouter une diapositive" or "Add a slide" still fits it). */
  const AI_HELP_ALIKE = { add: 'new', skip: 'hide' };   // (round 254: "skip a slide" asks for Hide slide)
  /** How well made-up menu words fit an item's own name (round 251): the share of words both have, of both (0 to 1); two-letter words count ("Move up"); words of AI_HELP_ALIKE count as one. */
  function aiHelpFit(words, item) {
    const alike = word => AI_HELP_ALIKE[word] || word;
    const mine = new Set(aiHelpTerms(words, 2).map(alike)), theirs = new Set(aiHelpTerms(item.path.split(' › ').pop(), 2).map(alike));
    const both = Array.from(mine).filter(word => Array.from(theirs).some(other => aiHelpSame(word, other))).length;
    return mine.size + theirs.size ? 2 * both / (mine.size + theirs.size) : 0;
  }
  /** The end of a menu step that the menus do not have, from `at` (round 251): its words up to the sentence's end, a comma, " › " (the next step) or a joining word
      ("then", "om", "pour", "to"); "and", "en", "et" only end it when more than two words follow before such an end ("Thème et couleurs puis …" is one step), or a menu's name and " › " (a second path). */
  function aiMadeUpEnd(text, at) {
    const strong = /^(?:then|dan|daarna|puis|ensuite|dann|to|om|pour|for|voor|um|zu|in|dans|met|with|avec|mit|te|so|zodat|afin)$/i, weak = /^(?:and|en|et|or|of|ou|und|oder)$/i;
    const words = [], pattern = /[ \t]*([^\s.;!?,:()"“”«»›]+)/y;
    let found, end = at;
    pattern.lastIndex = at;
    while ((found = pattern.exec(text))) words.push({ word: found[1], end: pattern.lastIndex });
    for (let k = 0; k < words.length && k < 7; k++) {
      const { word } = words[k];
      if (strong.test(word)) return end;
      if (weak.test(word)) {
        if (words[k + 1] && /^\p{Lu}/u.test(words[k + 1].word) && text.startsWith(' › ', words[k + 1].end)) return end;   // ("Format › Thème et Format › Couleur": a second path starts)
        const run = words.slice(k + 1, k + 4), stop = run.findIndex(next => strong.test(next.word) || weak.test(next.word));
        const reach = stop < 0 ? run.length : stop, last = words[k + reach];
        if (reach > 2 || reach === 0 || !last || (stop < 0 && k + 1 + reach < words.length && !/^[ \t]*(?:›|[.;!?,:()"“”«»\n]|$)/u.test(text.slice(last.end)))) return end;   // (more words follow: "and" starts a sentence part of its own)
      }
      end = words[k].end;
      if (!/^[ \t]+[^\s.;!?,:()"“”«»›]/u.test(text.slice(end))) return end;   // (a mark or " › " comes next)
    }
    return end;
  }
  /** Every menu path ("A › B", also written "A > B") in an answer checked against the menu bar (round 250): `items` [{ id, path }] (helpIndex), `best` the item that fits the question best (or null).
      A real path stays and is listed. A path the menus do not have is read step by step (round 251): the menus and submenus it names that exist, then its made-up steps up to the sentence's end or a joining word;
      the whole of it becomes the item of the menu it named whose name fits its words best, else `best` (once), else an item whose name fits them clearly; with none, its sentence goes (only its part of a sentence that also holds a real path). Gives { text, paths: [items, in the order named] }. */
  function aiCheckMenuPaths(answer, items, best) {
    const low = text => String(text).toLowerCase(), paths = [], spans = [];
    const text = String(answer || '').replace(/\.\.\./g, '…').replace(/[ \t]*›[ \t]*/g, ' › ')
      .replace(/(?<=(?<![^\s"“«(])(?:[\p{Lu}][^\s›>]*|[^\s›>]*…))[ \t]*(?:->|>)[ \t]*(?=[\p{Lu}])/gu, ' › ');   // (">" or "->" is a menu step only between two capitalised words, or after an item ending in "…": "growth > 5%" stays)
    const list = (items || []).map(item => ({ item, segs: item.path.split(' › ') }));
    const madeEnd = from => { let at = from; for (;;) { const end = aiMadeUpEnd(text, at); if (!text.startsWith(' › ', end)) return end; at = end + 3; } };
    const walk = at => {   // (the menus named that exist, one step at a time: { at, end, item } for a real item, { at, end, item: null, under, words } for a made-up step, null for a real submenu named alone)
      let pos = at, prefix = [];
      for (;;) {
        const under = list.filter(entry => entry.segs.length > prefix.length && prefix.every((seg, k) => entry.segs[k] === seg)), rest = low(text.slice(pos));
        const name = Array.from(new Set(under.map(entry => entry.segs[prefix.length]))).sort((x, y) => y.length - x.length).find(each => rest.startsWith(low(each)) && !/[\p{L}\p{N}]/u.test(rest.charAt(each.length)));
        if (!name) { const end = madeEnd(pos); return { at, end, item: null, under: prefix.length ? under : [], words: text.slice(pos, end) }; }
        const next = pos + name.length, deeper = under.filter(entry => entry.segs[prefix.length] === name), leaf = deeper.find(entry => entry.segs.length === prefix.length + 1);
        if (text.startsWith(' › ', next) && deeper.some(entry => entry.segs.length > prefix.length + 1)) { prefix = prefix.concat(name); pos = next + 3; continue; }
        if (leaf) return { at, end: text.startsWith(' › ', next) ? madeEnd(next + 3) : next, item: leaf.item };   // (steps after a real item that do not exist go with it)
        return null;
      }
    };
    for (const start of text.matchAll(/(?<![\p{L}\p{N}])[\p{Lu}][\p{L}\p{N}’'-]* › /gu)) {   // (a menu's name starts with a capital: "here > there" is no path)
      if (spans.some(span => start.index < span.end)) continue;
      const span = walk(start.index);
      if (span) spans.push(span);
    }
    let bestUsed = spans.some(span => span.item === best);
    spans.forEach(span => {   // (what each made-up path becomes, in the order named)
      if (span.item) { span.real = true; return; }
      const fit = item => aiHelpFit(span.words, item);
      const inside = span.under.map(entry => ({ item: entry.item, score: fit(entry.item) })).filter(entry => entry.score > 0).sort((x, y) => y.score - x.score)[0];
      const own = best && !bestUsed ? fit(best) : -1, all = list.map(entry => ({ item: entry.item, score: fit(entry.item) })).sort((x, y) => y.score - x.score);
      const clear = all[0] && all[0].score >= 0.5 && !(all[1] && all[1].score === all[0].score) ? all[0].item : null;   // (an item whose name fits the words clearly, in any menu: "Slide › Play" is Animate › Play the slide)
      span.item = inside && inside.score >= own ? inside.item : own > 0 ? best : clear || (own === 0 ? best : null);
      if (span.item === best) bestUsed = true;
    });
    const edits = spans.map(span => {
      if (span.item) return { from: span.at, to: span.end, put: span.item.path, item: span.item };
      const start = Math.max(text.lastIndexOf('.', span.at - 1), text.lastIndexOf('!', span.at - 1), text.lastIndexOf('?', span.at - 1), text.lastIndexOf('\n', span.at - 1)) + 1;
      const stop = text.slice(span.end).search(/[.!?\n]/), end = stop < 0 ? text.length : span.end + stop + (text[span.end + stop] === '\n' ? 0 : 1);
      if (spans.some(other => other !== span && other.item && other.at >= start && other.at < end)) {   // (a sentence that also holds a real path: only this part of it goes)
        const comma = Math.max(text.lastIndexOf(',', span.at), text.lastIndexOf(';', span.at));
        return { from: comma >= start ? comma : span.at, to: span.end, put: '' };
      }
      return { from: start, to: end, put: '' };
    });
    let out = '', from = 0;
    edits.sort((x, y) => x.from - y.from).forEach(edit => {
      if (edit.from < from) return;   // (inside a sentence that went already)
      out += text.slice(from, edit.from) + edit.put;
      if (edit.item && !paths.includes(edit.item)) paths.push(edit.item);
      from = edit.to;
    });
    out = (out + text.slice(from)).replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+([.,;!?])/g, '$1').replace(/^[ \t]+|[ \t]+$/gm, '').replace(/…\.(?=\s|$)/gu, '…');   // ("Colours and fonts…." ends on the item's own "…")
    return { text: spans.length ? out : String(answer || ''), paths };
  }
  /** An answer to a question about the editor with the menu path it needs (round 242): when it names none of `best` (the menu items that fit the question best, aiHelpItems), the first of them goes on its own line after it (a small model often names a menu item that does not exist, or the wrong one). */
  function aiWithMenuPath(answer, best) {
    const plain = text => String(text || '').toLowerCase().replace(/\s*(?:›|>|»)\s*/g, ' › ').replace(/\.\.\./g, '…').replace(/\s+/g, ' ').trim();
    const said = plain(answer);
    if (!best || !best.length || best.some(item => said.includes(plain(item.path)))) return answer;
    return String(answer || '').replace(/\s+$/, '') + '\n' + best[0].path;
  }
