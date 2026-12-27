//@ Section 17: modelDownload, "Download a model" in the On-device AI window (round 251): the runtime pack made in the page from @wllama/wllama 4.0.0 on jsDelivr (checked by SHA-256) and a .gguf from Hugging Face in chunks kept in IndexedDB (Stop, Resume after a reload), then kept as a picked file.
//@ uses: localAI, onDeviceAI, aiLocalSize, fetchOnline, isOffline, internetBadge, openIdb, idbRun, blobToDataUrl, ui, escapeHtml, runSafely (from 17-editor-ai-local, 17-editor-ai, 03c-interface, 03-helpers-data, 03-helpers, 04-texts)
//@ where: editor-only
  /* ---- Download a model (round 251) ----
     The one internet exception of the local model, opt-in: nothing is asked of the internet before a press on Download or Resume, and every request goes
     through fetchOnline (no cookies, no referrer; no time limit for the big file). The runtime pack is what tools/build_ai_runtime.mjs makes, made here
     from the two files of the npm package (pinned version, SHA-256 checked): the glue with its worker made classic, the wasm as base64. The model comes
     in HTTP ranges; each chunk is kept in IndexedDB (database deck-local-ai-download) as it arrives, so Stop and a reload lose at most one chunk. When
     every byte is there the chunks are joined into one File and kept by localAI.choose, exactly like a picked file, and the chunks go. */
  const AI_DL = {
    database: 'local-ai-download',   // deck-local-ai-download: store chunks (key "<model id> <index>", a Blob each) and jobs (key the model id: { etag, size })
    chunk: 16 * 1024 * 1024,         // bytes kept in one chunk (Stop or a reload loses at most this much)
    drawMs: 250,                     // the progress is drawn at most this often
    runtime: { name: 'local-ai-runtime.js', parts: [
      { url: 'https://cdn.jsdelivr.net/npm/@wllama/wllama@4.0.0/esm/index.js', size: 196172, sha256: '062c3fbaa266dea3ee991c699c176c21cf22e7199b0cac6481182b8708fc703b' },
      { url: 'https://cdn.jsdelivr.net/npm/@wllama/wllama@4.0.0/esm/wasm/wllama.wasm', size: 10838652, sha256: 'b012436a101ede8c877f2d26644c3181429d4fb8da4fd90c356110d86bfd74a6' },
    ] },
    models: [   // (each repository pinned to a commit: the file can never change under a download; the size is checked too, and round 252: the ETag of the CDN's answer (*.cdn.hf.co, the file's Xet hash))
      { id: 'granite', name: 'Granite 4.0 1b Q4_K_M', file: 'granite-4.0-1b-Q4_K_M.gguf', size: 1023645440, strength: 'ai.dlGraniteStrength', etag: 'b2f736998ee5f69adb8a77155f4732e2fd87bdc3f8b341db6ba0a0d76d489f69',
        url: 'https://huggingface.co/ibm-granite/granite-4.0-1b-GGUF/resolve/638f3dd95f5183fadecdc7b57064b5f7eb6f8b87/granite-4.0-1b-Q4_K_M.gguf' },
      { id: 'gemma', name: 'Gemma 4 E2B-it Q4_0', file: 'gemma-4-E2B-it-Q4_0.gguf', size: 2841481184, strength: 'ai.dlGemmaStrength', etag: '424921f1fc149888b7a368d73e95af5fea8c94c0e7d065711965e5fd50ac40ce',
        url: 'https://huggingface.co/ggml-org/gemma-4-E2B-it-GGUF/resolve/2a8538c2e2d4687953a86c422c7c623cfd022880/gemma-4-E2B-it-Q4_0.gguf' },
    ],
  };

  /** The model of the list with id `id`, or null. */
  function aiDlModel(id, models) { return (models || AI_DL.models).find(model => model.id === id) || null; }
  /** The IndexedDB key of chunk `index` of model `id` (the index padded, so the keys sort in order). */
  function aiDlKey(id, index) { return id + ' ' + String(index).padStart(6, '0'); }
  /** What is kept of model `id` from `entries` ([key, bytes] in key order): { done: bytes from the start without a gap, next: the next chunk's index }. */
  function aiDlKept(entries, id) {
    let done = 0, next = 0;
    for (const [key, bytes] of entries || []) {
      if (key !== aiDlKey(id, next)) break;   // (a gap or another model: what follows cannot be used)
      done += bytes; next++;
    }
    return { done, next };
  }
  /** An ETag without its weak mark and quotes ('W/"abc"' is 'abc'). */
  function aiDlEtag(etag) { return String(etag || '').trim().replace(/^W\//i, '').replace(/^"|"$/g, ''); }
  /** What an answer to a range request means: 'ok' (the bytes from `done` of the expected file), 'restart' (the whole file from byte 0, or another version of it: start again), 'changed' (not the expected file: also, round 252, an ETag other than the model's pinned `expected` one, round 255: or none) or 'server' (an error). */
  function aiDlVerdict(answer, done, size, keptEtag, expected) {
    const { status, range, length, etag } = answer;
    if ((status === 206 || status === 200) && expected && aiDlEtag(etag) !== expected) return 'changed';   // (round 255: no ETag is not the pinned one either: the CDN sends it, and exposes it, always)
    if (status === 206) {
      const parts = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(String(range || '').trim());
      if (!parts || Number(parts[3]) !== size) return 'changed';
      if (keptEtag && etag && etag !== keptEtag && done > 0) return 'restart';   // (the server's file is another version: the kept part does not fit it)
      return Number(parts[1]) === done ? 'ok' : 'changed';
    }
    if (status === 200) {
      if (length && Number(length) !== size) return 'changed';
      return done > 0 ? 'restart' : 'ok';   // (a server that ignores the range sends it all again)
    }
    return 'server';
  }
  /** Round 255: this many answers in a row that bring no byte end the download (a server that sends empty ranges would be asked forever). */
  const AI_DL_EMPTY_TRIES = 3;
  /** Round 255: what is kept of model `id`, its chunk keys and blobs read in ONE transaction (a Stop or Forget between two reads cannot set them apart): { keys, blobs }. */
  async function aiDlChunks(db, id) {
    let keys = null;
    const blobs = await idbRun(db, 'chunks', 'readonly', store => { const range = id ? IDBKeyRange.bound(id + ' ', id + ' \uffff') : undefined; keys = store.getAllKeys(range); return store.getAll(range); });
    return { keys: (keys && keys.result !== undefined ? keys.result : keys) || [], blobs: blobs || [] };
  }
  /** Round 252: true when this browser should be asked to keep the files (persistent storage): less than twice the bytes needed are free. */
  function aiDlAskToKeep(free, need) { return free < 2 * need; }
  /** The free bytes a download needs: what is still to come, a second copy of the whole model (the join), and the runtime pack (`extra`). */
  function aiDlSpaceNeed(size, have, extra) { return Math.max(0, size - (have || 0)) + size + (extra || 0); }
  /** Seconds still to go at `rate` bytes a second, or null while the rate is not known. */
  function aiDlTimeLeft(left, rate) { return rate > 0 ? Math.max(0, Math.round(left / rate)) : null; }
  /** The time left in words: "about 12 min left", "about 1 h 5 min left", "less than a minute left". */
  function aiDlTimeText(seconds) {
    if (seconds === null) return '';
    if (seconds < 60) return ui('ai.dlLeftSeconds');
    const minutes = Math.ceil(seconds / 60);
    return minutes < 60 ? ui('ai.dlLeftMinutes', { minutes }) : ui('ai.dlLeftHours', { hours: Math.floor(minutes / 60), minutes: minutes % 60 });
  }
  /** The progress in words: "412 MB of 1.02 GB · 40% · about 3 min left" (no time while it is not known); round 252: with `runtime` bytes in the total, it says so ("of 1.03 GB with the 11 MB runtime pack"). */
  function aiDlProgressText(done, total, seconds, runtime) {
    const percent = total > 0 ? Math.floor((done / total) * 100) : 0, time = aiDlTimeText(seconds);
    return ui(runtime ? 'ai.dlProgressRuntime' : 'ai.dlProgress', { done: aiLocalSize(done), total: aiLocalSize(total), percent, runtime: aiLocalSize(runtime || 0) }) + (time ? ' · ' + time : '');
  }
  /** The runtime pack's script from wllama's ES module `code`: its worker made classic (a file:// page cannot start a module worker from a blob URL), its export a global
      LocalAiRuntime, all in one function (as tools/build_ai_runtime.mjs makes it). Throws when the code does not hold the lines this needs. */
  function aiDlRuntimeScript(code) {
    const classic = String(code).replace('return new Worker(workerURL, { type: "module" });', 'return new Worker(workerURL);');
    const tail = /\bexport\s*\{([^}]*)\};?\s*$/.exec(classic);
    if (classic === code || !tail) throw new Error('runtime');
    const names = tail[1].split(',').map(item => item.trim()).filter(Boolean).map(item => { const [own, as] = item.split(/\s+as\s+/); return (as || own) + ': ' + own; });
    if (!names.includes('Wllama: Wllama')) throw new Error('runtime');
    return '(function () {\n"use strict";\n' + classic.slice(0, tail.index) + '\nself.LocalAiRuntime = { ' + names.join(', ') + ' };\n})();\n';
  }
  /** The interface text key that says why a download ended (`error`: thrown by the download, its `kind` set for the download's own reasons). */
  function aiDlReason(error) {
    const kind = error && error.kind;
    if (kind) return { space: 'ai.dlNeedSpace', server: 'ai.dlServer', changed: 'ai.dlChanged', runtime: 'ai.dlBadRuntime', unsaved: 'ai.dlNotSaved', empty: 'ai.dlEmpty' }[kind] || 'ai.dlFailed';
    if (error && error.name === 'QuotaExceededError') return 'ai.dlNoSpace';
    if (error && error.name === 'TypeError') return 'ai.dlOffline';   // (fetch and a stream that breaks off throw TypeError: no connection)
    return 'ai.dlFailed';
  }
  /** An error of the download with its `kind` (see aiDlReason) and the values of its text. */
  function aiDlError(kind, values) { return Object.assign(new Error(kind), { kind, values: values || {} }); }
  /** The hexadecimal SHA-256 of `bytes`. */
  async function aiDlSha256(bytes) {
    return [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(byte => byte.toString(16).padStart(2, '0')).join('');
  }

  const modelDownload = {
    sources: AI_DL,         // (the list in use; the checking tool tests/ui_flows_aidownload251.mjs gives it small stand-in files)
    job: null,              // the download running: { id, phase, done, total, stop (AbortController), from, began, said }, or null
    paused: {},             // per model id: { done } of a download stopped part way (read from IndexedDB)
    note: '',               // the last result in words (stopped, done, or why it failed)
    library: null, reading: null, drawn: 0, drawTimer: 0,

    /** The browser database of the chunks (made once). */
    db() { return this.library || (this.library = openIdb(this.sources.database, 1, { chunks: {}, jobs: {} }, 'deck')); },
    /** Reads what is kept of every model (`again`: read it once more). Never rejects. */
    init(again) {
      if (!this.reading || again) {
        this.reading = this.db().then(db => aiDlChunks(db, ''))
          .then(({ keys, blobs }) => {
            const entries = keys.map((key, at) => [key, blobs[at] ? blobs[at].size : 0]);
            this.paused = {};
            this.sources.models.forEach(model => { const kept = aiDlKept(entries.filter(([key]) => key.startsWith(model.id + ' ')), model.id); if (kept.done) this.paused[model.id] = { done: kept.done }; });
          })
          .catch(() => { /* blocked: nothing kept */ })
          .then(() => this.redraw());
      }
      return this.reading;
    },
    /** True when model `model` is the one kept in this browser. */
    kept(model) { const file = localAI.files.model; return !!file && file.name === model.file && file.size === model.size; },
    /** The markup of "Download a model": the two cards, the runtime pack alone, the progress with Stop, the result. */
    html() {
      const card = model => '<li class="ai-dl-card" data-ai-dl-card="' + model.id + '"><div class="ai-dl-what"><span class="ai-dl-name" id="aiDlName-' + model.id + '">' + escapeHtml(model.name) + '</span>' +
        '<span class="ai-dl-facts">' + escapeHtml(aiLocalSize(model.size) + ' · ' + ui(model.strength)) + '</span><span class="ai-dl-state"></span></div>' +
        '<div class="ai-dl-actions"><button type="button" data-ai-dl="' + model.id + '"><span class="ai-dl-verb">' + escapeHtml(ui('ai.dlDownload')) + '</span><span class="sr-only"> ' + escapeHtml(model.name) + '</span></button>' +
        '<button type="button" data-ai-dl-discard="' + model.id + '" hidden>' + escapeHtml(ui('ai.dlDiscard')) + '<span class="sr-only"> ' + escapeHtml(model.name) + '</span></button></div></li>';
      const runtimeSize = this.sources.runtime.parts.reduce((sum, part) => sum + part.size, 0);
      return '<section class="ai-dl" aria-labelledby="aiDlTitle"><div class="ai-dl-head"><h3 class="ai-dl-title" id="aiDlTitle">' + escapeHtml(ui('ai.dlTitle')) + '</h3>' + internetBadge('first') + '</div>' +
        '<p class="editor-note ai-dl-intro">' + escapeHtml(ui('ai.dlIntro')) + '</p><ul class="ai-dl-cards">' + this.sources.models.map(card).join('') + '</ul>' +
        '<p class="ai-dl-runtime" hidden><button type="button" data-ai-dl="runtime">' + escapeHtml(ui('ai.dlRuntimeOnly', { size: aiLocalSize(runtimeSize) })) + '</button></p>' +
        '<div class="ai-dl-run" hidden><p class="ai-dl-now" id="aiDlNow"></p><div class="ai-dl-bar-row"><progress class="ai-dl-bar" max="1" value="0" aria-labelledby="aiDlNow"></progress>' +
        '<button type="button" data-ai-dl-stop>' + escapeHtml(ui('ai.dlStop')) + '</button></div><p class="ai-dl-figures"></p></div>' +
        '<p class="editor-note ai-dl-note"></p></section>';   // (round 252: no live region of its own: say() speaks through the window's one status line)
    },
    /** Draws the cards, the progress and the result in the window `box` (when it is open). */
    draw(box) {
      const part = box && box.querySelector('.ai-dl');
      if (!part) return;
      const job = this.job;
      this.drawn = Date.now();
      this.sources.models.forEach(model => {
        const card = part.querySelector('[data-ai-dl-card="' + model.id + '"]');
        if (!card) return;
        const kept = this.kept(model), paused = this.paused[model.id], mine = !!job && job.id === model.id, button = card.querySelector('[data-ai-dl]'), discard = card.querySelector('[data-ai-dl-discard]');
        const state = kept ? ui('ai.dlKept') : mine ? ui('ai.dlRunning') : paused ? ui('ai.dlPaused', { percent: Math.floor((paused.done / model.size) * 100), done: aiLocalSize(paused.done), total: aiLocalSize(model.size) }) : '';
        const line = card.querySelector('.ai-dl-state');
        if (line.textContent !== state) line.textContent = state;
        button.hidden = kept || mine;
        button.disabled = !!job;
        button.querySelector('.ai-dl-verb').textContent = ui(paused ? 'ai.dlResume' : 'ai.dlDownload');
        discard.hidden = !paused || mine || kept;
        discard.disabled = !!job;
      });
      const runtimeRow = part.querySelector('.ai-dl-runtime');
      runtimeRow.hidden = !!localAI.files.runtime || !localAI.files.model || (!!job && job.id === 'runtime');
      runtimeRow.querySelector('button').disabled = !!job;
      const run = part.querySelector('.ai-dl-run');
      run.hidden = !job;
      if (job) {
        const model = aiDlModel(job.id), elapsed = (Date.now() - job.began) / 1000, rate = elapsed > 3 && job.done > job.from ? (job.done - job.from) / elapsed : 0;
        part.querySelector('.ai-dl-now').textContent = ui({ checking: 'ai.dlChecking', runtime: 'ai.dlGettingRuntime', model: 'ai.dlGettingModel', joining: 'ai.dlJoining' }[job.phase], { name: model ? model.name : '' });
        const bar = part.querySelector('.ai-dl-bar');
        bar.value = job.total ? job.done / job.total : 0;
        part.querySelector('.ai-dl-figures').textContent = job.total ? aiDlProgressText(job.done, job.total, job.phase === 'joining' ? null : aiDlTimeLeft(job.total - job.done, rate), model ? job.runtime : 0) : '';
        part.querySelector('[data-ai-dl-stop]').disabled = job.phase === 'joining';
      }
      const note = part.querySelector('.ai-dl-note');
      if (note.textContent !== this.note) note.textContent = this.note;
    },
    /** Draws in the open window, if any. */
    redraw() { const box = document.querySelector('.ai-provider'); if (box) this.draw(box); },
    /** Draws the progress, at most every this.sources.drawMs; the screen reader hears a quarter at a time, not every number. */
    tick(job) {
      const quarter = job.total ? Math.floor((job.done / job.total) * 4) : 0;
      if (quarter > job.said && quarter < 4) { job.said = quarter; this.say(ui('ai.dlQuarter', { percent: quarter * 25 })); }
      const wait = this.sources.drawMs - (Date.now() - this.drawn);
      if (wait <= 0) this.redraw();
      else if (!this.drawTimer) this.drawTimer = setTimeout(() => { this.drawTimer = 0; this.redraw(); }, wait);   // (the last bytes before a pause are drawn too)
    },
    /** Says `text` once to a screen reader, through the window's one status line (round 252: the window has one live region, not five). */
    say(text) { const live = document.querySelector('.ai-provider .ai-model-live'); if (live) live.textContent = text; },
    /** Wires the window's buttons (called by localAI.bindPanel). */
    bind(box) {
      box.addEventListener('click', event => {
        const start = event.target.closest('[data-ai-dl]'), discard = event.target.closest('[data-ai-dl-discard]');
        if (start && !start.disabled) runSafely('ai download', () => this.start(start.dataset.aiDl));
        else if (discard && !discard.disabled) runSafely('ai download discard', () => this.discard(discard.dataset.aiDlDiscard).then(deleted => { this.note = ui(deleted ? 'ai.dlDiscarded' : 'ai.dlDiscardFailed'); this.redraw(); this.focusIn(box); }));
        else if (event.target.closest('[data-ai-dl-stop]')) this.stop();
      });
      this.init();
    },
    /** Puts the keyboard on the first button of the cards that can be pressed (the one pressed is gone or hidden now). */
    focusIn(box) {
      if (box.contains(document.activeElement) && document.activeElement !== document.body && document.activeElement.getClientRects().length) return;
      const next = [...box.querySelectorAll('.ai-dl button')].find(button => !button.hidden && !button.disabled && button.getClientRects().length);
      if (next) next.focus({ preventScroll: true });
    },
    /** Ends a download whose files were forgotten meanwhile, before it keeps or loads anything more. */
    stopIfForgotten(job) { if (job.forgotten) throw new DOMException('forgotten', 'AbortError'); },
    /** Stops the download running (what came is kept: Resume goes on from there). */
    stop() { if (this.job && this.job.phase !== 'joining') this.job.stop.abort(); },
    /** Downloads model `id` (with the runtime pack when it is not kept yet), or only the runtime pack ('runtime'); keeps them as picked files and loads the model. */
    async start(id) {
      if (this.job || this.forgetting) return;
      const model = aiDlModel(id, this.sources.models), runtimeSize = this.sources.runtime.parts.reduce((sum, part) => sum + part.size, 0);
      if (!model && id !== 'runtime') return;
      await localAI.init();
      if (this.job || this.forgetting || (model && this.kept(model)) || (!model && localAI.files.runtime)) return;   // (kept already: nothing to download)
      const job = this.job = { id, phase: 'checking', done: 0, total: 0, runtime: 0, stop: new AbortController(), from: 0, began: Date.now(), said: 0 };
      job.finished = new Promise(done => { job.end = done; });   // (round 252: Forget waits for the last chunk a Stop still writes)
      let failure = null;
      this.note = '';
      const box = document.querySelector('.ai-provider');
      this.redraw();
      if (box) { const stop = box.querySelector('[data-ai-dl-stop]'); if (stop) stop.focus({ preventScroll: true }); }   // (the pressed button is hidden now: the keyboard goes to Stop)
      try {
        if (isOffline()) throw new TypeError('offline');
        await Promise.all([this.init(), localAI.init()]);
        const runtime = !localAI.files.runtime, have = model ? (this.paused[id] || { done: 0 }).done : 0;
        job.total = (runtime ? runtimeSize : 0) + (model ? model.size : 0);
        job.runtime = runtime ? runtimeSize : 0;
        job.done = job.from = have;
        job.said = job.total ? Math.floor((have / job.total) * 4) : 0;   // (a resumed download does not say the quarters it had already)
        await this.checkSpace(model ? aiDlSpaceNeed(model.size, have, runtime ? runtimeSize * 3 : 0) : runtimeSize * 3);
        this.say(ui('ai.dlStarted'));
        if (runtime) {
          job.phase = 'runtime'; this.redraw();
          const pack = await this.runtimePack(job);
          this.stopIfForgotten(job);
          const result = await localAI.choose([pack]);
          if (result.unsaved.length) { localAI.dropUnsaved('runtime'); throw aiDlError('unsaved'); }
          job.from = job.done; job.began = Date.now();
        }
        if (model) {
          job.phase = 'model'; this.redraw();
          await this.fetchModel(model, job, job.done - have);
          job.phase = 'joining'; this.redraw();
          const file = await this.joined(model);
          this.stopIfForgotten(job);
          const result = await localAI.choose([file]);
          if (result.unsaved.length) { localAI.dropUnsaved('model'); throw aiDlError('unsaved'); }   // (round 255: never "In this browser" for a file it did not keep; the chunks stay, so Resume joins them again without the internet)
          await this.discard(id);
        }
        this.stopIfForgotten(job);
        onDeviceAI.setProvider('local');
        this.note = model ? ui('ai.dlDone', { name: model.name }) : ui('ai.dlRuntimeDone');
        if (localAI.files.runtime && localAI.files.model) runSafely('ai download load', () => localAI.ensure().catch(() => { /* the window shows why */ }));   // (loads at once: the first question needs no wait)
      } catch (error) {
        failure = error || new Error('download');
      } finally {
        try {
          this.job = null;
          await this.init(true);
          if (failure) {   // (round 252: the button named is the one the card shows now: Resume when a part is kept, else Download)
            const percent = job.total ? Math.floor((job.done / job.total) * 100) : 0, verb = ui(model && this.paused[id] ? 'ai.dlResume' : 'ai.dlDownload');
            this.note = failure.name === 'AbortError' ? ui('ai.dlStopped', { percent }) : ui(aiDlReason(failure), Object.assign({ name: model ? model.name : this.sources.runtime.name, percent, verb }, failure.values));
            this.redraw();
          }
          this.say(this.note);
          if (box && box.isConnected) this.focusIn(box);
        } finally { job.end(); }   // (final review: Forget both files (discardAll) waits for this, also when reading the kept files again failed)
      }
    },
    /** Fails with 'space' when this browser says it cannot keep `need` more bytes; asks to keep the files (persistent storage) only when space is short: less than twice the need free (round 252: not at every start; Firefox asks the person). */
    async checkSpace(need) {
      let estimate = null;
      try { estimate = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null; } catch (error) { /* not known: the download tries */ }
      if (!estimate || !estimate.quota) return;
      const free = Math.max(0, estimate.quota - (estimate.usage || 0));
      if (free < need) throw aiDlError('space', { need: aiLocalSize(need), free: aiLocalSize(free) });
      if (aiDlAskToKeep(free, need)) try { if (navigator.storage.persist && !(navigator.storage.persisted && await navigator.storage.persisted())) await navigator.storage.persist(); } catch (error) { /* the browser may still clear it when space is short */ }
    },
    /** The bytes of one file of the runtime pack, counted into the job's progress, checked by size and SHA-256. */
    async runtimePart(part, job) {
      const response = await fetchOnline(part.url, 'response', 0, { signal: job.stop.signal });
      if (!response.ok || !response.body) throw aiDlError('server', { status: response.status });
      const reader = response.body.getReader(), pieces = [];
      let got = 0;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        pieces.push(value); got += value.length; job.done += value.length; this.tick(job);
        if (got > part.size) throw aiDlError('runtime');
      }
      const bytes = await new Blob(pieces).arrayBuffer();
      if (bytes.byteLength !== part.size || await aiDlSha256(bytes) !== part.sha256) throw aiDlError('runtime');
      return bytes;
    },
    /** The runtime pack as a File, made from the npm package's glue and wasm (the same global LocalAiRuntime as the pack tools/build_ai_runtime.mjs makes; the wasm as base64, which localAI reads too). */
    async runtimePack(job) {
      const [glue, wasm] = [await this.runtimePart(this.sources.runtime.parts[0], job), await this.runtimePart(this.sources.runtime.parts[1], job)];
      let script;
      try { script = aiDlRuntimeScript(new TextDecoder().decode(glue)); } catch (error) { throw aiDlError('runtime'); }
      const base64 = String(await blobToDataUrl(new Blob([wasm]))).replace(/^data:[^,]*,/, '');
      return new File([script, 'self.LocalAiRuntime.wasmBase64 = "', base64, '";\n'], this.sources.runtime.name, { type: 'text/javascript' });
    },
    /** Downloads what is still missing of `model` into the chunks store (one range request from the first byte not kept; again when a server ends a range early). `before`: the job's bytes before the model's. */
    async fetchModel(model, job, before) {
      const db = await this.db();
      const { keys, blobs } = await aiDlChunks(db, model.id);
      let empty = 0;
      let { done, next } = aiDlKept(keys.map((key, at) => [key, blobs[at] ? blobs[at].size : 0]), model.id);
      const record = await idbRun(db, 'jobs', 'readonly', store => store.get(model.id)).catch(() => null);
      let etag = record && record.size === model.size ? record.etag : '';
      while (done < model.size) {
        if (empty >= AI_DL_EMPTY_TRIES) throw aiDlError('empty');
        const was = done;
        const response = await fetchOnline(model.url, 'response', 0, { signal: job.stop.signal, range: 'bytes=' + done + '-' });
        const answer = { status: response.status, range: response.headers.get('Content-Range'), length: response.headers.get('Content-Length'), etag: response.headers.get('ETag') || '' };
        const verdict = aiDlVerdict(answer, done, model.size, etag, model.etag);
        if (verdict === 'server') throw aiDlError('server', { status: response.status });
        if (verdict === 'changed' || !response.body) throw aiDlError('changed');
        if (verdict === 'restart') {
          if (await this.discard(model.id) === false) throw aiDlError('unsaved');
          done = 0; next = 0; job.done = job.from = before;
          etag = '';   // discard also removed the job record, even when the server sent the same file
          if (response.status === 206) {   // (another version of the file, sent from the old offset: those bytes are not its start; ask again from byte 0)
            etag = answer.etag;
            await idbRun(db, 'jobs', 'readwrite', store => store.put({ etag, size: model.size }, model.id));
            try { await response.body.cancel(); } catch (error) { /* already closed */ }
            this.tick(job);
            empty++;   // (asked again from byte 0: counted, so two servers that disagree cannot ask forever)
            continue;
          }
        }
        if (answer.etag !== etag) { etag = answer.etag; await idbRun(db, 'jobs', 'readwrite', store => store.put({ etag, size: model.size }, model.id)); }
        const reader = response.body.getReader();
        let pieces = [], held = 0;
        const flush = async () => {   // (the bytes held go into IndexedDB as one chunk)
          if (!held) return;
          const blob = new Blob(pieces);
          pieces = []; held = 0;
          await idbRun(db, 'chunks', 'readwrite', store => store.put(blob, aiDlKey(model.id, next)));
          next++; done += blob.size;
        };
        try {
          for (;;) {
            const { value, done: end } = await reader.read();
            if (end) break;
            pieces.push(value); held += value.length; job.done = before + done + held; this.tick(job);
            if (done + held > model.size) throw aiDlError('changed');
            if (held >= this.sources.chunk) await flush();
          }
        } catch (error) {
          if (!error || !error.kind) await flush().catch(() => {});   // (Stop or a lost connection: what came is kept for Resume)
          throw error;
        }
        await flush();
        empty = done > was ? 0 : empty + 1;   // (an answer with no byte: asked again a few times, then the download ends with Resume)
      }
    },
    /** The kept chunks of `model` joined into one File, checked (its size, and "GGUF" at the start); round 252: only the chunks in a row from the first (aiDlKept), never a stray one. */
    async joined(model) {
      const db = await this.db(), { keys, blobs } = await aiDlChunks(db, model.id);
      const { next } = aiDlKept(keys.map((key, at) => [key, blobs[at] ? blobs[at].size : 0]), model.id);
      const file = new File(blobs.slice(0, next), model.file, { type: 'application/octet-stream' });
      const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
      if (file.size !== model.size || String.fromCharCode(...head) !== 'GGUF') { await this.discard(model.id); throw aiDlError('changed'); }
      return file;
    },
    /** Deletes what is kept of model `id` (its chunks and its record); false when the browser could not delete it (it stays kept). */
    async discard(id) {
      const db = await this.db().catch(() => null);   // (no database here: nothing was ever kept)
      if (db) { try { await idbRun(db, ['chunks', 'jobs'], 'readwrite', (chunks, jobs) => { jobs.delete(id); return chunks.delete(IDBKeyRange.bound(id + ' ', id + ' ￿')); }); } catch (error) { return false; } }
      delete this.paused[id];
      return true;
    },
    forgetting: 0,   // while Forget both files runs: no download starts, it would leave parts behind
    /** Stops a download and deletes every part kept (Forget both files), then runs `after` (the files themselves); round 252: after the stopped download wrote its last chunk, so none is left behind. */
    async discardAll(after) {
      const job = this.job;
      if (job) job.forgotten = true;   // (the parts being joined can no longer be stopped)
      this.forgetting++;
      let deleted = true;
      try {
        this.stop();
        if (job && job.finished) await job.finished;
        for (const model of this.sources.models) if (!(await this.discard(model.id))) deleted = false;
        if (after && (await after()) === false) deleted = false;
      } finally { this.forgetting--; }
      this.note = '';
      this.redraw();
      return deleted;
    },
  };
  if (window.__deckTestHooks) window.__deckAiDownload = modelDownload;   // (checking tool: tests/ui_flows_aidownload251.mjs gives it small stand-in files; round 252: only when a test set the flag before the page started)
