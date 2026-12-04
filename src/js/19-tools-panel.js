//@ Section 19: editorTools methods for Crop (on the slide), adding a comment, used colours, changes from the panel, buttons, inserted blocks.
//@ inside: const editorTools = { ... } (from 19-tools-check-findings)
//@ uses: editor, rgbToHex, editorCanvas, clamp, escapeHtml, showToast, uiIcon, announce, applyInterfaceTexts, CONFIG, editorLayers, stage (from 13-settings, 17-editor-core, 18-editor-canvas, 03-helpers, 01-config, 20-editor-extras, 02-state)
//@ where: editor-only
    /** ✂ Crop (Image section, double-click a picture, right-click, Ctrl+K "crop"): crop mode on the slide itself. The whole
        picture shows over the slide with a frame on the part that stays (the rest dimmed, a rule-of-thirds grid while
        dragging). Drag the picture to move it under the frame, a corner (Free: an edge too) to size the frame; the arrow
        keys move the picture; a small floating bar has the shapes (the slide's box, free, 1:1 …), Whole picture, Cancel and
        Crop. Enter or a click outside crops, Esc cancels. A shape other than the box's makes the picture fill the box.
        Writes object-view-box: inset(top right bottom left) in % (the same as Zoom), one undo step. */
    openCrop(image) {
      this.cancelCrop();
      const natural = { w: image.naturalWidth, h: image.naturalHeight };
      if (!natural.w || !natural.h) { showToast(ui('editor.cropNotLoaded')); return; }
      const stageElement = editorCanvas.stageElement;
      const box = editorCanvas.boxInStage(image);
      const boxShape = image.offsetWidth && image.offsetHeight ? image.offsetWidth / image.offsetHeight : natural.w / natural.h;   // (as laid out: a turned or scaled picture keeps its own shape)
      const SHAPES = [['box', boxShape, 'editor.cropShapeBox'], ['free', 0, 'editor.cropShapeFree'], ['1:1', 1], ['4:3', 4 / 3], ['3:2', 3 / 2], ['16:9', 16 / 9]];
      // the picture and the frame in slide pixels; the frame stays inside the picture
      let shape = SHAPES[0], frame = { x: box.left, y: box.top, w: box.width, h: box.height };
      const pic = { w: Math.max(box.width, box.height * natural.w / natural.h) };   // (no crop yet: the picture covers the box)
      pic.h = pic.w * natural.h / natural.w;
      pic.x = box.left + (box.width - pic.w) / 2;
      pic.y = box.top + (box.height - pic.h) / 2;
      const written = (image.style.getPropertyValue('object-view-box') || '').trim().match(/^inset\(([^)]*)\)$/);   // a crop or zoom already there: that part
      const sides = written ? written[1].trim().split(/\s+/).map(parseFloat) : [];
      if (sides.length && sides.every(Number.isFinite)) {
        const [top, right = top, bottom = top, left = right] = sides, kept = { w: 100 - left - right, h: 100 - top - bottom };
        if (kept.w > 1 && kept.h > 1) {
          const ratio = kept.w * natural.w / (kept.h * natural.h);
          frame.w = Math.min(box.width, box.height * ratio); frame.h = frame.w / ratio;
          frame.x = box.left + (box.width - frame.w) / 2; frame.y = box.top + (box.height - frame.h) / 2;
          pic.w = frame.w * 100 / kept.w; pic.h = pic.w * natural.h / natural.w;
          pic.x = frame.x - left / 100 * pic.w; pic.y = frame.y - top / 100 * pic.h;
          shape = SHAPES.find(item => item[1] && Math.abs(item[1] / ratio - 1) < .02) || SHAPES[1];
        }
      }
      const room = () => ({ l: pic.x, t: pic.y, r: pic.x + pic.w, b: pic.y + pic.h });   // where the frame may go: inside the picture (which may run off the slide)
      const MIN = 30;
      const layer = document.createElement('div');
      layer.className = 'crop-layer';
      layer.innerHTML = '<img class="crop-pic" alt="" draggable="false"><div class="crop-frame" tabindex="0" aria-label="' + escapeHtml(ui('editor.cropFrame')) + '">' +
        ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map(edge => '<i data-edge="' + edge + '"></i>').join('') + '</div>';
      const picElement = layer.querySelector('.crop-pic'), frameElement = layer.querySelector('.crop-frame');
      picElement.src = image.currentSrc || image.src;
      const bar = document.createElement('div');
      bar.className = 'editor-cropbar';
      bar.innerHTML = '<div class="ctl-seg" role="group" aria-label="' + escapeHtml(ui('editor.cropShape')) + '">' + SHAPES.map(([name, , label], index) =>
          '<button data-shape="' + index + '" aria-pressed="false">' + escapeHtml(label ? ui(label) : name) + '</button>').join('') + '</div><span class="quickbar-gap"></span>' +
        '<button data-crop="whole">' + escapeHtml(ui('editor.cropWhole')) + '</button>' +
        '<button class="is-icon" data-crop="cancel" data-ui-title="editor.cropCancel" data-ui-aria-label="editor.cropCancel">' + uiIcon('close') + '</button>' +
        '<button class="is-icon is-primary" data-crop="apply" data-ui-title="editor.cropApply" data-ui-aria-label="editor.cropApply">' + uiIcon('check') + '</button>';
      applyInterfaceTexts(bar);
      const draw = () => {
        const set = (element, x, y, w, h) => Object.assign(element.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
        set(picElement, pic.x, pic.y, pic.w, pic.h);
        set(frameElement, frame.x, frame.y, frame.w, frame.h);
        layer.classList.toggle('is-free', !shape[1]);   // (only a free frame has edge handles)
        bar.querySelectorAll('[data-shape]').forEach(button => button.setAttribute('aria-pressed', SHAPES[button.dataset.shape] === shape));
        const at = frameElement.getBoundingClientRect(), size = bar.getBoundingClientRect();   // the bar under the frame (above it when there is no room)
        const top = at.bottom + 14 + size.height < window.innerHeight - 8 ? at.bottom + 14 : Math.max(8, at.top - size.height - 14);
        Object.assign(bar.style, { left: clamp(at.left + at.width / 2 - size.width / 2, 8, Math.max(8, window.innerWidth - size.width - 8)) + 'px', top: top + 'px' });
      };
      const keepFrame = () => {   // the picture moves under the frame: the frame stays inside it
        pic.x = clamp(pic.x, frame.x + frame.w - pic.w, frame.x);
        pic.y = clamp(pic.y, frame.y + frame.h - pic.h, frame.y);
      };
      const refit = () => {   // the largest frame of the chosen shape, round the middle of the present one
        const limit = room(), ratio = shape[1];
        let w = Math.min(frame.w, limit.r - limit.l), h = w / ratio;
        if (h > limit.b - limit.t) { h = limit.b - limit.t; w = h * ratio; }
        frame = { x: clamp(frame.x + frame.w / 2 - w / 2, limit.l, limit.r - w), y: clamp(frame.y + frame.h / 2 - h / 2, limit.t, limit.b - h), w, h };
      };
      const end = () => {
        window.removeEventListener('resize', draw);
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
        const percent = value => (Math.round(clamp(value, 0, 100) * 100) / 100) + '%';
        const rect = { x: (frame.x - pic.x) / pic.w * 100, y: (frame.y - pic.y) / pic.h * 100, w: frame.w / pic.w * 100, h: frame.h / pic.h * 100 };
        end();
        editorCanvas.change(() => {
          // (data-crop: a crop, never read as a Zoom, so a later Focus leaves it where it is)
          if (whole || (rect.w > 99.5 && rect.h > 99.5)) { image.style.removeProperty('object-view-box'); image.removeAttribute('data-crop'); }
          else {
            image.style.setProperty('object-view-box', 'inset(' + [rect.y, 100 - rect.x - rect.w, 100 - rect.y - rect.h, rect.x].map(percent).join(' ') + ')'); image.setAttribute('data-crop', '');
            // a shape other than the box's: the part fills the box (it is never stretched)
            if (Math.abs(rect.w / rect.h * (natural.w / natural.h) / boxShape - 1) > .02 && ['', 'fill'].includes(image.style.objectFit)) image.style.objectFit = 'cover';
          }
          if (!image.getAttribute('style')) image.removeAttribute('style');
        });
      };
      const outside = event => { if (layer.contains(event.target) || bar.contains(event.target)) return; event.preventDefault(); event.stopPropagation(); finish(false); };   // a press anywhere else crops
      const onKey = event => {
        if (bar.contains(event.target) && (event.key === 'Tab' || event.key === ' ' || (event.key === 'Enter' && event.target.closest('button')))) return;   // (the bar's buttons work as buttons)
        event.preventDefault(); event.stopPropagation();
        if (event.key === 'Tab') { const buttons = bar.querySelectorAll('button'); (buttons[event.shiftKey ? buttons.length - 1 : 0] || frameElement).focus(); return; }   // (from the frame into the bar)
        if (event.key === 'Escape') { end(); return; }
        if (event.key === 'Enter') { finish(false); return; }
        const step = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] })[event.key];
        if (!step) return;
        pic.x += step[0] * (event.shiftKey ? 20 : 4); pic.y += step[1] * (event.shiftKey ? 20 : 4);
        keepFrame(); draw();
      };
      layer.addEventListener('pointerdown', event => {
        if (event.button !== 0) return;
        event.preventDefault(); event.stopPropagation();
        frameElement.focus();
        layer.classList.add('is-dragging');
        const handle = event.target.closest('[data-edge]'), edge = handle ? handle.dataset.edge : '';
        const place = stageElement.getBoundingClientRect(), start = { frame: Object.assign({}, frame), pic: Object.assign({}, pic) }, from = { x: event.clientX, y: event.clientY };
        const move = pointer => {
          const dx = (pointer.clientX - from.x) / editorCanvas.scale, dy = (pointer.clientY - from.y) / editorCanvas.scale;
          const point = { x: (pointer.clientX - place.left) / editorCanvas.scale, y: (pointer.clientY - place.top) / editorCanvas.scale };
          const limit = room(), still = start.frame;
          if (!edge) { pic.x = start.pic.x + dx; pic.y = start.pic.y + dy; keepFrame(); }   // the picture moves under the frame
          else if (shape[1]) {   // a corner of a frame with a shape: the opposite one stays, the shape stays
            const east = edge.includes('e'), south = edge.includes('s'), anchor = { x: east ? still.x : still.x + still.w, y: south ? still.y : still.y + still.h };
            let w = clamp(east ? point.x - anchor.x : anchor.x - point.x, MIN, east ? limit.r - anchor.x : anchor.x - limit.l), h = w / shape[1];
            const roomY = south ? limit.b - anchor.y : anchor.y - limit.t;
            if (h > roomY) { h = roomY; w = h * shape[1]; }
            frame = { x: east ? anchor.x : anchor.x - w, y: south ? anchor.y : anchor.y - h, w, h };
          } else {   // free: the sides the handle holds follow the pointer
            let { x, y } = still, right = still.x + still.w, bottom = still.y + still.h;
            if (edge.includes('w')) x = clamp(point.x, limit.l, right - MIN);
            if (edge.includes('e')) right = clamp(point.x, x + MIN, limit.r);
            if (edge.includes('n')) y = clamp(point.y, limit.t, bottom - MIN);
            if (edge.includes('s')) bottom = clamp(point.y, y + MIN, limit.b);
            frame = { x, y, w: right - x, h: bottom - y };
          }
          draw();
        };
        const stop = () => {
          layer.classList.remove('is-dragging');
          ['pointermove', 'pointerup', 'pointercancel'].forEach((type, i) => window.removeEventListener(type, i ? stop : move));
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', stop);
        window.addEventListener('pointercancel', stop);
      });
      bar.addEventListener('click', event => {
        const button = event.target.closest('[data-crop], [data-shape]');
        if (!button) return;
        if (button.dataset.crop === 'cancel') { end(); return; }
        if (button.dataset.crop) { finish(button.dataset.crop === 'whole'); return; }
        shape = SHAPES[button.dataset.shape];
        if (shape[1]) refit();
        draw();
        frameElement.focus();
      });
      image.classList.add('is-cropping');   // (the picture itself hides while its whole shows; end puts it back before anything is written)
      stageElement.classList.add('is-cropping');
      editor.element.classList.add('is-cropping');
      stageElement.appendChild(layer);
      editor.element.appendChild(bar);
      window.addEventListener('resize', draw);
      document.addEventListener('pointerdown', outside, true);
      document.addEventListener('keydown', onKey, true);
      this.cropEnd = end;
      draw();
      frameElement.focus();
      announce(ui('editor.cropNote'));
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
        demo: '<span class="gallery-demo" aria-hidden="true" style="background: var(' + token + ')"></span>' })).join('');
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
    slideSectionHtml(scene) {
      const colour = scene.style.backgroundColor ? this.toHex(getComputedStyle(editorCanvas.scene || scene).backgroundColor) : '';   // (the drawn copy: the model's slide is never drawn)   // (a theme colour, var(…), shows as its colour)
      const dim = Math.round((parseFloat(scene.style.getPropertyValue('--background-dim')) || 0) * 100);
      const gradient = scene.style.getPropertyValue('--background-gradient').trim();
      // no colour of its own: the picker shows the theme's background (not black)
      const themed = getComputedStyle(editorCanvas.scene || document.body).getPropertyValue('--color-background').trim(), parts = themed.match(/\d+(\.\d+)?/g);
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
        (scene.hasAttribute('data-asset-background') ? editor.field('editor.backgroundDim', '<input type="range" min="0" max="90" step="5" data-tool-field="backgroundDim" value="' + dim + '">') : '') +
        '<h4 data-ui="editor.sectionTemplate"></h4><div class="editor-buttons"><button data-action="save-template" data-ui="editor.saveTemplate"></button></div>';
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
    usedColoursHtml() {
      const colours = this.usedColours();
      return colours.length ? '<div class="editor-swatches" role="group" aria-label="' + escapeHtml(ui('editor.usedColours')) + '"><span class="editor-note" data-ui="editor.usedColours"></span>' +
        colours.map(hex => '<button data-action="use-colour" data-colour="' + hex + '" style="--swatch: ' + hex + '" title="' + hex + '" aria-label="' + hex + '"></button>').join('') + '</div>' : '';
    },
    toHex(colour) {
      const match = String(colour).match(/\d+/g);
      if (!match || match.length < 3) return /^#[0-9a-f]{6}$/i.test(colour) ? colour : '';
      return rgbToHex(match.slice(0, 3).map(Number));
    },

    /* ---- Changes from the panel ---- */
    onPanelChange(event) {
      const input = event.target;
      const field = input.dataset.toolField;
      if (!field) return false;
      if (field === 'newTextStyle') { if (editorLayers.namingStyle) editorLayers.saveTextStyle(input.value); return true; }   // (Enter saved it already: no second step)   // "+ Save as style" (section 20)
      if (field === 'arrangeGap') { this.arrangeGap = clamp(parseInt(input.value, 10) || 0, 0, 400); return true; }   // the gap of In a row / In a column / grid (no change to the file yet)
      if (field === 'staggerStep') { this.staggerStep = clamp(parseInt(input.value, 10) || 0, 0, 5000); return true; }   // the stagger's time apart (no change to the file yet)
      if (field === 'slidePace') { this.setSlidePace(input.value.trim()); return true; }
      if (field === 'talkMinutes') {   // Check my slides: the talk length the planned times are checked against (data-talk-minutes)
        const deckElement = editor.model.getElementById('deck'), minutes = clamp(Math.round(parseFloat(input.value) || 0), 0, 600);
        if (deckElement) editor.edit(() => { if (minutes) deckElement.setAttribute('data-talk-minutes', String(minutes)); else deckElement.removeAttribute('data-talk-minutes'); }, { render: false });
        editor.renderPanel();
        return true;
      }
      if (field === 'split' || field === 'splitStagger' || field === 'splitEffect' || field === 'splitOrder') {   // text by word, letter or line, and how its parts come in (section 7)
        const element = editorCanvas.selected;
        if (!element) return true;
        editorCanvas.change(() => {
          if (field === 'split') {
            const before = element.getAttribute('data-split') || 'word', stagger = element.style.getPropertyValue('--split-stagger').trim();
            if (input.value) element.setAttribute('data-split', input.value); else element.removeAttribute('data-split');
            // the time apart that suits it (letters close together, lines further apart), unless you chose your own
            if (input.value && (!stagger || stagger === SPLIT_STAGGER_MS[before] + 'ms')) {
              if (input.value === 'word') element.style.removeProperty('--split-stagger'); else element.style.setProperty('--split-stagger', SPLIT_STAGGER_MS[input.value] + 'ms');
            }
            if (!input.value) { element.style.removeProperty('--split-stagger'); element.removeAttribute('data-split-effect'); element.removeAttribute('data-split-order'); }
          } else if (field === 'splitEffect') {
            if (SPLIT_EFFECTS.includes(input.value) && input.value) element.setAttribute('data-split-effect', input.value); else element.removeAttribute('data-split-effect');
          } else if (field === 'splitOrder') {
            if (SPLIT_ORDERS.includes(input.value) && input.value) element.setAttribute('data-split-order', input.value); else element.removeAttribute('data-split-order');
          } else element.style.setProperty('--split-stagger', clamp(parseInt(input.value, 10) || 0, 0, 2000) + 'ms');
          if (!element.getAttribute('style')) element.removeAttribute('style');
        });
        if (field !== 'splitStagger' && element.hasAttribute('data-split')) runSafely('split preview', () => this.playSlide());   // you see it at once
        return true;
      }
      if (field === 'order' || field === 'step') {
        const element = editorCanvas.elementAtPath(input.dataset.path.split('/').filter(Boolean).map(Number));
        if (!element) return true;
        const number = clamp(parseInt(input.value, 10) || 0, field === 'step' ? 1 : 0, 40);
        editorCanvas.change(() => {
          if (field === 'order') element.style.setProperty('--order', number);
          else if (element.matches(':is(video, audio)[data-play-step]')) element.setAttribute('data-play-step', number);
          else element.setAttribute('data-reveal-step', number);
        }, { rerender: true, keepClicks: field === 'step' });   // (a typed click number: its gap stays until the next other edit)
        return true;
      }
      if (field === 'backgroundDrift') {   // the gradient moves slowly while the slide is shown (css/05)
        const scene = editor.selected;
        editor.edit(() => scene.toggleAttribute('data-background-drift', input.checked), { node: scene });
        return true;
      }
      if (['backgroundColor', 'backgroundDim'].includes(field)) {
        const scene = editor.selected;
        editor.edit(() => {
          if (field === 'backgroundColor') scene.style.backgroundColor = input.value;
          else if (Number(input.value)) scene.style.setProperty('--background-dim', (Number(input.value) / 100).toFixed(2));
          else scene.style.removeProperty('--background-dim');
          if (!scene.getAttribute('style')) scene.removeAttribute('style');
        }, { node: scene });
        return true;
      }
      const element = editorCanvas.selected;
      if (!element) return true;
      // several selected: the style goes to all of them (a locked one refuses it: nothing changes)
      const targets = (this.group.length > 1 && !['objectFit', 'objectPosition', 'imageZoom'].includes(field) ? this.group.slice() : [element])
        .map(item => (['fontSize', 'lineHeight'].includes(field) ? editorCanvas.sizeHolderOf(item) : item));   // (a shape's text: its size is the shape's, so the text scales from it)
      if (targets.length > 1 && editorLayers.refuses(targets)) { editor.renderPanel(); return true; }
      const tidy = item => { if (!item.getAttribute('style')) item.removeAttribute('style'); };
      if (field === 'color' && input.value === 'custom') {   // starts from the colour it has now
        const start = this.toHex(getComputedStyle(element).color) || '#ffffff';   // several: all start from the colour of the one clicked first
        editorCanvas.change(() => targets.forEach(item => { item.style.color = targets.length > 1 ? start : this.toHex(getComputedStyle(item).color) || '#ffffff'; }), { rerender: false });
        return true;
      }
      if (field === 'colorCustom') {
        editorCanvas.change(() => targets.forEach(item => { item.style.color = input.value; }));
        return true;
      }
      if (field === 'fontSize') {   // Text size: a number in % (100: as designed) of each one's own designed size (writeTextSize)
        if (input.value === '' && targets.length > 1) return true;   // "mixed" left empty: no change
        const choice = Number(input.value) === 100 || input.value === '' ? '' : clamp(Number(input.value), 25, 400) + '%';
        editorCanvas.change(() => targets.forEach(item => { writeTextSize(item, choice); tidy(item); }));
        return true;
      }
      if (field === 'connectFollow') {   // an ordinary arrow from now on: it no longer follows the two elements
        if (!input.checked) editorCanvas.change(() => element.removeAttribute('data-connect'));
        return true;
      }
      if (field === 'shapeKind') {   // another shape: the same box, colours, fill, outline and animation
        if (!SHAPES[input.value] || !element.matches('.shape')) return true;
        editorCanvas.change(() => {
          element.setAttribute('data-shape', input.value);
          element.removeAttribute('data-connect');   // (another shape follows nothing)
          const svg = element.querySelector(':scope > svg');
          if (svg) { svg.innerHTML = SHAPES[input.value]; svg.setAttribute('viewBox', '0 0 100 100'); }   // (a connector arrow drew in pixels)
          if (element.matches(LINE_SHAPES) && element.style.getPropertyValue('--shape-stroke').trim() === '0px') element.style.removeProperty('--shape-stroke');   // a line with no outline would be gone
        });
        return true;
      }
      if (field === 'iconStroke') { editorIcons.setStroke(targets.filter(item => item.matches('.icon-art')), input.value); return true; }   // an icon's line thickness (section 19b)
      if (field === 'shapeDraw') {   // it draws itself in (css/05)
        editorCanvas.change(() => targets.filter(item => item.matches('.shape, .icon-art')).forEach(item => {
          item.toggleAttribute('data-draw', input.checked);   // (its lines' lengths are measured when the slide comes on, section 7)
        }));
        return true;
      }
      if (field === 'shapeFill' || field === 'shapeStroke') {
        const name = field === 'shapeFill' ? '--shape-fill' : '--shape-stroke';
        const flat = item => item.matches(LINE_SHAPES);   // its outline is the line itself
        editorCanvas.change(() => targets.filter(item => item.matches('.shape') && !(flat(item) && input.value === '0px')).forEach(item => { if (input.value) item.style.setProperty(name, input.value); else item.style.removeProperty(name); tidy(item); }));
        return true;
      }
      if (field === 'imageFrame') {   // a browser window or a polaroid around the picture (css/05)
        const media = element.matches('img, video') ? element : element.querySelector('img, video');
        const frame = media && media.parentElement && media.parentElement.matches('.image-frame, .video-frame') ? media.parentElement : null;
        if (!frame) return true;
        editorCanvas.change(() => {
          if (['browser', 'phone', 'polaroid'].includes(input.value)) {
            frame.setAttribute('data-frame', input.value);
            frame.style.removeProperty('border');   // the frame is drawn with the border: an Edge of its own would hide it (Edge is not offered with a frame)
          } else frame.removeAttribute('data-frame');
          if (input.value !== 'polaroid') this.setFrameCaption(frame, '');   // a caption only belongs to a polaroid
          if (!frame.getAttribute('style')) frame.removeAttribute('style');
        });
        return true;
      }
      if (field === 'frameCaption') {   // the handwritten line on a polaroid's bottom edge
        const media = element.matches('img, video') ? element : element.querySelector('img, video');
        const frame = media && media.parentElement && media.parentElement.matches('.image-frame, .video-frame') ? media.parentElement : null;
        if (!frame) return true;
        editorCanvas.change(() => {
          this.setFrameCaption(frame, input.value);
          if (!frame.getAttribute('style')) frame.removeAttribute('style');
        });
        return true;
      }
      if (field.startsWith('adjust-')) {   // Brightness, Contrast, Colour: one undo step when the slider is let go
        const image = element.matches('img') ? element : element.querySelector('img');
        const index = ADJUSTS.findIndex(([name]) => field === 'adjust-' + name);
        if (!image || index < 0) return true;
        const parts = lookParts(image);
        const wanted = input.value === '' ? NaN : Number(input.value);   // (0 % colour is a real value: black and white)
        parts.adjust[index] = clamp(Number.isFinite(wanted) ? wanted : 100, ADJUSTS[index][2], ADJUSTS[index][3]) / 100;
        editorCanvas.change(() => {
          setLook(image, parts.preset, parts.adjust);
          if (!image.getAttribute('style')) image.removeAttribute('style');
        });
        return true;
      }
      if (field === 'imageLook' || field === 'kenBurns') {   // the picture itself (in its frame)
        const image = element.matches('img') ? element : element.querySelector('img');
        if (!image) return true;
        editorCanvas.change(() => {
          if (field === 'kenBurns') {   // off, slowly closer (data-ken-burns, as before), further away, or gliding to one side
            if (input.value === 'off') image.removeAttribute('data-ken-burns');
            else image.setAttribute('data-ken-burns', ['out', 'left', 'right'].includes(input.value) ? input.value : '');
          }
          else setLook(image, IMAGE_LOOKS.some(([known]) => known === input.value) ? input.value : '', lookParts(image).adjust);   // (its adjustments stay)
          if (!image.getAttribute('style')) image.removeAttribute('style');
        });
        return true;
      }
      if (field === 'objectFit' || field === 'objectPosition' || field === 'imageZoom') {
        const image = element.matches('img') ? element : element.querySelector('img');
        editorCanvas.change(() => {
          if (field !== 'imageZoom') image.style[field] = input.value;
          if (field === 'imageZoom') image.removeAttribute('data-crop');   // (a Zoom chosen replaces a crop)
          // a zoom, or a new focus of a zoom made here, writes the view box; a view box written by hand stays as it is
          const zoom = field === 'imageZoom' ? input.value : this.imageZoomOf(image);
          if (field === 'imageZoom' ? zoom !== 'custom' : field === 'objectPosition' && zoom && zoom !== 'custom') this.setImageView(image, zoom);
          if (!image.getAttribute('style')) image.removeAttribute('style');
        });
        return true;
      }
      if (field === 'shadow') {   // the drop shadow: in --element-shadow (css/05 shows it with a filter; the effects' rules keep it)
        const value = SHADOWS.some(([known]) => known === input.value) ? input.value : '';
        editorCanvas.change(() => targets.forEach(item => {
          if (value) item.style.setProperty('--element-shadow', value); else item.style.removeProperty('--element-shadow');   // (the CSS shows it: css/05)
          tidy(item);
        }));
        return true;
      }
      if (field === 'keepFitting') {   // Keep fitting: on now, and after every change of its text or size (finishTyping, a resize)
        const element = editorCanvas.selected;
        if (!element) return true;
        editorCanvas.change(() => {
          element.toggleAttribute('data-fit-text', input.checked);
          if (input.checked) this.refit(element);
        });
        return true;
      }
      if (field === 'textGradient') {   // a gradient through the letters: --text-gradient (css/05)
        const value = TEXT_GRADIENTS.some(([known]) => known === input.value) ? input.value : '';
        editorCanvas.change(() => targets.forEach(item => {
          if (value && value !== 'outline') item.style.setProperty('--text-gradient', value); else item.style.removeProperty('--text-gradient');
          if (value === 'outline') item.style.setProperty('--text-outline', '1'); else item.style.removeProperty('--text-outline');   // Outline: css/05
          tidy(item);
        }));
        return true;
      }
      if (field === 'opacity') {   // its own opacity, 5 to 100 %: --element-opacity (css/05; the ways it appears keep it)
        if (input.value === '' && targets.length > 1) return true;   // "mixed" left empty: no change
        const percent = clamp(Math.round(Number(input.value)), 5, 100);
        const value = input.value === '' || percent >= 100 ? '' : String(percent / 100);
        editorCanvas.change(() => targets.forEach(item => { if (value) item.style.setProperty('--element-opacity', value); else item.style.removeProperty('--element-opacity'); tidy(item); }));
        return true;
      }
      if (field === 'boxFill') {   // Box: a background in the theme's colours ('' as it is)
        const value = BOX_FILLS.some(([known]) => known === input.value) ? input.value : '';
        editorCanvas.change(() => targets.forEach(item => {
          item.style.backgroundColor = value === 'frosted' ? FROSTED.background : value;
          item.style.backdropFilter = value === 'frosted' ? FROSTED.blur : '';   // Frosted glass: what lies behind it blurred
          // a solid accent box: its text in the slide's background colour (readable), unless a colour of its own was chosen
          if (value === 'var(--color-accent)' && !item.style.color) item.style.color = 'var(--color-background)';
          else if (value !== 'var(--color-accent)' && item.style.color === 'var(--color-background)') item.style.removeProperty('color');
          tidy(item);
        }));
        return true;
      }
      if (field === 'rotate' && input.value === '' && targets.length > 1) return true;   // "mixed" left empty: no change
      editorCanvas.change(() => targets.forEach(item => {
        if (field === 'rotate') { editorCanvas.unlinkConnector(item); item.style.rotate = Number(input.value) ? Number(input.value) + 'deg' : ''; }
        else item.style[field] = input.value;
        tidy(item);
      }));
      return true;
    },

    /** The chosen picture becomes the slide's background (one undo step). */
    setBackgroundPicture(scene, dataUrl) {
      editor.edit(() => {
        const assets = editor.modelAssets();
        scene.setAttribute('data-asset-background', addAsset(assets, dataUrl, scene.getAttribute('data-name') + '-background'));
        writeAssetsOf(editor.model, assets);
      }, { node: scene });
    },

    /* ---- Buttons ---- */
    runAction(action, button) {
      const element = editorCanvas.selected;
      const scene = editor.selected;
      const actions = {
        'stand-out': () => {   // ★ Make it stand out: edge, tint and glow in the accent colour together (data-stand-out); again: all three off
          if (!element || editorLayers.refuses([element])) return;
          const on = !element.hasAttribute('data-stand-out');
          editorCanvas.change(() => {
            element.toggleAttribute('data-stand-out', on);
            element.style.border = on ? '3px solid var(--color-accent)' : '';
            element.style.backgroundColor = on ? 'color-mix(in srgb, var(--color-accent) 14%, transparent)' : '';
            if (on) element.style.setProperty('--element-shadow', 'drop-shadow(0 0 18px color-mix(in srgb, var(--color-accent) 65%, transparent))'); else element.style.removeProperty('--element-shadow');
            if (!element.getAttribute('style')) element.removeAttribute('style');
          });
          showToast(ui(on ? 'editor.standOutOn' : 'editor.standOutOff'));
        },
        'crop-image': () => {   // ✂ Crop…: a window to choose which part of the picture shows
          const image = element && (element.matches('img') ? element : element.querySelector('img'));
          if (!image) { showToast(ui('cmd.needsImage')); return; }
          this.openCrop(image);
        },
        'adjust-reset': () => {   // Brightness, Contrast and Colour back to as it is (the look stays)
          const image = element && (element.matches('img') ? element : element.querySelector('img'));
          if (image) editorCanvas.change(() => { setLook(image, lookParts(image).preset, [1, 1, 1]); if (!image.getAttribute('style')) image.removeAttribute('style'); });
        },
        'slide-pace': () => this.setSlidePace(button.dataset.pace),
        'slide-order': () => this.setSlideOrder(button.dataset.order),
        'check-deck': () => {
          this.checkOpen = true;
          editor.renderPanel();
          const heading = editor.element.querySelector('.editor-panel-body h4[data-ui="cmd.checkDeck"]');   // (the results in view, also from the menu or Ctrl+K)
          if (heading) heading.scrollIntoView({ block: 'start' });
        }, 'check-go': () => this.checkGo(Number(button.dataset.index)),
        'check-fix': () => this.checkFix(Number(button.dataset.index), button.dataset.fix), 'shrink-to-fit': () => this.shrinkToFit(), 'split-slide': () => this.splitSlide(),
        'anim-earlier': () => this.moveInOrder(button.dataset.path, -1), 'anim-later': () => this.moveInOrder(button.dataset.path, 1),
        'select-path': () => {
          const target = editorCanvas.elementAtPath(button.dataset.path.split('/').filter(Boolean).map(Number));
          if (target) editorCanvas.selectElement(target);
        },
        'play-slide': () => this.playSlide(),
        'play-pause': () => this.togglePause(),
        'play-click': () => this.playNextClick(),
        'play-stop': () => this.stopPlaying(),
        'flip-x': () => this.flip('x'), 'flip-y': () => this.flip('y'), 'fit-text': () => this.fitText(),
        'shape-text-add': () => {   // a text in the shape, in its middle: typed on the slide like any text
          if (!element || !element.matches('.shape') || element.querySelector(':scope > .shape-text') || editorLayers.refuses([element])) return;
          editorCanvas.change(() => { const text = document.createElement('span'); text.className = 'shape-text'; text.textContent = ui('editor.shapeTextNew'); element.appendChild(text); }, { rerender: true });
        },
        'shape-text-remove': () => {
          const text = element && element.querySelector(':scope > .shape-text');
          if (text && !editorLayers.refuses([element])) editorCanvas.change(() => text.remove(), { rerender: true });
        },
        'replace-icon-art': () => { if (element && element.matches('.icon-art')) editorIcons.open('replace'); },
        'set-icon': () => { if (element && element.matches('.icon-badge') && ICONS.includes(button.dataset.icon) && !editorLayers.refuses([element])) editorCanvas.change(() => { element.textContent = button.dataset.icon; }); },
        'fill-slide': () => this.fillArea('slide'), 'fill-left': () => this.fillArea('left'), 'fill-right': () => this.fillArea('right'), 'fill-top': () => this.fillArea('top'), 'fill-bottom': () => this.fillArea('bottom'),
        'copy-to-open': () => { this.copyToOpen = true; this.copyToKey = this.copyToKeyNow(); this.copyToTicked = new Set(); editor.renderPanel(); },
        'copy-to-cancel': () => { this.copyToOpen = false; this.copyToTicked = new Set(); editor.renderPanel(); },
        'copy-to-run': () => this.copyToSlides(),
        'layer-forward': () => this.layerStep(1), 'layer-back': () => this.layerStep(-1),
        'to-front': () => {
          if (editorLayers.refuses([element])) return;
          const box = element.getBoundingClientRect();
          const over = Array.from(editorCanvas.scene.querySelectorAll('.is-free')).some(other => other !== element && !other.contains(element) && !element.contains(other) && (parseInt(other.style.zIndex, 10) || 0) >= (parseInt(element.style.zIndex, 10) || 0) && (r => r.left < box.right && r.right > box.left && r.top < box.bottom && r.bottom > box.top)(other.getBoundingClientRect()));
          editorCanvas.change(() => { element.style.zIndex = this.highestLayer() + 1; });
          if (!over) showToast(ui('editor.frontAlready'));
        },
        'to-back': () => { if (!editorLayers.refuses([element])) editorCanvas.change(() => { element.style.zIndex = -1; }); },   // behind the slide's own content (the slide isolates its layers, css/05)
        'background-colour-off': () => editor.edit(() => { scene.style.backgroundColor = ''; if (!scene.getAttribute('style')) scene.removeAttribute('style'); }, { node: scene }),
        'background-image': () => editorCanvas.pickFile('image/*', file => editorCanvas.readFile(file, dataUrl => this.setBackgroundPicture(scene, dataUrl), { kind: 'background', slide: scene.getAttribute('data-name') })),
        'background-image-off': () => editor.edit(() => {
          scene.removeAttribute('data-asset-background');
          scene.style.removeProperty('--background-dim');
          if (!scene.getAttribute('style')) scene.removeAttribute('style');
        }, { node: scene }),
        'save-template': () => this.saveAsTemplate(),
        shortcuts: () => editorHelp.shortcuts(),
        'align-left': () => this.alignGroup('left'), 'align-centre': () => this.alignGroup('centre'), 'align-right': () => this.alignGroup('right'),
        'align-top': () => this.alignGroup('top'), 'align-middle': () => this.alignGroup('middle'), 'align-bottom': () => this.alignGroup('bottom'),
        'spread-across': () => this.spreadGroup('x'), 'spread-down': () => this.spreadGroup('y'),
        'same-width': () => this.matchSize('width'), 'same-height': () => this.matchSize('height'),
        'arrange-grid': () => this.arrangeGrid(), 'repeat-row': () => this.repeatInRow(Number(button.dataset.count)), 'repeat-column': () => this.repeatInRow(Number(button.dataset.count), 'y'), 'arrange-row': () => this.arrangeGrid('row'), 'arrange-column': () => this.arrangeGrid('column'), 'swap-places': () => this.swapPlaces(), 'connect-arrow': () => this.connectArrow(), 'follow-shape': () => editorMotion.followShape(),
        'group-delete': () => this.deleteGroup(),
        'group-clear': () => { this.group = []; this.drawGroup(); editor.renderPanel(); },
        'find-open': () => editorFind.open(),
        'stagger-forward': () => this.staggerGroup('forward'), 'stagger-reverse': () => this.staggerGroup('reverse'), 'stagger-middle': () => this.staggerGroup('middle'), 'stagger-random': () => this.staggerGroup('random'),
        'group-make': () => this.groupSelection(), 'group-break': () => this.ungroupSelection(),
        'group-appear-sequence': () => this.appearGroup('sequence'), 'group-appear-clicks': () => this.appearGroup('clicks'), 'group-appear-together': () => this.appearGroup('together'),
        'guide-add-x': () => editorCanvas.addUserGuide('x'), 'guide-add-y': () => editorCanvas.addUserGuide('y'),
        'zoom-in': () => this.setZoom(editorCanvas.zoom * 1.25), 'zoom-out': () => { if (editorCanvas.zoom <= 1) { showToast(ui('cmd.zoomedOutFully')); return; } this.setZoom(editorCanvas.zoom / 1.25); }, 'zoom-fit': () => { if (editorCanvas.zoom <= 1) showToast(ui('cmd.zoomedOutFully')); this.setZoom(1); }, 'zoom-selection': () => this.zoomToSelection(),
        'use-colour': () => {   // a colour this presentation already uses: on the text of the selection (all of a Shift+click group)
          if (!element || !/^#[0-9a-f]{6}$/.test(button.dataset.colour)) return;
          const targets = this.group.length > 1 ? this.group.slice() : [element];
          if (targets.length > 1 && editorLayers.refuses(targets)) return;   // a locked one in the group (as the Colour select)
          editorCanvas.change(() => targets.forEach(item => { item.style.color = button.dataset.colour; }));
        },
        'pick-colour': () => this.pickColour(hex => {
          if (!element || element !== editorCanvas.selected) return;   // the selection changed meanwhile
          editorCanvas.change(() => { element.style.color = hex; });
        }),
        'pick-background': () => this.pickColour(hex => { if (editor.selected === scene) editor.edit(() => { scene.style.backgroundColor = hex; }, { node: scene }); }),
      };
      if (actions[action]) { runSafely('editor: ' + action, actions[action]); return true; }
      return false;
    },
    /** One layer forward (+1) or back (-1) among the freely placed elements next to it (in the same box): it swaps places with
        the next one. They keep the layer numbers they had, handed out again in the new order (made different where two were
        equal), so nothing moves past elements outside that box (a group's members compete with the slide's other elements).
        It stays on its side of the slide's content: To the front / To the back cross it. */
    layerStep(direction) {
      const element = editorCanvas.selected;
      if (!element) return;
      if (!editorCanvas.isFree(element)) { showToast(ui('cmd.needsFree')); return; }
      if (editorLayers.refuses([element])) return;
      const z = item => { const value = getComputedStyle(item).zIndex; return value === 'auto' ? 0 : parseInt(value, 10) || 0; }, behind = z(element) < 0;   // (a free element is 1 by its CSS)
      const siblings = Array.from(element.parentElement.children).filter(item => editorCanvas.isFree(item) && (z(item) < 0) === behind);
      const order = siblings.slice().sort((a, b) => z(a) - z(b) || siblings.indexOf(a) - siblings.indexOf(b));   // as they are stacked now
      const index = order.indexOf(element), next = index + direction;
      if (next < 0 || next >= order.length) { showToast(ui(direction > 0 ? 'editor.layerFrontAlready' : 'editor.layerBackAlready')); return; }
      const values = order.map(z);   // the numbers they have, lowest first
      [order[index], order[next]] = [order[next], order[index]];
      if (behind) { for (let i = values.length - 2; i >= 0; i--) if (values[i] >= values[i + 1]) values[i] = values[i + 1] - 1; }   // all different, staying under 0
      else { for (let i = 1; i < values.length; i++) if (values[i] <= values[i - 1]) values[i] = values[i - 1] + 1; }
      editor.nextLabel = ui(direction > 0 ? 'cmd.layerForward' : 'cmd.layerBack');
      editorCanvas.change(() => order.forEach((item, rank) => { item.style.zIndex = values[rank]; }));
      editor.nextLabel = null;
    },
    highestLayer() {
      return Array.from(editorCanvas.scene.querySelectorAll('.is-free')).reduce((highest, item) => Math.max(highest, parseInt(item.style.zIndex, 10) || 1), 1);
    },
    /** The slide becomes a layout in "+ Slide" (a copy in the SLIDE TEMPLATES block of the file). */
    saveAsTemplate() {
      const scene = editor.selected;
      const block = editor.model.getElementById('slideTemplates');
      if (!scene || !block) return;
      {
        const copy = editor.model.importNode(scene, true);
        copy.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
        let name = 'template-' + scene.getAttribute('data-name');
        const taken = new Set(Array.from(block.content.querySelectorAll('section.scene')).map(template => template.getAttribute('data-name')));
        for (let n = 2; taken.has(name); n++) name = 'template-' + scene.getAttribute('data-name') + '-' + n;
        copy.setAttribute('data-name', name);
        copy.setAttribute('data-title', 'Template: ' + (scene.getAttribute('data-title') || scene.getAttribute('data-name')));
        copy.removeAttribute('data-backup');
        copy.setAttribute('data-category', 'mine');
        copy.classList.remove('is-active');
        // templates sit 2 spaces deeper in the file than slides
        const walker = editor.model.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) if (walker.currentNode.nodeValue.includes('\n')) walker.currentNode.nodeValue = walker.currentNode.nodeValue.replace(/\n/g, '\n  ');
        const last = block.content.lastChild;
        if (last && last.nodeType === Node.TEXT_NODE && !last.textContent.trim()) last.remove();
        // the comment names the template by its name (letters, digits, dashes): a title could contain "-->"
        block.content.append(editor.model.createTextNode('\n\n    '), editor.model.createComment(' TEMPLATE · ' + name + ' (saved in the editor) '),
          editor.model.createTextNode('\n    '), copy, editor.model.createTextNode('\n  '));
      }
      // not an undo step (undo covers the slides): delete the template in the file if it is not wanted
      editor.changed();
      showToast(ui('editor.templateSaved'));
    },

    /* ---- Inserted blocks: text box and shapes, placed freely in the middle of the slide ---- */
    freeBlockHtml(kind, at) {
      // in the middle of the slide, or at a point (double-click, right-click "Add here"): a shape around it, a text box starting
      // there; always inside the slide
      // (in the middle, where another one already is: a little lower and to the right, so the new one is seen)
      const taken = (x, y) => !!editorCanvas.scene && Array.from(editorCanvas.scene.querySelectorAll('.is-free')).some(item => Math.round(editorCanvas.freeValue(item, '--x')) === x && Math.round(editorCanvas.freeValue(item, '--y')) === y);
      const place = (width, height, left, top) => {
        let x = Math.round(clamp(left, 0, CONFIG.stage.width - Math.min(width, CONFIG.stage.width))), y = Math.round(clamp(top, 0, CONFIG.stage.height - Math.max(height, 60)));
        for (let step = 0; !at && step < 8 && taken(x, y); step++) { x = Math.round(clamp(x + 32, 0, CONFIG.stage.width - Math.min(width, CONFIG.stage.width))); y = Math.round(clamp(y + 32, 0, CONFIG.stage.height - Math.max(height, 60))); }
        return '--x:' + x + 'px; --y:' + y + 'px; --w:' + width + 'px' + (height ? '; --h:' + height + 'px' : '');
      };
      const centred = (width, height) => at ? place(width, height, at.x - width / 2, at.y - height / 2) : place(width, height, CONFIG.stage.width / 2 - width / 2, CONFIG.stage.height / 2 - height / 2);
      // (no point given: the spot nearest the middle that touches no visible content block, tried on a grid; none: the middle)
      const freeSpot = (width, height) => {
        const scene = editorCanvas.scene, box = scene && scene.getBoundingClientRect();
        if (!box || !box.width) return null;
        const scale = box.width / CONFIG.stage.width;
        const blocks = Array.from(scene.querySelectorAll(':scope > .content > *, :scope > .is-free')).map(block => block.getBoundingClientRect()).filter(rect => rect.width > 0 && rect.height > 0);
        const middle = { x: CONFIG.stage.width / 2 - width / 2, y: CONFIG.stage.height / 2 - height / 2 };
        const spots = [];
        for (let y = 40; y <= CONFIG.stage.height - height - 40; y += 40) for (let x = 40; x <= CONFIG.stage.width - width - 40; x += 40) spots.push({ x, y });
        spots.sort((a, b) => Math.hypot(a.x - middle.x, a.y - middle.y) - Math.hypot(b.x - middle.x, b.y - middle.y));
        return spots.find(spot => !blocks.some(rect => spot.x * scale < rect.left - box.left + rect.width && spot.x * scale + width * scale > rect.left - box.left && spot.y * scale < rect.top - box.top + rect.height && spot.y * scale + height * scale > rect.top - box.top)) || null;
      };
      const spot = kind === 'textbox' && !at ? freeSpot(560, 160) : null;
      if (kind === 'textbox') return '<p class="text-box is-free" data-fit-text="shrink" style="' + (at ? place(560, 160, at.x, at.y - 24) : spot ? place(560, 160, spot.x, spot.y) : centred(560, 160)) + '">' + escapeHtml(ui('editor.newText')) + '</p>';   // (a height of its own: more text makes its text smaller, refitShrinking)
      if (kind === 'icon-art') return editorIcons.blockHtml(centred(editorIcons.size, editorIcons.size));   // an icon of the library (section 19b)
      if (kind === 'icon') return '<div class="icon-badge is-free" style="' + centred(140, 140) + '">' + ICONS[0] + '</div>';   // a symbol in a round badge (css/05)
      if (kind === 'note') return '<p class="text-box note-box is-free" style="' + centred(320, 230) + '; rotate: -2deg">' + escapeHtml(ui('editor.newNote')) + '</p>';   // a sticky note: a tilted square in the accent colour (css/05)
      if (kind === 'label') return '<p class="text-box label-box is-free" style="' + (at ? place(90, 0, at.x, at.y - 24) : centred(90, 0)).replace(/; --w:\d+px/, '') + '">' + escapeHtml(ui('editor.newLabel')) + '</p>';   // a text in a badge (css/05)
      if (!SHAPES[kind]) return '';
      const [width, height] = SHAPE_SIZES[kind] || [280, 200];
      return '<div class="shape is-free" data-shape="' + kind + '" style="' + centred(width, height) + '; color: var(--color-accent)">' +
        '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' + SHAPES[kind] + '</svg></div>';
    },

