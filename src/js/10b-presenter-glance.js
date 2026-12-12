//@ Section 10b: the presenter view at a glance: the chapter time bar in the time card (chapterTimeBar), the Coming up filmstrip (upNextStrip) and the talk's time per chapter once it ended (talkSummary, Save report).
//@ uses: presenter, slidesNotEnglish, rehearsals, scenes, state, stepsOf, mainSlideCount, presenterTimer, paceTracker, timePlan, talkEnd, talkTimeText, firstSlideOfTalk, nextSlideIndex, talkPosition, isBackupSlide, makeStillCopy, slideNumberText, titleOf, goToSlide, formatMinutesSeconds, escapeHtml, uiIcon, ui, motion, CONFIG, downloadFile, outputStem, pageFileStem, fileStem, formatDay, shownTitle, showToast, slideWordsHtml, labelByParts (from 10-timer, 10-rehearsals, 02-state, 08-talk-end, 10b-presenter-view, 10-talk-routes, 10-stills-print, 03-helpers, 03b-icons, 04-texts, 01-config, 13-files-import, 03c-interface, 04b-languages)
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
      const at = paceTickOf(presenterTimer.initialized ? presenterTimer.elapsedMs() : 0, plannedTotal), tick = at === '' ? '' : String(Math.round(at * 1000) / 1000);   // (where the plan says the talk is by now: the fill is behind it when late, ahead when early)
      if (bar.style.getPropertyValue('--tick') !== tick) { if (tick) bar.style.setProperty('--tick', tick); else bar.style.removeProperty('--tick'); }
      const ghost = this.ghostAt(chapters, presenterTimer.initialized ? presenterTimer.elapsedMs() : 0);   // (a faint marker: where the last kept rehearsal was at this moment)
      if (bar.style.getPropertyValue('--ghost') !== ghost) { if (ghost) bar.style.setProperty('--ghost', ghost); else bar.style.removeProperty('--ghost'); }
      if (this.pointed >= 0) this.showTip(panel, this.pointed);   // (the running chapter's time goes on in the tip)
    },
    /** The ghost runner's place on the bar as a string ('' when no rehearsal was kept, or this talk shows none of its slides). */
    ghostAt(chapters, elapsedMs) {
      if (!(elapsedMs > 0)) return '';
      const kept = rehearsals.saved().filter(run => run.kind === 'rehearsal').pop();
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

  /* ---- Coming up: the next three slides in the free room of the side column ---- */
  const upNextStrip = {
    COUNT: 3,
    count: 3,           // the slides shown: three, four or five as the column is wide (fit)
    GAP: 10,
    cache: new Map(),   // still pictures by slide index (a text or picture change clears it)
    key: '',
    room: false,        // the column has room for the strip (a ResizeObserver says so)
    pending: false,

    from: -1,           // the slide the Next picture shows (the strip starts after it)
    /** The slides it shows: the next ones of the talk after the one the Next picture shows (this slide while it has a click left, else the next one), never that picture again. */
    indexes() {
      const current = state.currentIndex, list = [];
      this.from = state.step < stepsOf(scenes[current]) ? current : nextSlideIndex(current);
      for (let index = this.from < 0 ? -1 : nextSlideIndex(this.from); index >= 0 && list.length < this.count; index = nextSlideIndex(index)) list.push(index);
      return list;
    },
    /** Forgets the pictures (the slides' texts or pictures changed). */
    clear() { this.cache.clear(); this.key = ''; },
    /** Draws the tiles when the slides to show changed; the pictures come in idle moments. */
    render(panel) {
      const strip = panel.querySelector('.presenter-upnext'), list = this.indexes();
      const titleAt = index => scenes[index].getAttribute('data-title') || scenes[index].dataset.name;
      const key = list.join(',') + '|' + state.currentIndex;
      strip.classList.toggle('is-empty', !list.length);
      if (key === this.key) return;
      this.key = key;
      const keep = new Set(list);
      Array.from(this.cache.keys()).forEach(index => { if (!keep.has(index)) this.cache.delete(index); });
      const row = strip.querySelector('.presenter-upnext-row');
      const noteTip = index => { const note = scenes[index].querySelector('.speaker-notes p'), words = note ? note.textContent.trim().replace(/\s+/g, ' ') : ''; return words ? ' title="' + escapeHtml(words.length > 140 ? words.slice(0, 137) + '…' : words) + '"' : ''; };   // (hover or focus: the first line of that slide's notes)
      row.innerHTML = list.map((index, at) => {
        const after = nextSlideIndex(index), starts = titleAt(index) !== titleAt(at ? list[at - 1] : this.from) && after >= 0 && titleAt(after) === titleAt(index);   // (a new chapter of more than one slide starts here: a slide with a title of its own is no chapter)
        return '<button type="button" class="presenter-upnext-tile' + (starts ? ' is-chapter-start' : '') + '" tabindex="-1" data-index="' + index + '"' + noteTip(index) + '>' +
          '<span class="presenter-upnext-picture still-slide"></span>' +
          '<span class="presenter-upnext-caption"><b>' + escapeHtml(slideNumberText(index)) + '</b>' + (slidesNotEnglish() ? slideWordsHtml(slideHeadingOf(scenes[index])) : '<span>' + escapeHtml(slideHeadingOf(scenes[index])) + '</span>') + '</span></button>';
      }).join('');
      row.querySelectorAll('.presenter-upnext-tile').forEach(tile => {
        const index = Number(tile.dataset.index), starts = tile.classList.contains('is-chapter-start');   // ("6 <heading>, go to slide 6": the number and the words in English, the heading in the slides' language)
        labelByParts(tile, [[slideNumberText(index) + ' ', true], [slideHeadingOf(scenes[index]), false], [', ' + ui('upnext.go', { number: slideNumberText(index) }).toLowerCase(), true]].concat(starts ? [[', ' + ui('upnext.chapter'), true]] : []));   // (the visible number and heading first: a voice user says what they see)
        const picture = this.cache.get(Number(tile.dataset.index));
        if (picture) tile.firstElementChild.appendChild(picture);
      });
      this.fillSoon(panel);
    },
    /** Makes the missing pictures one per idle moment, only while the strip has room. */
    fillSoon(panel) {
      if (this.pending || !this.room) return;
      const missing = Array.from(panel.querySelectorAll('.presenter-upnext-tile')).find(tile => !tile.firstElementChild.firstElementChild);
      if (!missing) return;
      this.pending = true;
      const idle = window.requestIdleCallback || (work => setTimeout(() => work({ timeRemaining: () => 8 }), 60));
      idle(deadline => {
        this.pending = false;
        if (presenter.panel !== panel || !this.room) return;
        for (const tile of panel.querySelectorAll('.presenter-upnext-tile')) {   // (as many as the idle moment allows; the rest in the next one)
          if (tile.firstElementChild.firstElementChild) continue;
          const index = Number(tile.dataset.index), picture = document.createElement('div');
          picture.className = 'presenter-upnext-stage';
          picture.dataset.slide = scenes[index].dataset.name;
          picture.appendChild(makeStillCopy(index));
          this.cache.set(index, picture);
          tile.firstElementChild.appendChild(picture);
          if (deadline.timeRemaining() < 6) break;
        }
        this.fillSoon(panel);
      }, { timeout: 600 });
    },
    /** The height of the label and of a caption line at this window's type size (measured on probes in the strip's column: the strip's own parts are hidden until it has room). */
    textHeights(strip) {
      const probe = cls => { const item = document.createElement('div'); item.className = cls; item.innerHTML = '<b>0</b><span>Ag</span>'; item.style.cssText = 'position:absolute;visibility:hidden;left:0;top:0'; strip.parentElement.appendChild(item); const height = item.offsetHeight; item.remove(); return height; };
      return { label: probe('presenter-label') || 16, caption: probe('presenter-upnext-caption') || 20 };
    },
    /** The rows and columns of tiles that fill the room best: { columns, rows, tile } (the covered area is biggest; tiles under 100 px, or 110 px in two rows or more, are too small), or null. */
    layoutFor(width, height, label, caption) {
      const gap = this.GAP, room = height - label - 8, perTile = caption + 5, wide = Math.max(260, Math.round(innerHeight * .22));
      const fits = [];
      for (let rows = 1; rows <= 3; rows++) {
        const byHeight = ((room + gap) / rows - gap - perTile) * 16 / 9;
        for (let columns = this.COUNT; columns <= 6; columns++) {
          const tile = Math.floor(Math.min(wide, (width - gap * (columns - 1)) / columns, byHeight)), count = columns * rows, score = count * tile * (tile * 9 / 16 + perTile);   // (the room the pictures and captions take)
          if (tile < (rows === 1 ? 100 : 110) || count > 12) continue;
          fits.push({ columns, rows, tile, count, score });
        }
      }
      const most = Math.max(0, ...fits.map(one => one.score));
      return fits.filter(one => one.score >= most * .97).sort((one, other) => other.tile - one.tile || other.count - one.count)[0] || null;   // (as much room used within 3 percent: the one with the bigger pictures)
    },
    /** Sizes the tiles to the room the column leaves (a ResizeObserver calls it): as many rows and columns of the biggest pictures as fill it, captions inside; hidden without room. */
    fit(panel, width, height) {
      const strip = panel.querySelector('.presenter-upnext'), heights = this.textHeights(strip);
      const best = this.layoutFor(width, height, heights.label, heights.caption);
      const count = best ? best.count : this.COUNT;
      if (count !== this.count) { this.count = count; this.key = ''; this.render(panel); }
      this.room = !!best;
      strip.classList.toggle('has-room', this.room);
      strip.classList.toggle('is-compact', !this.room && height >= 46);   // (too little for pictures but room for a line: the titles only, in French too)
      strip.style.setProperty('--upnext-n', best ? best.columns : this.COUNT);
      if (!best) return;
      strip.style.setProperty('--upnext-tile', best.tile + 'px');
      strip.style.setProperty('--upnext-scale', best.tile / CONFIG.stage.width);
      this.fillSoon(panel);
    },
    /** Wires the tiles (a press goes to that slide) and the room watch (once per presenter view). */
    setUp(panel) {
      this.clear();   // (the slides may have changed while the view was closed)
      this.room = false;
      const strip = panel.querySelector('.presenter-upnext');
      strip.addEventListener('click', event => {
        const tile = event.target.closest('.presenter-upnext-tile');
        if (!tile) return;
        tile.blur();
        goToSlide(Number(tile.dataset.index));
      });
      if (typeof ResizeObserver === 'function') {
        let last = '', waiting = false, latest = null;
        new ResizeObserver(entries => {
          latest = entries[entries.length - 1].contentRect;
          const size = Math.round(latest.width) + 'x' + Math.round(latest.height);
          if (size === last || waiting) return;   // (the same size: nothing to fit; fitting resizes the strip, so it runs after the frame)
          waiting = true;
          requestAnimationFrame(() => { waiting = false; const box = latest; last = Math.round(box.width) + 'x' + Math.round(box.height); this.fit(panel, box.width, box.height); });   // (the newest size seen, not the one of the call that asked for the frame)
        }).observe(strip);
      }
    },
  };

  /* ---- The talk ended: planned against real time per chapter, and Save report ---- */
  const talkSummary = {
    /** The chapters of the talk as it ended (only when the timer counted some of them), else null. */
    chapters() {
      const chapters = plannedChapters();
      return chapters.some(chapter => chapter.usedMs >= 1000) ? chapters : null;
    },
    shown: chapterShown,
    /** The plan of the slides the talk showed, in ms (shownPlanOf: a slide passed through quickly counts, one jumped over does not); the whole plan before anything was shown. */
    shownPlanMs() {
      const slides = plannedChapters().flatMap(chapter => chapter.indexes).map(index => ({ plannedMs: timePlan.durationMs(index), usedMs: presenterTimer.initialized ? paceTracker.spentOn(index) : 0 }));
      return shownPlanOf(slides, paceTracker.plannedTotalMs(), 1);
    },
    /** The one-line verdict of the talk as it ended: "On time", "1:18 over" or "2:05 under", held against the shown chapters' plan; [words, pace status]. */
    verdict() {
      const plan = this.shownPlanMs(), off = talkEnd.talkMs - plan, status = paceTracker.status(off);
      if (!plan) return ['', ''];
      if (talkEnd.talkMs < 30000) return [ui('summary.tooFast'), ''];   // (a run of a few seconds says nothing about the pace)
      if (status === 'on-time') return [ui('summary.onTime'), status];
      return [ui(off > 0 ? 'summary.overPlan' : 'summary.underPlan', { time: formatMinutesSeconds(Math.round(Math.abs(off) / 1000)) }), status];
    },
    /** The slide of the talk that ran furthest over its plan (at least 10 s over), or null: { index, over } with `over` in ms. */
    mostOver() {
      let best = null;
      plannedChapters().flatMap(chapter => chapter.indexes).forEach(index => {
        const over = paceTracker.spentOn(index) - timePlan.durationMs(index);
        if (over >= 10000 && (!best || over > best.over)) best = { index, over };
      });
      return best;
    },
    /** The "Next time" line of the summary: the slide most over its plan and a button to go to it ('' when none ran over). */
    nextTimeHtml() {
      const worst = this.mostOver();
      if (!worst) return '';
      const words = ui('summary.nextTime', { slide: slideHeadingOf(scenes[worst.index]), time: formatMinutesSeconds(Math.round(worst.over / 1000)) });
      return '<p class="presenter-summary-next"><span>' + escapeHtml(words) + '</span><button type="button" class="presenter-summary-jump" data-index="' + worst.index + '">' + escapeHtml(ui('summary.nextTimeGo', { number: slideNumberText(worst.index) })) + '</button></p>';
    },
    /** The line "Rehearsal saved · Today 10:04" with See report and "Use what really happened as my plan" ('' unless a rehearsal just ended here); the plan button asks first (the plan is this browser's). */
    keptHtml() {
      const kept = rehearsals.endKept;
      if (!kept) return '';
      return '<p class="presenter-summary-kept"><span>' + escapeHtml(ui('summary.keptLine', { when: rehearsals.whenText(kept.at) })) + '</span>' +
        '<button type="button" class="presenter-summary-jump presenter-summary-report">' + escapeHtml(ui('rehearse.seeReport')) + '</button>' +
        '<button type="button" class="presenter-summary-jump presenter-summary-useplan">' + escapeHtml(ui('summary.usePlan')) + '</button></p>';
    },
    /** The plan the ended rehearsal proposes, only for slides that differ from the plan now: { name: seconds }. */
    planChanges() {
      const kept = rehearsals.endKept, times = kept ? rehearsals.planTimes(kept) : {}, changes = {};
      scenes.forEach((scene, index) => { const name = scene.dataset.name; if (hasOwn(times, name) && times[name] !== timePlan.seconds[index]) changes[name] = times[name]; });
      return changes;
    },
    /** Use what really happened as my plan: the first press asks (how many slides change), the second writes it. */
    usePlan(button) {
      const line = button.closest('.presenter-summary-kept'), count = Object.keys(this.planChanges()).length;
      if (!count) { showToast(ui('summary.usePlanNone')); return; }
      line.innerHTML = '<span>' + escapeHtml(ui('summary.usePlanAsk', { count })) + '</span><button type="button" class="presenter-summary-jump presenter-summary-planyes">' + escapeHtml(ui('summary.usePlanYes')) + '</button><button type="button" class="presenter-summary-jump presenter-summary-planno">' + escapeHtml(ui('summary.usePlanNo')) + '</button>';
      line.querySelector('.presenter-summary-planyes').focus();
    },
    /** The bars of `chapters`: one row each, the plan as a faint bar, the real time as a bar in its pace colour, both on one scale; a skipped chapter says so. */
    chartHtml(chapters) {
      const scale = Math.max(1, ...chapters.map(chapter => Math.max(chapter.plannedMs, chapter.usedMs)));
      return '<ol class="presenter-summary-chart">' + chapters.map((chapter, at) => {
        const planned = formatMinutesSeconds(chapter.plannedMs / 1000), used = formatMinutesSeconds(Math.floor(chapter.usedMs / 1000));
        const shown = this.shown(chapter);
        return '<li data-status="' + (shown ? chapter.status : 'idle') + '"' + (shown ? '' : ' class="is-skipped"') + ' style="--row:' + at + '"><span class="presenter-summary-name">' + slideWordsHtml(chapter.title) + '</span>' +
          '<span class="presenter-summary-bars" aria-hidden="true"><i class="is-planned" style="--share:' + (chapter.plannedMs / scale).toFixed(3) + '"></i><i class="is-real" style="--share:' + (shown ? chapter.usedMs / scale : 0).toFixed(3) + '"></i></span>' +
          '<span class="presenter-summary-time">' + escapeHtml(shown ? ui('timebar.used', { used, planned }) : ui('summary.notShown')) + '</span></li>';
      }).join('') + '</ol>';
    },
    /** Shows the summary in the Next picture's box; false when there is nothing to show (the timer never ran). */
    show(panel) {
      const chapters = this.chapters();
      if (!chapters) { this.hide(panel); return false; }
      const box = panel.querySelector('.presenter-preview-box');
      let summary = box.querySelector('.presenter-summary');
      if (!summary) {
        summary = document.createElement('section');
        summary.className = 'presenter-summary';
        summary.addEventListener('click', event => {
          const plan = event.target.closest('.presenter-summary-useplan, .presenter-summary-planyes, .presenter-summary-planno, .presenter-summary-report');
          if (plan) {
            if (plan.classList.contains('presenter-summary-report')) settingsPanel.openAt('rehearsalView');
            else if (plan.classList.contains('presenter-summary-useplan')) this.usePlan(plan);
            else {
              if (plan.classList.contains('presenter-summary-planyes')) { const changes = this.planChanges(); timePlan.setMany(changes); showToast(ui('rehearse.sheetUsed', { count: Object.keys(changes).length })); }
              this.show(presenter.panel);
            }
            return;
          }
          const jump = event.target.closest('.presenter-summary-jump'); if (jump) { goToSlide(Number(jump.dataset.index)); return; } const button = event.target.closest('.presenter-summary-save, .presenter-summary-copy'); if (!button) return; button.blur(); if (button.classList.contains('presenter-summary-copy')) this.copy(); else this.save(); });
        box.appendChild(summary);
      }
      const [verdict, status] = this.verdict(), shownCount = chapters.filter(chapter => this.shown(chapter)).length;
      summary.setAttribute('aria-label', ui('summary.title'));
      summary.innerHTML = '<header class="presenter-summary-head">' + (verdict ? '<b class="presenter-summary-verdict" data-status="' + status + '">' + escapeHtml(verdict) + '</b>' : '') +
        this.keptHtml() + '<span class="presenter-summary-title">' + escapeHtml(ui('summary.title')) + (shownCount < chapters.length ? ' · ' + escapeHtml(ui('summary.shownCount', { shown: shownCount, total: chapters.length })) : '') + '</span>' +
        '<button type="button" class="presenter-summary-copy">' + uiIcon('copy') + '<span>' + escapeHtml(ui('summary.copy')) + '</span></button>' + '<button type="button" class="presenter-summary-save">' + uiIcon('download') + '<span>' + escapeHtml(ui('summary.save')) + '</span></button></header>' +
        '<div class="presenter-summary-legend" aria-hidden="true"><span class="is-planned">' + escapeHtml(ui('summary.planned')) + '</span><span class="is-real">' + escapeHtml(ui('summary.real')) + '</span></div>' +
        this.chartHtml(chapters) + this.nextTimeHtml();
      box.classList.add('has-summary');
      if (!motion.reduced && summary.animate) summary.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'ease-out' });
      return true;
    },
    /** Takes the summary away (the closing grid closed). */
    hide(panel) {
      const box = panel.querySelector('.presenter-preview-box');
      box.classList.remove('has-summary');
      const summary = box.querySelector('.presenter-summary');
      if (summary) summary.remove();
    },
    /** Copies the numbers as a few lines of text: the verdict, the time of each chapter against its plan, and the talk's total time. */
    copy() {
      const chapters = this.chapters();
      if (!chapters) return;
      const lines = [shownTitle(), [ui('summary.title')].concat(this.verdict()[0] || []).join(' · ')].concat(chapters.map(chapter =>
        chapter.title + ' · ' + (this.shown(chapter) ? ui('timebar.used', { used: formatMinutesSeconds(Math.floor(chapter.usedMs / 1000)), planned: formatMinutesSeconds(chapter.plannedMs / 1000) }) : ui('summary.notShown'))));
      lines.push(ui('presenter.endOfTalk') + ' · ' + formatMinutesSeconds(Math.round(talkEnd.talkMs / 1000)));
      const text = lines.join('\n'), done = () => showToast(ui('summary.copied')), fail = () => showToast(ui('operator.copyFailed'));
      try { navigator.clipboard.writeText(text).then(done, fail); } catch (error) { fail(); }
    },
    /** Saves the report: a small HTML file with the talk's time, the bars per chapter and the time per slide, named after this file. */
    save() {
      const chapters = this.chapters();
      if (!chapters) return;
      const pace = talkTimeText(talkEnd.talkMs, this.shownPlanMs()), now = new Date(), title = shownTitle();
      const rows = chapters.map(chapter => '<tr><th scope="row">' + slideWordsHtml(chapter.title) + '</th><td>' + formatMinutesSeconds(chapter.plannedMs / 1000) + '</td><td>' +
        (this.shown(chapter) ? formatMinutesSeconds(Math.floor(chapter.usedMs / 1000)) : '–') + '</td><td>' + escapeHtml(this.shown(chapter) ? chapterOffWords(chapter) : ui('summary.notShown')) + '</td></tr>').join('');
      const slides = chapters.flatMap(chapter => chapter.indexes).map(index => '<tr><td>' + escapeHtml(slideNumberText(index)) + '</td><td>' + slideWordsHtml(titleOf(scenes[index])) + '</td><td>' +
        formatMinutesSeconds(timePlan.durationMs(index) / 1000) + '</td><td>' + (paceTracker.spentOn(index) >= 1000 ? formatMinutesSeconds(Math.floor(paceTracker.spentOn(index) / 1000)) : '–') + '</td></tr>').join('');
      const head = cells => '<tr>' + cells.map(cell => '<th scope="col">' + escapeHtml(cell) + '</th>').join('') + '</tr>';
      const html = '<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
        '<title>' + escapeHtml(ui('summary.reportTitle') + ' · ' + title) + '</title><style>' +
        'body{font:16px/1.45 system-ui,sans-serif;color:#1d2b30;margin:40px auto;max-width:760px;padding:0 20px}h1{font-size:1.6rem;margin:0 0 4px}h2{font-size:1.1rem;margin:32px 0 10px}p{margin:0;color:#5a6b70}' +
        'table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #e1e6e8}td{white-space:nowrap}th[scope=row]{font-weight:500}' +
        '.presenter-summary-chart{list-style:none;margin:0;padding:0;display:grid;gap:10px}.presenter-summary-chart li{display:grid;grid-template-columns:minmax(0,12em) 1fr auto;gap:4px 14px;align-items:center}' +
        '.presenter-summary-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.presenter-summary-bars{display:grid;gap:3px}.presenter-summary-bars i{display:block;height:8px;border-radius:4px;width:calc(var(--share)*100%)}' +
        '.is-planned{background:#d5dde0}.is-real{background:#2a9d8f}[data-status=behind] .is-real{background:#d99a1e}[data-status=well-behind] .is-real{background:#cf5b48}[data-status=idle] .is-real{background:transparent}' +
        '.presenter-summary-time{color:#5a6b70;font-size:.9rem;white-space:nowrap}.legend{display:flex;gap:16px;margin:16px 0 10px;font-size:.85rem;color:#5a6b70}.legend span::before{content:"";display:inline-block;width:14px;height:8px;border-radius:4px;margin-right:6px}' +
        '.legend .is-planned{background:none}.legend .is-planned::before{background:#d5dde0}.legend .is-real{background:none}.legend .is-real::before{background:#2a9d8f}</style></head><body>' +
        '<h1>' + slideWordsHtml(title) + '</h1><p>' + escapeHtml([ui('summary.reportTitle'), formatDay(now)].concat(pace).join(' · ')) + '</p>' +
        '<h2>' + escapeHtml(ui('summary.title')) + '</h2><div class="legend"><span class="is-planned">' + escapeHtml(ui('summary.planned')) + '</span><span class="is-real">' + escapeHtml(ui('summary.real')) + '</span></div>' + this.chartHtml(chapters) +
        '<h2>' + escapeHtml(ui('summary.chapter')) + '</h2><table>' + head([ui('summary.chapter'), ui('summary.planned'), ui('summary.real'), ui('summary.difference')]) + rows + '</table>' +
        '<h2>' + escapeHtml(ui('summary.slide')) + '</h2><table>' + head(['#', ui('summary.slide'), ui('summary.planned'), ui('summary.real')]) + slides + '</table></body></html>\n';
      const name = outputStem(pageFileStem() || fileStem(title), 'talk-report', formatDay(now)) + '.html';
      downloadFile(name, html, 'text/html');
      showToast(ui('summary.saved', { name }));
    },
  };
