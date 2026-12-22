//@ Section 18: editorCanvas methods for files (pictures, videos, the logo, replacing media) and the start of Insert a block.
//@ inside: const editorCanvas = { ... } (from 18-canvas-buttons)
//@ uses: CONFIG, askToConfirm, ui, editor, editorHeldImports, showToast, hasOwn, mediaInventory, editorTools, addAsset, writeAssetsOf, mediaCaptions, mediaShrink, pictureOptimiser, editorCaptions, motion, agenda, escapeHtml, editorCommands (from 01-config, 03c-interface, 04-texts, 17-editor-core-editor, 17-editor-shrink, 03-helpers, 17-editor-links-media, 19-tools-animations-2, 15-images, 07-components-media, 17-editor-captions, 05-sync, 07-components-agenda-morph, 17-editor-picture-optimise, 20c-commands-menus)
//@ where: editor-only
    /* ---- Files: images, videos, the logo ---- */
    pickFile(accept, onFile, onCancel) {
      const picker = document.createElement('input');
      picker.type = 'file';
      picker.accept = accept;
      picker.addEventListener('change', () => { if (picker.files[0]) onFile(picker.files[0]); });
      if (onCancel) picker.addEventListener('cancel', onCancel);   // (the chooser closed without a file)
      picker.click();
    },
    /** Round 306: a picture just added (inserted, pasted, dropped, a gallery's first, a placeholder filled) without a description: a message with Describe it, which selects it and puts the keyboard in its Alt text field. */
    askForAlt(image) {
      if (!image || (image.getAttribute('alt') || '').trim()) return;
      const slide = editor.selected, asset = image.getAttribute('data-asset');
      showToast(ui('editor.describePicture'), null, { label: ui('editor.describePictureAction'), run: () => {
        const now = editor.selected === slide && this.scene ? Array.from(this.scene.querySelectorAll('img[data-asset]')).find(other => other.getAttribute('data-asset') === asset) : null;
        if (!now) return;
        this.selectElement(now);
        editorCommands.revealSetting('element', { attribute: 'data-element-field', value: 'alt', nth: 0 });   // (the Element tab, its section unfolded, the panel shown on a phone; the field gets the keyboard)
      } });
    },
    /** A chosen file becomes a data URL in the ASSETS block of the model; the element names it. `replay` ({ kind, slide, ... },
        see replayImport) says where it goes: a file that finishes while a Save reloads the page is kept and put there after it.
        `onSkip` (optional): called instead when the file is not taken here (refused, unreadable, or kept for after a reload). */
    readFile(file, onDataUrl, replay, onSkip = () => {}) {
      if (file.size > CONFIG.editor.largeFileBytes && !askToConfirm(ui('editor.largeFile', { size: Math.round(file.size / 1048576) }))) { onSkip(); return; }
      const reader = new FileReader();
      const take = dataUrl => editor.whenModelFree().then(free => {   // (not while a save writes)
        if (!free) { editorHeldImports.hold(replay, file.name, dataUrl); onSkip(); }   // the page reloads: kept for after it
        else if (replay && replay.kind === 'insert-media' && !this.backForImport(replay.slide, file.name)) onSkip();   // (a new video or sound goes on the slide it was chosen on, also when another one was opened meanwhile)
        else onDataUrl(dataUrl);
      });
      // a picture this browser cannot show (an iPhone HEIC, a damaged PNG) is refused with a message: the placeholder or old picture stays
      // a picture is saved small first (pictureOptimiser: at most 2560 px, 3840 when it fills the slide, WebP or PNG, the original when that is not smaller); a logo is shown small;
      // a message says so when it takes a moment, and a second paste waits for it (picturesBusy)
      const small = dataUrl => {
        this.picturesBusy++;
        let note = null;
        const timer = setTimeout(() => { note = showToast(ui('editor.pictureShrinking')); }, 300);
        return pictureOptimiser.shrink(dataUrl, { displayLong: replay && replay.kind === 'logo' ? 400 : 0, fills: this.fillsSlide(replay) }).then(result => result.dataUrl, () => dataUrl).finally(() => {
          clearTimeout(timer);
          this.picturesBusy--;
          if (note && note.isConnected) { if (note.stopToast) note.stopToast(); note.remove(); }
        });
      };
      reader.onload = () => { if (this.isPictureFile(file)) this.decodePicture(reader.result).then(shown => shown && small(reader.result)).then(dataUrl => { if (dataUrl) take(dataUrl); else onSkip(); }); else take(reader.result); };
      reader.onerror = () => { showToast(ui('editor.pictureCannotShow')); onSkip(); };
      reader.readAsDataURL(file);
    },
    /** True when slide `name` is the open one again (another may have been opened while `fileName` was read); else a message asks to choose the file again. */
    backForImport(name, fileName) {
      if (editorTools.backToSlide(name)) return true;
      this.importLost(fileName);
      return false;
    },
    /** A chosen file whose place went away meanwhile is named, never dropped without a word. */
    importLost(fileName) { showToast(ui('editor.importPlaceGone', { names: fileName })); },
    /** What finds `element` again on its slide while a file loads (placeOf): the slide, its count among the elements `tag` names, how many there are, its path, and how many elements stand at each level of that path. */
    placeMark(kind, tag, element) {
      const all = Array.from(this.scene.querySelectorAll(tag));
      return { kind, slide: editor.selected.getAttribute('data-name'), tag, index: all.indexOf(element), of: all.length, path: this.pathOf(element), around: this.crowdAt(element) };
    },
    /** How many elements stand at each level from `element` up to the slide ("3/2/5"): another count, and its path may name a neighbour. */
    crowdAt(element) {
      const counts = [];
      for (let node = element; node && node !== this.scene && node.parentElement; node = node.parentElement) counts.push(node.parentElement.children.length);
      return counts.join('/');
    },
    /** The element `replay` names on the open slide: by its count; when their number changed meanwhile (another placeholder was filled), the one at its path, unless parts came or went beside it (it may be the one deleted). */
    placeOf(replay) {
      const all = this.scene.querySelectorAll(replay.tag);
      if (replay.of === undefined || replay.of === all.length) return all[replay.index] || null;
      const there = this.elementAtPath(replay.path);
      return there && there.matches(replay.tag) && this.crowdAt(there) === replay.around ? there : null;
    },
    /** Where a file read for `element` goes: the same element, or after a redraw the one at its place on its slide (`replay`: slide, tag, index, asset); null, with a message, when that is gone. */
    importTarget(element, replay, fileName) {
      if (!this.backForImport(replay.slide, fileName)) return null;
      if (element.isConnected && this.scene.contains(element)) return element;
      const found = this.placeOf(replay);
      if (found && (replay.asset === undefined || (found.getAttribute('data-asset') || '') === replay.asset)) return found;
      this.importLost(fileName);
      return null;
    },
    picturesBusy: 0,   // pictures being made smaller now (readFile): a paste of another picture waits until they are in
    /** True when the picture `replay` names fills the slide (a background, or a placeholder or picture at least 90% of the slide wide): kept up to 3840 px. */
    fillsSlide(replay) {
      if (!replay) return false;
      if (replay.kind === 'background') return true;
      const target = replay.tag && this.scene ? this.placeOf(replay) : null;
      if (!target) return false;
      const box = target.getBoundingClientRect(), slide = this.scene.getBoundingClientRect();
      return slide.width > 0 && box.width >= slide.width * 0.9;
    },
    /** True for a file that is a picture by its type or its name (also a HEIC the browser gives no type). */
    isPictureFile(file) {
      return /^image\//i.test(file.type || '') || /\.(png|jpe?g|gif|webp|avif|bmp|svg|heic|heif|tiff?)$/i.test(file.name || '');
    },
    /** Decodes a picture once: true when this browser can show it; false (and a message) when it cannot. */
    decodePicture(dataUrl) {
      const probe = new Image();
      probe.src = dataUrl;
      return probe.decode().then(() => probe.naturalWidth > 0, () => false).then(shown => {
        this.decodedAspect = shown ? probe.naturalWidth / (probe.naturalHeight || 1) : 0;   // (the shape of the picture just decoded, for Replace)
        if (!shown) showToast(ui('editor.pictureCannotShow'));
        return shown;
      });
    },
    /** A file held over a Save's reload ({ kind, slide, fileName, dataUrl, ... }, editorHeldImports) goes where it was meant, one undo
        step. False when that place is gone (the slide, the picture or the file's name changed): the person picks it again. */
    replayImport(entry) {
      const slide = entry.slide ? editor.modelScenes().find(scene => scene.getAttribute('data-name') === entry.slide) : null;
      if (entry.slide) {
        if (!slide) return false;
        if (editor.selected !== slide) editor.select(slide);
      }
      const file = { name: entry.fileName }, dataUrl = entry.dataUrl;
      const target = entry.tag && this.scene ? this.placeOf(entry) : null;
      switch (entry.kind) {
        case 'replace-everywhere': if (!hasOwn(editor.modelAssets(), entry.name)) return false; mediaInventory.replaceEverywhere(entry.name, dataUrl); return true;
        case 'relink': mediaInventory.relink(entry.name, dataUrl); return true;
        case 'replace-media': if (!target || (target.getAttribute('data-asset') || '') !== entry.asset) return false; this.useReplacementMedia(target, file, dataUrl, entry.captions ? { mode: entry.captions, fileName: entry.captionFile, cues: entry.captionCues } : undefined, entry); return true;
        case 'logo': if (!editor.modelStage().querySelector(':scope > .logo img')) return false; this.useLogoFile(dataUrl, entry.fileName); return true;
        case 'placeholder': if (!target) return false; this.useForPlaceholder(target, file, dataUrl, entry); return true;
        case 'insert-media': this.insertMediaFile(entry.media, file, dataUrl, () => this.newBlock(entry.media)); return true;
        case 'background': editorTools.setBackgroundPicture(editor.selected, dataUrl); return true;
        case 'background-video': editorTools.setBackgroundVideo(editor.selected, dataUrl, entry.size); return true;
        case 'device-screen': if (!target) return false; this.useDeviceScreen(target, file, dataUrl, entry); return true;
        case 'paste': editorTools.pasteImageData(file, dataUrl); return true;
        default: return false;
      }
    },
    /** Screen…: the file chosen for the device around `element`, with its place on the slide kept for later. */
    chooseDeviceScreen(element, file) {
      const part = element.closest('.fx-laptop, .fx-phone-wrap') || element.closest('.fx-device') || element.querySelector('.fx-device');
      if (!part || editorLayers.refuses([element, part])) return;
      const tag = '.fx-device, .fx-laptop, .fx-phone-wrap';
      const replay = this.placeMark('device-screen', tag, part);
      this.readFile(file, dataUrl => this.useDeviceScreen(part, file, dataUrl, replay), replay);
    },
    /** A screenshot or clip becomes the screen of the device around `element` (one undo step): of both screens, or of the one the
        selection is in. A picture scrolls as the drawn page did; a clip fills the screen and loops without sound with the slide. */
    useDeviceScreen(element, file, dataUrl, replay) {
      const isClip = /^data:video\//i.test(dataUrl);
      let device = null, only = null;
      const write = () => this.change(() => {
        const assets = editor.modelAssets();
        const name = addAsset(assets, dataUrl, editor.selected.getAttribute('data-name') + '-screen-' + file.name.replace(/\.[^.]+$/, ''));
        writeAssetsOf(editor.model, assets);
        Array.from(device.querySelectorAll('.fx-screen')).filter(screen => !only || only.contains(screen)).forEach(screen => {
          const page = screen.ownerDocument.createElement(isClip ? 'video' : 'img');
          page.className = isClip ? 'fx-page slide-video' : 'fx-page';
          page.setAttribute('data-asset', name);
          page.setAttribute('src', dataUrl);
          if (isClip) ['muted', 'loop', 'playsinline'].forEach(flag => page.setAttribute(flag, '')); else page.setAttribute('alt', '');
          if (isClip) page.setAttribute('preload', 'auto');
          screen.replaceChildren(page);
        });
      }, { rerender: true });
      const put = () => {
        const part = this.importTarget(element, replay, file.name);
        if (!part) return;
        device = part.closest('.fx-device') || part.querySelector('.fx-device');
        only = part.closest('.fx-laptop, .fx-phone-wrap');
        if (device) write();
      };
      if (isClip) put(); else this.decodePicture(dataUrl).then(shown => { if (shown) put(); });
    },
    /** What a Save's reload needs to put a new file back into `media`: its slide, tag, place among its kind and asset. */
    mediaReplay(media) {
      return { ...this.placeMark('replace-media', media.tagName.toLowerCase(), media), asset: media.getAttribute('data-asset') || '' };
    },
    /** Replace picture, video or sound: the new file goes in its place (a clip with captions asks what to do with them first). */
    replaceMedia(media, file) {
      if (!media || editorLayers.refuses([media])) return;
      const hasCaptions = media.matches('video, audio') && !!media.querySelector(':scope > track[data-asset]');
      if (!hasCaptions) { const replay = this.mediaReplay(media); this.readFile(file, dataUrl => this.useReplacementMedia(media, file, dataUrl, undefined, replay), replay); return; }
      // the old clip has captions: keep them, choose new ones, or clear them (asked first; the clip and the captions are one undo step)
      this.askCaptionsOfReplaced(media, captions => {
        const replay = Object.assign(this.mediaReplay(media), { captions: captions.mode, captionFile: captions.fileName || '', captionCues: captions.cues || null });
        this.readFile(file, dataUrl => this.useReplacementMedia(media, file, dataUrl, captions, replay), replay);
      });
    },
    /** A clip with captions is replaced: Keep, Choose new captions or Remove. `done` gets { mode: 'keep' | 'replace' | 'clear', fileName, cues }; closing the window cancels. */
    askCaptionsOfReplaced(media, done) {
      const dialog = editor.openDialog(ui('editor.captionsOldTitle'), { icon: 'alert' });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '';
      const note = document.createElement('p');
      note.className = 'editor-note';
      note.style.gridColumn = '1 / -1';
      note.textContent = ui('editor.captionsOldNote');
      const buttons = document.createElement('div');
      buttons.className = 'editor-buttons';
      buttons.style.gridColumn = '1 / -1';
      const choose = (mode, file) => {
        if (mode !== 'replace') { editor.closeDialog(); done({ mode }); return; }
        if (file.size > mediaCaptions.MAX_BYTES) { showToast(ui('editor.captionsTooBig', { file: file.name })); return; }
        file.text().then(text => {
          const cues = mediaCaptions.parse(text);
          if (!cues.length) { showToast(ui('editor.captionsEmpty', { file: file.name })); return; }
          editor.closeDialog();
          done({ mode, fileName: file.name, cues });
        }).catch(() => showToast(ui('editor.captionsEmpty', { file: file.name })));
      };
      [['keep', 'editor.captionsOldKeep'], ['replace', 'editor.captionsOldNew'], ['clear', 'editor.captionsOldClear']].forEach(([mode, key]) => {
        const button = document.createElement('button');
        button.dataset.captionsChoice = mode;
        button.classList.toggle('is-primary', mode === 'keep');   // (the safe choice)
        button.textContent = ui(key);
        // (the new captions file is asked for straight from this click)
        button.addEventListener('click', () => { if (mode === 'replace') this.pickFile('.vtt,.srt,text/vtt,application/x-subrip,text/plain', file => choose(mode, file)); else choose(mode); });
        buttons.appendChild(button);
      });
      grid.append(note, buttons);
    },
    /** The new file becomes the picture or video of `media` (one undo step). `captions` (a clip that had captions): { mode: 'keep' | 'replace' | 'clear', fileName, cues }.
        A picture is decoded first, so its frame can fit the slide inside the same step; one over largePictureBytes offers Make smaller…. */
    useReplacementMedia(media, file, dataUrl, captions, replay) {
      const put = () => {
        const target = this.importTarget(media, replay, file.name);
        if (target) this.applyReplacement(target, file, dataUrl, captions);
        return !!target;
      };
      if (!media.matches('img')) { put(); return; }
      this.decodePicture(dataUrl).then(shown => { if (shown && put()) mediaShrink.offerFor(dataUrl); });
    },
    /** Writes the new file into `media` (its asset, size and captions) and draws the slide again; a picture crossfades. */
    applyReplacement(media, file, dataUrl, captions) {
      const isPicture = media.matches('img');
      const crossfade = isPicture ? this.crossfadeFrom(media) : () => {};
      const fitted = !this.contentOverflows();   // (a slide that was too full already keeps the picture's width)
      const sameShape = isPicture && media.naturalWidth > 0 && this.decodedAspect > 0 && Math.abs(this.decodedAspect * media.naturalHeight / media.naturalWidth - 1) <= .05;   // (about the shape of the old picture: its crop and zoom still fit)
      const fresh = media.getAttribute('data-asset') === 'img/placeholder.svg';   // (a newly inserted picture, not one already chosen)
      const ownAlt = isPicture && !this.altIsFileName(media);   // (an alt the author wrote stays; one made from the old file's name follows the new file)
      let zoomReset = false;
      const joins = fresh && editor.history[editor.history.length - 1] === this.placeholderStep;   // (Insert › Picture: the file joins the insert's undo step)
      this.change(() => {
        const assets = editor.modelAssets();
        const name = addAsset(assets, dataUrl, editor.selected.getAttribute('data-name') + '-' + file.name.replace(/\.[^.]+$/, ''));
        writeAssetsOf(editor.model, assets);
        media.setAttribute('data-asset', name);
        media.setAttribute('src', dataUrl);
        if (isPicture) dropPictureCredit(media);   // (the old picture's author is not the new one's)
        if (isPicture && !ownAlt) media.setAttribute('alt', '');   // (round 306: never the file's name; the message after it asks for a description, and so does Check my slides)
        if (isPicture && fresh && !media.hasAttribute('data-popout')) media.setAttribute('data-popout', 'off');   // (round 306: a new picture does not open full screen until the person ticks it)
        if (isPicture && !sameShape) {   // the old picture's crop, zoom and shape do not fit a new one of another shape
          if (media.hasAttribute('data-crop') || media.style.getPropertyValue('object-view-box') || media.style.getPropertyValue('--view-box')) zoomReset = true;
          ['object-view-box', '--view-box', 'aspect-ratio'].forEach(property => media.style.removeProperty(property));
          media.removeAttribute('data-crop');
          if (!media.getAttribute('style')) media.removeAttribute('style');
        }
        media.removeAttribute('data-asset-poster');   // the old video's still picture would not match
        media.removeAttribute('poster');
        ['data-trim-start', 'data-trim-end'].forEach(name => media.removeAttribute(name));   // (the old file's cut points)
        if (captions && captions.mode === 'clear') media.querySelectorAll(':scope > track').forEach(old => old.remove());
        if (captions && captions.mode === 'replace' && Array.isArray(captions.cues)) editorCaptions.setTrack(media, captions.fileName || 'captions.vtt', captions.cues);
        const frame = isPicture && media.closest('.image-frame');
        if (frame && ((fresh && this.isFree(frame)) || (fitted && frame.parentElement.matches('.content')))) this.fitNewPicture(frame, !fresh);   // (a new free one: kept on the slide, at most half its height; one the person placed stays as it is; a chosen picture replaced stays in its place)
      }, { rerender: true, join: joins });
      crossfade();
      if (zoomReset) showToast(ui('editor.replaceZoomReset'));
      else if (isPicture && !ownAlt) this.askForAlt(media);
    },
    /** A replaced picture crossfades: call this before the change; the function it gives back, after the redraw, lays a copy of the
        old picture over the new one and fades it out while the new one fades in (a copy only on the canvas: cleanCopy drops data-fx-runtime). */
    crossfadeFrom(image) {
      if (motion.reduced || !this.scene) return () => {};
      const index = Array.from(this.scene.querySelectorAll('img')).indexOf(image), box = this.boxInStage(image), look = getComputedStyle(image);
      const ghost = image.cloneNode(true);
      Object.assign(ghost.style, { position: 'absolute', margin: '0', left: box.left + 'px', top: box.top + 'px', width: box.width + 'px', height: box.height + 'px', objectFit: look.objectFit, objectPosition: look.objectPosition, borderRadius: look.borderRadius, pointerEvents: 'none' });
      ghost.setAttribute('data-fx-runtime', '');
      ghost.setAttribute('aria-hidden', 'true');
      ghost.classList.remove('is-editor-selected');
      return () => {
        const fresh = this.scene && this.scene.querySelectorAll('img')[index];
        if (!fresh) return;
        this.scene.appendChild(ghost);
        const timing = { duration: 420, easing: 'cubic-bezier(.4,0,.2,1)' };
        ghost.animate([{ opacity: 1 }, { opacity: 0 }], Object.assign({ fill: 'forwards' }, timing)).onfinish = () => ghost.remove();
        fresh.animate([{ opacity: 0 }, { opacity: 1 }], timing);
      };
    },
    /** Replace logo: reads the chosen file, then uses it as the logo. */
    replaceLogo(file) {
      this.readFile(file, dataUrl => this.useLogoFile(dataUrl, file.name), { kind: 'logo' });
    },
    /** The name a logo's file gives ("logo-datanova.png", "Datanova_Logo_2026.svg": "Datanova"); '' when it holds no name. */
    logoNameOf(fileName) {
      const words = String(fileName || '').replace(/\.[a-z0-9]{2,5}$/i, '').split(/[\s_.-]+/).filter(word => word && !/^(logo|logos|final|new|copy|img|image|dsc|screenshot|v?\d+|rgb|cmyk|png|svg|white|black|dark|light|transparent)$/i.test(word));
      return words.map(word => (word === word.toLowerCase() ? word.charAt(0).toUpperCase() + word.slice(1) : word)).join(' ').slice(0, 60);
    },
    /** The picture becomes the deck's logo (an asset named logo) in one undo step; its description becomes the name in the file's name (else it stays). */
    useLogoFile(dataUrl, fileName) {
      const company = this.logoNameOf(fileName);
      editor.edit(() => {
        const assets = editor.modelAssets();
        const name = addAsset(assets, dataUrl, 'logo');
        writeAssetsOf(editor.model, assets);
        const logo = editor.modelStage().querySelector(':scope > .logo img');
        if (logo) { dropPictureCredit(logo); logo.setAttribute('data-asset', name); logo.removeAttribute('src'); if (company) logo.setAttribute('alt', company); }
      }, { node: editor.modelStage().querySelector(':scope > .logo') });
    },

    /* ---- Insert a block ---- */
    blockHtml(kind, at) {
      const free = editorTools.freeBlockHtml(kind, at);   // text box and shapes: placed freely (at a point, or in the middle)
      if (free) return free;
      const order = this.nextOrder();
      const reveal = n => 'class="reveal" style="--order:' + (order + n) + '"';
      const fromTemplate = (templateName, selector) => {
        const template = editor.templateScenes().find(scene => scene.getAttribute('data-name') === templateName);
        const block = template && template.querySelector(selector);
        return block ? block.outerHTML : '';
      };
      const allSlides = editor.modelScenes(), after = allSlides.slice(allSlides.indexOf(editor.selected) + 1);
      const otherSlides = (after.length ? after : allSlides.filter(scene => scene !== editor.selected)).slice(0, 3);   // (the slides that follow the agenda)
      const blocks = {
        heading: '<h2 ' + reveal(0) + '>' + escapeHtml(ui('editor.newHeading')) + '</h2>',
        text: '<p class="subtitle reveal" style="--order:' + order + '">' + escapeHtml(ui('editor.newText')) + '</p>',
        eyebrow: '<div class="eyebrow reveal" style="--order:' + order + '">' + escapeHtml(ui('editor.newEyebrow')) + '</div>',
        list: '<ul class="big-list">' + [0, 1, 2].map(n => '<li ' + reveal(n) + '>' + escapeHtml(ui('editor.newPoint', { number: n + 1 })) + '</li>').join('') + '</ul>',
        cards: '<div class="cards">' + [0, 1, 2].map(n => '<div class="card ' + 'reveal" style="--order:' + (order + n) + '"><b>' + escapeHtml(ui('editor.newCardTitle')) + '</b><span>' + escapeHtml(ui('editor.newCardText')) + '</span></div>').join('') + '</div>',
        numbers: '<div class="stats">' + [42, 7, 98].map((value, n) => '<div class="stat ' + (n === 0 ? 'key-figure ' : '') + 'reveal" style="--order:' + (order + n) + '"><div class="stat-value"><span class="count-up" data-to="' + value + '">' + value + '</span></div><div class="stat-label">' + escapeHtml(ui('editor.newNumberLabel')) + '</div></div>').join('') + '</div>',
        chart: fromTemplate('template-chart', '.chart').replace(/ data-unit="[^"]*"/, ''),   // (no unit: plain numbers stay plain; Unit adds one)
        columns: '<div class="columns">' + [0, 1].map(n => '<div class="column reveal" style="--order:' + (order + n) + '"><h3>' + escapeHtml(ui('editor.newColumnTitle', { number: n + 1 })) + '</h3><p>' + escapeHtml(ui('editor.newColumnText')) + '</p></div>').join('') + '</div>',
        steps: '<ol class="process-steps">' + [1, 2, 3, 4].map(n => '<li class="reveal" style="--order:' + (order + n - 1) + '"><b>' + escapeHtml(ui('editor.newStep', { number: n })) + '</b><span>' + escapeHtml(ui('editor.newStepText')) + '</span></li>').join('') + '</ol>',
        roadmap: '<ol class="roadmap">' + [['Q1', 1], ['Q2', 2], ['Q3', 3], ['Q4', 4]].map(([when, n]) => '<li class="reveal" style="--order:' + (order + n - 1) + '"><time>' + when + '</time><b>' + escapeHtml(ui('editor.newMilestone', { number: n })) + '</b><span>' + escapeHtml(ui('editor.newStepText')) + '</span></li>').join('') + '</ol>',
        ring: '<div class="progress-ring reveal" style="--order:' + order + '; --value: 70"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="ring-track" cx="60" cy="60" r="52" pathLength="100"/>' +
          '<circle class="ring-fill" cx="60" cy="60" r="52" pathLength="100" stroke-dasharray="70 100"/></svg><span class="progress-value" data-no-edit>70 %</span><span class="progress-label">' + escapeHtml(ui('editor.newProgressLabel')) + '</span></div>',
        table: '<table class="data-table reveal" data-table-header style="--order:' + order + '"><thead><tr>' + [1, 2, 3].map(n => '<th>' + escapeHtml(ui('editor.newColumn', { number: n })) + '</th>').join('') + '</tr></thead><tbody>' +
          [1, 2].map(row => '<tr>' + [1, 2, 3].map(n => '<td>' + escapeHtml(ui(n === 1 ? 'editor.newRow' : 'editor.newCell', { number: row })) + '</td>').join('') + '</tr>').join('') + '</tbody></table>',
        progress: '<div class="progress reveal" style="--order:' + order + '; --value: 70%"><span class="progress-label">' + escapeHtml(ui('editor.newProgressLabel')) + '</span>' +
          '<span class="progress-track"><span class="progress-fill"></span></span><span class="progress-value" data-no-edit>70 %</span></div>',   // (the number follows Filled (%), Element tab)
        quote: '<blockquote class="quote reveal" style="--order:' + order + '">' + escapeHtml(ui('editor.newQuote')) + '</blockquote>',
        qr: fromTemplate('template-qr', '.qr-block'),
        code: fromTemplate('template-code', '.fx-code').replace(/ data-reveal-step="\d+"/g, ''),   // (the example's lit lines stay in the layout: a new code window adds no click steps to the slide; Light up lines on click adds them)
        camera: '<div class="fx-webcam reveal" style="--order:' + order + '; width: 30%" data-shape="circle" role="img" aria-label="' + escapeHtml(ui('editor.blockCamera')) + '"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M14.5 8.5 19 6v12l-4.5-2.5"/><rect x="3" y="6" width="11.5" height="12" rx="2.5"/></svg></div>',   // (Insert › Camera: live while presenting, a placeholder everywhere else)
        break: fromTemplate('template-break', '.break-timer'),
        agenda: '<div class="agenda">' + otherSlides.map((scene, n) => '<button class="agenda-item reveal" style="--order:' + (order + n) + '" data-goto="' + escapeHtml(scene.getAttribute('data-name')) + '"><span class="agenda-number">' +
          String(n + 1).padStart(2, '0') + '</span><b>' + escapeHtml(scene.getAttribute('data-title') || '') + '</b><small>' + escapeHtml(ui('editor.newAgendaNote')) + '</small></button>').join('') + '</div>',
        image: '<div class="image-frame reveal" style="--order:' + order + '; width: 50%"><img data-asset="img/placeholder.svg" style="aspect-ratio: auto 1600 / 1000" alt=""></div>',
        video: '<div class="video-frame reveal" style="--order:' + order + '" data-hint="' + escapeHtml(ui('editor.newVideoHint')) + '"><video class="slide-video" data-asset="" muted playsinline preload="auto"></video></div>',   // (data-hint: the words under the play button)
        // a sound: a speaker with its name (the file's name, can be typed over); it plays with the slide or on a click (section 7)
        sound: '<div class="sound-badge reveal" style="--order:' + order + '"><span class="sound-icon" aria-hidden="true">🔊</span><span class="sound-name">' + escapeHtml(ui('editor.blockSound').replace(/…$/, '')) + '</span><audio class="slide-audio" data-asset="" preload="auto"></audio></div>',
      };
      return blocks[kind] || '';
    },
