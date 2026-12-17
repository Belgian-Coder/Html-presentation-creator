//@ Section 17: layoutFinder, the + New slide window's search, tabs, favourites and recent layouts, and gridNeighbour (arrow keys in a grid of tiles).
//@ uses: editor, scenes, ui, uiIcon, escapeHtml, scaleThumbnails, layoutPreview (from 17-editor-core-editor, 02-state, 04-texts, 03b-icons, 03-helpers, 17-editor-layouts)
//@ where: editor-only
  /* ---- + New slide: find a layout ----
     A search box over the category tabs filters the layouts at once by their name, their category and the short task
     words in data-keywords on each template ("show a trend", "compare three options", "quote"). ☆ on a layout (or F on
     it) makes it a favourite; the last six layouts used are Recent. Both lists live in this browser (localStorage),
     never in the file. ↓ from the box goes to the layouts, arrows move between them, Enter adds the first match. */
  /** Arrows, Home and End in a grid of tiles: the tile they lead to from tiles[index] (↑ ↓: the nearest one across in the
      row above or below), or null at an edge. Shared by + New slide and the overview. */
  function gridNeighbour(tiles, index, key) {
    if (key === 'Home') return tiles[0];
    if (key === 'End') return tiles[tiles.length - 1];
    if (key === 'ArrowLeft' || key === 'ArrowRight') return tiles[index + (key === 'ArrowRight' ? 1 : -1)] || null;
    const box = tiles[index].getBoundingClientRect(), middle = box.left + box.width / 2, down = key === 'ArrowDown';
    const rows = tiles.map(tile => [tile, tile.getBoundingClientRect()]).filter(item => (down ? item[1].top > box.top + 4 : item[1].top < box.top - 4));
    if (!rows.length) return null;
    const rowTop = down ? Math.min(...rows.map(item => item[1].top)) : Math.max(...rows.map(item => item[1].top));
    return rows.filter(item => Math.abs(item[1].top - rowTop) <= 4).sort((a, b) => Math.abs(a[1].left + a[1].width / 2 - middle) - Math.abs(b[1].left + b[1].width / 2 - middle))[0][0];
  }
  const layoutFinder = {
    TABS: ['favourites', 'recent'],
    RECENT_MAX: 6,
    STOP_WORDS: new Set(['a', 'an', 'the', 'and', 'or', 'of', 'to', 'for', 'in', 'on', 'with', 'my', 'our', 'your', 'i', 'we', 'want', 'need', 'show', 'make', 'some', 'about', 'this', 'that', 'slide', 'slides', 'layout', 'layouts', 'is', 'are', 'it',
      'een', 'de', 'het', 'van', 'met', 'mijn', 'onze', 'dia', 'le', 'la', 'les', 'un', 'une', 'des', 'du', 'pour', 'avec', 'mon', 'ma', 'nos', 'et', 'en']),
    /** Dutch and French search words (a start, without accents) and the English task words they find: one table for both. */
    FOREIGN_WORDS: {
      grafiek: 'chart graph', diagram: 'chart', tijdlijn: 'timeline', planning: 'roadmap schedule plan', citaat: 'quote', uitspraak: 'quote saying', cijfer: 'numbers figures stat kpi',
      getal: 'number', stemming: 'vote poll', peiling: 'poll survey', vraag: 'question', vragen: 'question', stap: 'steps process', bedankt: 'thank', dank: 'thank',
      hoofdstuk: 'chapter', vergelijk: 'compare versus', afbeelding: 'picture image photo', kaart: 'map card', inleiding: 'intro', welkom: 'welcome', doel: 'goals objectives',
      resultat: 'results', groei: 'growth', omzet: 'revenue sales', taart: 'pie', staaf: 'bars', balk: 'bars', tabel: 'table', overzicht: 'overview summary',
      samenvatting: 'summary', mensen: 'people team', aftellen: 'countdown', lijst: 'list', opsomming: 'bullets list', trechter: 'funnel', woordwolk: 'cloud words',
      prijs: 'price pricing', afsluit: 'closing end', einde: 'end closing', foto: 'photo picture image', beeld: 'picture image photo', meerkeuze: 'quiz multiple choice',
      oefening: 'exercise activity quiz', opdracht: 'exercise activity task', pauze: 'break pause', staafdiagram: 'chart bars', graphique: 'chart graph', chronologie: 'timeline', calendrier: 'schedule calendar',
      citation: 'quote', equipe: 'team', chiffre: 'numbers figures stat kpi', nombre: 'number', sondage: 'poll survey vote', etape: 'steps process', merci: 'thank',
      chapitre: 'chapter', compar: 'compare versus', carte: 'map card', objectif: 'goals objectives', croissance: 'growth', vente: 'sales', tableau: 'table',
      camembert: 'pie', barre: 'bars', bienvenue: 'welcome', resume: 'summary', apercu: 'overview', liste: 'list', entonnoir: 'funnel', rebours: 'countdown',
      minuteur: 'timer', prix: 'price pricing', conclusion: 'closing end', avant: 'before', apres: 'after', personne: 'people', nuage: 'cloud',
      exercice: 'exercise activity quiz', consigne: 'exercise activity task', histogramme: 'chart bars'
    },
    favourites: [], recent: [],
    query: '', tabBeforeSearch: null, searching: false,   // (searching: the box holds words that count)
    /** The key of the task words offered when nothing fits: in the slide language when it is French or Dutch, else English. */
    taskWordsKey() { return { fr: 'editor.layoutTaskWordsFr', nl: 'editor.layoutTaskWordsNl' }[String((editor.model && editor.model.documentElement.getAttribute('lang')) || 'en').split('-')[0].toLowerCase()] || 'editor.layoutTaskWords'; },
    /** A list kept in this browser ('favourites' or 'recent'): layout names ('' = the empty slide). */
    read(kind) {
      try { const names = JSON.parse(localStorage.getItem('presentation-editor.layout-' + kind) || '[]'); return Array.isArray(names) ? names.filter(name => typeof name === 'string') : []; } catch (e) { return []; }
    },
    /** Remembers a list (favourites or recent) in this browser. */
    write(kind, names) {
      try { localStorage.setItem('presentation-editor.layout-' + kind, JSON.stringify(names)); } catch (e) { /* not remembered */ }
    },
    /** Reads both lists when + New slide opens; the search starts empty. */
    load() {
      this.favourites = this.read('favourites');
      this.recent = this.read('recent');
      this.query = '';
      this.tabBeforeSearch = null;
    },
    /** A layout was used (+ New slide or Change layout): first in Recent. */
    used(name) {
      const names = this.read('recent').filter(other => other !== name);
      names.unshift(name);
      this.recent = names.slice(0, this.RECENT_MAX);
      this.write('recent', this.recent);
    },
    /** True when the layout button belongs in the tab (a category, Favourites or Recent). */
    inTab(button, tab) {
      if (tab === 'favourites') return this.favourites.includes(button.dataset.template);
      if (tab === 'recent') return this.recent.includes(button.dataset.template);
      return button.dataset.category === tab;
    },
    /** The search box, the ☆ on every layout and the keys (after addCategoryTabs built the tabs). */
    setUp(grid) {
      const tabs = grid.querySelector('.editor-template-tabs');
      if (!tabs) return;
      const head = document.createElement('div');
      head.className = 'layout-finder';
      head.innerHTML = '<div class="layout-find-row"><input type="search" class="layout-find" autocomplete="off" spellcheck="false" enterkeyhint="go"><span class="layout-find-count" role="status"></span></div><div class="layout-find-none" role="status" hidden><p></p><span class="layout-find-words"></span></div>';
      const input = head.querySelector('input');
      input.placeholder = ui('editor.layoutSearch');
      input.setAttribute('aria-label', ui('editor.layoutSearchLabel'));
      const none = head.querySelector('.layout-find-none');
      none.querySelector('p').textContent = ui('editor.layoutNoneFound');
      // the task words as buttons: one click searches for it
      none.querySelector('.layout-find-words').innerHTML = ui(this.taskWordsKey()).split(/,\s*/).map(word => '<button type="button" data-find-word="' + escapeHtml(word) + '">' + escapeHtml(word) + '</button>').join('');
      none.addEventListener('click', event => { const word = event.target.closest('[data-find-word]'); if (word) { input.value = word.dataset.findWord; this.search(grid, input.value); if (event.pointerType !== 'touch') input.focus(); } });   // (back in the box, but a tap brings no phone keyboard over the results)
      tabs.before(head);
      head.appendChild(tabs);
      if (tabs.pick) head.appendChild(tabs.pick);
      head.appendChild(none);   // (under the tabs: they do not move when it shows)
      const star = document.createElement('button');   // (one star, copied to every tile: a parse each was slow on a big deck)
      star.type = 'button';
      star.className = 'layout-fav';
      star.setAttribute('aria-pressed', 'false');
      star.innerHTML = uiIcon('star');
      grid.querySelectorAll('button[data-action="add-template"]').forEach(button => {
        const tools = button.parentElement.querySelector('.layout-tile-tools');
        if (tools) tools.appendChild(star.cloneNode(true));
        this.drawStar(button);
      });
      this.rove(grid);   // (the Favourite buttons exist now)
      input.addEventListener('input', () => this.search(grid, input.value));
      input.addEventListener('keydown', event => this.onSearchKey(event, grid, input));
      // a tab clicked: the search ends (before the tab shows its layouts)
      tabs.addEventListener('click', () => { if (this.query) { input.value = ''; this.query = ''; this.tabBeforeSearch = null; } }, true);
      if (grid.layoutFinderWatched) return;
      grid.layoutFinderWatched = true;   // (the window's grid is reused by other windows: these listen once and check)
      grid.addEventListener('click', event => {
        const star = event.target.closest && event.target.closest('.layout-fav');
        const button = star && star.closest('.layout-tile') && star.closest('.layout-tile').querySelector('button[data-action="add-template"]');
        if (!button || !grid.contains(button)) return;
        event.preventDefault();
        event.stopPropagation();   // (the star never adds the layout)
        this.toggle(grid, button);
      }, true);
      grid.addEventListener('keydown', event => this.onTileKey(event, grid));
      grid.addEventListener('focusin', event => {   // a tile (or one of its buttons) took the focus: it is the current one
        const tile = event.target.closest && event.target.closest('.layout-tile');
        const button = tile && tile.querySelector(':scope > button[data-action="add-template"]');
        if (button && grid.contains(button)) this.rove(grid, button);
      });
    },
    /** The star of one layout: filled when it is a favourite. */
    drawStar(button) {
      const star = button.parentElement && button.parentElement.querySelector('.layout-fav');
      if (!star) return;
      const on = this.favourites.includes(button.dataset.template);
      const name = (button.querySelector(':scope > span') || button).textContent;
      star.classList.toggle('is-on', on);
      star.setAttribute('aria-pressed', String(on));
      star.setAttribute('aria-label', ui('editor.layoutFavouriteNamed', { name }));
      star.title = ui('editor.layoutFavourite');
    },
    /** ☆ / F: the layout becomes a favourite, or no longer is; the tabs follow. */
    toggle(grid, button) {
      const name = button.dataset.template;
      this.favourites = this.read('favourites');
      if (this.favourites.includes(name)) this.favourites = this.favourites.filter(other => other !== name);
      else this.favourites.push(name);
      this.write('favourites', this.favourites);
      this.drawStar(button);
      this.countTabs(grid);
      if (editor.templateCategory === 'favourites') this.reshow(grid, 'favourites');
    },
    /** The tabs' counts again (a star changed Favourites), and the narrow screen's list. */
    countTabs(grid) {
      this.labelTabs(grid, Array.from(grid.querySelectorAll('button[data-action="add-template"]')));
      const tabs = grid.querySelector('.editor-template-tabs');
      if (tabs && tabs.drawPick) tabs.drawPick();
    },
    /** The count on every tab: its layouts, or while searching its matches (a tab with none is dimmed); Favourites and Recent only when they have layouts. */
    labelTabs(grid, buttons) {
      grid.querySelectorAll('.editor-template-tabs [data-tab]').forEach(tab => {
        const kind = tab.dataset.tab, own = buttons.filter(button => kind === 'all' || this.inTab(button, kind));
        const count = this.searching ? own.filter(button => !button.hidden).length : kind === 'all' ? editor.layoutCount() : own.length;
        tab.textContent = ui('editor.category.' + kind) + ' ' + count;
        tab.classList.toggle('is-none', this.searching && !count);
        tab.hidden = !own.length;
      });
    },
    /** Shows a tab again through addCategoryTabs (its `show`). */
    reshow(grid, tab) {
      const tabs = grid.querySelector('.editor-template-tabs');
      if (tabs && tabs.showTab) tabs.showTab(tab);
    },
    /** Typing in the box: all layouts are searched (the tab comes back when the box is emptied). */
    search(grid, value) {
      const query = value.trim();
      if (query && this.tabBeforeSearch === null) this.tabBeforeSearch = editor.templateCategory || 'all';
      this.query = query;
      if (query) this.reshow(grid, 'all');
      else { const back = this.tabBeforeSearch || 'all'; this.tabBeforeSearch = null; this.reshow(grid, back); }
      this.markEnterPick(grid);
    },
    /** A ring round the layout that Enter adds (the first of a search); none without a search. */
    markEnterPick(grid) {
      grid.querySelectorAll('.layout-tile.is-enter-pick').forEach(tile => tile.classList.remove('is-enter-pick'));
      const first = this.searching ? this.shownTiles(grid)[0] : null;
      if (first && first.parentElement.classList.contains('layout-tile')) first.parentElement.classList.add('is-enter-pick');
    },
    /** The words of a text, simplified: small letters, no plural s ("charts" finds "chart"), "q&a" as one word "qa". */
    wordsOf(text) {
      return String(text || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/(\p{L})&(\p{L})/gu, '$1$2').split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(word => (word.length > 3 && /[^s]s$/.test(word) ? word.slice(0, -1) : word));
    },
    /** A searched word and, for a Dutch or French one, the English task words it stands for. */
    alternatives(word) {
      const forms = this.singulars(word);
      const found = Object.keys(this.FOREIGN_WORDS).filter(key => forms.some(form => (key.startsWith(form) ? form.length >= 4 : form.startsWith(key))));
      return [word, ...found.flatMap(key => this.wordsOf(this.FOREIGN_WORDS[key]))];   // (simplified like the layouts' words: "bars" fits "bar")
    },
    /** A Dutch or French plural and the singulars it may stand for ("citaten" → "citaat", "prijzen" → "prijs", "staven" → "staaf", "tableaux" → "tableau"). */
    singulars(word) {
      const base = word.replace(/(en|x)$/, '');
      if (base === word || base.length < 3) return [word];
      const soft = base.replace(/([^aeiou])\1$/, '$1').replace(/z$/, 's').replace(/v$/, 'f');   // (stappen → stap, prijzen → prijs, staven → staf)
      return [word, base, soft, soft.replace(/([aeou])([^aeiou])$/, '$1$1$2')];   // (citat → citaat, staf → staaf)
    },
    /** How well a searched word fits a word of a layout: 1 the same word, 0.5 its start of 3 letters or more ("num" → "numbers") or the same stem
        ("comparison" → "compare"), 0 not at all; with typos, 0.25 for one typo in a word of 5 letters or more ("chrat" → "chart", "timline" → "timeline"). */
    fits(word, other, typos = false) {
      if (word === other) return 1;
      if (word.length >= 3 && other.startsWith(word)) return 0.5;
      if (word.length < 5 || other.length < 5) return 0;
      let same = 0;
      while (same < word.length && word[same] === other[same]) same++;
      if (same >= 5 && same >= Math.min(word.length, other.length) - 2) return 0.5;
      return typos && this.oneTypo(word, other) ? 0.25 : 0;
    },
    /** True when two words differ by one letter changed, added or left out, or two letters next to each other swapped. */
    oneTypo(a, b) {
      if (Math.abs(a.length - b.length) > 1) return false;
      let i = 0;
      while (i < a.length && a[i] === b[i]) i++;
      const rest = (x, y) => a.slice(x) === b.slice(y);
      if (a.length === b.length) return rest(i + 1, i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && rest(i + 2, i + 2));
      return a.length > b.length ? rest(i + 1, i) : rest(i, i + 1);
    },
    /** How well a layout fits the searched words: { matched: words found, points: name 3, task word 2 (a bit more early in the list), category 1 }. */
    score(button, words) {
      const scene = layoutPreview.scenes.get(button);
      const label = button.querySelector(':scope > span');
      const name = this.wordsOf((label ? label.textContent : '') + ' ' + (button.dataset.template || '').replace(/^template-/, ''));
      const keywords = this.wordsOf(scene && scene.getAttribute('data-keywords'));
      const category = this.wordsOf(button.dataset.category === 'mine' ? ui('editor.category.mine') : ui('editor.category.' + button.dataset.category) + ' ' + button.dataset.category);
      return this.scoreWords(name, keywords, category, words);
    },
    /** The points of score() from the words of a layout's name, task words and category: a name the search covers whole gets 1 more,
        each name word not searched 0.25 less, at most 0.5 ("bar chart" puts Chart before Bar chart race); a word found only by its start or
        stem counts 0.5 less, by a typo 0.75 less (a whole word first: "pros cons" finds Balance before the agenda's "programma" and "contents"). */
    scoreWords(name, keywords, category, words) {
      let matched = 0, points = 0;
      const covered = new Set();
      words.forEach(searched => {
        const alternatives = this.alternatives(searched), typos = alternatives.length === 1;   // (no typos for a Dutch or French word: "staaf" is not "staff")
        const fit = (word, other) => this.fits(word, other, typos), best = (word, list) => Math.max(0, ...list.map(other => fit(word, other)));
        const value = Math.max(...alternatives.map(word => {
          const inName = best(word, name);
          if (inName) return 2 + inName + (keywords.length && fit(word, keywords[0]) ? 0.1 : 0);   // (two names with the word: the one whose first task word it is wins, "code" puts Code diff before QR code)
          const top = best(word, keywords), at = top ? keywords.findIndex(other => fit(word, other) === top) : -1;   // (a task word early in the list is what the layout is most for: a small extra)
          if (at >= 0) return 1 + top + 0.5 / (at + 1);
          const inCategory = best(word, category);
          return inCategory ? 0.5 + inCategory / 2 : 0;
        }));
        name.forEach(other => { if (alternatives.some(word => fit(word, other))) covered.add(other); });
        if (value) { matched++; points += value; }
      });
      const extra = new Set(name.filter(other => !covered.has(other) && !this.STOP_WORDS.has(other))).size;
      if (covered.size) points += extra ? -Math.min(0.5, 0.25 * extra) : 1;   // (never below a task word: a name match stays at 2.5 or more)
      return { matched, points };
    },
    /** The layout most likely to come after the chosen slide (+ New slide adds after it): a title → title and bullet points, an agenda → a section, a section or a big number → text, the last slide of a talk → Thank you; else text. Null in
        Change layout. */
    suggestion() {
      const scene = editor.selected, scenes = editor.modelScenes();
      if (editor.layoutChange || !scene) return null;
      const has = name => !!editor.templateScenes().find(template => template.getAttribute('data-name') === name);
      const pick = (...names) => names.find(has) || null;
      const index = scenes.indexOf(scene), number = scene.querySelector('.section-number');
      if (scene.querySelector('.closing, .thanks-contact')) return pick('template-backup', 'template-title-bullets');
      if (scene.querySelector('.agenda')) return pick('template-section', 'template-title-bullets');
      if (scene.querySelector('h1.template-title') || (index === 0 && scene.querySelector('h1')))
        return pick('template-title-bullets');   // (after a title: the content, not an agenda; an agenda is one search away)
      if (number && !number.querySelector('.count-up')) return pick('template-title-bullets');
      if (index === scenes.length - 1 && scenes.length >= 4) return pick('template-thanks', 'template-title-bullets');
      return pick('template-title-bullets');
    },
    /** The suggested layout leads its list (All, or its own tab) with a Suggested tag; a search or another tab takes it away. */
    markSuggested(buttons, tab) {
      const name = this.query ? null : this.suggestion();
      buttons.forEach(button => {
        const on = name !== null && button.dataset.template === name && tab !== 'recent' && (tab === 'all' || this.inTab(button, tab));
        const tile = button.parentElement, label = button.querySelector(':scope > span');
        if (tile && tile.matches('.layout-tile')) tile.classList.toggle('is-suggested', on);
        let tag = button.querySelector(':scope > .layout-suggested-tag');
        if (on && !tag) { tag = document.createElement('b'); tag.className = 'layout-suggested-tag'; tag.setAttribute('aria-hidden', 'true'); tag.textContent = ui('editor.layoutSuggested'); button.appendChild(tag); }
        if (tag) tag.hidden = !on;
        if (label) button.setAttribute('aria-label', ui(editor.layoutChange ? 'editor.layoutUseNamed' : on ? 'editor.layoutAddSuggestedNamed' : 'editor.layoutAddNamed', { name: label.textContent }));
        if (on) button.rank = -1;
      });
    },
    /** At the end of addCategoryTabs' show(tab): Recent in the order used; a search shows only the best matches, best first;
        without a search the suggested layout comes first. */
    filter(grid, buttons, tab) {
      buttons.forEach(button => { button.rank = 0; });
      this.markSuggested(buttons, tab);
      if (tab === 'recent') this.recent.forEach((name, index) => { const button = buttons.find(other => other.dataset.template === name); if (button) button.rank = index + 1; });
      const head = grid.querySelector('.layout-finder');
      const count = head && head.querySelector('.layout-find-count'), none = head && head.querySelector('.layout-find-none');
      const words = this.wordsOf(this.query).filter(word => !this.STOP_WORDS.has(word));
      this.searching = !!this.query && words.length > 0;
      if (!this.searching) {
        if (count) count.textContent = '';
        if (none) none.hidden = true;
        this.labelTabs(grid, buttons);
        return;
      }
      const scores = buttons.map(button => this.score(button, words));
      const best = Math.max(0, ...scores.map(score => score.matched));
      let shown = 0;
      buttons.forEach((button, index) => {
        button.hidden = !best || scores[index].matched < best;   // (only the layouts that fit the most words)
        if (!button.hidden) { shown++; button.rank = 100 - scores[index].points; }
      });
      if (count) count.textContent = ui(shown ? 'editor.layoutFoundEnter' : 'editor.layoutFound', { count: shown });
      if (none) none.hidden = shown > 0;
      this.labelTabs(grid, buttons);
      scaleThumbnails(grid);
    },
    /** The layouts shown, in the order on screen (rows, then left to right): the tiles are in that order in the DOM (arrange). */
    shownTiles(grid) {
      return Array.from(grid.querySelectorAll('button[data-action="add-template"]:not([hidden])'));
    },
    /** Puts the tiles in the DOM in the order they are shown (Recent as used, a search best match first, else as listed), so Tab
        and the arrows go the same way; only moves them when that order changed. */
    arrange(grid, buttons) {
      const tiles = buttons.map(button => button.parentElement).filter(tile => tile.matches('.layout-tile'));
      const rankOf = tile => tile.querySelector(':scope > button[data-action="add-template"]').rank || 0;
      const sorted = tiles.slice().sort((a, b) => rankOf(a) - rankOf(b) || a.seq - b.seq);
      const now = Array.from(grid.children).filter(node => node.matches('.layout-tile'));
      if (sorted.length !== now.length || sorted.some((tile, index) => tile !== now[index])) sorted.forEach(tile => grid.appendChild(tile));
      grid.currentTile = null;   // (a new list: the way in is its first tile)
      this.rove(grid);
    },
    /** One way into the tiles with Tab (roving tabindex): the current tile's Add, Preview and Favourite buttons are Tab stops, the
        other tiles' are not (they are reached with the arrows, which move the current tile). */
    rove(grid, preferred) {
      const tiles = this.shownTiles(grid);
      if (!tiles.length) return;
      const current = tiles.includes(preferred) ? preferred : tiles.includes(grid.currentTile) ? grid.currentTile : tiles[0];
      grid.currentTile = current;
      grid.querySelectorAll('.layout-tile').forEach(tile => {
        const on = tile.contains(current);
        tile.querySelectorAll(':scope > button, :scope > .layout-tile-tools > button').forEach(button => { button.tabIndex = on ? 0 : -1; });
      });
    },
    /** In the box: ↓ to the layouts, Enter adds the first one (with nothing typed: the suggested one), Esc empties the box first. */
    onSearchKey(event, grid, input) {
      if (event.key === 'ArrowDown') {
        const first = this.shownTiles(grid)[0] || grid.querySelector('.layout-find-none:not([hidden]) button');   // (nothing found: the task words)
        if (first) { event.preventDefault(); first.focus(); }
      } else if (event.key === 'Enter' && !event.isComposing) {
        const tiles = this.shownTiles(grid);
        const first = input.value.trim() ? tiles[0] : tiles.find(button => button.parentElement.classList.contains('is-suggested')) || tiles[0];   // (an empty box: the suggested layout)
        event.preventDefault();
        if (first) first.click();
      } else if (event.key === 'Escape' && input.value) {
        event.preventDefault();
        event.stopPropagation();   // (the window stays open)
        input.value = '';
        this.search(grid, '');
      }
    },
    /** On a layout: arrows move (↑ from the top row: back to the box), Home/End, F makes it a favourite. */
    onTileKey(event, grid) {
      const tile = event.target.closest && event.target.closest('.layout-tile');
      const button = tile && tile.querySelector(':scope > button[data-action="add-template"]');   // (also from its Preview or Favourite button)
      if (!button || !grid.querySelector('.layout-finder') || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key.toLowerCase() === 'f' && !event.shiftKey) { event.preventDefault(); this.toggle(grid, button); return; }
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
      const tiles = this.shownTiles(grid), index = tiles.indexOf(button);
      if (index < 0) return;
      event.preventDefault();
      const next = gridNeighbour(tiles, index, event.key) || (event.key === 'ArrowUp' ? grid.querySelector('.layout-find') : null);   // (↑ from the top row: the search box)
      if (next) { next.focus(); if (next.scrollIntoView) next.scrollIntoView({ block: 'nearest' }); }
    },
  };

