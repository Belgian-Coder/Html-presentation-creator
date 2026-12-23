//@ Section 13: Settings › Quick (round 253): quickTilesFor, quickTilesOrdered, quickGridMove and settingsQuick, the first page of Settings: tiles like a control centre (QUICK_TILES), each a switch on its card's own input or a press that opens its card, and All settings.
//@ uses: talkRoutes, QUICK_TILES, SETTINGS_STATES, settingsPanel, captionsState, switchState, byId, ui, uiIcon, escapeHtml, hasPresenterView, deck, phoneView, readAloud, audienceNotebook, colorSettings, themeLibrary, calmMotion, runSafely, CONFIG (from 13-settings-panel, 03-helpers, 04-texts, 03b-icons, 02-state, 16c-phone-view, 16c-read-aloud, 16c-notebook, 13-themes, 05-sync, 01-config)
//@ where: shared
  /** The tiles of `tiles` (QUICK_TILES) to show: those for the presenter's file (`presenter` true) or for a copy for viewing, less the ids in `missing` (a card or button this copy or browser has not). */
  function quickTilesFor(tiles, presenter, missing = []) {
    return tiles.filter(([id, , , who]) => (who === 'both' || (who === 'presenter') === presenter) && !missing.includes(id));
  }
  /** The tiles in the order they are drawn on a grid of `columns` columns, so the screen's reading order is the order of the page (round 254: no dense packing): a tile that `span` says is two columns wide and would not fit at the end of a row lets the next tile that fits go first. */
  function quickTilesOrdered(tiles, columns, span) {
    const rest = tiles.slice(), out = [], width = tile => Math.min(span(tile), Math.max(1, columns));
    let column = 0;
    while (rest.length) {
      const fits = rest.findIndex(tile => column + width(tile) <= columns);
      const [tile] = rest.splice(fits > 0 && column + width(rest[0]) > columns ? fits : 0, 1);
      if (column + width(tile) > columns) column = 0;   // (nothing fits there: the row ends early)
      out.push(tile);
      column = (column + width(tile)) % Math.max(1, columns);
    }
    return out;
  }
  /** Where an arrow key takes the keyboard in a grid of controls (`boxes`: their places { x (the middle), top, bottom } in order; `at`: the one with the keyboard): Left and Right go along the order round the ends, Up and Down to the control of the nearest row wholly above or below whose middle is nearest (none there: it stays), Home and End to the first and last. */
  function quickGridMove(boxes, at, key) {
    const count = boxes.length;
    if (!count) return -1;
    if (key === 'Home') return 0;
    if (key === 'End') return count - 1;
    if (key === 'ArrowRight' || key === 'ArrowLeft') return (at + (key === 'ArrowRight' ? 1 : -1) + count) % count;
    const here = boxes[at], down = key === 'ArrowDown';
    const beyond = boxes.map((box, index) => ({ index, gap: down ? box.top - here.bottom : here.top - box.bottom, dx: Math.abs(box.x - here.x) })).filter(item => item.gap >= -4);   // (-4 px: the tiles of two rows may touch)
    if (!beyond.length) return at;
    const row = Math.min(...beyond.map(item => item.gap));
    return beyond.filter(item => item.gap <= row + 24).sort((a, b) => a.dx - b.dx)[0].index;   // (the nearest row: a tile of choices is taller, its buttons lower)
  }

  /** Round 301: the hint lines of tiles that have no state (a roomy window shows them, so no tile is hollow). */
  const QUICK_HINTS = ['settings.quickRehearseHint', 'settings.quickTechHint', 'settings.quickPrintHint'];
  const settingsQuick = {
    shown: null,   // the ids of the tiles drawn now, joined (render makes them again when the set changes)
    drawnColumns: 0,   // the columns of the grid they were ordered for (quickTilesOrdered)

    /** Wires the page once: a press on a tile acts (press), the arrows move the keyboard along the tiles (each tile is a Tab stop too), All settings goes on to the first page. */
    build() {
      const box = byId('quickTiles');
      box.addEventListener('click', event => { const button = event.target.closest('button[data-quick]'); if (button) this.press(button); });
      box.addEventListener('keydown', event => {
        const buttons = this.buttons(), at = buttons.indexOf(document.activeElement);
        if (at < 0 || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        const boxes = buttons.map(button => { const r = button.getBoundingClientRect(); return { x: r.left + r.width / 2, top: r.top, bottom: r.bottom }; });
        buttons[quickGridMove(boxes, at, event.key)].focus();
      });
      if (window.ResizeObserver) new ResizeObserver(() => { if (!this.shown) return; if (this.columns() !== this.drawnColumns) this.render(); else this.fillLast(); }).observe(box);   // (round 254: a wider or narrower grid orders the tiles again, so the eye and the arrows meet them in one order)
      byId('btnQuickAll').addEventListener('click', () => {
        settingsPanel.showAllPages = true;   // (a phone's viewer copy: the folded tabs come out)
        settingsPanel.renderNav();
        const tab = Array.from(byId('settingsNav').children).find(button => !button.hidden && button.dataset.page !== 'quick');
        if (!tab) return;
        settingsPanel.showPage(tab.dataset.page);
        tab.focus();   // (the keyboard on the page list: the arrows go on through the pages)
      });
    },
    /** The buttons of the tiles, in order, All settings last. */
    buttons() { return Array.from(byId('quickTiles').querySelectorAll('button[data-quick], .quick-all')).filter(button => button.getClientRects().length); },   // (a phone lying down hides All settings: its page list is beside)
    /** The number of columns of the tiles' grid now (2 while it is not on screen). */
    columns() { const box = byId('quickTiles'), list = box && box.getClientRects().length ? getComputedStyle(box).gridTemplateColumns : ''; return list && list !== 'none' ? list.trim().split(/\s+/).length : 2; },
    /** Every tile is a Tab stop, in the order the eye meets them (round 295); the arrows go along them too. */
    tabStops() {
      byId('quickTiles').querySelectorAll('button[data-quick], .quick-all').forEach(button => { button.tabIndex = 0; });
    },
    /** The last tile of the grid takes the empty places of the last row (round 295: no lone half tile, no gap beside it): measured from where it stands, with its own span taken off first. */
    fillLast() {
      const box = byId('quickTiles');
      if (!box || !box.getClientRects().length) return;
      const items = Array.from(box.children).filter(item => item.getClientRects().length);
      let last = items[items.length - 1];
      if (last && last.classList.contains('quick-all') && items.length > 1) last = items[items.length - 2];   // (All settings takes the whole row itself: the tile before it fills the row above)
      items.forEach(item => item.style.removeProperty('grid-column'));
      const tracks = getComputedStyle(box).gridTemplateColumns.trim().split(/\s+/).map(parseFloat), gap = parseFloat(getComputedStyle(box).columnGap) || 0;
      if (!last || tracks.length < 2 || tracks.some(Number.isNaN)) return;
      const inside = last.offsetParent === box ? last.offsetLeft : last.offsetLeft - box.offsetLeft - box.clientLeft, left = inside - parseFloat(getComputedStyle(box).paddingLeft || 0);   // (layout offsets: the card's opening animation scales the rectangles)
      let start = 0, at = 0;
      for (; at < tracks.length - 1 && start + tracks[at] + gap <= left + 1; at++) start += tracks[at] + gap;
      if (tracks.length - at > 1) last.style.gridColumn = 'span ' + (tracks.length - at);
    },
    /** The tiles this copy shows: a card or button that is not here (a file without languages, a browser without speech, words that are not under the slide) leaves its tile out. */
    tiles() {
      const missing = [], notes = byId('btnOpenNotes');
      if (byId('languageSection').hidden) missing.push('language');
      if (byId('routeSection').hidden) missing.push('version');   // (round 304: no talk versions in this file: no tile)
      if (!deck.classList.contains('is-phone-view') && !deck.classList.contains('is-zoom-reading')) missing.push('size');
      if (byId('speechRow').hidden) missing.push('readAloud');
      if (!notes || notes.hidden) missing.push('notes');
      if (deck.classList.contains('is-phone-view') && !deck.classList.contains('is-zoom-reading')) missing.push('reading');   // (round 254: an upright phone shows the words under the slide already; Live captions take its place)
      return quickTilesOrdered(quickTilesFor(QUICK_TILES, hasPresenterView(), missing), this.columns(), tile => (tile[4] === 'theme' ? 2 : 1));
    },
    /** Draws the tiles when the set changed (the keyboard stays on its tile), then their states. */
    render() {
      const box = byId('quickTiles');
      if (!box) return;
      const tiles = this.tiles(), ids = tiles.map(tile => tile[0]).join(' ');
      this.drawnColumns = this.columns();
      if (ids !== this.shown) {
        const all = byId('btnQuickAll'), held = box.contains(document.activeElement) ? document.activeElement.dataset.quick || 'all' : '';
        box.innerHTML = tiles.map(tile => this.tileHtml(tile)).join('');
        box.append(all);   // (All settings is the last tile: it fills the row's empty place, and the page fits a phone with an Undo message under it)
        this.shown = ids;
        const again = held === 'all' ? all : held && box.querySelector('[data-quick="' + held + '"]');
        this.tabStops();
        if (again) again.focus({ preventScroll: true });
      }
      this.paint();
      this.fillLast();
    },
    /** The HTML of one tile: its picture, name and state; a tile of several choices (Theme, Size of the words) is a group with a button for each. */
    tileHtml([id, icon, key, , kind]) {
      const more = id === 'language' ? '<span class="sr-only"> ' + escapeHtml(ui('settings.quickLanguageMore').replace(/^\S+\s*/, '')) + '</span>' : '';   // (round 255: "Language of the slides" for a screen reader and the tooltip, never the interface's; one line on a small phone)
      const head = uiIcon(icon) + '<span class="quick-name">' + escapeHtml(ui(key)) + more + '</span><span class="quick-state" data-state="' + id + '"></span>';
      if (kind === 'theme' || kind === 'size') {
        const choices = kind === 'theme'
          ? [['auto', '', 'phone.comfortAuto'], ['light', 'sun', 'phone.comfortLight'], ['dark', 'moon', 'phone.comfortDark']].map(([mode, picture, name]) => '<button type="button" data-quick="theme-' + mode + '" aria-pressed="false">' + (picture ? uiIcon(picture) : '') + '<span>' + escapeHtml(ui(name)) + '</span></button>').join('')
          : [['-1', 'A−', 'phone.textSmaller'], ['1', 'A+', 'phone.textBigger']].map(([way, text, name]) => '<button type="button" data-quick="size' + way + '" aria-label="' + escapeHtml(ui(name)) + '"><span aria-hidden="true">' + text + '</span></button>').join('<span class="quick-sample" aria-hidden="true">Aa</span>');   // (round 254: a sample of the words between A− and A+, at their size: the words themselves are under the sheet)
        return '<div class="quick-tile is-choices is-' + kind + (kind === 'theme' ? ' is-wide' : '') + '" role="group" aria-labelledby="quickName-' + id + '"><span class="quick-head" id="quickName-' + id + '">' + head + '</span><span class="quick-choices">' + choices + '</span></div>';
      }
      return '<button type="button" class="quick-tile" data-quick="' + id + '"' + (kind === 'switch' || kind === 'easy' ? ' role="switch" aria-checked="false"' : '') + (id === 'language' ? ' title="' + escapeHtml(ui('settings.quickLanguageMore')) + '"' : '') + '><span class="quick-head">' + head + '</span></button>';
    },
    /** The words under each tile's name, by tile id ('' says nothing). */
    stateOf(id) {
      const first = key => (SETTINGS_STATES[key]() || [''])[0];
      switch (id) {
        case 'language': return first('lang.heading').replace(/\s*\([^)]*\)$/, '');   // (round 254: "English", not "English (original)": one line on a small phone; the card says the rest)
        case 'version': return talkRoutes.active ? talkRoutes.activeName() : ui('route.allSlides');
        case 'captions': return captionsState()[0];
        case 'theme': return this.easyOn() ? ui('settings.quickThemeEasy', { theme: themeLibrary.labelOf('High contrast') }) : first('settings.themeHeading');   // (round 254: Easy reading's own colours, not "Custom")
        case 'size': return Math.round(phoneView.textScale() * 100) + ' %';
        case 'easy': return ui(this.easyOn() ? 'settings.stateOn' : 'settings.stateOff');
        case 'calm': return byId('calmMotion').disabled && byId('calmMotion').checked ? ui('settings.stateOnDevice') : switchState('calmMotion');   // (held on by the device: the tile is no switch, so it says why)
        case 'length': return first('settings.timesHeading');
        case 'readAloud': return readAloud.on() ? ui('settings.stateOn') : '';
        case 'notes': { const count = audienceNotebook.available() ? audienceNotebook.items().length : 0; return count ? ui('settings.stateKept', { count }) : ''; }
        case 'rehearse': return first('rehearse.heading') || ui('settings.quickRehearseHint');   // (round 301: a line under every tile's name, never a hollow tile)
        case 'tech': return ui('settings.quickTechHint');
        case 'print': return ui('settings.quickPrintHint');
        default: return '';
      }
    },
    /** Easy reading is on: it set the High contrast theme and Calm motion, and both are still so (round 255: the same picked by hand is not Easy reading). */
    easyOn() { return !!storage.read(CONFIG.storageKeys.easyReading) && calmMotion.isOn() && colorSettings.activeThemeName() === 'High contrast'; },
    /** The tiles show the states now: the words, each switch on or off (Live captions that cannot turn on here open their card instead), the colours chosen and A− / A+ off at the ends. */
    paint() {
      const box = byId('quickTiles');
      if (!box || !this.shown) return;
      box.querySelectorAll('[data-state]').forEach(place => { place.textContent = runSafely('quick state', () => this.stateOf(place.dataset.state)) || ''; place.classList.toggle('is-hint', QUICK_HINTS.some(key => place.textContent === ui(key))); });   // (a hint, not a state: only a roomy window shows it, css settings-quick)
      box.querySelectorAll('[data-quick="captions"], [data-quick="calm"]').forEach(button => {
        const input = byId(button.dataset.quick === 'calm' ? 'calmMotion' : 'captionsOn'), usable = !input.disabled && !(button.dataset.quick === 'captions' && captionsState()[1]);
        if (usable) { button.setAttribute('role', 'switch'); button.setAttribute('aria-checked', String(input.checked)); } else { button.removeAttribute('role'); button.removeAttribute('aria-checked'); }
        button.querySelector('.quick-state').toggleAttribute('aria-hidden', usable);   // (a switch says On or Off itself)
        button.classList.toggle('is-on', usable && input.checked);
        button.classList.toggle('is-attention', !!(button.dataset.quick === 'captions' && captionsState()[1]));
      });
      const mode = phoneView.comfortMode(), scale = phoneView.textScale();
      const easy = this.easyOn();
      box.querySelectorAll('[data-quick^="theme-"]').forEach(button => button.setAttribute('aria-pressed', String(!easy && button.dataset.quick === 'theme-' + mode)));   // (Easy reading's High contrast is none of Auto, Light or Dark)
      box.querySelectorAll('.quick-sample').forEach(sample => { sample.style.fontSize = scale + 'rem'; });
      box.querySelectorAll('[data-quick^="size"]').forEach(button => { const off = button.dataset.quick === 'size1' ? scale >= CONFIG.phoneText.maxScale : scale <= CONFIG.phoneText.minScale; if (off) button.setAttribute('aria-disabled', 'true'); else button.removeAttribute('aria-disabled'); });
      const easyTile = box.querySelector('[data-quick="easy"]');
      if (easyTile) { easyTile.classList.toggle('is-on', easy); easyTile.setAttribute('aria-checked', String(easy)); easyTile.querySelector('.quick-state').setAttribute('aria-hidden', 'true'); }   // (round 255: a switch, on and off, as the others)
    },
    /** A press on a tile: a switch turns its card's input (with the card's Undo message), Theme and Size change at once, Easy reading turns on and off, a button tile presses its button, the others open their card. */
    press(button) {
      const name = button.dataset.quick, panel = settingsPanel;
      if (name.startsWith('theme-')) {
        if (colorSettings.hasOverrides() && !askToConfirm(ui('confirm.switchThemeLosesColours', { name: button.textContent.trim() }))) return;
        const before = panel.themeState();
        phoneView.useComfort(name.slice(6));
        panel.render();
        panel.undoToast(ui('settings.undoChanged', { name: ui('settings.themeHeading'), value: button.textContent.trim() }), () => panel.putThemeState(before));
        return;
      }
      if (name.startsWith('size')) { if (!button.hasAttribute('aria-disabled')) phoneView.stepTextScale(Number(name.slice(4))); this.paint(); return; }
      const [, , , , kind, target] = QUICK_TILES.find(tile => tile[0] === name);
      if (kind === 'switch' && button.getAttribute('role') === 'switch') {
        const input = byId(target);
        panel.undoBefore.set(input, input.checked);   // (the value before: the change gets its Undo message, as in the card)
        input.click();
        this.paint();
        return;
      }
      if (kind === 'easy') { if (this.easyOn()) panel.easyReadingOff(); else panel.easyReading(); return; }
      if (kind === 'button') { byId(target).click(); return; }
      if (kind === 'switch') { panel.reveal(byId(target).closest('section')); return; }   // (a switch that cannot turn here opens its own card: Calm motion held on by the system opens Calm motion, round 253)
      panel.reveal(panel.headOf(target));
    },
  };
