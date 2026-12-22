//@ Effects: sankey and decision tree.
//@ uses: parseWrittenNumber, formatChartNumber, chartLocal, ui, chartSvg, svgTextMeters, effects, chartScopedStyle, chartInstant, revealStepOf, chartText, chartPart, fxRuntimeVars, longestWordLength, slideText, markSlideText (from 05b-numbers, 07-chart-helpers, 04-texts, 07-components-charts, 07-effects-registry, 03-helpers, 04b-languages)
//@ where: shared
  /* ---- fx-sankey: proportional bands from sources through stages to outcomes; each click traces one source's share to the end ---- */
  /** The lines of a sankey text: [{ names: [A, B, C], value, written }] ("A > B: 40" or "A > B > C: 40"), cut at ; or a line break; bad lines are left out, and so are amounts of 0 or less unless `keepAll` (the Element tab keeps them as typed). */
  function sankeyLines(text, keepAll) {
    const lines = [];
    String(text || '').split(/[;\n]+/).forEach(line => {
      const cut = line.lastIndexOf(':');
      if (cut < 0) return;
      const names = line.slice(0, cut).split(/\s*(?:->|→|>)\s*/).map(name => name.trim());
      const written = line.slice(cut + 1).trim(), value = parseWrittenNumber(written).value;
      if (names.length < 2 || names.some(name => !name)) return;
      if (!(value > 0) && !(keepAll && written)) return;
      lines.push({ names, value, written });
    });
    return lines;
  }
  /** One sankey line as the Element tab writes it: the amount tidied when it is drawn, as typed when it is not. */
  function sankeyLineText(line) {
    return line.names.join(' > ') + ': ' + (line.value > 0 ? chartLocal(formatChartNumber(line.value)) : line.written);
  }
  /** The Element tab's note on sankey lines that are kept but not drawn (an amount of 0, below 0 or not a number); [] when every line is drawn. */
  function sankeySkippedNote(el) {
    const skipped = sankeyLines(el.getAttribute('data-flows'), true).filter(line => !(line.value > 0));
    return skipped.length ? [ui(skipped.length === 1 ? 'fx.set.sankeySkippedOne' : 'fx.set.sankeySkipped', { items: skipped.map(sankeyLineText).join('; ') })] : [];
  }
  /** The flows of a sankey text: [{ from, to, value }]. A chain (A > B > C: 40) counts for each of its steps; the same step twice adds up. */
  function sankeyFlows(text) {
    const merged = new Map();
    sankeyLines(text).forEach(({ names, value }) => {
      for (let i = 0; i + 1 < names.length; i++) {
        const key = names[i] + '\u0000' + names[i + 1];
        if (merged.has(key)) merged.get(key).value += value; else merged.set(key, { from: names[i], to: names[i + 1], value });
      }
    });
    return Array.from(merged.values());
  }
  /** The words of a sankey for a reader who cannot see it: one line per link ("Search to Trial: 40"), the amounts as the chart writes them. */
  function sankeyWords(text) {
    return sankeyFlows(text).map(flow => ui('reading.sankeyLink', { from: flow.from, to: flow.to, value: chartLocal(formatChartNumber(flow.value)) }));
  }
  /** The explicit paths of a sankey text (lines with three names or more): [{ names, value }]. Only these say where a customer really went. */
  function sankeyPaths(text) {
    return sankeyLines(text).filter(line => line.names.length > 2);
  }
  /** How much of every band belongs to each source: { share: [Map(link -> amount) per source], estimated: [Set(link) per source] }.
      An explicit path (A > B > C: 12) is followed exactly. What the paths do not cover of a band is shared in proportion to what came in
      (an estimate, kept apart so the slide can say so); a band out of a stage fed by one source only is exact too. */
  function sankeyShares(sources, links, paths) {
    const share = [], estimated = [];
    const reached = sources.map(source => {   // the nodes each source can reach
      const seen = new Set([source]);
      for (let pass = 0; pass < links.length; pass++) links.forEach(link => { if (seen.has(link.a)) seen.add(link.b); });
      return seen;
    });
    const feeding = node => reached.filter(seen => seen.has(node)).length;
    sources.forEach(source => {
      const amounts = new Map(), guessed = new Set();
      const follows = paths.filter(path => path.names[0] === source.name);
      links.slice().sort((p, q) => p.a.depth - q.a.depth).forEach(link => {
        if (link.a === source) { amounts.set(link, link.value); return; }
        const along = (list, to) => list.reduce((sum, path) => sum + (path.names.some((name, at) => name === link.a.name && (to ? path.names[at + 1] === to : at + 1 < path.names.length)) ? path.value : 0), 0);
        const walked = along(follows, link.b.name), walkedByAll = along(paths, link.b.name);
        const rest = Math.max(0, link.value - walkedByAll);
        let part = 0;
        if (rest > 0.0001) {
          const total = link.a.in.reduce((sum, incoming) => sum + incoming.value, 0);
          const came = link.a.in.reduce((sum, incoming) => sum + (amounts.get(incoming) || 0), 0);
          const open = total - along(paths);   // (what came in and is not walked by a path, on any way out: this source's own part is shared in proportion)
          part = open > 0 ? rest * Math.max(0, came - along(follows)) / open : 0;
          if (part > 0.0001 && feeding(link.a) > 1) guessed.add(link);   // (more than one source feeds this stage: a guess)
        }
        amounts.set(link, Math.min(link.value, walked + part));
      });
      share.push(amounts); estimated.push(guessed);
    });
    return { share, estimated };
  }
  /** The sources of a sankey (names that nothing flows into), in the order they are written. */
  function sankeySources(flows) {
    const targets = new Set(flows.map(flow => flow.to));
    return Array.from(new Set(flows.map(flow => flow.from))).filter(name => !targets.has(name));
  }
  /** Places the nodes in columns and the bands between them: { nodes, links, columns } or null (fewer than two columns).
      `options`: left and right (the room kept for the labels outside the first and last column, 260 each), as sankeyLabelRoom works them out;
      above (the room kept over each node of a middle column for its label, 0 by default). */
  function sankeyLayout(flows, width, height, options) {
    const nodes = [], links = [], byName = new Map();
    const nodeOf = name => {
      if (!byName.has(name)) { const made = { name, out: [], in: [], depth: 0 }; byName.set(name, made); nodes.push(made); }
      return byName.get(name);
    };
    flows.forEach(flow => {
      const link = { a: nodeOf(flow.from), b: nodeOf(flow.to), value: flow.value };
      link.a.out.push(link); link.b.in.push(link); links.push(link);
    });
    for (let pass = 0; pass < nodes.length; pass++) links.forEach(link => { if (link.b.depth < link.a.depth + 1) link.b.depth = Math.min(4, link.a.depth + 1); });
    const maxDepth = Math.max(...nodes.map(node => node.depth));
    if (maxDepth < 1) return null;
    nodes.forEach(node => { if (!node.out.length) node.depth = maxDepth; });   // (outcomes line up on the right)
    const columns = [];
    for (let depth = 0; depth <= maxDepth; depth++) columns.push(nodes.filter(node => node.depth === depth));
    nodes.forEach(node => {
      node.total = Math.max(node.out.reduce((sum, link) => sum + link.value, 0), node.in.reduce((sum, link) => sum + link.value, 0));
      node.row = columns[node.depth].indexOf(node);
    });
    const settings = options || {}, marginLeft = settings.left || 260, marginRight = settings.right || 260, nodeWidth = 26, above = settings.above || 0;
    const crowd = Math.max(...columns.map(column => column.length));
    const gap = Math.max(5, Math.min(30, 0.22 * height / Math.max(1, crowd - 1)));   // (many nodes in a column: a smaller gap, so the bands keep their room)
    const pitch = Math.min(26, height / crowd);   // (the least distance between two node labels in a column: they never print over each other)
    const labelRoom = column => column.length && column[0].depth > 0 && column[0].depth < maxDepth ? above : 0;
    const slotOf = (column, at, scale) => labelRoom(column) + (at === column.length - 1 ? column[at].total * scale : Math.max(column[at].total * scale + gap, pitch));
    const usedBy = (column, scale) => column.reduce((sum, node, at) => sum + slotOf(column, at, scale), 0);
    const scaleOf = column => {   // the biggest scale at which the column fits the height (found by halving)
      let low = 0, high = height / Math.max(1, column.reduce((sum, node) => sum + node.total, 0));
      for (let round = 0; round < 40; round++) { const mid = (low + high) / 2; if (usedBy(column, mid) <= height) low = mid; else high = mid; }
      return low;
    };
    const scale = Math.min(...columns.filter(column => column.length).map(scaleOf));
    columns.forEach((column, depth) => {
      let y = (height - usedBy(column, scale)) / 2;
      column.forEach((node, at) => {
        node.x = marginLeft + depth * (width - marginLeft - marginRight - nodeWidth) / maxDepth;
        node.y = y + labelRoom(column); node.h = node.total * scale; node.w = nodeWidth;
        y += slotOf(column, at, scale);
        node.outAt = 0; node.inAt = 0;
      });
    });
    nodes.forEach(node => { node.out.sort((p, q) => p.b.row - q.b.row); node.in.sort((p, q) => p.a.row - q.a.row); });
    nodes.forEach(node => node.out.forEach(link => { link.y0 = node.y + node.outAt; node.outAt += link.value * scale; }));
    nodes.forEach(node => node.in.forEach(link => { link.y1 = node.y + node.inAt; node.inAt += link.value * scale; }));
    links.forEach(link => { link.thick = link.value * scale; });
    return { nodes, links, columns, scale };
  }
  /** Measures the words of sankey labels with a hidden copy of the plot inside `el` (the page's own fonts): { name(text), value(text) }.
      Where nothing can be measured (the slide is not on a screen) a length is estimated from the letters. */
  function sankeyMeasurer(el) {
    const svg = chartSvg('svg', { class: 'fx-sankey-plot', width: 1280, height: 40 });
    svg.setAttribute('style', 'position: absolute; visibility: hidden; pointer-events: none');
    const text = chartSvg('text', { class: 'lab' }), number = chartSvg('tspan', { class: 'v' });
    text.appendChild(number);
    svg.appendChild(text);
    const [nameWidth, valueWidth] = svgTextMeters(el, svg, [text, number]);
    const length = (words, width, perLetter) => width(words) * 1.04 || words.length * perLetter;   // (a little room for a font that was not ready)
    return { name: words => length(words, nameWidth, 12.4), value: words => length(words, valueWidth, 12) };
  }
  /** The room the labels of a probe layout need: { left, right (the margins), lines: Map(node name -> its name cut into lines) }.
      A name wider than the room (at most 380 each side) is cut at spaces into up to three lines; an extra long one ends with …. */
  function sankeyLabelRoom(el, probe) {
    const measure = sankeyMeasurer(el), last = probe.columns.length - 1;
    const tailOf = node => node.depth === 0 || node.depth === last ? 0 : 10 + measure.name(sankeyAmountText(node.total, '', true));   // (a middle label: the short amount a click adds after the words)
    const belowOf = node => node.depth === last ? Math.max(...probe.columns[0].map(source => measure.name(sankeyAmountText(node.total, source.name, true)))) : 0;   // (an outcome: "+13 from Partners" on its own line under the name)
    const widthOf = node => {
      const tail = tailOf(node);
      const value = measure.value(chartLocal(formatChartNumber(node.total)));
      return { name: measure.name(node.name), extra: 8 + value + tail };
    };
    let needLeft = 0, needRight = 0;
    probe.nodes.forEach(node => {
      const size = widthOf(node), all = size.name + size.extra;
      if (node.depth === 0) needLeft = Math.max(needLeft, all); else if (node.depth === last) needRight = Math.max(needRight, all, belowOf(node));
    });
    const left = Math.max(260, Math.min(380, Math.ceil(needLeft + 14))), right = Math.max(260, Math.min(380, Math.ceil(needRight + 14)));
    const columnStep = (1280 - left - right - 26) / Math.max(1, last);
    const middleRoom = Math.max(130, Math.floor(columnStep - 26 - 8 - 24 - 24));   // (a middle label sits in a pill between its node and the next column)
    const lines = new Map(), middleWidth = new Map();
    probe.nodes.forEach(node => {
      if (node.depth !== 0 && node.depth !== last) {   // a middle node: the width its pill needs
        const size = widthOf(node), limit = Math.max(110, middleRoom - size.extra + tailOf(node));
        if (size.name + size.extra > middleRoom) {
          const words = node.name.split(/\s+/), rows = [];
          let row = '';
          words.forEach(word => {
            const tryRow = row ? row + ' ' + word : word;
            if (row && measure.name(tryRow) > limit) { rows.push(row); row = word; } else row = tryRow;
          });
          rows.push(row);
          if (rows.length > 3) {
            let rest = rows.slice(2).join(' ');
            while (rest.length > 1 && measure.name(rest + '…') > limit) rest = rest.slice(0, -1);
            rows.splice(2, rows.length - 2, rest.trimEnd() + '…');
          }
          lines.set(node.name, rows);
        }
        const rows = lines.get(node.name) || [node.name], valueWidth = measure.value(chartLocal(formatChartNumber(node.total)));
        middleWidth.set(node.name, Math.max(...rows.map((row, at) => measure.name(row) + (at === rows.length - 1 ? 8 + valueWidth : 0))));
        return;
      }
      const size = widthOf(node), room = (node.depth === 0 ? left : right) - 14;
      if (size.name + size.extra <= room) return;
      const limit = Math.max(140, room - size.extra), words = node.name.split(/\s+/), rows = [];
      let row = '';
      words.forEach(word => {
        const tryRow = row ? row + ' ' + word : word;
        if (row && measure.name(tryRow) > limit) { rows.push(row); row = word; } else row = tryRow;
      });
      rows.push(row);
      if (rows.length > 3) {
        let rest = rows.slice(2).join(' ');
        while (rest.length > 1 && measure.name(rest + '…') > limit) rest = rest.slice(0, -1);
        rows.splice(2, rows.length - 2, rest.trimEnd() + '…');
      }
      lines.set(node.name, rows);
    });
    return { left, right, lines, middleWidth };
  }
  /** The Element tab's note for a sankey whose traced shares are partly estimated ([] when every share is counted). */
  function sankeyEstimateNote(el) {
    const flows = sankeyFlows(el.getAttribute('data-flows')), layout = flows.length ? sankeyLayout(flows, 1280, 440) : null;
    if (!layout) return [];
    const { estimated } = sankeyShares(layout.columns[0], layout.links, sankeyPaths(el.getAttribute('data-flows')));
    return estimated.some(set => set.size) ? [ui('fx.set.sankeyEstimate')] : [];
  }
  /** The amount a traced source adds to a node, in words ("+13 from Partners"; "≈ +9.5 from Social" when it is an estimate; "+13" without a source). */
  function sankeyAmountText(amount, source, guess) {
    const n = chartLocal(formatChartNumber(amount));
    return (guess ? '≈ ' : '') + (source ? slideText('sankey.from', { n, source }) : '+' + n);
  }
  /** A ribbon from (x0, y0) to (x1, y1), `thick` tall, as an SVG path. */
  function sankeyRibbon(x0, y0, x1, y1, thick) {
    const mid = (x0 + x1) / 2, n = value => value.toFixed(1);
    return 'M' + n(x0) + ' ' + n(y0) + ' C' + n(mid) + ' ' + n(y0) + ' ' + n(mid) + ' ' + n(y1) + ' ' + n(x1) + ' ' + n(y1)
      + ' L' + n(x1) + ' ' + n(y1 + thick) + ' C' + n(mid) + ' ' + n(y1 + thick) + ' ' + n(mid) + ' ' + n(y0 + thick) + ' ' + n(x0) + ' ' + n(y0 + thick) + ' Z';
  }
  /** The colour class of a sankey node or band: c0 to c4 by its row. */
  function sankeyColour(node) { return 'c' + (node.row % 5); }
  /** The size of a sankey drawing for `flows` in `el`: a little taller for a crowded column, label columns as wide as the names need; sets the scoped styles that follow from it. Returns { width, height, room, layout }, or null without flows. */
  function sankeyFit(el, flows) {
    const width = 1280;
    const probe = flows.length ? sankeyLayout(flows, width, 440) : null;
    if (!probe) return null;
    const crowd = Math.max(...probe.columns.map(column => column.length));
    const height = Math.max(440, Math.min(500, 440 + (crowd - 6) * 20));   // (many nodes in a column: a little taller)
    const room = sankeyLabelRoom(el, probe);   // (the label columns: as wide as the longest names need, long names in lines)
    const middle = probe.nodes.filter(node => node.depth > 0 && node.out.length);
    const above = middle.length ? Math.max(...middle.map(node => (room.lines.get(node.name) || [node.name]).length * 26 + 14)) : 0;   // (a middle label stands in a pill over its node, beside the bands instead of on them)
    const layout = sankeyLayout(flows, width, height, { left: room.left, right: room.right, above });
    if (height / crowd < 24) chartScopedStyle(el, '.lab { font-size: 18px; } .lab .v, .lab .amt { font-size: 18px; }');   // (a very crowded column: smaller labels, so they do not touch)
    if (room.left !== 260 || room.right !== 260) chartScopedStyle(el, ':scope > .fx-sankey-heads { padding: 0 ' + (room.right - 26) + 'px 0 ' + room.left + 'px; }');   // (the column heads stay over their columns)
    return { width, height, room, layout };
  }
  /** The nodes of a sankey drawing with their labels: each node's rectangle (data-hit: the sources that reach it), a middle node's words in a pill over it, and per source the amount that arrives. */
  function sankeyNodeLayer(nodes, sources, share, estimated, room) {
    const nodeLayer = chartSvg('g', { class: 'nodes' });
    nodes.forEach(node => {
      const hit = sources.map((source, index) => (source === node || share[index] && node.in.some(link => (share[index].get(link) || 0) > 0)) ? index + 1 : 0).filter(Boolean);
      const rect = chartSvg('rect', { class: 'nd ' + sankeyColour(node), x: node.x, y: node.y, width: node.w, height: Math.max(3, node.h), rx: 4 });
      rect.setAttribute('data-hit', hit.join(' '));
      nodeLayer.appendChild(rect);
      const isSource = node.depth === 0, isOutcome = !node.out.length;
      const rows = room.lines.get(node.name) || [node.name];
      // a middle node: its words sit in a pill just over the node, so no band runs under them; the other labels stand on the page
      const inPill = !isSource && !isOutcome, pillHeight = rows.length * 26 + 6, pillY = node.y - pillHeight - 8;
      const labelX = isSource ? node.x - 14 : inPill ? node.x + 8 : node.x + node.w + 14;
      if (inPill) {
        const pillWidth = Math.ceil((room.middleWidth.get(node.name) || 120) + 24);
        const pill = chartSvg('rect', { class: 'pill', x: node.x - 4, y: pillY, width: pillWidth, height: pillHeight, rx: Math.min(16, pillHeight / 2) });
        pill.setAttribute('data-w', pillWidth);
        nodeLayer.appendChild(pill);
      }
      const label = chartSvg('text', {
        class: 'lab' + (isSource || inPill ? '' : ' halo'), 'text-anchor': isSource ? 'end' : 'start',
        x: labelX, y: inPill ? pillY + pillHeight / 2 : node.y + node.h / 2,
      });
      if (rows.length === 1) label.setAttribute('dy', '.35em');
      rows.forEach((row, at) => label.appendChild(chartSvg('tspan', rows.length === 1 ? {} : { x: labelX, dy: at === 0 ? (0.35 - 0.6 * (rows.length - 1)) + 'em' : '1.2em' }, row)));   // (a long name in lines, centred on the node)
      label.appendChild(chartSvg('tspan', { class: 'v', dx: 8 }, chartLocal(formatChartNumber(node.total))));
      if (!isSource) sources.forEach((source, index) => {
        const amount = node.in.reduce((sum, link) => sum + (share[index].get(link) || 0), 0);
        if (amount > 0.0001) { const guess = node.in.some(link => estimated[index].has(link)); const tail = chartSvg('tspan', Object.assign({ class: 'amt ' + sankeyColour(source) + (guess ? ' is-estimate' : '') }, isOutcome ? { x: labelX, dy: '1.25em' } : { dx: 10 }), sankeyAmountText(amount, isOutcome ? source.name : '', guess)); tail.setAttribute('data-s', index + 1); label.appendChild(tail); }
      });
      nodeLayer.appendChild(label);
    });
    return nodeLayer;
  }
  effects.push({
    name: 'sankey',
    measures: true,   // (a still copy is laid out while it is built, whileLaidOut)
    selector: '.fx-sankey',
    cue: 'cue.fx.sankey',
    canvasDrawing: true,   // the editor's canvas shows its drawing (a still copy's run-time parts) around the written texts
    /** Draws the bands, the nodes and their labels from data-flows, and one traced ribbon per source and band (hidden until its click). */
    build(el) {
      const flows = sankeyFlows(el.getAttribute('data-flows'));
      const fit = sankeyFit(el, flows);
      if (!fit) return;
      const { width, height, room, layout } = fit;
      const { nodes, links, columns, scale } = layout;
      const sources = columns[0];
      const svg = chartSvg('svg', { viewBox: '0 0 ' + width + ' ' + (height + 6), width, height: height + 6, class: 'fx-sankey-plot' });
      svg.setAttribute('data-fx-runtime', '');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('preserveAspectRatio', 'xMinYMin meet');   // (squeezed by a long title: it keeps the left edge of the column)
      const bandLayer = chartSvg('g', { class: 'bands' }), traceLayer = chartSvg('g', { class: 'traces' });
      // how much of every band belongs to each source: explicit paths are followed, the rest is shared in proportion (an estimate)
      const { share, estimated } = sankeyShares(sources, links, sankeyPaths(el.getAttribute('data-flows')));
      links.forEach(link => {
        const x0 = link.a.x + link.a.w, x1 = link.b.x;
        bandLayer.appendChild(chartSvg('path', { class: 'band ' + sankeyColour(link.a.depth === 0 ? link.a : link.b), d: sankeyRibbon(x0, link.y0, x1, link.y1, Math.max(3, link.thick)) }));   // (a thin flow keeps a visible band)
        let offset = 0;
        sources.forEach((source, index) => {
          const amount = share[index].get(link) || 0;
          if (amount <= 0) return;
          const trace = chartSvg('path', { class: 'trace ' + sankeyColour(source) + (estimated[index].has(link) ? ' is-estimate' : ''), d: sankeyRibbon(x0, link.y0 + offset, x1, link.y1 + offset, Math.max(2, amount * scale)) });
          trace.setAttribute('data-s', index + 1);
          trace.setAttribute('style', '--hop:' + link.a.depth);
          traceLayer.appendChild(trace);
          offset += amount * scale;
        });
      });
      const nodeLayer = sankeyNodeLayer(nodes, sources, share, estimated, room);
      svg.appendChild(bandLayer); svg.appendChild(traceLayer); svg.appendChild(nodeLayer);
      el.appendChild(svg);
      const said = document.createElement('ul');   // (the flows as words for screen readers; the drawing is hidden from them)
      said.className = 'sr-only';
      said.setAttribute('data-fx-runtime', '');
      flows.forEach(flow => { const item = document.createElement('li'); item.textContent = slideText('said.sankeyLink', { from: flow.from, to: flow.to, value: chartLocal(formatChartNumber(flow.value)) }); said.appendChild(item); });
      el.appendChild(markSlideText(said));
    },
    /** The slide comes on screen: the bands wipe in from the left (or stand finished with Back or less motion). */
    enter(el, scene, info) {
      chartInstant(el, info);
      el.classList.remove('is-drawing', 'is-done');
      void el.offsetWidth;
      el.classList.add(info.showEndState || info.reduced ? 'is-done' : 'is-drawing');
    },
    /** A click: the share of the next source is traced from its node to the outcomes; the others fade back, the totals stay. */
    step(el, step, scene, info) {
      chartInstant(el, info);
      const count = sankeySources(sankeyFlows(el.getAttribute('data-flows'))).length;
      const now = step <= 0 ? 0 : Math.min(step, count);
      el.classList.toggle('is-tracing', now > 0);
      el.querySelectorAll('.trace, .amt').forEach(part => part.classList.toggle('is-on', Number(part.getAttribute('data-s')) === now));
      el.querySelectorAll('.nd').forEach(rect => rect.classList.toggle('is-hit', (rect.getAttribute('data-hit') || '').split(' ').includes(String(now))));
      el.querySelectorAll('.pill').forEach(pill => {   // a label pill grows to hold the amount a click adds after the words
        let wide = 0;
        try { const label = pill.nextElementSibling, box = label.getBBox(), pillX = Number(pill.getAttribute('x')); wide = box.width > 0 ? box.x + box.width + 12 - pillX : 0; } catch (error) { wide = 0; }
        pill.setAttribute('width', Math.max(Number(pill.getAttribute('data-w')), Math.ceil(wide)));
      });
    },
    /** A still copy before the first click: all bands, nothing traced. */
    first(el) {
      el.classList.add('fx-live', 'fx-first');
      this.enter(el, null, { showEndState: true, reduced: true });
      this.step(el, 0, null, { showEndState: true, reduced: true });
    },
    /** A still copy (print, handout): the bands drawn and the last source traced, as the talk ends. */
    still(el) {
      el.classList.add('fx-live');
      this.enter(el, null, { showEndState: true, reduced: true });
      this.step(el, Infinity, null, { showEndState: true, reduced: true });
    },
    /** The slide goes: back to the start. */
    leave(el) {
      el.classList.remove('is-drawing', 'is-done', 'is-instant', 'is-tracing');
      el.querySelectorAll('.is-on, .is-hit').forEach(part => part.classList.remove('is-on', 'is-hit'));
    },
  });

  /* ---- fx-decision: a question, its alternatives one per click, then the chosen branch opens; a breadcrumb shows the path ---- */
  /** The branch li that follows the node `li`: the one marked data-chosen, or its only child; with the click that picks it (and lets it open). */
  function decisionNext(li) {
    const kids = Array.from(li.querySelectorAll(':scope > ul > li'));
    const chosen = kids.find(kid => kid.hasAttribute('data-chosen')) || (kids.length === 1 ? kids[0] : null);
    if (!chosen) return null;
    const marker = Array.from(li.children).find(child => child.matches('[data-reveal-step]') && child.tagName !== 'UL');
    return { chosen, kids, pick: marker && chosen.hasAttribute('data-chosen') ? revealStepOf(marker) : revealStepOf(chosen) };
  }
  /** The nodes on the path at click `step` (Infinity: the whole path to the end). */
  function decisionPath(el, step) {
    const path = [];
    let li = el.querySelector('.fx-decision-tree > li');
    while (li) {
      path.push(chartText(li.querySelector(':scope > .node')));
      const next = decisionNext(li);
      if (!next || next.pick > step || revealStepOf(next.chosen) > step) break;
      li = next.chosen;
    }
    return path;
  }
  effects.push({
    name: 'decision',
    selector: '.fx-decision',
    cue: 'cue.fx.decision',
    canvasDrawing: true,   // the editor's canvas shows its drawing (a still copy's run-time parts) around the written texts
    canvasFlags: ['fx-dec-tight'],   // the class its build puts on the element itself (the canvas copies it too, see editorFxDrawings)
    /** Makes the breadcrumb: the whole path to the end (the end state). */
    build(el) {
      el.classList.toggle('fx-dec-tight', !!el.querySelector('.fx-decision-tree > li > ul > li:nth-child(4)'));   // (four alternatives or more: tighter; no :has())
      const words = selector => longestWordLength(el.querySelectorAll(selector));
      fxRuntimeVars(el, { '--dec-q': words('.fx-decision-tree > li > .node'), '--dec-alt': words('.fx-decision-tree > li > ul > li > .node'), '--dec-out': words('.fx-decision-tree > li > ul > li > ul > li > .node') });   // (the CSS sizes each column's words by its longest word)
      el.querySelectorAll('.fx-decision-tree ul').forEach(list => {
        list.classList.toggle('fx-dec-picked', !!list.querySelector(':scope > li[data-chosen]'));   // (the alternatives not taken lose their outcomes while presenting)
        list.classList.add('fx-dec-open');   // (a copy that never gets a click, such as the outgoing slide of a transition preview, shows every line)
      });
      const crumbs = chartPart('ol', 'fx-decision-path');
      decisionPath(el, Infinity).forEach(text => { const crumb = document.createElement('li'); crumb.textContent = text; crumbs.appendChild(crumb); });
      el.insertBefore(crumbs, el.firstChild);
    },
    /** The slide comes on screen: with Back or less motion nothing travels. */
    enter(el, scene, info) { chartInstant(el, info); },
    /** A click: the alternatives appear one by one (the slide's own click items); the click that picks lets the chosen one open, the others step back. */
    step(el, step, scene, info) {
      chartInstant(el, info);
      el.querySelectorAll('.fx-decision-tree ul').forEach(list => {   // (the short line before a list shows once one of its alternatives has come)
        list.classList.toggle('fx-dec-open', Array.from(list.children).some(item => item.hasAttribute('data-reveal-step') && revealStepOf(item) <= step));
      });
      el.querySelectorAll('.fx-decision-tree li').forEach(li => {
        const next = decisionNext(li);
        if (!next) return;
        const picked = next.pick <= step;
        next.kids.forEach(kid => {
          kid.classList.toggle('is-chosen', picked && kid === next.chosen && kid.hasAttribute('data-chosen'));
          kid.classList.toggle('is-passed', picked && kid !== next.chosen && next.kids.length > 1);
        });
        if (next.kids.length) next.kids[0].parentElement.classList.toggle('fx-dec-path', picked && next.chosen.hasAttribute('data-chosen'));   // (its line out of the question is part of the chosen path)
      });
      const crumbs = el.querySelector(':scope > .fx-decision-path');
      if (!crumbs) return;
      const path = decisionPath(el, step);
      while (crumbs.children.length > path.length) crumbs.lastChild.remove();
      path.forEach((text, index) => {
        let crumb = crumbs.children[index];
        if (!crumb) { crumb = document.createElement('li'); crumbs.appendChild(crumb); }
        if (crumb.textContent !== text) crumb.textContent = text;
      });
      Array.from(crumbs.children).forEach((crumb, index) => crumb.classList.toggle('is-last', index === path.length - 1));
    },
    /** A still copy before the first click: the question alone. */
    first(el) {
      el.classList.add('fx-live', 'fx-first');
      this.step(el, 0, null, { showEndState: true, reduced: true });
    },
    /** A still copy (print, handout): the chosen path open and the others stepped back, as the talk ends. */
    still(el) {
      el.classList.add('fx-live');
      this.step(el, Infinity, null, { showEndState: true, reduced: true });
    },
    /** The slide goes: back to the start. */
    leave(el) {
      el.classList.remove('is-instant');
      el.querySelectorAll('.is-chosen, .is-passed, .fx-dec-path').forEach(part => part.classList.remove('is-chosen', 'is-passed', 'fx-dec-path'));
    },
  });

