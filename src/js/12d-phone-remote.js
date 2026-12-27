//@ Section 12d: Phone as remote, the laptop's side: remoteSupport, remoteQrSvg, remoteGathered, remoteScanner and phoneRemoteHost (the pairing window: the offer as QR codes, the phone's answer by webcam or typed code, then the data channel).
//@ uses: remoteCodec, qrEncoder, CONFIG, deck, scenes, state, sync, modalWindow, applyInterfaceTexts, ui, escapeHtml, showToast, currentScene, stepsOf, plannedSeconds, timePlan, isBackupSlide, isSkipped, paceTracker, titleOf, slideCounterText, slideNumberText, nextSlideIndex, goNext, goBack, goToSlide, setBlank, isBlank, pointerTools, presenterTimer, updatePresenterView, editorIsOpen, openWithTexts, closePrivatePreview (from 12d-phone-remote-codec, 07-qr-code, 01-config, 02-state, 05-sync, 09-controls-modal, 04-texts, 03-helpers, 03c-interface, 08-navigation, 10-stills-print, 10-talk-routes, 09-controls-bar, 10-timer, 10-presenter-bridges, 08-navigation-2, 09-controls-pointer)
//@ where: shared
  /* ---- Phone as remote: a phone on the same Wi-Fi drives the talk, without any server ----
     The laptop (Settings › Phone as remote, or the presenter view's More list) makes a WebRTC offer with host candidates only
     (no STUN or TURN: the two devices must reach each other on the local network) and shows it as QR codes (remoteCodec). The
     phone opens its own copy of the file with ?view=remote (or a hosted copy's link in the QR), scans them, and shows its
     answer as QR codes and as a code to type. The laptop reads them with its webcam (BarcodeDetector) or takes the typed code.
     Then a data channel carries the phone's next, prev, go, black and pointer, and the laptop's slide, notes and clock back.
     Nothing is saved in the file; a lost connection needs a new pairing. */

  /** What this browser can do for Phone as remote. */
  const remoteSupport = {
    /** A direct connection (WebRTC). */
    webrtc() { return typeof RTCPeerConnection === 'function'; },
    /** Reading QR codes with the camera inside the page (BarcodeDetector: Chrome on Android, macOS and ChromeOS; not on Windows or iPhone). */
    async scanner() {
      try { return typeof BarcodeDetector === 'function' && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && (await BarcodeDetector.getSupportedFormats()).includes('qr_code'); } catch (e) { return false; }
    },
  };

  /** An SVG QR code of `text` (dark modules on a white square with a quiet zone), or '' when it is too long. */
  function remoteQrSvg(text, label) {
    const modules = qrEncoder.encode(text);
    if (!modules) return '';
    const quiet = 4, size = modules.length + quiet * 2;
    let path = '';
    modules.forEach((row, y) => row.forEach((dark, x) => { if (dark) path += 'M' + (x + quiet) + ' ' + (y + quiet) + 'h1v1h-1z'; }));
    return '<svg viewBox="0 0 ' + size + ' ' + size + '" role="img" aria-label="' + escapeHtml(label) + '" shape-rendering="crispEdges"><rect width="' + size + '" height="' + size + '" fill="#fff"/><path d="' + path + '" fill="#000"/></svg>';
  }

  /** Waits until the connection has found its candidates (host ones only, so it is quick), at most CONFIG.phoneRemote.gatherMs. */
  function remoteGathered(connection) {
    return new Promise(resolve => {
      if (connection.iceGatheringState === 'complete') { resolve(); return; }
      const timer = setTimeout(resolve, CONFIG.phoneRemote.gatherMs);
      connection.addEventListener('icegatheringstatechange', () => { if (connection.iceGatheringState === 'complete') { clearTimeout(timer); resolve(); } });
    });
  }

  /** The camera in a <video>, read for QR codes a few times a second (one at a time on a page). */
  const remoteScanner = {
    stream: null,
    video: null,
    timer: 0,
    token: 0,   // the latest start or stop: a camera that comes after it is let go
    /** Starts the camera (facing: 'user' for the laptop, 'environment' for the phone) and calls onText with each code read; rejects without a camera. */
    async start(video, facing, onText) {
      this.stop();
      const token = this.token, detector = new BarcodeDetector({ formats: ['qr_code'] });
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing }, audio: false });
      if (token !== this.token) { stream.getTracks().forEach(track => track.stop()); return; }   // (closed or started again while the browser asked)
      this.stream = stream;
      this.video = video;
      video.srcObject = stream;
      video.hidden = false;
      video.play().catch(() => { /* it plays once it may */ });
      const scan = async () => {
        if (this.stream !== stream) return;
        try { (await detector.detect(video)).forEach(code => onText(code.rawValue)); } catch (e) { /* the first frames are not ready */ }
        if (this.stream === stream) this.timer = setTimeout(scan, CONFIG.phoneRemote.scanMs);
      };
      scan();
    },
    /** Stops the camera. */
    stop() {
      this.token++;
      clearTimeout(this.timer);
      if (this.stream) this.stream.getTracks().forEach(track => track.stop());
      this.stream = null;
      if (this.video) { this.video.srcObject = null; this.video.hidden = true; }
    },
  };

  /* ---- The laptop: the pairing window and the connection ---- */
  const phoneRemoteHost = {
    element: null,
    connection: null,
    channel: null,
    id: '',
    codes: [],          // the offer's QR texts (a hosted copy: links to ?view=remote)
    codeAt: 0,
    scanned: [],        // the answer's chunks read so far
    cycleTimer: 0,
    stateTimer: 0,
    connectTimer: 0,
    closeTimer: 0,
    lastKey: '',
    lastSentAt: 0,
    pointerOn: false,
    spotlightBefore: false,
    status: null,       // { kind, key, values } of the status line

    /** True while a phone is connected. */
    isConnected() { return !!this.channel && this.channel.readyState === 'open'; },
    /** True while the remote window is open. */
    isOpen() { return !!this.element && !this.element.hidden; },
    /** Opens the pairing window; a new offer is made unless a phone is connected or one is waiting. */
    open() {
      if (sync.isAudience) return;
      openWithTexts(this, () => {
        if (!this.element) this.build();
        modalWindow.show(this.element, this.element.querySelector('.phone-remote-close'));
        if (!this.isConnected() && !this.connection) this.pair();
        else { this.render(); this.showCode(this.codeAt || 0); }   // (codes that take turns go on)
      });
      remoteSupport.scanner().then(can => {
        this.element.querySelector('.phone-remote-camera').hidden = !can;
        this.element.querySelector('.phone-remote-noscanner').hidden = can;
      });
    },
    /** Closes the window (the connection stays). */
    close() {
      clearTimeout(this.closeTimer);
      if (!this.isOpen()) return;
      remoteScanner.stop();
      clearTimeout(this.cycleTimer);
      modalWindow.hide(this.element);
    },
    /** The window, once. */
    build() {
      const element = this.element = document.createElement('div');
      element.className = 'phone-remote';
      element.hidden = true;
      element.setAttribute('aria-labelledby', 'phoneRemoteTitle');
      modalWindow.wire(element, () => this.close());
      element.innerHTML =
        '<div class="phone-remote-card">' +
          '<div class="phone-remote-bar">' + uiIcon('phone', 'second-bar-icon') + '<h2 id="phoneRemoteTitle" data-ui="remote.title"></h2><button class="phone-remote-close close-x" data-ui-title="dialog.close" data-ui-aria-label="dialog.close"></button></div>' +
          '<p class="phone-remote-status" role="status" aria-live="polite"></p>' +
          '<div class="phone-remote-steps">' +
            '<section class="phone-remote-offer"><h3 data-ui="remote.step1"></h3><div class="phone-remote-how"></div>' +
              '<div class="phone-remote-qr"></div>' +
              '<div class="phone-remote-cycle"><button class="phone-remote-previous" data-ui-aria-label="remote.previousCode">‹</button><span class="phone-remote-count"></span>' +
              '<button class="phone-remote-next" data-ui-aria-label="remote.nextCode">›</button></div>' +
              '<details class="phone-remote-text"><summary></summary><textarea rows="4" readonly spellcheck="false"></textarea></details></section>' +
            '<section class="phone-remote-answer"><h3 data-ui="remote.step2"></h3><p data-ui="remote.step2Note"></p>' +
              '<button class="phone-remote-camera" data-ui="remote.useWebcam" hidden></button>' +
              '<p class="phone-remote-noscanner settings-note" data-ui="remote.noScanner" hidden></p>' +
              '<video class="phone-remote-video" playsinline muted hidden></video>' +
              '<label class="phone-remote-typed"><span data-ui="remote.typeLabel"></span><textarea rows="3" spellcheck="false" autocomplete="off" autocapitalize="characters"></textarea></label>' +
              '<button class="phone-remote-connect" data-ui="remote.connect"></button></section>' +
          '</div>' +
          '<div class="phone-remote-foot"><button class="phone-remote-new" data-ui="remote.newCode"></button>' +
            '<button class="phone-remote-disconnect" data-ui="remote.disconnect"></button><p data-ui="remote.limits"></p></div>' +
        '</div>';
      deck.appendChild(element);
      applyInterfaceTexts(element);
      const on = (selector, action) => element.querySelector(selector).addEventListener('click', action);
      on('.phone-remote-close', () => this.close());
      on('.phone-remote-previous', () => this.showCode(this.codeAt - 1, true));
      on('.phone-remote-next', () => this.showCode(this.codeAt + 1, true));
      on('.phone-remote-new', () => this.pair());
      on('.phone-remote-disconnect', () => { this.disconnect(); this.say('idle', 'remote.disconnected'); this.render(); });
      on('.phone-remote-connect', () => this.takeAnswer(element.querySelector('.phone-remote-typed textarea').value));
      on('.phone-remote-camera', () => {
        remoteScanner.start(element.querySelector('.phone-remote-video'), 'user', text => this.takeAnswer(text))
          .catch(() => this.say('error', 'remote.noCamera'));
      });
      element.addEventListener('click', event => { if (event.target === element) this.close(); });
    },
    /** The status line: kind (idle, wait, offer, ok, error) and its text. */
    say(kind, key, values) {
      this.status = { kind, key, values };
      if (!this.element) return;
      const line = this.element.querySelector('.phone-remote-status');
      line.textContent = ui(key, values);
      line.dataset.kind = kind;
    },
    /** Shows what fits the state: the codes while pairing, Disconnect while connected. */
    render() {
      if (!this.element) return;
      const connected = this.isConnected(), pairing = !connected && !!this.connection && this.codes.length > 0;
      this.element.querySelector('.phone-remote-steps').hidden = !pairing;
      this.element.querySelector('.phone-remote-disconnect').hidden = !connected;
      if (this.status) this.say(this.status.kind, this.status.key, this.status.values);
      document.querySelectorAll('.presenter-phone-remote').forEach(button => button.classList.toggle('is-on', connected));
    },
    /** Writes the "how" words into `box`: the first sentences as a line, the numbered steps ("1. ... 2. ... 3. ...") as an ordered list, one action each. */
    showHow(box, words) {
      const parts = words.split(/\s+(?=\d\.\s)/), steps = parts.slice(1);
      box.textContent = '';
      const intro = document.createElement('p');
      intro.textContent = parts[0];
      box.appendChild(intro);
      if (!steps.length) return;
      const list = document.createElement('ol');
      steps.forEach(step => { const item = document.createElement('li'); item.textContent = step.replace(/^\d+\.\s+/, ''); list.appendChild(item); });
      box.appendChild(list);
    },
    /** The address a phone's camera app can open: this file's own when it is hosted (not on this computer only), else ''. */
    linkBase() {
      if (!/^https?:$/.test(location.protocol) || /^(localhost|127\.|\[::1\]$)/.test(location.hostname)) return '';
      return location.origin + location.pathname + '?view=remote#';
    },
    /** A new offer: the connection, its data channel and its QR codes. */
    async pair() {
      this.disconnect();
      this.codes = [];
      this.scanned = [];
      if (this.element) this.element.querySelector('.phone-remote-typed textarea').value = '';
      if (!remoteSupport.webrtc()) { this.say('error', 'remote.noWebrtc'); this.render(); return; }
      const connection = this.connection = new RTCPeerConnection({ iceServers: [] });
      this.wireChannel(connection.createDataChannel('remote', { ordered: true }));
      connection.addEventListener('connectionstatechange', () => this.onConnectionState(connection));
      this.say('wait', 'remote.making');
      this.render();
      try {
        await connection.setLocalDescription(await connection.createOffer());
        await remoteGathered(connection);
        if (connection !== this.connection) return;
        if (!/a=candidate:/.test(connection.localDescription.sdp)) { this.failed('remote.noNetwork'); return; }
        const body = await remoteCodec.encode(connection.localDescription.sdp), typed = remoteCodec.typedCode(body);
        if (connection !== this.connection) return;
        this.id = remoteCodec.pairId(body);
        const base = this.linkBase(), chunks = remoteCodec.split('O', this.id, body, CONFIG.phoneRemote.chunkSize - base.length);
        if (!chunks) { this.failed('remote.tooLarge'); return; }
        this.codes = chunks.map(chunk => base + chunk);
        // the code to type (or send and paste) on a phone that reads no QR codes in the page; a file on this computer says first that the phone needs its own copy
        const text = this.element.querySelector('.phone-remote-text');
        text.querySelector('summary').textContent = ui('remote.asText', { count: typed.replace(/\s/g, '').length });
        text.querySelector('textarea').value = typed;
        text.querySelector('textarea').setAttribute('aria-label', text.querySelector('summary').textContent);
        text.open = false;   // (round 230: the text code stays folded, also for a file on this computer; its step names it)
        this.showHow(this.element.querySelector('.phone-remote-how'), ui(base ? 'remote.howLink' : 'remote.howFile'));
        this.say('offer', this.codes.length > 1 ? 'remote.scanSeveral' : 'remote.scanOne', { count: this.codes.length });
        this.render();
        this.showCode(0);
      } catch (error) {
        if (connection === this.connection) this.failed('remote.failed');   // (else New code was pressed meanwhile)
      }
    },
    /** An offer or a link that failed: it goes, so opening the window again makes a new one, and the reason shows. */
    failed(key) { this.disconnect(); this.say('error', key); this.render(); },
    /** Shows QR code `index` of the offer; several take turns by themselves (by hand: they wait a little longer). */
    showCode(index, byHand) {
      if (!this.codes.length || !this.connection || !this.isOpen()) return;   // (closed: the codes stop taking turns)
      this.codeAt = (index + this.codes.length) % this.codes.length;
      const count = this.codes.length;
      this.element.querySelector('.phone-remote-qr').innerHTML = remoteQrSvg(this.codes[this.codeAt], ui('remote.codeLabel', { number: this.codeAt + 1, count }));
      this.element.querySelector('.phone-remote-count').textContent = count > 1 ? ui('remote.codeCount', { number: this.codeAt + 1, count }) : '';
      this.element.querySelector('.phone-remote-cycle').hidden = count < 2;
      clearTimeout(this.cycleTimer);
      if (count > 1 && !this.isConnected()) this.cycleTimer = setTimeout(() => this.showCode(this.codeAt + 1), CONFIG.phoneRemote.cycleMs * (byHand ? 3 : 1));
    },
    /** The phone's answer: a QR chunk read by the webcam or a code typed (or pasted). */
    async takeAnswer(text) {
      const connection = this.connection;
      if (!connection || connection.signalingState !== 'have-local-offer' || this.answered === connection) return;   // (the webcam may read the same code twice)
      const chunk = remoteCodec.parseChunk(text);
      let body;
      if (chunk) {
        if (chunk.kind !== 'A' || chunk.id !== this.id) { this.say('error', chunk.kind === 'O' ? 'remote.ownCode' : 'remote.otherCode'); return; }
        const chunks = remoteCodec.collect([chunk, ...this.scanned], 'A', this.id);
        if (!chunks) { this.say('error', 'remote.badCode'); return; }
        this.scanned = chunks;
        body = remoteCodec.join(this.scanned, 'A', this.id);
        if (!body) { this.say('wait', 'remote.scanMore', { number: this.scanned.length, count: chunk.count }); return; }
      } else body = remoteCodec.bodyOfTyped(text);
      if (!body) { this.say('error', 'remote.badCode'); return; }
      this.answered = connection;
      try {
        await connection.setRemoteDescription({ type: 'answer', sdp: await remoteCodec.decode(body) });
      } catch (error) {
        if (connection !== this.connection) return;
        this.answered = null;
        this.say('error', 'remote.badCode');
        return;
      }
      if (connection !== this.connection) return;
      remoteScanner.stop();
      this.say('wait', 'remote.connecting');
      clearTimeout(this.connectTimer);
      this.connectTimer = setTimeout(() => { if (!this.isConnected() && this.connection === connection) this.failed('remote.noRoute'); }, CONFIG.phoneRemote.connectMs);
    },
    /** The connection's state: a failure explains why it may be. */
    onConnectionState(connection) {
      if (connection !== this.connection) return;
      if (connection.connectionState === 'failed') { if (this.stateTimer) this.lost(); else this.failed('remote.noRoute'); }
      else if (connection.connectionState === 'disconnected' && this.isConnected()) this.say('wait', 'remote.unstable');
      else if (connection.connectionState === 'connected' && this.isConnected()) this.say('ok', 'remote.connected');
    },
    /** The data channel's events. */
    wireChannel(channel) {
      channel.addEventListener('open', () => {
        if (this.channel !== channel) return;
        clearTimeout(this.connectTimer);
        remoteScanner.stop();
        this.say('ok', 'remote.connected');
        this.render();
        showToast(ui('remote.connectedToast'));
        this.sendSlides();
        this.sendState(true);
        clearInterval(this.stateTimer);
        this.stateTimer = setInterval(() => this.sendState(), CONFIG.phoneRemote.stateMs);
        if (this.isOpen()) this.closeTimer = setTimeout(() => this.close(), CONFIG.phoneRemote.closeAfterMs);
      });
      channel.addEventListener('message', event => { if (this.channel === channel) this.receive(event.data); });
      channel.addEventListener('close', () => { if (this.channel === channel) this.lost(); });
      this.channel = channel;
    },
    /** A message of the phone: hello (send everything) or a command (remoteCodec.action). */
    receive(data) {
      if (typeof data !== 'string' || data.length > 2000) return;
      let message = null;
      try { message = JSON.parse(data); } catch (e) { return; }
      if (message && message.t === 'hello') { this.sendSlides(); this.sendState(true); return; }
      const action = remoteCodec.action(message, scenes.length, CONFIG.stage.width, CONFIG.stage.height);
      if (!action || (editorIsOpen() && !(action.kind === 'pointer' && !action.on))) return;   // (a lifted finger is taken in the editor too, or the spotlight stays on after it closes)
      if ((action.kind === 'next' || action.kind === 'back') && isBlank()) { setBlank(false); updatePresenterView(); this.sendState(); return; }   // (the first press after a black screen only shows the slide again, as a key does)
      if (['next', 'back', 'go'].includes(action.kind) && demoHoldsSlide()) { this.sendState(); return; }   // (no clock start, no preview closed)
      if (action.kind === 'next' && !presenterTimer.initialized) presenterTimer.init();   // (the talk's clock starts with the first Next of the phone, the presenter view open or not)
      if (action.kind === 'next' || action.kind === 'back' || action.kind === 'go') closePrivatePreview();
      if (action.kind === 'next') goNext();
      else if (action.kind === 'back') goBack();
      else if (action.kind === 'go') { goToSlide(action.index); updatePresenterView(); }
      else if (action.kind === 'blank') { setBlank(action.on); updatePresenterView(); }
      else if (action.kind === 'demo') { if (hasPresenterView()) demoMode.set(action.on); }
      else if (action.kind === 'pointer') this.point(action);
      this.sendState();
    },
    /** The phone's finger as the spotlight (the same pointer the presenter's L key shows, so the audience window follows). */
    point(action) {
      if (!action.on) {
        if (!this.pointerOn) return;
        this.pointerOn = false;
        if (pointerTools.spotlight) pointerTools.spotlight = this.spotlightBefore;   // (turned off on the laptop meanwhile: it stays off)
        pointerTools.changed(true);
        return;
      }
      pointerTools.x = action.x;
      pointerTools.y = action.y;
      if (this.pointerOn) { pointerTools.render(); pointerTools.send(); return; }
      this.pointerOn = true;
      this.spotlightBefore = pointerTools.spotlight;
      pointerTools.spotlight = true;
      pointerTools.changed(true);
    },
    /** Sends a message to the phone (when connected). */
    send(message) {
      if (!this.isConnected()) return;
      try { this.channel.send(JSON.stringify(message)); } catch (e) { /* closing */ }
    },
    /** The list of slides, for the phone's Go to slide. */
    sendSlides() {
      this.slidesKey = this.orderKey();
      this.send({ t: 'slides', list: talkRoutes.listOrder().map(index => ({ index, label: slideLabel(index) })) });
    },
    /** The talk version and its order: when it changes the phone gets its slide list again. */
    orderKey() { return talkRoutes.activeId() + '|' + talkRoutes.listOrder().join(); },
    /** The speaker notes of a slide as plain paragraphs (never HTML: the phone writes them as text). */
    notesText(scene) {
      return notesLinesOf(scene.querySelector('.speaker-notes')).map(line => line.replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 60);   // (a starter's example tip is not the speaker's)
    },
    /** Where the talk is: slide, title, next title, click, notes, black screen and the clock; sent when it changed (the clock every few seconds). */
    sendState(force) {
      const scene = currentScene();
      if (!scene || !this.isConnected()) return;
      if (this.slidesKey !== this.orderKey()) this.sendSlides();
      const index = state.currentIndex, next = nextSlideIndex(index);
      const message = { t: 'state', index, counter: slideCounterText(index), title: titleOf(scene), next: next >= 0 ? titleOf(scenes[next]) : '',
        step: state.step, steps: stepsOf(scene), notes: this.notesText(scene), blank: isBlank(), demo: hasPresenterView() && demoMode.stream ? { on: demoMode.on } : null, estimate: isBackupSlide(index) || isSkipped(scene) ? 0 : (Number.isFinite(timePlan.seconds[index]) ? timePlan.seconds[index] : plannedSeconds(scene)) };   // (the presenter's own plan: this browser's times, a talk version's, and none for a backup or skipped slide)
      const paused = presenterTimer.paused || presenterTimer.waitingForFirstAdvance, now = Date.now();
      const key = JSON.stringify([message, presenterTimer.initialized, paused, presenterTimer.runId]);   // (not the running time: it would send at every tick)
      if (!force && key === this.lastKey && now - this.lastSentAt < CONFIG.phoneRemote.clockEveryMs) return;
      this.lastKey = key;
      this.lastSentAt = now;
      message.clock = presenterTimer.initialized ? { ms: presenterTimer.elapsedMs(), paused, run: presenterTimer.runId, slideMs: paceTracker.spentOn(index) } : null;
      this.send(message);
    },
    /** The phone went away: say so, with the way back. */
    lost() {
      const was = this.isConnected() || this.stateTimer;
      this.disconnect();
      this.say('error', 'remote.lost');
      this.render();
      if (was) showToast(ui('remote.lostToast'));
    },
    /** Ends the connection (and the spotlight the phone held). */
    disconnect() {
      clearInterval(this.stateTimer);
      clearTimeout(this.connectTimer);
      clearTimeout(this.closeTimer);
      this.stateTimer = 0;
      if (this.pointerOn) this.point({ on: false });
      const { channel, connection } = this;
      this.channel = null;
      this.connection = null;
      try { if (channel) channel.close(); } catch (e) { /* closed */ }
      try { if (connection) connection.close(); } catch (e) { /* closed */ }
      this.lastKey = '';
    },
  };
