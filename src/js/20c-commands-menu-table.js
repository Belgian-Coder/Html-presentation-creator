//@ Section 20c: wordCount, MENUS (the menu bar), MENU_HINT_LINES, MENU_SHORT_LABELS, MENU_ONLY, SEARCH_WORDS, COMMAND_WORDS, MENU_OF, menuPathOf.
//@ where: editor-only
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
  /** "1 word" or "{count} words", for the status bar. */
  function wordsText(count) { return count === 1 ? ui('editor.statusWordsOne') : ui('editor.statusWords', { count }); }

  /** The menus of the menu bar: [id, interface text, command ids] ('-' a line). The commands: COMMANDS (and MENU_ONLY). */
  const MENUS = [
    ['file', 'menu.file', ['share-export', '-', 'save', 'save-as', 'versions', 'new', '-',
      ['menu.subImport', ['import-office', 'import-slides', 'outline-slides', 'open-shared-copy', 'review-import']], 'media-inventory', 'shrink-file', '-',
      'play-narrated', '-', 'settings', ['menu.subWindows', ['connect', '-', 'tech-check', 'operator-window', 'obs-window', 'overlay-window']], '-', 'close']],
    ['edit', 'menu.edit', ['undo', 'redo', 'history', { heading: 'menu.secClipboard' }, 'cut', 'copy', 'paste', 'duplicate', 'delete', { heading: 'menu.secSelect' }, 'select-all', 'select-like', 'parent',
      { heading: 'menu.secFind' }, 'find', 'find-replace', 'check-spelling', 'check-deck', 'comment', ['menu.subFit', ['shrink-to-fit', 'split-slide']]]],
    ['insert', 'menu.insert', [{ heading: 'menu.secText' }, 'insert-heading', 'insert-text', 'insert-list', 'insert-columns', 'insert-quote', 'insert-textbox',
      ['menu.subMoreText', ['insert-label', 'insert-note', 'insert-date', 'insert-slide-number', 'insert-footer', 'insert-link']],
      { heading: 'menu.secMedia' }, 'insert-image', 'insert-web-picture', 'insert-icon-library', 'insert-video', 'insert-sound', 'insert-camera', ['menu.subMoreMedia', ['captions', 'captions-edit', 'insert-qr', 'insert-formula', 'insert-code']],   // (round 296: the three sources of a picture side by side)
      { heading: 'menu.secData' }, 'insert-table', 'insert-chart', '-',
      ['menu.subBlocks', ['insert-cards', 'insert-numbers', 'insert-progress', 'insert-ring', 'insert-steps', 'insert-roadmap', 'insert-agenda', 'insert-reusable', 'insert-break']],
      ['menu.subShapes', ['insert-rect', 'insert-circle', 'insert-triangle', 'insert-arrow', 'insert-line', 'insert-star', 'insert-callout', 'insert-diamond', 'insert-hexagon', 'insert-heart', 'insert-chevron', 'insert-check', 'insert-cross', 'insert-plus', 'insert-pentagon', 'insert-octagon', 'insert-cloud', 'insert-curve', 'insert-twoway']]]],
    ['format', 'menu.format', [{ heading: 'menu.secStyles', note: 'text' }, 'style-title', 'style-heading', 'style-body', ['menu.subMoreStyles', ['style-caption', 'style-label', 'style-quote', 'style-plain']],
      { heading: 'menu.secText' }, 'bold', 'accent', ['menu.subMoreText', ['strikethrough', 'superscript', 'subscript']], ['menu.subAlignText', ['align-left', 'align-centre', 'align-right']], ['menu.subLists', ['list-bullets', 'list-numbers']], 'insert-link',
      { heading: 'menu.secLook' }, 'theme-colours', 'brand-kit', 'make-it-mine', 'box-border', 'copy-style', 'paste-style']],
    ['slide', 'menu.slide', ['add-slide', 'duplicate-slide', 'delete-slide', ['menu.subAddMore', ['duplicate-glide', 'import-slides', 'outline-slides', 'ai-notes']], '-',
      'change-layout', 'design-ideas', 'reset-layout', 'slide-background', 'slide-notes', 'slide-transition', 'preview-transition', 'slide-skip', '-',
      ['menu.subOrder', ['slide-up', 'slide-down', 'slide-move-to', 'overview']],
      ['menu.subTalk', ['slide-time', 'talk-length', 'chapter-start', 'narration', 'rehearse', 'rehearsals', 'ready', 'slide-advance', 'slide-backup', 'slide-speaker', 'slide-cues', 'talk-versions', 'talk-version-switch']],
      ['menu.subLanguages', ['translations', 'language-add', 'ai-translate']], ['menu.subLinksData', ['link-map', 'data-tables']],
      ['menu.subInk', ['keep-ink', 'remove-kept-ink-slide', 'remove-kept-ink']]]],   // (kept drawings change the open file: not under Save a copy)
    ['animate', 'menu.animate', ['animate-quick', 'draw-path', 'morph-pair', '-', 'copy-appear', 'paste-appear', '-', 'play-slide', 'record', '-', 'tab-animations']],
    ['arrange', 'menu.arrange', [{ heading: 'menu.secSelection', note: 'element' }, 'group', 'ungroup', ['menu.subReusable', ['make-reusable', 'update-reusable', 'detach-reusable', 'reusable-blocks']], '-',
      ['menu.subLayer', ['to-front', 'layer-forward', 'layer-back', 'to-back']],
      ['menu.subAlign', ['line-up-left', 'line-up-centre', 'line-up-right', 'line-up-top', 'line-up-middle', 'line-up-bottom']],
      ['menu.subSpread', ['spread-across', 'spread-down', 'same-width', 'same-height', 'arrange-grid']], 'flip-x', 'flip-y', '-', 'free', 'make-room', 'lock']],
    ['view', 'menu.view', [{ heading: 'menu.secZoom' }, 'zoom-in', 'zoom-out', 'zoom-fit', ['menu.subMoreView', ['zoom-selection', 'view-form', 'view-outline', 'language-next']],
      { heading: 'menu.secCanvas' }, 'grid', 'snap', ['menu.subGuides', ['guide-x', 'guide-y']],
      { heading: 'menu.secPanels' }, 'timeline', 'notes-pane', 'pin-left', 'pin-right', 'tips', ['menu.subTabs', ['tab-layers', 'tab-deck', 'tab-code']], '-', 'focus', 'fullscreen', '-', 'menu-mode']],
    ['help', 'menu.help', ['shortcuts', 'find', 'pen-help', '-', 'ai-skill', '-', 'welcome', 'whats-new', 'tips-again']],
  ];
  /** The commands whose hint shows as a second line under their name (File › Share and export: who each copy is for). */
  /** The Insert menu's rows say the thing, not "Insert a …" again (the menu is already called Insert); Find an action keeps the full sentence. */
  const MENU_SHORT_LABELS = { 'make-room': 'editor.roomMake', 'insert-heading': 'menu.rowHeading', 'insert-text': 'menu.rowText', 'insert-list': 'menu.rowList', 'insert-columns': 'menu.rowColumns', 'insert-quote': 'menu.rowQuote', 'insert-textbox': 'menu.rowTextbox',
    'insert-image': 'menu.rowImage',
    'insert-rect': 'menu.rowShapeRect', 'insert-circle': 'menu.rowShapeCircle', 'insert-triangle': 'menu.rowShapeTriangle', 'insert-arrow': 'menu.rowShapeArrow', 'insert-line': 'menu.rowShapeLine', 'insert-star': 'menu.rowShapeStar', 'insert-callout': 'menu.rowShapeCallout', 'insert-diamond': 'menu.rowShapeDiamond', 'insert-hexagon': 'menu.rowShapeHexagon', 'insert-heart': 'menu.rowShapeHeart', 'insert-chevron': 'menu.rowShapeChevron', 'insert-check': 'menu.rowShapeCheck', 'insert-cross': 'menu.rowShapeCross', 'insert-plus': 'menu.rowShapePlus', 'insert-pentagon': 'menu.rowShapePentagon', 'insert-octagon': 'menu.rowShapeOctagon', 'insert-cloud': 'menu.rowShapeCloud', 'insert-curve': 'menu.rowShapeCurve', 'insert-twoway': 'menu.rowShapeTwoway',
    'insert-video': 'menu.rowVideo', 'insert-sound': 'menu.rowSound', 'insert-table': 'menu.rowTable', 'insert-chart': 'menu.rowChart', 'insert-label': 'menu.rowLabel', 'insert-note': 'menu.rowNote', 'insert-date': 'menu.rowDate', 'insert-slide-number': 'menu.rowSlideNumber', 'insert-footer': 'menu.rowFooter', 'insert-link': 'menu.rowLink', 'insert-camera': 'menu.rowCamera', 'insert-icon-library': 'menu.rowIconLibrary', 'insert-web-picture': 'menu.rowWebPicture', 'insert-qr': 'menu.rowQr', 'insert-formula': 'menu.rowFormula', 'insert-code': 'menu.rowCode', 'insert-cards': 'menu.rowCards', 'insert-numbers': 'menu.rowNumbers', 'insert-progress': 'menu.rowProgress', 'insert-ring': 'menu.rowRing', 'insert-steps': 'menu.rowSteps', 'insert-roadmap': 'menu.rowRoadmap', 'insert-agenda': 'menu.rowAgenda', 'insert-reusable': 'menu.rowReusable', 'insert-break': 'menu.rowBreak',
    'add-slide': 'menu.rowAddSlide', 'duplicate-slide': 'menu.rowDuplicate', 'delete-slide': 'menu.rowDelete', 'duplicate-glide': 'menu.rowGlide', 'import-slides': 'menu.rowImportSlides', 'outline-slides': 'menu.rowOutline', 'talk-length': 'menu.rowTalkLength', 'chapter-start': 'menu.rowChapterStart', 'change-layout': 'menu.rowLayout', 'design-ideas': 'menu.rowDesignIdeas', 'reset-layout': 'menu.rowResetLayout', 'slide-background': 'menu.rowBackground', 'slide-notes': 'menu.rowNotes', 'slide-transition': 'menu.rowTransition', 'preview-transition': 'menu.rowPreviewTransition', 'slide-up': 'menu.rowUp', 'slide-down': 'menu.rowDown', 'slide-move-to': 'menu.rowMoveTo', 'overview': 'menu.rowOverview', 'slide-time': 'menu.rowTime', 'narration': 'menu.rowNarration', 'slide-advance': 'menu.rowAdvance', 'slide-skip': 'menu.rowSkip', 'slide-backup': 'menu.rowBackup', 'slide-speaker': 'menu.rowSpeaker', 'slide-cues': 'menu.rowCues', 'talk-versions': 'menu.rowTalkVersions', 'talk-version-switch': 'menu.rowTalkVersionSwitch', 'remove-kept-ink-slide': 'menu.rowInkSlide', 'remove-kept-ink': 'menu.rowInkAll', 'translations': 'menu.rowTranslations', 'language-add': 'menu.rowLanguageAdd', 'data-tables': 'menu.rowDataTables',
    'group': 'menu.rowGroup', 'ungroup': 'menu.rowUngroup', 'make-reusable': 'menu.rowMakeReusable', 'update-reusable': 'menu.rowUpdateReusable', 'detach-reusable': 'menu.rowDetachReusable', 'to-front': 'menu.rowToFront', 'layer-forward': 'menu.rowLayerForward', 'layer-back': 'menu.rowLayerBack', 'to-back': 'menu.rowToBack', 'line-up-left': 'menu.rowAlignLeft', 'line-up-centre': 'menu.rowAlignCentre', 'line-up-right': 'menu.rowAlignRight', 'line-up-top': 'menu.rowAlignTop', 'line-up-middle': 'menu.rowAlignMiddle', 'line-up-bottom': 'menu.rowAlignBottom', 'spread-across': 'menu.rowSpreadAcross', 'spread-down': 'menu.rowSpreadDown', 'same-width': 'menu.rowSameWidth', 'same-height': 'menu.rowSameHeight', 'arrange-grid': 'menu.rowGrid', 'flip-x': 'menu.rowFlipX', 'flip-y': 'menu.rowFlipY' };
  const MENU_HINT_LINES = ['review-copy', 'export-clean', 'export-no-presenter', 'export-slides-only', 'show-pack', 'narrated-copy', 'save-one-language'];
  /** Commands only in the menus (not in "find an action" twice). */
  const MENU_ONLY = [
    ['theme-colours', 'cmd.themeColours', '', { action: 'theme-settings' }],   // Format > Look: the theme designer, as the All slides tab's button (not twice in Find an action)
    ['brand-kit', 'cmd.brandKit', '', { action: 'brand-kit' }],   // Theme from a brand… (20h-brand-kit)
    ['make-it-mine', 'cmd.makeItMine', '', { action: 'make-it-mine' }],   // Make it mine… (logo, theme, name and date)
    ['slide-up', 'cmd.slideUp', 'Alt+↑', { action: 'slide-up' }, undefined, 'cmd.slideMoveKeyHint'], ['slide-down', 'cmd.slideDown', 'Alt+↓', { action: 'slide-down' }, undefined, 'cmd.slideMoveKeyHint'],
    ['line-up-left', 'cmd.lineUpLeft', '', { action: 'line-up-left' }, 'align'], ['line-up-right', 'cmd.lineUpRight', '', { action: 'line-up-right' }, 'align'],
    ['line-up-top', 'cmd.lineUpTop', '', { action: 'line-up-top' }, 'align'], ['line-up-bottom', 'cmd.lineUpBottom', '', { action: 'line-up-bottom' }, 'align'],
  ];
  /** Everyday words for settings: a setting whose name or place has the key also answers to these words in "find an
      action" (a basic user types "transparent", not "Opacity"). English only, like the search itself. */
  const SEARCH_WORDS = {
    opacity: 'transparent transparency see through faded', look: 'filter photo effect black white grey gray colour color',
    celebrate: 'confetti party fireworks stars hearts emoji', 'stand out': 'highlight emphasise emphasize important attention pop accent', 'zoom in on it': 'close up magnify enlarge closer camera', 'dim the rest': 'dim darken highlight spotlight focus attention', template: 'layout reuse design master own layout', split: 'typewriter typing word by word letter by letter', confetti: 'celebrate party fireworks stars hearts emoji', shadow: 'drop shadow depth glow', edge: 'border outline stroke line',
    corners: 'rounded radius round corner radius', 'line height': 'line spacing leading', rotate: 'rotation turn tilt angle', 'letter spacing': 'tracking kerning', box: 'background fill card highlight', 'text fill': 'gradient colour color letters outline',
    repeat: 'loop forever endless keep going again infinite', 'speed curve': 'easing ease in out accelerate slow down',
    transition: 'between slides change effect', appear: 'animation entrance build fly in fade in show reveal on click one at a time', speed: 'duration time fast slow',
    easing: 'ease bounce spring smooth', font: 'typeface type letters', rotation: 'rotate turn tilt angle', frame: 'phone browser polaroid device mockup',
    caption: 'subtitle label under', zoom: 'crop enlarge magnify', focus: 'crop position part', 'slow zoom': 'ken burns pan move ken burns pan photo picture slow movement',
    order: 'sequence first later', background: 'wallpaper backdrop colour color image picture', notes: 'speaker notes', comment: 'note remark review feedback question todo', time: 'duration minutes seconds estimate',
    colours: 'color colors palette dark mode light mode night theme', 'slide title': 'rename slide name heading chapter', name: 'rename',
    advance: 'auto play automatic self running timer kiosk loop', skip: 'hide hidden', count: 'number counter odometer roll', link: 'url hyperlink web address',
  };
  /** Everyday words for actions (as SEARCH_WORDS for settings): "new slide" finds Add a slide, "picture" Insert an image. */
  const COMMAND_WORDS = {
    connect: 'connect screens projector second screen share teams zoom audience window confidence monitor teleprompter reading operator overlay phone remote stream deck spotlight devices clicker microphone mic tech check',
    'share-export': 'share export send copy save print pdf email review feedback images audience colleague present elsewhere',
    // (from a findability test of 25 features: the words a beginner tried that found nothing)
    'insert-break': 'break pause coffee countdown timer clock', 'guide-x': 'guide ruler line alignment helper vertical', 'guide-y': 'guide ruler line alignment helper horizontal',
    tips: 'help hints explanations explain text hide show', 'check-deck': 'check errors problems proofread review before presenting mistakes', 'tab-code': 'css javascript js script code html custom developer',
    'export-clean': 'view only read only copy presenter co-presenter notes', 'export-slides-only': 'share send email give audience client copy publish read only final', narration: 'voice voiceover record microphone speak audio talk narrate', 'play-narrated': 'narration voiceover video self running auto play', 'narrated-copy': 'narration voiceover video self running auto share send', 'export-video': 'video movie film mp4 webm record youtube screen recording', 'export-pptx': 'powerpoint pptx microsoft office keynote google slides export save download', 'record-take': 'record yourself camera webcam video take retake loom talk recording', 'export-carousel': 'carousel linkedin instagram social square portrait pdf png post', 'export-thumbnail': 'youtube thumbnail cover picture video title slide photo',  'insert-qr': 'barcode scan phone link', 'insert-code': 'code snippet source program syntax developer javascript python html css json bash csharp typescript', 'insert-formula': 'equation maths math latex mathml fraction wiskunde formule vergelijking mathématiques équation', 'insert-agenda': 'contents toc chapters menu navigation', 'export-transcript': 'subtitles captions transcript vtt srt webvtt translation export talk words',
    'morph-pair': 'morph glide smooth move between slides magic move', 'duplicate-glide': 'glide smooth move between slides magic move',
    'draw-path': 'move along line curve route travel fly path',
    'ai-notes': 'ai notes text paste generate write slides automatic outline gemini copilot', 'ai-translate': 'ai translate translation language dutch french english whole deck automatic',
    'view-outline': 'outline titles points text restructure reorder writer document mode bullets', 'add-slide': 'new slide page', 'slide-name': 'id address url hash link anchor rename web address', 'outline-slides': 'outline markdown paste text bullets import many slides notes word', 'chapter-start': 'chapter section new start divide group', 'duplicate-slide': 'copy slide', 'delete-slide': 'remove slide', 'slide-up': 'move slide earlier reorder', 'slide-down': 'move slide later reorder',
    'insert-image': 'picture photo image logo screenshot', 'insert-video': 'movie film clip', 'insert-sound': 'audio music sound mp3 voice voiceover background music song', 'insert-list': 'bullet points bullets', 'insert-textbox': 'text box write type',
    'insert-chart': 'graph diagram bars', 'insert-table': 'rows columns cells grid spreadsheet data', 'talk-length': 'fit my talk length minutes duration time spread times 10 15 20 shorter version shorten shorter talk leave out chapters time slot too long cut fit in', 'talk-versions': 'shorter version workshop variant route cut leave out chapters', 'translations': 'translate translation slide slides text language languages dutch french', 'new': 'create make start a new talk presentation deck from scratch', 'ready': 'ready to present check clean finish prepare final before the talk', 'rehearse': 'rehearse practise practice run through timing dry run', 'play': 'present presentation slideshow start show run presenter view speaker view presenter mode',
    'free': 'move anywhere size and position aspect ratio dimensions place freely', 'slide-transition': 'transition between slides effect', 'change-layout': 'layout design template arrange slide apply layout to all other layout', 'design-ideas': 'designer design ideas suggestions looks layouts my words make it look good', 'slide-notes': 'speaker notes what to say script talk cue cards presenter', 'slide-time': 'planned time duration minutes seconds',
    'slide-advance': 'auto advance automatic next by itself timer seconds kiosk autoplay auto play loop repeat forever slideshow unattended', 'slide-skip': 'hide hidden skip slide', 'slide-background': 'background picture image wallpaper photo colour color',
    'line-up-top': 'align top side by side align elements to slide', 'line-up-centre': 'center centre horizontally middle of the slide align elements to slide', 'line-up-middle': 'center centre vertically middle of the slide align elements to slide',
    'copy-style': 'format painter copy format formatting look', 'paste-style': 'format painter paste format formatting look', 'lock': 'lock freeze fix in place pin',
    'transition-all': 'same transition every slide all slides', 'animate-quick': 'animation effect spin loader loop forever fly in fly-in on a click appear on click reveal fly in slide in fade in zoom in build paragraph with previous after previous bullets each click', 'tab-animations': 'order of clicks click step clicks sequence order steps timeline what comes first', 'insert-columns': 'two columns 2 columns split text side by side newspaper', 'line-up-left': 'align left side by side align elements to slide', 'group': 'together combine join', 'insert-numbers': 'counter count up number',
     'undo': 'back mistake', 'save': 'store keep autosave auto save draft backup', 'export-pdf': 'print pdf handout paper save as pdf',
    'comment': 'note remark review feedback', 'insert-date': 'date today day', 'tips-again': 'tips hints help again', 'whats-new': 'new news changes updates latest release changelog', 'ai-skill': 'ai assistant claude codex gemini antigravity chatgpt skill plugin agent zip install', 'crop-image': 'cut trim picture', 'delete': 'remove erase', 'find-replace': 'search find text change word everywhere all slides rename swap',
    'overview': 'slide sorter sorter grid all slides thumbnails reorder', 'paste': 'paste plain text without formatting unformatted',
    'align-left': 'align left text alignment', 'align-centre': 'align center centre text alignment middle', 'align-right': 'align right text alignment',
    'list-bullets': 'bullets bulleted list points dots', 'list-numbers': 'numbered list numbering 1 2 3 ordered',
    'insert-slide-number': 'page number slide number numbering footer', 'insert-footer': 'footer bottom text every slide name date',
    'print-handout': 'print handout notes paper speaker notes',
    'print-lines': 'print handout students audience writing lines paper no notes worksheet',
    'shortcuts': 'help keyboard shortcuts keys hotkeys key list', welcome: 'help start tour guide getting started', 'accent': 'accent highlight colour color amber stand out', 'bold': 'bold strong heavy thick fat', 'strikethrough': 'strikethrough strike through line cross out deleted', 'superscript': 'superscript raised power exponent square m2 above', 'subscript': 'subscript lowered chemical co2 below', 'pen-help': 'pen draw drawing highlighter annotate mark ink write on slide presenting',
    'data-tables': 'data table tables numbers spreadsheet excel csv paste shared chart values linked update all slides', 'make-reusable': 'reusable block component symbol master instance keep reuse same everywhere', 'insert-reusable': 'reusable block component instance insert master reuse', 'reusable-blocks': 'reusable blocks components masters instances manage edit master', 'update-reusable': 'update all reusable block instances share changes master', 'detach-reusable': 'detach reusable block instance independent unlink',
    'slide-backup': 'backup extra spare slide hidden appendix only when asked questions',
    'theme-colours': 'theme colours colors fonts palette look',
    'insert-link': 'link hyperlink url website web address internet page button go to slide',
    'check-spelling': 'spelling spell check typos mistakes proofread words dictionary',
    'tab-deck': 'theme colours colors all slides text size bigger larger classroom fonts', 'box-border': 'border edge outline frame line around padding space inside room box',
    'reset-layout': 'reset layout put back original positions undo moves restore tidy',
    'open-shared-copy': 'open shared copy exported edit again fonts icons full editor restore reimport',
    'brand-kit': 'brand logo company colours colors corporate template potx thmx theme from logo huisstijl charte', 'make-it-mine': 'my logo personal brand name date make it mine', 'insert-camera': 'camera webcam video me face bubble live cameo', 'import-office': 'powerpoint pptx word docx office import open convert microsoft', 'import-slides': 'import insert slides from another file presentation reuse old deck copy slides merge combine',
    'caption-smaller': 'subtitles captions live text size smaller font small shrink projector', 'caption-bigger': 'subtitles captions live text size bigger larger font large zoom projector',
    captions: 'subtitles closed captions cc transcript vtt srt accessibility deaf hearing video sound audio words',
    'link-map': 'links broken dead goto jump agenda target missing fix slide buttons chapters version leave',
    'reading-version': 'accessible accessibility screen reader text only plain html read handout transcript outline export',
    'to-front': 'bring to front on top above', 'to-back': 'send to back below behind', 'layer-forward': 'bring forward up', 'layer-back': 'send backward down',
    'keep-ink': 'keep drawings pen highlighter ink annotations lines drawn during the talk save into slides', 'remove-kept-ink': 'remove delete kept drawings pen ink annotations lines clear slides', 'remove-kept-ink-slide': 'remove delete kept drawings pen ink annotations this slide',
    'captions-edit': 'edit captions subtitles transcript fix words timing vtt srt', 'save-pictures': 'pictures images png screenshots export slides as pictures social',
    versions: 'version history earlier older previous restore go back backup autosave auto save draft snapshots revisions',
    fullscreen: 'full screen fullscreen maximise maximize presentation mode f11 hide browser', focus: 'focus mode distraction free zen hide panels clean quiet',
    timeline: 'timeline animation panel keyframes movement track', 'notes-pane': 'speaker notes under the slide script what to say presenter notes pane', 'pin-left': 'pin keep show slide list sidebar thumbnails left panel always', 'pin-right': 'pin keep show settings panel properties sidebar right always',
    history: 'undo history changes list earlier steps version',
    'shrink-file': 'smaller shrink compress optimise optimize reduce size file big heavy pictures photos webp unused video',
    'media-inventory': 'images pictures photos videos sounds media assets files size big heavy smaller duplicates unused replace',
    'spread-across': 'distribute evenly horizontally space equal gaps',
    'spread-down': 'distribute evenly vertically space equal gaps',
    'same-width': 'match size equal width same size',
    'same-height': 'match size equal height same size',
    'zoom-fit': 'fit zoom to fit whole slide reset zoom',
    'select-like': 'select similar same kind all like this',
    'flip-x': 'mirror flip reverse picture',
    'menu-mode': 'all menus full menus simple menus fewer menus more commands advanced beginner basic show everything hide',
  };
  /** The group of each command in "find an action" (the first menu that has it; a command in no menu counts as Edit). */
  const MENU_OF = {};
  MENUS.forEach(([menuId, , rows]) => {
    const walk = items => items.forEach(row => { if (Array.isArray(row)) walk(row[1]); else if (typeof row === 'string' && row !== '-' && !MENU_OF[row]) MENU_OF[row] = menuId; });
    walk(rows);
  });
  /** Round 298: the menu path of a command as people read it in the menu bar ("Slide › Links and data"), from MENUS; '' for a command in no menu. */
  function menuPathOf(id) {
    let found = '';
    const walk = (names, items) => items.forEach(row => { if (found) return; if (Array.isArray(row)) walk(names.concat(ui(row[0])), row[1]); else if (row === id) found = names.join(' \u203a '); });
    MENUS.forEach(([, key, rows]) => walk([ui(key)], rows));
    return found;
  }
  /** Commands that only Share and export, the palette or a key reach: filed where a person looks for them (else they would all sit under Edit). */
  ['export-carousel', 'export-clean', 'export-no-presenter', 'export-pdf', 'export-pptx', 'export-slides-only', 'export-thumbnail', 'export-transcript', 'export-video', 'narrated-copy', 'print-cues', 'print-handout', 'print-lines',
    'reading-version', 'record-take', 'review-copy', 'save-one-language', 'save-pictures', 'show-pack', 'transcripts'].forEach(id => { if (!MENU_OF[id]) MENU_OF[id] = 'file'; });
  ['crop-image', 'replace-image', 'replace-logo'].forEach(id => { if (!MENU_OF[id]) MENU_OF[id] = 'format'; });
  ['slide-in-versions', 'transition-all'].forEach(id => { if (!MENU_OF[id]) MENU_OF[id] = 'slide'; });
  ['stagger'].forEach(id => { if (!MENU_OF[id]) MENU_OF[id] = 'animate'; });
  ['tab-slide'].forEach(id => { if (!MENU_OF[id]) MENU_OF[id] = 'view'; });
  ['play', 'caption-bigger', 'caption-smaller'].forEach(id => { if (!MENU_OF[id]) MENU_OF[id] = 'view'; });   // (presenting and the live captions are about how the talk is seen)
