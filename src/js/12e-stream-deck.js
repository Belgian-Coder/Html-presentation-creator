//@ Section 12e: the Elgato Stream Deck over WebHID: models, key layout and pages, key pictures packed into reports, the driver (streamDeck). Opens the PRESENTER-ONLY block (to 12e-hid-devices).
//@ uses: scenes, state, stepsOf, makeStillCopy, stillDeckBox, offscreenBox, nextSlideIndex, presenterTimer, plannedTimeLeftMs, countdownText, timePlan, formatDuration, titleOf, mainSlideCount, root, hidDevices, deviceLog, closePrivatePreview, talkRoutes, COLOR_SETTINGS, THEME_STYLE_TOKENS (from 02-state, 03-helpers, 10-stills-print, 10-talk-routes, 10-timer, 12e-hid-devices, 10b-presenter-preview)
//@ where: presenter-only
/* PRESENTER-ONLY-START: the Stream Deck and the Logitech Spotlight over WebHID (section 12e) go with the presenter view */
  /* ---- Stream Deck (WebHID, section 12e) ----
     Chrome and Edge on a computer only (navigator.hid). The models below come from public protocol notes (the python-elgato-streamdeck
     library and others); none was tested on a real device. Two protocols: the Mini sends BMP pictures in reports with a 16-byte
     header and keys from byte 1; the newer models (Original v2, MK.2, XL, +) send JPEG pictures in 1024-byte reports with an
     8-byte header and keys from byte 4. A key picture is turned (rotate, then mirror) the way the model shows it. */
  const STREAM_DECK_MODELS = [
    { id: 'mini', name: 'Stream Deck Mini', products: [0x0063, 0x0090, 0x00b3, 0x00b8], cols: 3, rows: 2, size: 80, format: 'bmp', rotate: 90, flipH: false, flipV: true, protocol: 1 },
    { id: 'original', name: 'Stream Deck (2017)', products: [0x0060], cols: 5, rows: 3, size: 72, format: 'bmp', rotate: 0, flipH: true, flipV: true, protocol: 0 },
    { id: 'original2', name: 'Stream Deck Original v2', products: [0x006d], cols: 5, rows: 3, size: 72, format: 'jpeg', rotate: 0, flipH: true, flipV: true, protocol: 2 },
    { id: 'mk2', name: 'Stream Deck MK.2', products: [0x0080, 0x00a5, 0x00b9], cols: 5, rows: 3, size: 72, format: 'jpeg', rotate: 0, flipH: true, flipV: true, protocol: 2 },
    { id: 'xl', name: 'Stream Deck XL', products: [0x006c, 0x008f, 0x00ba], cols: 8, rows: 4, size: 96, format: 'jpeg', rotate: 0, flipH: true, flipV: true, protocol: 2 },
    { id: 'plus', name: 'Stream Deck +', products: [0x0084], cols: 4, rows: 2, size: 120, format: 'jpeg', rotate: 0, flipH: false, flipV: false, protocol: 2 },
  ];
  /** The fixed keys a model starts with (the rest show slides). */
  const STREAM_DECK_DEFAULT_KEYS = { 6: ['back', 'next', 'blank'], 8: ['back', 'next', 'blank', 'timer'], 15: ['back', 'next', 'blank', 'timer', 'spotlight', 'zoom', 'preview'], 32: ['back', 'next', 'blank', 'timer', 'spotlight', 'zoom', 'preview'] };

  /** The model of a Stream Deck product id (protocol 0: known but not supported), or null. */
  function streamDeckModel(productId) {
    return STREAM_DECK_MODELS.find(model => model.products.includes(productId)) || null;
  }

  /** What each key shows: the slide keys first (with Back / On page keys when the slides need pages), then the fixed actions on the last keys. */
  function streamDeckLayout(keyCount, actions, slideCount, page) {
    const fixed = actions.filter(action => action && action !== 'none').slice(0, keyCount);
    const room = keyCount - fixed.length;
    const paged = slideCount > room && room >= 3;
    const perPage = paged ? room - 2 : Math.max(0, room);
    const pages = perPage > 0 ? Math.max(1, Math.ceil(slideCount / perPage)) : 1;
    const at = Math.min(Math.max(0, page || 0), pages - 1);
    const keys = [];
    for (let k = 0; k < perPage; k++) { const index = at * perPage + k; keys.push(index < slideCount ? { type: 'slide', index } : { type: 'empty' }); }
    if (paged) keys.push({ type: 'page', dir: -1, enabled: at > 0 }, { type: 'page', dir: 1, enabled: at < pages - 1 });
    fixed.forEach(action => keys.push({ type: 'action', action }));
    while (keys.length < keyCount) keys.push({ type: 'empty' });
    return { keys: keys.slice(0, keyCount), page: at, pages, perPage };
  }

  /** The page of the layout that holds slide number `position` (0-based place in the talk). */
  function streamDeckPageOf(position, perPage) {
    return perPage > 0 && position >= 0 ? Math.floor(position / perPage) : 0;
  }

  /** The pressed state of each key from an input report (`data` without its report id); null for a report that is not about keys (the dials and touch strip of the +). */
  function streamDeckKeyStates(model, data) {
    const count = model.cols * model.rows;
    if (model.protocol === 1) return Array.from(data.subarray(0, count), value => value !== 0);
    if (data[0] !== 0) return null;
    return Array.from(data.subarray(3, 3 + count), value => value !== 0);
  }

  /** The output reports (report id 2, without the id: 1023 bytes each) that carry the picture `bytes` to key `key`. */
  function streamDeckImageReports(model, key, bytes) {
    const v1 = model.protocol === 1, headerSize = v1 ? 15 : 7, room = 1023 - headerSize, reports = [];
    let sent = 0, page = 0;
    do {
      const chunk = bytes.subarray(sent, sent + room), last = sent + chunk.length >= bytes.length ? 1 : 0;
      const data = new Uint8Array(1023);
      if (v1) data.set([0x01, page, 0x00, last, key + 1]);
      else data.set([0x07, key, last, chunk.length & 255, chunk.length >> 8, page & 255, page >> 8]);
      data.set(chunk, headerSize);
      reports.push(data);
      sent += chunk.length;
      page++;
    } while (sent < bytes.length);
    return reports;
  }

  /** The feature report that sets the brightness (0-100): { id, data } (data without the report id). */
  function streamDeckBrightnessReport(model, percent) {
    const value = Math.min(100, Math.max(0, Math.round(percent)));
    if (model.protocol === 1) { const data = new Uint8Array(16); data.set([0x55, 0xaa, 0xd1, 0x01, value]); return { id: 0x05, data }; }
    const data = new Uint8Array(31);
    data.set([0x08, value]);
    return { id: 0x03, data };
  }

  /** The RGBA pixels of a square picture turned the way a key shows them: rotated `rotate` degrees counter-clockwise, then mirrored left-right (flipH) and top-bottom (flipV). */
  function streamDeckTransform(rgba, size, rotate, flipH, flipV) {
    const out = new Uint8ClampedArray(size * size * 4), last = size - 1, turn = ((rotate % 360) + 360) % 360;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const fx = flipH ? last - x : x, fy = flipV ? last - y : y;
        let sx = fx, sy = fy;
        if (turn === 90) { sx = last - fy; sy = fx; }
        else if (turn === 180) { sx = last - fx; sy = last - fy; }
        else if (turn === 270) { sx = fy; sy = last - fx; }
        const from = (sy * size + sx) * 4, to = (y * size + x) * 4;
        out[to] = rgba[from]; out[to + 1] = rgba[from + 1]; out[to + 2] = rgba[from + 2]; out[to + 3] = 255;
      }
    }
    return out;
  }

  /** A 24-bit BMP file (bottom row first, blue-green-red) of RGBA pixels. */
  function streamDeckBmp(rgba, width, height) {
    const rowSize = Math.ceil(width * 3 / 4) * 4, size = 54 + rowSize * height, bytes = new Uint8Array(size), view = new DataView(bytes.buffer);
    bytes[0] = 0x42; bytes[1] = 0x4d;
    view.setUint32(2, size, true); view.setUint32(10, 54, true); view.setUint32(14, 40, true);
    view.setInt32(18, width, true); view.setInt32(22, height, true); view.setUint16(26, 1, true); view.setUint16(28, 24, true);
    view.setUint32(34, rowSize * height, true); view.setInt32(38, 2835, true); view.setInt32(42, 2835, true);
    for (let y = 0; y < height; y++) {
      const row = 54 + (height - 1 - y) * rowSize;
      for (let x = 0; x < width; x++) {
        const from = (y * width + x) * 4, to = row + x * 3;
        bytes[to] = rgba[from + 2]; bytes[to + 1] = rgba[from + 1]; bytes[to + 2] = rgba[from];
      }
    }
    return bytes;
  }

  /** The slides of the talk in the order Next goes (skipped and backup slides left out). */
  function streamDeckSlides() {
    const list = [];
    for (let index = nextSlideIndex(-1); index >= 0 && index < mainSlideCount && list.length <= scenes.length; index = nextSlideIndex(index)) list.push(index);
    return list;
  }

  /* The driver: one connected Stream Deck. hidDevices (12e-hid-devices) opens it and hands the input reports here; the key
     pictures are drawn on a canvas and written one key at a time (at most one write in flight, THROTTLE_MS between keys, only
     keys whose picture changed). */
  const streamDeck = {
    THROTTLE_MS: 30,
    thumbs: new Map(),     // 'index:step' -> canvas of the slide picture (cleared when the deck changes)
    cssText: null,         // the page's CSS for the slide pictures, made once
    textsSeen: 0,          // counts the text changes (Texts drawer, import)

    /** A new driver state for an opened device. */
    attach(entry) {
      entry.model = streamDeckModel(entry.device.productId);
      entry.page = 0;
      entry.manualPageAt = 0;
      entry.shown = [];       // the signature each key shows now
      entry.faces = [];       // what each key's picture stands for, once it is sent
      entry.queue = new Map();
      entry.writing = false;
      entry.pressed = [];
      if (!entry.model || !entry.model.protocol) return;
      this.brightness(entry, hidDevices.settings().deckBrightness);
      this.refresh(entry, true);
    },
    /** The number of keys of a Stream Deck model. */
    keyCount(entry) { return entry.model ? entry.model.cols * entry.model.rows : 0; },
    /** The fixed actions chosen in Settings, else the model's defaults. */
    actions(entry) {
      const saved = hidDevices.settings().deckKeys, count = this.keyCount(entry);
      if (Array.isArray(saved)) return saved.slice(0, Math.max(0, count - 1));
      return (STREAM_DECK_DEFAULT_KEYS[count] || STREAM_DECK_DEFAULT_KEYS[15]).slice();
    },
    /** Which key shows what on a Stream Deck: the fixed actions, then slide keys of the page that follows the talk. */
    layout(entry) {
      const slides = streamDeckSlides(), keys = this.keyCount(entry);
      const plan = streamDeckLayout(keys, this.actions(entry), slides.length, entry.page);
      const following = Date.now() - entry.manualPageAt > 8000;   // (a page turned by hand stays for a while, then the page follows the talk again)
      if (following) {
        const page = streamDeckPageOf(slides.indexOf(state.currentIndex), plan.perPage);
        if (page !== plan.page && page < plan.pages) return Object.assign(streamDeckLayout(keys, this.actions(entry), slides.length, entry.page = page), { slides });
      }
      entry.page = plan.page;
      return Object.assign(plan, { slides });
    },
    /** Sets the brightness of a Stream Deck's keys (in percent). */
    async brightness(entry, percent) {
      if (!entry.model || !entry.model.protocol) return;
      const report = streamDeckBrightnessReport(entry.model, percent);
      try { await entry.device.sendFeatureReport(report.id, report.data); } catch (error) { deviceLog.add(entry, 'error', 'brightness: ' + error.message); }
    },
    /** Works out what every key should show; queues the keys that changed (all of them when `all`). */
    refresh(entry, all) {
      if (!entry.model || !entry.model.protocol || !entry.device.opened) return;
      const plan = this.layout(entry);
      entry.plan = plan;
      plan.keys.forEach((key, at) => {
        const signature = this.signature(key, plan);
        if (all || entry.shown[at] !== signature) entry.queue.set(at, { key, signature, slide: key.type === 'slide' ? plan.slides[key.index] : undefined });
        else entry.queue.delete(at);   // (turned back before its new picture was sent)
      });
      this.pump(entry);
    },
    /** The text of what a key shows: when it changes, the key is drawn again. */
    signature(key, plan) {
      if (key.type === 'slide') { const index = plan.slides[key.index]; return 'slide:' + index + ':' + (index === state.currentIndex); }
      if (key.type === 'page') return 'page:' + key.dir + ':' + key.enabled + ':' + plan.page + '/' + plan.pages;
      if (key.type === 'action') {
        if (key.action === 'timer') return 'timer:' + this.timerText().text + this.timerText().over;
        if (key.action === 'preview') { const next = this.nextCue(); return 'preview:' + next.index + ':' + next.step; }
        if (key.action === 'blank') return 'blank:' + isBlank();
        if (key.action === 'spotlight' || key.action === 'zoom') return key.action + ':' + !!pointerTools[key.action];
        return 'action:' + key.action;
      }
      return 'empty';
    },
    /** The next click of this slide, else the next slide: { index, step }. */
    nextCue() {
      const index = state.currentIndex;
      if (index >= 0 && state.step < stepsOf(scenes[index])) return { index, step: state.step + 1 };
      return { index: nextSlideIndex(index), step: 0 };
    },
    /** The timer as the key shows it: the countdown of the time plan, else the time spent; over: red. */
    timerText() {
      if (timePlan.totalMs() > 0) return countdownText(plannedTimeLeftMs());
      return { text: formatDuration(presenterTimer.elapsedMs()), over: false };
    },
    /** Writes the queued keys one after another. */
    async pump(entry) {
      if (entry.writing) return;
      entry.writing = true;
      try {
        while (entry.queue.size && entry.device.opened && !entry.detached) {
          const [at, job] = entry.queue.entries().next().value;
          entry.queue.delete(at);
          const canvas = await this.draw(job.key, entry);
          const bytes = await this.encode(canvas, entry.model);
          for (const report of streamDeckImageReports(entry.model, at, bytes)) { if (entry.detached) break; await entry.device.sendReport(0x02, report); }
          entry.shown[at] = job.signature;
          if (entry.faces) entry.faces[at] = job;
          await new Promise(done => setTimeout(done, this.THROTTLE_MS));
        }
      } catch (error) {
        deviceLog.add(entry, 'error', 'key picture: ' + (error && error.message || error));
      } finally { entry.writing = false; }
    },
    /** The picture of one key on a square canvas of the model's size. */
    async draw(key, entry) {
      const size = entry.model.size, canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const g = canvas.getContext('2d');
      g.fillStyle = '#000';
      g.fillRect(0, 0, size, size);
      const label = (text, color, y, scale) => {
        g.fillStyle = color;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = '600 ' + Math.round(size * (scale || 0.2)) + 'px system-ui, sans-serif';
        g.fillText(text, size / 2, y === undefined ? size / 2 : y, size - 6);
      };
      const picture = async (index, step, ring) => {
        const thumb = await this.thumb(index, step);
        const height = Math.round(size * 9 / 16), top = Math.round((size - height) / 2);
        if (thumb) g.drawImage(thumb, 0, top, size, height);
        else { g.fillStyle = '#333'; g.fillRect(0, top, size, height); }
        if (ring) { g.strokeStyle = '#ffb000'; g.lineWidth = Math.max(3, size / 20); g.strokeRect(1, 1, size - 2, size - 2); }
      };
      if (key.type === 'slide') {
        const index = entry.plan.slides[key.index];
        await picture(index, undefined, index === state.currentIndex);
        label(String(key.index + 1), '#fff', size * 0.12, 0.16);
        label((scenes[index] ? titleOf(scenes[index]) : '').slice(0, 14), '#ccc', size * 0.9, 0.12);
      } else if (key.type === 'page') {
        label(key.dir < 0 ? '◀' : '▶', key.enabled ? '#fff' : '#555', size * 0.42, 0.34);
        label((entry.plan.page + 1) + '/' + entry.plan.pages, '#aaa', size * 0.82, 0.16);
      } else if (key.type === 'action') {
        const action = key.action;
        if (action === 'timer') {
          const time = this.timerText();
          label(time.text, time.over ? '#ff4d4d' : '#fff', size / 2, 0.26);
          label(ui('devices.action.timer'), '#aaa', size * 0.85, 0.13);
        } else if (action === 'preview') {
          const next = this.nextCue();
          if (next.index >= 0) await picture(next.index, next.step, false);
          label(ui('devices.action.preview'), '#fff', size * 0.12, 0.13);
        } else {
          const on = (action === 'blank' && isBlank()) || ((action === 'spotlight' || action === 'zoom') && pointerTools[action]);
          if (on) { g.fillStyle = '#7a4d00'; g.fillRect(0, 0, size, size); }
          const symbols = { next: '▶', back: '◀', blank: '■', spotlight: '◉', zoom: '⊕', pointer: '•' };
          label(symbols[action] || '', '#fff', size * 0.4, 0.34);
          label(ui('devices.action.' + action), '#ddd', size * 0.82, 0.14);
        }
      }
      return canvas;
    },
    /** The bytes the model wants: the picture turned, as JPEG or BMP. */
    async encode(canvas, model) {
      const size = model.size, g = canvas.getContext('2d');
      const turned = streamDeckTransform(g.getImageData(0, 0, size, size).data, size, model.rotate, model.flipH, model.flipV);
      if (model.format === 'bmp') return streamDeckBmp(turned, size, size);
      g.putImageData(new ImageData(turned, size, size), 0, 0);
      const blob = await new Promise(done => canvas.toBlob(done, 'image/jpeg', 0.9));
      return new Uint8Array(blob ? await blob.arrayBuffer() : 0);
    },
    /** A small picture (192 x 108) of slide `index` at click `step` (none: the end), from its still copy; null while it cannot be drawn. */
    async thumb(index, step) {
      if (index < 0 || !scenes[index]) return null;
      const id = index + ':' + (step === undefined ? 'end' : step);
      if (this.thumbs.has(id)) return this.thumbs.get(id);
      let canvas = null;
      const host = offscreenBox();
      try {
        const box = stillDeckBox(scenes[index].dataset.name);
        const area = document.createElement('div');
        area.className = 'stage no-transitions still-slide';
        area.style.cssText = 'left:0;top:0;transform:none;';
        area.appendChild(makeStillCopy(index, step));
        box.appendChild(area);
        host.appendChild(box);
        box.querySelectorAll('video').forEach(video => { const still = document.createElement('div'); still.className = video.className; still.style.background = '#000'; video.replaceWith(still); });
        box.querySelectorAll('audio, canvas, script').forEach(item => item.remove());
        const markup = new XMLSerializer().serializeToString(box).replace('<div ', '<div id="deck" ');
        const rootAttributes = Array.from(root.attributes).filter(attribute => /^data-/.test(attribute.name)).map(attribute => ' ' + attribute.name + '="' + escapeHtml(attribute.value) + '"').join('');
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="192" height="108" viewBox="0 0 1600 900"><foreignObject x="0" y="0" width="1600" height="900">' +
          '<div xmlns="http://www.w3.org/1999/xhtml" class="picture-root"' + rootAttributes + ' style="' + escapeHtml(root.getAttribute('style') || '') + '"><style><![CDATA[' + this.pageCss() + ']]></style>' +
          '<div class="picture-body">' + markup + '</div></div></foreignObject></svg>';
        const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
        const image = new Image();
        image.src = url;
        await image.decode();
        canvas = document.createElement('canvas');
        canvas.width = 192;
        canvas.height = 108;
        canvas.getContext('2d').drawImage(image, 0, 0, 192, 108);
      } catch (error) {
        canvas = null;
      } finally { host.remove(); }
      if (canvas) this.thumbs.set(id, canvas);   // (a failed picture is tried again)
      return canvas;
    },
    /** The page's CSS for a picture (html and :root moved to .picture-root, body to .picture-body; no fonts, no animations). */
    pageCss() {
      if (this.cssText !== null) return this.cssText;
      const moved = selector => selector.replace(/:root\b/g, '.picture-root').replace(/(^|[\s,>+~(])html(?![\w-])/g, '$1.picture-root').replace(/(^|[\s,>+~(])body(?![\w-])/g, '$1.picture-body');
      const text = rule => {
        if (rule.type === CSSRule.STYLE_RULE) { const selector = moved(rule.selectorText); return selector === rule.selectorText ? rule.cssText : selector + rule.cssText.slice(rule.selectorText.length); }
        if (rule.type === CSSRule.FONT_FACE_RULE || rule.type === CSSRule.KEYFRAMES_RULE || rule.type === CSSRule.PAGE_RULE || rule.type === CSSRule.IMPORT_RULE) return '';
        if (rule.cssRules && rule.cssText.indexOf('{') > 0) return rule.cssText.slice(0, rule.cssText.indexOf('{')) + '{' + Array.from(rule.cssRules).map(text).join('\n') + '}';
        return rule.cssText;
      };
      const parts = [];
      Array.from(document.styleSheets).forEach(sheet => {
        if (sheet.ownerNode && sheet.ownerNode.id === 'deckFonts') return;
        try { Array.from(sheet.cssRules).forEach(rule => parts.push(text(rule))); } catch (e) { /* a sheet the page cannot read */ }
      });
      this.cssText = (parts.join('\n') + '\n.picture-root, .picture-body { margin: 0; width: 1600px; height: 900px; overflow: hidden; }').split(']]>').join(']]]]><![CDATA[>');
      return this.cssText;
    },
    /** An input report: the keys pressed now; a key that went down runs its action. */
    onReport(entry, event) {
      if (event.reportId !== 0x01 || !entry.model || !entry.model.protocol) return;
      const states = streamDeckKeyStates(entry.model, new Uint8Array(event.data.buffer, event.data.byteOffset, event.data.byteLength));
      if (!states) return;
      states.forEach((down, at) => {
        if (down && !entry.pressed[at]) this.press(entry, at);
      });
      entry.pressed = states;
      hidDevices.showPressed(entry, states.map((down, at) => down ? at : -1).filter(at => at >= 0));
    },
    /** A key went down. */
    press(entry, at) {
      const face = entry.faces && entry.faces[at], key = face ? face.key : entry.plan && entry.plan.keys[at];   // (what the key shows, not what it is about to show)
      hidDevices.pressed(entry, ui('devices.key', { number: at + 1 }));
      if (!key || !hidDevices.mayAct()) return;
      if (key.type === 'page') {
        if (!key.enabled) return;
        entry.page += key.dir;
        entry.manualPageAt = Date.now();
        this.refresh(entry);
      } else if (key.type === 'slide') {
        const index = face ? face.slide : entry.plan.slides[key.index];
        if (index !== undefined) { closePrivatePreview(); goToSlide(index); updatePresenterView(); }
      } else if (key.type === 'action') hidDevices.run(key.action);
    },
    /** The slides or a click changed (or a second went by): keys that show something else are drawn again. */
    update(entry, slidesChanged, edited) {
      const look = this.lookNow(), changed = entry.lookSeen !== undefined && entry.lookSeen !== look;   // a text, the theme, a colour or the talk version changed
      entry.lookSeen = look;
      edited = edited || changed;
      if (slidesChanged || edited) this.thumbs.clear();
      if (edited) this.cssText = null;   // (the editor may have changed the styles too)
      this.refresh(entry, edited);
    },
    /** What the slide pictures depend on besides the slides themselves, as one text. */
    lookNow() {
      const tokens = COLOR_SETTINGS.map(item => item.token).concat(THEME_STYLE_TOKENS);
      return [this.textsSeen, talkRoutes.activeId(), root.dataset.theme].concat(tokens.map(token => root.style.getPropertyValue(token))).join('|');
    },
    /** Clears the keys when the device is let go. */
    async blank(entry) {
      if (!entry.model || entry.model.protocol !== 2 || !entry.device.opened) return;
      try { await entry.device.sendFeatureReport(0x03, new Uint8Array(31).fill(0).map((value, at) => (at === 0 ? 0x02 : 0))); } catch (error) { /* already gone */ }
    },
  };
