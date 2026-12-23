//@ Section 19: editorTools methods for the panel's buttons, layer order, Save as layout and inserted free blocks.
//@ inside: const editorTools = { ... } (from 19-tools-panel-2)
//@ uses: editorCanvas, editor, editorLayers, showToast, ui, setLook, lookParts, deck, editorIcons, ICONS, editorHelp, editorMotion, editorFind, runSafely, editorTools, clamp, CONFIG, escapeHtml, SHAPES, SHAPE_SIZES (from 18-editor-canvas, 17-editor-core-editor, 20-editor-extras, 03c-interface, 04-texts, 19-tools-animations, 02-state, 19b-icon-library, 20e-editor-help, 20b-editor-motion, 20-editor-find, 03-helpers, 19-tools-animations-2, 01-config)
//@ where: editor-only
    /* ---- Buttons ---- */
    /** A button of the panel was pressed: its action runs (true), or it is not one of these (false). */
    runAction(action, button) {
      const actions = Object.assign({}, this.elementActions(editorCanvas.selected, button), pictureTools.actions(editorCanvas.selected), this.slideActions(editor.selected, button), this.groupActions(button));
      if (actions[action]) { runSafely('editor: ' + action, actions[action]); return true; }
      return false;
    },
    /** The buttons for the selected element, by action: stand out, crop, picture, flip and fit, shape text, icon, copy to slides, layers, colours. */
    elementActions(element, button) {
      return {
        'stand-out': () => {   // ★ Make it stand out: edge, tint and glow in the accent colour together (data-stand-out); again: all three off
          if (!element || editorLayers.refuses([element])) return;
          const on = !element.hasAttribute('data-stand-out');
          editorCanvas.change(() => {
            element.toggleAttribute('data-stand-out', on);
            ['Width', 'Style', 'Color'].forEach((part, n) => { element.style['border' + part] = on ? ['3px', 'solid', 'var(--color-accent)'][n] : ''; });   // (longhands: a border shorthand with var() is not kept in every browser)
            element.style.backgroundColor = on ? 'color-mix(in srgb, var(--color-accent) 14%, transparent)' : '';
            if (on) element.style.setProperty('--element-shadow', 'drop-shadow(0 0 18px color-mix(in srgb, var(--color-accent) 65%, transparent))'); else element.style.removeProperty('--element-shadow');
            if (!element.getAttribute('style')) element.removeAttribute('style');
          });
          showToast(ui(on ? 'editor.standOutOn' : 'editor.standOutOff'));
        },
        'crop-image': () => {   // ✂ Crop…: a window to choose which part of the picture shows
          const image = element && (element.matches('img') ? element : element.querySelector('img'));
          if (!image) { showToast(ui('cmd.needsImage')); return; }
          if (!editorLayers.refuses([image])) this.openCrop(image);
        },
        'adjust-reset': () => {   // Brightness, Contrast and Colour back to as it is (the look stays)
          const image = element && (element.matches('img') ? element : element.querySelector('img'));
          if (image && !editorLayers.refuses([image])) editorCanvas.change(() => { setLook(image, lookParts(image).preset, [1, 1, 1]); if (!image.getAttribute('style')) image.removeAttribute('style'); });
        },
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
        'edit-formula': () => { if (element && element.matches('.formula')) editorFormula.open(element); },   // the Formula window (section 19e)
        'set-icon': () => { if (element && element.matches('.icon-badge') && ICONS.includes(button.dataset.icon) && !editorLayers.refuses([element])) editorCanvas.change(() => { element.textContent = button.dataset.icon; }); },
        'copy-to-open': () => { this.copyToOpen = true; this.copyToKey = this.copyToKeyNow(); this.copyToTicked = new Set(); editor.renderPanel(); },
        'copy-to-cancel': () => { this.copyToOpen = false; this.copyToTicked = new Set(); editor.renderPanel(); },
        'copy-to-run': () => this.copyToSlides(),
        'layer-forward': () => this.layerStep(1), 'layer-back': () => this.layerStep(-1),
        'to-front': () => this.layerExtreme(true),
        'to-back': () => this.layerExtreme(false),   // behind the slide's own content (the slide isolates its layers, css/05)
        'use-colour': () => {   // a colour this presentation already uses: on the text of the selection (all of a Shift+click group)
          if (!element || !/^#[0-9a-f]{6}$/.test(button.dataset.colour)) return;
          const targets = this.group.length > 1 ? this.group.slice() : [element];
          if (editorLayers.refuses(targets)) return;   // a locked one
          editorCanvas.change(() => targets.forEach(item => { item.style.color = button.dataset.colour; }));
        },
        'pick-colour': () => element && !editorLayers.refuses([element]) && this.pickColour(hex => {
          if (!element || element !== editorCanvas.selected) return;   // the selection changed meanwhile
          const targets = this.group.length > 1 ? this.group.slice() : [element];
          if (!editorLayers.refuses(targets)) editorCanvas.change(() => targets.forEach(item => { item.style.color = hex; }));
        }),
      };
    },
    /** The buttons for the slide, by action: pace and order, Check my slides, the animation order, play, background, layout, find, guides, zoom. */
    slideActions(scene, button) {
      return {
        'slide-pace': () => this.setSlidePace(button.dataset.pace),
        'slide-order': () => this.setSlideOrder(button.dataset.order),
        'check-deck': () => {
          this.checkOpen = true;
          this.checkOpener = focusReturn.origin || null;   // (round 266: opened from a menu: Esc gives the keyboard back to that menu's button)
          editor.renderPanel();
          this.showCheckResult();   // (the results in view, also from the menu or Ctrl+K)
        }, 'check-go': () => this.checkGo(Number(button.dataset.index)),
        'check-fix': () => this.checkFix(Number(button.dataset.index), button.dataset.fix), 'check-fit-time': () => { editor.fitTimesTo(parseFloat(editor.model.getElementById('deck').getAttribute('data-talk-minutes'))); this.backToCheck(0); },
        'check-remove-tips': () => { this.removeStarterTips(); this.backToCheck(0); }, 'shrink-to-fit': () => this.shrinkToFit(), 'split-slide': () => this.splitSlide(),
        'anim-earlier': () => this.moveInOrder(button.dataset.path, -1), 'anim-later': () => this.moveInOrder(button.dataset.path, 1),
        'anim-add-click': () => {
          const picked = editorCanvas.selected, point = picked && picked.closest('li');   // (the words of a list point: the point itself comes on the click)
          if (!picked || !editorCanvas.scene || !editorCanvas.scene.contains(picked)) { showToast(ui('editor.addClickPick')); return; }
          if (point && point !== picked && !picked.matches('ul, ol') && editorCanvas.listOfPoint(point)) editorCanvas.selectElement(point);
          editorMotion.setQuickWhen('click');
        },
        'anim-list-clicks': () => editorCanvas.listOnePerClick(),
        'list-all-at-once': () => editorCanvas.listAllAtOnce(),
        'select-path': () => {
          const target = editorCanvas.elementAtPath(button.dataset.path.split('/').filter(Boolean).map(Number));
          if (target) editorCanvas.selectElement(target);
        },
        'play-slide': () => this.playSlide(),
        'play-pause': () => this.togglePause(),
        'play-click': () => this.playNextClick(),
        'play-stop': () => this.stopPlaying(),
        'background-colour-off': () => editor.edit(() => { scene.style.backgroundColor = ''; if (!scene.getAttribute('style')) scene.removeAttribute('style'); }, { node: scene }),
        'background-image': () => editorCanvas.pickFile('image/*', file => editorCanvas.readFile(file, dataUrl => this.setBackgroundPicture(scene, dataUrl, file.name), { kind: 'background', slide: scene.getAttribute('data-name') })),
        'background-image-off': () => editor.edit(() => {
          scene.removeAttribute('data-asset-background');
          scene.style.removeProperty('--background-dim');
          if (!scene.getAttribute('style')) scene.removeAttribute('style');
        }, { node: scene }),
        'background-video': () => { showToast(ui('editor.bgVideoChoose')); editorCanvas.pickFile('video/mp4,video/webm', file => editorCanvas.readFile(file, dataUrl => this.setBackgroundVideo(scene, dataUrl, file.size, file.name), { kind: 'background-video', slide: scene.getAttribute('data-name'), size: file.size })); },
        'background-video-poster': () => editorCanvas.pickFile('image/*', file => editorCanvas.readFile(file, dataUrl => this.setBackgroundPicture(scene, dataUrl, file.name), { kind: 'background', slide: scene.getAttribute('data-name') })),
        'background-video-off': () => this.removeBackgroundVideo(scene),
        'save-template': () => this.saveAsTemplate(),
        shortcuts: () => editorHelp.shortcuts(),
        'find-open': () => editorFind.open(),
        'guide-add-x': () => editorCanvas.addUserGuide('x'), 'guide-add-y': () => editorCanvas.addUserGuide('y'),
        'zoom-in': () => this.setZoom(editorCanvas.zoom * 1.25), 'zoom-out': () => { if (editorCanvas.zoom <= 1) { showToast(ui('cmd.zoomedOutFully')); return; } this.setZoom(editorCanvas.zoom / 1.25); }, 'zoom-fit': () => { if (editorCanvas.zoom <= 1) showToast(ui('cmd.zoomedOutFully')); this.setZoom(1); }, 'zoom-selection': () => this.zoomToSelection(),
        'pick-background': () => this.pickColour(hex => { if (editor.selected === scene) editor.edit(() => { scene.style.backgroundColor = hex; }, { node: scene }); }),
      };
    },
    /** The buttons for a Shift+click group, by action: fill, align, spread, same size, grid and rows, group, stagger and appear. */
    groupActions(button) {
      return {
        'fill-slide': () => this.fillArea('slide'), 'fill-left': () => this.fillArea('left'), 'fill-right': () => this.fillArea('right'), 'fill-top': () => this.fillArea('top'), 'fill-bottom': () => this.fillArea('bottom'),
        'align-left': () => this.alignGroup('left'), 'align-centre': () => this.alignGroup('centre'), 'align-right': () => this.alignGroup('right'),
        'align-top': () => this.alignGroup('top'), 'align-middle': () => this.alignGroup('middle'), 'align-bottom': () => this.alignGroup('bottom'),
        'spread-across': () => this.spreadGroup('x'), 'spread-down': () => this.spreadGroup('y'),
        'same-width': () => this.matchSize('width'), 'same-height': () => this.matchSize('height'),
        'arrange-grid': () => this.arrangeGrid(), 'repeat-row': () => this.repeatInRow(Number(button.dataset.count)), 'repeat-column': () => this.repeatInRow(Number(button.dataset.count), 'y'), 'arrange-row': () => this.arrangeGrid('row'), 'arrange-column': () => this.arrangeGrid('column'), 'swap-places': () => this.swapPlaces(), 'connect-arrow': () => this.connectArrow(), 'follow-shape': () => editorMotion.followShape(),
        'group-delete': () => this.deleteGroup(),
        'group-clear': () => { this.group = []; this.drawGroup(); editor.renderPanel(); },
        'stagger-forward': () => this.staggerGroup('forward'), 'stagger-reverse': () => this.staggerGroup('reverse'), 'stagger-middle': () => this.staggerGroup('middle'), 'stagger-random': () => this.staggerGroup('random'),
        'group-make': () => this.groupSelection(), 'free-all': () => this.freeSelection(), 'group-break': () => this.ungroupSelection(),
        'group-appear-sequence': () => this.appearGroup('sequence'), 'group-appear-clicks': () => this.appearGroup('clicks'), 'group-appear-together': () => this.appearGroup('together'),
      };
    },
    /** One layer forward (+1) or back (-1) among the freely placed elements next to it (in the same box): it swaps places with
        the next one. They keep the layer numbers they had, handed out again in the new order (made different where two were
        equal), so nothing moves past elements outside that box (a group's members compete with the slide's other elements).
        The one nearest to the slide's own content on its side crosses it with one more step (To the front / To the back cross it too). */
    layerStep(direction) {
      const element = editorCanvas.selected;
      if (!element) return;
      if (!editorCanvas.isFree(element)) { showToast(ui('cmd.needsFree')); return; }
      const targets = this.layerTargets();
      if (editorLayers.refuses(targets)) return;
      const z = item => { const value = getComputedStyle(item).zIndex; return value === 'auto' ? 0 : parseInt(value, 10) || 0; }, behind = z(element) < 0;   // (a free element is 1 by its CSS)
      const siblings = Array.from(element.parentElement.children).filter(item => editorCanvas.isFree(item) && (z(item) < 0) === behind);
      const order = siblings.slice().sort((a, b) => z(a) - z(b) || siblings.indexOf(a) - siblings.indexOf(b));   // as they are stacked now
      const values = order.map(z);   // the numbers they have, lowest first
      let moved = false;
      for (let i = direction > 0 ? order.length - 2 : 1; i >= 0 && i < order.length; i -= direction) {   // the chosen ones each pass the next other one (the front-most first when going forward)
        const to = i + direction;
        if (targets.includes(order[i]) && to >= 0 && to < order.length && !targets.includes(order[to])) { [order[i], order[to]] = [order[to], order[i]]; moved = true; }
      }
      if (!moved && behind === direction > 0) {   // the nearest one to the slide's texts on its side: one more step crosses them (0: just above the texts, -1: just under them)
        editor.nextLabel = ui(direction > 0 ? 'cmd.layerForward' : 'cmd.layerBack');
        editorCanvas.change(() => targets.forEach(item => { item.style.zIndex = behind ? 0 : -1; }));
        editor.nextLabel = null;
        showToast(ui(behind ? 'editor.layerAboveText' : 'editor.layerBelowText'));
        return;
      }
      if (!moved) { showToast(ui(direction > 0 ? 'editor.layerFrontAlready' : 'editor.layerBackAlready')); return; }
      if (behind) { for (let i = values.length - 2; i >= 0; i--) if (values[i] >= values[i + 1]) values[i] = values[i + 1] - 1; }   // all different, staying under 0
      else { for (let i = 1; i < values.length; i++) if (values[i] <= values[i - 1]) values[i] = values[i - 1] + 1; }
      editor.nextLabel = ui(direction > 0 ? 'cmd.layerForward' : 'cmd.layerBack');
      editorCanvas.change(() => order.forEach((item, rank) => { item.style.zIndex = values[rank]; }));
      editor.nextLabel = null;
    },
    /** What the layer commands act on: the several chosen elements (placed freely, in one change), or the one selected. */
    layerTargets() {
      const chosen = editorTools.group.filter(item => editorCanvas.isFree(item));
      return chosen.length > 1 ? chosen : [editorCanvas.selected];
    },
    /** To the front / back: all chosen elements go above / below the rest and keep their order among themselves. */
    layerExtreme(front) {
      const targets = this.layerTargets();
      if (!targets[0] || editorLayers.refuses(targets)) return;
      const z = item => parseInt(item.style.zIndex, 10) || 0, base = this.highestLayer();
      const ranked = targets.slice().sort((a, b) => z(a) - z(b));
      const over = front && ranked.some(item => Array.from(editorCanvas.scene.querySelectorAll('.is-free')).some(other => !targets.includes(other) && !other.contains(item) && !item.contains(other) && z(other) >= z(item) && (box => (r => r.left < box.right && r.right > box.left && r.top < box.bottom && r.bottom > box.top)(other.getBoundingClientRect()))(item.getBoundingClientRect())));
      const floor = Math.min(0, ...Array.from(editorCanvas.scene.querySelectorAll('.is-free')).filter(other => !targets.includes(other)).map(z));
      if (front && !over) { showToast(ui('editor.frontAlready')); return; }   // (nothing above: no undo step)
      editorCanvas.change(() => ranked.forEach((item, rank) => { item.style.zIndex = front ? base + 1 + rank : floor + rank - ranked.length; }));
    },
    /** The highest layer number among the slide's free elements (at least 1). */
    highestLayer() {
      return Array.from(editorCanvas.scene.querySelectorAll('.is-free')).reduce((highest, item) => Math.max(highest, parseInt(item.style.zIndex, 10) || 1), 1);
    },
    /** The slide becomes a layout in "+ New slide" (a copy in the SLIDE TEMPLATES block of the file). */
    saveAsTemplate() {
      const scene = editor.selected;
      const block = editor.model.getElementById('slideTemplates');
      if (!scene || !block) return;
      editor.record();   // (one undo step: the layout and the pictures it needs come and go together)
      {
        const copy = editor.model.importNode(scene, true);
        copy.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
        let name = 'template-' + scene.getAttribute('data-name');
        const taken = new Set(Array.from(block.content.querySelectorAll('section.scene')).map(template => template.getAttribute('data-name')));
        for (let n = 2; taken.has(name); n++) name = 'template-' + scene.getAttribute('data-name') + '-' + n;
        copy.setAttribute('data-name', name);
        copy.setAttribute('data-title', 'Template: ' + (scene.getAttribute('data-title') || scene.getAttribute('data-name')));
        applyCopyPolicy(copy, new Set(['slideCopy']));   // (no comments, narration, cues, review ids or kept drawings)
        copy.querySelectorAll('.speaker-notes').forEach(notes => { notes.textContent = ''; });
        copy.removeAttribute('data-skip');
        editorLayers.unmark(copy);
        copy.removeAttribute('data-backup');
        copy.setAttribute('data-category', 'mine');
        copy.classList.remove('is-active');
        // templates sit 2 spaces deeper in the file than slides
        const walker = editor.model.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) if (walker.currentNode.nodeValue.includes('\n') && !walker.currentNode.parentElement.closest('pre, code, style')) walker.currentNode.nodeValue = walker.currentNode.nodeValue.replace(/\n/g, '\n  ');
        const last = block.content.lastChild;
        if (last && last.nodeType === Node.TEXT_NODE && !last.textContent.trim()) last.remove();
        // the comment names the template by its name (letters, digits, dashes): a title could contain "-->"
        block.content.append(editor.model.createTextNode('\n\n    '), editor.model.createComment(' TEMPLATE · ' + name + ' (saved in the editor) '),
          editor.model.createTextNode('\n    '), copy, editor.model.createTextNode('\n  '));
      }
      editor.changed();
      showToast(ui('editor.templateSaved'));
    },

    /* ---- Inserted blocks: text box and shapes, placed freely in the middle of the slide ---- */
    freeBlockHtml(kind, at) {
      // in the middle of the slide, or at a point (double-click, right-click "Add here"): a shape around it, a text box starting
      // there; always inside the slide (no point: insertBlock then moves it to the empty part, editorCanvas.placeFree)
      // (in the middle, where another one already is: a little lower and to the right, so the new one is seen)
      const taken = (x, y) => !!editorCanvas.scene && Array.from(editorCanvas.scene.querySelectorAll('.is-free')).some(item => Math.round(editorCanvas.freeValue(item, '--x')) === x && Math.round(editorCanvas.freeValue(item, '--y')) === y);
      const place = (width, height, left, top) => {
        let x = Math.round(clamp(left, 0, CONFIG.stage.width - Math.min(width, CONFIG.stage.width))), y = Math.round(clamp(top, 0, CONFIG.stage.height - Math.max(height, 60)));
        for (let step = 0; !at && step < 8 && taken(x, y); step++) { x = Math.round(clamp(x + 32, 0, CONFIG.stage.width - Math.min(width, CONFIG.stage.width))); y = Math.round(clamp(y + 32, 0, CONFIG.stage.height - Math.max(height, 60))); }
        return '--x:' + x + 'px; --y:' + y + 'px; --w:' + width + 'px' + (height ? '; --h:' + height + 'px' : '');
      };
      const centred = (width, height) => at ? place(width, height, at.x - width / 2, at.y - height / 2) : place(width, height, CONFIG.stage.width / 2 - width / 2, CONFIG.stage.height / 2 - height / 2);
      if (kind === 'textbox') return '<p class="text-box is-free" data-fit-text="shrink" style="' + (at ? place(560, 160, at.x, at.y - 24) : centred(560, 160)) + '">' + escapeHtml(ui('editor.newText')) + '</p>';   // (a height of its own: more text makes its text smaller, refitShrinking)
      if (kind === 'icon-art') return editorIcons.blockHtml(centred(editorIcons.size, editorIcons.size));   // an icon of the library (section 19b)
      if (kind === 'formula') return editorFormula.blockHtml(centred(720, 160).replace(/; --h:\d+px/, ''));   // a formula of the Formula window (section 19e): as high as it is
      if (kind === 'icon') return '<div class="icon-badge is-free" style="' + centred(140, 140) + '">' + ICONS[0] + '</div>';   // a symbol in a round badge (css/05)
      if (kind === 'note') return '<p class="text-box note-box is-free" style="' + centred(320, 230) + '; rotate: -2deg">' + escapeHtml(ui('editor.newNote')) + '</p>';   // a sticky note: a tilted square in the accent colour (css/05)
      if (kind === 'label') return '<p class="text-box label-box is-free" style="' + (at ? place(90, 0, at.x, at.y - 24) : centred(90, 0)).replace(/; --w:\d+px/, '') + '">' + escapeHtml(ui('editor.newLabel')) + '</p>';   // a text in a badge (css/05)
      if (!SHAPES[kind]) return '';
      const [width, height] = SHAPE_SIZES[kind] || [280, 200];
      return '<div class="shape is-free" data-shape="' + kind + '" style="' + centred(width, height) + '; color: var(--color-accent)">' +
        '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' + SHAPES[kind] + '</svg></div>';
    },

