//@ Section 20e: editorHelp, the keyboard shortcuts sheet, the What's new card and the "what is this" pop-ups of the panel.
//@ uses: editorFind, hasPresenterView, toastCentre, editor, editorCommands, editorTour, keyListHtml, applyInterfaceTexts, uiIcon, fadeOut, showToast, runSafely, escapeHtml, keycapsHtml, keyWords, IS_MAC (from 17-editor-core-editor, 20c-commands-menus, 20c-editor-commands-2, 11-presenter-drawers, 04-texts, 03b-icons, 03c-interface, 03-helpers)
//@ where: editor-only
  /* ===========================================================================
     20e. HELP AND LEARNING (editorHelp; css/13 "Help and learning")
     Help › Keyboard shortcuts (or ?): a sheet of the keys grouped by task, a search field that finds a key by its words,
     keys drawn as keycaps and named for this computer (⌘ on a Mac). Help › What's new: a small card of the latest changes,
     shown once after an update. What is this: with Tips off, every explanation the panel has (a field's small text, a
     note) sits behind a small ⓘ that opens a short pop-up; with Tips on they are written out in the panel as before.
     =========================================================================== */
  /** The sheet's groups, everyday first: [heading, keys (editor.key_<name> and editor.key_<name>Text)]. */
  const SHORTCUT_GROUPS = [
    ['editor.keysEveryday', ['ctrlS', 'ctrlShiftS', 'ctrlZ', 'ctrlY', 'ctrlC', 'ctrlX', 'ctrlV', 'ctrlD', 'delete', 'enter', 'f2', 'escape', 'ctrlK', 'ctrlF', 'ctrlAltEnter', 'f7', 'ctrlP', 'question']],
    ['editor.keysText', ['ctrlShiftSize', 'ctrlShiftAlign']],
    ['editor.keysArrange', ['tab', 'ctrlA', 'ctrlSpace', 'altUp', 'shiftClick', 'arrows', 'ctrlShiftArrows', 'ctrlUpDown', 'altDrag', 'ctrlDrag', 'shiftCorner', 'ctrlResize', 'shiftRotate', 'altTurn', 'altHover', 'ctrlAltCV', 'frontBack', 'ctrlG', 'ctrlAltL', 'rightClick', 'doubleClick']],
    ['editor.keysSlides', ['pages', 'ctrlM', 'ctrlShiftD', 'overview', 'zoom', 'zoomSelection', 'space', 'grid', 'timeline', 'focus', 'notes', 'f11', 'f5']],
    ['editor.keysSlideList', ['listMove', 'listPick', 'listAll', 'listCopy', 'listMoveSlide', 'listDuplicate', 'listDelete', 'listNew', 'listChapter']],   // (round 302: the keys with a slide of the list in focus)
    ['editor.keysKeyboard', ['f6', 'f10', 'shiftF10']],
  ];
  /** Round 308: a key's text as [the short line the sheet shows, the rest] (the rest goes to the row's tooltip, and shows under it while searching): a text of up to 44 letters stays whole; else it is cut after its first sentence, before a closing note in brackets, or at the first "; ". */
  function shortcutParts(text) {
    const words = String(text || '');
    if (words.length <= 44) return [words, ''];
    const dot = words.search(/(?<!\be\.g)\. /), paren = words.indexOf(' ('), semi = words.indexOf('; ');
    if (dot >= 12) return [words.slice(0, dot), words.slice(dot + 2)];
    if (paren >= 12 && words.endsWith(')')) return [words.slice(0, paren), words.slice(paren + 2, -1)];
    if (semi >= 12) return [words.slice(0, semi), words.slice(semi + 2)];
    return [words, ''];
  }
  /** What's new: [icon, title, text] (interface texts "editor.new<Name>" and "editor.new<Name>Text"). */
  const WHATS_NEW = [['layoutTemplate', 'Ideas'], ['list', 'Outline'], ['image', 'Shape'], ['table', 'Table'], ['pen', 'Ink'], ['mic', 'Coach'], ['text', 'Voice'], ['download', 'Export'], ['video', 'Take']];
  const WHATS_NEW_KEY = 'presentation-editor.whatsnew', WHATS_NEW_VERSION = 'round-184';

  const editorHelp = {
    pop: null,        // the pop-up of an ⓘ (one for the whole editor)
    popTarget: null,  // the ⓘ it belongs to

    /* ======== SHORTCUTS ======== */

    /** One row: what a key does, then the key as keycaps. `find` is what a search looks in (the written names: "ctrl" finds ⌘ too). */
    shortcutRowHtml(name) {
      const keys = ui('editor.key_' + name), what = ui('editor.key_' + name + 'Text');
      const [line, more] = shortcutParts(keyWords(what));   // (round 308: one short line; the rest in the tooltip, said by a screen reader, and shown while searching)
      return '<div data-find="' + escapeHtml((keys + ' ' + what).toLowerCase()) + '"' + (more ? ' title="' + escapeHtml(keyWords(what)) + '"' : '') + '><span>' + escapeHtml(line) + (more ? '<small class="shortcuts-more"> ' + escapeHtml(more) + '</small>' : '') + '</span><span class="keys-list">' + keycapsHtml(keys) + '</span></div>';
    },
    /** Help › Keyboard shortcuts (or ?). */
    shortcuts() {
      const dialog = editor.openDialog(ui('editor.shortcutsTitle'), { close: true, icon: 'keyboard' });
      const grid = dialog.querySelector('.editor-template-grid');
      const groups = SHORTCUT_GROUPS.map(([title, names]) => [title, names.map(name => this.shortcutRowHtml(name)).join('')]);
      if (hasPresenterView()) groups.push(['editor.shortcutsPresenting', keyListHtml()]);   // (the Keys drawer's list, section 11: the pen, the spotlight, a black screen…; round 255: a copy without the presenter view has none)
      grid.innerHTML = '<div class="shortcuts-sheet"><div class="shortcuts-top"><label class="shortcuts-find">' + uiIcon('search') +
        '<input type="search" autocomplete="off" data-ui-placeholder="editor.keysFind" aria-label="' + escapeHtml(ui('editor.keysFind')) + '"></label>' +
        '<span class="shortcuts-system">' + escapeHtml(ui(IS_MAC ? 'editor.keysForMac' : 'editor.keysForPc')) + '</span></div>' +
        '<div class="shortcuts-cols">' + groups.map(([title, rows]) => '<section class="shortcuts-group"><h4>' + escapeHtml(ui(title)) + '</h4><div class="keys-drawer-list">' + rows + '</div></section>').join('') + '</div>' +
        '<p class="shortcuts-none" role="status" hidden>' + escapeHtml(ui('editor.keysNone')) + '</p>' +
        '<p class="shortcuts-foot">' + escapeHtml(ui('editor.keysPaletteTip', { keys: '@' })).replace('@', keycapsHtml('Ctrl+K')) + '</p></div>';
      applyInterfaceTexts(grid);
      grid.querySelectorAll('.keys-drawer-list > div:not([title]) > span:first-child').forEach(span => {   // (round 308: the presenting keys' rows are short too)
        const [line, more] = shortcutParts(span.textContent.trim());
        if (!more || span.children.length) return;
        span.parentElement.title = span.textContent.trim();
        span.textContent = line;
        span.insertAdjacentHTML('beforeend', '<small class="shortcuts-more"> ' + escapeHtml(more) + '</small>');
      });
      const find = grid.querySelector('input'), none = grid.querySelector('.shortcuts-none');
      find.addEventListener('input', () => {   // words ("copy slide"): only the keys whose name or text has them all
        const words = find.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
        let shown = 0;
        grid.querySelectorAll('.shortcuts-group').forEach(group => {
          const rows = Array.from(group.querySelectorAll('.keys-drawer-list > div'));
          rows.forEach(row => { const text = row.dataset.find || row.textContent.toLowerCase(); row.hidden = !words.every(word => /[^\p{L}\p{N}]/u.test(word) ? text.includes(word) : text.split(/[^\p{L}\p{N}]+/u).some(part => part.startsWith(word))); });
          group.hidden = rows.every(row => row.hidden);
          shown += rows.filter(row => !row.hidden).length;
        });
        none.hidden = shown > 0;
        grid.querySelector('.shortcuts-sheet').classList.toggle('is-finding', words.length > 0);
      });
    },

    /* ======== WHAT'S NEW ======== */

    /** Help › What's new (`asked`: the keyboard goes to it), and once after an update: a card at the corner; it stays until it is closed. */
    whatsNew(asked) {
      const old = editor.element.querySelector('.help-new');
      if (old) { old.querySelector('button').focus(); return; }
      this.opener = asked && focusReturn.origin && focusReturn.origin.isConnected ? focusReturn.origin : null;   // (opened from the Help menu: Esc gives the keyboard back to that menu's button)
      const card = document.createElement('section');
      card.className = 'help-new';
      card.setAttribute('aria-labelledby', 'helpNewTitle');
      card.innerHTML = '<h3 id="helpNewTitle">' + escapeHtml(ui('editor.whatsNewTitle')) + '</h3><p>' + escapeHtml(ui('editor.newIntro')) + '</p><ul>' +
        WHATS_NEW.map(([icon, name]) => '<li>' + uiIcon(icon) + '<span><b>' + escapeHtml(ui('editor.new' + name)) + '</b> ' + escapeHtml(keyWords(ui('editor.new' + name + 'Text'))) + '</span></li>').join('') + '</ul>' +
        '<div class="help-new-foot"><button type="button" class="help-new-all">' + escapeHtml(ui('editor.newSeeAll', { count: WHATS_NEW.length })) + '</button><button type="button" class="help-new-tour">' + escapeHtml(ui('editor.newTour')) + '</button><button type="button" class="help-new-ok">' + escapeHtml(ui('editor.newOk')) + '</button></div>';
      card.querySelector('.help-new-ok').addEventListener('click', () => this.closeNew());
      card.querySelector('.help-new-all').addEventListener('click', event => { card.classList.add('is-all'); event.currentTarget.hidden = true; });   // (the top three first; the rest on request)
      card.querySelector('.help-new-tour').addEventListener('click', () => { fadeOut(card); editorTour.start(); });
      card.addEventListener('keydown', event => { if (event.key === 'Escape') { event.stopPropagation(); this.closeNew(); } });
      toastCentre.avoid = toast => {   // (a message that would sit over the card stands above it: the card's last line stays readable)
        const shown = editor.element && editor.element.querySelector('.help-new:not(.is-leaving)');
        if (!shown) return;
        const message = toast.getBoundingClientRect(), box = shown.getBoundingClientRect();
        if (message.right > box.left && message.left < box.right && message.bottom > box.top) toast.style.bottom = Math.ceil(innerHeight - box.top + 10) + 'px';
      };
      editor.element.appendChild(card);   // (placed over the slide area by its grid cell, css: the panel stays in view, and the slide's keys stay the slide's)
      if (asked) card.querySelector('.help-new-ok').focus({ preventScroll: true });
      try { localStorage.setItem(WHATS_NEW_KEY, WHATS_NEW_VERSION); } catch (e) { /* it may show again next time */ }
    },
    /** Esc: closes the What's new card when it shows (the keyboard goes back to the slide if it was on the card). True when it was open. */
    closeNew() {
      const card = editor.element.querySelector('.help-new:not(.is-leaving)');
      if (!card) return false;
      const had = card.contains(document.activeElement);
      fadeOut(card);
      const opener = this.opener;
      this.opener = null;
      if (had && opener && opener.isConnected && opener.getClientRects().length) opener.focus({ preventScroll: true });
      else if (had) editor.focusRegion(0, true);
      return true;
    },
    /** The editor has opened: the start screen is on for a new user (they need no news); else the card shows once per update (not over an empty deck: its card says what to do first). */
    onOpen() {
      let seen = true, first = false;
      try { const kept = localStorage.getItem(WHATS_NEW_KEY); seen = kept === WHATS_NEW_VERSION; first = kept === null; } catch (e) { /* no storage: never by itself */ }
      if (first) { try { localStorage.setItem(WHATS_NEW_KEY, WHATS_NEW_VERSION); } catch (e) { /* no storage */ } return; }   // (a first visit: nothing is new yet)
      if (editorWelcome.layer) { try { localStorage.setItem(WHATS_NEW_KEY, WHATS_NEW_VERSION); } catch (e) { /* no storage */ } return; }
      if (!seen) setTimeout(() => { if (editor.isOpen() && helpSurface.claim('whats-new') && !editorWelcome.coach && !editorFind.isOpen() && editor.modelScenes().length && !editor.history.length && !deck.querySelector('.toast')) runSafely('whats new', () => this.whatsNew()); }, 1400);
    },

    /* ======== WHAT IS THIS ======== */

    /** After the panel is drawn: each explanation gets an ⓘ (shown with Tips off): a field's small text, a note as "About this". */
    markHelp(body) {
      this.hideHelp();
      let counter = 0;
      body.querySelectorAll('.editor-field').forEach(field => {   // (a field is named by its label text only, not by its note, buttons and ⓘ)
        const name = field.querySelector(':scope > span');
        if (!name) return;
        name.id = name.id || 'fieldName' + (++counter) + '-' + Math.random().toString(36).slice(2, 6);
        field.querySelectorAll('input, select, textarea').forEach(input => { if (!input.hasAttribute('aria-label')) input.setAttribute('aria-labelledby', name.id); });
      });
      body.querySelectorAll('.editor-field > small').forEach(note => {
        const field = note.parentElement, name = field.querySelector(':scope > span'), label = name ? ui('editor.helpField', { field: name.textContent.trim() }) : ui('editor.helpWhat');
        field.classList.add('has-help');
        field.removeAttribute('title');   // (the pop-up is the explanation now, not the browser's tooltip too)
        field.insertAdjacentHTML('beforeend', '<i class="help-dot" role="button" tabindex="0" data-help="' + escapeHtml(note.textContent) + '" aria-label="' + escapeHtml(label) + '">' + uiIcon('info') + '</i>');
      });
      body.querySelectorAll('.editor-note.is-tip').forEach(note => {
        note.insertAdjacentHTML('beforebegin', '<button type="button" class="help-about" data-help="' + escapeHtml(note.textContent) + '">' + uiIcon('info') + '<span>' + escapeHtml(ui('editor.helpAbout')) + '</span></button>');
      });
    },
    /** Once per editor: the pop-up follows the pointer on an ⓘ, the keyboard on it, or a tap. */
    setUp(element) {
      const helpOf = event => event.target.closest && event.target.closest('[data-help]');
      element.addEventListener('pointerover', event => { const target = helpOf(event); if (target && event.pointerType === 'mouse') this.showHelp(target); });
      element.addEventListener('pointerout', event => { if (helpOf(event) && event.pointerType === 'mouse') this.hideHelp(); });
      element.addEventListener('focusin', event => { const target = helpOf(event); if (target) this.showHelp(target); });
      element.addEventListener('focusout', event => { if (helpOf(event)) this.hideHelp(); });
      element.addEventListener('click', event => { const target = helpOf(event); if (target) { event.preventDefault(); this.showHelp(target); } });   // (a tap; inside a label it must not go to the field)
      element.addEventListener('keydown', event => {
        if (event.key === 'Escape') this.hideHelp();
        else if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('.help-dot')) { event.preventDefault(); this.showHelp(event.target); }
      }, true);
      document.addEventListener('pointerdown', event => { if (!helpOf(event)) this.hideHelp(); });
    },
    /** Shows the "what is this" pop-up of a panel field beside `target`. */
    showHelp(target) {
      if (!this.pop) {
        this.pop = document.createElement('div');
        this.pop.className = 'help-pop';
        this.pop.id = 'editorHelpPop';
        this.pop.setAttribute('role', 'tooltip');
        editor.element.appendChild(this.pop);
      }
      const pop = this.pop;
      pop.textContent = target.dataset.help;
      pop.hidden = false;
      const box = target.getBoundingClientRect(), width = pop.offsetWidth, height = pop.offsetHeight;
      const below = window.innerHeight - box.bottom > height + 16;
      pop.style.left = clamp(box.left + box.width / 2 - width / 2, 8, window.innerWidth - width - 8) + 'px';
      pop.style.top = (below ? box.bottom + 8 : box.top - height - 8) + 'px';
      if (this.popTarget && this.popTarget !== target) this.popTarget.removeAttribute('aria-describedby');
      this.popTarget = target;
      target.setAttribute('aria-describedby', 'editorHelpPop');
    },
    /** Hides the "what is this" pop-up. */
    hideHelp() {
      if (this.pop) this.pop.hidden = true;
      if (this.popTarget) this.popTarget.removeAttribute('aria-describedby');
      this.popTarget = null;
    },
  };
