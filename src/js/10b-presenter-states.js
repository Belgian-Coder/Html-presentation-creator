//@ Section 10b: the presenter view's live states (presenterStates: the strip in the time card) and the set-up box (presenterSetup: talk version, camera, record question).
//@ uses: presenter, ui, announce, runSafely, audienceHold, rehearsals, rehearsalAudio, rehearsalCoach, liveCamera, liveCaptions, isOffline, presenterTimer, updatePresenterView (from 10-timer, 04-texts, 03c-interface, 03-helpers, 12b-hold-log, 10-rehearsals, 10-timer-rehearsal-audio, 10-rehearsal-coach, 07-fx-live-camera, 16-live-captions, 10-presenter-bridges)
//@ where: presenter-only
  /* ---- Live states (the strip in the time card) ----
     One line for whatever runs now and matters mid-talk: the audience held, a rehearsal (with REC and its time while the voice
     is recorded), the coach listening (with its pace hint), the camera, live captions, no internet. Each has a dot and a word,
     and Stop when it can be stopped here. A screen reader hears a state when it starts or ends, never the running time. */
  const presenterStates = {
    lastKey: null,

    /** Which states are on now: { name: true }. */
    current() {
      return {
        hold: audienceHold.on, rehearse: rehearsals.rehearsing || !!rehearsalAudio.current, coach: !!rehearsalCoach.listening,
        camera: !!liveCamera.state().on, captions: !!liveCaptions.on, offline: isOffline(),
      };
    },
    /** What Stop does for each state. */
    stops: {
      hold: () => audienceHold.toggle(),
      rehearse: () => { if (rehearsals.rehearsing) rehearsals.toggle(); },
      camera: () => liveCamera.toggle(),
      captions: () => liveCaptions.stop(),
    },
    /** Wires the Stop buttons (once per presenter view) and draws the strip from scratch. */
    setUp(panel) {
      this.lastKey = null;
      panel.querySelector('.presenter-states').addEventListener('click', event => {
        const button = event.target.closest('button[data-stop]');
        if (!button) return;
        button.blur();   // (the keys go back to the slides)
        runSafely('stop ' + button.dataset.stop, () => this.stops[button.dataset.stop]());
        updatePresenterView();
      });
    },
    /** Shows the states that are on (only touches the page when one starts or ends). */
    render(panel) {
      const on = this.current(), key = Object.keys(on).filter(name => on[name]).join(' ');
      if (key === this.lastKey) return;
      const first = this.lastKey === null, was = first ? [] : this.lastKey.split(' ');
      this.lastKey = key;
      const strip = panel.querySelector('.presenter-states');
      strip.hidden = !key;
      strip.querySelectorAll('.presenter-state').forEach(item => {
        const name = item.dataset.state;
        item.hidden = !on[name];
        const stop = item.querySelector('.presenter-state-stop');
        if (stop) {
          stop.textContent = ui(name === 'hold' ? 'hold.buttonOn' : 'states.stop');
          stop.setAttribute('aria-label', name === 'hold' ? stop.textContent : ui('states.stopTip', { what: ui('states.' + name) }));
        }
        if (on[name] && !first && !was.includes(name)) announce(ui('states.' + name), true);
      });
    },
  };

  /* ---- The set-up box: the talk version, the camera and the record question ----
     They matter before the talk, not in it: the box shows until the first Next (while the timer waits for it), then hides.
     More › Set up shows it again (Done or the same item hides it). */
  const presenterSetup = {
    open: false,

    /** More › Set up, or Done: shows or hides the box. */
    toggle() {
      this.open = !this.open;
      if (presenter.panel) this.render(presenter.panel);
    },
    /** Shows the box while the talk has not started or while it is asked for. */
    render(panel) {
      const box = panel.querySelector('.presenter-setup'), shown = this.open || presenterTimer.waitingForFirstAdvance;
      if (box.hidden !== !shown) box.hidden = !shown;
      panel.querySelector('.presenter-setup-done').hidden = !this.open;
      panel.querySelector('.presenter-setup-toggle').setAttribute('aria-expanded', String(this.open));
    },
  };
