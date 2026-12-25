//@ Effects: live camera (cameraBubble, the round or rounded camera picture on the stage that Record a take shares; liveCamera, the bubble while presenting: V or the presenter view, in the window that shows the slides; the fx-webcam element, a camera placed on one slide)
//@ uses: effects, sync, peerWindow, postToWindow, sendToPeer, storage, CONFIG, presenter, scenes, currentScene, stage, showToast, ui, slideText, markSlideText, runSafely, updatePresenterView (from 07-effects-registry, 05-sync, 03-helpers, 01-config, 10-timer, 02-state, 03c-interface, 04-texts, 04b-languages, 10-presenter-bridges)
//@ where: shared
  /* ---- Live camera ----
     The bubble: V (or the presenter view's Camera row) shows your camera on the slides, in a corner, round or rounded, small, medium or large,
     mirrored or not, the background blurred when the browser offers it itself (no library: only a camera that can blur, e.g. Windows Studio
     Effects). The camera is asked only when it is turned on. It lives in the window that shows the slides: the audience window when there is one
     (a picture cannot be sent from window to window of a file opened from disk), else this window. The presenting window then sends `camera`
     { on, look } and the audience window answers `camera-state` { on, live, asking, error, blur }. Nothing is saved in the file; the look is kept
     in this browser. The camera stops at the end of the talk (the closing grid), when the presenter view closes, the editor opens or the page goes.
     The element: <div class="fx-webcam" data-shape="circle"> placed on a slide like a picture (Insert › Camera). As written (editor, thumbnails,
     print, still copies, exports) it is a placeholder with a camera icon; live, in the window that holds the camera, it shows the camera while its
     slide is on screen (asked only when the Turn on camera button on it is pressed, or at once when the bubble is already on; let go when the slide leaves unless the bubble is on). */
  const CAMERA_CORNERS = ['bottom-right', 'bottom-left', 'top-left', 'top-right'];   // (clockwise: Move goes to the next one)
  const CAMERA_SIZES = ['s', 'm', 'l'];
  const CAMERA_SHAPES = ['circle', 'rounded'];
  const CAMERA_FRAMES = ['noframe', 'border', 'shadow', 'border-shadow'];   // (Present with OBS only: a ring and a shadow around the camera's box)
  const CAMERA_LOOK = { corner: 'bottom-right', size: 'm', shape: 'circle', mirror: true, blur: false };

  /** A look (corner, size, shape, mirror, blur) made safe: unknown values become the defaults. */
  function cameraLookOf(value) {
    const look = value && typeof value === 'object' ? value : {};
    return {
      corner: CAMERA_CORNERS.includes(look.corner) ? look.corner : CAMERA_LOOK.corner,
      size: CAMERA_SIZES.includes(look.size) ? look.size : CAMERA_LOOK.size,
      shape: CAMERA_SHAPES.includes(look.shape) ? look.shape : CAMERA_LOOK.shape,
      mirror: look.mirror !== false,
      blur: look.blur === true,
    };
  }
  /** The next value of a list after `value` (the first after the last). */
  function cameraNext(list, value) { return list[(list.indexOf(value) + 1) % list.length]; }
  /** What a failed getUserMedia of the camera means for people (a ui key). */
  function cameraErrorKey(error) {
    const name = error && error.name;
    if (name === 'NotAllowedError' || name === 'SecurityError') return 'cam.denied';
    if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'cam.none';
    return 'cam.failed';
  }

  /* ---- Present with OBS: where the camera is (data-cam on #deck or a slide: "place size shape frame") ---- */
  const CAMERA_PLACES = ['off', ...CAMERA_CORNERS, 'beside-right', 'beside-left', 'half', 'full'];
  /** A data-cam value made safe: { place, size, shape, frame }; what is missing or unknown becomes the default (bottom right, medium, round, no frame). */
  function cameraPlaceOf(value) {
    const words = String(value || '').split(/\s+/);
    return { place: words.find(word => CAMERA_PLACES.includes(word)) || CAMERA_LOOK.corner,
      size: words.find(word => CAMERA_SIZES.includes(word)) || CAMERA_LOOK.size, shape: words.find(word => CAMERA_SHAPES.includes(word)) || CAMERA_LOOK.shape,
      frame: words.find(word => CAMERA_FRAMES.includes(word)) || CAMERA_FRAMES[0] };
  }
  /** The slide's own data-cam, else the talk's. */
  function cameraPlaceFor(deckElement, scene) { return cameraPlaceOf(((scene && scene.getAttribute('data-cam')) || '') + ' ' + ((deckElement && deckElement.getAttribute('data-cam')) || '')); }   // (first word of a kind wins)
  /** True when a camera in a corner lies over `rect` (a box in slide coordinates of `width` x `height`). */
  function cameraCovers(cam, rect, width, height) {
    const box = /^(top|bottom)-/.test(cam.place) && obsLayout(cam, width, height).box;
    return !!box && rect.width > 0 && rect.height > 0 && rect.x < box.x + box.width && rect.x + rect.width > box.x && rect.y < box.y + box.height && rect.y + rect.height > box.y;
  }
  /** In a window of `width` x `height`: where the slide is drawn (pane, null: hidden) and the camera's box (null: none). */
  function obsLayout(cam, width, height) {
    const whole = { x: 0, y: 0, width, height };
    const size = { s: .24, m: .32, l: .42 }[cam.size], round = cam.shape === 'circle' ? '50%' : '4%';
    if (cam.place === 'off') return { pane: whole, box: null };
    if (cam.place === 'full') return { pane: null, box: Object.assign({ radius: '0' }, whole) };
    if (cam.place === 'half') return { pane: { x: 0, y: 0, width: width / 2, height }, box: { x: width / 2, y: 0, width: width / 2, height, radius: '0' } };
    if (cam.place.startsWith('beside')) {
      const slide = width * .72, gap = width * .01, column = width - slide - gap * 2;
      const tall = cam.shape === 'circle' ? column : Math.min(height - gap * 2, column * 1.6);
      const left = cam.place === 'beside-left';
      return { pane: { x: left ? width - slide : 0, y: 0, width: slide, height },
        box: { x: left ? gap : slide + gap, y: (height - tall) / 2, width: column, height: tall, radius: round } };
    }
    const side = height * size, margin = height * .04, [down, right] = cam.place.split('-');
    return { pane: whole, box: { x: right === 'right' ? width - side - margin : margin, y: down === 'bottom' ? height - side - margin : margin, width: side, height: side, radius: cam.shape === 'circle' ? '50%' : '8%' } };
  }

  /* The camera bubble: shared by the live camera and Record a take (js 20e) */
  const cameraBubble = {
    /** True when this browser can ask for a camera. */
    supported() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia); },
    /** Asks the browser for the camera (a square picture, the front camera); the stream, or an error thrown. */
    open() { return navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 480 }, height: { ideal: 480 }, facingMode: 'user' }, audio: false }); },
    /** A bubble on the stage showing `stream` (a run-time part, never saved): a div with a muted video. */
    make(stream) {
      const bubble = document.createElement('div');
      bubble.className = 'cam-bubble';
      bubble.setAttribute('aria-hidden', 'true');
      bubble.setAttribute('data-fx-runtime', '');
      bubble.innerHTML = '<video muted playsinline></video>';
      stage.appendChild(bubble);
      this.show(bubble, stream);
      return bubble;
    },
    /** Puts `stream` in the bubble's video and plays it. */
    show(bubble, stream) {
      const video = bubble.querySelector('video');
      if (video.srcObject !== stream) video.srcObject = stream;
      video.play().catch(() => {});
    },
    /** Stops every track of a stream. */
    stop(stream) { if (stream) stream.getTracks().forEach(track => track.stop()); },
  };

  const liveCamera = {
    stream: null,      // the camera, in the window that holds it
    asking: null,      // the question to the browser while it is open (a promise)
    error: '',         // the ui key of the last failure
    on: false,         // the bubble is wanted (V, the presenter view)
    bubble: null,
    users: new Set(),  // the fx-webcam elements on the slide on screen that show the camera
    blurOffered: false,
    remote: { on: false, live: false, asking: false, error: '', blur: false },   // the presenting window: what the audience window said
    inObs: false,      // the presenting window: the OBS window holds the camera
    /** The look chosen in this browser. */
    look() { return cameraLookOf(storage.read(CONFIG.storageKeys.liveCamera)); },
    /** True when the camera belongs in this window: the audience window, or a presenting window without one. */
    isHost() { return sync.isAudience ? sync.view === '' : !peerWindow() && !this.inObs; },
    /** V or the presenter view's button: the bubble on or off (in the audience window when there is one). */
    toggle() {
      if (this.inObs) { showToast(ui('obs.cameraThere')); return; }
      if (this.isHost()) { this.set(!this.on, this.look()); return; }
      const want = !(this.remote.on || this.remote.asking);
      this.remote = Object.assign({}, this.remote, { on: want, asking: want, error: '' });
      sendToPeer('camera', { on: want, look: this.look() });
      updatePresenterView();
    },
    /** Changes the look (corner, size, shape, mirror, blur), keeps it in this browser and shows it where the camera is. */
    change(part) {
      const look = cameraLookOf(Object.assign(this.look(), part));
      storage.write(CONFIG.storageKeys.liveCamera, look);
      if (this.isHost()) this.set(this.on, look);
      else { sendToPeer('camera', { on: this.remote.on, look }); updatePresenterView(); }
    },
    /** In the window that holds it: the bubble on or off with this look; the camera is asked when it is needed, let go when nothing needs it. */
    async set(on, look) {
      const was = this.on;
      this.on = !!on;
      this.shownLook = cameraLookOf(look);
      if (this.on || this.users.size) await this.start();
      else this.release();
      this.render();
      if (this.on !== was && !sync.isAudience) showToast(ui(this.on && this.stream ? 'cam.on' : 'cam.off'));
    },
    /** Asks for the camera once (a second call waits for the same question); true when there is a picture. */
    async start() {
      if (this.stream) { this.applyBlur(); return true; }
      if (!cameraBubble.supported()) { this.fail('cam.none'); return false; }
      if (!this.asking) {
        this.error = '';
        this.report();
        this.asking = cameraBubble.open().then(stream => {
          if (!this.on && !this.users.size) { cameraBubble.stop(stream); return; }   // (turned off while the browser asked)
          this.stream = stream;
          const track = stream.getVideoTracks()[0];
          if (track) track.addEventListener('ended', () => { this.stream = null; this.on = false; this.render(); });   // (the camera was taken away)
          const caps = track && track.getCapabilities ? track.getCapabilities() : {};
          this.blurOffered = Array.isArray(caps.backgroundBlur) && caps.backgroundBlur.includes(true) && caps.backgroundBlur.includes(false);   // (the browser can switch it: only then is Blur offered)
          this.applyBlur();
        }).catch(error => this.fail(cameraErrorKey(error))).finally(() => { this.asking = null; });
      }
      await this.asking;
      return !!this.stream;
    },
    /** A failure: kept for the presenter view, said once in a window the presenter sees. */
    fail(key) {
      this.error = key;
      this.on = false;
      if (!sync.isAudience) showToast(ui(key));
      this.render();
    },
    /** Blurs the background when the browser offers it and the look asks for it. */
    applyBlur() {
      const track = this.stream && this.stream.getVideoTracks()[0];
      if (!track || !this.blurOffered) return;
      track.applyConstraints({ advanced: [{ backgroundBlur: !!(this.shownLook || this.look()).blur }] }).catch(() => {});
    },
    /** Stops the camera when neither the bubble nor a slide needs it. */
    release() {
      if (this.on || this.users.size) return;
      cameraBubble.stop(this.stream);
      this.stream = null;
    },
    /** Shows the bubble and the slide's camera elements as they are now, and tells the presenting window. */
    render() {
      const look = this.shownLook || this.look();
      if (this.on && this.stream && !this.users.size) {   // (a slide that shows the camera itself: no second one in the corner until it goes)
        if (!this.bubble) this.bubble = cameraBubble.make(this.stream);
        else cameraBubble.show(this.bubble, this.stream);
        Object.assign(this.bubble.dataset, { corner: look.corner, size: look.size, shape: look.shape, mirror: look.mirror ? 'on' : 'off' });
        this.bubble.classList.add('live-cam');
      } else if (this.bubble) { this.bubble.remove(); this.bubble = null; }
      this.users.forEach(el => this.showIn(el));
      this.report();
    },
    /** Sends the state to the presenting window (from the audience window), or refreshes the presenter view here. */
    report() {
      if (sync.isAudience) {
        const other = peerWindow();
        if (other && sync.view === '') postToWindow(other, 'camera-state', { on: this.on && !!this.stream, live: !!this.stream, asking: !!this.asking, error: this.error, blur: this.blurOffered });
        return;
      }
      updatePresenterView();
    },
    /** Ends the camera here (the end of the talk, the editor, the page goes); `tellPeer`: the audience window ends it too. */
    stopAll(tellPeer) {
      if (tellPeer && !sync.isAudience && peerWindow() && (this.remote.on || this.remote.live || this.remote.asking)) sendToPeer('camera', { on: false, stop: true, look: this.look() });   // (stop: also the camera a slide there shows)
      this.remote = { on: false, live: false, asking: false, error: '', blur: this.remote.blur };
      this.on = false;
      this.letGo();
    },
    /** Lets the camera go here: the slide's elements stop showing it and the bubble goes. */
    letGo() {
      const users = Array.from(this.users);
      this.users.clear();
      this.release();
      this.render();
      users.forEach(el => this.showIn(el));
    },
    /** The audience window: the presenter's `camera` message (only the audience window itself holds the camera). */
    fromPresenter(payload) {
      if (!sync.isAudience || sync.view !== '' || !payload) return;
      if (payload.stop) { this.stopAll(false); return; }
      runSafely('camera', () => this.set(!!payload.on, payload.look));
    },
    /** The presenting window: the audience window's `camera-state`. */
    fromAudience(payload) {
      if (sync.isAudience || !payload) return;
      this.remote = { on: !!payload.on, live: !!payload.live, asking: !!payload.asking, error: String(payload.error || ''), blur: !!payload.blur };
      if (this.remote.error && !this.remote.asking) showToast(ui(this.remote.error));
      if (hasPresenterView()) setTimeout(() => demoMode.cameraNews(), 0);   // (after this message: what it tells the windows is not held back)
    },
    /** For the snapshot a new audience window gets: the bubble as it is wanted. A camera running here moves there (this window lets it go). */
    snapshot() {
      if (sync.isAudience) return null;
      if (this.stream || this.on) {
        const was = this.on;
        this.on = false;
        this.letGo();
        this.remote = Object.assign({}, this.remote, { on: was, asking: was });
        return { on: was, look: this.look() };
      }
      return { on: !!this.remote.on, look: this.look() };
    },

    /* ---- The fx-webcam element on a slide ---- */
    /** True for an element of a live slide (not a still copy, a thumbnail or the editor's canvas). */
    isLive(el) { return scenes.includes(el.closest('section.scene')); },
    /** Adds the run-time parts of a live element: the video, and the note of a window that does not hold the camera. */
    build(el) {
      if (!this.isLive(el)) return;
      const video = document.createElement('video');
      video.className = 'fx-webcam-video';
      video.muted = true;
      video.playsInline = true;
      video.setAttribute('aria-hidden', 'true');
      video.setAttribute('data-fx-runtime', '');
      el.appendChild(video);
      const note = document.createElement('span');
      note.className = 'fx-webcam-note';
      note.setAttribute('data-fx-runtime', '');
      el.appendChild(note);
      const ask = document.createElement('button');   // (the camera is asked only on this click, never when the slide comes)
      ask.type = 'button';
      ask.className = 'fx-webcam-ask';
      ask.textContent = slideText('camera.turnOn');
      markSlideText(ask);   // (words on the slide: in the slides' language, round 302)
      ask.setAttribute('data-fx-runtime', '');
      ask.addEventListener('click', event => {
        event.stopPropagation();
        this.users.add(el);
        this.showIn(el);
        this.shownLook = this.shownLook || this.look();
        runSafely('camera', () => this.start().then(() => this.render()));
      });
      el.appendChild(ask);
    },
    /** Its slide comes: in the window that holds the camera, a camera that is already on is shown in it; otherwise it waits for the Turn on camera button. */
    enter(el) {
      if (!this.isLive(el)) return;
      if (!this.isHost() || !(this.on || this.stream)) { this.showIn(el); return; }
      this.users.add(el);
      this.showIn(el);
      this.shownLook = this.shownLook || this.look();
      runSafely('camera', () => this.start().then(() => this.render()));
    },
    /** Its slide goes: the camera is let go unless the bubble or another element needs it. */
    leave(el) {
      if (!this.users.delete(el)) { this.showIn(el); return; }
      this.release();
      this.render();
    },
    /** Shows the state of one element: the camera live in it, or a note that it is live in the audience window. */
    showIn(el) {
      const video = el.querySelector('.fx-webcam-video'), note = el.querySelector('.fx-webcam-note');
      const live = this.users.has(el) && !!this.stream;
      el.classList.toggle('is-on', live);
      el.classList.toggle('is-mirrored', live && (this.shownLook || this.look()).mirror);
      if (video) {
        if (live) { if (video.srcObject !== this.stream) video.srcObject = this.stream; video.play().catch(() => {}); }
        else video.srcObject = null;
      }
      const elsewhere = !sync.isAudience && !this.isHost() && el.closest('section.scene') === currentScene();
      el.classList.toggle('is-elsewhere', elsewhere);
      el.classList.toggle('is-ready', this.isHost() && !live && !this.asking && el.closest('section.scene') === currentScene());   // (the Turn on camera button shows)
      if (note) note.textContent = elsewhere ? ui('fx.camera.elsewhere') : '';
    },

    /* ---- The presenter view's Camera row ---- */
    /** The state this window shows: its own camera, or what the audience window said. */
    state() {
      return this.isHost() ? { on: this.on && !!this.stream, live: !!this.stream, asking: !!this.asking, error: this.error, blur: this.blurOffered, here: true }
        : Object.assign({ here: false }, this.remote);
    },
    /** The presenter view's Camera row (its panel calls this at every slide and click): on or off, and the look while it is on. */
    updateRow() {
      const panel = presenter.panel;
      if (!panel || sync.isAudience) return;
      if (!peerWindow() && !this.isHost()) this.remote = { on: false, live: false, asking: false, error: '', blur: false };
      let row = panel.querySelector('.presenter-cam-row');
      if (!row) {
        row = document.createElement('div');
        row.className = 'presenter-stage-row presenter-cam-row';
        row.innerHTML = '<span class="presenter-prompter-label"></span><button type="button" class="presenter-cam-toggle"></button>' +
          '<span class="presenter-cam-look"><button type="button" data-cam="corner"></button><button type="button" data-cam="size"></button><button type="button" data-cam="shape"></button>' +
          '<button type="button" data-cam="mirror"></button><button type="button" data-cam="blur"></button></span><span class="presenter-cam-state" role="status"></span>';
        const setup = panel.querySelector('.presenter-setup');   // (the set-up box: shown before the talk and from More › Set up)
        if (setup) setup.insertBefore(row, setup.querySelector('.presenter-setup-done')); else panel.appendChild(row);
        row.querySelector('.presenter-cam-toggle').addEventListener('click', () => runSafely('camera', () => this.toggle()));
        row.querySelector('.presenter-cam-look').addEventListener('click', event => {
          const button = event.target.closest('button[data-cam]');
          if (!button) return;
          const look = this.look(), part = button.dataset.cam;
          runSafely('camera', () => this.change(part === 'corner' ? { corner: cameraNext(CAMERA_CORNERS, look.corner) } : part === 'size' ? { size: cameraNext(CAMERA_SIZES, look.size) }
            : part === 'shape' ? { shape: cameraNext(CAMERA_SHAPES, look.shape) } : { [part]: !look[part] }));
        });
      }
      row.hidden = !cameraBubble.supported();
      const state = this.state(), look = this.look();
      row.classList.toggle('is-live', state.live);
      row.querySelector('.presenter-prompter-label').textContent = ui('cam.rowLabel');
      const toggle = row.querySelector('.presenter-cam-toggle');
      toggle.textContent = ui(state.on || state.asking ? 'cam.turnOff' : 'cam.turnOn');
      toggle.setAttribute('aria-pressed', String(!!state.on));
      row.querySelector('.presenter-cam-look').hidden = !state.on;
      const words = { corner: ui('cam.move'), size: ui('cam.size', { size: look.size.toUpperCase() }), shape: ui(look.shape === 'circle' ? 'cam.round' : 'cam.rounded'), mirror: ui('cam.mirror'), blur: ui('cam.blur') };
      row.querySelectorAll('button[data-cam]').forEach(button => {
        const part = button.dataset.cam;
        button.textContent = words[part];
        if (part === 'mirror' || part === 'blur') button.setAttribute('aria-pressed', String(!!look[part]));
      });
      row.querySelector('[data-cam="blur"]').hidden = !state.blur;
      row.querySelector('.presenter-cam-state').textContent = state.asking ? ui('cam.asking') : state.error ? ui(state.error)
        : !state.live ? '' : !state.on ? ui('cam.slideOnly') : ui(state.here ? 'cam.liveHere' : 'cam.liveAudience');
    },
  };
  window.addEventListener('pagehide', () => { cameraBubble.stop(liveCamera.stream); liveCamera.stream = null; });   // (the page goes: the camera light goes out at once)

  effects.push({
    name: 'camera',
    selector: '.fx-webcam',
    build: el => liveCamera.build(el),
    enter: el => liveCamera.enter(el),
    leave: el => liveCamera.leave(el),
    settled: () => true,
  });
