//@ Section 10b: phone presenter extras, the More list, speaker panel, timeRecovery, presenterView.
//@ uses: isWhite, uiIcon, storage, CONFIG, presenter, ui, fitStageToWindow, audienceConnection, extraWindows, audienceHold, focusReturn, state, ink, uiHtml (from 03-helpers, 01-config, 10-timer, 04-texts, 21-audience-window, 12-checks, 12c-extra-windows, 12b-hold-log, 09-controls-modal, 02-state, 09-controls-bar, 04b-languages, 03b-icons, 09-controls-ink)
//@ where: presenter-only
  /* ---- Phone presenter extras ----
     The smaller slide preview (a toggle next to A- A+, remembered) and, while an audience output is connected (the audience window or an
     extra window), Hold / Release and the connection state in the middle of the Back / Next bar. All of it shows only in the phone layout (CSS). */
  const phoneNav = {
    /** Wires the preview size for a new presenter view. */
    setUp(panel) {
      this.applyPreview(panel, true);   // (the slide is fitted once, at the end of buildPresenterPanel: a second layout pass here cost 50 ms)
      this.lastHtml = '';
    },
    /** True when the presenter chose the smaller slide on a phone (kept in this browser). */
    isSmall() { return storage.read(CONFIG.storageKeys.previewSmall) === true; },
    /** Switches between the smaller and the normal slide. */
    togglePreview() {
      storage.write(CONFIG.storageKeys.previewSmall, !this.isSmall());
      this.applyPreview(presenter.panel);
    },
    /** The panel's class, the button's words, and the slide fitted to its new room. */
    applyPreview(panel, later) {
      if (!panel) return;
      const small = this.isSmall();
      panel.classList.toggle('is-small-preview', small);
      const button = panel.querySelector('.presenter-preview-size');
      button.setAttribute('aria-pressed', String(small));
      const glyph = small ? 'fullscreen' : 'minimize';   // (arrows out when the slide is small, in when it is normal)
      if (button.dataset.glyph !== glyph) { button.dataset.glyph = glyph; button.innerHTML = '<span aria-hidden="true">' + uiIcon(glyph) + '</span>'; }
      button.title = ui(small ? 'presenter.previewBig' : 'presenter.previewSmall');
      button.setAttribute('aria-label', button.title);
      if (!later) fitStageToWindow();
    },
    /** The audience output now: null (none open) or { level: 'ok' | 'warn' | 'bad', text }. */
    output() {
      const states = {
        connecting: { level: 'warn', text: ui('checks.audienceConnecting') },
        'not-responding': { level: 'bad', text: ui('checks.audienceNotResponding') },
        'other-slide': { level: 'bad', text: ui('checks.audienceOtherSlide') },
        connected: { level: 'ok', text: ui('checks.audienceConnected') },
      };
      const main = audienceConnection.status();
      if (main !== 'closed') return states[main];
      const trouble = extraWindows.trouble(true);   // (only windows the audience sees: the confidence monitor and the teleprompter are not an audience output)
      if (trouble.length) return { level: 'bad', text: ui(trouble[0].status === 'lost' ? 'checks.audienceNotResponding' : 'checks.audienceOtherSlide') };
      return extraWindows.alive().some(item => extraWindows.isAudienceOutput(item)) ? states.connected : null;
    },
    /** Shows or hides Hold and the state beside Back and Next (only touches the page when something changed). */
    render(panel) {
      const output = this.output();
      const key = output ? output.level + '|' + output.text : '';
      if (key === this.lastHtml) { this.renderHold(panel); return; }
      this.lastHtml = key;
      const nav = panel.querySelector('.presenter-phone-nav'), link = nav.querySelector('.presenter-phone-link');
      nav.classList.toggle('has-output', !!output);
      link.hidden = !output;
      link.className = 'presenter-phone-link' + (output && output.level !== 'ok' ? ' is-' + output.level : '');
      link.title = output ? output.text : '';
      link.lastChild.textContent = output ? output.text : '';
      this.renderHold(panel);
    },
    /** The Hold / Release button of the thumb bar (hidden without an output; its words follow the hold screen); the tools' Hold knows when it shows. */
    renderHold(panel) {
      const button = panel && panel.querySelector('.presenter-phone-hold');
      if (!button) return;
      button.hidden = !panel.querySelector('.presenter-phone-nav').classList.contains('has-output');
      const twin = panel.querySelector('.presenter-tools > .presenter-hold');
      if (twin) twin.classList.toggle('has-twin', !button.hidden);   // (round 242: the compact layout shows Hold once, here by the thumb: css presenter-phone-qa)
      button.classList.toggle('is-on', audienceHold.on);
      button.setAttribute('aria-pressed', String(audienceHold.on));
      const text = ui(audienceHold.on ? 'presenter.releaseShort' : 'presenter.holdShort'), other = ui(audienceHold.on ? 'presenter.holdShort' : 'presenter.releaseShort');
      if (button.textContent !== text) button.innerHTML = '<span class="presenter-phone-hold-word" data-other="' + escapeHtml(other) + '">' + escapeHtml(text) + '</span>';   // (the word not shown stands unseen under it: Hold and Release are one width, pressing it moves nothing)
    },
  };

  /* ---- The More list of the presenter toolbar ----
     Pause, Hold audience, Spotlight, Zoom and Find stay in view; Reset, Rehearse, Narrated, Log, Chapters, Projector, Settings and
     Exit are in a list under one More button (a click on an item, a click elsewhere or Esc closes it). */
  const presenterMore = {
    /** The More list (null without the presenter view). */
    list() { return presenter.panel ? presenter.panel.querySelector('.presenter-more-panel') : null; },
    /** True while the More list is open. */
    isOpen() { const list = this.list(); return !!list && !list.hidden; },
    /** Opens or closes the list (and says so on the button). */
    set(open) {
      const list = this.list();
      if (!list) return;
      const button = presenter.panel.querySelector('.presenter-more');
      if (!open && list.contains(document.activeElement)) button.focus({ preventScroll: true });   // (the keyboard was in the list: it goes back to the button, not to the page)
      if (open) list.querySelectorAll('.presenter-ink-pdf, .presenter-ink-clear').forEach(item => { item.hidden = !(item.classList.contains('presenter-ink-pdf') ? ink.anyOnSlides() : ink.any()); });   // (the drawings' items only after something was drawn; the PDF only for lines on slides, not a board's)
      if (open) this.renderStatus(list);
      list.hidden = !open;
      button.setAttribute('aria-expanded', open ? 'true' : 'false');
    },
    /** A small live word on the rows that have a state (Connect: is an audience window open; Record my voice: on or off), drawn when the list opens. */
    renderStatus(list) {
      const words = { '.presenter-connect': ui(peerWindow() ? 'more.statusWindowOpen' : 'more.statusWindowNone'), '.presenter-rehearse-voice': ui(rehearsalAudio.wanted() ? 'more.statusOn' : 'more.statusOff'), '.presenter-white': ui(isWhite() ? 'more.statusOn' : 'more.statusOff') };
      Object.keys(words).forEach(selector => {
        const row = list.querySelector(selector);
        if (!row) return;
        let note = row.querySelector('.presenter-more-status');
        if (!note) { note = document.createElement('small'); note.className = 'presenter-more-status'; row.insertBefore(note, row.querySelector('kbd')); }
        if (note.textContent !== words[selector]) note.textContent = words[selector];
      });
    },
    /** The enabled, visible items of the list, in order. */
    items() {
      const list = this.list();
      return list ? [...list.querySelectorAll('button')].filter(item => !item.disabled && item.getClientRects().length) : [];
    },
    /** ArrowUp / ArrowDown / Home / End move between the items while the keyboard is on the More button or in its open list (the slides stay); true when the key was used. */
    onKey(event) {
      if (!presenter.panel || !['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return false;
      const button = presenter.panel.querySelector('.presenter-more'), list = this.list();
      const active = document.activeElement;
      if (!list || !active || !(active === button || list.contains(active))) return false;
      if (!this.isOpen()) {
        if (active !== button || !button.matches(':focus-visible') || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return false;   // (after a mouse click the arrows still go to the slides)
        this.set(true);   // (a closed list opens with the arrow, as a menu button does)
      }
      const items = this.items();
      if (!items.length) return false;
      event.preventDefault();
      const at = items.indexOf(active);
      let target;
      if (event.key === 'Home') target = items[0];
      else if (event.key === 'End') target = items[items.length - 1];
      else if (event.key === 'ArrowDown') target = items[at < 0 ? 0 : (at + 1) % items.length];
      else target = items[at < 0 ? items.length - 1 : (at - 1 + items.length) % items.length];
      target.focus({ preventScroll: true });
      return true;
    },
    /** Closes the list; true when it was open. */
    close() {
      if (!this.isOpen()) return false;
      this.set(false);
      return true;
    },
    /** Wires the button, the items and the click elsewhere (once per presenter view); a keyboard press moves into the list. */
    setUp(panel) {
      panel.querySelector('.presenter-more').addEventListener('click', event => {
        focusReturn.note(event.currentTarget);
        this.set(!this.isOpen());
        if (event.detail === 0 && this.isOpen() && this.items().length) this.items()[0].focus({ preventScroll: true });   // (Enter or Space: the keyboard goes into the list; Esc brings it back to More)
      });
      this.list().addEventListener('click', () => this.set(false));   // (after the item's own action)
      if (this.outsideWired) return;   // (the click elsewhere is wired once: the presenter view opens and closes many times)
      this.outsideWired = true;
      document.addEventListener('pointerdown', event => { if (this.isOpen() && !event.target.closest('.presenter-tools')) this.set(false); });
    },
  };

  /* ---- Speaker handoffs (`speakers` in section 10) ----
     A box under the next cue: who speaks now with the time of their turn (used of planned), and from a few slides before a
     handoff (CONFIG.speakers.warnSlides) who is next, how long their turn is planned, and the opening line (the first line of the
     notes of their first slide). Nothing for a file without speakers. */
  const speakerPanel = {
    lastHtml: '',
    upBox: null,   // Coming up's content box before the card lay over its top (round 303)
    /** A new presenter view starts with an empty box: draw it again whatever was drawn last. */
    setUp() { this.lastHtml = ''; },

    /** Draws the box (only touches the page when the words change). */
    render(panel) {
      const box = panel.querySelector('.presenter-speaker');
      const index = state.currentIndex, name = isBackupSlide(index) ? '' : speakers.of(index);
      const ahead = index < 0 || isBackupSlide(index) ? null : speakers.handoffAfter(index);
      const soon = !!ahead && ahead.away <= CONFIG.speakers.warnSlides;
      let html = '', idle = true;
      if (speakers.any() && index >= 0) {   // (a talk with speakers keeps the box's three lines on every slide: a change of slide moves nothing under it)
        const turn = name ? speakers.turnOf(index) : [];
        if (name) {
          const used = speakers.usedMs(turn), planned = speakers.planSeconds(turn) * 1000;
          const all = scenes.slice(0, mainSlideCount).map((scene, at) => at).filter(at => speakers.of(at) === name && !isSkipped(scenes[at]));
          const tip = ui('speaker.totalTip', { name, used: formatMinutesSeconds(speakers.usedMs(all) / 1000), planned: formatMinutesSeconds(speakers.planSeconds(all)) });
          const time = planned ? ui('speaker.timeUsed', { used: formatMinutesSeconds(used / 1000), planned: formatMinutesSeconds(planned / 1000) }) : ui('speaker.timeUsedOnly', { used: formatMinutesSeconds(used / 1000) });
          const over = planned > 0 && used > planned + CONFIG.pace.slideMarginMs;
          html += '<div class="presenter-speaker-now"><span class="presenter-speaker-label">' + escapeHtml(ui('speaker.label')) + '</span><b>' + escapeHtml(name) + '</b>' +
            '<span class="presenter-speaker-time' + (over ? ' is-over' : '') + '" title="' + escapeHtml(tip) + '">' + escapeHtml(time) + '</span></div>';
        } else if (!talkEnd.element) html += '<div class="presenter-speaker-now">&nbsp;</div>';
        if (ahead) {   // (who is next shows all the time: a calm box of the same height, the accent border says it is soon)
          const plan = speakers.planSeconds(speakers.turnOf(ahead.index)), line = speakers.openingLine(ahead.index);
          const opens = line ? ui('speaker.opens', { line }) : ui('speaker.opensNone'), opensHtml = line ? uiHtml('speaker.opens', { line }) : escapeHtml(opens);   // (the opening line is the slide's words, in their language)
          html += '<div class="presenter-speaker-next"><b>' + escapeHtml(ui(ahead.away === 1 ? 'speaker.handoffNext' : 'speaker.handoffIn', { name: ahead.name, count: ahead.away })) + '</b>' +
            (plan ? ' · ' + escapeHtml(ui('speaker.handoffPlan', { time: formatMinutesSeconds(plan) })) : '') + '</div>' +
            '<div class="presenter-speaker-open" title="' + escapeHtml(opens) + '">' + opensHtml + '</div>';
        } else if (!talkEnd.element) html += '<div class="presenter-speaker-next">&nbsp;</div><div class="presenter-speaker-open">&nbsp;</div>';   // (the talk ended: no empty rows, one line with the last speaker)
        idle = !name && !ahead;
      }
      box.hidden = !html;
      box.classList.toggle('is-soon', soon);
      box.classList.toggle('is-idle', idle);   // (nothing to say on this slide: the box keeps its room but shows nothing)
      if (html !== this.lastHtml) { this.lastHtml = html; box.innerHTML = html; }
    },
  };

  /** The smallest set of `candidates` ({seconds}) that wins back `needSeconds` (the later chapters first when it is level), in candidate order; all of them when even that is not enough. */
  function chaptersToCut(candidates, needSeconds) {
    const best = new Map([[0, []]]);   // seconds won back -> the chapters that make it
    candidates.slice().reverse().forEach(chapter => Array.from(best.keys()).forEach(sum => { if (!best.has(sum + chapter.seconds)) best.set(sum + chapter.seconds, best.get(sum).concat([chapter])); }));
    const enough = Array.from(best.keys()).filter(sum => sum >= needSeconds).sort((a, b) => a - b)[0];
    return (enough !== undefined ? best.get(enough) : candidates).slice().sort((a, b) => candidates.indexOf(a) - candidates.indexOf(b));
  }

  /* ---- Live time recovery ----
     While presenting with a time plan, when the talk runs late the presenter view suggests (privately: the audience sees nothing)
     which optional chapters still ahead to leave out. Optional = the chapters marked "can be left out" (data-optional-chapters on
     #deck, set in the editor's Fit to a time slot); a backup slide is never counted (it is not in the plan). The suggestion is the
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
      return stored.includes(chapter.key) || (stored.includes(chapter.title) && !scenes.some(scene => scene.getAttribute('data-name') === chapter.title));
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
      const reference = talkPosition(paceTracker.planSlide());   // (the slide the pace plan counts from: the furthest reached, as deviationMs does)
      return Array.from(runSkips).filter(scene => talkPosition(scenes.indexOf(scene)) > reference).reduce((sum, scene) => sum + (timePlan.seconds[scenes.indexOf(scene)] || 0), 0) * 1000;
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
      const landMs = Date.now() + Math.max(0, paceTracker.plannedTotalMs() + paceTracker.deviationMs() - presenterTimer.elapsedMs() - seconds * 1000);   // (round 276: when the talk ends if these are left out)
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

  /** What the rest of the file calls (through updatePresenterView() and the others in section 10). */
  const presenterView = {
    update: () => { renderPresenterView(); operatorDesk.check(); broadcastOverlay.check(); },   // (the production cues and the overlay look at every slide and click)
    openOperator: () => extraWindows.openSingle('operator'),
    openOverlay: () => broadcastOverlay.open(),
    closeMore: () => presenterMore.close() || closeOpenDrawer() || closeSetUpBox(),   // Esc closes the toolbar's More list or an open drawer (?, G, C, T) first
    moreKey: event => presenterMore.onKey(event),   // arrows inside the More list move between its items
    open: showPresenterView,
    listen: () => earTalk.toggle(),   // the key Alt+L and the More list's Listen to this slide (round 271)
    close: () => { liveCamera.stopAll(true); hidePresenterView(); },   // (the camera goes off with the presenter view, in the audience window too)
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
