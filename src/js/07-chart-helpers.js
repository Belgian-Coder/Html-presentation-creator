//@ Section 7: chart helpers shared by the chart component and the chart effects: text, SVG parts, numbers (read, rounded, shortened, in the deck's marks), poll figures.
//@ uses: writtenDecimalSign, moneyText, parseWrittenNumber, percentText, chartUnits, chartAmount, documentDecimalMark, numberLanguage, numberGroupFrom (from 05b-numbers, 07-components-charts-2)
//@ where: shared
  /* ===========================================================================
     7. SLIDE COMPONENTS
     Building blocks that work on any slide, without a behaviour of their own.
     Put the HTML on a slide (see the slide templates) and they work:
       .break-timer   a countdown to the end of a break ("Back at 14:30")
       .qr-code       a QR code drawn from data-qr (a link), offline
       video.slide-video  plays when the slide comes on (or on click data-play-step="1"); audio.slide-audio (a sound) too
       .chart         a bar or line chart drawn from the <table> inside it
       .agenda        buttons that jump to a chapter and come back afterwards
       data-animation an animation with keyframes from the ANIMATIONS block
       data-morph     an element with the same data-morph name on the slide you
                      leave and the slide you go to glides from its old place to
                      the new one (like Keynote's Magic Move / PowerPoint's Morph)
     The navigation (section 8) calls slideComponents.enter / step / leave,
     the Texts drawer calls textChanged and the still copies call
     prepareStill; every call runs through runSafely().
     =========================================================================== */

  /* ---- Chart helpers: shared by the chart component (.chart) and the chart effects ---- */
  /** The text of a node with its spaces tidied ('' for none). */
  function chartText(node) { return node ? node.textContent.replace(/\s+/g, ' ').trim() : ''; }
  /** A new SVG element with the attributes `attrs` and the text `text` (when given). */
  function chartSvg(tag, attrs, text) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.keys(attrs || {}).forEach(name => node.setAttribute(name, attrs[name]));
    if (text !== undefined) node.textContent = text;
    return node;
  }
  /** A new run-time HTML element (never saved, hidden from screen readers). */
  function chartPart(tag, className, css) {
    const part = document.createElement(tag);
    if (className) part.className = className;
    if (css) part.style.cssText = css;
    part.setAttribute('data-fx-runtime', '');
    part.setAttribute('aria-hidden', 'true');
    return part;
  }
  /** A run-time style that reaches only this effect element (fxScopedCss), added to `el`. */
  function chartScopedStyle(el, rules) {
    const style = document.createElement('style');
    style.setAttribute('data-fx-runtime', '');
    style.textContent = fxScopedCss(el, rules);
    el.appendChild(style);
  }
  /** A number rounded up to a round figure (38 gives 40, 120 gives 150): the top of a shared axis. */
  function chartNiceMax(value) {
    if (!(value > 0)) return 1;
    const power = Math.pow(10, Math.floor(Math.log10(value))), part = value / power;
    return (part <= 1 ? 1 : part <= 2 ? 2 : part <= 2.5 ? 2.5 : part <= 5 ? 5 : 10) * power;
  }
  /** A number as people write it, at most two decimals. */
  function formatChartNumber(value) { return String(Math.round(value * 100) / 100); }
  /** A long number shortened to thousands or millions with one decimal at most (12345 gives 12.3k, 2500000 gives 2.5M); with an axis `step`, as many decimals as the step needs, so neighbouring marks differ (1.3M, 1.32M); `div` (1e3, 1e6, 1e9) fixes the word, two decimals at most without a step (800000 with 1e6 gives 0.8M). */
  function chartCompact(value, step, div) {
    const size = Math.abs(value), sign = value < 0 ? '−' : '';
    if (!div && step > 0 && size >= 1e3) div = chartCompactDiv(size);
    if (div) return sign + String(Number((size / div).toFixed(step > 0 ? Math.min(4, Math.max(1, Math.ceil(-Math.log10(step / div) - 1e-9))) : 2))) + (div === 1e9 ? 'bn' : div === 1e6 ? 'M' : 'k');
    if (size >= 1e9) return sign + String(Math.round(size / 1e8) / 10) + 'bn';
    if (size >= 1e6) return sign + String(Math.round(size / 1e5) / 10) + 'M';
    if (size >= 1e3) return sign + String(Math.round(size / 100) / 10) + 'k';
    return sign + formatChartNumber(size);
  }
  /** Turns the "instant" mode of an effect on or off (Back, or less motion: nothing travels). */
  function chartInstant(el, info) { el.classList.toggle('is-instant', !!(info && (info.showEndState || info.reduced))); }
  /** The size each short number word stands for ("34k", "1.2M", "3bn"). */
  const CHART_SCALE = { k: 1e3, K: 1e3, M: 1e6, bn: 1e9 };
  /** The number in a table cell: "1,234.5", "1.234,5", "1,200" and "42%" all work (other characters are ignored).
      Which sign is the decimal one is decided as the effects decide it (writtenDecimalSign): "1.200" is 1200 in a Dutch deck, 1.2 in an English one. */
  function parseChartNumber(text) {
    const inBrackets = /^\s*\(([^()a-z]*\d[^()]*)\)\s*$/i.exec(String(text));   // ("(100)" is minus 100, as a pasted table reads it)
    if (inBrackets) return -Math.abs(parseChartNumber(inBrackets[1]));
    const exp = /^\s*(-?\d+(?:\.\d+)?)e([-+]?\d+)\s*$/i.exec(String(text));   // (round 264: "1e3" is 1000, not 13)
    if (exp) return Number(exp[1]) * Math.pow(10, Number(exp[2]));
    const scale = CHART_SCALE[(String(text).trim().match(/\d\s*(k|K|M|bn)\s*[$€£¥]?$/) || [])[1]] || 1;   // ("34k", "1.2M", "3bn": thousands, millions, billions)
    let clean = String(text).replace(/\u2212|(?<![\p{L}\p{N}])[\u2010-\u2013\uFE63\uFF0D](?=\s?[$€£¥]?\s?[.,]?\d)/gu, '-').replace(/[^\d.,-]/g, '');   // (the minus sign − is a minus, and so is a dash typed before a number)
    const decimal = writtenDecimalSign(clean);
    clean = clean.replace(decimal === ',' ? /\./g : decimal === '.' ? /,/g : /[.,]/g, '').replace(',', '.');
    return (parseFloat(clean) || 0) * scale;
  }

  /** A number written in an effect's text, the way the live effects read it (first number, never below 0); the reading version reads it the same way. */
  function effectNumber(text) { return Math.max(0, parseWrittenNumber(text).value); }
  /** The vote count written in a poll row (a whole number, never below 0). */
  function pollVotes(text) { return Math.max(0, Math.round(parseWrittenNumber(text).value)); }
  /** The figures of a poll from its vote counts: bar length (0 to 1 of the largest count, so the winner's bar is full), whole percent of all votes, and which rows win. */
  function pollFigures(counts) {
    const total = counts.reduce((sum, count) => sum + count, 0);
    const best = Math.max(0, ...counts);
    return { total, best, lengths: counts.map(count => (best ? count / best : 0)), percents: counts.map(count => (total ? Math.round(count / total * 100) : 0)), winners: counts.map(count => best > 0 && count === best) };
  }
  /** Writes a number an effect changes into its element: into the first text with a digit, wherever it stands (what is beside it stays), else into the first text or the <b> or span that holds it all. */
  function writeNumberText(node, text) {
    const textOf = at => { for (const child of Array.from(at.childNodes || [])) { const found = child.nodeType === 3 ? (/\d/.test(child.nodeValue) ? child : null) : child.nodeType === 1 ? textOf(child) : null; if (found) return found; } return null; };
    const number = textOf(node);
    if (number) { number.nodeValue = text; return; }
    let at = node;
    while (at.firstChild && at.firstChild.nodeType === 1 && at.firstChild === at.lastChild) at = at.firstChild;
    if (at.firstChild && at.firstChild.nodeType === 3) at.firstChild.nodeValue = text; else at.textContent = text;   // (text on an element's nodeValue would be lost)
  }
  /** A row's value as written, with the figure's unit ("42%" with data-unit="%" stays "42%"; money as the language writes it). */
  function chartShown(row, unit) { const text = chartNiceText(row.valueText, row.decimals); return moneyText(unit && text.endsWith(unit) ? text : text + (unit === '%' ? percentText('') : unit)); }   // (data-unit="%": "25 %" in French)
  /** A value label in the word of its axis: a number counted in k, k€ or M (in its cell or by data-unit) under an axis that steps up to a bigger word (`top`, the axis' highest number) is written in that word, two decimals at most ("1,2 mln." under "1 mln.", never "1.200k"); else chartShown. */
  function chartAxisWord(row, unit, top) {
    const post = chartUnits(row.valueText).post, scaled = chartUnitScale(post) || /^\s?(k|K|M|bn)$/.test(post) || (!post.trim() && (chartUnitScale(unit) || /^\s?(k|K|M|bn)$/.test(unit || '')));
    if (!scaled || !(top > 0)) return chartShown(row, unit);
    const words = text => chartUnits(text).post.trim(), axis = chartAmount(top, row.valueText, unit, { compact: true }), plain = chartAmount(top, row.valueText, unit, {});
    return words(axis) === words(plain) ? chartShown(row, unit) : chartAmount(row.value, row.valueText, unit, { compact: true, top });
  }
  /** Axis numbers with a bare "0" when the number above it is written in a bigger word ("0" under "1M€", never "0k€"); `list` the values of `texts`. */
  function chartZeroTicks(texts, list) {
    const zero = list.indexOf(0), next = texts[zero + 1], word = text => chartUnits(text).post.trim();
    return zero < 0 || next === undefined || word(texts[zero]) === word(next) ? texts : texts.map((text, i) => (i === zero ? '0' : text));
  }
  let chartGroupFrom = 5;   // (the digits from which a number gets thousands marks: 5, or 4 in a chart that has a number of five digits, so "9.710" and "10.205" match)
  /** Sets the thousands marks of the chart being drawn from its numbers (`values`: { value, text }): from four digits when any number has five or more (a unit such as k€ counts the number as written) or in French, else from five. */
  function chartGroupFor(values) { chartGroupFrom = numberGroupFrom(); chartGroupAdd(values); }
  /** Also counts more numbers of the chart (its axis top, the totals of stacked bars): `values` as { value, text }; from five digits in any of them the marks start at four. */
  function chartGroupAdd(values) {
    if (values.some(item => chartTypedGroup(item.text))) chartGroupFrom = 4;
    if (values.some(item => { const counted = chartUnitScale(chartUnits(item.text).post), size = Math.abs(item.value) / (counted ? counted.divide : 1); return Number.isFinite(size) && Math.floor(size).toString().length >= 5; })) chartGroupFrom = 4;
  }
  /** Whether a written number uses a thousands mark ("1.200" in a Dutch deck, "12,500" in an English one): then the chart's numbers all get them from four digits. */
  function chartTypedGroup(text) {
    const body = (/\d[\d.,\s\u00a0\u202f]*\d/.exec(String(text || '')) || [''])[0];
    if (/\d[\s\u00a0\u202f]\d{3}(?!\d)/.test(body)) return true;   // (a space as thousands mark, as French writes "1 150,5")
    const digits = body.replace(/[\s\u00a0\u202f][\s\S]*$/, '');
    return /[.,]\d{3}/.test(digits) && /[.,]/.test(digits.replace(writtenDecimalSign(digits) || '\u0000', ''));
  }
  /** The decimals a chart cell shows ("12,5" 1; "12.500" in a decimal-comma deck 0: thousands; "4.00" 0). */
  function chartTextDecimals(text) {
    const body = (/\d[\d.,]*\d|\d/.exec(String(text)) || [''])[0], mark = writtenDecimalSign(body), fraction = mark ? body.slice(body.lastIndexOf(mark) + 1) : '';
    return /^0{2,}$/.test(fraction) ? 0 : fraction.length;
  }
  /** A value's text with one look in every chart, in the shown language: its decimal mark and thousands marks ("1 245 300" written in French is "1,245,300" shown in English), marks from five digits
      ("52310" is "52,310", from four when the cell has them), and no run of zero decimals ("52310.00"); a lone mark before three digits is decimals or thousands as writtenDecimalSign says ("1.200" in a Dutch deck stays 1200), and text it does not understand stays as typed; a typed "%" is placed as the language does (percentText). */
  function chartNiceText(text, decimals = 0) {
    const match = /^([€$£¥]?\s?)([-\u2212]?)(\d(?:[\d.,\u00a0\u202f ]*\d)?)(\s?(?:%|k|K|M|bn|mn)?)(\s?[€$£¥]?)$/.exec(String(text).trim());
    const read = match && parseWrittenNumber(match[3]), digits = read && read.ok ? Math.abs(read.value).toFixed(read.decimals) : '';
    if (!digits || digits.replace(/\D/g, '').replace(/^0+/, '') !== match[3].replace(/\D/g, '').replace(/^0+/, '')) return text;   // (every digit in it: "2024 12" is no number)
    const [, before, minus, , suffix, after] = match, fraction = (digits.split('.')[1] || '');
    const kept = (/^0{2,}$/.test(fraction) ? '' : fraction).padEnd(decimals, '0');   // (`decimals`: as many as the other numbers of its series)
    const body = numberText(Math.trunc(Math.abs(read.value)), { groupFrom: read.group ? 4 : chartGroupFrom }) + (kept ? documentDecimalMark() + kept : '');
    return (minus ? '\u2212' : '') + before + (suffix.trim() === '%' ? percentText(body) : body + suffix) + after;   // ("52,5 %" in French, with its narrow space)
  }
  /** A number as the deck writes it: at most two decimals, the deck's decimal mark, and thousands marks from five digits ("1245300" is "1,245,300", or "1.245.300" in a decimal-comma deck). */
  function chartNumberText(value, groupFrom = chartGroupFrom) {
    const [whole, fraction = ''] = formatChartNumber(Math.abs(value)).split('.'), decimal = documentDecimalMark(), group = numberGroupMark();
    return (whole.length >= groupFrom ? whole.replace(/\B(?=(\d{3})+$)/g, group) : whole) + (fraction ? decimal + fraction : '');
  }
  /** A text made with a decimal point ("1.5k") written with the deck's decimal mark. */
  function chartLocal(text) { return String(text).replace('.', documentDecimalMark()); }
  /** The words for thousands, millions and billions after a shortened number in the language of the slides: k M B in English, "1,5 mln." and "1,5 mld." in Dutch, "1,5 M" and "1,5 Md" in French; another language as Intl writes it (else k M B). */
  function chartCompactWords(lang = numberLanguage()) {
    const known = { en: ['k', 'M', 'B'], nl: ['k', '\u00a0mln.', '\u00a0mld.'], fr: ['\u00a0k', '\u00a0M', '\u00a0Md'] }[lang];
    if (known) return known;
    if (!chartCompactWords.cache) chartCompactWords.cache = {};
    if (!chartCompactWords.cache[lang]) {
      chartCompactWords.cache[lang] = [1500, 1.5e6, 1.5e9].map((value, k) => {
        try { const word = new Intl.NumberFormat(lang, { notation: 'compact', maximumFractionDigits: 1 }).formatToParts(value).filter(part => part.type === 'compact' || part.type === 'literal').map(part => part.value).join(''); return /\S/.test(word) ? word.replace(/\s/g, '\u00a0') : ['k', 'M', 'B'][k]; } catch (error) { return ['k', 'M', 'B'][k]; }
      });
    }
    return chartCompactWords.cache[lang];
  }
  /** A long number shortened as the slides' language writes it, with the deck's decimal mark (12345 is "12.3k" in English, "12,3k" in Dutch, 2500000 "2,5 mln."); `step` and `div` as chartCompact;
      `after` (a unit such as "€") follows it, after a no-break space when the word ends in a point ("5 mln. €", never "5 mln.€"). */
  function chartCompactLocal(value, step, after = '', div = 0) {
    const words = chartCompactWords(), text = chartLocal(chartCompact(value, step, div)).replace(/(k|M|bn)$/, found => words[{ k: 0, M: 1, bn: 2 }[found]]);
    return text + (after && /\.$/.test(text) && !/^\s/.test(after) ? '\u00a0' : '') + after;
  }
  /** The fixed word size (1e3, 1e6, 1e9) for a number `real` (an axis top) in chartCompact. */
  function chartCompactDiv(real) { const size = Math.abs(real); return size >= 1e9 ? 1e9 : size >= 1e6 ? 1e6 : 1e3; }
  /** The unit a number is already counted in: "k€", "M€", "mln" give { divide }, the size a written value was multiplied by when it was read (1000 for k€, 1 for mln); a plain "k", "M", "bn" or any other unit gives null. */
  function chartUnitScale(post) {
    const money = /^\s?(k|K|M|bn)\s*[$\u20ac\u00a3\u00a5]$/.exec(post);
    if (money) return { divide: CHART_SCALE[money[1]] };
    return /^\s?(mln|mn|mld|mrd|Mio|Mrd|mio|bln|tsd)\.?$/.test(post) ? { divide: 1 } : null;
  }

  /** A css cubic-bezier(x1, y1, x2, y2) curve: its value at the time `t` (0 to 1); with `inverse`, the time at which it reaches the value `t` (a curve that only rises). */
  function cubicBezier(x1, y1, x2, y2, t, inverse) {
    const curve = (a, b, u) => 3 * a * u * (1 - u) * (1 - u) + 3 * b * u * u * (1 - u) + u * u * u;
    const [find, give] = inverse ? [[y1, y2], [x1, x2]] : [[x1, x2], [y1, y2]];
    let lo = 0, hi = 1;
    for (let k = 0; k < 30; k++) { const u = (lo + hi) / 2; if (curve(find[0], find[1], u) < t) lo = u; else hi = u; }
    return curve(give[0], give[1], (lo + hi) / 2);
  }
  /* ---- Counting chart numbers: a number counts up from zero while its bar grows; one frame loop for all of them ---- */
  /** The written number in `text` at `share` (0 to 1) of its way up from zero, with its own sign, unit, decimals and thousands marks ("€1,245.5" at .5 is "€622.8"); `mark` is its decimal mark ('' for none). */
  function chartCountText(text, share, mark) {
    return String(text).replace(/\d(?:[\d\s.,']*\d)?/, digits => {
      const at = mark ? digits.lastIndexOf(mark) : -1, whole = at < 0 ? digits : digits.slice(0, at), decimals = at < 0 ? 0 : digits.length - at - 1;
      const group = (/\D/.exec(whole) || [''])[0];
      const [int, part] = (Number(whole.replace(/\D/g, '') + (at < 0 ? '' : '.' + digits.slice(at + 1))) * share).toFixed(decimals).split('.');
      return (group ? int.replace(/\B(?=(\d{3})+(?!\d))/g, group) : int) + (part ? mark + part : '');
    });
  }
  const chartCounter = {
    runs: new Map(), raf: 0,
    /** Counts the text of `node` from zero up to `text` in step with `animation` (its bar's growth: the same curve and time), then calls `done`. */
    run(node, text, animation, mark, done) {
      this.runs.set(node, { text, animation, mark, done });
      node.textContent = chartCountText(text, 0, mark);
      if (!this.raf) this.raf = requestAnimationFrame(() => this.tick());
    },
    /** One frame: every number as far as its bar has grown (written only when its words change); a finished one gets its own text back. */
    tick() {
      this.raf = 0;
      this.runs.forEach((run, node) => {
        const { animation } = run, timing = animation.effect ? animation.effect.getComputedTiming() : null;
        if (!timing || animation.playState !== 'running') { this.stop(node); return; }   // (also paused: Back held the bar, and a paused count would ask for frames for ever)
        const time = Math.min(1, Math.max(0, (timing.localTime - timing.delay) / timing.duration));
        const words = chartCountText(run.text, Math.min(1, cubicBezier(.3, 1.16, .5, 1, time)), run.mark);   // (the curve of css --ease-chart, as the bar grows)
        if (node.textContent !== words) node.textContent = words;
      });
      if (this.runs.size) this.raf = requestAnimationFrame(() => this.tick());
    },
    /** Ends the count of `node` at once: its own text back. */
    stop(node) {
      const run = this.runs.get(node);
      if (!run) return;
      this.runs.delete(node);
      node.textContent = run.text;
      if (run.done) run.done();
    },
  };
  // a chart's number that rides its bar (css chart-ride) counts while it rides; not with reduced or calm motion, in a still copy or on the editor's canvas
  document.addEventListener('animationstart', event => {
    const node = event.target;
    if (event.animationName !== 'chart-ride' || motion.reduced || isCalmMotion() || node.closest('.still-slide, .editor-canvas, .editor-stage')) return;
    const animation = node.getAnimations().find(item => item.animationName === 'chart-ride');
    if (!animation || animation.playState !== 'running') return;   // (finished at once: Back, or a slide put at its end)
    const own = chartCounter.runs.get(node);
    chartCounter.run(node, own ? own.text : node.textContent, animation, documentDecimalMark());
  });
