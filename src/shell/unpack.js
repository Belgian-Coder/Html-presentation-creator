//@ The unpack script: build.py puts it right after the packed style sheet (not a manifest part; see pack_code in build.py).
//@ uses: nothing (runs before the main script; hands the unpacked data blocks to it as the script element's deckUnpacked)
//@ where: shared
/* ==================== UNPACK ====================
   To keep this file small, build.py stores the style sheet and the MAIN SCRIPT packed (gzip, then base85), in pieces cut at the
   EDITOR-ONLY and PRESENTER-ONLY marks; the INTERFACE TEXTS are packed too (gzip, then base64). The project's src/ holds them as plain text.
   This script puts the style sheet back where it was at once, and runs the main script once the page is read. Nothing it adds is saved. */
(function () {
  /** A plain message instead of a blank page when this browser cannot unpack the file. */
  function fail(error) {
    if (window.console) console.error(error);
    var hold = document.querySelector('style[data-deck-hold]');
    if (hold) hold.remove();
    var note = document.createElement('p');
    note.setAttribute('data-deck-unpacked', '');
    note.style.cssText = 'position: fixed; inset: 0; z-index: 2147483647; margin: 0; padding: 10vh 10vw; background: #fff; color: #111; font: 20px/1.5 system-ui, sans-serif;';
    note.textContent = 'This presentation cannot start in this browser. Open the file in a current version of Chrome, Edge, Safari or Firefox.';
    document.body.appendChild(note);
  }
  if (typeof DecompressionStream !== 'function' || typeof Response !== 'function' || typeof Blob !== 'function' || !document.currentScript) {
    document.addEventListener('DOMContentLoaded', function () { fail(new Error('This browser has no DecompressionStream.')); });
    return;
  }
  var hold = document.createElement('style');   // (the page stays hidden until its style sheet is in: no unstyled moment)
  hold.setAttribute('data-deck-unpacked', '');
  hold.setAttribute('data-deck-hold', '');
  hold.textContent = 'html { background: var(--color-background, #0b1a20); } body { display: none !important; }';   // (display: none, so the unstyled page is not laid out either)
  document.currentScript.after(hold);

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
  /** The text a packed element holds (a promise). */
  function unpack(element) {
    var text = element.textContent.replace(/\s+/g, '');
    var bytes = element.type === 'application/x-gzip-base85' ? fromBase85(text) : fromBase64(text);
    return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  }
  /** The text of the packed pieces `list`, joined (a promise). */
  function joined(list) {
    return Promise.all(list.map(unpack)).then(function (texts) { return texts.join(''); });
  }
  // the style sheet at once (the pieces are right in front of this script), so it is in while the rest of the page is read;
  // the main script and the interface texts once the page is read, then the script runs, after the style sheet
  var cssPieces = Array.prototype.slice.call(document.querySelectorAll('script[data-pack="css"]'));
  var styled = joined(cssPieces).then(function (css) {
    if (cssPieces.length) {
      var style = document.createElement('style');
      style.setAttribute('data-deck-unpacked', '');
      style.textContent = css;
      cssPieces[0].before(style);
    }
    hold.remove();
  });
  styled.catch(fail);
  /** Unpacks the main script and the interface texts, then runs the script. */
  function start() {
    var jsPieces = Array.prototype.slice.call(document.querySelectorAll('script[data-pack="js"]'));
    var blocks = Array.prototype.slice.call(document.querySelectorAll('script#deckUiTexts[type="application/x-gzip-base64"]'));
    Promise.all([joined(jsPieces), Promise.all(blocks.map(unpack)), styled]).then(function (done) {
      if (!jsPieces.length) return;
      var unpacked = new Map();
      blocks.forEach(function (element, i) { unpacked.set(element.textContent, done[1][i]); });
      var script = document.createElement('script');
      script.setAttribute('data-deck-unpacked', '');
      script.deckUnpacked = unpacked;   // (dataBlocks reads the unpacked blocks from here)
      script.textContent = done[0];
      jsPieces[jsPieces.length - 1].after(script);
    }).catch(fail);
  }
  document.addEventListener('DOMContentLoaded', start);
})();
