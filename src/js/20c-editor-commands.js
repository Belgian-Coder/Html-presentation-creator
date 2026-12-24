//@ Section 20c: COMMANDS table (every action of Find an action, the menus and the bars).
//@ uses: editor, editorCommands, designIdeas, deck, root, editorLayers, clamp, agenda, editorBlocks, modalWindow, liveCaptions, editorTalkView (from 17-editor-core-editor, 17-editor-design-ideas, 20c-commands-menus, 02-state, 20-editor-extras, 03-helpers, 19c-blocks, 09-controls-modal, 07-components-agenda-morph, 16-live-captions, 17-editor-routes-view)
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
      'free' (a freely placed one), 'align' (free, or two free when several are picked), 'text', 'image'. What it does: { action } (a button's data-action), { menu } (the
      right-click menu), { insert } (a block), or a function. */
  const COMMANDS = [
    ['insert-textbox', 'cmd.insertTextbox', '', { insert: 'textbox' }], ['insert-label', 'cmd.insertLabel', '', { insert: 'label' }], ['insert-note', 'cmd.insertNote', '', { insert: 'note' }], ['insert-heading', 'cmd.insertHeading', '', { insert: 'heading' }],
    ['insert-text', 'cmd.insertText', '', { insert: 'text' }], ['insert-list', 'cmd.insertList', '', { insert: 'list' }], ['insert-columns', 'cmd.insertColumns', '', { insert: 'columns' }],
    ['insert-image', 'cmd.insertImage', '', { insert: 'image' }], ['insert-video', 'cmd.insertVideo', '', { insert: 'video' }], ['insert-sound', 'cmd.insertSound', '', { insert: 'sound' }], ['insert-camera', 'cmd.insertCamera', '', { insert: 'camera' }],
    ['insert-chart', 'cmd.insertChart', '', { insert: 'chart' }], ['insert-cards', 'cmd.insertCards', '', { insert: 'cards' }],
    ['insert-numbers', 'cmd.insertNumbers', '', { insert: 'numbers' }], ['insert-progress', 'cmd.insertProgress', '', { insert: 'progress' }], ['insert-ring', 'cmd.insertRing', '', { insert: 'ring' }], ['insert-steps', 'cmd.insertSteps', '', { insert: 'steps' }], ['insert-roadmap', 'cmd.insertRoadmap', '', { insert: 'roadmap' }], ['insert-table', 'cmd.insertTable', '', { insert: 'table' }], ['insert-quote', 'cmd.insertQuote', '', { insert: 'quote' }],
    ['insert-qr', 'cmd.insertQr', '', { insert: 'qr' }], ['insert-formula', 'cmd.insertFormula', '', { insert: 'formula' }], ['insert-code', 'cmd.insertCode', '', { insert: 'code' }], ['insert-agenda', 'cmd.insertAgenda', '', { insert: 'agenda' }],
    ['insert-rect', 'cmd.insertRect', '', { insert: 'rect' }], ['insert-circle', 'cmd.insertCircle', '', { insert: 'circle' }], ['insert-triangle', 'cmd.insertTriangle', '', { insert: 'triangle' }],
    ['insert-arrow', 'cmd.insertArrow', '', { insert: 'arrow' }], ['insert-line', 'cmd.insertLine', '', { insert: 'line' }],
    ['insert-star', 'cmd.insertStar', '', { insert: 'star' }], ['insert-diamond', 'cmd.insertDiamond', '', { insert: 'diamond' }], ['insert-hexagon', 'cmd.insertHexagon', '', { insert: 'hexagon' }],
    ['insert-heart', 'cmd.insertHeart', '', { insert: 'heart' }], ['insert-chevron', 'cmd.insertChevron', '', { insert: 'chevron' }], ['insert-check', 'cmd.insertCheck', '', { insert: 'check' }], ['insert-cross', 'cmd.insertCross', '', { insert: 'cross' }], ['insert-plus', 'cmd.insertPlus', '', { insert: 'plus' }], ['insert-pentagon', 'cmd.insertPentagon', '', { insert: 'pentagon' }], ['insert-octagon', 'cmd.insertOctagon', '', { insert: 'octagon' }], ['insert-cloud', 'cmd.insertCloud', '', { insert: 'cloud' }], ['insert-curve', 'cmd.insertCurve', '', { insert: 'curve' }], ['insert-twoway', 'cmd.insertTwoway', '', { insert: 'twoway' }], ['insert-callout', 'cmd.insertCallout', '', { insert: 'callout' }],
    ['duplicate', 'cmd.duplicate', 'Ctrl+D', { action: 'duplicate' }, 'element'], ['delete', 'cmd.delete', 'Delete', { menu: 'delete' }, 'element'],
    ['copy', 'cmd.copy', 'Ctrl+C', { menu: 'copy' }, 'element'], ['cut', 'cmd.cut', 'Ctrl+X', { menu: 'cut' }, 'element'], ['paste', 'cmd.paste', 'Ctrl+V', { menu: 'paste' }, 'clipboard'],
    ['select-all', 'cmd.selectAll', 'Ctrl+A', { menu: 'select-all' }], ['select-like', 'cmd.selectLike', '', { menu: 'select-like' }, 'free'],
    ['parent', 'cmd.parent', 'Alt+↑', { action: 'parent' }, 'element'], ['free', 'cmd.free', '', { menu: 'free' }, 'element'], ['notes-pane', 'cmd.notesPane', 'Ctrl+Alt+N', () => editorNotesPane.toggle(undefined, true)], ['make-room', 'cmd.makeRoom', '', () => smartPlace.makeRoom(editor.selected.getAttribute('data-name'), editorCanvas.pathOf(editorCanvas.selected)), 'room'],
    ['flip-x', 'cmd.flipX', '', { action: 'flip-x' }, 'element'], ['flip-y', 'cmd.flipY', '', { action: 'flip-y' }, 'element'],
    ['to-front', 'cmd.toFront', 'Ctrl+Shift+]', { action: 'to-front' }, 'free'], ['layer-forward', 'cmd.layerForward', 'Ctrl+]', { action: 'layer-forward' }, 'free'], ['layer-back', 'cmd.layerBack', 'Ctrl+[', { action: 'layer-back' }, 'free'], ['to-back', 'cmd.toBack', 'Ctrl+Shift+[', { action: 'to-back' }, 'free'],
    ['line-up-centre', 'cmd.lineUpCentre', '', { action: 'line-up-centre' }, 'align'], ['line-up-middle', 'cmd.lineUpMiddle', '', { action: 'line-up-middle' }, 'align'],
    ['copy-style', 'cmd.copyStyle', 'Ctrl+Alt+C', { action: 'copy-style' }, 'element'], ['paste-style', 'cmd.pasteStyle', 'Ctrl+Alt+V', { action: 'paste-style' }, 'element'],
    ['copy-appear', 'cmd.copyAppear', '', { action: 'copy-appear' }, 'element'], ['paste-appear', 'cmd.pasteAppear', '', { action: 'paste-appear' }, 'element'],
    ['spread-across', 'cmd.spreadAcross', '', { action: 'spread-across' }, 'several'], ['spread-down', 'cmd.spreadDown', '', { action: 'spread-down' }, 'several'],
    ['same-width', 'cmd.sameWidth', '', { action: 'same-width' }, 'several'], ['same-height', 'cmd.sameHeight', '', { action: 'same-height' }, 'several'], ['arrange-grid', 'cmd.arrangeGrid', '', { action: 'arrange-grid' }, 'several'],
    ['lock', 'cmd.lock', 'Ctrl+Alt+L', { menu: 'lock' }, 'element'], ['group', 'cmd.group', 'Ctrl+G', { action: 'group-make' }, 'several'], ['ungroup', 'cmd.ungroup', 'Ctrl+Shift+G', { action: 'group-break' }, 'grouped'],
    ['stagger', 'cmd.stagger', '', { action: 'stagger-forward' }], ['bold', 'cmd.bold', 'Ctrl+B', { action: 'bold' }, 'text'], ['accent', 'cmd.accent', '', { action: 'accent' }, 'text'], ['strikethrough', 'cmd.strikethrough', '', { action: 'strikethrough' }, 'text'], ['superscript', 'cmd.superscript', '', { action: 'superscript' }, 'text'], ['subscript', 'cmd.subscript', '', { action: 'subscript' }, 'text'],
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
    ['talk-length', 'cmd.talkLength', '', () => fitTalk.open(editor.element.querySelector('.status-time:not([hidden])'), true)],   // (round 256: the talk's length, its times spread over it)
    ['chapter-start', 'cmd.chapterStart', '', () => slideChapters.startHere(editor.modelScenes().indexOf(editor.selected))],   // (round 256: a new chapter from the open slide)
    ['ai-notes', 'cmd.aiNotes', '', () => aiDeck.openNotes(), '', 'cmd.aiHint'], ['ai-translate', 'cmd.aiTranslate', '', () => aiDeck.openTranslate(), '', 'cmd.aiHint'],   // the browser's own AI
    ['overview', 'cmd.overview', 'O', { action: 'overview' }], ['grid', 'cmd.grid', 'G', { action: 'view-grid' }], ['snap', 'cmd.snap', '', { action: 'view-snap' }], ['tips', 'cmd.tips', '', { action: 'toggle-tips' }], ['menu-mode', 'cmd.menuMode', '', () => menuMode.toggle()],
    ['zoom-in', 'cmd.zoomIn', 'Ctrl +', { action: 'zoom-in' }], ['zoom-out', 'cmd.zoomOut', 'Ctrl −', { action: 'zoom-out' }], ['zoom-selection', 'cmd.zoomSelection', 'Shift+2', { action: 'zoom-selection' }], ['zoom-fit', 'cmd.zoomFit', 'Ctrl+0', { action: 'zoom-fit' }],
    ['preview-transition', 'cmd.previewTransition', '', { action: 'preview-transition' }], ['replace-logo', 'cmd.replaceLogo', '', { action: 'replace-logo' }],
    ['save', 'cmd.save', 'Ctrl+S', { action: 'save' }], ['save-as', 'cmd.saveAs', 'Ctrl+Shift+S', { action: 'save-as' }], ['export-no-presenter', 'cmd.exportNoPresenter', '', { action: 'export-no-presenter' }, '', 'cmd.exportNoPresenterHint'], ['export-slides-only', 'cmd.exportSlidesOnly', '', { action: 'export-slides-only' }, '', 'cmd.exportSlidesOnlyHint'], ['export-clean', 'cmd.exportClean', '', { action: 'export-clean' }, '', 'cmd.exportCleanHint'], ['new', 'cmd.new', '', { action: 'new' }], ['play', 'cmd.play', '', { action: 'play' }],
    ['slide-cues', 'cmd.slideCues', '', () => editorCommands.revealSetting('slide', { attribute: 'data-cue-first', value: '1', nth: 0 })],   // the slide's production cues
    ['operator-window', 'cmd.operatorWindow', '', () => openOperatorWindow()],   // the operator window for the production cues
    ['obs-window', 'cmd.obsWindow', '', () => openObsWindow()],   // the clean slide window for OBS
    ['overlay-window', 'cmd.overlayWindow', '', () => openOverlayWindow()],   // the broadcast overlay
    ['share-export', 'cmd.shareExport', '', () => editorShare.open()],   // one window of cards for the commands below
    ['show-pack', 'cmd.showPack', '', () => editorShowPack.open(), '', 'cmd.showPackHint'],
    ['slide-speaker', 'cmd.slideSpeaker', '', () => editorCommands.revealSetting('slide', { attribute: 'data-slide-field', value: 'speaker', nth: 0 })],   // the chapter's speaker
    ['slide-name', 'cmd.slideName', '', () => editorCommands.revealSetting('slide', { attribute: 'data-slide-field', value: 'name', nth: 0 })],   // (round 305: the slide's name in the address, in the Slide tab's More options: the fold opens, the keyboard goes to it)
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
    ['review-copy', 'cmd.reviewCopy', '', () => editorReview.exportCopy(), '', 'cmd.reviewCopyHint'],
    ['review-import', 'cmd.reviewImport', '', () => editorReview.importFile()],
    ['keep-ink', 'cmd.keepInk', '', () => editorInk.keep(), '', 'cmd.keepInkHint'],   // the lines drawn in the talk into the slides (17-editor-ink)
    ['remove-kept-ink', 'cmd.removeKeptInk', '', () => editorInk.remove()],
    ['remove-kept-ink-slide', 'cmd.removeKeptInkSlide', '', () => editorInk.remove(true)],   // only the selected slide's
    ['versions', 'cmd.versions', '', () => editorVersions.open()],
    ['rehearsals', 'cmd.rehearsals', '', () => openRehearsalsInEditor()],
    ['ready', 'cmd.readyToPresent', '', () => editorReady.open()],   // (round 259: Present ▾ › Ready to present…: Check, the safe fixes, the talk length, a preview)
    ['rehearse', 'cmd.rehearse', '', () => { if (hasPresenterView()) rehearsals.startFromFirstSlide(); }, '', 'cmd.rehearseHint'],   // (round 259: Present ▾ › Rehearse: the presenter view opens and the rehearsal runs, a message says so)
    ['welcome', 'cmd.welcome', '', () => editorWelcome.open()],
    ['whats-new', 'cmd.whatsNew', '', () => editorHelp.whatsNew(true)],   // (section 20e)
    ['ai-skill', 'cmd.aiSkill', '', () => editorSkill.open(), '', 'cmd.aiSkillHint'],   // Use with an AI assistant… (20e-editor-skill)
    ['tips-again', 'cmd.tipsAgain', '', () => editorCommands.resetTips()],
    ['insert-date', 'cmd.insertDate', '', { action: 'insert-date' }],
    ['change-layout', 'cmd.changeLayout', '', { action: 'change-layout' }],
    ['design-ideas', 'cmd.designIdeas', '', () => designIdeas.toggle()],   // the Design ideas panel (17-editor-design-ideas)
    ['transition-all', 'cmd.transitionAll', '', { action: 'transition-all' }],
    // (found missing in a findability test: a break timer, guides and the check had no command of their own)
    ['insert-break', 'cmd.insertBreak', '', { insert: 'break' }],
    ['insert-icon-library', 'cmd.insertIconLibrary', '', { insert: 'icon-art' }],
    ['insert-web-picture', 'cmd.insertWebPicture', '', () => webPictures.open()],   // Picture from the web (19b-web-pictures; opt-in, needs internet)
    ['guide-x', 'cmd.guideX', '', { action: 'guide-add-x' }], ['guide-y', 'cmd.guideY', '', { action: 'guide-add-y' }],
    ['check-deck', 'cmd.checkDeck', '', () => editorCommands.revealSetting('deck', { attribute: 'data-action', value: 'check-deck', nth: 0, press: true })],
    // the slide's own settings, straight from the Slide menu and Ctrl+K (the Slide tab opens at that field)
    ['slide-notes', 'cmd.slideNotes', '', () => { if (!editorNotesPane.reveal()) editorCommands.revealSetting('slide', { attribute: 'data-slide-field', value: 'notes', nth: 0 }); }],   // (round 251: the notes under the slide where they can show)
    ['slide-time', 'cmd.slideTime', '', () => editorCommands.revealSetting('slide', { attribute: 'data-slide-field', value: 'estimate', nth: 0 })],
    ['slide-advance', 'cmd.slideAdvance', '', () => editorCommands.revealSetting('slide', { attribute: 'data-slide-field', value: 'advance', nth: 0 })],
    ['slide-skip', 'cmd.slideSkip', '', () => { editorCommands.revealSetting('slide', { attribute: 'data-slide-field', value: 'skip', nth: 0, press: true }); requestAnimationFrame(() => { if (editor.selected) { const on = editor.selected.hasAttribute('data-skip'), many = !!editor.pickedSlides(); showToast(ui(on ? (many ? 'editor.skipOnPicked' : 'editor.skipOn') : (many ? 'editor.skipOffPicked' : 'editor.skipOff'))); } }); }],
    ['slide-backup', 'cmd.slideBackup', '', () => editorCommands.revealSetting('slide', { attribute: 'data-slide-field', value: 'backup', nth: 0, press: true })],   // (ticks it, or unticks: its message says which)
    ['slide-background', 'cmd.slideBackground', '', () => editorCommands.revealSetting('slide', editorCanvas.scene && editorCanvas.scene.hasAttribute('data-asset-background') ? { attribute: 'data-action', value: 'background-image', nth: 0 } : { attribute: 'data-tool-field', value: 'backgroundColor', nth: 0 })],
    ['slide-transition', 'cmd.slideTransition', '', () => editorCommands.revealSetting('slide', { attribute: 'data-action', value: 'bar-transition', nth: 0, press: true })],
    ['talk-versions', 'cmd.talkVersions', '', () => editorRoutes.open()],   // (section 17 editorRoutes)
    ['talk-version-switch', 'cmd.talkVersionSwitch', '', () => editorTalkView.openMenu()],   // (round 304: the top bar's version switcher; no version yet: Talk versions…)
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
    ['import-office', 'cmd.importOffice', '', () => officeImport.pick()],   // PowerPoint or Word slides (17-editor-office-import)
    ['open-shared-copy', 'cmd.openSharedCopy', '', () => editor.openSharedCopy()],
    ['captions', 'cmd.captions', '', () => editorCaptions.choose(editorCaptions.mediaOf(editorCanvas.selected)), 'media'],
    ['link-map', 'cmd.linkMap', '', () => linkMap.open()],
    ['print-cues', 'cmd.printCues', '', () => editor.printCueSheet()],
    ['export-video', 'cmd.exportVideo', '', () => videoExport.open(), '', 'cmd.newTabHint'],
    ['record-take', 'cmd.recordTake', '', () => takeExport.open(), '', 'cmd.newTabHint'],
    ['export-transcript', 'cmd.exportTranscript', '', () => transcriptKeeper.exportLatest(), '', 'cmd.exportTranscriptHint'],   // every language of the latest transcript as .vtt and .srt in one zip (16-transcript-keeper)
    ['caption-smaller', 'cmd.captionSmaller', '', () => liveCaptions.stepSize(-1)],   // the live captions one size smaller (the same as the [ key and the A- button on the caption box)
    ['caption-bigger', 'cmd.captionBigger', '', () => liveCaptions.stepSize(1)],
    ['transcripts', 'cmd.transcripts', '', () => transcriptKeeper.openList()],   // Transcripts…: view, search, edit, delete, export, keep in the file, narration captions
    ['save-pictures', 'cmd.savePictures', '', () => slidePictures.open()],
    ['export-pptx', 'cmd.exportPptx', '', () => pptxExport.open()],
    ['export-carousel', 'cmd.exportCarousel', '', () => carouselExport.open()],
    ['export-thumbnail', 'cmd.exportThumbnail', '', () => thumbnailMaker.open()],
    ['reading-version', 'cmd.readingVersion', '', () => readingVersion.open()],
    ['media-inventory', 'cmd.mediaInventory', '', () => mediaInventory.open()],
    ['shrink-file', 'cmd.shrinkFile', '', () => fileShrink.open()],   // Make this file smaller…
    ['reset-layout', 'cmd.resetLayout', '', () => editorCanvas.resetLayout()],
    ['pen-help', 'cmd.penHelp', '', () => showToast(ui('editor.penHelp'))],
    ['check-spelling', 'cmd.checkSpelling', 'F7', () => editorCommands.startSpelling()],
    ['shrink-to-fit', 'cmd.shrinkToFit', '', () => editorTools.shrinkToFit(), 'text'],
    ['split-slide', 'cmd.splitSlide', '', () => editorTools.splitSlide(), 'splitlist'],
    ['insert-link', 'cmd.insertLink', '', () => editorCommands.insertLink()],
    ['box-border', 'cmd.boxBorder', '', () => editorCommands.revealSetting('element', { attribute: 'data-tool-field', value: 'border', nth: 0 }), 'element'],   // (low in the Element tab: the Format menu goes there)
  ];

