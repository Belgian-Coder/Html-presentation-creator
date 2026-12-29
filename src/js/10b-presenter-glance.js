//@ Section 10b: the presenter view at a glance: the chapter time bar in the time card (chapterTimeBar) and the rehearsal ghost (rehearsalGhost: this talk against the last kept run).
//@ uses: presenter, talkRoutes, slidesNotEnglish, rehearsals, scenes, state, stepsOf, mainSlideCount, presenterTimer, paceTracker, timePlan, talkEnd, talkTimeText, firstSlideOfTalk, nextSlideIndex, talkPosition, isBackupSlide, makeStillCopy, slideNumberText, titleOf, goToSlide, formatMinutesSeconds, escapeHtml, uiIcon, ui, motion, CONFIG, downloadFile, outputStem, pageFileStem, fileStem, formatDay, shownTitle, showToast, slideWordsHtml, labelByParts (from 10-timer, 10-rehearsals, 02-state, 08-talk-end, 10-talk-routes, 10-stills-print, 03-helpers, 03b-icons, 04-texts, 01-config, 13-files-import, 03c-interface, 04b-languages, 10b-presenter-preview, 08-navigation, 05-sync)
//@ where: presenter-only
  /* ---- The presenter view at a glance ----
     A chapter is the slides in a row with the same title (data-title), in the order of the talk being presented (a talk version,
     slides marked Skip or left out for this run passed over). Its planned time is the sum of its slides' estimates, its used time
     what the presenter's timer counted on them (paceTracker). Three parts read them:
     - chapterTimeBar: the thin bar along the bottom of the time card, one segment per chapter as wide as its plan, each filling in
       the colour of its pace; the chapter on show breathes softly. Hover or the keyboard (Tab, then the arrows) names a chapter.
     - upNextStrip: the three slides after the one the Next picture shows, as small still pictures in the free room of the side column, chapter starts marked;
       it hides itself when the column has no room. Its pictures are kept by slide, so Next makes only the new last one.
     - talkSummary: when the talk ended (the closing grid), the Next picture's box shows a one-line verdict and planned against real
       time per chapter (the bars grow in one after another), and Save report writes them as a small HTML file. Chapters never shown
       (End, a jump) are marked skipped and left out of the verdict: they are no time saved.
     Run time only: nothing of it is saved in the file. */

  /** The chapters of `order` (slide indexes in talk order): the runs of slides in a row with the same title (`titleAt(index)`). [{ title, indexes }] */
  function chapterRuns(order, titleAt) {
    const runs = [];
    order.forEach(index => {
      const title = titleAt(index), last = runs[runs.length - 1];
      if (last && last.title === title) last.indexes.push(index); else runs.push({ title, indexes: [index] });
    });
    return runs;
  }

  /** A chapter's segment: { fill (0 to 1), status } from its planned and used ms and where it is ('past', 'current' or 'ahead');
      `statusOf(ms over the plan)` gives the pace word. The chapter on show keeps the talk's own pace colour ('') until it runs over. */
  function chapterSegment(plannedMs, usedMs, where, statusOf, positionMs) {
    if (where === 'ahead' || (where === 'past' && !usedMs)) return { fill: 0, status: 'idle' };   // (a chapter jumped over was never timed)
    if (where === 'past') return { fill: 1, status: statusOf(usedMs - plannedMs) };
    const placed = positionMs === undefined ? usedMs : positionMs;   // (the chapter on show fills to where the plan puts the slide, so the tick shows the gap)
    return { fill: plannedMs ? Math.min(1, placed / plannedMs) : 1, status: usedMs > plannedMs ? statusOf(usedMs - plannedMs) : '' };
  }

  /** Where the plan says the talk is by now, 0 to 1 ('' before the timer ran): the timer's time over the planned time of the counted chapters. */
  function paceTickOf(elapsedMs, plannedTotalMs) {
    return plannedTotalMs > 0 && elapsedMs > 0 ? Math.min(1, elapsedMs / plannedTotalMs) : '';
  }

  /** Where the last kept rehearsal was at `elapsedMs` of the talk, 0 to 1 of the plan ('' when there is no such moment): `chapters` are [{ plannedMs, ghostMs }] (what the plan gives each and what the rehearsal took).
      The rehearsal's time inside a chapter is spread over that chapter's planned time, so the marker moves across the bar as the tick does. */
  function ghostPositionOf(chapters, elapsedMs) {
    const total = chapters.reduce((sum, chapter) => sum + chapter.plannedMs, 0);
    if (!(elapsedMs > 0) || !(total > 0) || !chapters.some(chapter => chapter.ghostMs > 0)) return '';
    let spent = 0, planned = 0;
    for (const chapter of chapters) {
      if (chapter.ghostMs > 0 && elapsedMs < spent + chapter.ghostMs) return Math.min(1, (planned + chapter.plannedMs * (elapsedMs - spent) / chapter.ghostMs) / total);
      spent += chapter.ghostMs;
      planned += chapter.plannedMs;
    }
    return 1;   // (the rehearsal was over by now)
  }

  /** "0:10 over" or "0:20 under" of a timed chapter ('' when level, or while it runs within its plan). */
  function chapterOffWords(chapter) {
    const off = chapter.usedMs - chapter.plannedMs;
    if (!chapter.usedMs || Math.abs(off) < 1000 || (chapter.where !== 'past' && off <= 0)) return '';
    return ui(off > 0 ? 'timebar.over' : 'timebar.under', { time: formatMinutesSeconds(Math.round(Math.abs(off) / 1000)) });
  }
  /** "2:10 of 3:00 · 0:10 over" (a chapter timed), "planned 3:00" (not yet): the words of a chapter's time. */
  function chapterTimeWords(chapter) {
    if (!chapter.usedMs) return ui('timebar.planned', { planned: formatMinutesSeconds(chapter.plannedMs / 1000) });
    const off = chapterOffWords(chapter);
    return ui('timebar.used', { used: formatMinutesSeconds(Math.floor(chapter.usedMs / 1000)), planned: formatMinutesSeconds(chapter.plannedMs / 1000) }) + (off ? ' · ' + off : '');
  }

  /** True for a chapter the talk showed (the timer counted a second or more on it); the others were skipped (End, a jump, a version). */
  function chapterShown(chapter) { return chapter.usedMs >= 1000; }
  /** The plan an ended talk is held against, in ms: the planned time of the `parts` ({ plannedMs, usedMs }: slides or chapters) it showed, `minMs` or more on each
      (a part skipped by End or a jump is no time saved); `whole` when none was shown. */
  function shownPlanOf(parts, whole, minMs = 1000) {
    const shown = parts.filter(part => part.usedMs >= minMs);
    return shown.length ? shown.reduce((sum, part) => sum + part.plannedMs, 0) : whole;
  }

  /** The chapters the time plan counts now, in talk order: [{ title, indexes, plannedMs, usedMs, where, fill, status }]. From the slide
      where the timer started (before the first Next: from the second slide, as the countdown counts); backup slides are not part of it. */
  function plannedChapters() {
    const order = [];
    for (let index = firstSlideOfTalk(); index >= 0 && order.length < mainSlideCount; index = nextSlideIndex(index)) order.push(index);
    const start = presenterTimer.waitingForFirstAdvance ? order[1] : paceTracker.startIndex;
    const counted = start === undefined ? order : order.filter(index => talkPosition(index) >= talkPosition(start));
    const reference = isBackupSlide(state.currentIndex) ? paceTracker.furthestIndex : state.currentIndex, here = talkPosition(reference);
    return chapterRuns(counted, index => scenes[index].getAttribute('data-title') || scenes[index].dataset.name).map(run => {
      const first = talkPosition(run.indexes[0]), last = talkPosition(run.indexes[run.indexes.length - 1]);
      let where = presenterTimer.waitingForFirstAdvance || first > here ? 'ahead' : last < here ? 'past' : 'current';
      if (where === 'current' && talkEnd.element) where = 'past';   // (the talk ended: its last chapter is done)
      const plannedMs = run.indexes.reduce((sum, index) => sum + timePlan.durationMs(index), 0);
      const usedMs = presenterTimer.initialized ? run.indexes.reduce((sum, index) => sum + paceTracker.spentOn(index), 0) : 0;
      const before = run.indexes.filter(index => talkPosition(index) < here);   // (slides of this chapter the plan has passed; the slide on show adds the time spent on it, up to its own plan)
      const positionMs = where === 'current' && usedMs ? before.reduce((sum, index) => sum + timePlan.durationMs(index), 0)
        + Math.min(timePlan.durationMs(reference), paceTracker.spentOn(reference)) : undefined;
      return Object.assign(run, { plannedMs, usedMs, where }, chapterSegment(plannedMs, usedMs, where, ms => paceTracker.status(ms), positionMs));
    });
  }

  /* ---- The chapter time bar along the bottom of the time card ---- */
  const chapterTimeBar = {
    key: '',          // the chapters the segments were made for
    chapters: [],
    pointed: -1,      // the segment named by the tip (-1: none)

    /** Draws the bar: the segments again when the chapters changed, their fill, colour and words every time (called each second). */
    render(panel) {
      const bar = panel.querySelector('.presenter-time-bar');
      const chapters = this.chapters = plannedChapters();
      const key = chapters.map(chapter => chapter.title + ':' + chapter.indexes.join(',')).join('|');
      if (key !== this.key) {
        this.key = key;
        const focused = bar.contains(document.activeElement);
        bar.innerHTML = chapters.map(() => '<span class="presenter-time-seg" role="img" tabindex="-1"></span>').join('');
        bar.style.setProperty('--segs', String(Math.max(1, chapters.length)));   // (css: the 24 px least width, shared out when there are many)
        if (focused && bar.firstElementChild) bar.firstElementChild.focus({ preventScroll: true });
      }
      const segments = Array.from(bar.children);
      const rover = Math.max(0, chapters.findIndex(chapter => chapter.where === 'current'));   // (one Tab stop: the chapter on show; the arrows go along the bar)
      chapters.forEach((chapter, at) => {
        const segment = segments[at], fill = String(Math.round(chapter.fill * 1000) / 1000), weight = String(Math.max(1, Math.round(chapter.plannedMs / 1000)));
        if (segment.style.getPropertyValue('--fill') !== fill) segment.style.setProperty('--fill', fill);
        if (segment.style.getPropertyValue('--weight') !== weight) segment.style.setProperty('--weight', weight);
        if (segment.dataset.status !== chapter.status) segment.dataset.status = chapter.status;
        segment.classList.toggle('is-current', chapter.where === 'current');
        labelByParts(segment, [[chapter.title, false], [': ' + chapterTimeWords(chapter), true]]);   // (the chapter in the slides' language, its time in English)
        if (segment.tabIndex !== (at === rover ? 0 : -1) && !bar.contains(document.activeElement)) segment.tabIndex = at === rover ? 0 : -1;
      });
      const plannedTotal = chapters.reduce((sum, chapter) => sum + chapter.plannedMs, 0);
      const at = paceTickOf(presenterTimer.initialized ? paceTracker.planElapsedMs() : 0, plannedTotal), tick = at === '' ? '' : String(Math.round(at * 1000) / 1000);   // (where the plan says the talk is by now: the fill is behind it when late, ahead when early)
      if (bar.style.getPropertyValue('--tick') !== tick) { if (tick) bar.style.setProperty('--tick', tick); else bar.style.removeProperty('--tick'); }
      const ghost = this.ghostAt(panel, chapters, presenterTimer.initialized ? presenterTimer.elapsedMs() : 0);   // (a faint marker: where the last kept rehearsal was at this moment)
      if (bar.style.getPropertyValue('--ghost') !== ghost) { if (ghost) bar.style.setProperty('--ghost', ghost); else bar.style.removeProperty('--ghost'); }
      if (this.pointed >= 0) this.showTip(panel, this.pointed);   // (the running chapter's time goes on in the tip)
    },
    /** The ghost runner's place on the bar as a string ('' when no rehearsal was kept, or this talk shows none of its slides). */
    ghostAt(panel, chapters, elapsedMs) {
      if (!(elapsedMs > 0)) return '';
      const kept = rehearsalGhost.current(panel);   // (round 264: the one run the ghost line and the Run of show follow too)
      if (!kept) return '';
      const at = ghostPositionOf(chapters.map(chapter => ({ plannedMs: chapter.plannedMs, ghostMs: chapter.indexes.reduce((sum, index) => sum + ((kept.slides[scenes[index].dataset.name] || {}).ms || 0), 0) })), elapsedMs);
      return at === '' ? '' : String(Math.round(at * 1000) / 1000);
    },
    /** The tip of segment `at`: the chapter's title and its time, under the bar at its middle (kept inside the window), never over the pace line above the bar. */
    showTip(panel, at) {
      const chapter = this.chapters[at], segment = panel.querySelector('.presenter-time-bar').children[at], tip = panel.querySelector('.presenter-time-tip');
      if (!chapter || !segment) { this.hideTip(panel); return; }
      this.pointed = at;
      const html = '<b>' + escapeHtml(chapter.title) + '</b><span>' + escapeHtml(chapterTimeWords(chapter)) + '</span>';
      if (tip.innerHTML !== html) tip.innerHTML = html;
      tip.hidden = false;
      const box = segment.getBoundingClientRect(), bar = segment.parentElement.getBoundingClientRect();
      const left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, box.left + box.width / 2 - tip.offsetWidth / 2));
      tip.style.left = Math.round(left) + 'px';
      tip.style.top = Math.round(Math.min(innerHeight - tip.offsetHeight - 8, bar.bottom + 6)) + 'px';
    },
    /** Hides the time tip of the pace strip. */
    hideTip(panel) { this.pointed = -1; panel.querySelector('.presenter-time-tip').hidden = true; },
    /** Wires hover, focus and the arrow keys of the bar (once per presenter view). */
    setUp(panel) {
      this.key = '';
      this.pointed = -1;
      const bar = panel.querySelector('.presenter-time-bar'), indexOf = target => Array.prototype.indexOf.call(bar.children, target.closest('.presenter-time-seg'));
      bar.addEventListener('pointerover', event => { if (event.target.closest('.presenter-time-seg')) this.showTip(panel, indexOf(event.target)); });
      bar.addEventListener('pointerleave', () => { if (!bar.contains(document.activeElement)) this.hideTip(panel); });
      bar.addEventListener('focusin', event => this.showTip(panel, indexOf(event.target)));
      bar.addEventListener('focusout', event => { if (!bar.contains(event.relatedTarget)) this.hideTip(panel); });
      bar.addEventListener('keydown', event => {   // ← → Home End go along the chapters (the slide keys do not also fire); Esc gives the keys back to the slides
        const segments = Array.from(bar.children), at = indexOf(event.target);
        if (event.key === 'Escape') { event.target.blur(); event.preventDefault(); event.stopPropagation(); return; }
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key) || at < 0) return;
        event.preventDefault();
        event.stopPropagation();
        const to = event.key === 'Home' ? 0 : event.key === 'End' ? segments.length - 1 : Math.max(0, Math.min(segments.length - 1, at + (event.key === 'ArrowRight' ? 1 : -1)));
        segments.forEach((segment, k) => { segment.tabIndex = k === to ? 0 : -1; });
        segments[to].focus({ preventScroll: true });
      });
    },
  };


  /* ---- The rehearsal ghost (round 245) ----
     One quiet line in the time card: where the last kept rehearsal (the one the time bar's ghost marker follows) was when it reached
     the slide on show, against when this talk reached it: "+0:40 vs Tuesday's run" (+ later than that run, − earlier). The run is chosen
     once when the presenter view opens, and the line is there from the start (Start and Next only change its words): nothing moves. */

  /** The ms a run (its `slides`: name -> { ms }) had used before it reached slide `name`, along `order` (the slide names in talk order); null when that run has no time there. */
  function ghostArrivalMs(order, slides, name) {
    const at = order.indexOf(name);
    if (at < 0 || !slides || !slides[name]) return null;
    return order.slice(0, at).reduce((sum, before) => sum + (slides[before] && Number(slides[before].ms) > 0 ? Number(slides[before].ms) : 0), 0);
  }
  /** "+0:40", "−0:12", or "0:00" within five seconds: this talk against the run (`ms` later, below zero earlier). */
  function ghostDeltaText(ms) {
    if (Math.abs(ms) < 5000) return '0:00';
    return (ms > 0 ? '+' : '−') + formatMinutesSeconds(Math.round(Math.abs(ms) / 1000));
  }
  /** The run's name by its day: "today's run", "yesterday's run", "Tuesday's run" within a week, else "the run of 3 Dec" (English, as the interface). */
  function ghostRunName(at, now) {
    const day = time => { const d = new Date(time); d.setHours(0, 0, 0, 0); return d.getTime(); };
    const days = Math.round((day(now) - day(at)) / 86400000);
    if (days <= 0) return ui('presenter.ghostToday');
    if (days === 1) return ui('presenter.ghostYesterday');
    if (days < 7) return ui('presenter.ghostDay', { day: new Date(at).toLocaleDateString('en', { weekday: 'long' }) });
    return ui('presenter.ghostDate', { date: new Date(at).toLocaleDateString('en', { day: 'numeric', month: 'short' }) });
  }
  /** The best of the kept `runs` ({ slides: name -> { ms } }; `talkMs`: the planned ms of the whole talk): the one whose own times came closest to the plan (`plannedOf(name)` in ms) over the slides it timed, at least two; the newest of equals; null when none. */
  function bestRunOf(runs, plannedOf, talkMs) {
    let best = null, bestScore = Infinity;
    runs.forEach(run => {
      const names = Object.keys(run.slides || {}).filter(name => Number(run.slides[name].ms) > 0 && plannedOf(name) > 0);
      if (names.length < 2) return;
      const planned = names.reduce((sum, name) => sum + plannedOf(name), 0), total = talkMs > 0 ? talkMs : [...new Set(runs.flatMap(other => Object.keys(other.slides || {})))].reduce((sum, name) => sum + Math.max(0, plannedOf(name)), 0);   // (round 264: against the planned time of the whole talk when it is given)
      if (planned < total * 0.8) return;   // (round 261: a partial rehearsal that timed few slides never wins)
      const score = names.reduce((sum, name) => sum + Math.abs(Number(run.slides[name].ms) - plannedOf(name)), 0) / planned;   // (per slide, so a long and a short slide do not cancel out)
      if (score <= bestScore) { best = run; bestScore = score; }
    });
    return best;
  }
  /** The name of the slide a run (`slides`: name -> { ms }) was on `elapsedMs` after it began at the first of `names`; null when it was over by then or timed none. */
  function ghostSlideAt(names, slides, elapsedMs) {
    let spent = 0;
    for (const name of names) {
      const ms = Number((slides[name] || {}).ms) || 0;
      if (ms > 0 && elapsedMs < spent + ms) return name;
      spent += ms;
    }
    return null;
  }
  /** "40 s behind your best run." / "20 s ahead of your best run." / "level with your best run." for this talk `deltaMs` later (positive) or earlier than that run at this slide. */
  function bestRunWords(deltaMs) {
    if (Math.abs(deltaMs) < 5000) return ui('recover.bestLevel');
    return ui(deltaMs > 0 ? 'recover.bestBehind' : 'recover.bestAhead', { amount: formatMinutesSeconds(Math.round(Math.abs(deltaMs) / 1000)) });
  }
  const rehearsalGhost = {
    /** The kept rehearsals of the talk being presented (its talk version) that have times. */
    candidates() { return rehearsals.saved().filter(run => run.kind === 'rehearsal' && (run.route || '') === talkRoutes.activeId() && Object.keys(run.slides).length && Number(run.at) > 0); },
    /** Chooses the runs again when one was kept or the talk version changed (round 264: a rehearsal kept in this presenter view counts at once). */
    refresh(panel) {
      const now = performance.now();
      if (panel.ghostKey !== undefined && now - (panel.ghostReadAt || 0) < 400) return;   // (round 264 G8: the kept runs are read once per tick, not at every call)
      panel.ghostReadAt = now;
      const runs = rehearsals.saved(), last = runs[runs.length - 1], key = runs.length + ':' + (last ? last.at : 0) + ':' + talkRoutes.activeId();
      if (panel.ghostKey === key) return;
      panel.ghostKey = key;
      panel.ghostBest = undefined;
      panel.ghostRun = undefined;
    },
    /** The best full kept rehearsal (see bestRunOf, against the planned time of the whole talk order), or null; chosen again when a run is kept, with nothing saved. */
    best(panel) {
      this.refresh(panel);
      if (panel.ghostBest === undefined) {
        const planOf = name => { const at = scenes.findIndex(scene => scene.dataset.name === name); return at < 0 ? 0 : timePlan.durationMs(at); };
        panel.ghostBest = bestRunOf(this.candidates(), planOf, this.order().reduce((sum, name) => sum + Math.max(0, planOf(name)), 0));
      }
      return panel.ghostBest;
    },
    /** The run the time bar, the ghost line and the Run of show all follow: the best full run, else the newest one of this talk version; null without one. */
    current(panel) { return this.best(panel) || this.pick(); },
    /** The planned ms the best run had reached `elapsedMs` after the timer started, counted from the slide the timer began at; null when there is no such run or nothing to show. */
    bestPlannedMs(panel, elapsedMs) {
      const run = this.best(panel), names = this.orderFromStart();
      if (!run || !(elapsedMs > 0)) return null;
      const items = names.map(name => ({ plannedMs: timePlan.durationMs(scenes.findIndex(scene => scene.dataset.name === name)), ghostMs: Number((run.slides[name] || {}).ms) || 0 }));
      const at = ghostPositionOf(items, elapsedMs);
      return at === '' ? null : at * items.reduce((sum, item) => sum + item.plannedMs, 0);
    },
    /** How much later (ms; below zero earlier) this talk reached the slide on show than the best run did; null without a best run or a time for this slide. */
    bestDeltaMs(panel) {
      const run = this.best(panel), index = state.currentIndex;
      if (!run || index < 0 || !panel.ghostArrival || panel.ghostArrival.index !== index || presenterTimer.waitingForFirstAdvance) return null;
      const then = ghostArrivalMs(this.order(), run.slides, scenes[index].dataset.name);
      return then === null ? null : panel.ghostArrival.ms - then;
    },
    /** The newest kept rehearsal of this talk version with times, or null. */
    pick() {
      const runs = this.candidates();
      return runs.length ? runs[runs.length - 1] : null;
    },
    /** The slides of order() from the one the timer started at (by its place in the talk: that slide may be left out by now). */
    orderFromStart() {
      const start = talkPosition(paceTracker.startIndex);
      return this.order().filter(name => talkPosition(scenes.findIndex(scene => scene.dataset.name === name)) >= start);
    },
    /** The slide names in the order of the talk being presented (a talk version, skipped slides passed over). */
    order() {
      const names = [];
      for (let at = firstSlideOfTalk(), guard = 0; at >= 0 && guard <= scenes.length; at = nextSlideIndex(at), guard++) { if (!isBackupSlide(at)) names.push(scenes[at].dataset.name); }
      return names;
    },
    /** Draws the line: the run's name before Start, then this slide's difference (only touches the page when the words change). */
    drawLine(panel) {
      const line = panel.querySelector('.presenter-ghost');
      if (!line) return;
      const wrap = line.parentElement, skip = wrap.querySelector('.presenter-ghost-skip');
      this.refresh(panel);
      if (panel.ghostRun === undefined) { panel.ghostRun = this.current(panel); line.hidden = !panel.ghostRun; wrap.hidden = !panel.ghostRun; line.title = ui('presenter.ghostTip'); }   // (chosen again only when a run is kept: Start and Next move nothing)
      const sub = panel.querySelector('.presenter-time-sub');
      if (!panel.ghostRun) panel.ghostFloats = true;   // (round 303: no kept run, so no row for the line: a run kept later shows its line over the pace line's end, not in a new row, so Rehearse and its end move nothing)
      if (panel.ghostFloats && panel.ghostRun && sub && wrap.parentElement !== sub) { wrap.classList.add('is-floating'); sub.appendChild(wrap); }
      if (sub) sub.classList.toggle('has-ghost', !!panel.ghostRun && wrap.parentElement === sub);
      const run = panel.ghostRun, index = state.currentIndex;
      if (!run || index < 0) { this.clearSkip(panel, skip); return; }
      if (!skip.dataset.wired) { skip.dataset.wired = '1'; skip.addEventListener('click', () => { if (panel.ghostSkipTo < 0) return; const to = panel.ghostSkipTo; const next = panel.querySelector('.presenter-nav-next'); if (next && document.activeElement === skip) next.focus({ preventScroll: true }); goToSlide(to); }); }
      if (!panel.ghostArrival || panel.ghostArrival.index !== index) panel.ghostArrival = { index, ms: presenterTimer.elapsedMs() };   // (when this talk reached the slide)
      const name = ghostRunName(Number(run.at), Date.now()), then = presenterTimer.waitingForFirstAdvance || talkEnd.element ? null : ghostArrivalMs(this.order(), run.slides, scenes[index].dataset.name);
      const words = then === null ? ui('presenter.ghostReady', { run: name }) : ui('presenter.ghost', { delta: ghostDeltaText(panel.ghostArrival.ms - then), run: name });
      if (line.textContent !== words) line.textContent = words;
      this.drawSkip(panel, line, skip, run, then === null ? 0 : panel.ghostArrival.ms - then);
    },
    /** Takes the Skip button and the amber marker away (no run to follow, round 264 G3). */
    clearSkip(panel, skip) {
      panel.ghostSkipTo = -1;
      skip.hidden = true;
      panel.querySelector('.presenter-time-bar').classList.remove('is-ghost-behind');
    },
    /** The one-press "Skip to where you were": more than 20 s behind the run, the time bar's marker turns amber and the button (laid over the line's end: nothing moves) offers the slide the run had reached by now. */
    drawSkip(panel, line, skip, run, behindMs) {
      const name = behindMs > 20000 ? ghostSlideAt(this.orderFromStart(), run.slides, presenterTimer.elapsedMs()) : null;
      const target = name === null ? -1 : scenes.findIndex(scene => scene.dataset.name === name);
      panel.ghostSkipTo = target >= 0 && talkPosition(target) > talkPosition(state.currentIndex) ? target : -1;
      const behind = behindMs > 20000;
      panel.querySelector('.presenter-time-bar').classList.toggle('is-ghost-behind', behind);
      if (skip.hidden !== (panel.ghostSkipTo < 0)) skip.hidden = panel.ghostSkipTo < 0;
      if (panel.ghostSkipTo >= 0) { const tip = ui('presenter.ghostSkipTip', { slide: titleOf(scenes[panel.ghostSkipTo]) }); if (skip.title !== tip) skip.title = tip; }
    },
  };
