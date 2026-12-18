//@ Section 17: aiAssistant, the on-device AI assistant (AI › AI assistant…) as a docked panel, first part: its state, the scope chip and what it looked at, the parts a phone sheet covers, the model line, the panel (build, resizer, chips, open, close, the download question, Stop; the point-and-ask bar is in 17-editor-ai-assistant-point). Asking is in 17-editor-ai-assistant-ask, Apply and the change list in 17-editor-ai-assistant-apply.
//@ uses: aiDlModel, aiLocalSize, SHARE_CARDS, editorShare, onDeviceAI, aiFailedText, aiOptionsFor, aiBaseLanguage, aiWriting, aiRangeAt, aiDeck, outlineSlides, themeLibrary, editor, editorCanvas, editorTools, editorLanguages, editorRoutes, translationMarks, machineTranslation, deckLanguages, slideWordsHtml, motion, playAgain, isTabStop, uiIcon, escapeHtml, ui, showToast, countText, runSafely, LANGUAGE_NAMES, aiParseJson, aiReviewSheet, aiWordCount, aiModelInfoOf, AI_LANGUAGE_ENGLISH, editorCommands, MENUS, MENU_OF, COMMAND_WORDS, aiActionsFor, aiAsksNewSlide, aiRequestLanguage, aiIsQuestion, aiWantsIdeas, aiWantsShorter, aiWantsEvery, aiKeepsLength, aiAsksTiming, aiTotalSeconds, aiScaleTimes, aiAnswerLines, aiHelpItems, aiCapLengths, aiPlansTalk, aiRangeAt, CONFIG, deckLanguages, localAI (from 17-editor-ai-requests, 17-editor-ai, 17-editor-ai-writing, 17-editor-ai-deck, 17-editor-outline-pictures, 13-themes, 17-editor-core-editor, 17-editor-core, 18-editor-canvas, 19-tools-animations-2, 03-helpers, 04-texts, 03c-interface, 04b-languages, 20c-commands-menu-table, 16-model-helpers, 17-editor-ai-text, 17-editor-languages, 17-editor-routes, 17-editor-translate-run, 05-sync, 03b-icons, 17-editor-ai-local, 20c-commands-menus, 01-config, 17-editor-ai-review-sheet, 17-editor-ai-download)
//@ where: editor-only
  /** Round 295: whether the last model check of this browser found no model set up (the panel then opens with the instant chips, no "Checking…"). */
  const AI_NO_MODEL_KEY = 'presentation-editor.ai-no-model';
  const aiAssistant = {
    askId: 0,          // the number of the newest ask (an older one that ends later leaves the buttons alone)
    listening: false,  // the model-state listener is added once
    appliedStep: null, // the undo step Apply made (the change list follows it through Ctrl+Z and Redo)
    finalOf: new WeakMap(),   // an undo step that left both the history and the redo list -> whether it stayed done (it never comes back)
    base: null,        // { key, provider, session, layouts } the session that holds the guide (cloned for each request)
    controller: null,
    request: '',
    lastAsked: '',   // the request asked last (its Understood as line is in the conversation: the live line stays away)
    chosenScope: null, // the scope the person picked on the chip (null: it follows the selection and the words)
    result: null,      // { actions, rejected, message, ctx } the proposal not applied yet
    applied: [],       // the changes the last Apply made: [{ kind, slide, title, text, path, undone, ... }]
    appliedSkipped: 0,   // the changes the last Apply left alone (their text was edited meanwhile)
    panel: null,       // the docked panel (made once)
    opener: null,      // what had the keyboard before the panel opened
    watching: null,    // the page events that follow the slide and the selection while the panel is open (listen)
    pick: null,        // the selection as model elements: { scene, elements, count, label }
    signature: '',     // what the scope chip last showed
    modelAsk: 0,       // the newest read of the model line
    helpItems: null,   // the menu bar's commands with their place, for questions (made once)

    /* ---- What it works on (the scope chip) and what it looked at ---- */
    /** The slide in the model with this name, or null. */
    sceneNamed(name) { return editor.modelScenes().find(scene => scene.getAttribute('data-name') === name) || null; },
    /** What is selected on the slide, as model elements: { scene, elements (the picked element), count (texts in it), label } or null (nothing with words). */
    readPick() {
      const scene = editor.selected;
      if (!scene || !editorCanvas.scene) return null;
      let from = null;
      try { const target = aiWriting.textTarget(); from = target ? target.host : editorCanvas.selected; } catch (error) { from = editorCanvas.selected; }
      let twin = null;
      for (let node = from; node && node !== editorCanvas.scene && !twin; node = node.parentElement) twin = editorTools.modelTwinOf(node, editorCanvas.scene, scene);
      if (!twin) return null;
      const texts = this.textsOf(scene).filter(element => element === twin || twin.contains(element) || element.contains(twin));   // (a click on the words inside a point picks that point)
      if (!texts.length) return null;
      const first = this.wordsOf(texts[0], this.shownCode()).replace(/\s+/g, ' ').trim();
      return { scene, elements: [twin], count: texts.length, quoted: texts.length === 1, label: texts.length === 1 ? '“' + (first.length > 40 ? first.slice(0, 38) + '…' : first) + '”' : countText(texts.length, 'ai.lookedTextsOne', 'ai.lookedTexts') };
    },
    /** The scope in use now (the chip's choice, else automatic). */
    scopeNow() { return aiChooseScope(this.chosenScope, !!this.pick, this.panel ? this.panel.querySelector('textarea').value : this.request); },
    /** The panel's scope chip, the "looked at" line and the quick-start chips follow the slide and the selection (called every moment the panel is open). */
    refresh() {
      const panel = this.panel;
      if (!panel || panel.hidden) return;
      if (!editor.isOpen() || !panel.isConnected) { this.close(true); return; }
      this.followHistory();
      this.coverBehind();
      const inside = panel.contains(document.activeElement);
      if (!inside || !this.pick || this.pick.scene !== editor.selected) this.pick = this.readPick();
      this.drawPoint();
      const scope = this.result && this.result.scope || this.scopeNow(), select = panel.querySelector('.ai-scope-select'), scene = editor.selected;
      const name = scene ? editorLanguages.headingOf(scene) || editorLanguages.titleOf(scene) || scene.getAttribute('data-name') : '', number = scene ? editor.modelScenes().indexOf(scene) + 1 : 0;   // (the slide's own heading and number: the slides of a chapter share a title)
      const looked = scope === 'selection' && this.pick ? aiFillHtml('ai.lookedSelection', { name, number, what: this.pick.label }, this.pick.quoted ? ['name', 'what'] : ['name']) : scope === 'deck' ? aiFillHtml('ai.lookedDeck', { count: editor.modelScenes().length }, []) : aiFillHtml('ai.lookedSlide', { name, number }, ['name']);
      const several = aiShownAfterHide(editor.modelScenes(), []) > 1;
      if (this.noModel && several !== this.chipsSeveral) { this.chipsSeveral = several; this.drawChips(); }   // (round 295: Hide this slide only while another slide stays in the talk)
      const key = [scope, !!this.pick, looked].join('|');
      if (key === this.signature) return;
      this.signature = key;
      select.querySelector('[value="selection"]').disabled = !this.pick;
      select.value = scope;
      panel.querySelector('.ai-looked').innerHTML = looked;
    },

    /** On a phone the panel is a bottom sheet over the slide area: the parts it covers take no keyboard or touch while it is open (inert); `off` gives them back. */
    coverBehind(off) {
      const box = !off && this.isOpen() && editor.element && editor.element.matches('.is-sheet, .is-narrow') ? this.panel.getBoundingClientRect() : null;
      if (!editor.element) return;
      editor.element.querySelectorAll(':scope > :is(.editor-canvas, .editor-form, .editor-timeline, .editor-bottom)').forEach(part => {
        const rect = box ? part.getBoundingClientRect() : null;
        const covered = !!rect && rect.height > 0 && rect.bottom > box.top && rect.top < box.bottom;
        if (covered && !part.inert) { part.inert = true; part.setAttribute('data-ai-inert', ''); }
        else if (!covered && part.hasAttribute('data-ai-inert')) { part.inert = false; part.removeAttribute('data-ai-inert'); }
      });
    },

    /* ---- The model: name, device and state ---- */
    /** The model line: onDeviceAI.modelInfo() when the engine has it, else the browser's own model and its availability. */
    async readModel() {
      if (typeof onDeviceAI.modelInfo === 'function') {
        let info = null;
        try { info = onDeviceAI.modelInfo(); } catch (error) { /* the line says the browser's own model */ }
        if (info && info.provider === 'builtin' && info.state === 'unavailable' && onDeviceAI.language() !== 'en' && (await onDeviceAI.check('prompt', 'en')) === 'available') info = Object.assign({}, info, { state: 'ready', reason: null });   // (no model for the slides' language: the assistant asks it in English: languageOf)
        if (info) return info;
      }
      let word = 'unknown';
      try { word = await onDeviceAI.check('prompt', onDeviceAI.language()); } catch (error) { word = 'unavailable'; }
      return { provider: 'builtin', name: ui('ai.modelBuiltin'), device: null, state: aiStateOfAvailability(word), progress: null, reason: null };
    },
    /** Draws the model line: its name, GPU or CPU, its state in words, a progress bar while it downloads. */
    async drawModel() {
      const panel = this.panel;
      if (!panel || panel.hidden) return;
      const asked = ++this.modelAsk, info = await this.readModel();
      if (asked !== this.modelAsk || !panel.isConnected) return;
      const line = aiModelLine(info), busy = !!this.controller && line.state === 'ready';
      this.modelState = info.state;   // (round 293: the live "Understood as" says what Ask does with the model as it is)
      const state = busy ? 'busy' : line.state;
      const words = { ready: 'ai.modelReady', downloading: 'ai.modelDownloading', loading: 'ai.modelLoading', warming: 'ai.modelWarming', busy: 'ai.modelBusy', unavailable: 'ai.modelUnavailable', 'not-set-up': 'ai.modelNotSetUp' }[state];
      panel.querySelector('.ai-model-name').textContent = line.name || ui('ai.modelBuiltin');
      const device = panel.querySelector('.ai-model-device');
      device.textContent = line.device; device.hidden = !line.device;
      const checking = state === 'loading' && line.reason === ui('ai.modelChecking');   // (the availability question is not answered yet: not "Loading the model")
      const stateElement = panel.querySelector('.ai-model-state');
      stateElement.className = 'ai-model-state is-' + state;
      const said = ui(checking ? 'ai.modelChecking' : state === 'ready' && info.provider === 'local' && !info.device ? 'ai.modelReadyToLoad' : words);   // (the local model's files are kept but it is not in memory yet)
      if (stateElement.textContent !== said) stateElement.textContent = said;   // (the live region speaks a change of state, not each percent)
      const bar = panel.querySelector('.ai-model-bar');
      const measured = line.percent !== null && (state === 'downloading' || state === 'warming');
      bar.hidden = !(measured || (state === 'loading' && !checking));
      if (measured) bar.value = line.percent / 100; else bar.removeAttribute('value');   // (loading: a bar that moves without a share)
      const reason = panel.querySelector('.ai-model-reason');
      reason.textContent = line.reason && state !== 'ready' && !checking ? line.reason : ''; reason.hidden = !reason.textContent;
      const setup = panel.querySelector('.ai-model-setup');   // (not set up: a button to the On-device AI window, not words about a menu)
      setup.hidden = state !== 'not-set-up';
      if (!checking) storage.write(AI_NO_MODEL_KEY, state === 'not-set-up');   // (round 295: the next panel opens in its final state at once)
      const bare = state === 'not-set-up' || (checking && storage.read(AI_NO_MODEL_KEY) === true);   // (round 260: no model set up: instant commands first, the model card shrinks to one line until a request needs it; round 295: while the check runs, as it ended last time)
      if (bare !== !!this.noModel) { this.noModel = bare; this.drawChips(); panel.querySelector('textarea').placeholder = ui(bare ? 'ai.assistantPlaceholderInstant' : 'ai.assistantPlaceholder'); }
      panel.classList.toggle('is-no-model', bare); panel.querySelector('.ai-model-instant').hidden = !bare;
      if (!bare) panel.classList.remove('is-model-wanted');
    },

    /* ---- The docked panel ---- */
    /** The panel's box: model line, scope chip, what it looked at, the empty state with quick-start chips, the log, the changes and the ask field. */
    build() {
      const panel = this.panel = document.createElement('aside');
      panel.className = 'editor-assistant is-fresh';   // (round 255: until the first question: editor-ai.css)
      panel.hidden = true;
      panel.tabIndex = -1;
      panel.setAttribute('role', 'region');
      panel.setAttribute('aria-labelledby', 'aiAssistantTitle');
      panel.innerHTML = '<div class="ai-resize" role="separator" aria-orientation="vertical" tabindex="0" aria-label="' + escapeHtml(ui('ai.resize')) + '" aria-valuemin="280" aria-valuemax="640"></div>' +
        '<header class="ai-head"><h2 id="aiAssistantTitle" class="ai-title">' + uiIcon('star') + escapeHtml(ui('ai.assistantTitle')) + '</h2><span class="ai-head-buttons">' +
        '<span class="ai-width-pair" role="group" aria-label="' + escapeHtml(ui('ai.widthGroup')) + '"><button type="button" class="ai-width" data-ai="wider" aria-label="' + escapeHtml(ui('ai.wider')) + '" title="' + escapeHtml(ui('ai.wider')) + '">' + uiIcon('back') + '</button><button type="button" class="ai-width" data-ai="narrower" aria-label="' + escapeHtml(ui('ai.narrower')) + '" title="' + escapeHtml(ui('ai.narrower')) + '">' + uiIcon('chevron') + '</button></span>' +
        '<button type="button" data-ai="close" aria-label="' + escapeHtml(ui('ai.close')) + '" title="' + escapeHtml(ui('ai.close')) + '">' + uiIcon('close') + '</button></span></header>' +
        '<div class="ai-model"><span class="ai-model-name"></span><span class="ai-model-device" hidden></span><span class="ai-model-state" role="status" aria-live="polite"></span>' +
        '<span class="ai-model-instant" hidden>' + escapeHtml(ui('ai.modelInstant')) + '</span><progress class="ai-model-bar" max="1" hidden aria-label="' + escapeHtml(ui('ai.modelProgress')) + '"></progress><span class="ai-model-reason" hidden></span><button type="button" class="ai-model-setup" data-ai="setup" hidden>' + escapeHtml(ui('ai.modelSetUp')) + '</button></div>' +
        '<div class="ai-body" tabindex="0" role="region" aria-label="' + escapeHtml(ui('ai.assistantConversation')) + '"><div class="ai-empty"><p class="editor-note is-tip">' + escapeHtml(ui('ai.assistantIntro')) + '</p><span class="ai-try">' + escapeHtml(ui('ai.tryLabel')) + '</span><div class="ai-chips" role="group" aria-label="' + escapeHtml(ui('ai.quickStart')) + '"></div></div>' +
        '<ul class="ai-log"></ul><div class="ai-actions"></div><div class="ai-changes"></div></div>' +
        '<div class="ai-foot"><div class="ai-status"><p class="ai-progress" role="status" aria-live="polite"></p><span class="ai-elapsed" hidden></span><span class="ai-retry-named" hidden></span></div><div class="ai-apply-bar" hidden></div></div>' +
        '<div class="ai-compose">' + this.pointHtml() + '<div class="ai-scope-row"><label>' + escapeHtml(ui('ai.assistantScope')) + ' <select class="ai-scope-select"><option value="selection">' + escapeHtml(ui('ai.scopeSelection')) + '</option><option value="slide">' + escapeHtml(ui('ai.scopeSlide')) + '</option><option value="deck">' + escapeHtml(ui('ai.scopeDeck')) + '</option></select></label>' +
        '<span class="ai-looked"></span></div><textarea rows="3" aria-label="' + escapeHtml(ui('ai.assistantAsk')) + '" aria-describedby="aiAskKeys" placeholder="' + escapeHtml(ui('ai.assistantPlaceholder')) + '"></textarea><span class="sr-only" id="aiAskKeys">' + escapeHtml(ui('ai.askKeys')) + '</span>' +
        '<p class="ai-wait">' + escapeHtml(ui('ai.chooseFirst')) + '</p><p class="ai-live" hidden></p><span class="sr-only ai-live-status" role="status" aria-live="polite"></span>' +
        '<div class="editor-buttons"><button type="button" class="is-primary ai-ask" data-ai="ask">' + escapeHtml(ui('ai.assistantGo')) + '<kbd class="ai-key" aria-hidden="true">' + escapeHtml(ui('ai.askKey')) + '</kbd></button><button type="button" data-ai="stop" hidden>' + escapeHtml(ui('ai.stop')) + '</button></div>' +
        '<p class="editor-note ai-warn">' + escapeHtml(ui('ai.checkFacts')) + '</p></div>';
      editor.element.append(panel);
      const textarea = panel.querySelector('textarea');
      textarea.value = this.request;
      panel.addEventListener('click', event => {
        const chip = event.target.closest('[data-ai-chip]');
        if (chip) { textarea.value = chip.dataset.aiChip; textarea.focus({ preventScroll: true }); this.ask(textarea.value.trim()); return; }
        const point = event.target.closest('[data-ai-point]'), retry = event.target.closest('[data-ai-retry]');
        if (point) { this.askPoint(point.dataset.aiPoint); return; }
        if (retry) { this.retryRow(Number(retry.dataset.aiRetry)); return; }
        const what = event.target.closest('[data-ai]');
        if (what) {
          if (what.dataset.ai === 'ask') this.ask(textarea.value.trim());
          else if (what.dataset.ai === 'stop') this.stop();
          else if (what.dataset.ai === 'setup') onDeviceAI.openStatus();
          else if (what.dataset.ai === 'apply') this.apply();
          else if (what.dataset.ai === 'sheet') aiReviewSheet.open();
          else if (what.dataset.ai === 'retry-named') this.retryNamed(Number(what.dataset.aiRowAt));
          else if (what.dataset.ai === 'compose') this.openCompose();
          else if (what.dataset.ai === 'close') this.close();
          else if (what.dataset.ai === 'wider') this.widen(40);
          else if (what.dataset.ai === 'narrower') this.widen(-40);
          return;
        }
        const change = event.target.closest('[data-ai-show], [data-ai-undo]');
        if (!change) return;
        const entry = this.applied[Number((change.dataset.aiShow || change.dataset.aiUndo))];
        if (!entry) return;
        if (change.dataset.aiShow !== undefined) this.show(entry); else this.undoChange(entry);
      });
      panel.addEventListener('change', event => { if (event.target.matches('.ai-scope-select')) { this.chosenScope = event.target.value; this.signature = ''; this.refresh(); } else if (event.target.matches('[data-ai-pick]')) this.drawApplyState(); });   // (round 293: Apply follows the ticks)
      panel.addEventListener('keydown', event => this.onKey(event, textarea));
      textarea.addEventListener('focus', () => { if (panel.classList.contains('has-proposal')) panel.classList.add('is-composing'); });   // (round 258: a proposal is listed and the ask field is chosen: the scope row comes back)
      textarea.addEventListener('input', () => { this.request = textarea.value; this.refresh(); aiLive.schedule(); });
      panel.querySelector('.ai-resize').setAttribute('aria-valuenow', String(parseInt(getComputedStyle(editor.element).getPropertyValue('--assistant-width'), 10) || 380));
      this.buildResizer(panel.querySelector('.ai-resize'));
      this.bindRows(panel.querySelector('.ai-actions'));
      if (!this.listening) { this.listening = true; document.addEventListener('ai-model-state', () => { this.dropStaleBase(); this.drawModel(); }); }
    },
    /** Esc closes the panel; in the ask field Enter (or Ctrl+Enter) asks and Shift+Enter starts a new line. */
    onKey(event, textarea) {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); this.close(); return; }
      if (event.key === 'Enter' && !event.shiftKey && !event.altKey && !event.isComposing && event.keyCode !== 229 && event.target === textarea) { event.preventDefault(); if ((!this.controller || this.waitingDownload) && !this.stopping) this.ask(textarea.value.trim()); }   // (not while a question is on its way or stopping: its Stop button is the way out; a word being composed (IME) is not asked)
    },
    /** The edge of the panel that sets its width: drag it, the left and right arrow keys (Home: narrowest, End: widest), or the Wider and Narrower buttons. */
    buildResizer(handle) {
      const set = width => {
        const room = editor.element.getBoundingClientRect().width, limit = Math.max(280, Math.min(640, Math.round(room * 0.55)));
        const next = Math.max(280, Math.min(limit, Math.round(width)));
        editor.element.style.setProperty('--assistant-width', next + 'px');
        handle.setAttribute('aria-valuenow', String(next));
        handle.setAttribute('aria-valuemax', String(limit));
        editorCanvas.refitIfResized();
      };
      const now = () => this.panel.getBoundingClientRect().width;
      handle.addEventListener('pointerdown', event => {
        event.preventDefault();
        handle.setPointerCapture(event.pointerId);
        const move = at => set(editor.element.getBoundingClientRect().right - at.clientX);
        const stop = () => { handle.removeEventListener('pointermove', move); handle.removeEventListener('pointerup', stop); handle.removeEventListener('pointercancel', stop); };
        handle.addEventListener('pointermove', move); handle.addEventListener('pointerup', stop); handle.addEventListener('pointercancel', stop);
      });
      this.widen = by => set(now() + by);   // (the Wider and Narrower buttons: a click, no drag needed)
      handle.addEventListener('keydown', event => {
        if (event.key === 'Home' || event.key === 'End') { event.preventDefault(); event.stopPropagation(); set(event.key === 'Home' ? 280 : 640); return; }
        const by = event.key === 'ArrowLeft' ? 24 : event.key === 'ArrowRight' ? -24 : 0;
        if (!by) return;
        event.preventDefault(); event.stopPropagation();
        set(now() + by);
      });
    },
    /** The quick-start chips of the empty state: write notes, make shorter, translate into another language of the talk; with no model set up (round 260) four commands that work without one. */
    drawChips() {
      this.panel.querySelector('.ai-chips').innerHTML = this.chipList().map(([label, ask]) => '<button type="button" class="ai-chip" data-ai-chip="' + escapeHtml(ask) + '">' + escapeHtml(label) + '</button>').join('');
    },
    /** The quick-start chips as [label, request] pairs (round 267: also offered after a request that matched nothing). */
    chipList() {
      const original = editorLanguages.originalCode().split('-')[0], other = ['nl', 'fr', 'en'].find(code => code !== original) || 'en';
      const minutes = Math.round(Number(editor.model.getElementById('deck').getAttribute('data-talk-minutes'))) || 10;
      const chips = this.noModel ? aiInstantChipKeys(aiShownAfterHide(editor.modelScenes(), [])).map(key => ui(key, { minutes })).map(text => [text, text]) : [[ui('ai.chipNotes'), ui('ai.chipNotesAsk')], [ui('ai.chipShorter'), ui('ai.chipShorterAsk')], [ui('ai.chipTranslate', { language: AI_LANGUAGE_ENGLISH[other] }), ui('ai.chipTranslateAsk', { language: AI_LANGUAGE_ENGLISH[other] })]];
      return chips;
    },
    /** Opens the panel beside the slide (AI › AI assistant…); the keyboard goes to the ask field, and Esc gives it back. */
    open() {
      if (!editor.isOpen()) return;
      const unusable = !onDeviceAI.has('prompt') && !(typeof onDeviceAI.modelInfo === 'function' && (onDeviceAI.modelInfo() || {}).provider);
      if (unusable) { showToast(ui('ai.toolMissing')); return; }
      editorCanvas.finishTyping();
      if (!this.panel || !this.panel.isConnected) this.build();
      const panel = this.panel, was = !panel.hidden;
      if (!was) this.opener = document.activeElement && document.activeElement !== document.body && !panel.contains(document.activeElement) ? document.activeElement : null;
      panel.hidden = false;
      editor.element.classList.add('has-assistant');
      editorCommands.closeDock('left');   // (a slide list that flew out over the slide folds away: the slide the assistant changes stays in full view)
      if (!was && !motion.reduced) playAgain(panel, 'is-entering');
      this.signature = ''; this.pick = null;
      this.drawChips();
      this.refresh();
      this.drawModel();
      this.warmUp();
      if (this.result) this.drawActions(); else this.drawChanges();
      this.listen(true);
      editorCanvas.refitIfResized();
      panel.querySelector('textarea').focus({ preventScroll: true });
    },
    /** While the panel is open, the page's own events (editor-changed, editor-selection, editor-closed, a caret move, a resize) redraw its scope chip and "Looked at" line; `on` false removes them. */
    listen(on) {
      if (this.watching) {
        document.removeEventListener('editor-changed', this.watching.refresh);
        document.removeEventListener('editor-selection', this.watching.refresh);
        document.removeEventListener('selectionchange', this.watching.caret);
        document.removeEventListener('editor-closed', this.watching.closed);
        window.removeEventListener('resize', this.watching.refresh);
        cancelAnimationFrame(this.watching.frame);
        clearTimeout(this.watching.timer);
        this.watching = null;
      }
      if (!on) return;
      const watching = this.watching = { frame: 0, timer: 0, at: null, refresh: () => this.refresh(), closed: () => this.close(true), caret: () => { const sel = document.getSelection(), at = sel ? [sel.anchorNode, sel.anchorOffset, sel.focusNode, sel.focusOffset] : []; if (watching.at && at.length === watching.at.length && at.every((part, index) => part === watching.at[index])) return; watching.at = at; clearTimeout(watching.timer); watching.timer = setTimeout(() => { watching.timer = 0; this.refresh(); }, 150); } };   // (a caret move comes often: the panel follows when it rests)
      document.addEventListener('editor-changed', watching.refresh);
      document.addEventListener('editor-selection', watching.refresh);
      document.addEventListener('selectionchange', watching.caret);
      document.addEventListener('editor-closed', watching.closed);
      window.addEventListener('resize', watching.refresh);
    },
    /** Starts the local model and its guide in the background when the panel opens, so the first question does not wait for them. */
    warmUp() {
      if (this.warming || this.base || !onDeviceAI.usingLocal()) return;
      const info = onDeviceAI.modelInfo();
      if (!info || info.state === 'not-set-up' || info.state === 'unavailable') return;
      this.warming = this.languageOf().then(language => this.baseSession(language, {})).catch(() => null).finally(() => { this.warming = null; });
    },
    /** Hides the panel; a question on its way stops; the keyboard goes back to what had it before (the slide when that is gone). */
    close(quiet) {
      const panel = this.panel;
      if (!panel || panel.hidden) return;
      if (!quiet && this.controller) document.addEventListener('editor-closed', () => this.stop(), { once: true });   // (G6: the panel was closed by hand and the editor closes later: the question on its way stops then)
      if (quiet || !editor.isOpen()) this.stop();   // (round 279: the panel closed on its own: the question stops; a person closing it lets a question on its way finish, and a toast says when it is ready)
      this.listen(false);
      this.outlineRow(null);   // (a proposal row's outline on the slide goes with the panel)
      panel.hidden = true;
      this.coverBehind(true);
      if (editor.element) editor.element.classList.remove('has-assistant');
      if (editor.isOpen()) editorCanvas.refitIfResized();
      const opener = this.opener;
      this.opener = null;
      if (quiet || !editor.isOpen()) return;
      const menu = editor.element && editor.element.querySelector('.editor-menubar [data-menu-id="ai"]');   // (round 293: the opener row went with its menu: the AI menu's own button)
      if (opener && opener.isConnected && isTabStop(opener)) opener.focus({ preventScroll: true });
      else if (menu && menu.getClientRects().length) menu.focus({ preventScroll: true });
      else editor.focusRegion(0, true);
    },
    /** True while the panel shows. */
    isOpen() { return !!this.panel && this.panel.isConnected && !this.panel.hidden; },
    /** The model is not on this computer yet: asks in the panel, with its size and the disk space it needs; true for Download (round 255: the card has the keyboard, not Download, so a second Enter never starts gigabytes; the typed request stays). */
    askDownload(signal) {
      return new Promise(resolve => {
        const ask = document.createElement('div');
        ask.className = 'ai-download-ask';
        ask.setAttribute('role', 'group');
        ask.tabIndex = -1;
        ask.setAttribute('aria-labelledby', 'aiDownloadAskTitle');
        ask.setAttribute('aria-describedby', 'aiDownloadAskNote');
        ask.innerHTML = '<p><b id="aiDownloadAskTitle"></b></p><div class="editor-buttons"><button type="button" class="is-primary"></button><button type="button"></button></div><button type="button" class="ai-download-smaller"></button><details class="ai-download-details"><summary></summary><p class="editor-note" id="aiDownloadAskNote"></p></details>';   // (round 265: one line, two buttons, the hardware words folded)
        ask.querySelector('b').textContent = ui('ai.assistantDownloadAsk');
        ask.querySelector('#aiDownloadAskNote').textContent = ui('ai.sizeNote');   // (the hardware words under Details; round 292: by its id, as the smaller-model line is an editor-note too)
        ask.querySelector('summary').textContent = ui('ai.downloadDetails');
        const small = aiDlModel('granite');   // (round 293: the smaller model's real size, a choice in AI › On-device AI…)
        ask.querySelector('.ai-download-smaller').textContent = small ? ui('ai.downloadSmaller', { name: small.name, size: aiLocalSize(small.size) }) : '';
        ask.querySelector('.ai-download-smaller').title = ask.querySelector('.ai-download-smaller').textContent;
        ask.querySelector('.ai-download-smaller').hidden = !small;
        const [yes, no] = ask.querySelectorAll('button');
        yes.textContent = ui('ai.download');
        no.textContent = ui('ai.notNow');
        const go = this.panel.querySelector('[data-ai="ask"]'), stop = this.panel.querySelector('[data-ai="stop"]');
        const done = answer => {
          const had = ask.contains(document.activeElement);
          ask.remove(); this.panel.classList.remove('is-asking'); this.waitingDownload = false;
          if (go && answer) go.disabled = true;   // (Download: the question goes on, Stop is the way out)
          if (stop && answer) stop.hidden = false;   // (round 293: Stop shows again only once the download goes on)
          if (had && !answer) { const field = this.panel.querySelector('.ai-compose textarea'); if (field) field.focus({ preventScroll: true }); }   // (Cancel: back to the request, still typed)
          resolve(answer);
        };
        ask.querySelector('.ai-download-smaller').addEventListener('click', () => onDeviceAI.openStatus({ model: small && small.id }));   // (round 295: the request stays pending: the window opens with the smaller model's card chosen; Download or Not now still answers it)
        yes.addEventListener('click', () => done(true));
        no.addEventListener('click', () => done(false));
        signal.addEventListener('abort', () => done(false), { once: true });
        const body = this.panel.querySelector('.ai-body');   // (inside the one scroller, above the ask field, which is hidden while the card asks)
        this.panel.classList.add('is-asking');
        this.waitingDownload = true;   // (round 291: the ask field stays open while the card waits: a command that needs no model runs at once and takes the card away)
        if (go) go.disabled = false;
        if (stop) stop.hidden = true;   // (round 293: nothing runs while the card waits: Not now is the way out)
        body.append(ask);
        ask.scrollIntoView({ block: 'nearest' });
        ask.focus({ preventScroll: true });   // (Tab reaches Download, then Cancel; Enter on the card does nothing; Esc cancels)
        ask.addEventListener('keydown', event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); done(false); } });
      });
    },
    /** Show me (round 250): opens the menu that holds the command `id` (its submenu too), puts the keyboard on the item and marks it for 2 s; Enter runs it. A command only Share and export reaches opens that window at its card (round 251), else shows Share and export in the File menu. */
    showMe(id) {
      const holds = (rows, wanted) => rows.some(row => (Array.isArray(row) ? holds(row[1], wanted) : row === wanted));
      const inMenus = MENUS.some(menu => holds(menu[2], id));
      if (!inMenus && this.showCard(id)) return true;
      const command = inMenus ? id : 'share-export', menu = MENUS.find(entry => holds(entry[2], command));
      if (menu) menuMode.reveal(command);   // (Simple menus: the row pointed at shows for this session)
      const box = menu && editorCommands.openMenu(menu[0]), row = box && box.querySelector('[data-command="' + command + '"]');
      if (!row) return false;
      const sub = row.closest('.menu-sub');
      if (sub) editorCommands.toggleSubmenu(sub.querySelector('.menu-sub-head'), true);
      row.focus();
      row.scrollIntoView({ block: 'nearest' });
      row.classList.add('is-shown-me');
      setTimeout(() => row.classList.remove('is-shown-me'), 2000);
      return true;
    },
    /** Round 251: opens Share and export at the card that makes `id` (its choice picked), puts the keyboard on it and marks the card for 2 s; false when no card makes it. */
    showCard(id) {
      const card = SHARE_CARDS.find(entry => entry.variants.some(variant => variant[2] === id) || (entry.more && entry.more[0] === id)), variant = card && card.variants.find(entry => entry[2] === id);
      if (!card) return false;
      editorShare.open(card.id);   // (a card under More formats… opens it)
      const element = editor.element.querySelector('.share-card[data-card="' + card.id + '"]');
      if (!element) return false;
      const choice = variant && element.querySelector('[data-choice="' + variant[0] + '"]');
      if (choice && choice.getAttribute('aria-pressed') !== 'true') choice.click();
      const target = choice || element.querySelector('button:not([disabled])');
      if (target) target.focus();
      element.scrollIntoView({ block: 'nearest' });
      element.classList.add('is-shown-me');
      setTimeout(() => element.classList.remove('is-shown-me'), 2000);
      return true;
    },
    /** Stops the question on its way to the model. */
    stop() { if (this.controller) { const controller = this.controller; this.controller = null; controller.abort(); } },
    /** While a question runs: the seconds it has taken and, for the local model, what it is doing (loading, reading, writing), beside the status line (not spoken each second). */
    tick(run) {
      const box = this.panel && this.panel.querySelector('.ai-elapsed');
      if (!box || this.askId !== run.mine) return;
      const seconds = Math.round((Date.now() - run.began) / 1000), doing = onDeviceAI.usingLocal() ? localAI.activityText() : '';
      box.hidden = seconds < 3;
      box.textContent = seconds < 3 ? '' : ui('ai.elapsed', { seconds }) + (doing ? ' · ' + doing : '') + (seconds >= 20 ? ' · ' + ui('ai.slowHint') : '');   // (round 279: after 20 s, Stop is offered)
      if (doing) this.sayPhase(run);
    },
    /** Round 293: the status line follows the local model's phase (reading the guide, thinking, writing), said once at each change; a line about something else (fixing, a download) stays. */
    sayPhase(run) {
      const progress = this.panel.querySelector('.ai-progress'), phases = [ui('ai.readingGuide'), ui('ai.assistantThinking'), ui('ai.assistantWriting')];
      if (!progress || !phases.includes(progress.textContent)) return;
      const next = localAI.warmingNow ? phases[0] : localAI.activity && localAI.activity.phase === 'writing' ? phases[2] : phases[1];
      if (progress.textContent !== next) run.say(next);
    },

