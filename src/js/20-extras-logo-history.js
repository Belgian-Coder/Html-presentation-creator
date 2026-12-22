//@ Section 20: editorLayers methods for the logo, the undo history and the pop-up list, end of editorLayers.
//@ inside: const editorLayers = { ... } (from 20-extras-canvas-slides; the object ends here)
//@ uses: editor, stage, editorCanvas, escapeHtml, editorTools, scenes, CONFIG, SHAPES, applyCueState, slideMorph (from 17-editor-core-editor, 02-state, 18-editor-canvas, 03-helpers, 19-tools-animations-2, 01-config, 19-tools-animations, 06-behaviours, 07-components-agenda-morph)
//@ where: editor-only
    /* ======== LOGO ======== */

    /** The Logo group of the Presentation tab. */
    logoPanelHtml() {
      const logo = editor.modelStage().querySelector(':scope > .logo');
      if (!logo) return '';
      const corner = logo.getAttribute('data-corner') || '';
      const corners = LOGO_CORNERS.map(([value, label]) => '<option value="' + value + '"' + (value === corner ? ' selected' : '') + '>' + escapeHtml(ui(label)) + '</option>').join('');
      const check = (field, on, label) => '<label class="editor-check"><input type="checkbox" data-logo-field="' + field + '"' + (on ? ' checked' : '') + '><span>' + escapeHtml(ui(label)) + '</span></label>';
      return '<h4 class="editor-logo-heading" data-ui="editor.sectionLogo"></h4>' +
        '<div class="editor-buttons"><button data-action="replace-logo" data-ui="editor.replaceLogo"></button></div>' +
        check('show', !logo.hasAttribute('hidden'), 'editor.logoShow') +
        '<div class="editor-row">' + editor.field('editor.logoCorner', '<select data-logo-field="corner">' + corners + '</select>') +
        editor.field('editor.logoSize', '<input type="number" min="10" max="100" step="1" data-step-by="5" data-logo-field="size" value="' + this.logoSize(logo) + '">') + '</div>' +
        check('large', logo.getAttribute('data-large') !== 'off', 'editor.logoLarge');
    },
    /** Size in the corner, in % of the logo's full size (the CSS default is 37%). */
    logoSize(logo) {
      const match = (logo.getAttribute('style') || '').match(/--logo-scale:\s*([\d.]+)/);
      return match ? Math.round(parseFloat(match[1]) * 100) : 37;
    },
    /** A Logo field changed: one undo step. */
    setLogo(input) {
      const logo = editor.modelStage().querySelector(':scope > .logo');
      if (!logo) return;
      const field = input.dataset.logoField;
      editor.edit(() => {
        if (field === 'show') logo.toggleAttribute('hidden', !input.checked);
        else if (field === 'large') { if (input.checked) logo.removeAttribute('data-large'); else logo.setAttribute('data-large', 'off'); }
        else if (field === 'corner') { if (input.value) logo.setAttribute('data-corner', input.value); else logo.removeAttribute('data-corner'); }
        else if (field === 'size') {
          const typed = parseFloat(input.value);
          const percent = Number.isFinite(typed) ? clamp(Math.round(typed), 10, 100) : 37;   // empty or not a number: normal size
          logo.style.removeProperty('--logo-scale');
          if (percent !== 37) logo.style.setProperty('--logo-scale', String(percent / 100));
          if (!logo.getAttribute('style')) logo.removeAttribute('style');
        }
      }, { node: logo });
    },
    /** A click on the logo on the canvas: the Presentation tab, scrolled to the Logo group. */
    openLogoSettings() {
      editorCanvas.selectElement(null);
      editor.panelTab = 'deck';
      editor.renderPanel();
      editorCommands.openDock('right');   // a hidden panel: show it (section 20c)
      const heading = editor.element.querySelector('.editor-logo-heading');
      const body = editor.element.querySelector('.editor-panel-body');
      if (heading && body) body.scrollTop += heading.getBoundingClientRect().top - body.getBoundingClientRect().top;   // only the panel scrolls
    },

    /** A row's name in the Layers tab: its own name; a block that holds several others by what it is and how many
        ("Cards · 3 items", not all their words run together); else its text or kind (labelOf). Its text is the row's tooltip. */
    layerName(element) {
      const own = this.cleanName(element.getAttribute('data-editor-name'));
      if (own) return '“' + own + '”';
      const blocks = Array.from(element.children).filter(child => !INLINE_TAGS.has(child.tagName) && !child.matches('.speaker-notes, style, script, svg'));
      if (blocks.length >= 2) return editorCanvas.partNameOf(element) + ' · ' + ui('editor.layerItems', { count: blocks.length });
      return editorTools.labelOf(element);
    },

    /* ======== UNDO HISTORY ======== */

    /* ---- History (▾ next to Undo): the last changes by name, a timeline with an icon for the kind of change ---- */
    /** The icon of an undo step, from what it changed: slides added or removed, reordered, a theme, a comment, text, or looks. */
    historyIcon(step, after) {
      const strip = html => html.replace(/<[^>]*>/g, '');
      const before = step.children, now = after.children;
      if (step.themeChange) return 'palette';
      if (before.length !== now.length) return now.length > before.length ? 'plus' : 'trash';
      const pairs = before.map((html, at) => [html, now[at]]).filter(([was, is]) => was !== is);
      if (!pairs.length) return 'settings';   // (the deck's own settings, a talk version, a block)
      if (before.slice().sort().join() === now.slice().sort().join()) return 'grip';   // (the same slides in another order)
      const quiet = html => html.replace(/ data-(?:editor-note(?:-done)?|review-ids)="[^"]*"/g, '');
      if (pairs.every(([was, is]) => quiet(was) === quiet(is))) return 'comment';
      return pairs.some(([was, is]) => strip(was) !== strip(is)) ? 'type' : 'sliders';
    },
    /** The History list under `button`: the last 20 changes, a press undoes back to one. */
    openHistory(button) {
      const steps = editor.history.slice(-20), live = editor.snapshot();
      const time = ms => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const rows = steps.map((step, i) => '<button role="menuitem" data-action="history-go" data-steps="' + (steps.length - i) + '"><span class="history-icon">' + uiIcon(this.historyIcon(step, steps[i + 1] || live)) + '</span>' +
        '<span class="history-text"><b>' + escapeHtml(step.label || ui('editor.historyChange')) + '</b><small>' + escapeHtml([step.where, step.time ? time(step.time) : ''].filter(Boolean).join(' · ')) + '</small></span></button>').reverse();
      this.openList(button, 'editor-history', steps.length ? '<p class="history-now"><span aria-hidden="true"></span>' + escapeHtml(ui('editor.historyNow')) + '</p>' + rows.join('') + '<p class="editor-note history-hint">' + escapeHtml(ui('editor.historyHint')) + '</p>' :
        emptyState('history', 'editor.historyEmpty', 'editor.historyEmptyNext'));
    },
    /** A pop-up list under a bar button (History, + Insert): one at a time; a second click on its button closes it. */
    openList(button, className, innerHtml) {
      if (this.closeHistory()) return;
      const list = this.historyList = document.createElement('div');
      this.historyButton = button;   // keyboard: Esc gives it the focus back
      this.historyOpener = document.activeElement;   // (round 255: where the keyboard was, for a list opened from a menu row, whose button cannot take it)
      list.className = 'editor-menu ' + className;
      list.innerHTML = innerHtml;
      list.setAttribute('role', list.querySelector('[role="menuitem"]') ? 'menu' : 'group');   // (a menu has menu items; a gallery or a list of choices is a labelled group)
      list.setAttribute('aria-label', button.getAttribute('aria-label') || button.textContent.trim() || button.title);   // (named by its button)
      button.setAttribute('aria-expanded', 'true');
      editor.element.appendChild(list);
      const box = button.getBoundingClientRect();
      list.style.left = box.left + 'px';
      list.style.top = box.bottom + 6 + 'px';
      const room = window.innerWidth - 8 - (box.left + list.offsetWidth);   // (a wide list stays on the screen; offsetWidth: its size without the opening animation's scale)
      if (room < 0) list.style.left = Math.max(8, box.left + room) + 'px';
      // (no room below the button but more above, e.g. the selection bar near the bottom: it opens upward)
      const below = window.innerHeight - box.bottom - 14, above = box.top - 14;
      if (list.offsetHeight > below && above > below) {
        list.style.top = Math.max(8, box.top - 6 - Math.min(list.offsetHeight, above)) + 'px';
        fitMenuOnScreen(list);
      } else fitMenuOnScreen(list, true);   // (a long list scrolls, under its button)
      const first = list.querySelector('.gallery-tile.is-current:not(:disabled), [aria-current]:not(:disabled)') || list.querySelector('button');   // (a gallery: on the current choice)
      if (first) first.focus();
      else { list.tabIndex = -1; list.focus(); }   // (an empty list: the keyboard is in it, so Esc closes it)
      this.historyOutside = event => { if (!list.contains(event.target) && !button.contains(event.target)) this.closeHistory(); };   // ▾ itself toggles it
      document.addEventListener('pointerdown', this.historyOutside, true);
    },
    /** Keys while the list is open: arrows, Home and End move through it, Enter and Space press the item, any other key
        closes it; nothing reaches the slide. True when the list was open. */
    onHistoryKey(event) {
      if (!this.historyList) return false;
      if (event.key !== 'Escape' && event.target && event.target.closest && event.target.closest('.insert-search')) return false;   // (typing in the + Insert search: the list stays open)
      const items = Array.from(this.historyList.querySelectorAll('button')).filter(item => item.getClientRects().length);   // (not the ones of a hidden tab)
      const index = items.indexOf(document.activeElement);
      if (event.isComposing || ['Shift', 'Control', 'Alt', 'AltGraph', 'Meta', 'CapsLock', 'Dead'].includes(event.key)) return true;   // (on the way to a character, not a key of its own)
      if (['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) {   // (← → too: a gallery is a grid)
        event.preventDefault();
        const target = index < 0 ? items[0] : gridNeighbour(items, index, event.key);   // (works in a gallery grid and in a plain list)
        if (target) target.focus();
      } else if (this.typeIntoInsertSearch(event)) {
        /* a letter typed on a tile of + Add: it goes into the search field */
      } else if (event.key !== 'Enter' && event.key !== ' ') {
        event.preventDefault();
        const back = this.focusBackTo();
        this.closeHistory();
        if (back) back.focus();
      }
      return true;
    },
    /** A character typed while a tile of + Add has the keyboard (a tablet or phone puts it on the first tile): it goes into the search field, which takes the keyboard. True when it did. */
    typeIntoInsertSearch(event) {
      const list = this.historyList, search = list.matches && list.matches('.editor-insert-menu') ? list.querySelector('.insert-search') : null;
      if (!search || event.key.length !== 1 || event.key === ' ' || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return false;
      event.preventDefault();
      search.focus({ preventScroll: true });
      search.setRangeText(event.key, search.selectionStart ?? search.value.length, search.selectionEnd ?? search.value.length, 'end');   // (at the caret, over selected words)
      search.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    },
    /** Where the keyboard goes when the open list closes: its button when that can take it, else where the keyboard was when it opened, else the open slide's line in the list. */
    focusBackTo() {
      const usable = item => !!item && item.isConnected && item !== document.body && !!item.getClientRects().length && !item.closest('[inert]') && (item.matches('button, input, select, textarea, [tabindex]') && item.tabIndex >= -1);
      if (usable(this.historyButton) && this.historyButton.matches('button, [tabindex]')) return this.historyButton;
      if (usable(this.historyOpener) && !(this.historyList && this.historyList.contains(this.historyOpener))) return this.historyOpener;
      const line = editor.element && editor.element.querySelector('.editor-slide-list > li[tabindex="0"]');
      return line && line.getClientRects().length ? line : editor.element ? editor.element.querySelector('.editor-canvas-scroll') : null;
    },
    /** True when the list was open. */
    closeHistory() {
      if (!this.historyList) return false;
      if (editor.byKeyboard && this.historyList.contains(document.activeElement) && !this.historyList.matches('.editor-insert-menu')) { const back = this.focusBackTo(); if (back) back.focus({ preventScroll: true }); }   // (a choice made with the keyboard: it stays at the button)
      fadeOut(this.historyList);
      this.historyList = null;
      this.historyButton.setAttribute('aria-expanded', 'false');
      editorGallery.stopHover();   // (a preview under the pointer stops with the list)
      document.removeEventListener('pointerdown', this.historyOutside, true);
      return true;
    },
  };
