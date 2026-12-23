//@ The unpack script: build.py puts it right after the packed style sheet (not a manifest part; see pack_code in build.py).
//@ uses: nothing (runs before the main script; hands the unpacked data blocks to it as the script element's deckUnpacked)
//@ where: shared
/* ==================== UNPACK ====================
   To keep this file small, build.py stores the style sheet and the MAIN SCRIPT packed (gzip, then base85), in pieces cut at the
   EDITOR-ONLY and PRESENTER-ONLY marks; the INTERFACE TEXTS are packed too (gzip, then base64). The project's src/ holds them as plain text.
   This script puts the style sheet back where it was at once, and runs the main script once the page is read (from a blob URL: compiled off the
   main thread). Nothing it adds is saved.
   The page stays hidden (and <html> aria-busy) until the main script has started: the hold goes in the same task that runs it, so no
   frame shows the bar or the stage before the script set them up. While it holds, a slow device sees the start-up ring of css/base.css turn in the middle: the same ring,
   with the same animations, goes on when the hold goes, so one loader shows from the first frame to the first slide (round 243). A damaged file, a browser that cannot unpack or run it, or no answer
   15 s after the page was read, shows ONE plain message (in English) instead of a blank page: "Still starting…" for no answer (usually a slow device), which a real
   failure replaces; a slow file that starts after all takes it away (round 245). Once the main script has loaded, its element keeps only a short marker, not the
   whole unpacked code (round 245: the page would hold it twice; originalTree and every copy drop the element anyway). */
(function () {
  var root = document.documentElement, failed = false, failedKind = '', ran = false;
  // what the file itself holds, noted while it is still being read: a browser extension adds its own attributes and elements after this (script-open.html drops them)
  root.deckReadAt = { names: root.getAttributeNames(), body: document.body ? document.body.getAttributeNames() : [], head: Array.prototype.slice.call(document.head.children) };
  var TEXTS = {
    slow: 'Still starting… This presentation is taking longer than usual to start. Wait a moment. If nothing changes, reload the page.',
    browser: 'This presentation cannot start in this browser. Open the file in Chrome or Edge 111 or later, Firefox 121 or later, or Safari 16.4 or later.',
    start: 'This presentation could not start. Reload the page. If it fails again, open an earlier copy of the file.',
    damaged: 'This presentation file is damaged and cannot start. Open an earlier copy of the file, or save it again from the editor.'
  };
  /** A plain message instead of a blank page, once: `kind` 'slow' (no answer yet; a later failure replaces it), 'browser' (this browser cannot unpack the file), 'start' (the script unpacked but stopped) or 'damaged' (the file is). */
  function fail(error, kind) {
    if (window.console) console[kind === 'slow' ? 'warn' : 'error'](error);
    if (failed && (failedKind !== 'slow' || kind === 'slow')) return;
    if (failed) { var up = document.querySelector('p[data-deck-unpacked][role="alert"]'); if (up) up.remove(); }   // (the slow note gives way to the real message)
    failed = true;
    failedKind = kind;
    var hold = document.querySelector('style[data-deck-hold]');
    if (hold) hold.remove();
    root.removeAttribute('aria-busy');
    var show = function () {
      var note = document.createElement('p');
      note.setAttribute('data-deck-unpacked', '');
      note.setAttribute('lang', 'en');
      note.setAttribute('role', 'alert');
      note.style.cssText = 'position: fixed; inset: 0; z-index: 2147483647; margin: 0; padding: 10vh 10vw; background: #fff; color: #111; font: 20px/1.5 system-ui, sans-serif;';
      note.textContent = TEXTS[kind] || TEXTS.browser;
      if (failed) document.body.appendChild(note);   // (not when the file started after all in the meantime)
    };
    if (document.body) show(); else document.addEventListener('DOMContentLoaded', show);
  }
  /** A rejected promise that says what failed: { error, kind } ('damaged' or 'browser', as fail takes it). */
  function failure(error, kind) {
    return Promise.reject({ error: error, kind: kind });
  }
  /** Shows the message for a rejection of failure() (any other error: the file is damaged). */
  function failWith(reason) {
    if (reason && reason.kind) fail(reason.error, reason.kind); else fail(reason, 'damaged');
  }
  if (typeof DecompressionStream !== 'function' || typeof Response !== 'function' || typeof Blob !== 'function' || !document.currentScript || !(window.CSS && CSS.supports && CSS.supports('selector(:has(a))'))) {   // (:has(): Firefox 121; the slides' style and the click steps need it)
    fail(new Error('This browser has no DecompressionStream or no :has().'), 'browser');
    return;
  }
  var hold = document.createElement('style');   // (the page stays hidden until its style sheet is in: no unstyled moment)
  hold.setAttribute('data-deck-unpacked', '');
  hold.setAttribute('data-deck-hold', '');
  hold.textContent = 'html { background: var(--color-background, #0b1a20); } body { display: none !important; }' +   // (display: none, so the page is not laid out either; the background is the deck's own once the first-paint script at the top of the stage has run, before the first frame)
    // the start-up ring of css/base.css while a slow device unpacks (its look, with grey until the style sheet gives the theme's colours): it fades in only after .7 s
    // (a quick start never shows it) and turns on the compositor (it keeps turning while the script is read). Its animations have the names and timing of
    // css/base.css, so when this style goes the browser keeps them running: no restart, no other shape, no empty frame; it is fixed and outside the page, so it moves nothing
    ' html::after { content: ""; position: fixed; z-index: 1000; left: 50%; top: 50%; width: 40px; height: 40px; margin-top: -20px; margin-left: -20px; box-sizing: border-box; border-radius: 50%; pointer-events: none;' +
    ' border-width: 2px; border-style: solid; border-color: color-mix(in srgb, var(--color-text, #808080) 14%, transparent); border-top-color: var(--color-accent, #808080); box-shadow: 0 0 28px color-mix(in srgb, var(--color-accent, #808080) 22%, transparent);' +
    ' will-change: rotate, opacity; animation-name: boot-in, boot-spin; animation-duration: var(--motion-slow, .5s), .9s; animation-delay: .7s, 0s; animation-timing-function: ease, linear; animation-iteration-count: 1, infinite; animation-fill-mode: backwards, none; }' +
    ' @keyframes boot-in { from { opacity: 0; } } @keyframes boot-spin { to { rotate: 360deg; } }';
  document.currentScript.after(hold);
  root.setAttribute('aria-busy', 'true');   // (a screen reader waits until the main script has shown the first slide; the main script's copy of the page drops it)

  /** The bytes of base64 text. */
  function fromBase64(text) {
    var binary = atob(text), bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }
  /** The bytes of base85 text (Python's b85 alphabet with "." for "<"): 5 letters hold 4 bytes, a short last group fewer. */
  function fromBase85(text) {
    var letters = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%&()*+-;.=>?@^_`{|}~', table = new Uint8Array(128);
    for (var i = 0; i < 85; i++) table[letters.charCodeAt(i)] = i;
    var full = Math.floor(text.length / 5), rest = text.length % 5, bytes = new Uint8Array(full * 4 + (rest ? rest - 1 : 0)), at = 0, value, k;
    for (i = 0; i < full * 5; i += 5) {
      value = (((table[text.charCodeAt(i)] * 85 + table[text.charCodeAt(i + 1)]) * 85 + table[text.charCodeAt(i + 2)]) * 85 + table[text.charCodeAt(i + 3)]) * 85 + table[text.charCodeAt(i + 4)];
      bytes[at++] = value / 16777216; bytes[at++] = value >>> 16; bytes[at++] = value >>> 8; bytes[at++] = value;
    }
    if (rest) {
      for (value = 0, k = 0; k < 5; k++) value = value * 85 + (k < rest ? table[text.charCodeAt(i + k)] : 84);
      for (k = 0; k < rest - 1; k++) bytes[at++] = value >>> (24 - 8 * k);
    }
    return bytes;
  }
  /** The text a packed element holds (a promise; never throws: an error is a rejected failure()); `asBlob`: as a Blob, never turned into a string (round 256: the main script goes to its blob URL as bytes). */
  function unpack(element, asBlob) {
    var bytes, gunzip;
    try {
      var text = element.textContent.replace(/\s+/g, '');
      bytes = element.type === 'application/x-gzip-base85' ? fromBase85(text) : fromBase64(text);
    } catch (error) { return failure(error, 'damaged'); }
    try { gunzip = new DecompressionStream('gzip'); } catch (error) { return failure(error, 'browser'); }   // (an extension or a policy that blocks it)
    try {
      var response = new Response(new Blob([bytes]).stream().pipeThrough(gunzip));
      return (asBlob ? response.blob() : response.text()).catch(function (error) { return failure(error, 'damaged'); });
    } catch (error) { return failure(error, 'damaged'); }
  }
  /** The texts of the packed elements `list` (a promise of a list; `asBlob`: of Blobs). */
  function unpackAll(list, asBlob) {
    return Promise.all(list.map(function (element) { return unpack(element, asBlob); }));
  }
  // the style sheet at once (the pieces are right in front of this script), so it is in while the rest of the page is read;
  // the main script and the interface texts once the page is read, then the script runs, after the style sheet.
  // Round 256: the editor's part (a piece between EDITOR-ONLY marks) is unpacked but held back: an empty <style> keeps its place in the order, and
  // this script element's deckEditorCss() fills it (the main script calls it when the editor comes near, addEditorStyles); a viewer's page is styled without it.
  var loader = document.currentScript, held = [];
  var cssPieces = Array.prototype.slice.call(document.querySelectorAll('script[data-pack="css"]'));
  /** True when a packed piece is the editor's (its EDITOR-ONLY-START mark right before it). */
  function editorPiece(element) {
    var before = element.previousSibling;
    return !!before && before.nodeType === 8 && /EDITOR-ONLY-START/.test(before.data);
  }
  loader.deckEditorCss = function () {   // (sync: the text is unpacked already; once)
    held.splice(0).forEach(function (item) { item.style.textContent = item.text; });
    return true;
  };
  var styled = unpackAll(cssPieces).then(function (texts) {
    var runs = [];   // (a style element per run of pieces, in their order: the cascade stays as one sheet's)
    cssPieces.forEach(function (piece, i) {
      var editorPart = editorPiece(piece), last = runs[runs.length - 1];
      if (last && last.editor === editorPart) last.text += texts[i]; else runs.push({ editor: editorPart, text: texts[i] });
    });
    runs.forEach(function (run) {
      var style = document.createElement('style');
      style.setAttribute('data-deck-unpacked', '');
      if (run.editor) { style.setAttribute('data-deck-editor-css', ''); held.push({ style: style, text: run.text }); } else style.textContent = run.text;
      cssPieces[0].before(style);
    });
  });
  styled.catch(failWith);
  var MARKER = '/* presentation-main.js: the unpacked main script ran from here; its text is not kept (shell/unpack.js). */';
  /** Runs the unpacked main script (`blobs`, its pieces as Blobs) right after `last` (its last packed piece), with the unpacked data blocks `unpacked`. It loads from a blob URL,
      so the browser compiles it off the main thread while the page waits (round 244: the first slide about 1 s sooner at 6x CPU); `inline` (or a
      browser that loads no blob script) runs it in place, as before. Its first statement takes the hold away, in the same task that runs it, so no
      frame shows the page before the script set it up. The page shows when the script marked its element deckStarted (end of its start-up), else the message.
      Round 256: the blob URL is made of the pieces' Blobs as they are (no string of the whole script in between); only the in-place run reads them as text. */
  function run(blobs, unpacked, last, inline) {
    var script = document.createElement('script'), url = '', begun = false;
    script.setAttribute('data-deck-unpacked', '');
    script.deckUnpacked = unpacked;   // (dataBlocks reads the unpacked blocks from here)
    var thrown = null, listen = function (event) {   // (an error while the script starts is the script's; before it begins, only one in its own file: a syntax error)
      if (begun || inline || (url && event.filename === url) || /presentation-main\.js$/.test(event.filename || '')) thrown = thrown || event.error || new Error(event.message);
    };
    script.deckRun = function () { begun = true; hold.remove(); };
    var done = false, finish = function () {   // (once: load, or the in-place run)
      if (done) return;
      done = true;
      window.removeEventListener('error', listen);
      script.text = MARKER;   // (run already: a new text never runs again; the page no longer holds the whole code next to its blob)
      if (url) URL.revokeObjectURL(url);
      if (script.deckStarted) { clearSlow(); root.removeAttribute('aria-busy'); return; }
      fail(thrown || new Error('The main script did not finish its start-up.'), 'start');   // (the code unpacked whole and this browser can unpack: the script stopped on its own)
    };
    window.addEventListener('error', listen);
    var head = 'document.currentScript.deckRun();', tail = '\n//# sourceURL=presentation-main.js\n';   // (the sourceURL: the browser's developer tools name it)
    if (!inline) {
      try { url = URL.createObjectURL(new Blob([head].concat(blobs, [tail]), { type: 'text/javascript' })); } catch (error) { url = ''; }
    }
    if (!url) {   // (runs at once; an error in it is reported to the window, not thrown here; finish then keeps only the marker)
      new Blob(blobs).text().then(function (code) { script.text = head + code + tail; last.after(script); finish(); }, function (error) { window.removeEventListener('error', listen); fail(error, 'damaged'); });
      return;
    }
    script.text = MARKER;   // (the browser runs the blob; the element never holds the code)
    script.src = url;
    script.onload = finish;
    script.onerror = function () { done = true; window.removeEventListener('error', listen); URL.revokeObjectURL(url); script.remove(); run(blobs, unpacked, last, true); };   // (a policy or browser that loads no blob script: in place, as before; it never loaded, so it never runs twice)
    last.after(script);
    setTimeout(function () { if (!done) fail(new Error('The main script did not load within 15 s.'), 'slow'); }, 15000);   // (neither load nor error: "Still starting…", never a blank page; round 246: a slow device's script may still start (14 s at 20x CPU), which takes it away in finish, and a real failure replaces it)
  }
  /** Takes away the 15 s message of a slow start (the file started after all). */
  function clearSlow() {
    var slow = failed && document.querySelector('p[data-deck-unpacked][role="alert"]');
    if (slow) { failed = false; failedKind = ''; slow.remove(); }
  }
  /** Starts loading the font faces the first slide's words use (round 283), while the main script unpacks and compiles: the text is then not held back by a font that decodes only after the page is shown. It changes no style: the same faces load, sooner; any trouble is ignored. */
  function preloadFonts() {
    try {
      if (!document.fonts || typeof document.fonts.load !== 'function') return;
      var hash = decodeURIComponent((location.hash || '').slice(1)), scenes = document.querySelectorAll('section.scene');
      var scene = hash && /^[\w-]+$/.test(hash) ? document.querySelector('section.scene[data-name="' + hash + '"]') : null;
      var found = {}, list = [document.body], all = (scene || scenes[0] || document.body).querySelectorAll('*');
      for (var i = 0; i < all.length && i < 150; i++) list.push(all[i]);
      list.forEach(function (element) {
        var style = getComputedStyle(element), text = '';
        for (var n = element.firstChild; n; n = n.nextSibling) if (n.nodeType === 3) text += n.data;
        text = text.trim();
        if (!text && element !== document.body) return;
        var spec = style.fontStyle + ' ' + style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
        if (!found[spec]) found[spec] = '';
        if (found[spec].length < 400) found[spec] += text;
      });
      Object.keys(found).slice(0, 12).forEach(function (spec) {
        document.fonts.load(spec, found[spec] || 'A').catch(function () {});
      });
    } catch (error) { /* only a head start: the page loads its fonts as it always did */ }
  }
  /** Unpacks the main script and the interface texts, then runs the script (any error ends in the message, never a blank page). */
  function start() {
    setTimeout(function () { if (!ran) fail(new Error('The presentation did not start within 15 s of the page being read.'), 'slow'); }, 15000);   // (a decoder that has not answered yet, usually a slow device: "Still starting…", never a blank page; a big file that is slow to read is not counted)
    try {
      styled.then(preloadFonts, function () {});   // (once the style sheet is in: the faces are those it gives the first slide)
      var jsPieces = Array.prototype.slice.call(document.querySelectorAll('script[data-pack="js"]'));
      var blocks = Array.prototype.slice.call(document.querySelectorAll('script#deckUiTexts[type="application/x-gzip-base64"]'));
      // damaged interface texts never stop the talk: the block stays as it is, and the page reports it (round 20 review)
      var texts = Promise.all(blocks.map(function (element) { return unpack(element).catch(function (reason) { if (window.console) console.error(reason && reason.error || reason); return null; }); }));
      Promise.all([unpackAll(jsPieces, true), texts, styled]).then(function (done) {
        if (!jsPieces.length) { ran = true; hold.remove(); root.removeAttribute('aria-busy'); return; }
        var unpacked = new Map();
        blocks.forEach(function (element, i) { if (done[1][i] !== null) unpacked.set(element.textContent, done[1][i]); });
        ran = true;
        clearSlow();   // (the 15 s message of a slow unpack: it goes on; a load that stalls after this gets run's own message)
        if (failed) return;
        run(done[0], unpacked, jsPieces[jsPieces.length - 1]);
      }).catch(failWith);
    } catch (error) { failWith(error); }
  }
  document.addEventListener('DOMContentLoaded', start);
})();
