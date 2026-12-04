//@ Section 20c: COMMANDS table, COMMAND_WORDS, editorTour (guided tour), editorA11y.
//@ uses: editor, editorCommands, deck, root, editorLayers, clamp, agenda, editorBlocks, modalWindow (from 17-editor-core, 20c-commands-menus, 02-state, 20-editor-extras, 03-helpers, 07-components-media, 09-controls-input)
//@ where: editor-only
  /* ===========================================================================
     20c. EDITOR COMMANDS: find any action, the bar over the selection, number
          labels you drag, the hint on an empty slide (the object editorCommands)
     FIND AN ACTION   Ctrl+K (or / when you are not typing), or ⌕ in the top bar:
                      type a few letters of what you want ("ins sta" finds Insert
                      a star); ↑ ↓ choose, Enter does it, Esc closes. Each row shows
                      its key. Without a selection, actions for an element are
                      greyed (with the reason). The last ones you used come first.
                      "Go to" rows open a slide by its number or title.
                      It also finds every SETTING of the Element, Slide and
                      Presentation tabs, in everyday words too ("transparent" finds
                      Opacity, "confetti" Celebrate): a field opens its tab and
                      points at it; a choice in a list ("Look: Duotone, teal")
                      is applied at once (settingRows, read from the panels' own
                      HTML, so a new field is found without listing it here).
     TEXT BAR         above the words you select while typing on the slide: B (bold),
                      I (italic), S (struck through), A− / A+ (smaller, bigger), 🎨 (a colour of
                      the theme), Accent, Plain and 🔗 Link (type the address, Enter;
                      a slide of this file: #its-name). Ctrl+B / Ctrl+I do the same.
     SELECTION BAR    next to the selected element (above or below it, clear of its
                      handles and of other elements; else at the top of the canvas): the most used
                      controls: Bold / Accent / Plain and smaller / bigger for a
                      text, Replace for an image, Front / Back for a freely placed
                      one, Animate (the quick animations), Duplicate, Delete, and ⋯
                      (the full right-click menu). It fades as the pointer moves away
                      (as a desktop program's mini toolbar), so it never stays in the
                      way, and hides while you drag or the slide plays.
     NUMBER LABELS    drag the name of a number field (X, Y, Width, Rotation …)
                      left or right to change it (Shift: 10 times faster, Alt: 10
                      times finer); one undo step per drag.
     EMPTY SLIDE      a hint in the middle: double-click to add text, + Insert,
                      Ctrl+K.
     MENU BAR         File, Edit, Insert, Format, Slide, Animate, Arrange, View, Help: every
                      action with its key; ✓ for switches. A click opens a menu,
                      then the pointer moves between them; Alt (alone) or F10
                      puts the keyboard on it: ← → menus, ↓ opens, ↑ ↓ items,
                      Enter does it, Esc back.
     DOCKS            the slide list (left) and the panel (right) hide to a tab at
                      the edge; the pointer on the tab opens it (after 280 ms), it
                      closes again 500 ms after the pointer left (not while you
                      type in it); 📌 keeps it open (remembered in this browser,
                      for every presentation).
     STATUS BAR       saved or not, the file, slide n / m, the selection (its
                      place, size and angle), zoom, grid and snap.
     DESKTOP KEYS     F5 plays from here, Ctrl+M a new slide, Ctrl+Shift+D
                      duplicates the slide; the browser's own right-click menu
                      only in text fields.
     =========================================================================== */

  /** The actions to find: [id, interface text, key (shown), what it does, what it needs]. Needs: 'element' (a selection),
      'free' (a freely placed one), 'text', 'image'. What it does: { action } (a button's data-action), { menu } (the
      right-click menu), { insert } (a block), or a function. */
  const COMMANDS = [
    ['insert-textbox', 'cmd.insertTextbox', '', { insert: 'textbox' }], ['insert-label', 'cmd.insertLabel', '', { insert: 'label' }], ['insert-note', 'cmd.insertNote', '', { insert: 'note' }], ['insert-icon', 'cmd.insertIcon', '', { insert: 'icon' }], ['insert-heading', 'cmd.insertHeading', '', { insert: 'heading' }],
    ['insert-text', 'cmd.insertText', '', { insert: 'text' }], ['insert-list', 'cmd.insertList', '', { insert: 'list' }], ['insert-columns', 'cmd.insertColumns', '', { insert: 'columns' }],
    ['insert-image', 'cmd.insertImage', '', { insert: 'image' }], ['insert-video', 'cmd.insertVideo', '', { insert: 'video' }], ['insert-sound', 'cmd.insertSound', '', { insert: 'sound' }],
    ['insert-chart', 'cmd.insertChart', '', { insert: 'chart' }], ['insert-cards', 'cmd.insertCards', '', { insert: 'cards' }],
    ['insert-numbers', 'cmd.insertNumbers', '', { insert: 'numbers' }], ['insert-progress', 'cmd.insertProgress', '', { insert: 'progress' }], ['insert-ring', 'cmd.insertRing', '', { insert: 'ring' }], ['insert-steps', 'cmd.insertSteps', '', { insert: 'steps' }], ['insert-roadmap', 'cmd.insertRoadmap', '', { insert: 'roadmap' }], ['insert-table', 'cmd.insertTable', '', { insert: 'table' }], ['insert-quote', 'cmd.insertQuote', '', { insert: 'quote' }],
    ['insert-qr', 'cmd.insertQr', '', { insert: 'qr' }], ['insert-agenda', 'cmd.insertAgenda', '', { insert: 'agenda' }],
    ['insert-rect', 'cmd.insertRect', '', { insert: 'rect' }], ['insert-circle', 'cmd.insertCircle', '', { insert: 'circle' }], ['insert-triangle', 'cmd.insertTriangle', '', { insert: 'triangle' }],
    ['insert-arrow', 'cmd.insertArrow', '', { insert: 'arrow' }], ['insert-line', 'cmd.insertLine', '', { insert: 'line' }],
    ['insert-star', 'cmd.insertStar', '', { insert: 'star' }], ['insert-diamond', 'cmd.insertDiamond', '', { insert: 'diamond' }], ['insert-hexagon', 'cmd.insertHexagon', '', { insert: 'hexagon' }],
    ['insert-heart', 'cmd.insertHeart', '', { insert: 'heart' }], ['insert-chevron', 'cmd.insertChevron', '', { insert: 'chevron' }], ['insert-check', 'cmd.insertCheck', '', { insert: 'check' }], ['insert-cross', 'cmd.insertCross', '', { insert: 'cross' }], ['insert-plus', 'cmd.insertPlus', '', { insert: 'plus' }], ['insert-pentagon', 'cmd.insertPentagon', '', { insert: 'pentagon' }], ['insert-octagon', 'cmd.insertOctagon', '', { insert: 'octagon' }], ['insert-cloud', 'cmd.insertCloud', '', { insert: 'cloud' }], ['insert-curve', 'cmd.insertCurve', '', { insert: 'curve' }], ['insert-twoway', 'cmd.insertTwoway', '', { insert: 'twoway' }], ['insert-callout', 'cmd.insertCallout', '', { insert: 'callout' }],
    ['duplicate', 'cmd.duplicate', 'Ctrl+D', { action: 'duplicate' }, 'element'], ['delete', 'cmd.delete', 'Delete', { menu: 'delete' }, 'element'],
    ['copy', 'cmd.copy', 'Ctrl+C', { menu: 'copy' }, 'element'], ['cut', 'cmd.cut', 'Ctrl+X', { menu: 'cut' }, 'element'], ['paste', 'cmd.paste', 'Ctrl+V', { menu: 'paste' }, 'clipboard'],
    ['select-all', 'cmd.selectAll', 'Ctrl+A', { menu: 'select-all' }], ['select-like', 'cmd.selectLike', '', { menu: 'select-like' }, 'free'],
    ['parent', 'cmd.parent', 'Alt+↑', { action: 'parent' }, 'element'], ['free', 'cmd.free', '', { menu: 'free' }, 'element'],
    ['flip-x', 'cmd.flipX', '', { action: 'flip-x' }, 'element'], ['flip-y', 'cmd.flipY', '', { action: 'flip-y' }, 'element'],
    ['to-front', 'cmd.toFront', 'Ctrl+Shift+]', { action: 'to-front' }, 'free'], ['layer-forward', 'cmd.layerForward', 'Ctrl+]', { action: 'layer-forward' }, 'free'], ['layer-back', 'cmd.layerBack', 'Ctrl+[', { action: 'layer-back' }, 'free'], ['to-back', 'cmd.toBack', 'Ctrl+Shift+[', { action: 'to-back' }, 'free'],
    ['line-up-centre', 'cmd.lineUpCentre', '', { action: 'line-up-centre' }, 'free'], ['line-up-middle', 'cmd.lineUpMiddle', '', { action: 'line-up-middle' }, 'free'],
    ['copy-style', 'cmd.copyStyle', 'Ctrl+Alt+C', { action: 'copy-style' }, 'element'], ['paste-style', 'cmd.pasteStyle', 'Ctrl+Alt+V', { action: 'paste-style' }, 'element'],
    ['copy-appear', 'cmd.copyAppear', '', { action: 'copy-appear' }, 'element'], ['paste-appear', 'cmd.pasteAppear', '', { action: 'paste-appear' }, 'element'],
    ['spread-across', 'cmd.spreadAcross', '', { action: 'spread-across' }, 'several'], ['spread-down', 'cmd.spreadDown', '', { action: 'spread-down' }, 'several'],
    ['same-width', 'cmd.sameWidth', '', { action: 'same-width' }, 'several'], ['same-height', 'cmd.sameHeight', '', { action: 'same-height' }, 'several'], ['arrange-grid', 'cmd.arrangeGrid', '', { action: 'arrange-grid' }, 'several'],
    ['lock', 'cmd.lock', '', { menu: 'lock' }, 'element'], ['group', 'cmd.group', 'Ctrl+G', { action: 'group-make' }, 'several'], ['ungroup', 'cmd.ungroup', 'Ctrl+Shift+G', { action: 'group-break' }, 'element'],
    ['stagger', 'cmd.stagger', '', { action: 'stagger-forward' }], ['bold', 'cmd.bold', '', { action: 'bold' }, 'text'], ['accent', 'cmd.accent', '', { action: 'accent' }, 'text'],
    ['replace-image', 'cmd.replaceImage', '', { action: 'replace-image' }, 'image'],
    ['undo', 'cmd.undo', 'Ctrl+Z', { action: 'undo' }, 'undo'], ['redo', 'cmd.redo', 'Ctrl+Y', { action: 'redo' }, 'redo'], ['history', 'cmd.history', '', () => editorLayers.openHistory(editor.element.querySelector('[data-action="history"]'))],
    ['style-title', 'cmd.styleTitle', '', () => editorLayers.applyTextStyle('title'), 'text'], ['style-heading', 'cmd.styleHeading', '', () => editorLayers.applyTextStyle('heading'), 'text'],
    ['style-body', 'cmd.styleBody', '', () => editorLayers.applyTextStyle('body'), 'text'], ['style-caption', 'cmd.styleCaption', '', () => editorLayers.applyTextStyle('caption'), 'text'],
    ['style-label', 'cmd.styleLabel', '', () => editorLayers.applyTextStyle('label'), 'text'], ['style-quote', 'cmd.styleQuote', '', () => editorLayers.applyTextStyle('quote'), 'text'],
    ['style-plain', 'cmd.stylePlain', '', () => editorLayers.applyTextStyle('plain'), 'text'],
    ['animate-quick', 'cmd.animateQuick', '', () => editorCommands.runAction('bar-animate', editor.element.querySelector('.editor-quickbar:not([hidden]) [data-action="bar-animate"]') || editor.element.querySelector('.editor-menubar [data-menu-id="animate"]')), 'element'],
    ['draw-path', 'cmd.drawPath', '', () => editorMotion.toggleDrawing(), 'element'], ['morph-pair', 'cmd.morphPair', '', () => editorMotion.openMorphPicker(editor.element.querySelector('.editor-panel-body [data-action="morph-pair"]')), 'element'],
    ['play-slide', 'cmd.playSlide', '', { action: 'play-slide' }], ['record', 'cmd.record', '', () => { editor.panelTab = 'animations'; editor.renderPanel(); editorMotion.toggleRecording(); }],
    ['tab-animations', 'cmd.tabAnimations', '', () => { editor.panelTab = 'animations'; editor.renderPanel(); }], ['tab-layers', 'cmd.tabLayers', '', () => { editor.panelTab = 'layers'; editor.renderPanel(); }],
    ['tab-slide', 'cmd.tabSlide', '', () => { editor.panelTab = 'slide'; editor.renderPanel(); }], ['tab-code', 'cmd.tabCode', '', () => { editor.panelTab = 'code'; editor.renderPanel(); }], ['tab-deck', 'cmd.tabDeck', '', () => { editor.panelTab = 'deck'; editor.renderPanel(); }],
    ['add-slide', 'cmd.addSlide', '', { action: 'add-slide' }], ['duplicate-slide', 'cmd.duplicateSlide', '', { action: 'duplicate-slide' }], ['duplicate-glide', 'cmd.duplicateGlide', '', { action: 'duplicate-glide' }], ['delete-slide', 'cmd.deleteSlide', '', { action: 'delete-slide' }],
    ['outline-slides', 'cmd.outlineSlides', '', { action: 'outline-slides' }],
    ['overview', 'cmd.overview', 'O', { action: 'overview' }], ['grid', 'cmd.grid', 'G', { action: 'view-grid' }], ['snap', 'cmd.snap', '', { action: 'view-snap' }], ['tips', 'cmd.tips', '', { action: 'toggle-tips' }],
    ['zoom-in', 'cmd.zoomIn', 'Ctrl +', { action: 'zoom-in' }], ['zoom-out', 'cmd.zoomOut', 'Ctrl −', { action: 'zoom-out' }], ['zoom-selection', 'cmd.zoomSelection', 'Shift+2', { action: 'zoom-selection' }], ['zoom-fit', 'cmd.zoomFit', 'Ctrl+0', { action: 'zoom-fit' }],
    ['preview-transition', 'cmd.previewTransition', '', { action: 'preview-transition' }], ['replace-logo', 'cmd.replaceLogo', '', { action: 'replace-logo' }],
    ['save', 'cmd.save', 'Ctrl+S', { action: 'save' }], ['save-as', 'cmd.saveAs', 'Ctrl+Shift+S', { action: 'save-as' }], ['export-no-presenter', 'cmd.exportNoPresenter', '', { action: 'export-no-presenter' }], ['export-slides-only', 'cmd.exportSlidesOnly', '', { action: 'export-slides-only' }], ['export-clean', 'cmd.exportClean', '', { action: 'export-clean' }], ['new', 'cmd.new', '', { action: 'new' }], ['play', 'cmd.play', '', { action: 'play' }],
    ['slide-cues', 'cmd.slideCues', '', () => editorCommands.revealSetting('slide', { attribute: 'data-slide-field', value: 'cues', nth: 0 })],   // the slide's production cues (round 34B)
    ['operator-window', 'cmd.operatorWindow', '', () => openOperatorWindow()],   // File: the operator window for the production cues (round 34B)
    ['overlay-window', 'cmd.overlayWindow', '', () => openOverlayWindow()],   // File: the broadcast overlay (round 34B)
    ['share-export', 'cmd.shareExport', '', () => editorShare.open()],   // File › Share and export… (round 52A): one window of cards for the commands below
    ['show-pack', 'cmd.showPack', '', () => editorShowPack.open()],   // File › Save a show pack… (round 32B)
    ['slide-speaker', 'cmd.slideSpeaker', '', () => editorCommands.revealSetting('slide', { attribute: 'data-slide-field', value: 'speaker', nth: 0 })],   // the chapter's speaker (round 27B)
    ['tech-check', 'cmd.techCheck', '', () => openTechCheck()],   // Settings and File menu: the Tech check (round 27B)
    ['translations', 'cmd.translations', '', () => editorLanguages.openWindow()],   // All slides › Translations… (round 25A)
    ['language-add', 'cmd.languageAdd', '', () => editorLanguages.openWindow(true)],   // Add a language… (round 25A)
    ['language-next', 'cmd.languageNext', '', () => editorLanguages.next()],   // Show the next language (round 25A)
    ['save-one-language', 'cmd.saveOneLanguage', '', () => editorLanguages.openSaveOne()],   // File › Save one language… (round 25A)
    ['narration', 'cmd.narration', '', () => editorNarration.open()],   // Slide › Narration… (round 24B)
    ['play-narrated', 'cmd.playNarrated', '', () => editorNarration.playInTab()],   // File › Play narrated (round 24B)
    ['narrated-copy', 'cmd.narratedCopy', '', () => editorNarration.exportCopy()],   // File › Save a narrated copy… (round 24B)
    ['captions-edit', 'cmd.captionsEdit', '', () => captionEditor.open(editorCaptions.mediaOf(editorCanvas.selected)), 'captioned'],   // Element tab › Edit captions… (round 23A)
    ['review-copy', 'cmd.reviewCopy', '', () => editorReview.exportCopy()],   // File › Save a copy for review… (round 23B)
    ['review-import', 'cmd.reviewImport', '', () => editorReview.importFile()],   // File › Import review comments… (round 23B)
    ['versions', 'cmd.versions', '', () => editorVersions.open()],
    ['rehearsals', 'cmd.rehearsals', '', () => openRehearsalsInEditor()],
    ['welcome', 'cmd.welcome', '', () => editorWelcome.open()],
    ['whats-new', 'cmd.whatsNew', '', () => editorHelp.whatsNew(true)],   // Help › What's new (section 20e)
    ['tips-again', 'cmd.tipsAgain', '', () => editorCommands.resetTips()],
    ['insert-date', 'cmd.insertDate', '', { action: 'insert-date' }],
    ['change-layout', 'cmd.changeLayout', '', { action: 'change-layout' }],
    ['transition-all', 'cmd.transitionAll', '', { action: 'transition-all' }],
    // (found missing in a findability test: a break timer, guides and the check had no command of their own)
    ['insert-break', 'cmd.insertBreak', '', { insert: 'break' }],
    ['insert-icon-library', 'cmd.insertIconLibrary', '', { insert: 'icon-art' }],
    ['guide-x', 'cmd.guideX', '', { action: 'guide-add-x' }], ['guide-y', 'cmd.guideY', '', { action: 'guide-add-y' }],
    ['check-deck', 'cmd.checkDeck', '', () => editorCommands.revealSetting('deck', { attribute: 'data-action', value: 'check-deck', nth: 0, press: true })],
    // the slide's own settings, straight from the Slide menu and Ctrl+K (the Slide tab opens at that field)
    ['slide-notes', 'cmd.slideNotes', '', () => editorCommands.revealSetting('slide', { attribute: 'data-slide-field', value: 'notes', nth: 0 })],
    ['slide-time', 'cmd.slideTime', '', () => editorCommands.revealSetting('slide', { attribute: 'data-slide-field', value: 'estimate', nth: 0 })],
    ['slide-advance', 'cmd.slideAdvance', '', () => editorCommands.revealSetting('slide', { attribute: 'data-slide-field', value: 'advance', nth: 0 })],
    ['slide-skip', 'cmd.slideSkip', '', () => { editorCommands.revealSetting('slide', { attribute: 'data-slide-field', value: 'skip', nth: 0, press: true }); requestAnimationFrame(() => { if (editor.selected) showToast(ui(editor.selected.hasAttribute('data-skip') ? 'editor.skipOn' : 'editor.skipOff')); }); }],
    ['slide-backup', 'cmd.slideBackup', '', () => editorCommands.revealSetting('slide', { attribute: 'data-slide-field', value: 'backup', nth: 0, press: true })],   // (ticks it, or unticks: its message says which)
    ['slide-background', 'cmd.slideBackground', '', () => editorCommands.revealSetting('slide', { attribute: 'data-action', value: 'background-image', nth: 0 })],
    ['slide-transition', 'cmd.slideTransition', '', () => editorCommands.revealSetting('slide', { attribute: 'data-action', value: 'bar-transition', nth: 0, press: true })],
    ['talk-versions', 'cmd.talkVersions', '', () => editorRoutes.open()],   // All slides › Talk versions… (section 17 editorRoutes)
    ['slide-in-versions', 'cmd.slideInVersions', '', () => editorCommands.revealSetting('slide', { attribute: 'data-action', value: 'talk-versions', nth: 0 })],
    ['data-tables', 'cmd.dataTables', '', () => editorTables.open()],   // All slides › Data tables… (js 19c, round 19B)
    ['make-reusable', 'cmd.makeReusable', '', () => editorBlocks.make(), 'element'],   // Arrange › Make reusable
    ['insert-reusable', 'cmd.insertReusable', '', () => editorBlocks.open()],   // Insert › Reusable block…
    ['reusable-blocks', 'cmd.reusableBlocks', '', () => editorBlocks.open()],   // All slides › Reusable blocks…
    ['update-reusable', 'cmd.updateReusable', '', () => editorBlocks.updateAll(), 'element'],   // Arrange › Update all uses of this block
    ['detach-reusable', 'cmd.detachReusable', '', () => editorBlocks.detach(), 'element'],   // Arrange › Detach from reusable block
    ['view-form', 'cmd.viewForm', '', () => editorForm.toggle()],   // the form view (section 20g)
    ['slide-move-to', 'cmd.slideMoveTo', '', { action: 'touch-move-to' }],
    ['comment', 'cmd.comment', '', () => editorTools.openComment(editorCanvas.selected), 'element'],
    ['crop-image', 'cmd.crop', '', { action: 'crop-image' }, 'image'],
    ['find-replace', 'cmd.findReplace', 'Ctrl+H', () => editorFind.open()], ['export-pdf', 'cmd.exportPdf', 'Ctrl+P', { action: 'export-pdf' }],
    ['settings', 'cmd.settings', '', { action: 'settings' }], ['shortcuts', 'cmd.shortcuts', '?', { action: 'shortcuts' }], ['close', 'cmd.close', 'Esc', { action: 'close' }],
    // (v190, from a check against PowerPoint and Google Slides: where a basic user looks for these there)
    ['align-left', 'cmd.alignLeft', 'Ctrl+Shift+L', () => editorCommands.applySetting('element', 'data-tool-field', 'textAlign', 'left'), 'text'],
    ['align-centre', 'cmd.alignCentre', 'Ctrl+Shift+E', () => editorCommands.applySetting('element', 'data-tool-field', 'textAlign', 'center'), 'text'],
    ['align-right', 'cmd.alignRight', 'Ctrl+Shift+R', () => editorCommands.applySetting('element', 'data-tool-field', 'textAlign', 'right'), 'text'],
    ['list-bullets', 'cmd.listBullets', '', () => editorCommands.applySetting('element', 'data-element-field', 'bullets', ''), 'list'],
    ['list-numbers', 'cmd.listNumbers', '', () => editorCommands.applySetting('element', 'data-element-field', 'bullets', 'number'), 'list'],
    ['insert-slide-number', 'cmd.insertSlideNumber', '', () => editorCommands.showFooter('number')],
    ['insert-footer', 'cmd.insertFooter', '', () => editorCommands.showFooter('text')],
    ['print-handout', 'cmd.printHandout', '', { action: 'print-handout' }],
    ['import-slides', 'cmd.importSlides', '', () => editor.importSlides()],
    ['open-shared-copy', 'cmd.openSharedCopy', '', () => editor.openSharedCopy()],
    ['captions', 'cmd.captions', '', () => editorCaptions.choose(editorCaptions.mediaOf(editorCanvas.selected)), 'media'],   // Element tab › Captions… (round 19A)
    ['link-map', 'cmd.linkMap', '', () => linkMap.open()],   // Slide › Links between slides… (round 19A)
    ['print-cues', 'cmd.printCues', '', () => editor.printCueSheet()],
    ['save-pictures', 'cmd.savePictures', '', () => slidePictures.open()],   // File › Save slides as pictures… (round 17B)   // File › Print a cue sheet… (round 17B)
    ['reading-version', 'cmd.readingVersion', '', () => readingVersion.open()],   // File › Save a reading version… (round 12A)
    ['media-inventory', 'cmd.mediaInventory', '', () => mediaInventory.open()],   // File › Pictures and media… (round 12A)
    ['reset-layout', 'cmd.resetLayout', '', () => editorCanvas.resetLayout()],
    ['pen-help', 'cmd.penHelp', '', () => showToast(ui('editor.penHelp'))],
    ['check-spelling', 'cmd.checkSpelling', 'F7', () => editorCommands.startSpelling()],
    ['shrink-to-fit', 'cmd.shrinkToFit', '', () => editorTools.shrinkToFit(), 'text'],
    ['split-slide', 'cmd.splitSlide', '', () => editorTools.splitSlide(), 'element'],
    ['insert-link', 'cmd.insertLink', '', () => editorCommands.insertLink()],
    ['box-border', 'cmd.boxBorder', '', () => editorCommands.revealSetting('element', { attribute: 'data-tool-field', value: 'border', nth: 0 }), 'element'],   // (low in the Element tab: the Format menu goes there)
  ];

  /** The words on a slide (not its speaker notes): shown in the status bar, as Word and PowerPoint do. Text node by
      text node (no copy of the slide: this runs while you type and drag), so two blocks never run together into one word. */
  function wordCount(scene) {
    if (!scene) return 0;
    const skip = '.speaker-notes, style, script, template, svg';
    const walker = document.createTreeWalker(scene, NodeFilter.SHOW_TEXT, { acceptNode: node => node.parentElement && node.parentElement.closest(skip) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    let count = 0;
    for (let node = walker.nextNode(); node; node = walker.nextNode()) count += (node.data.match(/[\p{L}\p{N}][\p{L}\p{N}'’.-]*/gu) || []).length;
    return count;
  }

  /** The menus of the menu bar: [id, interface text, command ids] ('-' a line). The commands: COMMANDS (and MENU_ONLY). */
  const MENUS = [
    ['file', 'menu.file', ['share-export', '-', 'save', 'save-as', 'new', 'versions', '-',
      ['menu.subCopy', ['review-copy', 'export-clean', 'export-no-presenter', 'export-slides-only', 'show-pack', 'narrated-copy', 'save-one-language']],
      ['menu.subPrint', ['export-pdf', 'print-handout', 'print-cues', 'reading-version', 'save-pictures']],
      ['menu.subImport', ['review-import', 'import-slides', 'open-shared-copy']], 'media-inventory', '-',
      'play', 'play-narrated', '-', 'settings', ['menu.subWindows', ['tech-check', 'operator-window', 'overlay-window']], '-', 'close']],
    ['edit', 'menu.edit', ['undo', 'redo', 'history', { heading: 'menu.secClipboard' }, 'cut', 'copy', 'paste', 'duplicate', 'delete', { heading: 'menu.secSelect' }, 'select-all', 'select-like', 'parent',
      { heading: 'menu.secFind' }, 'find', 'find-replace', 'check-spelling', 'check-deck', 'comment', ['menu.subFit', ['shrink-to-fit', 'split-slide']]]],
    ['insert', 'menu.insert', [{ heading: 'menu.secText' }, 'insert-heading', 'insert-text', 'insert-list', 'insert-columns', 'insert-quote', 'insert-textbox',
      ['menu.subMoreText', ['insert-label', 'insert-note', 'insert-date', 'insert-slide-number', 'insert-footer', 'insert-link']],
      { heading: 'menu.secMedia' }, 'insert-image', 'insert-video', 'insert-sound', 'insert-icon', ['menu.subMoreMedia', ['captions', 'captions-edit', 'insert-icon-library', 'insert-qr']], '-',
      ['menu.subBlocks', ['insert-chart', 'insert-cards', 'insert-numbers', 'insert-progress', 'insert-ring', 'insert-table', 'insert-steps', 'insert-roadmap', 'insert-agenda', 'insert-reusable', 'insert-break']],
      ['menu.subShapes', ['insert-rect', 'insert-circle', 'insert-triangle', 'insert-arrow', 'insert-line', 'insert-star', 'insert-callout', 'insert-diamond', 'insert-hexagon', 'insert-heart', 'insert-chevron', 'insert-check', 'insert-cross', 'insert-plus', 'insert-pentagon', 'insert-octagon', 'insert-cloud', 'insert-curve', 'insert-twoway']]]],
    ['format', 'menu.format', [{ heading: 'menu.secStyles' }, 'style-title', 'style-heading', 'style-body', ['menu.subMoreStyles', ['style-caption', 'style-label', 'style-quote', 'style-plain']],
      { heading: 'menu.secText' }, 'bold', 'accent', ['menu.subAlignText', ['align-left', 'align-centre', 'align-right']], ['menu.subLists', ['list-bullets', 'list-numbers']], 'insert-link',
      { heading: 'menu.secLook' }, 'theme-colours', 'box-border', 'copy-style', 'paste-style']],
    ['slide', 'menu.slide', ['add-slide', 'duplicate-slide', 'delete-slide', ['menu.subAddMore', ['duplicate-glide', 'import-slides', 'outline-slides']], '-',
      'change-layout', 'reset-layout', 'slide-background', 'slide-notes', 'slide-transition', 'preview-transition', '-',
      ['menu.subOrder', ['slide-up', 'slide-down', 'slide-move-to', 'overview']],
      ['menu.subTalk', ['slide-time', 'narration', 'rehearsals', 'slide-advance', 'slide-skip', 'slide-backup', 'slide-speaker', 'slide-cues', 'talk-versions']],
      ['menu.subLanguages', ['translations', 'language-add', 'link-map', 'data-tables', 'reusable-blocks']], '-', 'tab-slide']],
    ['animate', 'menu.animate', ['animate-quick', 'draw-path', 'morph-pair', '-', 'copy-appear', 'paste-appear', '-', 'play-slide', 'record', '-', 'tab-animations']],
    ['arrange', 'menu.arrange', ['group', 'ungroup', ['menu.subReusable', ['make-reusable', 'update-reusable', 'detach-reusable']], '-',
      ['menu.subLayer', ['to-front', 'layer-forward', 'layer-back', 'to-back']],
      ['menu.subAlign', ['line-up-left', 'line-up-centre', 'line-up-right', 'line-up-top', 'line-up-middle', 'line-up-bottom']],
      ['menu.subSpread', ['spread-across', 'spread-down', 'same-width', 'same-height', 'arrange-grid']], 'flip-x', 'flip-y', '-', 'free', 'lock']],
    ['view', 'menu.view', [{ heading: 'menu.secZoom' }, 'zoom-in', 'zoom-out', 'zoom-fit', ['menu.subMoreView', ['zoom-selection', 'view-form', 'language-next']],
      { heading: 'menu.secCanvas' }, 'grid', 'snap', ['menu.subGuides', ['guide-x', 'guide-y']],
      { heading: 'menu.secPanels' }, 'timeline', 'pin-left', 'pin-right', 'tips', ['menu.subTabs', ['tab-layers', 'tab-deck', 'tab-code']], '-', 'fullscreen']],
    ['help', 'menu.help', ['shortcuts', 'find', 'pen-help', '-', 'welcome', 'whats-new', 'tips-again']],
  ];
  /** Commands only in the menus (not in "find an action" twice). */
  const MENU_ONLY = [
    ['theme-colours', 'cmd.themeColours', '', { action: 'settings' }],   // Format > Look: the theme designer, as the All slides tab's button (not twice in Find an action)
    ['slide-up', 'cmd.slideUp', '', { action: 'slide-up' }], ['slide-down', 'cmd.slideDown', '', { action: 'slide-down' }],
    ['line-up-left', 'cmd.lineUpLeft', '', { action: 'line-up-left' }, 'free'], ['line-up-right', 'cmd.lineUpRight', '', { action: 'line-up-right' }, 'free'],
    ['line-up-top', 'cmd.lineUpTop', '', { action: 'line-up-top' }, 'free'], ['line-up-bottom', 'cmd.lineUpBottom', '', { action: 'line-up-bottom' }, 'free'],
  ];
  /** Everyday words for settings: a setting whose name or place has the key also answers to these words in "find an
      action" (a basic user types "transparent", not "Opacity"). English only, like the search itself. */
  const SEARCH_WORDS = {
    opacity: 'transparent transparency see through faded', look: 'filter photo effect black white grey gray colour color',
    celebrate: 'confetti party fireworks stars hearts emoji', 'stand out': 'highlight emphasise emphasize important attention pop accent', 'zoom in on it': 'close up magnify enlarge closer camera', 'dim the rest': 'dim darken highlight spotlight focus attention', template: 'layout reuse design master own layout', split: 'typewriter typing word by word letter by letter', confetti: 'celebrate party fireworks stars hearts emoji', shadow: 'drop shadow depth glow', edge: 'border outline stroke line',
    corners: 'rounded radius round', box: 'background fill card highlight', 'text fill': 'gradient colour color letters outline',
    repeat: 'loop forever endless keep going again infinite', 'speed curve': 'easing ease in out accelerate slow down',
    transition: 'between slides change effect', appear: 'animation entrance build fly in fade in show reveal on click one at a time', speed: 'duration time fast slow',
    easing: 'ease bounce spring smooth', font: 'typeface type letters', rotation: 'rotate turn tilt angle', frame: 'phone browser polaroid device mockup',
    caption: 'subtitle label under', zoom: 'crop enlarge magnify', focus: 'crop position part', 'slow zoom': 'ken burns pan move ken burns pan photo picture slow movement',
    order: 'sequence first later', background: 'wallpaper backdrop colour color image picture', notes: 'speaker notes', comment: 'note remark review feedback question todo', time: 'duration minutes seconds estimate',
    advance: 'auto play automatic self running timer kiosk loop', skip: 'hide hidden', count: 'number counter odometer roll', link: 'url hyperlink web address',
  };
  /** Everyday words for actions (as SEARCH_WORDS for settings): "new slide" finds Add a slide, "picture" Insert an image. */
  const COMMAND_WORDS = {
    'share-export': 'share export send copy save print pdf email review feedback images audience colleague present elsewhere',
    // (from a findability test of 25 features: the words a beginner tried that found nothing)
    'insert-break': 'break pause coffee countdown timer clock', 'guide-x': 'guide ruler line alignment helper vertical', 'guide-y': 'guide ruler line alignment helper horizontal',
    tips: 'help hints explanations explain text hide show', 'check-deck': 'check errors problems proofread review before presenting mistakes', 'tab-code': 'css javascript js script code html custom developer',
    'export-clean': 'share send email give copy publish read only final', narration: 'voice voiceover record microphone speak audio talk narrate', 'play-narrated': 'narration voiceover video self running auto play', 'narrated-copy': 'narration voiceover video self running auto share send',  'insert-qr': 'barcode scan phone link', 'insert-agenda': 'contents toc chapters menu navigation',
    'morph-pair': 'morph glide smooth move between slides magic move', 'duplicate-glide': 'glide smooth move between slides magic move',
    'draw-path': 'move along line curve route travel fly path',
    'add-slide': 'new slide page', 'outline-slides': 'outline markdown paste text bullets import many slides', 'duplicate-slide': 'copy slide', 'delete-slide': 'remove slide', 'slide-up': 'move slide earlier reorder', 'slide-down': 'move slide later reorder',
    'insert-image': 'picture photo logo screenshot', 'insert-video': 'movie film clip', 'insert-sound': 'audio music sound mp3 voice voiceover background music song', 'insert-list': 'bullet points bullets', 'insert-textbox': 'text box write type',
    'insert-chart': 'graph diagram bars', 'insert-table': 'rows columns cells', 'play': 'present presentation slideshow start show run',
    'free': 'resize smaller bigger size width height move anywhere', 'slide-transition': 'transition between slides effect', 'change-layout': 'layout design template arrange slide', 'slide-notes': 'speaker notes what to say script talk cue cards presenter', 'slide-time': 'planned time duration minutes seconds',
    'slide-advance': 'auto advance automatic next by itself timer seconds kiosk autoplay auto play loop repeat forever slideshow unattended', 'slide-skip': 'hide hidden skip slide', 'slide-background': 'background picture image wallpaper photo',
    'line-up-top': 'align top side by side', 'line-up-centre': 'center centre horizontally middle of the slide', 'line-up-middle': 'center centre vertically middle of the slide',
    'copy-style': 'format painter copy format formatting look', 'paste-style': 'format painter paste format formatting look', 'lock': 'lock freeze fix in place pin',
    'transition-all': 'same transition every slide all slides', 'animate-quick': 'animation effect spin loader loop forever fly in fly-in on a click appear on click reveal fly in slide in fade in zoom in', 'line-up-left': 'align left side by side', 'group': 'together combine join', 'insert-numbers': 'counter count up number',
     'undo': 'back mistake', 'save': 'store keep', 'export-pdf': 'print pdf handout paper save as pdf',
    'comment': 'note remark review feedback', 'insert-date': 'date today day', 'tips-again': 'tips hints help again', 'whats-new': 'new news changes updates latest release changelog', 'crop-image': 'cut trim picture', 'delete': 'remove erase', 'find-replace': 'search find text change word everywhere all slides rename swap',
    'overview': 'slide sorter sorter grid all slides thumbnails reorder', 'paste': 'paste plain text without formatting unformatted',
    'align-left': 'align left text alignment', 'align-centre': 'align center centre text alignment middle', 'align-right': 'align right text alignment',
    'list-bullets': 'bullets bulleted list points dots', 'list-numbers': 'numbered list numbering 1 2 3 ordered',
    'insert-slide-number': 'page number slide number numbering footer', 'insert-footer': 'footer bottom text every slide name date',
    'print-handout': 'print handout notes paper speaker notes',
    'shortcuts': 'keyboard shortcuts keys hotkeys key list', 'accent': 'accent highlight colour color amber stand out', 'bold': 'bold strong heavy thick fat', 'pen-help': 'pen draw drawing highlighter annotate mark ink write on slide presenting',
    'data-tables': 'data table tables numbers spreadsheet excel csv paste shared chart values linked update all slides', 'make-reusable': 'reusable block component symbol master instance keep reuse same everywhere', 'insert-reusable': 'reusable block component instance insert master reuse', 'reusable-blocks': 'reusable blocks components masters instances manage edit master', 'update-reusable': 'update all reusable block instances share changes master', 'detach-reusable': 'detach reusable block instance independent unlink',
    'slide-backup': 'backup extra spare slide hidden appendix only when asked questions',
    'insert-link': 'link hyperlink url website web address internet page button go to slide',
    'check-spelling': 'spelling spell check typos mistakes proofread words dictionary',
    'tab-deck': 'theme colours colors all slides text size bigger larger classroom fonts', 'box-border': 'border edge outline frame line around padding space inside room box',
    'reset-layout': 'reset layout put back original positions undo moves restore tidy',
    'open-shared-copy': 'open shared copy exported edit again fonts icons full editor restore reimport',
    'import-slides': 'import insert slides from another file presentation reuse old deck copy slides merge combine',
    captions: 'subtitles closed captions cc transcript vtt srt accessibility deaf hearing video sound audio words',
    'link-map': 'links broken dead goto jump agenda target missing fix slide buttons chapters version leave',
    'reading-version': 'accessible accessibility screen reader text only plain html read handout transcript outline export',
    'to-front': 'bring to front on top above', 'to-back': 'send to back below behind', 'layer-forward': 'bring forward up', 'layer-back': 'send backward down',
    'media-inventory': 'images pictures photos videos sounds media assets files size big heavy smaller duplicates unused replace',
  };
  /** The group of each command in "find an action" (the first menu that has it; a command in no menu counts as Edit). */
  const MENU_OF = {};
  MENUS.forEach(([menuId, , rows]) => {
    const walk = items => items.forEach(row => { if (Array.isArray(row)) walk(row[1]); else if (typeof row === 'string' && row !== '-' && !MENU_OF[row]) MENU_OF[row] = menuId; });
    walk(rows);
  });
  /** One icon per command (UI_ICONS name) for the menus and "find an action"; a command without one gets the icon of its group. */
  const COMMAND_ICONS = {
    'share-export': 'send', save: 'save', 'save-as': 'download', new: 'plus', versions: 'history', 'review-copy': 'users', 'export-clean': 'send', 'export-no-presenter': 'package', 'export-slides-only': 'slide', 'show-pack': 'package', 'narrated-copy': 'mic', 'save-one-language': 'globe',
    'export-pdf': 'printer', 'print-handout': 'printer', 'print-cues': 'printer', 'reading-version': 'book', 'save-pictures': 'image', 'review-import': 'upload', 'import-slides': 'upload', 'open-shared-copy': 'file', 'media-inventory': 'image', play: 'present', 'play-narrated': 'mic',
    settings: 'settings', 'tech-check': 'check', 'operator-window': 'panel', 'overlay-window': 'panel', close: 'close',
    undo: 'undo', redo: 'redo', history: 'history', cut: 'cut', copy: 'copy', paste: 'clipboard', duplicate: 'copy', delete: 'trash', 'select-all': 'square', 'select-like': 'pointer', parent: 'parent',
    find: 'search', 'find-replace': 'search', 'check-spelling': 'type', 'check-deck': 'check', comment: 'comment', 'shrink-to-fit': 'fullscreen', 'split-slide': 'layoutTemplate',
    'insert-heading': 'heading', 'insert-text': 'text', 'insert-list': 'list', 'insert-columns': 'panel', 'insert-quote': 'text', 'insert-textbox': 'type', 'insert-link': 'link', 'insert-image': 'image', 'insert-video': 'video', 'insert-sound': 'music', 'insert-icon': 'diamond', 'insert-icon-library': 'diamond',
    'insert-chart': 'chart', 'insert-table': 'table', 'insert-cards': 'deck', 'insert-numbers': 'lineChart', 'insert-steps': 'list', 'insert-roadmap': 'timeline', 'insert-agenda': 'list', 'insert-break': 'timer', 'insert-progress': 'sliders', 'insert-footer': 'footer',
    'style-title': 'heading', 'style-heading': 'heading', 'style-body': 'text', bold: 'bold', accent: 'highlighter', 'align-left': 'alignLeft', 'align-centre': 'alignCenter', 'align-right': 'alignRight', 'list-bullets': 'list', 'list-numbers': 'list',
    'theme-colours': 'palette', 'box-border': 'square', 'copy-style': 'palette', 'paste-style': 'clipboard',
    'add-slide': 'plus', 'skip-slide': 'eyeOff', 'duplicate-slide': 'copy', 'delete-slide': 'trash', 'change-layout': 'layoutTemplate', 'reset-layout': 'rotateCcw', 'slide-background': 'image', 'slide-notes': 'pen', 'slide-transition': 'next', 'preview-transition': 'play',
    'slide-up': 'arrowUp', 'slide-down': 'arrowDown', 'slide-move-to': 'move', overview: 'deck', 'slide-time': 'clock', narration: 'mic', rehearsals: 'timer', 'slide-skip': 'eyeOff', translations: 'globe', 'language-add': 'globe', 'tab-slide': 'slide',
    'animate-quick': 'animations', 'draw-path': 'spline', 'morph-pair': 'repeat', 'copy-appear': 'copy', 'paste-appear': 'clipboard', 'play-slide': 'play', record: 'mic', 'tab-animations': 'animations',
    group: 'layers', ungroup: 'layers', 'to-front': 'toFront', 'layer-forward': 'forward', 'layer-back': 'backward', 'to-back': 'toBack', 'flip-x': 'flipX', 'flip-y': 'flipY', free: 'move', lock: 'lock',
    'zoom-in': 'plus', 'zoom-out': 'minus', 'zoom-fit': 'fullscreen', 'view-form': 'text', grid: 'grid', snap: 'snap', 'guide-x': 'guideV', 'guide-y': 'guideH', timeline: 'timeline', 'pin-left': 'panel', 'pin-right': 'panel', tips: 'info', 'tab-layers': 'layers', 'tab-deck': 'deck', 'tab-code': 'code', fullscreen: 'fullscreen',
    shortcuts: 'keyboard', 'pen-help': 'pen', welcome: 'info', 'whats-new': 'star', 'tips-again': 'info',
  };
  /** One icon per submenu row of the menus (key of its heading → UI_ICONS name). */
  const SUBMENU_ICONS = {
    'menu.subCopy': 'copy', 'menu.subPrint': 'printer', 'menu.subImport': 'upload', 'menu.subWindows': 'panel', 'menu.subFit': 'fullscreen', 'menu.subMoreText': 'text', 'menu.subMoreMedia': 'image', 'menu.subBlocks': 'deck', 'menu.subShapes': 'shapes',
    'menu.subMoreStyles': 'heading', 'menu.subAlignText': 'alignLeft', 'menu.subLists': 'list', 'menu.subAddMore': 'plus', 'menu.subOrder': 'arrowUp', 'menu.subTalk': 'mic', 'menu.subLanguages': 'globe', 'menu.subReusable': 'package',
    'menu.subLayer': 'layers', 'menu.subAlign': 'alignCenter', 'menu.subSpread': 'move', 'menu.subMoreView': 'eye', 'menu.subGuides': 'guideV', 'menu.subTabs': 'layers',
  };
  /** The groups of "find an action" in the order of the empty box: [icon of UI_ICONS, interface text of the heading]. */
  const PALETTE_GROUPS = {
    recent: ['clock', 'cmd.groupRecent'], file: ['file', 'menu.file'], edit: ['edit', 'menu.edit'], insert: ['plus', 'menu.insert'], format: ['palette', 'menu.format'],
    slide: ['slide', 'menu.slide'], animate: ['animations', 'menu.animate'], arrange: ['layers', 'menu.arrange'], view: ['eye', 'menu.view'], help: ['info', 'menu.help'],
    go: ['chevron', 'cmd.groupGo'], find: ['search', 'editor.find'], settings: ['settings', 'cmd.groupSettings'],
  };
  /** How well `query` fits a command (0: not at all). `name` counts most, `extra` (everyday words, a setting's place) less. The tiers, best first:
      the whole name, the start of the name, every typed word starts a word of the name, every word is in the name, every word is in the name or
      the extra words, the letters in order. A shorter name wins within a tier. */
  function commandScore(name, extra, query) {
    const text = name.toLowerCase().replace(/…$/, ''), words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return 0;
    const phrase = words.join(' '), spaced = ' ' + text.replace(/[(:·./,-]/g, ' '), around = text + ' ' + String(extra || '').toLowerCase();
    const inOrder = word => { const start = text.indexOf(word[0]); let at = start; return start >= 0 && [...word].slice(1).every(letter => (at = text.indexOf(letter, at + 1)) >= 0) && at - start < word.length * 2; };   // (close together: a typo, not letters spread over a long name)
    const tier = text === phrase ? 6 : text.startsWith(phrase) ? 5 : words.every(word => spaced.includes(' ' + word)) ? 4 : words.every(word => text.includes(word)) ? 3
      : words.every(word => around.includes(word)) ? 2 : words.every(inOrder) ? 1 : 0;
    const first = (spaced.match(/ (\d+) /) || [])[1], number = first && words.includes(first) ? 40 : 0;   // ("go to 3": slide 3 before slide 32; the first number is the slide's)
    return tier ? tier * 100 + Math.max(0, 60 - text.length) + number : 0;
  }
  /** Settings of other kinds of element, so "find an action" finds them when such an element is not selected: [the kind
      (interface text), where it is on the slide (selector), its settings: [label, attribute, value, press (a button)]].
      Chosen: the first such element on the slide is selected and the setting opens; none on the slide: it says to insert one. */
  const OTHER_KIND_SETTINGS = [
    ['cmd.kindPicture', 'img', [['editor.imageLook', 'data-tool-field', 'imageLook'], ['editor.imageFrame', 'data-tool-field', 'imageFrame'], ['editor.adjustBrightness', 'data-tool-field', 'adjust-brightness'],
      ['editor.kenBurns', 'data-tool-field', 'kenBurns'], ['editor.cropButton', 'data-action', 'crop-image', true]]],
    ['cmd.kindChart', '.chart', [['editor.chartRows', 'data-element-field', 'chartRows'], ['editor.chartType', 'data-element-field', 'chartType'], ['editor.chartUnit', 'data-element-field', 'chartUnit']]],
    ['cmd.kindNumber', '.count-up', [['editor.numberValue', 'data-element-field', 'countUp'], ['editor.countStyle', 'data-element-field', 'countStyle']]],
    ['cmd.kindShape', '.shape', [['editor.shapeFill', 'data-tool-field', 'shapeFill'], ['editor.shapeStroke', 'data-tool-field', 'shapeStroke']]],
    ['cmd.kindText', '.content h1, .content h2, .content p', [['editor.textSize', 'data-tool-field', 'fontSize'], ['editor.colour', 'data-tool-field', 'color'], ['editor.shadow', 'data-tool-field', 'shadow'],
      ['editor.edge', 'data-tool-field', 'border'], ['editor.padding', 'data-tool-field', 'padding'], ['editor.align', 'data-tool-field', 'textAlign']]],
  ];
  /** Tips at the moment of use: the first time an element of a kind is selected (in this browser), one line names the
      most useful thing to do with it; each tip once (Help › Show the tips again). [selector, interface text]. */
  const TIPS = [['img, .image-frame', 'cmd.tipPicture'], ['.chart', 'cmd.tipChart'], ['.count-up, .stat', 'cmd.tipNumber'], ['.shape', 'cmd.tipShape'],
    ['.video-frame:has(> video[data-asset=""]), video[data-asset=""], .image-placeholder', 'cmd.tipEmptyMedia'], ['.big-list, .big-list li', 'cmd.tipList'], ['h1, h2, h3, p, .text-box', 'cmd.tipText']];
  const TIPS_KEY = 'presentation-editor.tips-seen';   // (not the Tips switch's own key)
  /** Layout of the editor (docks pinned or not): one choice for every presentation in this browser. */
  const LAYOUT_KEY = 'presentation-editor.layout';

  /** 🎨 in the text bar: the theme's colours as variables (a new theme recolours the words too); '' is the text's own colour. */
  const TEXT_COLOURS = [['', 'cmd.colourOwn'], ['var(--color-accent)', 'cmd.colourAccent'], ['var(--color-teal)', 'cmd.colourTeal'], ['var(--color-rose)', 'cmd.colourRose'],
    ['var(--color-violet)', 'cmd.colourViolet'], ['var(--color-text-muted)', 'cmd.colourMuted']];

  /* ---- The guided tour (Help › Take the tour): one part of the editor at a time, lit, with a short text ----
     It starts by itself the first time the editor opens in this browser. Next, Back and Skip; the arrow keys and Esc
     work too. Each step: [what to light (CSS selectors, the first one that is visible), its title, its text]. */
  const TOUR_STEPS = [
    [null, 'cmd.tourWelcomeTitle', 'cmd.tourWelcome'],
    ['.editor-slides, .editor-edge-tab.is-left, .editor-compact-slides', 'cmd.tourSlidesTitle', 'cmd.tourSlides'],
    ['.editor [data-action="add-slide"], .editor-compact-slides', 'cmd.tourAddTitle', 'cmd.tourAdd'],
    ['.editor-stage', 'cmd.tourCanvasTitle', 'cmd.tourCanvas'],
    ['.editor-insert-button', 'cmd.tourInsertTitle', 'cmd.tourInsert'],
    ['.editor-panel, .editor-edge-tab.is-right, .editor-compact-panel', 'cmd.tourPanelTitle', 'cmd.tourPanel'],
    ['.editor-tabs [data-tab="animations"], .editor-edge-tab.is-right, .editor-compact-panel', 'cmd.tourAnimateTitle', 'cmd.tourAnimate'],
    ['.editor-find-button, .editor-more-button', 'cmd.tourFindTitle', 'cmd.tourFind'],
    ['.editor [data-action="play"]', 'cmd.tourPlayTitle', 'cmd.tourPlay'],
    ['.editor [data-action="save"]', 'cmd.tourSaveTitle', 'cmd.tourSave'],
  ];
  const TOUR_KEY = 'presentation-editor.toured';   // (set once the start screen was shown: editorWelcome, section 20e)
  /** The three slides and the spark of the welcome picture (the tour's first step and the start screen). */
  const TOUR_ART = '<svg class="editor-tour-art" viewBox="0 0 104 78" aria-hidden="true"><rect class="t" x="30" y="4" width="68" height="44" rx="8"/><rect class="v" x="18" y="14" width="68" height="44" rx="8"/><rect class="a" x="6" y="24" width="68" height="46" rx="8"/>' +
    '<path d="M18 40h28M18 50h42M18 59h20"/><path class="spark" d="M90 8l2.4 6 6 2.4-6 2.4L90 25l-2.4-6.2-6-2.4 6-2.4z"/></svg>';

  const editorTour = {
    layer: null,   // the tour on screen (.editor-tour), or null
    index: 0,

    steps: TOUR_STEPS,   // the steps of this tour (stepsNow)
    /** The steps as the editor shows now: in the form view the form takes the slide's step (nothing of the slide shows). */
    stepsNow() {
      const form = editorForm.on;   // (section 20g)
      return TOUR_STEPS.map(step => (form && step[1] === 'cmd.tourCanvasTitle' ? ['.editor-form-body, .editor-form', 'cmd.tourFormTitle', 'cmd.tourForm'] : step));
    },
    /** Starts the tour (Help, or a tile of the start screen). */
    start() {
      if (!editor.element) return;
      editorWelcome.endCoach();   // (a coach mark sits above every window)
      this.end();
      const layer = this.layer = document.createElement('div');
      layer.className = 'editor-tour';
      layer.innerHTML = '<div class="editor-tour-hole"></div><section class="editor-tour-card" aria-labelledby="editorTourTitle">' +
        TOUR_ART +
        '<h3 id="editorTourTitle"></h3><p></p><div class="editor-tour-foot"><span class="editor-tour-dots" role="img"></span>' +
        '<button type="button" class="editor-tour-skip"></button><button type="button" class="editor-tour-back"></button>' +
        '<button type="button" class="editor-tour-next"></button></div></section>';
      layer.querySelector('.editor-tour-skip').textContent = ui('cmd.tourSkip');
      layer.querySelector('.editor-tour-back').textContent = ui('cmd.tourBack');
      layer.querySelector('.editor-tour-skip').addEventListener('click', () => this.end());
      layer.querySelector('.editor-tour-back').addEventListener('click', () => this.show(this.index - 1));
      layer.querySelector('.editor-tour-next').addEventListener('click', () => this.show(this.index + 1));
      layer.addEventListener('pointerdown', event => { if (!event.target.closest('.editor-tour-card')) event.preventDefault(); });   // (the editor behind takes no clicks)
      layer.addEventListener('keydown', event => this.onKey(event));
      modalWindow.wire(layer.querySelector('.editor-tour-card'));   // (Tab stays inside the card)
      this.onResize = () => this.place();
      window.addEventListener('resize', this.onResize);
      editor.element.appendChild(layer);
      this.show(0);
    },
    /** Shows step `index`; past the last one the tour ends. */
    show(index) {
      if (!this.layer) return;
      this.steps = this.stepsNow();   // (the view may have changed meanwhile)
      if (index >= this.steps.length) { this.end(); return; }
      this.index = Math.max(0, index);
      const [, title, body] = this.steps[this.index];
      const card = this.layer.querySelector('.editor-tour-card');
      card.querySelector('h3').textContent = keyWords(ui(title));
      card.querySelector('p').textContent = keyWords(ui(body));
      const dots = card.querySelector('.editor-tour-dots');
      dots.setAttribute('aria-label', ui('cmd.tourCount', { step: this.index + 1, total: this.steps.length }));
      dots.innerHTML = this.steps.map((step, i) => '<i' + (i === this.index ? ' class="is-on"' : i < this.index ? ' class="is-done"' : '') + '></i>').join('');
      card.classList.toggle('is-welcome', this.index === 0);
      playAgain(card, 'is-stepping');
      card.querySelector('.editor-tour-back').hidden = this.index === 0;
      card.querySelector('.editor-tour-skip').hidden = this.index === this.steps.length - 1;   // (the last step ends it anyway)
      card.querySelector('.editor-tour-next').textContent = ui(this.index === this.steps.length - 1 ? 'cmd.tourDone' : 'cmd.tourNext');
      this.place();
      card.querySelector('.editor-tour-next').focus({ preventScroll: true });
    },
    /** The first part of the step's selectors that is on screen, or null (then the card stands in the middle). */
    target() { return this.steps[this.index][0] ? this.firstVisible(this.steps[this.index][0]) : null; },
    /** The first of the comma-separated `selectors` that is on screen, or null. */
    firstVisible(selectors) {
      for (const selector of selectors.split(',')) {
        const element = editor.element.querySelector(selector.trim());
        const box = element && element.getBoundingClientRect();
        if (box && box.width > 4 && box.height > 4 && box.right > 0 && box.left < window.innerWidth && getComputedStyle(element).visibility !== 'hidden') return element;   // (a drawer folded away: the next one)
      }
      return null;
    },
    /** Puts the lit hole on the step's part and the card beside it, inside the window. */
    place() {
      if (!this.layer) return;
      const hole = this.layer.querySelector('.editor-tour-hole');
      const card = this.layer.querySelector('.editor-tour-card');
      const area = this.layer.getBoundingClientRect();
      const target = this.target();
      const gap = 14;
      if (!target) {
        hole.classList.add('is-none');
        card.style.left = Math.max(16, (area.width - card.offsetWidth) / 2) + 'px';
        card.style.top = Math.max(16, (area.height - card.offsetHeight) / 2) + 'px';
        return;
      }
      hole.classList.remove('is-none');
      const box = target.getBoundingClientRect();
      const left = clamp(box.left - area.left - 6, 0, area.width), top = clamp(box.top - area.top - 6, 0, area.height);
      const right = clamp(box.right - area.left + 6, 0, area.width), bottom = clamp(box.bottom - area.top + 6, 0, area.height);
      Object.assign(hole.style, { left: left + 'px', top: top + 'px', width: (right - left) + 'px', height: (bottom - top) + 'px' });
      const width = card.offsetWidth, height = card.offsetHeight;
      // beside the part where there is room: right, left, below, above; else over its middle
      let x, y;
      if (area.width - right >= width + gap * 2) { x = right + gap; y = top; }
      else if (left >= width + gap * 2) { x = left - gap - width; y = top; }
      else if (area.height - bottom >= height + gap * 2) { x = left; y = bottom + gap; }
      else if (top >= height + gap * 2) { x = left; y = top - gap - height; }
      else { x = (left + right - width) / 2; y = (top + bottom - height) / 2; }
      card.style.left = clamp(x, 16, Math.max(16, area.width - width - 16)) + 'px';
      card.style.top = clamp(y, 16, Math.max(16, area.height - height - 16)) + 'px';
    },
    /** Arrow keys and Enter move on, Esc skips; no key reaches the editor meanwhile. */
    onKey(event) {
      event.stopPropagation();
      if (event.key === 'Escape') { event.preventDefault(); this.end(); }
      else if (event.key === 'ArrowRight') { event.preventDefault(); this.show(this.index + 1); }
      else if (event.key === 'ArrowLeft') { event.preventDefault(); this.show(this.index - 1); }
    },
    /** Ends the tour. */
    end() {
      if (this.onResize) window.removeEventListener('resize', this.onResize);
      this.onResize = null;
      if (this.layer) this.layer.remove();
      this.layer = null;
    },
  };

  /* ---- Names for the editor's fields (round 29B): a field a panel or window draws without a label gets one ----
     The panels and windows are built as HTML text, so one observer names what they draw: from its placeholder or title, the
     first choice of a list ("Add a snippet…"), the summary of its section, the text just before it, else the heading above. */
  const editorA11y = {
    frame: 0,
    /** Once per editor: names the fields now and again whenever something is drawn. */
    watch(root) {
      this.nameFields(root);
      // (typing and the selection outline redraw the canvas, the bar and the status line on every key: they hold no fields to name, so they do not start a pass; the slide list does: its new pictures are taken out of the Tab order; round 30A)
      const quiet = node => { const place = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement; return !!place && !!place.closest('.editor-stage, .editor-quickbar, .status-slide, .status-selection'); };
      new MutationObserver(records => { if (records.every(record => quiet(record.target))) return; cancelAnimationFrame(this.frame); this.frame = requestAnimationFrame(() => this.nameFields(root)); }).observe(root, { childList: true, subtree: true });
    },
    /** Gives every field without a name an aria-label; takes the pictures of slides (thumbnails, layout tiles) out of the Tab order and out of the reading. */
    nameFields(root) {
      root.querySelectorAll('input:not([type="hidden"]):not([aria-label]):not([aria-labelledby]), select:not([aria-label]):not([aria-labelledby]), textarea:not([aria-label]):not([aria-labelledby])').forEach(field => {
        if ((field.labels && field.labels.length) || field.closest('.editor-stage, .editor-thumb, [contenteditable]')) return;
        const name = this.nameOf(field);
        if (name) field.setAttribute('aria-label', name);
      });
      root.querySelectorAll(':is(.editor-thumb, .editor button) :is(button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"]))').forEach(element => { element.tabIndex = -1; });   // (a slide's picture, in a thumbnail or a layout tile, is not a control)
      const dialog = root.querySelector('.editor-dialog');
      if (dialog) this.fixHeadingLevels(dialog);
      root.querySelectorAll('.editor-thumb section.scene:not([aria-hidden]), .editor-template-grid button section.scene:not([aria-hidden])').forEach(element => element.setAttribute('aria-hidden', 'true'));   // (the tile's own words name it)
    },
    /** The headings of the editor's window follow its title (level 2) without a gap: an h4 under the title reads as level 3. */
    fixHeadingLevels(dialog) {
      let previous = 2;
      dialog.querySelectorAll('h1, h2, h3, h4, h5, h6').forEach(heading => {
        if (heading.id === 'editorDialogTitle' || heading.closest('[aria-hidden="true"]')) return;
        const natural = Number(heading.tagName[1]), level = Math.min(Math.max(natural, 3), previous + 1);
        if (level !== natural && heading.getAttribute('aria-level') !== String(level)) heading.setAttribute('aria-level', String(level));
        previous = level;
      });
    },
    /** The words naming a field, '' when nothing near it does. */
    nameOf(field) {
      const words = element => (element && element.textContent || '').replace(/\s+/g, ' ').trim();
      const short = text => (text && text.length <= 80 ? text : '');
      let name = field.getAttribute('placeholder') || field.getAttribute('title') || '';
      if (!name && field.matches('select') && field.options.length && !field.options[0].value) name = words(field.options[0]);
      if (!name) { const details = field.closest('details'); name = details ? short(words(details.querySelector(':scope > summary'))) : ''; }
      if (!name) { const before = field.previousElementSibling; name = before && !before.matches('input, select, textarea, button, textarea') ? short(words(before)) : ''; }
      if (!name && field.parentElement) name = short(words(field.parentElement.querySelector(':scope > :is(span, b, strong, label, small, h4, h5)')));
      if (!name) {
        for (let node = field; node && !name && node !== editor.element; node = node.parentElement) {
          for (let before = node.previousElementSibling; before && !name; before = before.previousElementSibling) {
            const heading = before.matches('h3, h4, h5, summary, legend') ? before : before.querySelector('h3, h4, h5');
            if (heading) name = short(words(heading));
          }
        }
      }
      return name;
    },
  };

  /* ---- The quick label (round 47A): one styled tooltip for the top bar's buttons, the panel's tabs, the status bar's buttons and the selection bar's ----
     The pointer (after a moment) or the keyboard on one shows its title text under it (above it at the screen's bottom); the browser's own
     slow tooltip is not wanted beside it, so the title moves to data-tip. A screen reader gets the text as the button's description. */
  const editorTip = {
    selector: '.editor-bar button, .editor-tabs button, .editor-statusbar button, .editor-quickbar button',
    box: null, timer: 0, target: null, hiddenAt: 0,
    /** Once, when the editor is built. */
    watch(element) {
      this.box = Object.assign(document.createElement('div'), { id: 'editorTip', className: 'editor-tip', hidden: true });
      this.box.setAttribute('role', 'tooltip');
      markInterface(this.box);
      element.appendChild(this.box);
      element.addEventListener('pointerover', event => { if (event.pointerType !== 'touch') this.start(event, 350); });
      element.addEventListener('focusin', event => { if (event.target.matches(':focus-visible')) this.start(event, 0); });
      ['pointerout', 'focusout', 'pointerdown', 'keydown'].forEach(type => element.addEventListener(type, event => { if (this.target && event.pointerType !== 'touch' && !(event.relatedTarget && this.target.contains(event.relatedTarget))) this.hide(); }, true));
      // a finger has no hover: holding a button for half a second shows its label above the finger; lifting leaves it a moment, and that lift is no tap
      element.addEventListener('pointerdown', event => {
        if (event.pointerType !== 'touch') return;
        clearTimeout(this.fadeTimer); this.finger = false; this.hide();
        this.holdTimer = setTimeout(() => { this.finger = true; this.start(event, 0); if (!this.target) this.finger = false; }, 500);   // (not on a labelled button: the slow tap stays a tap)
      });
      ['pointerup', 'pointercancel'].forEach(type => element.addEventListener(type, event => {
        if (event.pointerType !== 'touch') return;
        clearTimeout(this.holdTimer);
        if (!this.finger) return;
        this.swallow = true;
        setTimeout(() => { this.swallow = false; }, 400);
        this.fadeTimer = setTimeout(() => { this.finger = false; this.hide(); }, 1600);
      }));
      element.addEventListener('click', event => { if (this.swallow) { event.preventDefault(); event.stopImmediatePropagation(); this.swallow = false; } }, true);
    },
    /** A button of the lists above is reached: its label shows after `delay` ms, at once when another one was showing a moment ago. */
    start(event, delay) {
      const button = event.target.closest && event.target.closest(this.selector);
      if (!button || button === this.target || button.contains(event.relatedTarget)) return;
      const text = button.getAttribute('title') || button.dataset.tip;
      if (!text) return;
      button.dataset.tip = text;
      button.removeAttribute('title');
      this.hide();
      this.target = button;
      if (delay && Date.now() - this.hiddenAt > 500) this.timer = setTimeout(() => this.show(button, text), delay); else this.show(button, text);
    },
    show(button, text) {
      const box = this.box, place = button.getBoundingClientRect();
      box.textContent = text;
      box.hidden = false;
      box.style.left = clamp(place.left + place.width / 2 - box.offsetWidth / 2, 8, window.innerWidth - box.offsetWidth - 8) + 'px';
      const above = place.top - 8 - box.offsetHeight, below = place.bottom + 8;
      box.style.top = (this.finger ? above >= 8 : below + box.offsetHeight > window.innerHeight) ? above + 'px' : below + 'px';   // (a finger covers what is under the button: above it when there is room)
      button.setAttribute('aria-describedby', 'editorTip');
    },
    hide() {
      clearTimeout(this.timer);
      if (!this.target) return;
      if (!this.box.hidden) this.hiddenAt = Date.now();
      this.target.removeAttribute('aria-describedby');
      this.target = null;
      this.box.hidden = true;
    },
  };
