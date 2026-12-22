//@ Section 19: editorTools methods for changes from the panel (deck settings, text, shape, picture, box) and slide backgrounds.
//@ inside: const editorTools = { ... } (from 19-tools-panel)
//@ uses: editorCanvas, editorLayers, editor, clamp, deck, splitOrder, SPLIT_STAGGER_MS, SPLIT_EFFECTS, SPLIT_ORDERS, runSafely, writeTextSize, TEXT_GRADIENTS, SHAPES, LINE_SHAPES, editorIcons, ADJUSTS, lookParts, setLook, IMAGE_LOOKS, showViewBox, effects, SHADOWS, BOX_FILLS, FROSTED, addAsset, writeAssetsOf, showToast, ui, CONFIG (from 18-editor-canvas, 20-editor-extras, 17-editor-core-editor, 03-helpers, 02-state, 07-components-motion, 19-tools-animations, 19b-icon-library, 07-effects-registry, 15-images, 03c-interface, 04-texts, 01-config)
//@ where: editor-only
    /* ---- Changes from the panel ---- */
    /** A change in a panel field with data-tool-field: handled by the group of fields it belongs to, else written as the style of the
        selected elements (several selected: all of them). False when it is no such field. */
    onPanelChange(event) {
      const input = event.target;
      const field = input.dataset.toolField;
      if (!field) return false;
      if (this.changeDeckSetting(field, input) || this.changeTextSplit(field, input) || this.changeOrderOrStep(field, input) || this.changeSlideBackground(field, input)) return true;
      const element = editorCanvas.selected;
      if (!element) return true;
      // several selected: the style goes to all of them (a locked one refuses it: nothing changes)
      const targets = (this.group.length > 1 && !['objectFit', 'objectPosition', 'imageZoom'].includes(field) ? this.group.slice() : [element])
        .map(item => (['fontSize', 'lineHeight'].includes(field) ? editorCanvas.sizeHolderOf(item) : item));   // (a shape's text: its size is the shape's, so the text scales from it)
      if (editorLayers.refuses(targets)) { editor.renderPanel(); return true; }
      if (this.changeTextStyle(field, input, element, targets) || this.changeShape(field, input, element, targets) || this.changeImageFrame(field, input, element) ||
        this.changeImageLook(field, input, element) || pictureTools.changeField(field, input, element) || this.changeBoxStyle(field, input, targets)) return true;
      if (field === 'rotate' && input.value === '' && targets.length > 1) return true;   // "mixed" left empty: no change
      editorCanvas.change(() => targets.forEach(item => {
        if (field === 'rotate') { editorCanvas.unlinkConnector(item); item.style.rotate = Number(input.value) ? Number(input.value) + 'deg' : ''; }
        else item.style[field] = input.value;
        this.tidyStyle(item);
      }));
      return true;
    },
    /** Removes an empty style attribute. */
    tidyStyle(item) { if (!item.getAttribute('style')) item.removeAttribute('style'); },
    /** Fields that change no element: a new text style's name, the gap of In a row, the stagger's time apart, the slide pace, the talk length. True when it was one. */
    changeDeckSetting(field, input) {
      if (field === 'newTextStyle') { if (editorLayers.namingStyle) editorLayers.saveTextStyle(input.value); return true; }   // (Enter saved it already: no second step)   // "+ Save as style" (section 20)
      if (field === 'arrangeGap') { this.arrangeGap = clamp(parseInt(input.value, 10) || 0, 0, 400); return true; }   // the gap of In a row / In a column / grid (no change to the file yet)
      if (field === 'staggerStep') { this.staggerStep = clamp(parseInt(input.value, 10) || 0, 0, 5000); return true; }   // the stagger's time apart (no change to the file yet)
      if (field === 'slidePace') { this.setSlidePace(input.value.trim()); return true; }
      if (field === 'talkMinutes') {   // Check my slides: the talk length the planned times are checked against (data-talk-minutes)
        const deckElement = editor.model.getElementById('deck'), minutes = clamp(Math.round(parseFloat(input.value) || 0), 0, 600);
        if (deckElement) editor.edit(() => { if (minutes) deckElement.setAttribute('data-talk-minutes', String(minutes)); else deckElement.removeAttribute('data-talk-minutes'); }, { render: false });
        storage.write(CONFIG.storageKeys.talkMinutes, null);   // (an older length kept by Settings must not come back after a reload)
        editor.renderPanel();
        return true;
      }
      return false;
    },
    /** A text by word, letter or line, and how its parts come in (time apart, effect, order). True when it was one of these fields. */
    changeTextSplit(field, input) {
      if (field === 'split' || field === 'splitStagger' || field === 'splitEffect' || field === 'splitOrder') {   // text by word, letter or line, and how its parts come in (section 7)
        const element = editorCanvas.selected;
        if (!element) return true;
        if (editorLayers.refuses([element])) { editor.renderPanel(); return true; }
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
      return false;
    },
    /** A typed order of appearing or click number of the element at the field's path. True when it was one of these fields. */
    changeOrderOrStep(field, input) {
      if (field === 'order' || field === 'step') {
        const element = editorCanvas.elementAtPath(input.dataset.path.split('/').filter(Boolean).map(Number));
        if (!element) return true;
        if (field === 'step' && editorLayers.refuses([element])) { editor.renderPanel(); return true; }   // (the reading order may move, its click not)
        const number = clamp(parseInt(input.value, 10) || 0, field === 'step' ? 1 : 0, 40);
        editorCanvas.change(() => {
          if (field === 'order') element.style.setProperty('--order', number);
          else editorCanvas.setClickNumber(element, number);
        }, { rerender: true, keepClicks: field === 'step' });   // (a typed click number: its gap stays until the next other edit)
        return true;
      }
      return false;
    },
    /** The slide's background: drift, colour and dim. True when it was one of these fields. */
    changeSlideBackground(field, input) {
      if (field === 'backgroundDrift') {   // the gradient moves slowly while the slide is shown (css/05)
        const scene = editor.selected;
        editor.edit(() => scene.toggleAttribute('data-background-drift', input.checked), { node: scene });
        return true;
      }
      if (field === 'videoDim') {   // the veil over the background clip (css/05 keeps the text readable whatever is chosen)
        const scene = editor.selected;
        editor.edit(() => scene.style.setProperty('--video-dim', (clamp(Number(input.value) || 75, 50, 95) / 100).toFixed(2)), { node: scene });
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
      return false;
    },
    /** The text: its colour, size, Keep fitting and gradient. True when the field was handled here. */
    changeTextStyle(field, input, element, targets) {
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
        editorCanvas.change(() => targets.forEach(item => { writeTextSize(item, choice); this.tidyStyle(item); }));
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
          this.tidyStyle(item);
        }));
        return true;
      }
      return false;
    },
    /** A shape or an icon: follow the connected elements, the shape's kind, line thickness, draw itself in, fill and outline. True when it was one of these fields. */
    changeShape(field, input, element, targets) {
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
      if (field === 'formulaSize') { editorCanvas.change(() => targets.filter(item => item.matches('.formula')).forEach(item => editorFormula.setSize(item, Number(input.value)))); return true; }   // a formula's size (section 19e)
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
        editorCanvas.change(() => targets.filter(item => item.matches('.shape') && !(flat(item) && input.value === '0px')).forEach(item => { if (input.value) item.style.setProperty(name, input.value); else item.style.removeProperty(name); this.tidyStyle(item); }));
        return true;
      }
      return false;
    },
    /** The frame around a picture or video (browser, phone, polaroid) and a polaroid's caption. True when it was one of these fields. */
    changeImageFrame(field, input, element) {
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
      return false;
    },
    /** The picture itself: brightness, contrast and colour, its look, Ken Burns, how it fills its box and its zoom. True when it was one of these fields. */
    changeImageLook(field, input, element) {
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
        showViewBox(image);
        return true;
      }
      return false;
    },
    /** The box: its shadow, opacity and fill. True when it was one of these fields. */
    changeBoxStyle(field, input, targets) {
      if (field === 'shadow') {   // the drop shadow: in --element-shadow (css/05 shows it with a filter; the effects' rules keep it)
        const value = SHADOWS.some(([known]) => known === input.value) ? input.value : '';
        editorCanvas.change(() => targets.forEach(item => {
          if (value) item.style.setProperty('--element-shadow', value); else item.style.removeProperty('--element-shadow');   // (the CSS shows it: css/05)
          this.tidyStyle(item);
        }));
        return true;
      }
      if (field === 'opacity') {   // its own opacity, 5 to 100 %: --element-opacity (css/05; the ways it appears keep it)
        if (input.value === '' && targets.length > 1) return true;   // "mixed" left empty: no change
        const percent = clamp(Math.round(Number(input.value)), 5, 100);
        const value = input.value === '' || percent >= 100 ? '' : String(percent / 100);
        editorCanvas.change(() => targets.forEach(item => { if (value) item.style.setProperty('--element-opacity', value); else item.style.removeProperty('--element-opacity'); this.tidyStyle(item); }));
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
          this.tidyStyle(item);
        }));
        return true;
      }
      return false;
    },

    /** The slide `scene` as it is now (Undo makes a new element of it); null, with a message that names the file, when it was deleted while the file was read. */
    slideNow(scene, fileName) {
      const scenes = editor.modelScenes();
      const now = scenes.includes(scene) ? scene : scenes.find(each => each.getAttribute('data-name') === scene.getAttribute('data-name'));
      if (!now) editorCanvas.importLost(fileName || ui('editor.historyPicture'));
      return now || null;
    },
    /** The chosen picture becomes the slide's background (one undo step). */
    setBackgroundPicture(slide, dataUrl, fileName) {
      const scene = this.slideNow(slide, fileName);
      if (!scene) return;
      editor.edit(() => {
        const assets = editor.modelAssets();
        scene.setAttribute('data-asset-background', addAsset(assets, dataUrl, scene.getAttribute('data-name') + '-background'));
        writeAssetsOf(editor.model, assets);
      }, { node: scene });
    },

    /** The chosen clip becomes the slide's background video (data-background-video), its first frame the poster (data-asset-background), one undo step.
        A clip this browser cannot play is refused with a message; a big one is said (it makes the file that much bigger). */
    setBackgroundVideo(slide, dataUrl, size, fileName) {
      if (!slide) return;
      this.firstFrameOf(dataUrl).then(poster => {
        if (poster === null) { showToast(ui('editor.bgVideoCannotPlay')); return; }
        const scene = this.slideNow(slide, fileName);
        if (!scene) return;
        editor.edit(() => {
          const assets = editor.modelAssets(), name = scene.getAttribute('data-name');
          const old = scene.getAttribute('data-asset-background') || '';
          scene.setAttribute('data-background-video', addAsset(assets, dataUrl, name + '-background-video'));
          if (poster && (!old || this.isVideoPoster(old))) scene.setAttribute('data-asset-background', addAsset(assets, poster, name + '-video-poster'));   // (a picture of your own stays the poster)
          writeAssetsOf(editor.model, assets);
        }, { node: scene });
        const megabytes = (size || dataUrl.length * 0.75) / 1048576;
        if (megabytes >= CONFIG.editor.backgroundVideoWarnMb) showToast(ui('editor.bgVideoBig', { size: megabytes.toFixed(1) }));
      });
    },
    /** True for a poster made from a clip's first frame (its name ends in -video-poster.jpg): it goes with the clip. */
    isVideoPoster(name) { return /-video-poster(-\d+)?\.jpg$/.test(name || ''); },
    /** The first frame of a clip as a JPEG data URL ('' when it cannot be drawn; null when the clip cannot be played here). */
    firstFrameOf(dataUrl) {
      return new Promise(resolve => {
        const video = document.createElement('video');
        let done = false;
        const finish = value => { if (done) return; done = true; clearTimeout(timer); video.removeAttribute('src'); video.load(); resolve(value); };
        const timer = setTimeout(() => finish(''), 8000);   // (slow to decode: the clip without a poster of its own)
        video.muted = true;
        video.playsInline = true;
        video.preload = 'auto';
        video.addEventListener('error', () => finish(null));
        video.addEventListener('loadeddata', () => { try { video.currentTime = Math.min(0.05, (video.duration || 1) / 2); } catch (e) { finish(''); } });
        video.addEventListener('seeked', () => {
          try {
            const scale = Math.min(1, 1600 / (video.videoWidth || 1600)), canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round((video.videoWidth || 1600) * scale));
            canvas.height = Math.max(1, Math.round((video.videoHeight || 900) * scale));
            canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
            finish(canvas.toDataURL('image/jpeg', 0.82));
          } catch (e) { finish(''); }
        });
        video.src = dataUrl;
      });
    },
    /** The background clip goes, with the poster made from it (a picture of your own stays); one undo step. */
    removeBackgroundVideo(scene) {
      editor.edit(() => {
        if (this.isVideoPoster(scene.getAttribute('data-asset-background'))) scene.removeAttribute('data-asset-background');
        scene.removeAttribute('data-background-video');
        scene.style.removeProperty('--video-dim');
        if (!scene.getAttribute('style')) scene.removeAttribute('style');
      }, { node: scene });
    },

