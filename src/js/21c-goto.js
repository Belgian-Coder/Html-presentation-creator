//@ Section 21c: goToBox, Ctrl+K "Go to…" for a viewer: one box that finds slides (by heading or words) and settings together, each with its key.
//@ uses: settingsMatch, settingsScore, foldSearchText, settingsPanel, SETTINGS_GROUPS, KEYS, keyLabel, viewerKeys, slideJump, talkRoutes, scenes, slideHeadingOf, titleOf, slideCounterText, goToSlide, state, deckLanguages, deck, sync, presenter, editorIsOpen, audienceIsHeld, focusReturn, trapTab, markInterface, ui, byId (from 13-settings-panel, 09-controls-input, 21b-viewer-keys, 09-controls-modal, 10-talk-routes, 03-helpers, 08-navigation, 02-state, 04b-languages, 05-sync, 10-timer, 03c-interface, 04-texts)
//@ where: shared
  /* ===========================================================================
     21c. GO TO… (Ctrl+K)
     One box for a viewer (a copy without the editor or presenter view too): type a few words and it lists the slides that
     hold them (their heading first, then their chapter, then their words, in the language the slides are shown in) and the
     Settings cards, each with its key (a slide's number: type it and Enter; a card's own key, else S for Settings).
     Arrows choose, Enter goes, Esc closes; a tap on a result goes. A dialog with a combobox over a listbox (aria-activedescendant).
     =========================================================================== */

  /** The results for `query`: groups [{ kind: 'slide' | 'setting', items }], the group with the best fit first, best fit first inside (a slide's number typed whole is the best fit; no words: the slides from `current` on and the first settings).
      `slides`: [{ index, number (0 for a backup slide), name, chapter, text }], `settings`: [{ key, name, text }]; `limits`: how many of each. */
  function goToResults(query, slides, settings, current, limits) {
    const cap = limits || { slides: 12, settings: 6 }, words = foldSearchText(query);
    if (!words) {
      const at = Math.max(0, slides.findIndex(slide => slide.index === current)), from = slides.slice(at).concat(slides.slice(0, at));
      return [{ kind: 'slide', items: from.slice(0, cap.slides) }, { kind: 'setting', items: settings.slice(0, Math.min(4, cap.settings)) }].filter(group => group.items.length);
    }
    const typed = /^\d+$/.test(words) ? words : '';
    const slideScore = slide => Math.max(typed && slide.number ? (String(slide.number) === typed ? 9 : String(slide.number).startsWith(typed) ? 3 : 0) : 0, settingsScore(query, { label: slide.name, title: slide.chapter, text: slide.text }));
    const rank = (items, score, count) => items.map((item, order) => ({ item, order, score: score(item) })).filter(entry => entry.score > 0)
      .sort((a, b) => (b.score - a.score) || (a.order - b.order)).slice(0, count);
    const found = [['slide', rank(slides, slideScore, cap.slides)], ['setting', rank(settings, setting => settingsScore(query, { label: setting.name, text: setting.text }), cap.settings)]];
    return found.filter(([, entries]) => entries.length).sort((a, b) => b[1][0].score - a[1][0].score).map(([kind, entries]) => ({ kind, items: entries.map(entry => entry.item) }));
  }

  const goToBox = {
    element: null,
    card: null,
    input: null,
    list: null,
    status: null,
    options: [],        // the results shown: { item, element }
    active: -1,         // the option Enter goes to
    returnTo: null,     // where the keyboard goes back to
    slides: [],         // the slides and settings searched, read when the box opens
    settings: [],

    /** True while the box is open. */
    isOpen() { return !!this.element && !this.element.hidden; },
    /** Whether this window may open the box: a viewer's window, not the audience or an extra window, the presenter view, the editor, a kiosk, Settings or a held screen. */
    available() {
      return !sync.isAudience && !sync.kind.follows && !presenter.panel && !editorIsOpen() && !settingsPanel.isOpen() && !audienceIsHeld() && !new URLSearchParams(location.search).has('booth');
    },
    /** Ctrl+K (Cmd+K): opens the box, or closes it when open; a key typed in a text field elsewhere stays the field's. True when the key was used. */
    onGlobalKey(event) {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'k') return false;
      if (this.isOpen()) { event.preventDefault(); event.stopPropagation(); this.close(); return true; }
      const field = document.activeElement;
      if (field && field.matches('input:not([type=checkbox], [type=radio], [type=range], [type=button]), textarea, select, [contenteditable]')) return false;
      if (!this.available()) return false;
      event.preventDefault(); event.stopPropagation();
      this.open();
      return true;
    },
    /** Opens the box: its results are read again (slides and settings), the keyboard is in the field. */
    open(opener) {
      if (this.isOpen()) return;
      if (viewerKeys.isOpen()) viewerKeys.close(true);
      if (slideJump.isOpen()) slideJump.close(true);
      if (!this.element) this.build();
      this.returnTo = (opener && opener.isConnected && opener.getClientRects().length ? opener : null) || focusReturn.take(this.element) || null;   // (from the phone's magnifier: the slide counter, not the hidden magnifier)
      this.slides = this.slideSource();
      this.settings = this.settingSource();
      this.card.setAttribute('aria-label', ui('goto.title'));
      this.input.setAttribute('aria-label', ui('goto.title'));
      this.input.placeholder = ui('goto.placeholder');
      this.list.setAttribute('aria-label', ui('goto.results'));
      const close = this.card.querySelector('.goto-close');
      close.title = ui('dialog.close'); close.setAttribute('aria-label', close.title);
      this.card.querySelector('.goto-hint').textContent = ui('goto.hint');
      this.input.value = '';
      this.element.hidden = false;
      this.input.setAttribute('aria-expanded', 'true');
      this.render('');
      this.input.focus({ preventScroll: true });
    },
    /** Closes the box; the keyboard goes back to where it was (not when `focusMoved`: a result took it on). */
    close(focusMoved) {
      if (!this.isOpen()) return;
      this.element.hidden = true;
      this.input.setAttribute('aria-expanded', 'false');
      const target = this.returnTo; this.returnTo = null;
      if (!focusMoved) focusReturn.restore(target);
    },
    /** Makes the box once: a dim backdrop, a dialog card with the field, Close, the list of results, a status line for screen readers and a line of keys. */
    build() {
      const root = this.element = document.createElement('div');
      root.className = 'goto-box';
      root.hidden = true;
      root.innerHTML = '<div class="goto-card" role="dialog" aria-modal="true"><div class="goto-head">'
        + '<input type="text" class="goto-input" role="combobox" aria-expanded="false" aria-controls="gotoList" aria-autocomplete="list" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go">'
        + '<button type="button" class="goto-close close-x"></button></div>'
        + '<div class="goto-list" id="gotoList" role="listbox"></div><p class="goto-status" role="status"></p><p class="goto-hint"></p></div>';
      markInterface(root);   // (the box is English whatever language the slides are in; the slides' words carry their own lang)
      this.card = root.firstElementChild;
      this.input = root.querySelector('.goto-input');
      this.list = root.querySelector('.goto-list');
      this.status = root.querySelector('.goto-status');
      this.input.addEventListener('input', () => this.render(this.input.value));
      this.card.addEventListener('keydown', event => this.onKey(event));
      root.addEventListener('mousedown', event => { if (!event.target.closest('input')) event.preventDefault(); });   // (a tap or click on a result keeps the keyboard in the field: no blur, no flicker of the on-screen keyboard)
      root.addEventListener('click', event => {
        if (event.target === root || event.target.closest('.goto-close')) { this.close(); return; }
        const option = event.target.closest('[role=option]');
        if (option) this.use(this.options.findIndex(entry => entry.element === option));
      });
      this.list.addEventListener('mousemove', event => { const option = event.target.closest('[role=option]'); const at = option ? this.options.findIndex(entry => entry.element === option) : -1; if (at >= 0 && at !== this.active) this.mark(at, false); });
      deck.appendChild(root);
    },
    /** The slides to search: [{ index, number, name, chapter, text }] in the order of the slide list; the words are the slide's own heading, chapter and text (its notes left out), in the language shown. */
    slideSource() {
      return talkRoutes.listOrder().map(index => {
        const scene = scenes[index], label = slideCounterText(index).split(' / ')[0];
        return { index, label, number: /^\d+$/.test(label) ? Number(label) : 0, name: slideHeadingOf(scene), chapter: titleOf(scene), text: this.wordsOf(scene) };
      });
    },
    /** The words of a slide (not its notes, run-time parts or hidden parts), spaces cleaned, the first 20,000 signs (all of it for any real slide). */
    wordsOf(scene) {
      const walker = document.createTreeWalker(scene, NodeFilter.SHOW_TEXT, { acceptNode: node => node.parentElement.closest('.speaker-notes, script, style, [hidden], [data-fx-runtime]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
      let text = '';
      while (text.length < 20000 && walker.nextNode()) text += ' ' + walker.currentNode.nodeValue;
      return text.replace(/\s+/g, ' ').trim().slice(0, 20000);
    },
    /** The Settings cards to search: [{ key (the heading's text key), name, page, text, keys }]; a card of a tool this copy lacks is left out. */
    settingSource() {
      const ownKeys = { 'settings.spotlightHeading': 'spotlight', 'settings.calmHeading': 'motion' };   // (a card with a key of its own; the others open with S)
      return Array.from(settingsPanel.element.querySelectorAll('#settingsSections section')).filter(card => !card.hidden && card.querySelector(':scope > .settings-head > h3[data-ui]')).map(card => {
        const key = card.querySelector(':scope > .settings-head > h3').dataset.ui, group = SETTINGS_GROUPS.find(([page]) => card.closest('.settings-page') && page === card.closest('.settings-page').dataset.page);
        const words = Array.from(card.querySelectorAll('[data-ui]')).map(part => ui(part.dataset.ui)).join(' ') + ' ' + (card.dataset.keywords ? ui(card.dataset.keywords) : '');
        return { key, name: ui(key), page: group ? ui(group[2]) : '', text: words, keys: [...new Set(KEYS[ownKeys[key] || 'settings'].map(keyLabel))] };
      });
    },
    /** Draws the results of `query`: a group of slides and a group of settings, each result its name, its chapter or page, and its key. */
    render(query) {
      const groups = goToResults(query, this.slides, this.settings, state.currentIndex);
      const code = deckLanguages.code || deckLanguages.originalCode;
      this.list.replaceChildren();
      this.options = [];
      groups.forEach((group, number) => {
        const holder = addNode(this.list, 'div', 'goto-group'), title = addNode(holder, 'div', 'goto-group-title', ui(group.kind === 'slide' ? 'goto.slides' : 'goto.settings'));
        title.id = 'gotoGroup' + number;
        holder.setAttribute('role', 'group'); holder.setAttribute('aria-labelledby', title.id);
        group.items.forEach(item => {
          const option = addNode(holder, 'div', 'goto-option');
          option.setAttribute('role', 'option'); option.setAttribute('aria-selected', 'false');
          option.id = 'gotoOption' + this.options.length;
          const main = addNode(option, 'span', 'goto-main'), name = addNode(main, 'span', 'goto-name', item.name), sub = addNode(main, 'span', 'goto-sub', group.kind === 'slide' ? item.chapter : item.page);
          if (group.kind === 'slide') { name.lang = code; sub.lang = code; if (item.index === state.currentIndex) option.classList.add('is-current'); }
          const keys = addNode(option, 'span', 'goto-keys');
          (group.kind === 'slide' ? [item.label] : item.keys).forEach(cap => addNode(keys, 'kbd', '', cap));
          this.options.push({ item, kind: group.kind, element: option });
        });
      });
      const words = query.trim();
      this.status.textContent = this.options.length ? this.options.length === 1 ? ui('goto.countOne') : ui('goto.countMany', { count: this.options.length }) : ui('goto.none', { query: words });
      this.list.classList.toggle('is-empty', !this.options.length);
      if (!this.options.length) { const none = addNode(this.list, 'div', 'goto-none', ui('goto.none', { query: words })); none.setAttribute('aria-hidden', 'true'); }
      this.mark(this.options.length ? 0 : -1, true);
    },
    /** Marks result `at` as the one Enter goes to (the field names it by aria-activedescendant) and scrolls it into sight; `scroll` false: the pointer moved it, no scrolling. */
    mark(at, scroll) {
      this.options.forEach(({ element }, index) => { element.setAttribute('aria-selected', index === at ? 'true' : 'false'); element.classList.toggle('is-active', index === at); });
      this.active = at;
      if (at < 0) { this.input.removeAttribute('aria-activedescendant'); return; }
      this.input.setAttribute('aria-activedescendant', this.options[at].element.id);
      if (scroll !== false) this.options[at].element.scrollIntoView({ block: 'nearest' });
    },
    /** Goes to result `at`: a slide is shown (the keyboard on the slides), a setting opens Settings at its card. */
    use(at) {
      const entry = this.options[at];
      if (!entry) return;
      this.close(true);
      if (entry.kind === 'slide') { goToSlide(entry.item.index); focusReturn.restore(null); }
      else { settingsPanel.open(); settingsPanel.reveal(settingsPanel.headOf(entry.item.key)); }
    },
    /** Up and Down (also Page keys) move along the results, Enter goes, Esc closes, Tab stays inside; no slide key fires meanwhile. */
    onKey(event) {
      const step = { ArrowDown: 1, ArrowUp: -1, PageDown: 5, PageUp: -5 }[event.key], count = this.options.length;
      if (event.key === 'Tab') trapTab(this.card, event);
      else if (event.key === 'Escape') { event.preventDefault(); this.close(); }
      else if (event.target !== this.input) { /* (the Close button and the results keep their own keys: only the search field moves or picks a result) */ }
      else if (step && count) { event.preventDefault(); this.mark(Math.abs(step) === 1 ? (this.active + step + count) % count : clamp(this.active + step, 0, count - 1)); }
      else if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); this.use(this.active); }
      event.stopPropagation();
    },
  };
  window.addEventListener('keydown', event => goToBox.onGlobalKey(event), true);   // (before the page's own keys: Ctrl+K is the box's wherever it may open)
