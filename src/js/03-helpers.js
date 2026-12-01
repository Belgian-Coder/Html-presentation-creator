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
    // a video that starts on a click (data-play-step, section 7) counts as a step too
    return Array.from(scene.querySelectorAll('[data-play-step]'))
      .reduce((highest, element) => Math.max(highest, parseInt(element.getAttribute('data-play-step'), 10) || 0), highestReveal);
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

  /** Text made safe to put inside innerHTML. */
  function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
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
  function showToast(message) {
    deck.querySelectorAll('.toast').forEach(old => old.remove());
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    toast.setAttribute('aria-hidden', 'true');   // (a screen reader hears it once, from the live region below)
    markInterface(toast);
    deck.appendChild(toast);
    announce(message, true);
    setTimeout(() => fadeOut(toast), CONFIG.toastMs);
  }
  /** Fades an interface part out, then removes it; nothing waits for it (no clicks, no keyboard meanwhile). */
  function fadeOut(element) {
    element.inert = true;
    element.classList.add('is-leaving');
    setTimeout(() => element.remove(), CONFIG.leaveMs);
  }
  /** Plays a CSS animation again from its start (the class goes off, the page lays out once, the class goes on). */
  function playAgain(element, className) {
    element.classList.remove(className);
    void element.offsetWidth;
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

