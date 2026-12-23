//@ Section 17: aiUnderstood (round 254), the AI assistant's "Understood as" line: before the model runs, the route of a request as chips (Slide, Action, Place), each a short menu; a correction asks again with that route (no guess from the words) and is kept for the same request (the last 20, in this browser, per presentation); Enter on a chip or Ask again asks, Forget drops a kept correction.
//@ uses: aiTalkShorterAsked, aiRouteGuessed, aiDraftsTalk, aiMenuAsked, aiRoute, aiTranslateTarget, aiCapabilityAsked, AI_LANGUAGE_ENGLISH, LANGUAGE_NAMES, aiShorter, aiSlideNumbers, aiAssistant, aiActionsFor, aiWritesText, aiNewSlidePlace, aiRouteAction, aiRouteParts, aiRouteWith, aiRouteFixKey, aiRememberFix, aiSlideOfRequest, editorLanguages, formatMinutesSeconds, DECK_ID, storage, escapeHtml, ui (from 17-editor-ai-talk, 17-editor-ai-impossible, 17-editor-ai-assistant-panel, 17-editor-ai-requests, 17-editor-ai-route, 17-editor-languages, 04b-languages, 02-state, 03-helpers, 04-texts)
//@ where: editor-only
  /** Where the kept corrections of this presentation live in this browser (localStorage, per deck id): [{ request, route }], the newest first. */
  const AI_ROUTE_FIXES_KEY = DECK_ID + '-deck.ai.routeFixes';
  /** The interface text of each chip's name (its menu's accessible name). */
  const AI_ROUTE_PART_LABELS = { slide: 'ai.routeSlide', action: 'ai.routeAction', place: 'ai.routePlace' };
  const aiUnderstood = {
    forced: null,   // { key, route }: the route of the request being asked, when a correction set it
    focusPart: '',
    /** The route a correction set for this request (the one just made, or one kept from before), or null; a kept one that names a slide the deck no longer has is not used.
        A kept correction keeps its slide and scope only when its chip set them (round 255: found by the slide's name); else they come from the words now (`words`: aiRoute's route), so "Make it shorter" set once to All slides is not All slides forever. `slides`: [{ name, title, backup }]. */
    fixedRoute(request, slides, words) {
      const key = aiRouteFixKey(request);
      if (this.forced && this.forced.key === key) {
        const route = this.forced.route, at = route.slideName ? slides.findIndex(slide => slide && slide.name === route.slideName) : -1;
        if (at >= 0) route.slide = route.number = at + 1;   // (the slide moved since: still that slide)
        return route;
      }
      const kept = this.list().find(item => item && item.request === key);
      if (!kept || !kept.route || !Array.isArray(kept.route.kinds) || ((kept.route.slideFixed || !words) && !kept.route.slideName && Number(kept.route.slide) > slides.length)) return null;   // (a slide number the deck no longer has; round 255: only when the chip set it)
      const route = Object.assign({ missing: false, missingName: '', range: null, list: null, remove: false }, kept.route, { kept: true });
      if (route.place && Number(route.place.after) > slides.length) route.place = { here: true, after: 0, slide: 0 };   // (round 255: a place after a slide the deck no longer has: here)
      if (route.slideName) { const at = slides.findIndex(slide => slide && slide.name === route.slideName); if (at < 0) return null; route.slide = at + 1; }   // (round 255: the slide the chip set, by its name: a reorder never points it at another slide; a deleted one drops the correction)
      else if (words && (!route.slideFixed || !aiSlideOfRequest(request, slides))) { route.slide = words.slide; route.scope = words.scope; }   // (round 255: a slide the words name is found again from the words: "the last slide" after a reorder)
      route.number = route.slide;
      route.notesEvery = route.scope === 'deck' && route.kinds.includes('setNotes');
      return route;
    },
    /** The kept corrections of this presentation ([] when there are none or the stored value is not a list). */
    list() { const kept = storage.read(AI_ROUTE_FIXES_KEY); return Array.isArray(kept) ? kept : []; },
    /** Forgets the kept correction of this request and asks it again from its words (round 255: the keyboard goes to the ask field, never to the page). */
    forget(request) {
      const key = aiRouteFixKey(request);
      storage.write(AI_ROUTE_FIXES_KEY, this.list().filter(item => item && item.request !== key));
      this.forced = null;
      this.focusPart = '';
      const field = aiAssistant.panel && aiAssistant.panel.querySelector('textarea');
      if (field) field.focus({ preventScroll: true });
      aiAssistant.ask(request);
    },
    /** Sets the corrected route of the request being asked (null: its words decide). */
    use(request, route) { this.forced = route ? { key: aiRouteFixKey(request), route } : null; },
    /** The route of a request as Ask and the live line both read it (round 273): the words routed, a correction of the chips first, a translation named; { words, fixed, route }. `info`: the aiRoute info. */
    routeFor(request, info) {
      const words = aiRoute(request, info), fixed = this.fixedRoute(request, info.slides, words), route = fixed || words;
      if (!fixed && aiCapabilityAsked(request)) route.capability = true;   // ("what can you do?", "help": answered at once)
      const talk = !fixed && !route.courtesy && !route.command && !route.missing && !route.remove ? aiDraftsTalk(request) : null;
      if (talk) Object.assign(route, { talk, scope: 'deck', slide: 0, kinds: [], layout: '', refusal: null, version: null, timing: 0, proofread: false, notesEvery: false, place: null });   // (round 293: "Draft a five-slide talk about …": a whole new talk, Slides from my notes, never "This slide · Rewrite")
      const menu = !fixed && !talk && !route.courtesy && !route.command && !route.missing && !route.remove ? aiMenuAsked(request) : '';   // (round 291: save, print, export as PDF, zoom: the menu item that does it, never the model)
      if (menu) Object.assign(route, { menu, kinds: [], layout: '', refusal: null, version: null, timing: 0, proofread: false, notesEvery: false });
      if (!fixed && !talk && !menu && !route.courtesy && !route.command && !route.version && aiTalkShorterAsked(request)) Object.assign(route, { fitTalk: true, scope: 'deck', slide: 0, kinds: [], layout: '', refusal: null, timing: 0, proofread: false, notesEvery: false, place: null });   // (round 308: "make my talk shorter": Fit my talk, never "This slide · Rewrite")
      const translate = !fixed && !talk && !route.courtesy && !route.missing && !route.refusal && aiTranslateTarget(request);
      if (translate) route.translate = AI_LANGUAGE_ENGLISH[translate] || LANGUAGE_NAMES[translate] || translate;
      return { words, fixed, route };
    },
    /** The corrected route of this request, or null. */
    routeOf(request) { return this.forced && this.forced.key === aiRouteFixKey(request) ? this.forced.route : null; },
    /** The kinds of action for a request: the corrected route's, else from its words (aiActionsFor). */
    kindsFor(request, scope) { const fixed = this.routeOf(request); return fixed ? fixed.kinds.slice() : aiActionsFor(request, scope); },
    /** Where a new slide goes: the place a correction set, else from the words (aiNewSlidePlace). */
    placeFor(request) { const fixed = this.routeOf(request); return fixed && fixed.place ? fixed.place : aiNewSlidePlace(request); },
    /** The menu of one chip: [[value, label, lang]] (round 255: a slide by its number and title, "14 · All you see", in the slide language; a layout or a split has no All slides; the actions always offer Proofread and Answer). */
    options(part, route, slides) {
      const lang = editorLanguages.originalCode(), cut = text => (text.length > 40 ? text.slice(0, 39).trim() + '…' : text);
      const numbers = key => slides.map((slide, at) => { const title = cut(String(slide && (slide.title || slide.name) || '').replace(/\s+/g, ' ').trim()); return [String(at + 1), title ? ui(key + 'Titled', { number: at + 1, title }) : ui(key, { number: at + 1 }), title ? lang : '']; });
      const one = ['layout', 'split'].includes(aiRouteAction(route));
      if (part === 'slide') return (route.scope === 'selection' && !one ? [['selection', ui('ai.routeSelection')]] : []).concat([['current', ui('ai.routeCurrent')], ['last', ui('ai.routeLast')]], one ? [] : [['all', ui('ai.routeAll')]], numbers('ai.routeSlideN'));
      if (part === 'place') return [['here', ui('ai.routeHere')], ['end', ui('ai.routeEnd')]].concat(numbers('ai.routeAfterN'));
      return [['rewrite', ui('ai.routeRewrite')], ['proofread', ui('ai.routeProofread')], ['layout', route.layout ? ui('ai.routeLayoutTo', { layout: route.layout }) : ui('ai.routeLayout')], ['notes', ui('ai.routeNotes')], ['time', ui('ai.routeTime')], ['slide', ui('ai.routeNew')], ['split', ui('ai.routeSplit')], ['answer', ui('ai.routeAnswer')]];
    },
    /** The words of a route that has no chips (round 255: a plain command, a talk version, a timing plan, a translation), or ''. `slides`: [{ name, title }]. */
    fixedWords(route) {
      if (route.capability) return ui('ai.liveCapability');
      if (route.fitTalk) return ui('ai.routeFitTalk');   // (round 308)
      if (route.talk) return route.talk.slides ? ui('ai.routeTalkCount', { count: route.talk.slides }) : ui('ai.routeTalk');   // (round 293)
      const action = aiRouteAction(route), number = route.slide || route.number, time = seconds => formatMinutesSeconds(Math.round(seconds));
      if (route.translate) return ui('ai.routeTranslate', { language: route.translate });
      if (action === 'version') {   // (round 258: "10:00 shorter, 4:30 in all" for a request by an amount; the plan itself says "A plan for 4:30")
        if (route.version.fit) return ui('ai.routeVersion', { time: time(route.version.fit) });
        const total = aiShorter.total(), left = total - route.version.by;
        return left > 0 ? ui('ai.routeVersionBy', { by: time(route.version.by), time: time(left) }) : ui('ai.routeVersionByOnly', { by: time(route.version.by) });
      }
      if (action === 'timing') return ui('ai.routeTiming', { time: time(route.timing) });
      if (route.command && route.command.all) return ui('ai.routeCmdShowAll');   // (round 260: "Show all hidden slides" has no slide number)
      if (route.command && route.command.kind === 'textSize') return ui(route.command.picked ? (route.command.up ? 'ai.routeCmdBiggerPick' : 'ai.routeCmdSmallerPick') : (route.command.up ? 'ai.routeCmdBigger' : 'ai.routeCmdSmaller'), { number, percent: route.command.percent || 10 });   // (round 289; round 291: 25% for "much bigger")
      const keys = { delete: 'ai.routeCmdDelete', hide: 'ai.routeCmdHide', show: 'ai.routeCmdShow', duplicate: 'ai.routeCmdDuplicate', move: 'ai.routeCmdMove', goto: 'ai.routeCmdGoto', newLayout: 'ai.routeCmdNewLayout', undo: 'ai.routeCmdUndo', redo: 'ai.routeCmdRedo', swap: 'ai.routeCmdSwap', rename: 'ai.routeCmdRename', theme: 'ai.routeCmdTheme', note: 'ai.routeCmdNote', time: 'ai.routeCmdTime' };
      const command = route.command, slides = command && aiSlideNumbers(command.slides || [number]);
      const where = command && command.where, moved = command && command.kind === 'move' && where && (where.after ? ['ai.routeCmdMoveAfter', where.after] : where.before ? ['ai.routeCmdMoveBefore', where.before] : where.end ? ['ai.routeCmdMoveEnd', 0] : where.start ? ['ai.routeCmdMoveStart', 0] : where.position ? ['ai.routeCmdMovePosition', where.position] : null);
      if (moved) return ui(moved[0], { number, target: moved[1] });   // (round 260: the move says where it goes)
      if (command && command.times > 1) return ui('ai.routeCmdDuplicateTimes', { slides, times: command.times });   // (round 258: a slide copied more than once)
      if (command && command.slides && command.slides.length > 1) return ui({ hide: 'ai.routeCmdHideMany', show: 'ai.routeCmdShowMany', duplicate: 'ai.routeCmdDuplicateMany' }[action], { slides });
      return keys[action] && command ? ui(keys[action], { number, second: command.second || '', layout: command.layout || '', text: command.say || '' }) : '';   // (round 255: only a plain command is said as words)
    },
    /** Shows the route at the top of the conversation as chips, before the model runs; a question gets none, nor a slide that is missing or courtesy; round 255: a route without chips (a plain command, a talk version, a timing plan, a translation) is said as words. */
    draw(run, request, route, slides) {
      const log = aiAssistant.panel && aiAssistant.panel.querySelector('.ai-log'), action = aiRouteAction(route);
      if (!log || route.missing || action === 'courtesy' || (action === 'answer' && !route.action)) return;
      if (action === 'rewrite' && !route.kept && !route.proofread && !this.routeOf(request) && !aiWritesText(request)) return;   // (round 267: a request nothing matched is no "Rewrite")
      const id = 'aiUnderstood' + run.mine, line = document.createElement('li'), words = this.fixedWords(route);
      line.className = 'ai-understood';
      if (route.remove && !words) return;   // (round 255: a delete request that is no plain command ("Delete slides 3 to 5", no number) deletes nothing: no "Delete slide 3" line)
      if (words) {   // (no correction makes sense: what will be done, in words)
        line.innerHTML = '<span class="ai-understood-label">' + escapeHtml(ui('ai.understood')) + '</span> <span class="ai-understood-fixed"></span>';
        line.querySelector('.ai-understood-fixed').textContent = words;
        log.prepend(line);
        return;
      }
      const chip = part => '<select class="ai-route-chip" data-route-part="' + part.part + '" aria-label="' + escapeHtml(ui(AI_ROUTE_PART_LABELS[part.part])) + '">' +
        this.options(part.part, route, slides).map(([value, label, lang]) => '<option value="' + escapeHtml(value) + '"' + (lang ? ' lang="' + escapeHtml(lang) + '"' : '') + (value === part.value ? ' selected' : '') + '>' + escapeHtml(label) + '</option>').join('') + '</select>';
      const guessed = !route.kept && !this.routeOf(request) && aiRouteGuessed(request, action);   // (round 295: a request that names no part and no change is said as a guess, its chips the way to correct it)
      if (guessed) line.classList.add('is-guess');
      line.innerHTML = '<span class="ai-understood-label" id="' + id + '">' + escapeHtml(ui(guessed ? 'ai.understoodGuess' : 'ai.understood')) + '</span><span class="ai-understood-chips" role="group" aria-labelledby="' + id + '">' +
        aiRouteParts(route, slides).map(chip).join('<span class="ai-understood-dot" aria-hidden="true">·</span>') + (route.closing ? '<span class="ai-understood-tag">' + escapeHtml(ui('ai.routeClosing')) + '</span>' : '') + '</span>' +
        '<button type="button" class="ai-understood-again" data-route-again hidden>' + escapeHtml(ui('ai.routeAskAgain')) + '</button>' +
        (route.kept ? '<button type="button" class="ai-understood-forget" data-route-forget>' + escapeHtml(ui('ai.routeForget')) + '</button>' : '');
      log.prepend(line);
      const changed = () => Array.from(line.querySelectorAll('select[data-route-part]')).filter(select => !select.selectedOptions[0] || !select.selectedOptions[0].defaultSelected);
      const apply = focused => { const parts = changed(); if (parts.length) this.correct(request, route, parts.map(select => [select.dataset.routePart, select.value]), slides, (focused || parts[0]).dataset.routePart); };   // (round 255: Ask again puts the keyboard back on the first chip changed)
      line.addEventListener('change', () => {   // (WCAG 3.2.2: a change only shows Ask again; Enter or the button asks)
        line.querySelector('[data-route-again]').hidden = !changed().length;
        aiAssistant.drawApplyState();   // (round 255: the proposal below is for the route before: Apply waits for Ask again, or for the chips set back; round 293: one rule with the ticks)
      });
      line.addEventListener('keydown', event => { const select = event.target.closest('select[data-route-part]'); if (select && event.key === 'Enter') { event.preventDefault(); apply(select); } });
      line.addEventListener('click', event => {
        if (event.target.closest('[data-route-again]')) apply(null);
        else if (event.target.closest('[data-route-forget]')) this.forget(request);
      });
      if (this.focusPart) { const select = line.querySelector('[data-route-part="' + this.focusPart + '"]'); this.focusPart = ''; if (select) select.focus({ preventScroll: true }); }   // (the keyboard stays on the chip it changed)
    },
    /** Chips changed and asked for (`parts`: [[part, value]]): the request is asked again with the corrected route, and the correction is kept for the same request in this presentation. */
    correct(request, route, parts, slides, focusPart) {
      const next = Object.assign(parts.reduce((each, [part, value]) => aiRouteWith(each, part, value, slides), route), { kept: true });
      storage.write(AI_ROUTE_FIXES_KEY, aiRememberFix(this.list(), request, next, slides));
      this.forced = { key: aiRouteFixKey(request), route: next };
      this.focusPart = focusPart || '';
      aiAssistant.ask(request);
    },
  };
