//@ Section 12c: demoMode, Demo mode: a window or screen chosen before the talk, shown full size over the slide in the audience and OBS windows at a press of Demo or O.
//@ uses: screenLink, liveScreen, sync, sendToPeer, stage, deck, cueAccess, currentScene, showToast, ui, talkEnd, selfRunning, updatePresenterView, presenter, liveFrameSize, liveErrorKey, LIVE_RELAY (from 07-screen-link, 07-fx-live-screen, 05-sync, 02-state, 03-helpers, 04-texts, 08-talk-end, 08-navigation-2)
//@ where: presenter-only
  /* ---- Demo mode ----
     The presenting window holds one stream (More › Demo: choose screen, asked from that click). Demo or O puts it over the slide in the
     windows that show the slides; next, back and slide numbers wait until it is off, so the same slide and click come back. The picture
     travels as for Live screen (screenLink, frames until it is connected). Nothing is saved. */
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
    shown: false,      // a showing window: the layer is up
    layer: null,
    paused: [],        // the videos and sounds of the hidden slide that a demo stopped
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
      screenLink.serve('demo', () => ({ screen: this.stream, camera: null }), () => this.tell());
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
      if (on && !screenLink.windows('demo').length) { showToast(ui('demo.noWindow')); return; }   // (nothing could show it, and Next would wait)
      if (on) talkEnd.close();
      this.on = on;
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
      this.set(false);
      this.stream.getTracks().forEach(track => track.stop());
      this.stream = null;
      if (this.source) this.source.srcObject = null;
      screenLink.close('demo');
      this.tell();
      this.updateRow();
      updatePresenterView();
    },
    /** What a window that just joined needs (null: no demo to tell about). */
    snapshot() { return this.stream ? { on: this.on, ready: true, direct: false } : { on: false, ready: false }; },
    /** Presenting window: tells the showing windows, and sends frames to those without the stream. */
    tell() {
      const windows = screenLink.windows('demo');
      if (this.on && !windows.length) { this.set(false); return; }   // (the last window that showed it is gone)
      this.direct = !!this.stream && windows.length > 0 && windows.map(win => screenLink.has('demo', win)).every(Boolean);
      sendToPeer('demo', { on: this.on, ready: !!this.stream, direct: this.direct });
      const relay = this.on && !this.direct;
      if (relay && !this.relay) this.relay = setInterval(() => this.sendFrame(), LIVE_RELAY.everyMs);
      if (!relay && this.relay) { clearInterval(this.relay); this.relay = 0; }
    },
    /** One frame as JPEG, for a window that has no connection (yet). */
    sendFrame() {
      const video = this.source;
      if (this.busy || !video || !video.videoWidth || !screenLink.windows('demo').length) return;
      this.busy = true;
      const size = liveFrameSize(video.videoWidth, video.videoHeight, LIVE_RELAY.maxWidth);
      const canvas = this.work || (this.work = document.createElement('canvas'));
      canvas.width = size.width;
      canvas.height = size.height;
      canvas.getContext('2d').drawImage(video, 0, 0, size.width, size.height);
      new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', LIVE_RELAY.quality))
        .then(blob => blob && blob.arrayBuffer())
        .then(buffer => { if (buffer && this.on) sendToPeer('demo-frame', { buffer }); })
        .catch(() => {}).then(() => { this.busy = false; });
    },
    /** A showing window: the layer over the slides (under the camera bubble); in the side-by-side window one layer over both panes. */
    build() {
      if (this.layer) return this.layer;
      const layer = this.layer = document.createElement('div');
      layer.className = 'demo-layer';
      layer.hidden = true;
      layer.setAttribute('aria-hidden', 'true');
      layer.innerHTML = '<video muted playsinline></video><canvas></canvas>';
      (sync.view === 'split' ? deck : stage).appendChild(layer);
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
      } else if (!state.direct) {
        screenLink.ask('demo', (role, stream) => { if (video.srcObject !== stream) video.srcObject = stream; if (this.shown) video.play().catch(() => {}); layer.classList.remove('is-relay'); },
          () => { video.srcObject = null; layer.classList.add('is-relay'); });   // (the connection went: the frames again)
      }
      const on = !!state.on && !!state.ready;
      const changed = on !== this.shown;
      if (changed) { if (on) this.pauseMedia(); else if (!audienceIsHeld()) this.resumeMedia(); }   // (nothing sounds under the hold screen)
      this.shown = on;
      layer.hidden = !on;
      deck.classList.toggle('is-demo', on);
      layer.classList.toggle('is-relay', !video.srcObject);
      if (on && video.srcObject) video.play().catch(() => {});
      if (changed && sync.view === 'obs') { obsWindow.last = ''; obsWindow.update(); }
      this.showCameras();
      if (on) setTimeout(() => this.showCameras(), 1500);   // (after a reload the slide's entrance still moves its camera)
    },
    /** A showing window: the slide's own camera pictures (a camera placed on it, a Live screen's webcam) again on top of the layer, at the same place and size. */
    showCameras() {
      const layer = this.layer, scene = currentScene();
      const room = layer.getBoundingClientRect(), wanted = [];
      if (this.shown && scene)
      scene.querySelectorAll('.fx-webcam.is-on, .fx-livescreen.is-on.has-camera .fx-ls-cam').forEach(box => {
        const source = box.querySelector('video'), rect = box.getBoundingClientRect();
        if (!source || !source.srcObject || !rect.width || !room.width || cueAccess.hidden(box)) return;
        const look = getComputedStyle(box), percent = (value, whole) => Math.round(value / whole * 10000) / 100 + '%';
        wanted.push({ stream: source.srcObject, transform: getComputedStyle(source).transform,   // (mirrored as on the slide)
          style: { left: percent(rect.left - room.left, room.width), top: percent(rect.top - room.top, room.height), width: percent(rect.width, room.width),
            height: percent(rect.height, room.height), borderRadius: look.borderRadius, border: look.border, boxShadow: look.boxShadow } });
      });
      const key = JSON.stringify(wanted.map(item => [item.stream.id, item.transform, item.style])), copies = layer.querySelectorAll('.demo-cam');
      if (key === this.cameraKey && copies.length === wanted.length && wanted.every((item, at) => copies[at].firstElementChild.srcObject === item.stream)) return;   // (a new video element would flash black)
      this.cameraKey = key;
      copies.forEach(copy => copy.remove());
      wanted.forEach(item => {
        const copy = document.createElement('div'), video = document.createElement('video');
        copy.className = 'demo-cam';
        Object.assign(copy.style, item.style);
        video.muted = true;
        video.playsInline = true;
        video.srcObject = item.stream;
        video.style.transform = item.transform;
        copy.appendChild(video);
        layer.appendChild(copy);
        video.play().catch(() => {});
      });
    },
    /** A showing window: a frame to draw while it has no connection. */
    frame(data) {
      const layer = this.layer;
      if (!sync.isAudience || !layer || !this.shown || !data || !data.buffer || layer.querySelector('video').srcObject || typeof createImageBitmap !== 'function') return;
      createImageBitmap(new Blob([data.buffer], { type: 'image/jpeg' })).then(bitmap => {
        if (!this.shown || layer.querySelector('video').srcObject) { bitmap.close(); return; }   // (the demo ended while the frame was read)
        const canvas = layer.querySelector('canvas');
        if (canvas.width !== bitmap.width || canvas.height !== bitmap.height) { canvas.width = bitmap.width; canvas.height = bitmap.height; }
        canvas.getContext('2d').drawImage(bitmap, 0, 0);
        bitmap.close();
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
        row.innerHTML = '<span class="presenter-prompter-label"></span><button type="button" class="presenter-demo-toggle" aria-pressed="false"></button><button type="button" class="presenter-demo-stop"></button><span class="presenter-demo-state" role="status"></span>';
        const rows = panel.querySelector('.presenter-rows');
        (rows || panel).appendChild(row);
        row.querySelector('.presenter-demo-toggle').addEventListener('click', () => this.toggle());
        row.querySelector('.presenter-demo-stop').addEventListener('click', () => this.forget());
      }
      row.hidden = !this.stream;
      if (!this.stream) return;
      if (this.source.parentElement !== row) { row.insertBefore(this.source, row.querySelector('.presenter-demo-toggle')); this.source.play().catch(() => {}); }
      if (this.shownWindows !== screenLink.windows('demo').length || Date.now() - this.toldAt > 3000) { this.shownWindows = screenLink.windows('demo').length; this.toldAt = Date.now(); this.tell(); }   // (a window opened or reloaded since gets it too)
      const surface = (this.stream.getVideoTracks()[0].getSettings() || {}).displaySurface;
      row.querySelector('.presenter-prompter-label').textContent = ui(surface === 'monitor' ? 'demo.surfaceScreen' : surface === 'browser' ? 'demo.surfaceTab' : 'demo.surfaceWindow');
      const toggle = row.querySelector('.presenter-demo-toggle');
      toggle.textContent = ui(this.on ? 'demo.back' : 'demo.show');
      toggle.setAttribute('aria-pressed', String(this.on));
      row.querySelector('.presenter-demo-stop').textContent = ui('fx.ls.stop');
      const words = this.muted ? ui('demo.muted') : surface === 'browser' ? '' : ui('demo.mirror'), state = row.querySelector('.presenter-demo-state');
      if (state.textContent !== words) state.textContent = words;
    },
  };
  window.addEventListener('pagehide', () => demoMode.forget());
