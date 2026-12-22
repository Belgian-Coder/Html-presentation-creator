//@ Section 17: the AI assistant's request routing, first half (round 253): the slide a request names ("slide 4", "dia 4", "la diapositive 4", "the slide called Pricing", "slide #4", "the 4th slide", "slide four", "the last slide", "slides 3 to 5"), a change of layout, a closing slide and a slide to delete.
//@ uses: aiAsksNewSlide, aiIsQuestion, aiNewSlidePlace (from 17-editor-ai-requests, 17-editor-ai-assistant)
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
    const called = new RegExp('(?<![\\p{L}])' + AI_SLIDE_WORD + '\\s+(?:called|named|titled|with the title|met de (?:naam|titel)|genaamd|getiteld|die heet|intitulée|appelée|nommée|qui s[\'’]appelle)\\s+["“‘\'«]?\\s*', 'iu').exec(text);
    if (called) {   // (a slide asked for by its title is found before any number in that title, "the slide called About slide 1")
      const flat = value => String(value || '').toLowerCase().replace(/\s+/g, ' ').trim(), rest = flat(text.slice(called.index + called[0].length));
      const fits = value => !!flat(value) && rest.startsWith(flat(value)) && !/^[\p{L}\p{N}]/u.test(rest.slice(flat(value).length));   // (the title, then the end of a word: "Pricing punchier", "« Pricing » plus claire")
      const best = list.map((slide, at) => ({ at, size: Math.max(fits(slide.title) ? flat(slide.title).length : 0, fits(slide.name) ? flat(slide.name).length : 0) })).filter(item => item.size).sort((x, y) => y.size - x.size)[0];
      return best ? { number: best.at + 1, missing: false } : { number: 0, missing: true, name: (/^[^\s"”’'»,.;:!?]+/u.exec(rest) || [''])[0] };
    }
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
    return null;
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
