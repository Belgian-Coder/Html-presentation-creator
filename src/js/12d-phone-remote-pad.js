//@ Section 12d: Phone as remote, the phone's side: phoneRemotePad (?view=remote: scan the laptop's code, show the answer, then the big Next and Back, title, next slide, clock, notes, black screen and a touch pointer) and phoneRemote.init.
//@ uses: remoteCodec, remoteSupport, remoteQrSvg, remoteGathered, remoteScanner, phoneRemoteHost, CONFIG, root, storage, DECK_ID, PAGE_PARAMS, applyInterfaceTexts, markInterface, ui, formatDuration, settingsPanel, shownTitle (from 12d-phone-remote-codec, 12d-phone-remote, 01-config, 02-state, 03-helpers, 05-sync, 04-texts, 03c-interface, 13-settings-panel)
//@ where: shared
  const REMOTE_START_HASH = location.hash;   // (read before the first slide changes the address: a phone opened from a QR link carries the laptop's code there)

  /* ---- The phone: the remote page ----
     The page's own slides are hidden (html.is-phone-remote); the remote is one element with four screens: pair (scan or paste
     the laptop's code), answer (show the phone's code to the laptop), pad (the remote) and lost. The chunks of a code opened
     as links (a hosted copy: each QR opens a tab) are kept in this browser for ten minutes, so the second link finds the first. */
  /** What a swipe of (dx, dy) px over the notes asks of the talk: 'next' (left), 'prev' (right) or '' (too short, or more up and down than sideways). */
  function remoteSwipeOf(dx, dy) {
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.5) return '';
    return dx < 0 ? 'next' : 'prev';
  }
  const phoneRemotePad = {
    element: null,
    connection: null,
    channel: null,
    offerId: '',
    chunks: [],
    answerCodes: [],
    answerAt: 0,
    cycleTimer: 0,
    clockTimer: 0,
    clock: null,        // { ms, paused, at }: the laptop's clock and when it came
    pointerSent: 0,
    typed: '',          // the answer as a code to type
    buzzed: {},   // the buzz level given on each slide in this run, by slide index
    pulse: { index: -1, seconds: 0, level: 0 },   // the talk pulse: the slide, its planned seconds and the buzz already given (0 none, 1 at 80 %, 2 over)
    wake: null,         // the screen wake lock, while the remote holds one

    /** Shows the remote page (from ?view=remote, or Settings › Use this device as the remote); `hash` may hold a code of the laptop. */
    start(hash) {
      root.classList.add('is-phone-remote');
      if (!this.element) this.build();
      this.screen('pair');
      remoteSupport.scanner().then(can => {
        this.element.querySelector('.remote-scan').hidden = !can;
        this.element.querySelector('.remote-lead').hidden = !can;   // ("Point the camera at the code" means nothing without a scanner)
        this.element.querySelector('.remote-noscanner').hidden = can;
        this.element.querySelector('.remote-paste').open = !can;   // (no camera: typing the code is the way in, so it is open)
      });
      if (remoteCodec.parseChunk(hash)) this.takeOffer(hash);
    },
    /** The page, once. */
    build() {
      const element = this.element = document.createElement('div');
      element.className = 'remote-page';
      element.innerHTML =
        '<section data-screen="pair"><p class="remote-deck"></p><h1 data-ui="remote.phoneTitle"></h1><p class="remote-note remote-laptop-step" data-ui="remote.phoneHow"></p>' +   // (the talk's title, the page's name, the step on the laptop first, then what to do here)
          '<p class="remote-lead" data-ui="remote.phoneNext" hidden></p>' +
          '<button class="remote-scan remote-big" data-ui="remote.scanLaptop" hidden></button>' +
          '<p class="remote-noscanner remote-note" data-ui="remote.phoneNoScanner" hidden></p>' +
          '<video class="remote-video" playsinline muted hidden></video>' +
          '<details class="remote-paste"><summary data-ui="remote.pasteLabel"></summary><textarea rows="3" spellcheck="false" autocomplete="off" data-ui-aria-label="remote.pasteLabel"></textarea>' +
          '<button class="remote-use" data-ui="remote.useCode"></button></details></section>' +
        '<section data-screen="answer"><h1 data-ui="remote.answerTitle"></h1><p data-ui="remote.answerHow"></p>' +
          '<div class="remote-qr"></div><p class="remote-count"></p>' +
          '<p class="remote-note" data-ui="remote.typedHow"></p><p class="remote-typed" translate="no"></p>' +
          '<div class="remote-row"><button class="remote-copy" data-ui="remote.copy"></button><button class="remote-share" data-ui="remote.share" hidden></button></div></section>' +
        '<section data-screen="pad"><div class="remote-main">' +
          '<header class="remote-head"><span class="remote-dot" aria-hidden="true"></span><span class="remote-counter"></span><span class="remote-clock" data-ui-aria-label="remote.clockLabel" data-ui-title="remote.clockLabel"></span></header>' +
          '<div class="remote-pulse" aria-hidden="true" hidden><i></i></div>' +
          '<h1 class="remote-title"></h1><p class="remote-next"><span data-ui="remote.nextLabel"></span> <b></b></p><p class="remote-steps"></p>' +
          '<div class="remote-notes"></div><p class="remote-keepon remote-note" data-ui="remote.keepOn" hidden></p></div>' +
          '<div class="remote-side"><div class="remote-pointer" hidden><span data-ui="remote.pointerHint"></span></div>' +
          '<div class="remote-nav"><button class="remote-back" data-ui="remote.back"></button><button class="remote-forward" data-ui="remote.next"></button></div>' +
          '<div class="remote-tools"><button class="remote-black" aria-pressed="false" data-ui="remote.black"></button>' +
            '<button class="remote-demo" aria-pressed="false" data-ui="demo.show" hidden></button>' +
            '<button class="remote-pointer-toggle" aria-pressed="false" data-ui="remote.pointer"></button>' +
            '<select class="remote-go" data-ui-aria-label="remote.goLabel"></select></div></div></section>' +
        '<section data-screen="lost"><h1 data-ui="remote.lostTitle"></h1><p data-ui="remote.lostHow"></p><button class="remote-again remote-big" data-ui="remote.pairAgain"></button></section>' +
        '<p class="remote-status" role="status" aria-live="polite"></p>';
      document.body.appendChild(element);
      applyInterfaceTexts(element);
      element.querySelectorAll('.remote-steps, .remote-status, .remote-count').forEach(markInterface);   // (English words between slide words: a screen reader speaks them in English, whatever language the slides are in)
      this.wireSwipe(element.querySelector('.remote-notes'));
      element.querySelector('.remote-deck').textContent = shownTitle();
      element.addEventListener('keydown', event => event.stopPropagation());   // (the hidden slides take no keys typed here)
      const on = (selector, action) => element.querySelector(selector).addEventListener('click', action);
      on('.remote-scan', () => remoteScanner.start(element.querySelector('.remote-video'), 'environment', text => this.takeOffer(text)).catch(() => this.say('remote.noCamera')));
      on('.remote-use', () => {   // QR chunks pasted, or the laptop's code typed
        const value = String(element.querySelector('.remote-paste textarea').value);
        if (value.length > remoteCodec.MAX_PASTE) { this.say('remote.badCode'); return; }
        const parts = value.trim().split(/\s+/);
        if (remoteCodec.parseChunk(parts[0])) { parts.forEach(text => this.takeOffer(text)); return; }
        const typed = remoteCodec.bodyOfTyped(value);
        if (typed) this.takeTypedOffer(typed); else this.say('remote.badCode');
      });
      on('.remote-copy', () => { if (navigator.clipboard) navigator.clipboard.writeText(this.typed).then(() => this.say('remote.copied'), () => {}); });
      on('.remote-share', () => { navigator.share({ text: this.typed }).catch(() => {}); });
      on('.remote-again', () => { this.reset(); this.start(''); });
      on('.remote-back', () => this.command({ t: 'prev' }));
      on('.remote-forward', () => this.command({ t: 'next' }));
      on('.remote-black', event => this.command({ t: 'black', on: event.currentTarget.getAttribute('aria-pressed') !== 'true' }));
      on('.remote-demo', event => this.command({ t: 'demo', on: event.currentTarget.getAttribute('aria-pressed') !== 'true' }));
      on('.remote-pointer-toggle', event => {
        const shown = event.currentTarget.getAttribute('aria-pressed') !== 'true';
        event.currentTarget.setAttribute('aria-pressed', String(shown));
        element.querySelector('.remote-pointer').hidden = !shown;
        element.querySelector('.remote-notes').hidden = shown;
      });
      element.querySelector('.remote-go').addEventListener('change', event => { const index = Number(event.target.value); if (index >= 0) this.command({ t: 'go', index }); event.target.value = '-1'; });
      this.wirePointer(element.querySelector('.remote-pointer'));
      document.addEventListener('visibilitychange', () => this.visible());
    },
    /** Shows one screen (pair, answer, pad, lost). */
    screen(name) {
      this.element.querySelectorAll('[data-screen]').forEach(section => { section.hidden = section.dataset.screen !== name; });
      this.element.dataset.screen = name;
      this.say('');
    },
    /** The status line under the screen ('' clears it). */
    say(key, values) { this.element.querySelector('.remote-status').textContent = key ? ui(key, values) : ''; },
    /** Where the chunks of an offer opened as links are kept (another tab finds them). */
    storeKey() { return DECK_ID + '-deck.remote-offer'; },
    /** A chunk of the laptop's code (scanned, pasted or from the address); with all of them, the answer is made. */
    takeOffer(text) {
      if (this.connection) return;
      const chunk = remoteCodec.parseChunk(text);
      if (!chunk || chunk.kind !== 'O') { this.say(chunk ? 'remote.ownCode' : 'remote.badCode'); return; }
      if (chunk.id !== this.offerId) {   // a new code: the chunks kept by another tab (opened from the code's other links) count too
        const kept = storage.read(this.storeKey());
        this.offerId = chunk.id;
        this.chunks = kept && kept.id === chunk.id && Date.now() - kept.at < CONFIG.phoneRemote.keepChunksMs && Array.isArray(kept.chunks) ? kept.chunks.filter(item => item && item.kind === 'O') : [];
      }
      const chunks = remoteCodec.collect([chunk, ...this.chunks], 'O', chunk.id);
      if (!chunks) { this.say('remote.badCode'); return; }
      this.chunks = chunks;
      storage.write(this.storeKey(), { id: chunk.id, at: Date.now(), chunks: this.chunks });
      const body = remoteCodec.join(this.chunks, 'O', chunk.id);
      if (!body) { this.say('remote.scanNext', { number: this.chunks.length, count: chunk.count }); return; }
      storage.write(this.storeKey(), null);
      remoteScanner.stop();
      this.answer(body);
    },
    /** The laptop's code typed on the phone: the whole offer at once (its id made from it, as the laptop does). */
    takeTypedOffer(body) {
      if (this.connection) return;
      this.offerId = remoteCodec.pairId(body);
      remoteScanner.stop();
      this.answer(body);
    },
    /** Answers the laptop's offer and shows the answer as QR codes and as a code to type. */
    async answer(body) {
      if (!remoteSupport.webrtc()) { this.say('remote.noWebrtc'); return; }
      const connection = this.connection = new RTCPeerConnection({ iceServers: [] });
      connection.addEventListener('datachannel', event => { if (connection === this.connection) this.wireChannel(event.channel); });
      connection.addEventListener('connectionstatechange', () => {
        if (connection !== this.connection) return;
        if (connection.connectionState === 'failed') this.lost('remote.noRoute');
        else if (connection.connectionState === 'disconnected') this.say('remote.unstable');
        else if (connection.connectionState === 'connected') this.say('');
      });
      this.say('remote.making');
      try {
        await connection.setRemoteDescription({ type: 'offer', sdp: await remoteCodec.decode(body) });
        await connection.setLocalDescription(await connection.createAnswer());
        await remoteGathered(connection);
        if (connection !== this.connection) return;
        const answer = await remoteCodec.encode(connection.localDescription.sdp);
        if (connection !== this.connection) return;
        this.answerCodes = remoteCodec.split('A', this.offerId, answer, CONFIG.phoneRemote.chunkSize) || [];
        this.typed = remoteCodec.typedCode(answer);
        this.screen('answer');
        this.element.querySelector('.remote-typed').textContent = this.typed;
        this.element.querySelector('.remote-share').hidden = typeof navigator.share !== 'function';
        this.showAnswer(0);
        this.say('remote.waitLaptop');
      } catch (error) {
        if (connection !== this.connection) return;   // (Pair again was pressed meanwhile)
        this.connection = null;
        try { connection.close(); } catch (e) { /* closed */ }
        this.say('remote.badCode');
      }
    },
    /** QR code `index` of the answer; several take turns. */
    showAnswer(index) {
      const count = this.answerCodes.length;
      if (!count || this.element.dataset.screen !== 'answer') return;
      this.answerAt = (index + count) % count;
      this.element.querySelector('.remote-qr').innerHTML = remoteQrSvg(this.answerCodes[this.answerAt], ui('remote.codeLabel', { number: this.answerAt + 1, count }));
      this.element.querySelector('.remote-count').textContent = count > 1 ? ui('remote.codeCount', { number: this.answerAt + 1, count }) : '';
      clearTimeout(this.cycleTimer);
      if (count > 1) this.cycleTimer = setTimeout(() => this.showAnswer(this.answerAt + 1), CONFIG.phoneRemote.cycleMs);
    },
    /** The data channel the laptop made. */
    wireChannel(channel) {
      this.channel = channel;
      channel.addEventListener('open', () => {
        if (this.channel !== channel) return;
        clearTimeout(this.cycleTimer);
        this.screen('pad');
        this.send({ t: 'hello' });
        clearInterval(this.clockTimer);
        this.clockTimer = setInterval(() => this.renderClock(), 500);
        this.keepAwake();
      });
      channel.addEventListener('message', event => { if (this.channel === channel) this.receive(event.data); });
      channel.addEventListener('close', () => { if (this.channel === channel) this.lost('remote.lostHint'); });
    },
    /** Asks the phone to keep its screen on (a locked phone ends the link); where it cannot, the note "Keep this screen on" shows. */
    async keepAwake() {
      const note = this.element.querySelector('.remote-keepon');
      note.hidden = false;
      try {
        if (!navigator.wakeLock || this.wake) { note.hidden = !!this.wake; return; }
        const lock = await navigator.wakeLock.request('screen');
        if (!this.channel || this.channel.readyState !== 'open') { lock.release().catch(() => {}); return; }   // (the link was reset or lost while the lock was asked for: it is not kept)
        this.wake = lock;
        this.wake.addEventListener('release', () => { this.wake = null; });
        note.hidden = true;
      } catch (error) { this.wake = null; note.hidden = false; }
    },
    /** The page is seen again: when the link died while it was hidden (a sleeping or locked phone), the lost screen shows at once; else the screen lock is asked for again. */
    visible() {
      if (document.visibilityState !== 'visible' || !this.element || this.element.dataset.screen !== 'pad') return;
      if (!this.channel || this.channel.readyState !== 'open') { this.lost('remote.lostHint'); return; }
      this.keepAwake();
    },
    /** Sends a message to the laptop. */
    send(message) {
      if (!this.channel || this.channel.readyState !== 'open') return false;
      try { this.channel.send(JSON.stringify(message)); return true; } catch (e) { return false; }
    },
    /** A button's command; a short buzz says it went. */
    command(message) {
      if (this.send(message)) { if (navigator.vibrate) navigator.vibrate(12); return; }
      this.say('remote.unstable');   // (the link is gone or unsteady: a double buzz and the words, not a silent press)
      if (navigator.vibrate) navigator.vibrate([40, 60, 40]);
    },
    /** A message of the laptop: the slide list or where the talk is. */
    receive(data) {
      if (typeof data !== 'string' || data.length > 200000) return;
      let message = null;
      try { message = JSON.parse(data); } catch (e) { return; }
      if (!message) return;
      if (message.t === 'slides' && Array.isArray(message.list)) {
        const select = this.element.querySelector('.remote-go');
        select.replaceChildren(new Option(ui('remote.goLabel'), '-1'), ...message.list.slice(0, 2000).map(item => new Option(String(item.label || ''), String(Number(item.index)))));
        select.value = '-1';
      }
      if (message.t === 'state') this.renderState(message);
    },
    /** Writes where the talk is (all as text, never HTML). */
    renderState(message) {
      const find = selector => this.element.querySelector(selector);
      find('.remote-counter').textContent = String(message.counter || '');
      find('.remote-title').textContent = String(message.title || '');
      const left = Number(message.steps) > Number(message.step) ? ui('remote.clicks', { number: (Number(message.step) || 0) + 1, count: Number(message.steps) }) : '';   // (clicks of this slide are left: Next is the click, not the next slide's title again)
      find('.remote-next b').textContent = left || (message.next ? String(message.next) : ui('remote.lastSlide'));
      find('.remote-steps').textContent = message.steps > 0 ? ui('remote.clicks', { number: Number(message.step) || 0, count: Number(message.steps) }) : '';
      const notes = Array.isArray(message.notes) ? message.notes : [];
      find('.remote-notes').replaceChildren(...(notes.length ? notes : [ui('remote.noNotes')]).map(text => { const line = document.createElement('p'); line.textContent = String(text); if (!notes.length) markInterface(line); return line; }));
      if (message.index !== this.pulse.index) find('.remote-notes').scrollTop = 0;   // (a new slide's notes start at their top)
      find('.remote-black').setAttribute('aria-pressed', String(message.blank === true));
      find('.remote-demo').hidden = !message.demo;   // (only while a window or screen is chosen on the laptop)
      find('.remote-demo').setAttribute('aria-pressed', String(!!(message.demo && message.demo.on)));
      if (message.clock && this.clock && (message.clock.run !== this.clock.run || message.clock.ms < this.clock.ms - 5000)) { this.buzzed = {}; this.pulse = { index: -1, seconds: 0, level: 0 }; }   // (the timer was reset: the next run buzzes again)
      if (message.clock && Number.isFinite(message.clock.ms)) this.clock = { ms: message.clock.ms, run: message.clock.run, paused: message.clock.paused === true, at: performance.now(), slideMs: Number.isFinite(message.clock.slideMs) ? message.clock.slideMs : 0 };
      if (message.index !== this.pulse.index) this.pulse = { index: message.index, seconds: 0, level: this.buzzed[message.index] || 0 };   // (a slide buzzed already in this run keeps its level: going back and forth does not buzz again)
      this.pulse.seconds = Number(message.estimate) > 0 ? Number(message.estimate) : 0;
      this.renderClock();
    },
    /** The laptop's clock (talk time, as the presenter view shows it; 00:00 before the talk starts), going on here between its messages; the talk pulse follows it. */
    renderClock() {
      const field = this.element && this.element.querySelector('.remote-clock');
      if (!field) return;
      const sinceMs = this.clock && !this.clock.paused ? performance.now() - this.clock.at : 0;
      field.textContent = formatDuration(this.clock ? this.clock.ms + sinceMs : 0);
      this.renderPulse(this.clock ? this.clock.slideMs + sinceMs : 0);
    },
    /** The talk pulse: a thin bar under the clock fills toward the slide's planned time (amber from 80 %, red when over); the phone buzzes once at 80 % and twice when over, once per slide; nothing without a plan. */
    renderPulse(spentMs) {
      const bar = this.element.querySelector('.remote-pulse'), plan = this.pulse.seconds * 1000;
      bar.hidden = !(plan > 0 && this.clock);
      if (bar.hidden) return;
      const share = spentMs / plan, level = share > 1 ? 2 : share >= 0.8 ? 1 : 0;
      bar.dataset.level = String(level);
      bar.firstElementChild.style.setProperty('--pulse', String(Math.min(1, Math.max(0, share))));
      if (level > this.pulse.level && navigator.vibrate) navigator.vibrate(level === 2 ? [200, 120, 200] : 200);
      this.pulse.level = Math.max(this.pulse.level, level);
      this.buzzed[this.pulse.index] = this.pulse.level;
    },
    /** A sideways swipe over the notes is Next (left) or Back (right), with a 10 ms buzz (none with reduced motion). */
    wireSwipe(notes) {
      let from = null;
      notes.addEventListener('touchstart', event => { from = event.touches.length === 1 ? { x: event.touches[0].clientX, y: event.touches[0].clientY } : null; }, { passive: true });
      notes.addEventListener('touchend', event => {
        const point = event.changedTouches[0], way = from && point ? remoteSwipeOf(point.clientX - from.x, point.clientY - from.y) : '';
        from = null;
        if (!way) return;
        if (this.send({ t: way }) && navigator.vibrate && !matchMedia('(prefers-reduced-motion: reduce)').matches) navigator.vibrate(10);
      }, { passive: true });
      notes.addEventListener('touchcancel', () => { from = null; }, { passive: true });
    },
    /** The touch pointer: the finger's place on the pad (0..1 of the slide) while it touches, at most once per screen frame. */
    wirePointer(pad) {
      let pending = null, finger = null;   // (one finger points; a second one is left alone)
      const place = event => { const box = pad.getBoundingClientRect(); return { t: 'pointer', on: true, x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height }; };
      const flush = () => { this.pointerSent = 0; if (pending) this.send(pending); pending = null; };
      const move = event => {
        if (event.pointerId !== finger) return;
        pending = place(event);
        if (!this.pointerSent) this.pointerSent = requestAnimationFrame(flush);
      };
      pad.addEventListener('pointerdown', event => { if (finger !== null && !event.isPrimary) return; finger = event.pointerId; pad.setPointerCapture(event.pointerId); this.send(place(event)); });
      pad.addEventListener('pointermove', move);
      const end = event => { if (event.pointerId !== finger) return; finger = null; pending = null; this.send({ t: 'pointer', on: false }); };
      pad.addEventListener('pointerup', end);
      pad.addEventListener('pointercancel', end);
    },
    /** The connection is gone: the lost screen, with why and how to pair again. */
    lost(key) {
      this.reset();
      this.screen('lost');
      this.say(key);
    },
    /** Forgets the connection and the code (a new pairing starts from the laptop's new code). */
    reset() {
      clearTimeout(this.cycleTimer);
      clearInterval(this.clockTimer);
      remoteScanner.stop();
      const { channel, connection } = this;
      this.channel = null;
      this.connection = null;
      this.offerId = '';
      this.chunks = [];
      this.clock = null;
      this.pulse = { index: -1, seconds: 0, level: 0 };
      this.buzzed = {};
      if (this.wake) { try { this.wake.release(); } catch (e) { /* released */ } this.wake = null; }
      try { if (channel) channel.close(); } catch (e) { /* closed */ }
      try { if (connection) connection.close(); } catch (e) { /* closed */ }
    },
  };

  /** At start-up: the Settings buttons, and the phone's remote page when the address asks for it (?view=remote). */
  const phoneRemote = {
    /** Wires the phone-remote buttons of Settings, and starts the remote page when this page is one. */
    init() {
      const pair = document.getElementById('btnPhoneRemote'), be = document.getElementById('btnBePhoneRemote');
      if (pair) pair.addEventListener('click', () => { settingsPanel.close(); phoneRemoteHost.open(); });
      if (be) be.addEventListener('click', () => {   // (the page loads again as a remote: no slide, video or auto-advance runs behind it)
        const url = new URL(location.href);
        url.searchParams.set('view', 'remote');
        url.hash = '';
        location.assign(url.href);
      });
      if (PAGE_PARAMS.get('view') === 'remote') phoneRemotePad.start(REMOTE_START_HASH);
    },
  };
