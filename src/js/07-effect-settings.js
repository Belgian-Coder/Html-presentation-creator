//@ Section 7: effectSettings(), the fields of an effect in the editor Element tab.
//@ uses: chartText, root, formatChartNumber, whatIfParts, effects, clamp, parseWrittenNumber, whatIfDecimals (from 07-fx-analysis, 02-state, 07-components-charts, 07-fx-what-if, 07-components-motion, 03-helpers)
//@ where: editor-only
  /* EDITOR-ONLY-START: "Export without editor" leaves the effect settings out (only the editor's Effect section uses them) */
  /* ==== EFFECT SETTINGS: the fields of an effect in the editor's Element tab (section Effect) ====
     effectSettings(name, [setting, …], hint) puts `settings` (and `hint`, a ui key shown above them) on that effect's
     object in `effects`. A setting: { key, label (ui key), note (ui key, optional), type, read(element), write(element, value) }
       type 'number' or 'clicks': min, max (step); value a number    'text': value a short text
       type 'list': one item per line; read gives and write gets an array of lines; min, max lines
       grid on a list: its lines can also be edited as cells ({ mode: 'pair' | 'pipes', note, flag, heads, numbers (the cells that hold numbers) }: editorGrid, js 19c;
       a list shows as rows of separate cells, one per column of that shape)
       fromTable: true on a list: its lines are the numbers of a data table when the element is linked (the editor shows them read-only)
       type 'choice': options(element) gives [value, text] pairs; value a text
     write changes only the authored markup (texts, attributes, list items, click markers), never the run-time parts;
     the editor calls it on its canvas inside one undo step and draws the slide again. */

  /** The text of a node with its spaces tidied ('' for none). */
  function fxText(node) { return node ? node.textContent.replace(/\s+/g, ' ').trim() : ''; }
  /** Writes `text` into a node: its text node takes it; an unchanged text is left alone (its formatting stays). */
  function fxSetText(node, text) {
    if (!node || fxText(node) === text) return;
    const textNodes = Array.from(node.childNodes).filter(child => child.nodeType === Node.TEXT_NODE);
    if (node.children.length || !textNodes.length) { node.textContent = text; return; }
    textNodes[0].nodeValue = text;
    textNodes.slice(1).forEach(child => child.remove());
  }
  /** A line cut at each | into trimmed parts. */
  function fxParts(line) { return String(line).split('|').map(part => part.trim()); }
  /** "label: value" as [label, value], cut at the last colon (no colon: no value); `firstColon`: cut at the first one (a value may hold colons). */
  function fxPair(line, firstColon) {
    const cut = firstColon ? String(line).indexOf(':') : String(line).lastIndexOf(':');
    return cut < 0 ? [String(line).trim(), ''] : [line.slice(0, cut).trim(), line.slice(cut + 1).trim()];
  }
  /** One small-multiples panel line as [title, values]: "title | values" (a title may hold a colon), else cut at the first colon (the values may be keyed: "South: Jan: 10; Mar: 14"). */
  function multiplesPair(line) {
    const bar = String(line).indexOf('|');
    return bar >= 0 ? [line.slice(0, bar).trim(), line.slice(bar + 1).trim()] : fxPair(line, true);
  }
  /** Makes the elements `items` as many as `lines` (extra ones go, new ones are copies of the last), then fill(item, line, index) each; gives the items. */
  function fxWriteItems(items, lines, fill) {
    if (!items.length) return [];
    const model = items[items.length - 1];
    const gap = model.previousSibling && model.previousSibling.nodeType === Node.TEXT_NODE && !model.previousSibling.nodeValue.trim() ? model.previousSibling.nodeValue : '';
    const kept = items.slice(0, Math.max(1, lines.length));
    while (kept.length < lines.length) {
      const copy = model.cloneNode(true);
      kept[kept.length - 1].after(copy);
      if (gap) copy.before(model.ownerDocument.createTextNode(gap));   // (the same line break and indent as the others)
      kept.push(copy);
    }
    items.slice(kept.length).forEach(item => {
      if (item.previousSibling && item.previousSibling.nodeType === Node.TEXT_NODE && !item.previousSibling.nodeValue.trim()) item.previousSibling.remove();
      item.remove();
    });
    kept.forEach((item, index) => { if (index < lines.length) fill(item, lines[index], index); });
    return kept;
  }
  /** The click of the first of `items` (1 when it has none). */
  function fxFirstStep(items) { return (items.length && Number(items[0].getAttribute('data-reveal-step'))) || 1; }
  /** Numbers the clicks of `items` one after another, from `first`. */
  function fxNumberSteps(items, first) { items.forEach((item, index) => item.setAttribute('data-reveal-step', first + index)); }
  /** A list of plain texts: the items `itemSelector` (their text in `textSelector`, or themselves); `steps`: one click each. */
  function fxListSetting(key, label, note, itemSelector, options) {
    const { min = 1, max = 12, textSelector = '', steps = false } = options || {};
    const items = el => Array.from(el.querySelectorAll(itemSelector));
    const textOf = item => (textSelector && item.querySelector(textSelector)) || item;
    return {
      key, label, note, type: 'list', min, max,
      read: el => items(el).map(item => fxText(textOf(item))),
      write(el, lines) {
        const old = items(el), first = fxFirstStep(old);
        const kept = fxWriteItems(old, lines, (item, line) => fxSetText(textOf(item), line));
        if (steps) fxNumberSteps(kept, first);
      },
    };
  }
  /** A short text: the text of `selector` inside the effect. */
  function fxTextSetting(key, label, selector) {
    return { key, label, type: 'text', read: el => fxText(el.querySelector(selector)), write: (el, text) => fxSetText(el.querySelector(selector), text) };
  }
  /** A short text kept in an attribute of the element `selector` (the effect itself when it is ''). */
  function fxAttributeSetting(key, label, selector, attribute) {
    const target = el => (selector ? el.querySelector(selector) : el);
    return {
      key, label, type: 'text',
      read: el => (target(el) ? target(el).getAttribute(attribute) || '' : ''),
      write(el, text) { if (target(el)) target(el).setAttribute(attribute, text); },
    };
  }
  /** The number an effect lets the presenter change (its `adjust`), here written into the file. */
  function fxAdjustSetting(name, label) {
    const adjust = (effects.find(effect => effect.name === name) || {}).adjust;
    if (!adjust) return null;   // (no such effect, or no number to change: no field; effectSettings leaves it out)
    return { key: 'value', label, type: 'number', min: adjust.min, max: adjust.max, step: adjust.step || 1, read: el => adjust.read(el), write: (el, value) => adjust.write(el, value) };
  }
  /** How many clicks an effect has, when each click is an empty marker `selector` (data-reveal-step 1, 2, 3 …). */
  function fxClicksSetting(label, selector, className, max) {
    return {
      key: 'clicks', label, type: 'clicks', min: 1, max,
      read: el => el.querySelectorAll(selector).length,
      write(el, count) {
        let markers = Array.from(el.querySelectorAll(selector));
        if (!markers.length) {   // (all taken out by hand: a new one)
          const marker = el.ownerDocument.createElement('span');
          if (className) marker.className = className;
          el.appendChild(marker);
          markers = [marker];
        }
        fxNumberSteps(fxWriteItems(markers, new Array(count).fill(''), () => {}), 1);
      },
    };
  }
  /** A small text next to `anchor` (made with `tag` and `className` when needed, taken away when emptied). */
  function fxOptionalText(anchor, node, tag, className, text, before) {
    if (!text) { if (node) node.remove(); return; }
    if (!node) {
      if (!anchor) return;
      node = anchor.ownerDocument.createElement(tag);
      if (className) node.className = className;
      if (before) anchor.before(node); else anchor.after(node);
    }
    fxSetText(node, text);
  }
  /** Gives the effect `name` its settings and hint (see above). */
  function effectSettings(name, settings, hint) {
    const effect = effects.find(item => item.name === name);
    if (!effect) return;
    effect.settings = settings.filter(Boolean);
    if (hint) effect.hint = hint;
  }

  // the pyramid is CSS only; it is listed for its settings (its CSS does not use fx-live)
  effects.push({ name: 'pyramid', selector: '.fx-pyramid' });

  effectSettings('odometer', [
    fxAdjustSetting('odometer', 'fx.set.value'),
    { key: 'prefix', label: 'fx.set.prefix', type: 'text', read: el => fxText(el.querySelector('.fx-odometer-prefix')),
      write: (el, text) => fxOptionalText(el.querySelector('.fx-odometer-value'), el.querySelector('.fx-odometer-prefix'), 'span', 'fx-odometer-prefix', text, true) },
    { key: 'suffix', label: 'fx.set.suffix', type: 'text', read: el => fxText(el.querySelector('.fx-odometer-suffix')),
      write: (el, text) => fxOptionalText(el.querySelector('.fx-odometer-value'), el.querySelector('.fx-odometer-suffix'), 'span', 'fx-odometer-suffix', text, false) },
  ], 'fx.hint.liveNumber');

  effectSettings('donut', [{
    key: 'slices', label: 'fx.set.slices', note: 'fx.set.slicesNote', type: 'list', min: 2, max: 6, fromTable: true, grid: { mode: 'pair', numbers: [1] },
    read: el => Array.from(el.querySelectorAll('.fx-donut-data > li')).map(item => fxText(item.querySelector('b')) + ': ' + fxText(item.querySelector('span'))),
    write: (el, lines) => fxWriteItems(Array.from(el.querySelectorAll('.fx-donut-data > li')), lines, (item, line) => {
      const [label, value] = fxPair(line);
      fxSetText(item.querySelector('b'), label);
      fxSetText(item.querySelector('span'), value || '0');
    }),
    /** Slices the ring cannot show: a negative number, or no number at all (shown under the field). */
    problems(el) {
      const effect = effects.find(item => item.name === 'donut');
      const bad = effect ? effect.items(el).filter(entry => entry.parsed.negative || !entry.parsed.ok) : [];
      return bad.length ? [ui('fx.set.slicesLeftOut', { items: bad.map(entry => entry.label + ': ' + fxText(entry.item.querySelector('span'))).join(', ') })] : [];
    },
  }]);

  effectSettings('bar-race', [{
    key: 'table', label: 'fx.set.table', note: 'fx.set.tableNote', type: 'list', min: 2, max: 13, fromTable: true, grid: { mode: 'pipes', numbers: [1, 2, 3, 4, 5, 6, 7] },
    read: el => Array.from(el.querySelectorAll('table tr')).map(row => Array.from(row.children).map(fxText).join(' | ')),
    write(el, lines) {
      fxWriteItems(Array.from(el.querySelectorAll('table tr')), lines, (row, line, index) => {
        const texts = line.includes('\t') ? line.split('\t').map(part => part.trim()) : fxParts(line);   // (pasted from a spreadsheet: tabs)
        const cells = Array.from(row.children);
        texts.forEach((text, column) => {
          const tag = index === 0 || column === 0 ? 'th' : 'td';   // the first row and the first column are names
          let cell = cells[column];
          if (!cell || cell.tagName.toLowerCase() !== tag) {
            const fresh = row.ownerDocument.createElement(tag);
            if (cell) cell.replaceWith(fresh); else row.appendChild(fresh);
            cell = fresh;
          }
          fxSetText(cell, text);
        });
        cells.slice(texts.length).forEach(cell => cell.remove());
      });
    },
  }], 'fx.hint.barRace');

  effectSettings('waffle', [fxAdjustSetting('waffle', 'fx.set.percent')], 'fx.hint.liveNumber');

  effectSettings('gauge', [
    fxAdjustSetting('gauge', 'fx.set.percent'),
    { key: 'unit', label: 'fx.set.unit', type: 'text', read: el => fxText(el.querySelector('.fx-gauge-value small')),
      write: (el, text) => fxOptionalText(el.querySelector('.fx-gauge-value b'), el.querySelector('.fx-gauge-value small'), 'small', '', text, false) },
  ], 'fx.hint.liveNumber');

  effectSettings('line-draw', [{
    key: 'points', label: 'fx.set.points', note: 'fx.set.pointsNote', type: 'list', min: 2, max: 16, fromTable: true, grid: { mode: 'pair', note: true, numbers: [1] },
    read: el => Array.from(el.querySelectorAll(':scope > ul > li')).map(item =>
      fxText(item.querySelector('span')) + ': ' + fxText(item.querySelector('b')) + (item.getAttribute('data-callout') ? ' | ' + item.getAttribute('data-callout') : '')),
    write: (el, lines) => fxWriteItems(Array.from(el.querySelectorAll(':scope > ul > li')), lines, (item, line) => {
      const parts = fxParts(line), [label, value] = fxPair(parts[0]), callout = parts.slice(1).join(' ').trim();
      fxSetText(item.querySelector('span'), label);
      fxSetText(item.querySelector('b'), value || '0');
      if (callout) item.setAttribute('data-callout', callout); else item.removeAttribute('data-callout');
    }),
  }]);

  effectSettings('funnel', [{
    key: 'stages', label: 'fx.set.stages', note: 'fx.set.stagesNote', type: 'list', min: 2, max: 6, fromTable: true, grid: { mode: 'pair', numbers: [1] },
    read: el => Array.from(el.querySelectorAll(':scope > ol > li')).map(item => fxText(item.querySelector('b')) + ': ' + fxText(item.querySelector('span'))),
    write(el, lines) {
      const old = Array.from(el.querySelectorAll(':scope > ol > li')), first = fxFirstStep(old);
      fxNumberSteps(fxWriteItems(old, lines, (item, line) => {
        const [label, value] = fxPair(line);
        fxSetText(item.querySelector('b'), label);
        fxSetText(item.querySelector('span'), value || '0');
      }), first);
    },
  }]);

  /** The heatmap's digits (0 to 4, one per day). */
  const heatmapDigits = el => (el.getAttribute('data-levels') || '').replace(/[^0-4]/g, '');
  effectSettings('heatmap', [
    { key: 'weeks', label: 'fx.set.weeks', type: 'number', min: 1, max: 53,
      read: el => Math.max(1, Math.ceil(heatmapDigits(el).length / 7)),
      write: (el, weeks) => el.setAttribute('data-levels', (heatmapDigits(el) + '0'.repeat(weeks * 7)).slice(0, weeks * 7)) },
    { key: 'levels', label: 'fx.set.levels', note: 'fx.set.levelsNote', type: 'list', min: 1, max: 53,
      grid: () => ({ mode: 'pipes', digits: true, headTexts: Array.from({ length: 7 }, (x, day) => new Date(2024, 0, 1 + day).toLocaleDateString(undefined, { weekday: 'short' })), numbers: [0, 1, 2, 3, 4, 5, 6] }),   // (a week a row, a day a column: 0 to 4)
      read: el => heatmapDigits(el).match(/.{1,7}/g) || [],
      write: (el, lines) => el.setAttribute('data-levels', lines.map(line => {   // a short line is one week: filled up with 0
        const digits = line.replace(/[^0-4]/g, '');
        return digits.padEnd(Math.max(1, Math.ceil(digits.length / 7)) * 7, '0');
      }).join('')) },
  ]);

  effectSettings('map-pins', [{
    key: 'pins', label: 'fx.set.pins', note: 'fx.set.pinsNote', type: 'list', min: 1, max: 12, grid: { mode: 'pipes', numbers: [1, 2], heads: ['grid.name', 'grid.x', 'grid.y'] },
    read: el => Array.from(el.querySelectorAll(':scope > ul > li')).map(pin =>
      [fxText(pin), parseFloat(pin.style.getPropertyValue('--x')) || 0, parseFloat(pin.style.getPropertyValue('--y')) || 0].join(' | ')),
    write(el, lines) {
      const old = Array.from(el.querySelectorAll(':scope > ul > li')), first = fxFirstStep(old);
      fxNumberSteps(fxWriteItems(old, lines, (pin, line) => {
        const [name, x, y] = fxParts(line);
        fxSetText(pin, name);
        if (Number.isFinite(parseFloat(x))) pin.style.setProperty('--x', clamp(parseFloat(x), 0, 100) + '%');
        if (Number.isFinite(parseFloat(y))) pin.style.setProperty('--y', clamp(parseFloat(y), 0, 100) + '%');
      }), first);
    },
  }]);

  effectSettings('equation', [{
    key: 'tiles', label: 'fx.set.tiles', note: 'fx.set.tilesNote', type: 'list', min: 2, max: 5,
    read: el => Array.from(el.querySelectorAll(':scope > li')).map(fxText),
    write(el, lines) {
      const old = Array.from(el.querySelectorAll(':scope > li'));
      const resultStep = (old.length && old[old.length - 1].getAttribute('data-reveal-step')) || '2';
      const kept = fxWriteItems(old, lines, (tile, line) => fxSetText(tile, line));
      kept.forEach((tile, index) => { if (index === kept.length - 1) tile.setAttribute('data-reveal-step', resultStep); else tile.removeAttribute('data-reveal-step'); });   // the last tile is the result
    },
  }]);

  effectSettings('mind-map', [
    fxTextSetting('centre', 'fx.set.centre', '.mm-center'),
    fxListSetting('topics', 'fx.set.branches', 'fx.set.oneClickEach', '.mm-topics > li', { min: 2, max: 8, steps: true }),
  ]);

  effectSettings('cycle', [
    fxTextSetting('centre', 'fx.set.centre', '.cy-center'),
    fxListSetting('steps', 'fx.set.steps', 'fx.set.oneClickEach', '.cy-steps > li', { min: 3, max: 8, steps: true }),
  ]);

  effectSettings('pyramid', [{
    key: 'layers', label: 'fx.set.layers', note: 'fx.set.layersNote', type: 'list', min: 3, max: 6, grid: { mode: 'pipes', heads: ['grid.layer', 'grid.note'] },
    read: el => Array.from(el.querySelectorAll(':scope > li')).map(layer => {
      const note = fxText(layer.querySelector('.note'));
      return fxText(layer.querySelector('.layer') || layer) + (note ? ' | ' + note : '');
    }),
    write(el, lines) {
      const kept = fxWriteItems(Array.from(el.querySelectorAll(':scope > li')), lines, (layer, line) => {
        const parts = fxParts(line), name = layer.querySelector('.layer');
        fxSetText(name || layer, parts[0]);
        if (name) fxOptionalText(name, layer.querySelector('.note'), 'span', 'note', parts.slice(1).join(' ').trim(), false);
      });
      kept.forEach((layer, index) => layer.setAttribute('data-reveal-step', kept.length - index));   // the bottom layer comes first
    },
  }]);

  effectSettings('iceberg', [
    fxListSetting('above', 'fx.set.above', '', '.fx-above > li', { min: 1, max: 6 }),
    fxListSetting('below', 'fx.set.below', '', '.fx-below > li', { min: 1, max: 8 }),
    fxAttributeSetting('aboveLabel', 'fx.set.aboveLabel', '.fx-above', 'data-label'),
    fxAttributeSetting('belowLabel', 'fx.set.belowLabel', '.fx-below', 'data-label'),
  ]);

  /** The matrix's chips in click order. */
  const matrixChips = el => Array.from(el.querySelectorAll('.fx-chip')).sort((a, b) => (Number(a.getAttribute('data-reveal-step')) || 0) - (Number(b.getAttribute('data-reveal-step')) || 0));
  effectSettings('matrix', [{
    key: 'chips', label: 'fx.set.chips', note: 'fx.set.chipsNote', type: 'list', min: 1, max: 12, grid: { mode: 'pipes', numbers: [1], heads: ['grid.name', 'grid.quadrant'] },
    read: el => matrixChips(el).map(chip => fxText(chip) + ' | ' + ((chip.closest('.fx-quad') || { dataset: {} }).dataset.quadrant || '1')),
    write(el, lines) {
      const old = matrixChips(el), first = fxFirstStep(old);
      const kept = fxWriteItems(old, lines, (chip, line) => fxSetText(chip, fxParts(line)[0]));
      kept.forEach((chip, index) => {   // into its quadrant, in the order of the lines
        const wanted = parseInt(fxParts(lines[index])[1], 10);
        const quadrant = (wanted >= 1 && wanted <= 4 && el.querySelector('.fx-quad[data-quadrant="' + wanted + '"]')) || chip.closest('.fx-quad');
        if (quadrant) quadrant.appendChild(chip);
        chip.setAttribute('data-reveal-step', first + index);
      });
    },
  }]);

  /** A lane typed by its name or number (todo, doing, done; 1, 2, 3); '' when it is none. */
  const kanbanLane = text => ({ 'todo': 'todo', 'to do': 'todo', '1': 'todo', 'doing': 'doing', '2': 'doing', 'done': 'done', '3': 'done' })[String(text).toLowerCase().trim()] || '';
  effectSettings('kanban', [{
    key: 'cards', label: 'fx.set.cards', note: 'fx.set.cardsNote', type: 'list', min: 1, max: 6, grid: { mode: 'pipes', heads: ['grid.name', 'grid.lane'] },
    read: el => Array.from(el.querySelectorAll('.fx-cards > .fx-card')).map(card => {
      const path = (card.getAttribute('data-path') || 'todo').trim().split(/\s+/);
      return fxText(card.querySelector('span') || card) + ' | ' + path[path.length - 1];
    }),
    write: (el, lines) => fxWriteItems(Array.from(el.querySelectorAll('.fx-cards > .fx-card')), lines, (card, line) => {
      const [text, laneText] = fxParts(line), lane = kanbanLane(laneText || '');
      fxSetText(card.querySelector('span') || card, text);
      const path = (card.getAttribute('data-path') || 'todo').trim().split(/\s+/);
      if (lane && path[path.length - 1] !== lane) card.setAttribute('data-path', ['todo', 'doing', 'done'].slice(0, ['todo', 'doing', 'done'].indexOf(lane) + 1).join(' '));   // (a path of your own that ends there stays)
    }),
  }], 'fx.hint.kanban');

  effectSettings('orbit', [
    fxTextSetting('core', 'fx.set.core', '.fx-core'),
    { key: 'items', label: 'fx.set.items', note: 'fx.set.orbitNote', type: 'list', min: 4, max: 6, grid: { mode: 'pipes', heads: ['grid.name', 'grid.detail'] },
      read: el => Array.from(el.querySelectorAll('.fx-items > li')).map(item => fxText(item.querySelector('b')) + ' | ' + fxText(item.querySelector('span'))),
      write: (el, lines) => fxWriteItems(Array.from(el.querySelectorAll('.fx-items > li')), lines, (item, line) => {
        const parts = fxParts(line);
        fxSetText(item.querySelector('b'), parts[0]);
        fxSetText(item.querySelector('span'), parts.slice(1).join(' ').trim());
      }) },
  ]);

  effectSettings('constellation', [{
    key: 'shape', label: 'fx.set.shape', note: 'fx.set.shapeNote', type: 'list', min: 1, max: 20,
    read: el => (el.getAttribute('data-points') || '').split(';').map(line => line.trim()).filter(Boolean),
    write: (el, lines) => el.setAttribute('data-points', lines.map(line => line.replace(/\s*,\s*/g, ',').split(/\s+/)
      .filter(pair => /^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/.test(pair)).join(' ')).filter(Boolean).join('; ')),
  }]);

  effectSettings('kinetic', [
    fxTextSetting('key', 'fx.set.keyWord', '.key'),
    { key: 'stagger', label: 'fx.set.stagger', type: 'number', min: 80, max: 2000, step: 10,
      read: el => Math.round(parseFloat(el.style.getPropertyValue('--split-stagger')) || 420),
      write: (el, ms) => el.style.setProperty('--split-stagger', ms + 'ms') },
  ]);

  effectSettings('split-flap', [fxListSetting('lines', 'fx.set.lines', 'fx.set.boardNote', ':scope > p', { min: 1, max: 4 })]);

  effectSettings('word-cloud', [{
    key: 'words', label: 'fx.set.words', note: 'fx.set.wordsNote', type: 'list', min: 3, max: 30, grid: { mode: 'pair', numbers: [1] },
    read: el => Array.from(el.querySelectorAll(':scope > li')).map(word => fxText(word) + ': ' + (word.getAttribute('data-weight') || '3')),
    write: (el, lines) => fxWriteItems(Array.from(el.querySelectorAll(':scope > li')), lines, (word, line) => {
      const [text, weight] = fxPair(line), number = parseInt(weight, 10);
      fxSetText(word, weight && !Number.isFinite(number) ? line.trim() : text);   // (a colon in the word itself)
      if (Number.isFinite(number)) word.setAttribute('data-weight', clamp(number, 1, 5));
    }),
  }]);

  effectSettings('terminal', [
    fxTextSetting('title', 'fx.set.windowTitle', '.fx-term-title'),
    { key: 'lines', label: 'fx.set.lines', note: 'fx.set.terminalNote', type: 'list', min: 1, max: 16,
      read: el => Array.from(el.querySelectorAll('.fx-term-body > p')).map(line => (line.classList.contains('cmd') ? '$ ' : '') + fxText(line)),
      write(el, lines) {
        const old = Array.from(el.querySelectorAll('.fx-term-body > p')), first = fxFirstStep(old);
        let step = first - 1;
        fxWriteItems(old, lines, (row, line) => {   // a command is a click; its output lines come with it
          const command = line.startsWith('$');
          if (command) step++;
          row.classList.toggle('cmd', command);
          row.classList.toggle('out', !command);
          row.setAttribute('data-reveal-step', Math.max(first, step));
          fxSetText(row, command ? line.slice(1).trim() : line);
        });
      } },
  ]);

  /** The balance's items in click order. */
  const balanceItems = el => Array.from(el.querySelectorAll('.bal-item')).sort((a, b) => (Number(a.getAttribute('data-reveal-step')) || 0) - (Number(b.getAttribute('data-reveal-step')) || 0));
  effectSettings('balance', [{
    key: 'items', label: 'fx.set.arguments', note: 'fx.set.balanceNote', type: 'list', min: 1, max: 10, grid: { mode: 'pipes', numbers: [2], heads: ['grid.name', 'grid.side', 'grid.weight'] },
    read: el => balanceItems(el).map(item => [fxText(item), item.closest('.bal-cons') ? 'con' : 'pro', item.getAttribute('data-weight') || '1'].join(' | ')),
    write(el, lines) {
      const old = balanceItems(el), first = fxFirstStep(old);
      const kept = fxWriteItems(old, lines, (item, line) => fxSetText(item, fxParts(line)[0]));
      kept.forEach((item, index) => {
        const [, side, weight] = fxParts(lines[index]);
        const pan = /^(con|cons|-|right)$/i.test(side || '') ? '.bal-cons .bal-load' : /^(pro|pros|\+|left)$/i.test(side || '') ? '.bal-pros .bal-load' : '';
        const load = pan ? el.querySelector(pan) : item.parentElement;
        if (load) load.appendChild(item);
        if (Number.isFinite(parseInt(weight, 10))) item.setAttribute('data-weight', clamp(parseInt(weight, 10), 1, 4));
        item.setAttribute('data-reveal-step', first + index);
      });
    },
  }]);

  effectSettings('versus', [
    fxListSetting('left', 'fx.set.leftSide', 'fx.set.onePerLine', '.vs-left ul > li', { min: 1, max: 5 }),
    fxListSetting('right', 'fx.set.rightSide', 'fx.set.onePerLine', '.vs-right ul > li', { min: 1, max: 5 }),
  ]);

  effectSettings('plans', [{
    key: 'best', label: 'fx.set.bestPlan', type: 'choice',
    options: el => Array.from(el.querySelectorAll(':scope > .plan')).map((plan, index) => [String(index + 1), fxText(plan.querySelector('h3')) || String(index + 1)]),
    read: el => String(Array.from(el.querySelectorAll(':scope > .plan')).findIndex(plan => plan.classList.contains('plan-best')) + 1),
    write(el, value) {   // class plan-best, the click and the ribbon move to the chosen card
      const plans = Array.from(el.querySelectorAll(':scope > .plan'));
      const target = plans[Number(value) - 1], old = plans.find(plan => plan.classList.contains('plan-best'));
      if (!target || target === old) return;
      const step = (old && old.getAttribute('data-reveal-step')) || '1', ribbon = el.querySelector('.plan-ribbon');
      if (old) { old.classList.remove('plan-best'); old.removeAttribute('data-reveal-step'); }
      target.classList.add('plan-best');
      target.setAttribute('data-reveal-step', step);
      const card = target.querySelector('.plan-card') || target;
      if (ribbon) card.insertBefore(ribbon, card.firstChild);
    },
  }]);

  effectSettings('ranking', [{
    key: 'rows', label: 'fx.set.rows', note: 'fx.set.rankingNote', type: 'list', min: 2, max: 8, grid: { mode: 'pipes', numbers: [2], heads: ['grid.name', 'grid.note', 'grid.place'] },
    read: el => Array.from(el.querySelectorAll('.rank-row')).map(row => [fxText(row.querySelector('.rank-name')), fxText(row.querySelector('.rank-note')), row.getAttribute('data-start') || ''].join(' | ')),
    write(el, lines) {
      const old = Array.from(el.querySelectorAll('.rank-row'));
      const together = old.length > 1 && old.every(row => row.getAttribute('data-reveal-step') === old[0].getAttribute('data-reveal-step'));   // all placed on one click
      const kept = fxWriteItems(old, lines, (row, line) => {
        const parts = fxParts(line);
        fxSetText(row.querySelector('.rank-name'), parts[0]);
        fxSetText(row.querySelector('.rank-note'), parts[1] || '');
      });
      const count = kept.length, used = new Set(), wanted = [];
      lines.forEach(line => {   // a start place as typed (1 to the number of rows, each once), else 0
        const start = parseInt(fxParts(line)[2], 10);
        const fits = start >= 1 && start <= count && !used.has(start);
        if (fits) used.add(start);
        wanted.push(fits ? start : 0);
      });
      kept.forEach((row, index) => {   // no start place: the first free one; the last row moves first
        let start = wanted[index];
        for (let place = 1; !start; place++) if (!used.has(place)) { start = place; used.add(place); }
        row.setAttribute('data-start', start);
        row.setAttribute('data-reveal-step', together ? old[0].getAttribute('data-reveal-step') : count - index);
      });
    },
  }], 'fx.hint.ranking');

  effectSettings('browser', [fxTextSetting('url', 'fx.set.url', '.fx-url')]);

  effectSettings('chat', [{
    key: 'messages', label: 'fx.set.messages', note: 'fx.set.messagesNote', type: 'list', min: 1, max: 12,
    read: el => Array.from(el.querySelectorAll(':scope > .fx-msg')).map(message => (message.classList.contains('me') ? 'me' : 'them') + ': ' + fxText(message.querySelector('.fx-bubble'))),
    write(el, lines) {
      const old = Array.from(el.querySelectorAll(':scope > .fx-msg')), first = fxFirstStep(old);
      const avatars = {};   // each side's avatar, for a message that changes side
      ['me', 'them'].forEach(side => { const own = old.find(message => message.classList.contains(side)); if (own && own.querySelector('.fx-avatar')) avatars[side] = own.querySelector('.fx-avatar').cloneNode(true); });
      fxNumberSteps(fxWriteItems(old, lines, (message, line) => {
        const match = /^\s*(me|them)\s*:\s*(.*)$/i.exec(line);
        const side = match ? match[1].toLowerCase() : message.classList.contains('me') ? 'me' : 'them';
        if (!message.classList.contains(side)) {
          message.classList.remove('me', 'them');
          message.classList.add(side);
          const avatar = message.querySelector('.fx-avatar');
          if (avatar && avatars[side]) avatar.replaceWith(avatars[side].cloneNode(true));
        }
        fxSetText(message.querySelector('.fx-bubble'), match ? match[2].trim() : line);
      }), first);
    },
  }]);

  effectSettings('notifications', [{
    key: 'notes', label: 'fx.set.notifications', note: 'fx.set.notificationsNote', type: 'list', min: 1, max: 6, grid: { mode: 'pipes', heads: ['grid.app', 'grid.time', 'grid.text'] },
    read: el => Array.from(el.querySelectorAll(':scope > .fx-note')).map(note => [fxText(note.querySelector('.fx-note-top b')), fxText(note.querySelector('.fx-note-top small')), fxText(note.querySelector('.fx-note-body p'))].join(' | ')),
    write(el, lines) {
      const old = Array.from(el.querySelectorAll(':scope > .fx-note')), first = fxFirstStep(old);
      fxNumberSteps(fxWriteItems(old, lines, (note, line) => {
        const parts = fxParts(line), app = note.querySelector('.fx-note-top b'), icon = note.querySelector('.fx-icon');
        if (parts.length < 3) { fxSetText(note.querySelector('.fx-note-body p'), parts.join(' ')); return; }   // (only a text)
        if (app && fxText(app) !== parts[0] && icon && !icon.children.length && parts[0]) fxSetText(icon, parts[0].charAt(0).toUpperCase());   // a letter icon follows the app
        fxSetText(app, parts[0]);
        fxSetText(note.querySelector('.fx-note-top small'), parts[1]);
        fxSetText(note.querySelector('.fx-note-body p'), parts.slice(2).join(' | '));
      }), first);
    },
  }]);

  effectSettings('photo-pile', [fxListSetting('captions', 'fx.set.photos', 'fx.set.photosNote', ':scope > .fx-photo', { min: 1, max: 8, textSelector: 'figcaption', steps: true })]);

  effectSettings('timer', [fxAdjustSetting('timer', 'fx.set.minutes')], 'fx.hint.timer');

  effectSettings('wheel', [
    fxListSetting('names', 'fx.set.names', 'fx.set.wheelNote', '.wheel-names > li', { min: 2, max: 10 }),
    fxClicksSetting('fx.set.spins', '.wheel-spin', 'wheel-spin', 20),
  ], 'fx.hint.wheel');

  effectSettings('poll', [{   // (an effect element is one answer row: the setting works on all the rows of its list)
    key: 'answers', label: 'fx.set.answers', note: 'fx.set.answersNote', type: 'list', min: 2, max: 5, grid: { mode: 'pair', numbers: [1] }, fromTable: true,
    read: el => Array.from(el.parentElement.querySelectorAll(':scope > .fx-poll')).map(row => fxText(row.querySelector('.poll-label')) + ': ' + fxText(row.querySelector('.poll-votes'))),
    write: (el, lines) => fxWriteItems(Array.from(el.parentElement.querySelectorAll(':scope > .fx-poll')), lines, (row, line) => {
      const [label, votes] = fxPair(line);
      fxSetText(row.querySelector('.poll-label'), label);
      fxSetText(row.querySelector('.poll-votes'), String(Math.max(0, parseInt(votes, 10) || 0)));
    }),
  }], 'fx.hint.poll');

  effectSettings('emoji-rain', [
    { key: 'emojis', label: 'fx.set.emojis', note: 'fx.set.emojisNote', type: 'text',
      read: el => (el.getAttribute('data-emojis') || '').trim(),
      write(el, text) { const list = text.split(/\s+/).filter(Boolean).join(' '); if (list) el.setAttribute('data-emojis', list); } },
    fxClicksSetting('fx.set.showers', '.rain-go', 'rain-go', 20),
  ]);

  effectSettings('checklist', [fxListSetting('items', 'fx.set.items', 'fx.set.checklistNote', '.big-list > li', { min: 1, max: 10, textSelector: ':scope > span', steps: true })]);

  effectSettings('zoom-detail', [{
    key: 'zoom', label: 'fx.set.zoom', type: 'number', min: 1.1, max: 4, step: 0.05,
    read: el => parseFloat((el.querySelector('.zd-spot[data-zoom-in]') || { getAttribute: () => '' }).getAttribute('data-zoom-in')) || 1.35,
    write: (el, level) => el.querySelectorAll('.zd-spot').forEach(spot => spot.setAttribute('data-zoom-in', String(Math.round(level * 100) / 100))),
  }]);

  effectSettings('fireworks', [fxClicksSetting('fx.set.bursts', ':scope > span[data-reveal-step]', '', 10)]);

  /* ---- Settings of the four chart layouts (waterfall, small multiples, sankey, decision tree) ---- */
  /** One waterfall line "+ Name: 35 | explanation" as { kind, label, text (the number as written, with its sign), number, note }. */
  function waterfallParse(line, index, count) {
    let text = String(line).trim(), note = '';
    const bar = text.indexOf('|');
    if (bar >= 0) { note = text.slice(bar + 1).trim(); text = text.slice(0, bar).trim(); }
    const prefix = /^([+\u2010-\u2013\u2212\uFE63\uFF0D-])\s*(?=[^\d\s]|\d[^]*:)/.exec(text);   // (a sign before the name; the name may start with a digit: "− 2024 churn: 18")
    if (prefix) text = text.slice(prefix[0].length);
    const [label, written] = fxPair(text);
    const number = written ? parseWrittenNumber(written).value : 0;
    if (index === 0) return { kind: 'start', label, text: written || '0', number, note };
    if (index === count - 1 && !prefix) return { kind: 'total', label, text: written, number, note };
    const minus = prefix ? /[^+]/.test(prefix[1]) : false;
    const signed = number < 0 ? number : (minus ? -number : number);
    return { kind: 'change', label, text: (signed < 0 ? '−' : '+') + (written ? written.replace(/^[+\u2010-\u2013\u2212\uFE63\uFF0D-]\s*/, '') : '0'), number: signed, note };
  }
  effectSettings('waterfall', [{
    key: 'bars', label: 'fx.set.waterfall', note: 'fx.set.waterfallNote', type: 'list', min: 3, max: 9, grid: { mode: 'pair', note: true, numbers: [1] },
    problems(el) {   // (a written total that is not the sum of the bars)
      const total = waterfallTotal(el);
      return total && total.differs ? [ui('fx.set.waterfallTotal', { written: formatChartNumber(total.written), sum: formatChartNumber(total.sum) })] : [];
    },
    read: el => waterfallRows(el).map(row => {
      const label = chartText(row.item.querySelector('b')), value = chartText(row.item.querySelector('span')), note = chartText(row.item.querySelector('em'));
      const line = row.kind === 'start' || row.kind === 'total' ? label + ': ' + value : (row.kind === 'up' ? '+ ' : '− ') + label + ': ' + value.replace(/^[+\u2010-\u2013\u2212\uFE63\uFF0D-]\s*/, '');
      return note ? line + ' | ' + note : line;
    }),
    write(el, lines) {
      const parsed = lines.map((line, index) => waterfallParse(line, index, lines.length));
      let running = 0;
      parsed.forEach(item => { if (item.kind !== 'total') running += item.number; });
      const kept = fxWriteItems(Array.from(el.querySelectorAll(':scope > ol > li')), parsed, (item, row) => {
        fxSetText(item.querySelector('b'), row.label);
        item.toggleAttribute('data-total', row.kind === 'total');   // (a total stays a total whatever its sign: "Total: −20")
        fxSetText(item.querySelector('span'), row.kind === 'total' ? (row.text && parseWrittenNumber(row.text).value === running ? row.text : formatChartNumber(running)) : row.text);
        fxOptionalText(item.querySelector('span'), item.querySelector('em'), 'em', '', row.note, false);
      });
      kept.forEach((item, index) => { if (index === 0) item.removeAttribute('data-reveal-step'); else item.setAttribute('data-reveal-step', index); });
    },
  }], 'fx.hint.waterfall');

  effectSettings('multiples', [
    { key: 'panels', label: 'fx.set.panels', note: 'fx.set.panelsNote', type: 'list', min: 2, max: 6,
      grid: el => Object.assign(editorGrid.valuesSpec(multiplesLabels(el), 2, 6), { flag: '', periods: multiplesLabels(el) }),   // (a panel a row, a period a column)
      read: el => multiplesPanels(el).map(panel => panel.title + (/[:|]/.test(panel.title) ? ' | ' : ': ') + chartText(panel.item.querySelector('span'))),
      write(el, lines) {
        fxWriteItems(Array.from(el.querySelectorAll(':scope > ul > li')), lines, (item, line) => {
          const [title, values] = multiplesPair(line);
          fxSetText(item.querySelector('b'), title);
          fxSetText(item.querySelector('span'), values);
        });
      } },
    fxListSetting('periods', 'fx.set.periods', 'fx.set.periodsNote', ':scope > ol > li', { min: 2, max: 12, steps: true }),
    { key: 'kind', label: 'fx.set.chartKind', type: 'choice', options: () => [['line', ui('fx.kind.line')], ['bar', ui('fx.kind.bar')]],
      read: el => el.getAttribute('data-kind') === 'bar' ? 'bar' : 'line',
      write: (el, value) => el.setAttribute('data-kind', value === 'bar' ? 'bar' : 'line') },
  ], 'fx.hint.multiples');

  effectSettings('sankey', [
    { key: 'flows', label: 'fx.set.flows', note: 'fx.set.flowsNote', type: 'list', min: 2, max: 24, grid: { mode: 'pair', numbers: [1], heads: ['grid.flow', 'grid.value'] },
      read: el => sankeyLines(el.getAttribute('data-flows')).map(line => line.names.join(' > ') + ': ' + formatChartNumber(line.value)),   // (as written: a path stays a path)
      problems: el => sankeyEstimateNote(el),
      write(el, lines) {
        const written = sankeyLines(lines.join(';')), flows = sankeyFlows(lines.join(';'));
        if (!flows.length) return;
        el.setAttribute('data-flows', written.map(line => line.names.join(' > ') + ': ' + formatChartNumber(line.value)).join('; '));
        fxClicksSetting('', ':scope > span[data-reveal-step]', '', 24).write(el, Math.max(1, Math.min(24, sankeySources(flows).length)));   // (one click per source, up to the 24 lines the flows allow)
      } },
    fxListSetting('heads', 'fx.set.columns', 'fx.set.columnsNote', ':scope > .fx-sankey-heads > span', { min: 2, max: 5 }),
  ], 'fx.hint.sankey');

  effectSettings('decision', [
    fxTextSetting('question', 'fx.set.question', '.fx-decision-tree > li > .node'),
    { key: 'branches', label: 'fx.set.alternatives', note: 'fx.set.branchesNote', type: 'list', min: 2, max: 5,
      read: el => Array.from(el.querySelectorAll('.fx-decision-tree > li > ul > li')).map(item => {
        const outcome = item.querySelector(':scope > ul > li > .node');
        const parts = [chartText(item.querySelector(':scope > .node')), outcome ? chartText(outcome) : '', outcome && outcome.getAttribute('data-goto') ? '> ' + outcome.getAttribute('data-goto') : ''];
        while (parts.length > 1 && !parts[parts.length - 1]) parts.pop();
        return (item.hasAttribute('data-chosen') ? '* ' : '') + parts.join(' | ');
      }),
      write(el, lines) {
        const root = el.querySelector('.fx-decision-tree > li'), list = root && root.querySelector(':scope > ul');
        if (!list) return;
        const parsed = lines.map(line => {
          const chosen = /^\*\s*/.test(line), parts = fxParts(line.replace(/^\*\s*/, ''));
          return { chosen, label: parts[0] || '', outcome: parts[1] || '', go: (parts[2] || '').replace(/^>\s*/, '').trim() };
        });
        const pick = Math.max(0, parsed.findIndex(item => item.chosen));
        const kept = fxWriteItems(Array.from(list.querySelectorAll(':scope > li')), parsed, (item, row, index) => {
          fxSetText(item.querySelector(':scope > .node'), row.label);
          if (index === pick) item.setAttribute('data-chosen', ''); else item.removeAttribute('data-chosen');
          let outcome = item.querySelector(':scope > ul');
          if (!row.outcome && !row.go) { if (outcome) outcome.remove(); return; }
          if (!outcome) { item.insertAdjacentHTML('beforeend', '<ul><li><span class="node out"></span></li></ul>'); outcome = item.querySelector(':scope > ul'); }
          const node = outcome.querySelector('.node');
          fxSetText(node, row.outcome);
          if (row.go) node.setAttribute('data-goto', row.go); else node.removeAttribute('data-goto');
        });
        const choose = kept.length + 1;
        kept.forEach((item, index) => {
          item.setAttribute('data-reveal-step', index + 1);
          const outcome = item.querySelector(':scope > ul > li');
          if (outcome) { if (index === pick) outcome.setAttribute('data-reveal-step', choose); else outcome.removeAttribute('data-reveal-step'); }
        });
        let marker = root.querySelector(':scope > span[data-reveal-step]');
        if (!marker) { marker = root.ownerDocument.createElement('span'); root.appendChild(marker); }
        marker.setAttribute('data-reveal-step', choose);
      } },
  ], 'fx.hint.decision');

  /* ---- Settings of the what-if and the uncertainty chart (round 33A) ---- */
  /** The lines of a model as the Model field shows them: one statement each (cut at ; and line breaks). */
  function whatIfStatements(text) { return String(text || '').split(/[;\n]+/).map(line => line.trim()).filter(Boolean); }
  /** Writes the baseline into the written numbers of a what-if (the slider line and each measure), keeping how each number is written (sign, unit, thousands). */
  function whatIfSync(el) {
    const { parts, series } = whatIfChecks(el), slider = parts.model.slider;
    if (!slider) return;
    const write = (span, value) => {
      if (!span || !Number.isFinite(value)) return;
      const look = whatIfLook(chartText(span));
      fxSetText(span, look.format(value, Math.max(look.ok ? look.decimals : 0, whatIfDecimals(value))));
    };
    write(parts.rowWritten, slider.at(slider.baseIndex));
    parts.items.forEach(entry => { if (series.has(entry.name)) write(entry.written, series.get(entry.name)[slider.baseIndex]); });
  }
  /** What the Model field says is wrong, as ui messages. */
  function whatIfProblems(el) {
    const { parts, checks } = whatIfChecks(el), found = [];
    parts.model.problems.forEach(problem => found.push(problem.kind === 'unknown' ? ui('fx.set.whatifUnknown', { line: problem.line, name: problem.name }) : ui('fx.set.whatifBadLine', { line: problem.line })));
    if (!parts.model.slider) found.push(ui('fx.set.whatifNoSlider'));
    parts.presets.forEach(preset => { if (!parseWrittenNumber(preset.text).ok) found.push(ui('fx.set.whatifPresetNumber', { label: preset.label, written: preset.text || '–' })); });
    checks.forEach(item => {
      if (item.fixed && Number.isFinite(item.value)) found.push(ui('fx.set.whatifNumber', { label: item.label, written: item.written || '–', value: item.value.toLocaleString('en-US', { maximumFractionDigits: 2 }) }));
    });
    return found;
  }
  effectSettings('what-if', [
    { key: 'model', label: 'fx.set.whatifModel', note: 'fx.set.whatifModelNote', type: 'list', min: 2, max: 10,
      problems: whatIfProblems,
      read: el => whatIfStatements(el.getAttribute('data-model')),
      write(el, lines) {
        el.setAttribute('data-model', lines.map(line => line.trim()).filter(Boolean).join('; '));
        whatIfSync(el);
      } },
    fxTextSetting('input', 'fx.set.whatifInput', ':scope > .wi-input b'),
    { key: 'measures', label: 'fx.set.whatifMeasures', note: 'fx.set.whatifMeasuresNote', type: 'list', min: 1, max: 5,
      read: el => whatIfParts(el).items.map(entry => entry.label + ': ' + entry.name),
      write(el, lines) {
        const model = whatIfModel(el.getAttribute('data-model'));
        fxWriteItems(Array.from(el.querySelectorAll(':scope > ul > li')), lines, (item, line, index) => {
          const [label, name] = fxPair(line);
          item.querySelectorAll('[data-fx-runtime]').forEach(part => part.remove());
          fxSetText(item.querySelector('b'), label);
          const wanted = (name || (model.measures[index] ? model.measures[index].name : '')).toLowerCase().replace(/[^a-z0-9_]/g, '');
          item.setAttribute('data-var', wanted);
        });
        whatIfSync(el);
      } },
    { key: 'presets', label: 'fx.set.whatifPresets', note: 'fx.set.whatifPresetsNote', type: 'list', min: 1, max: 8, grid: { mode: 'pair', heads: ['grid.label', 'grid.value'] },
      read: el => whatIfParts(el).presets.map(preset => preset.label + ': ' + preset.text),
      write(el, lines) {
        const parts = whatIfParts(el), look = whatIfLook(chartText(parts.rowWritten)), slider = parts.model.slider;
        const decimals = Math.max(look.ok ? look.decimals : 0, slider ? Math.max(whatIfDecimals(slider.step), whatIfDecimals(slider.hi)) : 0);
        const kept = fxWriteItems(Array.from(el.querySelectorAll(':scope > ol > li')), lines, (item, line) => {
          const [label, written] = fxPair(line), parsed = parseWrittenNumber(written);
          item.querySelectorAll('[data-fx-runtime]').forEach(part => part.remove());
          fxSetText(item.querySelector('b'), label);
          fxSetText(item.querySelector('span'), look.ok && parsed.ok ? look.format(parsed.value, Math.max(decimals, parsed.decimals)) : written);
        });
        fxClicksSetting('', ':scope > span[data-reveal-step]', '', 8).write(el, kept.length);   // (one click per preset)
      } },
    { key: 'chart', label: 'fx.set.whatifChart', type: 'choice', options: el => whatIfParts(el).items.filter(entry => entry.name).map(entry => [entry.name, entry.label]),
      read: el => { const items = whatIfParts(el).items, own = String(el.getAttribute('data-chart') || '').toLowerCase(); return (items.find(entry => entry.name === own) || items[0] || { name: '' }).name; },
      write: (el, value) => el.setAttribute('data-chart', value) },
  ], 'fx.hint.whatif');

  /** The Rows of an interval chart as lines: "# Group", or "Name | estimate | low | high". */
  function intervalLines(el) {
    return intervalRows(el).map(row => {
      if (row.group) return '# ' + row.label;
      const cells = [row.label, row.estimate.text, row.low.text, row.high.text];
      while (cells.length > 2 && !cells[cells.length - 1]) cells.pop();
      return cells.join(' | ');
    });
  }
  effectSettings('interval', [
    { key: 'rows', label: 'fx.set.intervalRows', note: 'fx.set.intervalRowsNote', type: 'list', min: 2, max: 24, grid: { mode: 'pipes', numbers: [1, 2, 3], heads: ['grid.name', 'grid.estimate', 'grid.low', 'grid.high'] },
      problems: intervalProblems,
      read: intervalLines,
      write(el, lines) {
        const list = el.querySelector(':scope > ul');
        if (!list) return;
        const parsed = lines.map(line => {
          const group = /^#/.test(line.trim()), cells = fxParts(line.trim().replace(/^#\s*/, ''));
          return { group, label: cells[0] || '', numbers: cells.slice(1, 4) };
        });
        const hasGroups = parsed.some(item => item.group);
        let step = 0;
        parsed.forEach(item => { if (item.group || !hasGroups) step++; else if (!step) step = 1; item.step = step; });   // (a group starts the next click; rows before the first group share the first)
        const doc = list.ownerDocument, old = Array.from(list.querySelectorAll(':scope > li:not([data-fx-runtime])'));
        const gap = old[0] && old[0].previousSibling && old[0].previousSibling.nodeType === Node.TEXT_NODE && !old[0].previousSibling.nodeValue.trim() ? old[0].previousSibling.nodeValue : '\n            ';
        old.slice(parsed.length).forEach(item => { if (item.previousSibling && item.previousSibling.nodeType === Node.TEXT_NODE && !item.previousSibling.nodeValue.trim()) item.previousSibling.remove(); item.remove(); });
        const before = list.querySelector(':scope > [data-fx-runtime]');
        parsed.forEach((item, index) => {   // (the lines already there are changed in place, so the selection stays; new ones are added at the end)
          let row = old[index];
          if (!row) {
            row = doc.createElement('li');
            list.insertBefore(doc.createTextNode(gap), before);
            list.insertBefore(row, before);
          }
          row.classList.toggle('group', item.group);
          if (!row.getAttribute('class')) row.removeAttribute('class');
          row.setAttribute('data-reveal-step', item.step);
          let label = row.querySelector(':scope > b');
          if (!label) { label = doc.createElement('b'); row.insertBefore(label, row.firstChild); }
          fxSetText(label, item.label);
          const cells = Array.from(row.querySelectorAll(':scope > span:not([data-fx-runtime])'));
          cells.slice(item.group ? 0 : 3).forEach(cell => cell.remove());
          if (!item.group) {
            while (cells.length < 3) { const cell = doc.createElement('span'); (cells.length ? cells[cells.length - 1] : label).after(cell); cells.push(cell); }
            cells.slice(0, 3).forEach((cell, at) => fxSetText(cell, item.numbers[at] || ''));
          }
        });
      } },
    { key: 'reference', label: 'fx.set.intervalRef', note: 'fx.set.intervalRefNote', type: 'text',
      read: el => el.getAttribute('data-reference') || '',
      write(el, text) { if (text.trim()) el.setAttribute('data-reference', text.trim()); else el.removeAttribute('data-reference'); } },
    fxAttributeSetting('referenceLabel', 'fx.set.intervalRefLabel', '', 'data-reference-label'),
  ], 'fx.hint.interval');
  /* EDITOR-ONLY-END */

