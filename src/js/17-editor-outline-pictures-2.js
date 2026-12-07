//@ Section 17: slidePictures (File › Save slides as pictures: PNG files, zip).
//@ uses: offscreenBox, editor, editorTools, scenes, state, root, exportScope, deck, titleOf, slugOf, escapeHtml, uiIcon, countText, blobToDataUrl (from 17-editor-core, 19-tools-animations-2, 02-state, 17-editor-export, 03-helpers, 03b-icons)
//@ where: editor-only
     The selected slide, the whole talk or one talk version as PNG pictures at 1920 x 1080 or 3840 x 2160, finished (after the
     last click) or at its start (before the first click), without the controls. Each slide is drawn offline: a still copy is
     put in a 1600 x 900 box of the page, its markup goes into an SVG image (a foreignObject) together with the page's own CSS
     (the selectors of html and body moved to two wrapper elements) and only the embedded fonts the slide uses, and the browser
     draws that image on a canvas. Pictures are already in the file as data, so nothing is fetched. The result is saved as
     separate files or as one zip (a store-only zip writer below: no library). */
  const slidePictures = {
    SIZES: [[1920, 1080], [3840, 2160]],
    cssCache: null,   // the page's CSS as the picture needs it, made once per run
    job: null,        // the run in progress ({ stopped }): each run has its own, so a window closed and opened again never resumes an old one

    /** The window: which slides, the size, finished or at the start, one zip or separate files. */
    open() {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('pictures.title'), { icon: 'images' });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<div class="reading-box"><p class="editor-note is-tip"></p>' + exportScope.html(true, false) +   // (the whole talk first, as every other export; the selected slide one choice away)
        '<div class="picture-options">' +
        '<label class="editor-field"><span class="pic-size-label"></span><select class="pic-size"></select></label>' +
        '<label class="editor-field"><span class="pic-state-label"></span><select class="pic-state"></select></label>' +
        '<label class="editor-field"><span class="pic-pack-label"></span><select class="pic-pack"></select></label></div>' +
        '<p class="editor-note picture-progress" role="status" aria-live="polite" hidden></p>' +
        '<div class="editor-buttons"><button type="button" class="is-primary pic-go"></button></div></div>';
      const box = grid.querySelector('.reading-box'), go = box.querySelector('.pic-go'), progress = box.querySelector('.picture-progress');
      const size = box.querySelector('.pic-size'), state = box.querySelector('.pic-state'), pack = box.querySelector('.pic-pack');
      box.querySelector('.editor-note').textContent = ui('pictures.intro');
      box.querySelector('.pic-size-label').textContent = ui('pictures.size');
      box.querySelector('.pic-state-label').textContent = ui('pictures.state');
      box.querySelector('.pic-pack-label').textContent = ui('pictures.pack');
      this.SIZES.forEach(([width, height]) => size.appendChild(new Option(width + ' × ' + height, width + 'x' + height)));
      state.replaceChildren(new Option(ui('pictures.stateEnd'), 'end'), new Option(ui('pictures.stateFirst'), 'first'));
      pack.replaceChildren(new Option(ui('pictures.packZip'), 'zip'), new Option(ui('pictures.packFiles'), 'files'));
      go.textContent = ui('pictures.save');
      const scope = exportScope.bind(box, { onChange: picked => { go.disabled = !picked.scenes.length; } });
      if (this.job) this.job.stopped = true;   // (an older window's run ends here, whatever it is doing)
      const jobs = [];   // the runs started from this window
      const dialogElement = dialog;
      new MutationObserver((records, observer) => { if (dialogElement.hidden) { jobs.forEach(job => { job.stopped = true; }); observer.disconnect(); } }).observe(dialogElement, { attributes: true, attributeFilter: ['hidden'] });   // (closed: stops)
      go.addEventListener('click', async () => {
        const picked = scope.picked();
        if (!picked.scenes.length) return;
        const [width, height] = size.value.split('x').map(Number);
        go.disabled = true;
        const job = this.job = { stopped: false };
        jobs.push(job);
        const options = { scenes: picked.scenes, route: picked.route, width, height, first: state.value === 'first', zip: pack.value === 'zip' && picked.scenes.length > 1, job };
        if (options.zip) {
          options.sink = await this.openZipFile(this.baseName(options));   // (a zip goes straight to its file when the browser lets it; else it is built in memory)
          if (options.sink === false) { go.disabled = false; return; }   // (the save window was cancelled)
        }
        if (job.stopped) { if (options.sink) options.sink.abort().catch(() => {}); return; }
        progress.hidden = false;
        this.save(options, (done, total) => { progress.textContent = ui('pictures.progress', { done, total }); }).then(count => {
          if (job.stopped && !job.finished) { showToast(ui(count === 0 ? 'pictures.stopped0' : count === 1 ? 'pictures.stopped1' : 'pictures.stopped', { count })); return; }   // (Stop: how many separate files were already saved)
          editor.closeDialog();
          showToast(ui(count === 1 ? 'pictures.saved1' : 'pictures.saved', { count }));
        }).catch(error => {
          go.disabled = false;
          progress.textContent = ui('pictures.failed', { error: error && error.message ? error.message : String(error) });
        });
      });
    },

    /** Draws the slides one after another and saves them as they finish (separate files: each is downloaded when drawn; a zip: built
        piece by piece, each picture kept only as a file blob, its checksum read in pieces); resolves with how many were saved.
        Closing the window stops it after the slide being drawn: nothing more is saved, and a half-made zip is dropped. */
    async save(options, onProgress) {
      this.cssCache = null;
      const job = options.job || { stopped: false };   // (this run's own cancellation: closing the window sets it, a later window never clears it)
      const base = this.baseName(options);
      const digits = String(options.scenes.length).length > 2 ? 3 : 2, single = options.scenes.length === 1;
      const zip = options.zip ? this.zipStart() : null;
      if (zip && options.sink) zip.sink = options.sink;
      let count = 0;
      try {
        for (let at = 0; at < options.scenes.length; at++) {
          if (job.stopped) return zip ? 0 : count;
          onProgress(at, options.scenes.length);
          await new Promise(done => setTimeout(done, 20));   // (the window shows the count; the page stays responsive between slides)
          const scene = options.scenes[at], slug = exportScope.slugOf(scene.getAttribute('data-name')) || 'slide';
          const blob = await this.draw(scene, options);
          if (job.stopped) return zip ? 0 : count;   // (closed while this slide was drawn: this one is not saved either)
          const numbered = String(at + 1).padStart(digits, '0') + '-' + slug + '.png';
          if (zip) { if (!(await this.zipAdd(zip, single ? base + '-' + slug + '.png' : numbered, blob, () => job.stopped))) return 0; }
          else downloadFile(single ? base + '-' + slug + '.png' : base + '-' + numbered, blob, 'image/png');   // (a picture leaves memory as soon as it is handed over)
          count++;
        }
        if (job.stopped) return zip ? 0 : count;
        onProgress(count, options.scenes.length);
        if (zip && zip.sink) { if (!(await this.zipFinishInto(zip, () => job.stopped))) return 0; job.finished = true; }   // (closed during the last writes: the file is dropped, not finished)
        else if (zip) downloadFile(base + '-slides.zip', this.zipFinish(zip), 'application/zip');
        return count;
      } finally {
        if (this.job === job || !this.job) this.cssCache = null;
        if (zip && zip.sink && !zip.closed) await zip.sink.abort().catch(() => {});   // (stopped or failed: the half-written file is dropped)
      }
    },
    /** The file name without its ending: the presentation's, with the talk version's name. */
    baseName(options) { return exportStem() + (options.route ? '-' + exportScope.slugOf(options.route.name) : ''); },
    /** A zip goes straight to a file on disk (showSaveFilePicker, then a writable stream: no big blob in memory). Returns the stream,
        null when the browser has no such window (the zip is built in memory), false when the save window was cancelled. */
    async openZipFile(base) {
      if (window.top !== window || typeof window.showSaveFilePicker !== 'function') return null;
      try {
        const handle = await window.showSaveFilePicker({ suggestedName: base + '-slides.zip', types: [{ description: ui('pictures.zipType'), accept: { 'application/zip': ['.zip'] } }] });
        return await handle.createWritable();
      } catch (error) { return error && error.name === 'AbortError' ? false : null; }
    },

    /** Where the words and pictures of a slide's picture are (options as draw): { x, y, width, height } as parts of the slide (0 to 1); the footer and the slide's background left out. */
    contentBounds(modelScene, options) {
      const host = offscreenBox();
      try {
        const { copy } = this.pictureBox(modelScene, options, host), frame = copy.getBoundingClientRect(), rects = [];
        const shown = element => { const style = getComputedStyle(element); return style.visibility !== 'hidden' && parseFloat(style.opacity) > 0.05; };
        const skip = '.slide-footer, .speaker-notes, script, style, template, [hidden], .scene-bg, .slide-background';   // (not aria-hidden: a still copy is hidden from screen readers as a whole)
        const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          const parent = walker.currentNode.parentElement;
          if (!walker.currentNode.nodeValue.trim() || !parent || parent.closest(skip) || !shown(parent)) continue;
          const range = document.createRange();
          range.selectNodeContents(walker.currentNode);
          rects.push(...range.getClientRects());
        }
        copy.querySelectorAll('img, svg, canvas, video, .chart, .image-frame').forEach(element => { if (!element.closest(skip) && !(element.parentElement && element.parentElement.closest('svg')) && shown(element)) rects.push(element.getBoundingClientRect()); });
        const inside = rects.filter(rect => rect.width > 1 && rect.height > 1 && rect.right > frame.left && rect.left < frame.right && rect.bottom > frame.top && rect.top < frame.bottom);
        if (!inside.length || !frame.width || !frame.height) return { x: 0, y: 0, width: 1, height: 1 };
        const part = (value, start, size) => Math.min(1, Math.max(0, (value - start) / size));
        const left = part(Math.min(...inside.map(rect => rect.left)), frame.left, frame.width), right = part(Math.max(...inside.map(rect => rect.right)), frame.left, frame.width);
        const top = part(Math.min(...inside.map(rect => rect.top)), frame.top, frame.height), bottom = part(Math.max(...inside.map(rect => rect.bottom)), frame.top, frame.height);
        return { x: left, y: top, width: right - left, height: bottom - top };
      } finally { host.remove(); }
    },
    /** One slide as a PNG blob of options.width x options.height. */
    async draw(modelScene, options) {
      const host = offscreenBox();
      try {
        const { box } = this.pictureBox(modelScene, options, host);
        this.freezeMedia(box);
        const markup = new XMLSerializer().serializeToString(box).replace('<div ', '<div id="deck" ');
        const svg = this.svgOf(markup, this.fontsUsedBy(box), options.width, options.height);
        return await this.rasterize(svg, options.width, options.height, options.smaller);
      } finally { host.remove(); }
    },

    /** The deck box of one slide's picture, laid out in `host` (a box out of sight): the still copy and its footer. */
    pictureBox(modelScene, options, host) {
      const assets = editor.modelAssets(), deckModel = editor.model.getElementById('deck');
      const name = modelScene.getAttribute('data-name');
      const step = options.first ? 0 : options.step, atEnd = step === undefined || (step >= stepsOf(modelScene) && step > 0);   // (the click the picture shows: none is the end)
      const box = stillDeckBox(name);   // the deck box with grid and glows (its id is added in the picture only: the page has its own #deck)
      ['data-font-headings', 'data-font-text', 'data-text-scale'].forEach(attribute => { if (deckModel.getAttribute(attribute)) box.setAttribute(attribute, deckModel.getAttribute(attribute)); });
      const area = document.createElement('div');
      area.className = 'stage no-transitions still-slide';
      area.dataset.slide = name;
      area.style.cssText = 'left:0;top:0;transform:none;';
      const logo = editor.modelStage().querySelector(':scope > .logo');
      if (logo) { const logoCopy = document.importNode(logo, true); resolveAssets(logoCopy, assets); area.appendChild(logoCopy); }
      const copy = editorCanvas.stillCopyOf(modelScene, assets, step);   // (the cue state of that click: At the start, the effects in their first state, not their end state)
      const all = editor.modelScenes(), same = all.slice(0, all.indexOf(modelScene) + 1).filter(other => other.hasAttribute('data-backup') === modelScene.hasAttribute('data-backup')).length;
      // the number as the talk shows it: along the chosen version for its main slides (a version's own order), else the place in the file
      const along = options.route && !modelScene.hasAttribute('data-backup') ? editorRoutes.playedOf(options.route).indexOf(modelScene) : -2;
      slideFooter.apply(copy, modelScene.hasAttribute('data-backup') ? ui('slides.backupNumber', { number: same }) : along === -2 ? String(same) : along >= 0 ? String(along + 1) : ui('route.leftOutNumber'), deckModel);
      if (atEnd && modelScene.hasAttribute('data-end-state')) copy.classList.add('is-finished');   // (the end state of the slides that have one: as in print)
      area.appendChild(copy);
      box.appendChild(area);
      host.appendChild(box);
      fitHeroTitles(copy);
      return { box, copy };
    },

    /** Checking tool (cue_parity.mjs): the cue state of the picture of slide `name` at click `step`, described. */
    cueState(name, step) {
      const scene = editor.modelScenes().concat(editor.templateScenes()).find(item => item.getAttribute('data-name') === name), host = offscreenBox();
      try { return cueParity.snapshot(this.pictureBox(scene, { step }, host).copy); } finally { host.remove(); }
    },

    /** Videos cannot play in a picture: each becomes its poster picture, or a black box of the same size and classes. */
    freezeMedia(container) {
      container.querySelectorAll('video').forEach(video => {
        if (!video.getAttribute('src') && !video.querySelector('source')) return;   // (a video not chosen yet: the empty frame with its play sign, as on the slide)
        const poster = video.getAttribute('poster');
        const still = document.createElement(poster ? 'img' : 'div');
        still.className = video.className;
        if (video.getAttribute('style')) still.setAttribute('style', video.getAttribute('style'));
        if (poster) still.setAttribute('src', poster); else still.style.background = '#000';
        video.replaceWith(still);
      });
      container.querySelectorAll('audio, canvas, script').forEach(item => item.remove());
    },

    /** The font families a slide uses (all its elements, and the theme's three), lower case. */
    fontsUsedBy(container) {
      const families = new Set();
      const add = value => String(value || '').split(',').forEach(part => { const name = part.trim().replace(/^["']|["']$/g, '').toLowerCase(); if (name) families.add(name); });
      [container].concat(Array.from(container.querySelectorAll('*'))).forEach(element => add(getComputedStyle(element).fontFamily));
      const rootStyle = getComputedStyle(root);
      ['--font-display', '--font-body', '--font-mono', '--font-theme-display', '--font-theme-body', '--font-theme-mono'].forEach(token => add(rootStyle.getPropertyValue(token)));
      return families;
    },

    /** The page's CSS for the picture: every rule of the page's style sheets, html and :root moved to .picture-root and body to
        .picture-body (the two wrapper elements), without the embedded fonts (added by fontFacesFor) and the animations. */
    pageCss() {
      if (this.cssCache !== null) return this.cssCache;
      const moved = selector => selector.replace(/:root\b/g, '.picture-root').replace(/(^|[\s,>+~(])html(?![\w-])/g, '$1.picture-root').replace(/(^|[\s,>+~(])body(?![\w-])/g, '$1.picture-body');
      const text = rule => {
        if (rule.type === CSSRule.STYLE_RULE) {
          const selector = moved(rule.selectorText);
          return selector === rule.selectorText ? rule.cssText : selector + rule.cssText.slice(rule.selectorText.length);
        }
        if (rule.type === CSSRule.FONT_FACE_RULE || rule.type === CSSRule.KEYFRAMES_RULE || rule.type === CSSRule.PAGE_RULE || rule.type === CSSRule.IMPORT_RULE) return '';
        if (rule.cssRules && rule.cssText.indexOf('{') > 0) return rule.cssText.slice(0, rule.cssText.indexOf('{')) + '{' + Array.from(rule.cssRules).map(text).join('\n') + '}';   // (@media, @supports, @layer, @container)
        return rule.cssText;
      };
      const parts = [];
      Array.from(document.styleSheets).forEach(sheet => {
        if (sheet.ownerNode && (sheet.ownerNode.id === 'deckFonts' || sheet.ownerNode.classList.contains('print-page-size'))) return;
        try { Array.from(sheet.cssRules).forEach(rule => parts.push(text(rule))); } catch (e) { /* a sheet the page cannot read */ }
      });
      this.cssCache = parts.join('\n');
      return this.cssCache;
    },

    /** The @font-face rules (with their data) of the families `used`. */
    fontFacesFor(used) {
      const sheet = Array.from(document.styleSheets).find(item => item.ownerNode && item.ownerNode.id === 'deckFonts');
      if (!sheet) return '';
      return Array.from(sheet.cssRules).filter(rule => rule.type === CSSRule.FONT_FACE_RULE && used.has(rule.style.getPropertyValue('font-family').trim().replace(/^["']|["']$/g, '').toLowerCase())).map(rule => rule.cssText).join('\n');
    },

    /** The SVG image text: the slide's markup and CSS inside a foreignObject, scaled to width x height. */
    svgOf(markup, used, width, height) {
      const rootStyle = root.getAttribute('style') || '';
      const css = (this.pageCss() + '\n' + this.fontFacesFor(used) + '\n.picture-root, .picture-body { margin: 0; width: 1600px; height: 900px; overflow: hidden; }').split(']]>').join(']]]]><![CDATA[>');
      const rootAttributes = Array.from(root.attributes).filter(attribute => /^data-/.test(attribute.name)).map(attribute => ' ' + attribute.name + '="' + escapeHtml(attribute.value) + '"').join('');
      return '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '" viewBox="0 0 1600 900"><foreignObject x="0" y="0" width="1600" height="900">' +
        '<div xmlns="http://www.w3.org/1999/xhtml" class="picture-root"' + rootAttributes + ' style="' + escapeHtml(rootStyle) + '"><style><![CDATA[' + css + ']]></style>' +
        '<div class="picture-body">' + markup + '</div></div></foreignObject></svg>';
    },

    /** The SVG image drawn on a canvas as a PNG blob. */
    async rasterize(svg, width, height, smaller) {   // smaller ({ above, quality }): a PNG over `above` bytes (a photo) becomes a JPEG when that is smaller (PowerPoint export)
      // (a data address, not a blob one: a canvas that drew a blob address with a foreignObject cannot be saved)
      const url = await blobToDataUrl(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })).catch(() => { throw new Error(ui('pictures.notDrawn')); });
      {
        const image = new Image();
        image.src = url;
        await image.decode().catch(() => { throw new Error(ui('pictures.notDrawn')); });
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d').drawImage(image, 0, 0, width, height);
        const encode = (type, quality) => new Promise((done, fail) => canvas.toBlob(result => (result ? done(result) : fail(new Error(ui('pictures.notDrawn')))), type, quality));
        let blob = await encode('image/png');
        if (smaller && blob.size > smaller.above) { const jpeg = await encode('image/jpeg', smaller.quality); if (jpeg.type === 'image/jpeg' && jpeg.size < blob.size) blob = jpeg; }
        canvas.width = canvas.height = 0;   // (the 4K canvas memory goes back at once)
        return blob;
      }
    },

    /** A zip file without compression (store), made piece by piece: zipStart(), zipAdd() for each picture, zipFinish(). The pictures stay blobs. */
    zipStart() {
      const now = new Date();
      return { pieces: [], directory: [], offset: 0, count: 0, encoder: new TextEncoder(), time: (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1), date: ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate() };
    },
    /** The CRC-32 of a blob, read in pieces (the page stays responsive and nothing big is held); null when `cancelled()` says stop. */
    async crcOfBlob(blob, cancelled) {
      const table = this.crcTable || (this.crcTable = Array.from({ length: 256 }, (unused, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; }));
      const reader = (typeof blob.stream === 'function' ? blob.stream() : new Response(blob).body).getReader();
      let c = 0xFFFFFFFF, sinceYield = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        for (let i = 0; i < value.length; i++) c = table[(c ^ value[i]) & 0xFF] ^ (c >>> 8);
        sinceYield += value.length;
        if (sinceYield >= 4194304) {   // (every 4 MB: let the page breathe, and look whether the window was closed)
          sinceYield = 0;
          await new Promise(resume => setTimeout(resume, 0));
          if (cancelled && cancelled()) { reader.cancel().catch(() => {}); return null; }
        }
      }
      return (c ^ 0xFFFFFFFF) >>> 0;
    },
    /** Adds one picture (a blob) to the zip being made: its headers now, its data as the blob itself. False when stopped. */
    async zipAdd(zip, fileName, blob, cancelled) {
      const crc = await this.crcOfBlob(blob, cancelled);
      if (crc === null || (cancelled && cancelled())) return false;
      const name = zip.encoder.encode(fileName), size = blob.size;
      const head = new DataView(new ArrayBuffer(30));
      [[0, 4, 0x04034B50], [4, 2, 20], [6, 2, 0x0800], [8, 2, 0], [10, 2, zip.time], [12, 2, zip.date], [14, 4, crc], [18, 4, size], [22, 4, size], [26, 2, name.length], [28, 2, 0]]
        .forEach(([at, bytes, value]) => (bytes === 4 ? head.setUint32(at, value, true) : head.setUint16(at, value, true)));
      const entry = new DataView(new ArrayBuffer(46));
      [[0, 4, 0x02014B50], [4, 2, 20], [6, 2, 20], [8, 2, 0x0800], [10, 2, 0], [12, 2, zip.time], [14, 2, zip.date], [16, 4, crc], [20, 4, size], [24, 4, size], [28, 2, name.length], [30, 2, 0], [32, 2, 0], [34, 2, 0], [36, 2, 0], [38, 4, 0], [42, 4, zip.offset]]
        .forEach(([at, bytes, value]) => (bytes === 4 ? entry.setUint32(at, value, true) : entry.setUint16(at, value, true)));
      await this.zipWrite(zip, [new Uint8Array(head.buffer), name, blob]);
      zip.directory.push(new Uint8Array(entry.buffer), name);
      zip.offset += 30 + name.length + size;
      zip.count++;
      if (zip.offset > 0xFFFFFFFE) throw new Error(ui('pictures.tooBig'));   // (stops at once, not after every slide is drawn)
      return true;
    },
    /** The pieces of a picture's entry go to the file stream when there is one (nothing stays in memory), else they are kept. */
    async zipWrite(zip, pieces) {
      if (!zip.sink) { zip.pieces.push(...pieces); return; }
      for (const piece of pieces) await zip.sink.write(piece);
    },
    /** The end of the zip: the directory of the entries and the closing record. */
    zipTail(zip) {
      const directorySize = zip.directory.reduce((sum, piece) => sum + piece.length, 0);
      const end = new DataView(new ArrayBuffer(22));
      [[0, 4, 0x06054B50], [4, 2, 0], [6, 2, 0], [8, 2, zip.count], [10, 2, zip.count], [12, 4, directorySize], [16, 4, zip.offset], [20, 2, 0]]
        .forEach(([at, bytes, value]) => (bytes === 4 ? end.setUint32(at, value, true) : end.setUint16(at, value, true)));
      if (zip.offset + directorySize > 0xFFFFFFFE) throw new Error(ui('pictures.tooBig'));
      return zip.directory.concat([new Uint8Array(end.buffer)]);
    },
    /** The zip file (a blob of the pieces: nothing is copied) from the pictures added. */
    zipFinish(zip) { return new Blob(zip.pieces.concat(this.zipTail(zip)), { type: 'application/zip' }); },
    /** The zip written to its file stream is finished and closed; false (and nothing committed) when `cancelled()` says stop before the last write or the close. */
    async zipFinishInto(zip, cancelled) {
      for (const piece of this.zipTail(zip)) {
        if (cancelled && cancelled()) return false;
        await zip.sink.write(piece);
      }
      if (cancelled && cancelled()) return false;
      await zip.sink.close();
      zip.closed = true;
      return true;
    },
  };
  window.__deckCuePicture = (name, step) => slidePictures.cueState(name, step);   // (checking tool cue_parity.mjs, editor open)

  /* ---- File › Save a reading version… ----
     A separate, linear HTML file made from the work as it is now: the title, a table of contents of the chapters (slides
     in a row with the same data-title), then every slide as a section (h1 the presentation, h2 a chapter, h3 a slide, h4
     the headings on it), its texts in reading order, lists as lists, tables with headers, pictures scaled down with their
     description ("No description" where there is none), charts and data effects as tables made from their own numbers,
     other effects named in words ("Wheel with: …"), the speaker notes when asked. No scripts; light and dark follow the
     reader's system; a print style. Skipped slides are left out; backup slides come last. */
