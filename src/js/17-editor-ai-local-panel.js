//@ Section 17: aiLocal continued: the model part of the On-device AI window: the choice of model, its facts (its own name before it loads), the kept files and the picker ("Choose other files…"), CPU only, Forget, and its one listener on the page.
//@ inside: const localAI = { ... } (from 17-editor-ai-local-answer; the object ends here)
//@ uses: onDeviceAI, aiLocalSize, modelDownload, ui, escapeHtml, CONFIG (from 17-editor-ai, 17-editor-ai-local, 17-editor-ai-download, 04-texts, 03-helpers, 01-config)
//@ where: editor-only
    /* ---- The model part of the On-device AI window ---- */
    /** The words of a state, by the state's name. */
    stateText(state, info) {
      if (state === 'ready' && info && info.provider === 'local' && !info.device) return ui('ai.mstateReadyToLoad');   // (the files are kept, the model is not in memory yet: the first question loads it)
      return ui({ ready: 'ai.mstateReady', downloading: 'ai.mstateDownloading', loading: 'ai.mstateLoading', warming: 'ai.mstateWarming', busy: 'ai.mstateBusy', unavailable: 'ai.mstateUnavailable', 'not-set-up': 'ai.mstateNotSetUp' }[state] || 'ai.mstateUnavailable');
    },
    /** The window's markup: the two choices, then the chosen model's facts (a list), one calm status line for changes of state, the progress and the reason; the local model's files beside them in a wide window. */
    panelHtml() {
      const local = onDeviceAI.usingLocal();
      const radio = (value, key) => '<label class="ai-choice"><input type="radio" name="ai-provider" value="' + value + '"' + (local === (value === 'local') ? ' checked' : '') + '> <span>' + escapeHtml(ui(key)) + '</span></label>';
      return '<fieldset class="ai-provider"><legend>' + escapeHtml(ui('ai.providerLegend')) + '</legend>' + '<div class="ai-provider-main">' + radio('builtin', 'ai.providerBuiltin') + radio('local', 'ai.providerLocal') +
        '<dl class="ai-model-facts"></dl><p class="sr-only ai-model-live" role="status"></p><progress class="ai-model-progress" hidden></progress><p class="ai-reason" hidden></p></div>' +
        '<div class="ai-local-set">' + modelDownload.html() + '<details class="ai-local-help"><summary>' + escapeHtml(ui('ai.localHelpTitle')) + '</summary><p class="editor-note">' + escapeHtml(ui('ai.localHelp')) + '</p></details>' +
        '<div class="ai-local-pick"><span class="ai-local-pick-title" id="aiLocalPickTitle">' + escapeHtml(ui('ai.localPick')) + '</span><p class="ai-local-kept" id="aiLocalKept"></p>' +
        '<label class="ai-local-choose"><input type="file" multiple accept=".js,.gguf" data-ai-local-files aria-labelledby="aiLocalChooseText aiLocalPickTitle" aria-describedby="aiLocalKept"><span class="ai-local-choose-text" id="aiLocalChooseText"></span></label></div>' +
        '<label class="ai-choice"><input type="checkbox" data-ai-local-cpu' + (this.cpuOnly() ? ' checked' : '') + '> <span>' + escapeHtml(ui('ai.localCpuOnly')) + '</span></label>' +
        '<p class="editor-note ai-local-note"></p><div class="editor-buttons"><button type="button" data-ai-local-forget>' + escapeHtml(ui('ai.localForget')) + '</button></div></div></fieldset>';
    },
    /** Draws the model facts (provider, model, device, state), the progress and the reason in place; the status line (spoken) changes only when the state does. */
    drawModel(box) {
      const info = onDeviceAI.modelInfo(), rows = [[ui('ai.modelName'), info.name || ui('ai.modelNone')],   // (no "Model from" row: the choice above says it)
        info.provider === 'local' ? [ui('ai.modelDevice'), info.device ? ui(info.device === 'gpu' ? 'ai.deviceGpu' : 'ai.deviceCpu') : ui('ai.deviceNone')] : null,   // (round 249: the browser's own model says nothing of where it runs: no "Runs on" row beside its Ready)
        [ui('ai.modelState'), this.stateText(info.state, info)]].filter(Boolean);
      box.querySelector('.ai-model-facts').innerHTML = rows.map(row => '<div><dt>' + escapeHtml(row[0]) + '</dt><dd>' + escapeHtml(row[1]) + '</dd></div>').join('');
      const live = box.querySelector('.ai-model-live'), say = info.provider + ' ' + info.state + ' ' + (info.device || '');
      if (live.dataset.said !== say) {   // (said by screen readers when the state changes; the facts above show it. Round 245: not at the first draw, and gone again a moment later, so the state is not read twice)
        const first = live.dataset.said === undefined;
        live.dataset.said = say;
        live.textContent = first ? '' : this.stateText(info.state, info);
        clearTimeout(this.liveTimer);
        if (!first) this.liveTimer = setTimeout(() => { if (live.dataset.said === say) live.textContent = ''; }, CONFIG.models.liveClearMs);
      }
      const bar = box.querySelector('.ai-model-progress'), measured = info.progress !== null && ['downloading', 'warming'].includes(info.state);
      bar.hidden = !(measured || info.state === 'loading');
      if (measured) { bar.max = 1; bar.value = info.progress; } else bar.removeAttribute('value');
      const reason = box.querySelector('.ai-reason');
      const here = { [ui('ai.nanoDownload')]: 'ai.nanoDownloadBelow', [ui('ai.localMissingBoth')]: 'ai.localMissingBothHere', [ui('ai.localMissingModel')]: 'ai.localMissingModelHere' }[info.reason];
      reason.textContent = info.reason && info.state !== 'ready' ? (here ? ui(here) : info.reason) : '';   // (round 273: this is the one line that says the built-in model is not here yet)   // (round 244: in this window the Download buttons are below, not in a menu; round 252: the local model's files too: Download first)
      reason.hidden = !reason.textContent;
      box.querySelector('.ai-local-set').hidden = info.provider !== 'local';
      const kept = ['runtime', 'model'].map(kind => this.files[kind]).filter(Boolean), keptLine = box.querySelector('.ai-local-kept'), choose = box.querySelector('.ai-local-choose-text');
      const keptText = kept.length ? ui('ai.localKeptFiles', { names: kept.map(file => file.name + ' (' + aiLocalSize(file.size) + ')').join(', ') }) : ui('ai.localNoFiles');
      if (keptLine.textContent !== keptText) keptLine.textContent = keptText;   // (the picker itself would say "No file chosen" once the files are kept)
      choose.textContent = ui(kept.length ? 'ai.localChooseOther' : 'ai.localChoose');
      const forget = box.querySelector('[data-ai-local-forget]');
      if (forget && forget.disabled !== !kept.length) forget.disabled = !kept.length;   // (round 245: no files kept, nothing to forget)
      const holder = box.closest('.ai-box');   // (the local model chosen: the browser's own AI, its intro and its table are not what is used)
      if (holder) holder.querySelectorAll('.ai-builtin-part').forEach(part => { part.hidden = info.provider === 'local'; });
      modelDownload.draw(box);
    },
    /** Wires the model part of the window: the choice, the file picker, CPU only, Forget; redraws on every change of state until the window closes (unbindPanel). */
    bindPanel(box) {
      this.drawModel(box);
      this.unbindPanel();   // (one window at a time listens: a window replaced by another one never keeps its listener)
      const watch = this.panelWatch = new AbortController();
      document.addEventListener('ai-model-state', () => { if (box.isConnected) this.drawModel(box); else this.unbindPanel(); }, { signal: watch.signal });
      box.addEventListener('change', async event => {
        const target = event.target;
        if (target.matches('[name="ai-provider"]')) {
          onDeviceAI.setProvider(target.value); this.drawModel(box);
          const chosen = box.querySelector('[name="ai-provider"]:checked');
          if (chosen && document.activeElement !== chosen) chosen.focus({ preventScroll: true });   // (the keyboard goes with the choice, not to the radio left)
        }
        else if (target.matches('[data-ai-local-cpu]')) this.setCpuOnly(target.checked);
        else if (target.matches('[data-ai-local-files]')) {
          const result = await this.choose(target.files);
          target.value = '';
          const note = box.querySelector('.ai-local-note');   // (said in the window itself: a toast would sit over it)
          if (note) { note.textContent = [result.unsaved.length ? ui('ai.localNotSaved', { names: result.unsaved.join(', ') }) : result.kept.length ? '' : ui('ai.localNothingKept'), result.ignored.length ? ui('ai.localIgnored', { names: result.ignored.join(', ') }) : ''].filter(Boolean).join(' '); if (note.textContent) modelDownload.say(note.textContent); }   // (round 252: said through the window's one status line)
        }
      });
      box.addEventListener('click', event => {
        if (!event.target.closest('[data-ai-local-forget]')) return;
        modelDownload.discardAll(() => this.forget()).then(deleted => {   // (in this order: a download that ends now keeps nothing behind)
          const note = box.querySelector('.ai-local-note'), picker = box.querySelector('[data-ai-local-files]');
          if (note) { note.textContent = ui(deleted ? 'ai.localForgotten' : 'ai.localForgetFailed'); modelDownload.say(note.textContent); }
          if (picker && (document.activeElement === document.body || !box.contains(document.activeElement))) picker.focus({ preventScroll: true });   // (Forget is off now: the keyboard goes to the picker, not to the page)
        });
      });
      modelDownload.bind(box);
      this.init();
    },
    /** The window's listener on the page goes (the window closed, or another one took its place). */
    unbindPanel() { if (this.panelWatch) { this.panelWatch.abort(); this.panelWatch = null; } },
  };
