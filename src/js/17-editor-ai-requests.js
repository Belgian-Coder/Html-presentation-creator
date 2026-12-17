//@ Section 17: the AI assistant's request helpers (round 233): what a request asks for (the kinds of change, its language, a question, ideas, shorter, every text, the length kept, a timing plan's total), the planned times made to add up, and an answer as lines.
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
  /** The language a request is written in, by its little words: 'nl', 'fr', 'en', 'de', or '' when it cannot tell (or when fewer than `least` little words of that language are in it). */
  function aiRequestLanguage(request, least) {
    const words = String(request || '').toLowerCase().match(/[\p{L}’']+/gu) || [];
    const lists = { en: ['the', 'this', 'and', 'of', 'to', 'make', 'a', 'it', 'for', 'with', 'my', 'how', 'do', 'i', 'add', 'give', 'me', 'write', 'one', 'more', 'every', 'slide', 'is', 'can', 'you', 'what', 'on', 'in'],
      nl: ['de', 'het', 'een', 'van', 'deze', 'dit', 'maak', 'voor', 'met', 'mijn', 'hoe', 'ik', 'voeg', 'toe', 'geef', 'schrijf', 'nog', 'elke', 'dia', 'is', 'kan', 'je', 'wat', 'op', 'naar', 'niet', 'tekst', 'zet', 'bij'],
      fr: ['le', 'la', 'les', 'un', 'une', 'et', 'de', 'des', 'cette', 'ce', 'rends', 'pour', 'avec', 'mon', 'ma', 'mes', 'comment', 'je', 'ajoute', 'donne', 'écris', 'chaque', 'diapositive', 'est', 'texte', 'du', 'au', 'plus', 'où', 'qu’il', 'fais'],
      de: ['der', 'das', 'und', 'ich', 'kann', 'meine', 'mein', 'ein', 'eine', 'einen', 'folie', 'folien', 'mit', 'für', 'auf', 'ist', 'nicht', 'mache', 'mach', 'füge', 'hinzu', 'schreibe', 'bitte', 'diese', 'dieser', 'dieses', 'zu', 'wo', 'warum'] };   // (round 251: German; "wie" and "die" are Dutch too)
    const score = Object.fromEntries(Object.entries(lists).map(([code, list]) => [code, words.filter(word => list.includes(word)).length]));
    const hits = Object.assign({}, score);
    score.fr += (String(request).replace(/(?<![\p{L}])(?:één|eén|éen|ééns|vóór|hé|dé)(?![\p{L}])/giu, '').match(/[àâçéèêîôûùœ]/gi) || []).length * 0.5;   // (letters French has and Dutch does not; "één" and "ë", "ï" are Dutch too)
    const best = Object.entries(score).sort((x, y) => y[1] - x[1]);
    return best[0][1] > 0 && best[0][1] > best[1][1] && hits[best[0][0]] >= (least || 0) ? best[0][0] : '';
  }
  /** True when a request is about the planned time of slides ("timing plan", "tijdsplan", "minutage", "planned time", "plan a 10-minute talk"); never on "time" alone ("te duur" is expensive). */
  function aiAsksTiming(request) {
    const text = String(request || '');
    return /(?<![\p{L}])(?:timing|plan(?:ning)?(?:\s+out)?\s+(?:the\s+)?(?:times?|timings?)|plan\s+(?:de\s+)?tijd(?:en)?|planifie\p{L}*\s+(?:le|les)\s+(?:temps|durées)|time plan|time planning|planned times?|how long|time per slide|divide the time|verdeel de tijd|spreektijd verdelen|répartis le temps|repartis le temps|tijdsplan(?:ning)?|tijdsindeling|geplande(?: tijd)?|tijd per dia|geplande tijden|minutage|temps prévus?|durée prévue|temps par diapositive|spreektijd)(?![\p{L}])/iu.test(text) ||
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
  /** True when a request asks for a NEW slide ("add a slide", "add two slides about", "nieuwe dia", "ajoute une diapo", "kun je een dia toevoegen", round 254: "end with a slide about", "eindig met een dia"), not for a change of this one ("make this slide clearer"). */
  function aiAsksNewSlide(request) {
    const compound = '(?:slot|eind|afsluit|titel|start|openings|hoofdstuk|tussen|bedank|dank|vragen|samenvattings?)?';   // (round 253: Dutch words a slide is made of, "een slotdia", "twee tussendia's"; round 254: "een dankdia"; aiActionsFor has the same list)
    const one = "(?:slides?|" + compound + "dia(?:['’]s)?|diapos?|diapositives?)(?![\\p{L}])", many = "(?:slides|" + compound + "dia(?:['’]s)|diapos|diapositives)(?![\\p{L}])";
    const det = "(?:a|an|one|een|une|un|1|\\d+|two|three|four|five|twee|drie|vier|vijf|deux|trois|quatre|cinq)";
    const word = "(?!(?:to|on|in|at|for|of|onto|into|naar|op|aan|bij|van|voor|à|au|aux|sur|dans|pour|de|du|des)\\s)\\p{L}+(?:-\\p{L}+)*\\s+";   // ("add a note to slide 3": a word between the article and "slide" is never a preposition; round 254: "a thank-you slide")
    const verb = "(?:add|voeg|ajout\\p{L}*|insert\\p{L}*|insère|create|maak|crée|make|fais|build)";
    return new RegExp("(?<![\\p{L}])(?:new|nieuwe?|nouvelle|nouveau|another|extra|une autre|nog een)\\s+(?:" + word + "){0,2}" + one +
      "|(?<![\\p{L}])" + verb + "\\s+(?:me\\s+|nog\\s+)?" + det + "\\s+(?:" + word + "){0,2}" + one +
      "|(?<![\\p{L}])" + verb + "\\s+(?:na|after|après|achter)\\s+(?:deze|dit|this|that|cette|celle-ci|ce)?\\s*(?:dia|slide|diapositive|diapo)?\\s*,?\\s*" + det + "\\s+(?:" + word + "){0,2}" + one +   // ("Maak na deze dia een dia die …", "Add after this slide a slide …")
      "|(?<![\\p{L}])(?:add|voeg|ajout\\p{L}*)\\s+(?:" + word + ")?" + many +
      "|(?<![\\p{L}])(?:end|finish|close|wrap\\s+up|eindig\\p{L}*|sluit\\s+af|termine[rz]?)\\s+(?:the\\s+talk\\s+|it\\s+|de\\s+presentatie\\s+)?(?:with|met|par|avec)\\s+" + det + "\\s+(?:" + word + "){0,2}" + one +   // (round 254: "End with a slide about next steps")
      "|(?<![\\p{L}])(?:een|a|an|une|un)\\s+(?:" + word + "){0,2}" + one + "(?:\\s+\\p{L}+){0,5}?\\s+(?:toe|toevoegen|invoegen|maken|aanmaken)(?![\\p{L}])", 'iu').test(String(request || ''));
  }
  /** The kinds of action a request may need, from its words (English, Dutch, French): a rewrite always; notes, a planned time, click steps, a new point or slide only when the words ask for them; nothing for a question. */
  function aiActionsFor(request, scope) {
    const text = String(request || '').toLowerCase(), has = pattern => new RegExp('(?<![\\p{L}])(?:' + pattern + ')', 'iu').test(text), whole = pattern => has('(?:' + pattern + ')(?![\\p{L}])');   // (has: the start of a word; whole: the whole word, so "dire" is not "direct")
    if (aiIsQuestion(text) || aiWantsIdeas(text)) return [];
    const kinds = [];
    if (whole('notes?|notities|notitie|sprekersnotities|orateur|say|zeggen|dire|script')) kinds.push('setNotes');
    const limit = /(?<![\p{L}])(?:i have|i['’]ve got|i only|ik heb|j['’]ai|n['’]ai)(?![\p{L}])/iu.test(text);   // ("I have 5 minutes" is a limit, not a time to set; "only for this slide" is not)
    if (aiAsksTiming(text) || (!limit && /\d+\s*-?\s*(?:seconds?|seconden|secondes|sec|s|minutes?|minuten|min)(?![\p{L}])/iu.test(text) && (whole('takes?|last|lasts|duurt|duren|dure|durent|prend|prennent|set|zet|stel|mets|fixe|planned|geplande|planifie|give|geef|donne|spend|time|besteed|passe') || /(?<![\p{L}])(?:slide|dia|diapositive|diapo)(?![\p{L}])/iu.test(text)))) kinds.push('setTime');
    if (has('click|klik|clic|appear|verschijn|apparai|affiche|show|effect|effet|animat|one by one|één voor één|un par un|reveal') || /(?<![\p{L}])(?<!(?:de|een|het)\s)toon(?![\p{L}])/iu.test(text)) kinds.push('setClick');   // (round 253: "toon" is a click only as a verb: "de toon" is the tone)
    if (has('add|voeg|ajoute|extra|another|nog een|one more|un autre|une autre|de plus') && (has('list|lijst|liste|points?|punt|items?|bullets?|opsomming') || !has('slides?|(?:slot|eind|afsluit|titel|start|openings|hoofdstuk|tussen|bedank|dank|vragen|samenvattings?)?dia|diapositives?'))) kinds.push('addPoint');   // (one more point: not when a new slide is meant, "een slotdia" too)
    if (scope !== 'selection' && aiAsksNewSlide(text)) kinds.push('addSlide', 'suggestChart');
    if (scope !== 'selection' && has('chart|grafiek|graphique|diagram')) kinds.push('suggestChart');
    if (scope !== 'selection' && has('move|order(?!\\s+me(?![\\p{L}]))|verplaats|volgorde|déplace|ordre')) kinds.push('reorder');
    if (scope !== 'selection' && !aiAsksTiming(text) && (has('split|splits|verdeel|divise|sépare') || /(?:make it|maak (?:het|dit|deze)|maak er|fais-en|fais en|rends-le)[^.?!]{0,20}(?:two slides|twee dia|deux diapositives)/iu.test(text) || /(?<![\p{L}])(?:turn|make|cut|maak|zet|transforme|fais)(?![\p{L}])[^.?!]{0,30}?(?<![\p{L}])(?:slide|dia|diapositive|diapo|it|this|het|dit|er)(?:\s*#?\s*\d{1,3})?\s+(?:(?:into|in|tot|en|van)\s+)?(?:2|3|4|two|three|four|twee|drie|vier|deux|trois|quatre)\s+(?:slides|dia['’]s|diapositives|diapos)(?![\p{L}])/iu.test(text))) kinds.push('splitSlide');   // ("two slides" alone is a number of new slides)
    if (has('translat|vertaal|tradu')) kinds.push('translate');
    const words = whole('long(?:er)?|lang(?:er|ere|e)?|kort(?:er|ere|e)?|courte?s?|tone|(?:de|een|het)\\s+toon|(?:le|du|un)\\s+ton') || has('rewrit|herschrijf|réécri|short|raccourci|words?|woord|mots?|texts?|tekst|texte|friendl|vriendelijk|aimable|clear|duidelijk|clair|simpl|eenvoud|chang|verander|improv|verbeter|amélior|fix|correct|punch|krachtig|formal|formeel|formele|formeler|formel|informal|informeel|informel|zakelijk|professionel|professional');   // (round 253: the tone, "formeler", "plus formel")
    const notesOnly = kinds.includes('setNotes') && whole('notes?|notities|notitie|sprekersnotities') && !/(?<![\p{L}])(?:and|en|et|also|ook|aussi|then|dan|puis)(?![\p{L}])/iu.test(text) && !has('titl|titre|texts?(?![\\p{L}])|tekst|texte|points?(?![\\p{L}])|punt|bullet|opsomming|slide\\s+text|words\\s+on|woorden\\s+op|mots\\s+sur|kop(?![\\p{L}])|heading|everything|alles|tout(?![\\p{L}])|too(?![\\p{L}])|includ\\p{L}*|inclus\\p{L}*|inbegrepen|as\\s+well|with(?![\\p{L}])|avec|met(?![\\p{L}])|plus\\s+(?:\\p{L}+\\s+)?(?:notes?|notities|notitie)|(?:its|ses|zijn|haar|hun)\\s+(?:speaker\\s+)?(?:notes?|notities)');   // (round 289: "Shorten the notes of slide 3" works on the notes only, never the slide's words too; a request that names the slide's words as well is a rewrite and notes)
    if (!notesOnly && (!kinds.length || words || (has('title|titel|titre') && !kinds.includes('setClick')))) kinds.unshift('rewrite');   // (new words: asked for, or nothing else was; "the title stays without a click" asks for no new title)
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
  /** True when the words ask what the assistant can do ("what can you do?", "help", "?", "wat kun je", "hulp", "que peux-tu faire", "aide"): answered at once with the quick-start chips, never with the model (round 273). */
  function aiCapabilityAsked(request) {
    const text = String(request || '').trim();
    if (/^\W*(?:help(?: me)?|hulp|help mij|aide|aidez-moi|aide-moi|hilfe)\W*$|^[\s?!.¿]*\?[\s?!.]*$/iu.test(text)) return true;
    return /^\W*(?:(?:so\s+)?what\s+(?:can|could)\s+(?:you|i|this|we)\s+(?:do|ask|say|help|make)|what\s+(?:do|are)\s+you\s+(?:do|able to do|good at|capable of)|what\s+are\s+(?:your|the)\s+(?:features|abilities|options|commands|capabilities)|how\s+can\s+you\s+help|wat\s+(?:kun|kan|kunt)\s+(?:je|jij|u|dit)\b|wat\s+(?:doe|kan)\s+(?:je|jij)\b|wat\s+kan\s+ik\s+(?:vragen|doen|zeggen)|wat\s+zijn\s+(?:je|uw|jouw)\s+mogelijkheden|que\s+(?:peux|peut|sais|fais)-(?:tu|on|vous)|que\s+(?:pouvez|puis)-(?:vous|je)\s+(?:faire|demander)|que\s+(?:puis-je|peut-on|peuvent)|qu['’]est-ce\s+que\s+(?:tu|vous)\s+(?:peux|pouvez|sais|fais)|comment\s+(?:peux|peut)-tu\s+m['’]aider)(?:\s+(?:all|you|allemaal|here|hier|for me|voor mij|pour moi|faire|doen|do|d['’]autre|else|nog meer|more))?[\s?!.]*$/iu.test(text);
  }
  /** True when a request asks how to do something with the editor ("how do I …", "hoe …", "comment …", but not "comment on …"; round 293: "where is …", "waar is …", "où est …" too): answered from the menus when no model is ready (round 273), whatever is selected (round 293). */
  function aiHowToAsked(request) {   // (round 291: a request that starts with hoe and a word ("hoe druk ik af?"), or comment and French words after it ("comment enregistrer ?") or a question mark; never "Comment this slide", "comment out the code", "Comment ça va")
    const text = String(request || '').trim(), french = '(?:je|j[\'’]|on|tu|vous|nous|faire|fait|fais|est-ce|puis|peut|peux|pouvez|dois|doit|faut|mettre|ajout\\p{L}*|enregistr\\p{L}*|sauvegard\\p{L}*|imprim\\p{L}*|exporter|changer|cr[ée]er|ins[ée]r\\p{L}*|supprim\\p{L}*|modifi\\p{L}*|ouvr\\p{L}*|partag\\p{L}*|utilis\\p{L}*|tradui\\p{L}*|affich\\p{L}*|cacher|masqu\\p{L}*|d[ée]plac\\p{L}*|r[ée]duire|agrandir|ça\\s+(?:marche|fonctionne)|ca\\s+(?:marche|fonctionne))(?![\\p{L}])';
    if (/^\W*how\s+(?:do|can|to|would|should|does)(?![\p{L}])/iu.test(text) || /^\W*hoe\s+\p{L}/iu.test(text)) return true;
    if (/^\W*(?:where\s+(?:is|are|do|does|can|could|would|should|will)|where['’]s|waar\s+(?:is|zijn|zit|zitten|staat|staan|vind|kan|kun|moet)|où\s+(?:est|sont|se\s+trouve\p{L}*|trouve\p{L}*|puis|peut|peux|dois|faut|ai)|ou\s+est)(?![\p{L}])/iu.test(text)) return true;   // (round 293: "where is the presenter view?", "waar staat de tijdlijn?", "où est l'export ?": the help index answers them too)
    if (!/^\W*comment\s/iu.test(text) || /^\W*comment\s+on(?![\p{L}])/iu.test(text) || /^\W*comment\s+(?:ça|ca)\s+va(?![\p{L}])/iu.test(text)) return false;
    return new RegExp('^\\W*comment\\s+' + french, 'iu').test(text) || /\?\s*$/.test(text);
  }
  /** True when a request is a question about how to do something (it gets an answer, not a change). "What", "wat" and "where" count only with a verb after them: "Wat korter graag" and "Where it says 2020, write 2024" are requests. */
  function aiIsQuestion(request) {
    const text = String(request || '');
    const polite = /^\W*(?:please|can you|could you|would you|will you|kun je|kan je|kunt u|kun jij|wil je|wilt u|wil jij|zou je|zou u|zou jij|peux-tu|pouvez-vous|pourrais-tu|pourriez-vous|veux-tu|voulez-vous|tu peux|vous pouvez|est-ce que (?:tu|vous) (?:peux|pouvez|pourrais|pourriez|veux|voulez))(?![\p{L}])/iu;
    if (polite.test(text)) return /(?<![\p{L}])(?:tell me|explain|show me how|leg\s+(?:me\s+)?uit|uitleggen|vertel\s+(?:me\s+)?(?:hoe|waar)|expliqu\p{L}*|dis-moi)(?![\p{L}])/iu.test(text);   // ("Wil je dit korter maken?" asks for a change; "Can you tell me how …?" is a question)
    const asks = [/^\s*(?:how|which|why|can i|could i|is there|hoe|welke|waarom|kan ik|comment|quel\p{L}*|pourquoi|est-ce|wie|wo|warum|welche\p{L}?|kann ich)(?![\p{L}])/iu,
      /^\s*(?:what|where)(?:['’]s|\s+(?:is|are|do|does|did|can|could|should|would|will|to|kind|type|happens|i|we|you))(?![\p{L}])/iu,
      /^\s*wat\s+(?:is|zijn|kan|kun|kunnen|doet|betekent|moet|moeten|zou|gebeurt|voor|heb|als|vind\p{L}*|denk\p{L}*|ontbreek\p{L}*|ontbreken|mist|mis|missen)(?![\p{L}])/iu,
      /^\s*(?:que\s+(?:penses|pensez|manque)|qu['’]en\s+pens)/iu,
      /^\s*waar\s+(?:is|zijn|kan|kun|kunnen|vind\p{L}*|zit|staat|moet|doe|doen)(?![\p{L}])/iu,
      /^\s*où\s+(?:est|sont|puis|peut|peux|trouve\p{L}*|se|dois|faut|ai|va)(?![\p{L}])|^\s*ou est(?![\p{L}])/iu];
    const command = /^\W*(?:please|can you|could you|would you|kun je|kan je|kunt u|peux-tu|pouvez-vous|make|add|write|rewrite|change|translate|show|set|give|create|remove|delete|move|split|shorten|fix|replace|put|turn|plan|maak|voeg|schrijf|herschrijf|verander|vertaal|toon|zet|geef|verwijder|verplaats|splits|verbeter|vervang|ajoute|écris|rends|fais|crée|traduis|montre|mets|supprime|déplace|divise|raccourcis|remplace)(?![\p{L}])/iu;
    if (asks.some(pattern => pattern.test(text))) return true;   // ("How do I give a slide a planned time?": the question word decides, before "give")
    return /\?\s*$/.test(text) && !command.test(text) && !/(?<![\p{L}])(?:say|zeggen|dire)(?![\p{L}])/iu.test(text) && !/(?<![\p{L}])(?:give|geef|donne|bedenk|suggest)(?![\p{L}])/iu.test(text);   // (a sentence that ends in "?" and starts with no command is a question)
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
  /** Round 251: a request that asks for a translation and more ("Translate the notes to Dutch and make the title shorter") cut in two at a joining word followed by a verb of its own:
      { translation (the part that names the translation), rest (the other parts, '' when there are none) }. "en anglais" is no joining word: a verb must follow. */
  function aiSplitTranslation(request) {
    const text = String(request || ''), verbs = 'make|add|write|rewrite|change|shorten|give|set|put|move|split|remove|delete|fix|improve|maak|voeg|schrijf|herschrijf|verander|geef|zet|verwijder|verplaats|splits|verbeter|kort|rends|ajoute|écris|réécris|raccourcis|fais|mets|donne|supprime|déplace|divise|corrige|améliore|mach|füge|schreibe|kürze|ändere|setze|gib|translate|vertaal|traduis|übersetze';
    const joins = new RegExp('\\s*[,;]?\\s+(?:and then|and|then|en dan|en daarna|en|dan|daarna|et puis|et|puis|ensuite|und dann|und|dann)\\s+(?=(?:' + verbs + ')(?![\\p{L}]))', 'giu');
    const parts = text.split(joins).map(part => part.trim()).filter(Boolean), translating = /(?<![\p{L}])(?:translat\p{L}*|vertaal\p{L}*|vertalen|tradui\p{L}*|traduction|übersetz\p{L}*)(?![\p{L}])/iu;
    const at = parts.findIndex(part => translating.test(part));
    if (parts.length < 2 || at < 0) return { translation: text, rest: '', restFirst: false };
    const rest = parts.filter((part, k) => k !== at);
    return { translation: aiCarryObject(parts[at], rest.join(' ')), rest: rest.join('; '), restFirst: at > 0 };   // (round 252: the request's order is kept: a change asked before the translation is done first)
  }
  /** Round 252: a translation part that names no text or only "it" ("translate it to French", "Translate", "vertaal het") takes the text the other part names ("the title"); else it stays as written. */
  function aiCarryObject(part, other) {
    const named = /(?<![\p{L}])(?:(?:the|de|het|le|la|les|den|die|das)\s+)?(?:speaker\s+)?(?:subtitle|title|heading|notes|text|point\s+\d+|ondertitel|titel|notities|tekst|punt\s+\d+|sous-titre|titre|texte|point\s+\d+|untertitel|überschrift|notizen)(?![\p{L}])/iu.exec(String(other || ''));
    const verb = /^((?:please\s+)?(?:translat\p{L}*|vertaal\p{L}*|vertalen|tradui\p{L}*|übersetz\p{L}*))(?:-(?:le|la|les)|\s+(?:it|them|this|that|het|ze|dit|dat|le|la|les|es|sie|ihn))?(?=\s+(?:to|into|in|naar|en|ins|auf)(?![\p{L}])|\s*$)/iu.exec(String(part || ''));
    return named && verb ? verb[1] + ' ' + named[0] + part.slice(verb[0].length) : part;
  }
  /** Round 251: where a new slide goes when the request says so: { after (the number of the slide it comes after; 0: at the start), slide (the number the request names), end (round 254: at the end of the talk), chapter (round 254: at the end of chapter n, -1 the current chapter) } ("after slide 3", "na dia 3", "après la diapositive 3", "nach Folie 3"; "before slide 4" is after 3, round 252: "voor dia 4" too, and "before slide 1" is the start; "at the end", "aan het einde", "à la fin", "end with"), or null when it names no place. */
  function aiNewSlidePlace(request) {
    const chapter = /(?<![\p{L}])(?:at\s+the\s+end\s+of|to\s+the\s+end\s+of|end\s+of|aan\s+het\s+eind(?:e)?\s+van|op\s+het\s+eind(?:e)?\s+van|einde\s+van|à\s+la\s+fin\s+du|a\s+la\s+fin\s+du|fin\s+du|am\s+ende\s+(?:des|von))\s+(?:(?:the|this|het|dit|deze|de|ce|le|dem|diesem)\s+)?(?:chapter|hoofdstuk|chapitre|kapitel)(?:s)?(?:\s+(\d{1,2}))?(?![\p{L}\p{N}])/iu.exec(String(request || ''));
    if (chapter) return { after: 0, slide: 0, chapter: chapter[1] ? Number(chapter[1]) : -1 };   // (round 254: "at the end of chapter 2" is the end of that chapter, -1 the current one; the caller finds its last slide)
    if (/(?<![\p{L}])(?:at\s+the\s+end|to\s+the\s+end|end\s+with|aan\s+het\s+eind(?:e)?|op\s+het\s+eind(?:e)?|achteraan|eindig\p{L}*\s+met|à\s+la\s+fin|a\s+la\s+fin|termine[rz]?\s+(?:par|avec)|am\s+ende)(?![\p{L}])/iu.test(String(request || ''))) return { after: 0, slide: 0, end: true };
    const slide = '(?:the\\s+|de\\s+|la\\s+|l[\'’]\\s*|der\\s+)?(?:slide|dia|diapositive|diapo|folie)\\s+(?:n[or°]\\.?\\s*)?(\\d{1,3})(?![\\p{N}])';
    const after = new RegExp('(?<![\\p{L}])(?:after|na|achter|après|apres|nach)\\s+' + slide, 'iu').exec(String(request || ''));
    if (after && Number(after[1]) > 0) return { after: Number(after[1]), slide: Number(after[1]) };
    const before = new RegExp('(?<![\\p{L}])(?:before|vóór|voor|avant|vor)\\s+' + slide, 'iu').exec(String(request || ''));
    return before && Number(before[1]) > 0 ? { after: Number(before[1]) - 1, slide: Number(before[1]) } : null;
  }
