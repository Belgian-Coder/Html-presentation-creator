//@ Section 19d: pictureTools, the Image section's Shape (data-mask on the picture or its frame, css/05) and Make a colour transparent / Remove background (a new PNG made on a canvas), with their pure pixel helpers.
//@ uses: hexToRgb, editor, editorCanvas, editorTools, escapeHtml, ui, showToast, addAsset, writeAssetsOf, clamp (from 13-themes, 17-editor-core, 18-editor-canvas, 19-tools-style, 03-helpers, 04-texts, 03c-interface, 15-images, 02-state)
//@ where: editor-only
  /* ===========================================================================
     19d. PICTURE TOOLS (Image › Shape, Make a colour transparent, Remove background)
     =========================================================================== */

  /** The shapes of Image › Shape: [value of data-mask, interface text]. '' = the box as the theme draws it. css/05 draws them. */
  const PICTURE_MASKS = [['', 'editor.maskNone'], ['circle', 'editor.maskCircle'], ['rounded', 'editor.maskRounded'], ['squircle', 'editor.maskSquircle'], ['blob', 'editor.maskBlob'], ['arch', 'editor.maskArch']];
  const MAX_COLOUR_DISTANCE = 764.83;   // (black to white in colourDistance before it is scaled to 100)

  /** How far apart two colours [r, g, b] look, from 0 (the same) to 100 (black and white): the "redmean" weighting of eyes. */
  function colourDistance(a, b) {
    const mean = (a[0] + b[0]) / 2, red = a[0] - b[0], green = a[1] - b[1], blue = a[2] - b[2];
    return Math.sqrt((2 + mean / 256) * red * red + 4 * green * green + (2 + (255 - mean) / 256) * blue * blue) / MAX_COLOUR_DISTANCE * 100;
  }

  /** How much of a pixel at `distance` from the colour to clear stays: 0 within `tolerance`, rising to 1 over a soft edge just past it. */
  function keptAlpha(distance, tolerance) {
    const soft = Math.max(3, tolerance / 2);
    return clamp((distance - tolerance) / soft, 0, 1);
  }

  /** Makes every pixel of `data` (RGBA, as ImageData) close to `colour` transparent, with a soft edge. Returns how many pixels changed. */
  function clearColour(data, colour, tolerance) {
    let changed = 0;
    for (let at = 0; at < data.length; at += 4) {
      const keep = keptAlpha(colourDistance([data[at], data[at + 1], data[at + 2]], colour), tolerance);
      if (keep < 1 && data[at + 3]) { data[at + 3] = Math.round(data[at + 3] * keep); changed++; }
    }
    return changed;
  }

  /** Remove background: the background colour is the one most corners share; from those corners, the pixels joined to them that look
      like it (within `tolerance`) become transparent, and the pixels on the border of that area fade with the soft edge. A plain
      background goes; the same colour inside the subject, and a subject that touches a corner, stay. Returns how many pixels changed. */
  function clearFromCorners(data, width, height, tolerance) {
    const colourAt = index => [data[index * 4], data[index * 4 + 1], data[index * 4 + 2]];
    const corners = [0, width - 1, (height - 1) * width, height * width - 1];
    const alike = (index, reference) => data[index * 4 + 3] < 16 || colourDistance(colourAt(index), reference) <= tolerance;
    const reference = corners.map(colourAt).reduce((best, colour) => (corners.filter(index => alike(index, colour)).length > corners.filter(index => alike(index, best)).length ? colour : best));
    const state = new Uint8Array(width * height);   // 0 = not reached, 1 = cleared, 2 = on the border of the cleared area
    const stack = corners.filter(index => alike(index, reference));
    stack.forEach(index => { state[index] = 1; });
    const edge = [];
    while (stack.length) {
      const index = stack.pop(), x = index % width;
      [x > 0 && index - 1, x < width - 1 && index + 1, index >= width && index - width, index < (height - 1) * width && index + width].forEach(next => {
        if (next === false || state[next]) return;
        if (alike(next, reference)) { state[next] = 1; stack.push(next); } else { state[next] = 2; edge.push(next); }
      });
    }
    let changed = 0;
    state.forEach((cleared, index) => { if (cleared === 1 && data[index * 4 + 3]) { data[index * 4 + 3] = 0; changed++; } });
    edge.forEach(index => {
      const keep = keptAlpha(colourDistance(colourAt(index), reference), tolerance);
      if (keep < 1) { data[index * 4 + 3] = Math.round(data[index * 4 + 3] * keep); changed++; }
    });
    return changed;
  }

  const pictureTools = {
    cutout: null,   // the open Make a colour transparent part: { key, colour, tolerance, mode ('colour' or 'background'), base (the pad's pixels) }

    /** The Image section's Shape field (a radius slider for Rounded) and the Make a colour transparent part. */
    sectionHtml(element, image) {
      const mask = element.getAttribute('data-mask') || '';
      const radius = parseInt(element.style.getPropertyValue('--mask-radius'), 10) || 32;
      return editor.field('editor.pictureShape', '<select data-tool-field="pictureMask">' + PICTURE_MASKS.map(([value, label]) => '<option value="' + value + '"' + (value === mask ? ' selected' : '') + '>' + escapeHtml(ui(label)) + '</option>').join('') + '</select>', ui('editor.pictureShapeNote')) +
        (mask === 'rounded' ? '<div class="picture-slider">' + editor.field('editor.maskRadius', '<input type="range" data-tool-field="maskRadius" min="4" max="200" step="2" value="' + radius + '"><output>' + radius + ' px</output>') + '</div>' : '') +
        this.cutoutHtml(image);
    },
    /** Which picture the open cutout part belongs to (another slide or element closes it). */
    keyNow() { return (editor.selected ? editor.selected.getAttribute('data-name') : '') + '/' + String(editorCanvas.selectedPath); },
    /** The button, or the open part: the picture to click, Tolerance, Pick from screen, Remove background, Apply and Cancel. */
    cutoutHtml(image) {
      if (this.cutout && this.cutout.key !== this.keyNow()) this.cutout = null;
      if (!this.cutout) return '<div class="editor-buttons"><button data-action="cutout-open" data-ui="editor.cutoutButton" data-ui-title="editor.cutoutTooltip"></button></div>';
      const { colour, tolerance, mode } = this.cutout;
      const swatch = colour ? '<i class="cutout-swatch" style="background: rgb(' + colour.join(' ') + ')"></i>' : '';
      return '<div class="picture-cutout"><p class="editor-note">' + escapeHtml(ui(mode === 'background' ? 'editor.cutoutBackgroundNote' : 'editor.cutoutNote')) + '</p>' +
        '<canvas class="cutout-pad" role="img" aria-label="' + escapeHtml(ui('editor.cutoutPad')) + '" data-ratio="' + (image.naturalWidth / image.naturalHeight || 1) + '"></canvas>' +
        '<div class="picture-slider">' + editor.field('editor.cutoutTolerance', '<input type="range" data-cutout="tolerance" min="0" max="60" step="1" value="' + tolerance + '"><output>' + tolerance + '</output>') + '</div>' +
        '<div class="editor-buttons">' + swatch + (typeof window.EyeDropper === 'function' ? '<button data-action="cutout-screen" data-ui="editor.cutoutScreen"></button>' : '') +
        '<button data-action="cutout-background" data-ui="editor.cutoutBackground" aria-pressed="' + (mode === 'background') + '"></button></div>' +
        '<div class="editor-buttons"><button class="is-primary" data-action="cutout-apply" data-ui="editor.cutoutApply"' + (mode === 'colour' && !colour ? ' disabled' : '') + '></button><button data-action="cutout-cancel" data-ui="editor.cutoutCancel"></button></div></div>';
    },
    /** After the panel is drawn: the pad shows the picture (as it would be after Apply), a click on it picks the colour, the slider redraws it. */
    upgrade(body) {
      const radius = body.querySelector('[data-tool-field="maskRadius"]');
      if (radius) radius.addEventListener('input', () => { radius.nextElementSibling.textContent = radius.value + ' px'; });
      const pad = body.querySelector('.cutout-pad'), item = editorCanvas.selected, image = item && (item.matches('img') ? item : item.querySelector('img'));
      if (!pad || !image || !this.cutout) return;
      const width = 220, height = Math.max(1, Math.round(width / Number(pad.dataset.ratio)));
      Object.assign(pad, { width, height });
      const context = pad.getContext('2d', { willReadFrequently: true });
      const draw = () => {
        if (!this.cutout.base) {
          context.drawImage(image, 0, 0, width, height);
          this.cutout.base = context.getImageData(0, 0, width, height);
        }
        const preview = new ImageData(new Uint8ClampedArray(this.cutout.base.data), width, height);
        this.clearPixels(preview, this.cutout);
        context.putImageData(preview, 0, 0);
      };
      const finish = () => { try { draw(); } catch (error) { this.cutout.base = null; } };   // (a picture not loaded yet: drawn at the next redraw)
      if (image.complete) finish(); else image.addEventListener('load', finish, { once: true });
      pad.addEventListener('click', event => {
        if (!this.cutout.base) return;
        const box = pad.getBoundingClientRect();
        const x = clamp(Math.floor((event.clientX - box.left) / box.width * width), 0, width - 1), y = clamp(Math.floor((event.clientY - box.top) / box.height * height), 0, height - 1);
        const at = (y * width + x) * 4, data = this.cutout.base.data;
        this.choose([data[at], data[at + 1], data[at + 2]]);
      });
      const range = body.querySelector('[data-cutout="tolerance"]');
      range.addEventListener('input', () => { this.cutout.tolerance = Number(range.value); range.nextElementSibling.textContent = range.value; draw(); });
    },
    /** A colour picked (on the pad or from the screen): the colour mode with that colour. */
    choose(colour) {
      if (!this.cutout || !colour) return;
      Object.assign(this.cutout, { colour, mode: 'colour' });
      editor.renderPanel();
    },
    /** The open part's way of clearing, on `image` (ImageData): returns how many pixels changed. */
    clearPixels(image, { mode, colour, tolerance }) {
      if (mode === 'background') return clearFromCorners(image.data, image.width, image.height, tolerance);
      return colour ? clearColour(image.data, colour, tolerance) : 0;
    },
    /** The buttons of this part, by action. */
    actions(element) {
      const image = element && (element.matches('img') ? element : element.querySelector('img'));
      return {
        'cutout-open': () => { if (image) { this.cutout = { key: this.keyNow(), colour: null, tolerance: 15, mode: 'colour', base: null }; editor.renderPanel(); } },
        'cutout-cancel': () => { this.cutout = null; editor.renderPanel(); },
        'cutout-screen': () => editorTools.pickColour(hex => this.choose(hexToRgb(hex))),
        'cutout-background': () => { if (this.cutout) { this.cutout.mode = 'background'; editor.renderPanel(); } },
        'cutout-apply': () => { if (image && this.cutout) this.apply(image, this.cutout); },
      };
    },
    /** Apply: the whole picture is cleared on a canvas and becomes a new PNG file of the deck (one undo step; the old file stays for undo, Save drops it when nothing uses it). */
    apply(image, cutout) {
      if (!image.naturalWidth || !image.naturalHeight) { showToast(ui('editor.cropNotLoaded')); return; }
      const canvas = document.createElement('canvas');
      Object.assign(canvas, { width: image.naturalWidth, height: image.naturalHeight });
      const context = canvas.getContext('2d', { willReadFrequently: true });
      context.drawImage(image, 0, 0);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
      if (!this.clearPixels(pixels, cutout)) { showToast(ui('editor.cutoutNothing')); return; }
      context.putImageData(pixels, 0, 0);
      const dataUrl = canvas.toDataURL('image/png');
      const old = (image.getAttribute('data-asset') || 'picture').replace(/^img\//, '').replace(/\.[^.]+$/, '').replace(/-transparent(-\d+)?$/, '');
      this.cutout = null;
      editorCanvas.change(() => {
        const assets = editor.modelAssets();
        image.setAttribute('data-asset', addAsset(assets, dataUrl, old + '-transparent'));
        writeAssetsOf(editor.model, assets);
        image.setAttribute('src', dataUrl);
      }, { rerender: true });
      showToast(ui('editor.cutoutDone'));
    },
    /** Image › Shape and its radius: data-mask (and --mask-radius) on the selected picture or frame, one undo step. True when it was one of these fields. */
    changeField(field, input, element) {
      if (field !== 'pictureMask' && field !== 'maskRadius') return false;
      const mask = PICTURE_MASKS.some(([value]) => value === input.value) ? input.value : '';
      editorCanvas.change(() => {
        if (field === 'maskRadius') element.style.setProperty('--mask-radius', clamp(parseInt(input.value, 10) || 0, 4, 200) + 'px');
        else {
          if (mask) element.setAttribute('data-mask', mask); else element.removeAttribute('data-mask');
          if (mask) element.style.removeProperty('border-radius');   // (the shape draws the corners: Corners would fight it)
          if (mask !== 'rounded') element.style.removeProperty('--mask-radius');
        }
        editorTools.tidyStyle(element);
      });
      return true;
    },
  };

