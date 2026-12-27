//@ Section 20e: takeRecorder, continued: the take in this browser's store (IndexedDB: a note per segment, its video in pieces of a second) and the start from the address.
//@ inside: const takeRecorder = { ... } (from 20e-editor-take-pause; the object ends here)
//@ uses: CONFIG, openIdb, idbRun, DECK_ID, takeDeckOf, takeHold, takeLockName, videoAddressOptions, shortsOptions, CAMERA_CORNERS, TAKE_STORES, showToast, ui (from 03-helpers-data, 03c-interface, 04-texts, 02-state, 20e-editor-take-window, 20e-editor-video-export, 20e-editor-take-shorts, 07-fx-live-camera, 20e-editor-take)
//@ where: editor-only
    /** The pieces of the take joined into one new recording; null when Esc cancelled it or the browser could not do it (a message says so): the take stays. */
    async join(plan, mime) {
      const tidy = [];   // (what to stop and close, however it ends)
      this.phase = 'joining';
      try {
        return await this.joinPieces(plan, mime, tidy);
      } catch (error) {
        showToast(ui('take.joinFailed', { error: String((error && error.message) || error) }));
        return null;
      } finally {
        tidy.reverse().forEach(run => runSafely('take tidy', run));   // (the recorder before its tracks)
        document.title = this.title;
        this.joining = null;
        this.phase = 'list';
      }
    },
    /** Plays the pieces one after the other into one recording (a canvas and a Web Audio track). */
    async joinPieces(plan, mime, tidy) {
      const [width, height] = this.options?.shape === 'shorts' ? SHORTS.size : VIDEO_SIZES[this.options.height] || VIDEO_SIZES[1080];

      const canvas = document.createElement('canvas'), paint = canvas.getContext('2d'), video = document.createElement('video');
      canvas.width = width;
      canvas.height = height;
      video.playsInline = true;
      const tracks = canvas.captureStream(30).getVideoTracks(), Context = audioContextClass(), context = Context ? new Context() : null;
      if (context) {
        wakeSound(context);
        const out = context.createMediaStreamDestination();
        context.createMediaElementSource(video).connect(out);   // (to the recording only: nothing is heard)
        tracks.push(out.stream.getAudioTracks()[0]);
      }
      tidy.push(() => { video.pause(); tracks.forEach(track => track.stop()); if (context) context.close().catch(() => {}); });
      const kind = /mp4/.test(mime) ? 'mp4' : 'webm', choice = videoMimeChoice(type => MediaRecorder.isTypeSupported(type), kind, tracks.length > 1);
      if (!choice && tracks.length > 1) throw new Error(ui('take.unsupported'));   // (the first part may name only a video codec)
      const picked = choice ? choice.type : mime;
      const recorder = new MediaRecorder(new MediaStream(tracks), { mimeType: picked, videoBitsPerSecond: videoBitrate(Math.min(height, 1080)), audioBitsPerSecond: VIDEO_AUDIO_BITS });
      tidy.push(() => { if (recorder.state !== 'inactive') recorder.stop(); });
      const chunks = [], job = this.joining = { cancelled: false, done: 0, total: plan.total };
      recorder.addEventListener('dataavailable', event => { if (event.data && event.data.size) chunks.push(event.data); });
      let started = false, broken = null;   // (the recorder gave up: what it made so far is no whole video)
      recorder.addEventListener('error', event => { broken = event.error || unread(); });
      let frame = 0;
      const draw = () => { if (video.readyState >= 2) paint.drawImage(video, 0, 0, width, height); frame = requestAnimationFrame(draw); };
      draw();
      tidy.push(() => cancelAnimationFrame(frame));
      tidy.push(holdJoinWhileHidden(job, video, recorder));
      this.showCard(ui('take.joiningTitle'), ui('take.joining'), null, [['take.cancelJoin', () => { job.cancelled = true; }, true]]);
      const words = this.card.querySelector('p');
      const unread = () => new Error(ui('take.partUnread'));
      for (const piece of plan.pieces) {
        if (job.cancelled) break;
        const url = URL.createObjectURL(await this.blobOf(this.segments.find(segment => segment.id === piece.id)));
        tidy.push(() => URL.revokeObjectURL(url));   // (again after the piece: harmless)
        let timer;
        try {
          await new Promise((resolve, reject) => {
            timer = setTimeout(() => reject(unread()), CONFIG.editor.takeLoadMs);
            video.onloadeddata = resolve;
            video.onerror = () => reject(unread());
            video.src = url;
          });
        } finally {
          clearTimeout(timer);
          video.onloadeddata = video.onerror = null;
        }
        if (job.cancelled) break;
        if (video.error || broken || (started && recorder.state === 'inactive')) throw broken || unread();   // (never a video with a hole: the parts are deleted after the save)
        if (!started) recorder.start(1000); else recorder.resume();
        started = true;
        job.playing = true;
        await video.play();
        job.hold();
        await new Promise(resolve => {
          const check = () => {
            const at = video.currentTime * 1000, passed = piece.start + Math.min(at, piece.to);
            words.textContent = ui('take.joiningProgress', { percent: Math.round(passed / Math.max(1, plan.total) * 100), left: formatMinutesSeconds((plan.total - passed) / 1000) });
            document.title = ui('take.titleJoining', { percent: Math.round(passed / Math.max(1, plan.total) * 100) });
            if (job.cancelled || broken || video.ended || video.error || at >= piece.to - 30) resolve(); else setTimeout(check, 20);
          };
          check();
        });
        job.playing = false;
        if (video.error) throw unread();
        if (!job.cancelled && (broken || recorder.state === 'inactive')) throw broken || unread();
        video.pause();
        if (recorder.state === 'recording') recorder.pause();
        URL.revokeObjectURL(url);
      }
      const stopped = new Promise(resolve => recorder.addEventListener('stop', resolve, { once: true }));
      if (recorder.state !== 'inactive') { recorder.stop(); await stopped; }
      if (broken && !job.cancelled) throw broken;
      return job.cancelled ? null : new Blob(chunks, { type: picked.split(';')[0] });
    },
    /* ---- This browser's store (IndexedDB): a note per segment, its video in pieces of a second ---- */
    stores: false,     // true once the store answered (else the take lives in this tab only)
    /** The database: a promise of it, or of null where the browser has none (a preview tab may have no storage). */
    open() {
      if (!this.dbPromise) this.dbPromise = openIdb('deck-takes', 1, TAKE_STORES, this.owner()).then(async db => { this.stores = true; await this.adoptOld(db); return db; }).catch(() => null);
      return this.dbPromise;
    },
    /** The deck id this take is kept under (the deck that opened the tab). */
    owner() { return (this.options && this.options.deck) || DECK_ID; },
    /** Once: a take kept under this tab's own id (before takes were kept per deck) moves into the deck's store, then the old store goes. */
    async adoptOld(db) {
      const oldName = DECK_ID + '-deck-takes';
      if (this.owner() === DECK_ID || !indexedDB.databases) return;
      const names = await indexedDB.databases().then(list => list.map(item => item.name)).catch(() => []);
      if (!names.includes(oldName)) return;
      try {
        const old = await openIdb('deck-takes', 1, TAKE_STORES);
        const [notes, chunks] = await Promise.all([idbRun(old, 'segments', 'readonly', store => store.getAll()), idbRun(old, 'chunks', 'readonly', store => store.getAll())]);
        await idbRun(db, ['segments', 'chunks'], 'readwrite', (segments, pieces) => { notes.forEach(note => segments.put(note)); chunks.forEach(piece => pieces.put(piece)); });
        old.close();
        indexedDB.deleteDatabase(oldName);
      } catch (error) { console.warn('take: old store', error); }
    },
    /** One request on a store, as a promise of { value } (null when it failed). */
    async ask(mode, make, storeName = 'segments') {
      const db = await this.open();
      if (!db) return null;
      try { return { value: await idbRun(db, storeName, mode, make) }; } catch (error) { return null; }
    },
    /** Warn once when the paused take cannot be fully recovered after closing the tab. */
    warnRecovery(current) {
      if (current.warned) return;
      current.warned = true;
      showToast(ui(current.unkept && this.stores ? 'take.notKept' : 'take.recoveryIncomplete'));
    },
    /** Writes one piece of video (in order with the other writes of its segment) and the segment's note. `made`: when the recorder made it (its event's time). */
    saveChunk(current, blob, made) {
      if (current.finished) return;   // (data after the segment was closed: its note stays as finish left it)
      current.chunks.push(blob);
      const early = this.beforeFlush(current, made), seq = current.seq++;
      const upTo = early ? Math.round(made - current.started) : current.flushedAt != null ? current.flushedAt : Math.round(this.passed(current));
      if (!early) current.flushedAt = null;
      current.writes = current.writes.then(() => current.unkept ? null : this.ask('readwrite', store => store.put({ id: current.segment.id, seq, blob }), 'chunks')).then(written => {
        if (!written) current.unkept = true;
        else if (!current.unkept) { current.kept = (current.kept || 0) + 1; current.keptMs = Math.max(current.keptMs || 0, upTo); }
      });   // (no piece after a gap)
      this.journal(current);
      if (!early && current.onFlush) current.onFlush();
    },
    /** Writes the note of the segment being recorded (its length and cues so far). */
    journal(current) {
      const note = Object.assign({}, current.segment, { cues: current.segment.cues.slice(), ms: current.segment.ms || Math.round(this.passed(current)) });
      current.writes = current.writes.then(async () => {
        if (current.unkept && current.segment.retakes) { this.dropMark(note.id); if (!current.forgotten) current.forgotten = await this.forget([note.id]) !== false; return; }   // (a retake that does not fit: the old take stays whole, also when the tab closes now)
        if (current.unkept && !current.kept) { await this.ask('readwrite', store => store.delete(note.id)); return; }   // (no video stored: no note)
        note.ms = Math.min(note.ms, current.keptMs || 0);
        note.cues = note.cues.filter((cue, at) => !at || cue[2] < note.ms);
        current.noteFailed = !await this.ask('readwrite', store => store.put(note));
        if (!current.noteFailed) current.noted = true;
      });
    },
    /** The key of a retake's mark in localStorage. */
    markKey(id) { return 'deck-take-retake.' + id; },
    /** Marks a retake as good while it records (false where the browser keeps no mark: then only a retake finished in its own tab replaces the old end). It is kept outside the database: taking it away also works when the database refuses every write. */
    markRetake(id) { try { localStorage.setItem(this.markKey(id), '1'); return true; } catch (error) { return false; } },
    /** Takes the mark away: the retake failed, or it is in the take. */
    dropMark(id) { try { localStorage.removeItem(this.markKey(id)); } catch (error) { /* no storage: no mark */ } },
    /** True for a stored retake without its mark: it failed and could not be deleted, or nothing proves that it is good, so it never replaces the old end. */
    retakeFailed(note) {
      if (!note.retakes) return false;
      if (note.retakes.marked === undefined) return false;   // (stored by an older version: recovered as it did)
      if (!note.retakes.marked) return true;
      try { return localStorage.getItem(this.markKey(note.id)) === null; } catch (error) { return true; }
    },
    /** Publish the new ending, the cut and all deletions together, including when recovering a retake. */
    replaceEnd({ keep, drop }, segment) {
      const replacement = { ...segment };
      delete replacement.retakes;
      return this.ask('readwrite', (notes, chunks) => {
        try {
          if (keep.length) notes.put(keep[keep.length - 1]);
          notes.put(replacement);
          for (const id of drop) {
            notes.delete(id);
            chunks.delete(IDBKeyRange.bound([id, 0], [id, Number.MAX_SAFE_INTEGER]));
          }
        } catch (error) {
          notes.transaction.abort();   // (a synchronous exception can leave earlier requests queued)
          throw error;
        }
      }, ['segments', 'chunks']);
    },
    /** The take kept in this browser: its segments in order (one the tab left while recording counts up to its last stored second). */
    async stored() {
      const letGo = await takeHold(takeLockName(this.owner()));   // (before the read: a recording tab cannot finish in between)
      try { return await this.readStored(!!letGo); } finally { if (letGo) letGo(); }
    },
    /** `alone`: no tab records this take now. */
    async readStored(alone) {
      let keys;
      const got = await this.ask('readonly', (notes, chunks) => {
        keys = chunks.getAllKeys();   // (the same snapshot as the notes, without loading the videos)
        return notes.getAll();
      }, ['segments', 'chunks']);
      if (!got || !Array.isArray(got.value)) return [];
      const video = new Set(keys.result.map(([id]) => id));
      let notes = got.value.filter(note => note && typeof note.id === 'string' && note.ms > 0)
        .sort((first, second) => first.at - second.at).map(note => Object.assign(note, { cues: Array.isArray(note.cues) ? note.cues : [] }));
      if (alone) await this.forget(notes.filter(note => note.retakes && !video.has(note.id)).map(note => note.id));   // (video is never deleted for a lost mark alone)
      notes = notes.filter(note => video.has(note.id) && (alone || !note.retakes) && !this.retakeFailed(note));
      const newest = notes[notes.length - 1];
      if (newest) notes = notes.filter(note => note.session === newest.session);   // (two tabs record apart: the newest take; an older one shows after Discard)
      if (!alone && notes.some(note => note.partial)) return [];   // A paused original is still being recorded.
      for (const note of notes.filter(note => note.retakes)) {   // (closed during a retake: it replaces the old end if it holds video)
        const { keep, drop } = note.retakes;
        if (!(await this.blobOf(note)).size) { notes = notes.filter(other => other !== note); continue; }   // (try an unreadable video again next time)
        notes = notes.filter(other => !drop.includes(other.id));
        keep.forEach(([id, cut]) => { const kept = notes.find(other => other.id === id); if (kept) kept.cut = cut; });
        const cut = { keep: notes.filter(other => keep.some(([id]) => id === other.id)), drop };
        if (!await this.replaceEnd(cut, note)) {
          this.leftInStore.push(...drop);
          this.storeIsOld = true;
          showToast(ui('take.notKept'));
        } else this.dropMark(note.id);
        delete note.retakes;
      }
      return notes;
    },
    /** The video of a segment: this tab's copy, else its stored pieces. */
    async blobOf(segment) {
      if (this.blobs.has(segment.id)) return this.blobs.get(segment.id);
      const got = await this.ask('readonly', store => store.getAll(IDBKeyRange.bound([segment.id, 0], [segment.id, Number.MAX_SAFE_INTEGER])), 'chunks');
      const blob = new Blob((got && Array.isArray(got.value) ? got.value : []).sort((first, second) => first.seq - second.seq).map(row => row.blob), { type: String(segment.mime || 'video/webm').split(';')[0] });
      if (blob.size) this.blobs.set(segment.id, blob);   // (a read that failed is tried again)
      return blob;
    },
    /** Deletes segments: their notes and pieces in one transaction, then this tab's copies. False when the store refused: then everything is still there. */
    async forget(ids) {
      if (!ids.length) return true;
      const gone = await this.ask('readwrite', (notes, chunks) => {
        ids.forEach(id => {
          notes.delete(id);
          chunks.delete(IDBKeyRange.bound([id, 0], [id, Number.MAX_SAFE_INTEGER]));
        });
      }, ['segments', 'chunks']);
      if (!gone && this.stores) return false;   // (without a store there is only this tab's copy)
      ids.forEach(id => { this.blobs.delete(id); this.dropMark(id); });
      return true;
    },

    /** A preview copy opened by Record a take (#?take=1080&format=auto&camera=bottom-right) starts its Start card once the page has started. */
    fromAddress() {
      const found = videoAddressOptions('take');
      if (!found) return;
      const camera = found.read('camera'), options = { ...shortsOptions(found), height: found.height, format: found.format, camera: CAMERA_CORNERS.includes(camera) ? camera : '', deck: takeDeckOf(location.hash, DECK_ID) };
      setTimeout(() => this.setUp(options).catch(error => console.error('take', error)), 0);   // (after init: section 23)
    },
  };
  takeRecorder.fromAddress();   // (read now: the first slide changes the address)
