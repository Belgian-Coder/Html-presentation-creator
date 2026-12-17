//@ Section 16c (part 4): zoomReading, the words beside the slide on a laptop zoomed in (round 250): the phone view's words, at the side of a small slide.
//@ uses: phoneView, deck, stage, sync, storage, CONFIG, showToast, dropToast, ui, fitStageToWindow, isTouchScreen, windowSize (from 16c-phone-view, 02-state, 05-sync, 03-helpers, 01-config, 03c-interface, 04-texts, 21-audience-window)
//@ where: shared
  /* ==== Words beside the slide ====
     A mouse window at most CONFIG.zoomReading.maxWidth px wide and zoomed in (the smaller of outer over inner width and outer over inner height at least
     CONFIG.zoomReading.minZoom: a laptop at 200 % zoom or more; the slide scales, so its words do not grow; never a narrow window at 100 %, docked developer tools
     or the page in a frame; Firefox gives no zoom signal, so there a window at most CONFIG.zoomReading.smallHeight px high counts) gets the phone view's words in large text: wider than high, the slide in a 40 % column (30 % in a very low window) at the left and the words beside it;
     higher than wide, the words under it as on a phone. Not in the presenter view, the editor, a narrated, review or extra window.
     On by default; Settings › Talk › Reading view and notes turns it off. phoneView.check turns it on and off (css/zoom-reading: .is-zoom-reading). */

  /** True when the words beside the slide apply: the switch on, a mouse or pen (no finger), a window at most `maxWidth` px wide that is zoomed in
      (`zoom` at least `minZoom`; a narrow window at 100 % is no zoom) or, in Firefox (`gecko`: no zoom signal), at most `smallWidth` px wide and `smallHeight` px high; the page itself (not in a frame), and a plain viewing window. */
  function zoomReadingApplies(view, maxWidth, minZoom, smallHeight, smallWidth = maxWidth, narrowWidth = 0) {
    const zoomed = view.zoom >= minZoom || (!!view.gecko && view.width <= smallWidth && view.height > 0 && view.height <= smallHeight) || (narrowWidth > 0 && view.width > 0 && view.width <= narrowWidth);   // (round 292: a window as narrow as a phone's, with a mouse, reflows to the words too: WCAG 1.4.10 at 320 px)
    return !!view.on && !!view.fine && !view.coarse && view.width <= maxWidth && zoomed && !view.framed && !view.follows && !view.presenter && !view.narrated && !view.review && !view.editing;
  }
  /** How far the page is zoomed in: the smaller of outer over inner width and outer over inner height (developer tools docked at the side narrow only the
      inner width, a side panel too; a zoom shrinks both); 0 when a size is missing. */
  function pageZoom(outerWidth, innerWidth, outerHeight, innerHeight) {
    return outerWidth > 0 && innerWidth > 0 && outerHeight > 0 && innerHeight > 0 ? Math.min(outerWidth / innerWidth, outerHeight / innerHeight) : 0;
  }
  /** The slide's share of the width beside the words: `limits.slideShare`, `limits.lowShare` in a window under `limits.lowHeight` px high. */
  function zoomSlideShare(height, limits) { return height < limits.lowHeight ? limits.lowShare : limits.slideShare; }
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
      const size = windowSize();
      return zoomReadingApplies({ on: this.isOn(), fine: matchMedia('(pointer: fine)').matches, coarse: isTouchScreen(), width: size.width, height: size.height, zoom: pageZoom(outerWidth, size.width, outerHeight, size.height),
        gecko: /\bGecko\/\d/.test(navigator.userAgent), framed, follows: sync.kind.follows || sync.isAudience, presenter: stage.parentElement !== deck, narrated: deck.hasAttribute('data-narrated'), review: deck.hasAttribute('data-review'),
        editing: deck.classList.contains('is-editing') }, CONFIG.zoomReading.maxWidth, CONFIG.zoomReading.minZoom, CONFIG.zoomReading.smallHeight, CONFIG.zoomReading.smallWidth, CONFIG.zoomReading.narrowWidth);
    },
    /** The share of the window's width the slide takes: beside the words CONFIG.zoomReading.slideShare (lowShare in a window under lowHeight px, so the words keep their room), else all of it. */
    share() { return deck.classList.contains('is-zoom-beside') ? zoomSlideShare(windowSize().height, CONFIG.zoomReading) : 1; },
    tip: null,   // the first-time tip while it may be on screen (it goes when the words beside the slide go, such as when the editor opens)
    /** Marks the deck for the css (is-zoom-reading, is-zoom-beside) and, the first time in this browser, says what happened in a short tip. */
    mark(on) {
      deck.classList.toggle('is-zoom-reading', on);
      const size = windowSize();
      deck.classList.toggle('is-zoom-beside', on && zoomReadingPlace(size.width, size.height) === 'beside');
      deck.style.setProperty('--zoom-share', on ? zoomSlideShare(size.height, CONFIG.zoomReading) * 100 + '%' : '');   // (css zoom-reading: the slide's column)
      if (!on && this.tip) { dropToast(this.tip); this.tip = null; }   // (the tip speaks of words that are gone)
      if (!on || storage.read(CONFIG.storageKeys.zoomReadingSeen)) return;
      storage.write(CONFIG.storageKeys.zoomReadingSeen, true);
      setTimeout(() => { if (deck.classList.contains('is-zoom-reading')) this.tip = showToast(ui('zoomReading.tip'), 'info'); }, 600);
    },
  };
