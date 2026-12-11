//@ Section 13: the settings panel, middle part: the card heads, the section list, the state chips, search, reset buttons and Undo (the object continues in 13-settings-panel-2).
//@ inside: const settingsPanel = { ... } (from 13-settings-panel)
//@ uses: viewerKeys, KEYS, keyLabel, byId, CONFIG, ui, storage, timePlan, rehearsals, colorSettings, interfaceTexts, settingsMatch, settingsScore, SETTINGS_GROUPS, SETTINGS_ICONS, SETTINGS_STATES, SETTINGS_NOW, SETTINGS_TOGGLES (from 21b-viewer-keys, 09-controls-input, 02-state, 01-config, 04-texts, 10-timer, 10-rehearsals, 13-themes, 13-settings-panel)
//@ where: shared
    /** Each card's heading gets a small picture tile (SETTINGS_ICONS, by the heading's text key) and a place for its state (SETTINGS_STATES). */
    buildHeads() {
      this.element.querySelectorAll('#settingsSections section > h3').forEach(heading => {
        const head = document.createElement('div');
        head.className = 'settings-head';
        heading.before(head);
        head.insertAdjacentHTML('beforeend', uiIcon(SETTINGS_ICONS[heading.dataset.ui] || 'settings'));
        head.append(heading);
        const toggle = head.nextElementSibling;   // (a card that is one switch: the switch sits in the heading row, no state beside it)
        if (toggle && toggle.matches('.head-switch')) { head.append(toggle); return; }
        if (SETTINGS_STATES[heading.dataset.ui]) head.insertAdjacentHTML('beforeend', '<span class="settings-state" hidden></span>');
      });
    },
    /** The page list on the left (a tab strip on a phone): one button per page (SETTINGS_GROUPS); a press shows that page, the arrow keys move along the list. */
    buildNav() {
      const nav = byId('settingsNav');
      nav.innerHTML = SETTINGS_GROUPS.map(([page, icon, key]) => '<button type="button" data-page="' + page + '">' + uiIcon(icon) + '<span data-ui="' + key + '"></span><i class="settings-nav-dot" hidden></i></button>').join('');
      nav.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!button) return;
        if (byId('settingsSearch').value) this.search('');
        this.showPage(button.dataset.page);
      });
      nav.addEventListener('keydown', event => {   // (one Tab stop for the list: the arrows, Home and End move along it)
        const buttons = Array.from(nav.children).filter(button => !button.hidden), at = buttons.indexOf(document.activeElement);
        const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
        if (at < 0 || (!step && event.key !== 'Home' && event.key !== 'End')) return;
        event.preventDefault();
        const next = buttons[event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (at + step + buttons.length) % buttons.length];
        buttons.forEach(button => { button.tabIndex = button === next ? 0 : -1; });
        next.focus();
      });
      nav.addEventListener('scroll', () => this.markNavEdge(), { passive: true });
      addEventListener('resize', () => { if (!this.element.hidden) this.fitNavStrip(); });
      ['keydown', 'blur'].forEach(type => byId('settingsSearch').addEventListener(type, event => event.target.classList.remove('is-fresh')));   // (the thin ring of the first moment goes with the first key)
      byId('settingsSearch').addEventListener('keydown', event => {   // (a search is a command list: the arrows move through the results, Enter uses the one marked; the results stay)
        if (!event.target.value.trim() || !this.results.length) return;
        const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
        if (step) { event.preventDefault(); this.markResult((this.activeResult + step + this.results.length) % this.results.length); }
        else if (event.key === 'Enter') { event.preventDefault(); this.useResult(this.results[this.activeResult]); }
      });
      byId('settingsSections').addEventListener('change', () => this.renderStates());
      byId('settingsSections').addEventListener('scroll', () => { this.compactHeader(); this.foldFind(false); }, { passive: true });
      byId('btnSettingsFind').addEventListener('click', () => {   // (a phone, the search folded away: back to the top with the keyboard in the search)
        this.compactHeader(true);
        this.element.firstElementChild.classList.add('is-finding');   // (a very low window: the search comes out from behind the magnifier)
        byId('settingsSections').scrollTo({ top: 0, behavior: 'instant' });
        byId('settingsSearch').focus();
      });
      byId('settingsSearchSuggest').addEventListener('click', event => {
        const button = event.target.closest('button[data-ui-head]');
        if (button) { this.search(''); this.reveal(this.headOf(button.dataset.uiHead)); }
      });
      byId('settingsSearch').addEventListener('focus', event => { if (!event.target.value.trim() && !event.target.classList.contains('is-fresh')) this.renderShortcuts(); });   // (a field the person went to, still empty: three places most talks start at)
      this.element.querySelector('.settings-now').addEventListener('click', event => {
        const chip = event.target.closest('button[data-jump]');
        if (chip && chip.dataset.toggle) {
          const box = byId(chip.dataset.toggle);
          this.spring = chip.dataset.toggle; this.keptChips.add(chip.dataset.jump); this.undoBefore.set(box, box.checked);   // (the chip stays while off; the value before, so the change gets its Undo message)
          box.click(); this.spring = '';
          const again = byId('settingsNow').querySelector('[data-toggle="' + box.id + '"]'); if (again) again.focus({ preventScroll: true });
          return;
        }   // (a switch's chip: the switch itself turns, its change handler, state and Undo message as in the card)
        if (chip) this.reveal(this.headOf(chip.dataset.jump));
      });
    },
    /** The switch chips pressed since the panel opened (they stay while their switch is off). */
    keptChips: new Set(),
    /** The page shown now (one of SETTINGS_GROUPS; Talk first). */
    page: 'talk',
    /** Shows the page `page` (the others hide) from its top. */
    showPage(page) {
      if (this.page !== page) this.dropUndoToasts();   // (the Undo of a change on another page is no longer beside what it changed)
      this.page = page;
      this.element.querySelectorAll('.settings-page').forEach(part => { part.hidden = part.dataset.page !== page; });
      this.compactHeader(true);
      if (!this.element.hidden) byId('settingsSections').scrollTop = 0;   // (a panel that opens starts at the top by itself: no layout forced before its first frame)
      if (page === 'talk' && this.rehearsalsStale) this.renderRehearsals();
      if (page === 'look' && this.lookStale) this.renderLook();
      if (page === 'voice') onDeviceModels.show(byId('modelsList'));   // (the On-device models card is open: its list is drawn with the page)
      this.renderNav();
      this.renderStates();   // (a card that showed itself meanwhile gets its state)
    },
    /** The heading row of the card whose heading has the text key `key`. */
    headOf(key) { const heading = this.element.querySelector('#settingsSections section > .settings-head > h3[data-ui="' + key + '"]'); return heading && heading.parentElement; },
    /** Shows the page of `target` (a card, its heading or a row), opens its folds, scrolls it into view, lights it up a moment and puts the keyboard on its first control. */
    reveal(target) {
      if (!target) return;
      const card = target.closest('section') || target, lit = target.matches('.settings-head') ? card : target;
      this.showPage(target.closest('.settings-page').dataset.page);
      if (target.closest('#rehearseSection')) this.drawRehearsals();   // (the place to go to is drawn first)
      for (let fold = target.closest('details'); fold; fold = fold.parentElement.closest('details')) fold.open = true;
      const tall = lit.offsetHeight > byId('settingsSections').clientHeight / 2;
      (tall ? card : lit).scrollIntoView({ block: tall ? 'start' : 'center', behavior: 'instant' });   // (a tall part, the rehearsal report: its card from the top)
      lit.classList.remove('is-flash');
      void lit.offsetWidth;   // (the light-up plays again on a second jump)
      lit.classList.add('is-flash');
      lit.addEventListener('animationend', () => lit.classList.remove('is-flash'), { once: true });
      const firstControl = part => part.querySelector('input:not([type=hidden], :disabled), select:not(:disabled), button:not([hidden], :disabled), summary');
      const control = target.matches('input, select, button') ? target : (lit !== card && firstControl(target)) || firstControl(card);
      if (control) control.focus({ preventScroll: true });
    },
    /** Opens the panel at the card that holds the element `id`, with the keyboard on it (Connect, Devices, See report). */
    openAt(id) {
      this.open();
      this.reveal(byId(id));
    },
    /** The list shows only the pages that have a card; the page shown is marked (aria-current); while searching, the pages with a match get a dot. Empty More folds and the models card without content hide. */
    renderNav() {
      const list = byId('settingsSections'), searching = list.classList.contains('is-searching');
      byId('modelsSection').hidden = !byId('settingsModels').childElementCount;   // (On-device models: shown once the list is drawn into it)
      list.querySelectorAll('.settings-more').forEach(more => { more.hidden = !more.querySelector('section:not([hidden], .is-filtered-out)'); });
      list.querySelectorAll('.settings-more').forEach(more => { const alone = !more.hidden && !Array.from(more.parentElement.children).some(card => card.matches('section:not([hidden], .is-filtered-out)')); more.classList.toggle('is-alone', alone); if (alone) more.open = true; });   // (a page whose cards all sit in its fold (a copy without the presenter view): the fold is open, with no More line)
      byId('settingsNav').classList.toggle('is-searching', searching);   // (one dot per page: the search's, not also the attention one)
      Array.from(byId('settingsNav').children).forEach(button => {
        // (a card inside an empty, hidden More fold does not count)
        const page = list.querySelector('.settings-page[data-page="' + button.dataset.page + '"]'), shown = Array.from(page.querySelectorAll('section:not([hidden])')).filter(card => !card.closest('.settings-more[hidden]')), current = !searching && button.dataset.page === this.page;
        button.hidden = !shown.length;
        button.lastElementChild.hidden = !searching || !Array.from(shown).some(card => !card.classList.contains('is-filtered-out'));
        button.classList.toggle('is-current', current);
        if (current) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current');
      });
      const buttons = Array.from(byId('settingsNav').children).filter(button => !button.hidden), stop = buttons.find(button => button.classList.contains('is-current')) || buttons[0];
      buttons.forEach(button => { button.tabIndex = button === stop ? 0 : -1; });   // (one Tab stop: the page shown)
      if (!this.element.hidden) this.fitNavStrip();   // (an opening panel measures it after its first layout: show)
    },
    /** A phone: once the page has scrolled, the title and the search fold away (is-compact, css 10; only the tabs stay), and come back at the top; `reset` unfolds at once. */
    compactHeader(reset) {
      const top = byId('settingsSections').scrollTop, card = this.element.firstElementChild, now = card.classList.contains('is-compact');
      const search = byId('settingsSearch'), typing = document.activeElement === search || !!search.value.trim();   // (never fold while the search has the focus or holds words: the field would vanish with the keyboard)
      const want = reset || typing || this.lowWindow() ? false : now ? top > 8 : top > 72;   // (two limits: the header that folds never shakes the list back and forth)
      if (want !== now) card.classList.toggle('is-compact', want);
    },
    /** A very low window: the empty search goes back behind the magnifier (Escape, or the sections scrolling; never when a press moves the focus, or a shortcut under it would jump away). True when it folded. */
    foldFind(escape) {
      const card = this.element.firstElementChild, search = byId('settingsSearch');
      if (!card.classList.contains('is-finding') || search.value.trim() || (!escape && byId('settingsSections').scrollTop < 24)) return false;
      card.classList.remove('is-finding');
      if (escape) byId('btnSettingsFind').focus();
      return true;
    },
    /** A phone's tab strip shows the page you are on, and fades at the edge while more pages are out of sight. */
    fitNavStrip() {
      const nav = byId('settingsNav'), current = nav.querySelector('.is-current');
      if (current && nav.scrollWidth > nav.clientWidth) {   // (the tab centred in the strip, clear of the fade at both edges)
        const tab = current.getBoundingClientRect(), strip = nav.getBoundingClientRect();
        nav.scrollLeft += tab.left + tab.width / 2 - (strip.left + strip.width / 2);
      }
      this.markNavEdge();
    },
    /** A narrow window's tab strip fades at an edge while more pages are out of sight there. */
    markNavEdge() {
      const nav = byId('settingsNav');
      nav.classList.toggle('has-more', nav.scrollWidth - nav.clientWidth - nav.scrollLeft > 4);
      nav.classList.toggle('has-less', nav.scrollLeft > 4);
    },
    /** Each card's state beside its heading, and the "What's on now" chips (the cards that are shown). */
    renderStates() {
      byId('btnResetLook').disabled = !this.lookChanged();
      const states = {};
      this.element.querySelectorAll('#settingsSections .settings-state').forEach(place => {
        const key = place.previousElementSibling.dataset.ui, card = place.closest('section');
        if (card.hidden) return;
        const [text, attention, neutral] = runSafely('settings state', () => SETTINGS_STATES[key]()) || [''];
        states[key] = [text, attention];
        place.classList.toggle('is-neutral', !!neutral);
        place.textContent = text;
        place.hidden = !text;
        place.parentElement.classList.toggle('has-state', !!text);   // (css: a narrow card puts the badge under the title)
        place.classList.toggle('is-attention', !!attention);
      });
      SETTINGS_NOW.forEach(([key]) => {   // (a card whose switch is in its heading has no state place: its chip still asks)
        const head = this.headOf(key);
        if (states[key] || !head || head.closest('section').hidden || !SETTINGS_STATES[key]) return;
        states[key] = runSafely('settings state', () => SETTINGS_STATES[key]()) || [''];
      });
      this.renderSource();   // (Kept in this browser: what is kept now)
      byId('btnResetEstimates').disabled = !this.talkChanged();
      byId('btnResetVoice').disabled = !Object.keys(liveCaptions.choices()).length;
      const chips = SETTINGS_NOW.filter(([key, , shows]) => states[key] && states[key][0] && (!shows || shows() || this.keptChips.has(key))).map(([key, label, , words]) => {
        const box = SETTINGS_TOGGLES[key] && byId(SETTINGS_TOGGLES[key]), toggles = !!box && !box.disabled && !states[key][1];   // (a switch's chip is the switch: on, off, in place; one that needs you (a download) still opens its card)
        return '<button type="button" class="settings-chip' + (states[key][1] ? ' is-attention' : '') + (toggles ? ' is-toggle' : '') + '" ' + (toggles ? 'role="switch" aria-checked="' + box.checked + '" data-toggle="' + box.id + '" data-jump="' + key + '" title="' + escapeHtml(ui('settings.chipToggle', { name: ui(label) })) + '"' : 'data-jump="' + key + '" title="' + escapeHtml(ui('settings.chipGo', { name: ui(label) })) + '"') + '><span>' +
        escapeHtml(ui(label)) + '</span> <b>' + escapeHtml(words ? words() : states[key][0]) + '</b></button>';
      }).join('');
      const now = byId('settingsNow');
      if (now.innerHTML !== chips) {
        const held = now.contains(document.activeElement) && document.activeElement.dataset ? document.activeElement.dataset.jump : '';   // (the chip with the keyboard is drawn again: the keyboard stays on it)
        now.innerHTML = chips;
        const same = held && now.querySelector('[data-jump="' + held + '"]');
        if (same) same.focus({ preventScroll: true });
      }
      if (this.spring) { const sprung = now.querySelector('[data-toggle="' + this.spring + '"]'); if (sprung) sprung.classList.add('is-sprung'); this.spring = ''; }   // (the chip just pressed springs once)
      byId('settingsNav').querySelector('[data-page="voice"]').classList.toggle('is-attention', !!(states['settings.captionsHeading'] || [])[1]);
    },

    /** The words a card is found by: its texts (headings, notes, labels) and its search words (data-keywords: English, Dutch and French). */
    cardText(card) { return this.ownText(card) + ' ' + (card.dataset.keywords ? interfaceTexts.everyLanguage(card.dataset.keywords) : ''); },
    /** The words a card shows (tiles, rows and switches too), without the lists of slides and models it holds. */
    ownText(card) {
      const walker = document.createTreeWalker(card, NodeFilter.SHOW_TEXT, { acceptNode: node => node.parentElement.closest('.estimate-wrap, .models-list, .settings-state') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
      const words = [];
      while (walker.nextNode()) words.push(walker.currentNode.nodeValue);
      return words.join(' ');
    },
    /** The rows of a card a search can light up: its heading, switches, sliders, choices, buttons and theme tiles. */
    rowsOf(card) { return Array.from(card.querySelectorAll('.settings-head, .check-field, .range-field, .theme-choice, .mic-choice, .settings-actions > button:not([hidden]), #themePane > .gallery-tile')); },
    /** The own name of search result `row`: a card's heading, a switch's or slider's bold words, a choice's label, a tile's or button's name. */
    resultName(row) {
      const name = row.matches('section, .settings-head') ? row.querySelector('h3') : row.querySelector(row.matches('.gallery-tile') ? '.gallery-name' : ':scope > span > b, :scope > span:first-child');   // (a tile's picture holds an "Aa" of its own)
      return (name || row).textContent;
    },
    /** How well search result `row` fits `query` (settingsScore: its own name first, then its card's name, then its other words). */
    resultScore(row, query) {
      const card = row.closest('section') || row, head = card.querySelector('h3');
      if (row === card || row.matches('.settings-head')) return settingsScore(query, { label: this.resultName(row), text: this.cardText(card) });
      return settingsScore(query, { label: this.resultName(row), title: head ? head.textContent : '', text: row.textContent });
    },
    /** The best result for Enter: the one that fits the words best (resultScore: a whole word of a row's or card's own name before a hint that holds it; page order breaks a tie). */
    firstHit() {
      const query = byId('settingsSearch').value;
      let best = null, bestScore = -9;
      this.results.forEach(row => {
        const score = this.resultScore(row, query) - (row.closest('.settings-more, .settings-fold') ? 1.5 : 0);   // (a card in a rarely used fold comes after one named as well on the page: "caption" is the live captions, not their timing)
        if (score > bestScore) { bestScore = score; best = row; }
      });
      return best;
    },
    /** The empty search, asked for (a click or "/"): "Before a talk" with a button to Tech check, Rehearse and Live captions; any search, a jump or closing the panel puts it away. */
    renderShortcuts() {
      const box = byId('settingsSearchSuggest');
      if (!box.hidden || byId('settingsSearch').value.trim()) return;
      const keys = ['tech.heading', 'rehearse.heading', 'settings.captionsHeading'].filter(key => { const head = this.headOf(key); return head && !head.closest('section').hidden; });
      if (!keys.length) return;
      box.innerHTML = '<span>' + escapeHtml(ui('settings.searchBefore')) + '</span>' + keys.map(key => '<button type="button" data-ui-head="' + key + '">' + escapeHtml(ui(this.headOf(key).querySelector('h3').dataset.ui)) + '</button>').join('');
      box.hidden = false;
    },
    /** No card found: up to three cards that hold the most of the words typed, as buttons (and a word on what only the editor changes). */
    renderSuggestions(query) {
      const box = byId('settingsSearchSuggest'), words = foldSearchText(query).split(' ').filter(Boolean);
      const scored = words.length ? Array.from(this.element.querySelectorAll('#settingsSections section:not([hidden])')).map(card => {
        const text = this.cardText(card);
        return { card, score: words.filter(word => settingsMatch(word, text) || (word.length >= 6 && settingsMatch(word.slice(0, word.length - 2), text))).length };   // (a longer word also by its start: "rehearsals" finds "rehears…")
      }).filter(item => item.score === words.length).sort((a, b) => b.score - a.score).slice(0, 3) : [];
      box.hidden = !query.trim() || !!this.element.querySelector('#settingsSections section:not([hidden], .is-filtered-out)');
      if (box.hidden) { box.replaceChildren(); return; }
      const action = box.hidden ? null : this.keyAction(words);   // (the words name a key of the talk: say which, so a search for "white screen" is not left with unrelated cards)
      box.innerHTML = (action ? '<p class="settings-note">' + escapeHtml(ui('settings.searchKey', { action: ui('keys.' + action).split(/[:\x28]/)[0].trim(), keys: [...new Set(KEYS[action].map(keyLabel))].join(' ') })) + '</p>' : '') + (scored.length ? '<span>' + escapeHtml(ui('settings.searchTry')) + '</span>' + scored.map(({ card }) => '<button type="button" data-ui-head="' + escapeHtml(card.querySelector('h3').dataset.ui) + '">' + escapeHtml(card.querySelector('h3').textContent) + '</button>').join('') : '') +
        (hasEditor() ? '<p class="settings-note">' + escapeHtml(ui('settings.searchEditor')) + '</p>' : '');
    },
    /** The key action (of the key list, viewerKeys.ROWS) whose name holds every one of the folded `words`, or null. */
    keyAction(words) {
      return viewerKeys.ROWS.flat().find(action => viewerKeys.shows(action) && words.every(word => settingsMatch(word, ui('keys.' + action)))) || null;
    },
    /** Shows, on every page at once, only the cards whose words hold the words typed in the search field (case and accents left out), and lights up the rows that hold them;
        the folds open while searching. Enter goes to the first one (buildNav). An empty search shows the page again (Esc in the field empties it: settingsPanelKey). */
    search(query) {
      const searching = !!query.trim(), list = byId('settingsSections');
      if (searching && this.lookStale) this.renderLook();   // (before the words are matched: the tiles hold theme and font names)
      byId('settingsSearch').value = query;
      list.classList.toggle('is-searching', searching);
      const cards = Array.from(this.element.querySelectorAll('#settingsSections section'));
      let found = 0;
      list.querySelectorAll('.is-search-hidden').forEach(part => part.classList.remove('is-search-hidden'));
      const results = [];
      cards.forEach(card => {
        const hit = settingsMatch(query, this.cardText(card));
        card.classList.toggle('is-filtered-out', !hit);
        if (hit && !card.hidden) found++;
        const rows = this.rowsOf(card);
        rows.forEach(row => row.classList.toggle('is-hit', searching && hit && settingsMatch(query, row.matches('.gallery-tile') ? this.resultName(row) : row.textContent)));   // (a theme tile by its name: its picture's "Aa" is no word)
        if (!searching || !hit || card.hidden) return;
        const head = rows.find(row => row.matches('.settings-head')), foundRows = rows.filter(row => row !== head && row.classList.contains('is-hit') && !card.contains(row.closest('[hidden]')));   // (a row hidden inside the card is no result; the pages are not shown yet)
        if (head && !head.classList.contains('is-hit') && foundRows.length) { this.onlyRows(card, foundRows); results.push(...foundRows); }   // (the words are in a switch or a choice: only that row shows, working, under the card's name)
        else results.push(head || card);
      });
      this.rankCards(cards, query, searching);
      this.results = results.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));   // (in the order seen: the arrows and Tab agree)
      this.markResult(searching ? Math.max(0, results.indexOf(this.firstHit())) : -1);
      list.querySelectorAll('.settings-page').forEach(page => {   // (searching: every page shows, but one without a match)
        page.hidden = !searching && page.dataset.page !== this.page;
        page.classList.toggle('is-empty', !page.querySelector('section:not([hidden], .is-filtered-out)'));
      });
      this.element.querySelectorAll('.settings-more').forEach(more => { more.open = searching; });
      if (searching && this.rehearsalsStale) this.renderRehearsals();
      if (searching) this.element.querySelectorAll('#settingsSections .settings-fold').forEach(fold => { if (fold.querySelector('.is-hit')) fold.open = true; });   // (a fold inside a card opens for a row found in it)
      const status = byId('settingsSearchStatus'), empty = searching && !found;
      status.classList.toggle('is-nomatch', empty);   // (no match: centred, with a magnifier)
      if (empty) { status.innerHTML = uiIcon('search') + '<span></span>'; status.lastElementChild.textContent = ui('settings.searchEmpty'); }
      else status.textContent = !searching ? '' : ui(isTouchScreen() ? 'settings.searchCountTouch' : 'settings.searchCount', { count: found });
      this.renderSuggestions(query);
      this.markWords(query, searching);
      list.scrollTop = 0;
      this.renderNav();
    },
    /** While searching, a card whose own name holds the words comes before one that holds them only in a hint (the cards move in their page, so Tab and the arrows follow what is seen); no search: the page order again. */
    rankCards(cards, query, searching) {
      const score = new Map();
      cards.forEach(card => {
        if (!card.dataset.pageIndex) card.dataset.pageIndex = String(cards.indexOf(card));
        const head = card.querySelector('h3');
        score.set(card, searching && !card.classList.contains('is-filtered-out') ? settingsScore(query, { label: head ? head.textContent : '', text: this.cardText(card) }) : 0);
      });
      this.element.querySelectorAll('#settingsSections .settings-page').forEach(page => {
        const own = Array.from(page.children).filter(child => child.matches('section, details.settings-more'));   // (a fold of cards is one unit; it comes after the cards named as well)
        const units = own.map(unit => {
          const inside = unit.matches('section') ? [unit] : Array.from(unit.querySelectorAll('section'));
          if (!unit.dataset.pageIndex) unit.dataset.pageIndex = String(Math.min(...inside.map(card => Number(card.dataset.pageIndex)).concat(1e6)));
          return { unit, score: Math.max(0, ...inside.map(card => score.get(card) || 0)), index: Number(unit.dataset.pageIndex), fold: searching && !unit.matches('section') };
        });
        const sorted = settingsRank(units).map(item => item.unit);
        if (sorted.every((unit, i) => unit === own[i])) return;
        const foot = page.querySelector(':scope > .settings-page-foot');
        sorted.forEach(unit => page.insertBefore(unit, foot));
      });
      // (round 213: the pages follow too, the one holding the best fit first, so a card that only holds the word in its hint never stands above a card named for it on another page)
      const list = byId('settingsSections'), pages = Array.from(list.querySelectorAll(':scope > .settings-page'));
      pages.forEach((page, i) => { if (!page.dataset.pageOrder) page.dataset.pageOrder = String(i); });
      const best = page => Math.max(0, ...Array.from(page.children).filter(child => child.matches('section')).map(card => score.get(card) || 0));
      const ordered = pages.slice().sort((a, b) => (best(b) - best(a)) || (a.dataset.pageOrder - b.dataset.pageOrder));
      if (!ordered.every((page, i) => page === pages[i])) ordered.forEach(page => list.appendChild(page));
    },
    /** The words typed light up where they are found in the cards shown (the CSS Custom Highlight API, no change to the texts); nothing where the browser lacks it. */
    markWords(query, searching) {
      if (typeof Highlight === 'undefined' || !window.CSS || !CSS.highlights) return;
      CSS.highlights.delete('settings-hit');
      const words = foldSearchText(query).split(' ').filter(Boolean);
      if (!searching || !words.length) return;
      const ranges = [];
      this.element.querySelectorAll('#settingsSections section:not([hidden], .is-filtered-out)').forEach(card => {
        const walker = document.createTreeWalker(card, NodeFilter.SHOW_TEXT, { acceptNode: node => node.parentElement.closest('.estimate-wrap, .models-list, .settings-state, .captions-sample, .theme-mini, .gallery-demo, .is-search-hidden, [hidden], script, style') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
        while (walker.nextNode()) {
          const node = walker.currentNode;
          for (const found of node.nodeValue.matchAll(/[\p{L}\p{N}]+/gu)) {
            const folded = foldSearchText(found[0]);
            if (!words.some(word => folded.startsWith(word))) continue;
            const range = new Range();
            range.setStart(node, found.index);
            range.setEnd(node, found.index + found[0].length);
            ranges.push(range);
          }
        }
      });
      if (ranges.length) CSS.highlights.set('settings-hit', new Highlight(...ranges));
    },
    /** The results of the search shown now, in page order: the rows found, or a card's heading row when the card is found as a whole. */
    results: [],
    /** The result Enter uses (an index of results; -1 none). */
    activeResult: -1,
    /** In card `card`, hides everything but its heading and the rows `rows` (and what holds them): a search result shows the control itself. */
    onlyRows(card, rows) {
      const kept = new Set();
      rows.forEach(row => { for (let part = row; part && part !== card; part = part.parentElement) kept.add(part); });
      [card, ...kept].forEach(holder => {
        if (rows.includes(holder)) return;
        Array.from(holder.children).forEach(child => { if (!kept.has(child) && !child.matches('.settings-head')) child.classList.add('is-search-hidden'); });
      });
    },
    /** Marks result `index` as the one Enter uses (the field names it to a screen reader) and scrolls it into sight. */
    markResult(index) {
      this.element.querySelectorAll('#settingsSections .is-active-result').forEach(row => { row.classList.remove('is-active-result'); if (row.id === 'settingsActiveResult') row.removeAttribute('id'); });
      this.activeResult = index;
      const row = this.results[index], field = byId('settingsSearch');
      if (!row) { field.removeAttribute('aria-activedescendant'); return; }
      row.classList.add('is-active-result');
      if (!row.id) row.id = 'settingsActiveResult';
      field.setAttribute('aria-activedescendant', row.id);
      row.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    },
    /** Enter on a result: a button is pressed, a switch, choice, slider or field gets the keyboard; a card found as a whole opens on its page with the keyboard on its first control. The results of a row stay. */
    useResult(row) {
      if (!row) return;
      const control = row.matches('button') ? row : row.querySelector('input:not([type=hidden], :disabled), select:not(:disabled), button:not([hidden], :disabled)');
      const main = row.matches('.settings-head') && row.querySelector('.head-switch input[type=checkbox]:not(:disabled)');
      if (main) { main.focus(); return; }   // (a card that is one switch: Enter moves the keyboard to it; Space turns it)
      if (row.matches('.settings-head') || !control) { this.search(''); this.reveal(row); return; }   // (a whole card: to it, on its page)
      if (control.matches('button')) control.click();   // (a button is pressed; a switch or choice only gets the keyboard, so Enter never changes a setting)
      else control.focus();
    },
    /** True when this browser keeps slide times or a talk length of its own. */
    talkChanged() { return Object.keys(storage.read(CONFIG.storageKeys.estimates) || {}).length > 0 || storage.read(CONFIG.storageKeys.talkMinutes) !== null; },
    /** Reset of the Talk page: the slide times and the talk length go back to the file's, with Undo in the message. */
    resetTalk() {
      if (!this.talkChanged()) return;
      const times = storage.read(CONFIG.storageKeys.estimates), minutes = storage.read(CONFIG.storageKeys.talkMinutes);
      timePlan.reset();
      storage.write(CONFIG.storageKeys.talkMinutes, null);
      showToast(ui('settings.talkReset'), undefined, { label: ui('toast.themeUndo'), run: () => {
        if (times) timePlan.setMany(times);
        if (minutes !== null) storage.write(CONFIG.storageKeys.talkMinutes, minutes);
        this.render();
        updatePresenterView();
      } });
      this.markUndoToast();
    },
    /** Reset everything kept in this browser: after a yes, the theme and colours, the slide times, the spotlight and the changed texts go back to the file. */
    resetBrowser() {
      const what = this.browserValues();
      if (!what.length || !askToConfirm(ui('confirm.resetBrowser', { what: what.join(ui('source.and')) }))) return;
      colorSettings.reset();
      timePlan.reset();
      spotlightSettings.reset();
      pointerTools.applySpotlightSettings();
      if (slideTexts.changeCount() + Object.keys(interfaceTexts.overrides()).length) textEditor.resetAll();
    },
    /** Reset of the Look page: after a yes, the theme and colours, the spotlight and calm motion go back to the file's (in the editor, the colours are one undo step). */
    resetLook() {
      if (!this.lookChanged() || !askToConfirm(ui('confirm.resetLook'))) return;
      colorSettings.reset();
      spotlightSettings.reset();
      pointerTools.applySpotlightSettings();
      calmMotion.set(false);
    },
    /** Reset of the Voice and captions page: the captions' language, pause, place, size, rows and translations go back as they start, with Undo in the message. */
    resetVoice() {
      const before = liveCaptions.choices();
      if (!Object.keys(before).length) return;
      liveCaptions.putChoices({}).then(() => this.redraw());
      this.undoToast(ui('settings.voiceReset'), () => liveCaptions.putChoices(before));
    },
    /** Draws the panel (when it is open) and the presenter view again. */
    redraw() {
      if (this.isOpen()) this.render();
      if (this.isOpen() && byId('settingsSearch').value.trim()) this.search(byId('settingsSearch').value);   // (an Undo while searching: the rows drawn again stay the results)
      updatePresenterView();
    },
    /** A message with Undo: `undo` puts the change back (it may wait for something), then the panel is drawn again. */
    undoToast(message, undo) {
      showToast(message, undefined, { label: ui('toast.themeUndo'), run: () => { this.undoing = true; Promise.resolve(runSafely('settings undo', undo)).finally(() => { this.undoing = false; this.redraw(); }); } });
      this.markUndoToast();
    },
    /** The message just shown belongs to Settings: it goes when Settings closes (its Undo works while the panel is open; round 222: it stayed 5 s over the progress line and Coming up). */
    markUndoToast() {
      const card = this.isOpen() ? this.element.querySelector('.settings-card') : null;
      const toast = Array.from(deck.querySelectorAll('.toast')).pop();   // (the one just made: a message of another part, still fading, stays where it is)
      if (!toast) return;
      toast.dataset.settingsUndo = '1';
      if (!card) return;
      toast.classList.add('is-docked');   // (round 230: a slim strip in the foot of the card, a row of its own below the scrolling cards, never over one)
      ['top', 'bottom', 'left'].forEach(side => toast.style.removeProperty(side));
      card.append(toast);

    },
    /** Takes the Undo messages of Settings away (the panel closed). */
    dropUndoToasts() { clearTimeout(this.colourUndoTimer); deck.querySelectorAll('.toast[data-settings-undo]').forEach(toast => { if (toast.stopToast) toast.stopToast(); toast.remove(); }); },
    /** The controls whose change gets an Undo message: switches, sliders, choices and number or time fields of the cards (not the search, a choice that reloads
        the page, nor the lists drawn by other parts: rehearsals, models, devices). */
    undoable(control) {
      return !!control && control.matches('input[type=checkbox], input[type=radio], input[type=range], input[type=number], select, .estimate-table input') && !control.matches('[data-no-undo]') &&
        !!control.closest('#settingsSections section') && !control.closest('#rehearsalView, #modelsList, #deviceList');
    },
    /** The value each control had before its change (wireUndo). */
    undoBefore: new WeakMap(),
    /** What a control holds now (a switch: true or false). */
    valueOf(control) { return control.matches('[type=checkbox], [type=radio]') ? control.checked : control.value; },
    /** Every change of a card's control gets a message "Name: value" with Undo (one step: back to the value before, through the control's own handler); typing in the search or a page change gets none. */
    wireUndo() {
      const sections = byId('settingsSections'), before = this.undoBefore;
      const controlOf = target => (target.closest('label') && target.closest('label').control) || target.closest('input, select');
      const remember = event => {   // (the value before a change: when the control gets the keyboard or a press; a field that is typed in only when it gets the keyboard)
        const control = controlOf(event.target);
        if (!this.undoable(control) || (event.type !== 'focusin' && control.matches('input[type=number], .estimate-table input'))) return;
        before.set(control, this.valueOf(control));
      };
      ['focusin', 'pointerdown', 'keydown'].forEach(type => sections.addEventListener(type, remember, true));
      sections.addEventListener('change', event => {
        const control = event.target;
        if (this.undoing || !this.undoable(control) || !before.has(control)) return;
        const was = before.get(control), now = this.valueOf(control);
        before.set(control, now);
        if (was === now) return;
        const find = this.finder(control);
        this.undoToast(ui('settings.undoChanged', { name: this.controlName(control), value: this.controlValue(control) }), () => {
          const target = control.isConnected ? control : find();   // (a list drawn again since: the same choice in it)
          if (!target) return;
          if (target.matches('[type=checkbox], [type=radio]')) target.checked = was; else target.value = was;
          before.set(target, was);
          if (target.matches('[type=range]')) target.dispatchEvent(new Event('input', { bubbles: true }));
          target.dispatchEvent(new Event('change', { bubbles: true }));
        });
      });
    },
    /** A way to find `control` again after its list was drawn anew (by its id, or its data-target in its list). */
    finder(control) {
      const holder = control.closest('[id]'), selector = control.id ? '#' + control.id : control.dataset.target && holder ? '#' + holder.id + ' [data-target="' + control.dataset.target + '"]' : '';
      return () => (selector ? this.element.querySelector(selector) : null);
    },
    /** The name of a control in its Undo message: its row's words (a slide's title for a time), else the card's heading. */
    controlName(control) {
      const slide = control.closest('tr');
      if (slide) return slide.children[1].textContent;
      const label = control.closest('label:not(.head-switch)'), words = label && (label.querySelector('b') || label.querySelector('span'));   // (a switch's bold name, not its hint)
      return ((words && words.textContent) || control.closest('section').querySelector('h3').textContent).trim();
    },
    /** What a control is set to, in words: On or Off, the choice, the slider's shown value or the field's text. */
    controlValue(control) {
      if (control.matches('[type=checkbox], [type=radio]')) return ui(control.checked ? 'settings.stateOn' : 'settings.stateOff');
      if (control.matches('select')) return control.selectedOptions[0] ? control.selectedOptions[0].text : control.value;
      const shown = control.matches('[type=range]') && control.parentElement.querySelector('output');
      return shown && shown.textContent ? shown.textContent : control.value;
    },
    /** True when the Look page has something of this browser's to reset. */
    lookChanged() { return !!storage.read(CONFIG.storageKeys.theme) || !!colorSettings.auto() || colorSettings.hasOverrides() || spotlightSettings.hasBrowserValues() || calmMotion.isOn(); },

