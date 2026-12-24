//@ Section 11: the four drawers of the presenter view (drawerAccess: their keyboard access).
//@ uses: presenter, scrollChapterListTo, state, editor, motion, mediaCaptions, KEYS, hasEditor, keyRowHtml, escapeHtml, slideWordsHtml (from 10-timer, 02-state, 17-editor-core-editor, 05-sync, 07-components-media, 09-controls-input, 03-helpers, 04b-languages, 10b-presenter-preview)
//@ where: presenter-only
  /* ===========================================================================
     11. PRESENTER VIEW DRAWERS
     Four drawers hide at the edges of the presenter view. Chapters (C, right
     edge) and Texts (T, left edge, section 14) show a small icon tab: a drawer
     slides in while the mouse rests on its tab (after 0.4 s: a mouse that drifts
     by opens nothing) or at once on a click. Slides (G, left) and Keys (K or
     ?, right) open from the top bar of the side column. A key or a button keeps
     a drawer open; only one drawer stays open at a time.
     =========================================================================== */

  /** A drawer of the presenter view (see CSS "drawers"). onOpen runs when its key opens it. */
  function makeDrawer(selector, onOpen) {
    return {
      element() { return presenter.panel && presenter.panel.querySelector(selector); },
      /** Its key or button: keep it open (or close it again). */
      toggle() {
        const drawer = this.element();
        if (!drawer) return;
        const opens = !drawer.classList.contains('is-open');
        presenter.panel.querySelectorAll('.presenter-drawer').forEach(other => other.classList.remove('is-open'));
        drawer.classList.toggle('is-open', opens);
        if (!opens && drawer.matches(':hover')) {   // (closed by its key or button under a resting mouse: hovering must not keep it in)
          drawer.classList.add('is-hover-off');
          drawer.addEventListener('pointerleave', () => drawer.classList.remove('is-hover-off'), { once: true });
        }
        if (opens) drawer.classList.remove('is-hover-off');
        if (opens && onOpen) onOpen();
      },
      /** Closes this drawer. */
      close() {
        const drawer = this.element();
        if (drawer) drawer.classList.remove('is-open');
      },
    };
  }

  /** Esc: closes the drawer its key keeps open; true when one was open. */
  function closeOpenDrawer() {
    const open = presenter.panel && presenter.panel.querySelector('.presenter-drawer.is-open');
    if (open) open.classList.remove('is-open');
    return !!open;
  }

  /* ---- Keyboard access: a closed drawer is one Tab stop, its tab (Enter or Space opens it); what is inside is inert until it shows
     (kept open, hovered by the mouse, or a field in it has the keyboard). A mouse opens a drawer by resting on its tab, or by a click. ---- */
  const drawerAccess = {
    wasOpen: new WeakMap(),   // drawer -> kept open at the last sync
    returnTo: new WeakMap(),  // drawer -> the control that had the keyboard when its key opened it (Esc gives it back)
    byKey: new WeakSet(),     // drawers its key (G, C, T, K or ?) opened: closing gives the keyboard back to the slides, not to a button
    /** A new presenter view: every drawer follows its state from now on. */
    setUp(panel) {
      const drawers = Array.from(panel.querySelectorAll('.presenter-drawer'));
      const syncAll = () => drawers.forEach(drawer => this.sync(drawer));
      const watcher = new MutationObserver(syncAll);
      drawers.forEach(drawer => {
        watcher.observe(drawer, { attributes: true, attributeFilter: ['class'] });
        drawer.addEventListener('pointerenter', () => this.sync(drawer));
        drawer.addEventListener('pointerleave', () => requestAnimationFrame(() => this.sync(drawer)));
        drawer.addEventListener('focusin', () => this.sync(drawer));
        drawer.addEventListener('focusout', () => setTimeout(() => this.sync(drawer)));
        drawer.querySelector('.presenter-drawer-tab').addEventListener('click', () => this.toggle(drawer));   // (a click or a key keeps it open at once; a mouse resting on the tab opens it after a short wait: css presenter-glance)
      });
      panel.addEventListener('pointerdown', event => { if (!event.target.closest('.presenter-drawer, [data-drawer]')) closeOpenDrawer(); });   // (a drawer kept open closes at a press outside it, as Esc does)
      panel.addEventListener('pointerover', syncAll);   // (a finger leaves no pointerleave behind its sticky hover: a touch elsewhere closes it again)
      syncAll();
      const card = panel.querySelector('.presenter-top'), side = panel.querySelector('.presenter-side');
      if (card && typeof ResizeObserver === 'function') { const watch = new ResizeObserver(() => this.placeChapters(panel)); watch.observe(card); if (side) watch.observe(side); presenter.cleanups.push(() => watch.disconnect()); }
    },
    /** Round 303: the Chapters drawer starts under the time card, so the clock and the next cue stay in view while it is open (css presenter-routes); a low window keeps it full height. */
    placeChapters(panel) {
      const card = panel.querySelector('.presenter-top'), drawer = panel.querySelector('.chapters-drawer');
      if (!card || !drawer || !card.getClientRects().length) return;
      const parent = drawer.offsetParent || panel, box = parent.getBoundingClientRect(), top = Math.round(card.getBoundingClientRect().bottom - box.top + 8);
      const value = box.height - top >= CONFIG.presenter.chaptersMinHeight ? top + 'px' : '';
      if (drawer.style.getPropertyValue('--pv-chapters-top') !== value) { if (value) drawer.style.setProperty('--pv-chapters-top', value); else drawer.style.removeProperty('--pv-chapters-top'); }
    },
    /** Enter on a drawer's tab, its button in the top bar, or its key (`byKey`): keep it open (`intoIt`: the keyboard goes to the current slide's card or its first button), or close it. */
    toggle(drawer, intoIt, byKey) {
      if (!drawer) return;
      if (byKey) this.byKey.add(drawer); else this.byKey.delete(drawer);
      const drawers = { 'chapters-drawer': chapterDrawer, 'keys-drawer': keysDrawer, 'slides-drawer': slidesDrawer, 'texts-drawer': textsDrawer };
      const kind = Object.keys(drawers).find(name => drawer.classList.contains(name));
      const from = document.activeElement;
      if (kind) drawers[kind].toggle();
      if (byKey && drawer.classList.contains('is-open') && from && from !== document.body && !drawer.contains(from)) this.returnTo.set(drawer, from); else if (!drawer.classList.contains('is-open')) setTimeout(() => this.returnTo.delete(drawer), 50);
      if (intoIt && drawer.classList.contains('is-open')) setTimeout(() => {
        this.sync(drawer);
        const first = Array.from(drawer.querySelectorAll('.slide-card.is-current, button.is-current')).find(item => item.getClientRects().length) || Array.from(drawer.querySelectorAll('button, input, textarea, select')).find(item => item.getClientRects().length && !item.matches('.presenter-drawer-tab, .presenter-sheet-close'));
        if (first) first.focus({ preventScroll: true });
      });
    },
    /** The buttons that open `drawer`: its edge tab while it shows, else its button in the top bar. */
    opener(drawer) {
      const tab = drawer.querySelector('.presenter-drawer-tab');
      if (!presenter.panel) return null;
      if (tab && tab.getClientRects().length) return tab;
      return Array.from(presenter.panel.querySelectorAll('.presenter-head [data-drawer]')).find(button => drawer.classList.contains(button.dataset.drawer) && button.getClientRects().length) || null;
    },
    /** Inert contents while the drawer is closed, aria-expanded on its tab and top-bar button; a drawer the keyboard closes (Esc, its key) gives the keyboard back to its opener. */
    sync(drawer) {
      if (!presenter.panel) return;   // (the presenter view closed while a late focusout was waiting)
      const tab = drawer.querySelector('.presenter-drawer-tab'), open = drawer.classList.contains('is-open');
      const inside = () => !!document.activeElement && drawer.contains(document.activeElement) && document.activeElement !== tab;
      if (this.wasOpen.get(drawer) && !open && inside() && !drawer.matches(':hover')) { const back = this.returnTo.get(drawer), opener = this.byKey.has(drawer) ? (back && back.isConnected && back.getClientRects().length ? back : null) : this.opener(drawer); if (opener) opener.focus({ preventScroll: true }); else document.activeElement.blur(); }   // (opened by its key: the control that had the keyboard gets it back, else Space and the arrows go to the slides again)
      this.wasOpen.set(drawer, open);
      const focused = inside(), shown = open || focused || drawer.matches(':hover:not(.is-hover-off)');
      drawer.classList.toggle('is-focused', focused);
      if (tab) tab.setAttribute('aria-expanded', String(open));
      presenter.panel.querySelectorAll('.presenter-head [data-drawer]').forEach(button => { if (drawer.classList.contains(button.dataset.drawer)) button.setAttribute('aria-expanded', String(open)); });
      Array.from(drawer.children).forEach(child => { if (child !== tab) child.inert = !shown; });
    },
  };

  /* ---- Chapters (right edge, icon tab): the list is built in buildPresenterPanel ---- */
  const chapterDrawer = makeDrawer('.chapters-drawer', () => scrollChapterListTo(state.currentIndex));

  /* ---- Keys (right, from the top bar): what each key does ----
     The keys come from KEYS (section 9), the texts from the interface texts ("keys.<action>").
     A new KEYS action needs a row here (the console warns when one is missing). */
  const keysDrawer = makeDrawer('.keys-drawer');
  const KEY_HELP = ['next', 'back', 'blank', 'white', 'spotlight', 'laser', 'pen', 'highlighter', 'wipeInk', 'camera', 'demo', 'zoom', 'bigger', 'smaller', 'captionSmaller', 'captionBigger', 'exitPresenter', 'chapters', 'keyList',
    'slideGrid', 'texts', 'search', 'notebook', 'bookmark', 'editor', 'settings', 'presenter', 'startShow', 'fullscreen', 'first', 'last', 'goToNumber', 'motion', 'mediaCaptions', 'mediaPlay', 'chaptersShift', 'hold', 'describe', 'listen'];

  const PRESENTER_KEYLESS = ['notebook', 'bookmark', 'readAloud', 'goTo'];   // (keys that do nothing in the presenter view: the viewer's notebook and bookmark, Read aloud (readAloudKeyWorks) and Go to… (goToBox.available): not listed there)

  /** Keys drawer: shows the last key pressed, so you can see what a remote's buttons send. */
  function showLastKey(event) {
    const box = presenter.panel && presenter.panel.querySelector('.presenter-last-key kbd');
    if (!box) return;
    // Shift is left out for typed characters: "?" rather than "Shift+?"
    const modifierNames = event.key.length === 1 ? ['Control', 'Alt', 'Meta'] : ['Control', 'Alt', 'Shift', 'Meta'];
    const modifiers = modifierNames.filter(name => event.getModifierState && event.getModifierState(name) && event.key !== name);
    box.textContent = modifiers.concat(event.key).map(keyLabel).join('+');   // (as on the keycaps of the list: capitals, Space, Ctrl)
  }

  /** The rows of the Keys drawer: every action with its keys, and the mouse wheel. */
  function keyListHtml() {
    const missing = Object.keys(KEYS).filter(action => !KEY_HELP.includes(action) && !PRESENTER_KEYLESS.includes(action) && action !== 'stop');   // (stop: the viewer's list only; a key the presenter view leaves off needs no row)
    if (missing.length) console.warn('KEY_HELP has no row for: ' + missing.join(', '));   // add a row so the Keys drawer lists it
    const rows = KEY_HELP.filter(action => (action !== 'editor' || hasEditor()) && !PRESENTER_KEYLESS.includes(action)).map(keyRowHtml);   // a copy without the editor: no E row
    rows.push('<div><span>' + escapeHtml(ui('keys.wheel')) + '</span><span class="keys-list"><kbd>' + escapeHtml(ui('keys.mouseWheel')) + '</kbd></span></div>');
    return rows.join('');
  }

  /* ---- Slides (left, from the top bar): every slide as a small picture; a click goes there ----
     The pictures are still copies (like the next-slide preview); each is made when its card scrolls near (a deck of
     300 slides opens the drawer at once), and again after a text change. Backup slides have their own heading. */
  /* ---- The Texts drawer (left edge, icon tab): its editor is section 14 ---- */
  const textsDrawer = makeDrawer('.texts-drawer', () => textEditor.render());

  const slidesDrawer = Object.assign(makeDrawer('.slides-drawer', () => { slidesDrawer.render(); slidesDrawer.markCurrent(true); }), {
    isDrawn: false,
    pictureWatch: null,   // IntersectionObserver: a card that comes near the drawer's view gets its picture

    /** A new presenter view: the drawer's columns, and its pictures drawn when the pointer comes near. */
    setUp(panel) {
      this.isDrawn = false;
      const drawer = panel.querySelector('.slides-drawer');
      drawer.style.setProperty('--slide-grid-columns', CONFIG.slideGrid.columns);
      drawer.addEventListener('pointerenter', () => this.render());   // hovering the tab opens it: draw it then
      drawer.querySelector('.slide-grid').addEventListener('keydown', event => this.onKey(event));
    },
    /** The arrows, Home and End move between the pictures (never the slide the audience sees); Enter or Space on one goes there. */
    onKey(event) {
      const columns = getComputedStyle(event.currentTarget).gridTemplateColumns.split(' ').length || CONFIG.slideGrid.columns;   // (the columns now: three on a phone)
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[event.key];
      const press = event.key === 'Enter' || event.key === ' ';
      if (!step && !press && event.key !== 'Home' && event.key !== 'End') return;
      const cards = Array.from(presenter.panel.querySelectorAll('.slide-card')), at = cards.indexOf(event.target.closest('.slide-card'));
      if (at < 0) return;
      event.preventDefault();
      event.stopPropagation();
      if (press) { cards[at].click(); return; }
      const to = event.key === 'Home' ? 0 : event.key === 'End' ? cards.length - 1 : clamp(at + step, 0, cards.length - 1);
      cards[to].focus();
    },
    /** Draws the pictures if they are not there yet (or are out of date). */
    render() {
      const grid = presenter.panel && presenter.panel.querySelector('.slide-grid');
      if (!grid || this.isDrawn) return;
      this.isDrawn = true;
      grid.innerHTML = '';
      if (this.pictureWatch) this.pictureWatch.disconnect();
      const queue = frameQueue(picture => this.drawPicture(picture));
      this.pictureWatch = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => entries.forEach(entry => {
        if (entry.isIntersecting) { this.pictureWatch.unobserve(entry.target); queue.add(entry.target); }   // (drawn a few in each frame: the drawer slides in smoothly)
      }), { root: grid, rootMargin: '300px 0px' }) : null;
      let leftOutShown = false;
      talkRoutes.listOrder().forEach(index => {   // (a route: its slides first, then the ones it leaves out, then the backup slides)
        const scene = scenes[index];
        if (talkRoutes.isLeftOut(index) && !leftOutShown) {
          leftOutShown = true;
          const heading = document.createElement('div');
          heading.className = 'slide-grid-heading';
          heading.textContent = ui('route.leftOutHeading');
          grid.appendChild(heading);
        }
        if (index === mainSlideCount) {
          const heading = document.createElement('div');
          heading.className = 'slide-grid-heading';
          heading.textContent = ui('slides.backupHeading');
          grid.appendChild(heading);
        }
        const card = document.createElement('button');
        card.className = 'slide-card';
        card.classList.toggle('is-off-route', talkRoutes.isLeftOut(index));
        card.dataset.index = index;
        const picture = document.createElement('div');
        picture.className = 'slide-card-picture still-slide';
        const pictureStage = document.createElement('div');
        pictureStage.className = 'slide-card-stage';
        pictureStage.dataset.slide = scene.dataset.name;
        picture.appendChild(pictureStage);
        const caption = document.createElement('span');
        caption.className = 'slide-card-caption';
        caption.innerHTML = '<b>' + escapeHtml(slideNumberText(index)) + '</b>' + slideWordsHtml(slideHeadingOf(scene));   // (the heading in the slides' language)
        card.append(picture, caption);
        card.addEventListener('click', () => {
          card.blur();
          slidesDrawer.close();
          goToSlide(index);
        });
        grid.appendChild(card);
        if (this.pictureWatch) this.pictureWatch.observe(picture); else this.drawPicture(picture);
      });
      this.rescale();
      this.markCurrent(true);
    },
    /** The still copy in one card's picture, made once. */
    drawPicture(picture) {
      const pictureStage = picture.firstChild;
      if (!picture.isConnected || !pictureStage || pictureStage.firstChild) return;
      const index = Number(picture.parentElement.dataset.index);
      const copy = makeStillCopy(index);
      if (scenes[index].hasAttribute('data-end-state')) copy.classList.add('is-finished');
      pictureStage.appendChild(copy);
    },
    /** Each picture is a 1600 x 900 slide, scaled down to the width of its card (all cards are as wide: one is measured, --card-scale). */
    rescale() {
      const grid = presenter.panel && presenter.panel.querySelector('.slide-grid'), picture = grid && grid.querySelector('.slide-card-picture');
      if (picture && picture.clientWidth) grid.style.setProperty('--card-scale', picture.clientWidth / CONFIG.stage.width);
    },
    /** Marks the picture of the slide on show; `centre`: the drawer opens, so its list scrolls that picture to the middle. */
    markCurrent(centre) {
      if (!presenter.panel || !this.isDrawn) return;
      let current = null;
      presenter.panel.querySelectorAll('.slide-card').forEach(card => {
        const isCurrent = Number(card.dataset.index) === state.currentIndex;
        card.classList.toggle('is-current', isCurrent);
        if (isCurrent) current = card;
      });
      const grid = current && current.parentElement;
      if (!centre || !grid) return;
      const box = current.getBoundingClientRect(), view = grid.getBoundingClientRect();
      grid.scrollTop += box.top - view.top - (grid.clientHeight - box.height) / 2;
    },
    /** A text changed: draw the pictures again the next time the drawer opens. */
    markOutOfDate() { this.isDrawn = false; if (this.pictureWatch) this.pictureWatch.disconnect(); this.pictureWatch = null; },
  });
