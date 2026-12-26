//@ Section 12c: demoMode, Demo mode: a window or screen chosen before the talk, shown full size over the slide in the audience and OBS windows at a press of Demo or O.
//@ uses: screenLink, liveScreen, sync, sendToPeer, stage, deck, cueAccess, currentScene, showToast, ui, talkEnd, selfRunning, updatePresenterView, presenter, liveFrameSize, liveErrorKey, liveCropFit, liveCropClip, liveBoxToSource, obsLink, operatorDesk, liveCamera, cameraNext, cameraPlaceFor, CAMERA_CORNERS, obsWindow, isBlank, clamp, LIVE_RELAY (from 07-screen-link, 07-fx-live-screen, 05-sync, 02-state, 03-helpers, 04-texts, 08-talk-end, 08-navigation-2, 07-fx-live-camera, 12c-obs-window, 03c-interface)
//@ where: presenter-only
  /* ---- Demo mode ----
     The presenting window holds one stream (More › Demo: choose screen, asked from that click). Demo or O puts it over the slide in the
     windows that show the slides; next, back and slide numbers wait until it is off, so the same slide and click come back. The picture
     travels as for Live screen (screenLink, frames until it is connected). Nothing is saved.
     While it is on, its look (camera hidden, small or in another corner, a frozen picture, 2x zoom, a title line) goes with the same message. */
  const DEMO_LOOK_KEYS = { v: 'cam', c: 'corner', k: 'pause', z: 'zoom' };
  const DEMO_PANS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  /** The look a demo starts with. */
  function demoLook() { return { cam: '', corner: '', paused: false, zoom: false, at: { x: .5, y: .5 } }; }
  /** The middle of the zoomed part (parts of the shared picture): half of it shows each way, so it stays a quarter from the edges. */
  function demoZoomAt(x, y) { const keep = value => Math.round(Math.min(.75, Math.max(.25, Number.isFinite(value) ? value : .5)) * 1000) / 1000; return { x: keep(x), y: keep(y) }; }
  /** The part of the shared picture a zoom around `at` shows. */
  function demoZoomCrop(at) { return { x: at.x - .25, y: at.y - .25, w: .5, h: .5 }; }
  /** A camera's box as the demo's look wants it (null: hidden): small shrinks it toward its corner; a corner puts it there. Pixels of `room`. */
  function demoCamBox(box, look, room) {
    if (look.cam === 'off') return null;
    const scale = look.cam === 'small' ? .65 : 1, width = box.width * scale, height = box.height * scale, margin = room.height * .04;
    const right = look.corner ? /right$/.test(look.corner) : box.x + box.width / 2 > room.width / 2;
    const bottom = look.corner ? /^bottom/.test(look.corner) : box.y + box.height / 2 > room.height / 2;
    return { width, height,
      x: look.corner ? (right ? room.width - width - margin : margin) : right ? box.x + box.width - width : box.x,
      y: look.corner ? (bottom ? room.height - height - margin : margin) : bottom ? box.y + box.height - height : box.y };
  }
  /** What a key asks of the demo's look: [action, value], or null. Letters without Shift; Shift with an arrow moves the zoomed part. */
  function demoKeyAction(event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return null;
    if (event.shiftKey) return DEMO_PANS[event.key] ? ['pan', DEMO_PANS[event.key]] : null;
    const action = DEMO_LOOK_KEYS[String(event.key || '').toLowerCase()];
    return action ? [action] : null;
  }
  const demoMode = {
    stream: null,
    asking: null,
    on: false,
    muted: false,
    direct: false,
    source: null,      // presenting window: the video of the stream (the row's preview, and what the frames are drawn from)
    relay: 0,
    busy: false,
    work: null,
    peerCamera: false, // a showing window: the presenting one has a camera (also one only OBS draws)
    shown: false,      // a showing window: the layer is up
    layer: null,
    paused: [],        // the videos and sounds of the hidden slide that a demo stopped
    look: demoLook(),  // presenting window: how the demo shows (camera, pause, zoom)
    title: '',         // presenting window: the title line, until Stop sharing
    still: null,       // presenting window: the frozen picture (JPEG) while paused
    pausing: null,
    lookNow: null,     // a showing window: the look it was told
    titleShown: '',    // a showing window: the title line it was told
    /** True while the slide must stay: here a demo runs, or this window shows one. */
    holds() { return this.on || this.shown; },
    /** Asks which window or screen (the click started it) and keeps it ready. */
    async choose() {
      if (!liveScreen.supported()) { showToast(ui('fx.ls.unsupported')); return; }
      if (this.asking) return;
      const ask = this.asking = {};
      let stream;
      try {
        stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 30 } }, audio: false, selfBrowserSurface: 'exclude', surfaceSwitching: 'include', monitorTypeSurfaces: 'include' });
      } catch (error) { if (this.asking === ask) { this.asking = null; showToast(ui(liveErrorKey(error, false))); } return; }
      if (this.asking !== ask) { stream.getTracks().forEach(track => track.stop()); return; }
      this.asking = null;
      if (this.stream) this.stream.getTracks().forEach(track => track.stop());
      this.stream = stream;
      this.freshLook();   // (a pause or zoom of the other window's picture means nothing on this one)
      const track = stream.getVideoTracks()[0];
      this.muted = track.muted;
      track.addEventListener('ended', () => { if (this.stream === stream) this.forget(); });   // (the browser's own Stop sharing, or the window closed)
      ['mute', 'unmute'].forEach(name => track.addEventListener(name, () => { if (this.stream === stream) { this.muted = name === 'mute'; updatePresenterView(); } }));
      if (!this.source) {
        this.source = document.createElement('video');
        this.source.muted = true;
        this.source.playsInline = true;
      }
      this.source.srcObject = stream;
      this.source.play().catch(() => {});
      screenLink.serve('demo', () => ({ screen: this.stream, camera: null }), () => this.tell(), () => this.on);   // (one frame a second while the demo is off)
      this.tell();
      this.updateRow();
      updatePresenterView();
    },
    /** Demo or O: the chosen picture over the slide, or the slide again. */
    toggle() {
      if (!this.on && !this.stream) { showToast(ui('demo.none')); return; }
      this.set(!this.on);
    },
    set(on) {
      on = !!on && !!this.stream;
      if (on === this.on) return;
      operatorDesk.demoCue = null;   // (started or ended by hand: a Demo cue that waits for the end of a Hold no longer starts it)
      if (on && !screenLink.windows('demo').length) { showToast(ui('demo.noWindow')); return; }   // (nothing could show it, and Next would wait)
      if (on) talkEnd.close();
      this.on = on;
      screenLink.pace('demo');
      this.freshLook();
      if (on) this.pauseMedia(); else this.resumeMedia();
      this.tell();
      if (!on) selfRunning.schedule();
      this.updateRow();
      updatePresenterView();
    },
    /** The sharing ends: the browser's capture stops and every window shows its slide. */
    forget() {
      this.asking = null;
      if (!this.stream) return;
      operatorDesk.demoCue = null;   // (also when Hold has the demo off: the next screen chosen must not start by the old cue)
      this.set(false);
      if (hasPresenterView()) obsLink.hurry();
      this.stream.getTracks().forEach(track => track.stop());
      this.stream = null;
      this.title = '';
      const field = presenter.panel && presenter.panel.querySelector('.presenter-demo-title');
      if (field) field.value = '';
      if (this.source) this.source.srcObject = null;
      screenLink.close('demo');
      this.tell();
      this.updateRow();
      updatePresenterView();
    },
    /** What a window that just joined needs (null: no demo to tell about). */
    snapshot() {
      if (!this.stream) return { on: false, ready: false };
      return Object.assign({ on: this.on, ready: true, direct: false }, this.on ? { look: this.look, title: this.title, camera: this.cameraOn(), still: this.still ? { buffer: this.still, still: true } : null } : null);   // (the paused picture travels with the snapshot, so it cannot arrive before it)
    },
    freshLook() { this.look = demoLook(); this.still = null; this.pausing = null; },
    /** True when a camera shows that the look can act on. */
    cameraOn() {
      const scene = currentScene();
      return !!(liveCamera.on || liveCamera.remote.on || liveCamera.remote.live || liveCamera.inObs || (scene && scene.querySelector('.fx-webcam.is-on, .fx-livescreen.has-camera')));
    },
    /** While the demo is on: the showing windows hear at once that the camera went on or off (C there acts on what they were told). While a message is handled nothing is sent, so the news waits. */
    cameraNews() { if (this.on && !sync.applyingRemoteMessage && this.toldCamera !== this.cameraOn()) this.tell(); },
    /** The corner the camera is in now: the OBS window's, else the bubble's look in this browser. */
    cornerNow() {
      let place = liveCamera.inObs ? cameraPlaceFor(deck, currentScene()).place : liveCamera.look().corner;
      if (place === 'beside-left') place = 'bottom-left';   // (as the OBS window shows it during a demo)
      return CAMERA_CORNERS.includes(place) ? place : 'bottom-right';
    },
    /** O (no action) or a key of the look, pressed in another window. */
    key(action, value) {
      if (!action) this.toggle(); else this.control(action, value);
    },
    /** Changes the look while the demo is on: cam, corner, pause, zoom, at {x, y}, pan [x, y]. */
    control(action, value) {
      if (!this.on) return;
      const look = this.look;
      if (action === 'cam') {
        if (!this.cameraOn()) { liveCamera.toggle(); return; }   // (V as always)
        look.cam = look.cam === '' ? 'small' : look.cam === 'small' ? 'off' : '';
      } else if (action === 'corner' && (value || this.cameraOn())) look.corner = cameraNext(CAMERA_CORNERS, look.corner || this.cornerNow());
      else if (action === 'pause') { this.pause(!look.paused && !this.pausing); return; }
      else if (action === 'zoom') { look.zoom = !look.zoom; look.at = demoZoomAt(.5, .5); }
      else if (action === 'at' && look.zoom && value) look.at = demoZoomAt(value.x, value.y);
      else if (action === 'pan' && look.zoom && Array.isArray(value)) look.at = demoZoomAt(look.at.x + Math.sign(value[0] || 0) * .125, look.at.y + Math.sign(value[1] || 0) * .125);
      else return;
      this.changed();
    },
    changed() { this.tell(); this.updateRow(); updatePresenterView(); },
    /** Freezes the picture as it is at this moment, or goes on. */
    pause(paused) {
      if (!paused) { this.pausing = null; this.still = null; this.look.paused = false; this.changed(); return; }
      const video = this.source;
      if (!video || !video.videoWidth) { showToast(ui('demo.muted')); return; }
      const size = liveFrameSize(video.videoWidth, video.videoHeight, 1920), canvas = document.createElement('canvas');
      canvas.width = size.width;
      canvas.height = size.height;
      canvas.getContext('2d').drawImage(video, 0, 0, size.width, size.height);
      const wait = this.pausing = {};
      new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .92))
        .then(blob => blob && blob.arrayBuffer())
        .then(buffer => {
          if (this.pausing !== wait) return;   // (resumed or stopped meanwhile)
          this.pausing = null;
          if (!buffer) return;
          this.still = buffer;
          this.look.paused = true;
          this.changed();
          this.sendStill();   // (once: a window that joins or comes back, also after a Hold, gets it with its snapshot)
        }).catch(() => { if (this.pausing === wait) this.pausing = null; });
    },
    sendStill() { if (this.on && this.still) sendToPeer('demo-frame', { buffer: this.still, still: true }); },
    /** Presenting window: tells the showing windows, and sends frames to those without the stream. */
    tell() {
      const windows = screenLink.windows('demo');
      if (this.on && !windows.length) { this.set(false); return; }   // (the last window that showed it is gone)
      this.direct = !!this.stream && windows.length > 0 && windows.map(win => screenLink.has('demo', win)).every(Boolean);
      const camera = this.on && this.cameraOn();
      if (!sync.applyingRemoteMessage) this.toldCamera = camera;   // (while a message is handled nothing is sent: cameraNews still has to tell it)
      sendToPeer('demo', Object.assign({ on: this.on, ready: !!this.stream, direct: this.direct }, this.on ? { look: this.look, title: this.title, camera } : null));
      const relay = this.on && !this.direct && !this.look.paused;
      if (relay && !this.relay) this.relay = setInterval(() => this.sendFrame(), LIVE_RELAY.everyMs);
      if (!relay && this.relay) { clearInterval(this.relay); this.relay = 0; }
    },
    /** One frame as JPEG, for a window that has no connection (yet). */
    sendFrame() {
      const video = this.source;
      if (this.busy || !video || !video.videoWidth || !screenLink.windows('demo').length) return;
      this.busy = true;
      const size = liveFrameSize(video.videoWidth, video.videoHeight, this.look.zoom ? 1920 : LIVE_RELAY.maxWidth);
      const canvas = this.work || (this.work = document.createElement('canvas'));
      canvas.width = size.width;
      canvas.height = size.height;
      canvas.getContext('2d').drawImage(video, 0, 0, size.width, size.height);
      new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', LIVE_RELAY.quality))
        .then(blob => blob && blob.arrayBuffer())
        .then(buffer => { if (buffer && this.on && !this.look.paused) sendToPeer('demo-frame', { buffer }); })
        .catch(() => {}).then(() => { this.busy = false; });
    },
    /** A showing window: the layer over the slides (under the camera bubble); in the side-by-side window one layer over both panes. */
    build() {
      if (this.layer) return this.layer;
      const layer = this.layer = document.createElement('div');
      layer.className = 'demo-layer';
      layer.hidden = true;
      layer.setAttribute('aria-hidden', 'true');
      layer.innerHTML = '<video muted playsinline></video><canvas></canvas><div class="demo-title" hidden></div>';
      (sync.view === 'split' ? deck : stage).appendChild(layer);
      const video = layer.querySelector('video');
      ['loadedmetadata', 'resize'].forEach(name => video.addEventListener(name, () => this.place()));
      window.addEventListener('resize', () => this.place());
      return layer;
    },
    /** A showing window: the presenting window's word about the demo. */
    apply(state) {
      if (!sync.isAudience || !sync.kind.audience || sync.view === 'frame' || !state) return;
      const layer = this.build(), video = layer.querySelector('video'), canvas = layer.querySelector('canvas');
      if (!state.ready) {
        screenLink.close('demo');
        video.srcObject = null;
        canvas.width = 0;
      } else if (!state.direct && !(state.look && state.look.paused)) {
        screenLink.ask('demo', (role, stream) => { if (video.srcObject !== stream) video.srcObject = stream; if (this.shown && !(this.lookNow && this.lookNow.paused)) video.play().catch(() => {}); if (!(this.lookNow && this.lookNow.paused)) layer.classList.remove('is-relay'); },   // (paused: the still picture stays)
          () => { video.srcObject = null; layer.classList.add('is-relay'); });   // (the connection went: the frames again)
      }
      const on = !!state.on && !!state.ready;
      const changed = on !== this.shown;
      if (changed) { if (on) this.pauseMedia(); else if (!audienceIsHeld()) this.resumeMedia(); }   // (nothing sounds under the hold screen)
      this.shown = on;
      this.peerCamera = !!state.camera;
      layer.hidden = !on;
      deck.classList.toggle('is-demo', on);
      layer.classList.toggle('is-relay', !video.srcObject);
      // (paused: the video holds its frame at once; during a Hold the still picture does not come, and the live app must not show when the Hold ends)
      if (on && video.srcObject) { if (state.look && state.look.paused) video.pause(); else video.play().catch(() => {}); }
      const look = on && state.look || null, key = JSON.stringify(look && [look.cam, look.corner]);
      this.lookNow = look;
      if (!look || !look.paused) layer.classList.remove('is-paused');   // (paused: set when the still is drawn)
      if (!on) canvas.width = 0;
      deck.dataset.demoCam = (look && look.cam) || '';
      deck.dataset.demoCorner = (look && look.corner) || '';
      const title = layer.querySelector('.demo-title'), words = (on && String(state.title || '')) || '';
      if (title.textContent !== words) title.textContent = words;
      this.titleShown = words;
      title.hidden = !words;
      this.place();
      if ((changed || key !== this.camLook) && sync.view === 'obs') { obsWindow.last = ''; obsWindow.update(); }
      this.camLook = key;
      this.showCameras();
      if (on) setTimeout(() => this.showCameras(), 1500);   // (after a reload the slide's entrance still moves its camera)
    },
    /** A showing window: the whole picture, or the zoomed part of it filling the layer (the crop of Live screen). */
    place() {
      const layer = this.layer, look = this.lookNow;
      if (!layer) return;
      const video = layer.querySelector('video'), canvas = layer.querySelector('canvas');
      [[video, video.videoWidth, video.videoHeight], [canvas, canvas.width, canvas.height]].forEach(([media, width, height]) => {
        if (!look || !look.zoom || !width || !height || !layer.clientWidth || !layer.clientHeight) { media.style.cssText = ''; return; }
        const crop = demoZoomCrop(demoZoomAt(look.at && look.at.x, look.at && look.at.y)), fit = liveCropFit(crop, width / height, layer.clientWidth / layer.clientHeight);
        Object.assign(media.style, { left: fit.left * 100 + '%', top: fit.top * 100 + '%', width: fit.width * 100 + '%', height: fit.height * 100 + '%', objectFit: 'fill', maxWidth: 'none', maxHeight: 'none', clipPath: liveCropClip(crop) });
      });
    },
    /** The OBS window's camera layout as the demo's look wants it (`room`: the window above the YouTube band). */
    camLayout(layout, room) {
      const look = this.shown && this.lookNow;
      if (!look || !layout.box || (!look.cam && !look.corner)) return layout;
      const box = demoCamBox(layout.box, look, room);
      return Object.assign({}, layout, box ? { box: Object.assign({}, layout.box, box) } : { hidden: true });   // (hidden: the camera stays open, so it comes back at once)
    },
    /** A showing window: the slide's own camera pictures (a camera placed on it, a Live screen's webcam) again on top of the layer, at the same place and size. */
    showCameras() {
      const layer = this.layer, scene = currentScene();
      const room = layer.getBoundingClientRect(), found = [], look = this.lookNow || {};
      if (this.shown && scene)
      scene.querySelectorAll('.fx-webcam.is-on, .fx-livescreen.is-on.has-camera .fx-ls-cam').forEach(box => {
        const source = box.querySelector('video'), rect = box.getBoundingClientRect();
        if (!source || !source.srcObject || !rect.width || !room.width || cueAccess.hidden(box)) return;
        found.push({ source, rect, style: getComputedStyle(box) });
      });
      const percent = (value, whole) => Math.round(value / whole * 10000) / 100 + '%';
      const wanted = (look.corner ? found.slice(0, 1) : found).map(({ source, rect, style }) => {   // (one corner holds one camera)
        const at = { x: rect.left - room.left, y: rect.top - room.top, width: rect.width, height: rect.height };
        const box = look.cam || look.corner ? demoCamBox(at, look, room) : at;
        return box && { stream: source.srcObject, transform: getComputedStyle(source).transform,   // (mirrored as on the slide)
          style: { left: percent(box.x, room.width), top: percent(box.y, room.height), width: percent(box.width, room.width),
            height: percent(box.height, room.height), borderRadius: style.borderRadius, border: style.border, boxShadow: style.boxShadow } };
      }).filter(Boolean);
      let copies = Array.from(layer.querySelectorAll('.demo-cam'));
      if (!audienceIsHeld()) copies.forEach(copy => { const video = copy.firstElementChild; if (video.paused) video.play().catch(() => {}); });   // (a Hold pauses every video: a kept copy goes on after it)
      if (copies.length !== wanted.length || !wanted.every((item, at) => copies[at].firstElementChild.srcObject === item.stream)) {   // (a new video element would flash black)
        copies.forEach(copy => copy.remove());
        copies = wanted.map(item => {
          const copy = document.createElement('div'), video = document.createElement('video');
          copy.className = 'demo-cam';
          video.muted = true;
          video.playsInline = true;
          video.srcObject = item.stream;
          copy.appendChild(video);
          layer.appendChild(copy);
          video.play().catch(() => {});
          return copy;
        });
      }
      wanted.forEach((item, at) => { Object.assign(copies[at].style, item.style); copies[at].firstElementChild.style.transform = item.transform; });
    },
    /** A showing window: a frame to draw while it has no connection. */
    frame(data) {
      const layer = this.layer, still = !!(data && data.still);
      const fits = () => this.shown && still === !!(this.lookNow && this.lookNow.paused) && (still || !layer.querySelector('video').srcObject);
      if (!sync.isAudience || !layer || !data || !data.buffer || !fits() || typeof createImageBitmap !== 'function') return;
      createImageBitmap(new Blob([data.buffer], { type: 'image/jpeg' })).then(bitmap => {
        if (!fits()) { bitmap.close(); return; }   // (the demo ended, or paused or went on, while the frame was read)
        const canvas = layer.querySelector('canvas');
        if (canvas.width !== bitmap.width || canvas.height !== bitmap.height) { canvas.width = bitmap.width; canvas.height = bitmap.height; }
        canvas.getContext('2d').drawImage(bitmap, 0, 0);
        bitmap.close();
        if (still) layer.classList.add('is-paused');
        this.place();
      }).catch(() => {});
    },
    /** Stops the videos and sounds that play on the slide behind the demo. */
    pauseMedia() {
      const scene = currentScene();
      this.paused = scene ? Array.from(scene.querySelectorAll('video, audio')).filter(media => !media.paused && !media.hasAttribute('data-fx-runtime')) : [];
      this.paused.forEach(media => media.pause());
    },
    resumeMedia() {
      this.paused.forEach(media => { if (media.isConnected) media.play().catch(() => {}); });
      this.paused = [];
    },
    /** The presenter view's Demo row (only while a window or screen is chosen): what is shared, Demo, Stop sharing and warnings. */
    updateRow() {
      const panel = presenter.panel;
      if (!panel || sync.isAudience) return;
      let row = panel.querySelector('.presenter-demo-row');
      if (!row) {
        if (!this.stream) return;
        row = document.createElement('div');
        row.className = 'presenter-stage-row presenter-demo-row';
        row.innerHTML = '<span class="presenter-prompter-label"></span><span class="presenter-demo-preview"><i hidden></i></span><button type="button" class="presenter-demo-toggle" aria-pressed="false"></button>' +
          ['cam', 'corner', 'pause', 'zoom'].map(act => '<button type="button" class="presenter-demo-look" data-act="' + act + '"></button>').join('') +
          '<button type="button" class="presenter-demo-stop"></button><input type="text" class="presenter-demo-title" maxlength="120"><span class="presenter-demo-state" role="status"></span>';
        const rows = panel.querySelector('.presenter-rows');
        (rows || panel).appendChild(row);
        row.querySelector('.presenter-demo-toggle').addEventListener('click', () => this.toggle());
        row.querySelector('.presenter-demo-stop').addEventListener('click', () => this.forget());
        row.querySelectorAll('.presenter-demo-look').forEach(button => button.addEventListener('click', () => this.control(button.dataset.act)));
        const field = row.querySelector('.presenter-demo-title');
        field.placeholder = ui('demo.title');
        field.setAttribute('aria-label', ui('demo.title'));
        field.addEventListener('input', () => { this.title = field.value.trim(); if (this.on) this.tell(); });
        row.querySelector('.presenter-demo-preview').addEventListener('click', event => {
          const video = this.source, box = video.getBoundingClientRect();
          if (!this.look.zoom || !video.videoWidth || !box.width || !box.height) return;
          this.control('at', liveBoxToSource({ x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height }, liveCropFit(null, video.videoWidth / video.videoHeight, box.width / box.height)));
        });
      }
      row.hidden = !this.stream;
      if (!this.stream) return;
      const preview = row.querySelector('.presenter-demo-preview');
      if (this.source.parentElement !== preview) { preview.prepend(this.source); this.source.play().catch(() => {}); }
      if (this.shownWindows !== screenLink.windows('demo').length || Date.now() - this.toldAt > 3000) { this.shownWindows = screenLink.windows('demo').length; this.toldAt = Date.now(); this.tell(); }   // (a window opened or reloaded since gets it too)
      const surface = (this.stream.getVideoTracks()[0].getSettings() || {}).displaySurface;
      row.querySelector('.presenter-prompter-label').textContent = ui(surface === 'monitor' ? 'demo.surfaceScreen' : surface === 'browser' ? 'demo.surfaceTab' : 'demo.surfaceWindow');
      const toggle = row.querySelector('.presenter-demo-toggle');
      toggle.textContent = ui(this.on ? 'demo.back' : 'demo.show');
      toggle.setAttribute('aria-pressed', String(this.on));
      row.querySelector('.presenter-demo-stop').textContent = ui('fx.ls.stop');
      this.cameraNews();   // (a camera turned on or off in this window)
      const look = this.look, camera = this.on && this.cameraOn();
      const texts = { cam: ui(look.cam === 'off' ? 'demo.camOff' : look.cam === 'small' ? 'demo.camSmall' : 'demo.camOn'), corner: ui('demo.corner'), pause: ui(look.paused ? 'fx.ls.resume' : 'fx.ls.pause'), zoom: ui('demo.zoom') };
      row.querySelectorAll('.presenter-demo-look').forEach(button => {
        const act = button.dataset.act;
        button.hidden = !this.on || ((act === 'cam' || act === 'corner') && !camera);
        button.textContent = texts[act];
        if (act === 'zoom' || act === 'pause') button.setAttribute('aria-pressed', String(act === 'zoom' ? look.zoom : look.paused));
      });
      preview.classList.toggle('is-zoomed', this.on && look.zoom);
      const area = preview.querySelector('i'), video = this.source, box = video.getBoundingClientRect();
      area.hidden = !(this.on && look.zoom && video.videoWidth && box.width);
      if (!area.hidden) {
        const fit = liveCropFit(null, video.videoWidth / video.videoHeight, box.width / box.height), part = demoZoomCrop(look.at);
        Object.assign(area.style, { left: (fit.left + part.x * fit.width) * 100 + '%', top: (fit.top + part.y * fit.height) * 100 + '%', width: part.w * fit.width * 100 + '%', height: part.h * fit.height * 100 + '%' });
      }
      const words = this.on && look.paused ? ui('demo.paused') : this.muted ? ui('demo.muted') : surface === 'browser' ? '' : ui('demo.mirror'), state = row.querySelector('.presenter-demo-state');
      if (state.textContent !== words) state.textContent = words;
    },
  };
  window.addEventListener('pagehide', () => demoMode.forget());
