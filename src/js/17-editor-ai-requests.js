//@ Section 17: the AI assistant's request helpers (round 233): what a request asks for (the kinds of change, its language, a question, ideas, shorter, every text, the length kept, a timing plan's total), the planned times made to add up, an answer as lines, and the menu items that may answer a question.
//@ uses: aiWordCount (from 17-editor-ai-text)
//@ where: editor-only
  /* ---- Reading a request (pure helpers, unit-tested in tests/ai-assistant-tune.test.mjs) ---- */
  /** The total time a request asks for, in seconds ("a 10-minute talk", "1 hour", "1 minute 30 seconds", "10 mins", "a 45-second presentation"), or 0; a time per slide ("30 seconds per slide") is no total. */
  function aiTotalSeconds(request) {
    const slide = '(?:slides?|dia(?:[\'’]s)?|diapos?|diapositives?)(?![\\p{L}])';
    const text = String(request || '').toLowerCase()
      .replace(new RegExp('\\d+(?:[.,]\\d+)?\\s*-?\\s*\\p{L}+\\s+(?:per|each|a|an|for each|for every|on each|on every|elke|iedere|par|pour chaque|chaque)\\s+' + slide, 'giu'), ' ')
      .replace(new RegExp('(?<![\\p{L}])(?:each|every|elke|iedere|chaque)\\s+' + slide + '(?:\\s+\\p{L}+){0,3}\\s+\\d+(?:[.,]\\d+)?\\s*-?\\s*\\p{L}+', 'giu'), ' ');
    const amount = pattern => { const found = new RegExp('(\\d+(?:[.,]\\d+)?)\\s*-?\\s*(?:' + pattern + ')(?![\\p{L}])', 'u').exec(text); return found ? parseFloat(found[1].replace(',', '.')) : 0; };
    return Math.round(amount('hours?|uur|uren|heures?') * 3600 + amount('minutes?|minuten|minuut|mins?') * 60 + amount('seconds?|seconden|seconde|secondes|secs?'));
  }
  /** The planned times scaled so they add up to `total` (steps of 5 s and at least 5 s each; steps of 1 s and at least 1 s when the total is under 5 s a slide): [{ slide, seconds }] in the same order. */
  function aiScaleTimes(times, total) {
    const sum = times.reduce((all, item) => all + item.seconds, 0);
    if (!total || !sum || !times.length) return times;
    const unit = total >= 5 * times.length ? 5 : 1;
    const scaled = times.map(item => Object.assign({}, item, { seconds: Math.max(unit, Math.round(item.seconds * total / sum / unit) * unit) }));
    let left = total - scaled.reduce((all, item) => all + item.seconds, 0);
    for (let pass = 0; left !== 0 && pass < 400; pass++) {   // (the rounding off spread over the slides, one step at a time, the longest first when time must go)
      const order = scaled.slice().sort((x, y) => (left > 0 ? x.seconds - y.seconds : y.seconds - x.seconds));
      let moved = false;
      for (const item of order) {
        if (left === 0) break;
        const by = left > 0 ? Math.min(unit, left) : -Math.min(unit, -left);
        if (item.seconds + by >= unit) { item.seconds += by; left -= by; moved = true; }
      }
      if (!moved) break;
    }
    return scaled;
  }
  /** The language a request is written in, by its little words: 'nl', 'fr', 'en', or '' when it cannot tell (or when fewer than `least` little words of that language are in it). */
  function aiRequestLanguage(request, least) {
    const words = String(request || '').toLowerCase().match(/[\p{L}’']+/gu) || [];
    const lists = { en: ['the', 'this', 'and', 'of', 'to', 'make', 'a', 'it', 'for', 'with', 'my', 'how', 'do', 'i', 'add', 'give', 'me', 'write', 'one', 'more', 'every', 'slide', 'is', 'can', 'you', 'what', 'on', 'in'],
      nl: ['de', 'het', 'een', 'van', 'deze', 'dit', 'maak', 'voor', 'met', 'mijn', 'hoe', 'ik', 'voeg', 'toe', 'geef', 'schrijf', 'nog', 'elke', 'dia', 'is', 'kan', 'je', 'wat', 'op', 'naar', 'niet', 'tekst', 'zet', 'bij'],
      fr: ['le', 'la', 'les', 'un', 'une', 'et', 'de', 'des', 'cette', 'ce', 'rends', 'pour', 'avec', 'mon', 'ma', 'mes', 'comment', 'je', 'ajoute', 'donne', 'écris', 'chaque', 'diapositive', 'est', 'texte', 'du', 'au', 'plus', 'où', 'qu’il', 'fais'] };
    const score = Object.fromEntries(Object.entries(lists).map(([code, list]) => [code, words.filter(word => list.includes(word)).length]));
    const hits = Object.assign({}, score);
    score.fr += (String(request).replace(/(?<![\p{L}])(?:één|eén|éen|ééns|vóór|hé|dé)(?![\p{L}])/giu, '').match(/[àâçéèêîôûùœ]/gi) || []).length * 0.5;   // (letters French has and Dutch does not; "één" and "ë", "ï" are Dutch too)
    const best = Object.entries(score).sort((x, y) => y[1] - x[1]);
    return best[0][1] > 0 && best[0][1] > best[1][1] && hits[best[0][0]] >= (least || 0) ? best[0][0] : '';
  }
  /** True when a request is about the planned time of slides ("timing plan", "tijdsplan", "minutage", "planned time", "plan a 10-minute talk"); never on "time" alone ("te duur" is expensive). */
  function aiAsksTiming(request) {
    const text = String(request || '');
    return /(?<![\p{L}])(?:timing|time plan|time planning|planned time|how long|time per slide|divide the time|verdeel de tijd|spreektijd verdelen|répartis le temps|repartis le temps|tijdsplan(?:ning)?|tijdsindeling|geplande(?: tijd)?|tijd per dia|minutage|temps prévu|durée prévue|temps par diapositive|spreektijd)(?![\p{L}])/iu.test(text) ||
      (aiTotalSeconds(text) > 0 && /(?<![\p{L}])(?:plan|planning|planifie\p{L}*)(?![\p{L}])[^.?!]{0,40}?(?<![\p{L}])(?:talk|presentation|presentatie|exposé|expose|présentation|deck|toespraak|speech|lezing|voordracht)(?![\p{L}])/iu.test(text));   // (the noun "plan" of a talk needs a total: "rewrite the plan for the talk" is no timing plan)
  }
  /** True when a request asks for a timing plan of the whole talk ("Plan a 10-minute talk", "Verdeel de tijd over 10 minuten"): a total and the timing words, never about this slide only. */
  function aiPlansTalk(request) {
    const text = String(request || '');
    return aiTotalSeconds(text) > 0 && aiAsksTiming(text) && !/(?<![\p{L}])(?:this|that|the current|deze|dit|die|cette|ce)\s+(?:slide|dia|diapositive|diapo)(?![\p{L}])/iu.test(text);
  }
  /** An answer as lines: its own lines, else its numbered points ("1. … 2. …") one a line. */
  function aiAnswerLines(text) {
    const lines = String(text || '').split(/\n+/).map(line => line.trim()).filter(Boolean);
    if (lines.length > 1) return lines;
    const numbered = String(text || '').split(/(?=(?<![\p{N}])\d{1,2}[.)]\s*\p{Lu})/u).map(line => line.trim()).filter(Boolean);
    if (numbered.length > 1) return numbered;
    return String(text || '').split(/[,;•]\s+(?=\p{Lu}[^,;:]{1,50}:)/u).map(line => line.trim()).filter(Boolean);   // ("Title: point, Title: point")
  }
  /** The answer's actions cut to what the request asks (round 242): one new slide when it asks for one ("add a slide", "maak een dia", "ajoute une diapositive", not "two slides" or "slides"),
      and no new point that only repeats part of another new point ("Il faut un compte en ligne." then "Un compte en ligne."). */
  function aiTrimToAsked(actions, request) {
    const text = String(request || ''), plain = words => String(words || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    const several = /(?<![\p{L}])(?:slides|dia['’]s|diapos|diapositives|two|three|four|five|twee|drie|vier|vijf|deux|trois|quatre|cinq|\d+)(?![\p{L}])/iu.test(text);
    const oneSlide = aiAsksNewSlide(text) && !several;
    let slides = 0;
    const kept = [];
    actions.forEach(action => {
      if (action.type === 'addSlide' && oneSlide && slides++) return;
      if (action.type === 'addPoint') { const words = plain(action.text); if (!words || kept.some(other => other.type === 'addPoint' && (plain(other.text).includes(words) || words.includes(plain(other.text))))) return; }
      kept.push(action);
    });
    return kept;
  }
  /** True when a request asks for a NEW slide ("add a slide", "add two slides about", "nieuwe dia", "ajoute une diapo", "kun je een dia toevoegen"), not for a change of this one ("make this slide clearer"). */
  function aiAsksNewSlide(request) {
    const one = "(?:slides?|dia(?:['’]s)?|diapos?|diapositives?)(?![\\p{L}])", many = "(?:slides|dia(?:['’]s)|diapos|diapositives)(?![\\p{L}])";
    const det = "(?:a|an|one|een|une|un|1|\\d+|two|three|four|five|twee|drie|vier|vijf|deux|trois|quatre|cinq)";
    const word = "(?!(?:to|on|in|at|for|of|onto|into|naar|op|aan|bij|van|voor|à|au|aux|sur|dans|pour|de|du|des)\\s)\\p{L}+\\s+";   // ("add a note to slide 3": a word between the article and "slide" is never a preposition)
    const verb = "(?:add|voeg|ajout\\p{L}*|insert\\p{L}*|insère|create|maak|crée|make|fais|build)";
    return new RegExp("(?<![\\p{L}])(?:new|nieuwe?|nouvelle|nouveau|another|extra|une autre|nog een)\\s+(?:" + word + "){0,2}" + one +
      "|(?<![\\p{L}])" + verb + "\\s+(?:me\\s+|nog\\s+)?" + det + "\\s+(?:" + word + "){0,2}" + one +
      "|(?<![\\p{L}])" + verb + "\\s+(?:na|after|après|achter)\\s+(?:deze|dit|this|that|cette|celle-ci|ce)?\\s*(?:dia|slide|diapositive|diapo)?\\s*,?\\s*" + det + "\\s+(?:" + word + "){0,2}" + one +   // ("Maak na deze dia een dia die …", "Add after this slide a slide …")
      "|(?<![\\p{L}])(?:add|voeg|ajout\\p{L}*)\\s+(?:" + word + ")?" + many +
      "|(?<![\\p{L}])(?:een|a|an|une|un)\\s+(?:" + word + "){0,2}" + one + "(?:\\s+\\p{L}+){0,5}?\\s+(?:toe|toevoegen|invoegen|maken|aanmaken)(?![\\p{L}])", 'iu').test(String(request || ''));
  }
  /** The kinds of action a request may need, from its words (English, Dutch, French): a rewrite always; notes, a planned time, click steps, a new point or slide only when the words ask for them; nothing for a question. */
  function aiActionsFor(request, scope) {
    const text = String(request || '').toLowerCase(), has = pattern => new RegExp('(?<![\\p{L}])(?:' + pattern + ')', 'iu').test(text), whole = pattern => has('(?:' + pattern + ')(?![\\p{L}])');   // (has: the start of a word; whole: the whole word, so "dire" is not "direct")
    if (aiIsQuestion(text) || aiWantsIdeas(text)) return [];
    const kinds = [];
    if (whole('notes?|notities|notitie|sprekersnotities|orateur|say|zeggen|dire|script')) kinds.push('setNotes');
    const limit = /(?<![\p{L}])(?:i have|i['’]ve got|i only|ik heb|j['’]ai|n['’]ai)(?![\p{L}])/iu.test(text);   // ("I have 5 minutes" is a limit, not a time to set; "only for this slide" is not)
    if (aiAsksTiming(text) || (!limit && /\d+\s*-?\s*(?:seconds?|seconden|secondes|sec|minutes?|minuten|min)(?![\p{L}])/iu.test(text) && (whole('takes?|last|lasts|duurt|duren|dure|durent|prend|prennent|set|zet|stel|mets|fixe|planned|geplande|planifie|give|geef|donne|spend|time|besteed|passe') || /(?<![\p{L}])(?:slide|dia|diapositive|diapo)(?![\p{L}])/iu.test(text)))) kinds.push('setTime');
    if (has('click|klik|clic|appear|verschijn|apparai|affiche|toon|show|effect|effet|animat|one by one|één voor één|un par un|reveal')) kinds.push('setClick');
    if (has('add|voeg|ajoute|extra|another|nog een|one more|un autre|une autre|de plus') && (has('list|lijst|liste|points?|punt|items?|bullets?|opsomming') || !has('slides?|dia|diapositives?'))) kinds.push('addPoint');   // (one more point: not when a new slide is meant)
    if (scope !== 'selection' && aiAsksNewSlide(text)) kinds.push('addSlide', 'suggestChart');
    if (scope !== 'selection' && has('chart|grafiek|graphique|diagram')) kinds.push('suggestChart');
    if (scope !== 'selection' && has('move|order|verplaats|volgorde|déplace|ordre')) kinds.push('reorder');
    if (scope !== 'selection' && !aiAsksTiming(text) && (has('split|splits|verdeel|divise|sépare') || /(?:make it|maak (?:het|dit|deze)|maak er|fais-en|fais en|rends-le)[^.?!]{0,20}(?:two slides|twee dia|deux diapositives)/iu.test(text))) kinds.push('splitSlide');   // ("two slides" alone is a number of new slides)
    if (has('translat|vertaal|tradu')) kinds.push('translate');
    const words = whole('long(?:er)?|lang(?:er|ere|e)?|kort(?:er|ere|e)?|courte?s?') || has('rewrit|herschrijf|réécri|short|raccourci|words?|woord|mots?|texts?|tekst|texte|friendl|vriendelijk|aimable|clear|duidelijk|clair|simpl|eenvoud|chang|verander|improv|verbeter|amélior|fix|correct|punch|krachtig');
    if (!kinds.length || words || (has('title|titel|titre') && !kinds.includes('setClick'))) kinds.unshift('rewrite');   // (new words: asked for, or nothing else was; "the title stays without a click" asks for no new title)
    return Array.from(new Set(kinds));
  }
  /** True when a request asks for ideas (they are listed in the answer, nothing on the slides changes): a verb that asks ("give", "geef", "donne") then ideas, or "brainstorm"; not "make the ideas clearer" or "bedenk een titel". */
  function aiWantsIdeas(request) {
    const text = String(request || ''), noun = '(?<![\\p{L}])(?:ideas?|ideeën|ideeen|idee|idées|idees|idée)(?![\\p{L}])';   // (singular only after a verb: "une idée reçue" is a belief, not a request)
    return /(?<![\p{L}])brainstorm\p{L}*(?![\p{L}])/iu.test(text) ||
      new RegExp('(?<![\\p{L}])(?<!(?:the|a|this|that|my|your|de|het|een|la|le|une|un|ma|ta)\\s)(?:give|list|suggest|propose|generate|provide|think of|come up with|geef|noem|bedenk|verzin|stel voor|donne|suggère|suggere|trouve|liste)(?![\\p{L}])[^.?!]{0,40}?' + noun, 'iu').test(text) ||
      new RegExp('(?<![\\p{L}])(?:do you have|have you|any|heb je|heb jij|hebt u|een paar|tu as|as-tu|avez-vous|vous avez|des)(?![\\p{L}])[^.?!]{0,15}?(?<![\\p{L}])(?:ideas|ideeën|ideeen|idées|idees)(?![\\p{L}])', 'iu').test(text) ||
      new RegExp('^\\W*(?:\\d+\\s+|some\\s+|any\\s+|more\\s+)?(?:\\p{L}+\\s+)?(?:ideas|ideeën|ideeen|idées|idees)(?![\\p{L}])', 'iu').test(text);
  }
  /** True when a request asks for fewer words ("shorter", "korter", "plus court"). */
  function aiWantsShorter(request) { return /(?<![\p{L}])(?:short(?:er|en)|korter|inkorten|plus courte?s?|raccourci\p{L}*|concise|beknopter)(?![\p{L}])/iu.test(String(request || '')); }
  /** True when a request is about every text of the slide ("every text", "elke tekst", "chaque texte", "all the texts"); a bare "the texts", "de teksten", "les textes" only with new words asked for ("rewrite the texts"), never to fix or check them ("fix the typos in the texts"). */
  function aiWantsEvery(request) {
    const text = String(request || '');
    if (/(?<![\p{L}])(?:every|each|all(?: the)?|elke|iedere|alle|chaque|tous les|toutes les)\s+(?:texts?|teksten|tekst|textes?|points?|punten)(?![\p{L}])/iu.test(text)) return true;
    if (!/(?<![\p{L}])(?:the|de|les)\s+(?:texts|teksten|textes)(?![\p{L}])/iu.test(text)) return false;
    const fix = /(?<![\p{L}])(?:fix\p{L}*|correct\p{L}*|corrig\p{L}*|check\p{L}*|controleer\p{L}*|controle\p{L}*|nakijk\p{L}*|kijk|vérifi\p{L}*|verifi\p{L}*|relis|relire|proofread\p{L}*|spell\p{L}*|spel\p{L}*|typos?|fouten|fout|faute\p{L}*|orthograph\p{L}*|grammar|grammatica|grammaire|errors?|mistakes?|erreurs?)(?![\p{L}])/iu;
    const rewrite = /(?<![\p{L}])(?:rewrit\p{L}*|herschrijf|herschrijven|réécri\p{L}*|reecri\p{L}*|reformul\p{L}*|herformuleer|rephrase|shorter|shorten|korter|inkorten|court\p{L}*|raccourci\p{L}*|longer|langer|clearer|duidelijker|plus clairs?|friendl\p{L}*|vriendelijk\p{L}*|aimables?|simpler|simplif\p{L}*|eenvoudiger|punch\p{L}*|krachtiger|improve|verbeter|amélior\p{L}*|ameliore\p{L}*|vertaal|translate|tradui\p{L}*)(?![\p{L}])/iu;
    return rewrite.test(text) && !fix.test(text);   // (a fix of a few typos changes a few texts: the rest stays as it was)
  }
  /** True when a request asks to keep the length ("as short as now", "niet langer", "pas plus long", "within the limits"). */
  function aiKeepsLength(request) { return /(?:as short as|no longer|not longer|same length|even kort|niet langer|zo kort|aussi court|pas plus long|même longueur|within the)/iu.test(String(request || '')); }
  /** True when a request is a question about how to do something (it gets an answer, not a change). "What", "wat" and "where" count only with a verb after them: "Wat korter graag" and "Where it says 2020, write 2024" are requests. */
  function aiIsQuestion(request) {
    const text = String(request || '');
    const polite = /^\W*(?:please|can you|could you|would you|will you|kun je|kan je|kunt u|kun jij|wil je|wilt u|wil jij|zou je|zou u|zou jij|peux-tu|pouvez-vous|pourrais-tu|pourriez-vous|veux-tu|voulez-vous|tu peux|vous pouvez|est-ce que (?:tu|vous) (?:peux|pouvez|pourrais|pourriez|veux|voulez))(?![\p{L}])/iu;
    if (polite.test(text)) return /(?<![\p{L}])(?:tell me|explain|show me how|leg\s+(?:me\s+)?uit|uitleggen|vertel\s+(?:me\s+)?(?:hoe|waar)|expliqu\p{L}*|dis-moi)(?![\p{L}])/iu.test(text);   // ("Wil je dit korter maken?" asks for a change; "Can you tell me how …?" is a question)
    const asks = [/^\s*(?:how|which|why|can i|could i|is there|hoe|welke|waarom|kan ik|comment|quel\p{L}*|pourquoi|est-ce)(?![\p{L}])/iu,
      /^\s*(?:what|where)(?:['’]s|\s+(?:is|are|do|does|did|can|could|should|would|will|to|kind|type|happens|i|we|you))(?![\p{L}])/iu,
      /^\s*wat\s+(?:is|zijn|kan|kun|kunnen|doet|betekent|moet|moeten|zou|gebeurt|voor|heb|als|vind\p{L}*|denk\p{L}*|ontbreek\p{L}*|ontbreken|mist|mis|missen)(?![\p{L}])/iu,
      /^\s*(?:que\s+(?:penses|pensez|manque)|qu['’]en\s+pens)/iu,
      /^\s*waar\s+(?:is|zijn|kan|kun|kunnen|vind\p{L}*|zit|staat|moet|doe|doen)(?![\p{L}])/iu,
      /^\s*où\s+(?:est|sont|puis|peut|peux|trouve\p{L}*|se|dois|faut|ai|va)(?![\p{L}])|^\s*ou est(?![\p{L}])/iu];
    const command = /^\W*(?:please|can you|could you|would you|kun je|kan je|kunt u|peux-tu|pouvez-vous|make|add|write|rewrite|change|translate|show|set|give|create|remove|delete|move|split|shorten|fix|replace|put|turn|plan|maak|voeg|schrijf|herschrijf|verander|vertaal|toon|zet|geef|verwijder|verplaats|splits|verbeter|vervang|ajoute|écris|rends|fais|crée|traduis|montre|mets|supprime|déplace|divise|raccourcis|remplace)(?![\p{L}])/iu;
    if (asks.some(pattern => pattern.test(text))) return true;   // ("How do I give a slide a planned time?": the question word decides, before "give")
    return /\?\s*$/.test(text) && !command.test(text) && !/(?<![\p{L}])(?:say|zeggen|dire)(?![\p{L}])/iu.test(text) && !/(?<![\p{L}])(?:give|geef|donne|bedenk|suggest)(?![\p{L}])/iu.test(text);   // (a sentence that ends in "?" and starts with no command is a question)
  }
  /** Words of a request in another language, with the English words the menus use (a small list for finding menu items; round 250: add, print, handout, new). */
  const AI_HELP_WORDS = { versie: 'version', oudere: 'earlier', ancienne: 'earlier', vorige: 'earlier', précédente: 'earlier', vertaal: 'translate', vertalen: 'translate', traduire: 'translate', traduis: 'translate', thema: 'theme', thème: 'theme',
    kleur: 'colour', kleuren: 'colours', couleur: 'colour', couleurs: 'colours', afdrukken: 'print', printen: 'print', imprimer: 'print', opslaan: 'save', bewaren: 'save', enregistrer: 'save', notities: 'notes', dia: 'slide', "dia's": 'slides', diapositive: 'slide', diapositives: 'slides',
    animatie: 'animation', klik: 'click', clic: 'click', tijd: 'time', durée: 'time', taal: 'language', langue: 'language', foto: 'picture', afbeelding: 'picture', photo: 'picture', geluid: 'sound', son: 'sound', delen: 'share', partager: 'share', deel: 'share',
    presentator: 'presenter', présentateur: 'presenter', ondertitels: 'captions', 'sous-titres': 'captions', lettertype: 'font', police: 'font', terugzetten: 'restore', herstellen: 'restore', retrouver: 'restore', hele: 'whole', toute: 'whole', présentation: 'deck', presentatie: 'deck',
    toevoegen: 'add', voeg: 'add', ajouter: 'add', ajoute: 'add', ajoutez: 'add', druk: 'print', 'hand-out': 'handout', 'hand-outs': 'handout', handouts: 'handout', nieuwe: 'new', nieuw: 'new', nouvelle: 'new', nouveau: 'new' };
  /** Words of a question that say nothing about which menu item answers it (question words, "make", "my", "slides"): left out when the items are scored. */
  const AI_HELP_SKIP = new Set(['how', 'what', 'where', 'which', 'can', 'could', 'make', 'get', 'the', 'and', 'with', 'from', 'this', 'that', 'my', 'slides', 'slide', 'file', 'hoe', 'wat', 'waar', 'welke', 'kan', 'kun', 'maak', 'mijn', 'van', 'het', 'een', 'naar', 'dia', "dia's", 'dia’s', 'bestand', 'comment', 'faire', 'est-ce', 'que', 'mes', 'mon', 'des', 'les', 'une', 'diapositives', 'diapositive', 'fichier', 'change', 'verander']);
  /** The menu items most likely to answer a question: `items` [{ path, words }], best first, at most `count`. */
  function aiHelpItems(items, request, count) {
    const asked = (String(request || '').toLowerCase().match(/[\p{L}\p{N}’'-]+/gu) || []).filter(word => !AI_HELP_SKIP.has(word)).map(word => AI_HELP_WORDS[word] || word).filter(word => word.length > 2);   // (round 242: the question's own little words, "how", "make", "comment", never pick a menu item)
    const stem = word => word.slice(0, 5);
    const stems = new Set(asked.map(stem));
    const wordsOf = item => new Set((String(item.path + ' ' + item.words).toLowerCase().match(/[\p{L}\p{N}-]+/gu) || []).filter(word => word.length > 2).map(stem));
    const sets = items.map(wordsOf), often = {};
    sets.forEach(set => set.forEach(word => { often[word] = (often[word] || 0) + 1; }));
    const named = items.map(item => new Set((String(item.path.split(' › ').pop()).toLowerCase().match(/[\p{L}\p{N}-]+/gu) || []).filter(word => word.length > 2).map(stem)));   // (the item's own name: a word there counts twice, so "Print or save as PDF…" comes before the menu that holds it)
    const share = at => named[at].size ? Array.from(named[at]).filter(word => stems.has(word)).length / named[at].size : 0;
    return items.map((item, at) => ({ item, at, score: Array.from(sets[at]).filter(word => stems.has(word)).reduce((sum, word) => sum + Math.log(1 + items.length / often[word]) * (named[at].has(word) ? 2 : 1), 0) }))   // (a rare word, such as "pdf", counts more than "slide")
      .filter(entry => entry.score > 0).sort((x, y) => y.score - x.score || share(y.at) - share(x.at) || x.at - y.at).slice(0, count).map(entry => entry.item);   // (round 250: a tie goes to the item whose own name the question covers most: "Add a slide" before "Add slides from another presentation file")
  }
  /** Every menu path ("A › B", also written "A > B") in an answer checked against the menu bar (round 250): `items` [{ id, path }] (helpIndex), `best` the item that fits the question best (or null).
      A real path stays and is listed; a path the menus do not have ("File › Add Slide") becomes `best` (once) or is taken out. Gives { text, paths: [items, in the order named] }. */
  function aiCheckMenuPaths(answer, items, best) {
    const low = text => String(text).toLowerCase(), paths = [], spans = [];
    const text = String(answer || '').replace(/\.\.\./g, '…').replace(/[ \t]*›[ \t]*/g, ' › ')
      .replace(/(?<=(?<![^\s"“«(])(?:[\p{Lu}][^\s›>]*|[^\s›>]*…))[ \t]*(?:->|>)[ \t]*(?=[\p{Lu}])/gu, ' › ');   // (">" or "->" is a menu step only between two capitalised words, or after an item ending in "…": "growth > 5%" stays)
    const known = (items || []).map(item => ({ item, segs: low(item.path).split(' › ') })).sort((x, y) => y.item.path.length - x.item.path.length);
    const lastEnd = at => {
      const whole = /^[^.;!?,:()"“”«»›\n]+?(?=[ \t]*(?:[.;!?,:()"“”«»\n]|$))/u.exec(text.slice(at));   // (a short item up to the sentence's end: "Ajouter une diapositive.")
      if (whole && whole[0].trim().split(/\s+/).length <= 4 && !/(?<![\p{L}])(?:and|en|et|or|of|ou|then|dan|puis|om|pour|to|for|voor|in|dans)(?![\p{L}])/iu.test(whole[0])) return at + whole[0].length;
      const words = /^(?:[\p{Lu}\p{N}][^\s.;!?,:()"“”«»›]*|…)(?:[ \t]+(?:[\p{Lu}\p{N}][^\s.;!?,:()"“”«»›]*|a|an|the|as|or|to|of|…)(?=[\s.;!?,:()"“”«»]|$)){0,4}/u.exec(text.slice(at)); return at + (words ? words[0].length : 0);   // (else its Title Case words, "Add Slide", not the sentence after it)
    };
    const runEnd = from => { let at = from; for (;;) { const next = text.indexOf(' › ', at), end = lastEnd(at); if (next < 0 || next > end) return end; at = next + 3; } };
    for (const start of text.matchAll(/(?<![\p{L}\p{N}])[\p{Lu}][\p{L}\p{N}’'-]* › /gu)) {   // (a menu's name starts with a capital: "here > there" is no path)
      const at = start.index;
      if (spans.some(span => at < span.end)) continue;
      const rest = low(text.slice(at)), hit = known.find(entry => entry.segs.every((seg, k) => { const before = entry.segs.slice(0, k).join(' › ') + (k ? ' › ' : ''); return rest.startsWith(before + seg) && (k < entry.segs.length - 1 || !/[\p{L}\p{N}]/u.test(rest.charAt(before.length + seg.length))); }));
      if (hit) { const end = at + hit.item.path.length; spans.push({ at, end: text.startsWith(' › ', end) ? runEnd(end) : end, item: hit.item }); }
      else spans.push({ at, end: runEnd(at), item: null });
    }
    let out = '', from = 0;
    spans.forEach(span => {
      const item = span.item || (best && !paths.includes(best) && !spans.some(other => other.item === best) ? best : null);
      out += text.slice(from, span.at) + (item ? item.path : '');
      if (item && !paths.includes(item)) paths.push(item);
      from = span.end;
    });
    out = (out + text.slice(from)).replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+([.,;!?])/g, '$1');
    return { text: spans.length ? out : String(answer || ''), paths };
  }
  /** An answer to a question about the editor with the menu path it needs (round 242): when it names none of `best` (the menu items that fit the question best, aiHelpItems), the first of them goes on its own line after it (a small model often names a menu item that does not exist, or the wrong one). */
  function aiWithMenuPath(answer, best) {
    const plain = text => String(text || '').toLowerCase().replace(/\s*(?:›|>|»)\s*/g, ' › ').replace(/\.\.\./g, '…').replace(/\s+/g, ' ').trim();
    const said = plain(answer);
    if (!best || !best.length || best.some(item => said.includes(plain(item.path)))) return answer;
    return String(answer || '').replace(/\s+$/, '') + '\n' + best[0].path;
  }
  /** Caps the length of every text of an answer schema (message 200 letters, answer 1500, an action's text 900 (it holds a rewrite or the notes of setNotes), a new slide's notes 900, title 120 and each of its texts 300) and the actions at 12, in place: a model without a token limit cannot loop on. */
  function aiCapLengths(schema) {
    const props = schema.properties, item = props.actions.items.properties;
    props.actions.maxItems = Math.min(props.actions.maxItems === undefined ? 12 : props.actions.maxItems, 12);   // (the same action over and over was the loop seen)
    props.message.maxLength = 200; props.answer.maxLength = 1500;
    item.text.maxLength = 900; item.title.maxLength = 120; item.notes.maxLength = 900;
    item.texts.items.maxLength = 300;
    return schema;
  }
  /** The click steps an answer gives the slide's title (`titles`: the ids of its heading and eyebrow) taken off, unless the request asks for a click on the title ("the title on click 1"; "the title stays without a click" is no such ask); the steps that only the title had close up, so the first click stays click 1, unless a text the answer leaves alone has that step already (`steps`: the click step each text t0, t1, … has now). */
  function aiDropTitleClicks(actions, titles, request, steps) {
    const text = String(request || ''), title = '(?:titles?|titel\\p{L}*|titres?|headings?|eyebrow|kop(?:je|tekst)?)';
    const keep = '(?:without|stays?|remains?|from the start|already|no click|zonder|blijft|meteen|direct|al|sans|reste|dès le début|d[eè]s le d[ée]part|tout de suite|d[\'’]emblée|déjà)';   // (words that keep the title as it is: only next to the title word, so "the title on click 1 and the points stay" asks for a click)
    const between = '(?:\\s+(?!(?:and|en|et|then|dan|puis)(?![\\p{L}]))[\\p{L}\\p{N}\'’]+){0,3}\\s+';
    const named = new RegExp('(?<![\\p{L}])' + title + '(?![\\p{L}])', 'iu').test(text);
    const kept = new RegExp('(?<![\\p{L}])(?:' + title + between + keep + '|' + keep + between + '(?:\\p{L}+\\s+)?' + title + ')(?![\\p{L}])', 'iu').test(text);
    if (!titles || !titles.length || (named && !kept)) return actions;
    const dropped = actions.filter(action => action.type === 'setClick' && titles.includes(action.target) && action.step > 0);
    if (!dropped.length) return actions;
    const left = actions.filter(action => !dropped.includes(action)), used = new Set(left.filter(action => action.type === 'setClick').map(action => action.step));
    (steps || []).forEach((step, at) => { const id = 't' + at; if (Number(step) > 0 && !titles.includes(id) && !actions.some(action => action.type === 'setClick' && action.target === id)) used.add(Number(step)); });   // (a text the answer leaves alone keeps its click)
    const gone = Array.from(new Set(dropped.map(action => action.step))).filter(step => !used.has(step));   // (a step that only the title had: the later ones move up by one)
    return left.map(action => action.type === 'setClick' && action.step > 0 ? Object.assign({}, action, { step: action.step - gone.filter(step => step < action.step).length }) : action);
  }
  /** The answer schema made to hold exactly one rewrite for each of `targets`, in order (a JSON schema tuple: the model writes new words for every text it was asked about, and nothing else), in place; a schema that is a tuple already gets the new one. */
  function aiRewriteTuple(schema, targets) {
    const actions = schema.properties.actions, item = actions.items ? actions.items.properties : actions.prefixItems[0].properties;   // (made a tuple before: its text kept)
    schema.properties.actions = { type: 'array', minItems: targets.length, maxItems: targets.length,
      prefixItems: targets.map(target => ({ type: 'object', required: ['type', 'target', 'text'], properties: { type: { type: 'string', const: 'rewrite' }, target: { type: 'string', const: target }, text: Object.assign({}, item.text) } })) };
    return schema;
  }
  /** What a text of an answer is written in, when its little words tell ('nl', 'fr', 'en'), else ''; for the language check when the browser has no language detector. Needs `least` words or more (6 when not given), 2 of them little words of that language. */
  function aiTextLanguage(text, least) {
    const words = String(text || '').match(/[\p{L}’']+/gu) || [];
    return words.length >= (least || 6) ? aiRequestLanguage(text, 2) : '';
  }
  /** True when a new text is long enough to tell its language (round 242): 6 words or more, or 40 letters or more; a short title is never checked. */
  function aiLanguageCheckable(text) { return aiWordCount(text) >= 6 || String(text || '').replace(/\s+/g, ' ').trim().length >= 40; }
  /** The language of an answer to a question by its little words, leaving out the words of the menu items it may quote (`menus`: their text), which stay English: 'nl', 'fr', 'en' or ''. */
  function aiAnswerLanguage(answer, menus) {
    const quoted = new Set(String(menus || '').toLowerCase().match(/[\p{L}’']+/gu) || []);
    return aiTextLanguage(String(answer || '').split(/\s+/).filter(word => !quoted.has(word.toLowerCase().replace(/[^\p{L}’']/gu, ''))).join(' '));
  }
  /** The message and answer of an answer cut off before its end (the model ran out of tokens in a long list of ideas; a cut escape such as "\\u00" is left out): { message, answer, actions: [] }, or null when there is no answer in it. */
  function aiCutAnswer(text) {
    const field = name => { const found = new RegExp('"' + name + '"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)', 'u').exec(String(text || '')); if (!found) return ''; try { return JSON.parse('"' + found[1].replace(/(\\+)u[0-9a-fA-F]{0,3}$/, (cut, slashes) => (slashes.length % 2 ? slashes.slice(1) : cut)).replace(/\\+$/, slashes => (slashes.length % 2 ? slashes.slice(1) : slashes)) + '"'); } catch (error) { return ''; } };
    const answer = field('answer').trim();
    return answer ? { message: field('message'), answer, actions: [] } : null;
  }
