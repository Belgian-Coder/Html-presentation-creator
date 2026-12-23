//@ Section 19: editorTools methods for Crop (on the slide), adding a comment, used colours.
//@ inside: const editorTools = { ... } (from 19-tools-check-go)
//@ uses: editor, colorSettings, rgbToHex, editorCanvas, clamp, escapeHtml, showToast, uiIcon, announce, applyInterfaceTexts, CONFIG, editorLayers, stage, viewBoxSides, wholePictureOf, showViewBox (from 17-editor-core-editor, 13-themes, 18-editor-canvas, 03-helpers, 03c-interface, 03b-icons, 04-texts, 01-config, 20-editor-extras, 02-state)
//@ where: editor-only
    /** ✂ Crop (Image section, double-click a picture, right-click, Ctrl+K "crop"): crop mode on the slide itself. The whole
        picture shows over the slide with a frame on the part that stays (the rest dimmed, a rule-of-thirds grid while
        dragging). Drag the picture to move it under the frame, a corner (Free: an edge too) to size the frame; the arrow
        keys move the picture; a small floating bar has the shapes (the slide's box, free, 1:1 …), Whole picture, Cancel and
        Crop. Enter or a click outside crops, Esc cancels. A shape other than the box's makes the picture fill the box.
        Writes --view-box: inset(top right bottom left) in % (the same as Zoom; object-view-box, js 02), one undo step. */
    openCrop(image) {
      this.cancelCrop();
      const own = wholePictureOf(image), natural = { w: own.w, h: own.h };   // (a cut-out shown where object-view-box is missing: the whole picture)
      if (!natural.w || !natural.h) { showToast(ui('editor.cropNotLoaded')); return; }
      const stageElement = editorCanvas.stageElement;
      const box = editorCanvas.boxInStage(image);
      const boxShape = image.offsetWidth && image.offsetHeight ? image.offsetWidth / image.offsetHeight : natural.w / natural.h;   // (as laid out: a turned or scaled picture keeps its own shape)
      const shapes = [['box', boxShape, 'editor.cropShapeBox'], ['free', 0, 'editor.cropShapeFree'], ['1:1', 1], ['4:3', 4 / 3], ['3:2', 3 / 2], ['16:9', 16 / 9]];
      const crop = Object.assign({ shapes }, this.cropStartOf(box, natural, viewBoxSides(image), shapes));   // the picture and the frame in slide pixels; the frame stays inside the picture
      const layer = this.makeCropLayer(own.whole), frameElement = layer.querySelector('.crop-frame');
      const bar = document.createElement('div');
      bar.className = 'editor-cropbar';
      bar.innerHTML = this.cropBarHtml(shapes);
      applyInterfaceTexts(bar);
      crop.draw = () => this.drawCrop(crop, layer, bar);
      const end = () => {
        window.removeEventListener('resize', crop.draw);
        document.removeEventListener('pointerdown', outside, true);
        document.removeEventListener('keydown', onKey, true);
        layer.remove(); bar.remove();
        image.classList.remove('is-cropping');
        if (!image.getAttribute('class')) image.removeAttribute('class');
        stageElement.classList.remove('is-cropping');
        editor.element.classList.remove('is-cropping');
        this.cropEnd = null;
      };
      const finish = whole => {
        const rect = this.cropInsetOf(crop.frame, crop.pic);
        end();
        this.writeCrop(image, whole ? null : rect, natural, boxShape);
      };
      const outside = event => { if (layer.contains(event.target) || bar.contains(event.target)) return; event.preventDefault(); event.stopPropagation(); finish(false); };   // a press anywhere else crops
      const onKey = event => this.onCropKey(event, crop, bar, frameElement, end, finish);
      layer.addEventListener('pointerdown', event => this.dragCrop(event, crop, layer, stageElement));
      bar.addEventListener('click', event => this.onCropBarClick(event, crop, frameElement, end, finish));
      image.classList.add('is-cropping');   // (the picture itself hides while its whole shows; end puts it back before anything is written)
      stageElement.classList.add('is-cropping');
      editor.element.classList.add('is-cropping');
      stageElement.appendChild(layer);
      editor.element.appendChild(bar);
      window.addEventListener('resize', crop.draw);
      document.addEventListener('pointerdown', outside, true);
      document.addEventListener('keydown', onKey, true);
      this.cropEnd = end;
      crop.draw();
      frameElement.focus();
      announce(ui('editor.cropNote'), true);
    },
    /** The crop layer over the slide: the whole picture (`source`) and the frame with its eight edges. */
    makeCropLayer(source) {
      const layer = document.createElement('div');
      layer.className = 'crop-layer';
      layer.innerHTML = '<img class="crop-pic" alt="" draggable="false"><div class="crop-frame" tabindex="0" aria-label="' + escapeHtml(ui('editor.cropFrame')) + '">' +
        ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map(edge => '<i data-edge="' + edge + '"></i>').join('') + '</div>';
      layer.querySelector('.crop-pic').src = source;
      return layer;
    },
    /** A key in crop mode: Tab goes from the frame into the bar, Esc cancels, Enter crops, the arrows move the picture (Shift: further). */
    onCropKey(event, crop, bar, frameElement, end, finish) {
      if (bar.contains(event.target) && (event.key === 'Tab' || event.key === ' ' || (event.key === 'Enter' && event.target.closest('button')))) return;   // (the bar's buttons work as buttons)
      event.preventDefault(); event.stopPropagation();
      if (event.key === 'Tab') { const buttons = bar.querySelectorAll('button'); (buttons[event.shiftKey ? buttons.length - 1 : 0] || frameElement).focus(); return; }   // (from the frame into the bar)
      if (event.key === 'Escape') { end(); return; }
      if (event.key === 'Enter') { finish(false); return; }
      const step = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] })[event.key];
      if (!step) return;
      crop.pic.x += step[0] * (event.shiftKey ? 20 : 4); crop.pic.y += step[1] * (event.shiftKey ? 20 : 4);
      this.keepCropFrame(crop); crop.draw();
    },
    /** A button of the crop bar: Cancel, Whole picture, Crop, or a shape (the frame takes that shape). */
    onCropBarClick(event, crop, frameElement, end, finish) {
      const button = event.target.closest('[data-crop], [data-shape]');
      if (!button) return;
      if (button.dataset.crop === 'cancel') { end(); return; }
      if (button.dataset.crop) { finish(button.dataset.crop === 'whole'); return; }
      crop.shape = crop.shapes[button.dataset.shape];
      if (crop.shape[1]) crop.frame = this.cropRefit(crop.frame, this.cropRoom(crop.pic), crop.shape[1]);
      crop.draw();
      frameElement.focus();
    },
    /** Where crop mode starts: no crop yet, the picture covers the box and the frame is the box; a crop or zoom already there
        (`sides`, top right bottom left in %) shows that part, in the shape it has. Returns { shape, frame, pic } in slide pixels. */
    cropStartOf(box, natural, sides, shapes) {
      let shape = shapes[0];
      const frame = { x: box.left, y: box.top, w: box.width, h: box.height };
      const pic = { w: Math.max(box.width, box.height * natural.w / natural.h) };
      pic.h = pic.w * natural.h / natural.w;
      pic.x = box.left + (box.width - pic.w) / 2;
      pic.y = box.top + (box.height - pic.h) / 2;
      if (sides) {
        const [top, right, bottom, left] = sides, kept = { w: 100 - left - right, h: 100 - top - bottom };
        if (kept.w > 1 && kept.h > 1) {
          const ratio = kept.w * natural.w / (kept.h * natural.h);
          frame.w = Math.min(box.width, box.height * ratio); frame.h = frame.w / ratio;
          frame.x = box.left + (box.width - frame.w) / 2; frame.y = box.top + (box.height - frame.h) / 2;
          pic.w = frame.w * 100 / kept.w; pic.h = pic.w * natural.h / natural.w;
          pic.x = frame.x - left / 100 * pic.w; pic.y = frame.y - top / 100 * pic.h;
          shape = shapes.find(item => item[1] && Math.abs(item[1] / ratio - 1) < .02) || shapes[1];
        }
      }
      return { shape, frame, pic };
    },
    /** Where the crop frame may go: inside the picture (which may run off the slide), as { l, t, r, b }. */
    cropRoom(pic) { return { l: pic.x, t: pic.y, r: pic.x + pic.w, b: pic.y + pic.h }; },
    /** The largest crop frame of shape `ratio` round the middle of `frame`, inside `limit`. */
    cropRefit(frame, limit, ratio) {
      let w = Math.min(frame.w, limit.r - limit.l), h = w / ratio;
      if (h > limit.b - limit.t) { h = limit.b - limit.t; w = h * ratio; }
      return { x: clamp(frame.x + frame.w / 2 - w / 2, limit.l, limit.r - w), y: clamp(frame.y + frame.h / 2 - h / 2, limit.t, limit.b - h), w, h };
    },
    /** The crop frame while handle `edge` (nw, n, … w) is dragged to `point`: with a shape (`ratio`) the opposite corner and the
        shape stay; free, the sides the handle holds follow the pointer. Never smaller than 30 px, never outside `limit`. */
    cropDragFrame(edge, still, point, limit, ratio) {
      const MIN = 30;
      if (ratio) {
        const east = edge.includes('e'), south = edge.includes('s'), anchor = { x: east ? still.x : still.x + still.w, y: south ? still.y : still.y + still.h };
        let w = clamp(east ? point.x - anchor.x : anchor.x - point.x, MIN, east ? limit.r - anchor.x : anchor.x - limit.l), h = w / ratio;
        const roomY = south ? limit.b - anchor.y : anchor.y - limit.t;
        if (h > roomY) { h = roomY; w = h * ratio; }
        return { x: east ? anchor.x : anchor.x - w, y: south ? anchor.y : anchor.y - h, w, h };
      }
      let { x, y } = still, right = still.x + still.w, bottom = still.y + still.h;
      if (edge.includes('w')) x = clamp(point.x, limit.l, right - MIN);
      if (edge.includes('e')) right = clamp(point.x, x + MIN, limit.r);
      if (edge.includes('n')) y = clamp(point.y, limit.t, bottom - MIN);
      if (edge.includes('s')) bottom = clamp(point.y, y + MIN, limit.b);
      return { x, y, w: right - x, h: bottom - y };
    },
    /** The part of the picture inside the crop frame, in % of the picture: { x, y, w, h }. */
    cropInsetOf(frame, pic) {
      return { x: (frame.x - pic.x) / pic.w * 100, y: (frame.y - pic.y) / pic.h * 100, w: frame.w / pic.w * 100, h: frame.h / pic.h * 100 };
    },
    /** The picture moves under the crop frame: it is kept so that the frame stays inside it. */
    keepCropFrame(crop) {
      crop.pic.x = clamp(crop.pic.x, crop.frame.x + crop.frame.w - crop.pic.w, crop.frame.x);
      crop.pic.y = clamp(crop.pic.y, crop.frame.y + crop.frame.h - crop.pic.h, crop.frame.y);
    },
    /** The floating bar of crop mode: the shapes, Whole picture, Cancel and Crop. */
    cropBarHtml(shapes) {
      return '<div class="ctl-seg" role="group" aria-label="' + escapeHtml(ui('editor.cropShape')) + '">' + shapes.map(([name, , label], index) =>
          '<button data-shape="' + index + '" aria-pressed="false">' + escapeHtml(label ? ui(label) : name) + '</button>').join('') + '</div><span class="quickbar-gap"></span>' +
        '<button data-crop="whole">' + escapeHtml(ui('editor.cropWhole')) + '</button>' +
        '<button class="is-icon" data-crop="cancel" data-ui-title="editor.cropCancel" data-ui-aria-label="editor.cropCancel">' + uiIcon('close') + '</button>' +
        '<button class="is-icon is-primary" data-crop="apply" data-ui-title="editor.cropApply" data-ui-aria-label="editor.cropApply">' + uiIcon('check') + '</button>';
    },
    /** Draws crop mode: the picture, the frame, the pressed shape, and the bar under the frame (above it when there is no room). */
    drawCrop(crop, layer, bar) {
      const picElement = layer.querySelector('.crop-pic'), frameElement = layer.querySelector('.crop-frame');
      const set = (element, x, y, w, h) => Object.assign(element.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
      set(picElement, crop.pic.x, crop.pic.y, crop.pic.w, crop.pic.h);
      set(frameElement, crop.frame.x, crop.frame.y, crop.frame.w, crop.frame.h);
      layer.classList.toggle('is-free', !crop.shape[1]);   // (only a free frame has edge handles)
      bar.querySelectorAll('[data-shape]').forEach(button => button.setAttribute('aria-pressed', crop.shapes[button.dataset.shape] === crop.shape));
      const at = frameElement.getBoundingClientRect(), size = bar.getBoundingClientRect();
      const top = at.bottom + 14 + size.height < window.innerHeight - 8 ? at.bottom + 14 : Math.max(8, at.top - size.height - 14);
      Object.assign(bar.style, { left: clamp(at.left + at.width / 2 - size.width / 2, 8, Math.max(8, window.innerWidth - size.width - 8)) + 'px', top: top + 'px' });
    },
    /** A press in crop mode: on the picture it moves under the frame, on a handle the frame changes size, until the pointer lets go. */
    dragCrop(event, crop, layer, stageElement) {
      if (event.button !== 0) return;
      event.preventDefault(); event.stopPropagation();
      layer.querySelector('.crop-frame').focus();
      layer.classList.add('is-dragging');
      const handle = event.target.closest('[data-edge]'), edge = handle ? handle.dataset.edge : '';
      const place = stageElement.getBoundingClientRect(), start = { frame: Object.assign({}, crop.frame), pic: Object.assign({}, crop.pic) }, from = { x: event.clientX, y: event.clientY };
      const move = pointer => {
        const dx = (pointer.clientX - from.x) / editorCanvas.scale, dy = (pointer.clientY - from.y) / editorCanvas.scale;
        const point = { x: (pointer.clientX - place.left) / editorCanvas.scale, y: (pointer.clientY - place.top) / editorCanvas.scale };
        if (!edge) { crop.pic.x = start.pic.x + dx; crop.pic.y = start.pic.y + dy; this.keepCropFrame(crop); }
        else crop.frame = this.cropDragFrame(edge, start.frame, point, this.cropRoom(crop.pic), crop.shape[1]);
        crop.draw();
      };
      const stop = () => {
        layer.classList.remove('is-dragging');
        ['pointermove', 'pointerup', 'pointercancel'].forEach((type, i) => window.removeEventListener(type, i ? stop : move));
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', stop);
      window.addEventListener('pointercancel', stop);
    },
    /** Writes the crop as --view-box: inset(…) in % with data-crop (never read as a Zoom), one undo step; `rect` null or
        (nearly) all of it takes the crop away. A shape other than the box's makes the part fill the box (never stretched). */
    writeCrop(image, rect, natural, boxShape) {
      const percent = value => (Math.round(clamp(value, 0, 100) * 100) / 100) + '%';
      editorCanvas.change(() => {
        image.style.removeProperty('object-view-box');   // (an older file's)
        if (!rect || (rect.w > 99.5 && rect.h > 99.5)) { image.style.removeProperty('--view-box'); image.removeAttribute('data-crop'); }
        else {
          image.style.setProperty('--view-box', 'inset(' + [rect.y, 100 - rect.x - rect.w, 100 - rect.y - rect.h, rect.x].map(percent).join(' ') + ')'); image.setAttribute('data-crop', '');
          if (Math.abs(rect.w / rect.h * (natural.w / natural.h) / boxShape - 1) > .02 && ['', 'fill'].includes(image.style.objectFit)) image.style.objectFit = 'cover';
        }
        if (!image.getAttribute('style')) image.removeAttribute('style');
      });
      showViewBox(image);
    },
    /** Leaves crop mode without writing anything (the slide is drawn again, another slide opens, Esc). */
    cancelCrop() { if (this.cropEnd) this.cropEnd(); },
    /** Add a comment (right-click, Edit menu): the Comments tab with the cursor in its new-comment field. */
    openComment(element) {
      if (!element) { showToast(ui('cmd.needsElement')); return; }
      editor.panelTab = 'comments';
      editor.renderPanel();
      editorCommands.openDock('right');
      const field = editor.element.querySelector('.editor-panel-body .comment-new');
      if (field) field.focus();
    },
    /** The slide's background pane: the theme's colours, the gradients and patterns (each on the slide's own colour) and the
        pictures already in the presentation. The pointer on a colour or gradient shows it on the slide. */
    backgroundGalleryHtml() {
      const scene = editor.selected, assets = editor.modelAssets();
      const gradient = scene.style.getPropertyValue('--background-gradient').trim(), colour = scene.style.backgroundColor, picture = scene.getAttribute('data-asset-background');
      const colours = [['--color-background', 'editor.bgThemeBackground'], ['--color-surface', 'editor.bgThemeSurface'], ['--color-accent', 'editor.colourAccent'], ['--color-teal', 'editor.colourTeal'],
        ['--color-violet', 'editor.colourViolet'], ['--color-rose', 'editor.colourRose']].map(([token, label]) => editorGallery.tile({
        attrs: 'data-action="set-background" data-colour="var(' + token + ')"', name: ui(label), current: colour === 'var(' + token + ')', preview: 'c:var(' + token + ')',
        demo: '<span class="gallery-demo" aria-hidden="true" style="background-color: var(' + token + ')"></span>' })).join('');
      const gradients = BACKGROUND_GRADIENTS.map(([value, label]) => editorGallery.tile({
        attrs: 'data-action="pick-gradient" data-value="' + escapeHtml(value) + '"', name: ui(label), current: value === gradient, preview: 'g:' + value,
        demo: '<span class="gallery-demo" aria-hidden="true" style="background: ' + escapeHtml(value ? value + ', ' : '') + 'var(--color-background)"></span>' })).join('');
      // (the pictures are filled in by fillBackgroundPictures: their data is not repeated in this text)
      const pictures = Object.keys(assets).filter(name => /^data:image\//.test(assets[name])).slice(0, 12).map(name => editorGallery.tile({
        attrs: 'data-action="set-background" data-asset="' + escapeHtml(name) + '"', name: name.replace(/^.*\//, ''), current: name === picture,
        demo: '<span class="gallery-demo gallery-look" aria-hidden="true"><img alt="" data-source="' + escapeHtml(name) + '"></span>' })).join('');
      return editorGallery.group(ui('editor.bgGroupColours'), colours) + editorGallery.group(ui('editor.backgroundGradient'), gradients) + (pictures ? editorGallery.group(ui('editor.bgGroupPictures'), pictures) : '');
    },
    /** The pane's picture tiles show their files. */
    fillBackgroundPictures(list) {
      const assets = editor.modelAssets();
      list.querySelectorAll('img[data-source]').forEach(image => { image.src = assets[image.dataset.source]; });
    },
    /** The pointer on a colour or gradient of the pane: the slide shows it until the pointer leaves. */
    previewBackground(tile) {
      const scene = editorCanvas.scene, before = scene.getAttribute('style'), [kind, value] = [tile.dataset.preview[0], tile.dataset.preview.slice(2)];
      if (kind === 'c') scene.style.backgroundColor = value;
      else if (value) scene.style.setProperty('--background-gradient', value);
      else scene.style.removeProperty('--background-gradient');
      return () => { if (before === null) scene.removeAttribute('style'); else scene.setAttribute('style', before); };
    },
    /** A colour (the theme's, so it follows a change of theme) or a picture of the presentation becomes the slide's background: one undo step. */
    setBackground(tile) {
      const scene = editor.selected;
      if (!scene) return;
      editor.edit(() => {
        if (tile.colour) scene.style.backgroundColor = tile.colour;
        else scene.setAttribute('data-asset-background', tile.asset);
      }, { node: scene });
    },
    /** A background gradient (or none) over the slide's colour and image: --background-gradient (css/05); one undo step. */
    setBackgroundGradient(value) {
      const scene = editor.selected;
      if (!scene || !BACKGROUND_GRADIENTS.some(([known]) => known === value)) return;
      editor.edit(() => { if (value) scene.style.setProperty('--background-gradient', value); else { scene.style.removeProperty('--background-gradient'); scene.removeAttribute('data-background-drift'); } if (!scene.getAttribute('style')) scene.removeAttribute('style'); }, { node: scene });
    },
    /** The Slide tab: background colour, picture, video and gradient, and Save as layout. */
    slideSectionHtml(scene) {
      const colour = scene.style.backgroundColor ? this.toHex(getComputedStyle(editorCanvas.scene || scene).backgroundColor) : '';   // (the drawn copy: the model's slide is never drawn)   // (a theme colour, var(…), shows as its colour)
      const dim = Math.round((parseFloat(scene.style.getPropertyValue('--background-dim')) || 0) * 100);
      const gradient = scene.style.getPropertyValue('--background-gradient').trim();
      // no colour of its own: the picker shows the theme's background (not black)
      const own = String(colorSettings.valueOf('--color-background') || '').trim();   // (round 292: the theme's own hex, without asking the page for its style: a theme switch styled the whole editor twice)
      const themed = /^#[0-9a-f]{6}$/i.test(own) ? own : getComputedStyle(editorCanvas.scene || document.body).getPropertyValue('--color-background').trim(), parts = themed.match(/\d+(\.\d+)?/g);
      const fallback = /^#[0-9a-f]{6}$/i.test(themed) ? themed : parts && parts.length >= 3 && /^rgb/i.test(themed) ? rgbToHex(parts.slice(0, 3).map(Number)) : '#000000';
      return '<h4 data-ui="editor.sectionBackground"></h4>' +
        editor.field('editor.backgroundColour', '<input type="color" data-tool-field="backgroundColor" value="' + (colour || fallback) + '">') +
        '<div class="editor-field"><span>' + escapeHtml(ui('editor.backgroundGradient')) + '</span>' + editorGallery.summary(escapeHtml(ui(BACKGROUND_GRADIENTS.find(([value]) => value === gradient)?.[1] || 'editor.gradientNone')), 'bar-gradient', 'editor.chooseGradient') + '</div>' +
        (gradient && !scene.hasAttribute('data-asset-background') ? '<label class="editor-check"><input type="checkbox" data-tool-field="backgroundDrift"' + (scene.hasAttribute('data-background-drift') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.backgroundDrift')) + '</span></label>' : '') +
        '<div class="editor-buttons">' + (colour ? '<button data-action="background-colour-off" data-ui="editor.backgroundColourOff"></button>' : '') +
        (window.EyeDropper ? '<button data-action="pick-background" data-ui="editor.pickColour" data-ui-title="editor.pickColourTooltip"></button>' : '') +
        '<button data-action="background-image" data-ui="editor.backgroundImage"></button>' +
        (colour || gradient || scene.hasAttribute('data-asset-background') ? '<button data-action="background-all" data-ui-title="editor.backgroundAllTooltip">' + escapeHtml(editor.everySlideLabel()) + '</button>' : '') +   // section 20
        (scene.hasAttribute('data-asset-background') ? '<button data-action="background-image-off" data-ui="editor.backgroundImageOff"></button>' : '') + '</div>' +
        (scene.hasAttribute('data-asset-background') && !scene.hasAttribute('data-background-video') ? editor.field('editor.backgroundDim', '<input type="range" min="0" max="90" step="5" data-tool-field="backgroundDim" value="' + dim + '">') : '') +
        this.backgroundVideoHtml(scene) +
        '<h4 data-ui="editor.sectionTemplate"></h4><div class="editor-buttons"><button data-action="save-template" data-ui="editor.saveTemplate"></button></div>';
    },
    /** The Slide tab's background video: choose a clip; with one, Replace, Poster picture, Remove and how strongly the theme's background veils it. */
    backgroundVideoHtml(scene) {
      if (!scene.hasAttribute('data-background-video')) return '<div class="editor-buttons"><button data-action="background-video" data-ui="editor.bgVideo" data-ui-title="editor.bgVideoTooltip"></button></div>';
      const dim = Math.round((parseFloat(scene.style.getPropertyValue('--video-dim')) || 0.75) * 100);
      return '<h4 data-ui="editor.sectionBgVideo"></h4><div class="editor-buttons"><button data-action="background-video" data-ui="editor.bgVideoReplace"></button>' +
        '<button data-action="background-video-poster" data-ui="editor.bgVideoPoster" data-ui-title="editor.bgVideoPosterTooltip"></button><button data-action="background-video-off" data-ui="editor.bgVideoOff"></button></div>' +
        editor.field('editor.bgVideoDim', '<input type="range" min="50" max="95" step="5" data-tool-field="videoDim" value="' + dim + '">', ui('editor.bgVideoDimNote'));
    },
    /** The colours of your own this presentation already uses (texts and backgrounds), most used first: one click gives one to the selection. */
    usedColours() {
      const count = new Map();
      editor.modelScenes().forEach(scene => [scene, ...scene.querySelectorAll('[style]')].forEach(item => {
        ['color', 'background-color'].forEach(property => {
          const value = item.style.getPropertyValue(property).trim();
          if (!/^rgba?\(\d+, \d+, \d+(, 1)?\)$/.test(value)) return;   // solid colours only (the theme's own, var(…), are in the list above; see-through or oklch ones are not offered)
          const hex = this.toHex(value).toLowerCase();
          if (hex) count.set(hex, (count.get(hex) || 0) + 1);
        });
      }));
      return Array.from(count).sort((a, b) => b[1] - a[1]).slice(0, CONFIG.editor.usedColoursShown).map(([hex]) => hex);
    },
    /** The swatches of the colours this presentation uses, for Colour in the Style section. */
    usedColoursHtml() {
      const colours = this.usedColours();
      return colours.length ? '<div class="editor-swatches" role="group" aria-label="' + escapeHtml(ui('editor.usedColours')) + '"><span class="editor-note" data-ui="editor.usedColours"></span>' +
        colours.map(hex => '<button data-action="use-colour" data-colour="' + hex + '" style="--swatch: ' + hex + '" title="' + hex + '" aria-label="' + hex + '"></button>').join('') + '</div>' : '';
    },
    /** A CSS colour as #rrggbb ('' when it is no colour). */
    toHex(colour) {
      const read = /^\s*(?:color|oklab|oklch|lab|lch|hsl|hwb)/i.test(colour) && this.rgbaOf(colour);   // (color(srgb …) from color-mix: its numbers are no 0-255 channels)
      if (read) return rgbToHex(read.slice(0, 3));
      const match = String(colour).match(/\d+/g);
      if (!match || match.length < 3) return /^#[0-9a-f]{6}$/i.test(colour) ? colour : '';
      return rgbToHex(match.slice(0, 3).map(Number));
    },

