//@ Section 7: effectSettings() fields continued: balance, waterfall and small multiples, sankey, decision, what-if and uncertainty.
//@ uses: effectSettings, chartText, fxFirstStep, fxWriteItems, fxSetText, fxParts, fxNewCopy, clamp, fxListSetting, fxTextSetting, fxNumberSteps, fxAdjustSetting, fxClicksSetting, fxPair, parseWrittenNumber, waterfallTotal, ui, formatChartNumber, chartLocal, waterfallRows, fxOptionalText, editorGrid, multiplesLabels, multiplesPanels, multiplesPair, sankeyLines, sankeyLineText, sankeySkippedNote, sankeyEstimateNote, sankeyFlows, sankeySources, whatIfChecks, whatIfLook, whatIfDecimals, whatIfParts, whatIfModel, intervalRows, intervalProblems, fxAttributeSetting (from 07-effect-settings, 07-chart-helpers, 03-helpers, 05b-numbers, 07-fx-analysis, 04-texts, 19c-grid, 07-fx-sankey-decision, 07-fx-what-if, 07-fx-interval)
//@ where: editor-only
  /** The balance's items in click order. */
  const balanceItems = el => Array.from(el.querySelectorAll('.bal-item')).sort((a, b) => (Number(a.getAttribute('data-reveal-step')) || 0) - (Number(b.getAttribute('data-reveal-step')) || 0));
  effectSettings('balance', [{
    key: 'items', label: 'fx.set.arguments', note: 'fx.set.balanceNote', type: 'list', min: 1, max: 10, grid: { mode: 'pipes', numbers: [2], heads: ['grid.name', 'grid.side', 'grid.weight'] },
    read: el => balanceItems(el).map(item => [chartText(item), item.closest('.bal-cons') ? 'con' : 'pro', item.getAttribute('data-weight') || '1'].join(' | ')),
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
    options: el => Array.from(el.querySelectorAll(':scope > .plan')).map((plan, index) => [String(index + 1), chartText(plan.querySelector('h3')) || String(index + 1)]),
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
    read: el => Array.from(el.querySelectorAll('.rank-row')).map(row => [chartText(row.querySelector('.rank-name')), chartText(row.querySelector('.rank-note')), row.getAttribute('data-start') || ''].join(' | ')),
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

  /* the device's scroll stops (data-screen-stops) and their click items (empty .fx-stop, one per stop after the first, from the click after the phone's) */
  effectSettings('device', [{
    key: 'screenStops', label: 'fx.set.screenStops', note: 'fx.set.screenStopsNote', type: 'text',
    read: el => el.getAttribute('data-screen-stops') || '',
    write(el, text) {
      const stops = String(text).split(/[,;\s]+/).filter(Boolean).map(part => {
        const number = parseFloat(part);
        return Number.isFinite(number) ? Math.round(clamp(/%$/.test(part) || number > 1 ? number : number * 100, 0, 100)) + '%' : '';
      }).filter(Boolean).slice(0, 8);
      el.querySelectorAll(':scope > .fx-stop').forEach(item => item.remove());
      if (stops.length < 2) { el.removeAttribute('data-screen-stops'); return; }
      el.setAttribute('data-screen-stops', stops.join(', '));
      const phone = el.querySelector(':scope > .fx-click'), first = (phone ? Number(phone.getAttribute('data-reveal-step')) || 1 : 0) + 1;
      let after = phone;
      stops.slice(1).forEach((stop, index) => {
        const item = el.ownerDocument.createElement('i');
        item.className = 'fx-stop';
        item.setAttribute('data-reveal-step', String(first + index));
        if (after) after.after(item); else el.prepend(item);
        after = item;
      });
    },
  }], 'fx.hint.device');
  if (effects.find(effect => effect.name === 'device')) effects.find(effect => effect.name === 'device').actions = [['device-screen', 'fx.set.screenMedia', 'fx.set.screenMediaTip']];   // (Element tab: a button under the fields, editorEffects.sectionHtml)

  effectSettings('chat', [{
    key: 'messages', label: 'fx.set.messages', note: 'fx.set.messagesNote', type: 'list', min: 1, max: 12,
    read: el => Array.from(el.querySelectorAll(':scope > .fx-msg')).map(message => (message.classList.contains('me') ? 'me' : 'them') + ': ' + chartText(message.querySelector('.fx-bubble'))),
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
          if (avatar && avatars[side]) avatar.replaceWith(editorCanvas.freshCopy(avatars[side]));   // (the same speaker: its translations stay)
        }
        fxSetText(message.querySelector('.fx-bubble'), match ? match[2].trim() : line);
      }), first);
    },
  }]);

  effectSettings('notifications', [{
    key: 'notes', label: 'fx.set.notifications', note: 'fx.set.notificationsNote', type: 'list', min: 1, max: 6, grid: { mode: 'pipes', heads: ['grid.app', 'grid.time', 'grid.text'] },
    read: el => Array.from(el.querySelectorAll(':scope > .fx-note')).map(note => [chartText(note.querySelector('.fx-note-top b')), chartText(note.querySelector('.fx-note-top small')), chartText(note.querySelector('.fx-note-body p'))].join(' | ')),
    write(el, lines) {
      const old = Array.from(el.querySelectorAll(':scope > .fx-note')), first = fxFirstStep(old);
      fxNumberSteps(fxWriteItems(old, lines, (note, line) => {
        const parts = fxParts(line), app = note.querySelector('.fx-note-top b'), icon = note.querySelector('.fx-icon');
        if (parts.length < 3) { fxSetText(note.querySelector('.fx-note-body p'), parts.join(' ')); return; }   // (only a text)
        if (app && chartText(app) !== parts[0] && icon && !icon.children.length && parts[0]) fxSetText(icon, parts[0].charAt(0).toUpperCase());   // a letter icon follows the app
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
    read: el => Array.from(el.parentElement.querySelectorAll(':scope > .fx-poll')).map(row => chartText(row.querySelector('.poll-label')) + ': ' + chartText(row.querySelector('.poll-votes'))),
    write: (el, lines) => fxWriteItems(Array.from(el.parentElement.querySelectorAll(':scope > .fx-poll')), lines, (row, line) => {
      const [label, votes] = fxPair(line);
      fxSetText(row.querySelector('.poll-label'), label);
      fxSetText(row.querySelector('.poll-votes'), String(Math.max(0, parseInt(votes, 10) || 0)));
    }),
  }], 'fx.hint.poll');

  effectSettings('emoji-rain', [
    { key: 'emojis', label: 'fx.set.emojis', note: 'fx.set.emojisNote', type: 'text',
      read: el => (el.getAttribute('data-emojis') || '').trim(),
      write(el, text) { const list = text.split(/\s+/).filter(Boolean).join(' '); if (list) el.setAttribute('data-emojis', list); else el.removeAttribute('data-emojis'); } },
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
        fxSetText(item.querySelector('span'), row.kind === 'total' ? (row.text && parseWrittenNumber(row.text).value === running ? row.text : chartLocal(formatChartNumber(running))) : row.text);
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
    { key: 'flows', label: 'fx.set.flows', note: 'fx.set.flowsNote', type: 'list', min: 2, max: 24, grid: { mode: 'pair', numbers: [1], bad: 'negative', heads: ['grid.flow', 'grid.value'] },
      read: el => sankeyLines(el.getAttribute('data-flows'), true).map(sankeyLineText),   // (as written: a path stays a path, a row of 0 or below stays as typed)
      problems: el => sankeySkippedNote(el).concat(sankeyEstimateNote(el)),
      write(el, lines) {
        const written = sankeyLines(lines.join(';'), true), flows = sankeyFlows(lines.join(';'));
        if (!flows.length) return;
        el.setAttribute('data-flows', written.map(sankeyLineText).join('; '));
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

  /* ---- Settings of the what-if and the uncertainty chart ---- */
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
  /** The Rows lines of an interval chart as rows: { group (a "# Name" line), label, numbers (up to three texts), step (its click) }.
      A group starts the next click and its rows share it; rows before the first group share the first click; without groups each row is a click. */
  function intervalParse(lines) {
    const parsed = lines.map(line => {
      const group = /^#/.test(line.trim()), cells = fxParts(line.trim().replace(/^#\s*/, ''));
      return { group, label: cells[0] || '', numbers: cells.slice(1, 4) };
    });
    const hasGroups = parsed.some(item => item.group);
    let step = 0;
    parsed.forEach(item => { if (item.group || !hasGroups) step++; else if (!step) step = 1; item.step = step; });
    return parsed;
  }
  effectSettings('interval', [
    { key: 'rows', label: 'fx.set.intervalRows', note: 'fx.set.intervalRowsNote', type: 'list', min: 2, max: 24, grid: { mode: 'pipes', numbers: [1, 2, 3], heads: ['grid.name', 'grid.estimate', 'grid.low', 'grid.high'] },
      problems: intervalProblems,
      read: intervalLines,
      write(el, lines) {
        const list = el.querySelector(':scope > ul');
        if (!list) return;
        const parsed = intervalParse(lines);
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
  /* the live screen: the webcam bubble's corner, the LIVE badge, the part of the shared window to show */
  effectSettings('live-screen', [
    { key: 'camera', label: 'fx.set.lsCamera', type: 'choice',
      options: () => [['off', ui('fx.set.lsCameraOff')], ['bottom-right', ui('fx.set.lsBottomRight')], ['bottom-left', ui('fx.set.lsBottomLeft')], ['top-right', ui('fx.set.lsTopRight')], ['top-left', ui('fx.set.lsTopLeft')]],
      read: el => LIVE_CORNERS.includes(el.getAttribute('data-camera')) ? el.getAttribute('data-camera') : 'off',
      write: (el, value) => el.setAttribute('data-camera', LIVE_CORNERS.includes(value) ? value : 'off') },
    { key: 'badge', label: 'fx.set.lsBadge', type: 'choice', options: () => [['on', ui('fx.set.lsBadgeOn')], ['off', ui('fx.set.lsBadgeOff')]],
      read: el => el.getAttribute('data-badge') === 'off' ? 'off' : 'on',
      write: (el, value) => { if (value === 'off') el.setAttribute('data-badge', 'off'); else el.removeAttribute('data-badge'); } },
    { key: 'crop', label: 'fx.set.lsCrop', note: 'fx.set.lsCropNote', type: 'text',
      read: el => el.getAttribute('data-crop') || '',
      write(el, text) { const crop = parseLiveCrop(text); if (crop) el.setAttribute('data-crop', liveCropText(crop)); else el.removeAttribute('data-crop'); } },
  ], 'fx.hint.liveScreen');
  /* the camera on a slide: round or rounded */
  effectSettings('camera', [
    { key: 'shape', label: 'fx.set.camShape', type: 'choice', options: () => [['circle', ui('fx.set.camCircle')], ['rounded', ui('fx.set.camRounded')]],
      read: el => el.getAttribute('data-shape') === 'rounded' ? 'rounded' : 'circle',
      write: (el, value) => el.setAttribute('data-shape', value === 'rounded' ? 'rounded' : 'circle') },
  ], 'fx.hint.camera');
  /* the applause meter: the number thumbnails and print show */
  effectSettings('applause', [fxTextSetting('sample', 'fx.set.applauseSample', '.applause-value')], 'fx.hint.applause');
  /* EDITOR-ONLY-END */

