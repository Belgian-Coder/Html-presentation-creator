//@ Section 17: the AI assistant's request routing, second half: the route a request takes (target slide, layout search, scope, kinds of action, notes for every slide), the facts a rewrite must keep (keys, "press X", numbers), the prompt for one slide's notes, and "Understood as" (the route said as chips, and a correction of it).
//@ uses: aiActionsFor, aiAsksNewSlide, aiChooseScope, aiIsQuestion, aiNewSlidePlace (from 17-editor-ai-requests, 17-editor-ai-assistant)
//@ where: editor-only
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
    const old = String(before || '').replace(/^\d{1,2}: /gm, ''), fresh = String(after || ''), lost = [], has = word => new RegExp('(?<![\\p{L}\\p{N}])' + word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}\\p{N}])', 'iu').test(fresh);
    (keys || []).map(key => String(key).trim()).filter(Boolean).forEach(key => { if (!has(key) && !lost.includes(key)) lost.push(key); });
    const isKey = word => /^\p{Lu}$/u.test(word) || /^[^\s\p{L}\p{N}]$/u.test(word) || /^\d$/.test(word) || /^F(?:[1-9]|1[0-2])$/i.test(word) || AI_KEY_NAMES.includes(word.toLowerCase());
    for (const found of old.matchAll(/(?<![\p{L}])(?:press|hit|type|druk(?:\s+op)?|toets|appu(?:ie|y)\p{L}*(?:\s+sur)?|tape[sz]?)\s+(?:the\s+|de\s+|la\s+|sur\s+)?([\p{L}\p{N}]{1,12}|[^\s\p{L}\p{N}])(?![\p{L}\p{N}])/giu)) if (isKey(found[1]) && !has(found[1]) && !lost.includes(found[1])) lost.push(found[1]);
    // a number by its value: thousands marks go, the decimal mark stays ("1,000" is "1000", "1,5" is "1.5", never "15"; "12" is not "120")
    const value = text => text.replace(/[\u00a0\u202f']/g, '').replace(/^[1-9]\d{0,2}([.,])\d{3}(?:\1\d{3})*(?!\d)/, group => group.replace(/[.,]/g, '')).replace(',', '.').replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
    const freshNumbers = (fresh.match(/\d+(?:[.,\u00a0\u202f']\d+)*/gu) || []).map(value);
    for (const found of old.matchAll(/(?<![\p{L}\p{N}.,])\d+(?:[.,\u00a0\u202f']\d+)*(?![\p{L}\p{N}])/gu)) if (!freshNumbers.includes(value(found[0])) && !lost.includes(found[0])) lost.push(found[0]);
    const negatives = words => (words.match(/(?<![\p{L}\p{N}])[-\u2212](?=\d)\d+(?:[.,]\d+)*/gu) || []).map(found => value(found.slice(1)));
    const kept = negatives(fresh);
    negatives(old).forEach(number => { if (!kept.includes(number) && !lost.includes('-' + number)) lost.push('-' + number); });   // (a minus is part of the number)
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
    if (route.talk) return 'talk';   // (round 293: a whole new talk: no chips)
    if (route.fitTalk) return 'fitTalk';   // (round 308: Fit my talk opens: no chips)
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
