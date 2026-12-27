//@ Section 17: editor.build, the editor's screen: top bar, slide list, canvas, panel, animation panel, status bar, and the page-wide listeners.
//@ inside: const editor = { ... } (from 17-editor-slides-add)
//@ uses: editor, uiIcon, deck, applyInterfaceTexts, modalWindow, editorCanvas, editorTools, editorLayers, editorTouch, editorForm, editorCommands, editorMotion, editorTimeline, editorCode, runSafely, editorTalkView (from 17-editor-core-editor, 03b-icons, 02-state, 04-texts, 09-controls-modal, 18-editor-canvas, 19-tools-animations-2, 20-editor-extras, 20g-editor-form, 20c-commands-menus, 20b-editor-motion, 20d-editor-timeline, 20e-editor-code, 03-helpers, 20f-editor-touch-start, 17-editor-routes-view)
//@ where: editor-only
    /* ---- Screen ---- */
    /** Builds the editor's screen once (the first time it opens) and sets up its parts and listeners. */
    build() {
      const element = this.element = document.createElement('div');
      element.className = 'editor';
      element.setAttribute('lang', 'en');   // (the editor speaks English whatever the slides' language: a screen reader reads it with an English voice)
      element.innerHTML = this.topBarHtml() + this.docksHtml() + this.timelineHtml() + this.bottomHtml() +
        '<div class="editor-dialog" aria-labelledby="editorDialogTitle" hidden><div class="editor-dialog-card"><div class="editor-dialog-head"><span class="editor-dialog-icon" aria-hidden="true" hidden></span><h2 id="editorDialogTitle" data-ui="editor.chooseTemplate"></h2>' +
          '<button data-action="close-dialog" class="is-close" data-ui-aria-label="editor.cancel" data-ui-title="editor.cancel">' + uiIcon('close') + '</button>' +
          '<button data-action="close-dialog" class="is-close editor-dialog-x" data-ui-aria-label="editor.closeButton" data-ui-title="editor.closeButton" hidden>' + uiIcon('close') + '</button></div><div class="editor-template-grid"></div></div></div>';
      deck.insertBefore(element, deck.querySelector(':scope > .toast'));   // before the toast, so the toast rules for the compact editor (~ .toast) match
      // state classes instead of :has() on big containers (that cost a style pass over the whole editor on every typed letter): has-dialog (openDialog), has-textbar (the text bar), has-menu here
      new MutationObserver(records => { if (records.some(record => record.type === 'attributes' ? record.target.matches('.editor-menu') : [...record.addedNodes, ...record.removedNodes].some(node => node.matches && node.matches('.editor-menu')))) deck.classList.toggle('has-menu', !!deck.querySelector('.editor-menu:not([hidden])')); }).observe(deck, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
      applyInterfaceTexts(element);
      modalWindow.wire(element.querySelector('.editor-dialog'));
      this.listenToClicks(element);
      this.setUpSlideList();
      editorCanvas.setUp(element);
      editorTools.setUp();
      editorLayers.setUp();
      editorTouch.setUp();   // tablets and phones: gestures, drawers, the keyboard (section 20f; before the docks' layout)
      editorForm.setUp();   // the form view (section 20g)
      editorCommands.setUp();   // the menu bar, the docks, the status bar (section 20c)
      editorMotion.setUp();   // Draw a path (section 20b)
      editorTimeline.setUp();   // the animation panel (section 20d)
      editorNotesPane.setUp(element);   // the speaker notes under the slide (round 250, section 20f)
      editorCode.setUp();   // the Code tab (section 20e)
      this.listenToFields(element);
      this.keepDraftOnLeave();
    },
    /** The buttons of the screen run their action; a tab of the panel opens it; the keyboard is noted for the panel. */
    listenToClicks(element) {
      element.addEventListener('click', event => {
        const button = event.target.closest('button[data-action]');
        // blur after a click: the element keys work right away; pressed with the keyboard (Enter, Space: no click count) it keeps the keyboard
        const tooSoon = button && button.dataset.action === 'add-template' && (event.detail > 1 || (event.detail && performance.now() - (this.dialogOpenedAt || 0) < 400));   // (the second click of a double-click on a card that opened this window is not a choice)
        if (button && element.contains(button) && !tooSoon) { if (event.detail) button.blur(); this.runAction(button.dataset.action, button); }
        const checkRow = !button && event.target.closest('.editor-check-item[data-check-go]');   // (Check my slides: a press anywhere on a row, not only its Go button, goes to that slide)
        if (checkRow && element.contains(checkRow) && !event.target.closest('a, input, select, textarea') && !(window.getSelection() && window.getSelection().toString())) editorTools.checkGo(Number(checkRow.dataset.checkGo));
        const tab = event.target.closest('.editor-tabs button[data-tab]');
        if (tab) { if (event.detail) tab.blur(); this.panelTab = tab.dataset.tab; this.renderPanel(); }
      });
      // (the panel's tabs: ← → go along them, one shared handler for every tab row, 03-helpers.js)
      element.addEventListener('keydown', event => { this.byKeyboard = true; this.tabStep = event.key === 'Tab' ? (event.shiftKey ? -1 : 1) : 0; if (event.key === 'Tab' || event.key === 'F6') this.keyTravel = true; else if (event.key === 'Escape') this.keyTravel = false; }, true);   // (before any part's own key handler redraws the panel: the keyboard keeps its place)
    },
    /** The panel's fields and section headings: a typed field keeps its own Ctrl+Z, a change goes in, a heading folds its section. */
    listenToFields(element) {
      // the name field of "+ Save as style" (section 20): Cancel keeps the keyboard in it (its change would save the name);
      // Esc, or leaving it empty, closes it
      element.addEventListener('mousedown', event => { if (event.target.closest('[data-action="text-style-cancel"]') || (event.target.closest('.editor-bar [data-action="undo"]') && document.activeElement && document.activeElement.isContentEditable)) event.preventDefault(); });   // (Undo keeps the typing where it is: a new empty point is undone, not deleted first)
      document.addEventListener('focusout', event => { if (!event.relatedTarget && !focusReturn.byPointer && this.isOpen()) this.keysBackToSlide(); });   // (round 302: a window or bar closed by a key leaves the keyboard nowhere: the slide area takes it)
      element.addEventListener('focusout', event => {
        if (!event.target.matches('[data-tool-field="newTextStyle"]') || event.target.value.trim()) return;
        setTimeout(() => {
          if (!editorLayers.namingStyle) return;
          editorLayers.namingStyle = false;
          if (!element.querySelector('.editor-panel-body').contains(document.activeElement)) this.renderPanel();   // (another field you went to keeps its place)
        }, 0);
      });
      element.addEventListener('pointerdown', event => {
        this.escapeAt = 0; this.byKeyboard = false; this.keyTravel = false;   // (a click ends "press Esc again" and the keyboard's travel with Tab and F6)
        this.pointedField = event.target.closest('input, textarea, select');
        this.holdPanel = event.button === 0 && this.fieldsTyped.has(document.activeElement) && !!event.target.closest('.editor-panel-body');   // (typed, then a click: the panel is drawn again after the click, not under it)
      }, true);
      ['pointerup', 'pointercancel'].forEach(type => window.addEventListener(type, () => { if (this.holdPanel) setTimeout(() => { this.holdPanel = false; this.renderPanel(); }); }, true));
      // a field typed in since it got the keyboard or since its value went in: Ctrl+Z undoes its own typing (fieldUndoesItself)
      element.addEventListener('input', event => { if (event.target.matches('input, textarea')) this.fieldsTyped.add(event.target); }, true);
      element.addEventListener('beforeinput', event => noteTypingStart(event.target), true);   // (round 247: where a typing step begins, so Ctrl+Z puts the caret back there)
      ['change', 'focusin'].forEach(type => element.addEventListener(type, event => this.fieldsTyped.delete(event.target), true));
      element.querySelector('.editor-panel-body').addEventListener('change', event => this.onPanelChange(event));
      // a section's heading folds or opens it (a click, or Enter / Space on it)
      element.querySelector('.editor-panel-body').addEventListener('click', event => {
        const head = event.target.closest('.editor-section-head');
        if (head) this.toggleSection(head);
      });
      element.querySelector('.editor-panel-body').addEventListener('keydown', event => {
        const head = event.target.closest('.editor-section-head');
        if (head && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); event.stopPropagation(); this.toggleSection(head); }
      });
    },
    /** Leaving, reloading or hiding the page writes the draft first, and asks before unsaved changes are lost. */
    keepDraftOnLeave() {
      // leaving or reloading the page: a draft not written yet starts now; while it is still being written (the page
      // would end before the browser database finishes) the browser asks "Leave site?", also with the editor closed.
      // With the editor open and changes unsaved it always asks; with it closed a written draft keeps the changes.
      window.addEventListener('beforeunload', event => {
        runSafely('outline', () => editorOutline.flush());
        runSafely('typing', () => editorCanvas.finishTyping());   // (words typed in the last 400 ms are written back first, so the draft and the question see them)
        if (this.draftPending) this.flushDraft();
        const writing = this.draftWrites > 0;
        const recording = editorNarration.state !== 'idle' || editorNarration.taking;   // (a take not yet on its slide is nowhere else)
        if (recording || writing || (this.dirty && (this.isOpen() || this.draftFailed))) { event.preventDefault(); event.returnValue = ''; }
      });
      // the page is hidden or left (another tab, the window closed): the latest change goes into the draft at once
      const draftNow = () => { if (this.draftPending) this.flushDraft(); };
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { runSafely('typing', () => { if (editorCanvas.typingRecorded) editorCanvas.writeBack(); }); draftNow(); } });   // (hidden: the typed words are written, typing goes on)
      window.addEventListener('pagehide', () => { runSafely('outline', () => editorOutline.flush()); runSafely('typing', () => editorCanvas.finishTyping()); draftNow(); });
    },
    /** The top bar: menus, Undo and Redo, Insert, Find, the language, Play, Save and Close. */
    topBarHtml() {
      return '<header class="editor-bar">' +
          '<button class="editor-compact-button editor-compact-slides" data-action="touch-slides" aria-pressed="false" data-ui-title="editor.touchSlidesTooltip"><span aria-hidden="true">' + uiIcon('panel') + '</span><span class="editor-compact-label" data-ui="editor.touchSlides"></span></button>' +   // tablets and phones (20f)
          '<b class="editor-title" data-ui="editor.title"></b>' +
          '<nav class="editor-menubar" role="menubar" data-ui-aria-label="editor.menubar"></nav>' +   // filled by section 20c
          '<span class="editor-bar-group is-history">' +
            '<button data-action="undo" data-ui-title="editor.undoTooltip">' + uiIcon('undo') + '<span class="bar-label" data-ui="toast.undoAction"></span></button>' +
            '<button data-action="redo" data-ui-title="editor.redoTooltip">' + uiIcon('redo') + '<span class="bar-label" data-ui="editor.redo"></span></button>' +
            '<button class="editor-history-button" data-action="history" aria-expanded="false" data-ui-title="editor.historyTooltip" data-ui-aria-label="editor.historyTooltip">' + uiIcon('history') + '</button>' +   // (after Redo: the list of steps, never between the two arrows)
          '</span><span class="editor-bar-group">' +
            '<button class="editor-bar-slide" data-action="bar-new-slide" data-ui-title="editor.addSlideTooltip">' + uiIcon('plus') + '<span class="bar-label" data-ui="editor.addSlideNew"></span></button>' +   // (round 318: only while the slide list, with its own New slide, is folded to its tab)
            '<button class="editor-insert-button" data-action="insert-menu" data-ui-title="editor.insertMenuTooltip">' + uiIcon('shapes') + '<span class="bar-label" data-ui="editor.insertMenu"></span></button>' +
            '<button class="editor-find-button" data-action="command-palette" data-ui-title="editor.findButtonTooltip">' + uiIcon('search') + '<span class="bar-label" data-ui="editor.findButton"></span></button>' +
          '</span><span class="editor-bar-group editor-lang-group"><button class="editor-lang-button" data-action="language-menu" aria-haspopup="menu"><i class="lang-chip" aria-hidden="true"></i><span class="lang-name"></span></button></span>' +   // the language of the slides
          '<span class="editor-bar-group editor-version-group" hidden><button class="editor-version-button" data-action="version-menu" aria-haspopup="menu">' + uiIcon('route') + '<span class="version-word" data-ui="route.label" aria-hidden="true"></span><span class="version-name"></span><span class="version-hidden" aria-hidden="true" hidden>' + uiIcon('eyeOff') + '</span></button></span>' +   // (round 304: the talk version you work in, only with versions: editorTalkView; round 305: "Version" before its name on a wide screen, an eye when left-out slides are hidden)
          '<span class="editor-bar-spacer"></span>' +
          '<span class="editor-bar-group">' +
            '<button data-action="play" data-ui-title="editor.playTooltip">' + uiIcon('play') + '<span class="bar-label" data-ui="editor.play"></span></button>' +
            '<button class="editor-present-more" data-action="present-menu" aria-haspopup="menu" aria-expanded="false" data-ui-title="editor.presentMenuTooltip" data-ui-aria-label="editor.presentMenu">' + uiIcon('chevron', 'is-down') + '</button>' +   // (round 250: the other ways to present and the room's tools)
            '<button class="is-primary" data-action="save" data-ui-title="editor.saveTooltip">' + uiIcon('save') + '<span class="bar-label" data-ui="editor.save"></span></button>' +
            '<button data-action="close" data-ui-title="editor.close">' + uiIcon('close') + '<span class="bar-label" data-ui="editor.close"></span></button>' +
            '<button class="editor-compact-button editor-more-button" data-action="touch-more" aria-haspopup="menu" data-ui-title="editor.touchMore" data-ui-aria-label="editor.touchMore"><span class="editor-more-dots" aria-hidden="true">' + uiIcon('more') + '</span><span class="editor-more-menu-icon" aria-hidden="true">' + uiIcon('menu') + '</span><span class="editor-compact-label editor-more-menu-icon" data-ui="editor.menuButton"></span></button>' +   // tablets and phones (20f)
            '<button class="editor-compact-button editor-compact-panel" data-action="touch-panel" aria-pressed="false" data-ui-title="editor.touchPanelTooltip"><span aria-hidden="true">' + uiIcon('sliders') + '</span><span class="editor-compact-label" data-ui="editor.touchPanel"></span></button>' +
          '</span>' +
        '</header>';
    },
    /** The slide list (left dock), the canvas and the panel (right dock). */
    docksHtml() {
      return '<button class="editor-edge-tab is-left" data-dock="left" data-ui-title="editor.dockSlidesTooltip"><span data-ui="editor.dockSlides"></span></button>' +
        '<button class="editor-edge-tab is-right" data-dock="right" data-ui-title="editor.dockPanelTooltip"><span data-ui="editor.dockPanel"></span></button>' +
        '<nav class="editor-slides editor-dock" data-dock="left" data-ui-aria-label="editor.slides">' +
          '<div class="editor-dock-head"><b data-ui="editor.dockSlides"></b><span class="editor-dock-tools"><button class="editor-dock-more" data-action="touch-slide-more" aria-haspopup="menu" data-ui-title="editor.slideMoreTooltip" data-ui-aria-label="editor.slideActionsGroup">' + uiIcon('more') + '</button>' +   // (round 253: the slide's actions are one ⋯ menu, also on the ⋯ of each slide under the pointer)
            '<button class="editor-pin" data-action="pin-left" data-ui-title="editor.pinSlidesTooltip" data-ui-aria-label="editor.pinSlidesTooltip" aria-pressed="false">' + uiIcon('pin') + '</button>' +
            '<button class="editor-compact-button editor-dock-close" data-action="touch-close-dock" data-ui-title="editor.touchCloseDock" data-ui-aria-label="editor.touchCloseDock">' + uiIcon('close') + '</button></span></div>' +
          '<ol class="editor-slide-list" role="listbox" aria-multiselectable="true" data-ui-aria-label="editor.slides"></ol>' +
          '<div class="editor-slide-actions">' +
            '<button class="is-primary editor-add-slide" data-action="add-slide" data-ui-title="editor.addSlideTooltip">' + uiIcon('plus') + '<span data-ui="editor.addSlideNew"></span></button>' +
            '<button class="editor-slide-more" data-action="touch-slide-more" aria-haspopup="menu" data-ui-title="editor.slideMoreTooltip">' + uiIcon('more') + '<span data-ui="editor.touchMoreWord"></span></button>' +   // (a tablet's drawer: the labelled ⋯ under the list)
          '</div>' +
        '</nav>' +
        '<main class="editor-canvas" data-ui-aria-label="editor.regionSlide"><div class="editor-canvas-scroll" role="region" tabindex="-1" data-ui-aria-label="editor.regionSlideScroll"><div class="editor-stage-box"><div class="editor-stage still-slide"></div></div></div></main>' +
        '<aside class="editor-panel editor-dock" data-dock="right" data-ui-aria-label="editor.dockPanel">' +
          '<div class="editor-dock-head"><b data-ui="editor.dockPanel"></b><span class="editor-dock-tools"><button class="editor-tips-toggle" data-action="toggle-tips" aria-pressed="false" data-ui="editor.tips" data-ui-title="editor.tipsTooltip"></button>' +
            '<button class="editor-pin" data-action="pin-right" data-ui-title="editor.pinPanelTooltip" data-ui-aria-label="editor.pinPanelTooltip" aria-pressed="false">' + uiIcon('pin') + '</button>' +
            '<button class="editor-compact-button editor-dock-close" data-action="touch-close-dock" data-ui-title="editor.touchCloseDock" data-ui-aria-label="editor.touchCloseDock">' + uiIcon('close') + '</button></span></div>' +
          '<div class="editor-tabs" role="tablist" data-ui-aria-label="editor.tabsLabel">' +
            '<button role="tab" data-tab="element" data-ui-title="editor.tabElement">' + uiIcon('element') + '<span class="tab-label" data-ui="editor.tabElement"></span></button>' +
            '<button role="tab" data-tab="layers" data-ui-title="editor.tabLayers">' + uiIcon('layers') + '<span class="tab-label" data-ui="editor.tabLayers"></span></button>' +
            '<button role="tab" data-tab="animations" data-ui-title="editor.tabAnimations">' + uiIcon('animations') + '<span class="tab-label" data-ui="editor.tabAnimations"></span></button>' +
            '<button role="tab" data-tab="slide" data-ui-title="editor.tabSlide">' + uiIcon('slide') + '<span class="tab-label" data-ui="editor.tabSlide"></span></button>' +
            '<button role="tab" data-tab="deck" data-ui-title="editor.tabDeckTooltip">' + uiIcon('presentation') + '<span class="tab-label" data-ui="editor.tabDeck"></span></button>' +
            '<button role="tab" data-tab="comments" data-ui-title="editor.tabComments">' + uiIcon('comment') + '<span class="tab-label" data-ui="editor.tabComments"></span></button>' +
            '<button role="tab" data-tab="code" data-ui-title="editor.tabCodeTooltip">' + uiIcon('code') + '<span class="tab-label" data-ui="editor.tabCode"></span></button>' +
          '</div>' +
          '<div class="editor-panel-body" role="tabpanel"></div>' +
        '</aside>';
    },
    /** The animation panel under the slide (section 20d). */
    timelineHtml() {
      return '<section class="editor-timeline" tabindex="-1" data-ui-aria-label="editor.tlTitle">' +   // the animation panel (section 20d)
          '<div class="timeline-resize" data-ui-title="editor.tlResize"></div>' +
          '<header class="timeline-head"><span class="tl-title" data-ui-title="editor.tlTitle">' + uiIcon('timeline') + '</span>' +
            '<span class="tl-transport"><button data-tl="play" data-ui-title="editor.playSlide" data-ui-aria-label="editor.playSlide">' + uiIcon('play') + '</button>' +
            '<button data-tl="stop" disabled data-ui-title="editor.playStopTooltip" data-ui-aria-label="editor.playStop">' + uiIcon('stop') + '</button>' +
            '<output class="tl-time" aria-hidden="true">0.00 s</output></span>' +
            '<span class="timeline-sections"></span><span class="editor-bar-spacer"></span>' +
            '<button data-tl="key-here" data-ui-title="editor.tlKeyHereTooltip">' + uiIcon('diamond') + '<span data-ui="editor.tlKeyHere"></span></button>' +
            '<button data-tl="graph" aria-pressed="false" data-ui-title="editor.tlGraphTooltip">' + uiIcon('spline') + '<span data-ui="editor.tlGraph"></span></button>' +
            '<button data-tl="ease" data-ui="editor.tlEase" data-ui-title="editor.tlEaseTooltip"></button>' +
            '<span class="tl-zoom"><button data-tl="zoom-out" data-ui-title="editor.tlZoomOut" data-ui-aria-label="editor.tlZoomOut">' + uiIcon('minus') + '</button>' +
            '<button data-tl="zoom-fit" data-ui="editor.tlFit" data-ui-title="editor.tlFitTooltip"></button>' +
            '<button data-tl="zoom-in" data-ui-title="editor.tlZoomIn" data-ui-aria-label="editor.tlZoomIn">' + uiIcon('plus') + '</button></span>' +
            '<button data-tl="close" data-ui-title="editor.tlHide" data-ui-aria-label="editor.tlHide">' + uiIcon('close') + '</button></header>' +
          '<div class="timeline-body"></div><div class="tl-readout" hidden></div>' +
        '</section>';
    },
    /** The room under the slide on an upright tablet, and the status bar. */
    bottomHtml() {
      return '<div class="editor-bottom"><div class="editor-bottom-bar"><p class="editor-bottom-hint" data-ui="editor.bottomBarHint"></p></div>' +   // an upright tablet: the selection's controls and the slides in the room under the slide (js 20f editorFilmstrip)
          '<ul class="editor-filmstrip" role="list" data-ui-aria-label="editor.filmstrip"></ul></div>' +
        '<footer class="editor-statusbar">' +   // save state · slide n / m · the selection · zoom, grid, snap
          '<span class="editor-status" aria-live="polite"><span class="status-long"></span><span class="status-short"></span></span><span class="editor-file">' + uiIcon('file') + '<span></span></span>' +
          '<span class="status-slide"></span><span class="status-selection"></span><span class="status-overflow" role="button" tabindex="0" hidden></span>' +
          '<button class="editor-view-toggle editor-strip-toggle" data-action="toggle-filmstrip" aria-pressed="true" data-ui-title="editor.stripToggleTooltip">' + uiIcon('slide') + '<span data-ui="editor.stripToggle"></span></button>' +   // (an upright tablet only)
          '<button class="editor-form-switch" data-form="toggle" aria-pressed="false" data-ui-title="editor.formSwitchTooltip"></button>' +   // the form view (section 20g)
          '<span class="editor-zoom"><span class="status-group" role="group" data-ui-aria-label="editor.zoomGroup"><button data-action="zoom-out" data-ui-title="editor.zoomOut" data-ui-aria-label="editor.zoomOut">' + uiIcon('minus') + '</button>' +
          '<button class="editor-zoom-level" data-action="zoom-fit" data-ui-title="editor.zoomFit">100%</button>' +
          '<button data-action="zoom-in" data-ui-title="editor.zoomIn" data-ui-aria-label="editor.zoomIn">' + uiIcon('plus') + '</button></span>' +
          '<span class="status-group status-view" role="group" data-ui-aria-label="editor.viewGroup">' +
          '<button class="editor-view-toggle" data-action="view-grid" aria-pressed="false" data-ui-title="editor.gridTooltip" data-ui-aria-label="editor.grid">' + uiIcon('grid') + '</button>' +
          '<button class="editor-view-toggle" data-action="view-snap" aria-pressed="true" data-ui-title="editor.snapTooltip" data-ui-aria-label="editor.snap">' + uiIcon('snap') + '</button>' +
          '</span>' +   // (guides: View › Guides, round 253; two look-alike icons here only repeated it)
          '<span class="status-group status-view" role="group" data-ui-aria-label="editor.tlTitle"><button class="editor-view-toggle" data-action="view-timeline" aria-pressed="true" data-ui-title="editor.tlToggleTooltip" data-ui-aria-label="editor.tlTitle">' + uiIcon('timeline') + '</button></span></span>' +
        '</footer>';
    },
