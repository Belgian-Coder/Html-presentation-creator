//@ Section 10b: the presenter view's live states (presenterStates: the strip in the time card), the set-up box (presenterSetup: talk version, camera, record question) and its look (presenterLook: own dark colours or the slides').
//@ uses: soloMirror, storage, byId, CONFIG, deck, presenter, ui, announce, runSafely, audienceHold, audienceConnection, rehearsals, rehearsalAudio, rehearsalCoach, liveCamera, liveCaptions, isOffline, presenterTimer, updatePresenterView (from 03-helpers, 01-config, 02-state, 10-timer, 04-texts, 03c-interface, 03-helpers, 12b-hold-log, 12-checks, 10-rehearsals, 10-timer-rehearsal-audio, 10-rehearsal-coach, 07-fx-live-camera, 16-live-captions, 10-presenter-bridges)
//@ where: presenter-only
  /* ---- Live states (the strip in the time card) ----
     One line for whatever runs now and matters mid-talk: the audience held, a rehearsal (with REC and its time while the voice
     is recorded), a plain run being recorded (Set up › Yes, record: quiet, no Stop), the coach listening (with its pace hint), the camera, live captions, no internet. Each has a dot and a word,
     and Stop when it can be stopped here. A screen reader hears a state when it starts or ends, never the running time. */
  const presenterStates = {
    lastKey: null,
    lastSolo: false,

    /** Which states are on now: { name: true }; `panel` given, also the quiet Live line (round 243) when nothing else is on. */
    current(panel) {
      const on = {
        hold: audienceHold.on, rehearse: rehearsals.rehearsing || !!rehearsalAudio.current, recording: !!rehearsals.run && !rehearsals.rehearsing && !rehearsalAudio.current, coach: !!rehearsalCoach.listening,
        camera: !!liveCamera.state().on, captions: !!liveCaptions.on, windows: this.windowsOpen(), offline: isOffline(),
      };
      on.live = !!panel && !Object.values(on).some(Boolean) && audienceConnection.status() === 'connected' && this.slotIsFree(panel);   // (the kept Set up row would be an empty band: it says the room sees this slide; Hold takes its place, nothing moves)
      return on;
    },
    /** True when the strip would sit in the kept Set up row (the talk runs, the box is away, a layout with that row). */
    slotIsFree(panel) {
      const slot = panel.querySelector('.presenter-setup-slot'), box = panel.querySelector('.presenter-setup');
      return !!slot && !!box && box.hidden && !box.classList.contains('is-open') && !matchMedia('(max-height: 520px) and (orientation: landscape)').matches && getComputedStyle(slot).display !== 'contents';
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
    },   // (live captions: Stop is in the presenter view's captions row)
    /** Wires the Stop buttons (once per presenter view) and draws the strip from scratch. */
    setUp(panel) {
      this.lastKey = null;
      panel.querySelector('.presenter-window-pop').addEventListener('keydown', event => {
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); this.togglePop(panel, false); }   // (Esc closes the panel, not the presenter view)
      });
      panel.querySelector('.presenter-states').addEventListener('click', event => {
        if (event.target.closest('.presenter-windows-toggle')) { this.togglePop(panel); return; }
        if (event.target.closest('.presenter-hold-edit')) { audienceHold.reveal(); return; }   // (the hold message: its field opens under the time card)
        const button = event.target.closest('button[data-stop]');
        if (!button) return;
        button.blur();   // (the keys go back to the slides)
        runSafely('stop ' + button.dataset.stop, () => this.stops[button.dataset.stop]());
        updatePresenterView();
      });
    },
    /** Where the strip sits: in the kept, empty row of the set-up box once the talk runs (nothing is covered, nothing moves), else over the Next row. */
    place(panel) {
      const strip = panel.querySelector('.presenter-states'), slot = panel.querySelector('.presenter-setup-slot'), box = panel.querySelector('.presenter-setup'), home = panel.querySelector('.presenter-next-row');
      if (!strip || !slot || !home) return;
      const free = !strip.hidden && this.slotIsFree(panel);
      if (free && strip.parentElement !== slot) slot.appendChild(strip);
      else if (!free && strip.parentElement !== home) home.insertBefore(strip, home.querySelector('.presenter-audience-inset'));
      home.classList.toggle('has-states', !strip.hidden && strip.parentElement === home);   // (css: on a wide window the pills float over the bottom of the Next picture; on a narrow one they take the row of the Next line)
    },
    /** Every layout with a kept Set up row keeps one room: the Set up box, then the production cue light (it sits in that row; its own idle line would be an empty band, round 241 also on a wide window); without one the light stays in the rows. */
    placeLight(panel) {
      const light = panel.querySelector('.presenter-cue-light'), slot = panel.querySelector('.presenter-setup-slot'), rows = panel.querySelector('.presenter-rows');
      if (!light || !slot || !rows) return;
      const key = innerWidth + 'x' + innerHeight + ' ' + slot.className;   // (the layout is asked again only when the window or the box changed, never on every render)
      if (panel.lightKey === key) return;
      panel.lightKey = key;
      const inSlot = getComputedStyle(slot).display !== 'contents';
      if (inSlot && light.parentElement !== slot) slot.appendChild(light);
      else if (!inSlot && light.parentElement !== rows) rows.appendChild(light);
    },
    /** Shows the states that are on (only touches the page when one starts or ends). */
    render(panel) {
      const on = this.current(panel), key = Object.keys(on).filter(name => on[name]).join(' '), solo = soloMirror();
      this.placeLight(panel);
      presenterBlankLabels(panel);
      if (key === this.lastKey && solo === this.lastSolo) return;   // (the audience window opening changes the words)
      const first = this.lastKey === null, was = first ? [] : this.lastKey.split(' ');
      this.lastKey = key;
      this.lastSolo = solo;
      if (!on.windows) this.togglePop(panel, false);
      const strip = panel.querySelector('.presenter-states');
      strip.hidden = !key;
      this.place(panel);
      strip.querySelectorAll('.presenter-state').forEach(item => {
        const name = item.dataset.state;
        item.hidden = !on[name];
        if (name === 'hold') {   // (no audience window: the screen itself is held)
          const word = item.querySelector('.presenter-state-word'), wordKey = soloMirror() ? 'states.holdSolo' : 'states.hold';
          if (word.getAttribute('data-ui') !== wordKey) { word.setAttribute('data-ui', wordKey); word.textContent = ui(wordKey); }
        }
        const stop = item.querySelector('.presenter-state-stop[data-stop]');
        if (stop) {
          stop.textContent = ui(name === 'hold' ? 'hold.buttonOn' : 'states.stop');
          stop.setAttribute('aria-label', name === 'hold' ? stop.textContent : ui('states.stopTip', { what: ui('states.' + name) }));
        }
        if (on[name] && !first && !was.includes(name) && name !== 'live') announce(ui('states.' + name), true);   // (Live is the quiet rest state: not said each time a hold ends)
      });
    },
  };

  /* ---- The set-up box: the talk version, the camera and the record question ----
     They matter before the talk, not in it: the box shows until the first Next (while the timer waits for it), then hides.
     More › Set up shows it again (Done or the same item hides it). */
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
      const box = panel.querySelector('.presenter-setup'), shown = this.open || (presenterTimer.waitingForFirstAdvance && !(liveCaptions.on && matchMedia(PHONE_PRESENTER_QUERY).matches));   // (a phone with live captions running: the box makes room for the captions row; More › Set up opens it)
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
      presenterStates.place(panel);   // (the strip lives in this row's room only while the box is away)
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
