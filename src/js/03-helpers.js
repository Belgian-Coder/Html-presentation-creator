//@ Section 3: small helpers, first part: safe calls, slide timeouts, the click steps of a slide, shown text, times and dates, file names, storage, picture credits, escapeHtml, hasEditor and hasPresenterView.
//@ uses: presenter, showToast, ui, state, scenes, chartSeriesLastStep, root, motion, deck, editor, presenterView (from 10-timer, 03c-interface, 04-texts, 02-state, 07-components-charts, 05-sync, 17-editor-core-editor, 10b-presenter-more)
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

  /** Counts a script error, writes it to the console and, once, shows a message in the presenter view. */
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
    window.addEventListener('error', event => { if (/ResizeObserver loop/.test(event.message || '')) return; reportScriptError('page', event.error || event.message); });   // (a harmless browser note, not a script error)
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

  /** "label: value" with a colon and a space between them. */
  function labelValue(label, value) { return label + ': ' + value; }
  /** `value` kept between `min` and `max`. */
  function clamp(value, min, max) { return Math.min(max, Math.max(min, value)); }
  /** The number of characters of the longest of `texts` (0 for none): the room a counter keeps so it never grows. */
  function longestText(texts) { return texts.reduce((most, text) => Math.max(most, Array.from(String(text)).length), 0); }
  /** Writes a text into an element that holds only a text, changing that text in place (and not at all when it is the same):
      a number that changes every frame (textContent = replaces the text each time, which made counting slides run at half speed). */
  function setPlainText(element, text) {
    const first = element.firstChild;
    if (first && first.nodeType === 3 && !first.nextSibling) { if (first.nodeValue !== text) first.nodeValue = text; }
    else element.textContent = text;
  }

  /** The slide on show. */
  function currentScene() { return scenes[state.currentIndex]; }

  /** Number of extra Next clicks a slide uses: data-steps or the highest data-reveal-step (the larger); 0 for most slides. */
  function stepsOf(scene) {
    const declared = ownStepsOf(scene);
    const highestReveal = Array.from(scene.querySelectorAll('[data-reveal-step]'))
      .reduce((highest, element) => Math.max(highest, revealStepOf(element)), declared);
    // a video that starts on a click (data-play-step, section 7) counts as a step too; so does each series of a chart that shows one per click
    const withPlay = Array.from(scene.querySelectorAll('[data-play-step]'))
      .reduce((highest, element) => Math.max(highest, parseInt(element.getAttribute('data-play-step'), 10) || 0), highestReveal);
    return Array.from(scene.querySelectorAll('.chart[data-reveal-series], .chart[data-story], .chart:has([data-note-step]), .chart:has([data-focus-step])')).reduce((highest, figure) => Math.max(highest, chartSeriesLastStep(figure)), withPlay);
  }

  /** The steps a slide's own behaviour handles (data-steps); reveal steps above that are only for data-reveal-step. */
  function ownStepsOf(scene) { return parseInt(scene.dataset.steps || '0', 10) || 0; }

  /** Click effects whose item is on screen before its click (the click changes it, or takes it away). */
  const SHOWN_BEFORE_CLICK = '[data-reveal-effect="fade-out"], [data-reveal-effect="leave"], [data-reveal-effect="highlight"], [data-reveal-effect="strike"], [data-reveal-effect="underline"], [data-reveal-effect="shake"], [data-reveal-effect="pulse"], [data-reveal-effect="jump"], [data-reveal-effect="circled"], [data-reveal-effect="glow"], [data-reveal-effect="tick"]';
  /** The data-reveal-step number of an element; an empty or wrong value counts as 0 (always shown). */
  function revealStepOf(element) { return Math.max(0, parseInt(element.dataset.revealStep, 10) || 0); }

  /** True when a finger is the main pointer (a phone or tablet): the one touch check; callers outside the core parts may use it too. */
  function isTouchScreen() { return matchMedia('(pointer: coarse)').matches; }
  /** The window's inner size { width, height }, read once per task (round 256: each read after a write to the page laid it out again; the page never scrolls, so the size holds within a task). */
  function windowSize() {
    if (!windowSize.kept) { windowSize.kept = { width: innerWidth, height: innerHeight }; queueMicrotask(() => { windowSize.kept = null; }); }
    return windowSize.kept;
  }
  /** A short tick of the phone's vibration motor (a swipe, Black, Hold; a pattern of milliseconds for a double pulse), where the device has one and the screen is touched. */
  function hapticTick(pattern) {
    const now = performance.now();
    if (!navigator.vibrate || !isTouchScreen() || now - (hapticTick.last || -1e3) < 150) return;   // (one tick per move: a swipe and the slide change it brings are one; reduced motion keeps it, round 245: it is about motion on the screen, not a touch felt)
    hapticTick.last = now;
    try { navigator.vibrate(pattern || 8); } catch (e) { /* no vibration */ }
  }
  document.addEventListener('touchend', () => { hapticTick.touchedAt = performance.now(); }, { passive: true, capture: true });   // (when a finger last lifted: a step only ticks when a touch made it)

  /** Chapter title of a slide (data-title). */
  function titleOf(scene) { return scene.dataset.title || scene.dataset.name; }
  /** The element of a slide's own heading: its first h1 or h2 outside notes, charts, tables and run-time parts. */
  function headingElementOf(scene) { return Array.from(scene.querySelectorAll('h1, h2')).find(element => !element.closest('.speaker-notes, .chart, table, nav, button, [data-fx-runtime], [hidden]')); }
  /** The slide's own heading (its first h1 or h2 outside notes, charts, tables and run-time parts), else its chapter title: what a list of slides shows, so the slides of one chapter differ.
      `code`: a language of the slides whose translation of the heading (data-tr-<code>) is read instead (the editor's model holds every language). */
  function slideHeadingOf(scene, code) {
    const heading = headingElementOf(scene);
    const translated = heading && code ? heading.getAttribute('data-tr-' + code) : null;
    return (heading ? headingText(translated ? Object.assign(document.createElement('template'), { innerHTML: translated }).content : heading, !scene.classList.contains('is-active')) : '') || titleOf(scene);   // (round 247: "line one<br>line two" is two words, CO<sub>2</sub> one)
  }
  /** shownText of a heading, without asking the browser for its parts' styles when they cannot change it (round 256: that styled each waiting slide, about 1 s at start-up on a slow phone):
      when a space at every part's edge gives the same words as none (each edge already has a space next to it, or is the heading's own edge), every way the parts can be laid out gives those words.
      Else a heading of a `waiting` slide (not on screen) is read by its tags ("need</span>?" as one word, as the inline tags show it), the one on screen by its style. */
  function headingText(heading, waiting) {
    const glued = shownTextBlocks(heading, null, child => (child.localName === 'br' ? 'space' : 'glue')).join(' ');
    if (glued === shownTextBlocks(heading, null, () => 'space').join(' ')) return glued;
    return waiting ? shownTextBlocks(heading, null, child => textJoinOf(child, () => '')).join(' ') : shownText(heading);
  }
  /** Tags of inline formatting: their text runs on with the text around them ("Quick<b>silver</b>ish" is one word, CO<sub>2</sub> is CO2). */
  const INLINE_TEXT_TAGS = new Set(['a', 'abbr', 'b', 'bdi', 'bdo', 'cite', 'code', 'data', 'del', 'dfn', 'em', 'i', 'ins', 'kbd', 'mark', 'q', 's', 'samp', 'small', 'span', 'strong', 'sub', 'sup', 'time', 'u', 'var', 'tspan', 'wbr']);
  /** How an element meets the text around it as the slide shows it: 'glue' (inline formatting), 'space' (<br>, a part laid out on its own inside a line: a flex or grid item, a span shown as a block, a button) or 'block' (a block of its own).
      `displayOf(element)` gives its computed display ('' when it is not laid out: then the tag decides). */
  function textJoinOf(element, displayOf) {
    const tag = element.localName;
    if (tag === 'br') return 'space';
    if (element.namespaceURI === 'http://www.w3.org/2000/svg' && tag !== 'tspan' && tag !== 'a') return 'space';   // (the labels of a drawing)
    const display = displayOf(element), parent = element.parentElement ? displayOf(element.parentElement) : '';
    const item = /flex|grid/.test(parent) && display !== 'contents';   // (a flex or grid item stands on its own, whatever its tag)
    if (display === 'contents' || (INLINE_TEXT_TAGS.has(tag) && !item && (!display || display.startsWith('inline') || display === 'none'))) return 'glue';
    if (item || display.startsWith('inline') || INLINE_TEXT_TAGS.has(tag) || tag === 'button') return 'space';
    return 'block';
  }
  /** The text of `root` (an element or a fragment) as the slide shows it, one string per block, spaces cleaned: the ONE way the presenter's search (Ctrl+F), Go to (Ctrl+K) and the slide headings join words.
      `skip`: a selector of parts left out with all they hold (notes, run-time parts); `joinAs(element)`: how each part joins, instead of its style (headingText). */
  function shownTextBlocks(root, skip, joinAs) {
    const blocks = [], styles = new Map();
    let text = '';
    const end = () => { const words = text.replace(/[ \t\r\n\f]+/g, ' ').trim(); if (words) blocks.push(words); text = ''; };
    const displayOf = element => {
      if (!styles.has(element)) styles.set(element, element.isConnected && typeof getComputedStyle === 'function' ? getComputedStyle(element).display : '');
      return styles.get(element);
    };
    const walk = node => {
      for (let child = node.firstChild; child; child = child.nextSibling) {
        if (child.nodeType === 3) { text += child.data; continue; }
        if (child.nodeType !== 1 || (skip && child.matches(skip))) continue;
        const how = joinAs ? joinAs(child) : textJoinOf(child, displayOf);
        if (how === 'block') end(); else if (how === 'space') text += ' ';
        walk(child);
        if (how === 'block') end(); else if (how === 'space') text += ' ';
      }
    };
    walk(root);
    end();
    return blocks;
  }
  /** The text of `root` as the slide shows it in one line: its blocks joined by `separator` (a space by default; the private search uses " · "). */
  function shownText(root, skip, separator = ' ') { return shownTextBlocks(root, skip).join(separator); }
  /** A slide's name for a screen reader: its own heading, then its chapter when that says something else ("The numbers, See it"), so the slides of one chapter differ. */
  function slideSpokenName(scene) {
    const heading = slideHeadingOf(scene), chapter = titleOf(scene);
    return chapter && chapter !== heading ? heading + ', ' + chapter : heading;
  }
  /** The length of a slide's timer (a break's or an exercise countdown's) in seconds, or 0. */
  function timerSecondsOf(scene) {
    const breakTime = scene.querySelector('.break-timer .break-time[data-minutes]'), countdown = scene.querySelector('.fx-timer .timer-minutes');
    const minutes = breakTime ? parseFloat(breakTime.getAttribute('data-minutes')) : countdown ? parseInt(countdown.textContent, 10) : 0;
    return Math.round((minutes || 0) * 60);
  }
  /** The planned seconds of a slide: its data-estimate, and at least its timer's length (so new minutes change the plan at once). */
  function plannedSeconds(scene) { return Math.max(parseInt(scene.getAttribute('data-estimate'), 10) || 0, timerSecondsOf(scene)); }

  /** Forces the browser to apply style changes now, so a removed-and-added class restarts its animation. */
  function forceReflow(element) { void element.offsetWidth; }

  /** A queue of small jobs done a few milliseconds in each frame (the pictures of a long list as they come into view: no long frame). */
  function frameQueue(work, budgetMs = 8) {
    const items = [];
    let running = false;
    const frame = () => {
      const until = performance.now() + budgetMs;
      while (items.length && performance.now() < until) { const item = items.shift(); runSafely('picture', () => work(item)); }
      if (items.length) requestAnimationFrame(frame); else running = false;
    };
    return {
      /** Adds a job; the next frames do it. */
      add(item) { items.push(item); if (!running) { running = true; requestAnimationFrame(frame); } },
      /** Drops the jobs not done yet. */
      clear() { items.length = 0; },
    };
  }

  /** Runs `work` when the browser has nothing else to do (at the latest after `timeout` ms): for work nobody waits for, so it never delays a slide or a key. */
  function whenIdle(work, timeout = 3000) {
    if (window.requestIdleCallback) requestIdleCallback(work, { timeout });
    else setTimeout(work, 200);
  }

  /** Puts in the editor's style sheet, which the unpack script holds back at start (round 256, shell/unpack.js: a viewer's page is styled without it): before the
      editor or anything of it shows (editor.open, editor.prepare) and, at the latest, in a free moment after the start-up. Nothing to do in a copy without the editor. */
  function addEditorStyles() {
    const loader = document.querySelector('script[data-deck-unpack]');
    if (loader && typeof loader.deckEditorCss === 'function') loader.deckEditorCss();
  }

  /** Runs `work` in a task of its own once the first slide is on screen (round 249: start-up work nobody sees, such as the chapter bar's names, no longer holds the first slide back). */
  function afterFirstSlide(work) {
    let done = false;
    const run = () => { if (done) return; done = true; document.removeEventListener('visibilitychange', run); runSafely('after the first slide', work); };
    if (document.visibilityState === 'hidden') { setTimeout(run, 0); return; }   // (a hidden tab draws no frame)
    document.addEventListener('visibilitychange', run);
    requestAnimationFrame(() => setTimeout(run, 0));   // (the task after the first frame)
    setTimeout(run, 1000);   // (round 250: a frame that never comes, such as a window the system keeps from drawing, does not hold the work back for good)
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

  /** "07:42" */
  function formatDuration(ms) {
    const totalSeconds = Math.floor(ms / 1000);
    return String(Math.floor(totalSeconds / 60)).padStart(2, '0') + ':' + String(totalSeconds % 60).padStart(2, '0');
  }

  /** Time of day in 24-hour notation, whatever the computer's locale: "14:05", or "14:05:09" withSeconds. */
  function formatClockTime(date, withSeconds) {
    const two = number => String(number).padStart(2, '0');
    return two(date.getHours()) + ':' + two(date.getMinutes()) + (withSeconds ? ':' + two(date.getSeconds()) : '');
  }

  /** The day in year-month-day order, whatever the computer's locale: "2026-11-30". */
  function formatDay(date) {
    const two = number => String(number).padStart(2, '0');
    return date.getFullYear() + '-' + two(date.getMonth() + 1) + '-' + two(date.getDate());
  }

  /** A new element in `parent`, with a class and a text. */
  function addNode(parent, tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    parent.appendChild(node);
    return node;
  }

  /** `text` without accents ("Équipe" gives "Equipe"): the one folding core of every slug, search word and file name; `form` is the decomposition (NFD, or NFKD to fold look-alike forms too). */
  function foldAccents(text, form = 'NFD') { return String(text == null ? '' : text).normalize(form).replace(/\p{M}+/gu, ''); }

  /** The words of `text` joined by one dash: accents folded, lower case, every run of characters `keep` does not match one dash, no dash at either end; `keep` is the allowed set as a negated regex (default: ASCII letters and digits). */
  function slugWords(text, keep = /[^a-z0-9]+/g) { return foldAccents(text).toLowerCase().replace(keep, '-').replace(/^-|-$/g, ''); }

  /** A file-name slug of `text`: ASCII lower case, every run of other characters one dash, no dash at either end ("My Talk!" -> "my-talk"; "Équipe été" gives "equipe-ete", not "quipe-t"). */
  function fileSlug(text) { return slugWords(text); }

  /** The title every output shows: the page title of its own (not the untouched default "Presentation"), else the first heading's words, else `fallback`. */
  function outputTitle(pageTitle, heading, fallback) {
    const own = String(pageTitle || '').replace(/[ \t\r\n]+/g, ' ').trim();
    if (own && own !== 'Presentation') return own;
    return String(heading || '').replace(/[ \t\r\n]+/g, ' ').trim() || fallback || '';
  }

  /** The page title in the language the slides show: `shown` (the <title> as written into the page), or '' when the original <title> is the untouched default
      (round 250 S3: its translation, "Presentatie" or "Présentation", is no title of its own either: the first heading names the talk then). */
  function shownPageTitle(original, shown) { return outputTitle(original, '', '') ? String(shown || '').trim() : ''; }

  /** A short file-name stem that every system accepts: accents dropped, spaces and characters Windows forbids made dashes, at most `max` characters (cut at a dash), never a reserved name ("Café: Q1 / Q2" -> "Cafe-Q1-Q2"). */
  function fileStem(text, max = 40) {
    let stem = foldAccents(text, 'NFKD').replace(/[\\/:*?"<>|\u0000-\u001f\u007f\s]+/g, '-').replace(/[^\p{L}\p{N}._()-]+/gu, '-');
    stem = stem.replace(/-{2,}/g, '-').replace(/^[-.\s]+|[-.\s]+$/g, '');
    if (stem.length > max) { const cut = stem.slice(0, max), dash = cut.lastIndexOf('-'); stem = (dash > max / 2 ? cut.slice(0, dash) : cut).replace(/[-.\s]+$/, ''); }
    return /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i.test(stem) ? stem + '-' : stem;
  }

  /** The one rule for an output file's name start: `stem` (already made safe: fileStem, exportStem), "presentation" when empty, then each non-empty part after a dash ("Q1-talk", "subtitles" -> "Q1-talk-subtitles"). */
  function outputStem(stem, ...parts) { return [stem || 'presentation', ...parts.filter(Boolean)].join('-'); }

  /** The bytes a data: URL holds once decoded (base64: three bytes for four characters, less the padding; else the URL-decoded text). */
  function dataUrlBytes(dataUrl) {
    const text = String(dataUrl || ''), comma = text.indexOf(',');
    if (comma < 0) return 0;
    const body = text.slice(comma + 1);
    if (/;base64$/i.test(text.slice(0, comma))) { const clean = body.replace(/\s+/g, ''); return Math.max(0, Math.floor(clean.length * 3 / 4) - (clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0)); }
    try { return new TextEncoder().encode(decodeURIComponent(body)).length; } catch (error) { return body.length; }
  }

  /** The djb2 hash of `text` as an unsigned number; `stride` reads only every stride-th character (quicker for a long text). */
  function djb2(text, stride = 1) {
    let hash = 5381;
    for (let at = 0; at < text.length; at += stride) hash = ((hash * 33) ^ text.charCodeAt(at)) >>> 0;
    return hash;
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

  /** A CSS time of an element (a custom property such as --reveal-stagger: "130ms" or ".3s") in ms; NaN when it has none or no unit. */
  function cssTimeMs(element, name) {
    const value = getComputedStyle(element).getPropertyValue(name).trim();
    return /ms$/.test(value) ? parseFloat(value) : /s$/.test(value) ? parseFloat(value) * 1000 : NaN;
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
    unsaved: new Set(),  // the keys whose last write failed (blocked or full): their memory copy is the only one

    /** A saved value (parsed JSON), or null when there is none or storage is blocked. */
    read(key) {
      if (this.memory.has(key)) return JSON.parse(this.memory.get(key));   // newest value written here
      try {
        const raw = localStorage.getItem(key);
        return raw === null ? null : JSON.parse(raw);
      } catch (e) {
        return null;
      }
    },
    /** True when this browser keeps nothing (storage blocked, or full): settings and rehearsals then last until the page closes. */
    blocked() {
      if (this.unsaved.size) return true;   // (a full storage still takes the one-byte probe)
      try { localStorage.setItem('deck-storage-probe', '1'); localStorage.removeItem('deck-storage-probe'); return false; } catch (e) { return true; }
    },
    /** Drops the in-memory copy, so the next read sees what another window saved (never one that is not kept: it would be lost). */
    forget(key) { if (!this.unsaved.has(key)) this.memory.delete(key); },
    /** Saves a value (null removes it); kept in memory too, so it also works when storage is blocked. */
    write(key, value) {
      if (value === null) this.memory.delete(key);
      else this.memory.set(key, JSON.stringify(value));
      try {
        if (value === null) localStorage.removeItem(key);
        else localStorage.setItem(key, JSON.stringify(value));
        this.unsaved.delete(key);
      } catch (e) { if (value !== null) this.unsaved.add(key); }   // (storage blocked or full: the in-memory copy is used)
    },
  };

  /** The credits of pictures (data-credit) and icons (data-icon-credit) on `sceneList`, each once, in order: [{ text, slides: [index in sceneList …] }]. */
  function pictureCreditsOf(sceneList) {
    const found = new Map();
    sceneList.forEach((scene, index) => scene.querySelectorAll('[data-credit], [data-icon-credit]').forEach(element => {
      const text = (element.getAttribute('data-credit') || element.getAttribute('data-icon-credit') || '').trim();
      if (!text) return;
      if (!found.has(text)) found.set(text, []);
      if (!found.get(text).includes(index)) found.get(text).push(index);
    }));
    return Array.from(found, ([text, slides]) => ({ text, slides }));
  }
  /** A credit line as HTML: its web addresses become links. */
  function creditHtml(text) {
    return escapeHtml(text).replace(/https?:\/\/[^\s<>"]*[^\s<>".,;:)]/g, url => '<a href="' + url + '" target="_blank" rel="noopener noreferrer">' + url + '</a>');
  }

  /** A blob's data as a data: URL (a promise). */
  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(reader.error); reader.readAsDataURL(blob); });
  }

  /** True when `object` has `key` itself (not from its prototype, so "constructor" never counts). */
  function hasOwn(object, key) { return !!object && Object.prototype.hasOwnProperty.call(object, key); }

  /** JSON.parse that gives `fallback` instead of an error for missing or broken text. */
  function parseJsonOr(text, fallback) {
    try { return text ? JSON.parse(text) : fallback; } catch (e) { return fallback; }
  }
  /** Text made safe to put inside innerHTML. */
  function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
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

