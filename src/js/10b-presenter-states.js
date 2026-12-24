//@ Section 10b: the presenter view's status strip for the room (presenterStates: LIVE / HELD and the live states above the slide), the set-up box (presenterSetup: talk version, camera, record question) and its look (presenterLook: own dark colours or the slides').
//@ uses: soloMirror, storage, byId, CONFIG, deck, presenter, ui, announce, runSafely, audienceHold, audienceConnection, rehearsals, rehearsalAudio, rehearsalCoach, liveCamera, liveCaptions, isOffline, presenterTimer, paceTracker, plannedTimeLeftMs, countdownText, talkEnd, formatMinutesSeconds, updatePresenterView, isBlank, isWhite, isTouchScreen, qaPreview, extraWindows (from 03-helpers, 01-config, 02-state, 10-timer, 04-texts, 03c-interface, 03-helpers, 12b-hold-log, 12-checks, 10-rehearsals, 10-timer-rehearsal-audio, 10-rehearsal-coach, 07-fx-live-camera, 16-live-captions, 10-presenter-bridges, 09-controls-bar, 11b-private-preview, 10b-presenter-preview, 08-talk-end)
//@ where: presenter-only
  /** Round 291 G10: after a keyboard press on a button that took itself away (Stop, Put back, Not now), the keyboard goes on from a button that stays (never from the page). */
  function presenterRefocus(panel, button) {
    if (button.isConnected && button.getClientRects().length && document.activeElement === button) return;
    const next = Array.from(panel.querySelectorAll('.presenter-recover button, .presenter-states button, .presenter-nav-next')).find(other => other.getClientRects().length && !other.disabled);
    if (next) next.focus({ preventScroll: true });
  }
  /* ---- The status strip for the room (round 245) ----
     ONE slim strip above the presenter's slide, its room always kept (Hold, Start, Black and the first Next move nothing): the room
     tag (LIVE while an audience window answers, HELD while it shows the hold screen), then one chip for whatever runs now and matters
     mid-talk: the hold with its message (once), a black or white screen, a rehearsal (with REC and its time while the voice is recorded), a plain
     run being recorded (Set up › Yes, record: quiet, no Stop), the coach listening (with its pace hint), the camera, live captions, extra windows,
     no internet. Each chip has a dot and its words, and Stop when it can be stopped here; "Esc again" shows at the strip's end.
     A screen reader hears a state when it starts or ends, never the running time. Nothing is laid over the slide or the Next picture. */
  const presenterStates = {
    lastKey: null,

    /** Which states are on now: { name: true }. */
    current() {
      return {
        hold: audienceHold.on, blank: isBlank(), rehearse: rehearsals.rehearsing || !!rehearsalAudio.current, recording: !!rehearsals.run && !rehearsals.rehearsing && !rehearsalAudio.current, coach: !!rehearsalCoach.listening,
        camera: !!liveCamera.state().on, captions: !!liveCaptions.on, windows: this.windowsOpen(), offline: isOffline(),
        paused: presenterTimer.paused && !presenterTimer.waitingForFirstAdvance && presenterTimer.elapsedMs() > 0 && !talkEnd.element, over: this.overMs() > 0,   // (round 247 S6: the timer stopped mid-talk; the talk past its planned time)
      };
    },
    /** How long the talk runs past its planned time (0 while it is not, before the start and after the end). */
    overMs() {
      if (talkEnd.element || !presenterTimer.initialized || presenterTimer.waitingForFirstAdvance || !paceTracker.plannedTotalMs()) return 0;
      const left = plannedTimeLeftMs();
      return countdownText(left).over ? -left : 0;
    },
    /** The room tag: 'live' while an audience window answers (never on a mirrored phone or tablet), 'held' while an open audience window shows the hold screen, else '' (S3: no HELD without an audience window). */
    room() {
      if (qaPreview.isOpen()) return '';   // (the private Q&A preview covers the slide: it has its own dashed frame)
      const status = audienceConnection.status();
      if (audienceHold.on) return (status !== 'closed' || this.seenElsewhere()) && !soloMirror() ? 'held' : '';
      return status === 'connected' && !soloMirror() ? 'live' : '';
    },
    /** True while an extra window the audience sees is open (a second or side-by-side window). */
    seenElsewhere() { return typeof extraWindows !== 'undefined' && extraWindows.alive().some(item => extraWindows.isAudienceOutput(item) || item.view === 'obs'); },
    /** The words of the hold chip: the hold screen's message once (round 245: no second copy over the slide), or that no audience window shows it. */
    holdWords() {
      if (soloMirror()) return ui('states.holdSolo');
      if (audienceConnection.status() === 'closed' && !this.seenElsewhere()) return ui('states.holdNoWindow');
      return audienceHold.message ? ui('presenter.heldSays', { message: audienceHold.message }) : ui('presenter.heldNoMessage');
    },
    /** Round 247 S4: the hold chip's short words, shown when its whole words would be cut ("Held", "Held: “Back at 3”"). */
    holdShortWords() {
      if (soloMirror()) return ui('states.short.held');
      if (audienceConnection.status() === 'closed' && !this.seenElsewhere()) return ui('states.short.heldNoWindow');
      return audienceHold.message ? ui('states.short.heldSays', { message: audienceHold.message }) : ui('states.short.held');
    },
    /** The words of the black or white chip (a mirrored screen says "Screen", not "Audience screen"). */
    blankWords() {
      const solo = soloMirror();
      if (isWhite()) return ui(solo ? 'presenter.whiteScreenSolo' : 'presenter.whiteScreen');
      return ui(solo ? (isTouchScreen() ? 'presenter.blankScreenSoloTouch' : 'presenter.blankScreenSolo') : (isTouchScreen() ? 'presenter.blankScreenTouch' : 'presenter.blankScreen'));
    },
    /** True while an extra window has controls (the message to the speaker, the teleprompter, the overlay): the chip "Extra windows" opens them in a panel. */
    windowsOpen() { return !!presenter.panel && !!presenter.panel.querySelector('.presenter-window-pop > .presenter-stage-row:not([hidden])'); },
    /** Opens or closes the panel of the extra windows' controls (`open` true, false, or undefined to toggle); the keys and the focus go with it. */
    togglePop(panel, open) {
      const pop = panel.querySelector('.presenter-window-pop'), button = panel.querySelector('.presenter-windows-toggle');
      if (!pop) return;
      const show = open === undefined ? pop.hidden : open;
      if (pop.hidden === !show) return;
      pop.hidden = !show;
      button.setAttribute('aria-expanded', String(show));
      if (this.popOff) { this.popOff(); this.popOff = null; }
      if (show) {
        const chip = button.closest('.presenter-state') || button, box = chip.getBoundingClientRect();   // (the panel opens just under its chip, and closes when the keyboard or a press goes elsewhere)
        pop.style.top = Math.round(box.bottom + 6) + 'px'; pop.style.bottom = 'auto'; pop.style.maxHeight = Math.max(120, Math.floor(innerHeight - box.bottom - 14)) + 'px';
        if (matchMedia(PHONE_PRESENTER_QUERY).matches) { pop.style.left = ''; pop.style.right = ''; }   // (a phone: the panel keeps the screen's width)
        else { pop.style.left = Math.round(Math.max(8, Math.min(box.left, innerWidth - pop.offsetWidth - 8))) + 'px'; pop.style.right = 'auto'; }   // (round 245: the chip is in the strip above the slide: the panel opens right under it)
        const away = target => { if (pop.contains(target) || button.contains(target)) return; this.togglePop(panel, false); };
        const press = event => away(event.target), leave = event => { if (event.relatedTarget) away(event.relatedTarget); };
        document.addEventListener('pointerdown', press, true);
        pop.addEventListener('focusout', leave);
        this.popOff = () => { document.removeEventListener('pointerdown', press, true); pop.removeEventListener('focusout', leave); };
      }
      if (show) { const first = pop.querySelector('.presenter-stage-row:not([hidden]) :is(input, button, select)'); if (first) first.focus(); }
      else if (pop.contains(document.activeElement)) button.focus();
    },
    /** What Stop does for each state. */
    stops: {
      hold: () => audienceHold.toggle(),
      rehearse: () => { if (rehearsals.rehearsing) rehearsals.toggle(); },
      camera: () => liveCamera.toggle(),
      paused: () => { if (presenterTimer.paused) presenterTimer.togglePause(); },   // (round 247 S6: Resume)
    },   // (live captions: Stop is in the presenter view's captions row)
    /** Wires the Stop buttons (once per presenter view) and draws the strip from scratch. */
    setUp(panel) {
      this.lastKey = null;
      presenter.cleanups.push(() => { ['popOff', 'tipOff'].forEach(name => { if (this[name]) this[name](); this[name] = null; }); this.tipFor = null; });   // (closed with a panel or a tip open: its press listener goes too)
      if (this.resizer) this.resizer.disconnect();   // (round 246: a reopened presenter view is a new panel: watch its strip, not the removed one)
      if (window.ResizeObserver) {
        this.resizer = new ResizeObserver(() => runSafely('states', () => { if (presenter.panel) this.fold(presenter.panel); }));
        panel.querySelectorAll('.presenter-room, .presenter-room > .presenter-states').forEach(part => this.resizer.observe(part));   // (the states' own width too: the audience picture at the strip's end takes room)
        presenter.cleanups.push(() => { if (this.resizer) this.resizer.disconnect(); this.resizer = null; });   // (round 252: a kept observer held the closed panel alive through its callback, about 300 elements)
      }
      panel.querySelector('.presenter-window-pop').addEventListener('keydown', event => {
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); this.togglePop(panel, false); }   // (Esc closes the panel, not the presenter view)
      });
      const states = panel.querySelector('.presenter-states');
      states.addEventListener('focusin', event => { const chip = event.target.closest('.presenter-state[tabindex]'); if (chip && event.target === chip && chip.matches(':focus-visible')) this.showTip(panel, chip); });   // (the keyboard: a press shows them below)
      states.addEventListener('focusout', () => this.showTip(panel, null));
      states.addEventListener('keydown', event => { if (event.key === 'Escape' && this.tipFor) { event.preventDefault(); event.stopPropagation(); this.showTip(panel, null); } });   // (Esc closes the words, not the presenter view: WCAG 1.4.13)
      states.addEventListener('click', event => {
        if (event.target.closest('.presenter-windows-toggle')) { this.togglePop(panel); return; }
        const tipped = !event.target.closest('button') && event.target.closest('.presenter-state[tabindex]');
        if (tipped) { this.showTip(panel, this.tipFor === tipped ? null : tipped); return; }   // (a tap on a folded chip shows its words; a second tap hides them)
        if (event.target.closest('.presenter-hold-edit')) { audienceHold.reveal(); return; }   // (the hold message: its field opens under the time card)
        const button = event.target.closest('button[data-stop]');
        if (!button) return;
        if (event.detail) button.blur();   // (a mouse press: the keys go back to the slides; Enter or Space keeps focus)
        runSafely('stop ' + button.dataset.stop, () => this.stops[button.dataset.stop]());
        updatePresenterView();
        if (!event.detail) presenterRefocus(panel, button);   // (G10: Stop takes its chip away: the keyboard goes on from a button that stays)
      });
    },
    tipFor: null,   // (the chip whose words show in the tip under the strip)
    said: {},   // (when a chip's words were last said to a screen reader, by chip name)
    /** True when the `name` chip was announced within the last 1.5 s; else marks it announced now. */
    saidNow(name) { const now = Date.now(), fresh = now - (this.said[name] || 0) < 1500; if (!fresh) this.said[name] = now; return fresh; },
    /** Round 307: the `name` chip says `text` in its own words for CONFIG.presenterNoteMs (said to a screen reader too), in the strip above the slide: never over the slide or the notes; false when that chip is not on screen. */
    noteOnChip(panel, name, text) {
      this.render(panel);   // (the panel draws at most every 100 ms: a state that came on just now has no chip yet)
      const chip = panel.querySelector('.presenter-room .presenter-state[data-state="' + name + '"]'), word = chip && chip.querySelector('.presenter-state-word');
      if (!word || chip.hidden || !chip.getClientRects().length) return false;
      const notes = this.notes || (this.notes = new Map()), earlier = notes.get(name);
      if (earlier) clearTimeout(earlier.timer);
      const note = { before: earlier && word.textContent === earlier.text ? earlier.before : word.textContent, text };
      notes.set(name, note);
      word.textContent = text;
      this.fold(panel);
      if (!this.saidNow(name)) announce(text, true);   // (the chip coming on said its own words just now: one announcement, not two)
      note.timer = setTimeout(() => { notes.delete(name); if (word.textContent === text) word.textContent = word.dataset.ui ? ui(word.dataset.ui) : note.before; this.fold(panel); }, CONFIG.presenterNoteMs);
      return true;
    },
    /** Round 247 S5: shows the whole words of a folded or shortened chip in a small tip under it (on focus or a tap; Esc, a tap elsewhere or leaving it hides it), or hides the tip (`chip` null). Laid over the view: nothing moves. */
    showTip(panel, chip) {
      let tip = panel.querySelector('.presenter-state-tip');
      if (this.tipFor && this.tipFor !== chip) this.tipFor.removeAttribute('aria-describedby');   // (only the chip whose words show points to the tip)
      if (!chip || !chip.title) {
        this.tipFor = null;
        if (tip && !tip.hidden) tip.hidden = true;
        if (this.tipOff) { this.tipOff(); this.tipOff = null; }
        return;
      }
      if (!tip) { tip = document.createElement('div'); tip.className = 'presenter-state-tip'; tip.id = 'presenterStateTip'; tip.setAttribute('role', 'tooltip'); tip.hidden = true; panel.appendChild(tip); }
      this.tipFor = chip;
      chip.setAttribute('aria-describedby', 'presenterStateTip');
      tip.textContent = chip.title;
      tip.hidden = false;
      const box = chip.getBoundingClientRect();
      tip.style.top = Math.round(box.bottom + 6) + 'px';
      tip.style.left = Math.round(Math.max(8, Math.min(box.left, innerWidth - tip.offsetWidth - 8))) + 'px';
      if (!this.tipOff) {
        const away = event => { if (!this.tipFor || this.tipFor.contains(event.target)) return; this.showTip(panel, null); };
        document.addEventListener('pointerdown', away, true);
        this.tipOff = () => document.removeEventListener('pointerdown', away, true);
      }
    },
    /** Every layout with a kept Set up row keeps one room: the Set up box, the warnings (round 307), then the production cue light (it sits in that row; its own idle line would be an empty band, round 241 also on a wide window); without one the light stays in the rows. */
    placeLight(panel) {
      const light = panel.querySelector('.presenter-cue-light'), slot = panel.querySelector('.presenter-setup-slot'), rows = panel.querySelector('.presenter-rows');
      if (!light || !slot || !rows) return;
      const key = innerWidth + 'x' + innerHeight + ' ' + slot.className;   // (the layout is asked again only when the window or the box changed, never on every render)
      if (panel.lightKey === key) return;
      panel.lightKey = key;
      const inSlot = panel.slotKept = getComputedStyle(slot).display !== 'contents';
      if (inSlot && light.parentElement !== slot) slot.appendChild(light);
      else if (!inSlot && light.parentElement !== rows) rows.appendChild(light);
      const checks = panel.querySelector('.presenter-checks'), upNext = panel.querySelector('.presenter-upnext');   // (round 307: the warnings share the kept row too, so they never take Coming up's room; on a phone they keep their own row above Coming up, where a button is never cut)
      const sharing = inSlot && !matchMedia(PHONE_PRESENTER_QUERY).matches;
      if (checks && sharing && checks.parentElement !== slot) slot.insertBefore(checks, light.parentElement === slot ? light : null);
      else if (checks && !sharing && upNext && checks.nextElementSibling !== upNext) upNext.before(checks);
      this.lightRoom(panel);
    },
    /** Round 307: the production cue light keeps to the room right of the warnings that share its row (--checks-room on the row, in px from its left edge), so a rose warning and its Reconnect button are never under it. */
    lightRoom(panel) {
      const slot = panel.querySelector('.presenter-setup-slot'), checks = panel.querySelector('.presenter-checks'), last = checks && checks.lastElementChild;
      if (!slot) return;
      const light = slot.querySelector('.presenter-cue-light');
      slot.classList.toggle('is-cued', !!light && !light.hidden && !light.classList.contains('is-idle'));   // (a cue needs an answer: the light and the warnings divide the row)
      const room = last && checks.parentElement === slot && checks.getClientRects().length ? Math.ceil(last.getBoundingClientRect().right - slot.getBoundingClientRect().left + 8) + 'px' : '';
      if (slot.style.getPropertyValue('--checks-room') !== room) { if (room) slot.style.setProperty('--checks-room', room); else slot.style.removeProperty('--checks-room'); }
    },
    /** Shows the room tag and the states that are on (only touches the page when one starts or ends, or its words change). */
    render(panel) {
      const on = this.current(), room = this.room(), names = Object.keys(on).filter(name => on[name]);
      const words = { hold: on.hold ? this.holdWords() : '', blank: on.blank ? this.blankWords() : '' };
      this.renderOver(panel, on.over);   // (the time past the plan changes every second: written in place, never a new draw of the strip)
      const key = room + '|' + names.join(' ') + '|' + words.hold + '|' + words.blank;
      this.placeLight(panel);
      if (key === this.lastKey) return;
      const first = this.lastKey === null, was = first ? [] : this.lastKey.split('|')[1].split(' ');
      this.lastKey = key;
      if (!on.windows) this.togglePop(panel, false);
      const tag = panel.querySelector('.presenter-room-tag');
      tag.hidden = !room;
      tag.dataset.room = room;
      const blank = room === 'live' && on.blank ? (isWhite() ? 'white' : 'black') : '';   // (round 307: LIVE says what the room sees: a black or white screen is no live slide)
      const said = blank === 'white' ? ['presenter.roomWhite', 'presenter.roomWhiteTip'] : blank ? ['presenter.roomBlack', 'presenter.roomBlackTip'] : room === 'held' ? ['presenter.roomHeld', 'presenter.roomHeldTip'] : ['presenter.roomLive', 'presenter.roomLiveTip'];
      tag.textContent = room ? ui(said[0]) : '';
      tag.title = room ? ui(said[1]) : '';
      if (blank) tag.dataset.blank = blank; else delete tag.dataset.blank;
      const frame = panel.querySelector('.presenter-live-frame');
      if (frame) { if (blank) frame.dataset.blank = blank; else delete frame.dataset.blank; }
      const strip = panel.querySelector('.presenter-states');
      strip.hidden = !names.length;
      strip.querySelectorAll('.presenter-state').forEach(item => {
        const name = item.dataset.state, word = item.querySelector('.presenter-state-word');
        item.hidden = !on[name];
        if (name in words && on[name] && word.textContent !== words[name]) { word.textContent = words[name]; word.title = words[name]; }   // (the hold message and the black screen's words: the whole of them on hover when cut)
        if (name === 'blank' && on.blank) item.querySelector('.presenter-state-short').textContent = ui(isWhite() ? 'states.short.white' : 'states.short.black');   // (round 246: its short words, "Black" or "White")
        const stop = item.querySelector('.presenter-state-stop[data-stop]');
        if (stop) {
          stop.textContent = ui(name === 'hold' ? 'hold.buttonOn' : name === 'paused' ? 'presenter.resume' : 'states.stop');
          stop.setAttribute('aria-label', name === 'hold' ? stop.textContent : name === 'paused' ? ui('states.resumeTip') : ui('states.stopTip', { what: ui('states.' + name) }));
        }
        if (on[name] && !first && !was.includes(name) && name !== 'blank' && !this.saidNow(name)) announce(name === 'hold' ? words.hold : name === 'over' ? ui('states.overSaid') : ui('states.' + name), true);   // (black and white are said by setBlank already)
      });
      if (this.tipFor && (this.tipFor.hidden || !this.tipFor.isConnected)) this.showTip(panel, null);
      this.fold(panel);
    },
    /** The "Over by 0:14" chip's time (round 247 S6), in figures of one width in a box of its own width: a new second never moves the strip. */
    renderOver(panel, on) {
      const time = panel.querySelector('.presenter-state[data-state="over"] .presenter-over-time');
      if (!time) return;
      const text = on ? formatMinutesSeconds(Math.floor(this.overMs() / 1000)) : '';
      if (time.textContent === text) return;
      time.textContent = text;
      const chip = time.parentElement;
      if (chip.title) { chip.title = chip.querySelector('.presenter-state-word').textContent + ' ' + text; if (this.tipFor === chip) this.showTip(panel, chip); }   // (folded: its tip says the time too)
    },
    FOLD_ORDER: ['offline', 'captions', 'recording', 'coach', 'windows', 'camera', 'paused', 'over', 'rehearse', 'blank'],   // (the least needed first: it takes its short words, then its dot, before the others; the hold never folds)
    /** Round 246: a short strip gives each chip its short words ("Black", "Offline", "REC 2:14"), then its dot (the whole words in the tip, still read out), the least needed first, until the hold keeps about 10em of its words and no chip is cut; a chip never ends lower than a less needed one. */
    fold(panel) {
      const strip = panel.querySelector('.presenter-room > .presenter-states');
      if (!strip) return;
      const all = this.FOLD_ORDER.map(name => strip.querySelector('.presenter-state[data-state="' + name + '"]')).filter(Boolean), hold = strip.querySelector('.presenter-state[data-state="hold"]');
      all.concat(hold || []).forEach(chip => { chip.classList.remove('is-short', 'is-folded'); ['title', 'tabindex', 'role', 'aria-describedby'].forEach(name => chip.removeAttribute(name)); });
      const holdWord = hold && hold.querySelector('.presenter-state-word');
      if (holdWord && holdWord.title && holdWord.textContent !== holdWord.title) holdWord.textContent = holdWord.title;   // (the whole words first: render keeps them in the word's tip)
      if (strip.hidden) return;
      const chips = all.filter(chip => !chip.hidden), part = (chip, name) => chip.querySelector('.presenter-state-' + name), cut = element => !!element && element.scrollWidth > element.clientWidth + 1;
      const rec = strip.querySelector('.presenter-state[data-state="rehearse"] .presenter-rec'), recShort = strip.querySelector('.presenter-state[data-state="rehearse"] .presenter-state-short');
      if (recShort) { const words = rec && !rec.hidden ? '' : ui('states.short.rehearse'); if (recShort.textContent !== words) recShort.textContent = words; }   // (while the voice is recorded the short form is its "REC 2:14")
      const tooTight = levels => {
        chips.forEach((chip, at) => { chip.classList.toggle('is-short', levels[at] === 1); chip.classList.toggle('is-folded', levels[at] === 2); });
        return chips.some((chip, at) => (levels[at] === 0 && cut(part(chip, 'word'))) || (levels[at] === 1 && cut(part(chip, 'short')))) ||
          (!!hold && !hold.hidden && cut(part(hold, 'word')) && part(hold, 'word').clientWidth < 10 * parseFloat(getComputedStyle(part(hold, 'word')).fontSize));
      };
      const levels = foldLevels(chips.length, tooTight);
      tooTight(levels);
      chips.forEach((chip, at) => { if (levels[at]) chip.title = part(chip, 'word').textContent + (chip.dataset.state === 'over' ? ' ' + chip.querySelector('.presenter-over-time').textContent : ''); });
      if (hold && !hold.hidden && cut(holdWord)) { holdWord.textContent = this.holdShortWords(); hold.title = holdWord.title; }   // (round 247 S4: once the others are folded, the hold takes its short words before its own are cut)
      chips.concat(hold || []).forEach(chip => { if (chip.title) { chip.tabIndex = 0; chip.setAttribute('role', 'group'); } });   // (S5: a folded chip takes the keyboard, and its words show on focus or a tap; a group named by its whole words (its title), as it holds buttons of its own)
      if (this.tipFor && this.tipFor.title) this.showTip(panel, this.tipFor); else if (this.tipFor) this.showTip(panel, null);
    },
  };

  /** Round 246: the fold level of each of `count` chips, the least needed first (0 its words, 1 its short words, 2 its dot): `tooTight(levels)` puts the levels on and says whether the strip is still too short.
      The least needed lose room first, all to short words before any to a dot; then the most needed open again where they fit, never above a more needed one. */
  function foldLevels(count, tooTight) {
    const levels = new Array(count).fill(0);
    if (!count || !tooTight(levels)) return levels;
    lower: for (const level of [1, 2]) for (let at = 0; at < count; at++) { levels[at] = level; if (!tooTight(levels)) break lower; }
    for (let at = count - 1; at >= 0; at--) {
      const floor = Math.max(0, ...levels.slice(at + 1));   // (a less needed chip never shows more than a more needed one)
      while (levels[at] > floor) { levels[at]--; if (tooTight(levels)) { levels[at]++; break; } }
    }
    return levels;
  }

  /* ---- The set-up box: the talk version, the camera and the record question ----
     They matter before the talk, not in it: the box shows until the first Next (while the timer waits for it); where the layout keeps its row
     (round 245: the LIVE line moved to the status strip) its closed "Set up ›" line stays, so the row is never an empty band. Elsewhere it hides,
     and More › Set up shows it again (Done or the same item hides it). */
  const PHONE_PRESENTER_QUERY = '(max-width: 699px), (orientation: portrait) and (pointer: coarse) and (max-width: 1100px), (max-height: 520px) and (orientation: landscape) and (pointer: coarse)';   // (a phone: the one-column presenter view of css/presenter-phone-qa.css, or lying down)
  const presenterSetup = {
    open: false,

    /** More › Set up, or Done: shows or hides the box. */
    toggle() {
      this.open = !this.open;
      if (presenter.panel) this.render(presenter.panel);
    },
    /** Shows the box while the talk has not started or while it is asked for. */
    render(panel) {
      if (panel.slotKept === undefined) presenterStates.placeLight(panel);
      const box = panel.querySelector('.presenter-setup'), shown = this.open || ((presenterTimer.waitingForFirstAdvance || panel.slotKept) && !(liveCaptions.on && matchMedia(PHONE_PRESENTER_QUERY).matches));   // (a phone with live captions running: the box makes room for the captions row; More › Set up opens it)
      if (box.hidden !== !shown) box.hidden = !shown;
      box.classList.toggle('is-open', this.open);   // (a phone: open is a sheet, else one line)
      const slot = box.parentElement;
      slot.classList.toggle('is-open', this.open);
      if (this.open && !matchMedia(PHONE_PRESENTER_QUERY).matches) {   // (a wide window: the open box floats over the column down to the tools; when the rows do not fit it rises over the time card as far as needed, and scrolls only when the window is really low)
        const controls = panel.querySelector('.presenter-controls'), floor = controls ? controls.getBoundingClientRect().top - 6 : innerHeight - 84, top = slot.getBoundingClientRect().top;
        box.style.top = ''; box.style.maxHeight = '';
        const lift = Math.max(0, Math.min(box.scrollHeight + 2 - (floor - top), top - 56));
        box.style.top = -lift + 'px';
        box.style.maxHeight = Math.max(160, Math.floor(floor - top + lift)) + 'px';
      } else { box.style.maxHeight = ''; box.style.top = ''; }
      panel.querySelector('.presenter-setup-done').hidden = !this.open;
      panel.querySelector('.presenter-setup-open').setAttribute('aria-expanded', String(this.open));
      const toggle = panel.querySelector('.presenter-setup-toggle');
      toggle.setAttribute('aria-expanded', String(this.open));
      toggle.hidden = shown && !this.open;   // (More offers Set up only while the box is not on screen already)
      const asking = rehearsals.recordAlways() === null;   // (the record question waits in the box: a dot on the closed line says so)
      panel.querySelector('.rehearse-ask').hidden = !asking;
      panel.querySelector('.presenter-setup-dot').hidden = !asking || this.open;
    },
  };

  /** Esc closes the Set up box when More asked for it: true when it was open. */
  function closeSetUpBox() {
    if (!presenterSetup.open) return false;
    presenterSetup.toggle();
    return true;
  }

  /* ---- The presenter view's look: its own calm dark colours (the default, also with a light theme), or the slides' theme ----
     Settings › Look › "Presenter view in the colours of the slides" (kept in this browser) sets data-presenter-look="match" on #deck. */
  const presenterLook = {
    /** True when the presenter view takes the colours of the slides. */
    matches() { return storage.read(CONFIG.storageKeys.presenterLook) === true; },
    /** Puts the look on the deck and the switch in Settings in step with what is kept. */
    apply() {
      if (this.matches()) deck.dataset.presenterLook = 'match'; else delete deck.dataset.presenterLook;
      const box = byId('presenterMatchLook');
      if (box) box.checked = this.matches();
    },
    /** Wires the switch in Settings (once, at start-up). */
    setUp() {
      const box = byId('presenterMatchLook');
      if (box) box.addEventListener('change', () => { storage.write(CONFIG.storageKeys.presenterLook, box.checked); this.apply(); });
      this.apply();
    },
  };
  presenterLook.setUp();
