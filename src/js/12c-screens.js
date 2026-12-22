//@ Section 12c: screenPlacement (two screens through the Window Management API, the Screens dialog, Identify, the window for screen sharing) and its pure helpers.
//@ uses: storage, CONFIG, sync, peerWindow, postToWindow, MESSAGE_SOURCE, SYNC_ORIGIN, extraWindows, WINDOW_KINDS, audienceConnection, audienceUrl, showPresenterView, showToast, ui, modalWindow, applyInterfaceTexts, deck, escapeHtml, shareWindowPlan (from 03-helpers, 01-config, 05-sync, 12c-extra-windows, 12-checks, 03c-interface, 09-controls-modal, 04-texts, 02-state, 21-audience-window, 10b-presenter-preview)
//@ where: presenter-only
  /* ---- Two screens (Window Management API: Chrome and Edge on a computer) ----
     The presenting window reads the screens (window.getScreenDetails, after the browser asked once) and opens the audience window
     on the projector: left/top/width/height of window.open in screen coordinates. Full screen needs a click: the Full screen button
     of the toast or of the Screens dialog passes its click to the audience window (postMessage with delegate: 'fullscreen'); without
     it the audience window shows its "press F" hint. The choice is kept per screen name (CONFIG.storageKeys.screens: kind -> name),
     so the next talk on the same projector goes there by itself. A screen plugged out or in during the talk (screenschange): a calm
     note, and the slides go back when the projector comes back. The extra windows (confidence monitor, teleprompter, overlay...)
     can be sent to a screen too. Without the API (another browser, or not allowed): today's behaviour and a short hint.
     The window for screen sharing (Teams, Zoom): the audience window on a part of THIS screen, its inside exactly 16:9 (the audience
     window works out its own frame: shareWindowPlan, section 21), without controls, titled so it is easy to pick. Nothing is saved
     in the file. */

  /** A screen's room for a window (left, top, width, height in screen coordinates; the taskbar's room left out where the browser says). */
  function screenRect(screen) {
    const pick = (a, b) => (typeof a === 'number' ? a : typeof b === 'number' ? b : 0);
    return { left: pick(screen.availLeft, screen.left), top: pick(screen.availTop, screen.top), width: pick(screen.availWidth, screen.width), height: pick(screen.availHeight, screen.height) };
  }

  /** The window features of window.open for a window at rect (width and height are the inside of the window). */
  function screenWindowFeatures(rect) {
    return 'popup,left=' + Math.round(rect.left) + ',top=' + Math.round(rect.top) + ',width=' + Math.round(rect.width) + ',height=' + Math.round(rect.height);
  }

  /** One name per screen, each different: its label, or fallback(number); a second screen with the same label gets " (2)". */
  function screenNames(screens, fallback) {
    const counts = {};
    return screens.map((screen, index) => {
      const base = String(screen.label || '').trim() || fallback(index + 1);
      counts[base] = (counts[base] || 0) + 1;
      return counts[base] > 1 ? base + ' (' + counts[base] + ')' : base;
    });
  }

  /** The screen for the slides: the remembered name when that screen is there, else the first other screen than `current` (an external one first); -1 for none. */
  function chooseScreen(names, screens, current, remembered) {
    if (remembered && names.includes(remembered)) return names.indexOf(remembered);
    const others = screens.map((screen, index) => index).filter(index => index !== current);
    const external = others.find(index => screens[index].isInternal === false);
    return external !== undefined ? external : others.length ? others[0] : -1;
  }

  /** What a change of the screens means for a window kept on the screen `name`: 'back', 'gone' or '' (nothing for it). */
  function screenChange(before, after, name) {
    if (!name) return '';
    const was = before.includes(name), is = after.includes(name);
    return was === is ? '' : is ? 'back' : 'gone';
  }

  /** The part of a screen's room `area` that a preset of the window for screen sharing takes (custom: { left, top, width } inside the area). */
  function shareRegion(preset, area, custom) {
    if (preset === 'full') return Object.assign({}, area);
    if (preset === 'left') return { left: area.left, top: area.top, width: Math.floor(area.width / 2), height: area.height };
    if (preset === 'custom' && custom) {
      const left = Math.max(0, Math.min(area.width - 160, Math.round(custom.left) || 0)), top = Math.max(0, Math.min(area.height - 90, Math.round(custom.top) || 0));
      const width = Math.max(160, Math.min(area.width - left, Math.round(custom.width) || area.width));
      return { left: area.left + left, top: area.top + top, width, height: area.height - top };
    }
    return { left: area.left, top: area.top, width: Math.floor(area.width / 2), height: Math.floor(area.height / 2) };
  }

  const SHARE_PRESETS = ['quarter', 'left', 'full', 'custom'];

  /** The slide's size in device pixels in the window for screen sharing of `preset` on `area` (ratio: device pixels per CSS pixel). */
  function sharePixels(preset, area, ratio, custom) {
    const plan = shareWindowPlan(shareRegion(preset, area, custom), CONFIG.screens.popupFrame, ratio);
    return { width: Math.round(plan.width * ratio), height: Math.round(plan.height * ratio) };
  }

  /** The preset when none was chosen: the smallest that shows the slide at 720p or more (CONFIG.screens.shareMinHeight), else full screen. */
  function defaultSharePreset(area, ratio) {
    return ['quarter', 'left'].find(preset => sharePixels(preset, area, ratio).height >= CONFIG.screens.shareMinHeight) || 'full';
  }

  const screenPlacement = {
    details: null,        // the browser's ScreenDetails, once allowed
    names: [],            // the names of its screens (screenNames)
    status: '',           // 'unsupported', 'prompt', 'granted' or 'denied'
    hinted: false,        // the offer or the hint was shown in this page
    dragHint: false,      // the hint "drag the slides window to the projector" stands in the presenter's check row (until the audience is full screen)
    placeOnHello: -1,     // the screen the audience window goes to when it says hello (it opened before the screens were read)
    shareOnHello: false,  // the audience window is the window for screen sharing: its size again after a hello (it was opened, or reloaded)
    placed: {},           // kind ('audience', 'confidence', ...) -> the screen name it was sent to in this page
    dialog: null,
    watching: false,

    /** True when the browser can list the screens. */
    supported() { return typeof window.getScreenDetails === 'function'; },
    /** The browser's answer for window management: 'unsupported', 'prompt', 'granted' or 'denied'. */
    async permission() {
      if (!this.supported()) return 'unsupported';
      if (!navigator.permissions || !navigator.permissions.query) return 'prompt';
      for (const name of ['window-management', 'window-placement']) {   // (the older name of Chrome 100 to 110)
        try { return (await navigator.permissions.query({ name })).state; } catch (e) { /* the other name */ }
      }
      return 'prompt';
    },
    /** Reads the screens; ask: the browser may ask the person (needs a click). True when they could be read. */
    async load(ask) {
      if (this.details) { this.names = this.readNames(); return true; }
      this.status = await this.permission();
      if (this.status === 'unsupported' || this.status === 'denied' || (this.status === 'prompt' && !ask)) return false;
      try { this.details = await window.getScreenDetails(); } catch (e) { this.status = 'denied'; return false; }
      this.status = 'granted';
      this.names = this.readNames();
      this.details.addEventListener('screenschange', () => this.onScreensChange());
      return true;
    },
    /** Presenting window, at start: the screens when the browser already allows it, and a watch on a second screen plugged in. */
    start() {
      if (sync.isAudience || !this.supported()) return;
      this.load(false).then(() => this.renderDialog()).catch(() => {});
      if (this.watching || !window.screen.addEventListener) return;
      this.watching = true;
      window.screen.addEventListener('change', () => { if (!this.details && window.screen.isExtended && peerWindow()) this.offer(); });   // (not allowed yet: offer it)
    },
    /** The names of the screens. */
    readNames() { return screenNames(this.details.screens, number => ui('screens.fallbackName', { number })); },
    /** The index of the screen of this window. */
    currentIndex() { return this.details ? this.details.screens.indexOf(this.details.currentScreen) : -1; },
    /** The remembered screen choices. */
    remembered() { return storage.read(CONFIG.storageKeys.screens) || {}; },
    /** Keeps the screen of a kind of window ('' is the audience window) in this browser. */
    remember(view, name) {
      const all = Object.assign({}, this.remembered());
      if (name) all[view || 'audience'] = name; else if (view) delete all[view]; else all.audience = '';   // ('' for the audience window: leave it where it is)
      storage.write(CONFIG.storageKeys.screens, all);
    },
    /** The screen a window of `view` goes on ('' the audience window: also a best guess), or -1. */
    targetOf(view, anyway) {
      if (!this.details) return -1;
      const saved = this.remembered()[view || 'audience'];
      if (view) return saved ? this.names.indexOf(saved) : -1;
      if (saved === '' && !anyway) return -1;   // (anyway: the person asked to move it now)
      return chooseScreen(this.names, this.details.screens, this.currentIndex(), saved);
    },
    /** The window features for a new window of `view`: on its screen when known, else the usual size. */
    features(view) {
      const at = this.targetOf(view);
      if (at < 0 || (!view && at === this.currentIndex())) return 'popup,width=1280,height=720';
      this.placed[view || 'audience'] = this.names[at];
      return screenWindowFeatures(screenRect(this.details.screens[at]));
    },
    /** The window of a kind ('' the audience window), or null. */
    windowOf(view) {
      if (!view) return peerWindow();
      const item = extraWindows.of(view)[0];
      return item ? item.win : null;
    },
    /** Sends a window to a screen; inside a click it goes full screen too (the click's right to it goes with the message). */
    sendTo(win, index) {
      if (!win || !this.details || !this.details.screens[index]) return;
      const message = { source: MESSAGE_SOURCE, type: 'move', payload: Object.assign({ fullscreen: true }, screenRect(this.details.screens[index])) };
      try { win.postMessage(message, { targetOrigin: SYNC_ORIGIN, delegate: 'fullscreen' }); return; } catch (e) { /* no click to pass on, or an older browser */ }
      postToWindow(win, 'move', message.payload);
    },
    /** Shows a kind of window on screen `index` and remembers it; false when that window is not open. */
    showOn(view, index) {
      const name = this.names[index];
      if (!name) return false;
      this.remember(view, name);
      this.placed[view || 'audience'] = name;
      if (!view) this.shareOnHello = false;
      const win = this.windowOf(view);
      this.sendTo(win, index);
      return !!win;
    },

    /** After the presenter view opened the audience window: it goes to the projector, or the offer, or the hint (once per page). */
    async afterOpen() {
      this.placeOnHello = -1;
      if (this.supported() && window.screen.isExtended === false) return;   // one screen: nothing to offer
      if (await this.load(false)) {
        const at = this.targetOf('');
        if (at < 0 || at === this.currentIndex()) return;
        this.placeOnHello = at;
        if (sync.helloReceived) this.onAudienceHello();   // (it said hello while the screens were still being read)
        return;
      }
      if (this.hinted) return;
      this.hinted = true;
      setTimeout(() => {
        if (!peerWindow()) return;
        if (this.status === 'prompt' && window.screen.isExtended) this.offer();
        else this.dragHint = true;   // (in the check row, not a toast over the current slide)
      }, CONFIG.screens.toastDelayMs);
    },
    /** "A second screen is connected. Show the slides there?" with its button. */
    offer() { showToast(ui('screens.offer'), null, { label: ui('screens.offerButton'), run: () => this.placeAudience(true) }); },
    /** Asks for the screens when needed and sends the audience window to the projector. */
    async placeAudience(ask) {
      if (!(await this.load(ask))) { showToast(ui(this.status === 'denied' ? 'toast.moveNotAllowed' : 'screens.hint')); return; }
      const at = this.targetOf('', true);
      if (at < 0 || at === this.currentIndex()) { showToast(ui('toast.oneScreenOnly')); return; }
      if (this.showOn('', at)) this.toastPlaced(at);
      this.renderDialog();
    },
    /** "Slides on NAME." with a Full screen button (its click goes full screen on the projector). */
    toastPlaced(index) {
      showToast(ui('screens.placed', { name: this.names[index] }), null, { label: ui('screens.fullscreenButton'), run: () => this.sendTo(peerWindow(), index) });
    },
    /** The audience window said hello: its place (it opened before the screens were read, or came back) and its size for screen sharing. */
    onAudienceHello() {
      if (this.shareOnHello) { this.sendShare(); return; }
      if (!this.details) return;
      const at = this.placeOnHello >= 0 ? this.placeOnHello : this.names.indexOf(this.placed.audience || '');
      this.placeOnHello = -1;
      if (at < 0 || at === this.currentIndex()) return;
      this.placed.audience = this.names[at];
      this.sendTo(peerWindow(), at);
      setTimeout(() => {
        if (peerWindow() && !(audienceConnection.answer && audienceConnection.answer.isFullscreen)) this.toastPlaced(at);
      }, CONFIG.screens.toastDelayMs);
    },
    /** A screen was plugged in or out: the windows kept on a screen that came back go there again; a calm note when one went. */
    onScreensChange() {
      const before = this.names;
      this.names = this.readNames();
      let note = '';
      Object.keys(this.placed).forEach(kind => {
        const name = this.placed[kind], view = kind === 'audience' ? '' : kind, change = screenChange(before, this.names, name);
        if (change === 'back') { this.sendTo(this.windowOf(view), this.names.indexOf(name)); if (!view) note = ui('screens.back', { name }); }
        if (change === 'gone' && !view) note = ui('screens.gone', { name });
      });
      if (!this.placed.audience && this.names.length > before.length && peerWindow() && !this.shareOnHello) {
        const at = this.targetOf('');
        if (at >= 0 && at !== this.currentIndex()) showToast(ui('screens.placedOffer', { name: this.names[at] }), null, { label: ui('screens.offerButton'), run: () => { this.showOn('', at); } });
      } else if (note) {
        const at = this.names.indexOf(this.placed.audience);
        if (at >= 0 && peerWindow()) showToast(note, null, { label: ui('screens.fullscreenButton'), run: () => this.sendTo(peerWindow(), at) });
        else showToast(note);
      }
      this.renderDialog();
    },

    /** Identify: a big number on every screen for a moment (here, and a small window on each other screen; a browser may allow only one per click). */
    identify() {
      if (!this.details) return;
      const current = this.currentIndex();
      this.details.screens.forEach((screen, index) => {
        const number = String(index + 1);
        if (index === current) {
          const mark = document.createElement('div');
          mark.className = 'screen-number';
          mark.textContent = number;
          deck.appendChild(mark);
          setTimeout(() => mark.remove(), CONFIG.screens.identifyMs);
          return;
        }
        const rect = screenRect(screen), size = 320;
        let win = null;
        try { win = window.open('', 'presentation-identify-' + index, screenWindowFeatures({ left: rect.left + (rect.width - size) / 2, top: rect.top + (rect.height - size) / 2, width: size, height: size })); } catch (e) { /* blocked */ }
        if (!win) return;
        try {
          win.document.write('<!DOCTYPE html><title>' + number + '</title><body style="margin:0;height:100vh;display:grid;place-items:center;background:#111;color:#fff;font:700 220px/1 system-ui,sans-serif">' + number + '</body>');
          win.document.close();
        } catch (e) { /* another origin: the window stays empty */ }
        setTimeout(() => { try { win.close(); } catch (e) { /* gone */ } }, CONFIG.screens.identifyMs);
      });
    },

    /* ---- The window for screen sharing ---- */
    /** The saved preset and custom place ({ preset, left, top, width }). */
    shareChoice() {
      const saved = storage.read(CONFIG.storageKeys.shareWindow) || {};
      const preset = SHARE_PRESETS.includes(saved.preset) ? saved.preset : defaultSharePreset(this.currentArea(), window.devicePixelRatio || 1);
      return { preset, left: Number(saved.left) || 0, top: Number(saved.top) || 0, width: Number(saved.width) || 1280 };
    },
    /** The room of the screen this window is on (screen coordinates, without the taskbar). */
    currentArea() {
      if (this.details && this.details.currentScreen) return screenRect(this.details.currentScreen);
      return screenRect(window.screen);
    },
    /** The region of the chosen preset on this screen. */
    shareTarget() {
      const choice = this.shareChoice();
      return shareRegion(choice.preset, this.currentArea(), choice);
    },
    /** Sends the audience window its region: it takes its own frame off and sizes its inside to 16:9 (shareWindowPlan). */
    sendShare() {
      const win = peerWindow();
      if (win) postToWindow(win, 'share', this.shareTarget());
    },
    /** Opens the audience window as the window for screen sharing on this screen, or moves the one that is open. */
    openShare() {
      const region = this.shareTarget();
      if (peerWindow()) {
        this.sendShare();
      } else {
        const url = new URL(audienceUrl());
        url.searchParams.set('share', '1');
        const guess = shareWindowPlan(region, CONFIG.screens.popupFrame, window.devicePixelRatio || 1);   // (a first guess of the popup's frame; the window corrects it itself)
        sync.helloReceived = false;
        sync.audienceWindow = window.open(url.href, 'presentation-audience', screenWindowFeatures({ left: guess.left, top: guess.top, width: guess.width, height: guess.height }));
        audienceConnection.onOpened();
        if (!sync.audienceWindow) { showToast(ui('toast.popupBlocked')); return; }
      }
      this.shareOnHello = true;   // (only with a window: a blocked one must not size a window that connects later)
      delete this.placed.audience;
      showPresenterView();
      showToast(ui('share.opened', { title: ui('share.windowTitle') }));
    },

    /* ---- The Screens dialog (More › Screens…, the Tech check, Settings) ---- */
    /** Opens the dialog; share: the keyboard starts at the window for screen sharing. */
    openDialog(share) {
      if (!this.dialog) this.buildDialog();
      this.renderDialog();
      modalWindow.show(this.dialog, this.dialog.querySelector(share ? '.screen-share-open' : '.second-card'));
      if (this.supported() && !this.details) this.load(false).then(() => this.renderDialog()).catch(() => {});
    },
    /** Closes the screens dialog when it is open. */
    closeDialog() { if (this.dialog && !this.dialog.hidden) modalWindow.hide(this.dialog); },
    /** Builds the dialog: the screens, Identify, the windows and where they show, the window for screen sharing. */
    buildDialog() {
      const element = this.dialog = document.createElement('div');
      element.className = 'second-window screen-picker';
      element.hidden = true;
      element.setAttribute('aria-labelledby', 'screenPickerTitle');
      modalWindow.wire(element, () => this.closeDialog());
      element.innerHTML =
        '<div class="second-card" tabindex="-1">' +
          '<div class="second-bar"><h2 id="screenPickerTitle" data-ui="screens.title"></h2><button type="button" class="second-close close-x" data-ui-title="dialog.close" data-ui-aria-label="dialog.close"></button></div>' +
          '<p class="second-note screen-state"></p>' +
          '<div class="screen-ask" hidden><button type="button" class="screen-allow second-open" data-ui="screens.allow"></button></div>' +
          '<ul class="second-open-list screen-list"></ul>' +
          '<div class="screen-identify-row" hidden><button type="button" class="screen-identify" data-ui="screens.identify"></button></div>' +
          '<div class="screen-windows" hidden><h3 data-ui="screens.windowsHeading"></h3><ul class="second-open-list screen-window-list"></ul></div>' +
          '<div class="screen-share"><h3 data-ui="share.heading"></h3><p class="second-note" data-ui="share.note"></p>' +
            '<fieldset class="second-layouts screen-share-presets"><legend data-ui="share.region"></legend>' +
              SHARE_PRESETS.map(preset => '<label><input type="radio" name="sharePreset" value="' + preset + '"> <span data-ui="share.' + preset + '"></span></label>').join('') +
              '<div class="screen-share-custom">' + ['left', 'top', 'width'].map(field => '<label><span data-ui="share.custom' + field[0].toUpperCase() + field.slice(1) + '"></span> <input type="number" min="0" step="10" data-share="' + field + '"></label>').join('') + '</div>' +
            '</fieldset>' +
            '<p class="second-note screen-share-size" aria-live="polite"></p>' +
            '<div class="second-actions"><button type="button" class="screen-share-open second-open" data-ui="share.open"></button></div></div>' +
        '</div>';
      deck.appendChild(element);
      applyInterfaceTexts(element);
      element.querySelector('.second-close').addEventListener('click', () => this.closeDialog());
      element.querySelector('.screen-allow').addEventListener('click', () => this.load(true).then(() => this.renderDialog()));
      element.querySelector('.screen-identify').addEventListener('click', () => this.identify());
      element.querySelector('.screen-window-list').addEventListener('change', event => {
        const select = event.target.closest('select[data-view]');
        if (!select) return;
        const view = select.dataset.view, index = Number(select.value);
        if (index < 0) { this.remember(view, ''); delete this.placed[view || 'audience']; return; }
        if (this.showOn(view, index)) showToast(ui('toast.sentToProjector'));
        else if (!view) showToast(ui('toast.audienceNotOpen'));   // (kept for when it opens)
      });
      const saveShare = () => {
        const choice = { preset: (element.querySelector('[name="sharePreset"]:checked') || {}).value || this.shareChoice().preset };
        element.querySelectorAll('[data-share]').forEach(input => { choice[input.dataset.share] = Number(input.value) || 0; });
        storage.write(CONFIG.storageKeys.shareWindow, choice);
        this.renderShareSize(choice);
      };
      element.querySelector('.screen-share').addEventListener('change', saveShare);
      element.querySelector('.screen-share-open').addEventListener('click', () => { saveShare(); modalWindow.after.delete(this.dialog); this.closeDialog(); this.openShare(); });   // (opened from Connect: no way back to it, the presenter view shows)
      element.addEventListener('click', event => { if (event.target === element) this.closeDialog(); });
    },
    /** The dialog's state, screens, windows and the saved preset. */
    renderDialog() {
      const element = this.dialog;
      if (!element) return;
      const ready = !!this.details;
      const state = !this.supported() ? 'screens.unsupported' : this.status === 'denied' ? 'screens.denied' : ready ? 'screens.note' : 'screens.askNote';
      element.querySelector('.screen-state').textContent = ui(state);
      const asking = !ready && this.supported() && this.status !== 'denied';
      element.querySelector('.screen-ask').hidden = !asking;
      element.querySelector('.screen-share-open').classList.toggle('second-open', !asking);   // (one primary button: Allow while it is asked, else Open the window for sharing)
      element.querySelector('.screen-identify-row').hidden = !ready;
      const current = this.currentIndex();
      const screens = ready ? this.details.screens : [];
      element.querySelector('.screen-list').innerHTML = screens.map((screen, index) =>
        '<li><span><b class="screen-badge">' + (index + 1) + '</b> ' + escapeHtml(this.names[index]) + ' <small>' + escapeHtml(ui('screens.size', { width: screen.width, height: screen.height })) +
        (index === current ? ' · ' + escapeHtml(ui('screens.thisScreen')) : '') + (screen.isPrimary ? ' · ' + escapeHtml(ui('screens.primary')) : '') + '</small></span></li>').join('');
      const kinds = [''].concat(extraWindows.alive().map(item => item.view).filter((view, at, all) => WINDOW_KINDS[view].single && all.indexOf(view) === at));
      const saved = this.remembered();
      const options = '<option value="-1">' + escapeHtml(ui('screens.keepHere')) + '</option>' + screens.map((screen, index) => '<option value="' + index + '">' + (index + 1) + ' · ' + escapeHtml(this.names[index]) + '</option>').join('');
      element.querySelector('.screen-windows').hidden = !ready;
      element.querySelector('.screen-window-list').innerHTML = !ready ? '' : kinds.map(view =>
        '<li><span>' + escapeHtml(view ? ui(WINDOW_KINDS[view].title) : ui('screens.audienceWindow')) + '</span><select data-view="' + view + '" aria-label="' + escapeHtml(ui('screens.whereLabel')) + '">' + options + '</select></li>').join('');
      element.querySelectorAll('.screen-window-list select').forEach(select => {
        const view = select.dataset.view, name = this.placed[view || 'audience'] || saved[view || 'audience'];
        select.value = String(name ? this.names.indexOf(name) : -1);
      });
      const choice = this.shareChoice();
      element.querySelectorAll('[name="sharePreset"]').forEach(radio => { radio.checked = radio.value === choice.preset; });
      element.querySelectorAll('[data-share]').forEach(input => { input.value = choice[input.dataset.share]; });
      this.renderShareSize(choice);
    },
    /** The custom fields, and the slide's size in the window for screen sharing, with a warning below 720p. */
    renderShareSize(choice) {
      this.dialog.querySelector('.screen-share-custom').hidden = choice.preset !== 'custom';
      const size = sharePixels(choice.preset, this.currentArea(), window.devicePixelRatio || 1, choice);
      const small = size.height < CONFIG.screens.shareMinHeight;
      const note = this.dialog.querySelector('.screen-share-size');
      note.textContent = ui('share.size', size) + (small ? ' ' + ui('share.small') : '');
      note.classList.toggle('is-warning', small);
    },
  };
  screenPlacement.start();
