//@ Section 17: the AI assistant's answer helpers (pure, unit-tested): the answer schema's lengths capped, title clicks dropped, the rewrite tuple, the language of a text and of an answer, a long answer cut, a translation request split, the carried object, the place of a new slide.
//@ uses: aiWordCount
//@ where: editor-only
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
    const text = String(request || ''), title = '(?:titles?|titel\\p{L}*|titres?|headings?|eyebrow|small labels?|kop(?:je|tekst)?)';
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
