//@ Section 17: slidePictures (File › Share and export… › Pictures: PNG files, zip).
//@ uses: canvasToBlob, offscreenBox, editor, editorTools, scenes, state, root, exportScope, deck, titleOf, slugOf, escapeHtml, uiIcon, countText, zipWriter, numberedPictureName, blobToDataUrl, editorShare, fileSizeText (from 03d-zip, 17-editor-picture-name, 17-editor-core-editor, 17-editor-core, 19-tools-animations-2, 02-state, 17-editor-export, 03-helpers, 03b-icons, 20e-editor-share, 10-stills-print, 03-helpers-data)
//@ where: editor-only
  /* ---- File › Share and export… › Pictures ----
     The selected slide, the whole talk or one talk version as PNG pictures at 1920 x 1080 or 3840 x 2160, finished (after the
     last click) or at its start (before the first click), without the controls. Each slide is drawn offline: a still copy is
     put in a 1600 x 900 box of the page, its markup goes into an SVG image (a foreignObject) together with the page's own CSS
     (the selectors of html and body moved to two wrapper elements) and only the embedded fonts the slide uses, and the browser
     draws that image on a canvas. Pictures are already in the file as data, so nothing is fetched. The result is saved as
     separate files or as one zip (zipWriter, 03d-zip: no library). */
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
        '<label class="editor-field"><span class="pic-pack-label"></span><select class="pic-pack"></select></label>' +
        '<label class="editor-field"><span class="pic-type-label"></span><select class="pic-type"></select></label></div><p class="editor-note pic-type-note"></p>' +
        '<p class="editor-note picture-progress" role="status" aria-live="polite" hidden></p>' +
        '<div class="editor-buttons"><button type="button" class="is-primary pic-go"></button></div></div>';
      const box = grid.querySelector('.reading-box'), go = box.querySelector('.pic-go'), progress = box.querySelector('.picture-progress');
      const size = box.querySelector('.pic-size'), state = box.querySelector('.pic-state'), pack = box.querySelector('.pic-pack'), type = box.querySelector('.pic-type');
      box.querySelector('.editor-note').textContent = ui('pictures.intro');
      box.querySelector('.pic-size-label').textContent = ui('pictures.size');
      box.querySelector('.pic-state-label').textContent = ui('pictures.state');
      box.querySelector('.pic-pack-label').textContent = ui('pictures.pack');
      this.SIZES.forEach(([width, height]) => size.appendChild(new Option(width + ' × ' + height, width + 'x' + height)));
      state.replaceChildren(new Option(ui('pictures.stateEnd'), 'end'), new Option(ui('pictures.stateFirst'), 'first'));
      pack.replaceChildren(new Option(ui('pictures.packZip'), 'zip'), new Option(ui('pictures.packFiles'), 'files'));
      box.querySelector('.pic-type-label').textContent = ui('pictures.type');   // (round 295: PNG is sharp but large, about 1.2 MB a slide; JPEG is for e-mail)
      type.replaceChildren(new Option(ui('pictures.typePng'), 'png'), new Option(ui('pictures.typeJpeg'), 'jpeg'));
      let count = 0;   // (the slides chosen now: the note says what they come to)
      const typeNote = () => { box.querySelector('.pic-type-note').textContent = ui(type.value === 'jpeg' ? 'pictures.typeJpegNote' : 'pictures.typePngNote') + (count > 1 ? ' ' + this.sizeEstimate(count, size.value) : ''); };
      type.addEventListener('change', typeNote); size.addEventListener('change', typeNote);
      go.textContent = ui('pictures.save');
      const scope = exportScope.bind(box, { left: true, onChange: picked => { go.disabled = !picked.scenes.length; count = picked.scenes.length; typeNote(); } });
      typeNote();
      if (this.job) this.job.stopped = true;   // (an older window's run ends here, whatever it is doing)
      const jobs = [];   // the runs started from this window
      const dialogElement = dialog;
      new MutationObserver((records, observer) => { if (dialogElement.hidden) { jobs.forEach(job => { job.stopped = true; }); observer.disconnect(); if (editorShare.pending && editorShare.pending.id === 'images') editorShare.pending = null; } }).observe(dialogElement, { attributes: true, attributeFilter: ['hidden'] });   // (closed: stops; Share and export made nothing when the window closed before a file was written)
      go.addEventListener('click', async () => {
        const picked = scope.picked();
        if (!picked.scenes.length) return;
        const [width, height] = size.value.split('x').map(Number);
        go.disabled = true;
        const job = this.job = { stopped: false };
        jobs.push(job);
        const options = { scenes: picked.scenes, route: picked.route, width, height, first: state.value === 'first', zip: pack.value === 'zip' && picked.scenes.length > 1, jpeg: type.value === 'jpeg', job };
        if (options.zip) {
          options.sink = await this.openZipFile(this.zipName(options));   // (a zip goes straight to its file when the browser lets it; else it is built in memory)
          if (options.sink === false) { go.disabled = false; return; }   // (the save window was cancelled)
        }
        if (job.stopped) { if (options.sink) options.sink.abort().catch(() => {}); return; }
        progress.hidden = false;
        this.save(options, (done, total) => { progress.textContent = ui('pictures.progress', { done, total }); }).then(count => {
          if (job.stopped && !job.finished) { showToast(ui(count === 0 ? 'pictures.stopped0' : count === 1 ? 'pictures.stopped1' : 'pictures.stopped', { count })); return; }   // (Stop: how many separate files were already saved)
          if (box.isConnected && !dialogElement.hidden) editor.closeDialog();   // (never a window opened since)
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
      const single = options.scenes.length === 1;
      const zip = options.zip ? zipWriter.start() : null;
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
          const ending = options.jpeg ? '.jpg' : '.png', numbered = numberedPictureName(at, options.scenes.length, slug).replace(/\.png$/, ending);
          if (zip) { if (!(await zipWriter.add(zip, single ? base + '-' + slug + ending : numbered, blob, () => job.stopped))) return 0; }
          else downloadFile(single ? base + '-' + slug + ending : base + '-' + numbered, blob, options.jpeg ? 'image/jpeg' : 'image/png');   // (a picture leaves memory as soon as it is handed over)
          count++;
        }
        if (job.stopped) return zip ? 0 : count;
        onProgress(count, options.scenes.length);
        if (zip && zip.sink) { if (!(await zipWriter.finishInto(zip, () => job.stopped))) return 0; job.finished = true; document.dispatchEvent(new Event('deck-file-made')); }   // (closed during the last writes: the file is dropped, not finished; written and closed: Share and export notes it as made)
        else if (zip) downloadFile(this.zipName(options), zipWriter.finish(zip), 'application/zip');
        return count;
      } finally {
        if (this.job === job || !this.job) this.cssCache = null;
        if (zip && zip.sink && !zip.closed) await zip.sink.abort().catch(() => {});   // (stopped or failed: the half-written file is dropped)
      }
    },
    /** The file name without its ending: the presentation's, with the talk version's name. */
    baseName(options) { return exportStem(options.route); },
    /** Round 310: what `count` pictures of `size` ('1920x1080') come to, roughly, in both formats ("27 slides: about 30 MB as PNG, about 3 MB as JPEG."): measured on the sample deck, about 1.1 MB a PNG and 110 KB a JPEG at 1920 × 1080. */
    sizeEstimate(count, size) {
      const pixels = size.split('x').reduce((product, side) => product * Number(side), 1) / (1920 * 1080), round = bytes => (bytes >= 10485760 ? Math.round(bytes / 1048576).toLocaleString() + ' MB' : fileSizeText(bytes));   // (whole MB above 10 MB: an estimate)
      return ui('pictures.typeTotal', { count, png: round(count * pixels * 1.1 * 1048576), jpeg: round(count * pixels * 110 * 1024) });
    },
    /** Round 303: the zip's name says it holds pictures and of which kind ("Talk-pictures-png.zip", "Talk-pictures-jpeg.zip"): a PNG zip never overwrites a JPEG one. */
    zipName(options) { return this.baseName(options) + '-pictures-' + (options.jpeg ? 'jpeg' : 'png') + '.zip'; },
    /** The slides of another export (PowerPoint, carousel) one by one: `work(scene, at)` for each (it draws with draw), the count shown
        between slides by `onProgress`; false when `job` was stopped or `work` returned false. The page's CSS is read once for the run. */
    async eachSlide(scenes, job, onProgress, work) {
      this.cssCache = null;
      try {
        for (let at = 0; at < scenes.length; at++) {
          if (job.stopped) return false;
          onProgress(at, scenes.length);
          await new Promise(done => setTimeout(done, 20));   // (the window shows the count between slides)
          if ((await work(scenes[at], at)) === false) return false;
        }
        return true;
      } finally { this.cssCache = null; }
    },
    /** A zip goes straight to a file on disk (showSaveFilePicker, then a writable stream: no big blob in memory). Returns the stream,
        null when the browser has no such window (the zip is built in memory), false when the save window was cancelled. */
    async openZipFile(name) {
      if (window.top !== window || typeof window.showSaveFilePicker !== 'function') return null;
      try {
        const handle = await window.showSaveFilePicker({ suggestedName: name, types: [{ description: ui('pictures.zipType'), accept: { 'application/zip': ['.zip'] } }] });
        return await handle.createWritable();
      } catch (error) {
        if (error && error.name === 'AbortError') { editorShare.pending = null; return false; }   // (cancelled: Share and export made nothing)
        return null;
      }
    },

    /** Where the words and pictures of a slide's picture are (options as draw): { x, y, width, height } as parts of the slide (0 to 1); the footer and the slide's background left out. */
    contentBounds(modelScene, options) {
      const host = offscreenBox();
      try {
        const { copy } = this.pictureBox(modelScene, options, host), frame = copy.getBoundingClientRect(), rects = [];
        const shown = element => {   // (opacity is not inherited: a part inside a faded-out block is not on show either)
          if (getComputedStyle(element).visibility === 'hidden') return false;
          for (let node = element; node && node !== copy; node = node.parentElement) if (parseFloat(getComputedStyle(node).opacity) <= 0.15) return false;
          return true;
        };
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
        return await this.rasterize(svg, options.width, options.height, options.jpeg ? { jpeg: true, quality: 0.85 } : options.smaller);
      } finally { host.remove(); }
    },

    /** The deck box of one slide's picture, laid out in `host` (a box out of sight): the still copy and its footer. */
    pictureBox(modelScene, options, host) {
      const assets = editor.modelAssets(), deckModel = editor.model.getElementById('deck');
      const name = modelScene.getAttribute('data-name');
      const step = options.first ? 0 : options.step, atEnd = step === undefined || (step >= stepsOf(modelScene) && step > 0);   // (the click the picture shows: none is the end)
      const box = stillDeckBox(name);   // the deck box with grid and glows (its id is added in the picture only: the page has its own #deck)
      box.lang = editorLanguages.originalCode();   // (as the live stage: words break by the slides' language, a translated part says its own; set before anything is measured)
      ['data-font-headings', 'data-font-text', 'data-text-scale'].forEach(attribute => { if (deckModel.getAttribute(attribute)) box.setAttribute(attribute, deckModel.getAttribute(attribute)); });
      const area = document.createElement('div');
      area.className = 'stage no-transitions still-slide';
      area.dataset.slide = name;
      markHideLogo(area, modelScene);   // (a "No logo" slide shows none in the picture)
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

    /** The SVG image drawn on a canvas as a PNG blob. smaller ({ above, quality }): a PNG over `above` bytes (a photo) becomes a JPEG when that is smaller (PowerPoint export). */
    async rasterize(svg, width, height, smaller) {
      // (a data address, not a blob one: a canvas that drew a blob address with a foreignObject cannot be saved)
      const url = await blobToDataUrl(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })).catch(() => { throw new Error(ui('pictures.notDrawn')); });
      {
        const image = new Image();
        image.src = url;
        await image.decode().catch(() => { throw new Error(ui('pictures.notDrawn')); });
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d');
        const fillBack = () => { context.fillStyle = (c => c && !/^(transparent|rgba\(\s*0,\s*0,\s*0,\s*0\s*\))$/.test(c) ? c : '#fff')(getComputedStyle(document.body).backgroundColor); context.fillRect(0, 0, width, height); };
        if (smaller && smaller.jpeg) fillBack();   // (round 295: a JPEG has no see-through parts: the slide's own background under them)
        context.drawImage(image, 0, 0, width, height);
        let blob = await canvasToBlob(canvas, smaller && smaller.jpeg ? 'image/jpeg' : 'image/png', smaller && smaller.jpeg ? smaller.quality : undefined);
        if (smaller && blob.size > smaller.above) { context.globalCompositeOperation = 'destination-over'; fillBack(); const jpeg = await canvasToBlob(canvas, 'image/jpeg', smaller.quality); if (jpeg.type === 'image/jpeg' && jpeg.size < blob.size) blob = jpeg; }
        canvas.width = canvas.height = 0;   // (the 4K canvas memory goes back at once)
        return blob;
      }
    },
  };
  window.__deckCuePicture = (name, step) => slidePictures.cueState(name, step);   // (checking tool cue_parity.mjs, editor open)

  /* ---- File › Share and export… › Reading version ----
     A separate, linear HTML file made from the work as it is now: the title, a table of contents of the chapters (slides
     in a row with the same data-title), then every slide as a section (h1 the presentation, h2 a chapter, h3 a slide, h4
     the headings on it), its texts in reading order, lists as lists, tables with headers, pictures scaled down with their
     description ("No description" where there is none), charts and data effects as tables made from their own numbers,
     other effects named in words ("Wheel with: …"), the speaker notes when asked. No scripts; light and dark follow the
     reader's system; a print style. Skipped slides are left out; backup slides come last. */
