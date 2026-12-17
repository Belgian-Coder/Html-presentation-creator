//@ Section 13: the settings panel, search part: card words, results, ranking, highlight and Enter (the object continues in 13-settings-panel-reset).
//@ inside: const settingsPanel = { ... } (from 13-settings-panel-nav)
//@ uses: byId, ui, settingsMatch, settingsLooseCount, settingsScore, settingsScoreLoose, settingsSearchWords, viewerKeys, keyLabel, SETTINGS_GROUPS (from 03-helpers, 04-texts, 13-settings-panel, 21b-viewer-keys)
//@ where: shared
    /** The words a card is found by: its texts (headings, notes, labels) and its search words (data-keywords: the key of its English search words). */
    cardText(card) { return this.ownText(card) + ' ' + (card.dataset.keywords ? ui(card.dataset.keywords) : ''); },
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
      if (row === card || row.matches('.settings-head')) return settingsScoreLoose(query, { label: this.resultName(row), text: this.cardText(card) });
      return settingsScoreLoose(query, { label: this.resultName(row), title: head ? head.textContent : '', text: row.textContent });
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
      const cards = Array.from(this.element.querySelectorAll('#settingsSections section')).filter(card => !(card.hidden && card.matches('[data-presenter-tool]')));   // (a hidden presenter tool of a copy without the presenter view has no texts to search)
      let found = 0;
      list.querySelectorAll('.is-search-hidden').forEach(part => part.classList.remove('is-search-hidden'));
      const results = [];
      const loose = searching && !cards.some(card => settingsMatch(query, this.cardText(card)));   // (no card holds every word: a typo or an extra word still finds cards, the ones with more of the words first)
      cards.forEach(card => {
        const hit = loose ? settingsLooseCount(query, this.cardText(card)) > 0 : settingsMatch(query, this.cardText(card));
        card.classList.toggle('is-filtered-out', !hit);
        if (hit && !card.hidden) found++;
        const rows = this.rowsOf(card);
        rows.forEach(row => row.classList.toggle('is-hit', searching && hit && (loose ? settingsLooseCount(query, row.matches('.gallery-tile') ? this.resultName(row) : row.textContent) > 0 : settingsMatch(query, row.matches('.gallery-tile') ? this.resultName(row) : row.textContent))));   // (a theme tile by its name: its picture's "Aa" is no word)
        if (!searching || !hit || card.hidden) return;
        const head = rows.find(row => row.matches('.settings-head')), foundRows = rows.filter(row => row !== head && row.classList.contains('is-hit') && !card.contains(row.closest('[hidden]')));   // (a row hidden inside the card is no result; the pages are not shown yet)
        if (head && !head.classList.contains('is-hit') && foundRows.length) { this.onlyRows(card, foundRows); results.push(...foundRows); }   // (the words are in a switch or a choice: only that row shows, working, under the card's name)
        else results.push(head || card);
      });
      this.rankCards(cards, query, searching);
      this.results = results.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));   // (in the order seen: the arrows and Tab agree)
      this.markResult(searching ? Math.max(0, results.indexOf(this.firstHit())) : -1);
      list.querySelectorAll('.settings-page').forEach(page => {   // (searching: every page shows, but one without a match)
        page.hidden = page.dataset.page === 'quick' ? searching || this.page !== 'quick' : !searching && page.dataset.page !== this.page;   // (Quick's tiles are no search result)
        page.classList.toggle('is-empty', !page.querySelector('section:not([hidden], .is-filtered-out)'));
      });
      const restored = this.keepFolds(searching);   // (a search opens the folds it needs; clearing it puts every fold back as it was)
      if (!restored) this.element.querySelectorAll('.settings-more').forEach(more => { more.open = searching; });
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
    /** The folds as they stood before a search (details element -> open), or null. */
    foldsBefore: null,
    /** A search starts: remember which folds are open; the search ends: put them back (so a fold a search opened is not left open, with its fields in the Tab order). True when it put them back. */
    keepFolds(searching) {
      const folds = Array.from(this.element.querySelectorAll('#settingsSections details'));
      if (searching) { if (!this.foldsBefore) this.foldsBefore = new Map(folds.map(fold => [fold, fold.open])); return false; }
      if (!this.foldsBefore) return false;
      const before = this.foldsBefore; this.foldsBefore = null;
      folds.forEach(fold => { if (before.has(fold)) fold.open = before.get(fold); });
      return true;
    },
    /** While searching, a card whose own name holds the words comes before one that holds them only in a hint (the cards move in their page, so Tab and the arrows follow what is seen); no search: the page order again. */
    rankCards(cards, query, searching) {
      const score = new Map();
      cards.forEach(card => {
        if (!card.dataset.pageIndex) card.dataset.pageIndex = String(cards.indexOf(card));
        const head = card.querySelector('h3');
        score.set(card, searching && !card.classList.contains('is-filtered-out') ? settingsScoreLoose(query, { label: head ? head.textContent : '', text: this.cardText(card) }) : 0);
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
      const words = settingsSearchWords(query);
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
    showAllPages: false,   // (a phone's viewer copy: All settings was pressed, so every tab shows)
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
