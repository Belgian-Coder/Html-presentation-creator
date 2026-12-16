//@ Section 1b: dataBlocks, the one rule of the JSON data blocks: a block that cannot be read is named once, the page runs on safe defaults, every save writes its own text back.
//@ uses: parseJsonOr, isPackedJsonText, ui, showToast, sync (from 03-helpers, 04-texts, 03c-interface, 05-sync, 03-helpers-data)
//@ where: shared
  /* ---- The JSON data blocks ----
     A block that cannot be read (a missing quote, an extra comma, a hand edit gone wrong) must never cost its data. ONE rule for all of them:
     at start-up one toast names it; the page reads a safe default instead (for the one-entry-per-line blocks, ASSETS and INTERFACE TEXTS:
     the lines that can still be read); and every save, copy and draft writes that block's text back exactly as it was in the file
     (editor.buildCopy, serialize and buildPresentationCopy ask `dataBlocks`). deck.py validate reports such a block as an error. */
  const DATA_BLOCK_IDS = ['deckAssets', 'deckUiTexts', 'deckSlideTexts', 'deckThemes', 'deckAnimations', 'deckTextStyles', 'deckTables', 'deckBlocks'];
  /** The names of the blocks as the file's banners and the toast call them. */
  const DATA_BLOCK_NAMES = { deckAssets: 'ASSETS', deckUiTexts: 'INTERFACE TEXTS', deckSlideTexts: 'SLIDE TEXTS', deckThemes: 'THEMES', deckAnimations: 'ANIMATIONS', deckTextStyles: 'TEXT STYLES', deckTables: 'Data tables', deckBlocks: 'Reusable blocks' };
  /** The blocks written one "name": "text" entry per line: a broken one still gives the lines that can be read. */
  const DATA_BLOCK_LINES = ['deckAssets', 'deckUiTexts'];

  /** The "key": "text" entries of the lines of `text` that can be read on their own ({} when none). */
  function salvageJsonLines(text) {
    const found = {};
    String(text).split('\n').forEach(line => {
      const entry = /^\s*("(?:[^"\\\n]|\\.)*"\s*:\s*"(?:[^"\\\n]|\\.)*")\s*,?\s*$/.exec(line);
      if (entry) Object.assign(found, parseJsonOr('{' + entry[1] + '}', {}));
    });
    return found;
  }

  const dataBlocks = {
    checked: new Map(),       // id -> { text, ok, value }: the last text read of each block, so megabytes are parsed once
    kept: new WeakMap(),      // a document (the editor's model) -> the broken blocks it had when it was opened (id -> text)
    unpacked: (typeof document !== 'undefined' && document.currentScript && document.currentScript.deckUnpacked) || new Map(),   // a file build.py packed: the blocks the unpack script (shell/unpack.js) unpacked before it ran this script (packed text -> text)

    /** Reads a block's text: { ok, value }; ok is false when there is text that is not a JSON object (an empty block is fine: value null). */
    parse(id, text) {
      const last = this.checked.get(id);
      if (last && last.text === text) return last;
      let value = null, ok = true;
      if (text && text.trim()) {
        try { value = JSON.parse(text); } catch (error) { ok = false; }
        if (ok && (!value || typeof value !== 'object' || Array.isArray(value))) { ok = false; value = null; }
        if (!ok && DATA_BLOCK_LINES.includes(id)) value = salvageJsonLines(text);
      }
      const result = { text, ok, value };
      this.checked.set(id, result);
      return result;
    },
    /** The text of block `id` in `documentNode` (this page when left out), or null when it is not there; a block that build.py packed, as the unpack script unpacked it. */
    textOf(id, documentNode) {
      const block = (documentNode || document).getElementById(id), text = block ? block.textContent : null;
      return text && this.unpacked.size && isPackedJsonText(text) && this.unpacked.has(text) ? this.unpacked.get(text) : text;
    },
    /** What block `id` holds (an object), or `fallback` when it is missing, empty or cannot be read (ASSETS and INTERFACE TEXTS: the lines that can). */
    read(id, fallback, documentNode) {
      const text = this.textOf(id, documentNode);
      if (text === null) return fallback;
      const { ok, value } = this.parse(id, text);
      return value && (ok || Object.keys(value).length) ? value : fallback;
    },
    /** True unless block `id` of `documentNode` has text that cannot be read. */
    readable(id, documentNode) {
      const text = this.textOf(id, documentNode);
      return text === null || this.parse(id, text).ok;
    },
    /** The blocks of `documentNode` that cannot be read: Map id -> their text as it is. */
    brokenIn(documentNode) {
      const broken = new Map();
      DATA_BLOCK_IDS.forEach(id => { if (!this.readable(id, documentNode)) broken.set(id, this.textOf(id, documentNode)); });
      return broken;
    },
    /** Notes the broken blocks of a document as it was opened (the editor's model), so a later change of such a block never replaces its text on save. */
    remember(documentNode) {
      if (!this.kept.has(documentNode)) this.kept.set(documentNode, this.brokenIn(documentNode));
      return this.kept.get(documentNode);
    },
    /** The broken blocks to write back for `documentNode`: those it had when it was opened (remember), else those it has now. */
    keptFor(documentNode) { return this.kept.get(documentNode) || this.brokenIn(documentNode); },
    /** Writes each broken block's own text back into `copy` (`skip`: ids the caller puts back itself, such as a block held out as a marker). */
    restore(copy, broken, skip) {
      broken.forEach((text, id) => {
        const block = copy.getElementById(id);
        if (block && !(skip && skip.includes(id))) block.textContent = text;
      });
    },
    /** Start-up: one toast naming the blocks of this page that cannot be read (not in the audience or an extra window). */
    warn() {
      const names = Array.from(this.brokenIn(document).keys()).map(id => DATA_BLOCK_NAMES[id]);
      names.forEach(name => console.warn('The ' + name + ' block cannot be read (not valid JSON): the page runs without it and every save keeps its text as it is.'));
      if (!names.length || sync.isAudience || sync.view) return;
      const message = ui('toast.dataBlockBroken', { names: names.join(', ') });
      showToast(message === 'toast.dataBlockBroken' ? 'This file has a part that cannot be read: ' + names.join(', ') + '. The presentation runs without it, and Save keeps that part as it is.' : message);   // (the interface texts themselves may be the broken part)
    },
  };
