//@ Section 3: small helpers (safe calls, ui lookups, DOM and text utilities, key names, toast).
//@ uses: state, root, editor, deck, presenter, scenes, DECK_ID, presenterView (from 02-state, 17-editor-core, 10-timer-rehearsals, 10b-presenter-more, 01-config)
//@ where: shared
  /* ===========================================================================
     3. SMALL HELPERS
     =========================================================================== */
  /* ---- Safety net: one broken slide script never stops the talk ----
     Slide behaviours, slide timers and the presenter view refresh run through runSafely().
     An error there is written to the console and counted in the presenter view's check row
     (rose "script error"); Next and Back keep working. */
  const scriptErrors = { count: 0, last: '', toastShown: false };

  /** Runs fn and returns its result; on an error returns `fallback` and reports the error. */
  function runSafely(what, fn, fallback) {
    try {
      return fn();
    } catch (error) {
      reportScriptError(what, error);
      return fallback;
    }
  }

  function reportScriptError(what, error) {
    scriptErrors.count++;
    scriptErrors.last = what + ': ' + (error && error.message ? error.message : String(error));
    console.error('Presentation script error in ' + what + ' (the presentation keeps working)', error);
    // one message, only in the presenter view: a single window may be the one on the projector
    if (!scriptErrors.toastShown && presenter.panel) {
      scriptErrors.toastShown = true;
      showToast(ui('toast.scriptError'));
    }
  }

  /** Errors outside runSafely (e.g. in an event handler) are counted too. */
  function setUpErrorReporting() {
    window.addEventListener('error', event => reportScriptError('page', event.error || event.message));
    window.addEventListener('unhandledrejection', event => reportScriptError('page', event.reason));
  }

  /** Runs fn after ms, unless the slide changes first. */
  function slideTimeout(fn, ms) {
    const timer = setTimeout(() => runSafely('slide timer', fn), ms);
    state.timeouts.push(timer);
    return timer;
  }

  /** Cancels everything planned with slideTimeout. */
  function clearSlideTimeouts() {
    state.timeouts.forEach(clearTimeout);
    state.timeouts = [];
  }

  function clamp(value, min, max) { return Math.min(max, Math.max(min, value)); }
  /** Writes a text into an element that holds only a text, changing that text in place (and not at all when it is the same):
      a number that changes every frame (textContent = replaces the text each time, which made counting slides run at half speed). */
  function setPlainText(element, text) {
    const first = element.firstChild;
    if (first && first.nodeType === 3 && !first.nextSibling) { if (first.nodeValue !== text) first.nodeValue = text; }
    else element.textContent = text;
  }

  function currentScene() { return scenes[state.currentIndex]; }

  /** Number of extra Next clicks a slide uses: data-steps or the highest data-reveal-step (the larger); 0 for most slides. */
  function stepsOf(scene) {
    const declared = parseInt(scene.dataset.steps || '0', 10) || 0;
    const highestReveal = Array.from(scene.querySelectorAll('[data-reveal-step]'))
      .reduce((highest, element) => Math.max(highest, revealStepOf(element)), declared);
    // a video that starts on a click (data-play-step, section 7) counts as a step too; so does each series of a chart that shows one per click
    const withPlay = Array.from(scene.querySelectorAll('[data-play-step]'))
      .reduce((highest, element) => Math.max(highest, parseInt(element.getAttribute('data-play-step'), 10) || 0), highestReveal);
    return Array.from(scene.querySelectorAll('.chart[data-reveal-series], .chart[data-story], .chart:has([data-note-step])')).reduce((highest, figure) => Math.max(highest, chartSeriesLastStep(figure)), withPlay);
  }

  /** The steps a slide's own behaviour handles (data-steps); reveal steps above that are only for data-reveal-step. */
  function ownStepsOf(scene) { return parseInt(scene.dataset.steps || '0', 10) || 0; }

  /** The data-reveal-step number of an element; an empty or wrong value counts as 0 (always shown). */
  /** Click effects whose item is on screen before its click (the click changes it, or takes it away). */
  const SHOWN_BEFORE_CLICK = '[data-reveal-effect="fade-out"], [data-reveal-effect="leave"], [data-reveal-effect="highlight"], [data-reveal-effect="strike"], [data-reveal-effect="underline"], [data-reveal-effect="shake"], [data-reveal-effect="pulse"], [data-reveal-effect="jump"], [data-reveal-effect="circled"], [data-reveal-effect="glow"], [data-reveal-effect="tick"]';
  function revealStepOf(element) { return Math.max(0, parseInt(element.dataset.revealStep, 10) || 0); }

  /** Chapter title of a slide (data-title). */
  function titleOf(scene) { return scene.dataset.title || scene.dataset.name; }

  /** Forces the browser to apply style changes now, so a removed-and-added class restarts its animation. */
  function forceReflow(element) { void element.offsetWidth; }

  /** Runs `work` when the browser has nothing else to do (at the latest after `timeout` ms): for work nobody waits for, so it never delays a slide or a key. */
  function whenIdle(work, timeout = 3000) {
    if (window.requestIdleCallback) requestIdleCallback(work, { timeout });
    else setTimeout(work, 200);
  }

  /** Runs `change` inside a short cross-fade of the page (View Transitions); at once without it or under reduced motion. Returns a promise that settles when the change is made. */
  function glide(change) {
    if (!document.startViewTransition || motion.reduced) { change(); return Promise.resolve(); }
    const transition = document.startViewTransition(change);
    glide.active = true;   // (while the fade runs: a gallery's pointerleave is the fade's, not the person's)
    transition.ready.catch(() => {}); transition.finished.catch(() => {}).then(() => { glide.active = false; });   // (a skipped transition is not an error)
    return transition.updateCallbackDone.catch(error => console.error(error));   // (an error of the change itself is shown, not swallowed)
  }

  /** "1:05" for 65 seconds. */
  function formatMinutesSeconds(seconds) {
    const rounded = Math.round(seconds);
    return Math.floor(rounded / 60) + ':' + String(rounded % 60).padStart(2, '0');
  }

  /** "1:30" or "90" -> 90 seconds; anything else -> null. */
  function parseMinutesSeconds(text) {
    const match = String(text).trim().match(/^(?:(\d+):)?(\d+)$/);
    if (!match) return null;
    const minutes = match[1] ? parseInt(match[1], 10) : 0;
    const seconds = parseInt(match[2], 10);
    if (match[1] && seconds > 59) return null;
    return minutes * 60 + seconds;
  }

  /** A colour token (e.g. '--color-accent') as rgba() with the given transparency, for script animations. */
  function colorWithAlpha(token, alpha) {
    const hex = getComputedStyle(root).getPropertyValue(token).trim().replace('#', '');
    const value = parseInt(hex.length === 3 ? hex.replace(/./g, c => c + c) : hex, 16);
    return `rgba(${(value >> 16) & 255},${(value >> 8) & 255},${value & 255},${alpha})`;
  }

  /** Settings saved in this browser. Cookies do not work for a file opened from disk,
      so localStorage is used: it stays on this computer and survives a restart. */
  const storage = {
    memory: new Map(),   // fallback when the browser blocks storage: settings then last until the page closes

    read(key) {
      if (this.memory.has(key)) return JSON.parse(this.memory.get(key));   // newest value written here
      try {
        const raw = localStorage.getItem(key);
        return raw === null ? null : JSON.parse(raw);
      } catch (e) {
        return null;
      }
    },
    /** Drops the in-memory copy, so the next read sees what another window saved. */
    forget(key) { this.memory.delete(key); },
    write(key, value) {
      if (value === null) this.memory.delete(key);
      else this.memory.set(key, JSON.stringify(value));
      try {
        if (value === null) localStorage.removeItem(key);
        else localStorage.setItem(key, JSON.stringify(value));
      } catch (e) { /* storage blocked: the in-memory copy is used */ }
    },
  };

  /** True when `object` has `key` itself (not from its prototype, so "constructor" never counts). */
  function hasOwn(object, key) { return !!object && Object.prototype.hasOwnProperty.call(object, key); }

  /** JSON.parse that gives `fallback` instead of an error for missing or broken text. */
  function parseJsonOr(text, fallback) {
    try { return text ? JSON.parse(text) : fallback; } catch (e) { return fallback; }
  }

  /** Opens this deck's browser database `<deck id>-<name>` with object stores { store name: options }. Rejects where the browser has none or blocks it. */
  function openIdb(name, version, stores) {
    return new Promise((resolve, reject) => {
      try {
        const request = indexedDB.open(DECK_ID + '-' + name, version);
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
        transaction.onerror = transaction.onabort = () => reject(transaction.error || new Error('aborted'));
      } catch (error) { reject(error); }
    });
  }

  /* ---- The microphone and the sound recorder (rehearsal voice and narration share them) ---- */
  /** Whether this browser can record sound. */
  function canRecordSound() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && typeof MediaRecorder !== 'undefined'; }
  /** Asks for the microphone: the stream, or null when it is refused. */
  async function askMicrophone() {
    try { return await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (error) { return null; }
  }
  /** Frees the microphone. */
  function releaseMicrophone(stream) { if (stream) stream.getTracks().forEach(track => track.stop()); }
  /** A recorder for the stream in the best format this browser has (webm, ogg, mp4); null, with the microphone freed, when it cannot make one. */
  function makeRecorder(stream) {
    const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'].find(name => MediaRecorder.isTypeSupported(name));
    try { return new MediaRecorder(stream, type ? { mimeType: type } : undefined); } catch (error) { releaseMicrophone(stream); return null; }
  }
  /** Stops a recorder (one that has stopped already is left alone). */
  function stopRecorder(recorder) {
    if (recorder.state === 'inactive') return;
    try { recorder.stop(); } catch (error) { /* it had stopped */ }
  }
  /** Calls onLevel(0..1) with how loud the stream is, every frame, until the returned function is called (a level meter). */
  function listenToLevel(stream, onLevel) {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return () => {};
    let frame = 0;
    const context = new Context(), analyser = context.createAnalyser(), data = new Uint8Array(1024);
    context.resume().catch(() => {});
    context.createMediaStreamSource(stream).connect(analyser);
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
    const Context = window.AudioContext || window.webkitAudioContext;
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

  /** Text made safe to put inside innerHTML. */
  function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  }

  /* ---- Shortcuts for this computer: "Ctrl+Shift+S" shown as keycaps, and as ⌘ ⇧ S on a Mac ---- */
  const IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform || '');
  const MAC_KEYS = { Ctrl: '⌘', Alt: '⌥', Shift: '⇧' };
  const KEY_NAME = 'Ctrl|Shift|Alt|Esc|Enter|Tab|Delete|Space|Page Up|Page Down|F\\d{1,2}|[A-Z]';
  const KEYCAPS = new RegExp('(?<![\\w-])(?:' + KEY_NAME + '|[↑↓←→?])(?:\\+(?:' + KEY_NAME + '|[↑↓←→.,\\[\\]/0-9]))*(?!\\w)', 'g');
  /** Words that name keys, as this computer calls them (a Mac: ⌘ for Ctrl, ⌥ for Alt, ⇧ for Shift). */
  function keyWords(text) {
    return IS_MAC ? text.replace(/\b(Ctrl|Alt|Shift)\b/g, name => MAC_KEYS[name]).replace(/([⌘⌥⇧])\+(?![a-z])/g, '$1') : text;
  }
  /** A shortcut text with each key as a keycap (<kbd>); the words between the keys stay words ("Shift+click"). */
  function keycapsHtml(text) {
    let html = '', end = 0;
    for (const found of text.matchAll(KEYCAPS)) {
      html += escapeHtml(keyWords(text.slice(end, found.index))) + found[0].split('+').map(key => '<kbd>' + escapeHtml(IS_MAC ? MAC_KEYS[key] || key : key) + '</kbd>').join('');
      end = found.index + found[0].length;
    }
    return html + escapeHtml(keyWords(text.slice(end)));
  }

  /** Asks yes/no. Where the browser blocks dialogs (inside some web pages) confirm() returns false
      at once; nobody can answer that fast, so then the action simply goes ahead. */
  function askToConfirm(question) {
    const askedAt = Date.now();
    const answer = window.confirm(question);
    return answer || Date.now() - askedAt < 50;
  }

  /** The parts of the file between the marks of one kind ('EDITOR', 'PRESENTER'): a comment KIND-ONLY-START … KIND-ONLY-END in
      CSS and script, an HTML comment in the page. Cut out, the rest still works (README, "Leaving parts out"). */
  function markedPart(kind) {
    return new RegExp('/\\* ' + kind + '-ONLY-START[\\s\\S]*?' + kind + '-ONLY-END \\*/|<!-- ' + kind + '-ONLY-START -->[\\s\\S]*?<!-- ' + kind + '-ONLY-END -->', 'g');
  }
  /** True when this file has the editor (a copy made with "Export without editor" has not). */
  function hasEditor() { return typeof editor !== 'undefined'; }
  /** True when this file has the presenter view (a copy made with "Export without presenter view" has not; sections 10b-12). */
  function hasPresenterView() { return typeof presenterView !== 'undefined'; }
  /** True while the editor is open. */
  function editorIsOpen() { return hasEditor() && editor.isOpen(); }

  /** The one set of small line icons of the interface (Lucide, ISC licence, 24 x 24 box; stroke style in css/base.css `.ic`). */
  const UI_ICONS = {
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11"/>',
    phone: '<rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/>',
    redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5A5.5 5.5 0 0 0 4 14.5A5.5 5.5 0 0 0 9.5 20H13"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    search: '<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
    play: '<path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"/>',
    save: '<path d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7"/><path d="M7 3v4a1 1 0 0 0 1 1h7"/>',
    close: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    pin: '<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>',
    star: '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/>',
    element: '<path d="M12.034 12.681a.498.498 0 0 1 .647-.647l9 3.5a.5.5 0 0 1-.033.943l-3.444 1.068a1 1 0 0 0-.66.66l-1.067 3.443a.5.5 0 0 1-.943.033z"/><path d="M21 11V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h6"/>',
    layers: '<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/>',
    animations: '<path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"/><path d="M20 2v4"/><path d="M22 4h-4"/><circle cx="4" cy="20" r="2"/>',
    slide: '<path d="M2 3h20"/><path d="M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3"/><path d="m7 21 5-5 5 5"/>',
    deck: '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
    // (icons of the Slide, All slides and Layers tabs)
    layoutTemplate: '<rect width="18" height="7" x="3" y="3" rx="1"/><rect width="9" height="7" x="3" y="14" rx="1"/><rect width="5" height="7" x="16" y="14" rx="1"/>',
    timer: '<path d="M10 2h4"/><path d="m12 14 3-3"/><circle cx="12" cy="14" r="8"/>',
    mic: '<path d="M12 19v3"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><rect x="9" y="2" width="6" height="13" rx="3"/>',
    type: '<path d="M12 4v16"/><path d="M4 7V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v2"/><path d="M9 20h6"/>',
    lock: '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    lockOpen: '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>',
    eyeOff: '<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/>',
    grip: '<circle cx="9" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="19" r="1"/>',
    minus: '<path d="M5 12h14"/>',
    frame: '<path d="M22 6H2"/><path d="M22 18H2"/><path d="M6 2v20"/><path d="M18 2v20"/>',
    square: '<rect width="18" height="18" x="3" y="3" rx="2"/>',
    text: '<path d="M17 6H3"/><path d="M21 12H3"/><path d="M15 18H3"/>',
    heading: '<path d="M6 12h12"/><path d="M6 20V4"/><path d="M18 20V4"/>',
    list: '<path d="M3 5h.01"/><path d="M3 12h.01"/><path d="M3 19h.01"/><path d="M8 5h13"/><path d="M8 12h13"/><path d="M8 19h13"/>',
    table: '<path d="M12 3v18"/><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/>',
    video: '<path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"/><rect x="2" y="6" width="14" height="12" rx="2"/>',
    music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    lineChart: '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="m19 9-5 5-4-4-3 3"/>',
    chart: '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    shapes: '<path d="M8.3 10a.7.7 0 0 1-.626-1.079L11.4 3a.7.7 0 0 1 1.198-.043L16.3 8.9a.7.7 0 0 1-.572 1.1Z"/><rect x="3" y="14" width="7" height="7" rx="1"/><circle cx="17.5" cy="17.5" r="3.5"/>',
    footer: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 15h18"/>',
    repeat: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
    code: '<path d="m18 16 4-4-4-4"/><path d="m6 8-4 4 4 4"/><path d="m14.5 4-5 16"/>',
    palette: '<path d="M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z"/><circle cx="13.5" cy="6.5" r=".5"/><circle cx="17.5" cy="10.5" r=".5"/><circle cx="6.5" cy="12.5" r=".5"/><circle cx="8.5" cy="7.5" r=".5"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    present: '<path d="M15.033 9.44a.647.647 0 0 1 0 1.12l-4.065 2.352a.645.645 0 0 1-.968-.56V7.648a.645.645 0 0 1 .967-.56z"/><path d="M12 17v4"/><path d="M8 21h8"/><rect x="2" y="3" width="20" height="14" rx="2"/>',
    eye: '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
    check: '<circle cx="12" cy="12" r="10"/><path d="m16 9-5.5 5.5L8 12"/>',
    circleX: '<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>',
    loader: '<path d="M21 12a9 9 0 1 1-6.219-8.56"/>',
    keyboard: '<path d="M10 8h.01"/><path d="M12 12h.01"/><path d="M14 8h.01"/><path d="M16 12h.01"/><path d="M18 8h.01"/><path d="M6 8h.01"/><path d="M7 16h10"/><path d="M8 12h.01"/><rect width="20" height="16" x="2" y="4" rx="2"/>',
    file: '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
    chevron: '<path d="m9 18 6-6-6-6"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    grid: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
    snap: '<path d="M6 3v8a6 6 0 0 0 12 0V3"/><path d="M6 7h4M14 7h4"/>',
    guideV: '<path d="M12 3v18" stroke-dasharray="3 3"/><path d="M5 12h4M15 12h4"/>',
    guideH: '<path d="M3 12h18" stroke-dasharray="3 3"/><path d="M12 5v4M12 15v4"/>',
    timeline: '<path d="M3 5h8M7 12h10M13 19h8"/>',
    back: '<path d="m15 18-6-6 6-6"/>',
    panel: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>',
    sliders: '<path d="M10 5H3"/><path d="M12 19H3"/><path d="M14 3v4"/><path d="M16 17v4"/><path d="M21 12h-9"/><path d="M21 19h-5"/><path d="M21 5h-7"/><path d="M8 10v4"/><path d="M8 12H3"/>',
    menu: '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>',
    more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    pen: '<path d="m18 13-.654-4.736a4 4 0 00-2.756-3.266l-9.163-2.9a2 2 0 00-2.017.493l-.82.819a2 2 0 00-.492 2.017l2.9 9.163a4 4 0 003.266 2.756L13 18"/><path d="M18.648 12.352a1.205 1.205 0 011.704 0l1.296 1.296a1.205 1.205 0 010 1.704l-6.296 6.296a1.205 1.205 0 01-1.704 0l-1.296-1.296a1.205 1.205 0 010-1.704z"/><path d="m3 3 6.586 6.586"/><circle cx="11" cy="11" r="2"/>',
    edit: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
    settings: '<path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/><circle cx="12" cy="12" r="3"/>',
    rotateCcw: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    upload: '<path d="M12 3v12"/><path d="m17 8-5-5-5 5"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>',
    pause: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
    fullscreen: '<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>',
    copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    trash: '<path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    // menu icons (round 53B)
    cut: '<circle cx="6" cy="6" r="3"/><path d="M8.12 8.12 12 12"/><path d="M20 4 8.12 15.88"/><circle cx="6" cy="18" r="3"/><path d="M14.8 14.8 20 20"/>',
    clipboard: '<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>',
    history: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
    bold: '<path d="M6 12h9a4 4 0 0 1 0 8H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7a4 4 0 0 1 0 8"/>',
    download: '<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/>',
    bookmark: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>',
    highlighter: '<path d="m9 11-6 6v3h9l3-3"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/>',
    plainText: '<path d="M4 7V4h16v3"/><path d="M5 20h6"/><path d="M13 4 8 20"/><path d="m15 15 5 5"/><path d="m20 15-5 5"/>',
    image: '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
    toFront: '<rect x="3" y="3" width="12" height="12" rx="2" stroke-dasharray="3 3"/><rect x="9" y="9" width="12" height="12" rx="2"/>',
    toBack: '<rect x="3" y="3" width="12" height="12" rx="2"/><rect x="9" y="9" width="12" height="12" rx="2" stroke-dasharray="3 3"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
    next: '<path d="M21 4v16"/><path d="M6.029 4.285A2 2 0 0 0 3 6v12a2 2 0 0 0 3.029 1.715l9.997-5.998a2 2 0 0 0 .003-3.432z"/>',
    diamond: '<path d="M2.7 10.3a2.41 2.41 0 0 0 0 3.41l7.59 7.59a2.41 2.41 0 0 0 3.41 0l7.59-7.59a2.41 2.41 0 0 0 0-3.41l-7.59-7.59a2.41 2.41 0 0 0-3.41 0Z"/>',
    spline: '<circle cx="19" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><path d="M5 17A12 12 0 0 1 17 5"/>',
    volume: '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/>',
    // Share and export (round 52A)
    send: '<path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/>',
    printer: '<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    book: '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
    package: '<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><path d="M3.29 7 12 12l8.71-5"/><path d="m7.5 4.27 9 5.15"/>',
    // the Element tab (round 49A): section heads, text and box alignment, order of layers, small actions
    alignLeft: '<path d="M21 5H3"/><path d="M15 12H3"/><path d="M17 19H3"/>',
    alignCenter: '<path d="M21 5H3"/><path d="M17 12H7"/><path d="M19 19H5"/>',
    alignRight: '<path d="M21 5H3"/><path d="M21 12H9"/><path d="M21 19H7"/>',
    edgeLeft: '<rect width="9" height="6" x="6" y="14" rx="2"/><rect width="16" height="6" x="6" y="4" rx="2"/><path d="M2 2v20"/>',
    edgeCentre: '<rect width="14" height="6" x="5" y="4" rx="2"/><rect width="8" height="6" x="8" y="14" rx="2"/><path d="M12 2v20"/>',
    edgeRight: '<rect width="16" height="6" x="2" y="4" rx="2"/><rect width="9" height="6" x="9" y="14" rx="2"/><path d="M22 2v20"/>',
    edgeTop: '<rect width="6" height="16" x="4" y="6" rx="2"/><rect width="6" height="9" x="14" y="6" rx="2"/><path d="M22 2H2"/>',
    edgeMiddle: '<rect width="6" height="14" x="4" y="5" rx="2"/><rect width="6" height="8" x="14" y="8" rx="2"/><path d="M2 12h20"/>',
    edgeBottom: '<rect width="6" height="16" x="4" y="2" rx="2"/><rect width="6" height="9" x="14" y="9" rx="2"/><path d="M22 22H2"/>',
    arrowUp: '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
    arrowDown: '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
    sort: '<path d="m21 16-4 4-4-4"/><path d="M17 20V4"/><path d="m3 8 4-4 4 4"/><path d="M7 4v16"/>',
    parent: '<path d="M20 20h-7a4 4 0 0 1-4-4V4"/><path d="m4 9 5-5 5 5"/>',
    forward: '<path d="m17 11-5-5-5 5"/><path d="m17 18-5-5-5 5"/>',
    backward: '<path d="m7 6 5 5 5-5"/><path d="m7 13 5 5 5-5"/>',
    flipX: '<path d="m3 7 5 5-5 5V7"/><path d="m21 7-5 5 5 5V7"/><path d="M12 20v2"/><path d="M12 14v2"/><path d="M12 8v2"/><path d="M12 2v2"/>',
    flipY: '<path d="m17 3-5 5-5-5h10"/><path d="m17 21-5-5-5 5h10"/><path d="M4 12H2"/><path d="M10 12H8"/><path d="M16 12h-2"/><path d="M22 12h-2"/>',
    // comments and history (round 51E)
    comment: '<path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z"/>',
    reopen: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    pointer: '<path d="M14 4.1 12 6"/><path d="m5.1 8-2.9-.8"/><path d="m6 12-1.9 2"/><path d="M7.2 2.2 8 5.1"/><path d="M9.037 9.69a.498.498 0 0 1 .653-.653l11 4.5a.5.5 0 0 1-.074.949l-4.349 1.041a1 1 0 0 0-.74.739l-1.04 4.35a.5.5 0 0 1-.95.074z"/>',
    // warnings, and the window icons of round 55B
    alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    blocks: '<rect width="7" height="7" x="14" y="3" rx="1"/><path d="M10 21V8a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5a1 1 0 0 0-1-1H3"/>',
    images: '<path d="M18 22H4a2 2 0 0 1-2-2V6"/><path d="m22 13-1.296-1.296a2.41 2.41 0 0 0-3.408 0L11 18"/><circle cx="12" cy="8" r="2"/><rect width="16" height="16" x="6" y="2" rx="2"/>',
    clipboardList: '<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/>',
    route: '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',
    filePlus: '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M9 15h6"/><path d="M12 18v-6"/>',
    move: '<path d="M12 2v20"/><path d="m15 19-3 3-3-3"/><path d="m19 9 3 3-3 3"/><path d="M2 12h20"/><path d="m5 9-3 3 3 3"/><path d="m9 5 3-3 3 3"/>',
  };
  /** An icon of UI_ICONS as inline SVG (drawn in the text colour; the button or text next to it carries the name). */
  function uiIcon(name, extraClass) { return '<svg class="ic' + (extraClass ? ' ' + extraClass : '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + UI_ICONS[name] + '</svg>'; }

  /** A tile of a gallery pane (the editor's panes, Settings › Theme): a demo over its name, the current choice marked. attrs:
      the tile's own attributes (already escaped); current null: a command, not a choice; preview: what the pointer on it shows (the caller decides). */
  function galleryTileHtml({ attrs, demo, name, current, disabled, preview }) {
    return '<button class="gallery-tile' + (current ? ' is-current' : '') + '" ' + attrs + ' title="' + escapeHtml(name) + '"' + (current === null ? '' : ' aria-pressed="' + !!current + '"') +
      (preview ? ' data-preview="' + escapeHtml(preview) + '"' : '') + (disabled ? ' disabled' : '') + '>' + demo + '<span class="gallery-name">' + escapeHtml(name) + '</span></button>';
  }
  /** A gallery previews for real: the pointer (or the keyboard) on a tile with data-preview calls start(tile); what start
      returns puts things back when the pointer leaves or another tile is reached. Gives the function that ends a preview now. */
  function watchGalleryPreview(list, start) {
    let hovered = null, putBack = null, restAt = null, moved = false;   // (a list opened under a resting pointer previews nothing until the pointer moves over 4 px)
    const stop = () => {
      hovered = null;
      const end = putBack;
      putBack = null;
      if (end) runSafely('gallery preview end', end);
    };
    const over = event => {
      const tile = event.target.closest && event.target.closest('[data-preview]');
      if (tile === hovered) return;   // (still on the same one: it keeps going)
      stop();
      if (!tile || tile.disabled) return;
      hovered = tile;
      runSafely('gallery preview', () => { putBack = start(tile) || null; });
    };
    const pointer = event => {
      if (!moved && event.pointerType === 'mouse') {
        if (!restAt) { restAt = { x: event.clientX, y: event.clientY }; return; }
        if (Math.hypot(event.clientX - restAt.x, event.clientY - restAt.y) <= 4) return;
      }
      moved = true;
      over(event);
    };
    list.addEventListener('pointerover', pointer);
    list.addEventListener('pointermove', event => { if (!moved) pointer(event); });
    list.addEventListener('focusin', over);
    list.addEventListener('pointerleave', () => { if (!glide.active) stop(); });   // (a fade starting fires a leave: the preview stays until the pick is made)
    return stop;
  }

  /** Shows a short message at the top of the window. */
  /** The language the interface texts are written in: the text "ui.language" of the INTERFACE TEXTS (English unless the table is translated). */
  function interfaceLanguage() {
    const code = String(ui('ui.language') || '').trim();
    return /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(code) ? code : 'en';
  }
  /** A part of the interface made at run time says which language its texts are in (lang), so a screen reader does not read it in the language
      the slides are shown in (round 31B). Nothing when the page itself is in that language. */
  function markInterface(element) {
    if (!element || element.hasAttribute('lang')) return element;
    const code = interfaceLanguage(), page = document.documentElement.getAttribute('lang') || '';
    if (code.split('-')[0].toLowerCase() !== page.split('-')[0].toLowerCase() || (code.includes('-') && code.toLowerCase() !== page.toLowerCase() && page.includes('-'))) element.setAttribute('lang', code);
    return element;
  }
  function showToast(message, icon, action) {
    deck.querySelectorAll('.toast').forEach(old => old.remove());
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    if (icon) toast.insertAdjacentHTML('afterbegin', uiIcon(icon));   // (a small picture before the words: Undo, Redo)
    let button = null;
    if (action) {   // a button in the message (Make smaller…): the toast takes clicks and stays longer
      button = document.createElement('button');
      button.type = 'button';
      button.textContent = action.label;
      button.addEventListener('click', () => { fadeOut(toast); action.run(); });
      button.addEventListener('keydown', event => {   // Esc closes the message; Space is not taken (it pans a zoomed slide)
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); fadeOut(toast); }
        else if (event.key === ' ') button.blur();
      });
      toast.appendChild(button);
      toast.classList.add('has-action');
    } else toast.setAttribute('aria-hidden', 'true');   // (a screen reader hears it once, from the live region below)
    markInterface(toast);
    deck.appendChild(toast);
    announce(action ? ui('toast.withButton', { message, label: action.label }) : message, true);   // (a button is said, and how to reach it: Alt+T)
    if (!action) { setTimeout(() => fadeOut(toast), CONFIG.toastMs); return; }
    let left = CONFIG.toastActionMs, started = Date.now(), timer = 0;
    const run = () => { started = Date.now(); timer = setTimeout(() => { done(); fadeOut(toast); }, left); };
    const pause = () => { if (!timer) return; clearTimeout(timer); timer = 0; left = Math.max(left - (Date.now() - started), 2000); };
    const resume = () => { if (!timer && !toast.matches(':hover, :focus-within') && toast.isConnected) run(); };
    const reach = event => {   // Alt+T: the keyboard goes to the message's button
      if (!toast.isConnected) { done(); return; }
      if (event.altKey && !event.ctrlKey && !event.metaKey && event.key.toLowerCase() === 't') { event.preventDefault(); event.stopPropagation(); button.focus({ preventScroll: true }); }
    };
    const done = () => { clearTimeout(timer); window.removeEventListener('keydown', reach, true); };
    toast.addEventListener('pointerenter', pause);
    toast.addEventListener('focusin', pause);
    toast.addEventListener('pointerleave', () => setTimeout(resume));
    toast.addEventListener('focusout', () => setTimeout(resume));
    window.addEventListener('keydown', reach, true);
    run();
  }
  /** Fades an interface part out, then removes it; nothing waits for it (no clicks, no keyboard meanwhile). */
  function fadeOut(element) {
    element.inert = true;
    element.classList.add('is-leaving');
    setTimeout(() => element.remove(), CONFIG.leaveMs);
  }
  /** Plays a CSS animation again from its start (the class goes off, the styles are worked out once, the class goes on). */
  function playAgain(element, className) {
    element.classList.remove(className);
    void getComputedStyle(element).animationName;   // (styles only, no layout: an animation starts and stops with the styles, round 156)
    element.classList.add(className);
  }

  /** The visually hidden live region (polite) that screen readers listen to: a message, a new slide, a click step. */
  const announcer = { region: null, timer: 0 };
  /** Says `message` once through the live region (the same words twice in a row are said twice: the region is emptied first). */
  function announce(message, interfaceText) {
    if (!announcer.region) {
      const region = document.createElement('div');
      region.id = 'srAnnouncer';
      region.className = 'sr-only';
      region.setAttribute('role', 'status');
      region.setAttribute('aria-live', 'polite');
      region.setAttribute('aria-atomic', 'true');
      document.body.appendChild(region);
      announcer.region = region;
    }
    clearTimeout(announcer.timer);
    if (interfaceText) markInterface(announcer.region); else announcer.region.removeAttribute('lang');   // (an interface message: English; a slide's words: the page's language)
    announcer.region.textContent = '';
    announcer.timer = setTimeout(() => { announcer.region.textContent = message; }, 80);   // (a quick run of messages: the last one is said)
  }

  /** A control that shows its state with a class only (is-current, is-selected, is-active, is-on) says it to a screen reader too, once for the whole interface:
      aria-selected on a tab, aria-current on a button. A control that keeps one of the aria states itself is left alone. */
  const choiceAria = {
    pattern: /(^| )is-(current|selected|active|on)( |$)/,
    own: ['aria-pressed', 'aria-selected', 'aria-checked', 'aria-expanded', 'aria-current'],
    seen: new WeakSet(),   // the controls this keeps up to date (they showed a choice at least once)
    start() {
      const scan = root => { if (root.nodeType === 1) [root, ...root.querySelectorAll('button[class], [role="tab"]')].forEach(element => this.sync(element)); };
      new MutationObserver(records => records.forEach(record => {
        if (record.target.closest('#stage, .editor-stage')) return;   // (the slides change classes all the time and hold no controls)
        if (record.type === 'attributes') this.sync(record.target); else record.addedNodes.forEach(scan);
      }))
        .observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
      scan(document.body);
    },
    sync(element) {
      if (!element.matches('button, [role="tab"]') || element.closest('.scene')) return;
      const on = this.pattern.test(element.getAttribute('class') || ''), tab = element.getAttribute('role') === 'tab';
      if (!on && !this.seen.has(element)) { if (tab && !element.hasAttribute('aria-selected')) element.setAttribute('aria-selected', 'false'); return; }
      if (!this.seen.has(element) && this.own.some(name => element.hasAttribute(name) && !(tab && name === 'aria-selected'))) return;
      this.seen.add(element);
      if (tab) element.setAttribute('aria-selected', String(on));
      else if (on) element.setAttribute('aria-current', 'true');
      else element.removeAttribute('aria-current');
    },
  };

  /** Keeps Tab and Shift+Tab inside a window (round 29B): from its last control on to its first, and back; a keyboard left on the page comes in. */
  function trapTab(container, event) {
    const radioOf = element => element.type === 'radio' && element.name && !element.checked && container.querySelector('input[type="radio"][name="' + CSS.escape(element.name) + '"]:checked');   // (a group is one stop: its chosen one)
    const stops = Array.from(container.querySelectorAll('button, a[href], input, select, textarea, summary, [tabindex]')).filter(element =>
      !element.disabled && element.tabIndex >= 0 && !element.closest('[hidden], [inert]') && element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden' && !radioOf(element));
    if (!stops.length) { event.preventDefault(); return; }
    const first = stops[0], last = stops[stops.length - 1], active = document.activeElement;
    if (!stops.includes(active) || (event.shiftKey && active === first) || (!event.shiftKey && active === last)) {   // (a keyboard on the page, on the window itself or on a stop-less part like a tabindex -1 card comes back in)
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  }

  /* ---- Everything that names a slide (round 37B) ----
     One list for rename, import, restoring one slide and the scoped copy (deck.py has the same list for its checks).
     A reference to a slide that is not there goes; a data-rejoin becomes empty (empty means "after the quiz").
     Talk versions (data-routes) are the editor's own. */
  const SLIDE_REFS = [
    'data-goto', 'data-until',      // agenda items, links, buttons; where an agenda chapter ends
    'data-branch', 'data-rejoin',   // a quiz answer's extra help; where that help ends
    'href',                         // <a href="#name">
  ];

  /** A written slide name as the slide address reads it: %20 decoded, spaces around it dropped. */
  function slideNameOf(text) {
    try { return decodeURIComponent(text).trim(); } catch (error) { return text.trim(); }
  }

  /** Every reference to a slide on `roots` and inside them, as { node, attribute, target } (an empty value names none; a link
      to an element of the page, `#footnote` with that id in the document, is no slide link and is left alone). */
  function slideRefs(roots) {
    const refs = [];
    roots.forEach(root => [root, ...root.querySelectorAll('[data-goto], [data-until], [data-branch], [data-rejoin], a[href^="#"]')].forEach(node => SLIDE_REFS.forEach(attribute => {
      const value = node.getAttribute(attribute) || '';
      const target = attribute === 'href' ? (node.matches('a') && value.startsWith('#') && !node.ownerDocument.getElementById(value.slice(1)) ? value.slice(1) : '') : value;
      const name = slideNameOf(target);
      if (name) refs.push({ node, attribute, target: name });
    })));
    return refs;
  }

  /** Points every reference on `roots` to `rename(target)`: another name, or '' for a slide that is not there (the reference goes; a data-rejoin becomes empty). Returns the references changed. */
  function remapSlideRefs(roots, rename) {
    return slideRefs(roots).filter(ref => {
      const name = rename(ref.target);
      if (name === ref.target) return false;
      if (name) ref.node.setAttribute(ref.attribute, ref.attribute === 'href' ? '#' + name : name);
      else if (ref.attribute === 'data-rejoin') ref.node.setAttribute(ref.attribute, '');
      else ref.node.removeAttribute(ref.attribute);
      return true;
    });
  }


  /* ---- Tabs: ← → Home End go along the tabs of every role="tablist" and open the tab they reach (one handler for all) ---- */
  document.addEventListener('keydown', event => {
    const tab = event.target.closest && event.target.closest('[role="tab"]'), list = tab && tab.closest('[role="tablist"]');
    if (!list || list.id === 'chapterBar' || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key) || event.altKey || event.ctrlKey || event.metaKey) return;
    const tabs = Array.from(list.querySelectorAll('[role="tab"]')).filter(each => !each.hidden && each.getClientRects().length);
    const at = tabs.indexOf(tab);
    if (at < 0) return;
    event.preventDefault();
    event.stopPropagation();   // (the arrows must not also move the selected element or the slide)
    const next = tabs[event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (at + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
    const place = tabs.indexOf(next), kind = list.className;
    next.focus();
    next.click();
    setTimeout(() => {   // (a part that draws its tabs again: the keyboard goes to the same place in the new row)
      if (document.activeElement && document.activeElement.closest('[role="tab"]')) return;
      const again = Array.from(document.querySelectorAll('[role="tablist"]')).find(each => each.className === kind);
      const fresh = again && Array.from(again.querySelectorAll('[role="tab"]')).filter(each => !each.hidden && each.getClientRects().length)[place];
      if (fresh) fresh.focus();
    }, 60);
  }, true);
