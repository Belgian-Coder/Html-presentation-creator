//@ Section 17: aiUnderstood (round 254), the AI assistant's "Understood as" line: before the model runs, the route of a request as chips (Slide, Action, Place), each a short menu; a correction asks again with that route (no guess from the words) and is kept for the same request (the last 20, in this browser, per presentation); Enter on a chip or Ask again asks, Forget drops a kept correction.
//@ uses: aiAssistant, aiActionsFor, aiNewSlidePlace, aiRouteAction, aiRouteParts, aiRouteWith, aiRouteFixKey, aiRememberFix, aiSlideOfRequest, DECK_ID, storage, escapeHtml, ui (from 17-editor-ai-assistant-panel, 17-editor-ai-requests, 17-editor-ai-route, 02-state, 03-helpers, 04-texts)
//@ where: editor-only
  /** Where the kept corrections of this presentation live in this browser (localStorage, per deck id): [{ request, route }], the newest first. */
  const AI_ROUTE_FIXES_KEY = DECK_ID + '-deck.ai.routeFixes';
  /** The interface text of each chip's name (its menu's accessible name). */
  const AI_ROUTE_PART_LABELS = { slide: 'ai.routeSlide', action: 'ai.routeAction', place: 'ai.routePlace' };
  const aiUnderstood = {
    forced: null,   // { key, route }: the route of the request being asked, when a correction set it
    focusPart: '',
    /** The route a correction set for this request (the one just made, or one kept from before), or null; a kept one that names a slide the deck no longer has is not used.
        A kept correction keeps its slide and scope only when the request names a slide ("slide 4"); else they come from the words now (`words`: aiRoute's route), so "Make it shorter" set once to All slides is not All slides forever. `slides`: [{ name, title, backup }]. */
    fixedRoute(request, slides, words) {
      const key = aiRouteFixKey(request);
      if (this.forced && this.forced.key === key) return this.forced.route;
      const kept = (storage.read(AI_ROUTE_FIXES_KEY) || []).find(item => item && item.request === key);
      if (!kept || !kept.route || !Array.isArray(kept.route.kinds) || Number(kept.route.slide) > slides.length) return null;
      const route = Object.assign({ missing: false, missingName: '', range: null, remove: false }, kept.route, { kept: true });
      if (words && !aiSlideOfRequest(request, slides)) { route.slide = words.slide; route.scope = words.scope; }
      route.number = route.slide;
      route.notesEvery = route.scope === 'deck' && route.kinds.includes('setNotes');
      return route;
    },
    /** Forgets the kept correction of this request and asks it again from its words. */
    forget(request) {
      const key = aiRouteFixKey(request);
      storage.write(AI_ROUTE_FIXES_KEY, (storage.read(AI_ROUTE_FIXES_KEY) || []).filter(item => item && item.request !== key));
      this.forced = null;
      this.focusPart = '';
      aiAssistant.ask(request);
    },
    /** Sets the corrected route of the request being asked (null: its words decide). */
    use(request, route) { this.forced = route ? { key: aiRouteFixKey(request), route } : null; },
    /** The corrected route of this request, or null. */
    routeOf(request) { return this.forced && this.forced.key === aiRouteFixKey(request) ? this.forced.route : null; },
    /** The kinds of action for a request: the corrected route's, else from its words (aiActionsFor). */
    kindsFor(request, scope) { const fixed = this.routeOf(request); return fixed ? fixed.kinds.slice() : aiActionsFor(request, scope); },
    /** Where a new slide goes: the place a correction set, else from the words (aiNewSlidePlace). */
    placeFor(request) { const fixed = this.routeOf(request); return fixed && fixed.place ? fixed.place : aiNewSlidePlace(request); },
    /** The menu of one chip: [[value, label]]. */
    options(part, route, slides) {
      const numbers = key => slides.map((slide, at) => [String(at + 1), ui(key, { number: at + 1 })]);
      if (part === 'slide') return (route.scope === 'selection' ? [['selection', ui('ai.routeSelection')]] : []).concat([['current', ui('ai.routeCurrent')], ['last', ui('ai.routeLast')], ['all', ui('ai.routeAll')]], numbers('ai.routeSlideN'));
      if (part === 'place') return [['here', ui('ai.routeHere')], ['end', ui('ai.routeEnd')]].concat(numbers('ai.routeAfterN'));
      const actions = [['rewrite', ui('ai.routeRewrite')], ['layout', route.layout ? ui('ai.routeLayoutTo', { layout: route.layout }) : ui('ai.routeLayout')], ['notes', ui('ai.routeNotes')], ['time', ui('ai.routeTime')], ['slide', ui('ai.routeNew')], ['split', ui('ai.routeSplit')]];
      return aiRouteAction(route) === 'answer' ? [['answer', ui('ai.routeAnswer')]].concat(actions) : actions;
    },
    /** Shows the route at the top of the conversation as chips, before the model runs; a question gets none, nor a slide that is missing or a slide to delete. */
    draw(run, request, route, slides) {
      const log = aiAssistant.panel && aiAssistant.panel.querySelector('.ai-log');
      if (!log || route.missing || route.remove || aiRouteAction(route) === 'answer') return;
      const id = 'aiUnderstood' + run.mine, line = document.createElement('li');
      line.className = 'ai-understood';
      const chip = part => '<select class="ai-route-chip" data-route-part="' + part.part + '" aria-label="' + escapeHtml(ui(AI_ROUTE_PART_LABELS[part.part])) + '">' +
        this.options(part.part, route, slides).map(([value, label]) => '<option value="' + escapeHtml(value) + '"' + (value === part.value ? ' selected' : '') + '>' + escapeHtml(label) + '</option>').join('') + '</select>';
      line.innerHTML = '<span class="ai-understood-label" id="' + id + '">' + escapeHtml(ui('ai.understood')) + '</span><span class="ai-understood-chips" role="group" aria-labelledby="' + id + '">' +
        aiRouteParts(route, slides).map(chip).join('<span class="ai-understood-dot" aria-hidden="true">·</span>') + (route.closing ? '<span class="ai-understood-tag">' + escapeHtml(ui('ai.routeClosing')) + '</span>' : '') + '</span>' +
        '<button type="button" class="ai-understood-again" data-route-again hidden>' + escapeHtml(ui('ai.routeAskAgain')) + '</button>' +
        (route.kept ? '<button type="button" class="ai-understood-forget" data-route-forget>' + escapeHtml(ui('ai.routeForget')) + '</button>' : '');
      log.prepend(line);
      const changed = () => Array.from(line.querySelectorAll('select[data-route-part]')).filter(select => !select.selectedOptions[0] || !select.selectedOptions[0].defaultSelected);
      const apply = focused => { const parts = changed(); if (parts.length) this.correct(request, route, parts.map(select => [select.dataset.routePart, select.value]), slides, focused && focused.dataset.routePart); };
      line.addEventListener('change', () => { line.querySelector('[data-route-again]').hidden = !changed().length; });   // (WCAG 3.2.2: a change only shows Ask again; Enter or the button asks)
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
      storage.write(AI_ROUTE_FIXES_KEY, aiRememberFix(storage.read(AI_ROUTE_FIXES_KEY), request, next));
      this.forced = { key: aiRouteFixKey(request), route: next };
      this.focusPart = focusPart || '';
      aiAssistant.ask(request);
    },
  };
