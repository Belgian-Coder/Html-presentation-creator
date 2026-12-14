//@ Section 10b: the presenter view's live break control (breakControl) and the small picture of what the audience sees (audienceView).
//@ uses: presenter, presenterStates, breakTimers, currentScene, state, audienceHold, audienceFlag, pointerTools, ink, makeStillCopy, CONFIG, ui, qaPreview, formatClockTime (from 10b-presenter-states, 10-timer, 07-components-media, 02-state, 12b-hold-log, 12c-confidence-prompter, 10-stills-print, 01-config, 04-texts, 11b-private-preview, 03-helpers, 09-controls-pointer, 09-controls-ink)
//@ where: presenter-only
  /* ---- Live break control ----
     On a slide with a break timer the presenter view shows −1, +1 and +5 min and End break now: the countdown changes in every
     window (breakTimers.shift sends the new end time). Nothing is saved in the file. */
  const breakControl = {
    /** The row's markup (in presenterPanelHtml). */
    html() {
      const minutes = [-1, 1, 5].map(n => '<button type="button" data-break-minutes="' + n + '">' + ui('presenter.breakMinutes', { n: (n < 0 ? '−' : '+') + Math.abs(n) }) + '</button>').join('');
      return '<div class="presenter-stage-row presenter-break-row" role="group" hidden data-ui-aria-label="presenter.breakLabel"><span class="presenter-prompter-label" data-ui="presenter.breakLabel"></span>' +
        minutes + '<button type="button" data-break-minutes="end" data-ui="presenter.breakEnd"></button></div>';
    },
    /** Wires the buttons of a new presenter view. */
    setUp(panel) {
      panel.querySelector('.presenter-break-row').addEventListener('click', event => {
        const button = event.target.closest('[data-break-minutes]');
        if (!button) return;
        button.blur();   // (the keys go to the slides again)
        const minutes = button.dataset.breakMinutes;
        breakTimers.shift(currentScene(), minutes === 'end' ? null : Number(minutes) * 60000);
      });
    },
    /** The row shows only on a slide with a break timer. */
    render(panel) {
      const scene = currentScene();
      panel.querySelector('.presenter-break-row').hidden = !(scene && scene.querySelector('.break-timer'));
    },
  };

  /* ---- What the audience sees ----
     A small picture in the corner of the presenter's slide of what the projector shows now, only while that differs from the slide
     here (the hold screen, the private Q&A search or preview; black and white cover the slide here too): the slide at its click (a
     still copy), zoomed as it is there, with the drawn lines; or the hold screen in words. It is drawn again only when one of those changed. */
  const audienceView = {
    key: '',
    copies: new Map(),   // 'index:step' -> still copy of the slide on screen (one slide's clicks; a new slide starts again)

    /** The small picture's markup (round 246: at the end of the status strip, presenterRoomHtml). */
    html() {
      return '<div class="presenter-audience-inset" hidden><span data-ui="presenter.audienceSees"></span><div class="presenter-audience still-slide" aria-hidden="true"></div></div>';
    },
    /** A still copy of the slide on screen at its click (kept while the slide stays). */
    copyOf(index, step) {
      const key = index + ':' + step;
      if (!this.copies.has(key)) {
        if (![...this.copies.keys()].some(known => known.startsWith(index + ':'))) this.copies.clear();
        this.copies.set(key, makeStillCopy(index, step));
      }
      return this.copies.get(key);
    },
    /** The live frame round the presenter's slide (round 243): a red ring while the room sees this slide, an amber one while it shows the hold screen (round 245: the words LIVE / HELD and the hold message are in the status strip above the slide, nothing lies over it). */
    frameHtml() {
      return '<div class="presenter-live-frame" aria-hidden="true" hidden></div>';
    },
    /** Rings the presenter's slide in the colour of what the room sees (presenterStates.room); only touches the page when that changed. */
    renderFrame(panel) {
      const frame = panel.querySelector('.presenter-live-frame');
      if (!frame) return;
      const room = presenterStates.room();
      if (room === frame.dataset.room && frame.hidden === !room) return;
      frame.hidden = !room;
      frame.dataset.room = room;
    },
    /** Draws the picture again when what the projector shows changed. */
    render(panel) {
      this.renderFrame(panel);
      const box = panel.querySelector('.presenter-audience-inset > .presenter-audience'), inset = box.parentElement;
      inset.hidden = !audienceHold.on && !qaPreview.isOpen();
      if (inset.hidden) { this.key = ''; return; }
      const index = state.currentIndex, step = state.step, shows = audienceFlag.state(audienceHold.on);
      const lines = ink.layer && !shows ? ink.layer.innerHTML : '';
      const zoom = pointerTools.zoom && !shows ? [pointerTools.zoomLevel, Math.round(pointerTools.x), Math.round(pointerTools.y)].join(',') : '';
      const key = [index, step, shows, zoom, lines.length, box.clientWidth, shows === 'held' ? audienceHold.message + formatClockTime(new Date()) : ''].join('|');
      if (key === this.key || index < 0) return;
      this.key = key;
      box.dataset.shows = shows;
      inset.dataset.shows = shows || 'slide';
      if (shows === 'held') { box.innerHTML = '<div class="hold-screen">' + audienceHold.screenHtml(audienceHold.message) + '</div>'; return; }   // (the hold screen as the audience sees it, small)
      if (shows) { box.textContent = ui(audienceFlag.TEXTS[shows]); return; }
      const holder = document.createElement('div');
      holder.className = 'presenter-preview-stage';
      holder.style.transform = 'scale(' + box.clientWidth / CONFIG.stage.width + ')';
      const zoomed = document.createElement('div');
      zoomed.className = 'presenter-audience-zoom';
      if (zoom) { zoomed.style.transformOrigin = pointerTools.x + 'px ' + pointerTools.y + 'px'; zoomed.style.scale = pointerTools.zoomLevel; }
      zoomed.appendChild(this.copyOf(index, step));
      holder.appendChild(zoomed);
      if (lines) holder.appendChild(ink.layer.cloneNode(true));
      box.replaceChildren(holder);
    },
  };
