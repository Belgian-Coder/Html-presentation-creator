//@ Section 17: the AI assistant's request routing (round 253): the slide a request names ("slide 4", "dia 4", "la diapositive 4", "the slide called Pricing"), a change of layout ("make slide 4 into a comparison"), a closing slide, the route a request takes (target slide, layout search, scope, kinds of action, notes for every slide), the facts a rewrite must keep (keys, "press X", numbers) and the prompt for one slide's notes.
//@ uses: aiActionsFor, aiAsksNewSlide, aiChooseScope, aiIsQuestion (from 17-editor-ai-requests, 17-editor-ai-assistant)
//@ where: editor-only
  /* ---- Routing a request (pure helpers, unit-tested in tests/ai-253.test.mjs) ---- */
  /** The words of a slide ("slide", "dia", "diapositive", "diapo", "Folie"), for the patterns below. */
  const AI_SLIDE_WORD = '(?:slide|dia|diapositive|diapo|folie)';
  /** The layouts a request may ask a slide to become, in English, Dutch and French (the word is what + New slide's search gets). */
  const AI_LAYOUT_NOUNS = 'comparisons?|compare|vergelijking(?:en)?|comparaisons?|timelines?|tijdlijn(?:en)?|chronologies?|frises?(?:\\s+chronologiques?)?|charts?|graphs?|grafiek(?:en)?|graphiques?|diagrammes?|diagrams?|quotes?|citaat|citations?|cards?|kaart(?:en|jes)?|cartes?|agendas?|steps|stappen|étapes|etapes|process(?:us)?|proces|statements?|big\\s+numbers?|groot\\s+getal|grand\\s+nombre|chapter(?:\\s+slide)?|hoofdstuk(?:dia)?|chapitre|tables?|tabel(?:len)?|tableaux?|tableau|before[-\\s]and[-\\s]after|voor\\s+en\\s+na|avant[-\\s]après|quiz|poll|peiling|sondage|roadmap|funnel|trechter|entonnoir|matrix|matrice|venn(?:\\s+diagram)?|cycle|cyclus|pyramid|piramide|pyramide|two\\s+columns|twee\\s+kolommen|deux\\s+colonnes|title\\s+slide|titeldia|kanban|checklist|mind\\s+map|mindmap|carte\\s+mentale|team|map|kaart|carte|ranking|rangschikking|classement|versus';
  /** After a number: not a unit of time, a share or a count of times ("10 seconds", "2 min", "90 seconden", "50 %", "2x", "3 keer"), for the patterns below (round 253). */
  const AI_NOT_A_DURATION = '(?!\\s*(?:s|secs?|seconds?|seconden|secondes?|min|mins|minutes?|minuten|minuut|%|x|times|keer|fois)(?![\\p{L}]))';
  /** The slide itself as the object of a change of layout ("it", "this", "er", "this slide", "slide 4", "la diapositive 4", "deze dia"), for aiLayoutAsked (round 253). */
  const AI_SLIDE_ITSELF = '(?:(?:(?:this|that|the|deze|die|de|het|la|cette|cet|ce|le)\\s+|l[\'’]\\s*)?' + AI_SLIDE_WORD + '(?:\\s+(?:n[or°]\\.?\\s*)?\\d{1,3})?|it|this|that|dit|deze|die|het|ça|cela|er)';
  /** Chart words: a chart of numbers is suggestChart's, a change of layout only when "layout" is said (round 253). */
  const AI_CHART_NOUNS = '(?:charts?|graphs?|grafiek(?:en)?|graphiques?)(?![\\p{L}])';
  /** The slide a request names: { number (from 1), missing (true when the deck has fewer slides) }, or null ("slide 4", "dia 4", "la diapositive 4", "Folie 4", "the slide called Pricing", "de dia met de titel Prijzen", "la diapositive intitulée Prix"); never the place of a new slide ("add a slide after slide 3"). `slides`: [{ name, title }] in order. */
  function aiSlideOfRequest(request, slides) {
    const text = String(request || ''), list = slides || [];
    if (aiAsksNewSlide(text)) return null;   // (the place of a new slide is aiNewSlidePlace's)
    const number = new RegExp('(?<![\\p{L}])(?<!(?<![\\p{L}])(?:this|that|deze|die|dit|cette|cet|ce)\\s+)' + AI_SLIDE_WORD + '\\s+(?:n[or°]\\.?\\s*)?(\\d{1,3})(?![\\p{N}])' + AI_NOT_A_DURATION, 'iu').exec(text);   // (round 253: "this slide 10 seconds shorter" names no slide 10)
    if (number && Number(number[1]) > 0) return { number: Number(number[1]), missing: Number(number[1]) > list.length };
    const called = new RegExp('(?<![\\p{L}])' + AI_SLIDE_WORD + '\\s+(?:called|named|titled|with the title|met de (?:naam|titel)|genaamd|getiteld|die heet|intitulée|appelée|nommée|qui s[\'’]appelle)\\s+["“‘\'«]?\\s*', 'iu').exec(text);
    if (!called) return null;
    const flat = value => String(value || '').toLowerCase().replace(/\s+/g, ' ').trim(), rest = flat(text.slice(called.index + called[0].length));
    const fits = value => !!flat(value) && rest.startsWith(flat(value)) && !/^[\p{L}\p{N}]/u.test(rest.slice(flat(value).length));   // (the title, then the end of a word: "Pricing punchier", "« Pricing » plus claire")
    const best = list.map((slide, at) => ({ at, size: Math.max(fits(slide.title) ? flat(slide.title).length : 0, fits(slide.name) ? flat(slide.name).length : 0) })).filter(item => item.size).sort((x, y) => y.size - x.size)[0];
    return best ? { number: best.at + 1, missing: false } : { number: 0, missing: true, name: (/^[^\s"”’'»,.;:!?]+/u.exec(rest) || [''])[0] };
  }
  /** The layout a request asks a slide to become, as the words + New slide's search gets ("Make slide 4 into a comparison", "Maak van dia 4 een vergelijking", "Transforme la diapositive 4 en comparaison", "change the layout to cards", "maak er een tijdlijn van"), or ''. */
  function aiLayoutAsked(request) {
    const text = String(request || ''), noun = '(' + AI_LAYOUT_NOUNS + ')(?![\\p{L}])', shape = '(?!' + AI_CHART_NOUNS + ')' + noun, it = AI_SLIDE_ITSELF;   // (shape: a layout but no chart, for the patterns without "layout")
    if (aiIsQuestion(text)) return '';   // ("How do I make this into a timeline?" asks for the way)
    const patterns = [   // (round 253: only the slide itself becomes a layout: "Turn these numbers into a chart" or "Change the title to the team" is no change of layout)
      '(?<![\\p{L}])(?:make|turn|change|convert|transform|redo|rebuild|switch|reformat)(?:\\s+' + it + ')?\\s+(?:into|to|as)\\s+(?:a\\s+|an\\s+|the\\s+)?' + shape,
      '(?<![\\p{L}])(?:layout|lay-out)(?![\\p{L}])[^.?!]{0,30}?(?<![\\p{L}])(?:to|into|as|naar|in|en)\\s+(?:a\\s+|an\\s+|the\\s+|een\\s+|une?\\s+)?' + noun,
      '(?<![\\p{L}])(?:use|gebruik|utilise)\\s+(?:a|an|the|een|de|une?|la|le)\\s+' + noun + '\\s+(?:layout|lay-out|indeling)',
      '(?<![\\p{L}])maak\\s+van\\s+' + it + '\\s+(?:een|de)\\s+' + shape,
      '(?<![\\p{L}])maak\\s+er\\s+(?:een\\s+)?' + shape + '\\s+van(?![\\p{L}])',
      '(?<![\\p{L}])maak\\s+(?:deze|die|dit|de)\\s+(?:dia|slide)(?:\\s+\\d{1,3})?\\s+(?:tot\\s+)?een\\s+' + shape,
      '(?<![\\p{L}])maak\\s+dia\\s+\\d{1,3}\\s+(?:tot\\s+)?een\\s+' + shape,
      '(?<![\\p{L}])(?:zet|verander|wijzig|giet|vorm)(?:\\s+' + it + ')?\\s+(?:om\\s+)?(?:in|naar|tot)\\s+(?:een\\s+)?' + shape,
      '(?<![\\p{L}])(?:transform|change|convertis|convertir|refais|passe|mets)\\p{L}*(?:\\s+' + it + ')?\\s+en\\s+(?:une?\\s+)?' + shape,
      '(?<![\\p{L}])fais\\s+(?:de\\s+|d[\'’]\\s*)' + it + '\\s+une?\\s+' + shape,
      '(?<![\\p{L}])fais-en\\s+une?\\s+' + shape,
    ];
    for (const pattern of patterns) { const found = new RegExp(pattern, 'iu').exec(text); if (found) return found[found.length - 1].replace(/\s+/g, ' ').trim(); }
    return '';
  }
  /** The layouts a closing slide may have (round 253): thanks (contact and questions) and a title with points (the next steps). */
  const AI_CLOSING_LAYOUTS = ['thanks', 'title-bullets'];
  /** True when a request asks for a closing slide ("a closing slide", "een slotdia", "une diapositive de conclusion", "a call to action", "een oproep tot actie", "un appel à l'action"). */
  function aiClosingAsked(request) {
    return /(?<![\p{L}])(?:closing|final|last|ending|wrap-?up|conclusion|conclusie|call\s+to\s+action|slot(?:dia|woord)?|eind(?:dia)?|afsluit\p{L}*|afsluiting|laatste|oproep\s+tot\s+actie|dernière|derniere|finale|de\s+fin|clôture|cloture|appel\s+à\s+l[’']action|appel\s+a\s+l[’']action)(?![\p{L}])/iu.test(String(request || ''));
  }
  /** The route a request takes (round 253): { slide (the number it names, 0: the current one), missing, layout (search words for Change layout, ''), scope ('slide', 'selection', 'deck'), kinds (the kinds of action, aiActionsFor), notesEvery (notes for every slide, one slide at a time), closing }.
      `info`: { slides: [{ name, title }], chosen (the scope the person chose, ''), selection (true when a text is selected) }. */
  function aiRoute(request, info) {
    const text = String(request || ''), named = aiIsQuestion(text) ? null : aiSlideOfRequest(text, info.slides);   // (a question about slide 4 is answered, the editor stays where it is)
    const scope = named && !info.chosen ? 'slide' : aiChooseScope(info.chosen || '', !!info.selection && !named, text);   // (a named slide: that slide, never the selection on this one)
    const layout = scope === 'selection' ? '' : aiLayoutAsked(text), kinds = layout ? [] : aiActionsFor(text, scope);
    return { slide: named && !named.missing ? named.number : 0, missing: !!(named && named.missing), missingName: named && named.name || '', number: named ? named.number : 0, layout, scope, kinds,
      notesEvery: scope === 'deck' && kinds.includes('setNotes'), closing: kinds.includes('addSlide') && aiClosingAsked(text) };
  }
  /** The facts a rewrite must keep that the new words lost (round 253): the keys (`keys`: the words of the text's <kbd> parts), the key after "press", "druk op", "appuyez sur", and every number; [] when none was lost. */
  function aiLostFacts(before, after, keys) {
    const old = String(before || ''), fresh = String(after || ''), lost = [], has = word => new RegExp('(?<![\\p{L}\\p{N}])' + word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}\\p{N}])', 'iu').test(fresh);
    (keys || []).map(key => String(key).trim()).filter(Boolean).forEach(key => { if (!has(key) && !lost.includes(key)) lost.push(key); });
    for (const found of old.matchAll(/(?<![\p{L}])(?:press|hit|type|druk(?:\s+op)?|toets|appu(?:ie|y)\p{L}*(?:\s+sur)?|tape[sz]?)\s+(?:the\s+|de\s+|la\s+|sur\s+)?([\p{L}\p{N}]{1,12}|[^\s\p{L}\p{N}])(?![\p{L}\p{N}])/giu)) if (!has(found[1]) && !lost.includes(found[1])) lost.push(found[1]);
    for (const found of old.matchAll(/(?<![\p{L}\p{N}.,])\d+(?:[.,]\d+)*(?![\p{L}\p{N}])/gu)) if (!fresh.includes(found[0]) && !lost.includes(found[0])) lost.push(found[0]);
    return lost;
  }
  /** The words of notes for a slide planned `seconds` long, as a speaker says about 130 words a minute (40 to 180; 60 when it has no planned time). */
  function aiNotesWords(seconds) { return Number(seconds) > 0 ? Math.max(40, Math.min(180, Math.round(Number(seconds) * 130 / 60 / 5) * 5)) : 60; }
  /** The prompt for the notes of one slide (Notes for every slide): the deck outline, the slide's texts, its planned time and the words wanted. `slide`: { number, count, name, title, texts: [words], seconds, notes }; `outline`: the deck's lines; `language`: the slide's language name. */
  function aiNotesPrompt(slide, outline, request, language) {
    const words = aiNotesWords(slide.seconds);
    return outline + '\n\nSlide ' + slide.number + ' of ' + slide.count + ' "' + slide.name + '", title "' + (slide.title || '') + '"' + (slide.seconds ? ', planned time ' + slide.seconds + ' s' : '') + '.\nTexts:\n' + (slide.texts.length ? slide.texts.map(line => '- ' + String(line).replace(/\s+/g, ' ').trim()).join('\n') : '(none)') +
      '\n\nRequest: ' + request + '\nWrite the speaker notes for this slide only: what the speaker says, about ' + words + ' words, in ' + (language || 'English') + ', in short paragraphs. One setNotes action.';
  }
