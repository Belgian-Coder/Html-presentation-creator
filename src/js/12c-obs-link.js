//@ Section 12c: obsLink, the link with OBS over obs-websocket 5 (this computer only): scenes by cue and during a demo, start and stop the recording; obsAuth and obsSceneAt.
//@ uses: parseJsonOr, DECK_ID, ui, showToast, presenter, operatorDesk, modalWindow, applyInterfaceTexts, formatMinutesSeconds, demoMode, audienceHold, isBlank, obsSetup, extraWindows (from 02-state, 04-texts, 03-helpers, 12c-operator-desk, 09-controls-modal, 03c-interface, 12c-demo, 12b-hold-log, 09-controls-bar, 12c-obs-setup, 12c-extra-windows)
//@ where: presenter-only
  /* ---- Link with OBS ----
     Connect > Link with OBS opens a WebSocket to OBS on this computer (127.0.0.1) only, and only after the presenter presses Link. A production
     cue "OBS: <scene>" switches OBS's program scene when the talk reaches it, and a chosen scene shows while a demo does (then the one before
     again); the recording can be started and stopped here. The password stays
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
    scene: '',            // the scene of the last OBS cue gone by
    current: '',          // OBS's program scene, as far as known
    prior: '',            // the last scene OBS has that was left and is not the demo scene: the way back when OBS already showed that one
    want: '',             // the scene asked last; one request is under way at a time
    sending: false,
    session: null,        // during a demo: { scene: the demo scene, back: the one to return to, shown: the demo scene is asked }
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
    DEMO_KEY: DECK_ID + '-deck.obsDemoScene',

    /** Links to OBS on `port`; the outcome shows in the panel. */
    link(port, password) {
      this.unlink();
      this.say('obslink.linking');
      let socket;
      try { socket = this.socket = new WebSocket('ws://127.0.0.1:' + port); } catch (error) { this.say('obslink.failed'); return; }
      socket.onmessage = event => {
        const message = parseJsonOr(event.data, null);
        if (message) return this.receive(socket, message, password).catch(error => console.error(error));
      };
      socket.onclose = event => {
        if (this.socket !== socket) return;
        const was = this.linked;
        if (this.session && this.session.back) this.left = Object.assign(this.session, { cue: this.scene });   // (a link lost during a demo: linking again knows the scene to come back to)
        this.unlink();
        this.say(event.code === 4009 ? 'obslink.wrongPassword' : was ? 'obslink.closed' : 'obslink.failed');
        if (was) showToast(ui('obslink.closed'));
      };
    },
    /** Closes the link; OBS keeps doing what it does, but is not left on the demo scene. */
    unlink() {
      const socket = this.socket, session = this.session;
      if (this.linked && session && session.back && this.current === session.scene) this.request('SetCurrentProgramScene', { sceneName: session.back });   // (Unlink during a demo; on a lost link it goes nowhere)
      this.socket = null;
      this.linked = false;
      obsSetup.cameras = null;   // (they are of the OBS that was linked)
      obsSetup.note = '';
      this.record = null;
      this.known = null;
      this.scene = this.current = this.want = this.prior = '';
      this.sending = false;
      this.session = null;
      this.warned.clear();
      const waiting = [...this.requests.values()];
      this.requests.clear();
      waiting.forEach(done => done.awaited && done({}));   // (no answer comes any more: Set up OBS goes on)
      clearInterval(this.timer);
      if (socket) socket.close();
      this.say('obslink.off');
    },
    /** One message of OBS. */
    async receive(socket, message, password) {
      if (socket !== this.socket) return;
      const data = message.d || {};
      if (message.op === 0) {   // (hello: a challenge only when OBS asks for a password)
        const identify = { rpcVersion: 1, eventSubscriptions: 68 };   // (64: the outputs, so the recording's state; 4: the scenes)
        if (data.authentication) identify.authentication = await obsAuth(password, data.authentication.salt, data.authentication.challenge);
        if (socket === this.socket && socket.readyState === socket.OPEN) socket.send(JSON.stringify({ op: 1, d: identify }));
      } else if (message.op === 2) {
        this.linked = true;
        this.say('obslink.linked');
        const list = await this.request('GetSceneList');
        if (socket !== this.socket) return;
        this.known = new Set(((list && list.scenes) || []).map(scene => scene.sceneName));
        this.current = (list && list.currentProgramSceneName) || '';
        this.checkScenes();
        if (this.left && this.current === this.left.scene) this.scene = this.left.cue;   // (the cue already gone by is not a new one: it would take a hand-picked way back)
        if (this.demoShows()) this.demo();   // (before any cue of this place: the demo scene stays, and the cue is what comes back)
        await this.readRecord();
        if (socket !== this.socket) return;
        operatorDesk.spot = '';
        operatorDesk.check();
        this.demo();   // (linked while a demo is on; after the cue of this place)
      } else if (message.op === 5 && /^Scene(Created|Removed|NameChanged)$/.test(data.eventType)) {
        this.sceneList(data.eventType, data.eventData || {});
      } else if (message.op === 5 && data.eventType === 'CurrentProgramSceneChanged') {
        const name = (data.eventData || {}).sceneName || '';
        if (name && this.known) this.known.add(name);   // (made in OBS since the link: it has it)
        if (this.sending) return;   // (while asking, the answer is what counts)
        this.leave();
        this.current = name;
        if (this.session && this.session.shown) this.session.picked = this.current !== this.session.scene;   // (picked by hand: the demo leaves OBS alone)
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
        if (done) done(data);
      }
    },
    /** A scene was made, removed or renamed in OBS: the names kept follow, and the window shows it. A group is no scene. */
    sceneList(type, data) {
      const name = type === 'SceneNameChanged' ? data.oldSceneName : data.sceneName, kept = [this.session, this.left].filter(Boolean);
      if (!this.known || !name) return;
      let again = false;   // (the cue's scene is there now: the talk asks for it again)
      if (type === 'SceneCreated') {
        if (data.isGroup) return;
        this.known.add(name);
        if (this.scene === name) { this.scene = ''; again = true; }   // (made again: the cue switches to it)
      } else if (type === 'SceneRemoved') {
        if (!this.known.delete(name)) return;
        if (this.prior === name) this.prior = '';
        ['scene', 'current', 'want'].forEach(key => { if (this[key] === name) this[key] = ''; });
        kept.forEach(item => { if (item.scene === name) item.shown = item.picked = false; });   // (the demo scene is gone: not asked for until it is made again)
        kept.forEach(item => { if (item.back !== name) return; item.back = this.prior === item.scene ? '' : this.prior; if (!item.back && item.shown && !item.picked) showToast(ui('obslink.noBack', { name: item.scene })); });   // (the way back is gone: another one, or said at once)
      } else {
        if (!this.known.delete(name)) return;   // (a group renamed)
        const next = data.sceneName;
        this.warned.add(name);   // (a request still waiting for the old name is refused: no message)
        this.known.add(next);
        if (this.scene === next) { this.scene = ''; again = true; }
        ['current', 'want', 'prior'].forEach(key => { if (this[key] === name) this[key] = next; });
        kept.forEach(item => ['scene', 'back'].forEach(key => { if (item[key] === name) item[key] = next; }));
        if (this.demoScene() === name) try { localStorage.setItem(this.DEMO_KEY, next); } catch (error) { /* storage blocked */ }
      }
      this.warned.delete(data.sceneName);
      this.checkScenes();
      if (again && !obsSetup.busy) { operatorDesk.spot = ''; operatorDesk.check(); }   // (a press's own half-made scene is not the cue's yet)
    },
    /** A request to OBS; resolves with its answer, or null when OBS refused it (`refused` then gets OBS's words). */
    request(requestType, requestData, refused) {
      const socket = this.socket;
      if (!this.linked || !socket || socket.readyState !== socket.OPEN) return Promise.resolve(null);
      const requestId = 'deck' + (++this.seq);
      return new Promise(done => {
        const answer = message => {
          const status = message.requestStatus || {};
          if (!status.result && refused) refused(status.comment || String(status.code || ''));
          done(status.result ? message.responseData || {} : null);
        };
        answer.awaited = !!refused;   // (someone waits for it even when the link goes: Set up OBS)
        this.requests.set(requestId, answer);
        try { socket.send(JSON.stringify({ op: 6, d: { requestType, requestId, requestData } })); }
        catch (error) { this.requests.delete(requestId); answer({}); }
      });
    },
    /** Names every cue scene and the demo scene OBS does not have, before the talk needs it. */
    checkScenes() {
      const wanted = operatorDesk.plan().items.filter(item => item.cue.obs && item.cue.text).map(item => item.cue.text).concat(this.demoScene() || []);
      const missing = [...new Set(wanted.filter(name => !this.known.has(name)))];
      missing.forEach(name => this.warned.add(name));
      if (missing.length) this.say('obslink.missing', { names: missing.join(', ') });
      else if (this.linked) this.say('obslink.linked');
    },
    /** The talk moved (operatorDesk): OBS gets the scene of the last OBS cue, when that is another one than before. */
    follow(items, pos, index, step) {
      if (!this.linked || !this.known || audienceHold.on) return;   // (on Hold OBS keeps its scene; the release looks again, 12b)
      const name = obsSceneAt(items, pos, index, step);
      if (!name || name === this.scene) return;
      this.scene = name;
      const session = this.session;
      if (session && name === session.scene) return;   // (during a demo, the demo says whether its scene shows; it is never the way back)
      if (session && session.shown) { if (this.known.has(name)) session.back = name; if (!session.picked) return; }   // (a scene picked by hand is showing, not the demo's: the cue switches)
      this.switchTo(name, true);
    },
    /** True while the demo's picture is what the audience sees. */
    demoShows() { return demoMode.on && !demoMode.look.paused && !audienceHold.on && !isBlank(); },
    /** The scene chosen for demos ('' changes nothing). */
    demoScene() { try { return localStorage.getItem(this.DEMO_KEY) || ''; } catch (error) { return ''; } },
    /** A demo went on or off, or was paused, held or blanked: the demo scene shows only while the demo itself does. */
    demo() {
      if (!this.linked || !this.known) return;
      const on = demoMode.on;
      if (!this.session) {
        // a link lost during a demo, linked again while OBS still shows the demo scene: the scene to come back to is known
        const left = this.left, back = left && this.current === left.scene ? left.back : '';
        this.left = null;
        if (!on) { if (back) this.switchTo(back); return; }   // (the demo ended while the link was down)
        // (a new choice counts from the next demo, '' too; shown: paused or held now switches back at once)
        this.session = back ? { scene: left.scene, back, shown: true, picked: false } : { scene: this.demoScene(), back: '', shown: false, picked: false };
      }
      const session = this.session, shown = !!session.scene && this.known.has(session.scene) && this.demoShows();
      if (shown !== session.shown) {
        session.shown = shown;
        if (shown) {
          if (!session.picked) {
            if (this.current !== session.scene && this.known.has(this.current)) session.back = this.current; else if (!session.back) session.back = this.prior;   // (never a scene OBS lacks)
            if (!session.back) showToast(ui('obslink.noBack', { name: session.scene }));
            this.switchTo(session.scene);
          }
        }
        else if (this.current === session.scene && session.back) this.switchTo(session.back);   // (a scene picked by hand in OBS stays)
      }
      if (!on) this.session = this.left = null;
    },
    /** The page or the shared screen goes: a switch still waiting for an answer is asked at once. */
    hurry() { if (this.linked && this.sending && this.want && !(audienceHold.on && this.wantCue)) this.request('SetCurrentProgramScene', { sceneName: this.want }); },
    /** The scene about to go is remembered, when it can be a way back. */
    leave() { if (this.known && this.known.has(this.current) && this.current !== this.demoScene()) this.prior = this.current; },
    /** Asks OBS for a scene: one request at a time, the last one asked wins. */
    switchTo(name, cue = false) {
      this.leave();
      this.current = this.want = name;
      this.wantCue = cue;
      if (!this.sending) this.sendScene();
    },
    async sendScene() {
      const socket = this.socket, name = this.want;
      this.sending = true;
      const answer = name ? await this.request('SetCurrentProgramScene', { sceneName: name }) : null;   // (no name: the scene asked for was removed; only ask what shows)
      if (socket !== this.socket) return;
      if (name && !answer && !this.warned.has(name)) {
        this.warned.add(name);
        showToast(ui('obslink.missing', { names: name }));
      }
      if (name && !answer && this.session && this.session.scene === name) { this.session.scene = ''; this.session.shown = false; }   // (no such scene: cues switch as without one)
      if (this.want !== name) {
        if (!(audienceHold.on && this.wantCue)) { this.sendScene(); return; }
        this.current = this.want = name;   // (on Hold the waiting cue is not sent; the release looks again)
        this.scene = '';
      }
      this.sending = false;
      if (answer) return;
      const now = await this.request('GetCurrentProgramScene');   // (refused: ask what OBS does show)
      if (socket === this.socket && !this.sending) this.current = (now && now.currentProgramSceneName) || '';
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
      this.showScenes(find('.obslink-demo'));
      find('.obslink-state').textContent = this.note || ui('obslink.off');
      find('.obslink-link').textContent = ui(this.socket ? 'obslink.unlink' : 'obslink.link');
      this.showSetUp(find('.obslink-setup'));
      find('.obslink-record').hidden = !this.linked || !this.record;
      find('.obslink-record').disabled = obsSetup.busy;   // (a recording would get the scene switch and the corner marks)
      if (this.record) find('.obslink-record').textContent = ui(active ? 'obslink.stop' : 'obslink.start') + (active ? ' (' + this.time() + ')' : '');
    },
    /** Set up OBS: the button while linked, what the last press did, and the cameras to pick from. */
    showSetUp(part) {
      part.hidden = !(this.linked || obsSetup.note) || !/^Win/.test(navigator.platform);   // (other systems have other capture and camera sources; a press that lost the link still says so)
      part.querySelector('.obslink-setup-run').disabled = obsSetup.busy || !this.linked;
      part.querySelector('.obslink-setup-state').textContent = obsSetup.note;
      const row = part.querySelector('.obslink-camera-row'), select = part.querySelector('.obslink-camera'), cameras = obsSetup.cameras;
      row.hidden = !cameras;
      const key = JSON.stringify(cameras);
      if (cameras && select.dataset.cameras !== key) {
        select.dataset.cameras = key;
        const hint = new Option(ui('obslink.setup.cameraNone'), '');
        hint.disabled = true;
        select.replaceChildren(hint, ...cameras.map(camera => new Option(camera.itemName, camera.itemValue)));
        select.value = '';
      }
      if (cameras) select.value = cameras.some(camera => camera.itemValue === obsSetup.camera()) ? obsSetup.camera() : '';
    },
    /** The demo scene's choices: none, OBS's scenes once linked, and the one chosen before; redrawn only when they changed. */
    showScenes(select) {
      const chosen = this.demoScene(), names = [...new Set([...(this.known || []), ...(chosen ? [chosen] : [])])];
      const key = JSON.stringify([!this.known, names]);
      if (select.dataset.names !== key) {
        select.dataset.names = key;
        select.replaceChildren(new Option(ui('obslink.demoNone'), ''), ...names.map(name => new Option(name, name)));
        if (!this.known) { const hint = new Option(ui('obslink.demoLink'), '-'); hint.disabled = true; select.add(hint); }
      }
      select.value = chosen;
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
        '<div class="obslink-setup" hidden><p class="second-note" data-ui="obslink.setup.note"></p>' +
        '<label class="obslink-camera-row" hidden><span data-ui="obslink.setup.camera"></span> <select class="obslink-camera"></select></label>' +
        '<div class="second-actions"><button type="button" class="obslink-setup-run second-open" data-ui="obslink.setup.button"></button></div>' +
        '<p class="second-note obslink-setup-state" role="status" aria-live="polite"></p></div>' +
        '<label class="obslink-demo-row"><span data-ui="obslink.demoScene"></span> <select class="obslink-demo"></select></label>' +
        '<p class="second-note obslink-state" role="status" aria-live="polite"></p></div>';
      document.body.appendChild(element);
      applyInterfaceTexts(element);
      const port = element.querySelector('.obslink-port'), password = element.querySelector('.obslink-password');
      try { port.value = localStorage.getItem(this.PORT_KEY) || 4455; password.value = sessionStorage.getItem(this.PASSWORD_KEY) || ''; } catch (error) { port.value = 4455; }
      element.querySelector('.second-close').addEventListener('click', () => modalWindow.hide(element));
      element.querySelector('.obslink-demo').addEventListener('change', event => {
        try { localStorage.setItem(this.DEMO_KEY, event.target.value); } catch (error) { /* storage blocked: no demo scene */ }
        if (this.linked && this.known) this.checkScenes();
        this.show();
      });
      element.querySelector('.obslink-form').addEventListener('submit', event => {
        event.preventDefault();
        if (this.socket) { if (this.linked) this.left = null; this.unlink(); return; }   // (Unlink by hand: no way back is kept; a press while linking keeps it)
        const number = Math.min(65535, Math.max(1, Math.round(port.value) || 4455));
        try { localStorage.setItem(this.PORT_KEY, number); sessionStorage.setItem(this.PASSWORD_KEY, password.value); } catch (error) { /* storage blocked: asked again next time */ }
        this.link(number, password.value);
      });
      element.querySelector('.obslink-camera').addEventListener('change', event => obsSetup.chooseCamera(event.target.value));
      element.querySelector('.obslink-setup-run').addEventListener('click', () => {
        if (obsSetup.busy) return;
        const open = extraWindows.of('obs')[0] || extraWindows.openSingle('obs');   // (in the click, so the browser allows the window)
        obsSetup.run(open && open.win);
      });
      element.querySelector('.obslink-record').addEventListener('click', event => {
        event.currentTarget.blur();   // (a clicker's Enter or Space must not stop the recording)
        this.request(this.record && this.record.active ? 'StopRecord' : 'StartRecord');
      });
    },
  };
