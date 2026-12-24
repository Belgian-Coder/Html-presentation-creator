//@ Section 10b: chaptersToCut and timeRecovery (the presenter view's live time recovery: optional chapters to leave out when the talk runs late), and presenterView, what the rest of the file calls.
//@ uses: CONFIG, presenter, ui, extraWindows, state (from 01-config, 10-timer, 04-texts, 12c-extra-windows)
//@ where: presenter-only
  /** The smallest set of `candidates` ({seconds}) that wins back `needSeconds` (the later chapters first when it is level), in candidate order; all of them when even that is not enough. */
  function chaptersToCut(candidates, needSeconds) {
    const best = new Map([[0, []]]);   // seconds won back -> the chapters that make it
    candidates.slice().reverse().forEach(chapter => Array.from(best.keys()).forEach(sum => { if (sum < needSeconds && !best.has(sum + chapter.seconds)) best.set(sum + chapter.seconds, best.get(sum).concat([chapter])); }));
    const enough = Array.from(best.keys()).filter(sum => sum >= needSeconds).sort((a, b) => a - b)[0];
    return (enough !== undefined ? best.get(enough) : candidates).slice().sort((a, b) => candidates.indexOf(a) - candidates.indexOf(b));
  }

  /* ---- Live time recovery ----
     While presenting with a time plan, when the talk runs late the presenter view suggests (privately: the audience sees nothing)
     which optional chapters still ahead to leave out. Optional = the chapters marked "can be left out" (data-optional-chapters on
     #deck, set in the editor's Fit my talk); a backup slide is never counted (it is not in the plan). The suggestion is the
     smallest set of those chapters that wins back the time you are behind (all of them when even that is not enough). One click
     leaves them out for this run only (runSkips: not saved; the plan, the countdown and Next follow at once); Put back or a timer
     reset brings them back (a reload keeps them: talkResume). "Not now" asks again when the talk is a minute later. */
  const timeRecovery = {
    open: false,   // (a phone: the suggestion shows as one line until Review opens it)
    askedAt: -1,   // how far behind (ms) the talk was when "Not now" was pressed (-1: not pressed)
    lastHtml: '',

    /** The marked chapters: texts (the first slides' names; titles in a file from before). */
    stored() {
      const list = parseJsonOr(deck.getAttribute('data-optional-chapters'), []);
      return Array.isArray(list) ? list.filter(entry => typeof entry === 'string') : [];
    },
    /** Every slide of the talk that is not marked Skip -> { key (the name of its chapter's first slide), title }: a chapter is the slides in a row with one title. */
    chapterMap() {
      const map = new Map();
      let lastTitle = null, key = '';
      scenes.slice(0, mainSlideCount).filter(scene => !scene.hasAttribute('data-skip')).forEach(scene => {
        const title = scene.getAttribute('data-title') || scene.getAttribute('data-name');
        if (title !== lastTitle) { key = scene.getAttribute('data-name'); lastTitle = title; }
        map.set(scene, { key, title });
      });
      return map;
    },
    /** True when the chapter is marked "can be left out". */
    isOptional(chapter) {
      const stored = this.stored();
      let at = scenes.findIndex(scene => scene.getAttribute('data-name') === chapter.key), end = at;   // (the mark names the chapter's first slide, which may be hidden now: any slide of its run counts)
      const title = scene => scene.getAttribute('data-title') || scene.getAttribute('data-name'), goesOn = scene => scene && (scene.hasAttribute('data-skip') || title(scene) === chapter.title);
      while (at > 0 && goesOn(scenes[at - 1])) at--;
      while (end >= 0 && end + 1 < mainSlideCount && goesOn(scenes[end + 1])) end++;
      return stored.includes(chapter.key) || (at >= 0 && scenes.slice(at, end + 1).some(scene => title(scene) === chapter.title && stored.includes(scene.getAttribute('data-name')))) || (stored.includes(chapter.title) && !scenes.some(scene => scene.getAttribute('data-name') === chapter.title));
    },
    /** The chapters still ahead in the talk being presented (not the one on screen): [{ key, title, indexes, seconds }]. */
    ahead() {
      const map = this.chapterMap(), here = map.get(currentScene()), chapters = [];
      for (let at = nextSlideIndex(state.currentIndex), guard = 0; at >= 0 && guard < scenes.length; at = nextSlideIndex(at), guard++) {
        const info = map.get(scenes[at]);
        if (!info || (here && info.key === here.key)) continue;
        const last = chapters[chapters.length - 1];
        if (last && last.key === info.key) last.indexes.push(at); else chapters.push({ key: info.key, title: info.title, indexes: [at] });
      }
      chapters.forEach(chapter => { chapter.seconds = speakers.planSeconds(chapter.indexes); });
      return chapters;
    },
    /** The chapters left out for this run, in the order of the file: [{ key, title, indexes, seconds }]. */
    skipped() {
      const map = this.chapterMap(), groups = [];
      scenes.slice(0, mainSlideCount).forEach((scene, at) => {
        const info = map.get(scene);
        if (!info || !runSkips.has(scene)) return;
        const last = groups[groups.length - 1];
        if (last && last.key === info.key) last.indexes.push(at); else groups.push({ key: info.key, title: info.title, indexes: [at] });
      });
      groups.forEach(group => { group.seconds = speakers.planSeconds(group.indexes); });
      return groups;
    },
    /** The planned milliseconds of the slides left out for this run that are still ahead: the part of the delay that is won back already. */
    recoveredMs() {
      const main = scenes.slice(0, mainSlideCount), order = runShowOrder(main.map(scene => scene.dataset.name), main.map(scene => scene.hasAttribute('data-skip')), talkRoutes.active);   // (the talk or its version with the slides left out for this run still in it)
      let from = paceTracker.planSlide();   // (the slide the pace plan counts from: the furthest reached, as deviationMs does)
      if (!order.includes(from) && talkRoutes.active && talkRoutes.active.order) from = paceTracker.furthestIndex;   // (a version in its own order: the place in the file says nothing)
      const at = order.includes(from) ? order.indexOf(from) : order.reduce((last, index, place) => (index < from ? place : last), -1);
      return order.slice(at + 1).filter(index => runSkips.has(scenes[index])).reduce((sum, index) => sum + (timePlan.seconds[index] || 0), 0) * 1000;
    },
    /** How far behind the plan the talk still is once what was left out is counted (ms; below zero: ahead). */
    lateMs() { return paceTracker.deviationMs() - this.recoveredMs(); },
    /** The suggestion now, or null: { late (ms), chapters (to leave out, in talk order), seconds (won back), enough (covers the delay) }. */
    suggest() {
      const index = state.currentIndex;
      if (index < 0 || isBackupSlide(index) || !presenterTimer.initialized || presenterTimer.waitingForFirstAdvance || !timePlan.totalMs()) return null;
      const late = this.lateMs();
      if (late <= CONFIG.pace.onTimeMarginMs) { this.askedAt = -1; return null; }
      if (this.askedAt >= 0 && late < this.askedAt + CONFIG.recovery.askAgainMs) return null;
      const ahead = this.ahead(), chapters = this.chapterMap(), first = chapters.values().next().value, here = chapters.get(currentScene());
      if (first && here && here.key === first.key) return null;   // (the first chapter: the talk has barely begun)
      const remainingMs = ahead.reduce((sum, chapter) => sum + chapter.seconds, 0) * 1000;
      if (late < Math.min(CONFIG.recovery.minLateMs, remainingMs * CONFIG.recovery.minShare)) return null;   // (a few seconds late is not worth cutting a chapter)
      const candidates = ahead.filter(chapter => chapter.seconds > 0 && this.isOptional(chapter));
      if (!candidates.length) return null;
      const need = Math.ceil(late / 1000);
      const cut = chaptersToCut(candidates, need);
      const seconds = cut.reduce((sum, chapter) => sum + chapter.seconds, 0);
      const landMs = Date.now() + Math.max(0, paceTracker.plannedTotalMs() + this.lateMs() - presenterTimer.elapsedMs() - seconds * 1000);   // (round 276: when the talk ends if these are left out)
      return { late, chapters: cut, seconds, enough: seconds >= need, land: formatClockTime(new Date(landMs)) };
    },
    /** '"Deep dive" (3:00), "History" (2:00)', with the interface's quote marks (ui.quote). */
    describe(chapters) { return chapters.map(chapter => ui('ui.quote', { text: chapter.title }) + ' (' + formatMinutesSeconds(chapter.seconds) + ')').join(', '); },
    /** '"Deep dive" + "History"': the titles only, for the one-line suggestion (its time is said once after them). */
    describeShort(chapters) { return chapters.map(chapter => ui('ui.quote', { text: chapter.title })).join(' + '); },
    /** Leaves the suggested chapters out for this run, then shows the next cue first. */
    apply(suggestion) {
      if (!suggestion) return;
      suggestion.chapters.forEach(chapter => chapter.indexes.forEach(at => runSkips.add(scenes[at])));
      talkRoutes.use(talkRoutes.active);
      talkRoutes.refresh();   // (numbers, chapter list and bar follow the shorter talk; the presenter view is drawn again)
      sendRunSkips();   // (the audience window counts the same slides)
      logPresenterEvent('skip', ui('recover.logSkip', { what: this.describe(suggestion.chapters) }));
      const cue = nextClickCue() || ui('cue.goesOn');
      showToast(ui('recover.toast', { count: suggestion.chapters.length, time: formatMinutesSeconds(suggestion.seconds), cue }));
      this.showNextCue();
    },
    /** Puts the left-out chapters back. */
    putBack() {
      if (!runSkips.size) return;
      putBackRunSkips();   // (it also draws the numbers and tells the audience window)
      logPresenterEvent('skip', ui('recover.logPutBack'));
      this.showNextCue();
    },
    /** The next cue is the first thing to look at: the side panel goes to its top and the cue lights up for a moment. */
    showNextCue() {
      const panel = presenter.panel;
      if (!panel) return;
      panel.querySelector('.presenter-side').scrollTop = 0;
      const row = panel.querySelector('.presenter-next-row');
      row.classList.add('is-flash');
      setTimeout(() => row.classList.remove('is-flash'), 2400);
    },
    /** Draws the box under the speaker box. */
    render(panel) {
      const box = panel.querySelector('.presenter-recover');
      const suggestion = this.suggest(), done = this.skipped();
      let html = '', late = '', text = '', more = '';
      if (done.length) {
        html += '<div class="presenter-recover-done"><span>' + escapeHtml(ui('recover.skipped', { what: this.describe(done), time: formatMinutesSeconds(done.reduce((sum, chapter) => sum + chapter.seconds, 0)) })) + '</span>' +
          '<button type="button" data-recover="back">' + escapeHtml(ui('recover.putBack')) + '</button></div>';
      }
      if (suggestion) {
        const time = formatMinutesSeconds(suggestion.seconds);
        late = ui('recover.late', { amount: approximateDuration(suggestion.late) });
        text = ui('recover.suggest', { what: this.describeShort(suggestion.chapters), time });   // (round 303: one line, how late and what to skip; the rest muted under it)
        more = suggestion.enough ? ui('recover.land', { time: suggestion.land }) : ui('recover.stillBehind', { short: formatMinutesSeconds(Math.ceil(suggestion.late / 1000) - suggestion.seconds) });
        const bestDelta = rehearsalGhost.bestDeltaMs(panel);
        if (bestDelta !== null) more += ' ' + bestRunWords(bestDelta);   // (round 261: and how far behind your best kept run you are at this slide)
        html += '<div class="presenter-recover-ask"><span><span class="presenter-recover-line"><b data-recover-late></b> <span data-recover-text></span></span><span class="presenter-recover-more" data-recover-more></span></span><button type="button" data-recover="review">' + escapeHtml(ui('recover.review')) + '</button>' +
          '<span class="presenter-recover-buttons"><button type="button" data-recover="skip">' + escapeHtml(ui('recover.skip')) + '</button><button type="button" data-recover="later">' + escapeHtml(ui('recover.notNow')) + '</button></span></div>';
      }
      box.hidden = !html;
      box.classList.toggle('is-done', !suggestion);
      if (!suggestion) this.open = false;
      box.classList.toggle('is-open', this.open);
      if (html !== this.lastHtml) { this.lastHtml = html; box.innerHTML = html; }   // (the structure; the words that change every second are set below, so the buttons stay put)
      const lateNode = box.querySelector('[data-recover-late]'), textNode = box.querySelector('[data-recover-text]'), moreNode = box.querySelector('[data-recover-more]');
      if (lateNode && lateNode.textContent !== late) lateNode.textContent = late;
      if (moreNode && moreNode.textContent !== more) moreNode.textContent = more;
      if (textNode && (textNode.textContent !== text || textNode.parentElement.title !== late + ' ' + text + ' ' + more)) { textNode.textContent = text; textNode.parentElement.title = late + ' ' + text + ' ' + more; }
      this.place(panel, box);
    },
    /** Round 303: on a wide view the closed card lies over the top of Coming up, at most two lines high, and Coming up keeps the room under it (its titles or smaller pictures), so both show and nothing outside Coming up moves.
        When Coming up has no room for a line under the card (a low window), or on a phone, the card lies over the speaker box instead, at its height (round 259 S1); only a column with neither keeps it in the flow. */
    place(panel, box) {
      const side = box.parentElement, shows = element => !!element && element.getClientRects().length > 0;
      const up = side.querySelector(':scope > .presenter-upnext'), speaker = side.querySelector(':scope > .presenter-speaker');
      const open = box.classList.contains('is-open');
      const speakerFits = shows(speaker) && !open && speaker.getBoundingClientRect().height >= this.cardHeight(box, 3) - 2;   // (round 307: over the speaker box first, its speaker line on top: Coming up keeps its pictures for a jump)
      const cardHeight = this.cardHeight(box, 1), upFits = !speakerFits && shows(up) && !open && up.getBoundingClientRect().height >= cardHeight + CONFIG.recovery.upNextLineMin;   // (over Coming up: one line, the rest in its tooltip)
      const anchor = box.hidden ? null : speakerFits ? speaker : upFits ? up : shows(speaker) ? speaker : shows(up) ? up : null;
      side.classList.toggle('has-recover-card', !!anchor);
      if (anchor) side.dataset.recoverOver = anchor === up ? (upFits ? 'upnext-top' : 'upnext') : 'speaker'; else delete side.dataset.recoverOver;
      const room = anchor === up && upFits ? cardHeight + 6 + 'px' : '';   // (Coming up's own parts start under the card)
      if (up && up.style.getPropertyValue('--recover-room') !== room) {   // (Coming up's own parts start under the card: they fit again to the room left, then to the whole room once it goes)
        if (room) { this.upBox = upNextStrip.contentBox(panel); up.style.setProperty('--recover-room', room); } else up.style.removeProperty('--recover-room');
        upNextStrip.refit(panel, this.upBox);
      }
      const named = box.querySelector(':scope > [data-recover-speaker]'), now = anchor === speaker ? speaker.querySelector('.presenter-speaker-now') : null;   // (over the speaker box the card shows who speaks, so a handover is never hidden)
      if (named && !now) named.remove();
      else if (now) { const line = named || box.insertBefore(document.createElement('div'), box.firstChild); line.setAttribute('data-recover-speaker', ''); line.className = 'presenter-speaker-now'; if (line.innerHTML !== now.innerHTML) line.innerHTML = now.innerHTML; }
      if (!anchor) { if (box.dataset.at) { box.dataset.at = ''; box.style.top = box.style.bottom = box.style.left = box.style.right = box.style.minHeight = box.style.maxHeight = ''; } return; }
      const parent = box.offsetParent || side, pr = parent.getBoundingClientRect(), ar = anchor.getBoundingClientRect();
      const left = Math.round(ar.left - pr.left - parent.clientLeft + parent.scrollLeft), top = ar.top - pr.top - parent.clientTop + parent.scrollTop;
      const bottom = Math.round(parent.clientHeight - top - ar.height), right = Math.round(parent.clientWidth - left - ar.width), onTop = anchor === up && upFits;
      const at = [left, right, onTop ? 'top' + Math.round(top) : bottom, Math.round(ar.height), cardHeight].join(',');
      const cap = open ? '' : (onTop ? cardHeight : Math.round(ar.height)) + 'px';
      if (box.dataset.at === at && box.style.maxHeight === cap) return;
      box.dataset.at = at;
      box.style.left = left + 'px'; box.style.right = right + 'px';
      if (onTop) { box.style.top = Math.round(top) + 'px'; box.style.bottom = ''; box.style.minHeight = ''; }   // (its top on Coming up's top: the room under it is Coming up's)
      else { box.style.top = ''; box.style.bottom = bottom + 'px'; box.style.minHeight = Math.round(ar.height) + 'px'; }
      box.style.maxHeight = cap;   // (closed: never taller than its room; opened by Review it may grow upward)
    },
    /** The closed card's height on a wide view: `lines` lines of its words and its padding (the type size of this window). */
    cardHeight(box, lines = 2) {
      const style = getComputedStyle(box), line = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.3;
      return Math.ceil(line * lines + parseFloat(style.paddingTop) + parseFloat(style.paddingBottom) + parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth));
    },
    /** Wires the buttons of the box (once per presenter view). */
    setUp(panel) {
      this.lastHtml = '';
      panel.querySelector('.presenter-recover').addEventListener('click', event => {
        const button = event.target.closest('button[data-recover]');
        if (!button) return;
        if (event.detail) button.blur();   // (a mouse press: the keys go back to the slides; Enter or Space keeps focus)
        if (button.dataset.recover === 'review') this.open = true;
        else if (button.dataset.recover === 'skip') { this.open = false; this.apply(this.suggest()); }
        else if (button.dataset.recover === 'later') { this.open = false; this.askedAt = this.lateMs(); }
        else this.putBack();
        updatePresenterView();
        if (!event.detail) presenterRefocus(panel, button);   // (G10: the buttons are drawn again or go: the keyboard stays in the box or beside it)
      });
    },
  };

  /** Esc with the keyboard elsewhere closes the rehearsal sheet, Extra windows, the version picker or a run of show question, not the presenter view. True when one was open. */
  function closeOpenBox() {
    const panel = presenter.panel;
    if (!panel) return false;
    const open = selector => { const part = panel.querySelector(selector); return part && !part.hidden ? part : null; };
    const sheet = open('.rehearsal-sheet');
    if (sheet) sheet.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    else if (open('.presenter-window-pop')) presenterStates.togglePop(panel, false);
    else if (open('.presenter-route-pop')) presenterRoutes.toggle(panel, false);
    else if (open('.runshow-ask')) runShow.closeAsk(panel);
    else return false;
    return true;
  }

  /** What the rest of the file calls (through updatePresenterView() and the others in section 10). */
  const presenterView = {
    update: () => { renderPresenterView(); operatorDesk.check(); broadcastOverlay.check(); },   // (the production cues and the overlay look at every slide and click)
    openOperator: () => extraWindows.openSingle('operator'),
    openOverlay: () => broadcastOverlay.open(),
    closeMore: () => presenterMore.close() || closeOpenBox() || closeOpenDrawer() || closeSetUpBox(),   // Esc closes the toolbar's More list or an open drawer (?, G, C, T) first
    moreKey: event => presenterMore.onKey(event),   // arrows inside the More list move between its items
    open: showPresenterView,
    listen: () => earTalk.toggle(),   // the key Alt+L and the More list's Listen to this slide (round 271)
    close: () => { demoMode.forget(); liveCamera.stopAll(true); hidePresenterView(); },   // (the camera goes off with the presenter view, in the audience window too)
    applyTexts: translatePresenterView,
    updateChapterTitles: retitleChapterList,
    routeChanged: reorderChapterList,
    scalePreview: scaleNextSlidePreview,
    searchKey: event => qaPreview.onKey(event),
    restore: () => { if (!sync.isAudience && !presenter.panel) buildPresenterPanel(); },   // after a reload of the presenting window: the view again, without opening a window
    refreshKeys: () => { if (presenter.panel) presenter.panel.querySelector('.presenter-keys').innerHTML = keyListHtml(); },   // the key list after a clicker set-up
    printCuesFromAddress: address => cueSheet.fromAddress(address),
    toggleDrawer: name => drawerAccess.toggle(presenter.panel.querySelector('.' + name + '-drawer'), true, true),   // the keys C, K (?), G and T (09-controls-input, through togglePresenterDrawer): the keyboard goes into the drawer (the current slide's card), and back when it closes
    printCues: options => cueSheet.print(options),   // Settings and the editor: Print a cue sheet
    cueOptions: () => cueSheet.saved(),
    saveCueOptions: options => cueSheet.save(options),
    openTechCheck: () => techCheck.open(),   // Settings and the editor: Tech check
    openConnect: from => connectHub.open(from),   // Settings and the editor: the Connect window (section 12e)
    techCheckIsOpen: () => techCheck.isOpen(),
    techCheckKey: event => techCheck.onKey(event),
    techCheckCue: payload => techCheck.audienceReceives(payload),   // the audience window got a cue
    techCheckAck: payload => techCheck.receiveAck(payload),         // the presenter got the confirmation
  };
