//@ Section 17: aiLocal, the local AI model (a GGUF file run by the wllama runtime pack on the CPU or WebGPU): the files kept in IndexedDB, loading with a CPU fallback, (answering, warming the guide and the session are in 17-editor-ai-local-answer); the model panel of the On-device AI window is in 17-editor-ai-local-panel.
//@ uses: onDeviceAI, openIdb, idbRun, ui, escapeHtml, runSafely, fileSizeText (from 17-editor-ai, 03-helpers, 04-texts, 03, 03-helpers-data)
//@ where: editor-only
  /* ---- The local AI model ----
     The runtime pack (local-ai-runtime.js, made by tools/build_ai_runtime.mjs) and a .gguf model are picked once in the On-device AI window
     and kept as Blobs in IndexedDB (database deck-local-ai, store files: keys runtime and model), so later loads need no picking.
     The pack is loaded by a blob URL <script> (a global LocalAiRuntime with the wllama glue and the wasm, packed, or as base64 in an older pack). The model loads from its
     Blob with one thread (a file:// page has no threads); the GPU is asked for (n_gpu_layers 999) and any GPU error falls back to the CPU (0).
     localAI.session() answers like a Prompt API session (prompt, promptStreaming, clone, destroy, inputQuota, measureInputUsage), so the
     assistant and every onDeviceAI.prompt caller work with either provider. The system guide goes first, byte for byte, in every request
     with cache_prompt, and is warmed in the background when a session holding it is made.
     onDeviceAI.modelInfo() and the 'ai-model-state' event tell the window and the assistant what the chosen model is doing. */
  const AI_LOCAL = {
    database: 'local-ai', store: 'files',           // the IndexedDB database is deck-local-ai (the same for every deck)
    providerKey: 'deck-local-ai.provider',          // 'local' or 'builtin' (localStorage; the same for every deck)
    cpuKey: 'deck-local-ai.cpuOnly',                // '1' when the person asked for the CPU only
    context: 8192,                                  // tokens of context asked from the model
    answerTokens: 1024,                             // most tokens of one answer
    guides: 2,                                      // guides kept in this browser for the model in use (one per language of the slides), the two used last
    guideBytes: 256 * 1024 * 1024,                  // a guide's kept state larger than this is not kept (it is read again instead)
    parallel: 1,                                    // one request at a time (wllama's default is 4): the guide is always in slot 0, where it is kept and put back
    firstTokenMs: 180000,                           // an answer whose first word has not come after this long has stopped (a long prompt on a slow CPU still fits)
    quietMs: 30000,                                 // an answer that has written nothing more for this long has stopped (the idle-token limit)
  };

  /** The provider in use: 'local' when it was chosen, else the browser's own ('builtin'). */
  function aiProviderChoice(stored) { return stored === 'local' ? 'local' : 'builtin'; }
  /** What a picked file is by its name: 'model' (.gguf), 'runtime' (.js), or '' for anything else. */
  function aiLocalFileKind(name) {
    const lower = String(name || '').toLowerCase();
    return lower.endsWith('.gguf') ? 'model' : lower.endsWith('.js') ? 'runtime' : '';
  }
  /** The parts still missing (['runtime', 'model'], in that order) from `have` ({ runtime, model }: truthy when kept). */
  function aiLocalMissing(have) { return ['runtime', 'model'].filter(kind => !(have && have[kind])); }
  /** The model's name for the window: the name in the file's metadata, else the file name without .gguf. */
  function aiLocalModelName(metaName, fileName) {
    const name = String(metaName || '').trim();
    return name || String(fileName || '').replace(/\.gguf$/i, '');
  }
  /** The model's own name (general.name) in the first bytes `buffer` (an ArrayBuffer) of a .gguf file, or '' (another file, a name further on, or bytes cut short): the window and the panel name the model the same way before it is loaded. */
  function aiGgufName(buffer) {
    try {
      const view = new DataView(buffer), sizes = { 0: 1, 1: 1, 2: 2, 3: 2, 4: 4, 5: 4, 6: 4, 7: 1, 10: 8, 11: 8, 12: 8 };   // (the value types of GGUF: 8 is a text, 9 a list)
      if (view.getUint32(0, true) !== 0x46554747 || view.getUint32(4, true) < 2) return '';   // ("GGUF", version 2 or later: lengths of 64 bits)
      let at = 24;
      const count = Number(view.getBigUint64(16, true)), long = () => { const value = Number(view.getBigUint64(at, true)); at += 8; return value; };
      const text = () => { const length = long(), value = new TextDecoder().decode(new Uint8Array(buffer, at, length)); at += length; return value; };
      const skip = type => {
        if (type === 8) { text(); return; }
        if (type === 9) { const inner = view.getUint32(at, true); at += 4; const items = long(); if (inner === 8) for (let item = 0; item < items; item++) text(); else if (sizes[inner]) at += items * sizes[inner]; else throw new Error('list'); return; }
        if (!sizes[type]) throw new Error('type');
        at += sizes[type];
      };
      for (let item = 0; item < Math.min(count, 64); item++) {
        const key = text(), type = view.getUint32(at, true);
        at += 4;
        if (key === 'general.name' && type === 8) return text().trim();
        skip(type);
      }
    } catch (error) { /* bytes cut short, or not a GGUF file */ }
    return '';
  }
  /** True when a failed GPU run is worth one more try on the CPU: the GPU was in use, the person had not pressed Stop, and the error is about the device or its memory (not a prompt that is too long or a bad grammar). */
  function aiShouldFallBackToCpu(error, device) {
    if (device !== 'gpu' || (error && error.name === 'AbortError')) return false;
    const text = String((error && (error.name + ' ' + error.message)) || error || '');
    if (/context|n_ctx|grammar|schema|token|too (long|large|much)|exceed|quota|json/i.test(text)) return false;
    return /gpu|device|adapter|webgpu|vulkan|out of memory|\boom\b|alloc|buffer|memory|lost|shader|pipeline/i.test(text);
  }
  /** True when `messages` ({ content }) are more than the model can read in one request (a guess of the tokens, from the letters). */
  function aiLocalTooLong(messages, limit) { return (messages || []).reduce((sum, item) => sum + aiLocalTokens(item && item.content), 0) > limit; }
  /** A guess of the tokens in `text` (a token is about 3.5 letters), for the input quota. */
  function aiLocalTokens(text) { return Math.ceil(String(text || '').length / 3.5); }
  /** The model state in the one shape of onDeviceAI.modelInfo(): { provider, name, device, state, progress, reason }. */
  function aiModelInfoOf(parts) {
    const part = parts || {}, states = ['ready', 'downloading', 'loading', 'warming', 'busy', 'unavailable', 'not-set-up'];
    return {
      provider: part.provider === 'builtin' || part.provider === 'local' ? part.provider : null,
      name: String(part.name || ''),
      device: part.device === 'gpu' || part.device === 'cpu' ? part.device : null,
      state: states.includes(part.state) ? part.state : 'unavailable',
      progress: typeof part.progress === 'number' && Number.isFinite(part.progress) ? Math.max(0, Math.min(1, part.progress)) : null,
      reason: part.reason ? String(part.reason) : null,
    };
  }
  /** The bytes of a base64 text. */
  function aiLocalBytes(base64) {
    const text = atob(base64), bytes = new Uint8Array(text.length);
    for (let at = 0; at < text.length; at++) bytes[at] = text.charCodeAt(at);
    return bytes;
  }
  /** An error the way a stopped browser task throws it. */
  function aiStopped() { return new DOMException('Stopped', 'AbortError'); }
  /** The value kept in this browser under `key` ('' when there is none or storage is blocked). Raw text, not the shared storage's JSON (round 243: kept so, the model people chose stays chosen). */
  function aiLocalSetting(key) { try { return localStorage.getItem(key) || ''; } catch (error) { return ''; } }
  /** Keeps `value` under `key` in this browser (nothing when storage is blocked). */
  function aiLocalSave(key, value) { try { if (value) localStorage.setItem(key, value); else localStorage.removeItem(key); } catch (error) { /* storage blocked: the choice lasts until the page closes */ } }
  /** Round 243: the size of a model file in the units of the window's help (decimal: 1.02 GB, 4.1 MB), so both say the same number. */
  function aiLocalSize(bytes) {
    if (bytes >= 1e9) return (Math.round(bytes / 1e7) / 100).toLocaleString('en') + ' GB';
    if (bytes >= 1e6) return (Math.round(bytes / 1e5) / 10).toLocaleString('en') + ' MB';
    return fileSizeText(bytes);
  }

  const localAI = {
    files: { runtime: null, model: null },   // what is kept: { blob, name, size } each
    wllama: null,                            // the loaded model (wllama), or null
    device: null,                            // 'gpu' or 'cpu' once loaded
    modelName: '',
    ownName: '',                             // round 247: the model's own name (general.name), once read from its file or the loaded model; '' until then (the file's name is never shown as it)
    status: 'not-set-up', progress: null, reason: null,
    restored: false,                         // round 245: true once init has read the kept files (before that, "not set up" is not known yet)
    active: 0,                               // requests running
    warmingNow: false, warmKey: '',          // the guide being warmed, and the guide warmed last
    loading: null, restoring: null, library: null, wasmUrl: '', wasmMaking: null, wasmLibrary: null, slotSystem: '',
    generation: 0, loadingGeneration: 0,                           // counts every unload: a load that began before it is out of date and lets its model go
    saving: false,                           // a picked file is being written to IndexedDB
    cpuForced: false,                        // a GPU run failed: the CPU is used until the files or the choice change
    panelWatch: null,                        // the On-device AI window's listener on the page (bindPanel), or null
    lastError: '',                           // why the last load failed ('' when it did not); a new request clears it (retry) and loads again
    activity: null,                          // what the answer running now does: { phase: 'reading' | 'writing', share, chars }, or null
    idleWaiters: [],                         // what waits for every request to end (idle)

    /** The browser database of the picked files (made once). */
    db() { return this.library || (this.library = openIdb(AI_LOCAL.database, 1, { [AI_LOCAL.store]: {} }, 'deck')); },
    /** Reads the kept files (once). Never rejects: where IndexedDB is blocked, the files only last until the page closes. */
    init() {
      if (!this.restoring) {
        this.restoring = this.db().then(db => Promise.all(['runtime', 'model'].map(kind => idbRun(db, AI_LOCAL.store, 'readonly', store => store.get(kind)))))
          .then(([runtime, model]) => { this.files.runtime = runtime || this.files.runtime; this.files.model = model || this.files.model; })
          .catch(() => { /* blocked: nothing kept */ })
          .then(() => { this.restored = true; this.modelName = aiLocalModelName('', this.files.model && this.files.model.name); this.settle(); this.readName(); });
      }
      return this.restoring;
    },
    /** True when the model runs (or will run) on the processor: loaded there, CPU only chosen, a GPU run failed, or no GPU (round 250: the assistant then uses a short guide). */
    async onCpu() { return this.device ? this.device === 'cpu' : this.cpuOnly() || this.cpuForced || !(await this.hasGpu()); },
    /** True when the person asked for the CPU only. */
    cpuOnly() { return aiLocalSetting(AI_LOCAL.cpuKey) === '1'; },
    /** Sets or clears "CPU only": a loaded model is let go, so the next request loads it the new way. */
    setCpuOnly(on) { aiLocalSave(AI_LOCAL.cpuKey, on ? '1' : ''); this.unload(); this.cpuForced = false; this.lastError = ''; this.settle(); },
    /** Keeps the picked files (the runtime pack and a .gguf, in any order); gives { kept: [kinds], ignored: [names], unsaved: [names] }
        (unsaved: used until the page closes, but this browser could not store them). */
    async choose(fileList) {
      await this.init();
      const kept = [], ignored = [], unsaved = [], db = await this.db().catch(() => null);
      this.saving = true; this.settle();
      try {
        for (const file of Array.from(fileList || [])) {
          const kind = aiLocalFileKind(file.name);
          if (!kind) { ignored.push(file.name); continue; }
          if (kept.length === 0) { this.unload(); this.cpuForced = false; this.lastError = ''; }   // (the old model goes before the new file is stored)
          const before = this.files[kind];
          this.replaced = this.replaced || {};
          this.files[kind] = { blob: file, name: file.name, size: file.size };
          if (kind === 'runtime') this.forgetRuntime();
          if (db) await idbRun(db, AI_LOCAL.store, 'readwrite', store => store.put(this.files[kind], kind)).then(() => { delete this.replaced[kind]; }, () => { unsaved.push(file.name); if (!(kind in this.replaced)) this.replaced[kind] = before; });   // (replaced: the last file that IS stored)
          else { unsaved.push(file.name); if (!(kind in this.replaced)) this.replaced[kind] = before; }   // (storage is blocked: the file is gone after a reload, and that is said)
          kept.push(kind);
        }
        if (kept.length && db && !unsaved.length) { try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (error) { /* the browser may still clear it when space is short */ } }
      } finally { this.saving = false; }
      if (kept.length) this.modelName = aiLocalModelName('', this.files.model && this.files.model.name);
      if (kept.includes('model')) this.ownName = '';
      this.settle();
      if (kept.includes('model')) await this.readName();
      return { kept, ignored, unsaved };
    },
    /** Reads the model's own name from the start of its file (aiGgufName), so it is named as the loaded model is; the file name stays when the file has none. */
    async readName() {
      const file = this.files.model;
      if (!file || !file.blob || typeof file.blob.slice !== 'function') return;
      let name = '';
      try { name = aiGgufName(await file.blob.slice(0, 1 << 16).arrayBuffer()); } catch (error) { /* unreadable: the file name stays */ }
      if (name && this.files.model === file && !this.wllama) { this.modelName = aiLocalModelName(name, file.name); this.ownName = this.modelName; onDeviceAI.changed(); }
    },
    /** Lets the runtime pack's script and its wasm go (a new pack was picked, or the files were forgotten). */
    forgetRuntime() {
      try { self.LocalAiRuntime = undefined; } catch (error) { /* stays */ }
      if (this.wasmUrl) { URL.revokeObjectURL(this.wasmUrl); this.wasmUrl = ''; }
      this.wasmMaking = null; this.wasmLibrary = null;   // (an unpack still running for the old pack keeps its URL to itself)
    },
    /** Round 255: a downloaded file this browser could not keep (`kind`: model or runtime) is let go from memory too, so the window never says it is kept; the file it replaced is back. */
    dropUnsaved(kind) {
      this.unload();
      this.files[kind] = (this.replaced && this.replaced[kind]) || null;
      if (this.replaced) delete this.replaced[kind];
      if (kind === 'runtime') this.forgetRuntime(); else { this.modelName = this.files.model ? aiLocalModelName('', this.files.model.name) : ''; this.ownName = ''; if (this.files.model) this.readName(); }
      this.settle();
      onDeviceAI.changed();
    },
    /** Removes the kept files and lets the model go. */
    async forget() {
      await this.init();
      this.unload();
      const kept = { files: this.files, replaced: this.replaced };
      this.files = { runtime: null, model: null }; this.replaced = {};
      const db = await this.db().catch(() => null);   // (no database here: nothing was ever kept)
      if (db) {
        try { await idbRun(db, AI_LOCAL.store, 'readwrite', store => { store.clear(); return null; }); }
        catch (error) { this.files = kept.files; this.replaced = kept.replaced; this.settle(); return false; }   // (still in the browser: still shown, so Forget can be pressed again)
      }
      this.forgetRuntime();
      this.modelName = ''; this.ownName = ''; this.lastError = ''; this.warmKey = ''; this.cpuForced = false;
      this.settle();
      return true;
    },
    /** Lets the loaded model go (its memory is freed) and calls off a load that is running (it lets its model go when it ends); the files stay. */
    unload() {
      const wllama = this.wllama;
      this.generation++;
      if (this.warmStop) { this.warmStop.abort(); this.warmStop = null; }   // (a warm-up running: called off, its late progress is ignored)
      this.wllama = null; this.device = null; this.warmKey = ''; this.warmingNow = false; this.slotSystem = '';
      if (wllama) runSafely('ai local exit', () => Promise.resolve(wllama.exit()).catch(() => {}));
    },

    /** Moves to `state` (with extras) and tells the window and the assistant. */
    setState(state, extra = {}) {
      this.status = state; this.progress = extra.progress === undefined ? null : extra.progress; this.reason = extra.reason || null;
      onDeviceAI.changed();
    },
    /** The state the model is in when nothing is loading: busy, warming, ready, failed or not set up. */
    settle() {
      const missing = aiLocalMissing({ runtime: this.files.runtime, model: this.files.model });
      if (!this.active && this.idleWaiters.length) this.idleWaiters.splice(0).forEach(done => done());   // (a stopped request has left the worker: Ask can come back)
      if (this.loading) return;
      if (this.saving) { this.setState('loading', { reason: ui('ai.localSaving') }); return; }
      if (missing.length) this.setState('not-set-up', { reason: ui(missing.length === 2 ? 'ai.localMissingBoth' : missing[0] === 'runtime' ? 'ai.localMissingRuntime' : 'ai.localMissingModel') });
      else if (this.lastError) this.setState('unavailable', { reason: this.lastError });
      else if (this.active) this.setState('busy');
      else if (this.warmingNow) this.setState('warming', { progress: this.progress });
      else this.setState('ready');
    },
    /** A promise that ends when no request runs any more (a stopped one still finishes its step in the worker). */
    idle() { return this.active ? new Promise(done => this.idleWaiters.push(done)) : Promise.resolve(); },
    /** What the request running now does, in words for the assistant's elapsed-time line ('' when nothing runs). */
    activityText() {
      if (!this.active) return '';
      if (this.loading || this.status === 'loading') return ui('ai.doingLoading');
      if (this.warmingNow) return this.progress === null ? ui('ai.doingGuide') : ui('ai.doingGuideShare', { percent: Math.round(this.progress * 100) });   // (round 251: the first question goes after the guide in the worker, which reuses what it read: it says so, not "reading the slide")
      const now = this.activity;
      if (!now) return ui('ai.doingWaiting');
      if (now.phase === 'writing') return ui('ai.doingWriting', { count: now.chars });
      return now.share === null ? ui('ai.doingReading') : ui('ai.doingReadingShare', { percent: Math.round(now.share * 100) });
    },
    /** A new request after a failed load: the old reason goes and the next request (ensure) loads again. */
    retry() { if (!this.lastError) return; this.lastError = ''; this.settle(); },
    /** The state in the shape of onDeviceAI.modelInfo(). */
    info() {
      this.init();
      return aiModelInfoOf({ provider: 'local', name: this.modelName || (this.files.model ? this.files.model.name : ''), device: this.wllama ? this.device : null, state: this.status, progress: this.progress, reason: this.reason });
    },

    /** The runtime pack run as a script (once): the LocalAiRuntime global. */
    async runtime(file) {
      if (self.LocalAiRuntime && self.LocalAiRuntime.Wllama) return self.LocalAiRuntime;
      const url = URL.createObjectURL(new Blob([file.blob], { type: 'text/javascript' }));
      try {
        await new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.onload = resolve;
          script.onerror = () => reject(new Error(ui('ai.localBadRuntime')));
          script.src = url;
          document.head.appendChild(script);
          script.remove();
        });
      } finally { URL.revokeObjectURL(url); }
      if (!(self.LocalAiRuntime && self.LocalAiRuntime.Wllama)) throw new Error(ui('ai.localBadRuntime'));
      return self.LocalAiRuntime;
    },
    /** True when this browser has a WebGPU adapter. */
    async hasGpu() {
      try { return !!(navigator.gpu && await navigator.gpu.requestAdapter()); } catch (error) { return false; }
    },
    /** One loaded model with `layers` layers on the GPU (0: the CPU). Frees the runtime again when the load fails. */
    async start(library, layers, file) {
      const wasm = await this.wasmOf(library);
      const quiet = () => {};
      const wllama = new library.Wllama({ default: wasm }, { allowOffline: true, logger: { debug: quiet, log: quiet, warn: quiet, error: error => console.error('[local AI]', error) } });
      try {
        await wllama.loadModel([new File([file.blob], file.name)], { n_ctx: AI_LOCAL.context, n_threads: 1, n_gpu_layers: layers, rpc_workers: 0, n_parallel: AI_LOCAL.parallel });
      } catch (error) { runSafely('ai local exit', () => Promise.resolve(wllama.exit()).catch(() => {})); throw error; }
      return wllama;
    },
    /** The URL of the runtime pack's wasm, unpacked once per pack (a GPU load and its CPU retry share it); an unpack whose pack was replaced meanwhile throws 'Stopped' and keeps no URL. */
    wasmOf(library) {
      if (this.wasmLibrary === library && this.wasmMaking) return this.wasmMaking;
      this.wasmLibrary = library;
      const making = this.wasmMaking = Promise.resolve().then(() => (typeof library.wasm === 'function' ? library.wasm() : aiLocalBytes(library.wasmBase64))).then(bytes => {   // (a pack from round 238 holds the wasm packed (gzip, base85) and unpacks it; an older one holds base64)
        if (this.wasmMaking !== making) throw aiStopped();
        if (this.wasmUrl) URL.revokeObjectURL(this.wasmUrl);
        this.wasmUrl = URL.createObjectURL(new Blob([bytes], { type: 'application/wasm' }));
        return this.wasmUrl;
      });
      making.catch(() => { if (this.wasmMaking === making) { this.wasmMaking = null; this.wasmLibrary = null; } });
      return making;
    },
    /** The model, loaded (once at a time): the runtime, then the GPU when there is one, the CPU when the GPU fails. */
    ensure() {
      if (this.wllama) return Promise.resolve(this.wllama);
      if (!this.loading || this.loadingGeneration !== this.generation) {   // (none running, or one that was called off: a new one starts when the old one has ended)
        const previous = this.loading, own = (previous ? previous.catch(() => {}) : Promise.resolve()).then(() => this.load()).finally(() => { if (this.loading === own) this.loading = null; this.settle(); });
        this.loading = own; this.loadingGeneration = this.generation;
        this.setState('loading');
      }
      return this.loading;
    },
    /** Loads the runtime and the model; sets `device`. Throws with the plain reason. A load called off meanwhile (unload, Forget, a new file) lets its model go and throws 'Stopped'. */
    async load() {
      await this.init();
      if (aiLocalMissing({ runtime: this.files.runtime, model: this.files.model }).length) throw new Error(ui('ai.localNotSetUp'));
      const own = this.generation, files = { runtime: this.files.runtime, model: this.files.model };
      const stale = () => this.generation !== own;
      const keep = async (wllama) => { if (!stale()) return wllama; await Promise.resolve(wllama.exit()).catch(() => {}); throw aiStopped(); };
      try {
        const library = await this.runtime(files.runtime);
        if (stale()) throw aiStopped();
        const gpu = !this.cpuOnly() && !this.cpuForced && await this.hasGpu();
        if (stale()) throw aiStopped();
        let wllama, device = gpu ? 'gpu' : 'cpu';
        try {
          wllama = await keep(await this.start(library, gpu ? 999 : 0, files.model));
        } catch (error) {
          if (!gpu || stale() || (error && error.name === 'AbortError')) throw error;
          wllama = await keep(await this.start(library, 0, files.model));
          device = 'cpu';
        }
        this.wllama = wllama; this.device = device;
        let meta = '';
        try { meta = wllama.getLoadedContextInfo().metadata['general.name']; } catch (error) { /* the name stays the file's */ }
        this.modelName = aiLocalModelName(meta, files.model.name);
        if (String(meta || '').trim()) this.ownName = this.modelName;
        this.lastError = '';
        return wllama;
      } catch (error) {
        if (error && error.name === 'AbortError') throw error;   // (called off: not a failure to show)
        this.lastError = ui('ai.localLoadFailed', { reason: (error && error.message) || String(error) });
        throw new Error(this.lastError);
      }
    },
