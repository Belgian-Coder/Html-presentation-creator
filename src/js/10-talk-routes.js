//@ Section 10: talk versions (talkRoutes), the place in the talk, slides left out for this run (runSkips), Next and Back order.
//@ uses: goToSlide, presenterTimer, state, firstSlideOfTalk, parseJsonOr, scenes, mainSlideCount, deck, showToast, ui, sendToPeer, sync, runSafely, slideFooter, editorIsOpen, plannedSeconds, hasOwn, timePlan, paceTracker, rehearsals (from 03-helpers, 02-state, 03c-interface, 04-texts, 05-sync, 07-components-motion)
//@ where: shared
  /* ---- Talk versions (data-routes on #deck): named routes through the talk, e.g. "10-minute version" ----
     data-routes='[{"id":"v-1k2","name":"10-minute version","slides":["title","numbers"],"order":false,"minutes":10}]': a route
     has a stable "id" (kept when it is renamed; the pickers, the messages between the windows and the editor use it) and a
     name to show; it names its slides (data-name); "order": true plays them in the listed order, else in the file's order;
     "minutes" is the length planned for it (optional); "times" (optional, {"name": seconds}) the planned seconds of its slides in this version
     (the AI assistant's shorter talk writes them, so the full talk and the other versions keep theirs; timePlan reads them while it is presented). A file from before ids gets them from the names (the same ids on every
     load) and keeps them from the next Save. Settings, the presenter view or ?route=id (or the name) in the address pick the route that is
     presented: Next and Back, the counter, the chapter bar, the time plan, the presenter view's lists and the print
     follow it; the other slides stay reachable from the slide lists ("not in this version"). Backup slides stay backup
     slides. No route chosen: the full talk, exactly as without routes. Both windows present the same route ('route'). */
  /** The version asked for in an address: ?route= in the search, else in the hash ("#slide-name?route=v-5min", as a blob: preview tab has it), and whether it came from the hash. */
  function routeFromAddress(search, hash) {
    const read = text => { try { return new URLSearchParams(text).get('route') || ''; } catch (e) { return ''; } };
    const own = read(search);
    if (own) return { route: own, fromHash: false };
    const text = String(hash || '').replace(/^#/, ''), at = text.search(/[?&]/);
    const route = at < 0 ? '' : read(text.slice(at + 1));
    return { route, fromHash: !!route };
  }
  /** The address's hash without its route ("#numbers?route=v-5min" gives "#numbers"); the hash as it is when it names none. */
  function hashWithoutRoute(hash) {
    const text = String(hash || ''), at = text.search(/[?&]/);
    if (at < 0) return text;
    let params;
    try { params = new URLSearchParams(text.slice(at + 1)); } catch (e) { return text; }
    if (!params.has('route')) return text;
    params.delete('route');
    const rest = params.toString();
    return text.slice(0, at) + (rest ? '?' + rest : '');
  }
  /** What a switch of talk version does at slide `index`'s place: 'stay' (the slide is in the new version), 'first' (the talk has not started: go to its first slide) or 'ask' (mid-talk: stay and offer Go to slide 1). */
  function routeSwitchLanding(leftOut, started) { return !leftOut ? 'stay' : started ? 'ask' : 'first'; }
  const talkRoutes = {
    printAll: false,        // Settings › Print: every slide, not the version that plays (this window only, never saved)
    fromHash: false,        // the version came from the address's hash: the start slide is the version's first when the slide named there is left out
    list: [],               // the routes in the file: [{ id, name, slides, order, minutes }]
    active: null,           // the route presented now, or null (the full talk)
    sequence: null,         // its slides as indexes in `scenes`, in the order presented (null: the full talk)
    positions: new Map(),   // index in scenes -> place in the sequence

    /** The routes written on a deck element (the page's, or the editor's model): checked, never throws. Each has an id: the
        one written, else made from its name (a file from before ids), never the same twice. */
    parse(element) {
      const data = parseJsonOr(element && element.getAttribute('data-routes'), []);
      if (!Array.isArray(data)) return [];
      const seen = new Set(), taken = new Set();
      const routes = data.map((route, source) => ({ route, source })).filter(({ route }) => route && typeof route.name === 'string' && route.name.trim() && Array.isArray(route.slides)).map(({ route, source }) => ({
        source,   // (its place in the written list: editorRoutes.writeIds finds its entry by it)
        written: typeof route.id === 'string' ? route.id.trim() : '',
        full: route.name.trim().toLowerCase(),   // (the whole name decides which versions are the same one, not its first 60 letters)
        name: route.name.trim().slice(0, 60), slides: route.slides.filter(name => typeof name === 'string'), order: route.order === true,
        minutes: Number.isFinite(route.minutes) && route.minutes > 0 ? Math.min(600, route.minutes) : 0,
        times: this.cleanTimes(route.times),
      })).filter(route => !seen.has(route.full) && seen.add(route.full));
      routes.forEach(route => {   // (the ids written come first, so an id made for another version never takes one that is written)
        if (/^[\w-]{1,32}$/.test(route.written) && !taken.has(route.written.toLowerCase())) { route.id = route.written; taken.add(route.id.toLowerCase()); }
      });
      routes.forEach(route => {   // (made from the whole name: two long names with the same beginning get different codes)
        if (!route.id) { route.id = this.makeId(route.full, taken); taken.add(route.id.toLowerCase()); }
        delete route.written;
        delete route.full;
      });
      return routes;
    },
    /** A route's own planned seconds by slide name ({ name: whole seconds, 0 to 36000 }), or null when it has none (anything else is dropped). */
    cleanTimes(value) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
      const times = Object.entries(value).filter(([name, seconds]) => name && Number.isFinite(seconds) && seconds >= 0 && seconds <= 36000).map(([name, seconds]) => [name, Math.round(seconds)]);
      return times.length ? Object.fromEntries(times) : null;
    },
    /** The planned seconds of slide `scene` in `route`: the version's own time when it has one, else the slide's (plannedSeconds). */
    secondsIn(route, scene) {
      const name = scene.getAttribute('data-name');
      return route && route.times && hasOwn(route.times, name) ? route.times[name] : plannedSeconds(scene);
    },
    /** An id for a route called `name`: "v-" and a short code of the name (the same name, the same id), made different from the `taken` ones. */
    makeId(name, taken) {
      let hash = 2166136261;
      for (const character of String(name).toLowerCase()) hash = Math.imul(hash ^ character.codePointAt(0), 16777619) >>> 0;
      let id = 'v-' + hash.toString(36);
      while (taken.has(id.toLowerCase())) id += 'x';
      return id;
    },
    /** The route with id `text`, else called `text` (any case), else whose name reads like it in an address ("10-minute-version")
        when only one does ("Team Update" and "Team-Update" are two routes), or null. */
    find(text, among) {
      const wanted = String(text || '').trim(), routes = among || this.list;
      if (!wanted) return null;
      const exact = routes.find(route => route.id === wanted) || routes.find(route => route.name.toLowerCase() === wanted.toLowerCase());
      if (exact) return exact;
      const slug = value => slugWords(value, /[^\p{L}\p{N}]+/gu);
      const like = routes.filter(route => slug(route.name) === slug(wanted));
      return slug(wanted) && like.length === 1 ? like[0] : null;
    },
    /** The indexes in `scenes` of a route's slides in the order presented (slides of the talk only, each once). */
    sequenceOf(route) {
      const byName = new Map(scenes.slice(0, mainSlideCount).map((scene, index) => [scene.dataset.name, index]).filter(([name, index]) => !isSkipped(scenes[index])));   // (a slide marked Skip is not played in a route either)
      const indexes = [];
      route.slides.forEach(name => { if (byName.has(name) && !indexes.includes(byName.get(name))) indexes.push(byName.get(name)); });
      return route.order ? indexes : indexes.sort((a, b) => a - b);
    },
    /** At start-up: the routes of the file, and the one named in the address (?route=name). */
    init() {
      const all = this.parse(deck);
      this.list = all.filter(route => this.sequenceOf(route).length);   // (a version with no slide to present is not offered)
      let wanted = '';
      try { const asked = routeFromAddress(location.search, location.hash); wanted = asked.route; this.fromHash = asked.fromHash; } catch (e) { /* no address */ }
      if (wanted && !this.find(wanted)) showToast(ui(this.find(wanted, all) ? 'route.empty' : 'route.unknown', { name: wanted }));
      this.use(this.find(wanted));
      if (this.fromHash && this.active && !sync.isAudience) {   // (the next slide rewrites the hash: the address keeps the version in its query, so a reload presents it)
        try { const url = new URL(location.href); url.searchParams.set('route', this.active.id); history.replaceState(null, '', url.href); } catch (e) { /* the address cannot be changed here */ }
      }
    },
    /** The slide to start on: `index` (the one the address names), but the version's first slide when the version came from the hash and `index` is left out (once; peek: asks without using up that once). */
    startIndex(index, peek = false) {
      const left = this.fromHash && this.isLeftOut(index);
      if (!peek) this.fromHash = false;
      return left ? firstSlideOfTalk() : index;
    },
    /** True once the talk is under way (the timer runs past its first slide; a copy without the timer: not on the first slide). */
    started() { return presenterTimer.initialized ? !presenterTimer.waitingForFirstAdvance : state.currentIndex > firstSlideOfTalk(); },
    /** Presents talk version `route` (null: all slides) and works out its order of slides. */
    use(route) {
      const sequence = route ? this.sequenceOf(route) : [];
      this.active = route && sequence.length ? route : null;   // (a route without slides of the talk: the full talk)
      this.sequence = this.active ? sequence : null;
      this.positions = new Map((this.sequence || []).map((index, at) => [index, at]));
      if (timePlan.seconds.length) timePlan.load();   // (a version with its own times plans the talk with them; another one, or the full talk, with the slides' own)
    },
    /** The name of the chosen talk version, or "" for the whole talk. */
    activeName() { return this.active ? this.active.name : ''; },
    /** Round 298: the counter's tooltip: the slide list, and the version presented when there is one. */
    counterTitle() { return ui('controls.slideList') + (this.active ? ' \u00b7 ' + ui('route.counterVersion', { name: this.activeName() }) : ''); },
    /** The id of the route presented ('' : the full talk): what the windows tell each other and the address keeps. */
    activeId() { return this.active ? this.active.id : ''; },
    /** True for a slide of the talk that the chosen route leaves out. */
    isLeftOut(index) { return !!this.sequence && index >= 0 && index < mainSlideCount && !this.positions.has(index); },
    /** Presents route `name` ('' or unknown: the full talk) in both windows; what follows the order is drawn again. */
    choose(name, fromPeer) {
      const before = state.currentIndex, wasStarted = this.started();   // (before the switch: a version's first slide may count as the start)
      let route = this.find(name);
      if (!route && name && editorIsOpen()) route = this.find(name, this.parse(editor.model.getElementById('deck')));   // (Settings over the editor lists its versions: the one picked there is found there)
      if (route && !this.sequenceOf(route).length) { showToast(ui('route.empty', { name: route.name })); return; }   // (every slide of it is left out: the talk stays as it is)
      const fromStart = paceTracker.startIndex === firstSlideOfTalk();
      const other = (route && this.sequenceOf(route).length ? route.id : '') !== this.activeId(), again = other && !!rehearsals.run && rehearsals.recordAlways() === 'yes';
      const ended = other ? rehearsals.endForVersion() : '';
      this.use(route);
      paceTracker.reanchor(fromStart);
      if (again) rehearsals.start('run');   // (after the switch: the new run is the new version's)
      if (!fromPeer) sendToPeer('route', { id: this.activeId(), name: this.activeName() });
      if (!fromPeer && !sync.isAudience) {   // the address keeps it, so a reload presents the same route
        try {
          const url = new URL(location.href);
          if (this.active) url.searchParams.set('route', this.active.id); else url.searchParams.delete('route');
          url.hash = hashWithoutRoute(url.hash);   // (a version that came from the hash "#slide?route=id" goes too: a reload presents the one chosen now)
          history.replaceState(null, '', url.href);
        } catch (e) { /* the address cannot be changed here */ }
      }
      this.refresh();
      if (!fromPeer && before >= 0 && !sync.isAudience) this.land(before, wasStarted);
      if (ended) showToast(ended);
    },
    /** After a switch: on a slide the new version leaves out, the talk before its start goes to the version's first slide; mid-talk it stays and a message offers Go to slide 1 of the version; else a message names what plays now. */
    land(index, started) {
      const way = routeSwitchLanding(this.isLeftOut(index) && index < mainSlideCount, started === undefined ? this.started() : started);
      if (way === 'first') goToSlide(firstSlideOfTalk());
      if (way === 'ask') showToast(ui('route.leftOut', { name: this.activeName() }), undefined, { label: ui('route.goFirst'), run: () => goToSlide(firstSlideOfTalk()) });
      else showToast(ui('route.nowPresenting', { what: this.label(this.active) }));   // (round 305: a switch says what plays now, its slides and time)
    },
    /** Everything that shows the order again: footers, counter, chapter bar, progress line, presenter view, settings. */
    refresh() {
      runSafely('footer', () => scenes.forEach((scene, index) => slideFooter.apply(scene, slideNumberText(index), deck)));
      this.paintBar();
      if (state.currentIndex >= 0) {
        slideCounter.textContent = slideCounterText(state.currentIndex);
        slideCounter.title = this.counterTitle();
        progressLine.show(currentScene());
        updateChapterBar();
      }
      slideJump.close(true);
      if (hasPresenterView()) presenterView.routeChanged();
      if (settingsPanel.isOpen()) settingsPanel.render();
      updatePresenterView();
    },
    /** The chapter bar: only the route's segments, in its order, numbered along it. */
    paintBar() {
      chapterBarButtons().forEach((button, index) => {
        button.classList.toggle('is-off-route', this.isLeftOut(index));
        button.style.order = this.sequence && this.positions.has(index) ? String(this.positions.get(index)) : '';
        button.querySelector('.chapter-tip > b').textContent = this.isLeftOut(index) ? '' : slideNumberText(index);
      });
      updateChapterBarTitles();
      markDenseChapterBar();   // (fewer or more segments)
    },
    /** The slides in the order the lists show them: the route's, then the ones it leaves out, then the backup slides. */
    listOrder() {
      const all = scenes.map((scene, index) => index);
      if (!this.sequence) return all;
      return this.sequence.concat(all.filter(index => this.isLeftOut(index)), all.slice(mainSlideCount));
    },
    /** Print and handout: the route's slides in its order, then the backup slides (the full talk: every slide); `all` (Settings › Print › All slides): every slide in the file's order. */
    printOrder(all) { return (all ? scenes.map((scene, index) => index) : this.listOrder()).filter(index => (all || !this.isLeftOut(index)) && (index >= mainSlideCount || !(all ? scenes[index].hasAttribute('data-skip') : isSkipped(scenes[index])))); },   // (a slide marked Skip is not printed; backup slides are; All slides also prints what this run leaves out)
    /** CSS order of a slide's row in a list kept in file order (the presenter view's chapter list): '' without route. */
    rowOrder(index) {
      if (!this.sequence) return '';
      if (index >= mainSlideCount) return String(200001 + index);
      return String(this.positions.has(index) ? this.positions.get(index) : 100001 + index);
    },
    /** Planned seconds of a route (all of the talk's slides when null) and how many slides it has. */
    summary(route) {
      const indexes = route ? this.sequenceOf(route) : scenes.slice(0, mainSlideCount).map((scene, index) => index).filter(index => !isSkipped(scenes[index]));
      const seconds = route === this.active ? timePlan.seconds : timePlan.secondsFor(route);   // (each version with its own times; the full talk with the slides')
      return { slides: route ? indexes.length : mainSlideCount, seconds: indexes.reduce((sum, index) => sum + (seconds[index] || 0), 0) };   // (the full talk counts the slides as the counter does: a skipped one too)
    },
    /** The same for the talk open in the editor (its model's slides and planned times: the page's own slides are the old ones after New or a slide added). */
    editorSummary(route, talk) {
      const shown = talk.filter(scene => !isSkipped(scene)), named = route ? route.slides.map(name => shown.find(scene => scene.getAttribute('data-name') === name)).filter(Boolean) : shown;
      const picked = named.filter((scene, at) => named.indexOf(scene) === at);
      return { slides: route ? picked.length : talk.length, seconds: picked.reduce((sum, scene) => sum + this.secondsIn(route, scene), 0) };
    },
    /** "10-minute version · 9 slides · 9:30 of 10:00" for the pickers (`summary`: the editor's, else this page's). */
    label(route, summary = this.summary(route), short = false) {   // short: no time (a phone's picker is one line wide: the name and the slides always show)
      const { slides, seconds } = summary;
      const time = formatMinutesSeconds(seconds) + (route && route.minutes ? ' ' + ui('route.ofPlanned', { time: formatMinutesSeconds(route.minutes * 60) }) : '');
      return (route ? route.name : ui('route.fullTalk')) + ' · ' + ui(slides === 1 ? 'route.oneSlide' : 'route.slides', { count: slides }) + (short ? '' : ' · ' + time);
    },
    /** Fills a route picker (Settings, presenter view): hidden while the file has no routes. */
    fillPicker(select, holder) {
      let list = this.list, summary = route => this.summary(route);
      if (editorIsOpen()) {   // (Settings over the editor: the talk being edited, so New presentation or a version made there shows at once)
        const talk = editor.modelScenes().filter(scene => !scene.hasAttribute('data-backup'));
        list = this.parse(editor.model.getElementById('deck')).filter(route => this.editorSummary(route, talk).slides);
        summary = route => this.editorSummary(route, talk);
      }
      holder.hidden = !list.length;
      if (!list.length) return;
      if (select === document.activeElement) return;   // (never while it is being used)
      const short = matchMedia('(max-width: 700px)').matches;
      const option = (route, id) => { const item = new Option(this.label(route, summary(route), short), id); item.title = this.label(route, summary(route)); return item; };   // (the title keeps the time)
      select.replaceChildren(option(null, ''), ...list.map(route => option(route, route.id)));
      select.value = list.some(route => route.id === this.activeId()) ? this.activeId() : '';
    },
  };
  /** A slide's place in the talk being presented: its index for the full talk; in a route its place there (a slide the
      route leaves out sits just after the route's slide before it in the file; backup slides come after the end). */
  function talkPosition(index) {
    const sequence = talkRoutes.sequence;
    if (!sequence || index < 0) return index;
    if (index >= mainSlideCount) return sequence.length + index - mainSlideCount;
    if (talkRoutes.positions.has(index)) return talkRoutes.positions.get(index);
    const route = talkRoutes.active, place = route && route.order ? route.slides.indexOf(scenes[index].dataset.name) : -1;
    if (place >= 0) return sequence.filter(other => route.slides.indexOf(scenes[other].dataset.name) < place).length - .5;   // (left out for this run, in a version with an order of its own: its place there)
    let before = -1;   // the route's slide that comes last in the file before it
    sequence.forEach((other, at) => { if (other < index && (before < 0 || other > sequence[before])) before = at; });
    return before + .5;
  }
  /** Of two slides, the one later in the talk being presented (the first when level). */
  function laterInTalk(first, second) { return talkPosition(second) > talkPosition(first) ? second : first; }
  /** How many slides the talk being presented has (backup slides not counted). */
  function talkLength() { return talkRoutes.sequence ? talkRoutes.sequence.length : mainSlideCount; }

  /* ---- Left out for this run (timeRecovery): slides the presenter view skipped while presenting because the talk ran late.
     Never saved in the file: Reset or Put back brings them back; a reload of the presenting window keeps them (talkResume, round 256). Everything that passes over a slide marked
     Skip passes over these too (isSkipped). */
  const runSkips = new Set();   // slide elements
  /** True for a slide marked Skip (data-skip) or left out for this run. */
  function isSkipped(scene) { return scene.hasAttribute('data-skip') || runSkips.has(scene); }
  /** Brings back every slide left out for this run (the timer was reset, or Put back); a talk version is worked out again. */
  function putBackRunSkips() {
    if (!runSkips.size) return;
    runSkips.clear();
    talkRoutes.use(talkRoutes.active);
    talkRoutes.refresh();   // (counter, chapter bar and footers show the whole talk again)
    sendRunSkips();
  }
  /** Presenter: tells the audience window which slides are left out for this run (its counter and order follow). */
  function sendRunSkips() { sendToPeer('runskips', { names: Array.from(runSkips).map(scene => scene.dataset.name) }); }
  /** Audience window: leaves out exactly the named slides for this run (the presenter's set); nothing happens when it is the same. */
  function applyRunSkips(names) {
    const wanted = new Set((Array.isArray(names) ? names : []).map(String));
    const same = wanted.size === runSkips.size && Array.from(runSkips).every(scene => wanted.has(scene.dataset.name));
    if (same) return;
    runSkips.clear();
    scenes.slice(0, mainSlideCount).forEach(scene => { if (wanted.has(scene.dataset.name)) runSkips.add(scene); });
    talkRoutes.use(talkRoutes.active);
    talkRoutes.refresh();
  }
  /** The slide Next goes to after slide `index`, or -1 at the end of the talk or of the backup slides.
      A slide of the talk with data-skip (Skip this slide, editor) is passed over; it can still be opened (Slides drawer, chapter list). */
  function nextSlideIndex(index) {
    if (talkRoutes.sequence && index < mainSlideCount) {   // a route: its next slide (from one it leaves out: the next after where it sits)
      const at = index < 0 ? -1 : Math.floor(talkPosition(index));
      return at + 1 < talkRoutes.sequence.length ? talkRoutes.sequence[at + 1] : -1;
    }
    if (index === mainSlideCount - 1 || index >= scenes.length - 1) return -1;
    if (index >= mainSlideCount) return index + 1;   // the backup slides: one after another
    for (let next = index + 1; next < mainSlideCount; next++) if (!isSkipped(scenes[next])) return next;
    return -1;   // (only skipped slides after it: this is the end)
  }
  /** The first and the last slide of the talk that is not skipped (Home, End, a start again; 0 / the last when all are). */
  function firstSlideOfTalk() { return Math.max(0, nextSlideIndex(-1)); }
  /** The index of the last slide of the talk (backup slides are not counted). */
  function lastSlideOfTalk() { const last = previousSlideIndex(mainSlideCount); return last < 0 ? mainSlideCount - 1 : last; }
  /** The slide Back goes to before slide `index` of the talk (skipped ones passed over), or -1 at its start. */
  function previousSlideIndex(index) {
    if (talkRoutes.sequence) {   // a route: its slide before (from one it leaves out: the route's slide it follows)
      const sequence = talkRoutes.sequence, position = index >= mainSlideCount ? sequence.length : talkPosition(index);
      const at = Number.isInteger(position) ? position - 1 : Math.floor(position);
      return at >= 0 ? sequence[at] : -1;
    }
    for (let previous = Math.min(index, mainSlideCount) - 1; previous >= 0; previous--) if (!isSkipped(scenes[previous])) return previous;
    return -1;
  }

