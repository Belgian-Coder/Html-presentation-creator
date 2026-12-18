//@ Section 17: the AI assistant's plain commands (round 255), the requests that need no model: courtesy alone ("thanks!", "ok, merci", "bedankt"), a slide deleted, hidden, shown again, duplicated, moved or opened ("Delete slide 4", "Hide the last slide", "Move slide 3 after slide 7", "Ga naar dia 5", "Duplique la diapositive 2"), a new slide of a layout ("Add a timeline slide": + New slide's search), proofreading asked for ("Proofread this slide"), and (round 258) Undo, a swap of two slides, hide, show and duplicate of several slides or of a slide twice, a slide moved to the front or back, an open by title; each change is one undo step, said in the panel with Undo.
//@ uses: toastGate, aiSlideOfRequest, aiAsksDelete, aiNewSlidePlace, aiIsQuestion, AI_SLIDE_WORD, AI_SLIDE_NUMBER, AI_ORDINAL_WORDS, AI_LAYOUT_NOUNS, aiFixLayoutTypos, aiAssistant, editor, editorLanguages, escapeHtml, ui, showToast (from 17-editor-ai-route, 17-editor-ai-requests, 17-editor-ai-assistant-panel, 17-editor-core-editor, 17-editor-languages, 03-helpers, 04-texts, 03c-interface)
//@ where: editor-only
  /* ---- Plain commands (pure helpers, unit-tested in tests/ai-255.test.mjs) ---- */
  /** The words a courtesy is made of, by kind (thanks, a greeting, an agreement), in English, Dutch and French. */
  const AI_COURTESY = {
    thanks: ['thank you(?: (?:so|very) much)?', 'thanks(?: (?:a lot|so much|again))?', 'many thanks', 'thx', 'ty', 'cheers', 'merci(?: (?:beaucoup|bien|encore))?', 'bedankt', 'dank (?:je|u)(?: wel)?', 'dankjewel', 'dankuwel', 'thank'],
    hello: ['hi', 'hello', 'hey', 'hallo', 'hoi', 'bonjour', 'bonsoir', 'salut', 'good (?:morning|afternoon|evening)', 'goedemorgen', 'goedemiddag', 'goedenavond'],
    ok: ['ok(?:ay)?', 'oké', 'oke', 'fine', 'good', 'great', 'nice', 'cool', 'perfect', 'awesome', 'super', 'top', 'prima', 'mooi', 'goed(?: zo)?', 'fijn', 'parfait', 'génial', 'genial', 'très bien', 'tres bien', 'bien', 'd[\'’]accord', 'yes', 'ja', 'oui', 'got it', 'all good', 'well done', 'that(?:[\'’]s| is) (?:great|good|perfect|fine|nice)'],
  };
  /** The kind of courtesy a request is when it is nothing more ("thanks!", "Great, thank you", "ok merci", "Bedankt!"): 'thanks', 'hello' or 'ok'; '' for anything else (answered without the model). */
  function aiCourtesy(request) {
    const text = String(request || '').toLowerCase().replace(/[^\p{L}\s'’-]+/gu, ' ').replace(/\s+/g, ' ').trim();
    if (!text || text.length > 60) return '';
    const words = kind => AI_COURTESY[kind].join('|'), any = Object.keys(AI_COURTESY).map(words).join('|');
    if (!new RegExp('^(?:(?:' + any + ')(?: |$))+$', 'u').test(text)) return '';
    return new RegExp('(?<![\\p{L}])(?:' + words('thanks') + ')(?![\\p{L}])', 'u').test(text) ? 'thanks' : new RegExp('^(?:' + words('hello') + ')(?![\\p{L}])', 'u').test(text) ? 'hello' : 'ok';
  }
  /** The slide that words naming one whole slide name ("slide 4", "the last slide", "this slide", "de laatste dia", "la diapositive dix-sept", "the slide called Pricing"): { number, missing, name }; null when the words name more than a slide or no slide word ("the title of slide 3", "slides 3 to 5", "it"). `current`: the number of the open slide. */
  function aiSlideRef(words, slides, current) {
    const text = String(words || '').replace(/[\s.!?]+$/u, '').trim().replace(new RegExp('((?<![\\p{L}])(?:' + AI_SLIDE_WORD + '))\\s+(?=["“‘«])', 'iu'), '$1 called ');   // (a bare quoted name, slide "Plan: Q3", is a name)
    const called = /(?<![\p{L}])(?:called|named|titled|with the title|met de (?:naam|titel)|genaamd|getiteld|die heet|intitulée|appelée|nommée|qui s['’]appelle)(?![\p{L}])/iu.exec(text);
    const head = (called ? text.slice(0, called.index) : text).trim();
    const place = '(?:current|open|huidige|open|last|first|final|closing|laatste|eerste|dernière|derniere|première|premiere|\\d{1,2}(?:st|nd|rd|th|e|de|ste|ème|eme)|' + Object.keys(AI_ORDINAL_WORDS).join('|') + ')\\s+';
    const ref = new RegExp('^(?:(?:the|this|that|de|deze|die|het|la|le|cette|cet|ce)\\s+|l[\'’]\\s*)?(?:' + place + ')?' + AI_SLIDE_WORD + '(?:' + AI_SLIDE_NUMBER + ')?(?:\\s+(?:actuelle|courante))?$', 'iu');
    if (!ref.test(head)) return null;
    const named = aiSlideOfRequest(text, slides);
    return named ? (named.range || named.list ? null : named) : { number: current || 0, missing: false };   // (no number: the open slide)
  }
  /** The place words of a move ("after slide 7", "to the end", "naar plaats 2", "avant la diapositive 1"): { after | before (a slide number), end, start, position }, or null. */
  function aiMoveWhere(word, rest, slides, current) {
    const how = String(word || '').toLowerCase().replace(/\s+/g, ' '), tail = String(rest || '').trim();
    if (/(?:end|bottom|back|einde|eind|achteraan|fin|queue|dernier)$/.test(how)) return { end: true };   // (round 258: "to the back", "achteraan")
    if (/(?:start|beginning|front|top|begin|vooraan|voorop|début|debut|tête|premier)$/.test(how)) return { start: true };
    const number = /^(?:(?:slide|dia|diapositive|place|spot|position|positie|plaats|number|nummer|numéro|numero)\s*)?#?\s*(\d{1,3})$/iu.exec(tail);
    if (/(?:position|place|spot|number|plaats|positie)$/.test(how) || /^(?:to|naar|à|a)$/.test(how)) return number ? { position: Number(number[1]) } : null;
    const ref = aiSlideRef(tail, slides, current);
    if (!ref || ref.missing) return null;
    return /^(?:after|behind|below|na|achter|onder|après|apres|derrière|derriere)$/.test(how) ? { after: ref.number } : { before: ref.number };
  }
  /** Where a slide moved from `from` goes (`where`: aiMoveWhere) in a talk of `count` slides: { before (the number of the slide it goes in front of, 0: the end), position (its number after the move) }; null when it would stay where it is.
      `lastTalk`: the number of the last slide that is no backup slide; "to the end" puts a talk slide there, in front of the backup slides. */
  function aiMoveTarget(from, where, count, lastTalk = count) {
    if (!where || where.after === from || where.before === from) return null;
    const order = Array.from({ length: count }, (unused, at) => at + 1).filter(number => number !== from);
    const at = where.end ? (from <= lastTalk ? order.filter(number => number <= lastTalk).length : order.length) : where.start ? 0 : where.position ? Math.min(Math.max(where.position, 1), count) - 1 : where.after ? order.indexOf(where.after) + 1 : order.indexOf(where.before);
    if (at < 0 || (where.after && at === 0)) return null;
    if (at + 1 === from) return null;   // (it is there already)
    return { before: at < order.length ? order[at] : 0, position: at + 1 };
  }
  /** The layout a request asks a NEW slide to have and nothing more ("Add a timeline slide", "Insert a slide with a comparison layout", "Voeg een tijdlijndia toe", "Ajoute une diapositive comparaison"), as + New slide's search words, or '' (a new slide with words of its own is the model's: "Add a slide about pricing"). */
  function aiNewLayoutAsked(request) {
    const text = aiFixLayoutTypos(String(request || '').trim());
    if (aiIsQuestion(text)) return '';   // (the pattern below holds the verb: "Voeg een tijdlijndia toe" is one word aiAsksNewSlide does not read)
    const columnWords = '(two|2|three|3|twee|drie|deux|trois)[-\\s]+(?:columns?|kolommen?|colonnes?)';   // ("two columns", "drie kolommen": also the layout nouns below)
    const noun = '(' + AI_LAYOUT_NOUNS + '|titles?|titel|titre|' + columnWords.replace('(two', '(?:two') + ')', place = '(?:\\s+(?:at\\s+the\\s+end|here|after\\s+(?:this(?:\\s+one|\\s+slide)?|slide\\s+\\d{1,3})|aan\\s+het\\s+einde|hier|na\\s+(?:deze(?:\\s+dia)?|dia\\s+\\d{1,3})|à\\s+la\\s+fin|ici|après\\s+(?:celle-ci|cette\\s+diapositive|la\\s+diapositive\\s+\\d{1,3})))?';
    const found = new RegExp('^\\W*(?:please\\s+)?(?:add|insert|create|make|voeg|maak|ajoute[rz]?|insère|insere[rz]?|crée|cree[rz]?)' + place + '\\s+(?:me\\s+)?(?:a|an|one|een|une?)\\s+(?:new\\s+|nieuwe\\s+|nouvelle\\s+|extra\\s+|other\\s+)?' +
      '(?:' + noun + '[-\\s]?(?:slide|dia)|(?:slide|dia|diapositive|diapo)\\s+(?:(?:with|using)\\s+(?:a|an|the)\\s+|met\\s+(?:een|de)\\s+|avec\\s+(?:une?|la|le)\\s+|de\\s+|en\\s+)?' + noun + '(?:\\s+(?:layout|lay-out|indeling|mise\\s+en\\s+page))?)' + place + '(?:\\s+(?:toe|in))?' + place + '\\W*$', 'iu').exec(text);
    if (!found) return '';
    if (found[2] && /^(?:titles?|titel|titre)$/i.test(found[2]) && /(?<![\p{L}])slide\s+titles?(?![\p{L}])/iu.test(text)) return '';   // (round 260: "Add a slide title" asks for words of a title, not a title slide)
    const words = (found[1] || found[2]).replace(/\s+/g, ' ').toLowerCase();
    const columns = new RegExp('^' + columnWords + '$').exec(words);   // (round 260: "a two column slide" searches the layout as + New slide names it)
    return columns ? ({ two: 'two columns', 2: 'two columns', twee: 'two columns', deux: 'two columns' }[columns[1]] || 'three columns') : /^(?:titles?|titel|titre)$/.test(words) ? 'title' : words;
  }
  /** Round 291: true when a request asks for a new slide and names nothing of it ("Add a slide", "Add a slide after this one", "Voeg een dia toe", "Ajoute une diapositive à la fin"): with no model, + New slide opens at that place. */
  function aiBareNewSlide(request) {
    const place = '(?:\\s+(?:at\\s+the\\s+end|here|after\\s+(?:this(?:\\s+one|\\s+slide)?|slide\\s+\\d{1,3}|the\\s+(?:last|current)(?:\\s+(?:one|slide))?)|aan\\s+het\\s+einde|hier|na\\s+(?:deze(?:\\s+dia)?|dia\\s+\\d{1,3})|à\\s+la\\s+fin|ici|après\\s+(?:celle-ci|cette\\s+diapositive|la\\s+diapositive\\s+\\d{1,3})))?';
    return new RegExp('^\\W*(?:(?:please|graag|svp)\\s+)?(?:add|insert|create|make|voeg|maak|ajoute[rz]?|insère|insere[rz]?|crée|cree[rz]?)' + place + '\\s+(?:me\\s+)?(?:(?:a|an|one|een|une?)\\s+)?(?:(?:new|nieuwe|nouvelle|extra|empty|blank|lege|another|andere|autre)\\s+)?(?:slide|dia|diapositive|diapo)(?:\\s+vide)?' + place + '(?:\\s+(?:toe|in))?' + place + '(?:\\s+(?:please|graag|svp))?[\\s.!]*$', 'iu').test(String(request || '').trim());
  }
  /** True when a request asks to proofread ("Proofread this slide", "Fix the typos", "Check the spelling", "Controleer de spelling", "Verbeter de spelfouten", "Corrige les fautes", "Relis cette diapositive"): only mistakes change, and no change is a fine answer. */
  function aiProofreadAsked(request) {
    const text = String(request || '');
    return !aiIsQuestion(text) && /(?<![\p{L}])(?:proof-?read\p{L}*|spell[-\s]?check\p{L}*|(?:check|fix|correct)\s+(?:the\s+|my\s+|any\s+)?(?:spelling|grammar|typos?|mistakes|errors)|spelfouten|taalfouten|tikfouten|typfouten|(?:controleer|verbeter|check)\s+(?:de\s+)?(?:spelling|grammatica|fouten|spelfouten|taalfouten)|nakijken\s+op\s+fouten|relis\p{L}*|relire|corrige[rz]?\s+(?:les\s+)?(?:fautes|erreurs|coquilles)|fautes\s+d['’]orthographe|vérifie[rz]?\s+(?:l['’]\s*)?orthographe|verifie[rz]?\s+(?:l['’]\s*)?orthographe)(?![\p{L}])/iu.test(text);
  }
  /** The verbs of each plain command, in English, Dutch and French ("show … again" and "sla … over" are patterns of their own in aiPlainCommand). */
  const AI_COMMAND_VERBS = {
    delete: 'delete|remove|verwijder|wis|supprime[rz]?|efface[rz]?',
    hide: 'hide|skip|verberg|verstop|masque[rz]?|cache[rz]?|saute[rz]?',
    show: 'unhide|unskip|réaffiche[rz]?|reaffiche[rz]?',
    duplicate: 'duplicate|copy|clone|dupliceer|kopieer|kopiëer|duplique[rz]?|copie[rz]?',
    goto: 'go\\s+(?:back\\s+)?to|goto|ga\\s+terug\\s+naar|retourne[rz]?\\s+(?:à|a)|jump\\s+to|open|show(?:\\s+me)?|ga\\s+naar|spring\\s+naar|toon(?:\\s+me)?|va\\s+(?:à|a)|aller\\s+(?:à|a)|ouvre[rz]?|affiche[rz]?|montre(?:-moi)?',
  };
  /** The numbers of "slides 3 to 5" or "slides 3 and 7" ([first, last] or a pair) as a list, 3 and more in a row from first to last; [] for a range of more than 60 slides. */
  function aiNumbersOf(named) {
    if (named.list) return named.list.slice();
    const first = named.range[0], last = named.range[1];
    return last - first < 60 ? Array.from({ length: last - first + 1 }, (unused, at) => first + at) : [];
  }
  /** The slides of a command as words for the panel ("slide 4", "slides 3 to 5", "slides 3 and 7", "slides 3, 5 and 8"). */
  function aiSlideNumbers(numbers) {
    const list = numbers || [];
    if (list.length < 2) return 'slide ' + (list[0] || '');
    const run = list.every((number, at) => at === 0 || number === list[at - 1] + 1);
    return 'slides ' + (run && list.length > 2 ? list[0] + ' to ' + list[list.length - 1] : list.length === 2 ? list[0] + ' and ' + list[1] : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1]);
  }
  /** How many copies a duplicate asks for at the end of its words ("twice", "three times", "tweemaal", "drie keer", "deux fois"): { words (the request without it), times }, or { words, times: 1 } when it names none; times: 0 when it asks for more than 10. */
  function aiCopiesAsked(words) {
    const count = Object.assign({ one: 1, once: 1, een: 1, twice: 2, tweemaal: 2, thrice: 3, driemaal: 3 }, AI_NUMBER_WORDS);   // (the shared number words, and the once/twice words of a copy count)
    const found = /\s+(?:(\d{1,3}|[\p{L}]+)\s*(?:x|times?|keer|maal|fois)|(twice|thrice|tweemaal|driemaal))$/iu.exec(String(words || ''));
    if (!found) return { words, times: 1 };
    const word = (found[1] || found[2]).toLowerCase(), times = /^\d+$/.test(word) ? Number(word) : count[word];
    if (!times) return { words, times: 1 };
    return { words: String(words).slice(0, found.index), times: times > 10 ? 0 : times };
  }
  /** A plain command (round 255): { kind ('delete', 'hide', 'show', 'duplicate', 'goto', 'move', 'newLayout'; round 258 also 'undo' and 'swap'), slide (its number; the first missing one when missing), missing, where (a move: aiMoveWhere), layout (a new slide's search words),
      round 258: slides (the numbers of "slides 3 to 5" or "slides 3 and 7": hide, show, duplicate), times (copies a duplicate makes), second (the other slide of a swap) }, or null when the request needs the model. `slides`: [{ name, title, backup }]; `current`: the number of the open slide. */
  function aiPlainCommand(request, slides, current, themes, side) {
    const text = aiCommandAlias(String(request || '').trim()), list = slides || [];   // (round 269: "Maak dia 4 zichtbaar" and the like are read as the command they mean)
    if (!text || aiIsQuestion(text)) return null;
    const lead = '^[^\\p{L}\\p{N}]*(?:(?:please|pls|graag|svp|can\\s+you|could\\s+you|kun\\s+je|kan\\s+je|wil\\s+je|peux-tu|pouvez-vous)\\s+)?', tail = '(?:\\s+(?:in|from|during|uit|tijdens)\\s+(?:the|my|de|het)\\s+(?:talk|presentation|show|deck|presentatie))?(?:\\s+(?:please|graag|svp|alsjeblieft|s[\'’]il\\s+(?:te|vous)\\s+pla[iî]t))?[\\s.!?]*$';
    const layout = aiNewLayoutAsked(text);
    if (layout) return { kind: 'newLayout', layout, slide: 0, missing: false };
    const edit = aiEditCommand(text, list, current, themes, side);   // (round 262: rename a slide, change the theme, add a note, set a time: see 17-editor-ai-commands-2)
    if (edit) return edit;
    if (new RegExp(lead + '(?:undo|revert|ongedaan(?:\\s+maken)?|maak\\s+(?:(?:dat|het|dit)\\s+)?ongedaan|annule[rz]?|annuleer|défais|défaire|defais|defaire|take\\s+(?:that|it)\\s+back|zet\\s+(?:dat|het)\\s+terug)(?:\\s+(?:that|this|it|the\\s+last\\s+(?:change|step|action)|dat|dit|het|de\\s+laatste\\s+(?:wijziging|stap|actie)|ça|cela|ceci|le\\s+dernier\\s+(?:changement|pas)|la\\s+dernière\\s+(?:modification|action)))?' + tail, 'iu').test(text)) return { kind: 'undo', slide: 0, missing: false, missingName: '' };   // (round 258: the last change of the panel, taken back)
    if (new RegExp(lead + '(?:redo|re-do|do\\s+(?:that|it)\\s+again|opnieuw\\s+(?:doen|uitvoeren)|herhaal|doe\\s+(?:dat|het)\\s+opnieuw|rétablis|retablis|rétablir|retablir|refais|refaire)(?:\\s+(?:that|this|it|dat|dit|het|ça|cela))?' + tail, 'iu').test(text)) return { kind: 'redo', slide: 0, missing: false, missingName: '' };   // (round 291: the step Undo took back, done again)
    const everyHidden = new RegExp(lead + '(?:(?:show|toon|affiche[rz]?|montre[rz]?|put)\\s+(?:me\\s+)?(?:all|every|alle|toutes?|tous)\\s+(?:the\\s+|de\\s+|les\\s+)?(?:(?:hidden|skipped|verborgen|overgeslagen|masquée?s|cachée?s)\\s+(?:slides|dia[\'’]?s|diapositives|diapos)|(?:slides|dia[\'’]?s|diapositives|diapos)\\s+(?:hidden|skipped|verborgen|overgeslagen|masquée?s|cachée?s))|(?:unhide|unskip|réaffiche[rz]?|reaffiche[rz]?)\\s+(?:all|every|alle|toutes?|tous)(?:\\s+(?:the|de|les))?(?:\\s+(?:hidden|skipped|verborgen|masquées|cachées))?(?:\\s+(?:slides|dia[\'’]?s|diapositives|diapos))?)' + tail, 'iu').test(text);
    if (everyHidden) return { kind: 'show', slide: 0, missing: false, missingName: '', all: true };   // (round 260: "Show all hidden slides": the slides the talk skips, found when it runs)
    const ref = words => aiSlideRef(words, list, current);
    const made = (kind, found, extra) => (found ? Object.assign({ kind, slide: found.number, missing: !!found.missing, missingName: found.name || '' }, extra || {}) : null);
    /* several slides ("slides 3 to 5", "slides 3 and 7", "dia 4 tot en met 6"): { number, missing, numbers }, or null */
    const many = words => {
      const clean = String(words || '').replace(/[\s.!?]+$/u, '').trim();
      if (!new RegExp('^(?:(?:the|de|les)\\s+)?(?:slides?|dia[\'’]?s|dia|diapositives?|diapos?|folien?)\\s*#?\\d{1,3}(?:\\s*,\\s*#?\\d{1,3})*\\s*(?:to|through|thru|-|–|,|and|&|tot(?:\\s+en\\s+met)?|t/m|en|à|et|bis|und)\\s*(?:(?:slides?|dia|diapositives?)\\s*)?#?\\d{1,3}$', 'iu').test(clean)) return null;
      const named = aiSlideOfRequest(clean.replace(/^(?:the|de|les)\s+/iu, ''), list), numbers = named && (named.range || named.list) ? aiNumbersOf(named) : [];
      if (!numbers.length) return null;
      const gone = numbers.find(number => number > list.length);
      return { number: gone || numbers[0], missing: !!gone, numbers };
    };
    /* a slide by its title: "the pricing slide" (the lookup of "the slide called Pricing") */
    const titled = words => {
      const found = /^(?:(?:the|de|het|la|le|l['’])\s*)?(.+?)\s+(?:slide|dia|diapositive|diapo|folie)[\s.!?]*$/iu.exec(String(words || '').trim());
      const called = found && aiSlideOfRequest('the slide called ' + found[1], list);
      return called && !called.missing && called.number ? called : null;
    };
    const again = new RegExp(lead + '(?:show|toon|affiche[rz]?|montre[rz]?|put)\\s+(.+?)\\s+(?:again|back(?:\\s+in)?|weer|opnieuw|terug|à\\s+nouveau|de\\s+nouveau)' + tail, 'iu').exec(text);
    const manyMade = (kind, words) => { const group = many(words); return group ? made(kind, group, { slides: group.numbers }) : null; };   // (hide or show of several slides)
    if (again) { const found = manyMade('show', again[1]) || made('show', ref(again[1])); if (found) return found; }
    const skip = new RegExp(lead + 'sla\\s+(.+?)\\s+over' + tail, 'iu').exec(text);
    if (skip) { const found = manyMade('hide', skip[1]) || made('hide', ref(skip[1])); if (found) return found; }
    const swap = new RegExp(lead + '(?:swap|switch|exchange|wissel|verwissel|ruil|échange[rz]?|echange[rz]?|permute[rz]?|inverse[rz]?)\\s+(.+?)\\s+(?:and|with|en|met|et|avec|&)\\s+(.+?)(?:\\s+(?:around|om|round|about))?' + tail, 'iu').exec(text);
    if (swap) {
      const first = ref(swap[1]) || ref('slide ' + swap[1].replace(/^(?:(?:the|de|les)\s+)?(?:slides?|diapositives?|diapos?|dia['’]?s|dia)\s*/iu, '')), second = ref(swap[2]) || (/^#?\d{1,3}$/.test(swap[2].trim()) ? ref('slide ' + swap[2].trim().replace('#', '')) : null);
      if (first && second && !first.missing === !second.missing && first.number !== second.number) return made('swap', first, { second: second.number });
      if (first && second && (first.missing || second.missing)) { const gone = first.missing ? first : second; return made('swap', gone, { second: 0 }); }
    }
    const move = new RegExp(lead + '(?:move|put|verplaats|zet|déplace[rz]?|deplace[rz]?|mets|mettre)\\s+(.+?)\\s+(after|behind|below|before|above|(?:to\\s+(?:the\\s+)?|naar\\s+(?:het\\s+)?)(?:end|bottom|start|beginning|front|top|back|einde|eind|begin)|to\\s+(?:position|place|spot|number)|(?:(?:helemaal|allemaal)\\s+)?(?:vooraan|achteraan|voorop)|en\\s+(?:tête|queue|premier|dernier)|to|na|achter|onder|voor|boven|naar\\s+(?:plaats|positie)|naar|après|apres|derrière|derriere|avant|à\\s+la\\s+fin|a\\s+la\\s+fin|au\\s+(?:début|debut)|en\\s+(?:position|place)|à\\s+la\\s+(?:position|place)|à|a)(?:\\s+(.+?))?' + tail, 'iu').exec(text);
    if (move && ref(move[1])) {
      const what = ref(move[1]), where = aiMoveWhere(move[2], move[3], list, current);
      if (where || what.missing) return made('move', what, { where });
    }
    for (const kind of Object.keys(AI_COMMAND_VERBS)) {
      const found = new RegExp(lead + '(?:' + AI_COMMAND_VERBS[kind] + ')\\s+(.+?)' + tail, 'iu').exec(text);
      if (!found) continue;
      const copies = kind === 'duplicate' ? aiCopiesAsked(found[1]) : { words: found[1], times: 1 }, group = ['hide', 'show', 'duplicate'].includes(kind) ? many(copies.words) : null;
      const one = group ? null : ref(copies.words) || (kind === 'goto' ? titled(copies.words) : null);
      if (!group && !one) continue;
      if (kind === 'delete' && !aiAsksDelete(text)) continue;   // (aiAsksDelete's rule: only a whole slide is deleted)
      if (kind === 'duplicate' && !copies.times) return null;   // (more than 10 copies: not a plain command)
      const shows = kind === 'goto' && new RegExp(lead + '(?:show|toon|affiche[rz]?|montre)\\s+(?!me(?![\\p{L}])|moi(?![\\p{L}])|mij(?![\\p{L}]))', 'iu').test(text);   // (round 260: "Show this slide" on a hidden slide puts it back in the talk)
      return made(kind, group || one, Object.assign(group ? { slides: group.numbers } : {}, kind === 'duplicate' ? { times: copies.times } : {}, shows ? { shows: true } : {}));
    }
    return null;
  }

  /* ---- Running a plain command ---- */
  const aiCommands = {
    last: null,   // { step, text }: the newest change a plain command made (what "undo" takes back)
    steps: [],   // round 291: every change the plain commands made, oldest first: a second "undo" takes back the one before
    /** Runs the plain command of `route` (route.command) in the editor: one undo step, said in the panel's status line with an Undo button; nothing is asked of the model. */
    run(route, run) {
      toastGate.quiet = true; toastGate.last = '';   // (E7, round 257: the panel's status line and Undo say it; no second message over the slide)
      let work = null;
      try { work = this.runCommand(route, run); } finally { if (!work || !work.then) toastGate.quiet = false; }
      if (work && work.then) work.then(() => { toastGate.quiet = false; }, () => { toastGate.quiet = false; });   // (round 262: a theme change waits for its fade)
    },
    /** The work of run. */
    runCommand(route, run) {
      const scenes = editor.modelScenes(), opened = scenes[route.command.slide - 1] || editor.selected;
      const command = route.command.shows && opened && opened.hasAttribute('data-skip') ? Object.assign({}, route.command, { kind: 'show' }) : route.command;   // (round 260: "Show this slide" on a hidden slide shows it again)
      if (command.all) command.slides = scenes.map((each, at) => (each.hasAttribute('data-skip') ? at + 1 : 0)).filter(Boolean);   // ("Show all hidden slides": the hidden ones now)
      if (command.all && !command.slides.length) { run.say(ui('ai.cmdNoneHidden')); return; }
      const scene = command.all ? scenes[command.slides[0] - 1] : opened;
      const before = { length: editor.history.length, last: editor.history[editor.history.length - 1] };   // (done offers Undo only when this command added a step)
      const number = scenes.indexOf(scene) + 1, title = () => editorLanguages.headingOf(scene) || editorLanguages.titleOf(scene) || scene.getAttribute('data-name');
      if (command.kind === 'newLayout') return this.newSlide(command, route, run);
      if (command.kind === 'undo') return this.undoLast(run);
      if (command.kind === 'redo') return this.redoLast(run);
      if (!scene) return;
      if (['rename', 'theme', 'note', 'time', 'textSize'].includes(command.kind)) return aiEditRun.run(command, scene, number, run, before, this);   // (round 262)
      if (command.kind === 'goto') { editor.select(scene); run.say(ui('ai.slideOpened', { number, title: title() })); return; }
      if (command.kind === 'delete') {
        if (scenes.length < 2) { run.say(ui('editor.lastSlideStays')); return; }
        const name = title();
        editor.slidePicks = null; editor.select(scene); editor.deleteSlide();
        this.done(run, ui('ai.cmdDeleted', { number, title: name }), before);
        return;
      }
      if (command.kind === 'hide' || command.kind === 'show') {
        const hide = command.kind === 'hide', targets = (command.slides || [command.slide]).map(number => scenes[number - 1]).filter(Boolean), several = targets.length > 1, changing = targets.filter(each => each.hasAttribute('data-skip') !== hide);
        const words = aiSlideNumbers(command.slides || [number]);
        if (!changing.length) { editor.select(targets[0] || scene); run.say(several ? ui(hide ? 'ai.cmdHiddenAlreadyMany' : 'ai.cmdShownAlreadyMany', { slides: words }) : ui(hide ? 'ai.cmdHiddenAlready' : 'ai.cmdShownAlready', { number, title: title() })); return; }
        if (hide && !aiShownAfterHide(scenes, changing)) { editor.select(targets[0] || scene); run.say(ui('ai.cmdHideLastShown')); return; }   // (round 295: the talk keeps a slide to present)
        const label = editor.nextLabel;
        editor.nextLabel = ui(hide ? 'editor.slideSkip' : 'ai.historyShowSlide');
        try { editor.edit(() => changing.forEach(each => { each.toggleAttribute('data-skip', hide); editor.changedNodes.add(each); }), { node: changing[0] }); } finally { editor.nextLabel = label; }   // (round 258: every slide of "slides 3 to 5" in one undo step)
        editor.select(targets[0] || scene); editor.renderAll();
        this.done(run, several ? ui(hide ? 'ai.cmdHiddenMany' : 'ai.cmdShownMany', { slides: words }) : ui(hide ? 'ai.cmdHidden' : 'ai.cmdShown', { number, title: title() }), before);
        return;
      }
      if (command.kind === 'duplicate') {
        const sources = (command.slides || [command.slide]).map(each => scenes[each - 1]).filter(Boolean), times = command.times || 1;
        if (sources.length * times > 30) { run.say(ui('ai.cmdTooManyCopies', { count: sources.length * times })); return; }   // (round 258: at most 30 copies in one step)
        editor.slidePicks = null; editor.select(sources[0] || scene);
        if (sources.length < 2 && times < 2) { editor.duplicateSlide(false); this.done(run, ui('ai.cmdDuplicated', { number, copy: editor.modelScenes().indexOf(editor.selected) + 1 }), before); return; }
        let first = null, count = 0;
        const label = editor.nextLabel;
        editor.nextLabel = ui('editor.historyDuplicateSlides', { count: sources.length * times });
        try {
          editor.edit(() => { let after = sources[sources.length - 1]; sources.forEach(source => { for (let again = 0; again < times; again++) { after = editor.insertSlide(source, after); first = first || after; count++; editor.changedNodes.add(after); } }); }, { render: false });   // (round 258: several slides, or a slide twice: copies after the last one, one undo step)
        } finally { editor.nextLabel = label; }
        editor.stepAt(first); editor.select(first);
        this.done(run, ui('ai.cmdDuplicatedMany', { count, slides: aiSlideNumbers(command.slides || [number]), copy: editor.modelScenes().indexOf(first) + 1 }), before);
        return;
      }
      if (command.kind === 'swap') { this.swap(scene, scenes[command.second - 1], run, before); return; }
      if (command.kind === 'move') {
        const target = aiMoveTarget(number, command.where, scenes.length, scenes.reduce((last, each, at) => (each.hasAttribute('data-backup') ? last : at + 1), 0) || scenes.length);
        if (!target) { editor.select(scene); run.say(ui(command.where ? 'ai.cmdNoMove' : 'ai.cmdMoveWhere', { number })); return; }
        editor.moveSlide(scene, target.before ? scenes[target.before - 1] : null);
        editor.select(scene);
        this.done(run, ui('ai.cmdMoved', { number, position: editor.modelScenes().indexOf(scene) + 1, title: title() }), before);
      }
    },
    /** Undo (round 258): takes back the newest change a plain command made when nothing came after it (else says so, and changes nothing), or presses the newest Undo the panel still lists when no plain command is left to undo; success is said only when the step really went.
        Round 291: the changes are a stack (`steps`): "undo" again takes back the change before, as long as it is the editor's newest step. */
    undoLast(run) {
      const stack = (this.steps || []).filter(entry => editor.history.includes(entry.step));
      if (this.last && editor.history.includes(this.last.step) && !stack.some(entry => entry.step === this.last.step)) stack.push(this.last);
      this.steps = stack; this.last = stack[stack.length - 1] || null;   // (already taken back, by Ctrl+Z or the line's Undo: gone from the stack)
      const last = this.last;
      if (last) {
        if (editor.history[editor.history.length - 1] !== last.step) { run.say(ui('ai.cmdUndoLater')); return; }   // (never take back an older change silently)
        stack.pop(); this.last = stack[stack.length - 1] || null; editor.undo();
        run.say(editor.history.includes(last.step) ? ui('ai.cmdUndoLater') : ui('ai.cmdUndone', { text: last.text }));
        return;
      }
      const buttons = this.panelUndoButtons(), button = buttons[buttons.length - 1];
      if (button) { button.click(); run.say(button.isConnected ? ui('ai.cmdUndoLater') : ui('ai.cmdUndoneLast')); return; }   // (a button that stays was refused)
      run.say(ui('ai.cmdNothingToUndo'));
    },
    /** Redo (round 291): the step Undo took back last is done again (Edit › Redo), said in the panel; a plain command's step comes back on the stack, so "undo" takes it back again. */
    redoLast(run) {
      if (!editor.future.length) { run.say(ui('ai.cmdNothingToRedo')); return; }
      editor.redo();
      const step = editor.history[editor.history.length - 1];
      const said = toastGate.last || ui('ai.cmdRedone'), prefix = ui('editor.redid', { what: '' });
      run.say(said);
      if (step) this.keepStep({ step, text: said.startsWith(prefix) ? said.slice(prefix.length) : said });   // (G9: "undo" then says "Undone: Hid slide 3", never "Undone: Done again: …"; round 293: the same pruning and limit as every command)
      this.clearAsk();   // (round 293: done, as a command that changed slides: a second Enter must not run it again)
    },
    /** Round 293: one change of a command kept for "undo": the steps the editor no longer has go, at most 50 stay; it is the newest. */
    keepStep(entry) {
      this.last = entry;
      this.steps = (this.steps || []).filter(each => editor.history.includes(each.step)).concat(entry).slice(-50);
    },
    /** Empties the ask field (and its live line) once a command is done. */
    clearAsk() {
      const ask = aiAssistant.panel && aiAssistant.panel.querySelector('textarea');
      if (ask && ask.value) { ask.value = ''; ask.dispatchEvent(new Event('input', { bubbles: true })); }
    },
    /** The Undo buttons of the panel that still work, oldest first. */
    panelUndoButtons() { return aiAssistant.panel ? Array.from(aiAssistant.panel.querySelectorAll('[data-ai-command-undo], [data-ai-undo]')).filter(button => !button.disabled && !button.hidden) : []; },
    /** Swaps two slides in one undo step: the later one goes in front of the earlier, the earlier in front of the slide that came after the later. */
    swap(one, other, run, before) {
      if (!one || !other || one === other) { run.say(ui('ai.cmdNothing')); return; }
      const scenes = editor.modelScenes(), early = scenes.indexOf(one) < scenes.indexOf(other) ? one : other, late = early === one ? other : one, next = scenes[scenes.indexOf(late) + 1] || null;
      const put = (scene, target) => {   // (as Move does: the slide goes before the blank lines that lead to the anchor)
        const banner = editor.detachSlide(scene);
        let anchor = target ? (slideBannerOf(target) || target) : editor.endOfSlidesMarker();
        while (anchor && anchor.previousSibling && anchor.previousSibling.nodeType === Node.TEXT_NODE && !anchor.previousSibling.textContent.trim()) anchor = anchor.previousSibling;
        placeSlide(editor.modelStage(), scene, anchor, banner);
      };
      const label = editor.nextLabel, numbers = [scenes.indexOf(one) + 1, scenes.indexOf(other) + 1];
      editor.nextLabel = ui('ai.historySwapSlides');
      try { editor.edit(() => { put(late, early); put(early, next); editor.changedNodes.add(early); editor.changedNodes.add(late); }, { node: early }); } finally { editor.nextLabel = label; }
      editor.select(one);
      this.done(run, ui('ai.cmdSwapped', { number: numbers[0], second: numbers[1] }), before);
    },
    /** A new slide of a layout: + New slide opens with the layout searched for, at the place the request names (the end, after slide N, or after the open slide). */
    newSlide(command, route, run) {
      const scenes = editor.modelScenes(), place = route.place || aiNewSlidePlace(run.request) || null;
      const talk = scenes.filter(scene => !scene.hasAttribute('data-backup')), after = !place || place.here ? editor.selected : place.end ? talk[talk.length - 1] || scenes[scenes.length - 1] : scenes[place.after - 1] || editor.selected;
      editor.openTemplateDialog(false);
      editor.addGap = { after, newChapter: false };   // (after the window opened: opening it ends an older gap)
      const input = editor.element && editor.element.querySelector('.editor-dialog .layout-find');
      if (input && command.layout) { input.value = command.layout; input.dispatchEvent(new Event('input', { bubbles: true })); input.focus({ preventScroll: true }); }
      run.say(command.layout ? ui('ai.newLayoutSearched', { layout: command.layout, number: scenes.indexOf(after) + 1 }) : ui('ai.newSlideOpened', { number: scenes.indexOf(after) + 1 }));   // (round 291: "Add a slide" with no model: + New slide, a layout to pick)
    },
    /** Says what a command did in the status line, with an Undo button that takes back exactly that step (and says so); `before` ({ length, last }: the history before the command): no Undo when the command added no step. */
    done(run, text, before) {
      const step = editor.history[editor.history.length - 1], log = aiAssistant.panel && aiAssistant.panel.querySelector('.ai-log');
      const changed = !!step && !(before && editor.history.length <= before.length && step === before.last);
      run.say(changed ? text : toastGate.last ? ui('ai.cmdNothingWhy', { reason: toastGate.last }) : ui('ai.cmdNothing'));   // (a refusal toast was held back: nothing changed, and it says why)
      if (!log || !changed) return;
      const status = aiAssistant.panel.querySelector('.ai-progress'); if (status) status.classList.add('is-echoed');   // (round 267: the conversation line says it with Undo: the status line is then only for screen readers)
      this.keepStep({ step, text });   // (round 258: "undo" in the ask box takes back this step: the panel's own lines are cleared at every question; round 291: and the one before, at a second "undo")
      this.clearAsk();   // (E1, round 257: a command that changed slides is done: a second Enter must not run it again on another slide)
      const line = document.createElement('li');
      line.className = 'ai-command-done';
      line.innerHTML = '<span></span> <button type="button" data-ai-command-undo>' + escapeHtml(ui('toast.undoAction')) + '</button>';
      line.querySelector('span').textContent = text;
      line.querySelector('button').addEventListener('click', event => {
        if (editor.history[editor.history.length - 1] !== step) { showToast(ui('ai.cmdUndoLater')); return; }
        editor.undo();
        this.steps = (this.steps || []).filter(entry => entry.step !== step);
        if (this.last && this.last.step === step) this.last = this.steps[this.steps.length - 1] || null;
        event.currentTarget.remove();
        line.querySelector('span').textContent = ui('ai.cmdUndone', { text });
        aiAssistant.panel.querySelector('textarea').focus({ preventScroll: true });   // (the button went: the keyboard goes to the ask field)
      });
      log.appendChild(line);
    },
  };
