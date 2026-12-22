//@ Section 17: onDeviceAI, the On-device AI window (AI › On-device AI…): each API's state and Download button, the language, the local model's panel. Closes `onDeviceAI`.
//@ inside: const onDeviceAI = { ... } (from 17-editor-ai; the object ends here)
//@ uses: escapeHtml, ui, downloadWatch, internetBadge, aiNetKind, modelStateView, LANGUAGE_NAMES, modelSaysText, editor, editorCanvas, editorLanguages, aiBaseLanguage, AI_LANGUAGES, localAI, AI_APIS, onDeviceModels, showToast, aiFailedText (from 03-helpers, 04-texts, 16-caption-translation, 03c-interface, 17-editor-ai, 16-model-helpers, 04b-languages, 16-on-device-models, 17-editor-core-editor, 18-editor-canvas, 17-editor-languages, 17-editor-ai-local)
//@ where: editor-only
    /* ---- The On-device AI window (AI › On-device AI…) ---- */
    /** The state of one API in words (modelStateView), the browser's own answer in a detail line, and its button: Download, Try to download (no clear
        answer), Try again, or Download (English) when the model is not there for the language but can be downloaded for English. */
    stateHtml(entry, state, language) {
      const id = 'ai-' + entry.id, button = (key, lang) => '<button type="button" data-ai-download="' + entry.id + '"' + (lang ? ' data-ai-lang="' + lang + '"' : '') + '>' + escapeHtml(ui(key)) + '</button>';
      if (downloadWatch.needsRetry(id)) return '<span class="ai-state is-unavailable">' + escapeHtml(downloadWatch.note(id)) + '</span>' + button('download.retry');   // (stuck or failed: what to try, and Try again)
      const share = this.downloads[entry.id];
      if (share !== undefined) return '<span class="ai-state is-downloading">' + escapeHtml(ui('ai.stateDownloadingShare', { percent: Math.round(share * 100) })) + internetBadge(aiNetKind('downloading')) + '</span><progress max="1" value="' + share + '"></progress>';
      if (!state) return '<span class="ai-state is-asking">' + escapeHtml(ui('ai.stateAsking')) + '</span>';
      const view = modelStateView({ state }), name = LANGUAGE_NAMES[language] || language, browser = this.browser().name || ui('models.theBrowser');
      const words = state === 'unavailable' ? ui('ai.stateUnavailable', { language: name }) : state === 'available' ? ui('ai.stateReady') : state === 'missing' ? ui('ai.stateMissing') : ui(view.key);
      const raw = state === 'missing' ? '' : modelSaysText(browser, [{ subject: entry.id === 'translator' ? language + ' \u2192 ' + (language === 'en' ? 'fr' : 'en') : language, raw: this.raws[this.keyOf(entry.id, language, this.wantFor(entry.id, language))] }]);
      const english = state === 'unavailable' && language !== 'en' ? this.known(entry.id, 'en', this.wantFor(entry.id, 'en')) : '';
      const other = ['downloadable', 'downloading', 'unknown'].includes(english) ? '<small class="ai-raw">' + escapeHtml(ui('ai.onlyEnglish', { language: name })) + '</small>' + button('ai.downloadEnglish', 'en') : '';
      return '<span class="ai-state is-' + escapeHtml(state) + '">' + escapeHtml(words) + internetBadge(aiNetKind(state)) + '</span>' +
        (view.button ? button(view.button === 'try' ? 'models.tryDownload' : 'ai.download') : '') + (raw ? '<small class="ai-raw">' + escapeHtml(raw) + '</small>' : '') + other;
    },
    /** Round 255: the window's plain line for the browser's own model (the Prompt API, which the assistant uses): its state in words and one action (Download, or Check again), the parts of the API stay in the fold. */
    drawPlain(box, language) {
      const line = box.querySelector('.ai-plain-state'), action = box.querySelector('.ai-plain-action');
      if (!line) return;
      const share = this.downloads.prompt, state = this.known('prompt', language, this.wantFor('prompt', language)), browser = this.browser();
      const key = share !== undefined ? '' : !this.any() || browser.mobile || state === 'missing' ? 'ai.plainNone' : !state ? 'ai.stateAsking' : state === 'available' ? 'ai.plainReady' : state === 'unavailable' ? 'ai.plainUnavailable' : 'ai.plainDownload';
      const text = share !== undefined ? ui('ai.stateDownloadingShare', { percent: Math.round(share * 100) }) : ui(key, { language: LANGUAGE_NAMES[language] || language });
      if (line.textContent !== text) line.textContent = text;
      const want = key === 'ai.plainDownload' ? 'download' : ['ai.plainNone', 'ai.plainUnavailable'].includes(key) ? 'recheck' : '';
      if (action.dataset.want === want) return;   // (the button keeps the keyboard while the line changes)
      action.dataset.want = want;
      action.innerHTML = want === 'download' ? '<button type="button" class="is-primary" data-ai-download="prompt">' + escapeHtml(ui('ai.download')) + '</button>' + internetBadge(aiNetKind('downloadable')) : want === 'recheck' ? '<button type="button" data-ai-recheck>' + escapeHtml(ui('ai.checkAgain')) + '</button>' : '';
    },
    /** Round 243: once the On-device AI window closed with the keyboard nowhere (it was opened from Find an action, Ctrl+K), the keyboard goes to the AI menu, else the first menu of the menu bar, else the Menu button of a small screen. */
    focusAfterStatus() {
      const active = document.activeElement;
      if (active && active !== document.body && active.isConnected) return;
      const shown = element => !!element && element.getClientRects().length > 0 && !element.closest('[hidden], [inert]') && !element.disabled;
      const target = [editor.element.querySelector('#editorMenu-ai'), editor.element.querySelector('.editor-menubar [data-menu-id]'), editor.element.querySelector('[data-action="touch-more"]')].find(shown);
      if (target) target.focus({ preventScroll: true });
    },
    /** Opens the window: the browser, the language, each API with its state and a Download button, what stays private, the limits.
        Round 246: `options.back` ({ label, open }), from a window's Set up…: "‹ label" at its top left, the keyboard on the file picker, and that window again after Done, Esc or once the files are kept. */
    openStatus(options = {}) {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('ai.statusTitle'), { icon: 'star', close: true, medium: true }), back = options.back || null;   // (round 255: it changes nothing to keep: one way out, the ×)
      const grid = dialog.querySelector('.editor-template-grid');
      const browser = this.browser();
      const deckCodes = [editorLanguages.originalCode()].concat(editorLanguages.list().map(entry => entry.code)).map(aiBaseLanguage);
      const codes = Array.from(new Set(deckCodes.concat(AI_LANGUAGES)));
      const current = this.language();
      grid.innerHTML = '<div class="ai-box"><p class="editor-note is-tip ai-builtin-part">' + escapeHtml(ui('ai.statusIntro')) + '</p>' +   // (.ai-builtin-part: about the browser's own AI, hidden while the local model is chosen: localAI.drawModel)
        '<div class="ai-provider-box"></div>' +
        '<div class="ai-plain ai-builtin-part"><p class="ai-plain-state" role="status" aria-live="polite"></p><span class="ai-plain-action"></span></div>' +   // (round 255: one plain state line and one action; the parts of the API in a closed fold)
        '<label class="ai-language"><span>' + escapeHtml(ui('ai.languageLabel')) + '</span><select data-ai-language>' +
        codes.map(code => '<option value="' + escapeHtml(code) + '"' + (code === current ? ' selected' : '') + '>' + escapeHtml(LANGUAGE_NAMES[code] || code) + '</option>').join('') + '</select></label>' +
        '<p class="editor-note">' + escapeHtml(ui('ai.privacy')) + '</p>' +
        '<details class="ai-api-fold ai-builtin-part"><summary>' + escapeHtml(ui('ai.apiDetails')) + '</summary>' +
        '<p class="ai-browser">' + escapeHtml(browser.name ? ui('ai.browserIs', { name: browser.name, version: browser.version }) : ui('ai.browserUnknown')) + (browser.mobile ? ' ' + escapeHtml(ui('ai.noPhones')) : '') + '</p>' +
        '<div class="ai-table-wrap"><table class="ai-table"><thead><tr><th>' + escapeHtml(ui('ai.colApi')) + '</th><th>' + escapeHtml(ui('ai.colUse')) + '</th><th>' + escapeHtml(ui('ai.colState')) + '</th></tr></thead><tbody></tbody></table></div>' +
        '<p class="editor-note">' + escapeHtml(ui('ai.sizeNote')) + '</p>' +
        '<div class="editor-buttons"><button type="button" data-ai-recheck>' + escapeHtml(ui('ai.checkAgain')) + '</button></div>' +
        '<details class="models-fold"><summary>' + escapeHtml(ui('ai.allModels')) + '</summary><div class="models-list"></div></details></details></div>';
      const box = grid.querySelector('.ai-box');
      box.querySelector('.ai-provider-box').innerHTML = localAI.panelHtml();
      localAI.bindPanel(box);
      grid.whenClosed = () => { localAI.unbindPanel(); if (back) { setTimeout(() => { if (editor.element && editor.element.isConnected && dialog.hidden) back.open(); }, 0); return null; } return () => this.focusAfterStatus(); };   // (the window's listener goes with it)
      if (back) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'editor-dialog-back';
        button.textContent = '\u2039 ' + back.label;
        button.addEventListener('click', () => editor.closeDialog());
        dialog.querySelector('.editor-dialog-head').prepend(button);
        const picker = box.querySelector('[data-ai-local-files]');
        if (picker && this.usingLocal()) picker.focus({ preventScroll: true });   // (the step that is missing: Choose files…)
        document.addEventListener('ai-model-state', () => { if (box.isConnected && this.usingLocal() && localAI.restored && !this.localSetUpNeeded()) editor.closeDialog(); }, { signal: localAI.panelWatch.signal });   // (both files kept: back where Set up… was pressed)
      }
      const draw = () => {
        const language = this.language();
        this.drawPlain(box, language);
        box.querySelector('tbody').innerHTML = AI_APIS.map(entry => {
          const want = this.wantFor(entry.id, language);
          const found = this.globalOf(entry.id);
          return '<tr data-api="' + entry.id + '"><th scope="row">' + escapeHtml(ui(entry.name)) + '<small>' + escapeHtml(found ? found.name : entry.global) + '</small></th><td>' + escapeHtml(ui(entry.use)) + '</td><td>' + this.stateHtml(entry, this.known(entry.id, language, want), language) + '</td></tr>';
        }).join('');
      };
      const redraw = () => { if (box.isConnected) draw(); };   // (the window may be closed by the time an answer comes)
      const ask = () => { this.checkedAt = 0; draw(); this.refresh(redraw, 0); };
      const fold = box.querySelector('.models-fold');   // every model by language, with the browser's own answers (16-on-device-models)
      fold.addEventListener('toggle', () => { if (fold.open) onDeviceModels.show(fold.querySelector('.models-list')); });
      box.addEventListener('change', event => {
        if (!event.target.matches('[data-ai-language]')) return;
        this.chosenLanguage = event.target.value === aiBaseLanguage(editorLanguages.code() || editorLanguages.originalCode()) ? '' : event.target.value;
        ask();
      });
      box.addEventListener('click', event => {
        if (event.target.closest('[data-ai-recheck]')) { ask(); return; }
        const button = event.target.closest('[data-ai-download]');
        if (!button) return;
        const api = button.dataset.aiDownload, language = button.dataset.aiLang || this.language();
        const want = this.wantFor(api, language);
        button.disabled = true;
        this.downloads[api] = 0;
        const watch = downloadWatch.begin('ai-' + api, redraw);   // (a stall or a failure shows in plain words with Try again)
        this.session(api, language, want, { onProgress: share => { watch.progress(share); redraw(); }, signal: watch.signal })   // (the click lets the browser start the download: no await before create())
          .then(() => { if (!watch.current()) return; watch.done(); delete this.downloads[api]; redraw(); this.checkedAt = 0; this.refresh(redraw, 0); showToast(ui('ai.downloaded', { name: ui(AI_APIS.find(entry => entry.id === api).name) })); })
          .catch(error => { if (!watch.current()) return; delete this.downloads[api]; watch.fail(error); redraw(); showToast(aiFailedText(error)); });
        draw();
      });
      ask();
      const pick = options.model && box.querySelector('[data-ai-dl="' + options.model + '"]');   // (round 295: the smaller model of the waiting card: its card marked and its Download button has the keyboard)
      if (pick && !pick.hidden) { const card = pick.closest('.ai-dl-card'); if (card) card.classList.add('is-picked'); pick.scrollIntoView({ block: 'nearest' }); pick.focus({ preventScroll: true }); }
    },
  };

