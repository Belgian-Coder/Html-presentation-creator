//@ Section 17: the AI assistant's request routing (round 253): the slide a request names ("slide 4", "dia 4", "la diapositive 4", "the slide called Pricing", round 254: "slide #4", "the 4th slide", "slide four", "the last slide", "slides 3 to 5"), a change of layout ("make slide 4 into a comparison", "make slide 5 a comparison"), a closing slide, a slide to delete, the route a request takes (target slide, layout search, scope, kinds of action, notes for every slide), the facts a rewrite must keep (keys, "press X", numbers) and the prompt for one slide's notes.
//@ uses: aiActionsFor, aiAsksNewSlide, aiChooseScope, aiIsQuestion, aiNewSlidePlace (from 17-editor-ai-requests, 17-editor-ai-assistant)
//@ where: editor-only
  /* ---- Routing a request (pure helpers, unit-tested in tests/ai-253.test.mjs and tests/ai-254.test.mjs) ---- */
  /** The words of a slide ("slide", "dia", "diapositive", "diapo", "Folie"), for the patterns below. */
  const AI_SLIDE_WORD = '(?:slide|dia|diapositive|diapo|folie)';
  /** The layouts a request may ask a slide to become, in English, Dutch and French (the word is what + New slide's search gets). */
  const AI_LAYOUT_NOUNS = 'comparisons?|compare|vergelijking(?:en)?|comparaisons?|timelines?|tijdlijn(?:en)?|chronologies?|frises?(?:\\s+chronologiques?)?|charts?|graphs?|grafiek(?:en)?|graphiques?|diagrammes?|diagrams?|quotes?|citaat|citations?|cards?|kaart(?:en|jes)?|cartes?|agendas?|steps|stappen|étapes|etapes|process(?:us)?|proces|statements?|big\\s+numbers?|groot\\s+getal|grand\\s+nombre|chapter(?:\\s+slide)?|hoofdstuk(?:dia)?|chapitre|tables?|tabel(?:len)?|tableaux?|tableau|before[-\\s]and[-\\s]after|voor\\s+en\\s+na|avant[-\\s]après|quiz|poll|peiling|sondage|roadmap|funnel|trechter|entonnoir|matrix|matrice|venn(?:\\s+diagram)?|cycle|cyclus|pyramid|piramide|pyramide|two\\s+columns|twee\\s+kolommen|deux\\s+colonnes|title\\s+slide|titeldia|kanban|checklist|mind\\s+map|mindmap|carte\\s+mentale|team|map|kaart|carte|ranking|rangschikking|classement|versus';
  /** Words after a second number that make it a count, not a slide ("slides 3 and 2 columns", "dia 3 et 2 colonnes"). */
  const AI_NOT_A_LIST_COUNT = '(?!\\s*(?:columns?|kolommen?|colonnes?|points?|bullets?|punten|puces?|lines?|regels?|lignes?|items?)(?![\\p{L}]))';
  /** After a number: not a unit of time, a share or a count of times ("10 seconds", "2 min", "90 seconden", "50 %", "2x", "3 keer"), for the patterns below (round 253). */
  const AI_NOT_A_DURATION = '(?!\\s*(?:s|secs?|seconds?|seconden|secondes?|min|mins|minutes?|minuten|minuut|%|x|times|keer|fois)(?![\\p{L}]))';
  /** The numbers one to thirty as words, in English, Dutch and French, by their value (round 255: the compound ones, "dix-sept", "vingt-et-un", "eenentwintig", "twenty-one"; round 254: "slide four", "dia vier", "la diapositive quatre"); "one", "een", "un" and "une" are left out: they are articles and pronouns too ("the slide one by one"). */
  const AI_NUMBER_WORDS = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, 'twenty-one': 21, 'twenty-two': 22, 'twenty-three': 23, 'twenty-four': 24, 'twenty-five': 25, 'twenty-six': 26, 'twenty-seven': 27, 'twenty-eight': 28, 'twenty-nine': 29, thirty: 30, twee: 2, drie: 3, vier: 4, vijf: 5, zes: 6, zeven: 7, acht: 8, negen: 9, tien: 10, elf: 11, twaalf: 12, dertien: 13, veertien: 14, vijftien: 15, zestien: 16, zeventien: 17, achttien: 18, negentien: 19, twintig: 20, eenentwintig: 21, tweeëntwintig: 22, tweeentwintig: 22, drieëntwintig: 23, drieentwintig: 23, vierentwintig: 24, vijfentwintig: 25, zesentwintig: 26, zevenentwintig: 27, achtentwintig: 28, negenentwintig: 29, dertig: 30, deux: 2, trois: 3, quatre: 4, cinq: 5, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16, 'dix-sept': 17, 'dix-huit': 18, 'dix-neuf': 19, vingt: 20, 'vingt-et-un': 21, 'vingt-deux': 22, 'vingt-trois': 23, 'vingt-quatre': 24, 'vingt-cinq': 25, 'vingt-six': 26, 'vingt-sept': 27, 'vingt-huit': 28, 'vingt-neuf': 29, trente: 30 };
  /** The ordinal words first to tenth, in English, Dutch and French, by their value (round 254: "the fourth slide", "de vierde dia", "la quatrième diapositive"). */
  const AI_ORDINAL_WORDS = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, eerste: 1, tweede: 2, derde: 3, vierde: 4, vijfde: 5, zesde: 6, zevende: 7, achtste: 8, negende: 9, tiende: 10, première: 1, premiere: 1, deuxième: 2, deuxieme: 2, troisième: 3, troisieme: 3, quatrième: 4, quatrieme: 4, cinquième: 5, cinquieme: 5, sixième: 6, sixieme: 6, septième: 7, septieme: 7, huitième: 8, huitieme: 8, neuvième: 9, neuvieme: 9, dixième: 10, dixieme: 10 };
  /** After a number: not a count of things or a manner ("the slide two more points", "de dia twee kolommen", "two by two", "two at a time"), for a number word in AI_SLIDE_NUMBER (round 254; digits stay a slide number: "give slide 3 more points"). */
  const AI_NOT_A_COUNT = '(?!\\s+(?:by|more|at\\s+a\\s+time|columns?|kolommen|kolom|colonnes?|rows?|rijen|lignes?|points?|punten|slides|dia[\'’]s|diapositives|diapos|folien|parts?|delen|parties|meer|de\\s+plus|par)(?![\\p{L}]))';
  /** The number after a slide word: digits ("slide 4", "slide3", "slide #4", "dia nr. 4") or a number word ("slide four"; round 255: the longest word first, so "dix-sept" is never "dix"), for the patterns below (round 254). */
  const AI_SLIDE_NUMBER = '(?:\\s*#\\s*|\\s+n[or°]\\.?\\s*|\\s*)(\\d{1,3})(?![\\p{N}])|\\s+(' + Object.keys(AI_NUMBER_WORDS).sort((a, b) => b.length - a.length).join('|') + ')(?![\\p{L}])' + AI_NOT_A_COUNT;
  /** The last slide of the talk ("the last slide", "the closing slide", "de laatste dia", "de slotdia", "la dernière diapositive") and the first ("the first slide", "de eerste dia", "la première diapositive"), for aiSlideOfRequest (round 254). */
  const AI_SLIDE_END = '(?<![\\p{L}])(?:(last|closing|final|laatste|dernière|derniere)\\s+' + AI_SLIDE_WORD + '|(slotdia)|' + AI_SLIDE_WORD + '\\s+(?:de\\s+)?(?:(conclusion|fin)))(?![\\p{L}])';
  /** The slide itself as the object of a change of layout ("it", "this", "er", "this slide", "slide 4", "slide #4", "la diapositive 4", "deze dia", round 254: "the slide called Next steps", "the last slide"), for aiLayoutAsked (round 253). */
  const AI_SLIDE_ITSELF = '(?:(?:(?:this|that|the|deze|die|de|het|la|cette|cet|ce|le)\\s+|l[\'’]\\s*)?(?:(?:last|first|closing|final|laatste|eerste|dernière|première)\\s+)?' + AI_SLIDE_WORD + '(?:(?:\\s*#\\s*|\\s+n[or°]\\.?\\s*|\\s*)\\d{1,3}|\\s+(?:called|named|titled|met de (?:naam|titel)|genaamd|getiteld|intitulée|appelée|nommée)\\s+["“‘\'«]?[^"”’»,.;:!?]{1,40}?["”’»]?)?|it|this|that|dit|deze|die|het|ça|cela|er)';
  /** Chart words: a chart of numbers is suggestChart's, a change of layout only when "layout" is said (round 253). */
  const AI_CHART_NOUNS = '(?:charts?|graphs?|grafiek(?:en)?|graphiques?)(?![\\p{L}])';
  /** The slide a request names: { number (from 1), missing (true when the deck has fewer slides), range ([first, last] for "slides 3 to 5"), list (round 255: [3, 7] for "slides 3 and 7") }, or null ("slide 4", "dia 4", "la diapositive 4", "Folie 4", "slide #4", "slide four", "the 4th slide", "the last slide", "the slide called Pricing", "de dia met de titel Prijzen", "la diapositive intitulée Prix"); never the place of a new slide ("add a slide after slide 3"). `slides`: [{ name, title, backup }] in order. */
  function aiSlideOfRequest(request, slides) {
    const text = String(request || ''), list = slides || [], found = number => ({ number, missing: number > list.length });
    if (aiAsksNewSlide(text)) return null;   // (the place of a new slide is aiNewSlidePlace's)
    const comma = new RegExp('(?<![\\p{L}])(?:slides?|dia[\'’]s|dia|diapositives?|diapos?|folien|folie)\\s+#?(\\d{1,3}(?:\\s*,\\s*#?\\d{1,3})*)\\s*(?:,|and|&|en|et|und)\\s*#?(\\d{1,3})(?![\\p{N}])' + AI_NOT_A_DURATION + AI_NOT_A_LIST_COUNT, 'iu').exec(text);   // (round 265: "slides 3, 4 and 5" is a list of three)
    const commaNumbers = comma && /,/.test(comma[0]) ? Array.from(new Set((comma[1] + ',' + comma[2]).split(',').map(each => Number(each.replace('#', '').trim())))).filter(each => each > 0) : [];
    if (commaNumbers.length > 1) return Object.assign(found(commaNumbers[0]), { missing: commaNumbers.some(each => each > list.length), list: commaNumbers });
    const several = new RegExp('(?<![\\p{L}])(?:slides|dia[\'’]s|diapositives|diapos|folien)\\s+(\\d{1,3})\\s*(to|through|-|–|and|&|tot(?:\\s+en\\s+met)?|t/m|en|à|a|et|bis|und)\\s*(\\d{1,3})(?![\\p{N}])' + AI_NOT_A_DURATION + AI_NOT_A_LIST_COUNT, 'iu').exec(text);   // (round 254: "slides 3 to 5"; round 255: "slides 3 and 7", "dia's 3 en 7" are two slides, no range)
    const range = several || new RegExp('(?<![\\p{L}])(?:slide|dia|diapositive|diapo|folie)\\s+(\\d{1,3})\\s*(and|&|en|et|und)\\s*(\\d{1,3})(?![\\p{N}])' + AI_NOT_A_DURATION + AI_NOT_A_LIST_COUNT, 'iu').exec(text);   // (round 260: "slide 3 and 4" is two slides as "slides 3 and 4" is; a singular word never makes a range: "move slide 3 to 5")
    const through = range ? null : new RegExp('(?<![\\p{L}])(?:slide|dia|diapositive|diapo|folie)\\s+(\\d{1,3})\\s*(through|thru|tot\\s+en\\s+met|t/m|bis)\\s*(\\d{1,3})(?![\\p{N}])' + AI_NOT_A_DURATION, 'iu').exec(text);   // (round 258: "hide slide 3 through 5", "dia 4 tot en met 6": one slide word, a connector that cannot mean a place)
    const pair = range && /^(?:and|&|en|et|und)$/i.test(range[2]), first = range || through ? Number((range || through)[1]) : 0, second = range || through ? Number((range || through)[3]) : 0;
    if (pair && first > 0 && second > 0 && second !== first) return Object.assign(found(first), { missing: Math.max(first, second) > list.length, list: [first, second] });
    if ((range || through) && !pair && first > 0 && second >= first) return Object.assign(found(first), { missing: second > list.length, range: [first, second] });
    const number = new RegExp('(?<![\\p{L}])(?<!(?<![\\p{L}])(?:this|that|deze|die|dit|cette|cet|ce)\\s+)' + AI_SLIDE_WORD + '(?:' + AI_SLIDE_NUMBER + ')' + AI_NOT_A_DURATION, 'iu').exec(text);   // (round 253: "this slide 10 seconds shorter" names no slide 10)
    if (number && number[1] && Number(number[1]) === 0) return { number: 0, missing: true, name: '0' };   // (round 265: there is no slide 0; it is never the open slide)
    if (number && (number[1] ? Number(number[1]) > 0 : true)) return found(number[1] ? Number(number[1]) : AI_NUMBER_WORDS[number[2].toLowerCase()]);
    const ordinal = new RegExp('(?<![\\p{L}\\p{N}])(?:(\\d{1,2})(?:st|nd|rd|th|e|de|ste|ème|eme)|(' + Object.keys(AI_ORDINAL_WORDS).join('|') + '))\\s+' + AI_SLIDE_WORD + '(?![\\p{L}])', 'iu').exec(text);   // (round 254: "the 4th slide", "de vierde dia", "la 4e diapositive")
    if (ordinal && (ordinal[1] ? Number(ordinal[1]) > 0 : true)) return found(ordinal[1] ? Number(ordinal[1]) : AI_ORDINAL_WORDS[ordinal[2].toLowerCase()]);
    const end = new RegExp(AI_SLIDE_END, 'iu').exec(text);   // (round 254: "the last slide" is the last slide of the talk, before the backup slides)
    if (end && list.length) { const talk = list.map((slide, at) => (slide && slide.backup ? 0 : at + 1)).filter(Boolean); return Object.assign(found(talk.length ? talk[talk.length - 1] : list.length), { last: true }); }
    const called = new RegExp('(?<![\\p{L}])' + AI_SLIDE_WORD + '\\s+(?:called|named|titled|with the title|met de (?:naam|titel)|genaamd|getiteld|die heet|intitulée|appelée|nommée|qui s[\'’]appelle)\\s+["“‘\'«]?\\s*', 'iu').exec(text);
    if (!called) return null;
    const flat = value => String(value || '').toLowerCase().replace(/\s+/g, ' ').trim(), rest = flat(text.slice(called.index + called[0].length));
    const fits = value => !!flat(value) && rest.startsWith(flat(value)) && !/^[\p{L}\p{N}]/u.test(rest.slice(flat(value).length));   // (the title, then the end of a word: "Pricing punchier", "« Pricing » plus claire")
    const best = list.map((slide, at) => ({ at, size: Math.max(fits(slide.title) ? flat(slide.title).length : 0, fits(slide.name) ? flat(slide.name).length : 0) })).filter(item => item.size).sort((x, y) => y.size - x.size)[0];
    return best ? { number: best.at + 1, missing: false } : { number: 0, missing: true, name: (/^[^\s"”’'»,.;:!?]+/u.exec(rest) || [''])[0] };
  }
  /** The one-word layout nouns of AI_LAYOUT_NOUNS (5 letters or more, their optional endings left off), for the typo match of aiLayoutAsked (round 254). */
  function aiLayoutWords() { return Array.from(new Set(AI_LAYOUT_NOUNS.split('|').map(entry => entry.replace(/\(\?:[^)]*\)\??/g, '').replace(/(\p{L})\?/gu, '')).filter(word => /^\p{L}{5,}$/u.test(word)))); }
  /** True when two words differ by one letter added, left out, changed or two letters swapped ("timline", "timelnie" for "timeline"). */
  function aiOneEdit(word, other) {
    if (word === other || Math.abs(word.length - other.length) > 1) return false;
    let at = 0;
    while (at < word.length && word[at] === other[at]) at++;
    if (word.length === other.length) return word.slice(at + 1) === other.slice(at + 1) || (word[at] === other[at + 1] && word[at + 1] === other[at] && word.slice(at + 2) === other.slice(at + 2));
    return word.length > other.length ? word.slice(at + 1) === other.slice(at) : word.slice(at) === other.slice(at + 1);
  }
  /** The request with each word one typo away from a layout noun written right ("Make slide 3 into a timline": "timeline"); the same text when none is. */
  function aiFixLayoutTypos(request) {
    const nouns = aiLayoutWords();
    return String(request || '').replace(/\p{L}{5,}/gu, word => { const lower = word.toLowerCase(); if (nouns.includes(lower)) return word; const near = nouns.find(noun => aiOneEdit(lower, noun)); return near || word; });
  }
  /** The layout a request asks a slide to become, as the words + New slide's search gets ("Make slide 4 into a comparison", "Maak van dia 4 een vergelijking", "Transforme la diapositive 4 en comparaison", "change the layout to cards", "maak er een tijdlijn van", round 254: "Make slide 5 a comparison", "Maak van dia 4 twee kolommen", a layout word with one typo), or ''. */
  function aiLayoutAsked(request) {
    const text = String(request || ''), fixed = aiFixLayoutTypos(text);
    return aiLayoutIn(text) || (fixed !== text ? aiLayoutIn(fixed) : '');
  }
  /** The layout the words of a request ask the slide to become, or '' (aiLayoutAsked without the typo match). */
  function aiLayoutIn(text) {
    const noun = '(' + AI_LAYOUT_NOUNS + ')(?![\\p{L}])', shape = '(?!' + AI_CHART_NOUNS + ')' + noun, it = AI_SLIDE_ITSELF;   // (shape: a layout but no chart, for the patterns without "layout")
    if (aiIsQuestion(text)) return '';   // ("How do I make this into a timeline?" asks for the way)
    const patterns = [   // (round 253: only the slide itself becomes a layout: "Turn these numbers into a chart" or "Change the title to the team" is no change of layout)
      '(?<![\\p{L}])(?:make|turn|change|convert|transform|redo|rebuild|switch|reformat)(?:\\s+' + it + ')?\\s+(?:into|to|as)\\s+(?:a\\s+|an\\s+|the\\s+)?' + shape,
      '(?<![\\p{L}])(?:make|turn)\\s+' + it + '\\s+(?:a\\s+|an\\s+|(?=(?:two|2)\\s))' + shape + '(?!\\s+(?!(?:of|with|about|for|on|layout|slide|please|instead|again)(?![\\p{L}]))\\p{L})',   // (round 254: "Make slide 5 a comparison", "Slide 8: make it a timeline", "Make the slide called Next steps a checklist")
      '(?<![\\p{L}])(?:layout|lay-out)(?![\\p{L}])[^.?!]{0,30}?(?<![\\p{L}])(?:to|into|as|naar|in|en)\\s+(?:a\\s+|an\\s+|the\\s+|een\\s+|une?\\s+)?' + noun,
      '(?<![\\p{L}])(?:use|gebruik|utilise)\\s+(?:a|an|the|een|de|une?|la|le)\\s+' + noun + '\\s+(?:layout|lay-out|indeling)',
      '(?<![\\p{L}])maak\\s+van\\s+' + it + '\\s+(?:(?:een|de)\\s+|(?=(?:twee|2)\\s))' + shape,
      '(?<![\\p{L}])maak\\s+er\\s+(?:een\\s+)?' + shape + '\\s+van(?![\\p{L}])',
      '(?<![\\p{L}])maak\\s+(?:deze|die|dit|de)\\s+(?:dia|slide)(?:\\s+\\d{1,3})?\\s+(?:tot\\s+)?een\\s+' + shape,
      '(?<![\\p{L}])maak\\s+dia\\s+\\d{1,3}\\s+(?:tot\\s+)?een\\s+' + shape,
      '(?<![\\p{L}])(?:zet|verander|wijzig|giet|vorm)(?:\\s+' + it + ')?\\s+(?:om\\s+)?(?:in|naar|tot)\\s+(?:een\\s+)?' + shape,
      '(?<![\\p{L}])(?:transform|change|convertis|convertir|refais|passe|mets)\\p{L}*(?:\\s+' + it + ')?\\s+en\\s+(?:une?\\s+)?' + shape,
      '(?<![\\p{L}])fais\\s+(?:de\\s+|d[\'’]\\s*)' + it + '\\s+(?:une?\\s+|(?=(?:deux|2)\\s))' + shape,
      '(?<![\\p{L}])fais-en\\s+une?\\s+' + shape,
    ];
    for (const pattern of patterns) { const found = new RegExp(pattern, 'iu').exec(text); if (found) return found[found.length - 1].replace(/\s+/g, ' ').trim(); }
    return '';
  }
  /** The layouts a closing slide may have (round 253): thanks (contact and questions) and a title with points (the next steps). */
  const AI_CLOSING_LAYOUTS = ['thanks', 'title-bullets'];
  /** True when a request asks for a closing slide ("a closing slide", "een slotdia", "une diapositive de conclusion", "a call to action", "een oproep tot actie", "un appel à l'action", round 254: "a thank-you slide", "een dankdia", "at the end", "aan het einde", "à la fin", "end with a slide"). */
  function aiClosingAsked(request) {
    const text = String(request || '');
    return /(?<![\p{L}])(?:closing|final|last|ending|wrap-?up|conclusion|conclusie|call\s+to\s+action|slot(?:dia|woord)?|eind(?:dia)?|einde|afsluit\p{L}*|afsluiting|laatste|oproep\s+tot\s+actie|dernière|derniere|finale|de\s+fin|clôture|cloture|appel\s+à\s+l[’']action|appel\s+a\s+l[’']action|at\s+the\s+end|to\s+the\s+end|à\s+la\s+fin|a\s+la\s+fin|end\s+with|eindig\p{L}*\s+met|sluit\s+af\s+met|termine[rz]?\s+(?:par|avec))(?![\p{L}])/iu.test(text) || aiThanksSlideAsked(text);
  }
  /** True when a request names a thank-you slide: thanks next to a slide word ("a thank-you slide", "a thanks slide", "een dankdia", "een bedankdia", "a slide to thank the audience", "une diapositive de remerciements", "une diapo merci"), never thanks alone ("Add a slide about pricing, thanks", "dankzij"). */
  function aiThanksSlideAsked(text) {
    const thanks = '(?:thank[-\\s]?you|thanks|thank|dank(?:je(?:wel)?|u(?:wel)?)?|bedank(?:t|ing|en)?|merci|remerciements?)';
    return new RegExp('(?<![\\p{L}])(?:' + thanks + '[-\\s]?' + AI_SLIDE_WORD + '(?![\\p{L}])|(?:be)?dank(?:je(?:wel)?|u(?:wel)?)?-?dia(?![\\p{L}])|' + AI_SLIDE_WORD + '\\s+(?:(?:of|with|for|saying|to|de|met|om\\s+te|van|voor|pour|du|des)\\s+)?(?:(?:the|a|un|une|le|la|les|het|de)\\s+)?[«"“‘\']?\\s*' + thanks + '(?![\\p{L}]))', 'iu').test(text);
  }

  /** True when a request asks to delete a slide ("Delete slide 12", "Remove the last slide", "Verwijder dia 5", "Supprime la diapositive 3"), which the assistant leaves to Slide › Delete this slide (round 254); not "delete the title of slide 4", "remove the slide's notes", "Delete slide 4's title" or "Delete the slide numbers". */
  function aiAsksDelete(request) {
    return new RegExp('^\\W*(?:please\\s+)?(?:delete|remove|verwijder|wis|supprime[rz]?|efface[rz]?)\\s+(?:the\\s+|this\\s+|that\\s+|de\\s+|deze\\s+|die\\s+|la\\s+|cette\\s+|les\\s+)?(?:(?:last|first|laatste|eerste|dernière|première)\\s+)?(?:slides?|dia[\'’]s|dia|diapositives?|diapos?|folie)(?![\\p{L}])(?!(?:\\s*#?\\s*\\d{1,3})?[\'’]s?(?![\\p{L}]))(?!(?:\\s*#?\\s*\\d{1,3})?\\s+(?:notes?|notities|title|titel|titre|text|tekst|texte|numbers?|nummers?|numéros?|numbering|nummering|numérotation|background|achtergrond|fond|pictures?|images?|afbeelding(?:en)?|photos?|foto[\'’]?s?|footer|voettekst|transitions?|overgang(?:en)?|animations?|animaties?|bullets?|points?|punten|timing|time|tijd|temps)(?![\\p{L}]))', 'iu').test(String(request || ''));
  }
  /** The place of a new slide at the end of a chapter (round 254): `place.chapter` is its number (-1: the chapter of slide `current`); { after, slide, chapter } after its last slide, or the place unchanged when the slides carry no chapter or there is no such chapter (`missing`). `slides`: [{ chapter (the chapter's title), backup }]. */
  function aiChapterEndPlace(place, slides, current) {
    const list = slides || [], runs = [];
    list.forEach((slide, at) => { if (!slide || slide.backup || !slide.chapter) return; const last = runs[runs.length - 1]; if (last && last.title === slide.chapter && last.end === at) last.end = at + 1; else runs.push({ title: slide.chapter, start: at + 1, end: at + 1 }); });
    const run = place.chapter === -1 ? runs.find(item => current >= item.start && current <= item.end) : runs[place.chapter - 1];
    if (run) return { after: run.end, slide: run.end, chapter: place.chapter };
    return list.some(slide => slide && slide.chapter) && place.chapter > 0 ? Object.assign({}, place, { missing: true, count: runs.length }) : place;
  }
  /** The route a request takes (round 253): { slide (the number it names, 0: the current one), missing, layout (search words for Change layout, ''), scope ('slide', 'selection', 'deck'), kinds (the kinds of action, aiActionsFor), notesEvery (notes for every slide, one slide at a time), closing,
      round 254: range ([first, last] for "slides 3 to 5", or null), remove (a slide to delete), place (where a new slide goes: aiNewSlidePlace, or null);
      round 255: list ([3, 7] for "slides 3 and 7"), courtesy (aiCourtesy), command (a plain command: aiPlainCommand), version (a talk version: aiShorterAsk), timing (the seconds of a timing plan), proofread (aiProofreadAsked) }.
      `info`: { slides: [{ name, title, backup, chapter (round 254: its chapter's title) }], current (round 254: the number of the slide on show), chosen (the scope the person chose, ''), selection (true when a text is selected) }. */
  function aiRoute(request, info) {
    const text = String(request || ''), named = aiIsQuestion(text) ? null : aiSlideOfRequest(text, info.slides);   // (a question about slide 4 is answered, the editor stays where it is)
    const scope = named && !info.chosen ? 'slide' : aiChooseScope(info.chosen || '', !!info.selection && !named && !(aiAsksNewSlide(text) && !info.chosen && !(/(?<![\p{L}])(?:this|these|dit|deze|ce|cette|ça)(?![\p{L}])/iu.test(text) && !/(?<![\p{L}])(?:add|voeg|ajout\p{L}*|insert\p{L}*|insère|create|crée|make\s+me|fais|build)\s+(?:me\s+|nog\s+)?(?:a|an|one|een|une|un|\d+|two|three|twee|drie|deux|trois)(?![\p{L}])/iu.test(text))), text);   // (round 271: asking for a new slide with a text selected works on the slide, unless the words point at the selection: "Make this a new slide title")   // (a named slide: that slide, never the selection on this one)
    const question = aiIsQuestion(text), courtesy = question ? '' : aiCourtesy(text), remove = !question && aiAsksDelete(text), layout = scope === 'selection' || remove || courtesy ? '' : aiLayoutAsked(text);
    const side = { selection: !!info.selection && !named }, command = question || courtesy || layout ? null : aiPlainCommand(text, info.slides, info.current || 0, info.themes, side), version = question || command || aiPlansTalk(text) ? null : aiShorterAsk(text);   // (round 255: plain commands and talk versions need no model)
    const notThis = command || courtesy || layout || remove ? null : aiNotThis(text);   // (round 269: a font, colour, picture or small talk is answered with a menu path, never sent to the model)
    const timing = question || command || version ? 0 : aiPlansTalk(text) ? aiTotalSeconds(text) : 0, proofread = !command && !layout && aiProofreadAsked(text);
    const kinds = layout || remove || courtesy || command || version || timing || side.refusal || notThis ? [] : proofread ? ['rewrite'] : aiActionsFor(text, scope);
    const asked = kinds.includes('addSlide') ? aiNewSlidePlace(text) : null, closing = kinds.includes('addSlide') && !(asked && asked.chapter) && aiClosingAsked(text);   // (round 254: "at the end of chapter 2" is no closing slide)
    const place = asked && asked.chapter ? aiChapterEndPlace(asked, info.slides, info.current) : asked || (closing ? { end: true, after: 0, slide: 0 } : null);
    const target = command && command.kind !== 'newLayout' ? command : named;   // (a command's own slide: "Move slide 3 after slide 7" works on slide 3)
    const count = (info.slides || []).length, goneAt = target && target.missing ? (target.list ? target.list.find(each => each > count) : target.range ? Math.max(target.range[0], count + 1) : 0) : 0;   // (round 265: the number a list or range lacks is the one said: "Delete slide 3 and 99" has no slide 99)
    const none = target && target.missing && (target.name || target.missingName) === '0';   // (slide 0: the number is said as "0")
    return { slide: target && !target.missing ? (target.number || target.slide) : 0, missing: !!(target && target.missing), missingName: target && (target.name || target.missingName) || '', number: none ? '0' : goneAt || (target ? (target.number || target.slide) : 0), refusal: side.refusal || notThis || null, range: named && named.range || null, list: named && named.list || null, layout, scope: command || version || timing ? 'deck' : scope, kinds,
      notesEvery: scope === 'deck' && kinds.includes('setNotes'), closing, remove, place, courtesy, command, version, timing, proofread };
  }
  /** Key names a note may tell to press (round 254: "press release", "type of chart", "hit the ground" name no key). */
  const AI_KEY_NAMES = ['enter', 'return', 'esc', 'escape', 'space', 'spacebar', 'tab', 'ctrl', 'control', 'shift', 'alt', 'option', 'cmd', 'command', 'home', 'end', 'delete', 'del', 'backspace', 'pageup', 'pagedown', 'up', 'down', 'left', 'right', 'spatie', 'spatiebalk', 'espace', 'entrée', 'entree', 'échap', 'echap', 'retour', 'pijl', 'flèche'];
  /** The facts a rewrite must keep that the new words lost (round 253): the keys (`keys`: the words of the text's <kbd> parts), the key after "press", "druk op", "appuyez sur" (round 254: only one capital letter, a sign, F1 to F12 or a key name), and every number (compared by its digits: "1,000" is "1000"); [] when none was lost. */
  function aiLostFacts(before, after, keys) {
    const old = String(before || ''), fresh = String(after || ''), lost = [], has = word => new RegExp('(?<![\\p{L}\\p{N}])' + word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}\\p{N}])', 'iu').test(fresh);
    (keys || []).map(key => String(key).trim()).filter(Boolean).forEach(key => { if (!has(key) && !lost.includes(key)) lost.push(key); });
    const isKey = word => /^\p{Lu}$/u.test(word) || /^[^\s\p{L}\p{N}]$/u.test(word) || /^\d$/.test(word) || /^F(?:[1-9]|1[0-2])$/i.test(word) || AI_KEY_NAMES.includes(word.toLowerCase());
    for (const found of old.matchAll(/(?<![\p{L}])(?:press|hit|type|druk(?:\s+op)?|toets|appu(?:ie|y)\p{L}*(?:\s+sur)?|tape[sz]?)\s+(?:the\s+|de\s+|la\s+|sur\s+)?([\p{L}\p{N}]{1,12}|[^\s\p{L}\p{N}])(?![\p{L}\p{N}])/giu)) if (isKey(found[1]) && !has(found[1]) && !lost.includes(found[1])) lost.push(found[1]);
    const digits = value => value.replace(/[.,\u00a0\u202f']/g, ''), freshNumbers = (fresh.match(/\d+(?:[.,\u00a0\u202f']\d{3})*(?:[.,]\d+)?/gu) || []).map(digits);
    for (const found of old.matchAll(/(?<![\p{L}\p{N}.,])\d+(?:[.,\u00a0\u202f']\d+)*(?![\p{L}\p{N}])/gu)) if (!fresh.includes(found[0]) && !freshNumbers.includes(digits(found[0])) && !lost.includes(found[0])) lost.push(found[0]);
    return lost;
  }
  /** The words of notes for a slide planned `seconds` long, as a speaker says about 130 words a minute (40 to 180; 60 when it has no planned time). */
  function aiNotesWords(seconds) { return Number(seconds) > 0 ? Math.max(40, Math.min(180, Math.round(Number(seconds) * 130 / 60 / 5) * 5)) : 60; }
  /** The prompt for the notes of one slide (Notes for every slide): the deck outline, the slide's texts (round 254: its numbers, charts and tables too), its planned time, its notes now (their facts and key presses kept), the words wanted, said in the first person. `slide`: { number, count, name, title, texts: [words], seconds, notes }; `outline`: the deck's lines; `language`: the slide's language name. */
  function aiNotesPrompt(slide, outline, request, language) {
    const words = aiNotesWords(slide.seconds), old = String(slide.notes || '').trim(), place = slide.number === 1 ? ' It opens the talk.' : slide.number === slide.count ? ' It is the last slide: it closes the talk (no welcome).' : '';
    return outline + '\n\nSlide ' + slide.number + ' of ' + slide.count + ' "' + slide.name + '", title "' + (slide.title || '') + '"' + (slide.seconds ? ', planned time ' + slide.seconds + ' s' : '') + '.' + place + '\nTexts:\n' + (slide.texts.length ? slide.texts.map(line => '- ' + String(line).replace(/\s+/g, ' ').trim()).join('\n') : '(none)') +
      (old ? '\nNotes now (keep their facts, numbers and key presses):\n' + old.replace(/\n{2,}/g, '\n') : '') +
      '\n\nRequest: ' + request + '\nWrite the speaker notes for this slide only: the words the speaker says to the audience, in the first person ("I", "we"), about ' + words + ' words, in ' + (language || 'English') + ', in short paragraphs. Name the numbers of the slide. Never write stage directions such as "Introduce…" or "Explain…".\nExample: "Last year we cut the waiting time from 12 to 4 days. Here is how." One setNotes action.';
  }
  /* ---- "Understood as" (round 254): the route said as chips, and a correction of it (pure helpers, unit-tested in tests/ai-254.test.mjs) ---- */
  /** The action of a route, for its chip: 'layout', 'slide' (a new slide), 'split', 'notes', 'time', 'rewrite', 'answer' (a question or ideas: no change), or route.action when a correction set it;
      round 255: 'proofread', 'courtesy', a plain command's kind ('delete', 'hide', 'show', 'duplicate', 'move', 'goto', 'newLayout'; round 262 also 'rename', 'theme', 'note', 'time'), 'version' (a talk version) and 'timing' (a timing plan), which have no chips. */
  function aiRouteAction(route) {
    if (route.action) return route.action;
    const kinds = route.kinds || [];
    if (route.courtesy) return 'courtesy';
    if (route.command) return route.command.kind;
    if (route.version) return 'version';
    if (route.timing) return 'timing';
    if (route.layout) return 'layout';
    if (route.proofread) return 'proofread';
    if (kinds.includes('addSlide')) return 'slide';
    if (kinds.includes('splitSlide')) return 'split';
    if (kinds.includes('setNotes') && !kinds.includes('rewrite')) return 'notes';
    if (kinds.includes('setTime') && !kinds.includes('rewrite')) return 'time';
    return kinds.length ? 'rewrite' : 'answer';
  }
  /** The chips of a route: [{ part ('slide', 'action', 'place'), value }]; a new slide has a place instead of a slide ("New slide · At the end"). `slides`: [{ name, title, backup }]. */
  function aiRouteParts(route, slides) {
    const action = aiRouteAction(route), list = slides || [], talk = list.filter(slide => !(slide && slide.backup)).length || list.length;
    const slide = route.scope === 'deck' && !route.slide ? 'all' : route.scope === 'selection' && !route.slide ? 'selection' : !route.slide ? 'current' : route.slide === talk && talk > 1 ? 'last' : String(route.slide);
    const place = !route.place || route.place.here ? 'here' : route.place.end ? 'end' : String(route.place.after);
    return action === 'slide' ? [{ part: 'action', value: action }, { part: 'place', value: place }] : [{ part: 'slide', value: slide }, { part: 'action', value: action }];
  }
  /** The kinds of action each chip action asks the model for (round 255: Proofread and Answer, a plain answer with no change). */
  const AI_ROUTE_KINDS = { rewrite: ['rewrite'], proofread: ['rewrite'], notes: ['setNotes'], time: ['setTime'], slide: ['addSlide', 'suggestChart'], split: ['splitSlide'], layout: [], answer: [] };
  /** A route changed by a correction of one chip (`part` 'slide': 'selection', 'current', 'last', 'all' or a number; 'action': a key of AI_ROUTE_KINDS; 'place': 'here', 'end' or the number of the slide it comes after); a new object, the old one stays (round 255: `slideFixed` when the slide chip was set). */
  function aiRouteWith(route, part, value, slides) {
    const next = Object.assign({}, route, { missing: false, range: null, list: null, remove: false, courtesy: '', command: null, version: null, timing: 0 }), list = slides || [];
    if (part === 'slide') {
      const talk = list.map((slide, at) => (slide && slide.backup ? 0 : at + 1)).filter(Boolean);
      next.slide = value === 'last' ? (talk.length ? talk[talk.length - 1] : list.length) : ['current', 'all', 'selection'].includes(value) ? 0 : Math.max(0, Math.min(list.length, Number(value) || 0));
      next.number = next.slide;
      next.scope = value === 'all' ? 'deck' : value === 'selection' ? 'selection' : 'slide';
      next.slideFixed = true;
    } else if (part === 'action' && AI_ROUTE_KINDS[value]) {
      next.action = value;
      next.kinds = AI_ROUTE_KINDS[value].slice();
      next.proofread = value === 'proofread';
      if (value !== 'layout') next.layout = '';
      if (value === 'slide' && !next.place) next.place = { here: true, after: 0, slide: 0 };
      if (value !== 'slide') { next.place = null; next.closing = false; }
      if (next.scope === 'selection' && ['slide', 'split', 'layout'].includes(value)) next.scope = 'slide';
    } else if (part === 'place') {
      next.place = value === 'end' ? { end: true, after: 0, slide: 0 } : value === 'here' ? { here: true, after: 0, slide: 0 } : { after: Number(value) || 0, slide: Number(value) || 0 };
    }
    if (['layout', 'split'].includes(aiRouteAction(next)) && next.scope !== 'slide') { next.scope = 'slide'; next.slide = next.slide || 0; }   // (round 255: a layout or a split is one slide's: never All slides or the selection)
    next.notesEvery = next.scope === 'deck' && next.kinds.includes('setNotes');
    return next;
  }
  /** A request as the key of its kept correction: lower case, spaces made one, no full stop at the end. */
  function aiRouteFixKey(request) { return String(request || '').toLowerCase().replace(/\s+/g, ' ').replace(/[\s.!]+$/, '').trim(); }
  /** The kept corrections with this one first (one per request, the last 20): [{ request, route }]; round 255: a slide set by its chip is kept by its name too (`slides`: [{ name }]), so a reorder never points it at another slide. */
  function aiRememberFix(list, request, route, slides) {
    const named = route.slideFixed && route.slide && (slides || [])[route.slide - 1], key = aiRouteFixKey(request);
    const kept = { request: key, route: { slide: route.slide, slideName: named ? named.name : '', slideFixed: !!route.slideFixed, scope: route.scope, layout: route.layout || '', kinds: (route.kinds || []).slice(), action: route.action || '', proofread: !!route.proofread, place: route.place || null, closing: !!route.closing } };
    return [kept].concat((Array.isArray(list) ? list : []).filter(item => item && item.request !== key)).slice(0, 20);
  }
