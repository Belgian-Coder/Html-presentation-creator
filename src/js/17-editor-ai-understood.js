//@ Section 17: aiUnderstood (round 254), the AI assistant's "Understood as" line: before the model runs, the route of a request as chips (Slide, Action, Place), each a short menu; a correction asks again with that route (no guess from the words) and is kept for the same request (the last 20, in this browser).
//@ uses: aiAssistant, aiActionsFor, aiNewSlidePlace, aiRouteAction, aiRouteParts, aiRouteWith, aiRouteFixKey, aiRememberFix, storage, escapeHtml, ui (from 17-editor-ai-assistant-panel, 17-editor-ai-requests, 17-editor-ai-route, 03-helpers, 04-texts)
//@ where: editor-only
  /** Where the kept corrections live in this browser (localStorage): [{ request, route }], the newest first. */
  const AI_ROUTE_FIXES_KEY = 'deck-ai.routeFixes';
  /** The interface text of each chip's name (its menu's accessible name). */
  const AI_ROUTE_PART_LABELS = { slide: 'ai.routeSlide', action: 'ai.routeAction', place: 'ai.routePlace' };
  const aiUnderstood = {
    forced: null,   // { key, route }: the route of the request being asked, when a correction set it
    timer: 0,
    focusPart: '',
    /** The route a correction set for this request (the one just made, or one kept from before), or null; a kept one that names a slide the deck no longer has is not used. `slides`: [{ name, title, backup }]. */
    fixedRoute(request, slides) {
      const key = aiRouteFixKey(request);
      if (this.forced && this.forced.key === key) return this.forced.route;
      const kept = (storage.read(AI_ROUTE_FIXES_KEY) || []).find(item => item && item.request === key);
      if (!kept || !kept.route || !Array.isArray(kept.route.kinds) || Number(kept.route.slide) > slides.length) return null;
      const route = Object.assign({ missing: false, missingName: '', range: null, remove: false }, kept.route);
      route.number = route.slide;
      route.notesEvery = route.scope === 'deck' && route.kinds.includes('setNotes');
      return route;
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
        aiRouteParts(route, slides).map(chip).join('<span class="ai-understood-dot" aria-hidden="true">·</span>') + (route.closing ? '<span class="ai-understood-tag">' + escapeHtml(ui('ai.routeClosing')) + '</span>' : '') + '</span>';
      log.prepend(line);
      line.addEventListener('change', event => { const select = event.target.closest('select[data-route-part]'); if (select) this.correct(request, route, select.dataset.routePart, select.value, slides); });
      if (this.focusPart) { const select = line.querySelector('[data-route-part="' + this.focusPart + '"]'); this.focusPart = ''; if (select) select.focus({ preventScroll: true }); }   // (the keyboard stays on the chip it changed)
    },
    /** A chip changed: after a short pause (arrow keys change a closed menu at each press), the request is asked again with the corrected route, and the correction is kept for the same request. */
    correct(request, route, part, value, slides) {
      clearTimeout(this.timer);
      this.timer = setTimeout(() => {
        const next = aiRouteWith(route, part, value, slides);
        storage.write(AI_ROUTE_FIXES_KEY, aiRememberFix(storage.read(AI_ROUTE_FIXES_KEY), request, next));
        this.forced = { key: aiRouteFixKey(request), route: next };
        this.focusPart = part;
        aiAssistant.ask(request);
      }, 500);
    },
  };
