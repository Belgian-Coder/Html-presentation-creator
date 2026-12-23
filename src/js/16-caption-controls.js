//@ Section 16: captionControls (the captions state in Settings and the presenter view).
//@ uses: CONFIG, byId, ui, escapeHtml, presenter, settingsPanel, liveCaptions, captionStatusKey, captionNetKind, internetBadge, setInternetBadge, isOffline, microphone, voiceFollow, aiBrowserOf, modelSaysText, onDeviceModels (from 01-config, 02-state, 03-helpers, 03c-interface, 04-texts, 04b-languages, 10-timer, 13-settings-panel, 16-caption-helpers, 16-live-captions, 16-microphone, 16-voice-follow, 16-model-helpers, 16-on-device-models, 03-helpers-data)
//@ where: shared
  /* ---- The captions control: state, download and languages in Settings › Live captions, and a row in the presenter view ---- */
  const captionControls = {
    refreshedAt: 0,

    /** Settings opened or redrawn: asks the browser again (at most every few seconds) so the real state shows, then draws (the Settings card
        too: the panel calls this just before it shows, and a card drawn only while open kept its first, hidden Download button). */
    refresh() {
      if (Date.now() - this.refreshedAt > 3000 || liveCaptions.checkedFor !== liveCaptions.language()) {
        this.refreshedAt = Date.now();
        if (liveCaptions.isSupported()) liveCaptions.checkLocal().then(() => captionTranslation.check());
      }
      this.renderSettings();
      this.renderPresenter();
    },
    /** Draws the caption translation state in Settings (when open) and the presenter view. */
    render() {
      if (settingsPanel.isOpen()) this.renderSettings();
      this.renderPresenter();
    },
    /** The state line of the speech recognition, for the language spoken (with its download's stall or failure in plain words: the browser tells no share). */
    stateText() {
      const note = downloadWatch.needsRetry('speech') ? downloadWatch.note('speech') : '';
      return ui(captionStatusKey(liveCaptions.machine), { language: liveCaptions.languageName() }) + (note ? ' ' + note : '');
    },
    /** The detail line under the speech state: what the browser said, in its own words ("Chrome says: unavailable for nl-BE, nl-NL, nl"); '' when it works on this computer. */
    detailText() {
      const local = liveCaptions.machine.local, browser = aiBrowserOf(navigator.userAgent).name || ui('models.theBrowser');
      if (local === 'available' || !liveCaptions.isSupported()) return '';
      if (!liveCaptions.canRunLocally()) return ui('models.noSpeechApi', { browser });
      return modelSaysText(browser, liveCaptions.answers.map(answer => ({ subject: answer.locale, raw: answer.raw })));
    },
    /** True while the speech language downloads and moves on (the button waits; a stuck or failed one offers Try again). */
    speechBusy() { const state = downloadWatch.state('speech'); return !!state && state.phase === 'downloading'; },
    /** True while the captions on this computer stopped by a failure and wait for Try again. */
    deviceFailed() { return liveCaptions.machine.deviceFailed && liveCaptions.machine.mode === 'none'; },
    /** The download button's text, or '' when there is nothing to download. The browser's own "downloading" (an earlier try, perhaps stuck) keeps the button usable. */
    downloadLabel() {
      const local = liveCaptions.machine.local, language = liveCaptions.languageName();
      if (this.deviceFailed()) return ui('captions.tryAgain');   // (private captions stopped: this button restarts them on this computer, never through the server)
      if (downloadWatch.needsRetry('speech') && local !== 'available') return ui('download.retryName', { name: language });
      if (this.speechBusy()) return ui('captions.downloading', { language });
      if (local === 'unknown') return ui('models.tryDownloadName', { name: language });   // (no clear answer: the download is tried, and the outcome said)
      return local === 'downloadable' || local === 'downloading' ? ui('captions.download', { language }) : '';
    },
    /** The chosen languages whose translator is not made and needs a click: waiting for one, stuck or failed. */
    translationsToGet() {
      return captionTranslation.supported() ? captionTranslation.targets().filter(code => {
        const item = captionTranslation.item(code);
        return !item.translator && (item.waiting || downloadWatch.needsRetry('tr-' + code) || (item.state === 'downloading' && !item.pending));
      }) : [];
    },
    /** The presenter view's download button: the speech language first (while it downloads, the translations that need a click), else the
        translations that need a click (one left: the button names it). */
    presenterLabel() {
      const speech = this.downloadLabel(), codes = this.translationsToGet();
      if (speech && !(this.speechBusy() && codes.length)) return speech;
      if (!codes.length) return '';
      return codes.length === 1 ? ui('download.translationNext', { code: codes[0].toUpperCase() }) : ui('download.translations', { list: codes.map(code => code.toUpperCase()).join(', ') });
    },
    /** A press on Download or Try again: everything that waits starts now, inside the click (the browser needs one), never after an await;
        a speech download that runs is left alone (a press never starts it again). */
    downloadAll() {
      if (this.deviceFailed()) { liveCaptions.feed({ type: 'retryDevice' }); return; }
      if (this.downloadLabel() && !this.speechBusy()) liveCaptions.install();
      this.translationsToGet().forEach(code => captionTranslation.prepare(code, true));
    },
    /** Wires the Settings parts once (the language boxes are drawn again on every render). */
    wireSettings() {
      byId('captionsState').parentNode.before(microphone.picker(false));   // the microphone choice, its level meter and its test (16-microphone)
      byId('btnCaptionsDownload').addEventListener('click', () => { if (this.deviceFailed()) liveCaptions.feed({ type: 'retryDevice' }); else liveCaptions.install(); });
      byId('captionsTranslatedOnly').addEventListener('change', event => { liveCaptions.save({ translatedOnly: event.target.checked }); liveCaptions.resend(); });
      byId('captionsSize').addEventListener('change', event => liveCaptions.setSize(event.target.value));   // (Caption timing and place: S, M, L, XL; the A- and A+ buttons and keys use the same setSize)
      byId('captionsRows').addEventListener('change', event => { liveCaptions.save({ rows: Number(event.target.value) }); liveCaptions.resend(); });   // (1 or 2 rows per language)
      voiceFollow.wireSettings();   // the spoken Next (16-voice-follow)
      const targets = byId('captionsTargets');
      targets.addEventListener('change', event => {
        const box = event.target.closest('input[data-target]');
        if (box) captionTranslation.choose(box.dataset.target, box.checked);
      });
      targets.addEventListener('click', event => {   // a language's Download or Try again: made now, inside the click (a language not chosen yet is chosen when there is room)
        const button = event.target.closest('button[data-get]');
        if (!button) return;
        const code = button.dataset.get, chosen = captionTranslation.targets();
        if (!chosen.includes(code) && chosen.length < CONFIG.captions.maxTargets) captionTranslation.choose(code, true);
        else captionTranslation.prepare(code, true);
      });
      const fold = byId('modelsFold');   // the On-device models list (16-on-device-models): asked when opened
      const label = fold.querySelector('summary');
      fold.addEventListener('toggle', () => { label.dataset.ui = fold.open ? 'models.hideList' : 'models.showList'; label.textContent = ui(label.dataset.ui); if (fold.open) onDeviceModels.show(byId('modelsList')); });   // (the label says what a press does)
    },
    /** Shows the live-caption state and the translation choices in Settings. */
    renderSettings() {
      const state = byId('captionsState');
      if (!state) return;
      state.hidden = !liveCaptions.isSupported();
      const text = this.stateText();
      if (state.textContent !== text) state.textContent = text;   // (a status line: a screen reader hears it again at each write)
      state.dataset.mode = liveCaptions.machine.mode;
      const download = byId('btnCaptionsDownload'), label = this.downloadLabel();
      download.hidden = !label;
      download.textContent = label;
      download.disabled = this.speechBusy();
      byId('captionsOn').checked = liveCaptions.on;
      byId('captionsSize').value = liveCaptions.sizeChoice();
      byId('captionsRows').value = String(liveCaptions.rowsChoice());
      setInternetBadge(byId('captionsOn').nextElementSibling.firstElementChild, captionNetKind(liveCaptions.machine));   // (on the words "Live captions")
      voiceFollow.renderSettings();
      this.renderTargets();
    },
    /** The languages to translate to, each with its state (and Download or Try again when it needs a click); the ones that cannot be used now are hidden with a note.
        The rows are drawn again only when their choices or buttons change; a progress only changes their note (a row never moves under the pointer). */
    renderTargets() {
      const box = byId('captionsTranslate'), reason = byId('captionsTranslateReason'), body = byId('captionsTranslateBody');   // (the reason why stands in the card, under its heading)
      if (!liveCaptions.isSupported() || !captionTranslation.supported()) {
        box.hidden = !liveCaptions.isSupported();
        body.hidden = true;
        reason.hidden = false;
        reason.textContent = ui('captions.translate.unsupported');
        return;
      }
      const chosen = captionTranslation.targets(), offline = isOffline(), hidden = [], said = [], notes = [], toGet = this.translationsToGet(), source = captionTranslation.source();
      const rows = captionTranslation.choices().map(code => {
        const item = captionTranslation.item(code), state = item.translator ? 'available' : item.state;
        if (!state) return '';
        if (state === 'unavailable' || state === 'blocked' || (offline && state !== 'available')) { hidden.push(captionTranslation.nameOf(code)); said.push({ subject: source + ' \u2192 ' + code, raw: item.raw }); return ''; }
        const on = chosen.includes(code), full = !on && chosen.length >= CONFIG.captions.maxTargets;
        const watched = downloadWatch.note('tr-' + code);
        notes.push(watched || ui('captions.translate.' + (on && item.waiting ? 'waiting' : state === 'downloading' ? 'downloadingBrowser' : state)));
        const retry = downloadWatch.needsRetry('tr-' + code), canGet = !item.translator && !item.pending && retry;   // (the switch downloads: a button only after a failure, Try again, or for a chosen one that waits for a click)
        const get = (on && toGet.includes(code)) || (canGet && !full) ? '<button type="button" data-get="' + escapeHtml(code) + '">' + escapeHtml(ui(retry ? 'download.retry' : state === 'unknown' ? 'models.tryDownload' : 'download.now')) + '</button>' : '';
        return '<div class="captions-target-row"><label class="check-field captions-target"><input type="checkbox" data-target="' + escapeHtml(code) + '"' + (on ? ' checked' : '') + (full ? ' disabled' : '') + '>' +
          '<span><b>' + escapeHtml(captionTranslation.nameOf(code)) + (state === 'available' ? '' : internetBadge('first')) + '</b><small></small></span></label>' + get + '</div>';
      }).join('');
      const list = byId('captionsTargets');
      if (list.innerHTML !== rows) list.innerHTML = rows;
      list.querySelectorAll('.captions-target small').forEach((small, i) => { if (small.textContent !== notes[i]) small.textContent = notes[i]; });
      body.hidden = !rows;
      box.hidden = !rows && !hidden.length;
      const only = byId('captionsTranslatedOnly');
      only.checked = !!liveCaptions.saved().translatedOnly;
      only.disabled = !chosen.length;
      const blocked = captionTranslation.choices().some(code => captionTranslation.item(code).state === 'blocked');
      reason.hidden = !hidden.length;
      const browser = aiBrowserOf(navigator.userAgent).name || ui('models.theBrowser');
      reason.textContent = blocked ? ui('captions.translate.blocked') : ui(offline ? 'captions.translate.hiddenOffline' : 'captions.translate.hidden', { list: hidden.join(', ') }) + (offline ? '' : ' ' + modelSaysText(browser, said));
    },

    /** The presenter view's captions row (shown while captions are on): the state, a download button, translated languages, Stop. */
    setUpPanel(panel) {
      panel.querySelector('.presenter-captions-download').addEventListener('click', event => { event.currentTarget.blur(); this.downloadAll(); });
      const stop = panel.querySelector('.presenter-captions-stop');
      stop.addEventListener('click', event => { event.currentTarget.blur(); liveCaptions.stop(); transcriptKeeper.setStopped(true); });
      const mic = microphone.picker(true);
      stop.before(mic);   // (the microphone can be changed during the talk)
      presenter.cleanups.push(() => microphone.pickers.delete(mic));
      const row = panel.querySelector('.presenter-captions-row');
      const label = row.querySelector('.presenter-prompter-label'), phoneLayout = matchMedia('(max-width: 699px), (orientation: portrait) and (pointer: coarse) and (max-width: 1100px)');
      const toggle = () => { row.classList.toggle('show-mic'); label.setAttribute('aria-expanded', String(row.classList.contains('show-mic'))); };
      const mark = () => {   // (a phone layout: the label is a button that opens the microphone list; wide: plain words)
        ['role', 'tabindex', 'aria-expanded'].forEach(name => label.removeAttribute(name));
        if (!phoneLayout.matches) return;
        label.setAttribute('role', 'button'); label.tabIndex = 0; label.setAttribute('aria-expanded', String(row.classList.contains('show-mic')));
      };
      label.addEventListener('click', toggle);   // (a phone: the microphone list is behind the label)
      label.addEventListener('keydown', event => { if (phoneLayout.matches && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); toggle(); } });
      phoneLayout.addEventListener('change', mark);
      presenter.cleanups.push(() => phoneLayout.removeEventListener('change', mark));   // (the query outlives the panel)
      mark();
      this.renderPresenter();
    },
    /** A translation language in the presenter view's row: "EN" when it works, else what it waits for ("FR downloading 40%", "FR needs a click"). */
    targetText(code) {
      const item = captionTranslation.item(code), name = code.toUpperCase(), watched = downloadWatch.state('tr-' + code);
      if (item.translator) return name;
      if (downloadWatch.needsRetry('tr-' + code)) return ui(watched.phase === 'stalled' ? 'captions.trStuck' : 'captions.trFailed', { code: name });
      if (watched && watched.phase === 'downloading') return ui('captions.trDownloading', { code: name, percent: Math.round(watched.share * 100) });
      if (item.pending) return ui('captions.trPreparing', { code: name });
      return ui('captions.trNeedsClick', { code: name });
    },
    /** Shows the live-caption row of the presenter view while captions are on (each translation language with its state in words). */
    renderPresenter() {
      const panel = presenter.panel, row = panel && panel.querySelector('.presenter-captions-row');
      if (!row) return;
      const wasHidden = row.hidden;
      row.hidden = !liveCaptions.on;
      if (row.hidden) return;
      if (wasHidden) row.scrollIntoView({ block: 'nearest' });   // (a phone's side column scrolls: the new row comes into view, above the pinned tools)
      const targets = captionTranslation.targets().filter(code => captionTranslation.item(code).state !== 'unavailable');
      const state = row.querySelector('.presenter-captions-state');
      const text = this.stateText() + (targets.length ? ' · ' + ui('captions.translatedTo', { list: targets.map(code => this.targetText(code)).join(', ') }) : '');
      if (state.textContent !== text) state.textContent = text;   // (a status line: written only when it changes)
      state.dataset.mode = liveCaptions.machine.mode;
      state.title = this.detailText();   // (what the browser itself said, e.g. "Chrome says: unavailable for nl-BE")
      const title = row.querySelector('.presenter-prompter-label');
      setInternetBadge(title, captionNetKind(liveCaptions.machine));
      const download = row.querySelector('.presenter-captions-download'), label = this.presenterLabel();
      const calm = ['on-device', 'server'].includes(liveCaptions.machine.mode) && !targets.length && !label;   // (it works and there is nothing to add: one line, the state in the tooltip)
      state.toggleAttribute('data-calm', calm);
      row.classList.toggle('is-roomy', !calm);
      title.title = text;
      download.hidden = !label;
      download.textContent = label;
      download.disabled = this.speechBusy() && !this.translationsToGet().length;
    },
  };
