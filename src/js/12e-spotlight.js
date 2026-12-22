//@ Section 12e: the Logitech Spotlight and Spotlight 2 over WebHID (HID++ 2.0): messages, feature discovery, gestures, motion, the laser dot (devicePointer) and timed vibrations (spotlightRemote).
//@ uses: pointerTools, laserDot, ink, stage, sendToPeer, sync, presenterTimer, paceTracker, timePlan, plannedTimeLeftMs, state, scenes, titleOf, hidDevices, deviceLog, CONFIG (from 05-sync, 10-timer, 02-state, 03-helpers, 12e-hid-devices, 01-config, 09-controls-pointer, 09-controls-ink, 10b-presenter-preview)
//@ where: presenter-only
  /* ---- Logitech Spotlight (WebHID, section 12e) ----
     Without any Logitech software. WebHID may not open the keyboard and mouse parts of a device (the browser blocks them), so Next
     and Back keep working as plain keys with no set-up. The vendor part (usage page 0xFF00 on a USB receiver, 0xFF43 over Bluetooth)
     speaks HID++ 2.0: long reports 0x11 (20 bytes) [device, feature index, function << 4 | software id, parameters]. Here the page
     finds the features (root 0x0000 getFeature), lists them for Device diagnostics, and when the person wants gestures it diverts
     Next (CID 0xDA) and Back (CID 0xDC) with raw motion (ReprogramControlsV4 0x1B04, setCidReporting, flags 0x33): the buttons then
     send HID++ events instead of keys (event 0: the buttons held now; event 1: dx, dy as signed 16-bit numbers) and this page does
     their work: a tap is Next or Back, a hold shows the highlight, magnifier or laser dot that follows the device's motion, a double
     press can be the black screen. Vibration: PresenterControl 0x1A00, function 1, [length, 0xE8, intensity] (from captures of the
     vendor app on the original Spotlight). Product ids: original Spotlight receiver 0xC53E, Bluetooth 0xB503; Spotlight 2 comes with
     a Logi Bolt receiver (0xC548); its Bluetooth id is found by its HID++ name. None of this was tried on a real device. */
  const HIDPP = { SHORT: 0x10, LONG: 0x11, SW_ID: 0x0a, ROOT: 0x0000, FEATURE_SET: 0x0001, FIRMWARE: 0x0003, NAME: 0x0005, BATTERY: 0x1000, UNIFIED_BATTERY: 0x1004,
    HAPTIC: 0x19b0, PRESENTER: 0x1a00, SENSOR_3D: 0x1a01, REPROG: 0x1b04, WIRELESS_STATUS: 0x1d4b, CID_NEXT: 0x00da, CID_BACK: 0x00dc,
  };
  const LOGITECH_PRODUCTS = { 0xc53e: 'Spotlight receiver', 0xb503: 'Spotlight (Bluetooth)', 0xc548: 'Logi Bolt receiver', 0xc52b: 'Unifying receiver' };

  /** A long HID++ request without its report id (19 bytes). */
  function hidppRequest(device, featureIndex, fn, params) {
    const data = new Uint8Array(19);
    data.set([device & 255, featureIndex & 255, ((fn & 15) << 4) | HIDPP.SW_ID]);
    (params || []).slice(0, 16).forEach((value, at) => { data[3 + at] = value & 255; });
    return data;
  }

  /** An input report as HID++: { device, feature, fn, sw, params, error } (error: the HID++ 2.0 error code of a request; feature 0x8F/0xFF), or null for another report. */
  function hidppParse(reportId, data) {
    if ((reportId !== HIDPP.SHORT && reportId !== HIDPP.LONG) || data.length < 3) return null;
    const bytes = Array.from(data);
    const message = { long: reportId === HIDPP.LONG, device: bytes[0], feature: bytes[1], fn: bytes[2] >> 4, sw: bytes[2] & 15, params: bytes.slice(3), error: 0 };
    if (bytes[1] === 0xff || bytes[1] === 0x8f) { message.error = bytes[4] || -1; message.feature = bytes[2]; message.fn = bytes[3] >> 4; message.sw = bytes[3] & 15; }
    return message;
  }

  /** The control ids held now, from a diverted-buttons event (up to four, two bytes each; 0 ends the list). */
  function hidppHeldButtons(params) {
    const held = [];
    for (let at = 0; at + 1 < Math.min(params.length, 8); at += 2) { const cid = (params[at] << 8) | params[at + 1]; if (cid) held.push(cid); }
    return held;
  }

  /** The motion of a raw-XY event: { dx, dy } as signed 16-bit numbers. */
  function hidppRawXY(params) {
    const signed = (high, low) => { const value = ((high & 255) << 8) | (low & 255); return value >= 0x8000 ? value - 0x10000 : value; };
    return { dx: signed(params[0], params[1]), dy: signed(params[2], params[3]) };
  }

  /** A firmware entity (FirmwareVersion function 1) as text: "RQR12.07_B0021". */
  function hidppFirmwareText(params) {
    const prefix = String.fromCharCode(...params.slice(1, 4)).replace(/[^\x20-\x7e]/g, '');
    const hex = value => (value & 255).toString(16).padStart(2, '0').toUpperCase();
    return prefix + hex(params[4]) + '.' + hex(params[5]) + '_B' + hex(params[6]) + hex(params[7]);
  }

  /** The gesture decoder of two buttons: press / release / tick give the gestures as they happen.
      options: { holdMs, doubleMs, hold: { next, back } (true: a hold has an action), double: { next, back } }.
      Gestures: { type: 'tap' | 'double' | 'holdStart' | 'holdEnd', button }. A tap waits for a possible second press only when that
      button's double press has an action; a long press without a hold action is still a tap. */
  function makeGestureDecoder(options) {
    const buttons = {};
    const of = button => buttons[button] || (buttons[button] = { down: false, at: 0, holding: false, waitingSince: -1, doubled: false });
    return {
      /** A button went down: a double press when it follows a tap in time. */
      press(button, now) {
        const b = of(button), out = [];
        if (b.down) return out;
        b.down = true;
        b.at = now;
        b.holding = false;
        b.doubled = false;
        if (b.waitingSince >= 0 && now - b.waitingSince <= options.doubleMs) { b.waitingSince = -1; b.doubled = true; out.push({ type: 'double', button }); }
        return out;
      },
      /** A button came up: the end of a hold, a tap, or a wait for a second press. */
      release(button, now) {
        const b = of(button), out = [];
        if (!b.down) return out;
        b.down = false;
        if (b.holding) { b.holding = false; out.push({ type: 'holdEnd', button }); return out; }
        if (b.doubled) { b.doubled = false; return out; }
        if (options.double[button]) b.waitingSince = now;
        else out.push({ type: 'tap', button });
        return out;
      },
      /** Called often: a button held long enough starts a hold, a tap with no second press comes out. */
      tick(now) {
        const out = [];
        Object.keys(buttons).forEach(button => {
          const b = buttons[button];
          if (b.down && !b.holding && !b.doubled && options.hold[button] && now - b.at >= options.holdMs) { b.holding = true; b.waitingSince = -1; out.push({ type: 'holdStart', button }); }
          if (!b.down && b.waitingSince >= 0 && now - b.waitingSince > options.doubleMs) { b.waitingSince = -1; out.push({ type: 'tap', button }); }
        });
        return out;
      },
    };
  }

  /** The vibrations due between two looks at the clock (`before` and `now`, each { leftMs, slideOverMs, chapter, running }).
      options: { minutes: [5, 1], timeUp, overEveryMinute, slideOver, chapter }. Returns at most one reason: the most urgent. */
  function hapticDue(before, now, options) {
    if (!before || !now || !now.running) return null;
    const crossed = mark => before.leftMs > mark && now.leftMs <= mark;
    const due = [];
    if (Number.isFinite(now.leftMs) && Number.isFinite(before.leftMs)) {
      if (options.timeUp && crossed(0)) due.push({ reason: 'timeUp', pattern: 'long' });
      (options.minutes || []).forEach(minutes => { if (minutes > 0 && crossed(minutes * 60000)) due.push({ reason: 'left', minutes, pattern: 'double' }); });
      if (options.overEveryMinute && now.leftMs <= -60000 && Math.floor(-now.leftMs / 60000) > Math.floor(Math.max(0, -before.leftMs) / 60000)) due.push({ reason: 'over', minutes: Math.floor(-now.leftMs / 60000), pattern: 'long' });
    }
    if (options.slideOver && before.slideOverMs <= 0 && now.slideOverMs > 0 && before.slide === now.slide) due.push({ reason: 'slide', pattern: 'short' });
    if (options.chapter && before.chapter !== undefined && now.chapter !== before.chapter) due.push({ reason: 'chapter', pattern: 'short' });
    return due[0] || null;
  }

  /* ---- The laser dot: a red dot on the slide at the pointer place (both windows; message 'laser') ---- */
  const devicePointer = {
    on: false,
    /** Shows or hides the dot here and in the other window. */
    set(on) {
      this.on = !!on;
      this.render();
      sendToPeer('laser', { on: this.on });
    },
    /** The state from the other window. */
    apply(payload) { this.on = !!(payload && payload.on); this.render(); },
    /** Shows the device laser dot while it is on. */
    render() {
      if (this.on) laserDot();
      stage.classList.toggle('is-device-laser', this.on);
    },
  };

  /* ---- The driver of one Logitech device ---- */
  const spotlightRemote = {
    MOTION_GAIN: 1.6,   // stage pixels per motion unit

    /** A new driver state for an opened device; then the HID++ discovery. */
    attach(entry) {
      entry.hidpp = { index: -1, features: {}, featureList: [], name: '', firmware: [], cids: [], diverted: false, pending: new Map(), hold: null };
      entry.gestures = makeGestureDecoder(this.decoderOptions());
      entry.held = [];
      entry.timer = setInterval(() => this.tick(entry), 50);
      this.discover(entry).catch(error => deviceLog.add(entry, 'error', 'discovery: ' + (error && error.message || error)));
    },
    /** Lets a Spotlight go: stops its timer and a held button, gives its buttons back to the system. */
    detach(entry) {
      clearInterval(entry.timer);
      this.endHold(entry);
      if (entry.hidpp && entry.hidpp.diverted) return this.divert(entry, false).catch(() => {});
    },
    /** The button decoder's options from the device settings (hold and double-press times, what a hold does). */
    decoderOptions() {
      const s = hidDevices.settings();
      const has = value => !!value && value !== 'none';
      return { holdMs: 450, doubleMs: 320, hold: { next: has(s.nextHold), back: has(s.backHold) }, double: { next: has(s.nextDouble), back: has(s.backDouble) } };
    },
    /** One request and its answer (null after 400 ms or on an error answer, which is logged). */
    request(entry, device, feature, fn, params) {
      const data = hidppRequest(device, feature, fn, params);
      const key = device + ':' + feature + ':' + fn;
      deviceLog.add(entry, 'out', '11 ' + deviceLog.hex(data));
      return new Promise(resolve => {
        const pending = entry.hidpp.pending, waiting = pending.get(key) || [];   // (the same request twice: each keeps its own wait, answered in the order sent)
        const done = answer => {
          clearTimeout(timer);
          const at = waiting.indexOf(reply);
          if (at >= 0) waiting.splice(at, 1);
          if (!waiting.length && pending.get(key) === waiting) pending.delete(key);
          resolve(answer);
        };
        const reply = message => done(message.error ? null : message);
        const timer = setTimeout(() => done(null), 400);
        waiting.push(reply);
        pending.set(key, waiting);
        entry.device.sendReport(HIDPP.LONG, data).catch(error => { deviceLog.add(entry, 'error', error.message); done(null); });
      });
    },
    /** The index of a feature (root getFeature), or 0 when the device has none. */
    async featureIndex(entry, device, id) {
      const answer = await this.request(entry, device, 0, 0, [id >> 8, id & 255]);
      return answer ? answer.params[0] : -1;
    },
    /** Finds the device (its place behind a receiver), its name, firmware, features and buttons; then diverts the buttons when wanted. */
    async discover(entry) {
      const h = entry.hidpp, product = entry.device.productId;
      const receiver = /receiver/i.test(LOGITECH_PRODUCTS[product] || entry.device.productName || '');
      const places = receiver ? [1, 2, 3, 4, 5, 6, 0xff] : [0xff, 1];
      for (const place of places) {
        const index = await this.featureIndex(entry, place, HIDPP.FEATURE_SET);
        if (index > 0) { h.index = place; break; }
      }
      if (h.index < 0) { entry.status = ui('devices.hidppNone'); deviceLog.add(entry, 'info', 'no HID++ 2.0 answer (the remote may be asleep: press a button, then Reconnect)'); hidDevices.render(); return; }
      deviceLog.add(entry, 'info', 'HID++ device index 0x' + h.index.toString(16));
      const setIndex = await this.featureIndex(entry, h.index, HIDPP.FEATURE_SET);
      const count = await this.request(entry, h.index, setIndex, 0, []);
      for (let at = 1; count && at <= count.params[0]; at++) {
        const item = await this.request(entry, h.index, setIndex, 1, [at]);
        if (item) { const id = (item.params[0] << 8) | item.params[1]; h.features[id] = at; h.featureList.push('0x' + id.toString(16).padStart(4, '0') + '@' + at); }
      }
      if (!h.featureList.length) {   // (no list: ask for the features this page uses one by one)
        for (const id of [HIDPP.FIRMWARE, HIDPP.NAME, HIDPP.HAPTIC, HIDPP.PRESENTER, HIDPP.SENSOR_3D, HIDPP.REPROG]) {
          const at = await this.featureIndex(entry, h.index, id);
          if (at > 0) { h.features[id] = at; h.featureList.push('0x' + id.toString(16).padStart(4, '0') + '@' + at); }
        }
      }
      deviceLog.add(entry, 'info', 'features: ' + (h.featureList.join(' ') || 'none listed'));
      if (h.features[HIDPP.NAME]) {
        const length = await this.request(entry, h.index, h.features[HIDPP.NAME], 0, []);
        let name = '';
        for (let at = 0; length && at < length.params[0]; at += 16) {
          const part = await this.request(entry, h.index, h.features[HIDPP.NAME], 1, [at]);
          if (!part) break;
          name += String.fromCharCode(...part.params.slice(0, Math.min(16, length.params[0] - at)));
        }
        h.name = name.replace(/\0/g, '').trim();
        deviceLog.add(entry, 'info', 'name: ' + h.name);
      }
      if (h.features[HIDPP.FIRMWARE]) {
        const entities = await this.request(entry, h.index, h.features[HIDPP.FIRMWARE], 0, []);
        for (let at = 0; entities && at < entities.params[0]; at++) {
          const info = await this.request(entry, h.index, h.features[HIDPP.FIRMWARE], 1, [at]);
          if (info) h.firmware.push(hidppFirmwareText(info.params));
        }
        deviceLog.add(entry, 'info', 'firmware: ' + (h.firmware.join(', ') || '?'));
      }
      if (h.features[HIDPP.REPROG]) {
        const controls = await this.request(entry, h.index, h.features[HIDPP.REPROG], 0, []);
        for (let at = 0; controls && at < controls.params[0]; at++) {
          const info = await this.request(entry, h.index, h.features[HIDPP.REPROG], 1, [at]);
          if (!info) continue;
          const p = info.params, control = { cid: (p[0] << 8) | p[1], task: (p[2] << 8) | p[3], divertable: !!(p[4] & 0x20), rawXY: !!(p[8] & 0x01) };
          h.cids.push(control);
          deviceLog.add(entry, 'info', 'control 0x' + control.cid.toString(16) + ' task 0x' + control.task.toString(16) + (control.divertable ? ' divertable' : '') + (control.rawXY ? ' rawXY' : ''));
        }
      }
      if (entry.detached) return;
      entry.name = h.name || entry.name;
      entry.status = ui('devices.ready');
      if (hidDevices.settings().gestures !== false) await this.divert(entry, true);
      hidDevices.render();
    },
    /** True when the device can vibrate (PresenterControl). */
    canVibrate(entry) { return !!(entry.hidpp && entry.hidpp.features[HIDPP.PRESENTER]); },
    /** Next and Back send HID++ events (with motion) instead of keys; false gives them back as keys. */
    async divert(entry, on) {
      const h = entry.hidpp, feature = h.features[HIDPP.REPROG];
      if (!feature || h.index < 0 || (on && entry.detached)) return;
      if (on) h.diverted = true;   // (a detach while this runs then gives the buttons back)
      for (const cid of [HIDPP.CID_NEXT, HIDPP.CID_BACK]) {
        if (on && entry.detached) return;
        const control = h.cids.find(item => item.cid === cid);
        if (h.cids.length && (!control || !control.divertable)) { deviceLog.add(entry, 'info', 'control 0x' + cid.toString(16) + ' cannot be diverted'); continue; }
        const flags = on ? ((control && !control.rawXY) ? 0x03 : 0x33) : 0x02;
        await this.request(entry, h.index, feature, 3, [cid >> 8, cid & 255, flags, 0, 0]);
      }
      if (on && entry.detached) return;
      h.diverted = on;
      deviceLog.add(entry, 'info', on ? 'Next and Back diverted (gestures on)' : 'Next and Back are keys again');
    },
    /** Vibrates: 'short', 'long' or 'double'. */
    async vibrate(entry, pattern) {
      const feature = entry.hidpp && entry.hidpp.features[HIDPP.PRESENTER];
      if (!feature) return false;
      const buzz = length => this.request(entry, entry.hidpp.index, feature, 1, [length, 0xe8, 0x80]);
      if (pattern === 'double') { await buzz(2); await new Promise(done => setTimeout(done, 380)); await buzz(2); }
      else await buzz(pattern === 'long' ? 8 : 2);
      return true;
    },
    /** An input report: answers to requests, button events, motion; a receiver's "device connected" makes the set-up run again (the remote wakes up with its buttons as keys). */
    onReport(entry, event) {
      const data = new Uint8Array(event.data.buffer, event.data.byteOffset, event.data.byteLength);
      const message = hidppParse(event.reportId, data);
      if (!message) return;
      const h = entry.hidpp;
      if (event.reportId === HIDPP.SHORT && data[1] === 0x41) {   // (HID++ 1.0 device connection: a wake-up)
        if (!(data[3] & 0x40) && h.diverted) setTimeout(() => { if (h.diverted && !entry.detached && hidDevices.settings().gestures !== false) this.divert(entry, true); }, 600);   // (gestures may be turned off meanwhile)
        return;
      }
      const waiting = h.pending.get(message.device + ':' + message.feature + ':' + message.fn);
      if (message.sw === HIDPP.SW_ID && waiting) { waiting[0](message); return; }
      if (entry.detached || message.feature !== h.features[HIDPP.REPROG] || message.sw !== 0) return;
      if (message.fn === 0) this.buttons(entry, hidppHeldButtons(message.params));
      else if (message.fn === 1) this.motion(entry, hidppRawXY(message.params));
    },
    /** The buttons held now: presses and releases for the gesture decoder. */
    buttons(entry, cids) {
      const now = performance.now(), held = cids.map(cid => (cid === HIDPP.CID_NEXT ? 'next' : cid === HIDPP.CID_BACK ? 'back' : 'other'));
      held.filter(button => !entry.held.includes(button)).forEach(button => { this.gestures(entry, entry.gestures.press(button, now)); hidDevices.pressed(entry, button === 'other' ? 'HID++' : ui('devices.action.' + button)); });
      entry.held.filter(button => !held.includes(button)).forEach(button => this.gestures(entry, entry.gestures.release(button, now)));
      entry.held = held;
      hidDevices.showPressed(entry, held);
    },
    /** Runs the gestures that a held button or a lone tap produced since the last tick. */
    tick(entry) { this.gestures(entry, entry.gestures.tick(performance.now())); },
    /** Runs the actions of decoded gestures. */
    gestures(entry, list) {
      const s = hidDevices.settings();
      list.forEach(gesture => {
        deviceLog.add(entry, 'info', 'gesture ' + gesture.type + ' ' + gesture.button);
        if (gesture.button !== 'next' && gesture.button !== 'back') return;   // (a button the app does not know does nothing)
        const name = gesture.button;
        if (gesture.type === 'tap') hidDevices.run(name);
        else if (gesture.type === 'double') hidDevices.run(name === 'next' ? s.nextDouble : s.backDouble);
        else if (gesture.type === 'holdStart') this.startHold(entry, name === 'next' ? s.nextHold : s.backHold);
        else if (gesture.type === 'holdEnd') this.endHold(entry);
      });
    },
    /** A hold shows the highlight ('spotlight'), the magnifier ('zoom') or the laser dot ('pointer') until it ends; another action just runs. */
    startHold(entry, action) {
      if (!hidDevices.mayAct()) return;
      if (!['spotlight', 'zoom', 'pointer'].includes(action)) { hidDevices.run(action); return; }
      entry.hidpp.hold = action;
      if (action === 'pointer') devicePointer.set(true);
      else if (!pointerTools[action]) hidDevices.run(action);
    },
    /** Ends the action of a held button (the pointer goes away, a held tool is turned off). */
    endHold(entry) {
      const action = entry.hidpp && entry.hidpp.hold;
      if (!action) return;
      entry.hidpp.hold = null;
      if (action === 'pointer') devicePointer.set(false);
      else if (pointerTools[action]) hidDevices.run(action);
    },
    /** Motion while a button is held: the highlight, magnifier or dot follows it (in both windows). */
    motion(entry, move) {
      hidDevices.showMotion(entry, move);
      if (!entry.hidpp.hold) return;
      pointerTools.x = Math.min(CONFIG.stage.width, Math.max(0, pointerTools.x + move.dx * this.MOTION_GAIN));
      pointerTools.y = Math.min(CONFIG.stage.height, Math.max(0, pointerTools.y + move.dy * this.MOTION_GAIN));
      pointerTools.changed();
    },
  };

  /* ---- Timed vibrations: the presenter timer and the time plan, looked at every second in the presenting window ---- */
  const hapticSchedule = {
    last: null,
    /** The clock as hapticDue reads it. */
    look() {
      const planned = timePlan.totalMs() > 0, index = state.currentIndex;
      const slideMs = index >= 0 ? presenterTimer.elapsedMs() - paceTracker.enteredAtMs : 0;
      const slidePlan = index >= 0 && planned ? timePlan.durationMs(index) : 0;
      return { running: presenterTimer.initialized && !presenterTimer.paused, leftMs: planned ? plannedTimeLeftMs() : NaN,
        slide: index, slideOverMs: slidePlan > 0 ? slideMs - slidePlan : 0, chapter: index >= 0 && scenes[index] ? titleOf(scenes[index]) : '' };
    },
    /** Each second: a vibration when one is due, on every Spotlight that can vibrate. */
    check(entries) {
      const now = this.look(), s = hidDevices.settings().haptics || {};
      const due = s.on === false ? null : hapticDue(this.last, now, { minutes: Array.isArray(s.minutes) ? s.minutes : [5, 1], timeUp: s.timeUp !== false, overEveryMinute: s.over !== false, slideOver: !!s.slideOver, chapter: !!s.chapter });
      this.last = now;
      if (!due) return;
      entries.filter(entry => entry.kind === 'spotlight' && spotlightRemote.canVibrate(entry)).forEach(entry => {
        deviceLog.add(entry, 'info', 'vibrate: ' + due.reason + (due.minutes ? ' ' + due.minutes : ''));
        spotlightRemote.vibrate(entry, s.pattern || due.pattern);
      });
    },
  };
