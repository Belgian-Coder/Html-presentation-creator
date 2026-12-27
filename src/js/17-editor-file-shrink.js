//@ Section 17: fileShrink, File › Make this file smaller…: one window with every picture that can be saved smaller, the files nothing uses, the video and sound that stay and the fonts, sizes before and after, one undo step; copyThemeOnly and packedTextsOf (lean copies for others).
//@ uses: fontNamesIn, dataBlocks, root, DECK_ID, storage, mediaInventory, mediaShrink, pictureOptimiser, editor, editorCanvas, escapeHtml, showToast, hasOwn, writeAssetsOf, ui, CONFIG, runSafely, isDarkColor (from 13-copy-policy, 01b-data-blocks, 02-state, 17-editor-links-media, 17-editor-shrink, 17-editor-picture-optimise, 17-editor-core-editor, 18-editor-canvas, 03-helpers, 03c-interface, 15-images, 04-texts, 01-config, 13-themes)
//@ where: editor-only
  /* ---- File › Make this file smaller… ----
     The pictures already in the deck are saved the way a new picture is (pictureOptimiser: at most 2560 px, 3840 for a background or a
     slide-wide picture, WebP, AVIF or PNG, the original when that is not smaller; an SVG is cleaned). The window says the file's size and
     what it is made of, lists each picture with its size before and after, then the files nothing uses (Save drops them anyway; here they
     go at once), then video and sound with their sizes (they are never changed). Make smaller writes everything as ONE undo step; with
     nothing to make smaller it is not shown and Done is the one way out. */
  const EDITOR_BLOCKS = /^(deckIconLibrary|deckStarters|deckSampleWords|deckAiSkill|slideTemplates)$/;   // the data blocks and layouts only the editor reads (a copy without it leaves them out)

  /** The elements of `model` between EDITOR-ONLY-START and EDITOR-ONLY-END comments (a Set; walks the nodes in order). */
  function editorOnlyParts(model) {
    const found = new Set();
    let depth = 0;
    const walk = node => {
      for (const child of Array.from(node.childNodes || [])) {
        if (child.nodeType === 8) { if (/EDITOR-ONLY-START/.test(child.data)) depth++; else if (/EDITOR-ONLY-END/.test(child.data)) depth = Math.max(0, depth - 1); }
        else if (child.nodeType === 1) { if (depth) found.add(child); if (child.localName !== 'section') walk(child); }   // (a slide holds no packed code: its insides are skipped)
      }
    };
    walk(model);
    return found;
  }

  /** The characters each font family takes in a fonts style sheet: { family: size } (pure). */
  function fontSizesOf(cssText) {
    const sizes = {};
    (String(cssText).match(/@font-face\s*\{[^}]*\}/g) || []).forEach(rule => { const family = (rule.match(/font-family:\s*'([^']+)'/) || [])[1]; if (family) sizes[family] = (sizes[family] || 0) + rule.length; });
    return sizes;
  }
  /** The font families the theme on screen names (its display, numbers, body and code fonts), and with "Match the system" those of both its themes. */
  function themeFontNames() {
    const theme = getComputedStyle(root), auto = colorSettings.auto();
    const others = auto ? [auto.light, auto.dark].map(name => themeLibrary.colorsOf(name) || {}) : [];
    return ['--font-display', '--font-numbers', '--font-body', '--font-mono'].flatMap(token => [theme.getPropertyValue(token), ...others.map(colors => colors[token] || '')].join(',').split(',')).map(name => name.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean);
  }

  /** Round 293: the fonts block of `model` with only the fonts this file names (the theme on screen, the slides, the text styles, the custom code, Easy reading's): { css, before, after } in characters (pure on the model and the theme on screen). */
  function fontsWithoutUnusedThemes(model) {
    const block = model.getElementById('deckFonts'), css = block ? block.textContent : '';
    const text = id => (model.getElementById(id) || {}).outerHTML || '';
    const named = fontNamesIn(themeFontNames().join(',') + ',' + text('deck') + ',' + text('deckTextStyles') + ',' + text('deckCustomCss') + ',' +
      ['deckBlocks', 'deckCustomJs', 'deckAnimations', 'slideTemplates'].map(text).join(','));   // (a reusable block or own code puts its font on a slide later)
    ['Red Hat Display', 'Red Hat Text', 'Red Hat Mono', 'Bricolage Grotesque', 'Instrument Sans', 'JetBrains Mono', 'KeyArrows'].forEach(name => named.add(name));   // (Easy reading's fonts, and the style sheet's own: a theme without fonts shows these)
    const kept = css.replace(/@font-face\s*\{[^}]*\}\s*/g, rule => { const family = (rule.match(/font-family:\s*'([^']+)'/) || [])[1]; return !family || named.has(family) ? rule : ''; });
    return { css: kept, before: css.length, after: kept.length };
  }

  /** Whether a copy for others (no editor: audience, view-only, narrated, review) keeps only the theme on screen and its fonts: on unless switched off in this browser (File › Make this file smaller…, Share and export). */
  const copyThemeOnly = {
    key() { return DECK_ID + '-deck.copyThemeOnly'; },
    on() { return storage.read(this.key()) !== false; },
    set(on) { storage.write(this.key(), !!on); },
  };

  /** Round 255 (Carbon): the themes a copy for others keeps of `themes` (name to tokens): the active one, one of the other kind (light for a dark one, dark for a light one: "Light" or "Dark" first, so Light, Dark and Auto in the copy each have a theme) and High contrast (Easy reading). */
  function copyThemeNames(themes, active) {
    const dark = name => { const theme = themes[name], colour = theme && typeof theme === 'object' ? theme['--color-background'] : ''; return /^#[0-9a-f]{6}$/i.test(String(colour || '')) ? isDarkColor(colour) : name !== 'Light'; };
    const want = !dark(active), names = Object.keys(themes).filter(name => name !== 'High contrast' && themes[name] && typeof themes[name] === 'object' && !Array.isArray(themes[name]));
    const other = names.find(name => name === (want ? 'Dark' : 'Light')) || names.find(name => name !== active && dark(name) === want);
    return [active, other, 'High contrast'].filter((name, at, all) => name && hasOwn(themes, name) && all.indexOf(name) === at);
  }
  /** Leaves only the active theme, one of the other kind (copyThemeNames) and High contrast (for Settings › Easy reading) in the THEMES block of `copy` (a copy for others: Settings › Look offers those, and usedFontFaces then keeps only their fonts); a block that cannot be read stays as it is. Gives the number of themes taken out. */
  function keepActiveThemeOnly(copy) {
    const block = copy.getElementById('deckThemes'), data = block && dataBlocks.readable('deckThemes', copy) ? dataBlocks.read('deckThemes', null, copy) : null;
    if (!data || !data.themes || typeof data.active !== 'string' || !hasOwn(data.themes, data.active)) return 0;
    const themes = {};
    copyThemeNames(data.themes, data.active).forEach(name => { themes[name] = data.themes[name]; });   // (Easy reading switches to High contrast: it stays in every copy; round 255: Light, Dark and Auto each find a theme)
    block.textContent = '\n' + JSON.stringify({ active: data.active, themes }, null, 2).replace(/</g, '\\u003c') + '\n';
    return Object.keys(data.themes).length - Object.keys(themes).length;
  }

  /** Locate a real data block without parsing megabytes of assets into a second document. */
  function fileBlockAt(html, id) {
    // Skip comments, quoted attributes and raw text before counting nested layouts and slides.
    const tag = /<!--[\s\S]*?-->|<(\/?)([a-z][\w:-]*)(?=[\s/>])(?:[^>"']|"[^"]*"|'[^']*')*>/gi;
    const target = new RegExp('\\sid="' + id + '"');
    let depth = 0, match;
    while ((match = tag.exec(html))) {
      if (!match[2]) continue;
      const name = match[2].toLowerCase();
      if (name === 'template' || name === 'section') depth = Math.max(0, depth + (match[1] ? -1 : 1));
      if (match[1] || !/^(script|style|xmp|textarea|title|iframe|noembed|noframes)$/.test(name)) continue;
      if (!depth && (name === 'script' || name === 'style') && target.test(match[0])) return match.index;
      const end = new RegExp('</' + name + '\\s*>', 'ig');
      end.lastIndex = tag.lastIndex;
      if (!end.exec(html)) break;
      tag.lastIndex = end.lastIndex;
    }
    return -1;
  }

  /** `html` with its interface texts packed (gzip, then base64) when they are plain, as build.py packs them: a copy for others then weighs about 125 kB less (a promise; the html as it was when the browser cannot pack). */
  async function packedTextsOf(html) {
    const at = fileBlockAt(html, 'deckUiTexts');
    const block = at >= 0 && /^<script\b([^>]*)>([\s\S]*?)<\/script>/.exec(html.slice(at));
    if (!block || !/type="application\/json"/.test(block[1]) || typeof CompressionStream !== 'function') return html;
    try {
      const bytes = new Uint8Array(await new Response(new Blob([block[2]]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
      let binary = '';
      for (let at = 0; at < bytes.length; at += 32768) binary += String.fromCharCode.apply(null, bytes.subarray(at, at + 32768));
      const tag = '<script' + block[1].replace('type="application/json"', 'type="application/x-gzip-base64"') + '>' + btoa(binary) + '<\/script>';
      return html.slice(0, at) + tag + html.slice(at + block[0].length);
    } catch (error) { return html; }   // (plain texts work as well: only bigger)
  }

  const fileShrink = {
    MIN_PICTURE: 20000,   // a picture of fewer characters in the file is not listed (a small icon)
    MIN_SVG: 3000,        // an SVG of fewer characters is not listed
    round: 0,             // counts the times the window was drawn, so an old calculation stops
    grid: null,           // the window's content while it is open
    items: [],            // [{ name, kind: 'picture' | 'unused' | 'media', size, type }]
    results: new Map(),   // picture name -> { after, from, to } | { stays } | { failed }
    source: {},           // the pictures' files as they are now: name -> data URL
    parts: null,          // what the file is made of (partsOf), for the line under the note

    /** What the window lists, from a scan: [{ name, kind, size, type }] biggest first inside each kind (pure on the scan). `blocksRead` false:
        the block masters could not be read, so a file only they use looks unused; no file is listed as unused then (Save keeps them all too). */
    listOf(scan, blocksRead = true) {
      const { assets, uses } = scan;
      return Object.keys(assets).map(name => {
        const data = String(assets[name]), use = uses.get(name), { kind, format } = mediaInventory.kindOf(data);
        if (!use || /^data:text\/vtt/i.test(data)) return null;
        if (mediaInventory.isUnused(use)) return blocksRead ? { name, kind: 'unused', size: data.length, type: format } : null;
        if (kind === 'video' || kind === 'audio') return { name, kind: 'media', size: data.length, type: format };
        if (kind !== 'image' || use.templates || use.elsewhere) return null;   // (one a layout also names: its old file would stay, so the file would grow)
        const isSvg = /^data:image\/svg/i.test(data);
        if (data.length < (isSvg ? this.MIN_SVG : this.MIN_PICTURE) || (!isSvg && !pictureOptimiser.RASTER.test(mediaShrink.mimeOf(data)))) return null;
        return { name, kind: 'picture', size: data.length, type: format };
      }).filter(Boolean).sort((a, b) => b.size - a.size);
    },
    /** The totals for the results so far: { before, after, count (the files that change), waiting (the pictures not worked out yet) }. */
    totals(items, results) {
      let before = 0, after = 0, count = 0, waiting = 0;
      items.forEach(item => {
        if (item.kind === 'unused') { before += item.size; count++; return; }
        if (item.kind !== 'picture') return;
        const result = results.get(item.name);
        if (!result) { waiting++; return; }
        if (result.after) { before += item.size; after += result.after.length; count++; }
      });
      return { before, after, count, waiting };
    },

    /** What the file is made of, in characters as Save writes them: { fonts, code (the style sheet and program that every copy keeps), editor (the editor's program, layouts, icons, starters, sample words and AI guide:
        a copy for the audience leaves them out), texts (interface texts), pictures, media (video and sound) } (pure on `model` and its `assets`; `unused`: the names of the files Save leaves out, which are not counted). */
    partsOf(model, assets, unused = new Set()) {
      const textOf = element => (!element ? 0 : element.localName === 'template' ? (element.innerHTML || '').length : element.textContent.length);
      const parts = { fonts: textOf(model.getElementById('deckFonts')), code: 0, editor: 0, texts: textOf(model.getElementById('deckUiTexts')), pictures: 0, media: 0 };
      const editorOnly = editorOnlyParts(model);
      model.querySelectorAll('script, style, template').forEach(element => {
        if (editorOnly.has(element) || EDITOR_BLOCKS.test(element.id)) parts.editor += textOf(element);   // (between the EDITOR-ONLY marks, or a block only the editor reads)
        else if (element.localName !== 'template' && (!element.id || /^deck(Custom|Css)/i.test(element.id))) parts.code += textOf(element);   // (the packed pieces, the start-up scripts and the user's own code; data blocks have an id)
      });
      Object.keys(assets).filter(name => !unused.has(name)).forEach(name => { const data = String(assets[name]); parts[/^data:image\//i.test(data) ? 'pictures' : 'media'] += data.length; });
      return parts;
    },
    /** The names of the files Save leaves out (nothing uses them; none when the block masters cannot be read: Save keeps them all then) (pure on the scan). */
    droppedOf(scan, blocksRead = true) {
      if (!blocksRead) return new Set();
      return new Set(Object.keys(scan.assets).filter(name => { const use = scan.uses.get(name); return use ? mediaInventory.isUnused(use) : !/^data:text\/vtt/i.test(String(scan.assets[name])); }));
    },
    /** The line under the note: the file's size when saved (`total`, null while it is worked out) and its parts (partsOf), each in MB. */
    partsText(parts, total) {
      const size = value => mediaInventory.megabytes(Math.max(0, value));
      const known = parts.fonts + parts.code + (parts.editor || 0) + parts.texts + parts.pictures + parts.media;
      return ui('shrinkFile.parts', { total: total ? size(total) : '…', fonts: size(parts.fonts), code: size(parts.code), editor: size(parts.editor || 0), texts: size(parts.texts), pictures: size(parts.pictures), media: size(parts.media), rest: total ? size(total - known) : '…' });
    },
    /** True when the model's picture element `img` fills its slide (a bleed or full frame, or 90% of the slide wide or more): kept up to 3840 px, as editorCanvas.fillsSlide keeps a new one. */
    fillsSlideIn(img) {
      for (let node = img; node && !node.matches('section.scene'); node = node.parentElement) {
        if (/(^|\s)is-(bleed|full)(\s|$)/.test(node.getAttribute('class') || '')) return true;
        const width = /(?:^|;)\s*width:\s*([\d.]+)(%|px)/.exec(node.getAttribute('style') || '');
        if (width && Number(width[1]) >= (width[2] === '%' ? 90 : CONFIG.stage.width * 0.9)) return true;
      }
      return false;
    },
    /** True when the picture `name` is a slide's background or a slide-wide picture somewhere in `model`. */
    fills(model, name) {
      const quoted = CSS.escape(name);
      return !!model.querySelector('[data-asset-background="' + quoted + '"]') || Array.from(model.querySelectorAll('img[data-asset="' + quoted + '"]')).some(img => this.fillsSlideIn(img));
    },

    /** Opens the window and works the pictures out. */
    open() {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('shrinkFile.title'), { done: true, icon: 'image' });
      this.grid = dialog.querySelector('.editor-template-grid');
      this.start();
      if (!editorTouch.on) dialog.querySelector('[data-action="close-dialog"]').focus({ preventScroll: true });   // (the keyboard starts on Done, not on the switch of copies that is a saved setting)
    },
    /** True while the window is open. */
    isShown() { return !!this.grid && this.grid.isConnected && !!this.grid.querySelector('.shrink-file-box') && !this.grid.closest('.editor-dialog').hidden; },
    /** Scans the file, draws the list and starts the calculation. */
    start() {
      const scan = mediaInventory.scan();
      this.items = this.listOf(scan, this.blocksRead());
      this.parts = this.partsOf(editor.model, scan.assets, this.droppedOf(scan, this.blocksRead()));
      this.results = new Map();
      this.source = Object.fromEntries(this.items.filter(item => item.kind === 'picture').map(item => [item.name, scan.assets[item.name]]));
      this.draw();
      this.calculate();
    },
    /** True when the block masters could be read (pruneAssetsOf keeps every file when they cannot). */
    blocksRead() { return dataBlocks.readable('deckBlocks', editor.model); },
    /** One section of the list: a heading and its rows ('' when there are none). */
    sectionHtml(kind, titleKey) {
      const rows = this.items.filter(item => item.kind === kind);
      if (!rows.length) return '';
      return '<section class="shrink-file-section"><h3>' + escapeHtml(ui(titleKey, { count: rows.length })) + '</h3><ul class="media-shrink-list">' +
        rows.map(item => '<li data-name="' + escapeHtml(item.name) + '" data-kind="' + kind + '"><b class="media-name">' + escapeHtml(item.name) + '</b><span class="shrink-size"></span><small class="shrink-detail"></small></li>').join('') + '</ul></section>';
    },
    /** Draws the window: the note, the three sections, the total and the buttons. */
    draw() {
      const any = this.items.length > 0;
      const apply = '<div class="editor-buttons"><button type="button" class="shrink-file-apply is-primary" disabled>' + escapeHtml(ui('shrinkFile.apply')) + '</button></div>';
      this.grid.innerHTML = '<div class="media-shrink-box shrink-file-box">' +
        (this.blocksRead() ? '' : '<p class="editor-note is-warning">' + escapeHtml(ui('media.blocksUnread')) + '</p>') +
        // (the result and its button first; what makes up the file and how pictures are saved come after it)
        (any ? '<p class="media-shrink-total" role="status" aria-live="polite"></p>' + apply : '<p class="editor-note">' + escapeHtml(ui('shrinkFile.none')) + '</p>') + this.dropFontsHtml() +
        '<p class="editor-note shrink-file-parts">' + escapeHtml(this.partsText(this.parts, null)) + '</p><p class="editor-note is-tip">' + escapeHtml(ui('shrinkFile.note')) + '</p>' +
        this.sectionHtml('picture', 'shrinkFile.secPictures') + this.sectionHtml('unused', 'shrinkFile.secUnused') + this.sectionHtml('media', 'shrinkFile.secMedia') + this.fontsHtml() +
        (any ? '' : apply) + '</div>';
      const box = this.grid.querySelector('.shrink-file-box');
      box.addEventListener('click', event => { if (event.target.closest('.shrink-file-apply')) this.apply(); else if (event.target.closest('.shrink-fonts-drop')) this.dropFonts(); });
      box.addEventListener('change', event => { if (event.target.matches('.shrink-theme-only')) copyThemeOnly.set(event.target.checked); });   // (a setting of this browser, not an edit: no undo step)
      this.paint();
      setTimeout(() => {   // the file's size as Save writes it, worked out just after the window shows (as the media window does)
        const line = box.isConnected && box.querySelector('.shrink-file-parts');
        if (!line) return;
        const total = runSafely('file size', () => new Blob([editor.serialize()]).size, 0);
        if (total) line.textContent = this.partsText(this.parts, total);
      }, 30);
    },
    /** Round 293: the line that offers to remove the fonts of the themes this file does not use, with the size before and after ('' when none can go). */
    dropFontsHtml() {
      const { before, after } = fontsWithoutUnusedThemes(editor.model);
      this.fontsOffered = after < before;   // (kept for paint: the pictures' results come one by one)
      if (after >= before) return '';
      return '<p class="shrink-fonts-offer"><button type="button" class="shrink-fonts-drop">' + escapeHtml(ui('shrinkFile.fontsDrop', { before: mediaInventory.megabytes(before), after: mediaInventory.megabytes(after) })) + '</button> <small>' + escapeHtml(ui('shrinkFile.fontsDropNote')) + '</small></p>';
    },
    /** Removes the fonts of the themes this file does not use, as ONE undo step; the window is drawn again. */
    dropFonts() {
      const { css, before, after } = fontsWithoutUnusedThemes(editor.model);
      if (after >= before) return;
      mediaInventory.change(ui('shrinkFile.historyFonts'), () => { editor.model.getElementById('deckFonts').textContent = css; });
      showToast(ui('shrinkFile.done', { size: mediaInventory.megabytes(before - after) }));
      this.start();
      const focus = this.grid.querySelector('.shrink-file-apply:not([disabled])') || this.grid.closest('.editor-dialog').querySelector('[data-action="close-dialog"]');
      if (focus) focus.focus();   // (the button pressed is gone with the redraw)
    },
    /** The fonts section: each font of the file with its size, the ones the theme on screen uses marked, and the switch that keeps only those in copies for others. */
    fontsHtml() {
      const css = (editor.model.getElementById('deckFonts') || {}).textContent || '';
      const sizes = fontSizesOf(css), used = new Set(themeFontNames());
      const names = Object.keys(sizes).sort((a, b) => sizes[b] - sizes[a]);
      if (!names.length) return '';
      const kb = size => mediaInventory.megabytes(size), kept = names.filter(name => used.has(name)).reduce((sum, name) => sum + sizes[name], 0);
      return '<section class="shrink-file-section shrink-fonts"><h3>' + escapeHtml(ui('shrinkFile.secFonts', { count: names.length })) + '</h3><ul class="media-shrink-list">' +
        names.map(name => '<li data-font="' + escapeHtml(name) + '"><b class="media-name">' + escapeHtml(name) + '</b><span class="shrink-size">' + escapeHtml(kb(sizes[name])) + '</span><small class="shrink-detail">' + (used.has(name) ? escapeHtml(ui('shrinkFile.fontInTheme')) : '') + '</small></li>').join('') + '</ul>' +
        '<label class="editor-check"><input type="checkbox" class="shrink-theme-only"' + (copyThemeOnly.on() ? ' checked' : '') + '> ' + escapeHtml(ui('shrinkFile.themeOnly', { size: kb(kept) })) + '</label></section>';
    },
    /** Works out every picture, one after the other, drawing each result as it arrives. */
    async calculate() {
      const round = ++this.round;
      for (const item of this.items) {
        if (item.kind !== 'picture') continue;
        if (round !== this.round || !this.isShown()) return;   // (the window was drawn again or closed)
        let result;
        try {
          const made = await pictureOptimiser.shrink(this.source[item.name], { fills: this.fills(editor.model, item.name) });   // (a slide's background or a slide-wide picture: kept up to 3840 px, as when it was chosen)
          result = made.changed && made.dataUrl.length < item.size && !mediaShrink.wouldRename(this.source[item.name], made.dataUrl) ? { after: made.dataUrl, from: made.from, to: made.to } : { stays: true };
        } catch (error) { result = { failed: true }; }
        if (round !== this.round) return;
        this.results.set(item.name, result);
        this.paint();
        await new Promise(resolve => setTimeout(resolve, 0));
      }
    },
    /** The rows and the total from what is known so far. */
    paint() {
      const box = this.grid && this.grid.querySelector('.shrink-file-box');
      if (!box) return;
      const kb = size => mediaInventory.megabytes(size);
      this.items.forEach(item => {
        const row = box.querySelector('li[data-name="' + CSS.escape(item.name) + '"]');
        if (!row) return;
        const size = row.querySelector('.shrink-size'), detail = row.querySelector('.shrink-detail'), result = this.results.get(item.name);
        size.className = 'shrink-size';
        detail.textContent = '';
        if (item.kind === 'unused') { size.textContent = ui('shrinkFile.rowDropped', { before: kb(item.size) }); size.classList.add('is-gain'); return; }
        if (item.kind === 'media') { size.textContent = ui('shrinkFile.rowKept', { before: kb(item.size) }); return; }
        if (!result) { size.textContent = kb(item.size) + ' …'; return; }
        if (result.after) {
          size.textContent = ui('media.shrinkRowGain', { before: kb(item.size), after: kb(result.after.length), percent: Math.round((1 - result.after.length / item.size) * 100) });
          size.classList.add('is-gain');
          if (result.from && result.to) detail.textContent = ui('media.shrinkDimensions', { from: result.from.w + '×' + result.from.h, to: result.to.w + '×' + result.to.h });
        } else size.textContent = ui(result.failed ? 'media.shrinkRowFailed' : 'media.shrinkRowStays', { before: kb(item.size) });
      });
      const { before, after, count, waiting } = this.totals(this.items, this.results);
      const total = box.querySelector('.media-shrink-total');
      if (total) total.textContent = waiting ? ui('media.shrinkWorking') : count ? ui('shrinkFile.total', { before: kb(before), after: kb(after), size: kb(before - after), percent: Math.round((1 - after / before) * 100) }) : ui(this.fontsOffered ? 'shrinkFile.totalNoneFonts' : 'shrinkFile.totalNone');
      const button = box.querySelector('.shrink-file-apply'), nothing = !waiting && !count;
      button.disabled = !!waiting || !count;
      button.closest('.editor-buttons').style.display = nothing ? 'none' : '';   // (nothing to make smaller: no button that cannot be pressed; the style, as the buttons' row sets its own display)
      const dialog = box.closest('.editor-dialog'), corner = dialog && dialog.querySelector('.editor-dialog-x');
      const fonts = box.querySelector('.shrink-fonts-drop'), done = dialog && dialog.querySelector('[data-action="close-dialog"]:not(.editor-dialog-x)');
      if (fonts) fonts.classList.toggle('is-primary', nothing);   // (one filled button: what makes the file smaller; Done only when nothing does)
      if (done) done.classList.toggle('is-primary', nothing && !fonts);
      if (corner) corner.hidden = nothing;   // (then Done is the one way out; the next window sets the × again: editor.openDialog)
    },
    /** Makes every listed picture smaller and drops the unused files, as ONE undo step; the window is drawn again. */
    apply() {
      const known = mediaInventory.scan();
      const pictures = Array.from(this.results.entries()).filter(([name, result]) => result.after && known.uses.get(name) && hasOwn(known.assets, name));
      const unused = this.blocksRead() ? this.items.filter(item => item.kind === 'unused' && hasOwn(known.assets, item.name) && mediaInventory.isUnused(known.uses.get(item.name))) : [];
      if (!pictures.length && !unused.length) { showToast(ui('shrinkFile.totalNone')); return; }
      let saved = 0;
      mediaInventory.change(ui('shrinkFile.history'), () => {
        const { assets, uses } = mediaInventory.scan();
        unused.forEach(item => {   // (before the pictures: a smaller picture may take the name of a file with the same data, which must then stay)
          if (hasOwn(assets, item.name) && mediaInventory.isUnused(uses.get(item.name))) { saved += String(assets[item.name]).length; delete assets[item.name]; }
        });
        pictures.forEach(([name, result]) => {
          const use = uses.get(name);
          if (use && hasOwn(assets, name) && !mediaInventory.isUnused(use)) saved += mediaShrink.putIn(assets, use, name, result.after);
        });
        writeAssetsOf(editor.model, assets);
      });
      showToast(ui('shrinkFile.done', { size: mediaInventory.megabytes(saved) }));
      this.start();
      const done = this.grid.closest('.editor-dialog').querySelector('[data-action="close-dialog"]');
      if (done) done.focus();   // (the button pressed is gone with the redraw: the keyboard stays in the window, on Done)
    },
  };
