//@ Section 12c: obsRecorder, the camera and microphone as their own file beside OBS (Add me later): the OBS window records into this browser, the presenter view shows it and saves it.
//@ uses: CONFIG, obsWindow, openIdb, idbRun, askToConfirm, connectHub, videoMimeChoice, microphone, microphoneConstraints, sendToPeer, downloadFile, outputStem, pageFileStem, fileStem, shownTitle, showToast, ui, presenter, formatMinutesSeconds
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
    /** A full disk can leave the first chunk on disk before its byte count reaches the take. */
    async takes() {
      try {
        const db = await this.database(), list = await idbRun(db, 'takes', 'readonly', store => store.getAll());
        for (const take of list) {
          if (!take.recording || take.bytes) continue;
          const first = await idbRun(db, 'chunks', 'readonly', store => store.get([take.id, 0]));
          if (first) take.bytes = first.blob.size;
        }
        return list;
      } catch (error) { return []; }
    },

    /** Keep a lock until the last write. A crashed window releases it even though the stored take still says recording. */
    async hold(take) {
      if (navigator.locks) {
        try {
          const release = await new Promise((resolve, reject) => {
            navigator.locks.request('deck-tools-' + take.id, () => new Promise(done => resolve(done))).catch(reject);
          });
          take.recording = 'locked';
          return release;
        } catch (error) { /* Web Locks may be denied for a local file. */ }
      }
      // Only the owner opens this empty database. A crash closes its connection.
      const owner = await openIdb('owner-' + take.id, 1, {}, 'deck-tools');
      take.recording = 'owner';
      return () => { owner.close(); this.ownerGone(take.id).catch(() => {}); };
    },
    /** Only successful removal proves that the recording window released its connection. */
    ownerGone(id) {
      return new Promise(resolve => {
        const request = indexedDB.deleteDatabase('deck-tools-owner-' + id);
        const timer = setTimeout(() => resolve(false), CONFIG.cameraOwnerWaitMs);
        request.onblocked = request.onerror = () => { clearTimeout(timer); resolve(false); };
        request.onsuccess = () => { clearTimeout(timer); resolve(true); };
      });
    },
    /** A presenter can reload or miss messages. Check unfinished recordings against their owning windows. */
    async checkedTakes() {
      const takes = await this.takes();
      for (const take of takes) {
        if (!take.recording) continue;
        try {
          // Take ids are never reused. Read the last write after proving the owner has gone.
          const free = take.recording === 'owner' ? await this.ownerGone(take.id)
            : take.recording === 'locked' && navigator.locks && await navigator.locks.request('deck-tools-' + take.id, { ifAvailable: true }, lock => !!lock);
          if (!free) continue;
          const latest = await idbRun(await this.database(), 'takes', 'readonly', store => store.get(take.id));
          if (latest) Object.assign(take, latest, { bytes: latest.bytes || take.bytes, recording: false, incomplete: !!(latest.recording || latest.incomplete) });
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
    toggle() { if (this.current || this.starting) this.stop(); else this.start(); },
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
        if (cancelled()) return;
        if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
        const room = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate().catch(() => null) : null;
        if (cancelled()) return;
        const recorder = new MediaRecorder(stream, { mimeType: choice.type, videoBitsPerSecond: 8000000, audioBitsPerSecond: 192000 });
        const size = stream.getVideoTracks()[0].getSettings();
        take = { id: 'camera-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: Date.now(), mime: choice.type, kind: choice.extension, seconds: 0, bytes: 0, marks: [], downloaded: false,
          width: size.width || 0, height: size.height || 0, low: !!room && room.quota - room.usage < 5e9 };
        release = await this.hold(take);
        if (cancelled()) return;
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
          if (release) {
            try { await idbRun(await this.database(), 'takes', 'readwrite', store => store.delete(take.id)); } catch (error) { /* storage unavailable */ }
            release();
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
      current.take.incomplete = !!(current.broken || current.why);
      try { await idbRun(database, 'takes', 'readwrite', store => store.put(current.take)); } catch (error) { /* the pieces are there */ }
      if (current.release) current.release();
      this.current = null;
      this.say('done', { why: current.why });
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
    /** Request downloads for new complete takes automatically, or all kept takes from Connect. */
    async save(fresh) {
      const takes = (await this.checkedTakes()).filter(take => !take.recording && take.bytes).sort((a, b) => a.at - b.at);
      const list = fresh ? takes.filter(take => !take.downloaded && !take.incomplete) : takes;
      if (!list.length) { if (!fresh) showToast(ui('obs.rec.none')); return; }   // (after a failed start the reason stays on screen)
      try {
        const database = await this.database();
        const requested = [];
        for (const [index, take] of list.entries()) {
          const pieces = await idbRun(database, 'chunks', 'readonly', store => store.getAll(IDBKeyRange.bound([take.id, 0], [take.id, Infinity])));
          if (!pieces.length) continue;
          const number = list.length > 1 ? '-' + (index + 1) : '';
          const stem = outputStem(pageFileStem() || fileStem(shownTitle()), 'camera') + number + (take.incomplete ? '-partial' : '');
          const type = take.mime.split(';')[0];
          try {
            await idbRun(database, 'takes', 'readwrite', store => {
              const kept = store.get(take.id);
              kept.onsuccess = () => {
                if (!kept.result) return;
                downloadFile(stem + '.' + take.kind, new Blob(pieces.map(piece => piece.blob), { type }), type);
                if (take.marks.length) downloadFile(stem + '.csv', cameraMarksCsv(take.marks), 'text/csv');
                requested.push(take);
                store.put({ ...take, downloaded: true });
              };
            });
          } catch (error) { /* A full disk must not prevent the remaining downloads. */ }
        }
        if (requested.length) showToast(ui(requested.some(take => take.incomplete) ? 'obs.rec.partialSaved' : 'obs.rec.saved'));
        else if (!fresh) showToast(ui('obs.rec.none'));
      } catch (error) { showToast(ui('obs.rec.failed')); }
    },
    /** Frees the room of the downloaded recordings, once the person says their files are there; one not downloaded stays. */
    async deleteSaved() {
      const list = await this.checkedTakes();
      if (this.current || list.some(take => take.recording) || this.heard?.state === 'recording') return;
      if (!askToConfirm(ui('obs.rec.deleteAsk'))) return;
      try {
        const database = await this.database();
        for (const take of list.filter(item => item.downloaded)) {
          await idbRun(database, ['takes', 'chunks'], 'readwrite', (takes, chunks) => {
            chunks.delete(IDBKeyRange.bound([take.id, 0], [take.id, Infinity]));
            return takes.delete(take.id);
          });
        }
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
