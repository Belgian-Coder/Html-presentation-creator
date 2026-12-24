//@ Section 10b: the Coming up filmstrip (upNextStrip) and the talk summary (talkSummary, Save report).
//@ uses: presenter, slidesNotEnglish, rehearsals, scenes, state, stepsOf, mainSlideCount, presenterTimer, paceTracker, timePlan, talkEnd, talkTimeText, firstSlideOfTalk, nextSlideIndex, talkPosition, isBackupSlide, makeStillCopy, slideNumberText, titleOf, goToSlide, formatMinutesSeconds, escapeHtml, uiIcon, ui, motion, CONFIG, downloadFile, outputStem, pageFileStem, fileStem, formatDay, shownTitle, showToast, slideWordsHtml, labelByParts (from 10-timer, 10-rehearsals, 02-state, 08-talk-end, 10-talk-routes, 10-stills-print, 03-helpers, 03b-icons, 04-texts, 01-config, 13-files-import, 03c-interface, 04b-languages, 10b-presenter-preview, 08-navigation, 05-sync)
//@ where: presenter-only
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
      const focused = row.contains(document.activeElement);   // (the keyboard was on a tile: it stays in the strip)
      const noteTip = index => { const words = (notesLinesOf(scenes[index].querySelector('.speaker-notes'))[0] || '').trim().replace(/\s+/g, ' '); return words ? ' title="' + escapeHtml(words.length > 140 ? words.slice(0, 137) + '…' : words) + '"' : ''; };   // (hover or focus: the first line of that slide's notes)
      row.innerHTML = list.map((index, at) => {
        const after = nextSlideIndex(index), starts = titleAt(index) !== titleAt(at ? list[at - 1] : this.from) && after >= 0 && titleAt(after) === titleAt(index);   // (a new chapter of more than one slide starts here: a slide with a title of its own is no chapter)
        return '<button type="button" class="presenter-upnext-tile' + (starts ? ' is-chapter-start' : '') + '" tabindex="-1" data-index="' + index + '"' + noteTip(index) + '>' +
          '<span class="presenter-upnext-picture still-slide"></span>' +
          '<span class="presenter-upnext-caption"><b>' + escapeHtml(slideNumberText(index)) + '</b> ' + (slidesNotEnglish() ? slideWordsHtml(slideHeadingOf(scenes[index])) : '<span>' + escapeHtml(slideHeadingOf(scenes[index])) + '</span>') + '</span></button>';
      }).join('');
      if (row.firstElementChild) { row.firstElementChild.tabIndex = 0; if (focused) row.firstElementChild.focus({ preventScroll: true }); }   // (one Tab stop for the strip; the arrows go along it, round 241)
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
      if (this.pending === panel || !this.room) return;   // (B57: a wait of a closed view never holds back the new one)
      const missing = Array.from(panel.querySelectorAll('.presenter-upnext-tile')).find(tile => !tile.firstElementChild.firstElementChild);
      if (!missing) return;
      this.pending = panel;
      const idle = window.requestIdleCallback || (work => setTimeout(() => { const end = performance.now() + 8; work({ timeRemaining: () => Math.max(0, end - performance.now()) }); }, 60));
      idle(deadline => {
        if (this.pending === panel) this.pending = false;
        if (presenter.panel !== panel || !this.room) return;
        for (const tile of panel.querySelectorAll('.presenter-upnext-tile')) {   // (as many as the idle moment allows; the rest in the next one)
          if (tile.firstElementChild.firstElementChild) continue;
          const index = Number(tile.dataset.index), picture = document.createElement('div');
          picture.className = 'presenter-upnext-stage';
          picture.dataset.slide = scenes[index].dataset.name;
          picture.appendChild(makeStillCopy(index, 0));   // (as the slide opens, like the Next picture: what the audience will see)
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
    layoutFor(width, height, label, caption, smallest = 100, widest = 6) {
      const gap = this.GAP, room = height - label - 8, perTile = caption + 5, wide = Math.max(260, Math.round(innerHeight * .22));
      const fits = [];
      for (let rows = 1; rows <= 3; rows++) {
        const byHeight = ((room + gap) / rows - gap - perTile) * 16 / 9;
        for (let columns = this.COUNT; columns <= widest; columns++) {
          const tile = Math.floor(Math.min(wide, (width - gap * (columns - 1)) / columns, byHeight)), count = columns * rows, score = count * tile * (tile * 9 / 16 + perTile);   // (the room the pictures and captions take)
          if (tile < (rows === 1 ? smallest : 110) || count > 12) continue;
          fits.push({ columns, rows, tile, count, score });
        }
      }
      const most = Math.max(0, ...fits.map(one => one.score));
      return fits.filter(one => one.score >= most * .97).sort((one, other) => other.tile - one.tile || other.count - one.count)[0] || null;   // (as much room used within 3 percent: the one with the bigger pictures)
    },
    /** Sizes the tiles to the room the column leaves (a ResizeObserver calls it): as many rows and columns of the biggest pictures as fill it, captions inside; hidden without room. */
    fit(panel, width, height) {
      const strip = panel.querySelector('.presenter-upnext'), heights = this.textHeights(strip);
      height -= parseFloat(strip.style.getPropertyValue('--recover-room')) || 0;   // (round 303: the time-recovery card lies over the top)
      const roomy = this.layoutFor(width, height, heights.label, heights.caption);
      const best = roomy || this.layoutFor(width, height, heights.label, Math.ceil(heights.caption / 2), 84, 4);   // (round 303: a warning row or the time-recovery card took some room: one line of title under smaller pictures before the titles alone)
      strip.classList.toggle('is-tight', !roomy && !!best);
      const count = best ? best.count : this.COUNT;
      if (count !== this.count) { this.count = count; this.key = ''; this.render(panel); }
      this.room = !!best;
      strip.classList.toggle('has-room', this.room);
      strip.classList.toggle('is-compact', !this.room && height >= 46);   // (too little for pictures but room for a line: the titles only, in French too)
      strip.classList.toggle('is-one-line', !this.room && height < heights.label + 8 + heights.caption);   // (round 251 S6: the titles only keep their two lines when the room has them, else one)
      strip.style.setProperty('--upnext-n', best ? best.columns : this.COUNT);
      if (!best) return;
      strip.style.setProperty('--upnext-tile', best.tile + 'px');
      strip.style.setProperty('--upnext-scale', best.tile / CONFIG.stage.width);
      this.fillSoon(panel);
    },
    /** Fits the tiles again (the time-recovery card took or gave back its top): to the content box Coming up had before the card, so a mode of titles only, which takes less room, never measures itself. */
    refit(panel, box) {
      if (box) this.fit(panel, box.width, box.height);
    },
    /** The content box of Coming up now ({ width, height }, as its ResizeObserver gives it), or null when it is hidden. */
    contentBox(panel) {
      const strip = panel.querySelector('.presenter-upnext');
      if (!strip || !strip.getClientRects().length) return null;
      const style = getComputedStyle(strip), pad = side => parseFloat(style['padding' + side]) || 0;
      return { width: strip.clientWidth - pad('Left') - pad('Right'), height: strip.clientHeight - pad('Top') - pad('Bottom') };
    },
    /** Wires the tiles (a press goes to that slide) and the room watch (once per presenter view). */
    setUp(panel) {
      this.clear();   // (the slides may have changed while the view was closed)
      this.room = false;
      const strip = panel.querySelector('.presenter-upnext');
      strip.addEventListener('click', event => {
        const tile = event.target.closest('.presenter-upnext-tile');
        if (!tile) return;
        if (event.detail) tile.blur();   // (a mouse press drops the focus; Enter or Space keeps the keyboard in the strip)
        goToSlide(Number(tile.dataset.index));
      });
      strip.addEventListener('keydown', event => {   // ← → Home End go along the tiles (the slide keys do not also fire)
        const tiles = Array.from(strip.querySelectorAll('.presenter-upnext-tile')), at = tiles.indexOf(event.target);
        if (at < 0 || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        event.stopPropagation();
        const to = event.key === 'Home' ? 0 : event.key === 'End' ? tiles.length - 1 : Math.max(0, Math.min(tiles.length - 1, at + (event.key === 'ArrowRight' ? 1 : -1)));
        tiles.forEach((tile, k) => { tile.tabIndex = k === to ? 0 : -1; });
        tiles[to].focus({ preventScroll: true });
      });
      if (typeof ResizeObserver === 'function') {
        let last = '', waiting = false, latest = null;
        const watch = new ResizeObserver(entries => {
          latest = entries[entries.length - 1].contentRect;
          const size = Math.round(latest.width) + 'x' + Math.round(latest.height);
          if (size === last || waiting) return;   // (the same size: nothing to fit; fitting resizes the strip, so it runs after the frame)
          waiting = true;
          requestAnimationFrame(() => { waiting = false; if (presenter.panel !== panel) return; const box = latest; last = Math.round(box.width) + 'x' + Math.round(box.height); this.fit(panel, box.width, box.height); });   // (the newest size seen, not the one of the call that asked for the frame)
        });
        watch.observe(strip);
        presenter.cleanups.push(() => watch.disconnect());   // (a closed view is not held by its observer)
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
    /** The chapter of the talk that finished furthest ahead of its plan, { title, aheadMs }, or null (at least 15 s and 10 percent; a chapter with a slide never shown is left out). */
    bestChapter() {
      let best = null;
      (this.chapters() || []).forEach(chapter => {
        const ahead = chapter.plannedMs - chapter.usedMs;
        if (chapter.indexes.some(index => !(paceTracker.spentOn(index) > 0))) return;
        if (chapter.usedMs > 0 && chapter.plannedMs > 0 && ahead >= 15000 && ahead >= chapter.plannedMs * 0.1 && (!best || ahead > best.aheadMs)) best = { title: chapter.title, aheadMs: ahead };
      });
      return best;
    },
    /** The "Best chapter" line of the summary ('' when none finished clearly early); under a minute it says so. */
    bestHtml() {
      const best = this.bestChapter();
      if (!best || talkEnd.talkMs < 30000) return '';
      const minutes = Math.round(best.aheadMs / 60000), title = String(best.title).slice(0, 60);
      return '<p class="presenter-summary-best">' + escapeHtml(minutes >= 1 ? ui('summary.best', { title, minutes }) : ui('summary.bestShort', { title })) + '</p>';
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
              if (plan.classList.contains('presenter-summary-planyes')) { const changes = this.planChanges(), route = timePlan.setMany(changes, undefined, true), count = Object.keys(changes).length; showToast(route ? ui(count === 1 ? 'rehearse.sheetUsedVersionOne' : 'rehearse.sheetUsedVersion', { count, version: route.name }) : ui(count === 1 ? 'rehearse.sheetUsedOne' : 'rehearse.sheetUsed', { count })); }   // (round 252: a version's rehearsal becomes its own times)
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
        this.chartHtml(chapters) + this.bestHtml() + this.nextTimeHtml();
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
  talkEnd.planMs = () => talkSummary.shownPlanMs();   // (the presenter view tells the closing grid the plan of the slides shown; without it the grid knows none)
