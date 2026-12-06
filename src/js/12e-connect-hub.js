//@ Section 12e: connectHub, the Connect window: screens, the window for screen sharing, the audience and extra windows, phone as remote, devices, the microphone, and the Tech check as the last step.
//@ uses: deck, ui, escapeHtml, modalWindow, applyInterfaceTexts, screenPlacement, showPresenterView, soloScreen, audienceConnection, extraWindows, broadcastOverlay, phoneRemoteHost, hidDevices, microphone, techCheck, updatePresenterView (from 02-state, 04-texts, 03-helpers, 09-controls-modal, 03c-interface, 12c-screens, 10b-presenter-view, 12-checks, 12c-extra-windows, 12c-broadcast-overlay, 12d-phone-remote, 12e-hid-devices, 16-microphone)
//@ where: presenter-only
  /* ---- Connect (presenter More › Connect…, Settings › Devices and screens, the editor's File › Windows › Connect…) ----
     One window for everything that links the talk to the room. Each row opens the dialog that already does the work (Screens, Second
     audience window, Phone as remote, Devices, Tech check) or opens the window itself; the microphone choice sits in the window. The
     rows of extra windows are left out on a phone or small tablet (soloScreen: no second screen to send them to). */
  const connectHub = {
    dialog: null,
    lastKey: '',
    /** The groups of rows: [heading key, rows]; a row is { id, label, note, run, on (open or connected now), extra (left out when solo) }. */
    groups() {
      const extra = view => extraWindows.of(view).length > 0;
      return [
        ['connect.screensHeading', [
          { id: 'screens', label: 'presenter.projectorButton', note: 'presenter.projectorTooltip', run: () => screenPlacement.openDialog(false) },
          { id: 'share', label: 'share.button', note: 'share.tooltip', run: () => screenPlacement.openDialog(true) },
        ]],
        ['connect.windowsHeading', [
          { id: 'audience', label: 'presenter.openAudienceButton', note: 'presenter.openAudienceTooltip', run: () => showPresenterView(true), on: () => audienceConnection.status() === 'connected' },
          { id: 'second', label: 'second.button', note: 'second.tooltip', run: () => extraWindows.openDialog(), on: () => extraWindows.alive().some(item => item.view === 'second' || item.view === 'split'), extra: true },
          { id: 'confidence', label: 'conf.button', note: 'conf.tooltip', run: () => extraWindows.openSingle('confidence'), on: () => extra('confidence'), extra: true },
          { id: 'prompter', label: 'prompter.button', note: 'prompter.tooltip', run: () => extraWindows.openSingle('prompter'), on: () => extra('prompter'), extra: true },
          { id: 'reading', label: 'readview.button', note: 'readview.tooltip', run: () => extraWindows.openSingle('reading'), on: () => extra('reading'), extra: true },
          { id: 'operator', label: 'operator.button', note: 'operator.tooltip', run: () => extraWindows.openSingle('operator'), on: () => extra('operator'), extra: true },
          { id: 'overlay', label: 'overlay.button', note: 'overlay.tooltip', run: () => broadcastOverlay.open(), on: () => broadcastOverlay.windows().length > 0, extra: true },
        ]],
        ['connect.devicesHeading', [
          { id: 'phone', label: 'remote.button', note: 'remote.tooltip', run: () => phoneRemoteHost.open(), on: () => phoneRemoteHost.isConnected() },
          { id: 'devices', label: 'devices.button', note: 'devices.tooltip', run: () => hidDevices.openPanel() },
        ]],
      ];
    },
    isOpen() { return !!this.dialog && !this.dialog.hidden; },
    /** Opens the window (the keyboard goes to its first row). */
    open() {
      if (!this.dialog) this.build();
      this.lastKey = '';
      this.render();
      modalWindow.show(this.dialog, this.dialog.querySelector('.second-card'));
    },
    close() { if (this.isOpen()) modalWindow.hide(this.dialog); },
    /** Builds the window: a group per heading, the microphone, the Tech check last. */
    build() {
      const element = this.dialog = document.createElement('div');
      element.className = 'second-window connect-hub';
      element.hidden = true;
      element.setAttribute('aria-labelledby', 'connectHubTitle');
      modalWindow.wire(element, () => this.close());
      const row = item => '<li data-connect="' + item.id + '"><span class="connect-text"><b data-ui="' + item.label + '"></b><small data-ui="' + item.note + '"></small></span>' +
        '<span class="connect-on" data-ui="connect.isOn" hidden></span><button type="button" data-connect-run="' + item.id + '" data-ui="connect.go"></button></li>';
      element.innerHTML =
        '<div class="second-card" tabindex="-1">' +
          '<div class="second-bar"><h2 id="connectHubTitle" data-ui="connect.title"></h2><button type="button" class="second-close" data-ui="dialog.close"></button></div>' +
          '<p class="second-note" data-ui="connect.note"></p>' +
          this.groups().map(([heading, items]) => '<section class="connect-group"><h3 data-ui="' + heading + '"></h3><ul class="second-open-list">' + items.map(row).join('') + '</ul></section>').join('') +
          '<section class="connect-group connect-mic"><h3 data-ui="mic.label"></h3></section>' +
          '<section class="connect-group connect-last"><h3 data-ui="connect.checkHeading"></h3><ul class="second-open-list"><li><span class="connect-text"><b data-ui="tech.heading"></b><small data-ui="tech.tooltip"></small></span>' +
            '<button type="button" class="second-open" data-connect-run="tech" data-ui="tech.open"></button></li></ul></section>' +
        '</div>';
      element.querySelector('.connect-mic').appendChild(microphone.picker(false));   // the choice, its level meter and its test (16-microphone)
      deck.appendChild(element);
      applyInterfaceTexts(element);
      element.querySelector('.second-close').addEventListener('click', () => this.close());
      element.addEventListener('click', event => {
        if (event.target === element) { this.close(); return; }
        const button = event.target.closest('[data-connect-run]');
        if (!button) return;
        const id = button.dataset.connectRun;
        const item = id === 'tech' ? { run: () => techCheck.open() } : this.groups().flatMap(group => group[1]).find(each => each.id === id);
        this.close();   // (the dialog of the row opens on its own)
        if (item) item.run();
        updatePresenterView();
      });
    },
    /** Marks the rows that are open or connected now and hides the extra windows on a phone (only touches the page when something changed). */
    render() {
      if (!this.dialog || (!this.isOpen() && this.lastKey)) return;
      const solo = soloScreen();
      const states = this.groups().flatMap(group => group[1]).map(item => [item, !!(item.on && item.on()), solo && !!item.extra]);
      const key = states.map(([item, on, hidden]) => item.id + (on ? '+' : '') + (hidden ? '-' : '')).join(' ');
      if (key === this.lastKey) return;
      this.lastKey = key;
      states.forEach(([item, on, hidden]) => {
        const li = this.dialog.querySelector('[data-connect="' + item.id + '"]');
        li.hidden = hidden;
        li.classList.toggle('is-on', on);
        li.querySelector('.connect-on').hidden = !on;
      });
    },
  };
