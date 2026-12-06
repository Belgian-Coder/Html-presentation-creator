//@ Section 8: talkEnd, the calm closing moment: Next on the last slide of the talk zooms out to a grid of every slide, the last one lit.
//@ uses: state, scenes, stage, deck, root, motion, mainSlideCount, nextSlideIndex, firstSlideOfTalk, makeStillCopy, sendToPeer, editorIsOpen, boothMode, narratedPlay, presenterTimer, goToSlide, announce, updatePresenterView, ui, CONFIG (from 02-state, 05-sync, 10-talk-routes, 10-stills-print, 03-helpers, 16-booth-captions, 10-timer, 08-navigation, 03c-interface, 10-presenter-bridges, 04-texts, 01-config)
//@ where: shared
  /* ---- The end of the talk (167) ----
     Next on the last slide of the talk (no click left) zooms out slowly to a grid of every slide of the talk; the last one stays
     lit, the others dim. Calm motion or reduced motion fade it in instead (the background first, then the grid). Back or Esc zooms
     back into the lit slide (or fades out); a press on a tile zooms into that slide and goes there (Q&A). Another Next does nothing.
     The still pictures are made ahead, in idle moments, once the last slide is on show. The other window follows (message `talkend`).
     Never in the editor, booth mode, a narrated copy, a loop or a slide that moves on by itself: they end their own way. Made at run
     time, never saved. */

  /** True when slide `index` is the last slide of the talk: not a backup slide, and Next has no slide to go to (skipped ones passed over). */
  function endsTheTalk(index) { return index >= 0 && index < mainSlideCount && nextSlideIndex(index) < 0; }

  /** Where `count` 16:9 tiles go in a `width` x `height` box: columns, rows, tile width and height, and the left and top of the grid (centred). */
  function endGridLayout(count, width, height, gap) {
    const columns = Math.max(1, Math.ceil(Math.sqrt(count))), rows = Math.max(1, Math.ceil(count / columns));
    const tileWidth = Math.min((width - gap * (columns + 1)) / columns, ((height - gap * (rows + 1)) / rows) * 16 / 9);
    const tileHeight = tileWidth * 9 / 16;
    return { columns, rows, tileWidth, tileHeight, left: (width - columns * tileWidth - (columns - 1) * gap) / 2, top: (height - rows * tileHeight - (rows - 1) * gap) / 2 };
  }
  /** The left and top of tile `at` of `count` in `layout`: row by row, a last row that is not full centred under the others. */
  function endGridPlace(layout, at, count, gap) {
    const row = Math.floor(at / layout.columns), inRow = Math.min(layout.columns, count - row * layout.columns);
    const shift = (layout.columns - inRow) * (layout.tileWidth + gap) / 2;
    return { left: layout.left + shift + (at % layout.columns) * (layout.tileWidth + gap), top: layout.top + row * (layout.tileHeight + gap) };
  }

  const talkEnd = {
    element: null,
    talkMs: 0,      // the talk's time when it ended (the presenter view shows it)
    built: null,    // the tiles made ahead: { key (the talk's slides), order, layout, tiles }
    paused: false,  // the presenter's clock was stopped by the grid (it runs again when the grid closes)
    GAP: 24,

    /** Next with nothing left on the slide: true when Next is taken here (the end opened, or it is open already). */
    takeNext(automatic) {
      if (this.element) return true;   // (a second Next does nothing more)
      if (automatic || !endsTheTalk(state.currentIndex) || editorIsOpen() || boothMode.on || narratedPlay.on || deck.hasAttribute('data-narrated') || deck.hasAttribute('data-loop')) return false;
      this.open();
      return true;
    },
    /** The tiles of the talk as it stands (made again when its slides changed); the still pictures are added by fill(). */
    tiles() {
      const order = [];
      for (let index = firstSlideOfTalk(); index >= 0 && order.length < mainSlideCount; index = nextSlideIndex(index)) order.push(index);
      const key = order.join(',');
      if (!this.built || this.built.key !== key) this.built = { key, order, layout: endGridLayout(order.length, CONFIG.stage.width, CONFIG.stage.height, this.GAP), tiles: [] };
      return this.built;
    },
    /** Makes the missing tiles while `more()` says there is time. */
    fill(built, more) {
      while (built.tiles.length < built.order.length && more()) {
        const at = built.tiles.length, index = built.order[at], layout = built.layout, place = endGridPlace(layout, at, built.order.length, this.GAP);
        const tile = document.createElement('button');
        tile.type = 'button';
        tile.className = 'talk-end-tile still-slide';
        tile.dataset.index = index;
        tile.setAttribute('aria-label', (at + 1) + '. ' + (scenes[index].dataset.title || scenes[index].dataset.name));
        Object.assign(tile.style, { left: place.left + 'px', top: place.top + 'px', width: layout.tileWidth + 'px', height: layout.tileHeight + 'px' });
        tile.style.setProperty('--wave', at);   // (the tiles light one by one in talk order as the grid opens: css/controls)
        const slide = document.createElement('div');   // (a 1600 x 900 box, as the Slides drawer's pictures: the slide's own rules find it by data-slide)
        slide.className = 'talk-end-slide';
        slide.dataset.slide = scenes[index].dataset.name;
        slide.style.transform = 'scale(' + layout.tileWidth / CONFIG.stage.width + ')';
        slide.appendChild(makeStillCopy(index));
        tile.appendChild(slide);
        built.tiles.push(tile);
      }
    },
    /** A slide was shown: on the last slide of the talk the tiles are made ahead, a few in each idle moment, so the grid opens at once. */
    prepare() {
      if (!endsTheTalk(state.currentIndex) || editorIsOpen()) { this.built = null; return; }
      const idle = window.requestIdleCallback || (work => setTimeout(() => work({ timeRemaining: () => 8 }), 50));
      const work = deadline => {
        if (this.element || !endsTheTalk(state.currentIndex)) return;
        const built = this.tiles();
        this.fill(built, () => deadline.timeRemaining() > 4);
        if (built.tiles.length < built.order.length) idle(work);
      };
      idle(work);
    },
    /** Where the grid is scaled up so that `tile` fills the stage: the transform and its origin (none when the tile is the stage's size). */
    zoomOn(tile) {
      const zoom = CONFIG.stage.width / parseFloat(tile.style.width);
      const left = parseFloat(tile.style.left), top = parseFloat(tile.style.top);
      return zoom > 1 ? { origin: zoom * left / (zoom - 1) + 'px ' + zoom * top / (zoom - 1) + 'px', transform: 'scale(' + zoom + ')' } : null;
    },
    /** Shows every slide of the talk as a grid over the stage, zooming out from the last one (fading in with calm or reduced motion). */
    open() {
      if (this.element || state.currentIndex < 0) return;
      this.talkMs = presenterTimer.elapsedMs();
      this.paused = presenterTimer.initialized && !presenterTimer.paused;
      if (this.paused) presenterTimer.togglePause();
      const built = this.tiles();
      this.fill(built, () => true);
      const view = document.createElement('div');
      view.className = 'talk-end';
      view.setAttribute('role', 'group');
      view.setAttribute('aria-label', ui('stage.talkEndLabel'));
      const grid = document.createElement('div');
      grid.className = 'talk-end-grid';
      let lit = null;
      built.tiles.forEach(tile => {
        const current = Number(tile.dataset.index) === state.currentIndex;
        tile.classList.toggle('is-current', current);
        if (current) lit = tile;
        grid.appendChild(tile);
      });
      grid.addEventListener('click', event => { const tile = event.target.closest('.talk-end-tile'); if (tile) this.goTo(tile); });
      view.appendChild(grid);
      const calm = motion.reduced || root.classList.contains('calm-motion');
      view.classList.add(calm ? 'is-fading' : 'is-zooming');
      const zoom = !calm && lit && this.zoomOn(lit);
      if (zoom) Object.assign(grid.style, { transformOrigin: zoom.origin, transform: zoom.transform });   // (starts as the last slide, full size: a zoom around the one point that keeps it in place)
      stage.appendChild(view);
      deck.classList.add('is-talk-end');   // (the audience bar hides: css/controls)
      this.element = view;
      void view.offsetWidth;
      view.classList.add('is-open');
      grid.style.removeProperty('transform');
      announce(ui('stage.talkEndLabel'), true);
      sendToPeer('talkend', { on: true });
    },
    /** Leaves the grid `view`, zooming back into `tile` (or fading out), then removes it. */
    leave(view, tile) {
      const grid = view.querySelector('.talk-end-grid');
      sendToPeer('talkend', { on: false });
      view.querySelectorAll('.talk-end-tile').forEach(other => other.classList.toggle('is-current', other === tile));
      const zoom = view.classList.contains('is-zooming') && this.zoomOn(tile);
      if (zoom) grid.style.transformOrigin = zoom.origin;
      view.classList.add('is-closing');
      if (zoom) {   // (a fade keeps is-open: the whole grid fades out at once)
        view.classList.remove('is-open');   // the other tiles fade out first, then the zoom starts: a tile still on show when it starts is drawn at its full scale (one long frame)
        setTimeout(() => { grid.style.transform = zoom.transform; }, 250);
      }
      let finished = false;
      const finish = () => { if (!finished) { finished = true; this.remove(view); } };
      view.addEventListener('transitionend', event => { if (event.target === view || event.target === grid) finish(); });
      setTimeout(finish, 1400);   // (no transition ran: a hidden window, or nothing to zoom)
    },
    /** Takes the grid `view` away and lets the talk go on (the presenter's clock runs again). */
    remove(view) {
      view.remove();
      if (this.element === view) this.element = null;
      if (this.element) return;
      deck.classList.remove('is-talk-end');
      if (this.paused && presenterTimer.paused) presenterTimer.togglePause();
      this.paused = false;
      updatePresenterView();
    },
    /** A press on a tile: goes to that slide at once, under the grid (the old last slide never shows), and zooms into it (the Q&A navigator). */
    goTo(tile) {
      const view = this.element;
      if (!view || view.classList.contains('is-closing')) return;
      this.element = null;   // (the grid is leaving: goToSlide finds none to close, the presenter view shows the new slide)
      goToSlide(Number(tile.dataset.index));
      this.leave(view, tile);
    },
    /** Back to the last slide: true when the end was open. Back and Esc zoom back into the lit slide; `instant` (another slide chosen) removes it at once. */
    close(instant) {
      const view = this.element;
      if (!view) return false;
      if (view.classList.contains('is-closing')) this.remove(view);
      else if (instant) { sendToPeer('talkend', { on: false }); this.remove(view); }
      else this.leave(view, view.querySelector('.talk-end-tile.is-current') || view.querySelector('.talk-end-tile'));
      return true;
    },
  };
