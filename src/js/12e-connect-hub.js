//@ Section 12e: connectHub, the Connect window: screens, the window for screen sharing, the audience and extra windows, phone as remote, devices, the microphone, and the Tech check as the last step.
//@ uses: showToast, obsMarkers, obsWindow, obsBeep, liveCamera, obsRecorder, extraWindows, postToWindow, deck, ui, byId, escapeHtml, modalWindow, focusReturn, settingsPanel, applyInterfaceTexts, screenPlacement, showPresenterView, soloScreen, audienceConnection, extraWindows, broadcastOverlay, phoneRemoteHost, hidDevices, microphone, techCheck, updatePresenterView, liveCaptions, openWithTexts (from 02-state, 04-texts, 03-helpers, 09-controls-modal, 12c-screens, 12-checks, 12c-extra-windows, 12c-broadcast-overlay, 12d-phone-remote, 12e-hid-devices, 16-microphone, 16-live-captions, 13-settings-panel, 10b-presenter-preview, 12-tech-check, 10-presenter-bridges)
//@ where: presenter-only
  /* ---- Connect (presenter More › Connect…, Settings › Screens and devices › Connect, the editor's File › Windows › Connect…) ----
     One window for everything that links the talk to the room. Each row opens the dialog that already does the work (Screens, Phone
     as remote, Devices, Clicker, Tech check: closing it comes back here) or opens the window itself; the microphone choice sits in the
     window. The six extra windows fold into More windows. On a phone or small tablet (soloScreen) the Second window is greyed with "Needs a second screen" (the other windows stay in the folded More windows), and on
     a touch screen the rows for a computer (Screens, screen sharing, Devices) too. Closing gives the keyboard back to where it opened from. */
  const connectHub = {
    dialog: null,
    lastKey: '',
    from: null,   // what opened it: an element (presenter More), 'settings' (Settings reopens at its card), or null (the usual way back)
    /** The OBS window's rows: the sync mark, Add me later's cutout list and the YouTube chapters; always built, shown only when they can do something. */
    obsRows() {
      const open = () => extraWindows.of('obs').length > 0;
      const send = cmd => extraWindows.of('obs').forEach(item => postToWindow(item.win, 'obs', { cmd }));
      return [{ id: 'obs-link', label: 'obslink.button', note: 'obslink.note', shown: () => !!(window.crypto && crypto.subtle), on: () => obsLink.linked, run: () => obsLink.openPanel(), back: true },
        { id: 'obs-rec', label: 'obs.rec.button', note: 'obs.rec.note', shown: () => open() && !!obsWindow.peerLater, run: () => send('rec') },
        { id: 'obs-rec-save', label: 'obs.rec.save', note: 'obs.rec.saveNote', shown: () => obsRecorder.look(), run: () => obsRecorder.save() },
        { id: 'obs-rec-delete', label: 'obs.rec.delete', note: 'obs.rec.deleteNote', shown: () => obsRecorder.look(), run: () => obsRecorder.deleteSaved() },
        { id: 'obs-mark', label: 'obs.mark', note: 'obs.markNote', shown: open, run: () => { send('mark'); if (!obsWindow.peerYoutube) obsWindow.onMarked(); } },
        { id: 'obs-youtube', label: 'obs.youtube', note: 'obs.youtubeNote', shown: open, on: () => !!obsWindow.peerYoutube, run: () => send('youtube'), toggle: true },
        { id: 'obs-end', label: 'obs.end', note: 'obs.endNote', shown: () => open() && !!obsWindow.peerYoutube, run: () => send('end') },
        { id: 'obs-list', label: 'obs.list', note: 'obs.listNote', shown: () => open() && !!obsWindow.peerLater, run: () => send('list') },
        { id: 'obs-chapters', label: 'obs.chapters', note: 'obs.chaptersNote', shown: () => !!obsWindow.peer(), run: () => obsWindow.copyChapters() },
        { id: 'obs-description', label: 'obs.description', note: 'obs.descriptionNote', shown: () => !!obsWindow.peer(), run: () => obsWindow.saveDescription() },
        { id: 'obs-subtitles', label: 'obs.subtitles', note: 'obs.subtitlesNote', shown: () => !!obsWindow.peer(), run: () => obsWindow.saveSubtitles() },
        { id: 'obs-retake', label: 'obs.retake', note: 'obs.retakeNote', shown: () => open() && !!obsWindow.peer(), run: () => obsMarkers.retake() },
        { id: 'obs-silence', label: 'obs.silence', note: 'obs.silenceNote', shown: open, on: () => obsMarkers.findsSilences(), run: () => obsMarkers.toggleSilences(), toggle: true },
        { id: 'obs-markers', label: 'obs.markers', note: 'obs.markersNote', shown: () => !!obsWindow.peer(), run: () => obsMarkers.save() }];
    },
    /** The groups of rows: [heading key, rows, more (the rows fold into More windows)]; a row is { id, label, note, run, button (its text key),
        on (open or connected now), tip (the full description, on hover), extra (left out when solo), desk (left out on a touch screen), back (its dialog closes back to here) }. */
    groups() {
      const extra = view => extraWindows.of(view).length > 0;
      return [
        ['connect.screensHeading', [
          { id: 'screens', label: 'presenter.projectorButton', note: 'presenter.projectorTooltip', run: () => screenPlacement.openDialog(false), desk: true, back: true },
          { id: 'share', label: 'share.button', note: 'share.tooltip', run: () => screenPlacement.openDialog(true), desk: true, back: true },
        ]],
        ['connect.windowsHeading', [
          { id: 'audience', label: 'tech.step.audience', note: 'presenter.openAudienceTooltip', run: () => showPresenterView(true), on: () => audienceConnection.status() === 'connected' },
        ]],
        ['connect.moreWindows', [
          { id: 'second', label: 'second.button', tip: 'second.tooltip', note: 'connect.more.second', run: () => extraWindows.openDialog(), on: () => extraWindows.alive().some(item => item.view === 'second' || item.view === 'split'), extra: true, back: true },
          { id: 'confidence', label: 'conf.button', tip: 'conf.tooltip', note: 'connect.more.confidence', run: () => extraWindows.openSingle('confidence'), on: () => extra('confidence'), extra: true },
          { id: 'prompter', label: 'prompter.button', tip: 'prompter.tooltip', note: 'connect.more.prompter', run: () => extraWindows.openSingle('prompter'), on: () => extra('prompter'), extra: true },
          { id: 'reading', label: 'readview.button', tip: 'readview.tooltip', note: 'connect.more.reading', run: () => extraWindows.openSingle('reading'), on: () => extra('reading'), extra: true },
          { id: 'operator', label: 'operator.button', tip: 'operator.tooltip', note: 'connect.more.operator', run: () => extraWindows.openSingle('operator'), on: () => extra('operator'), extra: true },
          { id: 'obs', label: 'obs.button', tip: 'obs.tooltip', note: 'connect.more.obs', onNote: 'connect.more.obsNext', run: () => extraWindows.openSingle('obs'), on: () => extra('obs'), extra: true },
          ...this.obsRows(),
          { id: 'overlay', label: 'overlay.button', tip: 'overlay.tooltip', note: 'connect.more.overlay', run: () => broadcastOverlay.open(), on: () => broadcastOverlay.windows().length > 0, extra: true },
        ], true],
        ['connect.devicesHeading', [
          { id: 'phone', label: 'remote.button', note: 'remote.tooltip', run: () => phoneRemoteHost.open(), on: () => phoneRemoteHost.isConnected(), back: true },
          { id: 'clicker', label: 'settings.clickerHeading', note: 'connect.clickerNote', button: 'settings.clickerSetup', run: () => this.settingsAt('btnClickerSetup'), back: true },
          { id: 'devices', label: 'devices.button', note: 'devices.tooltip', run: () => hidDevices.openPanel(), desk: true, back: true },
        ]],
      ];
    },
    /** The rows under the microphone: live captions (they use it) open their card in Settings. */
    micRows() { return [{ id: 'captions', label: 'connect.captionsLabel', note: 'connect.captionsNote', run: () => this.settingsAt('captionsOn'), on: () => liveCaptions.on, back: true }]; },
    /** Every row of the Connect window. */
    rows() { return this.groups().flatMap(group => group[1]).concat(this.micRows()); },
    /** True while the Connect window is open. */
    isOpen() { return !!this.dialog && !this.dialog.hidden; },
    /** Opens the window (the keyboard goes to its first row); `from`: what closing it goes back to (an element, or 'settings'). */
    open(from) {
      this.from = from || null;
      this.show();
    },
    /** Shows the window; `row`: the keyboard goes to that row's button (back from its dialog), else to the window. */
    show(row) {
      openWithTexts(this, () => {
        if (!this.dialog) this.build();
        this.lastKey = '';
        this.render();
        modalWindow.show(this.dialog, this.dialog.querySelector('.second-card'));
      });
      const button = row && this.dialog.querySelector('[data-connect-run="' + row + '"]');
      if (button && button.getClientRects().length) button.focus({ preventScroll: false });
    },
    /** Closes the window; `toRow`: a row's own window opens now (the keyboard goes there, not back). */
    close(toRow) {
      if (!this.isOpen()) return;
      modalWindow.hide(this.dialog);
      const from = this.from;
      if (toRow) return;
      this.from = null;
      if (from === 'settings') this.settingsAt('btnConnect');
      else if (from) focusReturn.restore(from);
    },
    /** Opens Settings at the card of the button `id`, with the keyboard on that button. */
    settingsAt(id) { settingsPanel.openAt(id); },
    /** Builds the window: a group per heading (the extra windows folded), the microphone, the Tech check last. */
    build() {
      const element = this.dialog = document.createElement('div');
      element.className = 'second-window connect-hub';
      element.hidden = true;
      element.setAttribute('aria-labelledby', 'connectHubTitle');
      modalWindow.wire(element, () => this.close());
      const label = key => escapeHtml(ui(key).replace(/\s*…$/, ''));   // (a row is a noun: "Screens", not "Screens…")
      const row = item => '<li data-connect="' + item.id + '"' + (item.tip ? ' data-ui-title="' + item.tip + '"' : '') + '><span class="connect-text"><b id="connectName-' + item.id + '">' + label(item.label) + '</b><small data-ui="' + item.note + '"></small></span>' +
        '<span class="connect-on" data-ui="connect.isOn" hidden></span><button type="button" id="connectRun-' + item.id + '" aria-labelledby="connectRun-' + item.id + ' connectName-' + item.id + '" data-connect-run="' + item.id + '" data-ui="' + (item.button || 'connect.go') + '"></button></li>';
      const list = items => '<ul class="second-open-list">' + items.map(row).join('') + '</ul>';
      element.innerHTML =
        '<div class="second-card" tabindex="-1">' +
          '<div class="second-bar">' + uiIcon('present', 'second-bar-icon') + '<h2 id="connectHubTitle" data-ui="connect.title"></h2><button type="button" class="second-close close-x" data-ui-title="dialog.close" data-ui-aria-label="dialog.close"></button></div>' +
          '<p class="second-note" data-ui="connect.note"></p>' +
          this.groups().map(([heading, items, more]) => more
            ? '<details class="connect-group connect-more"><summary><span data-ui="' + heading + '"></span><span class="connect-on" data-ui="connect.isOn" hidden></span></summary>' + list(items) + '</details>'
            : '<section class="connect-group"><h3 data-ui="' + heading + '"></h3>' + list(items) + '</section>').join('') +
          '<section class="connect-group connect-mic"><h3 id="connectMicHeading" data-ui="mic.label"></h3>' + list(this.micRows()) + '</section>' +
          '<section class="connect-group connect-last"><h3 data-ui="connect.checkHeading"></h3><ul class="second-open-list"><li><span class="connect-text"><b id="connectName-tech">' + label('tech.button') + '</b><small data-ui="tech.tooltip"></small></span>' +
            '<button type="button" class="second-open" id="connectRun-tech" aria-labelledby="connectRun-tech connectName-tech" data-connect-run="tech" data-ui="tech.open"></button></li></ul></section>' +
        '</div>';
      const picker = microphone.picker(false);   // the choice, its level meter and its test (16-microphone)
      picker.querySelector('.mic-choice > span').hidden = true;   // (the heading says Microphone once; the list is named by it)
      picker.querySelector('.mic-select').setAttribute('aria-labelledby', 'connectMicHeading');
      element.querySelector('.connect-mic h3').after(picker);
      deck.appendChild(element);
      applyInterfaceTexts(element);
      element.querySelector('.second-close').addEventListener('click', () => this.close());
      element.addEventListener('click', event => {
        if (event.target === element) { this.close(); return; }
        const button = event.target.closest('[data-connect-run]');
        if (!button) return;
        const id = button.dataset.connectRun;
        const item = id === 'tech' ? { run: () => techCheck.open(), back: true } : this.rows().find(each => each.id === id);
        if (item && (item.extra || item.toggle) && !item.back) {   // (a row that only opens a window or switches something: Connect stays, More windows stays unfolded, the row says what it does next)
          item.run();
          updatePresenterView();
          [0, 300, 1200].forEach(wait => setTimeout(() => this.render(), wait));
          return;
        }
        this.close(true);   // (the dialog of the row opens on its own)
        if (!item) return;
        if (item.back) modalWindow.thenReturn(() => this.show(id));   // (its dialog or Settings closes back to this window)
        item.run();
        updatePresenterView();
      });
    },
    /** Marks the rows that are open or connected now ("Show" in place of "Open"), and leaves out the rows this screen has no use for (only touches the page when something changed). */
    render() {
      if (!this.dialog || (!this.isOpen() && this.lastKey)) return;
      const solo = soloScreen(), touch = solo || matchMedia('(hover: none) and (pointer: coarse)').matches;
      const states = this.rows().map(item => [item, !!(item.on && item.on()), (touch && !!item.desk) || (!!item.shown && !item.shown()), solo && item.id === 'second']);   // (on a single screen the Second window stays in the list, greyed with its reason; the overlay needs no second screen: it is a window for a video mixer)
      const key = states.map(([item, on, hidden, needs]) => item.id + (on ? '+' : '') + (hidden ? '-' : '') + (needs ? '!' : '')).join(' ');
      if (key === this.lastKey) return;
      this.lastKey = key;
      states.forEach(([item, on, hidden, needs]) => {
        const li = this.dialog.querySelector('[data-connect="' + item.id + '"]');
        li.hidden = hidden;
        li.classList.toggle('is-on', on);
        li.querySelector('.connect-on').hidden = !on;
        if (item.id === 'second') {   // (single screen: the button is off and the note says why)
          li.classList.toggle('is-unavailable', needs);
          li.querySelector('button').disabled = needs;
          li.querySelector('small').setAttribute('data-ui', needs ? 'connect.needsSecond' : item.note);
          li.querySelector('small').textContent = ui(needs ? 'connect.needsSecond' : item.note);
        }
        if (item.on) {
          const button = li.querySelector('button');
          button.dataset.ui = item.toggle ? (on ? 'connect.turnOff' : 'connect.turnOn') : on ? 'connect.show' : 'connect.go';
          button.textContent = ui(button.dataset.ui);
        }
        if (item.onNote) {   // (an open OBS window: what to do in OBS now)
          const note = li.querySelector('small');
          note.setAttribute('data-ui', on ? item.onNote : item.note);
          note.textContent = ui(on ? item.onNote : item.note);
        }
      });
      this.dialog.querySelectorAll('.connect-group').forEach(group => { if (group.querySelector('[data-connect]')) group.hidden = !group.querySelector('[data-connect]:not([hidden])'); });   // (a group with no row left: no heading)
      const more = this.dialog.querySelector('.connect-more');
      more.querySelector('summary .connect-on').hidden = !more.querySelector('li.is-on:not([hidden])');   // (an extra window is open: said on the closed group too)
    },
  };
