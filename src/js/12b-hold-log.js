//@ Section 12b: hold screen and event log.
//@ uses: sync, presenter, peerWindow, showToast, ui, sendToPeer, sendSnapshot, logPresenterEvent, updatePresenterView, phoneNav, escapeHtml, formatClockTime, shownTitle, operatorDesk (from 05-sync, 10-timer, 03c-interface, 04-texts, 10-presenter-bridges, 10b-presenter-more, 03-helpers, 12c-operator-desk)
//@ where: presenter-only
  /* ===========================================================================
     12b. HOLD SCREEN AND EVENT LOG
     H (or Shift+H), or the Hold audience button, puts the audience window on a hold screen: the title of the talk and a short
     message the presenter types, in the theme colours, no slide content. The presenter keeps going privately; the audience
     window takes no slide, click or video meanwhile (it also pauses what plays). The same key again ends the hold and the
     audience window jumps to the slide the talk is at now (the presenter sends its snapshot). B, the black screen, is another
     thing and works as before. Nothing of this is saved.
     The event log lists what happened while the presenter view was open: slides reached, the hold, the black screen, timer
     pauses and the captions, each with the clock time and the time elapsed. It is kept in this browser tab (session storage)
     so a reload keeps it, never in the file, and the Log panel exports it as a .txt or .csv file.
     =========================================================================== */
  const audienceHold = {
    MAX_MESSAGE: 80,
    on: false,         // presenter window: the audience is held; audience window: the hold screen is up
    message: '',       // the words under the title
    box: null,         // audience window: the hold screen
    quietTimer: 0,     // audience window: stops a video or sound that starts under the hold screen

    /** The state sent to the other window. */
    payload() { return { on: this.on, message: this.message }; },
    /** A message as it is shown: one line, short. */
    clean(value) { return String(value || '').replace(/\s+/g, ' ').trim().slice(0, this.MAX_MESSAGE); },

    /** Presenter window: puts the audience on hold, or shows it the slide again. */
    toggle() {
      if (sync.isAudience) return;
      if (!presenter.panel && !peerWindow()) { showToast(ui('hold.needsPresenter')); return; }
      this.set(!this.on);
    },
    /** Presenter window: the hold screen on or off; going off brings the audience window to the slide the talk is at. */
    set(on) {
      this.on = !!on;
      this.released = !this.on;
      if (!this.on) operatorDesk.spot = '';   // (the release looks at this place again: OBS gets the scene of the slide shown)
      if (this.on) sendToPeer('hold', this.payload());
      else sendSnapshot();   // (the release is the snapshot alone: its hold is off, so the screen goes after the slide is in place, never before)
      logPresenterEvent('hold', this.on);
      this.render();
      if (this.on && !peerWindow() && !presenter.panel) showToast(ui('hold.noAudience'));   // (the hold chip in the presenter view says it already)
      updatePresenterView();
    },
    /** Presenter window, after a reload: the audience was held and still is (nothing is sent: the audience window's next presence brings the snapshot). */
    restore(hold) {
      this.on = !!(hold && hold.on);
      this.message = this.clean(hold && hold.message);
    },
    /** Presenter window that finds its held audience window again: still held, however long it was away. */
    takeOverHold(greeting) {
      if (this.on || this.released || !greeting || greeting.held !== true) return;   // (released here: a late greeting never holds again)
      this.restore({ on: true, message: greeting.holdMessage });
      this.render();
      const input = presenter.panel && presenter.panel.querySelector('.presenter-hold-message');
      if (input) input.value = this.message;
      if (!presenter.panel) showToast(ui('hold.note'));
    },
    /** Presenter window: the message field (it can be typed before Hold, through More; a hold screen that is up gets the words on Enter or when the field is left, never letter by letter) and the button. */
    setUp(panel) {
      const input = panel.querySelector('.presenter-hold-message');
      const row = input.closest('.presenter-hold-row'), controls = panel.querySelector('.presenter-controls');
      if (controls && row.parentElement !== controls) controls.appendChild(row);   // (the field opens as a popover above the Hold button: nothing below it moves)
      input.value = this.message;
      input.addEventListener('input', () => { this.message = this.clean(input.value); });
      input.addEventListener('change', () => { if (this.on) sendToPeer('hold', this.payload()); });
      input.addEventListener('blur', () => this.render());   // (typed before Hold: the field goes again)
      this.render();
    },
    /** Presenter window: shows the message field and puts the keyboard in it (More › Hold message…). */
    reveal() {
      const input = presenter.panel.querySelector('.presenter-hold-message'), row = input.closest('.presenter-hold-row');
      this.opener = document.activeElement instanceof HTMLElement && document.activeElement !== input ? document.activeElement : null;   // (Esc gives the keyboard back to the button that opened the field)
      row.hidden = false;   // (shown first: its width is needed to keep it inside the view)
      this.placeRow(presenter.panel, row, this.opener && this.opener.closest('.presenter-room .presenter-state[data-state="hold"]'));
      this.renderHint(presenter.panel);
      input.focus();
    },
    /** Round 307: the field opens where it was asked for: under the hold chip (over the top of the live slide, never over Coming up or Release), else above the Hold button. */
    placeRow(panel, row, chip) {
      const host = chip && chip.closest('.presenter-view'), controls = panel.querySelector('.presenter-controls');
      if (host) {
        if (row.parentElement !== host) host.appendChild(row);
        const box = host.getBoundingClientRect(), at = chip.getBoundingClientRect();
        row.style.left = Math.max(12, Math.min(Math.round(at.left - box.left), Math.round(box.width - row.offsetWidth - 12))) + 'px'; row.style.top = Math.round(at.bottom - box.top + 6) + 'px';   // (never past the view's right edge)
        this.under = { panel, row, chip };
        if (!this.resizeBound) { this.resizeBound = true; window.addEventListener('resize', () => { const open = this.under; if (open && open.row.isConnected && !open.row.hidden && open.chip.isConnected && open.row.classList.contains('is-under-chip')) this.placeRow(open.panel, open.row, open.chip); }); }   // (a window resized while the field is open: it moves with the chip)
      } else if (controls && row.parentElement !== controls) { controls.appendChild(row); row.style.left = row.style.top = ''; }
      row.classList.toggle('is-under-chip', !!host);
    },
    /** Presenter window: the line under the message field says what comes next (press Hold, or Enter on a screen that is up). */
    renderHint(panel) {
      const hint = panel.querySelector('.presenter-hold-hint');
      if (hint) hint.textContent = ui(this.on ? 'hold.hintOn' : 'hold.hintBefore');
    },
    /** Presenter window: the button and the note show whether the audience is held. */
    render() {
      const panel = presenter.panel;
      if (!panel) return;
      const button = panel.querySelector('.presenter-hold');
      button.classList.toggle('is-on', this.on);
      button.setAttribute('aria-pressed', String(this.on));
      const label = button.querySelector('.presenter-tool-label');   // (the word under the icon)
      label.dataset.ui = this.on ? 'hold.buttonOn' : 'hold.button';
      label.textContent = ui(label.dataset.ui);
      label.dataset.other = ui(this.on ? 'hold.button' : 'hold.buttonOn');   // (the other word, laid out unseen under this one by the CSS, so the button is as wide for both and Hold moves nothing)
      const input = panel.querySelector('.presenter-hold-message');
      input.closest('.presenter-hold-row').hidden = document.activeElement !== input;   // (only while a message is typed: Hold itself moves nothing, its chip in the status strip shows the message and opens the field)
      phoneNav.renderHold(panel);
    },
    /** Presenter window: the audience window says whether it is held; a message that got lost is sent again. */
    onAnswer(payload) {
      if (typeof payload.held !== 'boolean' || payload.held === this.on) return;
      if (this.on) sendToPeer('hold', this.payload());
      else sendSnapshot();
    },
    /** Keys while the message field or the log's file type has the keyboard: Esc and Enter leave the field, a remote's PageDown and PageUp still move the talk. */
    fieldKey(event) {
      const active = document.activeElement;
      if (!active || !active.matches('.presenter-hold-message, .presenter-log-format, .presenter-stage-message, .presenter-demo-title')) return false;
      if (event.key === 'PageDown' || event.key === 'PageUp') { active.blur(); return false; }
      if (event.key === 'Escape' || (event.key === 'Enter' && active.matches('.presenter-hold-message, .presenter-stage-message, .presenter-demo-title'))) {
        event.preventDefault();
        active.blur();
        if (active.matches('.presenter-hold-message')) { const goBack = () => { const opener = audienceHold.opener; const back = opener && opener.isConnected && opener.getClientRects().length ? opener : presenter.panel && presenter.panel.querySelector('.presenter-more'); if (back) back.focus(); }; goBack(); requestAnimationFrame(() => { if (!document.activeElement || document.activeElement === document.body) goBack(); }); }   // (the keyboard goes back to More, where the field was opened: Esc never drops it onto the page)
      }
      return true;
    },

    /** Audience window: the hold screen up or gone (from the presenter's message or snapshot). */
    apply(payload, afterSlide) {
      this.on = !!(payload && payload.on);
      this.message = this.clean(payload && payload.message);
      if (afterSlide && !this.on && this.box) {   // (released by a snapshot: the screen stays until the slide has been drawn, no flash of the old slide)
        clearInterval(this.quietTimer);
        this.quietTimer = 0;
        const box = this.box;
        this.box = null;
        requestAnimationFrame(() => requestAnimationFrame(() => box.remove()));
        return;
      }
      if (this.on) {
        this.draw();
        if (!this.quietTimer) this.quietTimer = setInterval(() => { this.silence(); this.tick(); }, 400);
        this.silence();
      } else {
        clearInterval(this.quietTimer);
        this.quietTimer = 0;
        if (this.box) { this.box.remove(); this.box = null; }
      }
    },
    /** The hold screen's markup: the title of the talk in the deck's display type over a slow glow, the message in the accent colour, the clock. The audience window shows it, the presenter's "Audience sees" picture shows it small (it sizes itself by its box). */
    screenHtml(message) {
      return '<div class="hold-title">' + escapeHtml(shownTitle()) + '</div>' + (message ? '<div class="hold-message">' + escapeHtml(message) + '</div>' : '') +
        '<div class="hold-clock" aria-hidden="true">' + escapeHtml(formatClockTime(new Date())) + '</div>';
    },
    /** Audience window: the hold screen with the title of the talk, the message and the clock. */
    draw() {
      if (!this.box) {
        this.box = document.createElement('div');
        this.box.className = 'hold-screen';
        this.box.setAttribute('role', 'status');
        deck.appendChild(this.box);
      }
      this.box.innerHTML = this.screenHtml(this.message);
    },
    /** Audience window: the clock on the hold screen keeps the time. */
    tick() {
      const clock = this.box && this.box.querySelector('.hold-clock'), now = formatClockTime(new Date());
      if (clock && clock.textContent !== now) clock.textContent = now;
    },
    /** Audience window: every video and sound stops (the hold ends with the presenter's snapshot, which says what plays). */
    silence() {
      document.querySelectorAll('video, audio').forEach(media => { if (!media.paused) media.pause(); });
    },
  };

  const presenterLog = {
    MAX: 3000,         // the oldest lines go first
    entries: [],       // { at (ms), elapsed (ms of the timer), kind, text }
    loaded: false,
    shown: -1,         // how many lines the list on screen has

    /** The localStorage key of the presenter log. */
    key() { return DECK_ID + '-deck.presenterLog'; },
    /** Reads the lines kept in this tab (once). */
    load() {
      if (this.loaded) return;
      this.loaded = true;
      try {
        const saved = parseJsonOr(sessionStorage.getItem(this.key()), []);
        if (Array.isArray(saved)) this.entries = saved.filter(item => item && typeof item.at === 'number' && typeof item.kind === 'string' && typeof item.text === 'string').slice(-this.MAX);
      } catch (e) { /* no session storage: the log stays in memory */ }
    },
    /** Keeps the event log for this tab (sessionStorage). */
    save() {
      try { sessionStorage.setItem(this.key(), JSON.stringify(this.entries)); } catch (e) { /* no session storage */ }
    },
    /** The words of an event for its kind: slide (detail: its index), hold / blank / captions (on or off), timer ('pause', 'resume', 'reset'), view ('open', 'close'). */
    detailOf(kind, detail) {
      switch (kind) {
        case 'slide': return scenes[detail] ? slideLabel(detail) : '';
        case 'hold': return detail ? (audienceHold.message ? ui('log.heldWith', { message: audienceHold.message }) : ui('log.on')) : ui('log.off');
        case 'blank': case 'captions': return ui(detail ? 'log.on' : 'log.off');
        case 'timer': return ui(detail === 'pause' ? 'log.timerPause' : detail === 'reset' ? 'log.timerReset' : 'log.timerResume');
        case 'view': return detail === 'open' ? ui('log.viewOpen', { number: slideNumberText(state.currentIndex) }) : ui('log.viewClose');
        case 'skip': case 'techcheck': return detail;   // (the words are made where it happens)
        default: return '';
      }
    },
    /** Adds a line (only in the presenter window, while its view is open). */
    add(kind, detail) {
      if (sync.isAudience || !presenter.panel) return;
      this.load();
      const text = this.detailOf(kind, detail);
      if (!text) return;
      this.entries.push({ at: Date.now(), elapsed: Math.max(0, Math.round(presenterTimer.elapsedMs())), kind, text });
      if (this.entries.length > this.MAX) { this.entries.splice(0, this.entries.length - this.MAX); this.shown = -1; }   // (a full log keeps its length: the list is drawn again)
      this.save();
      this.render();
    },
    /** The panel's buttons. */
    setUp(panel) {
      this.shown = -1;
      const box = panel.querySelector('.presenter-log');
      box.querySelector('.presenter-log-export').addEventListener('click', event => { event.currentTarget.blur(); this.exportLog(box.querySelector('.presenter-log-format').value); });
      box.querySelector('.presenter-log-clear').addEventListener('click', event => { event.currentTarget.blur(); this.clear(); });
      box.querySelector('.presenter-log-format').addEventListener('change', event => event.currentTarget.blur());
    },
    /** The Log button: the panel opens or closes. */
    togglePanel() {
      const panel = presenter.panel, box = panel && panel.querySelector('.presenter-log');
      if (!box) return;
      box.hidden = !box.hidden;
      const button = panel.querySelector('.presenter-log-toggle');
      button.classList.toggle('is-on', !box.hidden);
      button.setAttribute('aria-expanded', String(!box.hidden));
      this.shown = -1;
      this.render();
    },
    /** The list in the panel (only when it is open and has changed). */
    render() {
      const panel = presenter.panel, box = panel && panel.querySelector('.presenter-log');
      if (!box || box.hidden) return;
      this.load();
      if (this.shown === this.entries.length) return;
      this.shown = this.entries.length;
      const list = box.querySelector('.presenter-log-list');
      if (!this.entries.length) {
        const empty = document.createElement('li');
        empty.className = 'presenter-log-empty';
        empty.textContent = ui('log.empty');
        list.replaceChildren(empty);
        return;
      }
      list.replaceChildren(...this.entries.map(entry => {
        const line = document.createElement('li'), time = document.createElement('time'), elapsed = document.createElement('span'), words = document.createElement('span');
        time.textContent = formatClockTime(new Date(entry.at), true);
        elapsed.className = 'presenter-log-elapsed';
        elapsed.textContent = formatDuration(entry.elapsed);
        words.textContent = labelValue(ui('log.kind.' + entry.kind), entry.text);
        line.append(time, elapsed, words);
        return line;
      }));
      list.scrollTop = list.scrollHeight;
    },
    /** The whole log forgotten (asked first). */
    clear() {
      this.load();
      if (!this.entries.length || !askToConfirm(ui('log.confirmClear'))) return;
      this.entries = [];
      this.save();
      this.shown = -1;
      this.render();
    },
    /** Downloads the log as a text file or as a table (.csv: one cell in quotes; a cell that starts like a formula gets a ' first). */
    exportLog(format) {
      this.load();
      if (!this.entries.length) { showToast(ui('log.empty')); return; }
      const csv = format === 'csv';
      let content;
      if (csv) {
        const cell = value => { let words = String(value); if (/^[=+\-@\t\r]/.test(words)) words = "'" + words; return '"' + words.replace(/"/g, '""') + '"'; };
        const head = [ui('log.colTime'), ui('log.colElapsed'), ui('log.colEvent'), ui('log.colDetails')].map(cell).join(',');
        content = '\ufeff' + [head].concat(this.entries.map(entry => [formatDay(new Date(entry.at)) + ' ' + formatClockTime(new Date(entry.at), true), formatForSpreadsheet(entry.elapsed / 1000), ui('log.kind.' + entry.kind), entry.text].map(cell).join(','))).join('\r\n') + '\r\n';
      } else {
        content = ui('log.fileHead', { title: shownTitle(), date: formatDay(new Date(this.entries[0].at)) }) + '\r\n\r\n' +
          this.entries.map(entry => formatClockTime(new Date(entry.at), true) + '  ' + formatDuration(entry.elapsed) + '  ' + labelValue(ui('log.kind.' + entry.kind), entry.text)).join('\r\n') + '\r\n';
      }
      const name = exportFileName('presenter-log', csv ? 'csv' : 'txt');
      downloadFile(name, content, csv ? 'text/csv;charset=utf-8' : 'text/plain;charset=utf-8');
      showToast(ui('log.exported', { file: name }));
    },
  };

