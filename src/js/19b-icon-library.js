//@ Section 19b: icon library window (Insert > Icon from the library).
//@ uses: packedJsonNow, editor, escapeHtml, root, editorCanvas, editorTouch, editorLayers, STYLE_COLOURS, editorControls, clamp, internetBadge, isOffline, fetchOnline (from 17-editor-core-editor, 03-helpers, 02-state, 18-editor-canvas, 20-editor-extras, 19-tools-animations, 18-canvas-controls, 03-helpers-data, 20f-editor-touch-start, 03c-interface)
//@ where: editor-only
  /* ===========================================================================
     19b. ICON LIBRARY (Insert > Icon from the library…)
       A window with a search box and a grid of line icons: the built-in Lucide
       set (the JSON block <script id="deckIconLibrary">, editor only) and, on a
       second tab, an online search (Iconify). A click inserts the icon as a free
       element:  <div class="icon-art is-free" style="--x; --y; --w; --h; color: …"><svg …>…</svg></div>
       The icon is plain inline SVG in the slide (it stays when the editor is left out).
       Colour = the element's colour (currentColor); line thickness = stroke-width on its svg;
       "Draws itself in" = data-draw (like a shape, css/05).
       ONE OF THE TWO NETWORK USES OF THE FILE (the other: Picture from the web, 19b-web-pictures): the online tab, opt-in (a button says what is sent), asks
       https://api.iconify.design (search words, and the one icon picked). Only icon sets whose licence
       allows commercial use are offered; the picked icon is cleaned (only shapes and safe attributes)
       before it is embedded. Offline, the built-in icons keep working.
     =========================================================================== */
  /** Round 301: words people search for that no built-in icon name or tag has, and the icon words to try instead (Lucide's own words, in English). */
  const ICON_SYNONYMS = {
    bee: ['bug', 'flower', 'sprout'], bees: ['bug', 'flower', 'sprout'], honeybee: ['bug', 'flower'], insect: ['bug', 'snail'], butterfly: ['bug', 'flower'], ant: ['bug'], spider: ['bug'], wasp: ['bug'],
    honey: ['flower', 'droplet'], pollen: ['flower', 'sprout'], hive: ['hexagon', 'bug'], farm: ['tractor', 'wheat', 'sprout'], agriculture: ['tractor', 'wheat'], cow: ['milk', 'tractor'], sheep: ['tractor'],
    team: ['users', 'handshake'], employee: ['user', 'users'], staff: ['users'], customer: ['user', 'users'], client: ['user', 'handshake'], meeting: ['users', 'calendar', 'presentation'],
    success: ['trophy', 'award'], win: ['trophy', 'award'], celebrate: ['party', 'trophy'], profit: ['banknote', 'trending', 'coins'], revenue: ['banknote', 'trending'], sales: ['trending', 'shopping'],
    strategy: ['target', 'compass', 'route'], plan: ['calendar', 'route', 'milestone'], mission: ['target', 'flag', 'rocket'], solution: ['lightbulb', 'puzzle'], value: ['gem', 'heart'], quality: ['award', 'badge'],
    teach: ['graduation', 'school', 'book'], think: ['brain', 'lightbulb'], risk: ['triangle', 'shield'], global: ['globe', 'earth'], international: ['globe', 'earth'], sad: ['smile'],
  };
  /** Round 301: whether `word` is a whole word (or its plural) of an icon's search words `hay` (its name parts and tags, lower case): "bee" is not in "beef". Pure. */
  function iconWordHit(hay, word) {
    const padded = ' ' + String(hay).replace(/-/g, ' ') + ' ';
    return padded.includes(' ' + word + ' ') || padded.includes(' ' + word + 's ') || (word.length > 3 && word.endsWith('s') && padded.includes(' ' + word.slice(0, -1) + ' '));
  }
  /** Round 301: whether some search word of an icon (`hay`: its name parts and tags, lower case) starts with `word`: "cal" is on its way to "calendar". Pure. */
  function iconPrefixHit(hay, word) {
    return (' ' + String(hay).replace(/-/g, ' ')).includes(' ' + word);
  }
  /** Round 301: the icon words to try for search words that no icon names (ICON_SYNONYMS, only those `has` finds), at most four. Pure. */
  function iconTries(words, has) {
    const tries = [];
    words.forEach(word => (hasOwn(ICON_SYNONYMS, word) ? ICON_SYNONYMS[word] : []).forEach(other => { if (!tries.includes(other) && has(other)) tries.push(other); }));
    return tries.slice(0, 4);
  }
  const editorIcons = {
    API: 'https://api.iconify.design',
    LICENCES: ['MIT', 'Apache-2.0', 'ISC', 'CC0-1.0', 'OFL-1.1', 'CC-BY-4.0', 'Unlicense'],   // commercial use without asking
    NO_CREDIT: ['CC0-1.0', 'Unlicense'],   // every other one wants its credit kept (data-icon-credit)
    SVG_TAGS: ['svg', 'g', 'path', 'circle', 'rect', 'line', 'polyline', 'polygon', 'ellipse'],
    SVG_ATTRIBUTES: ['d', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'width', 'height', 'points', 'transform', 'fill', 'stroke', 'stroke-width',
      'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'fill-rule', 'clip-rule', 'opacity', 'fill-opacity', 'stroke-opacity'],
    ROOT_ATTRIBUTES: ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'fill-rule', 'clip-rule'],
    CELL_WIDTH: 88, CELL_HEIGHT: 88,
    library: null,          // { name: { svg, tags } }, read once
    names: [],              // every name, sorted
    haystack: {},           // name -> lowercase words to search
    mode: 'insert',         // 'insert' (a new icon) or 'replace' (the selected one)
    target: null,           // replace: the icon element
    pending: null,          // the icon picked in the window: { id, svg, credit }
    recent: [],             // the built-in icons used last (names, newest first; kept in this browser)
    colour: 'var(--color-accent)', size: 160,   // what a new icon gets (chosen in the window, kept until the editor closes)
    COLOURS: ['var(--color-accent)', 'var(--color-teal)', 'var(--color-rose)', 'var(--color-violet)', 'var(--color-text)'],
    SIZES: [['editor.iconSizeSmall', 100], ['editor.iconSizeMedium', 160], ['editor.iconSizeLarge', 260]],
    onlineAllowed: false,   // agreed to send search words (this session only, never saved)
    onlineResults: [],
    searchCount: 0,

    /** The built-in icons (read once from the JSON block; none if it is missing). */
    load() {
      if (this.library) return this.library;
      const found = packedJsonNow('deckIconLibrary', document, null);   // (packed: unpacked when the editor opened)
      const data = found && typeof found === 'object' ? found : {};
      if (found) this.library = data;   // (not unpacked yet: asked again next time)
      try { this.recent = JSON.parse(localStorage.getItem('presentation-editor.recent-icons') || '[]').filter(name => typeof name === 'string'); } catch (error) { this.recent = []; }
      this.names = Object.keys(data).sort();
      this.names.forEach(name => { this.haystack[name] = (name + ' ' + name.replace(/-/g, ' ') + ' ' + (data[name].tags || []).join(' ')).toLowerCase(); });
      return data;
    },
    /** One built-in icon as a complete svg (24 x 24, lines in the text colour). */
    lucideSvg(name, stroke) {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (stroke || 2) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + this.library[name].svg + '</svg>';
    },
    /** The built-in icons for the words typed: name first, then name part, then tags; every word must match. */
    wordsOf(text) { return text.toLowerCase().split(/[\s,]+/).filter(Boolean); },
    /** The names of the library's icons that match `text`, best first (every icon for no words). */
    search(text) {
      const words = this.wordsOf(text);
      this.lastMiss = null;   // (round 301: { words, tries } when no icon has the words as whole words: the window says so)
      if (!words.length) return this.names;
      const whole = words.join('-'), scored = [];
      this.names.forEach(name => {
        const hay = this.haystack[name];
        if (!words.every(word => hay.includes(word))) return;
        const exact = words.every(word => iconWordHit(hay, word));   // (round 301: "bee" finds no "beef" first)
        scored.push([(name === whole ? 0 : name.startsWith(words[0]) ? 1 : name.includes(words[0]) ? 2 : 3) + (exact ? 0 : 10), name]);
      });
      let found = scored.sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1)).map(item => item[1]);
      const tries = scored.some(item => item[0] < 10) ? null : iconTries(words, word => this.names.some(name => iconWordHit(this.haystack[name], word)));
      if (tries && (tries.length || !this.names.some(name => words.every(word => iconPrefixHit(this.haystack[name], word))))) {   // (no whole word: said only with words to try, or when no name even starts with the words; "cal" while typing "calendar" says nothing)
        this.lastMiss = { words: words.join(' '), tries };
        const near = tries.flatMap(word => this.names.filter(name => iconWordHit(this.haystack[name], word)));   // (the icons of the words to try first, then the partial matches)
        found = Array.from(new Set(near.concat(found)));
      }
      return found;
    },

    /** Open the window (mode 'insert': a new icon; 'replace': the selected icon gets another drawing). */
    open(mode) {
      this.mode = mode;
      this.target = mode === 'replace' ? editorCanvas.selected : null;
      this.load();
      const dialog = editor.openDialog(ui(mode === 'replace' ? 'editor.iconReplaceTitle' : 'editor.iconTitle'), { icon: 'shapes' });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<div class="icon-picker">' +
        '<div class="icon-picker-tabs" role="tablist" aria-label="' + escapeHtml(ui('editor.iconTabsLabel')) + '"><button role="tab" data-icon-tab="builtin" aria-selected="true">' + escapeHtml(ui('editor.iconTabBuiltin')) + '</button>' +
        '<button role="tab" data-icon-tab="online" aria-selected="false">' + escapeHtml(ui('editor.iconTabOnline')) + internetBadge('always') + '</button></div>' +
        '<div class="icon-pane" data-icon-pane="builtin"><div class="icon-picker-bar"><input type="search" data-icon-search placeholder="' + escapeHtml(ui('editor.iconSearch')) + '" aria-label="' + escapeHtml(ui('editor.iconSearch')) + '">' +
        '<span class="icon-count"></span></div>' + (mode === 'insert' ? this.optionsHtml() : '') + '<div class="icon-recent" hidden></div><p class="icon-miss" role="status"></p><div class="icon-results"><div class="icon-spacer"></div></div></div>' +
        '<div class="icon-pane" data-icon-pane="online" hidden><p class="editor-note is-tip icon-online-intro">' + escapeHtml(ui('editor.iconOnlineIntro')) + '</p>' +
        '<div class="icon-picker-bar"><input type="search" data-icon-online-search placeholder="' + escapeHtml(ui('editor.iconSearch')) + '" aria-label="' + escapeHtml(ui('editor.iconSearch')) + '">' +
        '<button data-icon-online-go class="is-primary">' + escapeHtml(ui(this.onlineAllowed ? 'editor.iconOnlineSearch' : 'editor.iconOnlineAllow')) + '</button></div>' +
        '<p class="editor-note icon-online-message" role="status"></p><div class="icon-results is-online"></div><p class="editor-note icon-online-info"></p></div></div>';
      const picker = grid.querySelector('.icon-picker');
      this.wireBuiltin(picker);
      this.wireOnline(picker);
      this.wireOptions(picker);
      picker.addEventListener('click', event => {
        const tab = event.target.closest('[data-icon-tab]');
        if (!tab) return;
        picker.querySelectorAll('[data-icon-tab]').forEach(button => button.setAttribute('aria-selected', String(button === tab)));
        picker.querySelectorAll('[data-icon-pane]').forEach(pane => { pane.hidden = pane.dataset.iconPane !== tab.dataset.iconTab; });
        const search = picker.querySelector(tab.dataset.iconTab === 'online' ? '[data-icon-online-search]' : '[data-icon-search]');
        if (tab.dataset.iconTab === 'builtin') picker.drawGrid();
        search.focus();
      });
      if (!editorTouch.on) picker.querySelector('[data-icon-search]').focus();   // (a tablet: the keyboard comes when the field is tapped)
    },

    /** The built-in tab: the search box and the grid, drawn only for the rows in view (2,000+ icons stay fast). */
    wireBuiltin(picker) {
      const input = picker.querySelector('[data-icon-search]'), scroller = picker.querySelector('.icon-results:not(.is-online)'), spacer = scroller.querySelector('.icon-spacer');
      const count = picker.querySelector('.icon-count'), recent = picker.querySelector('.icon-recent');
      const recentNames = this.recent.filter(name => this.library[name]).slice(0, 10);
      this.fillRecent(recent, recentNames);
      let list = this.names, columns = 0, first = -1, last = -1, queued = false, words = [], rove = 0;
      const draw = () => {
        queued = false;
        const width = scroller.clientWidth;
        if (!width || !list.length) return;   // (the tab is hidden: drawn when it is shown; nothing found: the empty-state text stays)
        const { wide, cell, rows, from, to } = this.iconWindow(width, scroller.scrollTop, scroller.clientHeight, list.length);
        if (wide === columns && from === first && to === last) return;
        columns = wide; first = from; last = to;
        spacer.style.height = rows * this.CELL_HEIGHT + 'px';
        const focused = spacer.contains(document.activeElement) ? document.activeElement.dataset.iconIndex : null;   // (kept when the cells are drawn again)
        spacer.innerHTML = this.iconCellsHtml(list, { wide, cell, from, to }, rove, words);
        if (focused !== null) this.focusIconCell(spacer, focused);
      };
      // (the keyboard: the arrows move over the grid, whatever is drawn; Up from the first row goes back to the search box)
      const goTo = index => {
        rove = clamp(index, 0, list.length - 1);
        this.scrollToIconRow(scroller, Math.floor(rove / columns));
        first = last = -1;
        draw();
        this.focusIconCell(spacer, rove);
      };
      const later = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
      const refresh = () => {
        list = this.search(input.value);
        words = this.wordsOf(input.value);
        rove = 0;
        recent.hidden = !!words.length || !recentNames.length;
        scroller.scrollTop = 0;
        first = last = -1;
        count.textContent = ui('editor.iconCount', { count: list.length });
        picker.classList.toggle('is-searching', !!words.length);   // (the "No icon named" line keeps its room while searching: the grid does not jump when it comes or goes)
        this.drawMiss(picker);
        spacer.innerHTML = list.length ? '' : emptyState('search', 'cmd.nothingTitle', 'editor.iconNone');
        if (!list.length) spacer.style.height = 'auto';
        draw();
      };
      picker.drawGrid = () => { first = last = -1; draw(); };
      scroller.addEventListener('scroll', later);
      new ResizeObserver(later).observe(scroller);
      input.addEventListener('input', refresh);
      input.addEventListener('keydown', event => {
        if (event.key === 'Enter' && list.length) { event.preventDefault(); this.chooseBuiltin(list[0]); }
        if (event.key === 'ArrowDown' && list.length) { event.preventDefault(); goTo(0); }
      });
      scroller.addEventListener('keydown', event => {
        const cell = event.target.closest('[data-icon-index]'), moves = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns, PageUp: -columns * 4, PageDown: columns * 4, Home: -Infinity, End: Infinity };
        if (!cell || !(event.key in moves)) return;
        event.preventDefault();
        const at = Number(cell.dataset.iconIndex);
        if (event.key === 'ArrowUp' && at < columns) input.focus(); else goTo(at + moves[event.key]);
      });
      spacer.addEventListener('click', event => {
        const cell = event.target.closest('[data-icon-index]');
        if (cell) this.chooseBuiltin(list[Number(cell.dataset.iconIndex)]);
      });
      refresh();
    },
    /** Round 301: no icon has the words typed: one line says so, with a button per word to try and one for the online search (empty when the words were found). */
    drawMiss(picker) {
      const line = picker.querySelector('.icon-miss'), miss = this.lastMiss;
      if (!line) return;
      line.innerHTML = !miss ? '' : escapeHtml(ui(miss.tries.length ? 'editor.iconMissTry' : 'editor.iconMiss', { words: miss.words })) + ' ' +
        miss.tries.map(word => '<button type="button" class="icon-try" data-icon-try="' + escapeHtml(word) + '">' + escapeHtml(word) + '</button>').join(' ') +
        ' <button type="button" class="icon-try" data-icon-try-online="1">' + escapeHtml(ui('editor.iconMissOnline')) + '</button>';
      if (line.wired) return;
      line.wired = true;
      line.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!button) return;
        const input = picker.querySelector(button.dataset.iconTryOnline ? '[data-icon-online-search]' : '[data-icon-search]');
        input.value = button.dataset.iconTryOnline ? (this.lastMiss ? this.lastMiss.words : '') : button.dataset.iconTry;
        if (button.dataset.iconTryOnline) picker.querySelector('[data-icon-tab="online"]').click();
        else { input.dispatchEvent(new Event('input')); input.focus(); }
      });
    },
    /** The Recent row: its label and a chip per icon name; a chip inserts its icon. */
    fillRecent(recent, names) {
      recent.innerHTML = '<span>' + escapeHtml(ui('editor.insertRecentIcons')) + '</span>' + names.map(name => '<button class="icon-chip" data-icon-name="' + name + '" title="' + name + '">' + this.lucideSvg(name) + '</button>').join('');
      recent.addEventListener('click', event => { const chip = event.target.closest('[data-icon-name]'); if (chip) this.chooseBuiltin(chip.dataset.iconName); });
    },
    /** The buttons of the icons `from` to `to` of `list`, placed in a grid of `wide` columns of `cell` px; only `rove` is reached by Tab. */
    iconCellsHtml(list, { wide, cell, from, to }, rove, words) {
      let html = '';
      for (let index = from; index < to; index++) {
        const name = list[index];
        html += '<button class="icon-cell" data-icon-index="' + index + '" tabindex="' + (index === rove ? 0 : -1) + '" title="' + name + '" style="left:' + (index % wide) * cell + 'px;top:' + Math.floor(index / wide) * this.CELL_HEIGHT + 'px;width:' + cell + 'px">' +
          this.lucideSvg(name) + '<small>' + this.highlight(name, words) + '</small></button>';
      }
      return html;
    },
    /** Scrolls the icon grid just enough to show grid row `row`. */
    scrollToIconRow(scroller, row) {
      const top = row * this.CELL_HEIGHT;
      if (top < scroller.scrollTop) scroller.scrollTop = top;
      else if (top + this.CELL_HEIGHT > scroller.scrollTop + scroller.clientHeight) scroller.scrollTop = top + this.CELL_HEIGHT - scroller.clientHeight;
    },
    /** Puts the keyboard on icon number `index` of the grid, when it is drawn. */
    focusIconCell(spacer, index) {
      const cell = spacer.querySelector('[data-icon-index="' + index + '"]');
      if (cell) cell.focus({ preventScroll: true });
    },
    /** The part of the icon grid to draw for a scroll place: { wide (columns), cell (its width), rows, from, to (the icons in view, a row more on each side) }. */
    iconWindow(width, scrollTop, height, total) {
      const wide = Math.max(1, Math.floor(width / this.CELL_WIDTH)), cell = width / wide, rows = Math.ceil(total / wide);
      const from = Math.max(0, Math.floor(scrollTop / this.CELL_HEIGHT) - 1) * wide;
      const to = Math.min(total, Math.ceil((scrollTop + height) / this.CELL_HEIGHT + 1) * wide);
      return { wide, cell, rows, from, to };
    },
    /** A built-in icon was clicked. */
    chooseBuiltin(name) {
      if (!this.library[name]) return;
      this.recent = [name].concat(this.recent.filter(other => other !== name)).slice(0, 12);
      try { localStorage.setItem('presentation-editor.recent-icons', JSON.stringify(this.recent)); } catch (error) { /* not remembered */ }
      this.finish({ id: 'lucide:' + name, svg: this.lucideSvg(name), credit: '' });
    },

    /** A built-in icon chosen in the + Insert gallery: a new icon, as the window would make it. */
    insertNamed(name) {
      this.load();
      this.mode = 'insert';
      this.chooseBuiltin(name);
    },
    /** A name with the typed words marked (names hold only letters, digits and dashes). */
    highlight(name, words) {
      return words.length ? name.replace(new RegExp(words.map(word => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g'), '<mark>$&</mark>') : name;
    },
    /** Colour and size of a new icon (before it is inserted): the grid shows the icons in the colour. */
    optionsHtml() {
      const colours = this.COLOURS.map(value => '<option value="' + value + '"' + (value === this.colour ? ' selected' : '') + '>' + escapeHtml(ui(STYLE_COLOURS[value])) + '</option>').join('');
      const sizes = this.SIZES.map(([key, value]) => '<button type="button" class="icon-size" data-icon-size="' + value + '" aria-pressed="' + (value === this.size) + '">' + escapeHtml(ui(key)) + '</button>').join('');
      return '<div class="icon-options"><span>' + escapeHtml(ui('editor.iconColour')) + '</span><select>' + colours + '</select>' +   // (drawn as swatches by editorControls.swatches, in wireOptions)
        '<span>' + escapeHtml(ui('editor.iconSize')) + '</span><div class="icon-sizes" role="group" aria-label="' + escapeHtml(ui('editor.iconSize')) + '">' + sizes + '</div></div>';
    },
    /** Wires the icon window's colour and size choices. */
    wireOptions(picker) {
      const options = picker.querySelector('.icon-options');
      if (!options) return;
      const select = options.querySelector('select');
      picker.style.setProperty('--icon-colour', this.colour);
      editorControls.swatches(select);
      select.addEventListener('change', () => { this.colour = select.value; picker.style.setProperty('--icon-colour', this.colour); });
      options.addEventListener('click', event => {
        const button = event.target.closest('[data-icon-size]');
        if (!button) return;
        this.size = Number(button.dataset.iconSize);
        options.querySelectorAll('[data-icon-size]').forEach(other => other.setAttribute('aria-pressed', String(other === button)));
      });
    },
    /** The online tab: opt-in, one search at a time, results of allowed icon sets only. */
    wireOnline(picker) {
      const input = picker.querySelector('[data-icon-online-search]'), go = picker.querySelector('[data-icon-online-go]');
      const message = picker.querySelector('.icon-online-message'), results = picker.querySelector('.icon-results.is-online'), info = picker.querySelector('.icon-online-info');
      const intro = picker.querySelector('.icon-online-intro');
      const say = text => { message.textContent = text; };
      const run = async () => {
        const query = input.value.trim();
        if (!this.onlineAllowed) { this.onlineAllowed = true; go.textContent = ui('editor.iconOnlineSearch'); intro.hidden = true; }
        if (!query) { say(ui('editor.typeWordFirst')); input.focus(); return; }
        say(ui('editor.iconOnlineSearching'));
        results.innerHTML = '';
        const found = await this.searchOnline(query);
        if (found.stale) return;
        if (found.busy) { say(ui('editor.iconOnlineBusy')); return; }
        if (!found.list) { say(ui('editor.iconOnlineOffline')); return; }
        this.onlineResults = found.list;
        say(found.list.length ? ui('editor.iconCount', { count: found.list.length }) : ui('editor.iconOnlineNone'));
        results.innerHTML = found.list.map((item, index) => '<button class="icon-cell is-online" data-online-index="' + index + '" tabindex="' + (index ? -1 : 0) + '" title="' + escapeHtml(item.id + ' · ' + this.licenceLine(item.collection)) + '">' +
          item.svg + '<small>' + escapeHtml(item.name) + '</small>' +
          (this.isCcBy(item.collection) ? '<i class="icon-credit-mark" aria-hidden="true">©</i>' : '') + '</button>').join('');
      };
      go.addEventListener('click', () => { input.focus(); run(); });   // (the keyboard stays in the field: type again, or ↓ into the icons)
      input.addEventListener('keydown', event => {
        if (event.key === 'Enter') { event.preventDefault(); if (this.onlineAllowed) run(); else go.focus(); }   // (the first search needs the button: it says what is sent)
        if (event.key === 'ArrowDown' && results.firstElementChild) { event.preventDefault(); results.firstElementChild.focus(); }
      });
      results.addEventListener('keydown', event => {   // (the arrow keys move in the grid; ↑ from the first row goes back to the field)
        const cell = event.target.closest('[data-online-index]');
        if (!cell) return;
        const cells = Array.from(results.querySelectorAll('[data-online-index]')), at = cells.indexOf(cell);
        const wide = Math.max(1, cells.filter(other => other.offsetTop === cells[0].offsetTop).length);
        const moves = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -wide, ArrowDown: wide, Home: -Infinity, End: Infinity };
        if (!(event.key in moves)) return;
        event.preventDefault();
        if (event.key === 'ArrowUp' && at < wide) { input.focus(); return; }
        const next = cells[clamp(at + moves[event.key], 0, cells.length - 1)];
        cells.forEach(other => { other.tabIndex = other === next ? 0 : -1; });
        next.focus();
      });
      const show = event => {
        const cell = event.target.closest('[data-online-index]');
        if (cell) { const item = this.onlineResults[Number(cell.dataset.onlineIndex)]; info.textContent = item.id + ' · ' + this.licenceLine(item.collection) + (this.isCcBy(item.collection) ? ' · ' + ui('editor.iconCreditNeeded') : ''); }
      };
      results.addEventListener('mouseover', show);
      results.addEventListener('focusin', show);
      results.addEventListener('click', event => {
        const cell = event.target.closest('[data-online-index]');
        if (!cell) return;
        const item = this.onlineResults[Number(cell.dataset.onlineIndex)];
        this.finish({ id: item.id, svg: item.svg, credit: this.needsCredit(item.collection) ? this.creditOf(item) : '' });
      });
    },
    /** Search the icon service: { list } of usable icons (each with its clean svg), { busy } when it says "too many requests",
        { list: null } when it cannot be reached, { stale } when a newer search began. Two kinds of requests only: the search, then
        one request per icon set for the drawings of its icons (never one per icon). */
    async searchOnline(query) {
      const number = ++this.searchCount;
      if (isOffline()) return { list: null };
      let data;
      try {
        const response = await fetchOnline(this.API + '/search?query=' + encodeURIComponent(query) + '&limit=96&palette=false', 'json');
        if (response.status === 429) return { busy: true };
        if (!response.ok) return { list: null };
        data = response.data;
      } catch (error) { return { list: null }; }
      const collections = data && typeof data.collections === 'object' && data.collections || {}, wanted = {}, found = [];
      (data && Array.isArray(data.icons) ? data.icons : []).forEach(id => {
        const [prefix, name] = String(id).split(':'), collection = collections[prefix];
        if (!collection || !/^[a-z0-9][a-z0-9-]*$/.test(prefix) || !/^[a-z0-9][a-z0-9-]*$/.test(name || '')) return;
        if (collection.palette === true || !collection.license || !this.LICENCES.includes(collection.license.spdx)) return;   // only what may be used commercially, one colour
        (wanted[prefix] = wanted[prefix] || []).push(name);
        found.push({ id, prefix, name, collection, svg: '' });
      });
      let failed = 0, busy = false;
      await Promise.all(Object.keys(wanted).map(async prefix => {
        try {
          const response = await fetchOnline(this.API + '/' + prefix + '.json?icons=' + wanted[prefix].join(','), 'json');
          if (response.status === 429) { busy = true; return; }
          if (!response.ok) { failed++; return; }
          const set = response.data, icons = set && set.icons || {};
          found.forEach(item => {
            const icon = item.prefix === prefix && icons[item.name];
            if (!icon || typeof icon.body !== 'string') return;
            const width = Number(icon.width || set.width) || 16, height = Number(icon.height || set.height) || 16;   // (an icon set's size when the icon has none: 16)
            item.svg = this.cleanSvg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + width + ' ' + height + '">' + icon.body + '</svg>');
          });
        } catch (error) { failed++; }
      }));
      if (number !== this.searchCount) return { stale: true };
      if (busy) return { busy: true };
      const list = found.filter(item => item.svg);
      if (!list.length && failed) return { list: null };
      return { list };
    },
    /** Rebuild an svg from the allowed shapes and safe attributes only (no scripts, styles, links, references): '' if it needs more. */
    cleanSvg(text) {
      if (text.length > 80000) return '';
      const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
      const root = doc.documentElement;
      if (!root || root.localName !== 'svg' || doc.querySelector('parsererror')) return '';
      let refused = false, parts = 0;
      const safeValue = value => value.length < 30000 && /^[A-Za-z0-9\s.,#%()+\-]*$/.test(value) && !/url\(|javascript|data:/i.test(value);
      const build = (node, top) => {
        parts++;
        let attributes = '';
        Array.from(node.attributes).forEach(attribute => {
          const allowed = top ? this.ROOT_ATTRIBUTES.includes(attribute.name) : this.SVG_ATTRIBUTES.includes(attribute.name);
          if (allowed && safeValue(attribute.value)) attributes += ' ' + attribute.name + '="' + escapeHtml(attribute.value) + '"';
        });
        let inner = '';
        Array.from(node.children).forEach(child => {
          if (['title', 'desc', 'metadata'].includes(child.localName)) return;
          if (!this.SVG_TAGS.includes(child.localName) || child.localName === 'svg') { refused = true; return; }
          inner += build(child, false);
        });
        return top ? inner : '<' + node.localName + attributes + '>' + inner + '</' + node.localName + '>';
      };
      let box = (root.getAttribute('viewBox') || '').trim();
      if (!/^-?[\d.]+[\s,]+-?[\d.]+[\s,]+[\d.]+[\s,]+[\d.]+$/.test(box)) box = '0 0 ' + (parseFloat(root.getAttribute('width')) || 24) + ' ' + (parseFloat(root.getAttribute('height')) || 24);
      let rootAttributes = '';
      Array.from(root.attributes).forEach(attribute => { if (this.ROOT_ATTRIBUTES.includes(attribute.name) && safeValue(attribute.value)) rootAttributes += ' ' + attribute.name + '="' + escapeHtml(attribute.value) + '"'; });
      if (!/ fill=/.test(rootAttributes)) rootAttributes += ' fill="currentColor"';   // (a part with no colour of its own takes the icon's colour)
      const inner = build(root, true);
      if (refused || !inner || parts > 600) return '';
      return '<svg viewBox="' + escapeHtml(box.replace(/,/g, ' ')) + '"' + rootAttributes + ' aria-hidden="true">' + inner + '</svg>';
    },
    /** "Name by author, licence (link)": what a credit says. */
    creditOf(item) {
      const collection = item.collection, author = collection.author && collection.author.name;
      return item.id + ' · ' + collection.name + (author ? ' by ' + author : '') + ', ' + this.licenceLine(collection, true);
    },
    /** The licence of an online icon set, as a line (with its address when `withLink`). */
    licenceLine(collection, withLink) {
      const licence = collection.license || {};
      return (licence.title || licence.spdx || '') + (withLink && licence.url ? ' (' + licence.url + ')' : '');
    },
    /** True when an online icon set's licence asks for a credit. */
    needsCredit(collection) { return !this.NO_CREDIT.includes(collection.license && collection.license.spdx); },
    /** True when an online icon set is CC BY 4.0. */
    isCcBy(collection) { return !!collection.license && collection.license.spdx === 'CC-BY-4.0'; },

    /** An icon was picked: close the window, then insert it or put it in the selected icon. */
    finish(icon) {
      this.pending = icon;
      editor.closeDialog();
      if (this.mode === 'replace') {
        const element = this.target;
        this.target = null;
        if (element && element.isConnected && element.matches('.icon-art') && !editorLayers.refuses([element])) editorCanvas.change(() => this.replaceIn(element, icon), { rerender: true });
      } else editorCanvas.insertBlock('icon-art');
      this.pending = null;
    },
    /** The new element for an icon (editorTools.freeBlockHtml asks; the place and size come from it). */
    blockHtml(position) {
      const icon = this.pending;
      if (!icon) return '';
      return '<div class="icon-art is-free" data-icon-name="' + escapeHtml(icon.id) + '"' + (icon.credit ? ' data-icon-credit="' + escapeHtml(icon.credit) + '"' : '') +
        ' style="' + position + '; color: ' + this.colour + '">' + icon.svg + '</div>';
    },
    /** Another drawing in the same element: its colour, size and line thickness stay. */
    replaceIn(element, icon) {
      const old = element.querySelector(':scope > svg'), template = document.createElement('template');
      template.innerHTML = icon.svg;
      const fresh = template.content.firstElementChild, thickness = old && old.getAttribute('stroke-width');
      if (thickness && fresh.hasAttribute('stroke-width')) fresh.setAttribute('stroke-width', thickness);
      if (old) old.replaceWith(fresh); else element.prepend(fresh);
      element.setAttribute('data-icon-name', icon.id);
      if (icon.credit) element.setAttribute('data-icon-credit', icon.credit); else element.removeAttribute('data-icon-credit');
    },
    /** The parts of an icon whose line thickness can be changed (the svg, or a group in it, with a stroke-width). */
    strokeParts(element) { return Array.from(element.querySelectorAll(':scope > svg[stroke-width], :scope > svg [stroke-width]')); },
    /** The line thickness (Element tab) of the selected icons. */
    setStroke(elements, value) {
      editorCanvas.change(() => elements.forEach(element => this.strokeParts(element).forEach(part => part.setAttribute('stroke-width', value))));
    },
    /** The Element tab part of icons: replace, line thickness, draws itself in, the credit. */
    panelHtml(members) {
      const element = members[0], thicknesses = ['1', '1.5', '2', '3'];
      const current = members.every(item => this.strokeParts(item).length) ? this.strokeParts(element)[0].getAttribute('stroke-width') : null;
      const options = (current && !thicknesses.includes(current) ? [current] : []).concat(thicknesses);
      return '<div class="editor-buttons">' + (members.length === 1 ? '<button data-action="replace-icon-art" data-ui="editor.iconReplace"></button>' : '') + '</div>' +
        (current ? editor.field('editor.iconStroke', '<select data-tool-field="iconStroke">' +
          options.map(value => '<option value="' + escapeHtml(value) + '"' + (value === current ? ' selected' : '') + '>' + escapeHtml(value) + '</option>').join('') + '</select>') : '') +
        '<label class="editor-check"><input type="checkbox" data-tool-field="shapeDraw"' + (members.every(item => item.hasAttribute('data-draw')) ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.shapeDraw')) + '</span></label>' +
        (members.length === 1 && element.getAttribute('data-icon-credit') ? '<p class="editor-note is-tip">' + escapeHtml(ui('editor.iconCredit', { credit: element.getAttribute('data-icon-credit') })) + '</p>' : '');
    },
  };
