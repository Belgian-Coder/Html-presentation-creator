//@ Section 12c: obsLink, the link with OBS over obs-websocket 5 (this computer only): scenes by cue, start and stop the recording; obsAuth and obsSceneAt.
//@ uses: DECK_ID, ui, showToast, presenter, operatorDesk, modalWindow, applyInterfaceTexts, formatMinutesSeconds (from 02-state, 04-texts, 03-helpers, 12c-operator-desk, 09-controls-modal, 03c-interface)
//@ where: presenter-only
  /* ---- Link with OBS ----
     Connect > Link with OBS opens a WebSocket to OBS on this computer (127.0.0.1) only, and only after the presenter presses Link. A production
     cue "OBS: <scene>" switches OBS's program scene when the talk reaches it; the recording can be started and stopped here. The password stays
     in this tab's sessionStorage, never in the file or a copy. No automatic reconnect: a closed link says so. */

  /** obs-websocket's answer to its challenge: base64(sha256(base64(sha256(password + salt)) + challenge)). */
  async function obsAuth(password, salt, challenge) {
    const hash = async text => btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))));
    return hash((await hash(password + salt)) + challenge);
  }

  /** The OBS scene at a place in the talk: that of the last OBS cue gone by (a backup slide's own cue while it shows); '' leaves OBS as it is.
      `items`: operatorDesk.plan()'s cues, in play order. */
  function obsSceneAt(items, pos, index, step) {
    const cues = items.filter(item => item.cue.obs && item.cue.text);
    const own = cues.filter(item => item.solo && item.index === index && item.step <= step);
    const gone = own.length ? own : cues.filter(item => !item.solo && item.goAt <= pos);
    return gone.length ? gone[gone.length - 1].cue.text : '';
  }

  const obsLink = {
    socket: null,
    linked: false,
    scene: '',            // the scene last sent
    known: null,          // OBS's scene names
    warned: new Set(),
    record: null,         // { active, paused, ms, at }: OBS's recording as last read
    requests: new Map(),  // requestId -> resolve
    seq: 0,
    timer: 0,
    element: null,
    note: '',             // the state in words
    PORT_KEY: DECK_ID + '-deck.obsPort',
    PASSWORD_KEY: DECK_ID + '-deck.obsPassword',

    /** Links to OBS on `port`; the outcome shows in the panel. */
    link(port, password) {
      this.unlink();
      this.say('obslink.linking');
      let socket;
      try { socket = this.socket = new WebSocket('ws://127.0.0.1:' + port); } catch (error) { this.say('obslink.failed'); return; }
      socket.onmessage = event => this.receive(socket, JSON.parse(event.data), password).catch(error => console.error(error));
      socket.onclose = event => {
        if (this.socket !== socket) return;
        const was = this.linked;
        this.unlink();
        this.say(event.code === 4009 ? 'obslink.wrongPassword' : was ? 'obslink.closed' : 'obslink.failed');
        if (was) showToast(ui('obslink.closed'));
      };
    },
    /** Closes the link; OBS keeps doing what it does. */
    unlink() {
      const socket = this.socket;
      this.socket = null;
      this.linked = false;
      this.record = null;
      this.known = null;
      this.scene = '';
      this.warned.clear();
      this.requests.clear();
      clearInterval(this.timer);
      if (socket) socket.close();
      this.say('obslink.off');
    },
    /** One message of OBS. */
    async receive(socket, message, password) {
      if (socket !== this.socket) return;
      const data = message.d || {};
      if (message.op === 0) {   // (hello: a challenge only when OBS asks for a password)
        const identify = { rpcVersion: 1, eventSubscriptions: 64 };   // (64: the outputs, so the recording's state)
        if (data.authentication) identify.authentication = await obsAuth(password, data.authentication.salt, data.authentication.challenge);
        socket.send(JSON.stringify({ op: 1, d: identify }));
      } else if (message.op === 2) {
        this.linked = true;
        this.say('obslink.linked');
        const list = await this.request('GetSceneList');
        this.known = new Set(((list && list.scenes) || []).map(scene => scene.sceneName));
        this.checkScenes();
        await this.readRecord();
        operatorDesk.spot = '';
        operatorDesk.check();
      } else if (message.op === 5 && data.eventType === 'RecordStateChanged') {
        if (/STOPP/.test((data.eventData || {}).outputState)) {   // (GetRecordStatus can still say active while OBS stops)
          clearInterval(this.timer);
          this.record = { active: false, paused: false, ms: 0, at: Date.now() };
          this.show();
        } else await this.readRecord();
      }
      else if (message.op === 7) {
        const done = this.requests.get(data.requestId);
        this.requests.delete(data.requestId);
        if (done) done(data.requestStatus && data.requestStatus.result ? data.responseData || {} : null);
      }
    },
    /** A request to OBS; resolves with its answer, or null when OBS refused it. */
    request(requestType, requestData) {
      if (!this.linked) return Promise.resolve(null);
      const requestId = 'deck' + (++this.seq);
      return new Promise(done => {
        this.requests.set(requestId, done);
        this.socket.send(JSON.stringify({ op: 6, d: { requestType, requestId, requestData } }));
      });
    },
    /** Names every cue scene OBS does not have, before the talk needs it. */
    checkScenes() {
      const missing = [...new Set(operatorDesk.plan().items.filter(item => item.cue.obs && item.cue.text && !this.known.has(item.cue.text)).map(item => item.cue.text))];
      missing.forEach(name => this.warned.add(name));
      if (missing.length) this.say('obslink.missing', { names: missing.join(', ') });
    },
    /** The talk moved (operatorDesk): OBS gets the scene of the last OBS cue, when that is another one than before. */
    follow(items, pos, index, step) {
      if (!this.linked) return;
      const name = obsSceneAt(items, pos, index, step);
      if (!name || name === this.scene) return;
      this.scene = name;
      this.request('SetCurrentProgramScene', { sceneName: name }).then(answer => {
        if (answer || !this.linked || this.warned.has(name)) return;
        this.warned.add(name);
        showToast(ui('obslink.missing', { names: name }));
      });
    },
    /** Reads whether OBS records and how long; the clock then runs here. */
    async readRecord() {
      const status = await this.request('GetRecordStatus');
      if (!status) return;
      this.record = { active: !!status.outputActive, paused: !!status.outputPaused, ms: status.outputDuration || 0, at: Date.now() };
      clearInterval(this.timer);
      if (this.record.active && !this.record.paused) this.timer = setInterval(() => this.show(), 1000);
      this.show();
    },
    /** "01:23" of the running recording. */
    time() {
      const record = this.record, ms = record.ms + (record.paused ? 0 : Date.now() - record.at);
      return formatMinutesSeconds(Math.floor(ms / 1000));
    },
    /** Sets the panel's state line. */
    say(key, values) {
      this.note = ui(key, values);
      this.show();
    },
    /** Draws the panel and the presenter view's "OBS REC" mark. */
    show() {
      const active = !!(this.record && this.record.active);
      const light = presenter.panel && presenter.panel.querySelector('.presenter-cue-light');
      if (light) {
        let mark = light.parentElement.querySelector('.presenter-obs-rec');
        if (!mark && active) { mark = document.createElement('span'); mark.className = 'presenter-obs-rec'; light.after(mark); }
        if (mark) { mark.hidden = !active; if (active) mark.textContent = ui(this.record.paused ? 'obslink.paused' : 'obslink.rec', { time: this.time() }); }
      }
      if (!this.element) return;
      const find = selector => this.element.querySelector(selector);
      find('.obslink-state').textContent = this.note || ui('obslink.off');
      find('.obslink-link').textContent = ui(this.socket ? 'obslink.unlink' : 'obslink.link');
      find('.obslink-record').hidden = !this.linked || !this.record;
      if (this.record) find('.obslink-record').textContent = ui(active ? 'obslink.stop' : 'obslink.start') + (active ? ' (' + this.time() + ')' : '');
    },
    /** The window with the port, the password, the state and the recording button. */
    openPanel() {
      if (!this.element) this.build();
      modalWindow.show(this.element, this.element.querySelector('.obslink-port'));
      this.show();
    },
    /** Builds the window once. */
    build() {
      const element = this.element = document.createElement('div');
      element.className = 'second-window obs-link';
      element.hidden = true;
      element.setAttribute('aria-labelledby', 'obsLinkTitle');
      modalWindow.wire(element, () => modalWindow.hide(element));
      element.innerHTML = '<div class="second-card" tabindex="-1"><div class="second-bar"><h2 id="obsLinkTitle" data-ui="obslink.title"></h2>' +
        '<button type="button" class="second-close close-x" data-ui-title="dialog.close" data-ui-aria-label="dialog.close"></button></div>' +
        '<p class="second-note" data-ui="obslink.intro"></p><form class="obslink-form">' +
        '<label><span data-ui="obslink.port"></span> <input type="number" class="obslink-port" min="1" max="65535"></label>' +
        '<label><span data-ui="obslink.password"></span> <input type="password" class="obslink-password" autocomplete="off"></label>' +
        '<div class="second-actions"><button type="submit" class="obslink-link second-open"></button>' +
        '<button type="button" class="obslink-record second-open" hidden></button></div></form>' +
        '<p class="second-note obslink-state" role="status" aria-live="polite"></p></div>';
      document.body.appendChild(element);
      applyInterfaceTexts(element);
      const port = element.querySelector('.obslink-port'), password = element.querySelector('.obslink-password');
      try { port.value = localStorage.getItem(this.PORT_KEY) || 4455; password.value = sessionStorage.getItem(this.PASSWORD_KEY) || ''; } catch (error) { port.value = 4455; }
      element.querySelector('.second-close').addEventListener('click', () => modalWindow.hide(element));
      element.querySelector('.obslink-form').addEventListener('submit', event => {
        event.preventDefault();
        if (this.socket) { this.unlink(); return; }
        const number = Math.min(65535, Math.max(1, Math.round(port.value) || 4455));
        try { localStorage.setItem(this.PORT_KEY, number); sessionStorage.setItem(this.PASSWORD_KEY, password.value); } catch (error) { /* storage blocked: asked again next time */ }
        this.link(number, password.value);
      });
      element.querySelector('.obslink-record').addEventListener('click', event => {
        event.currentTarget.blur();   // (a clicker's Enter or Space must not stop the recording)
        this.request(this.record && this.record.active ? 'StopRecord' : 'StartRecord');
      });
    },
  };
