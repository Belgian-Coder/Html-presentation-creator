//@ Section 17: the reading version's readers for radar, slope, dumbbell and bubble charts (their rows as tables).
//@ uses: readingVersion, chartRows, chartAmount, chartUnits, quadrantOf, chartPointsText, formatChartNumber, escapeHtml, ui, interfaceWords (from 17-editor-reading-version, 07-fx-charts-3, 07-components-charts-2, 07-chart-helpers, 03-helpers, 04-texts, 04b-languages)
//@ where: editor-only
  /* ---- The comparison charts as tables: every item with its numbers as written, plus the change or gap where there is one ---- */
  Object.assign(readingVersion.EFFECT_READERS, {
    /** A radar chart as a table. */
    radar(element, name) {   // (an item per row, a column per quality)
      const qualities = Array.from(element.querySelectorAll(':scope > ol > li')).map(item => this.text(item));
      const rows = chartRows(element, qualities.length).map(row => [row.label + (row.highlight ? ' (' + ui('reading.highlighted') + ')' : '')].concat(qualities.map((quality, at) => row.tokens[at] || '')));
      return this.dataTableHtml(name, [interfaceWords(ui('reading.colItem'))].concat(qualities), rows);
    },
    /** A slope chart as a table. */
    slope(element, name) {   // (from, to and the change)
      const rows = chartRows(element, 2).filter(row => row.ok).map(row => [row.label + (row.highlight ? ' (' + ui('reading.highlighted') + ')' : ''), row.tokens[0], row.tokens[1], chartChange(row)]);
      return this.dataTableHtml(name, [interfaceWords(ui('reading.colItem')), element.getAttribute('data-from') || interfaceWords(ui('reading.colFrom')), element.getAttribute('data-to') || interfaceWords(ui('reading.colTo')), interfaceWords(ui('reading.colChange'))], rows);
    },
    /** A dumbbell chart as a table. */
    dumbbell(element, name) {   // (the two dots of each row and the gap between them)
      const rows = chartRows(element, 2).filter(row => row.ok).map(row => [row.label + (row.highlight ? ' (' + ui('reading.highlighted') + ')' : ''), row.tokens[0], row.tokens[1], chartChange(row, true)]);
      return this.dataTableHtml(name, [interfaceWords(ui('reading.colItem')), element.getAttribute('data-a') || interfaceWords(ui('reading.colFirst')), element.getAttribute('data-b') || interfaceWords(ui('reading.colSecond')), interfaceWords(ui('reading.colGap'))], rows);
    },
    /** A bubble chart as a table. */
    bubble(element, name) {   // (x, y and size of each bubble; the quadrant lines in words)
      const rows = chartRows(element, 3).filter(row => row.ok).map(row => [row.label + (row.highlight ? ' (' + ui('reading.highlighted') + ')' : '')].concat(row.tokens.slice(0, 3)));
      const quadrant = quadrantOf(element);
      return this.dataTableHtml(name, [interfaceWords(ui('reading.colItem')), element.getAttribute('data-x') || interfaceWords(ui('reading.colX')), element.getAttribute('data-y') || interfaceWords(ui('reading.colY')), interfaceWords(ui('reading.colSize'))], rows) +
        (quadrant ? '<p>' + escapeHtml(ui('reading.quadrant', { x: quadrant.words[0], y: quadrant.words[1] })) + '</p>\n' : '');
    },
  });
  /** The change from the first to the second number of a row as text ("+12", "−3%"): signed, in the unit it was written in; `gap` writes the first minus the second. */
  function chartChange(row, gap) {
    const sample = chartSampleText(row.tokens.slice(0, 2));   // ("0 | €12": the unit of the number that has one)
    const diff = gap ? row.values[0] - row.values[1] : row.values[1] - row.values[0];
    return (diff > 0 ? '+' : diff < 0 ? '\u2212' : '') + (chartUnits(sample).post.trim() === '%' ? chartPointsText(diff) : chartAmount(Math.abs(diff), sample, ''));
  }
