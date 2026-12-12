//@ Section 17: the AI assistant's request helpers (round 233): what a request asks for (the kinds of change, its language, a question, ideas, shorter, every text, the length kept, a timing plan's total), the planned times made to add up, an answer as lines, and the menu items that may answer a question.
//@ uses: AI_ASSISTANT_ACTIONS (from 17-editor-ai-assistant)
//@ where: editor-only
  /* ---- Reading a request (pure helpers, unit-tested in tests/ai-assistant-tune.test.mjs) ---- */
  /** The total time a request asks for, in seconds ("a 10-minute talk", "10 minuten", "15 minutes", "90 seconds"), or 0. */
  function aiTotalSeconds(request) {
    const text = String(request || '').toLowerCase();
    const minutes = /(\d+(?:[.,]\d+)?)\s*-?\s*(?:minutes?|minuten|minuut|min\b)/u.exec(text);
    if (minutes) return Math.round(parseFloat(minutes[1].replace(',', '.')) * 60);
    const seconds = /(\d+)\s*-?\s*(?:seconds|seconden|secondes)\b/u.exec(text);
    return seconds && Number(seconds[1]) >= 60 ? Number(seconds[1]) : 0;
  }
  /** The planned times scaled so they add up to `total` (rounded to 5 s, at least 5 s each): [{ slide, seconds }] in the same order. */
  function aiScaleTimes(times, total) {
    const sum = times.reduce((all, item) => all + item.seconds, 0);
    if (!total || !sum) return times;
    const scaled = times.map(item => Object.assign({}, item, { seconds: Math.max(5, Math.round(item.seconds * total / sum / 5) * 5) }));
    let left = total - scaled.reduce((all, item) => all + item.seconds, 0);
    for (let at = 0; left !== 0 && at < scaled.length * 4; at++) {   // (the rounding off spread over the slides, 5 s at a time)
      const item = scaled[at % scaled.length], by = left > 0 ? 5 : -5;
      if (item.seconds + by >= 5 && Math.abs(left) >= 5) { item.seconds += by; left -= by; } else if (Math.abs(left) < 5) { item.seconds += left; left = 0; }
    }
    return scaled;
  }
  /** The language a request is written in, by its little words: 'nl', 'fr', 'en', or '' when it cannot tell. */
  function aiRequestLanguage(request) {
    const words = String(request || '').toLowerCase().match(/[\p{L}’']+/gu) || [];
    const lists = { en: ['the', 'this', 'and', 'of', 'to', 'make', 'a', 'it', 'for', 'with', 'my', 'how', 'do', 'i', 'add', 'give', 'me', 'write', 'one', 'more', 'every', 'slide', 'is', 'can', 'you', 'what', 'on', 'in'],
      nl: ['de', 'het', 'een', 'en', 'van', 'deze', 'dit', 'maak', 'voor', 'met', 'mijn', 'hoe', 'ik', 'voeg', 'toe', 'geef', 'schrijf', 'nog', 'elke', 'dia', 'is', 'kan', 'je', 'wat', 'op', 'naar', 'niet', 'tekst', 'zet', 'bij'],
      fr: ['le', 'la', 'les', 'un', 'une', 'et', 'de', 'des', 'cette', 'ce', 'rends', 'pour', 'avec', 'mon', 'ma', 'mes', 'comment', 'je', 'ajoute', 'donne', 'écris', 'chaque', 'diapositive', 'est', 'texte', 'du', 'au', 'plus', 'où', 'qu’il', 'fais'] };
    const score = Object.fromEntries(Object.entries(lists).map(([code, list]) => [code, words.filter(word => list.includes(word)).length]));
    score.fr += (String(request).match(/[àâçéèêëîïôûùœ]/gi) || []).length * 0.5;
    const best = Object.entries(score).sort((x, y) => y[1] - x[1]);
    return best[0][1] > 0 && best[0][1] > best[1][1] ? best[0][0] : '';
  }
  /** True when a request is about the planned time of slides ("timing plan", "tijdsplan", "minutage", "planned time"). */
  function aiAsksTiming(request) { return /(?<![\p{L}])(?:timing|time plan|planned time|how long|tijdsplan|tijd|geplande|minutage|durée|temps|duur)(?![\p{L}])/iu.test(String(request || '')); }
  /** An answer as lines: its own lines, else its numbered points ("1. … 2. …") one a line. */
  function aiAnswerLines(text) {
    const lines = String(text || '').split(/\n+/).map(line => line.trim()).filter(Boolean);
    if (lines.length > 1) return lines;
    const numbered = String(text || '').split(/(?=(?<![\p{N}])\d{1,2}[.)]\s*\p{Lu})/u).map(line => line.trim()).filter(Boolean);
    if (numbered.length > 1) return numbered;
    return String(text || '').split(/[,;•]\s+(?=\p{Lu}[^,;:]{1,50}:)/u).map(line => line.trim()).filter(Boolean);   // ("Title: point, Title: point")
  }
  /** The kinds of action a request may need, from its words (English, Dutch, French): a rewrite always; notes, a planned time, click steps, a new point or slide only when the words ask for them; nothing for a question. */
  function aiActionsFor(request, scope) {
    const text = String(request || '').toLowerCase(), has = pattern => new RegExp('(?<![\\p{L}])(?:' + pattern + ')', 'iu').test(text);
    if (aiIsQuestion(text) || aiWantsIdeas(text)) return [];
    const kinds = [];
    if (has('notes?|notities|notitie|sprekersnotities|orateur|say|zeggen|dire|script')) kinds.push('setNotes');
    if (aiAsksTiming(text) || /\d+\s*-?\s*(?:seconds?|seconden|secondes|sec|minutes?|minuten|min)(?![\p{L}])/iu.test(text)) kinds.push('setTime');
    if (has('click|klik|clic|appear|verschijn|apparai|affiche|toon|show|effect|effet|animat|one by one|één voor één|un par un|reveal')) kinds.push('setClick');
    if (has('add|voeg|ajoute|extra|another|nog een|one more|un autre|une autre|de plus') && (has('list|lijst|liste|points?|punt|items?|bullets?|opsomming') || !has('slides?|dia|diapositives?'))) kinds.push('addPoint');   // (one more point: not when a new slide is meant)
    if (scope !== 'selection' && has('add|new|nieuwe?|nouvelle|voeg|ajoute|create|maak|crée|make|fais') && has('slides?|dia|dia\'s|diapositives?')) kinds.push('addSlide', 'suggestChart');
    if (scope !== 'selection' && has('chart|grafiek|graphique|diagram')) kinds.push('suggestChart');
    if (scope !== 'selection' && has('move|order|verplaats|volgorde|déplace|ordre')) kinds.push('reorder');
    if (scope !== 'selection' && has('split|splits|verdeel|divise|sépare|two slides|twee dia|deux diapositives')) kinds.push('splitSlide');
    if (has('translat|vertaal|tradu')) kinds.push('translate');
    if (!kinds.length || has('rewrit|herschrijf|réécri|short|kort|court|long|lang|words?|woord|mots?|texts?|tekst|texte|friendl|vriendelijk|aimable|clear|duidelijk|clair|simpl|eenvoud|chang|verander|improv|verbeter|amélior|title|titel|titre|fix|correct|punch|krachtig')) kinds.unshift('rewrite');   // (new words: asked for, or nothing else was)
    return Array.from(new Set(kinds));
  }
  /** True when a request asks for ideas (they are listed in the answer, nothing on the slides changes). */
  function aiWantsIdeas(request) { return /(?<![\p{L}])(?:ideas|ideeën|idees|idées|brainstorm\p{L}*|bedenk)(?![\p{L}])/iu.test(String(request || '')); }   // (plural: "une idée reçue" is a belief, not a request for ideas)
  /** True when a request asks for fewer words ("shorter", "korter", "plus court"). */
  function aiWantsShorter(request) { return /(?<![\p{L}])(?:short(?:er|en)|korter|inkorten|plus courte?s?|raccourci\p{L}*|concise|beknopter)(?![\p{L}])/iu.test(String(request || '')); }
  /** True when a request is about every text of the slide ("every text", "elke tekst", "chaque texte", "all the texts"). */
  function aiWantsEvery(request) { return /(?<![\p{L}])(?:every|each|all(?: the)?|elke|iedere|alle|chaque|tous les|toutes les)\s+(?:texts?|teksten|tekst|textes?|points?|punten)(?![\p{L}])/iu.test(String(request || '')); }
  /** True when a request asks to keep the length ("as short as now", "niet langer", "pas plus long", "within the limits"). */
  function aiKeepsLength(request) { return /(?:as short as|no longer|not longer|same length|even kort|niet langer|zo kort|aussi court|pas plus long|même longueur|within the)/iu.test(String(request || '')); }
  /** True when a request is a question about how to do something (it gets an answer, not a change). */
  function aiIsQuestion(request) {
    return /^\s*(?:how|where|what|which|why|can i|could i|is there|hoe|waar|wat|welke|waarom|kan ik|comment|où|ou est|quel\p{L}*|pourquoi|est-ce)(?![\p{L}])/iu.test(String(request || '')) && !/(?<![\p{L}])(?:give|geef|donne|bedenk|suggest)(?![\p{L}])/iu.test(String(request || ''));
  }
  /** Words of a request in another language, with the English words the menus use (a small list for finding menu items). */
  const AI_HELP_WORDS = { versie: 'version', oudere: 'earlier', ancienne: 'earlier', vorige: 'earlier', précédente: 'earlier', vertaal: 'translate', vertalen: 'translate', traduire: 'translate', traduis: 'translate', thema: 'theme', thème: 'theme',
    kleur: 'colour', kleuren: 'colours', couleur: 'colour', couleurs: 'colours', afdrukken: 'print', printen: 'print', imprimer: 'print', opslaan: 'save', bewaren: 'save', enregistrer: 'save', notities: 'notes', dia: 'slide', "dia's": 'slides', diapositive: 'slide', diapositives: 'slides',
    animatie: 'animation', klik: 'click', clic: 'click', tijd: 'time', durée: 'time', taal: 'language', langue: 'language', foto: 'picture', afbeelding: 'picture', photo: 'picture', geluid: 'sound', son: 'sound', delen: 'share', partager: 'share', deel: 'share',
    presentator: 'presenter', présentateur: 'presenter', ondertitels: 'captions', 'sous-titres': 'captions', lettertype: 'font', police: 'font', terugzetten: 'restore', herstellen: 'restore', retrouver: 'restore', hele: 'whole', toute: 'whole', présentation: 'deck', presentatie: 'deck' };
  /** The menu items most likely to answer a question: `items` [{ path, words }], best first, at most `count`. */
  function aiHelpItems(items, request, count) {
    const asked = (String(request || '').toLowerCase().match(/[\p{L}\p{N}’'-]+/gu) || []).map(word => AI_HELP_WORDS[word] || word).filter(word => word.length > 2);
    const stem = word => word.slice(0, 5);
    const stems = new Set(asked.map(stem));
    const wordsOf = item => new Set((String(item.path + ' ' + item.words).toLowerCase().match(/[\p{L}\p{N}-]+/gu) || []).filter(word => word.length > 2).map(stem));
    const sets = items.map(wordsOf), often = {};
    sets.forEach(set => set.forEach(word => { often[word] = (often[word] || 0) + 1; }));
    return items.map((item, at) => ({ item, at, score: Array.from(sets[at]).filter(word => stems.has(word)).reduce((sum, word) => sum + Math.log(1 + items.length / often[word]), 0) }))   // (a rare word, such as "pdf", counts more than "slide")
      .filter(entry => entry.score > 0).sort((x, y) => y.score - x.score || x.at - y.at).slice(0, count).map(entry => entry.item);
  }
  /** Caps the length of every text of an answer schema (message 200 letters, answer 1500, a slide text 300, notes 900, a title 120) and the actions at 12, in place: a model without a token limit cannot loop on. */
  function aiCapLengths(schema) {
    const props = schema.properties, item = props.actions.items.properties;
    props.actions.maxItems = Math.min(props.actions.maxItems === undefined ? 12 : props.actions.maxItems, 12);   // (the same action over and over was the loop seen)
    props.message.maxLength = 200; props.answer.maxLength = 1500;
    item.text.maxLength = 900; item.title.maxLength = 120; item.notes.maxLength = 900;
    item.texts.items.maxLength = 300;
    return schema;
  }
