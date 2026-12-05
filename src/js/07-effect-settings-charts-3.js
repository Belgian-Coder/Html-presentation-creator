//@ Section 7: the editor fields of radar, slope, dumbbell and bubble (their rows as lines of text, with notes about lines that cannot be drawn).
//@ uses: fxNumberSteps, chartRows, editorGrid, ui, fxText, fxWriteItems, fxSetText, fxListSetting, effectSettings, chartText, fxAttributeSetting (from 07-effect-settings, 07-fx-charts-3, 19c-grid, 04-texts, 07-chart-helpers)
//@ where: editor-only
  /* EDITOR-ONLY-START: "Export without editor" leaves the effect settings out (only the editor's Effect section uses them) */
  /* ---- Settings of the four comparison charts: rows are lines "* Name: 9, 8, 7" (the * marks the highlighted one) ---- */
  /** One line "* Name: 9, 8, 7" (or "Name | 9, 8, 7" when the name holds a colon) as { highlight, label, values }. */
  function chartRowParse(line) {
    let text = String(line).trim();
    const highlight = /^\*\s*/.test(text);
    text = text.replace(/^\*\s*/, '');
    const bar = text.indexOf('|'), cut = bar >= 0 ? bar : text.indexOf(':');
    return { highlight, label: cut < 0 ? text : text.slice(0, cut).trim(), values: cut < 0 ? '' : text.slice(cut + 1).trim() };
  }
  /** The list items of a comparison chart. */
  function chartItems(el) { return Array.from(el.querySelectorAll(':scope > ul > li')); }
  /** Makes the first item show from the start and each next one come with its own click. */
  function chartClickSteps(items) {
    items.slice(0, 1).forEach(item => item.removeAttribute('data-reveal-step'));
    fxNumberSteps(items.slice(1), 1);
  }
  /** The list field of the rows: one line per item (`afterPaste(el, { names, replace })` runs after a grid paste: a pasted header names the axes, qualities or dots; `header`: how far the columns may grow); `need(el)` gives { count (numbers a row needs), what (ui key saying which) }. */
  function chartRowsSetting(key, label, note, min, max, need, columns, afterPaste, header) {
    return {
      key, label, note, type: 'list', min, max, afterPaste, grid: el => editorGrid.valuesSpec(columns(el), min, max, header || {}),   // (the grid: a name, then a number under each of `columns`)
      problems(el) {
        const { count, what } = need(el);
        return chartRows(el, count).filter(row => !row.ok).map(row => ui('fx.set.chartNeeds', { name: row.label || '…', count, what: ui(what) }));
      },
      read: el => chartItems(el).map(item => {
        const label = fxText(item.querySelector('b'));
        return (item.hasAttribute('data-highlight') ? '* ' : '') + label + (/[:|]/.test(label) ? ' | ' : ': ') + fxText(item.querySelector('span'));
      }),
      write(el, lines) {
        const old = chartItems(el), click = old.some(item => item.hasAttribute('data-reveal-step'));
        const kept = fxWriteItems(old, lines.map(chartRowParse), (item, row) => {
          fxSetText(item.querySelector('b'), row.label);
          fxSetText(item.querySelector('span'), row.values);
          item.toggleAttribute('data-highlight', row.highlight);
        });
        if (click) chartClickSteps(kept);
      },
    };
  }
  /** The choice "all together" or "one per click" (an item with data-reveal-step comes with its click). */
  function chartRevealSetting() {
    return {
      key: 'reveal', label: 'fx.set.chartReveal', type: 'choice',
      options: () => [['together', ui('fx.set.chartTogether')], ['click', ui('fx.set.chartClick')]],
      read: el => el.querySelector(':scope > ul > li[data-reveal-step]') ? 'click' : 'together',
      write(el, value) {
        if (value === 'click') chartClickSteps(chartItems(el));
        else chartItems(el).forEach(item => item.removeAttribute('data-reveal-step'));
      },
    };
  }
  /** The radar's qualities: the list of the spokes (a pasted header sets them, and so their count). */
  const radarQualities = Object.assign(fxListSetting('qualities', 'fx.set.radarQualities', 'fx.set.radarQualitiesNote', ':scope > ol > li', { min: 3, max: 8 }),
    { problems: el => el.querySelectorAll(':scope > ol > li').length < 3 ? [ui('fx.set.radarFew')] : [] });
  /** Sets the attributes named by `attributes` (in order) from the pasted header names; a blank name leaves its attribute alone. */
  function chartNamesToAttributes(el, paste, attributes) {
    (paste.names || []).slice(0, attributes.length).forEach((name, at) => { if (name) el.setAttribute(attributes[at], name); });
  }
  effectSettings('radar', [
    chartRowsSetting('items', 'fx.set.radarItems', 'fx.set.radarItemsNote', 1, 3, el => ({ count: el.querySelectorAll(':scope > ol > li').length, what: 'fx.set.needRadar' }),
      el => Array.from(el.querySelectorAll(':scope > ol > li')).map(chartText),
      (el, paste) => { if (paste.names && paste.names.length >= 3) radarQualities.write(el, paste.names.slice(0, 8)); }, { resize: true, min: 3, max: 8 }),
    radarQualities,
    chartRevealSetting(),
    fxAttributeSetting('max', 'fx.set.radarMax', '', 'data-max'),
  ], 'fx.hint.radar');
  effectSettings('slope', [
    chartRowsSetting('lines', 'fx.set.slopeLines', 'fx.set.slopeLinesNote', 2, 10, () => ({ count: 2, what: 'fx.set.needSlope' }), el => [el.getAttribute('data-from') || ui('grid.from'), el.getAttribute('data-to') || ui('grid.to')],
      (el, paste) => chartNamesToAttributes(el, paste, ['data-from', 'data-to'])),
    fxAttributeSetting('from', 'fx.set.slopeFrom', '', 'data-from'),
    fxAttributeSetting('to', 'fx.set.slopeTo', '', 'data-to'),
    chartRevealSetting(),
  ], 'fx.hint.slope');
  effectSettings('dumbbell', [
    chartRowsSetting('rows', 'fx.set.dumbbellRows', 'fx.set.dumbbellRowsNote', 2, 8, () => ({ count: 2, what: 'fx.set.needDumbbell' }), el => [el.getAttribute('data-a') || 'A', el.getAttribute('data-b') || 'B'],
      (el, paste) => chartNamesToAttributes(el, paste, ['data-a', 'data-b'])),
    fxAttributeSetting('a', 'fx.set.dumbbellA', '', 'data-a'),
    fxAttributeSetting('b', 'fx.set.dumbbellB', '', 'data-b'),
    chartRevealSetting(),
  ], 'fx.hint.dumbbell');
  effectSettings('bubble', [
    chartRowsSetting('bubbles', 'fx.set.bubbleItems', 'fx.set.bubbleItemsNote', 2, 12, () => ({ count: 3, what: 'fx.set.needBubble' }), el => [el.getAttribute('data-x') || 'X', el.getAttribute('data-y') || 'Y', ui('grid.size')],
      (el, paste) => {
        chartNamesToAttributes(el, paste, ['data-x', 'data-y']);
        const quadrant = (el.getAttribute('data-quadrant') || '').split(/[,;]\s*/).map(Number), rows = chartRows(el, 3).filter(row => row.ok);
        const outside = at => rows.length && (quadrant[at] < Math.min(...rows.map(row => row.values[at])) || quadrant[at] > Math.max(...rows.map(row => row.values[at])));
        if (paste.replace && quadrant.length === 2 && quadrant.every(Number.isFinite) && (outside(0) || outside(1))) el.removeAttribute('data-quadrant');   // (a quadrant line that crosses none of the new bubbles)
      }),
    fxAttributeSetting('x', 'fx.set.bubbleX', '', 'data-x'),
    fxAttributeSetting('y', 'fx.set.bubbleY', '', 'data-y'),
    Object.assign(fxAttributeSetting('quadrant', 'fx.set.bubbleQuadrant', '', 'data-quadrant'), {
      write(el, text) { if (text.trim()) el.setAttribute('data-quadrant', text.trim()); else el.removeAttribute('data-quadrant'); },
      problems: el => /^\s*-?[\d.]+\s*[,;]\s*-?[\d.]+\s*$/.test(el.getAttribute('data-quadrant') || '0,0') ? [] : [ui('fx.set.bubbleQuadrantBad')],
    }),
    chartRevealSetting(),
  ], 'fx.hint.bubble');
  /* EDITOR-ONLY-END */
