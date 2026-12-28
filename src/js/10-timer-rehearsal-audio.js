//@ Section 10: rehearsalAudio, the voice recorded during a rehearsal (IndexedDB, player).
//@ uses: storage, CONFIG, rehearsals, showToast, ui, canRecordSound, microphone, makeRecorder, listenToLevel, blobToDataUrl (from 03-helpers, 01-config, 10-rehearsals, 03c-interface, 04-texts, 16-microphone, 03-helpers-data)
//@ where: shared
  /* ---- Rehearsal voice: hear what you said in a rehearsal ----
     "Record my voice while I rehearse" (Settings › Rehearsals, and Voice in the presenter view's More list) records one continuous
     sound while a rehearsal runs (MediaRecorder; the microphone is asked for only when a rehearsal starts, never otherwise) with cue
     marks: [slide name, click, milliseconds into the sound] each time the slide or click changes. The sound and its cues stay in this browser
     (IndexedDB, per deck id, never saved into the file); the rehearsal that made it notes its id (`audio`). In the Rehearsals report
     a slide card, a run's bar and a click time press to hear what you said there (the sound seeks to the cue). The list at the end
     shows each recording with its size, and deletes it. In the editor "Keep in the file" stores one like a narration (an asset, listed in
     data-rehearsal-audio on #deck); copies for the audience and for review never carry it.
     While recording, each piece of sound (every second) is written to IndexedDB at once (store `chunks`) together with a note of the recording (store `recordings`,
     partial: true, with the cues so far). A finished recording puts the pieces together into one record. When the page is left, the pieces stored so far are the
     recording (marked partial; put together the next time the list is read), and a rehearsal never names a recording that does not exist. */
  const rehearsalAudio = {
    MAX_CUES: 800,
    current: null,        // the recording in progress: { id, at, recorder, stream, chunks, cues, started (performance.now), mime }
    asking: 0,            // counts the starts: a microphone request that answers after its rehearsal ended is dropped
    pending: null,        // where the rehearsal was while the microphone was being asked for: the first cue
    finishing: new Set(), // ids of recordings that are being finished (their sound is put together): not touched by a clean-up
    saving: Promise.resolve(''),   // the last recording being stored: what to tell when it is done
    leaving: false,       // the page is being left (pagehide): what is stored so far is kept and marked partial
    dbPromise: null,
    player: null,         // the one sound element, kept between the redraws of the report
    heard: '',            // the id of the recording the player holds
    heardUrl: '',
    token: 0,             // the latest redraw of a report: an older one stops
    loading: '',          // the recording that press asked for
    playToken: 0,         // the latest press on a recording: an older one stops loading (round 319)

    /** True when the voice is asked for in the next rehearsal. */
    wanted() { return storage.read(CONFIG.storageKeys.rehearseVoice) === 'yes'; },
    /** Turns recording the voice in the next rehearsal on or off, and says so. */
    setWanted(on) {
      storage.write(CONFIG.storageKeys.rehearseVoice, on ? 'yes' : 'no');
      rehearsals.renderButton();
      showToast(ui(on ? 'rehearse.voiceOn' : 'rehearse.voiceOff'));
    },
    /** Turns the rehearsal voice option on or off. */
    toggleWanted() { this.setWanted(!this.wanted()); },
    /** "1.4 MB" or "230 KB". */
    sizeText(bytes) { return fileSizeText(bytes); },

    /* ---- Recording ---- */
    /** A rehearsal starts (rehearsals.start) at `place`: when the voice is wanted, the microphone is asked for now and the recording starts. */
    async begin(place) {
      this.end(false);
      if (!this.wanted()) return;
      const ticket = ++this.asking;
      this.pending = place ? { name: place.name, step: place.click } : null;
      if (!canRecordSound()) { this.pending = null; rehearsals.note(ui('rehearse.voiceNoRecorder')); return; }
      const stream = await microphone.openLive();   /* (the chosen microphone; it can change under the recorder: 16-microphone) */
      if (!stream) { if (ticket === this.asking) { this.pending = null; rehearsals.note(ui('rehearse.voiceNoMic')); } return; }
      if (ticket !== this.asking || !rehearsals.run) { microphone.close(stream); return; }   // (the rehearsal ended while the microphone was asked for)
      const recorder = makeRecorder(stream);
      if (!recorder) { this.pending = null; rehearsals.note(ui('rehearse.voiceNoRecorder')); return; }
      const recording = { id: 'rec-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: Date.now(), recorder, stream, chunks: [], cues: [], started: performance.now(), mime: recorder.mimeType, seq: 0, size: 0, writes: Promise.resolve() };
      recorder.addEventListener('dataavailable', event => { if (event.data && event.data.size) { recording.chunks.push(event.data); this.saveChunk(recording, event.data); } });
      try { recorder.start(1000); } catch (error) { microphone.close(stream); this.pending = null; rehearsals.note(ui('rehearse.voiceNoRecorder')); return; }
      let shown = '';
      recording.stopMeter = listenToLevel(stream, level => { const text = level.toFixed(2), voice = text !== shown && presenter.panel && presenter.panel.querySelector('.presenter-rehearse-voice'); if (voice) { voice.style.setProperty('--level', text); shown = text; } });   // (the dot of the Voice button swells with the voice)
      this.current = recording;
      this.journal(recording);
      if (this.pending) this.mark(this.pending.name, this.pending.step);
      this.pending = null;
      rehearsals.renderButton();
      rehearsals.note(ui('rehearse.voiceRecording'));
    },
    /** The slide or click changed during a rehearsal: a cue [slide name, click, ms into the sound]. */
    mark(name, click) {
      if (!this.current) { if (this.pending) this.pending = { name, step: click }; return; }
      const cues = this.current.cues, last = cues[cues.length - 1];
      if (last && last[0] === name && last[1] === click) return;
      if (cues.length < this.MAX_CUES) { cues.push([name, click, Math.max(0, Math.round(performance.now() - this.current.started))]); this.journal(this.current); }
    },
    /** Writes one piece of sound to the store (in order with the other writes of its recording) and updates the note of the recording. */
    saveChunk(recording, blob) {
      const seq = recording.seq++, endMs = Math.max(0, Math.round(performance.now() - recording.started));
      recording.size += blob.size;
      recording.writes = recording.writes.then(() => this.ask('readwrite', store => store.put({ id: recording.id, seq, blob, endMs }), 'chunks'));
      this.journal(recording);
    },
    /** Writes the note of a recording in progress (its length, size and cues so far; partial until it is finished). */
    journal(recording) {
      const note = { id: recording.id, at: recording.at, ms: Math.round(performance.now() - recording.started), size: recording.size, mime: recording.mime || 'audio/webm', cues: recording.cues.slice(), partial: true, updated: Date.now() };
      recording.writes = recording.writes.then(() => recording.done ? null : this.ask('readwrite', store => store.put(note)));
    },
    /** The rehearsal ended (rehearsals.stop): the recording is kept in this browser (keep) or thrown away. Returns the id the rehearsal notes ('' for none:
        a recording that holds no sound is never named). When the page is being left, what is stored so far is the recording (partial). */
    end(keep) {
      this.asking++;   // (a microphone request still open is dropped when it answers)
      this.pending = null;
      const recording = this.current;
      this.current = null;
      if (!recording) return '';
      const ms = Math.round(performance.now() - recording.started);
      const finished = recording.recorder.state === 'inactive' ? Promise.resolve() : new Promise(resolve => recording.recorder.addEventListener('stop', resolve, { once: true }));
      stopRecorder(recording.recorder);
      microphone.close(recording.stream);
      recording.stopMeter();
      if (!keep) { finished.then(() => recording.writes).then(() => { recording.done = true; return this.forget(recording.id); }); return ''; }
      if (this.leaving) {
        if (!recording.seq) { recording.done = true; this.forget(recording.id); return ''; }   // (no sound stored yet: nothing to name)
        this.journal(recording);   // (the last cues; the pieces already stored are the recording)
      }
      this.finishing.add(recording.id);
      this.saving = finished.then(() => this.store(recording, ms)).finally(() => this.finishing.delete(recording.id));   // (its words: the rehearsal's own message says them)
      return recording.id;
    },
    /** Puts a finished recording together and writes it to this browser's store (its pieces then go); one that holds no sound is dropped, with the id a rehearsal noted.
        Returns what to tell ('' for nothing). */
    async store(recording, ms) {
      await recording.writes;
      recording.done = true;
      const blob = new Blob(recording.chunks, { type: recording.mime || 'audio/webm' });
      if (!blob.size) { await this.forget(recording.id); rehearsals.forgetAudio([recording.id]); return ''; }
      const done = await this.ask('readwrite', store => store.put({ id: recording.id, at: recording.at, ms, size: blob.size, mime: blob.type, cues: recording.cues, blob, partial: false, updated: Date.now() }));
      if (done) await this.dropChunks(recording.id);
      let whole = done;
      if (!done) {   // (a store too full for the whole sound: the pieces already stored are the recording, put together later)
        const pieces = await this.chunksOf(recording.id);
        if (pieces ? !pieces.length && !pieces.cut : !(await this.open())) { await this.forget(recording.id); rehearsals.forgetAudio([recording.id]); }   // (nothing stored, or a browser without a store: no run names it; pieces after a gap stay)
        whole = !!pieces && pieces.length === recording.seq;
      }
      return whole ? ui('rehearse.voiceSaved', { length: formatMinutesSeconds(ms / 1000), size: this.sizeText(blob.size) }) : ui('rehearse.recNoStorage');
    },
    /** Deletes the stored pieces of a recording. */
    dropChunks(id) { return this.ask('readwrite', store => store.delete(IDBKeyRange.bound([id, 0], [id, Number.MAX_SAFE_INTEGER])), 'chunks'); },
    /** Deletes a recording of this browser: its record and its pieces. */
    async forget(id) { await this.ask('readwrite', store => store.delete(id)); await this.dropChunks(id); },
    /** The continuous prefix of stored chunks, or null when the store cannot be read. */
    async chunksOf(id) {
      const got = await this.ask('readonly', store => store.getAll(IDBKeyRange.bound([id, 0], [id, Number.MAX_SAFE_INTEGER])), 'chunks');
      if (!got || !Array.isArray(got.value)) return null;
      const chunks = [];
      for (const row of got.value.sort((first, second) => first.seq - second.seq)) {
        if (row.seq !== chunks.length || !row.blob?.size) break;
        chunks.push(row);
      }
      chunks.cut = chunks.length < got.value.length;   // (pieces after a gap are not joined, and stay stored)
      return chunks;
    },
    /** A recording the page left unfinished: its stored pieces become its sound (it stays marked partial). Null when no sound was stored (the recording is dropped). */
    async recover(record) {
      const pieces = await this.chunksOf(record.id);
      if (!pieces) return null;   // (unread is not empty: nothing is deleted)
      if (!pieces.length) { if (!pieces.cut) await this.forget(record.id); return null; }
      const blob = new Blob(pieces.map(piece => piece.blob), { type: record.mime || 'audio/webm' });
      const endMs = pieces[pieces.length - 1].endMs;
      const whole = Object.assign({}, record, { blob, size: blob.size, partial: true, updated: Date.now() });
      if (Number.isFinite(endMs)) {
        whole.ms = endMs;
        whole.cues = this.cleanCues(record.cues).filter(cue => cue[2] <= endMs);
      }
      const done = await this.ask('readwrite', store => store.put(whole));
      if (done && !pieces.cut) await this.dropChunks(record.id);
      return whole;   // (not written, the store is too full for it: its pieces stay, and it can be played and deleted all the same)
    },
    /** Clean-up: this browser's recordings that no kept rehearsal names (the runs kept are the last few) go, and a run whose recording is gone loses its id. `inEditor` as `all`. */
    async prune(inEditor) {
      const got = await this.ask('readonly', store => store.getAllKeys());
      if (!got || !Array.isArray(got.value)) return;   // (round 319: a store that cannot be read says nothing about which recordings exist)
      const keys = new Set(got.value), runs = rehearsals.stored();
      const named = new Set(runs.map(run => run.audio).filter(id => typeof id === 'string' && id));
      const inFile = new Set(this.kept(inEditor).map(item => item.id));
      for (const id of keys) if (!named.has(id) && !inFile.has(id) && !this.isHeld(id)) {
        const record = (await this.ask('readonly', store => store.get(id)) || {}).value;
        if (record && record.held && Date.now() - record.held < 86400000) continue;   // (its run was taken up again in a tab: that tab names it, this one cannot see it)
        if (record && record.partial && Date.now() - (Number(record.updated) || 0) < 86400000) continue;   // (a recording another window may be making, or one just put together after a crash)
        if (!this.isHeld(id)) await this.forget(id);   // (asked again: a run may have taken or kept it meanwhile)
      }
      const gone = Array.from(named).filter(id => !keys.has(id) && !inFile.has(id) && !this.isMaking(id));
      if (gone.length) rehearsals.forgetAudio(gone);
    },
    /** Marks a stored recording as taken up again: for a day no clean-up of another tab removes it. */
    async hold(id) {
      const record = (await this.ask('readonly', store => store.get(id)) || {}).value;
      if (record) await this.ask('readwrite', store => store.put(Object.assign({}, record, { held: Date.now() })));
    },
    /** Hand-edited or damaged cues made safe: [[slide name, click, ms], …]. */
    cleanCues(list) {
      if (!Array.isArray(list)) return [];
      return list.filter(cue => Array.isArray(cue) && typeof cue[0] === 'string').slice(0, this.MAX_CUES).map(cue => [cue[0], Number(cue[1]) || 0, Number(cue[2]) || 0]);
    },

    /* ---- This browser's store (IndexedDB) ---- */
    /** The database: a promise of it, or of null where the browser has none. */
    open() {
      // (version 2 adds the pieces of a recording in progress)
      if (!this.dbPromise) this.dbPromise = openIdb('deck-rehearsal-audio', 2, { recordings: { keyPath: 'id' }, chunks: { keyPath: ['id', 'seq'] } }).catch(() => null);
      return this.dbPromise;
    },
    /** One request on the store, as a promise of { value } (null when it failed). */
    async ask(mode, make, storeName = 'recordings') {
      const db = await this.open();
      if (!db) return null;
      try { return { value: await idbRun(db, storeName, mode, make) }; } catch (error) { return null; }
    },
    /** True for an unfinished recording that was written to in the last 20 s: this or another window may still be making it. */
    mayGrow(record) { return !!record && !record.blob && !!record.partial && Date.now() - (Number(record.updated) || 0) < 20000; },
    /** The recordings of this browser: [{ id, at, ms, size, cues, browser: true, partial }]. One the page left unfinished is put together here once nothing has written to it for 20 s. */
    async stored() {
      const got = await this.ask('readonly', store => store.getAll());
      const list = [];
      for (const record of got && Array.isArray(got.value) ? got.value : []) {
        if (!record || typeof record.id !== 'string' || this.finishing.has(record.id) || (this.current && this.current.id === record.id)) continue;
        let whole = record;
        if (!record.blob) {
          if (!record.partial || this.mayGrow(record)) continue;
          whole = await this.recover(record);
          if (!whole) continue;
        }
        list.push({ id: whole.id, at: Number(whole.at) || 0, ms: Number(whole.ms) || 0, size: Number(whole.size) || 0, cues: this.cleanCues(whole.cues), browser: true, partial: !!whole.partial });
      }
      return list;
    },
    /** The recordings kept in the file: [{ id, asset, at, ms, size, cues, file: true }] (`inEditor`: the editor's work, else the page's file). */
    kept(inEditor) {
      const holder = inEditor && editorIsOpen() ? editor.model.getElementById('deck') : deck;
      const list = parseJsonOr(holder && holder.getAttribute('data-rehearsal-audio'), []);
      return (Array.isArray(list) ? list : []).filter(item => item && typeof item.id === 'string' && typeof item.asset === 'string')
        .map(item => ({ id: item.id, asset: item.asset, at: Number(item.at) || 0, ms: Number(item.ms) || 0, size: Number(item.size) || 0, cues: this.cleanCues(item.cues), file: true }));
    },
    /** Every recording, oldest first: this browser's and the file's (one that is in both says so). */
    async all(inEditor) {
      const byId = new Map((await this.stored()).map(item => [item.id, item]));
      this.kept(inEditor).forEach(item => { const own = byId.get(item.id); if (own) { own.file = true; own.asset = item.asset; } else byId.set(item.id, item); });
      return Array.from(byId.values()).sort((first, second) => first.at - second.at);
    },
    /** The sound of a recording's record: put together, or (a store too full for that) made of its pieces; null when there is none. */
    async soundOf(record) {
      if (!record || record.blob) return record ? record.blob : null;
      const pieces = await this.chunksOf(record.id);
      return pieces && pieces.length ? new Blob(pieces.map(piece => piece.blob), { type: record.mime || 'audio/webm' }) : null;
    },
    /** What can be played for a recording: a blob address (this browser) or the file's sound. */
    async urlOf(item, inEditor) {
      if (item.browser) {
        const got = await this.ask('readonly', store => store.get(item.id));
        const sound = await this.soundOf(got && got.value);
        if (sound) return URL.createObjectURL(sound);
      }
      if (item.file) {
        const table = inEditor && editorIsOpen() ? editor.modelAssets() : deckAssets;
        return hasOwn(table, item.asset) ? String(table[item.asset]) : /^data:/.test(item.asset) ? item.asset : '';   // (its sound itself: keepNewFilesOf)
      }
      return '';
    },

    /* ---- Where in a recording ---- */
    /** The visits to slide `name` in a recording: [{ start, end }] in milliseconds (a visit is the cues in a row that name the slide). */
    visitsOf(item, name) {
      const cues = item.cues, visits = [];
      for (let at = 0; at < cues.length; at++) {
        if (cues[at][0] !== name) continue;
        let last = at;
        while (last + 1 < cues.length && cues[last + 1][0] === name) last++;
        visits.push({ start: Number(cues[at][2]) || 0, end: last + 1 < cues.length ? Number(cues[last + 1][2]) || 0 : item.ms });
        at = last;
      }
      return visits;
    },
    /** Where the longest visit to a slide starts (ms), or -1 when the recording never was there. */
    slideStart(item, name) {
      const visits = this.visitsOf(item, name).sort((first, second) => (second.end - second.start) - (first.end - first.start));
      return visits.length ? visits[0].start : -1;
    },
    /** Where a click of a slide starts (ms): its first cue, else the slide's longest visit. */
    clickStart(item, name, click) {
      const cue = item.cues.find(entry => entry[0] === name && entry[1] === click);
      return cue ? Number(cue[2]) || 0 : this.slideStart(item, name);
    },

    /* ---- Playing ---- */
    ensurePlayer() {
      if (!this.player) {
        const player = this.player = document.createElement('audio');
        player.controls = true;
        player.preload = 'metadata';
        player.className = 'rehearsal-audio';
      }
      return this.player;
    },
    /** Plays recording `item` from `startMs`; `text` says where (shown under the player). */
    async playAt(item, startMs, text, inEditor) {
      const player = this.ensurePlayer(), token = ++this.playToken;
      this.loading = item.id;   // (round 319: a later press wins; checked after every wait)
      if (this.heard !== item.id) {
        const url = await this.urlOf(item, inEditor);
        if (token !== this.playToken) { if (/^blob:/.test(url)) URL.revokeObjectURL(url); return; }
        if (!url) { showToast(ui('rehearse.recMissing')); return; }
        if (/^blob:/.test(this.heardUrl)) URL.revokeObjectURL(this.heardUrl);
        this.heard = item.id;
        this.heardUrl = url;
        player.src = url;
      }
      if (player.readyState < 1) {   // (also a second press while the first one is still loading)
        await new Promise(resolve => {
          const done = () => { player.removeEventListener('loadedmetadata', done); player.removeEventListener('error', done); resolve(); };
          player.addEventListener('loadedmetadata', done);
          player.addEventListener('error', done);
          if (player.readyState >= 1 || player.error) done();
        });
        if (token !== this.playToken) return;
      }
      if (player.readyState >= 1 && !Number.isFinite(player.duration)) {   // (a recording made by the browser has no length written in: asking for a very late time makes it find the end)
        await new Promise(resolve => { const settled = () => { player.removeEventListener('timeupdate', settled); resolve(); }; player.addEventListener('timeupdate', settled); player.currentTime = 1e101; setTimeout(settled, 1500); });
        if (token !== this.playToken) return;
      }
      player.currentTime = Math.max(0, startMs) / 1000;
      const started = player.play();
      if (started && started.catch) started.catch(() => {});
      const status = document.querySelector('.rehearsal-player-status');
      if (status) status.textContent = text;
    },
    /** True for the recording being made or being finished now. */
    isMaking(id) { return this.finishing.has(id) || !!(this.current && this.current.id === id); },
    /** True while a recording is being made, or the run being recorded or a kept run names it. */
    isHeld(id) { return this.isMaking(id) || !!(rehearsals.run && rehearsals.run.audio === id) || rehearsals.stored().some(run => run.audio === id); },
    /** Deletes the stored pieces that belong to no recording at all (not those of a recording in progress or being finished). */
    async dropOrphanChunks() {
      const pieces = await this.ask('readonly', store => store.getAllKeys(), 'chunks');   // (the pieces first: a recording's note is written before its first piece)
      const notes = await this.ask('readonly', store => store.getAllKeys());
      if (!pieces || !notes) return;
      const known = new Set(notes.value);
      for (const id of new Set(pieces.value.map(key => key[0]))) if (!known.has(id) && !this.isMaking(id)) await this.dropChunks(id);
    },
    /** Stops what plays or still loads (Settings closes): nothing starts afterwards. */
    stopPlaying() { this.playToken++; if (this.player) this.player.pause(); },
    /** Stops the player and lets go of its recording (it was deleted). */
    release(id) {
      if (this.loading === id) this.playToken++;   // (it may still be loading)
      if (this.heard !== id || !this.player) return;
      this.player.pause();
      this.player.removeAttribute('src');
      if (/^blob:/.test(this.heardUrl)) URL.revokeObjectURL(this.heardUrl);
      this.heard = '';
      this.heardUrl = '';
    },

    /* ---- The report ---- */
    /** Part of the Rehearsals view (rehearsals.renderView): once the recordings are read, the player, the cards, bars and click times that press to hear, and the list. */
    async decorate(box, inEditor) {
      const token = ++this.token;
      await this.prune(inEditor);   // (recordings no run names are gone; a run whose recording is gone loses its id)
      const items = await this.all(inEditor);
      if (token !== this.token || !box.isConnected) return;
      this.drawRecordings(box, inEditor, items);
    },
    /** The player, the cards, bars and click times that press to hear, and the list, once the recordings are read. */
    drawRecordings(box, inEditor, items) {
      if (!items.length) return;
      const runs = rehearsals.shownRuns(), byId = new Map(items.map(item => [item.id, item]));
      const headingOf = name => { const found = box.querySelector('.rehearsal-slide[data-name="' + CSS.escape(name) + '"] .rehearsal-head span'); return found ? found.textContent : name; };
      const hear = (card, item, startMs, name) => {   // (plays from startMs and marks the card as the one heard)
        box.querySelectorAll('.is-heard').forEach(other => other.classList.remove('is-heard'));
        card.classList.add('is-heard');
        this.playAt(item, startMs, ui('rehearse.playing', { when: rehearsals.whenText(item.at), slide: headingOf(name), time: formatMinutesSeconds(startMs / 1000) }), inEditor);
      };
      this.addPlayer(box);
      box.querySelectorAll('.rehearsal-slide[data-name]').forEach(card => {
        const name = card.dataset.name;
        const voiced = runs.filter(run => run.audio && byId.has(run.audio) && hasOwn(run.slides, name) && this.slideStart(byId.get(run.audio), name) >= 0);
        if (voiced.length) this.voiceCard(card, voiced, byId, hear);
      });
      this.renderList(box, items, inEditor);
    },
    /** The player with its title and status line, under the view's note. */
    addPlayer(box) {
      const holder = document.createElement('div');
      holder.className = 'rehearsal-player';
      const heading = document.createElement('b');
      heading.textContent = ui('rehearse.playerTitle');
      const status = document.createElement('div');
      status.className = 'rehearsal-player-status';
      status.textContent = ui('rehearse.playerIdle');
      holder.append(heading, this.ensurePlayer(), status);
      const note = box.querySelector(':scope > p');
      if (note) note.after(holder); else box.prepend(holder);
    },
    /** Makes a slide card with recorded runs pressable: the card and its Hear button play the latest run, each run bar its own run, each click time that click. */
    voiceCard(card, voiced, byId, hear) {
      const name = card.dataset.name, latest = byId.get(voiced[voiced.length - 1].audio);
      const hearCard = () => hear(card, latest, this.slideStart(latest, name), name);
      card.classList.add('has-voice');
      card.title = ui('rehearse.hear');
      card.addEventListener('click', hearCard);   // (a press anywhere on the card; the Hear button is for the keyboard)
      const hearButton = document.createElement('button');
      hearButton.type = 'button';
      hearButton.className = 'rehearsal-hear';
      hearButton.textContent = ui('rehearse.hearButton');
      hearButton.title = ui('rehearse.hear');
      hearButton.addEventListener('click', event => { event.stopPropagation(); hearCard(); });
      const head = card.querySelector('.rehearsal-head');
      if (head) head.appendChild(hearButton);
      card.querySelectorAll('.rehearsal-bar[data-run]').forEach(bar => {
        const run = voiced.find(one => String(one.at) === bar.dataset.run);
        if (!run) return;
        const item = byId.get(run.audio);
        bar.classList.add('has-voice');
        this.makePressable(bar, ui('rehearse.hearRun', { when: rehearsals.whenText(run.at) }), () => hear(card, item, this.slideStart(item, name), name));
      });
      const clicks = card.querySelector('.rehearsal-clicks[data-run]');
      const clicksRun = clicks && voiced.find(one => String(one.at) === clicks.dataset.run);
      if (!clicksRun) return;
      const item = byId.get(clicksRun.audio), steps = Array.isArray(clicksRun.slides[name].steps) ? clicksRun.slides[name].steps : [];
      const parts = ui('rehearse.clicks', { times: '\u0000' }).split('\u0000');
      clicks.textContent = parts[0];
      steps.forEach((ms, click) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'rehearsal-click';
        button.title = ui('rehearse.hearClick');
        button.textContent = (click ? click + ': ' : ui('rehearse.clickStart') + ' ') + rehearsals.shortTime(Number(ms) || 0);
        button.addEventListener('click', event => { event.stopPropagation(); hear(card, item, this.clickStart(item, name, click), name); });
        clicks.appendChild(button);
      });
      if (parts[1]) clicks.appendChild(document.createTextNode(parts[1]));
    },
    /** Makes a node act as a button (a press or Enter / Space runs `action`) with a tooltip. */
    makePressable(node, title, action) {
      node.tabIndex = 0;
      node.setAttribute('role', 'button');
      node.title = title;
      node.addEventListener('click', event => { event.stopPropagation(); action(); });
      node.addEventListener('keydown', event => { if ((event.key === 'Enter' || event.key === ' ') && event.target === node) { event.preventDefault(); event.stopPropagation(); action(); } });
    },
    /** The list of recordings with their sizes: play, delete (this browser) and, in the editor, keep in the file. */
    renderList(box, items, inEditor) {
      const section = document.createElement('div');
      section.className = 'rehearsal-recordings';
      const title = document.createElement('h4');
      title.textContent = ui('rehearse.recTitle');
      const list = document.createElement('ul');
      const addButton = (parent, key, action, tooltip) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = ui(key);
        if (tooltip) button.title = ui(tooltip);
        button.addEventListener('click', action);
        parent.appendChild(button);
        return button;
      };
      const redraw = () => rehearsals.renderView(box, inEditor);
      items.slice().reverse().forEach(item => {
        const row = document.createElement('li');
        row.dataset.recording = item.id;
        const where = item.browser && item.file ? 'rehearse.recBoth' : item.file ? 'rehearse.recFile' : 'rehearse.recBrowser';
        const text = document.createElement('span');
        text.textContent = ui('rehearse.recLine', { when: rehearsals.whenText(item.at), length: formatMinutesSeconds(item.ms / 1000), size: this.sizeText(item.size) }) + ' · ' + ui(where) + (item.partial ? ' · ' + ui('rehearse.recPartial') : '');
        row.appendChild(text);
        addButton(row, 'rehearse.recPlay', () => this.playAt(item, 0, ui('rehearse.playing', { when: rehearsals.whenText(item.at), slide: ui('rehearse.recTitle'), time: '0:00' }), inEditor));
        if (item.browser) addButton(row, 'rehearse.recDelete', async () => {
          if (!askToConfirm(ui('rehearse.recConfirm'))) return;
          this.release(item.id);
          await this.forget(item.id);
          redraw();
        });
        if (inEditor && editorIsOpen()) {
          if (item.file) addButton(row, 'rehearse.recUnkeep', () => this.unkeep(item, redraw));
          else addButton(row, 'rehearse.recKeep', () => this.keep(item, redraw), 'rehearse.recKeepTooltip');
        }
        list.appendChild(row);
      });
      const stored = items.filter(item => item.browser);
      const footer = document.createElement('p');
      footer.className = 'rehearsal-voice-note';
      footer.textContent = ui(stored.length === 1 ? 'rehearse.recTotalOne' : 'rehearse.recTotal', { count: stored.length, size: this.sizeText(stored.reduce((sum, item) => sum + item.size, 0)) });
      section.append(title, list, footer);
      if (stored.length) addButton(section, 'rehearse.recDeleteAll', async () => {
        if (!askToConfirm(ui('rehearse.recConfirmAll'))) return;
        for (const item of stored) { this.release(item.id); await this.forget(item.id); }   // (round 319: never clear the whole store: a recording in progress stays)
        const left = await this.ask('readonly', store => store.getAllKeys());   // (one the page left unfinished a moment ago is not in the list yet)
        let growing = false;
        for (const id of (left && Array.isArray(left.value) ? left.value : []).filter(id => !this.isMaking(id))) {
          const record = (await this.ask('readonly', store => store.get(id)) || {}).value;
          if (this.mayGrow(record)) growing = true; else await this.forget(id);   // (another window of this talk may be recording it)
        }
        if (growing) showToast(ui('rehearse.recStillMade'));
        await this.dropOrphanChunks();
        redraw();
      });
      box.appendChild(section);
    },

    /* ---- In the file (the editor) ---- */
    /** The editor's: stores this browser's recording in the file like a narration (an asset, listed in data-rehearsal-audio on #deck): ONE undo step. */
    async keep(item, redraw) {
      if (!editorIsOpen()) return;
      const got = await this.ask('readonly', store => store.get(item.id));
      const sound = await this.soundOf(got && got.value);
      if (!sound) { showToast(ui('rehearse.recMissing')); return; }
      const dataUrl = editorNarration.normalized(await blobToDataUrl(sound));
      if (!dataUrl) { showToast(ui('rehearse.voiceNoRecorder')); return; }
      const free = await editor.whenModelFree();
      if (!free) { showToast(ui('editor.narrationBusy')); return; }
      editor.nextLabel = ui('rehearse.recHistoryKeep');
      try {
        editor.edit(() => {
          const assets = editor.modelAssets(), holder = editor.model.getElementById('deck');
          const list = this.kept(true).filter(entry => entry.id !== item.id).map(entry => ({ id: entry.id, asset: entry.asset, at: entry.at, ms: entry.ms, size: entry.size, cues: entry.cues }));
          list.push({ id: item.id, asset: addAsset(assets, dataUrl, 'rehearsal-voice'), at: item.at, ms: item.ms, size: item.size, cues: item.cues });
          writeAssetsOf(editor.model, assets);
          holder.setAttribute('data-rehearsal-audio', JSON.stringify(list));
        });
      } finally { editor.nextLabel = null; }
      showToast(ui('rehearse.recKept'));
      redraw();
    },
    /** The editor's: takes a recording out of the file again (its sound leaves the file when saved): ONE undo step. */
    async unkeep(item, redraw) {
      if (!editorIsOpen()) return;
      const free = await editor.whenModelFree();
      if (!free) { showToast(ui('editor.narrationBusy')); return; }
      editor.nextLabel = ui('rehearse.recHistoryUnkeep');
      try {
        editor.edit(() => {
          const holder = editor.model.getElementById('deck'), assets = editor.modelAssets();
          const list = this.kept(true).filter(entry => entry.id !== item.id).map(entry => ({ id: entry.id, asset: entry.asset, at: entry.at, ms: entry.ms, size: entry.size, cues: entry.cues }));
          if (list.length) holder.setAttribute('data-rehearsal-audio', JSON.stringify(list)); else holder.removeAttribute('data-rehearsal-audio');
          if (item.asset && hasOwn(assets, item.asset) && !assetRefsOf(editor.model).some(ref => ref.name === item.asset)) { delete assets[item.asset]; writeAssetsOf(editor.model, assets); }
        });
      } finally { editor.nextLabel = null; }
      showToast(ui('rehearse.recUnkept'));
      redraw();
    },
    /** Gives every recording kept in a document the file that `fileOf` returns for its name (its sound itself, when the ASSETS block cannot take it). */
    putInto(documentNode, fileOf) {
      const holder = documentNode.getElementById('deck'), list = parseJsonOr(holder.getAttribute('data-rehearsal-audio'), []);
      list.forEach(item => { if (item && typeof item.asset === 'string') item.asset = fileOf(item.asset); });
      holder.setAttribute('data-rehearsal-audio', JSON.stringify(list));
    },
    /** The file names the recordings kept in a document use (a copy that is saved keeps their sounds). */
    keptNamesOf(documentNode) {
      const holder = documentNode.getElementById ? documentNode.getElementById('deck') : documentNode.querySelector('#deck');
      const list = parseJsonOr(holder && holder.getAttribute('data-rehearsal-audio'), []);
      return (Array.isArray(list) ? list : []).map(item => item && item.asset).filter(name => typeof name === 'string');
    },
  };
  window.addEventListener('pagehide', () => { rehearsalAudio.leaving = true; try { rehearsals.onPresenterClose(); } finally { rehearsalAudio.leaving = false; } });   // (a run being recorded is kept when the page is left; its voice is what was stored so far, marked partial)

