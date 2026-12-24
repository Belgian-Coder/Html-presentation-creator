//@ Section 8: talkEnd, the calm closing moment: Next on the last slide of the talk zooms out to a grid of every slide, the last one lit.
//@ uses: hasEditor, hasPresenterView, sync, printSlides, readingView, escapeHtml, state, scenes, stage, deck, root, motion, mainSlideCount, nextSlideIndex, firstSlideOfTalk, makeStillCopy, sendToPeer, editorIsOpen, boothMode, narratedPlay, presenterTimer, rehearsals, goToSlide, announce, updatePresenterView, ui, CONFIG, slideHeadingOf, titleOf, keyLabel (from 02-state, 05-sync, 10-rehearsals, 10-talk-routes, 10-stills-print, 03-helpers, 16-booth-captions, 10-timer, 08-navigation, 03c-interface, 10-presenter-bridges, 04-texts, 01-config, 16c-reading-view, 16-narrated-play, 09-controls-input)
//@ where: shared
  /* ---- The end of the talk ----
     Next on the last slide of the talk (no click left) zooms out slowly to a grid of every slide of the talk; the last one stays
     lit, the others dim. Calm motion or reduced motion fade it in instead (the background first, then the grid). Back or Esc (and Left
     while the lit tile has the keyboard; Up moves into the grid) zooms back into the lit slide (or fades out); a press on a tile zooms into that slide and goes there (Q&A). Another Next does nothing.
     The still pictures are made ahead, in idle moments, once the last slide is on show. The other window follows (message `talkend`).
     Never in the editor, booth mode, a narrated copy, a loop or a slide that moves on by itself: they end their own way. A copy for
     viewing (no editor, no presenter view) also shows a small end card under the grid: Start over, Print / PDF, Reading view. Made at
     run time, never saved. */

  /** True when slide `index` is the last slide of the talk: not a backup slide, and Next has no slide to go to (skipped ones passed over). */
  function endsTheTalk(index) { return index >= 0 && index < mainSlideCount && nextSlideIndex(index) < 0; }

  /** Where `count` 16:9 tiles go in a `width` x `height` box: columns, rows, tile width and height, and the left and top of the grid (centred).
      With `fixedColumns` (a long talk) the tiles keep a readable size in that many columns and the grid scrolls (`scrolls`, its `contentHeight`). */
  function endGridLayout(count, width, height, gap, fixedColumns) {
    if (fixedColumns) {
      const tileWidth = (width - gap * (fixedColumns + 1)) / fixedColumns, tileHeight = tileWidth * 9 / 16, rows = Math.max(1, Math.ceil(count / fixedColumns));
      return { columns: fixedColumns, rows, tileWidth, tileHeight, left: gap, top: gap, scrolls: true, contentHeight: gap + rows * (tileHeight + gap) };
    }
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
  /** The tile an arrow key moves to from tile `at` of `count` in rows of `columns` (it stays at the edges). */
  function endGridMove(at, key, count, columns) {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[key] || 0;
    const to = at + step;
    return to >= 0 && to < count ? to : at;
  }

  /** The words above the closing grid's key hint: the time spoken against the plan and the slides shown ("14:32 of 15:00 · 27 slides shown"); '' when no time was spoken or no slide shown. `format` writes ms as m:ss. */
  function talkTimeLine(spokenMs, planMs, shown, format) {
    if (!(shown > 0) || !(spokenMs >= 1000)) return '';
    const spoken = format(spokenMs), time = planMs > 0 ? ui('end.timeOf', { time: spoken, plan: format(planMs) }) : spoken;
    return time + ' · ' + shown + ' ' + ui(shown === 1 ? 'curtain.slidesOne' : 'curtain.slides');
  }
  const talkEnd = {
    element: null,  // the open grid (null again as soon as it starts to close)
    waiting: null,  // the grid laid out ahead, unseen, on the last slide (open() only changes its classes)
    leaving: null,  // the grid that is zooming back (removed at the end)
    phone: null,    // the list of slides on a phone while the grid is open (phoneList)
    talkMs: 0,      // the talk's time when it ended (the presenter view shows it)
    built: null,    // the tiles made ahead: { key (the talk's slides), order, layout, tiles, scrollTop (a long talk: where its grid opens), firstShown, room }
    paused: false,  // the presenter's clock was stopped by the grid (it runs again when the grid closes)
    GAP: 24,
    CARD_ROOM: 130,   // the stage's height (of 900) the end card takes under the grid
    HINT_ROOM: 64,     // the stage's height the presenter's key hint takes under the grid
    TIME_ROOM: 36,     // the stage's height the line with the talk's time takes above the hint (only when it is drawn)
    planMs: () => 0,   // the plan of the slides shown, in ms (the presenter view sets it; a copy without it has none)
    SCROLLBAR: 16,    // the width a scrolling grid keeps free for its scroll bar
    watch: null,      // IntersectionObserver of a scrolling grid: a tile that comes near gets its picture
    queue: null,      // the pictures to draw, a few in each frame (frameQueue)

    /** True when the end shows the viewer's card: a copy without the editor and the presenter view, in its own window (not the audience or an extra window). */
    hasCard() { return !hasEditor() && !hasPresenterView() && !sync.isAudience && !sync.view; },
    /** True when the end shows the presenter's small hint (how to leave, that a tile opens a slide for a question): the presenting window of the author's deck. */
    hasHint() { return !this.hasCard() && !sync.isAudience && !sync.view; },
    /** True when the end shows the audience window's heading line ("Questions?") under the grid: the window that only shows what the presenter shows. */
    hasTitle() { return sync.isAudience && !sync.view; },
    /** The heading line under the grid in the audience window: the talk ended, questions are next, and the slide the presenter opens lights up. */
    titleElement() {
      const title = document.createElement('div');
      title.className = 'talk-end-hint talk-end-title';
      title.setAttribute('aria-hidden', 'true');   // (a screen reader hears the grid's own name and the tiles)
      title.textContent = ui('end.audienceTitle');
      return title;
    },
    /** The hint under the grid: Esc as a keycap, then what a press on a tile does. */
    hintElement() {
      const hint = document.createElement('div');
      hint.className = 'talk-end-hint';
      hint.setAttribute('aria-hidden', 'true');   // (a screen reader hears the grid's own name and the tiles)
      hint.innerHTML = '<kbd>' + escapeHtml(keyLabel('Escape')) + '</kbd><span>' + escapeHtml(ui('end.hintBack')) + '</span><i>·</i><span>' + escapeHtml(ui('end.hintPick')) + '</span>';
      return hint;
    },
    /** The line above the hint: the time the talk took against its plan and the slides shown ("14:32 of 15:00 · 27 slides shown"); null when nothing was spoken. */
    timeElement() {
      const text = talkTimeLine(this.talkMs, this.planMs(), curtainCall.slidesShown(), ms => formatMinutesSeconds(Math.floor(ms / 1000)));
      if (!text) return null;
      const line = document.createElement('div');
      line.className = 'talk-end-hint talk-end-time';
      line.setAttribute('aria-hidden', 'true');   // (the presenter view's time card says it to a screen reader)
      line.textContent = text;
      return line;
    },
    /** The end card: the end in words and three buttons (Start over, Print / PDF, Reading view). */
    cardElement() {
      const card = document.createElement('div');
      card.className = 'talk-end-card';
      card.innerHTML = '<b>' + escapeHtml(ui('presenter.endOfPresentation')) + '</b><span>' + [['restart', 'end.restart'], ['print', 'end.print'], ['reading', 'end.reading']]
        .map(([what, key]) => '<button type="button" data-end="' + what + '">' + escapeHtml(ui(key)) + '</button>').join('') + '</span>';
      card.addEventListener('click', event => {
        const button = event.target.closest('button[data-end]');
        if (!button) return;
        if (button.dataset.end === 'restart') startOver();   // (the grid goes at once: goToSlide closes it)
        else if (button.dataset.end === 'print') { this.close(true); printSlides(false); }
        else readingView.openWindow();
      });
      return card;
    },

    /** A phone held upright: the slides as a two-column list under a Back button (tiles of the grid are far too small on a phone: css/phone-view hides the grid and shows this list). */
    phoneList(built) {
      const panel = document.createElement('div');
      panel.className = 'phone-end';
      panel.setAttribute('role', 'group');
      panel.setAttribute('aria-label', ui('stage.talkEndLabel'));
      const items = built.order.map((index, at) => '<li><button type="button" data-index="' + index + '"' + (index === state.currentIndex ? ' class="is-current"' : '') + '><b>' + (at + 1) + '</b><span>' + escapeHtml(slideHeadingOf(scenes[index])) + '</span></button></li>').join('');
      panel.innerHTML = '<div class="phone-end-top"><button type="button" class="phone-end-back" data-end="back">' + escapeHtml(ui('end.backToLast')) + '</button>' +
        (this.hasCard() ? '<button type="button" data-end="restart">' + escapeHtml(ui('end.restart')) + '</button>' : '') + '</div><ol class="phone-end-list">' + items + '</ol>';
      panel.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!button) return;
        if (button.dataset.end === 'back') this.close();
        else if (button.dataset.end === 'restart') startOver();
        else { const tile = this.element && this.element.querySelector('.talk-end-tile[data-index="' + button.dataset.index + '"]'); if (tile) this.goTo(tile); }
      });
      deck.appendChild(panel);
      this.phone = panel;
    },

    /** Next with nothing left on the slide: true when Next is taken here (the end opened, or it is open already). */
    takeNext(automatic) {
      if (this.element) { if (!automatic) announce(ui('stage.talkEndAgain'), true); return true; }   // (a second Next goes nowhere, and says so each time: round 253)
      if (automatic || !endsTheTalk(state.currentIndex) || editorIsOpen() || boothMode.on || narratedPlay.on || deck.hasAttribute('data-narrated') || deck.hasAttribute('data-loop')) return false;
      this.open();
      if (rehearsals.rehearsing) {   // (Next past the last slide ends a rehearsal: it is kept, and a message offers its report)
        rehearsals.toggle();
        if (this.paused) { this.paused = false; presenterTimer.resumeOnAdvance = true; }   // (closing the grid leaves the clock stopped: it runs again at the first Next)
      }
      return true;
    },
    /** The tiles of the talk as it stands (made again when its slides changed); the still pictures are added by drawTile().
        A long talk (more than CONFIG.talkEndGrid.scrollAbove slides) gets readable tiles in a grid that scrolls, opened at its end. */
    tiles() {
      const order = [];
      for (let index = firstSlideOfTalk(); index >= 0 && order.length < mainSlideCount; index = nextSlideIndex(index)) order.push(index);
      const key = order.join(',');
      const room = CONFIG.stage.height - (this.hasCard() ? this.CARD_ROOM : this.hasHint() ? this.HINT_ROOM + (curtainCall.slidesShown() > 0 ? this.TIME_ROOM : 0) : this.hasTitle() ? this.HINT_ROOM + this.TIME_ROOM : 0);   // (the audience window keeps the room of the presenter's grid with its time line)
      if (this.built && this.built.key === key && this.built.room === room) return this.built;
      const long = order.length > CONFIG.talkEndGrid.scrollAbove;
      const layout = long ? endGridLayout(order.length, CONFIG.stage.width - this.SCROLLBAR, room, this.GAP, CONFIG.talkEndGrid.columns) : endGridLayout(order.length, CONFIG.stage.width, room, this.GAP);
      const last = endGridPlace(layout, Math.max(0, order.length - 1), order.length, this.GAP);
      const scrollTop = long ? clamp(last.top + layout.tileHeight / 2 - room / 2, 0, Math.max(0, layout.contentHeight - room)) : 0;   // (the last slide in view)
      const firstShown = long ? Math.floor(Math.max(0, scrollTop - layout.top) / (layout.tileHeight + this.GAP)) * layout.columns : 0;
      this.built = { key, order, layout, tiles: [], scrollTop, firstShown, room };
      return this.built;
    },
    /** Makes the missing tiles (empty: their pictures come with drawTile). */
    fill(built) {
      while (built.tiles.length < built.order.length) {
        const at = built.tiles.length, index = built.order[at], layout = built.layout, place = endGridPlace(layout, at, built.order.length, this.GAP);
        const tile = document.createElement('button');
        tile.type = 'button';
        tile.className = 'talk-end-tile still-slide';
        tile.dataset.index = index;
        const heading = slideHeadingOf(scenes[index]), chapter = titleOf(scenes[index]);
        tile.setAttribute('aria-label', (at + 1) + '. ' + heading + (chapter && chapter !== heading ? ' · ' + chapter : ''));   // (the slide's own heading, then its chapter: the slides of one chapter differ)
        Object.assign(tile.style, { left: place.left + 'px', top: place.top + 'px', width: layout.tileWidth + 'px', height: layout.tileHeight + 'px' });
        tile.style.setProperty('--wave', clamp(at - built.firstShown, 0, 60));   // (the tiles in view light one by one in talk order as the grid opens: css/controls)
        const slide = document.createElement('div');   // (a 1600 x 900 box, as the Slides drawer's pictures: the slide's own rules find it by data-slide)
        slide.className = 'talk-end-slide';
        slide.dataset.slide = scenes[index].dataset.name;
        slide.style.transform = 'scale(' + layout.tileWidth / CONFIG.stage.width + ')';
        tile.appendChild(slide);
        built.tiles.push(tile);
      }
    },
    /** The still picture of one tile, made once. */
    drawTile(tile) {
      const slide = tile.firstChild;
      if (slide && !slide.firstChild) slide.appendChild(makeStillCopy(Number(tile.dataset.index)));
    },
    /** The tiles seen when the grid opens (a long talk: the screen at its end, and a row more on each side), in talk order. */
    firstTiles(built) {
      const { layout, scrollTop, room } = built, below = scrollTop + room + layout.tileHeight;
      return built.tiles.filter(tile => { const top = parseFloat(tile.style.top); return top + layout.tileHeight >= scrollTop - layout.tileHeight && top <= below; });
    },
    /** A slide was shown: on the last slide of the talk the grid is laid out ahead, unseen, and the pictures seen first are drawn
        a few in each idle moment, so it opens at once. */
    prepare() {
      if (this.waiting) { this.waiting.remove(); this.waiting = null; }   // (it lit the slide shown before)
      if (!endsTheTalk(state.currentIndex) || editorIsOpen()) { this.built = null; this.unwatch(); return; }
      const idle = window.requestIdleCallback || (work => setTimeout(() => work({ timeRemaining: () => 8 }), 50));
      let ahead = null;
      const work = deadline => {
        if (this.element || !endsTheTalk(state.currentIndex) || editorIsOpen()) return;
        if (!this.waiting) this.waiting = this.build(null);
        if (this.built.layout.scrolls && !this.waiting.firstChild.scrolledToEnd) { this.waiting.firstChild.scrollTop = this.built.scrollTop; this.waiting.firstChild.scrolledToEnd = true; }   // (a long talk: scrolled to its end ahead)
        ahead = ahead || this.firstTiles(this.built).reverse();   // (the lit last slide first, then the ones nearest to it)
        let made = 0;
        while (ahead.length && made++ < 3 && deadline.timeRemaining() > 4) this.drawTile(ahead.shift());   // (a few at a time: the browser styles the new ones in the next frame)
        if (ahead.length) idle(work);
      };
      setTimeout(() => idle(work), CONFIG.warmUpAfterMs);   // (after the slide's own entrance)
    },
    /** The grid `view` (made and put in the stage unseen, is-waiting, when there is none) with all its tiles, the slide on show lit. */
    build(view) {
      const built = this.tiles();
      if (!view) {
        view = document.createElement('div');
        view.className = 'talk-end is-waiting';
        view.setAttribute('role', 'group');
        view.setAttribute('aria-label', ui('stage.talkEndLabel'));
        const grid = document.createElement('div');
        grid.className = 'talk-end-grid';
        grid.addEventListener('click', event => { const tile = event.target.closest('.talk-end-tile'); if (tile) this.goTo(tile); });
        view.appendChild(grid);
        if (this.hasCard()) view.appendChild(this.cardElement());
        else if (this.hasHint()) view.appendChild(this.hintElement());
        else if (this.hasTitle()) view.appendChild(this.titleElement());
        stage.appendChild(view);
      }
      if (this.hasHint()) {   // (the line with the talk's time is made now: a grid laid out ahead did not know the time yet)
        const hint = view.querySelector('.talk-end-hint:not(.talk-end-time)'), spent = this.timeElement(), old = view.querySelector('.talk-end-time');
        if (old) old.remove();
        if (spent && hint) view.insertBefore(spent, hint);
      }
      const grid = view.firstChild;
      if (grid.builtFor !== built) { grid.builtFor = built; grid.scrolledToEnd = false; }   // (other slides in the talk: scrolled again)
      view.classList.toggle('is-long', !!built.layout.scrolls);
      view.classList.toggle('has-card', this.hasCard());
      view.classList.toggle('has-hint', !this.hasCard() && (this.hasHint() || this.hasTitle()));
      Array.from(grid.children).forEach(tile => { if (!built.tiles.includes(tile)) tile.remove(); });   // (the talk's slides changed since)
      this.fill(built);
      built.tiles.forEach(tile => {
        tile.classList.toggle('is-current', Number(tile.dataset.index) === state.currentIndex);
        if (tile.parentNode !== grid) grid.appendChild(tile);
      });
      if (built.layout.scrolls) grid.style.setProperty('--grid-height', built.layout.contentHeight + 'px');
      return view;
    },
    /** A scrolling grid: each tile that comes near the view gets its picture (in the next frames). */
    watchTiles(grid, built) {
      this.unwatch();
      const queue = this.queue = frameQueue(tile => this.drawTile(tile));
      this.firstTiles(built).forEach(tile => queue.add(tile));   // (the tiles in view first, in talk order: they light in that order)
      if (!built.layout.scrolls) return;
      if (typeof IntersectionObserver !== 'function') { built.tiles.forEach(tile => queue.add(tile)); return; }
      this.watch = new IntersectionObserver(entries => entries.forEach(entry => {
        if (entry.isIntersecting) { this.watch.unobserve(entry.target); queue.add(entry.target); }
      }), { root: grid, rootMargin: '300px 0px' });
      built.tiles.forEach(tile => { if (!tile.firstChild.firstChild) this.watch.observe(tile); });
    },
    /** Stops drawing and watching the tiles. */
    unwatch() {
      if (this.watch) this.watch.disconnect();
      if (this.queue) this.queue.clear();
      this.watch = this.queue = null;
    },
    /** Keys while the grid is open: the arrows move between the tiles (Left on the lit tile goes back to its slide), Enter and Space go to the focused one. True when the key is taken. */
    onKey(event) {
      const view = this.element;
      if (!view || event.ctrlKey || event.altKey || event.metaKey) return false;
      const focused = document.activeElement;
      if ((event.key === 'Enter' || event.key === ' ') && focused && focused.matches('.talk-end-card button, .phone-end button')) return true;   // (the end card's and the phone list's buttons press themselves)
      const tiles = Array.from(view.querySelectorAll('.talk-end-tile')), at = tiles.indexOf(document.activeElement);
      if (event.key === 'ArrowLeft' && (at < 0 || tiles[at].classList.contains('is-current'))) return false;   // (Left from the lit slide, where the grid opened, is Back: it closes, as PageUp and Esc do; Up moves into the grid)
      if (event.key.startsWith('Arrow')) {
        event.preventDefault();
        tiles[endGridMove(Math.max(at, 0), event.key, tiles.length, this.built ? this.built.layout.columns : tiles.length)].focus();
        return true;
      }
      if ((event.key === 'Enter' || event.key === ' ') && at >= 0) { event.preventDefault(); this.goTo(tiles[at]); return true; }
      return false;
    },
    /** Where the grid is scaled up so that `tile` fills the stage: the transform and its origin (none when the tile is the stage's size). */
    zoomOn(tile, scrolled = tile.parentNode.scrollTop) {
      const zoom = CONFIG.stage.width / parseFloat(tile.style.width);
      const left = parseFloat(tile.style.left), top = parseFloat(tile.style.top) - scrolled;   // (a scrolling grid: where the tile is in view)
      return zoom > 1 ? { origin: zoom * left / (zoom - 1) + 'px ' + zoom * top / (zoom - 1) + 'px', transform: 'scale(' + zoom + ')' } : null;
    },
    /** Shows every slide of the talk as a grid over the stage, zooming out from the last one (fading in with calm or reduced motion). */
    open() {
      if (this.element || state.currentIndex < 0) return;
      this.talkMs = presenterTimer.elapsedMs();
      transcriptKeeper.talkEnded();   // (a transcript was kept: Export subtitles… is offered)
      if (!sync.isAudience && hasPresenterView()) demoMode.forget();
      liveCamera.stopAll(!sync.isAudience);   // (the talk is over: the camera goes off, here and in the audience window, also under its hold screen)
      if (!sync.isAudience) currentScene().querySelectorAll('.fx-livescreen').forEach(el => liveScreen.stop(el));   // (and a shared screen on the last slide)
      this.paused = presenterTimer.initialized && !presenterTimer.paused;
      if (this.paused) presenterTimer.togglePause();
      const view = this.build(this.waiting);
      this.waiting = null;
      const built = this.built, grid = view.firstChild, lit = grid.querySelector('.talk-end-tile.is-current');
      if (lit) this.drawTile(lit);   // (the slide the grid zooms out of: its picture at once; the others come in the next frames)
      if (built.layout.scrolls && !grid.scrolledToEnd) grid.scrollTop = built.scrollTop;   // (a long talk: its end in view; laid out ahead when there was time, prepare)
      this.watchTiles(grid, built);
      const calm = motion.reduced || root.classList.contains('calm-motion');
      view.classList.add(calm ? 'is-fading' : 'is-zooming');
      const zoom = !calm && lit && this.zoomOn(lit, built.layout.scrolls ? built.scrollTop : 0);
      if (zoom) Object.assign(grid.style, { transformOrigin: zoom.origin, transform: zoom.transform });   // (starts as the last slide, full size: a zoom around the one point that keeps it in place)
      view.classList.remove('is-waiting');
      deck.classList.add('is-talk-end');   // (the audience bar hides: css/controls)
      this.element = view;
      if (this.phone) this.phone.remove();
      this.phoneList(built);
      void view.offsetWidth;
      view.classList.add('is-open');
      grid.style.removeProperty('transform');
      const first = lit || grid.querySelector('.talk-end-tile');
      if (first) first.focus({ preventScroll: true });   // (the arrows move from the lit slide)
      announce(ui('stage.talkEndAgain'), true);
      sendToPeer('talkend', { on: true, ms: this.talkMs, shown: curtainCall.slidesShown() });
    },
    /** Leaves the grid `view`, zooming back into `tile` (or fading out), then removes it. */
    leave(view, tile) {
      const grid = view.querySelector('.talk-end-grid');
      curtainCall.clear();   // (a card still on show does not stay over the zoom back)
      this.release(view);   // (the talk goes on at once: Next may open the grid again while this one zooms back)
      this.leaving = view;
      sendToPeer('talkend', { on: false });
      view.querySelectorAll('.talk-end-tile').forEach(other => other.classList.toggle('is-current', other === tile));
      const zoom = view.classList.contains('is-zooming') && this.zoomOn(tile);
      if (zoom) grid.style.transformOrigin = zoom.origin;
      view.classList.add('is-closing');
      let zooming = !zoom;   // (until the zoom back starts, the grid's own transition is still the opening one: its end removes nothing)
      if (zoom) {   // (a fade keeps is-open: the whole grid fades out at once)
        view.classList.remove('is-open');   // the other tiles fade out first, then the zoom starts: a tile still on show when it starts is drawn at its full scale (one long frame)
        setTimeout(() => { zooming = true; grid.style.transform = zoom.transform; }, 250);
      }
      let finished = false;
      const finish = () => { if (!finished) { finished = true; this.remove(view); } };
      view.addEventListener('transitionend', event => { if (event.target === view || (event.target === grid && zooming)) finish(); });
      setTimeout(finish, 1400);   // (no transition ran: a hidden window, or nothing to zoom)
    },
    /** Takes the grid `view` away; on the last slide the next one is laid out ahead again. */
    remove(view) {
      view.remove();
      if (!this.element || this.element === view) this.unwatch();
      if (this.leaving === view) this.leaving = null;
      this.release(view);
      if (!this.element) this.prepare();
    },
    /** The open grid `view` stops being open: the talk goes on (the presenter's clock runs again). */
    release(view) {
      if (this.element !== view) return;
      this.element = null;
      if (this.phone) { this.phone.remove(); this.phone = null; }
      deck.classList.remove('is-talk-end');
      curtainCall.clear();
      if (this.paused && presenterTimer.paused) presenterTimer.togglePause();
      this.paused = false;
      updatePresenterView();
    },
    /** A press on a tile: goes to that slide at once, under the grid (the old last slide never shows), and zooms into it (the Q&A navigator). */
    goTo(tile) {
      const view = this.element;
      if (!view) return;
      this.release(view);   // (the grid is leaving: goToSlide finds none to close, the presenter view shows the new slide)
      goToSlide(Number(tile.dataset.index));
      this.leave(view, tile);
    },
    /** Back to the last slide: true when the end was open. Back and Esc zoom back into the lit slide; `instant` (another slide chosen) removes it at once. */
    close(instant) {
      if (instant && this.leaving) this.remove(this.leaving);   // (another slide: a grid still zooming back goes at once)
      const view = this.element;
      if (!view) return false;
      if (instant) { sendToPeer('talkend', { on: false }); this.remove(view); }
      else this.leave(view, view.querySelector('.talk-end-tile.is-current') || view.querySelector('.talk-end-tile'));
      return true;
    },
  };
