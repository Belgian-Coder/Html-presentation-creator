//@ Section 8: talkEnd, the calm closing moment: Next on the last slide of the talk zooms out to a grid of every slide, the last one lit.
//@ uses: state, scenes, stage, deck, root, motion, mainSlideCount, nextSlideIndex, firstSlideOfTalk, makeStillCopy, sendToPeer, editorIsOpen, boothMode, narratedPlay, presenterTimer, ui, CONFIG (from 02-state, 05-sync, 10-talk-routes, 10-stills-print, 03-helpers, 16-booth-captions, 10-timer, 04-texts, 01-config)
//@ where: shared
  /* ---- The end of the talk (round 166) ----
     Next on the last slide of the talk (no click left) zooms out slowly to a grid of every slide of the talk; the last one stays
     lit, the others dim. Calm motion or reduced motion fade it in instead. Back or Esc returns to the slide; another Next does
     nothing. The other window follows (message `talkend`). Never in the editor, booth mode, a narrated copy, a loop or a slide
     that moves on by itself: they end their own way. Made at run time, never saved. */

  /** True when slide `index` is the last slide of the talk: not a backup slide, and Next has no slide to go to (skipped ones passed over). */
  function endsTheTalk(index) { return index >= 0 && index < mainSlideCount && nextSlideIndex(index) < 0; }

  /** Where `count` 16:9 tiles go in a `width` x `height` box: columns, rows, tile width and height, and the left and top of the grid (centred). */
  function endGridLayout(count, width, height, gap) {
    const columns = Math.max(1, Math.ceil(Math.sqrt(count))), rows = Math.max(1, Math.ceil(count / columns));
    const tileWidth = Math.min((width - gap * (columns + 1)) / columns, ((height - gap * (rows + 1)) / rows) * 16 / 9);
    const tileHeight = tileWidth * 9 / 16;
    return { columns, rows, tileWidth, tileHeight, left: (width - columns * tileWidth - (columns - 1) * gap) / 2, top: (height - rows * tileHeight - (rows - 1) * gap) / 2 };
  }

  const talkEnd = {
    element: null,
    talkMs: 0,   // the talk's time when it ended (the presenter view shows it)

    /** Next with nothing left on the slide: true when Next is taken here (the end opened, or it is open already). */
    takeNext(automatic) {
      if (this.element) return true;   // (a second Next does nothing more)
      if (automatic || !endsTheTalk(state.currentIndex) || editorIsOpen() || boothMode.on || narratedPlay.on || deck.hasAttribute('data-narrated') || deck.hasAttribute('data-loop')) return false;
      this.open();
      return true;
    },
    /** Shows every slide of the talk as a grid over the stage, zooming out from the last one (fading in with calm or reduced motion). */
    open() {
      if (this.element || state.currentIndex < 0) return;
      this.talkMs = presenterTimer.elapsedMs();
      const order = [];
      for (let index = firstSlideOfTalk(); index >= 0 && order.length < mainSlideCount; index = nextSlideIndex(index)) order.push(index);
      const gap = 24, layout = endGridLayout(order.length, CONFIG.stage.width, CONFIG.stage.height, gap);
      const view = document.createElement('div');
      view.className = 'talk-end';
      view.setAttribute('role', 'img');
      view.setAttribute('aria-label', ui('stage.talkEndLabel'));
      const grid = document.createElement('div');
      grid.className = 'talk-end-grid';
      let lit = null;
      order.forEach((index, at) => {
        const tile = document.createElement('div');
        tile.className = 'talk-end-tile still-slide';
        const left = layout.left + (at % layout.columns) * (layout.tileWidth + gap), top = layout.top + Math.floor(at / layout.columns) * (layout.tileHeight + gap);
        Object.assign(tile.style, { left: left + 'px', top: top + 'px', width: layout.tileWidth + 'px', height: layout.tileHeight + 'px' });
        const slide = document.createElement('div');   // (a 1600 x 900 box, as the Slides drawer's pictures: the slide's own rules find it by data-slide)
        slide.className = 'talk-end-slide';
        slide.dataset.slide = scenes[index].dataset.name;
        slide.style.transform = 'scale(' + layout.tileWidth / CONFIG.stage.width + ')';
        slide.appendChild(makeStillCopy(index));
        tile.appendChild(slide);
        if (index === state.currentIndex) { tile.classList.add('is-current'); lit = { left, top }; }
        grid.appendChild(tile);
      });
      view.appendChild(grid);
      const calm = motion.reduced || root.classList.contains('calm-motion');
      view.classList.add(calm ? 'is-fading' : 'is-zooming');
      const zoom = CONFIG.stage.width / layout.tileWidth;
      if (!calm && lit && zoom > 1) {   // (starts as the last slide, full size: a zoom around the one point that keeps it in place)
        grid.style.transformOrigin = zoom * lit.left / (zoom - 1) + 'px ' + zoom * lit.top / (zoom - 1) + 'px';
        grid.style.transform = 'scale(' + zoom + ')';
      }
      stage.appendChild(view);
      this.element = view;
      void view.offsetWidth;
      view.classList.add('is-open');
      grid.style.removeProperty('transform');
      sendToPeer('talkend', { on: true });
    },
    /** Back to the last slide: true when the end was open. */
    close() {
      if (!this.element) return false;
      this.element.remove();
      this.element = null;
      sendToPeer('talkend', { on: false });
      return true;
    },
  };
