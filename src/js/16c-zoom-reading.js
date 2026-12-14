//@ Section 16c (part 4): zoomReading, the words beside the slide on a laptop zoomed in (round 250): the phone view's words, at the side of a small slide.
//@ uses: phoneView, deck, stage, sync, storage, CONFIG, showToast, ui, fitStageToWindow, isTouchScreen (from 16c-phone-view, 02-state, 05-sync, 03-helpers, 01-config, 03c-interface, 04-texts, 21-audience-window)
//@ where: shared
  /* ==== Words beside the slide ====
     A mouse window at most CONFIG.zoomReading.maxWidth px wide and zoomed in (outer width over inner width at least CONFIG.zoomReading.minZoom:
     a laptop at 200 % zoom or more; the slide scales, so its words do not grow; never a narrow window at 100 % or the page in a frame) gets the phone view's words in large text: wider than high, the slide in a 40 % column at the left and the words beside it;
     higher than wide, the words under it as on a phone. Not in the presenter view, the editor, a narrated, review or extra window.
     On by default; Settings › Talk › Reading view and notes turns it off. phoneView.check turns it on and off (css/zoom-reading: .is-zoom-reading). */

  /** True when the words beside the slide apply: the switch on, a mouse or pen (no finger), a window at most `maxWidth` px wide that is zoomed in
      (`zoom`: the window's outer width over its inner width, at least `minZoom`; a narrow window at 100 % is no zoom), the page itself (not in a frame), and a plain viewing window. */
  function zoomReadingApplies(view, maxWidth, minZoom) {
    return !!view.on && !!view.fine && !view.coarse && view.width <= maxWidth && view.zoom >= minZoom && !view.framed && !view.follows && !view.presenter && !view.narrated && !view.review && !view.editing;
  }
  /** Where the words go: 'beside' the slide in a window wider than high, else 'under' it. */
  function zoomReadingPlace(width, height) { return width > height ? 'beside' : 'under'; }
  const zoomReading = {
    /** True while the switch is on (Settings › Talk › Reading view and notes; on until turned off). */
    isOn() { return storage.read(CONFIG.storageKeys.zoomReading) !== false; },
    /** Turns the switch on or off, kept in this browser, and lays the page out again. */
    set(on) { storage.write(CONFIG.storageKeys.zoomReading, on ? null : false); fitStageToWindow(); },
    /** True when this window shows the words beside the slide now. */
    applies() {
      let framed = true;
      try { framed = window.top !== window; } catch (error) { /* a frame of another site: framed */ }
      return zoomReadingApplies({ on: this.isOn(), fine: matchMedia('(pointer: fine)').matches, coarse: isTouchScreen(), width: innerWidth, zoom: innerWidth > 0 ? outerWidth / innerWidth : 0, framed, follows: sync.kind.follows || sync.isAudience,
        presenter: stage.parentElement !== deck, narrated: deck.hasAttribute('data-narrated'), review: deck.hasAttribute('data-review'), editing: deck.classList.contains('is-editing') }, CONFIG.zoomReading.maxWidth, CONFIG.zoomReading.minZoom);
    },
    /** The share of the window's width the slide takes: CONFIG.zoomReading.slideShare beside the words, else all of it. */
    share() { return deck.classList.contains('is-zoom-beside') ? CONFIG.zoomReading.slideShare : 1; },
    /** Marks the deck for the css (is-zoom-reading, is-zoom-beside) and, the first time in this browser, says what happened in a short tip. */
    mark(on) {
      deck.classList.toggle('is-zoom-reading', on);
      deck.classList.toggle('is-zoom-beside', on && zoomReadingPlace(innerWidth, innerHeight) === 'beside');
      deck.style.setProperty('--zoom-share', on ? CONFIG.zoomReading.slideShare * 100 + '%' : '');   // (css zoom-reading: the slide's column)
      if (!on || storage.read(CONFIG.storageKeys.zoomReadingSeen)) return;
      storage.write(CONFIG.storageKeys.zoomReadingSeen, true);
      setTimeout(() => { if (deck.classList.contains('is-zoom-reading')) showToast(ui('zoomReading.tip'), 'info'); }, 600);
    },
  };
