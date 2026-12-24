//@ Section 12c: obsWindow (?view=obs): a clean slide window for OBS with the camera drawn in it or a key-colour opening; data-cam places it.
//@ uses: sync, WINDOW_KINDS, deck, stage, currentScene, isBlank, audienceHold, moveStage, fitStageToWindow, sendToPeer, liveCamera, cameraBubble, cameraPlaceFor, obsLayout, shareWindowPlan, DECK_ID, ui, cueAccess, root
//@ where: presenter-only
  const OBS_KEYS = ['#00b140', '#0047bb', '#ff00ff'];   // (green, blue, magenta: the overlay window's key colours)
  const obsWindow = {
    KEY: DECK_ID + '-deck.obsWindow',
    way: 'window',     // 'window': the camera is drawn here; 'opening': a flat key colour, OBS puts its camera behind it
    color: 0,
    test: false,
    stream: null,
    asking: null,
    failed: false,
    pane: null,
    box: null,
    last: '',
    beat: 0,

    /** The window's page: the stage in a pane, the camera box above it, and the look kept in this browser. */
    setUp() {
      root.classList.add('is-obs-window');
      try { Object.assign(this, JSON.parse(localStorage.getItem(this.KEY)) || {}); } catch (e) { /* storage blocked */ }
      if (this.way !== 'opening') this.way = 'window';
      if (!OBS_KEYS[this.color]) this.color = 0;
      this.pane = document.createElement('div');
      this.pane.className = 'obs-pane';
      deck.insertBefore(this.pane, stage);
      moveStage(this.pane);
      this.box = document.createElement('div');
      this.box.className = 'obs-cam';
      this.box.hidden = true;
      this.box.innerHTML = '<video muted playsinline></video><span></span>';
      deck.appendChild(this.box);
      this.fitWindow();
      try { localStorage.setItem(this.KEY, JSON.stringify({ way: this.way, color: this.color })); } catch (e) { /* storage blocked */ }   // (Check my slides then knows the camera's default place is in use)
      window.addEventListener('resize', () => { this.last = ''; this.update(); });
      window.addEventListener('pagehide', () => this.release());
      setInterval(() => this.update(), 200);   // (the slide, its clicks, black and hold change without one event)
      this.update();
    },
    /** Sizes the window's inside to 16:9, as large as the screen allows (F11 then fills it). */
    fitWindow() {
      const region = { left: screen.availLeft || 0, top: screen.availTop || 0, width: screen.availWidth, height: screen.availHeight };
      const plan = shareWindowPlan(region, { width: Math.max(0, window.outerWidth - window.innerWidth), height: Math.max(0, window.outerHeight - window.innerHeight) }, window.devicePixelRatio);
      try { window.moveTo(plan.left, plan.top); window.resizeTo(plan.outerWidth, plan.outerHeight); } catch (e) { /* not allowed */ }
    },
    /** Keys C (camera in the window or an opening), B (key colour) and T (test picture); true when used. */
    onKey(event) {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return false;
      const key = String(event.key || '').toLowerCase();
      if (key === 'c') this.way = this.way === 'window' ? 'opening' : 'window';
      else if (key === 'b') this.color = (this.color + 1) % OBS_KEYS.length;
      else if (key === 't') this.test = !this.test;
      else return false;
      this.failed = false;
      try { localStorage.setItem(this.KEY, JSON.stringify({ way: this.way, color: this.color })); } catch (e) { /* kept for this window */ }
      this.last = '';
      this.update();
      return true;
    },
    /** Where the camera is now: the slide's own camera element (when it is on show), else data-cam. */
    place() {
      const scene = currentScene(), own = scene && Array.from(scene.querySelectorAll('.fx-webcam')).find(element => !cueAccess.hidden(element));
      if (own) {
        const rect = own.getBoundingClientRect();
        return { pane: { x: 0, y: 0, width: window.innerWidth, height: window.innerHeight },
          box: { x: rect.left, y: rect.top, width: rect.width, height: rect.height, radius: own.getAttribute('data-shape') === 'circle' ? '50%' : '4%' } };
      }
      return obsLayout(cameraPlaceFor(deck, scene), window.innerWidth, window.innerHeight);
    },
    /** True while the room sees nothing of the talk: then the camera is covered too. */
    covered() { return isBlank() || audienceHold.on || !!sync.waitingForSnapshot; },
    /** Draws the pane and the camera box when anything changed, asks for or lets go of the camera. */
    update() {
      const layout = this.place(), covered = this.covered(), box = covered ? null : layout.box;
      const want = this.way === 'window' && !!layout.box;
      if (want && !this.stream && !this.asking && !this.failed) this.acquire();
      if (!want && this.stream) this.release();   // (no camera on this slide: its light goes out)
      const state = JSON.stringify([layout, covered, this.way, this.color, this.test, !!this.stream, this.failed]);
      if (state === this.last) {
        if (++this.beat % 5 === 0) this.tellOwner();   // (once a second: a reloaded presenter, or one that missed the first word, learns it)
        return;
      }
      this.last = state;
      const pane = layout.pane;
      this.pane.style.cssText = pane ? 'left:' + pane.x + 'px;top:' + pane.y + 'px;width:' + pane.width + 'px;height:' + pane.height + 'px' : 'left:0;top:0;width:100%;height:100%;visibility:hidden';
      this.box.hidden = !box || (this.way === 'window' && !!this.asking && !this.test);   // (no black box while the camera starts)
      deck.classList.toggle('is-obs-test', this.test);
      if (box) {
        this.box.style.cssText = 'left:' + box.x + 'px;top:' + box.y + 'px;width:' + box.width + 'px;height:' + box.height + 'px;border-radius:' + box.radius +
          ';background:' + (this.way === 'opening' || this.test ? OBS_KEYS[this.color] : '#000');
        const video = this.box.querySelector('video');
        video.hidden = !(this.way === 'window' && this.stream && !this.test);
        if (!video.hidden && video.srcObject !== this.stream) { video.srcObject = this.stream; video.play().catch(() => {}); }
        this.box.querySelector('span').textContent = this.way === 'window' && this.failed ? ui('obs.cameraFailed') : this.test ? Math.round(box.width) + ' × ' + Math.round(box.height) + ' @ ' + Math.round(box.x) + ', ' + Math.round(box.y) : '';
      }
      fitStageToWindow();
      this.tellOwner();
    },
    /** Tells the presenting window whether the camera is in use here (then it opens no second one). */
    tellOwner() { sendToPeer('obs-camera', { own: this.way === 'window' && !!(this.stream || this.asking) }); },
    /** Asks the browser for the camera, large enough for half a screen. */
    acquire() {
      if (!cameraBubble.supported()) { this.failed = true; return; }
      this.asking = navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' }, audio: false })
        .then(stream => {
          if (this.way !== 'window' || !this.place().box) { cameraBubble.stop(stream); return; }
          this.stream = stream;
          stream.getVideoTracks()[0].addEventListener('ended', () => { this.stream = null; this.failed = true; this.last = ''; });   // (the camera was taken away)
        })
        .catch(() => { this.failed = true; })
        .finally(() => { this.asking = null; this.last = ''; this.update(); });
    },
    release() { cameraBubble.stop(this.stream); this.stream = null; },
  };
  /** The presenting window: the OBS window holds the camera (or gave it back); a camera running here or in the audience window stops. */
  obsWindow.onReply = payload => {
    const own = !!(payload && payload.own);
    if (own === liveCamera.inObs) return;
    if (own) liveCamera.stopAll(true);
    liveCamera.inObs = own;
    updatePresenterView();
  };
