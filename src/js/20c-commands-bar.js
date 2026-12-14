//@ Section 20c: editorCommands methods for the selection bar, number labels (drag to change), the empty slide (drop a file), overflow and tips. Closes `editorCommands`.
//@ inside: const editorCommands = { ... } (from 20c-commands-palette; the object ends here)
//@ uses: editor, officeImport, editorCanvas, editorTools, editorLayers, editorEffects, editorMotion, editorTimeline, editorGallery, editorFilmstrip, editorTouch, editorLanguages, linkMap, mediaInventory, editorFocus, TIPS, CONFIG, clamp, runSafely, ui, overlayRoom, smartPlace (from 17-editor-core-editor, 17-editor-office-import, 18-editor-canvas, 19-tools-animations-2, 20-editor-extras, 18-canvas-buttons-2, 20b-editor-motion, 20d-editor-timeline, 20-editor-gallery, 20f-editor-touch, 17-editor-languages, 17-editor-links-media, 20c-editor-commands-2, 01-config, 03-helpers, 04-texts, 20f-editor-focus, 20e-editor-layout-chip, 18-canvas-effects, 20f-editor-touch-start, 17-editor-link-map, 20e-editor-smart-place)
//@ where: editor-only
    /* ======== SELECTION BAR ======== */

    /** The bar above the selection (screen coordinates; it lives outside the canvas, so a click on it never selects). */
    placeBar() {
      if (!editor.element) return;
      runSafely('tips', () => this.tipFor(editorCanvas.selected));
      this.updateStatus();
      let bar = editor.element.querySelector('.editor-quickbar');
      const element = editorCanvas.selected;
      const outline = editorCanvas.stageElement && editorCanvas.stageElement.querySelector('.editor-selection');
      const members = editorTools.group.length > 1 ? editorTools.group.filter(item => item.isConnected) : null;   // several selected: a bar for all of them
      const hidden = !element || !outline || (outline.hidden && !members) || (editorTools.playStep >= 0 && !editorMotion.recording) ||
        editor.element.classList.contains('is-moving') || editor.element.classList.contains('is-dragging-handle') || !editorCanvas.scene || !editorCanvas.scene.contains(element);
      if (hidden) { if (bar) bar.hidden = true; this.barFor = null; return; }
      if (!bar) {
        bar = document.createElement('div');
        bar.className = 'editor-quickbar';
        bar.setAttribute('role', 'toolbar');
        bar.setAttribute('aria-label', ui('cmd.barLabel'));
        bar.addEventListener('pointerdown', event => event.preventDefault());   // a text keeps its selected words (Bold, Accent)
        editor.element.appendChild(bar);
      }
      // an upright tablet: the bar sits in the room under the slide, not on it; a phone lying down: in the status bar's row
      const lying = !editorFilmstrip.active() && editorTouch.on && window.innerHeight < 500, tray = editorTray.strip(), docked = editorFilmstrip.active() || lying || !!tray;   // (round 246: a small window with a mouse: in the tray's row)
      const slot = tray || editor.element.querySelector(lying ? '.editor-statusbar' : '.editor-bottom-bar');
      if (slot && bar.parentElement !== (docked ? slot : editor.element)) (docked ? slot : editor.element).appendChild(bar);
      const html = this.quickbarHtml(element, members);
      if (bar.dataset.html !== html) { bar.innerHTML = html; bar.dataset.html = html; }
      const glides = !bar.hidden && this.barFor !== element;   // (shown already, now for another element: it glides there)
      bar.hidden = false;
      if (docked) { bar.style.left = bar.style.top = bar.style.maxWidth = ''; editorTouch.updateCues(bar); return; }
      const area = editorCanvas.stageElement.closest('.editor-canvas').getBoundingClientRect();
      bar.style.maxWidth = Math.max(160, area.width - 8) + 'px';   // (it wraps to a second row rather than leave the canvas)
      let { left, top } = this.quickbarSpot(bar, element, members, outline, area);
      if (editorTouch.on && window.innerWidth < 600 && window.innerHeight >= 500) {   // (a phone held upright: the bar sits in the free room just under the slide, never on its words)
        const under = editorCanvas.scene.getBoundingClientRect().bottom + 12;
        if (under + bar.offsetHeight <= area.bottom - 4) { left = area.left + 4; top = under; }
      }
      bar.classList.toggle('is-gliding', glides);
      if (this.barFor !== element) this.barShownAt = Date.now();   // (round 247: a new selection: the bar is fully shown for a moment, fadeBar)
      this.barFor = element;
      bar.style.left = left + 'px';
      bar.style.top = top + 'px';
      this.fadeBar();
      editorTouch.updateCues(bar);   // (it scrolls sideways on a phone: an arrow where more is hidden)
    },
    /** The buttons of the selection bar for `element`, or for the several `members` selected together (null for one). */
    quickbarHtml(element, members) {
      const textOf = item => item.isContentEditable || !!item.querySelector('[contenteditable="true"]');
      const numbers = element.matches('.chart, .count-up, .stat, table') || editorEffects.hasGrid(element);   // (its numbers have their own window)
      const isText = textOf(element) && !(numbers && element.matches('.chart, table, [class*="fx-"]'));   // a chart's labels are typed in its numbers window, not styled here
      const isImage = element.matches('img, .image-frame') || !!element.querySelector(':scope > img');
      const locked = (!members && editorLayers.isLocked(element));
      const memberLocked = !!members && members.some(item => editorLayers.isLocked(item));   // several: a locked one stays where it is (Align, Appear), but it is not deleted or restyled
      // a button: a small picture when it has one (its name is the tooltip and the screen reader's label), else its short text
      const button = (action, label, title, icon) => '<button data-action="' + action + '"' + (icon ? ' class="is-icon" aria-label="' + escapeHtml(ui(title || label)) + '"' : '') + ((locked && action !== 'command-palette') || (memberLocked && ['group-delete', 'bar-styles'].includes(action)) ? ' disabled' : '') + ' title="' + escapeHtml(ui(title || label)) + '">' + (icon ? uiIcon(icon) : escapeHtml(ui(label))) + '</button>';
      const gap = '<span class="quickbar-gap"></span>';
      return members ? '<span class="quickbar-count">' + escapeHtml(ui('cmd.barCount', { count: members.length })) + '</span>' +
          (members.some(textOf) ? button('bar-styles', 'cmd.barStyles', 'cmd.styles') + gap : '') +
          button('bar-align', 'cmd.barAlign', 'cmd.align') + button('bar-appear', 'cmd.barAppear', 'cmd.appearTogether') + gap +
          button('group-make', 'cmd.barGroup', 'cmd.group') + button('duplicate', 'cmd.barDuplicate', 'cmd.duplicate', 'copy') + button('group-delete', 'cmd.barDelete', 'cmd.delete', 'trash')
        : (numbers ? button('touch-numbers', editorTouch.on ? 'editor.touchNumbers' : element.matches('table') ? 'cmd.barTable' : 'cmd.barNumbers', 'editor.touchNumbersTooltip') : '') + (isText && editorTouch.on ? button('touch-edit-text', 'editor.touchEditText', 'editor.touchEditTextTooltip') : '') + (isText ? button('bar-styles', 'cmd.barStyles', 'cmd.styles') + button('bold', 'cmd.barBold', 'cmd.bold') + button('accent', 'cmd.barAccent', 'cmd.accent', 'highlighter') + button('plain', 'cmd.barPlain', 'cmd.plain', 'plainText') +
          button('bar-smaller', 'cmd.barSmaller', 'cmd.smaller') + button('bar-bigger', 'cmd.barBigger', 'cmd.bigger') + gap : '') +
        (isImage ? button('replace-image', 'cmd.barReplace', 'cmd.replaceImage', 'image') + gap : '') +
        (editorCanvas.isFree(element) ? button('bar-align', 'cmd.barAlign', 'cmd.alignOnSlide') + button('to-front', 'cmd.barFront', 'cmd.toFront', 'toFront') + button('to-back', 'cmd.barBack', 'cmd.toBack', 'toBack') + gap : '') +
        button('bar-animate', 'cmd.barAnimate', 'cmd.animate', 'animations') + button('duplicate', 'cmd.barDuplicate', 'cmd.duplicate', 'copy') + button('delete', 'cmd.barDelete', 'cmd.delete', 'trash') +
        '<button data-action="bar-more" class="is-icon" title="' + escapeHtml(ui('cmd.more')) + '" aria-label="' + escapeHtml(ui('cmd.more')) + '">' + uiIcon('more') + '<span class="quickbar-more-word">' + escapeHtml(ui('editor.touchMoreWord')) + '</span></button>';   // ("⋯ More" on a small screen: css/13)
    },
    /** Where the bar goes (screen pixels): centred on the selection, above it (clear of the turn handle) or below it (clear of the move grip),
        the first that fits in the canvas `area` and covers no other element; neither: at the top of the canvas. */
    quickbarSpot(bar, element, members, outline, area) {
      const box = members ? members.map(item => item.getBoundingClientRect()).reduce((all, one) => {   // all of them together
        const left = Math.min(all.left, one.left), top = Math.min(all.top, one.top), right = Math.max(all.right, one.right), bottom = Math.max(all.bottom, one.bottom);
        return { left, top, right, bottom, width: right - left, height: bottom - top };
      }) : outline.getBoundingClientRect();
      const ours = members || [element];   // what the bar may lie next to, not on
      const free = editorCanvas.isFree(element), handle = CONFIG.editor.handlePx;
      const grip = free || !!members;   // a free element's move grip sits below it (a layout block's: left of it)
      const width = bar.offsetWidth, height = bar.offsetHeight;
      const left = clamp(box.left + box.width / 2 - width / 2, area.left + 4, area.right - width - 4);
      const floating = overlayRoom.floating(bar), others = this.barObstacles(ours).concat(floating);   // (and off the photo chooser, the layout tip, a message: overlayRoom)
      const under = top => others.filter(rect => rect.left < left + width && rect.right > left && rect.top < top + height && rect.bottom > top);
      const fits = top => top >= area.top + 4 && top + height <= area.bottom - 4;
      const lowerHalf = box.top + box.height / 2 > area.top + area.height / 2;   // (an element in the lower half: the bar keeps above it, hopping higher, rather than cover it from below)
      // above the selection, else below it; a text in the way (the kicker over a title): past it, above or below the whole block, a few times at most
      // (above: at most one bar's height and 24 px higher than its own place, so it hops over a kicker line above a title, else it floats far from what it belongs to: then below it)
      const clear = (top, up) => { const start = top; for (let tries = 0; tries < 4 && fits(top) && !(up && start - top > (lowerHalf ? height * 3 : height + 24)); tries++) { const hit = under(top); if (!hit.length) return top; top = up ? Math.min(...hit.map(rect => rect.top)) - height - 8 : Math.max(...hit.map(rect => rect.bottom)) + 8; } return null; };
      // (never over another element: it would take the clicks meant for that one, e.g. a right-click)
      // (no room anywhere: at the top of the slide area, under the photo chooser or a tip, never on them)
      const pastFloating = () => { let top = area.top + 4; for (let tries = 0; tries < 4; tries++) { const hit = floating.filter(rect => rect.left < left + width && rect.right > left && rect.top < top + height && rect.bottom > top); if (!hit.length) break; top = Math.max(...hit.map(rect => rect.bottom)) + 8; } return top; };
      return { left, top: clear(box.top - height - (free ? handle * 3.6 : 10), true) ?? clear(box.bottom + (grip ? handle * 3 : 10), false) ?? clear(area.top + 4, false) ?? pastFloating() };
    },
    /** What a floating bar must not lie on (screen boxes): the words of every text but `ours` (a short kicker line too) and every picture, chart or number. */
    barObstacles(ours) {
      const range = document.createRange();
      return Array.from(editorCanvas.scene.querySelectorAll('[contenteditable="true"], img, svg, video, .chart, .count-up, .image-placeholder, .is-free'))
        .filter(node => !ours.some(item => node.contains(item) || item.contains(node)) && !(node.parentElement && node.parentElement.closest('svg')))
        .map(node => { if (!node.matches('[contenteditable="true"]')) return node.getBoundingClientRect(); range.selectNodeContents(node); return range.getBoundingClientRect(); })
        .filter(rect => rect.width > 0 && rect.height > 0);
    },
    /** The farther the pointer from the bar, the fainter it is; far away it lets clicks through (it never stays in the way). */
    fadeBar() {
      const bar = editor.element && editor.element.querySelector('.editor-quickbar');
      if (!bar || bar.hidden || !this.pointerAt) return;
      if (editorTouch.on) { bar.style.opacity = ''; bar.classList.remove('is-faded'); return; }   // (a finger is not near it between taps)
      const box = bar.getBoundingClientRect();
      const distance = Math.hypot(Math.max(box.left - this.pointerAt.x, 0, this.pointerAt.x - box.right), Math.max(box.top - this.pointerAt.y, 0, this.pointerAt.y - box.bottom));
      const fresh = Date.now() - (this.barShownAt || 0) < CONFIG.editor.barFreshMs;   // (just shown for a new selection: full, so its labels can be read, however far the click was)
      const opacity = this.pointerAt.onSlide && !fresh ? clamp(1 - (distance - CONFIG.editor.barNearPx) / CONFIG.editor.barFadePx, 0, 1) : 1;   // (only a pointer on the slide fades it; one in a panel or gallery does not)
      bar.style.opacity = opacity;
      bar.classList.toggle('is-faded', opacity < 0.35);
    },
    /** The bar's own buttons (Animate, ⋯, text size) and the docks' 📌. True when handled. */
    runAction(action, button) {
      if (editorTouch.runAction(action, button)) return true;   // the compact top bar, ✎ Edit text (20f)
      if (action === 'media-inventory') { mediaInventory.open(); return true; }
      if (action === 'link-map') { linkMap.open(); return true; }
      if (action === 'pin-left' || action === 'pin-right') { this.pin(action.slice(4)); return true; }   // 📌 on a dock
      if (action === 'toggle-tips') { this.showTips(!this.tipsShown()); showToast(ui(this.tipsShown() ? 'editor.tipsOn' : 'editor.tipsOff')); return true; }
      if (this.runTextAction(action, button)) return true;   // the text bar
      if (action === 'view-timeline') { editorTimeline.toggle(); return true; }
      return this.runBarAction(action, button);
    },
    /** The text bar's buttons: italic, link, marker, struck, underlined, raised, lowered, smaller, bigger, colours. True when handled. */
    runTextAction(action, button) {
      if (action === 'text-italic') { editorCanvas.formatSelection('i'); this.hideTextBar(); return true; }
      if (action === 'text-link') { this.openLinkField(); return true; }
      if (action === 'text-marker') { editorCanvas.formatSelection('marker'); this.hideTextBar(); return true; }
      if (action === 'text-strike') { editorCanvas.formatSelection('s'); this.hideTextBar(); return true; }
      if (action === 'text-underline' || action === 'text-sup' || action === 'text-sub') { editorCanvas.formatSelection(action.slice(5).replace('underline', 'u')); this.hideTextBar(); return true; }
      if (action === 'text-smaller' || action === 'text-bigger') { editorCanvas.formatSelection('size', action === 'text-bigger' ? CONFIG.editor.textSizeStep : 1 / CONFIG.editor.textSizeStep); return true; }   // the words stay selected: click again
      if (action === 'text-colours') { const row = editor.element.querySelector('.editor-textbar-colours'); row.hidden = !row.hidden; this.placeTextBar(); return true; }
      if (action === 'text-colour') { editorCanvas.formatSelection('colour', button.getAttribute('data-colour')); return true; }
      return false;
    },
    /** The bar's lists and galleries: text size, Align, Appear, styles, transitions, language, pictured choices, background, themes, Animate, ⋯. True when handled. */
    runBarAction(action, button) {
      if (action === 'bar-smaller' || action === 'bar-bigger') { editorLayers.stepTextSize(action === 'bar-bigger' ? 1 : -1); return true; }
      if (action === 'bar-align') { editorLayers.openList(button, 'editor-align-menu', this.alignListHtml(editorTools.group.length)); return true; }
      if (action === 'bar-appear') { editorLayers.openList(button, 'editor-align-menu', this.appearListHtml(editorTools.staggerStep ?? CONFIG.editor.staggerMs)); return true; }
      if (action === 'bar-run') {   // an item of those lists: the panel's own button does it
        editorLayers.closeHistory();
        editor.runAction(button.dataset.run, button);
        return true;
      }
      if (action === 'bar-styles') {   // the text styles under the button
        editorGallery.open(button, 'editor-styles-menu', editorLayers.textStylesHtml(editorCanvas.selected, true));
        return true;
      }
      if (action === 'bar-transition') {   // the slide's transitions (the pointer on one plays it on the canvas)
        editorGallery.open(button, 'editor-transition-menu', editor.transitionGalleryHtml(), tile => {
          editorLayers.previewTransition(tile.dataset.preview.slice(2));
          return () => editorLayers.stopPreview();
        });
        return true;
      }
      if (action === 'language-menu') { editorLanguages.openMenu(button); return true; }
      if (action === 'present-menu') { this.openPresentMenu(button); return true; }
      if (action === 'bar-pick') {   // a panel field with pictured choices (font, border, space inside, shadow, speed)
        editorGallery.openField(button);
        return true;
      }
      if (action === 'bar-gradient') {   // the slide's background: colours, gradients, pictures
        editorGallery.open(button, 'editor-gradient-menu', editorTools.backgroundGalleryHtml(), tile => editorTools.previewBackground(tile));
        if (editorLayers.historyList) editorTools.fillBackgroundPictures(editorLayers.historyList);
        return true;
      }
      if (action === 'bar-theme') {   // the themes (the pointer on one shows it on the slides until it leaves)
        editorGallery.open(button, 'editor-theme-menu', editor.themePaneHtml(), tile => colorSettings.tryOut(tile.dataset.preview));
        return true;
      }
      if (action === 'bar-animate') {   // the quick animations under the button (the pointer over one plays it)
        editorGallery.open(button, 'editor-quick-menu', editorMotion.quickHtml(), tile => editorMotion.previewQuick(tile));
        return true;
      }
      if (action === 'bar-more') {   // the full right-click menu, at the bar
        const box = button.getBoundingClientRect();
        if (document.activeElement && document.activeElement.isContentEditable) document.activeElement.blur();
        editorTools.focusBeforePointer = null;
        editorTools.openMenu({ target: editorCanvas.selected, clientX: box.left, clientY: box.bottom + 4, preventDefault() {} });
        return true;
      }
      return false;
    },
    /** One row of the bar's Align and Appear lists: it runs the panel's own button `run`. */
    barRunItem(run, label) {
      return '<button data-action="bar-run" data-run="' + run + '">' + escapeHtml(ui(label)) + '</button>';
    },
    /** The bar's Align list for `count` selected elements: line them up, and with several also spread, match sizes, a grid (two: swap). One: on the slide. */
    alignListHtml(count) {
      const item = (run, label) => this.barRunItem(run, label), several = count > 1;
      return (several ? '' : '<p class="editor-note">' + escapeHtml(ui('editor.alignOnSlide')) + '</p>') + item('align-left', 'editor.alignLefts') + item('align-centre', 'editor.alignCentres') + item('align-right', 'editor.alignRights') + '<hr>' +
        item('align-top', 'editor.alignTops') + item('align-middle', 'editor.alignMiddles') + item('align-bottom', 'editor.alignBottoms') +
        (several ? '<hr>' + item('spread-across', 'editor.spreadAcross') + item('spread-down', 'editor.spreadDown') + '<hr>' + item('same-width', 'editor.matchWidth') + item('same-height', 'editor.matchHeight') + '<hr>' + item('arrange-grid', 'editor.arrangeGrid') + (count === 2 ? item('swap-places', 'editor.swapPlaces') : '') : '');
    },
    /** The bar's Appear list for several selected elements: how they appear together, and the order of a stagger of `ms` each. */
    appearListHtml(ms) {
      const item = (run, label) => this.barRunItem(run, label);
      return '<p class="editor-note">' + escapeHtml(ui('editor.groupAppearNote')) + '</p>' +
        item('group-appear-sequence', 'editor.groupAppearSequence') + item('group-appear-clicks', 'editor.groupAppearClicks') + item('group-appear-together', 'editor.groupAppearTogether') + '<hr>' +
        '<p class="editor-note">' + escapeHtml(ui('editor.staggerList', { ms })) + '</p>' +
        item('stagger-forward', 'editor.staggerForward') + item('stagger-reverse', 'editor.staggerReverse') + item('stagger-middle', 'editor.staggerMiddle') + item('stagger-random', 'editor.staggerRandom');
    },

    /* ======== NUMBER LABELS ======== */

    /** Drag on the name of a number field: its value follows (Shift: ×10, Alt: ×0.1); the change is written once, at the end. */
    startScrub(event) {
      const name = event.target.closest('.editor-field > span');
      const input = name && name.parentElement.querySelector(':scope > input[type="number"]');
      if (!input || input.disabled || event.button !== 0) return false;
      event.preventDefault();
      let start = Number(input.value) || 0;
      const startX = event.clientX;
      const size = { '--w': 'width', '--h': 'height' }[input.dataset.elementField];
      if (size && !start && editorCanvas.selected) start = Math.round(parseFloat(getComputedStyle(editorCanvas.selected)[size]) || 0);   // 0: as big as its content; start from what it is
      const step = Number(input.step) > 0 ? Number(input.step) : 1;
      const min = input.min === '' ? -Infinity : Number(input.min), max = input.max === '' ? Infinity : Number(input.max);
      let moved = false;
      document.body.classList.add('is-scrubbing');
      const onMove = moveEvent => {
        const dx = moveEvent.clientX - startX;
        if (!moved && Math.abs(dx) < 3) return;
        moved = true;
        const factor = moveEvent.shiftKey ? 10 : moveEvent.altKey ? 0.1 : 1;
        const value = clamp(start + Math.round(dx / 2) * step * factor, min, max);
        input.value = Math.round(value * 100) / 100;
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        document.body.classList.remove('is-scrubbing');
        if (!moved) { input.focus(); input.select(); return; }   // a click: type a value
        if (Number(input.value) !== start) input.dispatchEvent(new Event('change', { bubbles: true }));   // one undo step
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      return true;
    },

    /* ======== EMPTY SLIDE ======== */

    /** The hint in the middle of an empty slide (nothing on it yet). */
    /** Pictures dragged from the desktop or a folder onto the slide become image blocks (as a pasted screenshot does,
        one undo step each); the slide shows a frame while they are over it. A picture, video or sound under the pointer takes
        a file of its own kind in place of its own (Replace). */
    setUpDropping(canvas) {
      if (!canvas) return;
      const hasFiles = event => Array.from((event.dataTransfer && event.dataTransfer.types) || []).includes('Files');
      if (!this.windowGuarded) {   // a file dropped beside the slide (the list, the panel, the bar) never opens in place of the editor
        this.windowGuarded = true;
        ['dragover', 'drop'].forEach(type => window.addEventListener(type, event => { if (hasFiles(event)) event.preventDefault(); }));
      }
      // the kind of media under the pointer: its picture, video or sound element, the file type it takes and its drop label
      const KINDS = [['img', /^image\//, 'editor.dropReplace'], ['video', /^video\/(mp4|webm)$/, 'editor.dropReplaceVideo'], ['audio', /^audio\//, 'editor.dropReplaceSound']];
      const mediaOf = target => {
        const block = target && target.closest && editorCanvas.scene && editorCanvas.scene.contains(target) ? target.closest('img, video, .video-frame, .sound-badge') : null;   // (on the slide only, not the logo drawn beside it)
        const media = block && (block.matches('img, video') ? block : block.querySelector('video, audio'));
        return media ? { block, media, kind: KINDS.find(([tag]) => media.matches(tag)) } : null;
      };
      let marked = null;
      const mark = (event, over) => {
        const target = over ? mediaOf(event.target) : null;
        if (marked && marked !== (target && target.block)) marked.classList.remove('is-drop-target');
        marked = target && target.block;
        if (marked) marked.classList.add('is-drop-target');
        canvas.classList.toggle('is-dropping', !!over);
        canvas.dataset.dropLabel = over ? ui(target ? target.kind[2] : 'editor.dropAdd') : '';
      };
      canvas.addEventListener('dragover', event => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
        mark(event, true);
      });
      canvas.addEventListener('dragleave', event => { if (!canvas.contains(event.relatedTarget)) mark(event, false); });
      canvas.addEventListener('drop', event => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        const target = mediaOf(marked);
        mark(event, false);
        if (editorTools.playStep >= 0) editorTools.stopPlaying();
        const files = Array.from(event.dataTransfer.files);
        if (target) {   // the block under the pointer takes the first file that fits it
          const file = files.find(item => target.kind[1].test(item.type));
          if (file) editorCanvas.replaceMedia(target.media, file); else showToast(ui('editor.dropWrongKind'));
          return;
        }
        const office = files.find(file => officeImport.isOfficeFile(file));   // (a PowerPoint or Word file: its import window)
        if (office) { officeImport.read(office); return; }
        const page = files.find(file => /\.html?$/i.test(file.name));   // (another presentation: the import window)
        const media = files.find(file => /^video\/(mp4|webm)$/.test(file.type) || /^audio\//.test(file.type));
        const images = files.filter(file => /^image\//.test(file.type)).slice(0, 48);   // (any number of photos: a gallery; a sane limit for one drop)
        if (page) { page.text().then(html => editor.openImportDialog(html, page.name)).catch(() => showToast(ui('editor.importUnreadable'))); return; }
        if (!images.length && !media) { showToast(ui('cmd.dropOnlyImages')); return; }
        if (!images.length) {   // a video or sound: a new block holding it
          const kind = media.type.startsWith('video') ? 'video' : 'sound';
          editorCanvas.readFile(media, dataUrl => editorCanvas.insertMediaFile(kind, media, dataUrl, () => editorCanvas.newBlock(kind)), { kind: 'insert-media', slide: editor.selected.getAttribute('data-name'), media: kind });
          return;
        }
        const holder = event.target.closest && event.target.closest('.image-placeholder');   // ("Your image here": the first picture fills it)
        if (holder) editorCanvas.fillPlaceholder(holder, images.shift());
        const box = editorCanvas.scene && editorCanvas.scene.getBoundingClientRect(), scale = editorCanvas.scale || 1;
        const at = box && event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom ? { x: (event.clientX - box.left) / scale, y: (event.clientY - box.top) / scale } : null;   // (the drop point in slide pixels; off the slide: none)
        if (images.length > 1) editorTools.pasteGallery(images, at); else images.forEach(file => editorTools.pasteImage(file, at, true));   // (2 or more together: a tidy gallery, one undo step, and a chooser of where they go; one: "Add picture")
      });
    },
    /** Selects the first block of the slide's content that reaches below its bottom edge, and says what to do with it. */
    selectOverflowing() {
      const block = editorCanvas.contentOverflows();
      if (!block) return;
      editorCanvas.selectElement(block);
      showToast(ui('cmd.overflowPicked'));
    },
    /** A slide whose content runs off its bottom edge (a new block pushed it down): a warning in the status bar. */
    checkOverflow() {
      const flag = editor.element && editor.element.querySelector('.status-overflow');
      if (!flag) return;
      const scene = editorCanvas.scene;
      const over = editorCanvas.contentOverflows();   // (a block of the slide's content below its bottom edge)
      const name = scene ? scene.dataset.name : '';
      const inserted = editorCanvas.lastInsert;
      editorCanvas.lastInsert = null;
      if (over && this.overflowSeen !== name + ':over' && this.overflowSeen === name + ':ok') {   // (this change made it too full; a block just inserted can go to a slide of its own)
        const path = inserted && scene.contains(inserted) && inserted.closest('.content > *') ? editorCanvas.pathOf(inserted) : null;   // (found again at the click: the canvas may be drawn anew by then)
        const move = () => { const block = editorCanvas.scene && editorCanvas.scene.dataset.name === name && editorCanvas.elementAtPath(path); if (block) editorTools.moveToNewSlide(block); };
        const pasted = editorTools.pastedTable && scene.contains(editorTools.pastedTable) ? editorTools.pastedTable : null;   // (a table just pasted: Show as chart stays on offer, a chart is smaller)
        const total = pasted ? editorTools.pastedTotals.get(pasted) : 0;   // (a table with more rows than it kept: this message would cover the paste message that said so)
        showToast((total ? ui('editor.pastedRowsCut', { shown: pasted.querySelectorAll('tbody tr').length, total }) + ' ' : '') + ui('cmd.overflowNow'), null, path ? { label: ui('cmd.overflowNewSlide'), run: move } : pasted ? { label: ui('editor.pastedTableChart'), run: () => editorTools.tableAsChart(pasted) } : null);
      }
      this.overflowSeen = name + (over ? ':over' : ':ok');
      flag.hidden = !over;
      flag.textContent = over ? ui('cmd.overflow') : '';
      flag.title = over ? ui('cmd.overflowTooltip') : '';
    },
    /** Round 250: ▾ beside Present from this slide: the other ways to present and the tools for the room (Connect, Tech check, the operator and overlay windows), as menu rows. */
    openPresentMenu(button) {
      const rows = ['play', '-', 'play-narrated', '-', 'connect', 'tech-check', 'operator-window', 'overlay-window'].map(row => this.menuRowHtml(row)).join('').replace(/^(<hr>)+|(<hr>)+$/g, '').replace(/(<hr>){2,}/g, '<hr>');
      editorLayers.openList(button, 'editor-menubar-menu editor-present-menu', rows);   // (the menu bar's rows and look)
      const list = editorLayers.historyList;
      if (list) list.addEventListener('click', event => { const row = event.target.closest('[data-command]'); if (row && row.getAttribute('aria-disabled') !== 'true') { editorLayers.closeHistory(); this.runCommand(row.dataset.command); } });
    },
    /** The tip for this kind of element, the first time one is selected in this browser (TIPS). */
    tipFor(element) {
      const where = (editor.selected ? editor.selected.getAttribute('data-name') : '') + ':' + (element && editorCanvas.selectedPath ? editorCanvas.selectedPath.join('.') : '');
      if (this.tipToast && this.tipWhere !== where) { if (this.tipToast.isConnected) fadeOut(this.tipToast); this.tipToast = null; }   // (a tip belongs to its selection: one held under a window never shows later on another slide)
      if (!element || element === this.tippedElement || editorTools.playStep >= 0 || editorFocus.isOn()) return;   // (Focus mode: no toast over the quiet screen; the tip waits for the next selection)
      if (smartPlace.holdTip || (editor.element && editor.element.querySelector('.editor-layout-chip'))) return;   // (one tip at a time: the new slide's layout tip or the Make room chip is showing; this one waits for a later selection)
      this.tippedElement = element;
      const tip = TIPS.find(([selector]) => element.matches(selector));
      if (!tip || document.querySelector('.editor-dialog:not([hidden]) .data-grid')) return;   // (not over the grid window: the toast would cover its buttons)
      if (['left', 'right'].some(side => editorTouch.isFolded(side) && editorCommands.dockOf(side).classList.contains('is-open'))) return;   // (not over an open panel: the toast would hide its rows)
      let seen = [];
      try { seen = JSON.parse(localStorage.getItem(TIPS_KEY) || '[]'); } catch (e) { return; }   // (no storage: no tips, never the same one again and again)
      if (!Array.isArray(seen) || seen.includes(tip[1])) return;
      seen.push(tip[1]);
      try { localStorage.setItem(TIPS_KEY, JSON.stringify(seen)); } catch (e) { return; }
      const words = keyWords(ui(tip[1])), short = this.shortTip(words, window.innerWidth, window.innerHeight);
      showToast(short, 'info');
      this.tipToast = deck.querySelector('.toast');
      if (short !== words) { if (this.tipToast) this.tipToast.classList.add('is-tip'); announce(words, true); }   // (a short window: one line over the slide; a screen reader hears it all)
      this.tipWhere = where;
    },
    /** The tip `words` for a window of `width` x `height`: on a short or narrow one (200 % zoom, a tablet held upright) only its first sentence, so it stays one line and leaves the slide free;
        a first sentence too long for one line ends at its first ";" (about 7 px a letter of the small tip type; round 245: the editor's tip box is at most 560 px wide, so never past 72 letters),
        and one still too long is cut after a whole word with "…" (round 246). */
    shortTip(words, width, height) {
      if (width >= 1000 && height >= 600) return words;
      const most = Math.min(72, (Math.min(width, 1000) - 100) / 7);
      const first = /^.*?[.!?](?=\s|$)/.exec(words), sentence = first ? first[0] : words;
      if (sentence.length <= most) return sentence;
      const part = /^.*?;(?=\s)/.exec(sentence), cut = part ? part[0].slice(0, -1) + '.' : sentence;
      if (cut.length <= most) return cut;
      const room = cut.slice(0, Math.floor(most) - 1), space = room.lastIndexOf(' ');
      return (space > 0 ? room.slice(0, space) : room).replace(/[\s,;:(\u2013\u2014-]+$/, '') + '\u2026';
    },
    /** Shows the tips that were already seen again. */
    resetTips() {
      try { localStorage.removeItem(TIPS_KEY); } catch (e) { /* no storage */ }
      this.tippedElement = null;
      showToast(ui('cmd.tipsReset'));
    },
    /** The hint on an empty slide (how to start), shown only while the slide is empty. */
    showHint() {
      const box = editorCanvas.stageElement && editorCanvas.stageElement.closest('.editor-canvas');
      if (!box) return;
      let hint = box.querySelector('.editor-empty-hint');
      const scene = editorCanvas.scene;
      const noSlides = !scene && editor.modelScenes().length === 0;   // (a deck without slides: the canvas says so and offers + New slide, never a blank rectangle)
      let none = box.querySelector('.editor-no-slides');
      if (noSlides && !none) {
        none = document.createElement('div');
        none.className = 'editor-no-slides';
        none.innerHTML = emptyState('slide', 'editor.noSlidesTitle', 'editor.noSlidesNext', '<button type="button" class="is-primary editor-add-slide" data-action="add-slide">' + uiIcon('plus') + '<span data-ui="editor.addSlideNew"></span></button>');
        applyInterfaceTexts(none);
        box.appendChild(none);
      }
      if (none) none.hidden = !noSlides;
      const empty = !!scene && !Array.from(scene.querySelectorAll('.content > *, :scope > .is-free')).some(node => !node.matches('.speaker-notes'));
      if (!empty) { if (hint) hint.hidden = true; return; }
      if (!hint) {
        hint = document.createElement('div');
        hint.className = 'editor-empty-hint';
        hint.innerHTML = emptyState('slide', 'cmd.hintTitle', 'cmd.hintDoubleClick') + '<ul><li>' + escapeHtml(ui('cmd.hintInsert')) + '</li><li>' + escapeHtml(ui('cmd.hintFind')) + '</li><li>' + escapeHtml(ui('cmd.hintDrop')) + '</li></ul>';
        box.appendChild(hint);
      }
      hint.hidden = false;
    },
  };
