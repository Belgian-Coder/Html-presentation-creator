//@ Section 10b: phone presenter extras, the More list, the speaker panel; time recovery and presenterView are in 10b-presenter-recovery.
//@ uses: isWhite, uiIcon, storage, CONFIG, presenter, ui, fitStageToWindow, audienceConnection, extraWindows, audienceHold, focusReturn, state, ink, uiHtml (from 01-config, 10-timer, 04-texts, 12-checks, 12c-extra-windows, 12b-hold-log, 09-controls-modal, 04b-languages, 03b-icons, 09-controls-ink)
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

