//@ Section 16: transcriptKeeper, Keep a transcript: every line the live captions hear (shown or hidden) is kept with its time, slide, click and translations in this browser (IndexedDB), and the Transcripts window views, edits, deletes and exports it as subtitles (WebVTT, SRT, text).
//@ uses: CONFIG, DECK_ID, deck, scenes, state, sync, presenter, presenterTimer, talkEnd, currentScene, titleOf, shownTitle, fileStem, escapeHtml, ui, showToast, askToConfirm, markInterface, downloadFile, openIdb, idbRun, parseJsonOr, editorIsOpen, settingsPanel, byId, LANGUAGE_NAMES, liveCaptions, withoutFillers, captionTranslation, captionBase, subtitleCues, subtitleVtt, subtitleSrt, transcriptPlainText, transcriptLanguages, transcriptForTake, transcriptClock, mergeTranscriptLines, zipTextFiles, outputStem (from 10-rehearsal-coach, 01-config, 02-state, 03-helpers, 03c-interface, 04-texts, 04b-languages, 05-sync, 08-talk-end, 10-timer, 13-files-import, 13-settings-panel, 16-live-captions, 16-caption-translation, 16-transcript-helpers, 03d-zip, 03-helpers-data)
//@ where: shared
  /* ---- Keep a transcript (Settings › Live captions › Keep a transcript; off by default) ----
     While the live captions listen (shown on the slide or hidden: Show captions on the slide), each line heard is kept when it ends (a pause,
     a new slide, Stop): { start, end (ms from the talk's start: the presenter's clock when it runs), name, step (slide and click at its start), text,
     tr (its translation into each language the captions translate to, made again from the whole final line) }. Each line is written to this
     browser's IndexedDB at once (`<deck id>-deck-transcripts`: store `sessions` holds a note of each transcript with the slide marks, `lines`
     its lines), so a reload loses nothing; a transcript is partial until the listening stops, and listening again within 30 minutes goes on
     with it. Nothing is saved in the file unless the editor's Keep in the file puts it in `data-transcripts` on #deck (copies for the audience
     drop it: COPY_POLICY). The presenter view shows a row with a microphone mark while listening, also when the captions are hidden. */
  const transcriptKeeper = {
    RESUME_MS: 30 * 60000,
    MAX_MARKS: 4000,
    session: null,        // the transcript being kept: { id, at (clock time of the talk's start), lang, title, seq, ms, marks: [[ms, name, step]], writes, untranslated (a resumed line still to translate), ended (the closing grid opened) }
    line: null,           // the line being heard: { text (final words), interim, start, end, name, step }
    timer: 0,
    dbPromise: null,
    dialog: null,
    view: { id: '', code: '', query: '', format: 'vtt' },
    editorHooks: null,    // set by the editor (20e-editor-transcript): { holder() (the editor's #deck), stem() (exportStem), tools(box, item, lines, redraw) (Keep in the file, Captions for the narration) }
    rendered: '',
    amending: Promise.resolve(),   // the changes to stored lines (an edit, a late translation, Delete), one after the other
    filling: 0,                    // counts fill(): only the newest one draws

    /** True when the transcript is wanted (Settings). */
    wanted() { return !!liveCaptions.saved().keepTranscript; },
    /** True when the captions show on the slide (Settings: Show captions on the slide; on by default). */
    shown() { return !liveCaptions.saved().hidden; },
    /** Turns keeping the transcript on or off (it starts or ends at once when the captions listen). */
    setWanted(on) {
      liveCaptions.save({ keepTranscript: !!on });
      if (on && liveCaptions.on) this.begin(); else if (!on) this.end();
      this.render();
    },
    /** Shows or hides the captions on the slide (the listening, the translations and the transcript go on). */
    setShown(on) {
      liveCaptions.save({ hidden: !on });
      if (on) liveCaptions.resend(); else liveCaptions.clear();
      this.render();
    },
    /** The deck id the transcripts are kept under: a Record a take tab keeps them under the deck it came from (`deck=` of its address). */
    owner() {
      const hash = String(location.hash || ''), match = /[?&]take=/.test(hash) && /[?&]deck=([\w-]+)/.exec(hash);
      return match ? match[1] : DECK_ID;
    },
    /** The clock time of the talk's start: now less the presenter's clock when it runs. */
    talkStart() { return Date.now() - (presenterTimer.initialized ? presenterTimer.elapsedMs() : 0); },

    /* ---- Keeping ---- */
    /** The captions started (true) or stopped listening: the transcript starts or ends with them. */
    listening(on) {
      if (on) this.begin(); else this.end();
      this.render();
    },
    /** The talk started (the presenter's clock, a rehearsal, a take): with Keep a transcript on, the captions start listening (hidden or shown, as chosen). */
    talkStarted() {
      if (this.wanted() && !liveCaptions.on && !sync.isAudience && liveCaptions.isSupported()) liveCaptions.start();
    },
    /** Starts a transcript (or goes on with the unfinished one of the last 30 minutes in the same language). */
    async begin() {
      if (!this.wanted() || sync.isAudience || this.session) return;
      const lang = captionBase(liveCaptions.language());
      const session = this.session = { id: 'tx-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: this.talkStart(), lang, title: shownTitle(), seq: 0, ms: 0, marks: [], writes: Promise.resolve(), ready: false };
      this.line = null;
      const last = (await this.stored()).filter(note => note.partial && note.lang === lang && Date.now() - note.updated < this.RESUME_MS).pop();
      if (this.session !== session) return;
      const kept = last && !session.seq ? await this.linesOf(last) : null;
      if (this.session !== session) return;   // (the captions stopped meanwhile)
      if (kept && !session.seq) {   // (a line kept meanwhile is under the new id: then the new transcript goes on)
        const seq = kept.length ? kept[kept.length - 1].seq + 1 : 0;   // (a line still being heard when the page was left counts too)
        Object.assign(session, { id: last.id, at: last.at, seq, ms: Math.max(last.ms, ...kept.map(line => line.end)), marks: last.marks.slice(), title: last.title || session.title });
        const unfinished = kept[kept.length - 1];
        if (unfinished && !Object.keys(unfinished.tr || {}).length) session.untranslated = Object.assign({}, unfinished, { tr: {} });   // (the line cut off by a reload was kept without its translations)
        this.translate(session, session.untranslated);
        showToast(ui('subs.resumed'));
      }
      session.ready = true;   // (marks and notes are written from here, under the id it keeps)
      clearInterval(this.timer);
      this.timer = setInterval(() => this.tick(), 400);
      this.tick();
      this.journal(session);
      this.render();
    },
    /** Ends the transcript being kept (the line being heard is kept first): it is no longer partial. */
    end() {
      const session = this.session;
      if (!session) return;
      this.cut();
      clearInterval(this.timer);
      this.timer = 0;
      this.session = null;
      if (session.seq) this.journal(session, true);   // (also when stopped before the start was done: its lines are a finished transcript)
      else if (session.ready) session.writes.then(() => this.forget(session));   // (nothing was said: no empty transcript is kept)
      this.render();
    },
    /** The slide and click on show now. */
    place() { const scene = currentScene(); return { name: scene ? scene.dataset.name : '', step: state.step || 0 }; },
    /** A few times a second: a mark when the slide or click changed (a new slide also ends the line being heard). */
    tick() {
      const session = this.session;
      if (!session || !session.ready) return;
      const place = this.place(), marks = session.marks, last = marks[marks.length - 1];
      if (last && last[1] === place.name && last[2] === place.step) return;
      if (last && last[1] !== place.name && this.line && this.line.text) this.cut();
      if (marks.length < this.MAX_MARKS) marks.push([Math.max(0, Date.now() - session.at), place.name, place.step]);
      this.journal(session);
    },
    /** Words heard (from liveCaptions: `added` final, `interim` still being said): the line being heard grows. */
    heard(added, interim) {
      const session = this.session;
      if (!session) return;
      const now = Math.max(0, Date.now() - session.at);
      session.ended = false;
      const fresh = !this.line;
      if (fresh) { this.tick(); this.line = Object.assign({ text: '', interim: '', start: now, end: now }, this.place()); }
      this.line.interim = String(interim || '').trim();
      this.line.end = now;
      if (fresh) this.render();   // (the row counts the line being heard too)
      if (!String(added || '').trim()) return;
      this.line.text = (this.line.text + ' ' + added).replace(/\s+/g, ' ').trim();
      const record = this.record(session, this.line, this.line.text);
      if (session.ready && record.text) this.write(session, record);   // (the final words so far, at once: a reload keeps them)
    },
    /** The line being heard ends (a pause, a new slide, Stop): it is written to the store at once, then again with its translations (the promise: when they are). */
    cut() {
      const line = this.line, session = this.session;
      this.line = null;
      if (!line || !session) return Promise.resolve();
      const record = this.record(session, line, (line.text + ' ' + line.interim).replace(/\s+/g, ' ').trim());
      if (!record.text) { this.render(); return Promise.resolve(); }   // (nothing but um and euh)
      session.seq++;
      session.ms = Math.max(session.ms, record.end);
      this.write(session, record);
      this.journal(session);
      this.render();
      this.translate(session, session.untranslated);
      return this.translate(session, record);
    },
    /** Translates a kept line into each language the captions translate to and writes it again (the promise: when done); a resumed line left untranslated waits until a translator is ready. */
    translate(session, record) {
      const codes = captionTranslation.ready();
      if (!record || !codes.length) return Promise.resolve();
      if (session.untranslated === record) session.untranslated = null;
      const written = session.writes;
      return Promise.all(codes.map(code => captionTranslation.item(code).translator.translate(record.text).then(words => [code, String(words || '').trim()], () => null))).then(results => {
        results.forEach(result => { if (result && result[1]) record.tr[result[0]] = result[1]; });
        if (!Object.keys(record.tr).length) return;
        return this.amend(async () => {   // (onto the line as it is now: words edited meanwhile stay, a deleted line stays deleted)
          await written;
          await this.rewrite(record.id, record.seq, line => { line.tr = Object.assign({}, record.tr, line.tr); (line.cleared || []).forEach(code => delete line.tr[code]); });   // (a translation the person emptied stays empty)
        });
      });
    },
    /** Runs `work` after the changes to stored lines asked before it. */
    amend(work) {
      const done = this.amending.then(work);
      this.amending = done.catch(() => {});
      return done;
    },
    /** Reads a stored line, lets `change` alter it and writes it back; a line that is not there is written from `missing` (never into a deleted transcript), else left out. */
    async rewrite(id, seq, change, missing) {
      const got = await this.ask('readonly', store => store.get([id, seq]), 'lines');
      let line = got && got.value;
      if (!line && missing) { const note = await this.ask('readonly', store => store.get(id)); if (!note || note.value) line = missing; }
      if (!line) return;
      change(line);
      await this.ask('readwrite', store => store.put(Object.assign({}, line, { id })), 'lines');
    },
    /** The record of a line under the next number (its end at least as long as its words take to say); without um and euh when the captions leave them out (Settings). */
    record(session, line, said) {
      const text = liveCaptions.hidesFillers() ? withoutFillers(said, liveCaptions.language()) : said;
      return { id: session.id, seq: session.seq, start: line.start, end: Math.max(line.end, line.start + text.length * 60), name: line.name, step: line.step, text, tr: {} };
    },
    /** A transcript's entry in the Transcripts list: its date, length and number of lines. */
    sessionText(entry) {
      const count = entry.count || (entry.lines || []).length;
      return ui(count === 1 ? 'subs.sessionItemOne' : 'subs.sessionItem', { date: new Date(entry.at).toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' }), length: transcriptClock(entry.ms), count });
    },
    /** Writes a line (in order with the other writes of its transcript). */
    write(session, record) {
      const copy = Object.assign({}, record, { tr: Object.assign({}, record.tr) });
      session.writes = session.writes.then(() => this.ask('readwrite', store => store.put(copy), 'lines'));
    },
    /** Writes the note of a transcript: its start, language, length, number of lines and slide marks; partial until it ends (or the talk ended). */
    journal(session, finished) {
      const note = { id: session.id, at: session.at, lang: session.lang, title: session.title, count: session.seq, ms: session.ms, marks: session.marks.slice(), partial: !(finished || session.ended), updated: Date.now() };
      session.writes = session.writes.then(() => this.ask('readwrite', store => store.put(note)));
    },

    /* ---- This browser's store ---- */
    /** The database: a promise of it, or of null where the browser has none. */
    open() {
      if (!this.dbPromise) this.dbPromise = openIdb('deck-transcripts', 1, { sessions: { keyPath: 'id' }, lines: { keyPath: ['id', 'seq'] } }, this.owner()).catch(() => null);
      return this.dbPromise;
    },
    /** One request on a store, as a promise of { value } (null when it failed). */
    async ask(mode, make, storeName = 'sessions') {
      const db = await this.open();
      if (!db) return null;
      try { return { value: await idbRun(db, storeName, mode, make) }; } catch (error) { return null; }
    },
    /** A note made safe: { id, at, lang, title, count, ms, marks, partial, updated }. */
    cleanNote(note) {
      return { id: String(note.id), at: Number(note.at) || 0, lang: String(note.lang || 'en'), title: String(note.title || ''), count: Number(note.count) || 0, ms: Number(note.ms) || 0,
        marks: Array.isArray(note.marks) ? note.marks.filter(mark => Array.isArray(mark) && typeof mark[1] === 'string').map(mark => [Number(mark[0]) || 0, mark[1], Number(mark[2]) || 0]) : [], partial: !!note.partial, updated: Number(note.updated) || 0 };
    },
    /** The transcripts of this browser, oldest first. */
    async stored() {
      const got = await this.ask('readonly', store => store.getAll());
      return (got && Array.isArray(got.value) ? got.value : []).filter(note => note && typeof note.id === 'string').map(note => Object.assign(this.cleanNote(note), { browser: true })).sort((first, second) => first.at - second.at);
    },
    /** The transcripts kept in the file (data-transcripts on #deck; the editor's work while it is open): [{ …note, lines, file: true }]. */
    kept() {
      const holder = this.editorHooks && editorIsOpen() ? this.editorHooks.holder() : deck;
      const list = parseJsonOr(holder && holder.getAttribute('data-transcripts'), []);
      return (Array.isArray(list) ? list : []).filter(item => item && typeof item.id === 'string').map(item => Object.assign(this.cleanNote(item), { lines: Array.isArray(item.lines) ? item.lines : [], file: true }));
    },
    /** Every transcript, oldest first: this browser's and the file's (one in both says so). */
    async all() {
      const byId = new Map((await this.stored()).map(item => [item.id, item]));
      this.kept().forEach(item => { const own = byId.get(item.id); if (own) own.file = true; else byId.set(item.id, item); });
      return Array.from(byId.values()).sort((first, second) => first.at - second.at);
    },
    /** The lines of a transcript, by start: this browser's (with the line being heard when it is the one being kept), else the file's. */
    async linesOf(item) {
      await this.amending;   // (an edit just typed is in the export)
      if (item.browser) {
        if (this.session && this.session.id === item.id) await this.session.writes;
        const got = await this.ask('readonly', store => store.getAll(IDBKeyRange.bound([item.id, 0], [item.id, Number.MAX_SAFE_INTEGER])), 'lines');
        return (got && Array.isArray(got.value) ? got.value : []).sort((first, second) => first.seq - second.seq);
      }
      return (item.lines || []).map((line, seq) => Object.assign({ seq, tr: {} }, line));
    },
    /** Copies a transcript of the file into this browser (to edit it here). */
    async adopt(item, lines) {
      const note = { id: item.id, at: item.at, lang: item.lang, title: item.title, count: lines.length, ms: item.ms, marks: item.marks, partial: false, updated: Date.now() };
      await this.ask('readwrite', store => store.put(note));
      for (const line of lines) await this.ask('readwrite', store => store.put(Object.assign({}, line, { id: item.id })), 'lines');
      item.browser = true;
    },
    /** Changes the words of one line in a language (`code`, '' the spoken one); kept at once. */
    editLine(item, lines, seq, code, text) {
      const line = lines.find(entry => entry.seq === seq);
      if (!line) return Promise.resolve();
      const session = this.session, original = !code || code === item.lang, shown = this.closeCorrected(item, line), end = line.end;
      const change = target => {
        if (shown !== null) { target.text = shown; target.end = end; }   // (the words heard since have their own line and time)
        if (original) { target.text = text; return; }
        target.tr = Object.assign({}, target.tr);
        if (text) target.tr[code] = text; else delete target.tr[code];
        const cleared = (target.cleared || []).filter(other => other !== code).concat(text ? [] : [code]);   // (kept with the line: a late translation leaves it empty)
        if (cleared.length) target.cleared = cleared; else delete target.cleared;
      };
      change(line);
      const written = this.session && this.session.id === item.id ? this.session.writes : null;
      const done = this.amend(async () => {
        if (!item.browser) await this.adopt(item, lines);
        await written;
        await this.rewrite(item.id, seq, change, line);   // (only the words changed: translations made since the window opened stay)
      });
      if (shown !== null) this.translate(session, { id: item.id, seq, text: line.text, tr: {} });   // (the other languages of the ended line)
      return done;
    },
    /** A correction of the line still being heard ends that line as the person saw it (its words, else null); words heard since go on in a new one. */
    closeCorrected(item, line) {
      const session = this.session, open = this.line;
      if (!open || !session || session.id !== item.id || line.seq !== session.seq) return null;
      const rest = this.record(session, open, open.text).text.split(' ').slice(line.text.split(' ').filter(Boolean).length).join(' ');
      session.seq++;
      session.ms = Math.max(session.ms, line.end);
      this.line = rest || open.interim ? Object.assign({}, open, { text: rest, start: Math.min(open.end, line.end) }) : null;
      if (rest && session.ready) this.write(session, this.record(session, this.line, rest));
      this.journal(session);
      this.render();
      return line.text;
    },
    /** Deletes a transcript from this browser (a copy kept in the file stays there). */
    async forget(item) {
      const session = this.session && this.session.id === item.id ? this.session : null;
      if (session) this.end();
      const written = session ? session.writes : null;
      await this.amend(async () => {
        await written;
        await this.ask('readwrite', store => store.delete(item.id));
        await this.ask('readwrite', store => store.delete(IDBKeyRange.bound([item.id, 0], [item.id, Number.MAX_SAFE_INTEGER])), 'lines');
      });
    },

    /* ---- Export ---- */
    /** The start of the files' names: the file's name, as every export of the editor starts (exportStem), else the file's own name, else the talk's title, made safe (fileStem). */
    stem(item) {
      if (this.editorHooks && editorIsOpen()) return outputStem(this.editorHooks.stem(), 'subtitles');
      const own = addressFileName().replace(/\.html?$/i, '');
      return outputStem(fileStem(own, 60) || fileStem(item && item.title ? item.title : shownTitle()), 'subtitles');
    },
    /** The name of a language. */
    nameOf(code) { return LANGUAGE_NAMES[code] || code; },
    /** The text of one file of a transcript: `format` vtt, srt or txt, in language `code`. */
    fileText(item, lines, code, format) {
      if (format === 'txt') return transcriptPlainText(lines, code, item.lang, name => { const scene = scenes.find(entry => entry.dataset.name === name); return scene ? titleOf(scene) : name; });
      const cues = subtitleCues(lines, code, item.lang);
      return format === 'srt' ? subtitleSrt(cues) : subtitleVtt(cues, code);
    },
    /** Saves every language of a transcript as .vtt and .srt (`formats`) in one zip file (one step). */
    async exportAll(item, formats = ['vtt', 'srt']) {
      const lines = await this.linesOf(item);
      if (!lines.length) { showToast(ui('subs.nothing')); return; }
      const stem = this.stem(item), files = [];
      transcriptLanguages(lines, item.lang).forEach(code => formats.forEach(format => files.push({ name: stem + '-' + code + '.' + format, text: this.fileText(item, lines, code, format) })));
      const name = stem + '.zip';
      downloadFile(name, zipTextFiles(files), 'application/zip');
      showToast(ui('subs.saved', { name }));
    },
    /** Saves one language of a transcript in one format. */
    async exportOne(item, code, format) {
      const lines = await this.linesOf(item);
      if (!lines.length) { showToast(ui('subs.nothing')); return; }
      const name = this.stem(item) + '-' + code + '.' + format;
      downloadFile(name, this.fileText(item, lines, code, format), format === 'vtt' ? 'text/vtt' : 'text/plain');
      showToast(ui('subs.saved', { name }));
    },
    /** The transcript to export now: the one being kept, else the latest. */
    async latest() {
      const list = await this.all(), id = this.session ? this.session.id : '';
      return list.find(item => item.id === id) || list[list.length - 1] || null;
    },
    /** Export subtitles… at the talk's end and the editor's command: every language of the latest transcript in one zip. */
    async exportLatest() {
      const item = await this.latest();
      if (item) this.exportAll(item); else showToast(ui('subs.empty'));
    },

    /* ---- Re-use: a take's subtitles ---- */
    /** After Record a take saved its video (`stem`: the video's file name without extension): when transcripts were kept while it recorded, a message offers their subtitles timed to the video. */
    async offerForTake(segments, stem) {
      await this.cut();   // (the words said last are in it too, translated)
      const start = Math.min(...segments.map(segment => Number(segment.at) || 0)), stop = Math.max(...segments.map(segment => (Number(segment.at) || 0) + (Number(segment.ms) || 0)));
      const lines = [];
      let lang = '';
      for (const item of await this.stored()) {
        if (item.at > stop || item.at + item.ms < start) continue;
        lang = lang || item.lang;
        if (item.lang === lang) lines.push(...transcriptForTake(await this.linesOf(item), item.at, segments));
      }
      if (!lines.length) return;
      const codes = transcriptLanguages(lines, lang), files = codes.map(code => ({ name: stem + '.' + code + '.vtt', text: subtitleVtt(subtitleCues(lines, code, lang), code) }));
      showToast(ui('subs.takeFound', { languages: codes.map(code => code.toUpperCase()).join(', ') }), null, { label: ui('subs.takeSave'), run: () => {
        if (files.length === 1) downloadFile(files[0].name, files[0].text, 'text/vtt');
        else downloadFile(outputStem(stem, 'subtitles') + '.zip', zipTextFiles(files), 'application/zip');
      } });
    },

    /* ---- The talk's end and the presenter view ---- */
    /** The closing grid opened: with a transcript kept, a message offers Export subtitles… (in the presenting window, never the audience's). */
    talkEnded() {
      const session = this.session;
      if (sync.isAudience || !session) return;
      this.tick();
      this.cut();
      if (!session.seq) return;
      const count = session.seq;
      session.ended = true;   // (the talk is over: the transcript is no longer unfinished, until new words are heard)
      if (session.ready) this.journal(session);
      this.render();
      showToast(ui(count === 1 ? 'subs.endedOne' : 'subs.ended', { count }), null, { label: ui('subs.export'), run: () => this.exportLatest() });
    },
    /** The presenter view's transcript row (after the captions row): the microphone mark, the lines kept, Transcripts… and Export subtitles…. */
    setUpPanel(panel) {
      const captions = panel.querySelector('.presenter-captions-row');
      if (!captions || panel.querySelector('.presenter-transcript-row')) return;
      const row = document.createElement('div');
      row.className = 'presenter-stage-row presenter-transcript-row';
      row.hidden = true;
      row.innerHTML = '<span class="presenter-prompter-label"></span><span class="transcript-mic" role="status"><i aria-hidden="true"></i><span></span></span><button type="button" class="transcript-open"></button><button type="button" class="transcript-export"></button>';
      row.querySelector('.presenter-prompter-label').textContent = ui('subs.rowLabel');
      row.querySelector('.transcript-open').textContent = ui('subs.open');
      row.querySelector('.transcript-export').textContent = ui('subs.export');
      row.querySelector('.transcript-open').addEventListener('click', event => { event.currentTarget.blur(); this.openList(); });
      row.querySelector('.transcript-export').addEventListener('click', event => { event.currentTarget.blur(); this.exportLatest(); });
      captions.after(row);
      this.rendered = '';
      this.render();
    },
    /** Draws the presenter view's row and the Settings switches in their state. */
    render() {
      if (settingsPanel.isOpen()) this.renderSettings();
      const row = presenter.panel && presenter.panel.querySelector('.presenter-transcript-row');
      if (!row) return;
      const count = this.session ? this.session.seq + (this.line ? 1 : 0) : 0, listening = liveCaptions.on && (!!this.session || !this.shown());
      const key = [listening, this.shown(), count, !!talkEnd.element].join('|');
      if (key === this.rendered) return;
      this.rendered = key;
      row.hidden = !listening && !(talkEnd.element && count);
      const mic = row.querySelector('.transcript-mic');
      mic.classList.toggle('is-on', liveCaptions.on);
      mic.lastChild.textContent = [liveCaptions.on ? ui(this.shown() ? 'subs.listeningShown' : 'subs.listening') : '', this.session ? ui(count === 1 ? 'subs.linesOne' : 'subs.lines', { count }) : ''].filter(Boolean).join(' · ');
      row.querySelector('.transcript-export').hidden = !count;
    },

    /* ---- Settings › Live captions ---- */
    /** Wires the two switches and Transcripts… (once). */
    wireSettings() {
      byId('captionsShow').addEventListener('change', event => this.setShown(event.target.checked));
      byId('transcriptKeep').addEventListener('change', event => this.setWanted(event.target.checked));
      byId('btnTranscripts').addEventListener('click', () => this.openList());
    },
    /** Shows the switches as chosen. */
    renderSettings() {
      const show = byId('captionsShow'), keep = byId('transcriptKeep');
      if (!show || !keep) return;
      show.checked = this.shown();
      keep.checked = this.wanted();
      show.disabled = keep.disabled = !liveCaptions.isSupported();
    },

    /* ---- The Transcripts window ---- */
    /** Opens the Transcripts window (the one being kept, else the latest, chosen). */
    async openList() {
      if (!this.dialog) this.makeDialog();
      const dialog = this.dialog;
      if (!dialog.open) dialog.showModal();
      await this.fill();
      dialog.querySelector(this.item ? '.tx-export' : dialog.querySelector('.tx-setting').hidden ? '.tx-close' : '.tx-setting').focus();
    },
    /** Makes the window (once). */
    makeDialog() {
      const dialog = this.dialog = document.createElement('dialog');
      dialog.className = 'transcripts-dialog';
      markInterface(dialog);
      dialog.setAttribute('aria-labelledby', 'transcriptsTitle');
      dialog.innerHTML = '<header><h2 id="transcriptsTitle"></h2><button type="button" class="tx-close"></button></header><p class="tx-privacy"></p>' +
        '<div class="tx-bar"><label><span class="tx-session-label"></span> <select class="tx-session"></select></label><label><span class="tx-lang-label"></span> <select class="tx-lang"></select></label><input type="search" class="tx-search" autocomplete="off"></div>' +
        '<div class="tx-actions"><button type="button" class="is-primary tx-export"></button><label><span class="tx-format-label"></span> <select class="tx-format"><option value="vtt">WebVTT (.vtt)</option><option value="srt">SubRip (.srt)</option><option value="txt"></option></select></label>' +
        '<button type="button" class="tx-save-one"></button><span class="tx-editor"></span><button type="button" class="tx-delete"></button></div><p class="tx-status" role="status"></p><button type="button" class="is-primary tx-setting" hidden></button><ol class="tx-lines"></ol>';
      const text = (selector, key) => { dialog.querySelector(selector).textContent = ui(key); };
      [['h2', 'subs.title'], ['.tx-privacy', 'subs.privacy'], ['.tx-session-label', 'subs.session'], ['.tx-lang-label', 'subs.language'], ['.tx-export', 'subs.export'], ['.tx-format-label', 'subs.format'],
        ['option[value="txt"]', 'subs.formatText'], ['.tx-save-one', 'subs.saveOne'], ['.tx-delete', 'subs.delete'], ['.tx-setting', 'subs.openSetting']].forEach(([selector, key]) => text(selector, key));
      this.wireDialog(dialog);
      document.body.appendChild(dialog);
    },
    /** Connects the window's buttons, fields and lines to what they do. */
    wireDialog(dialog) {
      const close = dialog.querySelector('.tx-close');
      close.textContent = '×';
      close.setAttribute('aria-label', ui('subs.close'));
      close.title = ui('subs.close');
      close.addEventListener('click', () => dialog.close());
      dialog.querySelector('.tx-export').title = ui('subs.exportHint');
      const search = dialog.querySelector('.tx-search');
      search.placeholder = ui('subs.search');
      search.setAttribute('aria-label', ui('subs.search'));
      search.addEventListener('input', () => { this.view.query = search.value.trim(); this.drawLines(); });
      dialog.querySelector('.tx-session').addEventListener('change', event => { this.view.id = event.target.value; this.view.code = ''; this.item = null; this.fill(); });   // (no item until its lines are here: Delete and the exports never take the one shown before)
      dialog.querySelector('.tx-lang').addEventListener('change', event => { this.view.code = event.target.value; this.drawLines(); });
      dialog.querySelector('.tx-format').addEventListener('change', event => { this.view.format = event.target.value; });
      dialog.querySelector('.tx-setting').addEventListener('click', () => { dialog.close(); settingsPanel.openAt('transcriptKeep'); });
      dialog.querySelector('.tx-export').addEventListener('click', () => { if (this.item) this.exportAll(this.item); });
      dialog.querySelector('.tx-save-one').addEventListener('click', () => { if (this.item) this.exportOne(this.item, this.view.code || this.item.lang, this.view.format); });
      dialog.querySelector('.tx-delete').addEventListener('click', async () => {
        if (!this.item || !askToConfirm(ui('subs.confirmDelete'))) return;
        await this.forget(this.item);
        this.view.id = '';
        this.fill();
      });
      dialog.querySelector('.tx-lines').addEventListener('change', event => {
        const field = event.target.closest('textarea[data-seq]');
        if (field && this.item) this.editLine(this.item, this.lines, Number(field.dataset.seq), this.view.code || this.item.lang, field.value.replace(/\s+/g, ' ').trim());
      });
      dialog.addEventListener('keydown', event => event.stopPropagation());   // (keys typed here never move the slides)
    },
    /** Fills the window: the transcripts to choose from, the languages and the lines of the chosen one. */
    async fill() {
      const turn = ++this.filling;
      const dialog = this.dialog, list = await this.all();
      if (turn !== this.filling) return;
      if (!list.some(item => item.id === this.view.id)) this.view.id = this.session && list.some(item => item.id === this.session.id) ? this.session.id : (list[list.length - 1] || {}).id || '';
      const item = list.find(entry => entry.id === this.view.id) || null;
      const sessions = dialog.querySelector('.tx-session');
      sessions.innerHTML = list.slice().reverse().map(entry => '<option value="' + escapeHtml(entry.id) + '">' + escapeHtml(this.sessionText(entry) +
        (entry.partial ? ' · ' + ui('subs.unfinished') : '') + (entry.file ? ' · ' + ui('subs.inFile') : '')) + '</option>').join('');
      sessions.value = this.view.id;
      const lines = item ? await this.linesOf(item) : [];
      if (turn !== this.filling) return;   // (another transcript was chosen meanwhile)
      this.item = item;
      this.lines = lines;
      const codes = item ? transcriptLanguages(this.lines, item.lang) : [], langs = dialog.querySelector('.tx-lang');
      langs.innerHTML = codes.map((code, at) => '<option value="' + escapeHtml(code) + '">' + escapeHtml(at ? this.nameOf(code) : ui('subs.original', { language: this.nameOf(code) })) + '</option>').join('');
      if (!codes.includes(this.view.code)) this.view.code = codes[0] || '';
      langs.value = this.view.code;
      dialog.querySelector('.tx-format').value = this.view.format;
      ['.tx-session', '.tx-lang', '.tx-search', '.tx-export', '.tx-save-one', '.tx-format', '.tx-delete'].forEach(selector => { dialog.querySelector(selector).disabled = !item; });
      dialog.classList.toggle('is-empty', !item);   // (nothing kept yet: only the line that says how to get one)
      dialog.querySelector('.tx-setting').hidden = !!item || this.wanted() || !liveCaptions.isSupported();   // (straight to the switch the line names)
      const tools = dialog.querySelector('.tx-editor');
      tools.replaceChildren();
      if (item && this.editorHooks && editorIsOpen()) this.editorHooks.tools(tools, item, this.lines, () => this.fill());
      this.drawLines();
    },
    /** Draws the lines of the chosen transcript in the chosen language, filtered by the search. */
    drawLines() {
      const dialog = this.dialog, item = this.item, box = dialog.querySelector('.tx-lines'), status = dialog.querySelector('.tx-status');
      if (!item) { box.replaceChildren(); status.textContent = ui(!liveCaptions.isSupported() ? 'subs.emptyNoSpeech' : this.wanted() ? 'subs.emptyOn' : 'subs.empty'); return; }
      const code = this.view.code || item.lang, query = this.view.query.toLowerCase();
      const shown = this.lines.filter(line => !query || [line.text].concat(Object.values(line.tr || {})).join(' ').toLowerCase().includes(query));
      let slide = null;
      box.innerHTML = shown.map(line => {
        const scene = scenes.find(entry => entry.dataset.name === line.name), head = line.name !== slide ? '<li class="tx-slide">' + escapeHtml(scene ? titleOf(scene) : line.name) + '</li>' : '';
        slide = line.name;
        const words = !code || code === item.lang ? line.text : (line.tr || {})[code] || '', time = transcriptClock(line.start);
        return head + '<li class="tx-line"><span class="tx-time">' + time + '</span><textarea rows="2" data-seq="' + line.seq + '" aria-label="' + escapeHtml(ui('subs.lineLabel', { time })) + '"' + (code !== item.lang ? ' lang="' + escapeHtml(code) + '"' : '') + '>' + escapeHtml(words) + '</textarea></li>';
      }).join('');
      status.textContent = this.lines.length ? ui(this.lines.length === 1 ? 'subs.statusOne' : 'subs.status', { shown: shown.length, count: this.lines.length }) : ui('subs.nothing');
    },
  };
