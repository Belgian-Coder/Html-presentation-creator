//@ Section 17: carouselExport (chosen slides on square 1:1 or portrait 4:5 pages for a social post: a PDF and/or a zip of PNG pictures), carouselLayout and carouselPdf.
//@ uses: outputScope, editor, editorCanvas, exportScope, slidePictures, zipWriter, numberedPictureName, canvasToBlob, root, shownTitle, currentFileName, downloadFile, showToast, fontsOrCap, CONFIG (from 20e-editor-output-scope, 03d-zip, 17-editor-picture-name, 17-editor-core-editor, 17-editor-core, 18-editor-canvas, 17-editor-export, 17-editor-outline-pictures-2, 02-state, 04-texts, 13-files-import, 03c-interface, 07-cover-title, 01-config)
//@ where: editor-only
  /* ---- Carousel (square or portrait pages) ----
     Each slide is drawn as a picture of its finished state (slidePictures). Zoom in (the default): the part of the slide with its words
     and pictures fills the page as far as it can (larger text; the empty edges of the slide are left out). Whole slide: the 16:9 slide
     fitted on a 1080 x 1080 or 1080 x 1350 page. The slide's own backdrop stretched out to the page's edges around it (round 310) and, when asked, a small page number "3/10".
     The PDF is written here (one JPEG page each, drawn at twice the size so text stays sharp): one file, the exact page
     shape, no print window. The PNG pictures go in one zip (the store-only zip writer, zipWriter). */
  const CAROUSEL_SHAPES = { square: [1080, 1080], portrait: [1080, 1350] };
  const CAROUSEL_MAX_PAGES = 20;   // (Instagram and LinkedIn take at most 20 pages in one post)

  const carouselExport = {
    job: null,   // the run in progress ({ stopped }): closing the window stops it

    /** The window: which slides, the page shape, PDF and/or PNG, page numbers, Save. */
    open() {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('carousel.title'), { icon: 'images' });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<div class="reading-box"><p class="editor-note is-tip"></p>' + exportScope.html(true, false) +
        '<div class="picture-options">' +
        '<label class="editor-field"><span class="carousel-shape-label"></span><select class="carousel-shape"></select></label>' +
        '<label class="editor-field"><span class="carousel-format-label"></span><select class="carousel-format"></select></label>' +
        '<label class="editor-field"><span class="carousel-fit-label"></span><select class="carousel-fit"></select></label></div>' +
        '<label class="editor-check"><input type="checkbox" class="carousel-numbers" checked><span></span></label>' +
        '<p class="editor-note picture-progress" role="status" aria-live="polite" hidden></p>' +
        '<div class="editor-buttons"><button type="button" class="is-primary carousel-go"></button></div></div>';
      const box = grid.querySelector('.reading-box'), go = box.querySelector('.carousel-go'), progress = box.querySelector('.picture-progress');
      const shape = box.querySelector('.carousel-shape'), format = box.querySelector('.carousel-format'), numbers = box.querySelector('.carousel-numbers'), fit = box.querySelector('.carousel-fit');
      box.querySelector('.carousel-fit-label').textContent = ui('carousel.fit');
      fit.replaceChildren(new Option(ui('carousel.zoom'), 'zoom'), new Option(ui('carousel.whole'), 'whole'));
      box.querySelector('.editor-note').textContent = ui('carousel.intro');
      box.querySelector('.carousel-shape-label').textContent = ui('carousel.shape');
      box.querySelector('.carousel-format-label').textContent = ui('carousel.format');
      numbers.nextElementSibling.textContent = ui('carousel.numbers');
      shape.replaceChildren(new Option(ui('carousel.square'), 'square'), new Option(ui('carousel.portrait'), 'portrait'));
      format.replaceChildren(new Option(ui('carousel.pdf'), 'pdf'), new Option(ui('carousel.png'), 'png'), new Option(ui('carousel.both'), 'both'));
      go.textContent = ui('carousel.save');
      const scope = exportScope.bind(box, { left: true, extra: picked => (picked.scenes.length > CAROUSEL_MAX_PAGES ? ui('carousel.tooMany', { count: picked.scenes.length, max: CAROUSEL_MAX_PAGES }) : ''), onChange: picked => { go.disabled = !picked.scenes.length; } });
      this.pickFitting(box, scope);
      if (this.job) this.job.stopped = true;
      new MutationObserver((records, observer) => { if (dialog.hidden) { if (this.job) this.job.stopped = true; observer.disconnect(); } }).observe(dialog, { attributes: true, attributeFilter: ['hidden'] });   // (closed: stops)
      go.addEventListener('click', () => {
        const picked = scope.picked();
        if (!picked.scenes.length) return;
        go.disabled = true;
        progress.hidden = false;
        const job = this.job = { stopped: false };
        const options = { shape: shape.value, pdf: format.value !== 'png', png: format.value !== 'pdf', numbers: numbers.checked, zoom: fit.value === 'zoom' };
        this.save(picked, options, job, (done, total) => { progress.textContent = ui('pictures.progress', { done, total }); }).then(saved => {
          if (!saved || saved === 'part') { showToast(ui(saved ? 'carousel.stoppedPart' : 'carousel.stopped')); return; }
          if (box.isConnected && !dialog.hidden) editor.closeDialog();   // (never a window opened since)
          showToast(ui('carousel.saved'));
        }).catch(error => {
          go.disabled = false;
          progress.textContent = ui('pictures.failed', { error: error && error.message ? error.message : String(error) });
        });
      });
    },

    /** At the start: when the whole talk has more pages than a post takes, the first talk version that fits is chosen instead (if there is one); never when Share and export's bar chose the slides (round 310: its choice holds, the note says the post is too long). */
    pickFitting(box, scope) {
      if (outputScope.forced || scope.picked().scenes.length <= CAROUSEL_MAX_PAGES) return;
      const fitting = Array.from(box.querySelectorAll('input[name="scope"]')).find(input => input.value !== '' && input.value !== 'current' && [exportScope.scenesFor(input.value, false).filter(scene => !scene.hasAttribute('data-skip')).length].some(count => count > 0 && count <= CAROUSEL_MAX_PAGES));
      if (!fitting) return;
      fitting.checked = true;
      fitting.dispatchEvent(new Event('change'));
    },

    /** Draws every page and downloads the PDF and/or the PNG pictures; resolves true when saved, false when the window was closed first. */
    async save(picked, options, job, onProgress) {
      const scenes = picked.scenes, [width, height] = CAROUSEL_SHAPES[options.shape], scale = options.pdf ? 2 : 1;
      const layout = carouselLayout(width, height, options.numbers);
      const base = exportStem(picked.route) + '-carousel-' + (options.shape === 'square' ? '1x1' : '4x5');
      const zip = options.png && scenes.length > 1 ? zipWriter.start() : null, pages = [];
      const drawn = await slidePictures.eachSlide(scenes, job, onProgress, async (scene, at) => {
        const canvas = await this.page(scene, options.numbers ? (at + 1) + '/' + scenes.length : '', layout, scale, picked.route, options.zoom);
        if (options.pdf) pages.push({ width: width * 0.75, height: height * 0.75, pixelWidth: canvas.width, pixelHeight: canvas.height, data: await canvasToBlob(canvas, 'image/jpeg', 0.92) });   // (a CSS pixel is 0.75 point)
        if (options.png) {
          const small = scale === 1 ? canvas : this.smaller(canvas, width, height);
          const png = await canvasToBlob(small, 'image/png');
          if (small !== canvas) small.width = small.height = 0;   // (its memory back at once: a phone allows only so much canvas)
          const name = numberedPictureName(at, scenes.length, exportScope.slugOf(scene.getAttribute('data-name')));
          if (job.stopped) { canvas.width = canvas.height = 0; return false; }   // (round 319: a window closed while the page was drawn downloads nothing)
          if (!zip) downloadFile(base + '-' + name, png, 'image/png');
          else if (!(await zipWriter.add(zip, name, png, () => job.stopped))) { canvas.width = canvas.height = 0; return false; }
        }
        canvas.width = canvas.height = 0;
      });
      if (!drawn || job.stopped) return false;
      if (zip) downloadFile(base + '.zip', zipWriter.finish(zip), 'application/zip');
      if (options.png && options.pdf) await new Promise(resolve => setTimeout(resolve, 350));   // (two downloads at once: some browsers drop the second)
      if (job.stopped) return options.png && options.pdf ? 'part' : false;   // (the pictures are saved by now)
      if (options.pdf) downloadFile(base + '.pdf', new Blob(carouselPdf(pages, editorTitle()), { type: 'application/pdf' }), 'application/pdf');
      return true;
    },

    /** One page as a canvas (`scale` times the page size): the theme's background, the slide's finished picture on it (zoom: its part with words and pictures, as large as fits), the page number. */
    async page(scene, number, layout, scale, route, zoom) {
      const style = getComputedStyle(root), crop = zoom ? carouselCrop(slidePictures.contentBounds(scene, { route }), layout.area) : { x: 0, y: 0, width: 1, height: 1 };
      const slide = zoom ? carouselFit(crop, layout.area) : layout.slide;
      const width = Math.min(4096, Math.round(slide.width * scale / crop.width)), height = Math.round(width * 9 / 16);   // (the whole slide drawn so large that its part fills the place sharply)
      const picture = await createImageBitmap(await slidePictures.draw(scene, { width, height, route }));   // (no step: the last click)
      const canvas = document.createElement('canvas');
      canvas.width = layout.width * scale;
      canvas.height = layout.height * scale;
      const context = canvas.getContext('2d');
      context.fillStyle = style.getPropertyValue('--color-background').trim() || '#000';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.imageSmoothingQuality = 'high';
      context.drawImage(picture, crop.x * width, crop.y * height, crop.width * width, crop.height * height, slide.x * scale, slide.y * scale, slide.width * scale, slide.height * scale);
      picture.close();
      carouselExtendEdges(context, slide, scale, undefined, context.fillStyle);   // (round 310: the slide's own backdrop out to the page edges: no lighter rectangle, no empty bands)
      if (number && layout.number) {
        const font = '600 ' + layout.number.size * scale + 'px ' + (style.getPropertyValue('--font-body').trim() || 'sans-serif');
        await fontsOrCap(document.fonts.load(font, number), CONFIG.fontWaitMs);   // (round 300: a font that never comes does not stop the export)
        context.font = font;
        context.fillStyle = style.getPropertyValue('--color-text-muted').trim() || '#888';
        context.textAlign = 'center';
        context.textBaseline = 'alphabetic';
        context.fillText(number, layout.number.x * scale, layout.number.y * scale);
      }
      return canvas;
    },

    /** A copy of a canvas drawn at the page's own size (the PNG pictures when the pages were drawn twice as large for the PDF). */
    smaller(canvas, width, height) {
      const small = document.createElement('canvas');
      small.width = width;
      small.height = height;
      const context = small.getContext('2d');
      context.imageSmoothingQuality = 'high';
      context.drawImage(canvas, 0, 0, width, height);
      return small;
    },
  };

  /** Where a 16:9 slide goes on a page of width x height (pixels): fitted inside a margin of 5% of the width and centred; with
      `numbered`, room below it for the page number, whose centre x, baseline y and size are returned too. Whole pixels. */
  function carouselLayout(width, height, numbered) {
    const margin = Math.round(width * 0.05), size = numbered ? Math.round(width * 0.03) : 0, band = numbered ? size * 2 : 0;
    const scale = Math.min((width - 2 * margin) / 1600, (height - 2 * margin - 2 * band) / 900);
    const slideWidth = Math.round(1600 * scale), slideHeight = Math.round(900 * scale);
    const slide = { x: Math.round((width - slideWidth) / 2), y: Math.round((height - slideHeight) / 2), width: slideWidth, height: slideHeight };
    const area = { x: margin, y: margin + band, width: width - 2 * margin, height: height - 2 * margin - 2 * band };   // (the room a zoomed slide may fill)
    return { width, height, slide, area, number: numbered ? { x: Math.round(width / 2), y: height - margin, size } : null };
  }
  /** Runs the slide drawn at `slide` (page pixels, times `scale`) on to the canvas edges: each band is the slide's outer line of pixels, smoothed (through `strip`, 24 pixels long)
      and stretched, so its glow and gradient go on to the page's edges without a seam, and a thin line that touches the edge (a ring of hero art) never streaks across the band.
      An edge line that varies a lot (a picture at the slide's edge) would streak: its band is blended into `background` (the theme's), fully from a spread of 144 of 255 in one colour channel. */
  function carouselExtendEdges(context, slide, scale, strip = document.createElement('canvas'), background = '') {
    const canvas = context.canvas, x = Math.round(slide.x * scale), y = Math.round(slide.y * scale), w = Math.round(slide.width * scale), h = Math.round(slide.height * scale);
    if (w < 4 || h < 4) return;
    const right = x + w, bottom = y + h, N = 24;   // (a pixel inside the edge is read: the very edge may be blended with the page)
    strip.width = strip.height = N;
    const small = strip.getContext('2d');
    small.imageSmoothingQuality = 'high';
    const band = (from, to, along) => {   // from, to: [x, y, width, height]; along: the line runs across (true) or down
      if (to[2] <= 0 || to[3] <= 0) return;
      const size = along ? [N, 1] : [1, N];
      small.clearRect(0, 0, N, N);
      small.drawImage(canvas, ...from, 0, 0, ...size);
      context.drawImage(strip, 0, 0, ...size, ...to);
      const share = background && small.getImageData ? carouselEdgeSpread(small.getImageData(0, 0, ...size).data) : 0;
      if (share <= 0) return;
      context.save();
      context.globalAlpha = share;
      context.fillStyle = background;
      context.fillRect(...to);
      context.restore();
    };
    band([x + 1, y, 1, h], [0, y, x, h], false);
    band([right - 2, y, 1, h], [right, y, canvas.width - right, h], false);
    band([0, y + 1, canvas.width, 1], [0, 0, canvas.width, y], true);
    band([0, bottom - 2, canvas.width, 1], [0, bottom, canvas.width, canvas.height - bottom], true);
  }
  /** How much of the theme's background covers a carousel band (0 to 1), from its smoothed edge line (RGBA bytes): 0 up to a spread of 56 of 255 in a colour channel (a glow, a gradient), 1 from 144 (a picture). */
  function carouselEdgeSpread(data) {
    let spread = 0;
    for (let channel = 0; channel < 3; channel++) {
      let low = 255, high = 0;
      for (let at = channel; at < data.length; at += 4) { low = Math.min(low, data[at]); high = Math.max(high, data[at]); }
      spread = Math.max(spread, high - low);
    }
    return Math.min(1, Math.max(0, (spread - 56) / (144 - 56)));
  }
  /** The part of a 16:9 slide to show on a carousel page (all as parts of the slide, 0 to 1): the words and pictures (`bounds`) with a little room,
      grown to the shape of `area` where the slide allows it, centred on them. */
  function carouselCrop(bounds, area) {
    const pad = 0.03, shape = area.width / area.height;   // (the room around the words, as a part of the slide's width)
    let w = Math.min(16, (bounds.width + 2 * pad) * 16), h = Math.min(9, (bounds.height + 2 * pad * 16 / 9) * 9);   // (in slide units: 16 x 9)
    if (w / h < shape) w = Math.min(16, h * shape); else h = Math.min(9, w / shape);
    const centreX = (bounds.x + bounds.width / 2) * 16, centreY = (bounds.y + bounds.height / 2) * 9;
    const x = Math.min(16 - w, Math.max(0, centreX - w / 2)), y = Math.min(9 - h, Math.max(0, centreY - h / 2));
    return { x: x / 16, y: y / 9, width: w / 16, height: h / 9 };
  }
  /** Where a crop of the slide (carouselCrop) goes in `area`: as large as fits, centred. Whole pixels. */
  function carouselFit(crop, area) {
    const shape = (crop.width * 16) / (crop.height * 9), width = Math.round(Math.min(area.width, area.height * shape)), height = Math.round(width / shape);
    return { x: Math.round(area.x + (area.width - width) / 2), y: Math.round(area.y + (area.height - height) / 2), width, height };
  }

  /** A PDF of one JPEG picture per page, as the pieces of a Blob (ASCII text and the pictures' own data). pages: [{ width, height (points),
      pixelWidth, pixelHeight, data (the JPEG: a Blob or bytes) }]; title: the document's title. Objects: 1 catalog, 2 page list, 3 info,
      then a page, its picture and its drawing for each page. */
  function carouselPdf(pages, title) {
    const pieces = [], offsets = [];
    let length = 0;
    const add = piece => { pieces.push(piece); length += typeof piece === 'string' ? piece.length : (piece.size !== undefined ? piece.size : piece.length); };
    const object = (number, text) => { offsets[number] = length; add(number + ' 0 obj\n' + text + '\nendobj\n'); };
    const utf16 = text => '<FEFF' + String(text || '').split('').map(c => c.charCodeAt(0).toString(16).padStart(4, '0').toUpperCase()).join('') + '>';
    add('%PDF-1.4\n');
    object(1, '<< /Type /Catalog /Pages 2 0 R >>');
    object(2, '<< /Type /Pages /Kids [' + pages.map((page, at) => (4 + 3 * at) + ' 0 R').join(' ') + '] /Count ' + pages.length + ' >>');
    object(3, '<< /Title ' + utf16(title) + ' /Producer (Presentation.html) >>');
    pages.forEach((page, at) => {
      const n = 4 + 3 * at, size = page.data.size !== undefined ? page.data.size : page.data.length;
      const width = +page.width.toFixed(2), height = +page.height.toFixed(2), draw = 'q ' + width + ' 0 0 ' + height + ' 0 0 cm /Im0 Do Q';
      object(n, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + width + ' ' + height + '] /Resources << /XObject << /Im0 ' + (n + 1) + ' 0 R >> >> /Contents ' + (n + 2) + ' 0 R >>');
      offsets[n + 1] = length;
      add((n + 1) + ' 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + page.pixelWidth + ' /Height ' + page.pixelHeight + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + size + ' >>\nstream\n');
      add(page.data);
      add('\nendstream\nendobj\n');
      object(n + 2, '<< /Length ' + draw.length + ' >>\nstream\n' + draw + '\nendstream');
    });
    const start = length, count = 4 + 3 * pages.length;
    add('xref\n0 ' + count + '\n0000000000 65535 f \n' + offsets.slice(1).map(at => String(at).padStart(10, '0') + ' 00000 n \n').join(''));
    add('trailer\n<< /Size ' + count + ' /Root 1 0 R /Info 3 0 R >>\nstartxref\n' + start + '\n%%EOF\n');
    return pieces;
  }
