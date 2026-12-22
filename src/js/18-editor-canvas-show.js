//@ Section 18: editorCanvas methods for showing the slide on the canvas (decimal marks, the copy of the slide, its texts made editable), second part of 18-editor-canvas.
//@ inside: const editorCanvas = { ... } (from 18-editor-canvas-fx)
//@ uses: editor, editorTools, runSafely, stage, CONFIG, editorLanguages, resolveAssets, editorLayers, markFreeHolders (from 17-editor-core-editor, 19-tools-animations-2, 03-helpers, 02-state, 01-config, 17-editor-languages, 20-editor-extras, 07-cover-title)
//@ where: editor-only
    /* ---- Showing the slide ---- */
    /** The page's decimal and thousands marks (data-decimal, data-thousands on #deck) and language follow the editor's copy of the deck, so charts are drawn the way the file says (also after Undo). */
    syncDecimal() {
      if (!editor.model) return;   // (the editor was never opened: the page already shows the file's own marks; Settings' projector check makes still copies then)
      const live = document.getElementById('deck');
      ['data-decimal', 'data-thousands'].forEach(name => {   // (and the thousands mark of "1 234,5")
        const own = editor.model.getElementById('deck').getAttribute(name);
        if (live && (live.getAttribute(name) || '') !== (own || '')) { if (own) live.setAttribute(name, own); else live.removeAttribute(name); }
      });
      const lang = editor.model.documentElement.getAttribute('lang');   // the language of the slides too (numbers, hyphens), when the page shows the original
      if (lang && !deckLanguages.code && root.getAttribute('lang') !== lang) { root.setAttribute('lang', lang); deckLanguages.originalCode = lang.toLowerCase(); }
    },
    /** The example logo's "Your logo" in the slide language (only the canvas copy: the file keeps the stock picture). */
    translateLogoHint(logo) {
      const image = logo.querySelector('img[data-asset="img/logo-placeholder.svg"]'), word = image && editor.sampleWord('Your logo', editorLanguages.originalCode());
      const src = image && image.getAttribute('src') || '', svg = word && /^data:image\/svg\+xml;base64,/.test(src) ? new TextDecoder().decode(Uint8Array.from(atob(src.split(',')[1]), c => c.charCodeAt(0))) : '';
      if (svg.includes('>Your logo<')) image.setAttribute('src', 'data:image/svg+xml,' + encodeURIComponent(svg.replace('>Your logo<', '>' + escapeHtml(word) + '<')));
    },
    /** A still copy of a model slide for this page: files put in place, QR codes and charts drawn. */
    stillCopyOf(modelScene, assets, step) {
      this.syncDecimal();
      const copy = document.importNode(modelScene, true);
      copy.classList.add('is-active');
      editorLanguages.showInCopy(copy);   // (the language shown in the editor)
      copy.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));
      resolveAssets(copy, assets);
      copy.querySelectorAll('.qr-code').forEach(element => runSafely('QR code', () => drawQrCode(element)));
      copy.querySelectorAll('.chart').forEach(figure => runSafely('chart', () => drawChart(figure)));
      slideComponents.prepareStill(copy, step);   // (videos still, break timers filled in, the state at click `step` — 0 before the first click, none: the end state)
      copy.inert = true;
      return copy;
    },
    /** A slide's number as when presenting: main slides 1, 2, 3 …, backup slides B1, B2 …; counted in the model. */
    numberTextOf(modelScene) {
      const backup = modelScene.hasAttribute('data-backup');
      const before = editor.modelScenes().slice(0, editor.modelScenes().indexOf(modelScene) + 1).filter(other => other.hasAttribute('data-backup') === backup).length;
      return backup ? ui('slides.backupNumber', { number: before }) : String(before);
    },
    /** The layer over the slide: the selection (8 resize handles, a turn handle, a move grip), the guides, a readout while dragging,
        the line where a dragged block will go in the layout, and the dashed box where it lands when it is pulled out (placed freely). */
    makeOverlay() {
      const overlay = document.createElement('div');
      overlay.className = 'editor-overlay';
      const handles = RESIZE_HANDLES.map(dir => '<span class="editor-handle' + (dir === 'e' ? ' editor-resize' : dir === 'se' ? ' editor-resize-corner' : '') + '" data-dir="' + dir + '" data-ui-title="' + (dir.length === 2 ? 'editor.dragToResizeCorner' : 'editor.dragToResize') + '"></span>').join('');
      overlay.innerHTML = '<div class="editor-selection" hidden><span class="editor-move" data-ui-title="editor.dragToMove"></span>' + handles + '<span class="editor-rotate" data-ui-title="editor.dragToRotate"></span></div>' +
        '<div class="editor-guide is-vertical" hidden></div><div class="editor-guide is-horizontal" hidden></div>' +
        '<div class="editor-readout" hidden></div><div class="editor-insert-line" hidden></div><div class="editor-drop-box" hidden></div>';
      applyInterfaceTexts(overlay);
      return overlay;
    },
    /** Draws `modelScene` on the canvas as an editable copy, keeping the selection and a Shift+click group when it is the same slide. */
    render(modelScene) {
      const stageElement = this.stageElement;
      if (this.numberEdit) this.numberEdit(false);   // (its blur would write the old canvas back over what is drawn now)
      // a Shift+click group survives a redraw of the same slide (e.g. after "Place freely"): kept by its paths
      const sameSlide = this.scene && modelScene && this.scene.getAttribute('data-name') === modelScene.getAttribute('data-name');
      const groupPaths = this.groupPathsToRestore || (sameSlide ? editorTools.group.filter(item => this.scene.contains(item)).map(item => this.pathOf(item)) : []);   // (Undo hands back its own)
      this.groupPathsToRestore = null;
      stageElement.innerHTML = '';
      stageElement.setAttribute('lang', editorLanguages.code() || editorLanguages.originalCode());   // (the slide in the deck's language, not the editor's English: hyphenation and spell check)
      this.scene = null;
      editorTools.leavePlaying();   // a redraw shows the still slide again
      editorTools.cancelCrop();   // (crop mode ends with the slide it was on)
      editorLayers.stopPreview();
      if (!modelScene) return;
      const assets = editor.modelAssets();
      const logo = editor.modelStage().querySelector(':scope > .logo');
      if (logo) { const logoCopy = document.importNode(logo, true); resolveAssets(logoCopy, assets); this.translateLogoHint(logoCopy); stageElement.appendChild(logoCopy); }
      stageElement.dataset.slide = modelScene.getAttribute('data-name');
      markHideLogo(stageElement, modelScene);
      const scene = this.scene = document.importNode(modelScene, true);
      scene.classList.add('is-active');
      runSafely('language', () => editorLanguages.showOnCanvas(scene));   // another language shown: its texts, each original kept until cleanCopy
      slideFooter.apply(scene, this.numberTextOf(modelScene), editor.model.getElementById('deck'));   // (canvas only: cleanCopy takes it away)
      resolveAssets(scene, assets);
      markFreeHolders(scene);   // (a file from before round 256: its column with a free part keeps its list by it; cleanCopy saves the class)
      scene.querySelectorAll('.qr-code').forEach(element => runSafely('QR code', () => drawQrCode(element)));
      this.syncDecimal();
      scene.querySelectorAll('.chart').forEach(figure => runSafely('chart', () => drawChart(figure)));
      scene.querySelectorAll('video').forEach(video => {   // the property only: the file keeps its attributes
        video.muted = true; video.pause();
        if (!video.hasAttribute('poster')) video.addEventListener('loadeddata', () => { video.currentTime = .1; }, { once: true });   // a poster: its first picture, not a black start
      });
      stageElement.appendChild(scene);
      fitHeroTitles(scene);   // (a cover title at the size it shows when presenting)
      this.makeTextsEditable(scene);
      runSafely('example text', () => this.markSampleTexts(scene));
      runSafely('effect drawings', () => editorFxDrawings.show(scene, modelScene, assets));   // (before the paths below are looked up: they count the drawings)
      runSafely('list columns', () => listColumns(scene));   // (a long list in columns, as when presenting)
      editorTools.group = groupPaths.map(path => this.elementAtPath(path)).filter(Boolean);
      if (editorTools.group.length < 2) editorTools.group = [];
      const overlay = this.makeOverlay();
      stageElement.appendChild(overlay);
      this.drawUserGuides(overlay);
      if (this.selectedPath) {
        this.selected = this.elementAtPath(this.selectedPath);
        if (this.selected) this.selected.classList.add('is-editor-selected');
      }
      // a new selection outside the group (a duplicate, a paste) ends it: Delete and the arrows then act on what you see selected
      if (editorTools.group.length && !editorTools.group.includes(this.selected)) editorTools.group = [];
      this.fit();
      this.drawSelection();
      if (this.zoom > 1 && this.selected) this.scrollToSelection();   // zoomed in: never out of sight
    },
