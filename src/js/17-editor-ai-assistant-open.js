//@ Section 17: aiAssistant continued: the panel opened and closed, the page events it follows, the download question, Show me and the cards, Stop and the phase ticker.
//@ inside: const aiAssistant = { ... } (from 17-editor-ai-assistant-panel)
//@ uses: aiDlModel, aiLocalSize, SHARE_CARDS, editorShare, onDeviceAI, editor, editorCanvas, motion, playAgain, isTabStop, ui, showToast, editorCommands, MENUS, localAI (from 17-editor-ai, 17-editor-core-editor, 04-texts, 20c-commands-menu-table, 05-sync, 20c-commands-menus, 17-editor-ai-download)
//@ where: editor-only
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
      if (!this.result) this.drawChanges(); else if (!panel.querySelector('.ai-actions [data-ai-pick]')) this.drawActions();   // (the same proposal keeps the ticks and "Keep mine" the person set)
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
      if (!quiet && this.controller) document.addEventListener('editor-closed', this.stopOnClose || (this.stopOnClose = () => this.stop()), { once: true });   // (G6: the panel was closed by hand and the editor closes later: the question on its way stops then)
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

