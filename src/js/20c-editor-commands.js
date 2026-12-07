//@ Section 20c: COMMANDS table, MENUS, SEARCH_WORDS, COMMAND_WORDS, MENU_OF.
//@ uses: editor, editorCommands, designIdeas, deck, root, editorLayers, clamp, agenda, editorBlocks, modalWindow (from 17-editor-core, 17-editor-design-ideas, 20c-commands-menus, 02-state, 20-editor-extras, 03-helpers, 07-components-media, 19c-blocks, 09-controls-modal, 07-components-agenda-morph)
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
    ['add-slide', 'cmd.addSlide', 'Ctrl+M', { action: 'add-slide' }], ['duplicate-slide', 'cmd.duplicateSlide', '', { action: 'duplicate-slide' }], ['duplicate-glide', 'cmd.duplicateGlide', '', { action: 'duplicate-glide' }], ['delete-slide', 'cmd.deleteSlide', '', { action: 'delete-slide' }],
    ['outline-slides', 'cmd.outlineSlides', '', { action: 'outline-slides' }],
    ['ai-notes', 'cmd.aiNotes', '', () => aiDeck.openNotes(), '', 'cmd.aiHint'], ['ai-translate', 'cmd.aiTranslate', '', () => aiDeck.openTranslate(), '', 'cmd.aiHint'],   // the browser's own AI
    ['overview', 'cmd.overview', 'O', { action: 'overview' }], ['grid', 'cmd.grid', 'G', { action: 'view-grid' }], ['snap', 'cmd.snap', '', { action: 'view-snap' }], ['tips', 'cmd.tips', '', { action: 'toggle-tips' }],
    ['zoom-in', 'cmd.zoomIn', 'Ctrl +', { action: 'zoom-in' }], ['zoom-out', 'cmd.zoomOut', 'Ctrl −', { action: 'zoom-out' }], ['zoom-selection', 'cmd.zoomSelection', 'Shift+2', { action: 'zoom-selection' }], ['zoom-fit', 'cmd.zoomFit', 'Ctrl+0', { action: 'zoom-fit' }],
    ['preview-transition', 'cmd.previewTransition', '', { action: 'preview-transition' }], ['replace-logo', 'cmd.replaceLogo', '', { action: 'replace-logo' }],
    ['save', 'cmd.save', 'Ctrl+S', { action: 'save' }], ['save-as', 'cmd.saveAs', 'Ctrl+Shift+S', { action: 'save-as' }], ['export-no-presenter', 'cmd.exportNoPresenter', '', { action: 'export-no-presenter' }, '', 'cmd.exportNoPresenterHint'], ['export-slides-only', 'cmd.exportSlidesOnly', '', { action: 'export-slides-only' }, '', 'cmd.exportSlidesOnlyHint'], ['export-clean', 'cmd.exportClean', '', { action: 'export-clean' }, '', 'cmd.exportCleanHint'], ['new', 'cmd.new', '', { action: 'new' }], ['play', 'cmd.play', '', { action: 'play' }],
    ['slide-cues', 'cmd.slideCues', '', () => editorCommands.revealSetting('slide', { attribute: 'data-slide-field', value: 'cues', nth: 0 })],   // the slide's production cues
    ['operator-window', 'cmd.operatorWindow', '', () => openOperatorWindow()],   // the operator window for the production cues
    ['overlay-window', 'cmd.overlayWindow', '', () => openOverlayWindow()],   // the broadcast overlay
    ['share-export', 'cmd.shareExport', '', () => editorShare.open()],   // one window of cards for the commands below
    ['show-pack', 'cmd.showPack', '', () => editorShowPack.open()],
    ['slide-speaker', 'cmd.slideSpeaker', '', () => editorCommands.revealSetting('slide', { attribute: 'data-slide-field', value: 'speaker', nth: 0 })],   // the chapter's speaker
    ['tech-check', 'cmd.techCheck', '', () => openTechCheck()],   // the Tech check
    ['connect', 'cmd.connect', '', () => openConnect()],   // › Connect…: screens, windows, phone, devices, microphone, Tech check (section 12e)
    ['translations', 'cmd.translations', '', () => editorLanguages.openWindow()],
    ['language-add', 'cmd.languageAdd', '', () => editorLanguages.openWindow(true)],   // Add a language…
    ['language-next', 'cmd.languageNext', '', () => editorLanguages.next()],   // Show the next language
    ['save-one-language', 'cmd.saveOneLanguage', '', () => editorLanguages.openSaveOne(), '', 'cmd.saveOneLanguageHint'],
    ['narration', 'cmd.narration', '', () => editorNarration.open()],
    ['play-narrated', 'cmd.playNarrated', '', () => editorNarration.playInTab(), '', 'cmd.newTabHint'],
    ['narrated-copy', 'cmd.narratedCopy', '', () => editorNarration.exportCopy(), '', 'cmd.narratedCopyHint'],
    ['captions-edit', 'cmd.captionsEdit', '', () => captionEditor.open(editorCaptions.mediaOf(editorCanvas.selected)), 'captioned'],
    ['review-copy', 'cmd.reviewCopy', '', () => editorReview.exportCopy()],
    ['review-import', 'cmd.reviewImport', '', () => editorReview.importFile()],
    ['keep-ink', 'cmd.keepInk', '', () => editorInk.keep(), '', 'cmd.keepInkHint'],   // the lines drawn in the talk into the slides (17-editor-ink)
    ['remove-kept-ink', 'cmd.removeKeptInk', '', () => editorInk.remove()],
    ['remove-kept-ink-slide', 'cmd.removeKeptInkSlide', '', () => editorInk.remove(true)],   // only the selected slide's
    ['versions', 'cmd.versions', '', () => editorVersions.open()],
    ['rehearsals', 'cmd.rehearsals', '', () => openRehearsalsInEditor()],
    ['welcome', 'cmd.welcome', '', () => editorWelcome.open()],
    ['whats-new', 'cmd.whatsNew', '', () => editorHelp.whatsNew(true)],   // (section 20e)
    ['tips-again', 'cmd.tipsAgain', '', () => editorCommands.resetTips()],
    ['insert-date', 'cmd.insertDate', '', { action: 'insert-date' }],
    ['change-layout', 'cmd.changeLayout', '', { action: 'change-layout' }],
    ['design-ideas', 'cmd.designIdeas', '', () => designIdeas.toggle()],   // the Design ideas panel (17-editor-design-ideas)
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
    ['talk-versions', 'cmd.talkVersions', '', () => editorRoutes.open()],   // (section 17 editorRoutes)
    ['slide-in-versions', 'cmd.slideInVersions', '', () => editorCommands.revealSetting('slide', { attribute: 'data-action', value: 'talk-versions', nth: 0 })],
    ['data-tables', 'cmd.dataTables', '', () => editorTables.open()],   // (js 19c)
    ['make-reusable', 'cmd.makeReusable', '', () => editorBlocks.make(), 'element'],
    ['insert-reusable', 'cmd.insertReusable', '', () => editorBlocks.open()],
    ['reusable-blocks', 'cmd.reusableBlocks', '', () => editorBlocks.open()],
    ['update-reusable', 'cmd.updateReusable', '', () => editorBlocks.updateAll(), 'element'],
    ['detach-reusable', 'cmd.detachReusable', '', () => editorBlocks.detach(), 'element'],
    ['view-form', 'cmd.viewForm', '', () => editorForm.toggle()],   // the form view (section 20g)
    ['view-outline', 'cmd.viewOutline', '', () => editorOutline.toggle()],   // the Outline view (17-editor-outline-view)
    ['slide-move-to', 'cmd.slideMoveTo', '', { action: 'touch-move-to' }],
    ['comment', 'cmd.comment', '', () => editorTools.openComment(editorCanvas.selected), 'element'],
    ['crop-image', 'cmd.crop', '', { action: 'crop-image' }, 'image'],
    ['find-replace', 'cmd.findReplace', 'Ctrl+H', () => editorFind.open()], ['export-pdf', 'cmd.exportPdf', 'Ctrl+P', { action: 'export-pdf' }],
    ['settings', 'cmd.settings', '', { action: 'settings' }], ['shortcuts', 'cmd.shortcuts', '?', { action: 'shortcuts' }], ['close', 'cmd.close', 'Esc', { action: 'close' }],
    // (from a check against PowerPoint and Google Slides: where a basic user looks for these there)
    ['align-left', 'cmd.alignLeft', 'Ctrl+Shift+L', () => editorCommands.applySetting('element', 'data-tool-field', 'textAlign', 'left'), 'text'],
    ['align-centre', 'cmd.alignCentre', 'Ctrl+Shift+E', () => editorCommands.applySetting('element', 'data-tool-field', 'textAlign', 'center'), 'text'],
    ['align-right', 'cmd.alignRight', 'Ctrl+Shift+R', () => editorCommands.applySetting('element', 'data-tool-field', 'textAlign', 'right'), 'text'],
    ['list-bullets', 'cmd.listBullets', '', () => editorCommands.applySetting('element', 'data-element-field', 'bullets', ''), 'list'],
    ['list-numbers', 'cmd.listNumbers', '', () => editorCommands.applySetting('element', 'data-element-field', 'bullets', 'number'), 'list'],
    ['insert-slide-number', 'cmd.insertSlideNumber', '', () => editorCommands.showFooter('number')],
    ['insert-footer', 'cmd.insertFooter', '', () => editorCommands.showFooter('text')],
    ['print-handout', 'cmd.printHandout', '', { action: 'print-handout' }],
    ['print-lines', 'cmd.printLines', '', { action: 'print-lines' }],
    ['import-slides', 'cmd.importSlides', '', () => editor.importSlides()],
    ['open-shared-copy', 'cmd.openSharedCopy', '', () => editor.openSharedCopy()],
    ['captions', 'cmd.captions', '', () => editorCaptions.choose(editorCaptions.mediaOf(editorCanvas.selected)), 'media'],
    ['link-map', 'cmd.linkMap', '', () => linkMap.open()],
    ['print-cues', 'cmd.printCues', '', () => editor.printCueSheet()],
    ['export-video', 'cmd.exportVideo', '', () => videoExport.open(), '', 'cmd.newTabHint'],
    ['record-take', 'cmd.recordTake', '', () => takeExport.open(), '', 'cmd.newTabHint'],
    ['export-transcript', 'cmd.exportTranscript', '', () => transcriptKeeper.exportLatest(), '', 'cmd.exportTranscriptHint'],   // every language of the latest transcript as .vtt and .srt in one zip (16-transcript-keeper)
    ['transcripts', 'cmd.transcripts', '', () => transcriptKeeper.openList()],   // Transcripts…: view, search, edit, delete, export, keep in the file, narration captions
    ['save-pictures', 'cmd.savePictures', '', () => slidePictures.open()],
    ['export-pptx', 'cmd.exportPptx', '', () => pptxExport.open()],
    ['export-carousel', 'cmd.exportCarousel', '', () => carouselExport.open()],
    ['reading-version', 'cmd.readingVersion', '', () => readingVersion.open()],
    ['media-inventory', 'cmd.mediaInventory', '', () => mediaInventory.open()],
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
      ['menu.subExport', ['export-pdf', 'print-handout', 'print-lines', 'print-cues', 'save-pictures', 'export-pptx', 'export-carousel', 'export-video', 'record-take', 'export-transcript', 'transcripts', 'reading-version']],
      ['menu.subImport', ['review-import', 'import-slides', 'open-shared-copy']], 'media-inventory', '-',
      'play', 'play-narrated', '-', 'settings', ['menu.subWindows', ['connect', '-', 'tech-check', 'operator-window', 'overlay-window']], '-', 'close']],
    ['edit', 'menu.edit', ['undo', 'redo', 'history', { heading: 'menu.secClipboard' }, 'cut', 'copy', 'paste', 'duplicate', 'delete', { heading: 'menu.secSelect' }, 'select-all', 'select-like', 'parent',
      { heading: 'menu.secFind' }, 'find', 'find-replace', 'check-spelling', 'check-deck', 'comment', ['menu.subFit', ['shrink-to-fit', 'split-slide']]]],
    ['insert', 'menu.insert', [{ heading: 'menu.secText' }, 'insert-heading', 'insert-text', 'insert-list', 'insert-columns', 'insert-quote', 'insert-textbox',
      ['menu.subMoreText', ['insert-label', 'insert-note', 'insert-date', 'insert-slide-number', 'insert-footer', 'insert-link']],
      { heading: 'menu.secMedia' }, 'insert-image', 'insert-video', 'insert-sound', 'insert-icon', ['menu.subMoreMedia', ['captions', 'captions-edit', 'insert-icon-library', 'insert-qr']],
      { heading: 'menu.secData' }, 'insert-table', 'insert-chart', '-',
      ['menu.subBlocks', ['insert-cards', 'insert-numbers', 'insert-progress', 'insert-ring', 'insert-steps', 'insert-roadmap', 'insert-agenda', 'insert-reusable', 'insert-break']],
      ['menu.subShapes', ['insert-rect', 'insert-circle', 'insert-triangle', 'insert-arrow', 'insert-line', 'insert-star', 'insert-callout', 'insert-diamond', 'insert-hexagon', 'insert-heart', 'insert-chevron', 'insert-check', 'insert-cross', 'insert-plus', 'insert-pentagon', 'insert-octagon', 'insert-cloud', 'insert-curve', 'insert-twoway']]]],
    ['format', 'menu.format', [{ heading: 'menu.secStyles' }, 'style-title', 'style-heading', 'style-body', ['menu.subMoreStyles', ['style-caption', 'style-label', 'style-quote', 'style-plain']],
      { heading: 'menu.secText' }, 'bold', 'accent', ['menu.subAlignText', ['align-left', 'align-centre', 'align-right']], ['menu.subLists', ['list-bullets', 'list-numbers']], 'insert-link',
      { heading: 'menu.secLook' }, 'theme-colours', 'box-border', 'copy-style', 'paste-style']],
    ['slide', 'menu.slide', ['add-slide', 'duplicate-slide', 'delete-slide', ['menu.subAddMore', ['duplicate-glide', 'import-slides', 'outline-slides', 'ai-notes']], '-',
      'change-layout', 'design-ideas', 'reset-layout', 'slide-background', 'slide-notes', 'slide-transition', 'preview-transition', '-',
      ['menu.subOrder', ['slide-up', 'slide-down', 'slide-move-to', 'overview']],
      ['menu.subTalk', ['slide-time', 'narration', 'rehearsals', 'slide-advance', 'slide-skip', 'slide-backup', 'slide-speaker', 'slide-cues', 'talk-versions']],
      ['menu.subLanguages', ['translations', 'language-add', 'ai-translate']], ['menu.subLinksData', ['link-map', 'data-tables']],
      ['menu.subInk', ['keep-ink', 'remove-kept-ink-slide', 'remove-kept-ink']], '-', 'tab-slide']],   // (kept drawings change the open file: not under Save a copy)
    ['animate', 'menu.animate', ['animate-quick', 'draw-path', 'morph-pair', '-', 'copy-appear', 'paste-appear', '-', 'play-slide', 'record', '-', 'tab-animations']],
    ['arrange', 'menu.arrange', ['group', 'ungroup', ['menu.subReusable', ['make-reusable', 'update-reusable', 'detach-reusable', 'reusable-blocks']], '-',
      ['menu.subLayer', ['to-front', 'layer-forward', 'layer-back', 'to-back']],
      ['menu.subAlign', ['line-up-left', 'line-up-centre', 'line-up-right', 'line-up-top', 'line-up-middle', 'line-up-bottom']],
      ['menu.subSpread', ['spread-across', 'spread-down', 'same-width', 'same-height', 'arrange-grid']], 'flip-x', 'flip-y', '-', 'free', 'lock']],
    ['view', 'menu.view', [{ heading: 'menu.secZoom' }, 'zoom-in', 'zoom-out', 'zoom-fit', ['menu.subMoreView', ['zoom-selection', 'view-form', 'view-outline', 'language-next']],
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
    connect: 'connect screens projector second screen share teams zoom audience window confidence monitor teleprompter reading operator overlay phone remote stream deck spotlight devices clicker microphone mic tech check',
    'share-export': 'share export send copy save print pdf email review feedback images audience colleague present elsewhere',
    // (from a findability test of 25 features: the words a beginner tried that found nothing)
    'insert-break': 'break pause coffee countdown timer clock', 'guide-x': 'guide ruler line alignment helper vertical', 'guide-y': 'guide ruler line alignment helper horizontal',
    tips: 'help hints explanations explain text hide show', 'check-deck': 'check errors problems proofread review before presenting mistakes', 'tab-code': 'css javascript js script code html custom developer',
    'export-clean': 'view only read only copy presenter co-presenter notes', 'export-slides-only': 'share send email give audience client copy publish read only final', narration: 'voice voiceover record microphone speak audio talk narrate', 'play-narrated': 'narration voiceover video self running auto play', 'narrated-copy': 'narration voiceover video self running auto share send', 'export-video': 'video movie film mp4 webm record youtube screen recording', 'export-pptx': 'powerpoint pptx microsoft office keynote google slides export', 'record-take': 'record yourself camera webcam video take retake loom talk recording', 'export-carousel': 'carousel linkedin instagram social square portrait pdf png post',  'insert-qr': 'barcode scan phone link', 'insert-agenda': 'contents toc chapters menu navigation', 'export-transcript': 'subtitles captions transcript vtt srt webvtt translation export talk words',
    'morph-pair': 'morph glide smooth move between slides magic move', 'duplicate-glide': 'glide smooth move between slides magic move',
    'draw-path': 'move along line curve route travel fly path',
    'ai-notes': 'ai notes text paste generate write slides automatic outline gemini copilot', 'ai-translate': 'ai translate translation language dutch french english whole deck automatic',
    'view-outline': 'outline titles points text restructure reorder writer document mode bullets', 'add-slide': 'new slide page', 'outline-slides': 'outline markdown paste text bullets import many slides', 'duplicate-slide': 'copy slide', 'delete-slide': 'remove slide', 'slide-up': 'move slide earlier reorder', 'slide-down': 'move slide later reorder',
    'insert-image': 'picture photo logo screenshot', 'insert-video': 'movie film clip', 'insert-sound': 'audio music sound mp3 voice voiceover background music song', 'insert-list': 'bullet points bullets', 'insert-textbox': 'text box write type',
    'insert-chart': 'graph diagram bars', 'insert-table': 'rows columns cells grid spreadsheet data', 'play': 'present presentation slideshow start show run',
    'free': 'resize smaller bigger size width height move anywhere', 'slide-transition': 'transition between slides effect', 'change-layout': 'layout design template arrange slide', 'design-ideas': 'designer design ideas suggestions looks layouts my words make it look good', 'slide-notes': 'speaker notes what to say script talk cue cards presenter', 'slide-time': 'planned time duration minutes seconds',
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
    'print-lines': 'print handout students audience writing lines paper no notes worksheet',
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
    'keep-ink': 'keep drawings pen highlighter ink annotations lines drawn during the talk save into slides', 'remove-kept-ink': 'remove delete kept drawings pen ink annotations lines clear slides', 'remove-kept-ink-slide': 'remove delete kept drawings pen ink annotations this slide',
    'captions-edit': 'edit captions subtitles transcript fix words timing vtt srt', 'save-pictures': 'pictures images png screenshots export slides as pictures social',
    'media-inventory': 'images pictures photos videos sounds media assets files size big heavy smaller duplicates unused replace',
  };
  /** The group of each command in "find an action" (the first menu that has it; a command in no menu counts as Edit). */
  const MENU_OF = {};
  MENUS.forEach(([menuId, , rows]) => {
    const walk = items => items.forEach(row => { if (Array.isArray(row)) walk(row[1]); else if (typeof row === 'string' && row !== '-' && !MENU_OF[row]) MENU_OF[row] = menuId; });
    walk(rows);
  });
