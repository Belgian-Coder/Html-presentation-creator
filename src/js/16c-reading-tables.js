//@ Section 16c: readingText methods for tables, effects, charts and polls (second half of 16c-reading-text).
//@ inside: const readingText = { ... } (from 16c-reading-text; the object ends here)
//@ uses: deck, stage, state, escapeHtml, ui, documentDecimalMark, percentText, parseWrittenNumber, formatWrittenNumber, chartRowsOf, chartSeriesOf, effectNumber, pollVotes, pollFigures, chartShown, chartNumberText, chartUnitOf, chartTargetWords, chartMultiSetup, chartNotesOf, chartStackTotals, chartText, waterfallRows, multiplesCells, slideText, slideWordsHtml, uiHtml, englishHtml, interfaceWords, slidesNotEnglish (from 04b-languages, 02-state, 03-helpers, 04-texts, 05b-numbers, 07-components-charts, 07-chart-helpers, 07-components-charts-2, 07-components-charts-3, 07-components-charts-4, 07-fx-analysis)
//@ where: shared
    /** A table with its structure: head, body groups and foot as written, column and row spans, header scopes. A table with
        no head and no header cell at all gets its first row as the header row (a row that is all header cells too). */
    tableHtml(table, caption) {
      const usable = rows => Array.from(rows).filter(row => !row.matches(this.SKIP) && row.cells.length);
      let head = table.tHead ? usable(table.tHead.rows) : [];
      let bodies = Array.from(table.tBodies).map(body => usable(body.rows)).filter(rows => rows.length);
      const foot = table.tFoot ? usable(table.tFoot.rows) : [];
      const loose = usable(Array.from(table.children).filter(child => child.tagName === 'TR'));   // (rows outside any group)
      if (loose.length) bodies.unshift(loose);
      if (!head.length && bodies.length) {
        const first = bodies[0][0], hasHeaders = table.querySelectorAll('th').length > 0;
        if (Array.from(first.cells).every(cell => cell.tagName === 'TH') || !hasHeaders) { head = [first]; bodies[0] = bodies[0].slice(1); }
      }
      bodies = bodies.filter(rows => rows.length);
      if (!head.length && !bodies.length && !foot.length) return '';
      const cell = (node, inHead) => {
        const header = node.tagName === 'TH' || inHead;
        const given = (node.getAttribute('scope') || '').toLowerCase();
        const scope = ['row', 'col', 'rowgroup', 'colgroup'].includes(given) ? given : inHead ? (node.colSpan > 1 ? 'colgroup' : 'col') : (node.rowSpan > 1 ? 'rowgroup' : 'row');
        const tag = header ? 'th' : 'td';
        return '<' + tag + (header ? ' scope="' + scope + '"' : '') + (node.colSpan > 1 ? ' colspan="' + node.colSpan + '"' : '') + (node.rowSpan > 1 ? ' rowspan="' + node.rowSpan + '"' : '') + '>' + this.inlineHtml(node) + '</' + tag + '>';
      };
      const rowHtml = (row, inHead) => '<tr>' + Array.from(row.cells).map(node => cell(node, inHead)).join('') + '</tr>';
      const tableCaption = caption || this.text(table.querySelector('caption'));
      return '<div class="rv-table"><table>' + (tableCaption ? '<caption>' + escapeHtml(tableCaption) + '</caption>' : '') + '\n' +
        (head.length ? '<thead>\n' + head.map(row => rowHtml(row, true)).join('\n') + '\n</thead>\n' : '') +
        bodies.map(rows => '<tbody>\n' + rows.map(row => rowHtml(row, false)).join('\n') + '\n</tbody>\n').join('') +
        (foot.length ? '<tfoot>\n' + foot.map(row => rowHtml(row, false)).join('\n') + '\n</tfoot>\n' : '') + '</table></div>\n';
    },
    /** A table from rows of plain values: columns (the header; null = no header row, the first cells are the row headers), rows ([first cell (a row header), other cells]). */
    dataTableHtml(caption, columns, rows) {
      if (!rows.length) return '';
      const html = (value, number) => (value && value.english !== undefined ? englishHtml(value.english) : value && value.html !== undefined ? value.html : escapeHtml(number ? this.minusText(value) : value));   // (the interface's words say lang="en": interfaceWords)
      const mark = value => (value && value.english !== undefined ? ' data-iface' : '');   // (run-time mark for Listen to this slide: an interface cell, whatever language the slides are in)
      return '<div class="rv-table"><table><caption' + mark(caption) + '>' + html(caption) + '</caption>\n' + (columns ? '<thead>\n<tr>' + columns.map(column => '<th scope="col">' + html(column) + '</th>').join('') + '</tr>\n</thead>\n' : '') + '<tbody>\n' +
        rows.map(row => '<tr><th scope="row"' + mark(row[0]) + '>' + html(row[0]) + '</th>' + row.slice(1).map(value => '<td' + mark(value) + '>' + html(value, true) + '</td>').join('') + '</tr>').join('\n') + '\n</tbody>\n</table></div>\n';
    },
    /** A cell's number with a real minus sign (U+2212) in place of a hyphen before a digit. */
    minusText(value) { return String(value == null ? '' : value).replace(/(^|[\s(])[-\u2010\u2011\u2013](?=\s?[\d.,])/g, '$1\u2212'); },
    /** The donut, the funnel and the waterfall in the reading view (the reading version of the editor uses the same): null for any other element. */
    numbersEffectHtml(element) {
      if (element.matches('.fx-donut')) return this.donutHtml(element, interfaceWords(ui('reading.donut')));
      if (element.matches('.fx-funnel')) return this.funnelHtml(element, interfaceWords(ui('reading.funnel')));
      if (element.matches('.fx-waterfall')) return this.waterfallHtml(element, interfaceWords(ui('reading.waterfall')));
      if (element.matches('.fx-what-if.fx-live') && element._wi) return this.whatIfHtml(element);
      if (element.matches('.fx-line-draw')) return this.lineDrawHtml(element);
      if (element.matches('.fx-matrix')) return this.matrixHtml(element);
      if (element.matches('.fx-interval')) return this.intervalHtml(element);
      if (element.matches('.fx-bubble-chart')) return this.bubbleHtml(element);
      if (element.matches('.fx-heatmap')) return this.heatmapHtml(element);
      if (element.matches('.fx-sankey')) return this.listHtml(sankeyWords(element.getAttribute('data-flows')).map(line => [line, []]));
      if (element.matches('.fx-radar')) return this.listHtml(radarWords(Array.from(element.querySelectorAll(':scope > ol > li')).map(item => this.text(item)), chartRows(element, element.querySelectorAll(':scope > ol > li').length).filter(row => !(this.cx && this.cx.hidden && this.cx.hidden(row.item)))).map(line => [line, []]));
      if (element.matches('.fx-device, .fx-browser')) return this.mockHtml(element);
      return null;
    },
    /** A list of lines as bullets, each line `[words, sub-lines]` ('' when there is none). */
    listHtml(lines) {
      const one = line => '<li>' + escapeHtml(line[0]) + (line[1] && line[1].length ? '<ul>' + line[1].map(one).join('') + '</ul>' : '') + '</li>';
      return lines.length ? '<ul>\n' + lines.map(one).join('\n') + '\n</ul>\n' : '';
    },
    /** The effects whose words are lists: a kanban's cards under their lanes, a balance's pans (null for any other element). */
    liveListHtml(element) {
      if (element.matches('.fx-kanban')) {
        const lanes = Array.from(element.querySelectorAll(':scope > .fx-lane')).map(lane => [this.text(lane), []]);
        const ghosts = Array.from(element.querySelectorAll(':scope > .fx-ghosts > .fx-ghost'));
        Array.from(element.querySelectorAll(':scope > .fx-cards > .fx-card')).forEach((card, index) => {
          const at = /\bfx-at-(\d)\b/.exec(ghosts[index] ? ghosts[index].className : ''), path = (card.getAttribute('data-path') || '').toLowerCase().split(/\s+/).filter(word => ['todo', 'doing', 'done'].includes(word));
          const still = !(this.cx && this.cx.hidden) && path.length ? ['todo', 'doing', 'done'].indexOf(path[path.length - 1]) : at ? Number(at[1]) : 0, lane = lanes[still] || lanes[0];   // (a slide not on screen reads as the talk ends)
          if (lane && this.text(card)) lane[1].push([this.text(card), []]);
        });
        return this.listHtml(lanes.filter(lane => lane[0] || lane[1].length));
      }
      if (element.matches('.fx-balance')) {
        const pans = Array.from(element.querySelectorAll(':scope > .bal-pan')).map(pan => {
          const items = Array.from(pan.querySelectorAll('.bal-item')).filter(item => !this.skipped(item)).map(item => this.text(item)).filter(Boolean).reverse();   // (the newest weight lies on top, as on the slide)
          return this.text(pan.querySelector('.bal-plate')) ? '<p>' + slideWordsHtml(ui('reading.labelThen', { label: this.text(pan.querySelector('.bal-plate')), words: items.join(', ') })) + '</p>\n' : '';
        });
        return pans.join('');
      }
      return null;
    },
    /** A growth line: each point with its number (and its callout). */
    lineDrawHtml(element) {
      return this.listHtml(Array.from(element.querySelectorAll('li')).filter(item => !this.skipped(item)).map(item => {
        const label = this.text(item.querySelector('span')), callout = item.getAttribute('data-callout');
        const value = this.minusText(this.text(item.querySelector('b'))) + (callout ? ' (' + callout + ')' : '');
        return [label ? ui('reading.labelThen', { label, words: value }) : value, []];
      }));
    },
    /** A 2x2 matrix: its two axes, then each quadrant with the chips in it. */
    matrixHtml(element) {
      const axis = name => this.text(element.querySelector(':scope > .fx-axis-' + name));
      const lines = Array.from(element.querySelectorAll('.fx-quad')).filter(quad => !this.skipped(quad)).map(quad => [this.text(quad.querySelector('.fx-quad-name')), Array.from(quad.querySelectorAll('.fx-chip')).filter(chip => !this.skipped(chip)).map(chip => [this.text(chip), []])]);
      return (axis('y') || axis('x') ? '<p>' + uiHtml('reading.matrixAxes', { y: axis('y'), x: axis('x') }) + '</p>\n' : '') + this.listHtml(lines);
    },
    /** An interval chart: the reference line, then each row as "estimate (low to high)" under its group. */
    intervalHtml(element) {
      const written = String(element.getAttribute('data-reference') || '').trim(), label = String(element.getAttribute('data-reference-label') || '').trim();
      const lines = [];
      let group = null;
      Array.from(element.querySelectorAll(':scope > ul > li')).filter(item => !this.skipped(item)).forEach(item => {
        const name = this.text(item.querySelector(':scope > b')), spans = Array.from(item.querySelectorAll(':scope > span')).map(span => this.minusText(this.text(span)));
        if (item.classList.contains('group')) { group = [name, []]; lines.push(group); return; }
        const words = spans.length > 2 ? ui('reading.intervalRow', { estimate: spans[0], low: spans[1], high: spans[2] }) : spans.join(', ');
        const row = [spans.length ? ui('reading.labelThen', { label: name, words }) : name, []];
        (group ? group[1] : lines).push(row);
      });
      return (written ? '<p>' + uiHtml('reading.intervalRef', { value: this.minusText(written), label: label ? ' (' + label + ')' : '' }) + '</p>\n' : '') + this.listHtml(lines);
    },
    /** A bubble chart: each bubble with its three numbers named by the axes. */
    bubbleHtml(element) {
      const x = element.getAttribute('data-x') || ui('reading.bubbleX'), y = element.getAttribute('data-y') || ui('reading.bubbleY');
      return this.listHtml(Array.from(element.querySelectorAll(':scope > ul > li')).filter(item => !this.skipped(item)).map(item => {
        const written = this.text(item.querySelector('span')), numbers = multiplesCells(written, []).tokens;   // (split as the chart splits them: "2,5" is one number)
        return [ui('reading.labelThen', { label: this.text(item.querySelector('b')), words: numbers.length >= 3 ? ui('reading.bubbleRow', { x, y, a: numbers[0], b: numbers[1], c: numbers[2] }) : written }), []];
      }));
    },
    /** A calendar heatmap: how many weeks, and where the busiest and the quietest day lie (the first of each). */
    heatmapHtml(element) {
      const levels = String(element.getAttribute('data-levels') || '').replace(/[^0-9]/g, '');
      if (!levels) return '';
      const digits = levels.split('').map(Number), most = digits.indexOf(Math.max(...digits)), least = digits.indexOf(Math.min(...digits));
      const where = at => ({ week: Math.floor(at / 7) + 1, day: at % 7 + 1 });
      return '<p>' + uiHtml('reading.heatmapSummary', { weeks: Math.ceil(digits.length / 7), mostWeek: where(most).week, mostDay: where(most).day, leastWeek: where(least).week, leastDay: where(least).day }) + '</p>\n';
    },
    /** A phone or laptop mock-up, a browser window: one line (its address) and the descriptions of any pictures put in it. */
    mockHtml(element) {
      const address = this.text(element.querySelector('.fx-url'));
      const pictures = Array.from(element.querySelectorAll('img[alt]')).filter(image => image.getAttribute('alt').trim() && !this.skipped(image)).map(image => this.pictureHtml(image)).join('');
      const before = element.previousElementSibling, described = !!before && before.matches('.sr-only') && !!this.text(before);   // (the slide describes it in its own words, in its own language: no English line after that)
      if (described) return pictures;
      return '<p>' + uiHtml(element.matches('.fx-browser') ? (address ? 'reading.mockBrowser' : 'reading.mockBrowserBare') : 'reading.mockDevices', { address }) + '</p>\n' + pictures;
    },
    /** A live what-if: the slider's value and every measure with the number the slider gives now (the slide's own live read-outs). */
    whatIfHtml(element) {
      const wi = element._wi, label = part => this.text(part && part.querySelector(':scope > b'));
      const last = wi.chips[effectTriggers(element).length - 1];
      const end = this.cx && this.cx.hidden ? null : last && last.index >= 0 ? last.index : wi.slider.baseIndex;   // (a slide not on screen reads as the talk ends)
      const rows = [[label(element.querySelector('.wi-input')), end === null ? wi.liveInput.textContent : wi.inputLook.format(wi.slider.at(end), wi.inputDecimals)]].concat(wi.shown.filter(entry => !this.skipped(entry.entry.item)).map(entry => [label(entry.entry.item), end === null ? entry.live.textContent : entry.look.format(whatIfShownValue(entry.values[end], entry.decimals), entry.decimals)]));
      return this.dataTableHtml(this.text(element.querySelector('.wi-chart figcaption')) || interfaceWords(ui('reading.colValue')), null, rows.filter(row => row[0] && row[1]));   // (no header row: the slide's own labels say what each number is)
    },
    /** A waterfall: every bar with its change and the running total, in the deck's number marks with a real minus; the one computed total, as the chart shows it. */
    waterfallHtml(element, name) {
      const list = waterfallRows(element), grouped = list.some(row => parseWrittenNumber(chartText(row.item.querySelector('span'))).group);
      const number = value => (value < 0 ? '\u2212' : '') + chartNumberText(Math.abs(value), grouped ? 4 : 5);
      const rows = list.filter(row => !this.skipped(row.item)).map(row => {   // (a bar held back until its click stays held back)
        const label = this.text(row.item.querySelector('b')), note = this.text(row.item.querySelector('em')), change = row.to - row.from;
        return [label, row.kind === 'start' || row.kind === 'total' ? number(row.to) : (change >= 0 ? '+' : '\u2212') + number(Math.abs(change)), number(row.to), note];
      });
      return this.dataTableHtml(name, [interfaceWords(ui('reading.colItem')), interfaceWords(ui('reading.colChange')), interfaceWords(ui('reading.colRunning')), interfaceWords(ui('reading.colNote'))], rows);
    },
    /** A donut: each part with its number and share, then the total the ring shows in its middle. */
    donutHtml(element, name) {
      const items = Array.from(element.querySelectorAll('.fx-donut-data > li')).filter(item => !this.skipped(item)).map(item => ({ label: this.text(item.querySelector('b')), written: this.text(item.querySelector('span')) }));
      if (!items.length) return '';
      const parsed = items.map(item => parseWrittenNumber(item.written)), total = parsed.reduce((sum, number) => sum + Math.max(0, number.value), 0);
      const like = parsed.find(number => number.ok && (number.decimals || number.group)) || parsed[0];
      const decimals = Math.max(0, ...parsed.map(number => number.decimals));
      const totalText = formatWrittenNumber(total, { decimals, mark: like.mark, group: String(Math.floor(total)).length >= 5 ? like.group || (like.mark === ',' ? '.' : ',') : '' });
      const rows = items.map((item, index) => [item.label, item.written, parsed[index].value < 0 ? slideText('chart.negativeNotShown') : this.shareText(parsed[index].value, total)]);
      return this.dataTableHtml(this.text(element.querySelector('.fx-donut-caption')) || name, [interfaceWords(ui('reading.colItem')), interfaceWords(ui('reading.colValue')), interfaceWords(ui('reading.colShare'))], rows.concat([[interfaceWords(ui('reading.total')), totalText, total ? percentText(100) : '']]));
    },
    /** A funnel: each stage with its number, its share of the stage before (the badge on the slide) and of the first stage. */
    funnelHtml(element, name) {
      const rows = Array.from(element.querySelectorAll(':scope > ol > li, :scope > ul > li')).filter(item => !this.skipped(item)).map(item => [this.text(item.querySelector('b')), this.text(item.querySelector('span'))]);
      if (!rows.length) return '';
      const values = rows.map(row => effectNumber(row[1]));
      return this.dataTableHtml(name, [interfaceWords(ui('reading.colStage')), interfaceWords(ui('reading.colValue')), interfaceWords(ui('reading.colOfPrevious')), interfaceWords(ui('reading.colOfFirst'))],
        rows.map((row, index) => row.concat([index ? this.shareText(values[index], values[index - 1]) : '', this.shareText(values[index], values[0])])));
    },
    /** The share of the total, one decimal at most, as the slides' language writes it ("56.5%", "56,5%" in Dutch, "56,5 %" in French). */
    shareText(value, total) { return total ? percentText(String(Math.round(value / total * 1000) / 10).replace('.', documentDecimalMark())) : ''; },
    /** One number with its label (waffle, gauge, odometer): a table of one row. */
    oneValueHtml(name, label, value) {
      if (!value) return '';
      return this.dataTableHtml(name, [interfaceWords(ui('reading.colItem')), interfaceWords(ui('reading.colValue'))], [[label || name, value]]);
    },
    /** A chart (figure.chart): its rows as a table, under the kind of chart. */
    chartHtml(figure) {
      const allRows = chartRowsOf(figure), allSeries = chartSeriesOf(figure, allRows), many = allSeries.length > 1 && figure.getAttribute('data-chart') !== 'pie';
      const storyAt = many && this.cx.hidden && figure.hasAttribute('data-story') ? parseInt(figure.getAttribute('data-story-at'), 10) : NaN;   // (the live slide's story chart: only the columns its clicks have shown)
      const at = this.cx.hidden ? chartStepNow(figure) : Infinity, first = figure.hasAttribute('data-reveal-series') ? revealStepOf(figure) : -1;   // (the live slide: the click it is at)
      const shownCount = storyAt >= 0 ? storyAt + 1 : many && this.cx.hidden && first >= 0 ? Math.max(1, at - first + 1) : allSeries.length;
      const cut = shownCount < allSeries.length ? shownCount : 0;
      const series = cut ? allSeries.slice(0, cut) : allSeries, rows = cut ? allRows.map(row => Object.assign({}, row, { values: row.values.slice(0, cut) })) : allRows;
      const unit = chartUnitOf(figure, allRows);
      const kind = figure.getAttribute('data-chart') || 'bar';
      const kindName = ui({ line: 'chart.kindLine', pie: 'chart.kindPie', hbar: 'chart.kindBarsH', stacked: figure.getAttribute('data-stack') === 'percent' ? 'chart.kindStacked100' : 'chart.kindStacked', hstacked: 'chart.kindStackedH', area: 'chart.kindArea' }[kind] || (many ? 'chart.kindBar' : 'chart.kindBarOne'));
      const caption = this.text(figure.querySelector('figcaption')) || kindName;
      const total = rows.reduce((sum, row) => sum + Math.max(0, row.value), 0);   // (a pie leaves negative numbers out, like the chart)
      const valueHead = interfaceWords(ui('reading.colValue')) + (unit ? ' (' + unit + ')' : '');
      const setup = many && !cut ? chartMultiSetup(figure, rows, series, unit, kind) : null, notes = [];   // (the target and the comparison, in words; a story chart part shown has neither: they would name columns not yet shown)
      const totals = setup && /^h?stacked$/.test(kind) && setup.totals && !setup.percent ? chartStackTotals(setup) : null;   // (stacked bars: the sum each bar shows at its end)
      const mark = unit.trim(), inHead = many && mark ? ' (' + mark + ')' : '', bare = text => (inHead && String(text).endsWith(mark) ? String(text).slice(0, -mark.length).trim() : text);   // (several columns: the unit stands once in each header, not in every cell)
      const ownHead = this.text(figure.querySelector('table thead th, table tr:first-child > th:first-child'));   // (the table's own first header ("Channel"), in the slide's language; else a slide word, never the English "Item")
      const itemHead = ownHead || slideText('table.item');
      const columns = [itemHead].concat(many ? series.map(item => item.name + inHead + (item.highlight ? ' (' + ui('reading.highlighted') + ')' : '')) : [valueHead]).concat(kind === 'pie' ? [interfaceWords(ui('reading.colShare'))] : []).concat(totals ? [interfaceWords(ui('reading.total')) + inHead] : []);
      if (setup && setup.target !== null) notes.push(chartTargetWords(figure, setup));
      if (setup && setup.compare >= 0 && setup.compare !== setup.lead) notes.push(ui('reading.chartCompare', { name: series[setup.lead].name, other: series[setup.compare].name, changes: rows.map((row, i) => row.label + ' ' + (setup.delta(i) || { text: '' }).text).join(', ') }));
      if (many && !cut && figure.hasAttribute('data-story') && !slidesNotEnglish()) notes.push(ui('reading.chartStory', { names: series.map(item => item.name).join(', ') }));   // (every column is one state: the table lists all of them)
      chartNotesOf(rows).filter(item => item.s < series.length && (figure.hasAttribute('data-story') || (item.step || (first < 0 ? 0 : first + item.s)) <= at)).forEach(item => notes.push(ui('reading.chartNote', { where: rows[item.i].label + (many ? ', ' + series[item.s].name : ''), text: item.text })));
      return '<p class="effect">' + englishHtml(ui('reading.effectLabel', { name: kindName })) + '</p>\n' +
        this.dataTableHtml(caption, columns, rows.map(row => [row.label + (!many && row.highlight ? ' (' + ui('reading.highlighted') + ')' : '')].concat(many ? row.values.map(value => bare(chartShown(value, unit))) : [row.valueText]).concat(kind === 'pie' ? [row.value < 0 ? slideText('chart.negativeNotShown') : this.shareText(row.value, total)] : []).concat(totals ? [bare(totals[rows.indexOf(row)])] : [])).concat(cut ? [[interfaceWords(ui('reading.chartMore'))].concat(columns.slice(1).map(() => '\u2026'))] : [])) +
        notes.map(note => '<p>' + escapeHtml(note) + '</p>\n').join('');
    },
    /** Poll bars: answer, votes and share. */
    pollHtml(element, polls) {
      if (polls.some(poll => { const votes = poll.querySelector('.poll-votes'); return votes && this.skipped(votes); })) return this.dataTableHtml(interfaceWords(ui('reading.poll')), null, polls.map(poll => [this.text(poll.querySelector('.poll-label'))]));   // (the results wait for their click: only the answers)
      const rows = polls.map(poll => [this.text(poll.querySelector('.poll-label')), this.text(poll.querySelector('.poll-votes'))]).filter(row => row[0] || row[1]);
      const figures = pollFigures(rows.map(row => pollVotes(row[1])));   // (the live poll's own counting: same parser, rounding, share and winner)
      return this.dataTableHtml(interfaceWords(ui('reading.poll')), [interfaceWords(ui('reading.colAnswer')), interfaceWords(ui('reading.colVotes')), interfaceWords(ui('reading.colShare'))],
        rows.map((row, index) => [figures.winners[index] ? { html: escapeHtml(row[0]) + ' ' + englishHtml('(' + ui('reading.winner') + ')') } : row[0], row[1], percentText(String(figures.percents[index]).replace('.', documentDecimalMark()))]));
    },
  };

