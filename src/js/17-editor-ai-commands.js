//@ Section 17: the AI assistant's plain commands (round 255), the requests that need no model: courtesy alone ("thanks!", "ok, merci", "bedankt"), a slide deleted, hidden, shown again, duplicated, moved or opened ("Delete slide 4", "Hide the last slide", "Move slide 3 after slide 7", "Ga naar dia 5", "Duplique la diapositive 2"), a new slide of a layout ("Add a timeline slide": + New slide's search), proofreading asked for ("Proofread this slide"), and (round 258) Undo, a swap of two slides, hide, show and duplicate of several slides or of a slide twice, a slide moved to the front or back, an open by title; each change is one undo step, said in the panel with Undo.
//@ uses: aiSlideOfRequest, aiAsksDelete, aiIsQuestion, AI_SLIDE_WORD, AI_SLIDE_NUMBER, AI_ORDINAL_WORDS, AI_LAYOUT_NOUNS, aiFixLayoutTypos, editor (from 17-editor-ai-route, 17-editor-core-editor)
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
    if (called && !named) return null;   // (a title that reads as "new slide" is not found: never the open slide instead)
    if (named && called && !named.missing) {   // (a command takes a slide by its whole title only: "Pricing 2027" is not the slide Pricing)
      const bare = value => String(value || '').toLowerCase().replace(/\s+/g, ' ').replace(/^[\s"“”‘’'«»]+|[\s"“”‘’'«».!?]+$/gu, ''), asked = bare(text.slice(called.index + called[0].length)), slide = (slides || [])[named.number - 1] || {};
      if (asked !== bare(slide.title) && asked !== bare(slide.name)) return { number: 0, missing: true, name: asked };
      const same = slides.map((each, at) => (bare(each.title) === asked || bare(each.name) === asked ? at + 1 : 0)).filter(Boolean);
      if (same.length > 1) return Object.assign({}, named, { same, name: asked });   // (two slides of one title: a command that changes one asks which)
    }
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
    const made = (kind, found, extra) => (found ? Object.assign({ kind, slide: found.number, missing: !!found.missing, missingName: found.same ? '' : found.name || '' }, found.same ? { same: found.same, sameName: found.name } : {}, extra || {}) : null);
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
      const called = found && aiSlideRef('the slide called ' + found[1], list, current);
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
      if (first && second && !first.missing === !second.missing && first.number !== second.number) return made('swap', first, Object.assign({ second: second.number }, second.same ? { same: second.same, sameName: second.name } : {}));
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

