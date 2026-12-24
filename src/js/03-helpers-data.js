//@ Section 3: small helpers for data and sound: packed JSON blocks, the browser database (IndexedDB), the microphone and the sound recorder, speech language codes, file sizes.
//@ uses: parseJsonOr, DECK_ID, microphone (from 03-helpers, 02-state, 16-microphone)
//@ where: shared
  /* Packed JSON blocks: build.py writes the large editor-only blocks (icon library, starters, sample words) as gzip in
     base64 (<script type="application/x-gzip-base64">), the AI skill as gzip in base85 like the packed code (type
     application/x-gzip-base85, round 251). They are unpacked once, on first use, and kept by their text. */
  const packedJsonCache = new Map();   // packed text -> { promise, done, value }

  /** True when a block's text is packed (anything but plain JSON, which starts with { or [). */
  function isPackedJsonText(text) {
    const start = String(text || '').trim().charAt(0);
    return !!start && start !== '{' && start !== '[';
  }

  /** The text that gzip bytes (an ArrayBuffer, typed array or Blob) hold (DecompressionStream). */
  function gunzipText(bytes) {
    const blob = bytes instanceof Blob ? bytes : new Blob([bytes]);
    return new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).text();
  }

  /** The text that gzip in base64 holds (DecompressionStream). */
  function unpackGzipBase64(text) {
    try {
      return gunzipText(Uint8Array.from(atob(String(text).replace(/\s+/g, '')), letter => letter.charCodeAt(0)));
    } catch (error) { return Promise.reject(error); }   // (not base64, or no DecompressionStream in this browser)
  }

  /** The bytes of base85 text in build.py's alphabet (Python's b85 with "." for "<"): 5 letters hold 4 bytes, a short last group fewer; throws on a letter outside it. Round 252: the typed-array loop of shell/unpack.js (2 MB in a few ms, not 120). */
  function fromBase85(packed) {
    const letters = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%&()*+-;.=>?@^_`{|}~', table = new Uint8Array(128).fill(255);
    for (let at = 0; at < 85; at++) table[letters.charCodeAt(at)] = at;
    const text = String(packed).replace(/\s+/g, ''), digit = at => { const code = text.charCodeAt(at), value = code < 128 ? table[code] : 255; if (value === 255) throw new Error('Not base85: ' + text.charAt(at)); return value; };
    const full = Math.floor(text.length / 5), rest = text.length % 5;
    if (rest === 1) throw new Error('Not base85: a group of one letter');
    const bytes = new Uint8Array(full * 4 + (rest ? rest - 1 : 0));
    let at = 0, i = 0;
    for (; i < full * 5; i += 5) {
      const value = (((digit(i) * 85 + digit(i + 1)) * 85 + digit(i + 2)) * 85 + digit(i + 3)) * 85 + digit(i + 4);
      bytes[at++] = value / 16777216; bytes[at++] = value >>> 16; bytes[at++] = value >>> 8; bytes[at++] = value;
    }
    if (rest) {
      let value = 0;
      for (let k = 0; k < 5; k++) value = value * 85 + (k < rest ? digit(i + k) : 84);
      for (let k = 0; k < rest - 1; k++) bytes[at++] = value >>> (24 - 8 * k);
    }
    return bytes;
  }

  /** The JSON of block `id` in `doc` (the page by default, or the editor's model), packed or plain; `fallback` when it is missing or damaged. */
  function readPackedJson(id, doc, fallback) {
    const block = (doc || document).getElementById(id), text = block ? block.textContent : '';
    if (!isPackedJsonText(text)) return Promise.resolve(parseJsonOr(text, fallback));
    let entry = packedJsonCache.get(text);
    if (!entry) {
      entry = { done: false, value: undefined };
      const unpacked = block.type === 'application/x-gzip-base85' ? new Promise(done => done(gunzipText(fromBase85(text)))) : unpackGzipBase64(text);
      entry.promise = unpacked.then(json => parseJsonOr(json, undefined), () => undefined)
        .then(value => { entry.value = value; entry.done = true; return value; });
      packedJsonCache.set(text, entry);
    }
    return entry.promise.then(value => (value === undefined ? fallback : value));
  }

  /** readPackedJson at once: a packed block that has not been unpacked yet gives `fallback` (the editor unpacks its blocks when it opens). */
  function packedJsonNow(id, doc, fallback) {
    const block = (doc || document).getElementById(id), text = block ? block.textContent : '';
    if (!isPackedJsonText(text)) return parseJsonOr(text, fallback);
    const entry = packedJsonCache.get(text);
    return entry && entry.done && entry.value !== undefined ? entry.value : fallback;
  }

  /** Opens this deck's browser database `<deck id>-<name>` (`owner`: another deck id, e.g. the one a preview copy came from) with object stores { store name: options }. Rejects where the browser has none or blocks it. */
  function openIdb(name, version, stores, owner = DECK_ID) {
    return new Promise((resolve, reject) => {
      try {
        const request = indexedDB.open(owner + '-' + name, version);
        request.onupgradeneeded = () => Object.entries(stores).forEach(([store, options]) => {
          if (!request.result.objectStoreNames.contains(store)) request.result.createObjectStore(store, options);
        });
        request.onsuccess = () => resolve(request.result);
        request.onerror = request.onblocked = () => reject(request.error || new Error('blocked'));
      } catch (error) { reject(error); }
    });
  }
  /** One transaction on the store(s) `storeNames`: `work(store, …)` makes a request; resolves with its result when the transaction is complete, rejects on any error (a full disk too). */
  function idbRun(database, storeNames, mode, work) {
    return new Promise((resolve, reject) => {
      try {
        const names = [].concat(storeNames), transaction = database.transaction(names, mode);
        const request = work(...names.map(name => transaction.objectStore(name)));
        transaction.oncomplete = () => resolve(request && request.result);
        transaction.onerror = event => reject((event && event.target && event.target.error) || transaction.error || new Error('aborted'));   // (a failed request says why before the transaction does)
        transaction.onabort = () => reject(transaction.error || new Error('aborted'));
      } catch (error) { reject(error); }
    });
  }

  /** The file types a recording may use, best first: [with sound, without sound] for MP4 (H.264/AAC) and WebM (VP9 or VP8/Opus). */
  const VIDEO_TYPES = {
    mp4: [['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.640028'], ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F'], ['video/mp4', 'video/mp4']],
    webm: [['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp9'], ['video/webm;codecs=vp8,opus', 'video/webm;codecs=vp8'], ['video/webm', 'video/webm']],
  };
  /** The best type this browser can record: `isSupported` is MediaRecorder.isTypeSupported; `format` 'mp4', 'webm' or 'auto' (MP4 first: it plays almost everywhere).
      Returns { type, extension, asked (false: the other format had to be used) }, or null when the browser can record neither. */
  function videoMimeChoice(isSupported, format, withAudio) {
    const order = format === 'webm' ? ['webm', 'mp4'] : ['mp4', 'webm'];
    for (const kind of order) {
      for (const pair of VIDEO_TYPES[kind]) {
        const type = pair[withAudio ? 0 : 1];
        let fine = false;
        try { fine = !!isSupported(type); } catch (e) { fine = false; }
        if (fine) return { type, extension: kind, asked: format === 'auto' || kind === order[0] };
      }
    }
    return null;
  }
  /* ---- The microphone and the sound recorder (rehearsal voice and narration share them) ---- */
  /** Whether this browser can record sound. */
  function canRecordSound() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && typeof MediaRecorder !== 'undefined'; }
  /** Frees the microphone. */
  function releaseMicrophone(stream) { if (stream) stream.getTracks().forEach(track => track.stop()); }
  /** A recorder for the stream in the best format this browser has (webm, ogg, mp4); null, with the microphone freed, when it cannot make one. */
  function makeRecorder(stream) {
    const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'].find(name => MediaRecorder.isTypeSupported(name));
    try { return new MediaRecorder(stream, type ? { mimeType: type } : undefined); } catch (error) { if (typeof microphone === 'undefined') releaseMicrophone(stream); else microphone.close(stream); return null; }
  }
  /** Stops a recorder (one that has stopped already is left alone). */
  function stopRecorder(recorder) {
    if (recorder.state === 'inactive') return;
    try { recorder.stop(); } catch (error) { /* it had stopped */ }
  }
  /** The browser's AudioContext class (webkitAudioContext in older Safari), or undefined where there is none. */
  function audioContextClass() { return window.AudioContext || window.webkitAudioContext; }
  /** Calls onLevel(0..1) with how loud the stream is, every frame, until the returned function is called (a level meter). */
  function listenToLevel(stream, onLevel) {
    const Context = audioContextClass();
    if (!Context) return () => {};
    let frame = 0;
    let context, analyser;
    const data = new Uint8Array(1024);
    try {
      context = new Context();
      analyser = context.createAnalyser();
      context.resume().catch(() => {});
      context.createMediaStreamSource(stream).connect(analyser);
    } catch (error) { if (context) context.close().catch(() => {}); return () => {}; }   // (no meter; what records goes on)
    const tick = () => {
      analyser.getByteTimeDomainData(data);
      onLevel(Math.min(1, Math.max(...data.map(value => Math.abs(value - 128))) / 90));
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => { cancelAnimationFrame(frame); context.close().catch(() => {}); };
  }
  /** The loudness of a sound (a data: URL) in `bins` slices, each 0..1; [] when this browser cannot read it. */
  async function soundPeaks(url, bins) {
    const Context = audioContextClass();
    try {
      const context = new Context();
      const buffer = await context.decodeAudioData(await (await fetch(url)).arrayBuffer());
      context.close().catch(() => {});
      const samples = buffer.getChannelData(0), size = Math.max(1, Math.floor(samples.length / bins));
      const peaks = Array.from({ length: bins }, (unused, slice) => samples.subarray(slice * size, (slice + 1) * size).reduce((top, value) => Math.max(top, Math.abs(value)), 0));
      const loudest = Math.max(0.01, ...peaks);
      return peaks.map(peak => peak / loudest);
    } catch (error) { return []; }
  }

  /* ---- Speech languages (live captions, the Presenter Coach, transcripts) ---- */
  /** The language part of a code: 'nl-BE' -> 'nl'. */
  function captionBase(code) { return String(code || '').toLowerCase().split(/[-_]/)[0]; }
  /** The label of `code` in `languages` ([{ code, label }], CONFIG.captions.languages): the entry with the same code, or with the same base when `sameBase`; else the code itself. */
  function captionLanguageLabel(languages, code, sameBase) {
    const entry = languages.find(item => (sameBase ? captionBase(item.code) === captionBase(code) : item.code === code));
    return entry ? entry.label : code;
  }

  /** A file size as "0.4 KB", "34 KB" or "1.4 MB" (1024 bytes to the KB, the reader's decimal mark): the one size text of the media list, the rehearsal recordings and Share and export. */
  function fileSizeText(bytes) {
    if (bytes >= 1048576) return (Math.round(bytes / 104857.6) / 10).toLocaleString() + ' MB';
    return (bytes < 10240 ? (Math.max(1, Math.round(bytes / 102.4)) / 10).toLocaleString() : Math.round(bytes / 1024).toLocaleString()) + ' KB';
  }

