//@ Section 10b: the Run of show strip above the slide (runShow, round 250): the chapters by planned time, coloured by speaker, where the talk is and where the plan puts it, the production cues, the chapters that can be left out.
//@ uses: talkPosition, presenter, deck, scenes, state, mainSlideCount, talkRoutes, runSkips, sendRunSkips, timePlan, paceTracker, presenterTimer, speakers, productionCues, operatorDesk, timeRecovery, stepsOf, goToSlide, formatMinutesSeconds, labelByParts, logPresenterEvent, showToast, ui, escapeHtml, trapTab (from 02-state, 10-talk-routes, 10-timer, 10-speakers-cues, 12c-operator-desk, 10b-presenter-more, 03-helpers, 04b-languages, 03c-interface, 04-texts)
//@ where: presenter-only
  /* ---- Run of show ----
     A thin strip of a fixed height above the status strip and the slide (wide windows only, css presenter-runshow): one segment per
     chapter, as wide as its planned time, in its speaker's colour; a white needle where the talk is, a faint one where the plan says
     it should be by now; a small diamond for each production cue (it pulses while the operator stands by); a chapter marked "can be
     left out" is hatched. A press goes to the chapter; on a hatched chapter still ahead it asks first: go there, or leave it out for
     this run (runSkips, as the time recovery does); a chapter left out can be put back. Its height never changes: Start, Hold, Black
     and Next only move the needles. Run time only: nothing of it is saved. */

  /** The chapters' places on the strip, 0 to 1: [{ left, width }], each as wide as its share of `weights` (planned ms), and at least `least` of the strip so a short chapter can still be pressed. */
  function runShowLayout(weights, least = .012) {
    const count = weights.length;
    if (!count) return [];
    const total = weights.reduce((sum, weight) => sum + Math.max(0, weight || 0), 0);
    let shares = weights.map(weight => total > 0 ? Math.max(0, weight || 0) / total : 1 / count);
    const small = shares.map(share => share < least), held = small.filter(Boolean).length * least, rest = shares.reduce((sum, share, at) => sum + (small[at] ? 0 : share), 0);
    shares = held < 1 && rest > 0 ? shares.map((share, at) => small[at] ? least : share * (1 - held) / rest) : shares.map(() => 1 / count);
    let left = 0;
    return shares.map(width => { const place = { left, width }; left += width; return place; });
  }
  /** Where `ms` of planned time falls on the strip (0 to 1), counted along the chapters not left out (`out[at]` true), each over its own place: 0 before the start, 1 past the end. */
  function runShowPlace(places, plannedMs, out, ms) {
    let before = 0, last = -1;
    for (let at = 0; at < places.length; at++) {
      if (out[at] || !(plannedMs[at] > 0)) continue;
      if (ms < before + plannedMs[at]) return places[at].left + places[at].width * Math.max(0, ms - before) / plannedMs[at];
      before += plannedMs[at];
      last = at;
    }
    return last < 0 ? 0 : places[last].left + places[last].width;
  }
  /** Where a cue goes inside its slide, 0 to 1: at the start, at click `click` of `steps` clicks, or at the end. */
  function cueSpotInSlide(click, steps) {
    if (click === 'start') return 0;
    if (click === 'end' || !steps) return 1;
    return Math.min(1, click / (steps + 1));
  }

  /** The ahead/behind band between the two needles (round 251): `nowMs` where the talk is and `planMs` where the plan puts it (planned ms; null before the timer runs).
      { kind: 'ahead' | 'behind' | '', label: '+0:42' or '−1:10' when the gap is at least `least` ms, else '' }. */
  function runShowGap(nowMs, planMs, least = 15000) {
    if (planMs === null || planMs === undefined) return { kind: '', label: '' };
    const gap = Math.round((nowMs - planMs) / 1000);
    if (!gap) return { kind: '', label: '' };
    return { kind: gap > 0 ? 'ahead' : 'behind', label: Math.abs(gap) * 1000 >= least ? (gap > 0 ? '+' : '\u2212') + formatMinutesSeconds(Math.abs(gap)) : '' };
  }

  /** True when the time of the ahead/behind band goes left of the band (pure): its right edge (`to`, 0 to 1 of the strip) is in the strip's last 12%. */
  function runShowLabelLeft(to) {
    return to > .88;
  }

  /** The slides the strip shows, as indexes: the slides of the talk (`names`, in file order) or of the talk version `route` ({ slides, order }), without those marked Skip in the file (`fileSkip[index]`);
      a slide left out for this run only stays, so its chapter keeps its place, hatched, with Put back. */
  function runShowOrder(names, fileSkip, route) {
    if (!route) return names.map((name, index) => index).filter(index => !fileSkip[index]);
    const byName = new Map(names.map((name, index) => [name, index]).filter(([, index]) => !fileSkip[index])), indexes = [];
    (route.slides || []).forEach(name => { if (byName.has(name) && !indexes.includes(byName.get(name))) indexes.push(byName.get(name)); });
    return route.order ? indexes : indexes.sort((x, y) => x - y);
  }

  const runShow = {
    SPEAKER_COLOURS: 6,   // (css: --runshow-speaker-0 to 5, then again)
    key: '',
    chapters: [],
    places: [],
    asking: -1,           // the chapter whose question is open (-1: none)

    /** The slide of `order` (the slides of the strip) where the talk is: the one on show, on a backup slide the furthest of the talk; one that is not in the strip (skipped, left out) counts as the last one before it (round 319). */
    hereIndex(order) {
      const now = isBackupSlide(state.currentIndex) ? paceTracker.furthestIndex : state.currentIndex;
      if (order.includes(now)) return now;
      if (talkRoutes.active && talkRoutes.active.order && order.includes(paceTracker.furthestIndex)) return paceTracker.furthestIndex;   // (a version in its own order: the place in the file says nothing)
      return order.reduce((last, index) => (index < now && index > last ? index : last), -1);
    },
    /** The chapters of the talk being presented (the slides left out for this run keep their place): [{ key, title, indexes, plannedMs, speaker, optional, out, ahead, cues }]. */
    collect() {
      const main = scenes.slice(0, mainSlideCount), order = runShowOrder(main.map(scene => scene.dataset.name), main.map(scene => scene.hasAttribute('data-skip')), talkRoutes.active);
      const chapters = [], here = order.indexOf(this.hereIndex(order));
      order.forEach((index, at) => {
        const scene = scenes[index], title = scene.getAttribute('data-title') || scene.dataset.name, last = chapters[chapters.length - 1];
        if (last && last.title === title) { last.indexes.push(index); last.until = at; return; }
        chapters.push({ key: scene.dataset.name, title, indexes: [index], from: at, until: at });
      });
      const speakerOrder = [];
      chapters.forEach(chapter => {
        chapter.plannedMs = chapter.indexes.reduce((sum, index) => sum + timePlan.durationMs(index), 0);
        chapter.speaker = speakers.of(chapter.indexes[0]);
        if (chapter.speaker && !speakerOrder.includes(chapter.speaker)) speakerOrder.push(chapter.speaker);
        chapter.colour = chapter.speaker ? speakerOrder.indexOf(chapter.speaker) % this.SPEAKER_COLOURS : -1;
        chapter.optional = timeRecovery.isOptional(chapter);
        chapter.out = chapter.indexes.every(index => runSkips.has(scenes[index]));
        chapter.ahead = here < 0 || chapter.from > here;
        chapter.cues = [];
        let spent = 0;
        chapter.indexes.forEach(index => {
          const slideMs = timePlan.durationMs(index);
          productionCues.of(scenes[index]).forEach((cue, line) => {
            if (cue.overlay) return;   // (a lower third is no cue for the operator)
            chapter.cues.push({ id: scenes[index].dataset.name + '#' + (line + 1), at: chapter.plannedMs ? (spent + slideMs * cueSpotInSlide(cue.click, stepsOf(scenes[index]))) / chapter.plannedMs : 0, label: productionCues.label(cue) });
          });
          spent += slideMs;
        });
      });
      return chapters;
    },
    /** The planned ms of the talk up to where it is now: the chapters before, the slides of this chapter before this one, and this slide's time so far (at most its plan). */
    nowMs(chapters) {
      let ms = 0;
      const here = this.hereIndex(chapters.flatMap(chapter => chapter.indexes));
      for (const chapter of chapters) {
        if (chapter.out) continue;
        const at = chapter.indexes.indexOf(here);
        if (at < 0) { if (!chapter.ahead) ms += chapter.plannedMs; continue; }
        chapter.indexes.slice(0, at).forEach(index => { ms += runSkips.has(scenes[index]) ? 0 : timePlan.durationMs(index); });
        return ms + (presenterTimer.initialized ? Math.min(timePlan.durationMs(here), paceTracker.spentOn(here)) : 0);
      }
      return ms;
    },
    /** The planned ms where the plan puts the talk by now (null before the timer runs): the plan up to the slide the timer started at, and the time since. */
    planMs(chapters) {
      if (!presenterTimer.initialized || presenterTimer.waitingForFirstAdvance) return null;
      let before = 0;
      const start = talkPosition(paceTracker.startIndex);   // (by its place in the talk: the slide itself may be left out by now)
      chapters.filter(chapter => !chapter.out).forEach(chapter => chapter.indexes.forEach(index => { if (talkPosition(index) < start && !runSkips.has(scenes[index])) before += timePlan.durationMs(index); }));
      return before + paceTracker.planElapsedMs();
    },
    /** Draws the strip: its segments again when the chapters changed, the needles and the cue states every time (called each second). */
    render(panel) {
      const strip = panel.querySelector('.presenter-runshow');
      if (!strip) return;
      const chapters = this.chapters = this.collect();
      const shown = chapters.length > 1;
      if (deck.classList.contains('has-runshow') !== shown) deck.classList.toggle('has-runshow', shown);   // (one chapter: no strip, and its row is not kept)
      strip.hidden = !shown;
      if (!shown) return;
      const key = chapters.map(chapter => [chapter.key, chapter.indexes.length, chapter.plannedMs, chapter.colour, chapter.optional, chapter.out, chapter.cues.length].join(':')).join('|');
      if (key !== this.key) {
        this.key = key;
        this.places = runShowLayout(chapters.map(chapter => chapter.plannedMs));
        const focused = strip.contains(document.activeElement) ? Array.prototype.indexOf.call(strip.querySelectorAll('.runshow-seg'), document.activeElement) : -1;
        strip.querySelector('.runshow-track').innerHTML = chapters.map((chapter, at) => '<button type="button" class="runshow-seg' + (chapter.optional ? ' is-optional' : '') + (chapter.out ? ' is-out' : '') + '" tabindex="-1" data-at="' + at + '"' +
          (chapter.colour >= 0 ? ' data-speaker="' + chapter.colour + '"' : '') + ' style="left:' + (this.places[at].left * 100).toFixed(3) + '%;width:' + (this.places[at].width * 100).toFixed(3) + '%">' +
          chapter.cues.map(cue => '<i class="runshow-cue" data-cue="' + escapeHtml(cue.id) + '" style="left:' + (cue.at * 100).toFixed(2) + '%" aria-hidden="true"></i>').join('') + '</button>').join('');
        const segments = strip.querySelectorAll('.runshow-seg');
        chapters.forEach((chapter, at) => {
          const words = [formatMinutesSeconds(chapter.plannedMs / 1000), chapter.speaker, chapter.cues.length ? ui(chapter.cues.length === 1 ? 'runshow.cueOne' : 'runshow.cues', { n: chapter.cues.length }) : '', chapter.out ? ui('runshow.leftOut') : chapter.optional ? ui('runshow.optional') : ''].filter(Boolean).join(', ');
          labelByParts(segments[at], [[chapter.title, false], [': ' + words, true]]);   // (the chapter in the slides' language, the rest in English)
          segments[at].title = chapter.title + ': ' + words + (chapter.cues.length ? '\n' + chapter.cues.map(cue => '◆ ' + ui('runshow.cueMark') + ': ' + cue.label).join('\n') : '') + '\n' + ui('runshow.legend');
        });
        if (focused >= 0 && segments[focused]) segments[focused].focus({ preventScroll: true });
      }
      const segments = Array.from(strip.querySelectorAll('.runshow-seg'));
      const chapterOf = index => chapters.findIndex(chapter => chapter.indexes.includes(index));
      const current = chapterOf(state.currentIndex), reached = chapterOf(this.hereIndex(chapters.flatMap(chapter => chapter.indexes)));   // (on a backup or skipped slide no chapter is on show, the ones before stay past)
      segments.forEach((segment, at) => {
        segment.classList.toggle('is-current', at === current);
        segment.classList.toggle('is-past', at < reached);
        if (!strip.contains(document.activeElement)) segment.tabIndex = at === Math.max(0, reached) ? 0 : -1;   // (one Tab stop: the chapter on show; the arrows go along)
      });
      strip.querySelectorAll('.runshow-cue').forEach(cue => {
        const phase = operatorDesk.states[cue.dataset.cue] || '';
        if (cue.dataset.phase !== phase) cue.dataset.phase = phase;
      });
      const planned = chapters.map(chapter => chapter.plannedMs), out = chapters.map(chapter => chapter.out);
      const nowAt = this.nowMs(chapters), now = String(Math.round(runShowPlace(this.places, planned, out, nowAt) * 1000) / 1000);
      if (strip.style.getPropertyValue('--now') !== now) strip.style.setProperty('--now', now);
      const planAt = this.planMs(chapters), plan = planAt === null ? '' : String(Math.round(runShowPlace(this.places, planned, out, planAt) * 1000) / 1000);
      if (strip.style.getPropertyValue('--plan') !== plan) { if (plan) strip.style.setProperty('--plan', plan); else strip.style.removeProperty('--plan'); }
      strip.classList.toggle('has-plan', !!plan);
      const bestAt = planAt === null ? null : rehearsalGhost.bestPlannedMs(panel, presenterTimer.elapsedMs()), ghost = bestAt === null ? '' : String(Math.round(runShowPlace(this.places, planned, out, planAt - paceTracker.planElapsedMs() + bestAt) * 1000) / 1000);   // (round 261: where the best kept rehearsal was by now; a drawn mark, nothing moves)
      if (strip.style.getPropertyValue('--ghost') !== ghost) { if (ghost) strip.style.setProperty('--ghost', ghost); else strip.style.removeProperty('--ghost'); }
      strip.classList.toggle('has-ghost', !!ghost);
      const pace = shownPace();   // (round 307: the band's colour and words follow the pace line: never "+4:02" beside "On schedule")
      this.drawGap(strip, runShowPaceGap(runShowGap(nowAt, planAt), talkEnd.element ? 'on-time' : pace.status, ui(pace.deviation > 0 ? 'pace.behind' : 'pace.ahead', { amount: approximateDuration(pace.deviation) })), now, plan);
    },
    /** The ahead/behind band between the needles (the track's ::after, css presenter-runshow): teal when ahead, amber when behind, its time from 15 s on.
        Screen readers hear the pace line instead, so the band says nothing to them. Written only when it changes; no box moves. */
    drawGap(strip, gap, now, plan) {
      const track = strip.querySelector('.runshow-track'), from = gap.kind ? String(Math.min(Number(now), Number(plan))) : '0', to = gap.kind ? String(Math.max(Number(now), Number(plan))) : '0';
      if (strip.style.getPropertyValue('--gap-from') !== from) strip.style.setProperty('--gap-from', from);
      if (strip.style.getPropertyValue('--gap-to') !== to) strip.style.setProperty('--gap-to', to);
      track.classList.toggle('is-ahead', gap.kind === 'ahead');
      track.classList.toggle('is-behind', gap.kind === 'behind');
      track.classList.toggle('is-label-left', runShowLabelLeft(Number(to)));   // (its time beside the band: on its left near the strip's end)
      if ((track.getAttribute('data-gap') || '') !== gap.label) { if (gap.label) track.setAttribute('data-gap', gap.label); else track.removeAttribute('data-gap'); }
    },
    /** A press on chapter `at`: goes to its first slide; a chapter that can be left out, still ahead, or one left out asks first. */
    press(panel, at) {
      const chapter = this.chapters[at];
      if (!chapter) return;
      if (chapter.out || (chapter.optional && chapter.ahead)) { this.ask(panel, at); return; }
      goToSlide(chapter.indexes[0]);
    },
    /** The small question under the strip: Leave out this chapter (saves m:ss) / Go there, or Put back. */
    ask(panel, at) {
      const chapter = this.chapters[at], box = panel.querySelector('.runshow-ask'), segment = panel.querySelectorAll('.runshow-seg')[at];
      if (!chapter || !box || !segment) return;
      this.asking = at;
      const time = formatMinutesSeconds(chapter.plannedMs / 1000);
      box.innerHTML = '<p></p><div class="runshow-ask-buttons">' + (chapter.out ? '<button type="button" class="is-primary" data-do="back"></button>' : '<button type="button" class="is-primary" data-do="out"></button><button type="button" data-do="go"></button>') + '<button type="button" data-do="cancel"></button></div>';
      labelByParts(box, [[ui('runshow.askLabel'), true]]);
      box.querySelector('p').textContent = chapter.title;
      const say = { back: ui('runshow.putBack'), out: ui('runshow.leaveOut', { time }), go: ui('runshow.goThere'), cancel: ui('runshow.cancel') };
      box.querySelectorAll('button').forEach(button => { button.textContent = say[button.dataset.do]; });
      box.hidden = false;
      const strip = segment.closest('.presenter-runshow').getBoundingClientRect(), place = segment.getBoundingClientRect();
      box.style.left = Math.round(Math.max(0, Math.min(strip.width - box.offsetWidth, place.left - strip.left + place.width / 2 - box.offsetWidth / 2))) + 'px';
      box.querySelector('button').focus({ preventScroll: true });
    },
    /** Closes the question; the keyboard goes back to the chapter it was about. */
    closeAsk(panel, refocus) {
      const box = panel.querySelector('.runshow-ask'), at = this.asking;
      if (!box || box.hidden) return;
      box.hidden = true;
      this.asking = -1;
      const segment = panel.querySelectorAll('.runshow-seg')[at];
      if (refocus && segment) segment.focus({ preventScroll: true });
    },
    /** Leaves chapter `at` out for this run (or puts it back): the plan, Next and the audience window follow, as with the time recovery. */
    leaveOut(chapter, out) {
      chapter.indexes.forEach(index => { if (out) runSkips.add(scenes[index]); else runSkips.delete(scenes[index]); });
      talkRoutes.use(talkRoutes.active);
      talkRoutes.refresh();
      sendRunSkips();
      logPresenterEvent('skip', ui(out ? 'runshow.logOut' : 'runshow.logBack', { title: ui('ui.quote', { text: chapter.title }), time: formatMinutesSeconds(chapter.plannedMs / 1000) }));
      showToast(ui(out ? 'runshow.toastOut' : 'runshow.toastBack', { title: ui('ui.quote', { text: chapter.title }), time: formatMinutesSeconds(chapter.plannedMs / 1000) }));
    },
    /** Wires the presses, the arrow keys and the question (once per presenter view). */
    setUp(panel) {
      this.key = '';
      this.asking = -1;
      const strip = panel.querySelector('.presenter-runshow');
      if (!strip) return;
      strip.addEventListener('click', event => {
        const segment = event.target.closest('.runshow-seg'), action = event.target.closest('.runshow-ask button');
        if (segment) { this.press(panel, Number(segment.dataset.at)); return; }
        if (!action) return;
        const chapter = this.chapters[this.asking], what = action.dataset.do;
        this.closeAsk(panel, what === 'cancel');
        if (!chapter) return;
        if (what === 'go') goToSlide(chapter.indexes[0]);
        else if (what === 'out' || what === 'back') this.leaveOut(chapter, what === 'out');
      });
      strip.addEventListener('keydown', event => {   // ← → Home End go along the chapters (the slide keys do not also fire); Esc closes the question, or gives the keys back to the slides
        const box = strip.querySelector('.runshow-ask');
        if (!box.hidden && box.contains(event.target)) {
          if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); this.closeAsk(panel, true); }
          else if (event.key === 'Tab') trapTab(box, event);
          else event.stopPropagation();   // (Space and Enter press the button, never Next as well)
          return;
        }
        const segments = Array.from(strip.querySelectorAll('.runshow-seg')), at = segments.indexOf(event.target);
        if (at < 0) return;
        if (event.key === 'Escape') { event.target.blur(); event.preventDefault(); event.stopPropagation(); return; }
        if (event.key === 'Enter' || event.key === ' ') { event.stopPropagation(); return; }   // (the chapter's own press, never Next as well)
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        event.stopPropagation();
        const to = event.key === 'Home' ? 0 : event.key === 'End' ? segments.length - 1 : Math.max(0, Math.min(segments.length - 1, at + (event.key === 'ArrowRight' ? 1 : -1)));
        segments.forEach((segment, k) => { segment.tabIndex = k === to ? 0 : -1; });
        segments[to].focus({ preventScroll: true });
      });
      strip.addEventListener('focusout', event => { const box = strip.querySelector('.runshow-ask'); if (!box.hidden && !strip.contains(event.relatedTarget)) this.closeAsk(panel, false); });
    },
    /** The strip's markup: the track of segments and the question box (the two needles are its ::before and ::after, css presenter-runshow). */
    html() {
      return '<div class="presenter-runshow" role="group" data-ui-aria-label="runshow.label" data-ui-title="runshow.legend" hidden><div class="runshow-track"></div><i class="runshow-ghost" aria-hidden="true"></i>' +
        '<div class="runshow-ask" role="group" hidden></div></div>';
    },
  };
