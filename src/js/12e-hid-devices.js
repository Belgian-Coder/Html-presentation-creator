//@ Section 12e: hidDevices (connect, remember and forget WebHID devices, Settings › Screens and devices › Stream Deck and Logitech Spotlight, the device actions, the Tech check step) and deviceLog (Device diagnostics). Closes the PRESENTER-ONLY block.
//@ uses: byId, storage, ui, escapeHtml, showToast, sync, deck, settingsPanel, techCheck, CONFIG, isBlank, setBlank, goNext, goBack, pointerTools, ink, presenterTimer, editorIsOpen, audienceIsHeld, updatePresenterView, streamDeck, streamDeckModel, spotlightRemote, devicePointer, hapticSchedule, LOGITECH_PRODUCTS, STREAM_DECK_DEFAULT_KEYS, closePrivatePreview (from 02-state, 03-helpers, 04-texts, 03c-interface, 05-sync, 13-settings-panel, 09-controls-bar, 10-timer, 12e-stream-deck, 12e-spotlight, 12-tech-check, 01-config, 08-navigation-2, 09-controls-pointer, 09-controls-ink, 10-presenter-bridges)
//@ where: presenter-only
  /* ---- Devices: Stream Deck and Logitech Spotlight over WebHID (section 12e) ----
     Only in the presenting window of Chrome or Edge on a computer. Connect asks the browser's permission per device
     (navigator.hid.requestDevice); a device allowed before opens again by itself at start (getDevices) and when it is plugged in.
     Without a device nothing changes. The choices (fixed keys, brightness, gestures, vibrations) are kept in this browser. */
  const HID_FILTERS = [{ vendorId: 0x0fd9 }, { vendorId: 0x046d, usagePage: 0xff00 }, { vendorId: 0x046d, usagePage: 0xff43 }];
  const DEVICE_ACTIONS = ['none', 'next', 'back', 'blank', 'timer', 'spotlight', 'zoom', 'pointer', 'preview'];

  /* ---- Device diagnostics: a log of raw reports and what discovery found (memory only, Copy in Settings › Screens and devices › Stream Deck and Logitech Spotlight) ---- */
  const deviceLog = {
    lines: [],
    MAX: 600,
    /** Bytes as hex: "11 ff 00 0a". */
    hex(data) { return Array.from(data, value => value.toString(16).padStart(2, '0')).join(' '); },
    /** One line: time, device, kind (in, out, info, error), text. */
    add(entry, kind, text) {
      const time = new Date().toISOString().slice(11, 23);
      this.lines.push(time + ' ' + (entry ? (entry.name || 'device') : '-') + ' ' + kind + ' ' + text);
      if (this.lines.length > this.MAX) this.lines.splice(0, this.lines.length - this.MAX);
      if (hidDevices.diagnosticsOpen) hidDevices.renderLog();
    },
    /** The log lines as one text. */
    text() { return this.lines.join('\n'); },
  };

  const hidDevices = {
    STORE: 'html-presentation.devices',
    entries: [],          // { device, kind: 'streamdeck' | 'spotlight', name, status, ... }
    started: false,
    diagnosticsOpen: false,
    lastPress: null,      // the Tech check waits for one: a function
    tickTimer: null,

    /** True where devices may be used: WebHID, the presenting window (not the audience or an extra window, not a preview). */
    supported() { return !!navigator.hid && !sync.isAudience && !sync.view && !deck.hasAttribute('data-preview-copy'); },
    /** The saved device settings with their defaults. */
    settings() { return Object.assign({ deckBrightness: 70, gestures: true, nextHold: 'spotlight', backHold: 'zoom', nextDouble: 'none', backDouble: 'blank', haptics: {} }, storage.read(this.STORE) || {}); },
    /** Saves a change of the device settings. */
    save(changes) { storage.write(this.STORE, Object.assign(this.settings(), changes)); },

    /** At start-up: the panel's buttons, the devices allowed before, plug in and out. */
    start() {
      const section = byId('devicesSection');
      if (!section) return;
      section.querySelector('.devices-unsupported').hidden = !!navigator.hid;
      byId('btnDeviceConnect').disabled = !this.supported();
      byId('btnDeviceConnect').addEventListener('click', () => this.connect());
      byId('btnDeviceDiagnostics').addEventListener('click', () => this.toggleDiagnostics());
      byId('btnDeviceLogCopy').addEventListener('click', () => this.copyLog());
      byId('btnDeviceLogClear').addEventListener('click', () => { deviceLog.lines = []; this.renderLog(); });
      byId('deviceList').addEventListener('change', event => this.onChange(event));
      byId('deviceList').addEventListener('click', event => this.onClick(event));
      techCheck.STEPS.push('devices');
      techCheck.devicesStep = () => this.techStep();
      if (!this.supported()) { this.render(); return; }
      this.started = true;
      navigator.hid.addEventListener('connect', event => this.open(event.device));
      navigator.hid.addEventListener('disconnect', event => this.drop(event.device, true));
      window.addEventListener('pagehide', () => this.entries.forEach(entry => this.release(entry)));
      navigator.hid.getDevices().then(devices => devices.forEach(device => this.open(device))).catch(() => {});
      this.render();
    },
    /** Connect…: the browser's device window (one permission per device). */
    async connect() {
      try {
        const devices = await navigator.hid.requestDevice({ filters: HID_FILTERS });
        devices.forEach(device => this.open(device));
      } catch (error) { deviceLog.add(null, 'error', 'requestDevice: ' + error.message); }
    },
    /** The kind of a device by its maker: Stream Deck, Spotlight or none. */
    kindOf(device) { return device.vendorId === 0x0fd9 ? 'streamdeck' : device.vendorId === 0x046d ? 'spotlight' : ''; },
    /** Opens a device and starts its driver (once per device). */
    async open(device) {
      const kind = this.kindOf(device);
      if (!kind) return;
      const previous = this.entries.find(entry => entry.device === device);
      if (previous && !previous.openFailed) return;
      const entry = previous || { device, kind, name: device.productName || (kind === 'streamdeck' ? 'Stream Deck' : 'Logitech'), lit: [] };
      entry.openFailed = false;
      entry.status = ui('devices.opening');
      if (!previous) this.entries.push(entry);
      deviceLog.add(entry, 'info', 'vendor 0x' + device.vendorId.toString(16) + ' product 0x' + device.productId.toString(16) + (LOGITECH_PRODUCTS[device.productId] ? ' (' + LOGITECH_PRODUCTS[device.productId] + ')' : '') +
        ' collections ' + device.collections.map(collection => 'page 0x' + collection.usagePage.toString(16) + ' usage 0x' + collection.usage.toString(16) + ' in [' + (collection.inputReports || []).map(report => report.reportId).join(',') + '] out [' + (collection.outputReports || []).map(report => report.reportId).join(',') + ']').join('; '));
      this.render();
      try {
        if (!device.opened) await device.open();
        if (entry.detached) return;   // (forgotten or unplugged while it opened)
      } catch (error) {
        entry.openFailed = true;
        entry.status = ui('devices.openFailed');
        deviceLog.add(entry, 'error', 'open: ' + error.message + ' (is the vendor app running? close it)');
        this.render();
        return;
      }
      entry.onReport = event => {
        if (entry.detached && entry.kind === 'streamdeck') return;
        if (this.diagnosticsOpen && !(entry.kind === 'streamdeck' && event.reportId === 1 && !Array.from(new Uint8Array(event.data.buffer)).some(Boolean))) deviceLog.add(entry, 'in', event.reportId.toString(16).padStart(2, '0') + ' ' + deviceLog.hex(new Uint8Array(event.data.buffer, event.data.byteOffset, event.data.byteLength)));
        try { if (entry.kind === 'streamdeck') streamDeck.onReport(entry, event); else spotlightRemote.onReport(entry, event); } catch (error) { deviceLog.add(entry, 'error', String(error && error.message || error)); }
      };
      device.addEventListener('inputreport', entry.onReport);
      if (entry.kind === 'streamdeck') {
        streamDeck.attach(entry);
        entry.status = entry.model && entry.model.protocol ? ui('devices.ready') : ui('devices.modelUnknown');
        if (entry.model) entry.name = entry.model.name;
      } else spotlightRemote.attach(entry);
      this.startTick();
      this.render();
    },
    /** Lets a device go (it keeps its permission unless forgotten); returns the report that restores or blanks it, when one is sent. */
    release(entry) {
      entry.detached = true;
      const restored = entry.kind === 'spotlight' ? spotlightRemote.detach(entry) : streamDeck.blank(entry);
      const deaf = () => { if (entry.onReport) entry.device.removeEventListener('inputreport', entry.onReport); };
      if (restored) restored.then(deaf, deaf); else deaf();   // (the answers to the restoring requests are still heard, no button is)
      return restored;
    },
    /** Forgets a device that left (`unplugged`) or was closed, and draws the list again. */
    drop(device, unplugged) {
      const entry = this.entries.find(item => item.device === device);
      if (!entry) return;
      let restored;
      if (!unplugged) restored = this.release(entry);
      else {   // (nothing can be sent any more)
        entry.detached = true;
        if (entry.kind === 'spotlight') { clearInterval(entry.timer); spotlightRemote.endHold(entry); }   // (unplugged with a button held: its dot or highlight goes)
        if (entry.onReport) entry.device.removeEventListener('inputreport', entry.onReport);
      }
      this.entries = this.entries.filter(item => item !== entry);
      deviceLog.add(entry, 'info', unplugged ? 'disconnected' : 'closed');
      this.render();
      return restored;
    },
    /** Forget: the driver stops, the device closes and the browser forgets its permission. */
    async forget(entry) {
      const restored = this.drop(entry.device, false);
      await Promise.race([restored, new Promise(done => setTimeout(done, 1000))]);   // (a hanging device never holds Forget up)
      try { await entry.device.close(); } catch (error) { /* already closed */ }
      try { if (entry.device.forget) await entry.device.forget(); } catch (error) { /* an older browser */ }
    },
    /** Once a second while a device is open: the Stream Deck's timer key, the vibrations. */
    startTick() {
      if (this.tickTimer) return;
      this.tickTimer = setInterval(() => {
        if (!this.entries.length) { clearInterval(this.tickTimer); this.tickTimer = null; return; }
        this.update();
        hapticSchedule.check(this.entries);
      }, 1000);
    },
    /** The slide or click changed (updatePresenterView): the Stream Deck keys follow. */
    update() {
      if (!this.entries.length) return;
      const slides = scenes.length + ':' + mainSlideCount;
      const changed = this.slidesSeen !== undefined && this.slidesSeen !== slides;
      this.slidesSeen = slides;
      const edited = this.editing === true && !editorIsOpen();   // (the editor closed: the slide pictures are drawn again)
      this.editing = editorIsOpen();
      this.entries.filter(entry => entry.kind === 'streamdeck').forEach(entry => streamDeck.update(entry, changed, edited));
      if (changed && settingsPanel.isOpen()) this.render();
    },

    /** False while a device press must only light up its row (Settings open, the editor, the hold screen, the Tech check). */
    mayAct() { return !settingsPanel.isOpen() && !editorIsOpen() && !audienceIsHeld() && !techCheck.isOpen(); },
    /** Runs a device action the way its key does. */
    run(action) {
      if (!action || action === 'none' || !this.mayAct()) return;
      if (action === 'next' || action === 'preview' || action === 'back') closePrivatePreview();
      if (action === 'next' || action === 'preview') moveUnlessBlank(goNext);
      else if (action === 'back') moveUnlessBlank(goBack);
      else if (action === 'blank') setBlank(!isBlank());
      else if (action === 'spotlight') pointerTools.toggleSpotlight();
      else if (action === 'zoom') { if (!pointerTools.zoom) ink.stop(); pointerTools.toggleZoom(); }
      else if (action === 'pointer') devicePointer.set(!devicePointer.on);
      else if (action === 'timer') presenterTimer.togglePause();
      updatePresenterView();
    },
    /** A press: the Tech check hears it; the row in Settings lights up. */
    pressed(entry, what) {
      if (this.lastPress) this.lastPress(entry.name + ': ' + what);
    },
    /** Lights a device's row while one of its buttons is held. */
    showPressed(entry, lit) {
      entry.lit = lit;
      const row = byId('deviceList').querySelector('[data-device="' + this.entries.indexOf(entry) + '"]');
      if (!row) return;
      row.querySelectorAll('[data-key]').forEach(key => key.classList.toggle('is-lit', lit.includes(isNaN(key.dataset.key) ? key.dataset.key : Number(key.dataset.key))));
    },
    /** Shows a device's last pointer motion in its row. */
    showMotion(entry, move) {
      const row = byId('deviceList').querySelector('[data-device="' + this.entries.indexOf(entry) + '"] .device-motion');
      if (row) row.textContent = ui('devices.motion', { dx: move.dx, dy: move.dy });
    },

    /* ---- Settings › Screens and devices › Stream Deck and Logitech Spotlight ---- */
    /** A select of device actions. */
    selectHtml(name, value, extra) {
      return '<select data-set="' + name + '"' + (extra || '') + '>' + DEVICE_ACTIONS.map(action => '<option value="' + action + '"' + (action === value ? ' selected' : '') + '>' + escapeHtml(ui('devices.action.' + action)) + '</option>').join('') + '</select>';
    },
    /** The list of devices with their choices. */
    render() {
      const list = byId('deviceList');
      if (!list) return;
      const s = this.settings();
      list.innerHTML = this.entries.length ? this.entries.map((entry, at) => {
        let html = '<div class="device-row" data-device="' + at + '"><div class="device-head"><b>' + escapeHtml(entry.name) + '</b><span>' + escapeHtml(entry.status || '') + '</span>' +
          '<button type="button" data-do="forget">' + escapeHtml(ui('devices.forget')) + '</button></div>';
        if (entry.kind === 'streamdeck' && entry.model && entry.model.protocol) {
          const plan = entry.plan || { keys: [] };
          html += '<div class="device-keys" style="--cols:' + entry.model.cols + '">' + plan.keys.map((key, k) => '<i data-key="' + k + '" title="' + escapeHtml(ui('devices.key', { number: k + 1 })) + '">' +
            escapeHtml(key.type === 'slide' ? String(key.index + 1) : key.type === 'page' ? (key.dir < 0 ? '◀' : '▶') : key.type === 'action' ? ui('devices.action.' + key.action) : '') + '</i>').join('') + '</div>';
          html += '<label class="device-field"><span>' + escapeHtml(ui('devices.brightness')) + '</span><input type="range" min="0" max="100" data-set="deckBrightness" value="' + s.deckBrightness + '"></label>';
          const actions = streamDeck.actions(entry), slots = Math.min(streamDeck.keyCount(entry) - 1, 8);
          html += '<div class="device-field"><span>' + escapeHtml(ui('devices.fixedKeys')) + '</span><div class="device-slots">' +
            Array.from({ length: slots }, (unused, k) => this.selectHtml('deckKey', actions[k] || 'none', ' data-slot="' + k + '" aria-label="' + escapeHtml(ui('devices.key', { number: k + 1 })) + '"')).join('') + '</div></div>';
        } else if (entry.kind === 'spotlight') {
          const h = entry.hidpp || {};
          html += '<div class="device-keys is-buttons"><i data-key="next">' + escapeHtml(ui('devices.action.next')) + '</i><i data-key="back">' + escapeHtml(ui('devices.action.back')) + '</i><small class="device-motion"></small></div>';
          html += '<label class="device-check"><input type="checkbox" data-set="gestures"' + (s.gestures !== false ? ' checked' : '') + '> ' + escapeHtml(ui('devices.gestures')) + '</label>';
          html += '<div class="device-grid">' + [['nextHold', 'devices.nextHold'], ['backHold', 'devices.backHold'], ['nextDouble', 'devices.nextDouble'], ['backDouble', 'devices.backDouble']]
            .map(([name, key]) => '<label class="device-field"><span>' + escapeHtml(ui(key)) + '</span>' + this.selectHtml(name, s[name]) + '</label>').join('') + '</div>';
          html += this.hapticHtml(entry, s.haptics || {});
          if (h.firmware && h.firmware.length) html += '<p class="settings-note">' + escapeHtml(ui('devices.firmware', { list: h.firmware.join(', ') })) + '</p>';
        }
        return html + '</div>';
      }).join('') : '<p class="settings-note">' + escapeHtml(ui(this.supported() ? 'devices.none' : 'devices.notHere')) + '</p>';
      this.entries.forEach(entry => this.showPressed(entry, entry.lit || []));
    },
    /** The vibration choices of a Spotlight (or one line why there are none). */
    hapticHtml(entry, haptics) {
      if (!entry.hidpp || entry.hidpp.index < 0) return '';
      if (!spotlightRemote.canVibrate(entry)) return '<p class="settings-note">' + escapeHtml(ui(entry.hidpp.features[0x19b0] ? 'devices.hapticUnknown' : 'devices.hapticNone')) + '</p>';
      const check = (name, on, key) => '<label class="device-check"><input type="checkbox" data-haptic="' + name + '"' + (on ? ' checked' : '') + '> ' + escapeHtml(ui(key)) + '</label>';
      const pattern = haptics.pattern || '';
      return '<fieldset class="device-haptics"><legend>' + escapeHtml(ui('devices.hapticHeading')) + '</legend>' +
        check('on', haptics.on !== false, 'devices.hapticOn') +
        '<label class="device-field"><span>' + escapeHtml(ui('devices.hapticMinutes')) + '</span><input type="text" data-haptic="minutes" value="' + escapeHtml((Array.isArray(haptics.minutes) ? haptics.minutes : [5, 1]).join(', ')) + '"></label>' +
        check('timeUp', haptics.timeUp !== false, 'devices.hapticTimeUp') + check('over', haptics.over !== false, 'devices.hapticOver') +
        check('slideOver', !!haptics.slideOver, 'devices.hapticSlide') + check('chapter', !!haptics.chapter, 'devices.hapticChapter') +
        '<label class="device-field"><span>' + escapeHtml(ui('devices.hapticPattern')) + '</span><select data-haptic="pattern">' +
        [['', 'devices.patternAuto'], ['short', 'devices.patternShort'], ['long', 'devices.patternLong'], ['double', 'devices.patternDouble']].map(([value, key]) => '<option value="' + value + '"' + (value === pattern ? ' selected' : '') + '>' + escapeHtml(ui(key)) + '</option>').join('') + '</select></label>' +
        '<button type="button" data-do="buzz">' + escapeHtml(ui('devices.hapticTest')) + '</button></fieldset>';
    },
    /** A choice changed in the list. */
    onChange(event) {
      const target = event.target, row = target.closest('[data-device]'), entry = row && this.entries[Number(row.dataset.device)];
      if (!entry) return;
      if (target.dataset.haptic) {
        const haptics = Object.assign({}, this.settings().haptics);
        const name = target.dataset.haptic;
        haptics[name] = name === 'minutes' ? target.value.split(/[,; ]+/).map(Number).filter(value => value > 0 && value < 600) : name === 'pattern' ? target.value : target.checked;
        this.save({ haptics });
        return;
      }
      const name = target.dataset.set;
      if (name === 'deckBrightness') { this.save({ deckBrightness: Number(target.value) }); this.entries.filter(item => item.kind === 'streamdeck').forEach(item => streamDeck.brightness(item, Number(target.value))); }
      else if (name === 'deckKey') {
        const shown = Array.from(row.querySelectorAll('select[data-set="deckKey"]'), select => select.value);
        const keys = Object.assign([], this.settings().deckKeys || STREAM_DECK_DEFAULT_KEYS[32], shown);   // (a smaller Stream Deck keeps the keys of a larger one)
        this.save({ deckKeys: keys });
        streamDeck.refresh(entry, true);
        this.render();
      } else if (name === 'gestures') {
        this.save({ gestures: target.checked });
        spotlightRemote.divert(entry, target.checked);
      } else if (name) {
        this.save({ [name]: target.value });
        this.entries.filter(item => item.kind === 'spotlight').forEach(item => { item.gestures = makeGestureDecoder(spotlightRemote.decoderOptions()); });
      }
    },
    /** A button in a device row: forget the device, or buzz it. */
    onClick(event) {
      const button = event.target.closest('[data-do]'), row = button && button.closest('[data-device]'), entry = row && this.entries[Number(row.dataset.device)];
      if (!entry) return;
      if (button.dataset.do === 'forget') this.forget(entry);
      else if (button.dataset.do === 'buzz') { const pattern = this.settings().haptics.pattern || 'double'; spotlightRemote.vibrate(entry, pattern); }
    },
    /** Shows or hides the device diagnostics and their log. */
    toggleDiagnostics() {
      this.diagnosticsOpen = !this.diagnosticsOpen;
      byId('deviceDiagnostics').hidden = !this.diagnosticsOpen;
      byId('btnDeviceDiagnostics').setAttribute('aria-expanded', String(this.diagnosticsOpen));
      if (this.diagnosticsOpen) {
        deviceLog.add(null, 'info', 'WebHID ' + (navigator.hid ? 'available' : 'not available') + ', page ' + location.protocol + ', ' + navigator.userAgent);
        this.entries.filter(entry => entry.hidpp).forEach(entry => deviceLog.add(entry, 'info', 'features ' + (entry.hidpp.featureList.join(' ') || '-') + ' firmware ' + (entry.hidpp.firmware.join(', ') || '-')));
      }
      this.renderLog();
    },
    /** Writes the device log into the diagnostics box. */
    renderLog() {
      const box = byId('deviceLogText');
      if (!box) return;
      box.textContent = deviceLog.text() || ui('devices.logEmpty');
      box.scrollTop = box.scrollHeight;
    },
    /** Copies the device log to the clipboard. */
    copyLog() {
      const done = () => showToast(ui('devices.logCopied'));
      try { navigator.clipboard.writeText(deviceLog.text()).then(done, () => showToast(ui('devices.logCopyFailed'))); } catch (error) { showToast(ui('devices.logCopyFailed')); }
    },
    /** More › Devices…: Settings at the Devices card. */
    openPanel() { settingsPanel.openAt('devicesSection'); },
    /** The Tech check's step: a press on a connected device (skipped without one). */
    async techStep() {
      if (!navigator.hid) return { status: 'skip', detail: ui('devices.notSupported') };
      if (!this.entries.length) return { status: 'skip', detail: ui('devices.techNone') };
      const asked = techCheck.ask(ui('devices.techAsk', { list: this.entries.map(entry => entry.name).join(', ') }), [{ label: ui('tech.skip'), value: 'skip' }]);
      const pressed = new Promise(resolve => { this.lastPress = resolve; setTimeout(() => resolve(null), CONFIG.techCheck.clickerWaitMs); });
      const first = await Promise.race([asked, pressed]);
      this.lastPress = null;
      if (techCheck.asking) techCheck.asking.resolve('stop');
      if (first === 'skip' || first === 'stop') return { status: 'skip', detail: '' };
      if (!first) return { status: 'fail', detail: ui('devices.techNoPress') };
      return { status: 'pass', detail: first };
    },
  };
/* PRESENTER-ONLY-END */
