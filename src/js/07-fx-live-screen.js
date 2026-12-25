//@ Effects: live screen (another window, tab or screen shared live into the slide; webcam bubble, crop, pause, stop; the audience window shows it too) and its pure crop helpers.
//@ uses: screenLink, effects, effectSend, sync, peerWindow, ui, clamp, showToast, currentScene, presenter, isTouchScreen, slideText, hasPresenterView, extraWindows (from 07-effects-registry, 05-sync, 04-texts, 03-helpers, 03c-interface, 10-timer, 04b-languages)
//@ where: shared
  /* ---- fx-livescreen: a live window in the slide ----
     The HTML as written is the placeholder card (the source's name and a note): the editor, thumbnails, print and still copies show it.
     While presenting, a click on the card's Share button (or on Share in the presenter view's Live screen row) asks the browser for a
     window, tab or screen (getDisplayMedia: never by itself, the browser asks each time). The slide's title stays above it as a slim bar;
     data-camera="bottom-right" (or another corner) adds a round webcam bubble, data-badge="off" hides the LIVE badge, data-crop="x y w h"
     (percent of the shared picture) shows only that part. A small bar (presenting window only) pauses, crops by dragging, turns the
     camera on or off and stops. Leaving the slide stops the sharing: nothing goes on in the background.
     The audience window: the presenting window holds the capture (only it got the click the browser needs). When it can reach the
     audience window's page (same origin: http, https), it gives that window's video the SAME MediaStream (full frame rate, no second
     question). When it cannot (a file opened from disk is its own origin in Chrome), it connects the two by WebRTC (screenLink) and
     sends pictures until that is up: JPEG frames about 10 times a second by postMessage (effectSend), drawn on a canvas there. The extra windows (second language, side by side) get those frames too.
     Nothing is recorded or stored; only Export as a video records what the window shows. */
  const LIVE_CORNERS = ['bottom-right', 'bottom-left', 'top-right', 'top-left'];
  const LIVE_RELAY = { everyMs: 100, maxWidth: 1280, quality: 0.72, cameraWidth: 320 };
  const LIVE_WHOLE = { x: 0, y: 0, w: 1, h: 1 };

  /** "x y w h" (percent, or 0 to 1) as a crop { x, y, w, h } of 0 to 1 inside the picture; null when it is missing or the whole picture. */
  function parseLiveCrop(text) {
    const parts = String(text || '').split(/[\s,;]+/).filter(Boolean).map(part => {
      const number = parseFloat(part);
      return Number.isFinite(number) ? (/%$/.test(part) || number > 1 ? number / 100 : number) : NaN;
    });
    if (parts.length !== 4 || parts.some(part => !Number.isFinite(part))) return null;
    const x = clamp(parts[0], 0, 1), y = clamp(parts[1], 0, 1);
    const w = clamp(parts[2], 0, 1 - x), h = clamp(parts[3], 0, 1 - y);
    if (w < 0.02 || h < 0.02 || (x === 0 && y === 0 && w === 1 && h === 1)) return null;
    return { x, y, w, h };
  }
  /** A crop as the text of data-crop ("10% 5% 60% 60%"); '' for none. */
  function liveCropText(crop) {
    if (!crop) return '';
    const percent = value => Math.round(value * 1000) / 10 + '%';
    return [crop.x, crop.y, crop.w, crop.h].map(percent).join(' ');
  }
  /** Where the picture goes in its box so that the crop (or the whole picture) fits the box without distortion, centred:
      { left, top, width, height } as parts of the box (0 to 1; the box cuts off what lies outside). sourceAspect and boxAspect are width / height. */
  function liveCropFit(crop, sourceAspect, boxAspect) {
    const c = crop || LIVE_WHOLE;
    const source = sourceAspect > 0 ? sourceAspect : 16 / 9, box = boxAspect > 0 ? boxAspect : 16 / 9;
    const region = (c.w * source) / c.h;   // (the crop's own width / height in picture pixels)
    const fitW = region >= box ? 1 : region / box, fitH = region >= box ? box / region : 1;
    const width = fitW / c.w, height = fitH / c.h;
    return { left: (1 - fitW) / 2 - c.x * width, top: (1 - fitH) / 2 - c.y * height, width, height };
  }
  /** A point of the box (0 to 1) as a point of the picture (0 to 1, clamped), with the picture placed by `fit` (liveCropFit). */
  function liveBoxToSource(point, fit) {
    return { x: clamp((point.x - fit.left) / fit.width, 0, 1), y: clamp((point.y - fit.top) / fit.height, 0, 1) };
  }
  /** The crop that a drag from `start` to `end` (points of the box, 0 to 1) chooses inside the shown picture; null when it is too small (a click). */
  function liveCropFromDrag(start, end, fit) {
    const a = liveBoxToSource(start, fit), b = liveBoxToSource(end, fit);
    const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y), w = Math.abs(a.x - b.x), h = Math.abs(a.y - b.y);
    return w < 0.03 || h < 0.03 ? null : { x, y, w, h };
  }
  /** The part of `picked` inside the part already shown (`base`; null: the whole picture), both in parts of the whole picture; null when nothing is left. */
  function liveCropWithin(picked, base) {
    const b = base || LIVE_WHOLE, x = Math.max(picked.x, b.x), y = Math.max(picked.y, b.y);
    const w = Math.min(picked.x + picked.w, b.x + b.w) - x, h = Math.min(picked.y + picked.h, b.y + b.h) - y;
    const crop = { x, y, w, h };
    return w > 0 && h > 0 && parseLiveCrop(liveCropText(crop)) ? crop : null;   // (only what the other window reads back as the same crop: else it would show the whole screen)
  }
  /** The CSS that cuts the picture off at the crop's edges ('' for the whole picture): beside a crop of another shape than its box, the rest would show. */
  function liveCropClip(crop) {
    if (!crop) return '';
    const percent = value => Math.round(Math.max(0, value) * 10000) / 100 + '%';
    return 'inset(' + [crop.y, 1 - crop.x - crop.w, 1 - crop.y - crop.h, crop.x].map(percent).join(' ') + ')';
  }
  /** The size of a sent frame: the picture made smaller to `maxWidth` at most (same shape), whole pixels, at least 2. */
  function liveFrameSize(width, height, maxWidth) {
    if (!(width > 0) || !(height > 0)) return { width: 0, height: 0 };
    const scale = Math.min(1, maxWidth / width);
    return { width: Math.max(2, Math.round(width * scale)), height: Math.max(2, Math.round(height * scale)) };
  }
  /** What a failed getDisplayMedia or getUserMedia means for people (a ui key). */
  function liveErrorKey(error, camera) {
    const name = error && error.name;
    if (name === 'NotAllowedError' || name === 'SecurityError') return camera ? 'fx.ls.cameraDenied' : 'fx.ls.denied';
    if (name === 'NotFoundError' || name === 'OverconstrainedError') return camera ? 'fx.ls.noCamera' : 'fx.ls.failed';
    return camera ? 'fx.ls.cameraFailed' : 'fx.ls.failed';
  }

  const liveScreen = {
    dragViews: new WeakSet(),   // views that listen for a crop drag already (a rebuild keeps the view)
    runs: new WeakMap(),   // element -> { stream, camera, paused, crop, relay, direct } in the presenting window; { on, paused, crop, relay } in the audience window
    /** True when this browser can share a window (a computer with getDisplayMedia; phones and tablets cannot). */
    supported() { return !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia) && !isTouchScreen(); },
    /** The run of an element (a new one when it has none). */
    run(el) {
      if (!this.runs.has(el)) this.runs.set(el, { stream: null, camera: null, paused: false, crop: parseLiveCrop(el.getAttribute('data-crop')), relay: 0, direct: false, on: false });
      return this.runs.get(el);
    },
    /** The corner of the webcam bubble, or '' when the slide has none. */
    corner(el) { const corner = el.getAttribute('data-camera'); return LIVE_CORNERS.includes(corner) ? corner : ''; },
    /** A run-time part (never saved). */
    part(tag, className, parent) {
      const node = document.createElement(tag);
      node.className = className;
      node.setAttribute('data-fx-runtime', '');
      if (parent) parent.appendChild(node);
      return node;
    },
    /** A button of the bar. */
    button(bar, className, onClick) {
      const node = this.part('button', className, bar);
      node.type = 'button';
      node.addEventListener('click', event => { event.stopPropagation(); onClick(); });
      node.addEventListener('pointerdown', event => event.stopPropagation());
      return node;
    },
    /** Adds the run-time parts: the video and canvas in the view, the camera bubble, the badge, the status line, the Share button and the bar. */
    build(el) {
      const view = el.querySelector('.fx-ls-view') || el;
      const video = this.part('video', 'fx-ls-video', view);
      video.muted = true;
      video.playsInline = true;
      video.setAttribute('aria-hidden', 'true');
      video.addEventListener('loadedmetadata', () => this.fit(el));
      video.addEventListener('resize', () => this.fit(el));
      this.part('canvas', 'fx-ls-canvas', view).setAttribute('aria-hidden', 'true');
      this.part('div', 'fx-ls-select', view).setAttribute('aria-hidden', 'true');
      const bubble = this.part('div', 'fx-ls-cam', view);
      bubble.setAttribute('aria-hidden', 'true');
      const camVideo = this.part('video', 'fx-ls-cam-video', bubble);
      camVideo.muted = true;
      camVideo.playsInline = true;
      this.part('canvas', 'fx-ls-cam-canvas', bubble);
      const bar = el.querySelector('.fx-ls-bar');
      if (bar && el.getAttribute('data-badge') !== 'off') {
        const badge = this.part('span', 'fx-ls-badge', bar);
        badge.textContent = ui('fx.ls.live');
      }
      const card = el.querySelector('.fx-ls-card') || view;
      const status = this.part('p', 'fx-ls-msg', card);
      status.setAttribute('role', 'status');
      if (!sync.isAudience) {
        const share = this.button(card, 'fx-ls-start', () => this.start(el));
        share.textContent = ui('fx.ls.share');
        const tools = this.part('div', 'fx-ls-tools', view);
        tools.setAttribute('role', 'toolbar');
        tools.setAttribute('aria-label', ui('fx.ls.toolsLabel'));
        this.button(tools, 'fx-ls-pause', () => this.pause(el, !this.run(el).paused));
        this.button(tools, 'fx-ls-crop', () => this.cropMode(el, !el.classList.contains('is-cropping')));
        this.button(tools, 'fx-ls-whole', () => this.setCrop(el, null));
        this.button(tools, 'fx-ls-camera', () => this.toggleCamera(el));
        this.button(tools, 'fx-ls-stop', () => this.stop(el));
        if (!this.dragViews.has(view)) view.addEventListener('pointerdown', event => this.dragStart(el, event));
        this.dragViews.add(view);
      }
      const run = this.runs.get(el);
      if (run && run.stream) { video.srcObject = run.stream; if (!run.paused) video.play().catch(() => {}); }   // (built again after a text change: the same stream)
      if (run && run.camera) { camVideo.srcObject = run.camera; camVideo.play().catch(() => {}); }
      this.render(el);
    },
    /** The slide comes on screen: the card says what to do (nothing starts by itself). */
    enter(el) { this.render(el); this.fit(el); },
    /** The slide goes: the presenting window stops sharing (the browser's sharing ends too); the audience window forgets the picture. */
    leave(el) {
      if (!sync.isAudience) { this.stop(el); return; }
      const run = this.runs.get(el);
      if (run) { run.on = false; run.paused = false; }
      screenLink.close(this.channel(el));
      this.clearMedia(el);
      this.render(el);
    },
    /** Shows the state: classes (is-on, is-paused, is-relay, has-camera, is-cropped), the bar's words and the status line. */
    render(el, message) {
      const run = this.runs.get(el) || {};
      const on = sync.isAudience ? !!run.on : !!run.stream;
      el.classList.toggle('is-on', on);
      el.classList.toggle('is-paused', on && !!run.paused);
      el.classList.toggle('is-relay', sync.isAudience && !!run.relay);
      el.classList.toggle('has-camera', on && !!run.camera);
      el.classList.toggle('is-cropped', !!run.crop);
      el.setAttribute('data-camera-at', this.corner(el) || 'bottom-right');
      const status = el.querySelector('.fx-ls-msg');
      if (status) {
        const text = message !== undefined ? message
          : sync.isAudience ? (on ? '' : slideText('liveScreen.waiting'))
            : !this.supported() ? ui('fx.ls.unsupported') : '';
        if (message !== undefined || !status.dataset.sticky) status.textContent = text;
        if (message !== undefined) status.dataset.sticky = message ? '1' : '';
      }
      const start = el.querySelector('.fx-ls-start');
      if (start) start.hidden = !this.supported();
      const words = { '.fx-ls-pause': run.paused ? 'fx.ls.resume' : 'fx.ls.pause', '.fx-ls-crop': 'fx.ls.crop', '.fx-ls-whole': 'fx.ls.whole', '.fx-ls-camera': run.camera ? 'fx.ls.cameraOff' : 'fx.ls.cameraOn', '.fx-ls-stop': 'fx.ls.stop' };
      Object.entries(words).forEach(([selector, key]) => { const node = el.querySelector(selector); if (node) node.textContent = ui(key); });
      const crop = el.querySelector('.fx-ls-crop');
      if (crop) crop.setAttribute('aria-pressed', String(el.classList.contains('is-cropping')));
      const whole = el.querySelector('.fx-ls-whole');
      if (whole) whole.hidden = !run.crop;
      const badge = el.querySelector('.fx-ls-badge');
      if (badge) badge.textContent = ui(run.paused ? 'fx.ls.pausedBadge' : 'fx.ls.live');
      if (!sync.isAudience && el.closest('section.scene') === currentScene()) this.updateRow();
    },
    /** Puts the video and the canvas where the crop says (liveCropFit), for the box's shape and the picture's. */
    fit(el) {
      const view = el.querySelector('.fx-ls-view');
      if (!view) return;
      const run = this.runs.get(el) || {};
      const video = el.querySelector('.fx-ls-video'), canvas = el.querySelector('.fx-ls-canvas');
      const width = run.relay ? canvas.width : video && video.videoWidth, height = run.relay ? canvas.height : video && video.videoHeight;
      const place = liveCropFit(run.crop, width && height ? width / height : 0, view.clientWidth && view.clientHeight ? view.clientWidth / view.clientHeight : 0);
      run.fitted = place;
      [video, canvas].forEach(media => {
        if (!media) return;
        media.style.left = place.left * 100 + '%';
        media.style.top = place.top * 100 + '%';
        media.style.width = place.width * 100 + '%';
        media.style.height = place.height * 100 + '%';
        media.style.clipPath = liveCropClip(run.crop);
      });
    },
    /** Asks the browser for a window, tab or screen (a click started it), then shows it here and in the audience window. */
    async start(el) {
      if (!this.supported()) { this.render(el, ui('fx.ls.unsupported')); return; }
      const run = this.run(el);
      if (run.stream || run.starting) return;   // (a second press while the browser asks opens no second share)
      const ask = run.starting = {};
      this.render(el, ui('fx.ls.asking'));
      let stream;
      try {
        stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 30 } }, audio: false, selfBrowserSurface: 'exclude', surfaceSwitching: 'include', monitorTypeSurfaces: 'include' });
      } catch (error) { if (run.starting === ask) { run.starting = null; this.render(el, ui(liveErrorKey(error, false))); } return; }
      if (run.starting !== ask) { stream.getTracks().forEach(track => track.stop()); return; }   // (stopped meanwhile)
      run.starting = null;
      if (!el.isConnected || el.closest('section.scene') !== currentScene()) { stream.getTracks().forEach(track => track.stop()); this.render(el, ''); return; }   // (the slide went while the browser asked)
      run.stream = stream;
      run.paused = false;
      const track = stream.getVideoTracks()[0];
      if (track) track.addEventListener('ended', () => this.stop(el));   // (the browser's own Stop sharing)
      const video = el.querySelector('.fx-ls-video');
      if (video) { video.srcObject = stream; video.play().catch(() => {}); }
      this.render(el, '');
      if (this.corner(el)) await this.toggleCamera(el, true);
      this.tell(el);
    },
    /** Turns the webcam bubble on or off (`on` forces it). */
    async toggleCamera(el, on) {
      const run = this.run(el);
      const want = on === undefined ? !run.camera : on;
      if (!want) {
        run.asking = null;
        if (run.camera) run.camera.getTracks().forEach(track => track.stop());
        run.camera = null;
        const cam = el.querySelector('.fx-ls-cam-video');
        if (cam) cam.srcObject = null;
        this.render(el);
        this.tell(el);
        return;
      }
      if (run.camera || run.asking || !run.stream) return;   // (a second press while the browser asks opens no second camera)
      if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) { showToast(ui('fx.ls.noCamera')); return; }
      const ask = run.asking = {};
      let camera;
      try {
        camera = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 640 }, facingMode: 'user' }, audio: false });
      } catch (error) { if (run.asking === ask) { run.asking = null; showToast(ui(liveErrorKey(error, true))); } return; }
      if (run.asking !== ask) { camera.getTracks().forEach(track => track.stop()); return; }   // (stopped meanwhile)
      run.asking = null;
      run.camera = camera;
      const cam = el.querySelector('.fx-ls-cam-video');
      if (cam) { cam.srcObject = run.camera; cam.play().catch(() => {}); }
      this.render(el);
      this.tell(el);
    },
    /** Pauses (the picture stands still, here and in the audience window) or goes on. */
    pause(el, paused) {
      const run = this.runs.get(el);
      if (!run || !run.stream) return;
      run.paused = !!paused;
      el.querySelectorAll('.fx-ls-video, .fx-ls-cam-video').forEach(video => { if (run.paused) video.pause(); else video.play().catch(() => {}); });
      this.render(el);
      this.tell(el);
    },
    /** Ends the sharing and the camera: the browser's capture stops, the card comes back. */
    stop(el) {
      const run = this.runs.get(el);
      if (run) {
        [run.stream, run.camera].forEach(stream => { if (stream) stream.getTracks().forEach(track => track.stop()); });
        const was = !!run.stream;
        run.stream = null;
        run.camera = null;
        run.asking = null;
        run.paused = false;
        clearInterval(run.relay);
        run.relay = 0;
        if (was) this.tell(el);
      }
      this.cropMode(el, false);
      this.clearMedia(el);
      const asked = run && run.starting;
      if (asked) run.starting = null;
      this.render(el, asked ? '' : undefined);
    },
    /** Empties the videos and canvases. */
    clearMedia(el) {
      el.querySelectorAll('.fx-ls-video, .fx-ls-cam-video').forEach(video => { video.srcObject = null; });
      el.querySelectorAll('.fx-ls-canvas, .fx-ls-cam-canvas').forEach(canvas => { canvas.width = 0; canvas.height = 0; });
    },
    /** A new crop (null: the whole picture): shown here and in the audience window; not saved (data-crop is the one in the file). */
    setCrop(el, crop) {
      this.run(el).crop = crop;
      this.cropMode(el, false);
      this.fit(el);
      this.render(el);
      this.tell(el);
    },
    /** Crop mode on or off: a drag over the picture then chooses the part to show. */
    cropMode(el, on) {
      el.classList.toggle('is-cropping', !!on && !!(this.runs.get(el) || {}).stream);
      const select = el.querySelector('.fx-ls-select');
      if (select) select.style.cssText = '';
      const crop = el.querySelector('.fx-ls-crop');
      if (crop) crop.setAttribute('aria-pressed', String(el.classList.contains('is-cropping')));
    },
    /** A press in crop mode: drag a frame, let go to show that part (a frame too small changes nothing). */
    dragStart(el, event) {
      if (!el.classList.contains('is-cropping') || event.button) return;
      event.stopPropagation();
      event.preventDefault();
      if (event.isPrimary === false) return;   // (a second finger starts no frame of its own)
      const view = el.querySelector('.fx-ls-view'), select = el.querySelector('.fx-ls-select');
      const box = view.getBoundingClientRect();
      const at = e => ({ x: clamp((e.clientX - box.left) / box.width, 0, 1), y: clamp((e.clientY - box.top) / box.height, 0, 1) });
      const start = at(event);
      let end = start;
      const draw = () => {
        select.style.left = Math.min(start.x, end.x) * 100 + '%';
        select.style.top = Math.min(start.y, end.y) * 100 + '%';
        select.style.width = Math.abs(end.x - start.x) * 100 + '%';
        select.style.height = Math.abs(end.y - start.y) * 100 + '%';
      };
      const mine = e => e.pointerId === event.pointerId;   // (a second finger neither moves nor ends the frame)
      const move = e => { if (!mine(e)) return; end = at(e); draw(); };
      const release = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', cancel); };
      const cancel = e => { if (!mine(e)) return; release(); if (el.classList.contains('is-cropping')) this.cropMode(el, true); };   // (the browser took the finger: the frame goes, drag again)
      const up = e => {
        if (!mine(e)) return;
        release();
        if (!el.classList.contains('is-cropping')) return;   // (stopped, or the slide went, during the drag)
        end = at(e);
        const run = this.run(el);
        const fit = run.fitted || liveCropFit(run.crop, 16 / 9, box.width / box.height);
        const drawn = liveCropFromDrag(start, end, fit), picked = drawn && liveCropWithin(drawn, run.crop);   // (both in parts of the whole picture; never wider than what shows)
        if (!picked) { this.cropMode(el, false); return; }
        this.setCrop(el, picked);
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', cancel);
      draw();
    },
    /** Tells the audience window the state, gives it the stream itself when its page can be reached, else starts sending frames. */
    tell(el) {
      const run = this.runs.get(el) || {};
      run.peer = peerWindow();
      run.toldAt = Date.now();
      const windows = this.outputs(), id = this.channel(el);
      if (run.stream) screenLink.serve(id, () => ({ screen: run.stream, camera: run.camera }), () => this.tell(el)); else screenLink.close(id);
      run.direct = !!run.stream && windows.length > 0 && windows.map(win => this.attach(el, win) || screenLink.has(id, win)).every(Boolean);   // (every window that shows slides, one by one: its own video, else a connection)
      effectSend(el, { kind: 'state', on: !!run.stream, paused: !!run.paused, crop: run.crop || null, camera: !!run.camera, direct: run.direct });
      const relay = !!run.stream && !run.direct && windows.length > 0;
      if (relay && !run.relay) run.relay = setInterval(() => this.sendFrames(el), LIVE_RELAY.everyMs);
      if (!relay && run.relay) { clearInterval(run.relay); run.relay = 0; }
    },
    /** The name of an element's picture for the connections between windows: its slide and its place on it. */
    channel(el) {
      const scene = el.closest('section.scene');
      return scene ? 'fx:' + scene.getAttribute('data-name') + ':' + Array.from(scene.querySelectorAll('.fx-livescreen')).indexOf(el) : 'fx';
    },
    /** A showing window: asks for the connection, whose video takes the place of the frames. */
    take(el) {
      screenLink.ask(this.channel(el), (role, stream) => {
        const run = this.run(el), video = el.querySelector(role === 'camera' ? '.fx-ls-cam-video' : '.fx-ls-video');
        stream.lost = false;
        if (!video || !run.on || (run.paused && (video.srcObject || run.relay)) || (video.srcObject && !video.srcObject.viaLink)) return;   // (a paused picture stays as it was, and so does the presenting window's own stream)
        stream.viaLink = true;
        if (video.srcObject !== stream) video.srcObject = stream;
        if (!run.paused) video.play().catch(() => {});
        if (role !== 'camera') { run.relay = false; this.fit(el); this.render(el); }
      }, () => {
        el.querySelectorAll('.fx-ls-video, .fx-ls-cam-video').forEach(video => { if (video.srcObject && video.srcObject.viaLink) video.srcObject.lost = true; });
        if (!this.run(el).paused) this.dropLost(el);
      });
    },
    /** A showing window: videos whose connection went are emptied, so the frames show again (not during a pause: the picture stays). */
    dropLost(el) { el.querySelectorAll('.fx-ls-video, .fx-ls-cam-video').forEach(video => { if (video.srcObject && video.srcObject.lost) video.srcObject = null; }); },
    /** True unless the video has the presenting window's own stream (attach): that one is never replaced by a connection. */
    linkedPicture(el) { const video = el.querySelector('.fx-ls-video'); return !!video && (!video.srcObject || !!video.srcObject.viaLink); },
    /** The windows that show the slides: the audience window and, from the presenter view, the second-language and side-by-side windows. */
    outputs() {
      const extra = hasPresenterView() && !sync.isAudience ? extraWindows.alive().filter(item => !(item.unanswered > 5) && (extraWindows.isAudienceOutput(item) || item.view === 'obs')).map(item => item.win) : [];
      return Array.from(new Set([peerWindow(), ...extra].filter(Boolean)));
    },
    /** The same element in the page of window `peer`, or null when that page cannot be reached (another origin, closed). */
    peerElement(el, peer) {
      const scene = el.closest('section.scene');
      if (!peer || !scene) return null;
      try {
        const index = Array.from(scene.querySelectorAll('.fx-livescreen')).indexOf(el);
        const other = Array.from(peer.document.querySelectorAll('section.scene')).find(item => item.getAttribute('data-name') === scene.getAttribute('data-name'));
        return other ? other.querySelectorAll('.fx-livescreen')[index] || null : null;
      } catch (e) { return null; }   // (a file opened from disk: Chrome keeps the windows apart)
    },
    /** Gives the video in window `peer` this window's streams (true when it worked). */
    attach(el, peer) {
      const run = this.runs.get(el) || {}, other = this.peerElement(el, peer);
      if (!other) return false;
      try {
        const video = other.querySelector('.fx-ls-video'), cam = other.querySelector('.fx-ls-cam-video');
        if (!video) return false;
        if (video.srcObject !== run.stream) video.srcObject = run.stream;
        if (cam && cam.srcObject !== run.camera) cam.srcObject = run.camera || null;
        [video, cam].forEach(media => { if (media && media.srcObject) { if (run.paused) media.pause(); else media.play().catch(() => {}); } });
        return true;
      } catch (e) { return false; }
    },
    /** One frame of the picture (and every other time one of the camera) to the audience window, as JPEG (the relay). */
    sendFrames(el) {
      const run = this.runs.get(el);
      if (!run || !run.stream || run.paused || run.busy || !this.outputs().length) return;
      const video = el.querySelector('.fx-ls-video');
      if (!video || !video.videoWidth) return;
      run.busy = true;
      run.tick = (run.tick || 0) + 1;
      const jobs = [this.frame(el, video, LIVE_RELAY.maxWidth, 'screen')];
      const cam = el.querySelector('.fx-ls-cam-video');
      if (run.camera && cam && cam.videoWidth && run.tick % 2) jobs.push(this.frame(el, cam, LIVE_RELAY.cameraWidth, 'camera'));
      Promise.all(jobs).catch(() => {}).then(() => { run.busy = false; });
    },
    /** Draws a video on a work canvas, makes it a JPEG and sends it. */
    frame(el, video, maxWidth, which) {
      const size = liveFrameSize(video.videoWidth, video.videoHeight, maxWidth);
      const canvas = this.work || (this.work = document.createElement('canvas'));
      canvas.width = size.width;
      canvas.height = size.height;
      canvas.getContext('2d').drawImage(video, 0, 0, size.width, size.height);
      return new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', LIVE_RELAY.quality))
        .then(blob => blob && blob.arrayBuffer())
        .then(buffer => { if (buffer) effectSend(el, { kind: 'frame', which, buffer, width: size.width, height: size.height }); });
    },
    /** A message from the presenting window: the state, or a frame to draw. */
    message(el, data) {
      if (!sync.isAudience || !data) return;
      const run = this.run(el);
      if (data.kind === 'state') {
        const resumed = run.paused && !data.paused;
        run.on = !!data.on;
        run.paused = !!data.paused;
        run.crop = data.crop ? parseLiveCrop(liveCropText(data.crop)) : null;
        run.camera = !!data.camera;
        if (!run.on || data.direct) run.relay = false;
        if (resumed) this.dropLost(el);
        if (!run.on) { this.clearMedia(el); screenLink.close(this.channel(el)); }
        else if (!data.direct || (resumed && screenLink.taking.has(this.channel(el)) && this.linkedPicture(el))) this.take(el);   // (a connection renewed during a pause gives its picture at Resume)
        if (!data.camera) { const cam = el.querySelector('.fx-ls-cam-video'); if (cam) cam.srcObject = null; }
        el.querySelectorAll('.fx-ls-video, .fx-ls-cam-video').forEach(video => { if (video.srcObject) { if (run.paused) video.pause(); else video.play().catch(() => {}); } });
        this.fit(el);
        this.render(el);
        return;
      }
      const own = data.kind === 'frame' && el.querySelector(data.which === 'camera' ? '.fx-ls-cam-video' : '.fx-ls-video');
      if (own && own.srcObject) return;   // (frames for another window: this one has the stream itself)
      if (data.kind === 'frame' && run.on && data.buffer && typeof createImageBitmap === 'function') {
        createImageBitmap(new Blob([data.buffer], { type: 'image/jpeg' })).then(bitmap => {
          const canvas = el.querySelector(data.which === 'camera' ? '.fx-ls-cam-canvas' : '.fx-ls-canvas');
          if (canvas && run.on) {
            const resized = canvas.width !== bitmap.width || canvas.height !== bitmap.height;
            if (resized) { canvas.width = bitmap.width; canvas.height = bitmap.height; }
            canvas.getContext('2d').drawImage(bitmap, 0, 0);
            if (data.which !== 'camera' && (!run.relay || resized)) { run.relay = true; this.fit(el); this.render(el); }
          }
          bitmap.close();
        }).catch(() => {});
      }
    },
    /** The presenter view's Live screen row (its panel calls this at every slide and click): Share, Pause and Stop for the slide's first live screen. */
    updateRow() {
      const panel = presenter.panel;
      if (!panel || sync.isAudience) return;
      let row = panel.querySelector('.presenter-live-row');
      const scene = currentScene(), el = scene && scene.querySelector('.fx-livescreen');
      if (!row) {
        if (!el) return;
        row = document.createElement('div');
        row.className = 'presenter-stage-row presenter-live-row';
        row.innerHTML = '<span class="presenter-prompter-label"></span><button type="button" class="presenter-live-share"></button><button type="button" class="presenter-live-pause"></button><span class="presenter-live-state" role="status"></span>';
        const rows = panel.querySelector('.presenter-rows');   // (with the other rows that open on demand)
        (rows || panel).appendChild(row);
        row.querySelector('.presenter-live-share').addEventListener('click', () => { const live = this.liveOf(); if (live) { if ((this.runs.get(live) || {}).stream) this.stop(live); else this.start(live); } });
        row.querySelector('.presenter-live-pause').addEventListener('click', () => { const live = this.liveOf(); if (live) this.pause(live, !(this.runs.get(live) || {}).paused); });
      }
      row.hidden = !el;
      if (!el) return;
      const run = this.runs.get(el) || {};
      if (run.stream && (run.peer !== peerWindow() || Date.now() - run.toldAt > 3000)) this.tell(el);   // (an audience window opened or reloaded since: it gets the picture too)
      row.querySelector('.presenter-prompter-label').textContent = ui('fx.ls.rowLabel');
      const share = row.querySelector('.presenter-live-share');
      share.textContent = ui(run.stream ? 'fx.ls.stop' : 'fx.ls.share');
      share.disabled = !this.supported();
      const pause = row.querySelector('.presenter-live-pause');
      pause.hidden = !run.stream;
      pause.textContent = ui(run.paused ? 'fx.ls.resume' : 'fx.ls.pause');
      row.querySelector('.presenter-live-state').textContent = !this.supported() ? ui('fx.ls.unsupported')
        : !run.stream ? '' : !this.outputs().length ? ui('fx.ls.stateHere') : run.direct ? ui('fx.ls.stateDirect') : ui('fx.ls.stateRelay');
    },
    /** The live screen of the slide on show, or null. */
    liveOf() { const scene = currentScene(); return scene ? scene.querySelector('.fx-livescreen') : null; },
  };

  effects.push({
    name: 'live-screen',
    selector: '.fx-livescreen',
    build: el => liveScreen.build(el),
    enter: el => liveScreen.enter(el),
    leave: el => liveScreen.leave(el),
    message: (el, data) => liveScreen.message(el, data),
    settled: () => true,
  });
