//@ Section 12c: obsRecorder, the camera and microphone as their own file beside OBS (Add me later): the OBS window records into this browser, the presenter view shows it and saves it.
//@ uses: obsWindow, openIdb, idbRun, askToConfirm, connectHub, videoMimeChoice, microphone, microphoneConstraints, sendToPeer, downloadFile, outputStem, pageFileStem, fileStem, shownTitle, showToast, ui, presenter, formatMinutesSeconds
//@ where: presenter-only
  const CAMERA_STORES = { takes: { keyPath: 'id' }, chunks: { keyPath: ['id', 'seq'] } };
  /** The sync marks beside a camera recording: `marks` are seconds into the camera file. */
  function cameraMarksCsv(marks) { return 'mark,time_s\n' + marks.map((time, at) => (at + 1) + ',' + time.toFixed(2)).join('\n') + '\n'; }
  const obsRecorder = {
    current: null,   // the OBS window's recording: { take, recorder, stream, seq, writes, started, why }
    starting: null,
    opened: null,
    heard: null,     // the presenting window: the last word { state, seconds, bytes, width, height, at }
    chip: null,
    has: false,      // the presenting window: there is a recording to save
    timer: 0,

    /** One store for this browser (not per deck: a preview copy has a new deck each time, and a crash copy must be found again). */
    database() { return this.opened || (this.opened = openIdb('camera', 1, CAMERA_STORES, 'deck-tools').catch(error => { this.opened = null; throw error; })); },
    async takes() { try { return await idbRun(await this.database(), 'takes', 'readonly', store => store.getAll()) || []; } catch (error) { return []; } },

    /** Keep a lock until the last write. A crashed window releases it even though the stored take still says recording. */
    async hold(take) {
      take.recording = true;
      if (!navigator.locks) return;
      return new Promise(resolve => {
        navigator.locks.request('deck-tools-' + take.id, () => new Promise(release => {
          take.recording = 'locked';
          resolve(release);
        })).catch(() => resolve());
      });
    },
    /** A presenter can reload or miss messages. Check unfinished recordings against their owning windows. */
    async checkedTakes() {
      const takes = await this.takes();
      for (const take of takes) {
        if (take.recording !== 'locked' || !navigator.locks) continue;
        try {
          await navigator.locks.request('deck-tools-' + take.id, { ifAvailable: true }, async lock => {
            if (!lock) return;
            const latest = await idbRun(await this.database(), 'takes', 'readonly', store => store.get(take.id));
            if (latest) Object.assign(take, latest, { recording: false });   // (finished during the read, or left after a crash)
          });
        } catch (error) { /* cannot prove it stopped */ }
      }
      const word = this.heard;
      if (word && word.state === 'recording') {
        const take = takes.find(item => item.id === word.id);
        if (take && take.recording === false) { this.heard = null; clearInterval(this.timer); this.draw(); }
        else if (take) take.recording = true;
      }
      return takes;
    },

    /* ---- The OBS window ---- */
    toggle() { if (this.current) this.stop(); else this.start(); },
    say(state, more) { sendToPeer('obs-rec', Object.assign({ state }, more)); },
    async start() {
      if (this.current || this.starting) return;
      if (obsWindow.wayNow() !== 'later') { this.say('error', { why: 'obs.rec.later' }); return; }
      const pending = this.starting = { cancelled: false };
      const cancelled = () => pending.cancelled || obsWindow.wayNow() !== 'later';
      let stream = null, release, take;
      try {
        const chosen = microphone.saved(), audio = Object.assign(microphoneConstraints(chosen && chosen.id, false).audio, { noiseSuppression: false, autoGainControl: false });
        stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 }, facingMode: 'user' }, audio });
        if (cancelled()) return;
        const choice = videoMimeChoice(type => MediaRecorder.isTypeSupported(type), 'auto', true);
        const database = await this.database();
        await this.dropSaved(database);
        if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
        const room = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate().catch(() => null) : null;
        const recorder = new MediaRecorder(stream, { mimeType: choice.type, videoBitsPerSecond: 8000000, audioBitsPerSecond: 192000 });
        const size = stream.getVideoTracks()[0].getSettings();
        take = { id: 'camera-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: Date.now(), mime: choice.type, kind: choice.extension, seconds: 0, bytes: 0, marks: [], downloaded: false,
          width: size.width || 0, height: size.height || 0, low: !!room && room.quota - room.usage < 5e9 };
        release = await this.hold(take);
        await idbRun(database, 'takes', 'readwrite', store => store.put(take));
        if (cancelled()) return;
        const current = this.current = { take, recorder, stream, release, seq: 0, writes: Promise.resolve(), started: 0, why: '' };
        recorder.addEventListener('start', () => { current.started = performance.now(); });
        recorder.addEventListener('dataavailable', event => { if (event.data && event.data.size) this.keep(database, current, event.data); });
        recorder.addEventListener('stop', () => this.finish(database, current));
        recorder.addEventListener('error', () => this.stop('obs.rec.failed'));
        stream.getTracks().forEach(track => track.addEventListener('ended', () => this.stop('obs.rec.lost')));
        current.started = performance.now();
        recorder.start(1000);
        this.tell(current);
      } catch (error) {
        this.current = null;
        this.say('error', { why: error && error.name === 'NotReadableError' ? 'obs.rec.busy' : 'obs.rec.failed' });
      } finally {
        if (!this.current) {
          if (stream) stream.getTracks().forEach(track => track.stop());
          if (release) release();
          else if (take?.recording) {
            take.recording = false;   // (a failed start without a lock must not block Delete)
            try { await idbRun(await this.database(), 'takes', 'readwrite', store => store.put(take)); } catch (error) { /* storage unavailable */ }
          }
        }
        this.starting = null;
      }
    },
    /** A second of the recording goes into the store at once; a write that fails (a full disk) ends the recording with what is there. */
    keep(database, current, blob) {
      const seq = current.seq++;
      current.writes = current.writes.then(async () => {
        if (current.broken) return;
        try {
          await idbRun(database, 'chunks', 'readwrite', store => store.put({ id: current.take.id, seq, blob }));
          current.take.bytes += blob.size;
          current.take.seconds = (performance.now() - current.started) / 1000;
          await idbRun(database, 'takes', 'readwrite', store => store.put(current.take));
          this.tell(current);
        } catch (error) { current.broken = true; this.stop('obs.rec.full'); }
      });
    },
    tell(current) {
      const { take } = current;
      if (this.current === current) this.say('recording', { id: take.id, seconds: take.seconds, bytes: take.bytes, width: take.width, height: take.height, low: take.low, webm: take.kind === 'webm' });
    },
    /** The sync mark: its place in the camera file. */
    mark() { if (this.current) this.current.take.marks.push((performance.now() - this.current.started) / 1000); },
    stop(why) {
      if (this.starting) this.starting.cancelled = true;
      const current = this.current;
      if (!current) return;
      current.why = current.why || why || '';
      try { if (current.recorder.state !== 'inactive') current.recorder.stop(); } catch (error) { /* it had stopped */ }
    },
    async finish(database, current) {
      if (this.current !== current) return;
      await current.writes;
      current.stream.getTracks().forEach(track => track.stop());
      current.take.recording = false;
      try { await idbRun(database, 'takes', 'readwrite', store => store.put(current.take)); } catch (error) { /* the pieces are there */ }
      if (current.release) current.release();
      this.current = null;
      this.say('done', { why: current.why });
    },
    /** Older downloaded takes make room. The newest of them stays: a download the browser blocked can only be noticed by the person. */
    async dropSaved(database, keep = 1) {
      const saved = (await this.checkedTakes()).filter(item => item.downloaded && !item.recording).sort((a, b) => a.at - b.at);
      for (const take of saved.slice(0, Math.max(0, saved.length - keep))) {
        await idbRun(database, ['takes', 'chunks'], 'readwrite', (takes, chunks) => { chunks.delete(IDBKeyRange.bound([take.id, 0], [take.id, Infinity])); return takes.delete(take.id); });
      }
    },

    /* ---- The presenting window ---- */
    /** A word from the OBS window: recording (each second), done, or an error. */
    onWord(word) {
      if (!word) return;
      this.heard = Object.assign({ at: Date.now() }, word);
      clearInterval(this.timer);
      if (word.state === 'recording') { this.has = true; this.timer = setInterval(() => this.draw(), 1000); }
      this.draw();
      if (word.why) showToast(ui(word.why));
      if (word.state === 'done') this.save(true);
    },
    /** The chip over the presenter's slide: time and size while it records, or that the OBS window went quiet. */
    draw() {
      const main = presenter.panel && presenter.panel.querySelector('.presenter-main'), word = this.heard;
      if (!main) return;
      if (!this.chip || !main.contains(this.chip)) {
        this.chip = document.createElement('div');
        this.chip.className = 'presenter-camera-chip';
        this.chip.setAttribute('role', 'status');
        main.appendChild(this.chip);
      }
      this.chip.hidden = !word || word.state !== 'recording';
      if (this.chip.hidden) return;
      const quiet = Date.now() - word.at > 3000;
      this.chip.classList.toggle('is-bad', quiet);
      const text = quiet ? ui('obs.rec.quiet') : ui(word.webm ? 'obs.rec.chipWebm' : word.low ? 'obs.rec.chipLow' : 'obs.rec.chip',
        { time: formatMinutesSeconds(word.seconds), mb: Math.round(word.bytes / 1e6), size: word.width + '×' + word.height });
      if (this.chip.textContent !== text) this.chip.textContent = text;
    },
    /** Downloads recordings, each with its sync marks: those not downloaded yet after a take (`fresh`), every kept one from Connect. */
    async save(fresh) {
      const takes = (await this.checkedTakes()).filter(take => !take.recording && take.bytes).sort((a, b) => a.at - b.at);
      const list = fresh ? takes.filter(take => !take.downloaded) : takes;
      if (!list.length) { if (!fresh) showToast(ui('obs.rec.none')); return; }   // (after a failed start the reason stays on screen)
      try {
        const database = await this.database();
        for (const take of list) {
          const pieces = await idbRun(database, 'chunks', 'readonly', store => store.getAll(IDBKeyRange.bound([take.id, 0], [take.id, Infinity])));
          const stem = outputStem(pageFileStem() || fileStem(shownTitle()), 'camera') + (list.length > 1 ? '-' + (list.indexOf(take) + 1) : ''), type = take.mime.split(';')[0];
          downloadFile(stem + '.' + take.kind, new Blob(pieces.map(piece => piece.blob), { type }), type);
          if (take.marks.length) downloadFile(stem + '.csv', cameraMarksCsv(take.marks), 'text/csv');
          await idbRun(database, 'takes', 'readwrite', store => store.put(Object.assign(take, { downloaded: true })));
        }
        showToast(ui('obs.rec.saved'));
      } catch (error) { showToast(ui('obs.rec.failed')); }
    },
    /** Frees the room of the downloaded recordings, once the person says their files are there; one not downloaded stays. */
    async deleteSaved() {
      if (this.current || (await this.checkedTakes()).some(take => take.recording) || this.heard?.state === 'recording') return;
      if (!askToConfirm(ui('obs.rec.deleteAsk'))) return;
      try {
        await this.dropSaved(await this.database(), 0);
        showToast(ui('obs.rec.deleted'));
      } catch (error) { showToast(ui('obs.rec.failed')); }
      this.look();
    },
    /** True once the store holds a recording (read when the Connect window is built). */
    look() {
      this.takes().then(list => {
        const has = list.some(take => take.bytes);
        if (has !== this.has) { this.has = has; connectHub.render(); }
      });
      return this.has;
    },
  };
