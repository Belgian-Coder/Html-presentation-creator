//@ Section 7: effectSettings(), the fields of an effect in the editor Element tab.
//@ uses: chartText, effects, ui, clamp, lineFocusRange, revealStepOf, stepsOf, editorCanvas, editorTools (from 07-chart-helpers, 07-effects-registry, 04-texts, 03-helpers, 07-fx-charts-2, 18-editor-canvas, 19-tools-animations-2)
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

  /** Writes `text` into a node: its text node takes it; an unchanged text is left alone (its formatting stays). */
  function fxSetText(node, text) {
    if (!node || chartText(node) === text) return;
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
  /** A copy of a list item as a new one: no translations, comments, review ids or example marks of the item it copies. */
  function fxNewCopy(model) {
    const copy = editorCanvas.freshCopy(model, model.closest('section.scene') || model.getRootNode());   // (a data table writes other slides and the reusable blocks too)
    editorCanvas.stripTranslations(copy);
    editorTools.unmarkSample(copy);
    return copy;
  }
  /** Makes the elements `items` as many as `lines` (extra ones go, new ones are copies of the last), then fill(item, line, index) each; gives the items. */
  function fxWriteItems(items, lines, fill) {
    if (!items.length) return [];
    const model = items[items.length - 1];
    const gap = model.previousSibling && model.previousSibling.nodeType === Node.TEXT_NODE && !model.previousSibling.nodeValue.trim() ? model.previousSibling.nodeValue : '';
    const kept = items.slice(0, Math.max(1, lines.length));
    while (kept.length < lines.length) {
      const copy = fxNewCopy(model);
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
  /** The earliest click of `items`, in whatever order they stand (1 when none has one). */
  function fxFirstStep(items) { const steps = items.map(item => Number(item.getAttribute('data-reveal-step'))).filter(step => step > 0); return steps.length ? Math.min(...steps) : 1; }
  /** Numbers the clicks of `items` one after another, from `first`. */
  function fxNumberSteps(items, first) { items.forEach((item, index) => item.setAttribute('data-reveal-step', first + index)); }
  /** A list of plain texts: the items `itemSelector` (their text in `textSelector`, or themselves); `steps`: one click each. */
  function fxListSetting(key, label, note, itemSelector, options) {
    const { min = 1, max = 12, textSelector = '', steps = false } = options || {};
    const items = el => Array.from(el.querySelectorAll(itemSelector));
    const textOf = item => (textSelector && item.querySelector(textSelector)) || item;
    return {
      key, label, note, type: 'list', min, max,
      read: el => items(el).map(item => chartText(textOf(item))),
      write(el, lines) {
        const old = items(el), first = fxFirstStep(old);
        const kept = fxWriteItems(old, lines, (item, line) => fxSetText(textOf(item), line));
        if (steps) fxNumberSteps(kept, first);
      },
    };
  }
  /** A short text: the text of `selector` inside the effect. */
  function fxTextSetting(key, label, selector) {
    return { key, label, type: 'text', read: el => chartText(el.querySelector(selector)), write: (el, text) => fxSetText(el.querySelector(selector), text) };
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
    { key: 'prefix', label: 'fx.set.prefix', type: 'text', read: el => chartText(el.querySelector('.fx-odometer-prefix')),
      write: (el, text) => fxOptionalText(el.querySelector('.fx-odometer-value'), el.querySelector('.fx-odometer-prefix'), 'span', 'fx-odometer-prefix', text, true) },
    { key: 'suffix', label: 'fx.set.suffix', type: 'text', read: el => chartText(el.querySelector('.fx-odometer-suffix')),
      write: (el, text) => fxOptionalText(el.querySelector('.fx-odometer-value'), el.querySelector('.fx-odometer-suffix'), 'span', 'fx-odometer-suffix', text, false) },
  ], 'fx.hint.liveNumber');

  effectSettings('donut', [{
    key: 'slices', label: 'fx.set.slices', note: 'fx.set.slicesNote', type: 'list', min: 2, max: 6, fromTable: true, grid: { mode: 'pair', numbers: [1], bad: 'negative' },
    read: el => Array.from(el.querySelectorAll('.fx-donut-data > li')).map(item => chartText(item.querySelector('b')) + ': ' + chartText(item.querySelector('span'))),
    write: (el, lines) => fxWriteItems(Array.from(el.querySelectorAll('.fx-donut-data > li')), lines, (item, line) => {
      const [label, value] = fxPair(line);
      fxSetText(item.querySelector('b'), label);
      fxSetText(item.querySelector('span'), value || '0');
    }),
    /** Slices the ring cannot show: a negative number, or no number at all (shown under the field). */
    problems(el) {
      const effect = effects.find(item => item.name === 'donut');
      const bad = effect ? effect.items(el).filter(entry => entry.parsed.negative || !entry.parsed.ok) : [];
      return bad.length ? [ui('fx.set.slicesLeftOut', { items: bad.map(entry => entry.label + ': ' + chartText(entry.item.querySelector('span'))).join(', ') })] : [];
    },
  }]);

  effectSettings('bar-race', [{
    key: 'table', label: 'fx.set.table', note: 'fx.set.tableNote', type: 'list', min: 2, max: 13, fromTable: true, grid: { mode: 'pipes', numbers: [1, 2, 3, 4, 5, 6, 7] },
    read: el => Array.from(el.querySelectorAll('table tr')).map(row => Array.from(row.children).map(chartText).join(' | ')),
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
    { key: 'unit', label: 'fx.set.unit', type: 'text', read: el => chartText(el.querySelector('.fx-gauge-value small')),
      write: (el, text) => fxOptionalText(el.querySelector('.fx-gauge-value b'), el.querySelector('.fx-gauge-value small'), 'small', '', text, false) },
  ], 'fx.hint.liveNumber');

  effectSettings('line-draw', [{
    key: 'points', label: 'fx.set.points', note: 'fx.set.pointsNote', type: 'list', min: 2, max: 16, fromTable: true, grid: { mode: 'pair', note: true, numbers: [1] },
    read: el => Array.from(el.querySelectorAll(':scope > ul > li')).map(item =>
      chartText(item.querySelector('span')) + ': ' + chartText(item.querySelector('b')) + (item.getAttribute('data-callout') ? ' | ' + item.getAttribute('data-callout') : '')),
    write: (el, lines) => fxWriteItems(Array.from(el.querySelectorAll(':scope > ul > li')), lines, (item, line) => {
      const parts = fxParts(line), [label, value] = fxPair(parts[0]), callout = parts.slice(1).join(' ').trim();
      fxSetText(item.querySelector('span'), label);
      fxSetText(item.querySelector('b'), value || '0');
      if (callout) item.setAttribute('data-callout', callout); else item.removeAttribute('data-callout');
    }),
  }, {
    key: 'story', label: 'fx.set.storySteps', note: 'fx.set.storyStepsNote', type: 'list', min: 0, max: 12,
    grid: el => {   // (two picked cells a row: from and to, out of the chart's own categories)
      const names = lineDrawLabels(el).map(name => [name, name]);
      return { mode: 'pipes', heads: ['fx.set.focusFrom', 'fx.set.focusTo'], choices: [[['', '\u2014'], ['all', ui('fx.set.focusAll')]].concat(names), [['', ui('fx.set.focusOne')]].concat(names)] };
    },
    read: el => Array.from(el.querySelectorAll(':scope > .fx-line-focus[data-chart-focus]')).map(item => {
      const labels = lineDrawLabels(el), text = item.getAttribute('data-chart-focus') || '', range = lineFocusRange(text, labels);
      if (!range) return text;
      return range.all ? 'all' : labels[range.from] + (range.to > range.from ? ' | ' + labels[range.to] : '');
    }),
    write(el, lines) {
      const old = Array.from(el.querySelectorAll(':scope > .fx-line-focus[data-chart-focus]')), scene = el.closest('section.scene');
      const first = old.length ? Math.min(...old.map(revealStepOf).filter(step => step > 0), Infinity) : Infinity;
      const start = Number.isFinite(first) ? first : (scene ? stepsOf(scene) : 0) + 1;   // (new story steps come after the slide's last click)
      const texts = old.map(item => item.getAttribute('data-focus-text') || '');
      old.forEach(item => {
        if (item.previousSibling && item.previousSibling.nodeType === Node.TEXT_NODE && !item.previousSibling.nodeValue.trim()) item.previousSibling.remove();
        item.remove();
      });
      lines.forEach((line, index) => {
        const [from, to] = fxParts(line), focus = !from || from.toLowerCase() === 'all' ? 'all' : (to && to !== from ? from + '-' + to : from);
        const item = el.ownerDocument.createElement('span');
        item.className = 'fx-line-focus';
        item.setAttribute('data-reveal-step', String(start + index));
        item.setAttribute('data-chart-focus', focus);
        if (texts[index]) item.setAttribute('data-focus-text', texts[index]);
        el.appendChild(item);
      });
    },
  }], 'fx.hint.lineStory');
  /** The category names of a line draw (its labels under the chart). */
  function lineDrawLabels(el) { return Array.from(el.querySelectorAll(':scope > ul > li')).map(item => chartText(item.querySelector('span'))); }

  effectSettings('funnel', [{
    key: 'stages', label: 'fx.set.stages', note: 'fx.set.stagesNote', type: 'list', min: 2, max: 6, fromTable: true, grid: { mode: 'pair', numbers: [1], bad: 'negative' },
    read: el => Array.from(el.querySelectorAll(':scope > ol > li')).map(item => chartText(item.querySelector('b')) + ': ' + chartText(item.querySelector('span'))),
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
      grid: () => ({ mode: 'pipes', digits: true, bad: 'levels', headTexts: Array.from({ length: 7 }, (x, day) => new Date(2024, 0, 1 + day).toLocaleDateString(undefined, { weekday: 'short' })), numbers: [0, 1, 2, 3, 4, 5, 6] }),   // (a week a row, a day a column: 0 to 4)
      read: el => heatmapDigits(el).match(/.{1,7}/g) || [],
      write: (el, lines) => el.setAttribute('data-levels', lines.map(line => {   // a short line is one week: filled up with 0
        const digits = line.replace(/[^0-4]/g, '');
        return digits.padEnd(Math.max(1, Math.ceil(digits.length / 7)) * 7, '0');
      }).join('')) },
  ]);

  effectSettings('map-pins', [{
    key: 'pins', label: 'fx.set.pins', note: 'fx.set.pinsNote', type: 'list', min: 1, max: 12, grid: { mode: 'pipes', numbers: [1, 2], heads: ['grid.name', 'grid.x', 'grid.y'] },
    read: el => Array.from(el.querySelectorAll(':scope > ul > li')).map(pin =>
      [chartText(pin), parseFloat(pin.style.getPropertyValue('--x')) || 0, parseFloat(pin.style.getPropertyValue('--y')) || 0].join(' | ')),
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
    read: el => Array.from(el.querySelectorAll(':scope > li')).map(chartText),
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
      const note = chartText(layer.querySelector('.note'));
      return chartText(layer.querySelector('.layer') || layer) + (note ? ' | ' + note : '');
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
  /** A chip's place in its box as the Element tab writes it (" | 30, 70": x and y in %), '' when it flows with the others. */
  const matrixSpotText = chip => chip.style.getPropertyValue('--x') ? ' | ' + parseFloat(chip.style.getPropertyValue('--x')) + ', ' + parseFloat(chip.style.getPropertyValue('--y')) : '';
  /** Places a chip by its score ("30, 70": x and y in % of its box) or, without two numbers, lets it flow with the others. */
  function matrixSetSpot(chip, text) {
    const numbers = String(text || '').match(/-?\d+(?:[.,]\d+)?/g) || [];
    const [x, y] = numbers.map(number => Math.max(0, Math.min(100, parseFloat(number.replace(',', '.')))));
    if (numbers.length >= 2) { chip.style.setProperty('--x', x + '%'); chip.style.setProperty('--y', y + '%'); return; }
    chip.style.removeProperty('--x'); chip.style.removeProperty('--y');
    if (!chip.getAttribute('style')) chip.removeAttribute('style');
  }
  effectSettings('matrix', [{
    key: 'chips', label: 'fx.set.chips', note: 'fx.set.chipsNote', type: 'list', min: 1, max: 12, grid: { mode: 'pipes', numbers: [1], heads: ['grid.name', 'grid.quadrant', 'grid.spot'] },
    read: el => matrixChips(el).map(chip => chartText(chip) + ' | ' + ((chip.closest('.fx-quad') || { dataset: {} }).dataset.quadrant || '1') + matrixSpotText(chip)),
    write(el, lines) {
      const old = matrixChips(el), first = fxFirstStep(old);
      const kept = fxWriteItems(old, lines, (chip, line) => fxSetText(chip, fxParts(line)[0]));
      kept.forEach((chip, index) => {   // into its quadrant, in the order of the lines
        const wanted = parseInt(fxParts(lines[index])[1], 10);
        const quadrant = (wanted >= 1 && wanted <= 4 && el.querySelector('.fx-quad[data-quadrant="' + wanted + '"]')) || chip.closest('.fx-quad');
        if (quadrant) quadrant.appendChild(chip);
        matrixSetSpot(chip, fxParts(lines[index])[2]);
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
      return chartText(card.querySelector('span') || card) + ' | ' + path[path.length - 1];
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
      read: el => Array.from(el.querySelectorAll('.fx-items > li')).map(item => chartText(item.querySelector('b')) + ' | ' + chartText(item.querySelector('span'))),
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
    read: el => Array.from(el.querySelectorAll(':scope > li')).map(word => chartText(word) + ': ' + (word.getAttribute('data-weight') || '3')),
    write: (el, lines) => fxWriteItems(Array.from(el.querySelectorAll(':scope > li')), lines, (word, line) => {
      const [text, weight] = fxPair(line), number = parseInt(weight, 10);
      fxSetText(word, weight && !Number.isFinite(number) ? line.trim() : text);   // (a colon in the word itself)
      if (Number.isFinite(number)) word.setAttribute('data-weight', clamp(number, 1, 5));
    }),
  }]);

  effectSettings('terminal', [
    fxTextSetting('title', 'fx.set.windowTitle', '.fx-term-title'),
    { key: 'lines', label: 'fx.set.lines', note: 'fx.set.terminalNote', type: 'list', min: 1, max: 16,
      read: el => Array.from(el.querySelectorAll('.fx-term-body > p')).map(line => (line.classList.contains('cmd') ? '$ ' : '') + chartText(line)),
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

