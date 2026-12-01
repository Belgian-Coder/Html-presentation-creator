//@ Section 19b: icon library window (Insert > Icon from the library).
//@ uses: editor, escapeHtml, root, editorCanvas, editorTouch, editorLayers (from 17-editor-core, 03-helpers, 02-state, 18-editor-canvas, 20f-editor-touch, 20-editor-extras)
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
       THE ONLY NETWORK USE OF THE WHOLE FILE: the online tab, opt-in (a button says what is sent), asks
       https://api.iconify.design (search words, and the one icon picked). Only icon sets whose licence
       allows commercial use are offered; the picked icon is cleaned (only shapes and safe attributes)
       before it is embedded. Offline, the built-in icons keep working.
     =========================================================================== */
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
    onlineAllowed: false,   // agreed to send search words (this session only, never saved)
    onlineResults: [],
    searchCount: 0,

    /** The built-in icons (read once from the JSON block; none if it is missing). */
    load() {
      if (this.library) return this.library;
      let data = {};
      try { data = JSON.parse(document.getElementById('deckIconLibrary').textContent); } catch (error) { data = {}; }
      this.library = data;
      this.names = Object.keys(data).sort();
      this.names.forEach(name => { this.haystack[name] = (name + ' ' + name.replace(/-/g, ' ') + ' ' + (data[name].tags || []).join(' ')).toLowerCase(); });
      return data;
    },
    /** One built-in icon as a complete svg (24 x 24, lines in the text colour). */
    lucideSvg(name, stroke) {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (stroke || 2) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + this.library[name].svg + '</svg>';
    },
    /** The built-in icons for the words typed: name first, then name part, then tags; every word must match. */
    search(text) {
      const words = text.toLowerCase().split(/[\s,]+/).filter(Boolean);
      if (!words.length) return this.names;
      const whole = words.join('-'), scored = [];
      this.names.forEach(name => {
        const hay = this.haystack[name];
        if (!words.every(word => hay.includes(word))) return;
        scored.push([name === whole ? 0 : name.startsWith(words[0]) ? 1 : name.includes(words[0]) ? 2 : 3, name]);
      });
      return scored.sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1)).map(item => item[1]);
    },

    /** Open the window (mode 'insert': a new icon; 'replace': the selected icon gets another drawing). */
    open(mode) {
      if (editorCanvas.locked()) return;
      this.mode = mode;
      this.target = mode === 'replace' ? editorCanvas.selected : null;
      this.load();
      const dialog = editor.openDialog(ui(mode === 'replace' ? 'editor.iconReplaceTitle' : 'editor.iconTitle'));
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<div class="icon-picker">' +
        '<div class="icon-picker-tabs" role="tablist"><button role="tab" data-icon-tab="builtin" aria-selected="true">' + escapeHtml(ui('editor.iconTabBuiltin')) + '</button>' +
        '<button role="tab" data-icon-tab="online" aria-selected="false">' + escapeHtml(ui('editor.iconTabOnline')) + '</button></div>' +
        '<div class="icon-pane" data-icon-pane="builtin"><div class="icon-picker-bar"><input type="search" data-icon-search placeholder="' + escapeHtml(ui('editor.iconSearch')) + '" aria-label="' + escapeHtml(ui('editor.iconSearch')) + '">' +
        '<span class="icon-count"></span></div><div class="icon-results"><div class="icon-spacer"></div></div></div>' +
        '<div class="icon-pane" data-icon-pane="online" hidden><p class="editor-note is-tip icon-online-intro">' + escapeHtml(ui('editor.iconOnlineIntro')) + '</p>' +
        '<div class="icon-picker-bar"><input type="search" data-icon-online-search placeholder="' + escapeHtml(ui('editor.iconSearch')) + '" aria-label="' + escapeHtml(ui('editor.iconSearch')) + '">' +
        '<button data-icon-online-go class="is-primary">' + escapeHtml(ui(this.onlineAllowed ? 'editor.iconOnlineSearch' : 'editor.iconOnlineAllow')) + '</button></div>' +
        '<p class="editor-note icon-online-message" role="status"></p><div class="icon-results is-online"></div><p class="editor-note icon-online-info"></p></div></div>';
      const picker = grid.querySelector('.icon-picker');
      this.wireBuiltin(picker);
      this.wireOnline(picker);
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
      const count = picker.querySelector('.icon-count');
      let list = this.names, columns = 0, first = -1, last = -1, queued = false;
      const draw = () => {
        queued = false;
        const width = scroller.clientWidth;
        if (!width) return;   // (the tab is hidden: drawn when it is shown)
        const wide = Math.max(1, Math.floor(width / this.CELL_WIDTH)), cell = width / wide, rows = Math.ceil(list.length / wide);
        const from = Math.max(0, Math.floor(scroller.scrollTop / this.CELL_HEIGHT) - 1) * wide;
        const to = Math.min(list.length, Math.ceil((scroller.scrollTop + scroller.clientHeight) / this.CELL_HEIGHT + 1) * wide);
        if (wide === columns && from === first && to === last) return;
        columns = wide; first = from; last = to;
        spacer.style.height = rows * this.CELL_HEIGHT + 'px';
        let html = '';
        for (let index = from; index < to; index++) {
          const name = list[index];
          html += '<button class="icon-cell" data-icon-index="' + index + '" title="' + name + '" style="left:' + (index % wide) * cell + 'px;top:' + Math.floor(index / wide) * this.CELL_HEIGHT + 'px;width:' + cell + 'px">' +
            this.lucideSvg(name) + '<small>' + name + '</small></button>';
        }
        spacer.innerHTML = html;
      };
      const later = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
      const refresh = () => {
        list = this.search(input.value);
        scroller.scrollTop = 0;
        first = last = -1;
        count.textContent = ui('editor.iconCount', { count: list.length });
        spacer.innerHTML = list.length ? '' : '<p class="editor-note">' + escapeHtml(ui('editor.iconNone')) + '</p>';
        if (!list.length) spacer.style.height = 'auto';
        draw();
      };
      picker.drawGrid = () => { first = last = -1; draw(); };
      scroller.addEventListener('scroll', later);
      new ResizeObserver(later).observe(scroller);
      input.addEventListener('input', refresh);
      input.addEventListener('keydown', event => { if (event.key === 'Enter' && list.length) { event.preventDefault(); this.chooseBuiltin(list[0]); } });
      spacer.addEventListener('click', event => {
        const cell = event.target.closest('[data-icon-index]');
        if (cell) this.chooseBuiltin(list[Number(cell.dataset.iconIndex)]);
      });
      refresh();
    },
    /** A built-in icon was clicked. */
    chooseBuiltin(name) {
      if (!this.library[name]) return;
      this.finish({ id: 'lucide:' + name, svg: this.lucideSvg(name), credit: '' });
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
        if (!query) { say(ui('editor.iconSearch')); return; }
        say(ui('editor.iconOnlineSearching'));
        results.innerHTML = '';
        const found = await this.searchOnline(query);
        if (found.stale) return;
        if (found.busy) { say(ui('editor.iconOnlineBusy')); return; }
        if (!found.list) { say(ui('editor.iconOnlineOffline')); return; }
        this.onlineResults = found.list;
        say(found.list.length ? ui('editor.iconCount', { count: found.list.length }) : ui('editor.iconOnlineNone'));
        results.innerHTML = found.list.map((item, index) => '<button class="icon-cell is-online" data-online-index="' + index + '" title="' + escapeHtml(item.id + ' · ' + this.licenceLine(item.collection)) + '">' +
          item.svg + '<small>' + escapeHtml(item.name) + '</small>' +
          (this.isCcBy(item.collection) ? '<i class="icon-credit-mark" aria-hidden="true">©</i>' : '') + '</button>').join('');
      };
      go.addEventListener('click', run);
      input.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); if (this.onlineAllowed) run(); else go.focus(); } });   // (the first search needs the button: it says what is sent)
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
      if (navigator.onLine === false) return { list: null };
      const asked = async path => {
        const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 10000);
        try { return await fetch(this.API + path, { signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); } finally { clearTimeout(timer); }
      };
      let data;
      try {
        const response = await asked('/search?query=' + encodeURIComponent(query) + '&limit=96&palette=false');
        if (response.status === 429) return { busy: true };
        if (!response.ok) return { list: null };
        data = await response.json();
      } catch (error) { return { list: null }; }
      const collections = data && data.collections || {}, wanted = {}, found = [];
      (data && data.icons || []).forEach(id => {
        const [prefix, name] = String(id).split(':'), collection = collections[prefix];
        if (!collection || !/^[a-z0-9][a-z0-9-]*$/.test(prefix) || !/^[a-z0-9][a-z0-9-]*$/.test(name || '')) return;
        if (collection.palette === true || !collection.license || !this.LICENCES.includes(collection.license.spdx)) return;   // only what may be used commercially, one colour
        (wanted[prefix] = wanted[prefix] || []).push(name);
        found.push({ id, prefix, name, collection, svg: '' });
      });
      let failed = 0, busy = false;
      await Promise.all(Object.keys(wanted).map(async prefix => {
        try {
          const response = await asked('/' + prefix + '.json?icons=' + wanted[prefix].join(','));
          if (response.status === 429) { busy = true; return; }
          if (!response.ok) { failed++; return; }
          const set = await response.json(), icons = set && set.icons || {};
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
    licenceLine(collection, withLink) {
      const licence = collection.license || {};
      return (licence.title || licence.spdx || '') + (withLink && licence.url ? ' (' + licence.url + ')' : '');
    },
    needsCredit(collection) { return !this.NO_CREDIT.includes(collection.license && collection.license.spdx); },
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
        ' style="' + position + '; color: var(--color-accent)">' + icon.svg + '</div>';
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
    panelHtml(members, disabled) {
      const element = members[0], thicknesses = ['1', '1.5', '2', '3'];
      const current = members.every(item => this.strokeParts(item).length) ? this.strokeParts(element)[0].getAttribute('stroke-width') : null;
      const options = (current && !thicknesses.includes(current) ? [current] : []).concat(thicknesses);
      return '<div class="editor-buttons">' + (members.length === 1 ? '<button data-action="replace-icon-art"' + disabled + ' data-ui="editor.iconReplace"></button>' : '') + '</div>' +
        (current ? editor.field('editor.iconStroke', '<select data-tool-field="iconStroke"' + disabled + '>' +
          options.map(value => '<option value="' + escapeHtml(value) + '"' + (value === current ? ' selected' : '') + '>' + escapeHtml(value) + '</option>').join('') + '</select>') : '') +
        '<label class="editor-check"><input type="checkbox" data-tool-field="shapeDraw"' + disabled + (members.every(item => item.hasAttribute('data-draw')) ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.shapeDraw')) + '</span></label>' +
        (members.length === 1 && element.getAttribute('data-icon-credit') ? '<p class="editor-note is-tip">' + escapeHtml(ui('editor.iconCredit', { credit: element.getAttribute('data-icon-credit') })) + '</p>' : '');
    },
  };
