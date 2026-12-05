//@ Section 10: talk versions (talkRoutes), speakers, production cues, makeStillCopy, cue parity, printSlides.
//@ uses: hasPresenterView, scenes, mainSlideCount, presenterView, escapeHtml, audienceHold, sync, CONFIG (from 03-helpers, 02-state, 10b-presenter-more, 12b-hold-log, 05-sync, 01-config)
//@ where: shared
  /* ---- Talk versions (data-routes on #deck): named routes through the talk, e.g. "10-minute version" ----
     data-routes='[{"id":"v-1k2","name":"10-minute version","slides":["title","numbers"],"order":false,"minutes":10}]': a route
     has a stable "id" (kept when it is renamed; the pickers, the messages between the windows and the editor use it) and a
     name to show; it names its slides (data-name); "order": true plays them in the listed order, else in the file's order;
     "minutes" is the length planned for it (optional). A file from before ids gets them from the names (the same ids on every
     load) and keeps them from the next Save. Settings, the presenter view or ?route=id (or the name) in the address pick the route that is
     presented: Next and Back, the counter, the chapter bar, the time plan, the presenter view's lists and the print
     follow it; the other slides stay reachable from the slide lists ("not in this version"). Backup slides stay backup
     slides. No route chosen: the full talk, exactly as without routes. Both windows present the same route ('route'). */
  const talkRoutes = {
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
      const slug = value => String(value).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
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
      try { wanted = new URLSearchParams(location.search).get('route') || ''; } catch (e) { /* no address */ }
      if (wanted && !this.find(wanted)) showToast(ui(this.find(wanted, all) ? 'route.empty' : 'route.unknown', { name: wanted }));
      this.use(this.find(wanted));
    },
    use(route) {
      const sequence = route ? this.sequenceOf(route) : [];
      this.active = route && sequence.length ? route : null;   // (a route without slides of the talk: the full talk)
      this.sequence = this.active ? sequence : null;
      this.positions = new Map((this.sequence || []).map((index, at) => [index, at]));
    },
    activeName() { return this.active ? this.active.name : ''; },
    /** The id of the route presented ('' : the full talk): what the windows tell each other and the address keeps. */
    activeId() { return this.active ? this.active.id : ''; },
    /** True for a slide of the talk that the chosen route leaves out. */
    isLeftOut(index) { return !!this.sequence && index >= 0 && index < mainSlideCount && !this.positions.has(index); },
    /** Presents route `name` ('' or unknown: the full talk) in both windows; what follows the order is drawn again. */
    choose(name, fromPeer) {
      this.use(this.find(name));
      if (!fromPeer) sendToPeer('route', { id: this.activeId(), name: this.activeName() });
      if (!fromPeer && !sync.isAudience) {   // the address keeps it, so a reload presents the same route
        try {
          const url = new URL(location.href);
          if (this.active) url.searchParams.set('route', this.active.id); else url.searchParams.delete('route');
          history.replaceState(null, '', url.href);
        } catch (e) { /* the address cannot be changed here */ }
      }
      this.refresh();
    },
    /** Everything that shows the order again: footers, counter, chapter bar, progress line, presenter view, settings. */
    refresh() {
      runSafely('footer', () => scenes.forEach((scene, index) => slideFooter.apply(scene, slideNumberText(index), deck)));
      this.paintBar();
      if (state.currentIndex >= 0) {
        slideCounter.textContent = slideCounterText(state.currentIndex);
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
        button.querySelector('.chapter-tip b').textContent = this.isLeftOut(index) ? '' : slideNumberText(index);
      });
      updateChapterBarTitles();
    },
    /** The slides in the order the lists show them: the route's, then the ones it leaves out, then the backup slides. */
    listOrder() {
      const all = scenes.map((scene, index) => index);
      if (!this.sequence) return all;
      return this.sequence.concat(all.filter(index => this.isLeftOut(index)), all.slice(mainSlideCount));
    },
    /** Print and handout: the route's slides in its order, then the backup slides (the full talk: every slide). */
    printOrder() { return this.listOrder().filter(index => !this.isLeftOut(index) && (index >= mainSlideCount || !isSkipped(scenes[index]))); },   // (a slide marked Skip is not printed; backup slides are)
    /** CSS order of a slide's row in a list kept in file order (the presenter view's chapter list): '' without route. */
    rowOrder(index) {
      if (!this.sequence) return '';
      if (index >= mainSlideCount) return String(200001 + index);
      return String(this.positions.has(index) ? this.positions.get(index) : 100001 + index);
    },
    /** Planned seconds of a route (all of the talk's slides when null) and how many slides it has. */
    summary(route) {
      const indexes = route ? this.sequenceOf(route) : scenes.slice(0, mainSlideCount).map((scene, index) => index).filter(index => !isSkipped(scenes[index]));
      return { slides: route ? indexes.length : mainSlideCount, seconds: indexes.reduce((sum, index) => sum + (timePlan.seconds[index] || 0), 0) };   // (the full talk counts the slides as the counter does: a skipped one too)
    },
    /** "10-minute version · 9 slides · 9:30 of 10:00" for the pickers. */
    label(route) {
      const { slides, seconds } = this.summary(route);
      const time = formatMinutesSeconds(seconds) + (route && route.minutes ? ' ' + ui('route.ofPlanned', { time: formatMinutesSeconds(route.minutes * 60) }) : '');
      return (route ? route.name : ui('route.fullTalk')) + ' · ' + ui(slides === 1 ? 'route.oneSlide' : 'route.slides', { count: slides }) + ' · ' + time;
    },
    /** Fills a route picker (Settings, presenter view): hidden while the file has no routes. */
    fillPicker(select, holder) {
      holder.hidden = !this.list.length;
      if (!this.list.length) return;
      if (select === document.activeElement) return;   // (never while it is being used)
      select.replaceChildren(new Option(this.label(null), ''), ...this.list.map(route => new Option(this.label(route), route.id)));
      select.value = this.activeId();
    },
  };
  /** A slide's place in the talk being presented: its index for the full talk; in a route its place there (a slide the
      route leaves out sits just after the route's slide before it in the file; backup slides come after the end). */
  function talkPosition(index) {
    const sequence = talkRoutes.sequence;
    if (!sequence || index < 0) return index;
    if (index >= mainSlideCount) return sequence.length + index - mainSlideCount;
    if (talkRoutes.positions.has(index)) return talkRoutes.positions.get(index);
    let before = -1;   // the route's slide that comes last in the file before it
    sequence.forEach((other, at) => { if (other < index && (before < 0 || other > sequence[before])) before = at; });
    return before + .5;
  }
  /** Of two slides, the one later in the talk being presented (the first when level). */
  function laterInTalk(first, second) { return talkPosition(second) > talkPosition(first) ? second : first; }
  /** How many slides the talk being presented has (backup slides not counted). */
  function talkLength() { return talkRoutes.sequence ? talkRoutes.sequence.length : mainSlideCount; }

  /* ---- Left out for this run (round 27B, timeRecovery): slides the presenter view skipped while presenting because the talk ran late.
     Never saved and never written anywhere: a reload, Reset or Put back brings them back. Everything that passes over a slide marked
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

  /* ---- Speakers (round 27B): who presents which chapter ----
     A chapter is the slides in a row with the same data-title. It goes to a speaker with data-speaker="Anna" on its FIRST slide
     (the editor's Slide tab › Speaker writes it there). A chapter without one stays with the speaker before it, so one name
     covers everything up to the next name; chapters before the first name have no speaker. (A name on a later slide of a chapter
     also starts a new speaker there: the way to hand over inside a chapter by hand.) Backup slides have none.
     The presenter view shows who speaks and who is next (speakerPanel), the cue sheet and the rehearsal report list them. */
  const speakers = {
    cached: null,   // the speaker of each slide of the talk, by index in `scenes` (the slides do not change while the page runs)

    /** A speaker name as kept: spaces tidied, at most 60 letters. */
    clean(text) { return String(text || '').replace(/\s+/g, ' ').trim().slice(0, 60); },
    /** The speaker of each slide in `list` (slide elements of the talk in file order, as an array): an array of names ('' none). */
    namesOf(list) {
      let current = '';
      return list.map(scene => {
        const own = this.clean(scene.getAttribute('data-speaker'));
        if (own) current = own;
        return current;
      });
    },
    /** The speaker of slide `index` ('' none, and for every backup slide). */
    of(index) {
      if (!this.cached) this.cached = this.namesOf(scenes.slice(0, mainSlideCount));
      return index >= 0 && index < this.cached.length ? this.cached[index] : '';
    },
    /** True when the file gives any chapter to a speaker. */
    any() { return scenes.slice(0, mainSlideCount).some(scene => this.clean(scene.getAttribute('data-speaker'))); },
    /** The slides of the speaker's turn that slide `index` belongs to, in the talk being presented: the slides around it with the same speaker. */
    turnOf(index) {
      const name = this.of(index), indexes = [index];
      for (let at = previousSlideIndex(index), guard = 0; at >= 0 && guard < scenes.length && this.of(at) === name; at = previousSlideIndex(at), guard++) indexes.unshift(at);
      for (let at = nextSlideIndex(index), guard = 0; at >= 0 && guard < scenes.length && this.of(at) === name; at = nextSlideIndex(at), guard++) indexes.push(at);
      return indexes;
    },
    /** The next handoff after slide `index`: { name, index (its first slide), away (slides from here, 1 = the next slide) }, or null. */
    handoffAfter(index) {
      const name = this.of(index);
      for (let at = nextSlideIndex(index), away = 1; at >= 0 && away <= scenes.length; at = nextSlideIndex(at), away++) {
        if (this.of(at) !== name && this.of(at)) return { name: this.of(at), index: at, away };
      }
      return null;
    },
    /** The planned seconds of these slides. */
    planSeconds(indexes) { return indexes.reduce((sum, at) => sum + (timePlan.seconds[at] || 0), 0); },
    /** The milliseconds spent on these slides in this run (the presenter's timer). */
    usedMs(indexes) { return indexes.reduce((sum, at) => sum + paceTracker.spentOn(at), 0); },
    /** A speaker's first line of notes on slide `index` ('' none): the first paragraph of its speaker notes as plain text, cut short. */
    openingLine(index) {
      const holder = document.createElement('div');
      holder.innerHTML = notesOf(scenes[index]);
      const first = Array.from(holder.querySelectorAll('p, li')).map(line => line.textContent.replace(/\s+/g, ' ').trim()).find(Boolean) || holder.textContent.replace(/\s+/g, ' ').trim();
      return first.length > CONFIG.speakers.openingLetters ? first.slice(0, CONFIG.speakers.openingLetters - 1).trimEnd() + '…' : first;
    },
    /** Per speaker, in the order they first speak: [{ name, seconds }] of the planned time of the slides given (slide elements of the talk in file order; a skipped one has no time).
        `secondsOf(scene)`: the seconds of a slide (default: its data-estimate). */
    planOf(list, secondsOf) {
      const names = this.namesOf(list), totals = new Map();
      list.forEach((scene, at) => {
        if (!names[at] || scene.hasAttribute('data-skip')) return;
        totals.set(names[at], (totals.get(names[at]) || 0) + (secondsOf ? secondsOf(scene) : parseInt(scene.getAttribute('data-estimate'), 10) || 0));
      });
      return Array.from(totals, ([name, seconds]) => ({ name, seconds }));
    },
  };

  /* ---- Production cues (round 34B): private cues for the person who runs sound, lights or a demo ----
     A slide may carry data-cues, one cue a line (the editor's Slide tab › Production cues writes it):
       Sound: intro music | at click 2 | stand by 1 slide before
     The first part is "Kind: text" (the kind, such as Sound, Lights or Demo, is what stands before the first colon; a line
     without a colon is a cue of kind Cue). Then, in any order: "at start" (default), "at click N" or "at end" says when it goes;
     "stand by N slides before" or "stand by N clicks before" says when the operator is warned (default: 1 click before;
     "no stand by" = no warning). A cue of kind Lower third (or Overlay) is not for the operator: it shows a lower third in the
     broadcast overlay window; its text is "Name / Role", or empty for the chapter's speaker. The operator window and the presenter
     view's light (js 12c operatorDesk) and the overlay (js 12c broadcastOverlay) use these; the cue sheets list them.
     Private like the speaker notes: copies for the audience, review, narrated play and the show pack's audience copy do not carry
     data-cues. data-speaker-roles on #deck ({"Anna": "Head of product"}) gives the speakers' roles to the overlay. This only reads. */
  const productionCues = {
    LOWER_THIRD: /^(lower[ -]?third|overlay)$/i,
    /** The cues of a text, one a line: { raw, kind, text, click ('start', a number or 'end'), standN, standUnit ('click' or 'slide'), overlay (a lower third), problems: [{ key, part }] }. */
    parse(text) {
      return String(text || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean).map(raw => {
        const parts = raw.split('|').map(part => part.trim());
        if (!parts[0]) return null;   // (a line with nothing before its first bar, such as "|||", is no cue)
        const cue = { raw, kind: 'Cue', text: '', click: 'start', standN: 1, standUnit: 'click', overlay: false, problems: [] };
        const first = /^([^:]{1,24}):\s*(.*)$/.exec(parts[0]);
        if (first && /\p{L}/u.test(first[1]) && !first[1].includes('//') && !first[2].startsWith('//')) { cue.kind = first[1].trim() || 'Cue'; cue.text = first[2].trim(); } else cue.text = parts[0];
        cue.overlay = this.LOWER_THIRD.test(cue.kind);
        if (!cue.text && !cue.overlay) cue.problems.push({ key: 'cues.problemNoText', part: '' });
        parts.slice(1).forEach(part => {
          let match;
          if (/^at\s+start$/i.test(part)) cue.click = 'start';
          else if (/^at\s+end$/i.test(part)) cue.click = 'end';
          else if ((match = /^at\s+click\s+(\d{1,3})$/i.exec(part))) cue.click = Number(match[1]);
          else if (/^no\s+stand[ -]?by$/i.test(part)) cue.standN = 0;
          else if ((match = /^stand[ -]?by\s+(\d{1,2})\s+(slide|click|step)s?(?:\s+before)?$/i.exec(part))) { cue.standN = Number(match[1]); cue.standUnit = match[2].toLowerCase() === 'slide' ? 'slide' : 'click'; }
          else if (part) cue.problems.push({ key: 'cues.problemUnknown', part });
        });
        return cue;
      }).filter(Boolean);
    },
    /** The cues of a slide element (a slide of the page or of the editor's file). */
    of(scene) { return scene && scene.hasAttribute('data-cues') ? this.parse(scene.getAttribute('data-cues')) : []; },
    /** True when a slide of the page has cues. */
    any() { return scenes.some(scene => scene.hasAttribute('data-cues')); },
    /** The cue as words: "Sound: intro music". */
    label(cue) { return cue.kind + (cue.text ? ': ' + cue.text : ''); },
    /** When it goes and when the operator stands by, in words: "at click 2 · stand by 1 slide before". */
    timing(cue) {
      const when = cue.click === 'start' ? ui('cues.timeStart') : cue.click === 'end' ? ui('cues.timeEnd') : ui('cues.timeClick', { n: cue.click });
      let stand = ui('cues.standNone');
      if (cue.standN > 0) stand = ui(cue.standUnit === 'slide' ? (cue.standN === 1 ? 'cues.standOneSlide' : 'cues.standSlides') : (cue.standN === 1 ? 'cues.standOneClick' : 'cues.standClicks'), { n: cue.standN });
      return when + ' · ' + stand;
    },
    /** A slide's cues as an HTML list for the cue sheets ('' without cues). */
    sheetHtml(cues) {
      return cues.length ? '<ul class="cue-cues">' + cues.map(cue => '<li><b>' + escapeHtml(this.label(cue)) + '</b> <span>' + escapeHtml(this.timing(cue)) + '</span></li>').join('') + '</ul>' : '';
    },
    /** The role of a speaker ('' none), from data-speaker-roles on #deck. */
    roleOf(name) {
      const roles = parseJsonOr(deck.getAttribute('data-speaker-roles'), null);
      return roles && typeof roles === 'object' && hasOwn(roles, name) && typeof roles[name] === 'string' ? roles[name] : '';
    },
  };

  /** The rows of a cue sheet for the slides of a talk, in order: the printout and the show pack alike. `source` gives what differs between the live deck and a model copy:
      number(scene, at), title(scene), speaker(scene), seconds(scene), clicks(scene) (words, one per click), notes(scene) (HTML), by(secondsDone) (words). */
  function cueRowsOf(talk, source) {
    let done = 0;
    return talk.map((scene, at) => {
      const seconds = source.seconds(scene);
      done += seconds;
      return { scene, number: source.number(scene, at), title: source.title(scene), speaker: source.speaker(scene), clicks: source.clicks(scene), cues: productionCues.of(scene), notes: source.notes(scene), seconds, doneAt: done, by: source.by(done) };
    });
  }
  /** One cue for each click of a slide, in the words of wordsOf(scene, step). */
  function stepCues(scene, wordsOf) {
    const words = [];
    for (let step = 1; step <= stepsOf(scene); step++) words.push(wordsOf(scene, step));
    return words;
  }

  /** The table of a cue sheet, the printout and the show pack alike. rows: [{ number, title, speaker, clicks: [words], cues (production cues), notes (HTML), seconds, by (words) }];
      `thumbs` adds an empty picture cell to each row (the printout fills it). */
  function cueTableHtml(rows, thumbs) {
    const withSpeakers = rows.some(row => row.speaker);   // (a column only when a chapter has a speaker)
    const none = key => '<span class="cue-none">' + escapeHtml(ui(key)) + '</span>';
    const columns = [['cue-number', '#'], thumbs ? ['cue-thumb-cell', ''] : null, ['cue-title', ui('cuesheet.slide')], withSpeakers ? ['cue-speaker', ui('cuesheet.speaker')] : null, ['cue-clicks', ui('cuesheet.clicks')], ['cue-notes', ui('cuesheet.notes')], ['cue-time', ui('cuesheet.time')]].filter(Boolean);
    const body = rows.map(row => {
      const clicks = row.clicks.length ? '<ol>' + row.clicks.map((cue, at) => '<li><b>' + (at + 1) + '</b> ' + escapeHtml(cue) + '</li>').join('') + '</ol>' : none('cuesheet.noClicks');
      return '<tr><td class="cue-number">' + escapeHtml(row.number) + '</td>' + (thumbs ? '<td class="cue-thumb-cell"></td>' : '') + '<td class="cue-title">' + escapeHtml(row.title) + '</td>' +
        (withSpeakers ? '<td class="cue-speaker">' + escapeHtml(row.speaker) + '</td>' : '') + '<td class="cue-clicks">' + clicks + productionCues.sheetHtml(row.cues) + '</td>' +
        '<td class="cue-notes">' + (row.notes || none('print.noNotes')) + '</td>' +
        '<td class="cue-time"><b>' + formatMinutesSeconds(row.seconds) + '</b><span>' + escapeHtml(ui('cuesheet.by', { time: row.by })) + '</span></td></tr>';
    }).join('');
    return '<table class="cue-table"><colgroup>' + columns.map(([name]) => '<col class="' + name + '-col">').join('') + '</colgroup><thead><tr>' +
      columns.map(([name, label]) => '<th class="' + name + '">' + escapeHtml(label) + '</th>').join('') + '</tr></thead><tbody>' + body + '</tbody></table>';
  }

  /** "5" for slide 5, "B2" for the second backup slide. */
  function slideNumberText(index) {
    if (talkRoutes.sequence && !isBackupSlide(index)) return talkRoutes.positions.has(index) ? String(talkRoutes.positions.get(index) + 1) : ui('route.leftOutNumber');   // (numbered along the route)
    return isBackupSlide(index) ? ui('slides.backupNumber', { number: index - mainSlideCount + 1 }) : String(index + 1);
  }

  /** A still, inert copy of slide `index` (next-slide preview, handout and PDF) at click `step` (none: its end state). Put it inside a .still-slide box. */
  /** An empty 1600 x 900 deck box with the faint grid and the glows behind a slide: the picture export, print and the cue sheet put the slide in it. */
  function stillDeckBox(name) {
    const box = document.createElement('div');
    box.className = 'deck';
    box.dataset.slide = name;
    box.style.cssText = 'width:1600px;height:900px;';
    deck.querySelectorAll(':scope > .glow').forEach(glow => box.appendChild(glow.cloneNode(true)));
    return box;
  }
  function makeStillCopy(index, step) {
    const copy = scenes[index].cloneNode(true);
    copy.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));   // ids must stay unique
    copy.querySelectorAll('.speaker-notes').forEach(element => element.remove());
    copy.querySelectorAll('.is-text-target').forEach(element => element.classList.remove('is-text-target'));   // the Texts drawer's outline
    copy.classList.remove('is-leaving', 'is-playing', 'is-finished', 'is-fast-forward', 'is-returning', 'is-warming', 'is-warm-show');
    copy.classList.add('is-active');
    copy.inert = true;
    copy.setAttribute('aria-hidden', 'true');
    runSafely('still copy', () => slideComponents.prepareStill(copy, step));   // (the cue state of that click: click items, numbers, dimming, effects)
    return copy;
  }

  /* ---- Cue parity (round 35A): what the checking tool cue_parity.mjs reads; nothing here changes the page ----
     window.__deckCue.live() describes the slide on screen, window.__deckCue.still(name, step) a still copy of a slide as
     thumbnails, print and the preview make it (the picture export: window.__deckCuePicture, editor open). */
  /** A box out of sight, 1600 x 900, in which a copy is laid out (the picture export, the cue check). */
  function offscreenBox() {
    const host = document.createElement('div');
    host.setAttribute('aria-hidden', 'true');
    host.style.cssText = 'position:fixed;left:-20000px;top:0;width:1600px;height:900px;overflow:hidden;pointer-events:none';
    document.body.appendChild(host);
    return host;
  }
  const cueParity = {
    /** The cue state of a slide (live, or a still copy laid out on the page) as plain data: click items, effects, focus, readable words. */
    snapshot(scene) {
      const shown = element => { for (let node = element; node && node !== scene; node = node.parentElement) { const style = getComputedStyle(node); if (style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity) < 0.15) return false; } return true; };
      const classesOf = element => Array.from(element.classList).filter(name => !/^(fx-(live|first|still|paused|frozen|instant|open)|[a-z]+-instant|is-.*)$/.test(name)).sort().join('.');   // (the run-state marks of an effect are not compared)
      const mark = (element, name) => element.classList.contains(name) ? name : '-';
      const words = [], walker = document.createTreeWalker(scene, NodeFilter.SHOW_TEXT), fxSelector = effects.map(effect => effect.selector).join(', ');
      while (walker.nextNode()) {   // (an effect draws its own words: they are in its parts)
        const parent = walker.currentNode.parentElement;
        if (parent && !parent.closest('script, style, template, .speaker-notes, ' + fxSelector) && shown(parent)) words.push(walker.currentNode.data.trim());
      }
      return {
        steps: stepsOf(scene), focus: scene.classList.contains('has-focus'), text: words.join(' ').replace(/\s+/g, ' ').trim(),
        items: Array.from(scene.querySelectorAll('[data-reveal-step]')).map(element => [element.tagName.toLowerCase(), element.getAttribute('data-reveal-step'), mark(element, 'is-revealed'), mark(element, 'is-dimmed'), shown(element) ? 'shown' : 'hidden'].join(' ')).concat(Array.from(scene.querySelectorAll('.chart-drawing [data-series-step]')).map(element => ['series', element.getAttribute('data-series-step'), mark(element, 'is-revealed'), mark(element, 'is-here'), shown(element) ? 'shown' : 'hidden'].join(' ')).concat(Array.from(scene.querySelectorAll('.chart[data-story]')).map(element => 'story ' + element.getAttribute('data-story-at')))),   // (and the series of a chart that shows one per click)
        fx: effectsIn(scene).map(([effect, element]) => effect.name + ' ' + classesOf(element)),   // (the click items an effect makes are in `items`)
      };
    },
    live() {
      const scene = currentScene();
      return scene ? Object.assign({ name: scene.dataset.name, step: state.step }, this.snapshot(scene)) : null;
    },
    /** A still copy of slide `name` at click `step`, laid out in a deck with a still stage like the picture export's, described. */
    still(name, step) {
      const index = scenes.findIndex(scene => scene.dataset.name === name), host = offscreenBox();
      host.innerHTML = '<div class="deck" style="width:1600px;height:900px"><div class="stage no-transitions still-slide" style="left:0;top:0;transform:none"></div></div>';
      try { const copy = makeStillCopy(index, step); host.querySelector('.stage').appendChild(copy); return this.snapshot(copy); } finally { host.remove(); }
    },
  };
  window.__deckCue = cueParity;

  /** The notes of a slide as HTML ('' when it has none). */
  function notesOf(scene) {
    const notes = scene.querySelector('.speaker-notes');
    return notes ? notes.innerHTML.trim() : '';
  }
  /* ---- Print: every slide as a still copy in its end state, optionally with its notes ----
     The browser's print window can also save as PDF ("Save as PDF" as the printer). */
  function printSlides(withNotes) {
    if (window.top !== window) {   // inside a web page (e.g. the published artifact) printing is usually blocked
      showToast(ui('toast.printNeedsFile'));
      return;
    }
    document.querySelectorAll('.print-pages, .print-page-size').forEach(old => old.remove());   // left over from an earlier print
    const widthMm = withNotes ? CONFIG.print.portraitWidthMm : CONFIG.print.slidePageWidthMm;   // (slides: a 16:9 page of the slide's own shape; notes and handout: A4)
    const pixelsPerMm = 96 / 25.4;
    const pages = document.createElement('div');
    pages.className = 'print-pages' + (withNotes ? ' is-handout' : '');
    pages.style.setProperty('--print-width', widthMm + 'mm');
    pages.style.setProperty('--print-scale', (widthMm * pixelsPerMm + (withNotes ? 0 : 1)) / CONFIG.stage.width);   // (a slide page: 1 px wider, so rounding never leaves a strip of page at the right; the slide clips it)
    const logo = stage.querySelector('.logo');
    talkRoutes.printOrder().forEach(index => {   // (a route: its slides in its order, then the backup slides)
      const scene = scenes[index];
      const page = document.createElement('section');
      page.className = 'print-page';
      if (withNotes) page.innerHTML = '<p class="print-heading"><b>' + escapeHtml(slideNumberText(index)) + '</b>' + escapeHtml(titleOf(scene)) + '</p>';
      const slide = document.createElement('div');
      slide.className = 'print-slide still-slide';
      const printStage = document.createElement('div');
      printStage.className = 'print-stage';
      printStage.dataset.slide = scene.dataset.name;   // the logo is large on the first and last slide
      const backdrop = stillDeckBox(scene.dataset.name);
      printStage.appendChild(backdrop);
      if (logo) backdrop.appendChild(logo.cloneNode(true));
      const copy = makeStillCopy(index);
      if (scene.hasAttribute('data-end-state')) copy.classList.add('is-finished');
      backdrop.appendChild(copy);
      slide.appendChild(printStage);
      page.appendChild(slide);
      if (withNotes && notesOf(scene)) {   // (a slide without notes: no "No notes." line)
        const notes = document.createElement('div');
        notes.className = 'print-notes';
        notes.innerHTML = notesOf(scene);
        page.appendChild(notes);
      }
      pages.appendChild(page);
    });
    const pageStyle = document.createElement('style');
    pageStyle.className = 'print-page-size';
    pageStyle.textContent = withNotes ? '@page { size: A4 portrait; margin: 10mm; background: #fff; }' : '@page { size: ' + widthMm + 'mm ' + (widthMm * 9 / 16 + .2).toFixed(2) + 'mm; margin: 0; background: #fff; }';   // (a slide fills its page; A4 keeps white margins, also with Background graphics on)
    pages.style.setProperty('--print-page-height', (widthMm * 9 / 16 + .1).toFixed(2) + 'mm');
    document.head.appendChild(pageStyle);
    document.body.appendChild(pages);
    root.classList.add('is-printing');
    const cleanUp = () => { pages.remove(); pageStyle.remove(); root.classList.remove('is-printing'); };
    window.addEventListener('afterprint', cleanUp, { once: true });   // the print window was closed
    settingsPanel.close();
    setTimeout(() => {   // a moment for the copies to lay out
      try {
        window.print();
      } catch (e) {
        cleanUp();
        showToast(ui('toast.printNotAllowed'));
      }
    }, 150);
  }

  /* ---- The presenter view (sections 10b-12, between the PRESENTER-ONLY marks): the rest of the file calls it through
     these, so a copy without it ("Export without presenter view") works, just without it ---- */
  function updatePresenterView() { readingView.update(); if (hasPresenterView()) presenterView.update(); }   // (the reading view follows the slide and click too, round 34A)
  function openPresenterView() { if (hasPresenterView()) presenterView.open(); }
  function closePresenterView() { if (hasPresenterView()) presenterView.close(); }
  /** Esc closes the presenter toolbar's More list first: true when it was open. */
  function closePresenterMore() { return hasPresenterView() ? presenterView.closeMore() : false; }
  /** Arrow keys on the presenter toolbar's More button or list move between its items: true when a key was theirs. */
  function presenterMoreKey(event) { return hasPresenterView() ? presenterView.moreKey(event) : false; }
  function applyPresenterTexts() { if (hasPresenterView()) presenterView.applyTexts(); }
  function updateChapterListTitles() { if (hasPresenterView()) presenterView.updateChapterTitles(); }
  function scalePreview() { if (hasPresenterView()) presenterView.scalePreview(); }
  /** The private Q&A search and preview (Ctrl+F or /) take their keys first: true when a key was theirs. */
  function presenterSearchKey(event) { return hasPresenterView() ? presenterView.searchKey(event) : false; }
  /** The audience hold screen and the presenter's event log (round 23A) live in the presenter view; these are the ways the rest of the file reaches them. */
  function holdAudience() { if (hasPresenterView()) audienceHold.toggle(); }
  function applyAudienceHold(payload, afterSlide) { if (hasPresenterView() && sync.kind.audience) audienceHold.apply(payload, afterSlide); }   // (the confidence monitor never goes on hold: it keeps the presenter's slide and says that the audience is held)
  /** True in the audience window while the hold screen is up (it takes no keys and sends nothing about its own slide). */
  function audienceIsHeld() { return sync.isAudience && hasPresenterView() && audienceHold.on; }
  function holdForSnapshot() { return hasPresenterView() ? audienceHold.payload() : null; }
  /** The hold (on, message) the presenting window keeps across a reload, or null when the audience is not held. */
  function heldForResume() { return hasPresenterView() && audienceHold.on ? audienceHold.payload() : null; }
  /** A reloaded presenting window: the audience is still held (its window finds the hold in the snapshot). */
  function restoreAudienceHold(hold) { if (hasPresenterView()) audienceHold.restore(hold); }
  function keepHeldAudienceQuiet() { if (audienceIsHeld()) audienceHold.silence(); }
  /** The hold message field and the log's file type keep the keyboard while they have it: true when the key was theirs. */
  function presenterFieldKey(event) { return hasPresenterView() ? audienceHold.fieldKey(event) : false; }
  /** The Tech check (round 27B, Settings and the editor's File menu): its window, its keys, and the cue and confirmation between the windows. */
  function openTechCheck() { if (hasPresenterView()) presenterView.openTechCheck(); }
  function techCheckIsOpen() { return hasPresenterView() && presenterView.techCheckIsOpen(); }
  /** While the Tech check is open it takes the keys: true when the key was handled. */
  function techCheckKey(event) { if (techCheckIsOpen()) { presenterView.techCheckKey(event); return true; } return false; }
  function answerTechCheck(payload) { if (hasPresenterView()) presenterView.techCheckCue(payload); }
  function receiveTechCheckAck(payload) { if (hasPresenterView()) presenterView.techCheckAck(payload); }
  /** Extra windows (round 28A, section 12c): the presenter's copies go to every extra window, their messages are theirs, the translation in a side-by-side window follows its window. */
  function sendToExtraWindows(message) { if (hasPresenterView()) extraWindows.send(message); }
  function extraWindowMessage(event, message) { return hasPresenterView() && extraWindows.onMessage(event, message); }
  function relayToFrames(message) { if (hasPresenterView()) splitHost.relay(message); }
  /** A side-by-side window asks the translation inside it "are you there?" and reports its last answer (round 31B); null elsewhere. */
  function pingFrames() { if (hasPresenterView() && sync.view === 'split') splitHost.pingFrames(); }
  function frameAnswer() { return hasPresenterView() && sync.view === 'split' ? splitHost.answerOfFrame() : null; }
  function openOperatorWindow() { if (hasPresenterView()) presenterView.openOperator(); }
  function openOverlayWindow() { if (hasPresenterView()) presenterView.openOverlay(); }
  function setUpExtraWindow() { if (hasPresenterView()) extraWindows.setUp(); }
  /** The reading view (round 34A): opened as an extra window of a copy that has the presenter view (true), else by readingView itself. */
  function openExtraReading() { return hasPresenterView() ? extraWindows.openSingle('reading') : null; }
  /** One line for the presenter view's event log (kind: slide, hold, blank, timer, captions, view, skip, techcheck). */
  function logPresenterEvent(kind, detail) { if (hasPresenterView()) presenterLog.add(kind, detail); }
