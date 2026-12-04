//@ Section 16c: reading view and audience notebook (every copy has them).
//@ uses: escapeHtml, state, scenes, deck, deckLanguages, sync, showToast, titleOf (from 03-helpers, 02-state, 04b-languages, 05-sync, 09-controls-input, 13-settings)
//@ where: shared
  /* ===========================================================================
     16c. READING VIEW AND AUDIENCE NOTEBOOK (round 34A; outside the editor and presenter marks, so every copy has them)
     Reading view (?view=reading)  the current slide as large, reflowed text of its own window: headings, texts, lists, tables (a
                chart or a poll as the table behind it), each picture with its description, the transcript of a video or sound,
                the live captions in big type, in the language of the slides. It is an extra window (section 12c) of the
                presenter (presenter view, More › Reading view…) or of a viewer's copy (Settings › Open the reading view): it
                follows the slide and click by the same messages as the audience window. "Pause following" keeps this viewer on
                one slide while the talk goes on (Back to live returns). Text size and colours (light, dark, high contrast) are
                this viewer's own (localStorage). Nothing here is saved in the file.
     Audience notebook             in a view-only copy (and in the reading view) a viewer bookmarks a slide and click (R) and writes a
                private note (N); both stay in this browser (localStorage, one list for each deck id, a saved copy has its own),
                are listed in a window, jump back to the slide (view-only copy) or the reading page (reading view), and leave as
                Markdown or a web page with the slide titles and links (#slide-name).
     =========================================================================== */
  /** One slide as reading text, for both uses: the live reading view (round 34A) and the editor's Save a reading version. The reading order is made here;
      the two differ only by the context they pass (`readingText.context`: see it for the fields). Nothing in the slide is changed. */
  const readingText = {
    SKIP: 'script, style, template, noscript, iframe, canvas, input, select, textarea, hr, .speaker-notes, .slide-footer, [hidden], [aria-hidden="true"], [role="presentation"], [data-fx-runtime]',
    BLOCKS: 'div, p, ul, ol, li, table, figure, h1, h2, h3, h4, h5, h6, blockquote, section, article, aside, header, footer, nav, pre, img, video, audio, svg, figcaption, dl, button, .qr-code, [role="img"]',
    FORMATS: new Set(['B', 'STRONG', 'I', 'EM', 'MARK', 'SUB', 'SUP', 'CODE', 'S', 'U', 'SMALL']),   // (a <small> part gets a space before it, except a sign such as % or ° (it stays on its number): "First chapter what it covers", below)
    cx: null,   // the context of the slide being read
    /** A <small> that is only a sign such as % or ° stays on its number ("95%"); any other <small> part is a word apart. */
    isSign(node) { return /^[^\p{L}\p{N}\s]+$/u.test(node.textContent.trim()); },   // (only signs: "✓ Correct" or "+5 −4" are words apart)

    /** A context: headingTag (in-slide headings), hidden(element) (live slide: a part not on screen), effect(element) (html of an effect, null when it is none), imageUrl(image) and backgroundUrl(name) (the picture's address, '' when there is none), linkAttrs (on web links), altCaption (a picture's description shown as its caption), anchors (slide name to #id), gaps (what the page cannot show), title (the slide's heading element). */
    context(own) {
      return Object.assign({ headingTag: 'h4', hidden: null, effect: null, linkAttrs: '', altCaption: false, anchors: new Map(), gaps: new Set(), title: null,
        imageUrl: image => image.getAttribute('src') || '', backgroundUrl: () => '' }, own);
    },
    /** The slide read with this context: { heading (the element that gave the title, or null), title (its words), html }. */
    render(scene, cx) {
      return this.within(cx, () => {
        const heading = Array.from(scene.querySelectorAll('h1, h2')).concat(Array.from(scene.querySelectorAll('h3'))).find(candidate => !this.skipped(candidate) && this.text(candidate)) || null;
        cx.title = heading;
        return { heading, title: heading ? this.text(heading, true) : '', html: this.backgroundHtml(scene) + this.childrenHtml(scene) };   // (the title is read like the rest: a part the cue keeps back stays out)
      });
    },
    /** Runs `read` with `cx` as the context (the readers below use it for links, pictures and hidden parts), and clears it again. */
    within(cx, read) {
      this.cx = cx;
      try { return read(); } finally { this.cx = null; }
    },
    /** The slide for the live reading view: { title, html }; live: the slide is the one on screen, so what the audience cannot see yet stays out. */
    read(scene, live) {
      const memo = new Map();
      // a part is not shown now: the cue state keeps it back (a click not come, an answer behind its click), or the slide hides it (not displayed, see-through: a screen the slide's script has not brought on)
      const notShown = element => {
        if (element === scene || !scene.contains(element)) return false;
        if (!memo.has(element)) {
          let hidden = cueAccess.hidden(element);
          if (!hidden) {
            // (the written number of an odometer stays hidden on screen behind its rolling digits, but is read once its click has come)
            const own = element.matches('.fx-odometer.is-rolled > .fx-odometer-number') ? null : getComputedStyle(element);
            hidden = !!own && (own.display === 'none' || own.visibility === 'hidden' || (own.opacity === '0' && !(element.getAnimations && element.getAnimations().length)));
            if (!hidden && element.parentElement) hidden = notShown(element.parentElement);
          }
          memo.set(element, hidden);
        }
        return memo.get(element);
      };
      const cx = this.context({ headingTag: 'h3', hidden: live ? notShown : null, linkAttrs: ' target="_blank" rel="noopener"', altCaption: true,
        backgroundUrl: name => { const url = String(assetUrl(name)); return /^(data:image\/|https?:|file:|blob:)/i.test(url) || /\.(png|jpe?g|gif|webp|svg|avif)$/i.test(url) ? url : ''; } });
      // (the reading window hides its stage, which every part inherits: lift that for the moment this reads, nothing is painted in between)
      const lifted = live && deck.classList.contains('is-reading-view') && !deck.classList.contains('rv-measure');
      if (lifted) deck.classList.add('rv-measure');
      try {
        const { title, html } = this.render(scene, cx);
        return { title: title || scene.getAttribute('data-title') || '', html };
      } finally {
        if (lifted) deck.classList.remove('rv-measure');
      }
    },
    /** True when a part is left out of the reading: the skip list, or a part the context says is not shown. */
    skipped(element) { return !!element.closest(this.SKIP) || !!(this.cx.hidden && this.cx.hidden(element)); },
    /** The words of an element, spaces tidied (spaced: a word break between parts side by side and at a line break, for headings). */
    text(element, spaced) {
      if (!element) return '';
      if (!spaced) return element.textContent.replace(/\s+/g, ' ').trim();
      const label = (element.getAttribute('aria-label') || '').trim();
      if (label) return label.replace(/\s+/g, ' ');   // (a heading read as one word, e.g. letters in spans: its label says it)
      const single = node => node && node.nodeType === Node.ELEMENT_NODE && node.textContent.trim().length === 1;   // (one letter each: one word)
      const parts = [];
      // two elements side by side (the lines of a split heading) and a line break are word breaks, even with no space between them in the file
      const walk = node => {
        if (node.nodeType === Node.TEXT_NODE) parts.push(node.data);
        else if (node.nodeType === Node.ELEMENT_NODE) {
          if (this.cx && this.skipped(node)) return;   // (a part the cue keeps back, or the reading skips)
          const before = node.previousSibling;
          if (node.localName === 'br' || (node.localName === 'small' ? !this.isSign(node) : (before && before.nodeType === Node.ELEMENT_NODE && !(this.FORMATS.has(before.tagName) && this.FORMATS.has(node.tagName)) && !(single(before) && single(node))))) parts.push(' ');   // (as inlineHtml: bold next to italic stays one word)
          node.childNodes.forEach(walk);
        }
      };
      element.childNodes.forEach(walk);
      return parts.join('').replace(/\s+/g, ' ').trim();
    },
    /** A node in reading order (a block, or loose text as a paragraph). */
    nodeHtml(node) {
      if (node.nodeType === Node.TEXT_NODE) return node.data.trim() ? '<p>' + escapeHtml(node.data.replace(/\s+/g, ' ').trim()) + '</p>\n' : '';
      if (node.nodeType !== Node.ELEMENT_NODE || this.skipped(node)) return '';
      return this.elementHtml(node);
    },
    childrenHtml(element) { return Array.from(element.childNodes).map(node => this.nodeHtml(node)).join(''); },
    hasBlocks(element) { return !!element.querySelector(this.BLOCKS); },
    /** The background picture of a slide or block (data-asset-background) as a figure, with its description (or a note that it has none). */
    backgroundHtml(element) {
      const name = element.getAttribute('data-asset-background');
      if (!name) return '';
      const url = this.cx.backgroundUrl(name);
      if (!url) { this.cx.gaps.add('picture'); return ''; }
      const alt = (element.getAttribute('data-background-alt') || '').replace(/\s+/g, ' ').trim();
      return '<figure class="background"><img src="' + escapeHtml(url) + '" alt="' + escapeHtml(alt) + '"><figcaption' + (alt ? '' : ' class="no-description"') + '>' + escapeHtml(alt ? ui('reading.backgroundOf', { description: alt }) : ui('reading.backgroundNone')) + '</figcaption></figure>\n';
    },
    /** An element with a background picture (a block): the picture as a figure, before its content. */
    elementHtml(element) { return this.backgroundHtml(element) + this.elementBody(element); },
    /** An element's reading by its kind (a poll, an effect, a chart, a drawing, a list, a table, a picture, a medium, a container). */
    elementBody(element) {
      const tag = element.tagName, cx = this.cx;
      if (element.matches('.fx-poll-list')) return this.pollHtml(element, Array.from(element.querySelectorAll('.fx-poll')));
      if (element.matches('figure.chart, .chart') && element.querySelector('table')) return this.chartHtml(element);
      const made = cx.effect ? cx.effect(element) : null;
      if (made !== null) return made;
      if (element.getAttribute('role') === 'img' && element.getAttribute('aria-label')) return '<p>' + escapeHtml(element.getAttribute('aria-label')) + '</p>\n';   // (a drawing with words for screen readers: those words)
      if (tag === 'svg' || tag === 'SVG') return this.svgHtml(element);
      if (tag === 'FIGURE') return this.figureHtml(element);
      if (/^H[1-6]$/.test(tag)) return element === cx.title || !this.text(element) ? '' : '<' + cx.headingTag + '>' + this.inlineHtml(element) + '</' + cx.headingTag + '>\n';
      if (tag === 'UL' || tag === 'OL') {
        const items = Array.from(element.children).filter(item => item.tagName === 'LI' && !this.skipped(item)).map(item => this.hasBlocks(item) ? this.childrenHtml(item) : this.inlineHtml(item)).filter(Boolean);
        const kind = tag === 'OL' ? 'ol' : 'ul';
        return items.length ? '<' + kind + '>\n' + items.map(item => '<li>' + item + '</li>').join('\n') + '\n</' + kind + '>\n' : '';
      }
      if (tag === 'TABLE') return this.tableHtml(element);
      if (tag === 'IMG') return this.pictureHtml(element);
      if (tag === 'VIDEO' || tag === 'AUDIO') {
        cx.gaps.add('media');
        const name = element.getAttribute('aria-label') || element.getAttribute('title') || String(element.getAttribute('data-asset') || '').split('/').pop() || '';
        return '<p>' + escapeHtml(ui(tag === 'VIDEO' ? 'reading.video' : 'reading.sound', { name }).replace(/:\s*$/, '')) + '</p>\n' + this.transcriptHtml(element);
      }
      if (element.matches('.qr-code')) {
        const link = element.getAttribute('data-qr') || '';
        return link ? '<p>' + escapeHtml(ui('reading.qr')) + ' ' + this.linkHtml(link, escapeHtml(link)) + '</p>\n' : '';
      }
      if (tag === 'PRE') return '<pre>' + escapeHtml(element.textContent.replace(/^\n+|\s+$/g, '')) + '</pre>\n';
      if (tag === 'BLOCKQUOTE') return '<blockquote>\n' + this.blockHtml(element) + '</blockquote>\n';
      return this.blockHtml(element);
    },
    /** A container: its parts one after another, or (only words inside) one paragraph (a link to its slide when it goes to one). */
    blockHtml(element) {
      if (this.hasBlocks(element)) return this.childrenHtml(element);
      const inner = this.inlineHtml(element);
      if (!inner) return '';
      const target = element.getAttribute('data-goto'), anchors = this.cx.anchors;
      return '<p>' + (target && anchors.has(target) ? '<a href="#' + anchors.get(target) + '">' + inner + '</a>' : inner) + '</p>\n';
    },
    /** The words of an element with their bold, italics and links; two parts side by side get a space between them. */
    inlineHtml(element) {
      if (element.matches('.count-up[data-to]')) return escapeHtml(countUpText(element, parseFloat(element.dataset.to)));   // (a count-up reads as its end value, whatever the count shows now)
      let html = '', afterElement = false, afterTag = '';
      element.childNodes.forEach(node => {
        if (node.nodeType === Node.TEXT_NODE) { html += escapeHtml(node.data); afterElement = false; return; }
        if (node.nodeType !== Node.ELEMENT_NODE || this.skipped(node) || node.tagName.toLowerCase() === 'svg') return;
        if (node.tagName === 'BR') { html += '<br>'; afterElement = false; return; }
        const inner = this.inlineHtml(node);
        if (!inner) return;
        if (node.tagName === 'SMALL' ? !this.isSign(node) : (afterElement && !(this.FORMATS.has(afterTag) && this.FORMATS.has(node.tagName)))) html += ' ';   // (an explanation in <small> is a word apart, also right after text: "$9 per month")
        const tag = node.tagName.toLowerCase();
        if (this.FORMATS.has(node.tagName)) html += '<' + tag + '>' + inner + '</' + tag + '>';
        else if (tag === 'a' && node.getAttribute('href')) html += this.linkHtml(node.getAttribute('href'), inner);
        else html += inner;
        afterElement = true;
        afterTag = node.tagName;
      });
      html = html.replace(/\s+/g, ' ').replace(/^(\s|<br>)+|(\s|<br>)+$/g, '');
      const own = element.getAttribute('lang');   // a part in a language of its own says so (round 26B)
      return own && html ? '<span lang="' + escapeHtml(own) + '">' + html + '</span>' : html;
    },
    /** A link to the web or an e-mail address (other addresses: only the words). */
    linkHtml(href, inner) {
      return /^(https?:|mailto:)/i.test(href.trim()) ? '<a href="' + escapeHtml(href.trim()) + '"' + this.cx.linkAttrs + '>' + inner + '</a>' : inner;
    },
    /** A picture with its description (its alt text), or a note that it has none (or that it cannot be shown). */
    pictureHtml(image, caption) {
      const url = this.cx.imageUrl(image);
      const alt = (image.getAttribute('alt') || '').replace(/\s+/g, ' ').trim();
      if (!url) { this.cx.gaps.add('picture'); return '<p>' + escapeHtml(ui('reading.pictureMissing', { description: alt || ui('reading.noDescription') })) + '</p>\n'; }
      const shown = caption || (alt ? (this.cx.altCaption ? escapeHtml(alt) : '') : '');
      return '<figure><img src="' + escapeHtml(url) + '" alt="' + escapeHtml(alt) + '"' + (image.getAttribute('lang') ? ' lang="' + escapeHtml(image.getAttribute('lang')) + '"' : '') + '>' +
        (shown ? '<figcaption>' + shown + '</figcaption>' : alt ? '' : '<figcaption class="no-description">' + escapeHtml(ui('reading.noDescription')) + '</figcaption>') + '</figure>\n';
    },
    /** A figure: its content, then its caption as the figure's own caption. */
    figureHtml(figure) {
      const caption = figure.querySelector(':scope > figcaption');
      const image = figure.querySelector(':scope > img');
      if (image && !figure.querySelector(':scope > :not(img):not(figcaption)')) return this.pictureHtml(image, caption ? this.inlineHtml(caption) : '');   // (a picture with its caption: one figure)
      const inner = Array.from(figure.childNodes).filter(node => node !== caption).map(node => this.nodeHtml(node)).join('');
      const words = caption ? this.inlineHtml(caption) : '';
      return inner || words ? '<figure>' + inner + (words ? '<figcaption>' + words + '</figcaption>' : '') + '</figure>\n' : '';
    },
    /** The words a drawing (svg) says: its label, its title and description (described), the words drawn in it (drawn). */
    svgWords(svg) {
      const words = [], label = (svg.getAttribute('aria-label') || '').trim();
      if (label) words.push(label);
      (svg.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean).forEach(id => { const target = svg.ownerDocument.getElementById(id); if (target && target.textContent.trim()) words.push(target.textContent.replace(/\s+/g, ' ').trim()); });
      ['title', 'desc'].forEach(name => { const node = svg.querySelector(':scope > ' + name); if (node && node.textContent.trim()) words.push(node.textContent.replace(/\s+/g, ' ').trim()); });
      const drawn = Array.from(svg.querySelectorAll('text')).map(node => node.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean);
      return { described: Array.from(new Set(words)), drawn };
    },
    /** A drawing: what it says; without any words only a note (in the gaps) when it is a real drawing, not an icon. */
    svgHtml(svg) {
      const { described, drawn } = this.svgWords(svg);
      if (!described.length && !drawn.length) {
        const box = String(svg.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
        const width = box.length === 4 ? box[2] : Number(svg.getAttribute('width')) || 0;
        if (width >= 60 && !svg.closest('.shape, .icon-art, .logo, button')) this.cx.gaps.add('drawing');   // (an icon or a shape is decoration; a big drawing is content)
        return '';
      }
      return (described.length ? '<p class="drawing">' + escapeHtml(ui('reading.drawing', { description: described.join('. ') })) + '</p>\n' : '') +
        (drawn.length ? '<p class="drawing">' + escapeHtml(ui('reading.drawingWords', { words: drawn.join(', ') })) + '</p>\n' : '');
    },
    /** The captions of a video or sound as a transcript under it: one line a cue, with its time. */
    transcriptHtml(media) {
      const track = media.querySelector(':scope > track[data-asset]');
      const cues = track ? mediaCaptions.cuesOfTrack(track, this.cx.assets) : [];
      if (!cues.length) return '';
      const time = seconds => {
        const whole = Math.floor(seconds), hours = Math.floor(whole / 3600), rest = String(whole % 60).padStart(2, '0');
        return hours ? hours + ':' + String(Math.floor(whole / 60) % 60).padStart(2, '0') + ':' + rest : Math.floor(whole / 60) + ':' + rest;
      };
      const tag = this.cx.headingTag;
      return '<div class="transcript">\n<' + tag + '>' + escapeHtml(ui('reading.transcript')) + '</' + tag + '>\n' +
        cues.map(cue => '<p><span class="time">' + time(cue.start) + '</span> ' + escapeHtml(cue.text).replace(/\n/g, '<br>') + '</p>').join('\n') + '\n</div>\n';
    },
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
    /** A table from rows of plain values: columns (the header), rows ([first cell (a row header), other cells]). */
    dataTableHtml(caption, columns, rows) {
      if (!rows.length) return '';
      return '<div class="rv-table"><table><caption>' + escapeHtml(caption) + '</caption>\n<thead>\n<tr>' + columns.map(column => '<th scope="col">' + escapeHtml(column) + '</th>').join('') + '</tr>\n</thead>\n<tbody>\n' +
        rows.map(row => '<tr><th scope="row">' + escapeHtml(row[0]) + '</th>' + row.slice(1).map(value => '<td>' + escapeHtml(value) + '</td>').join('') + '</tr>').join('\n') + '\n</tbody>\n</table></div>\n';
    },
    /** "42 %" of the total, one decimal at most. */
    shareText(value, total) { return total ? (Math.round(value / total * 1000) / 10) + '%' : ''; },
    /** One number with its label (waffle, gauge, odometer): a table of one row. */
    oneValueHtml(name, label, value) {
      if (!value) return '';
      return this.dataTableHtml(name, [ui('reading.colItem'), ui('reading.colValue')], [[label || name, value]]);
    },
    /** A chart (figure.chart): its rows as a table, under the kind of chart. */
    chartHtml(figure) {
      const rows = chartRowsOf(figure);
      const unit = chartUnitOf(figure, rows);
      const kind = figure.getAttribute('data-chart') || 'bar';
      const kindName = ui(kind === 'line' ? 'chart.kindLine' : kind === 'pie' ? 'chart.kindPie' : kind === 'hbar' ? 'chart.kindBarsH' : 'chart.kindBar');
      const caption = this.text(figure.querySelector('figcaption')) || kindName;
      const total = rows.reduce((sum, row) => sum + Math.max(0, row.value), 0);   // (a pie leaves negative numbers out, like the chart)
      const columns = [ui('reading.colItem'), ui('reading.colValue') + (unit ? ' (' + unit + ')' : '')].concat(kind === 'pie' ? [ui('reading.colShare')] : []);
      return '<p class="effect">' + escapeHtml(ui('reading.effectLabel', { name: kindName })) + '</p>\n' +
        this.dataTableHtml(caption, columns, rows.map(row => [row.label + (row.highlight ? ' (' + ui('reading.highlighted') + ')' : ''), row.valueText].concat(kind === 'pie' ? [row.value < 0 ? ui('chart.negativeNotShown') : this.shareText(row.value, total)] : [])));
    },
    /** Poll bars: answer, votes and share. */
    pollHtml(element, polls) {
      const rows = polls.map(poll => [this.text(poll.querySelector('.poll-label')), this.text(poll.querySelector('.poll-votes'))]).filter(row => row[0] || row[1]);
      const figures = pollFigures(rows.map(row => pollVotes(row[1])));   // (the live poll's own counting: same parser, rounding, share and winner)
      return this.dataTableHtml(ui('reading.poll'), [ui('reading.colAnswer'), ui('reading.colVotes'), ui('reading.colShare')],
        rows.map((row, index) => [row[0] + (figures.winners[index] ? ' (' + ui('reading.winner') + ')' : ''), row[1], figures.percents[index] + '%']));
    },
  };

  /** The reading view (?view=reading, round 34A): the slide of the talk as large text in a window of its own. */
  const readingView = {
    KEY: DECK_ID + '-deck.readingView',
    SCALES: [.8, 1, 1.25, 1.5, 1.75, 2, 2.5, 3],
    THEMES: ['light', 'dark', 'contrast'],
    box: null,
    following: true,       // false while this viewer has paused
    pinned: -1,            // the slide shown while paused
    scaleAt: 2,            // index in SCALES (large by default)
    theme: '',
    renderedKey: '',
    pageHtml: '',          // what the page shows now (the same words: the nodes stay)
    drawTimer: 0,
    captionTimer: 0,
    hadPeer: false,
    statusText: '',
    popup: null,           // a viewer's copy without the presenter view: the window it opened

    /** At start-up: the buttons of the Settings section, and the page itself in a reading window. */
    init() {
      const open = byId('btnReadingView'), notes = byId('btnOpenNotes');
      if (open) open.addEventListener('click', () => { settingsPanel.close(); this.openWindow(); });
      if (notes) {
        notes.hidden = !audienceNotebook.available();
        notes.addEventListener('click', () => { settingsPanel.close(); audienceNotebook.open(false); });
      }
      if (sync.view === 'reading') this.setUp();
    },
    /** Settings › Open the reading view (and the presenter's More item): a window that follows this one; one at a time, a second press brings it forward. */
    openWindow() {
      if (!/^(https?|file):$/.test(location.protocol)) { showToast(ui('readview.needsFile')); return null; }
      if (hasPresenterView()) return !!openExtraReading();   // (a copy with the presenter view: an extra window of the presenter, section 12c)
      if (this.popup && !this.popup.closed) { try { this.popup.focus(); } catch (e) { /* not allowed */ } return true; }
      const url = new URL(location.href);
      url.searchParams.set('view', 'reading');
      url.searchParams.set('audience', '1');
      url.searchParams.set('lang', deckLanguages.code || deckLanguages.originalCode);
      url.searchParams.set('t', Date.now());
      url.hash = location.hash;
      const win = window.open(url.href, 'presentation-reading', 'popup,width=1100,height=800');
      if (!win) { showToast(ui('readview.popupBlocked')); return null; }
      this.popup = sync.audienceWindow = win;   // (the window sync sends it every slide, click and caption; it says hello when it is ready)
      showToast(ui('readview.opened'));
      return true;
    },

    /** The reading window: its bar, its page and its captions; it reads the language, size and colours this viewer chose. */
    setUp() {
      deck.classList.add('is-extra', 'is-extra-reading', 'is-reading-view');
      stage.inert = true; stage.setAttribute('aria-hidden', 'true');   // (the live slide under the page: not read, not reached with Tab)
      document.title = DEFAULT_TITLE + ' · ' + ui('readview.windowTitle');
      const prefs = storage.read(this.KEY) || {};
      this.scaleAt = clamp(Number.isInteger(prefs.scaleAt) ? prefs.scaleAt : 2, 0, this.SCALES.length - 1);
      this.theme = this.THEMES.includes(prefs.theme) ? prefs.theme : (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
      const box = this.box = document.createElement('div');
      box.className = 'reading-view';
      box.setAttribute('role', 'region');
      box.setAttribute('aria-label', ui('readview.title'));
      box.innerHTML =
        '<header class="rv-bar">' +
          '<div class="rv-names"><h1 class="rv-deck"></h1><span class="rv-lang"></span></div>' +
          '<div class="rv-row">' +
            '<button type="button" class="rv-pause" data-ui="readview.pause"></button>' +
            '<button type="button" class="rv-live" data-ui="readview.live" hidden></button>' +
            '<button type="button" class="rv-previous" data-ui="readview.previous" hidden></button>' +
            '<button type="button" class="rv-next" data-ui="readview.next" hidden></button>' +
            '<span class="rv-group"><button type="button" class="rv-smaller" data-ui="readview.smaller"></button><output class="rv-size" aria-live="polite"></output><button type="button" class="rv-bigger" data-ui="readview.bigger"></button></span>' +
            '<label class="rv-field"><span data-ui="readview.theme"></span> <select class="rv-theme"></select></label>' +
            '<button type="button" class="rv-mark" aria-pressed="false"></button>' +
            '<button type="button" class="rv-notes" data-ui="readview.notebook"></button>' +
          '</div>' +
          '<p class="rv-state" role="status"></p>' +
          '<div class="rv-progress" aria-hidden="true"><i></i></div>' +
        '</header>' +
        '<main class="rv-page" tabindex="-1"></main>' +
        '<div class="rv-captions" aria-live="polite" data-ui-aria-label="readview.captions"></div>';
      deck.appendChild(box);
      applyInterfaceTexts(box);
      markInterface(box.querySelector('.rv-bar'));
      box.querySelector('.rv-deck').textContent = DEFAULT_TITLE;
      const select = box.querySelector('.rv-theme');
      this.THEMES.forEach(name => select.appendChild(new Option(ui('readview.theme' + name[0].toUpperCase() + name.slice(1)), name)));
      select.value = this.theme;
      select.addEventListener('change', () => { this.theme = select.value; this.apply(); this.save(); });
      box.querySelector('.rv-pause').addEventListener('click', () => this.pause());
      box.querySelector('.rv-live').addEventListener('click', () => this.backToLive());
      box.querySelector('.rv-previous').addEventListener('click', () => this.move(-1));
      box.querySelector('.rv-next').addEventListener('click', () => this.move(1));
      box.querySelector('.rv-smaller').addEventListener('click', () => this.resize(-1));
      box.querySelector('.rv-bigger').addEventListener('click', () => this.resize(1));
      box.querySelector('.rv-mark').addEventListener('click', () => audienceNotebook.toggleBookmark());
      box.querySelector('.rv-notes').addEventListener('click', () => audienceNotebook.open(false));
      this.following = !!peerWindow();   // (opened by hand, no window behind it: it reads on its own, from the slide in the address)
      this.apply();
      this.update();
      setInterval(() => this.updateStatus(), 1500);
    },
    /** Size and colours of the page. */
    apply() {
      if (!this.box) return;
      this.box.classList.remove('is-light', 'is-dark', 'is-contrast');
      this.box.classList.add('is-' + this.theme);
      this.box.style.setProperty('--rv-scale', String(this.SCALES[this.scaleAt]));
      this.box.querySelector('.rv-size').textContent = ui('readview.size', { percent: Math.round(this.SCALES[this.scaleAt] * 100) });
      this.box.querySelector('.rv-smaller').disabled = this.scaleAt === 0;
      this.box.querySelector('.rv-bigger').disabled = this.scaleAt === this.SCALES.length - 1;
    },
    save() { storage.write(this.KEY, { scaleAt: this.scaleAt, theme: this.theme }); },
    resize(direction) { this.scaleAt = clamp(this.scaleAt + direction, 0, this.SCALES.length - 1); this.apply(); this.save(); },
    cycleTheme() {
      this.theme = this.THEMES[(this.THEMES.indexOf(this.theme) + 1) % this.THEMES.length];
      this.box.querySelector('.rv-theme').value = this.theme;
      this.apply();
      this.save();
    },

    /** The slide this window shows now. */
    shownIndex() { return this.following ? state.currentIndex : this.limited(this.pinned); },
    /** True when this window is tied to a talk (a presenting window is or was behind it): it then never shows more than the audience has seen. */
    linked() { return !!peerWindow() || this.hadPeer; },
    /** A slide number held back to the live slide while tied to a talk (a pause only goes back, never ahead). */
    limited(index) { return this.linked() && state.currentIndex >= 0 ? Math.min(index, state.currentIndex) : index; },
    /** True when the page shows the live slide: following, or paused on the slide the talk is on (then its clicks are the live ones). */
    onLive(index) { return (this.following || this.linked()) && index === state.currentIndex; },
    /** The slide and click the viewer is on (a note or a bookmark belongs to it): { name, step }. */
    spot() {
      const index = this.shownIndex();
      return index >= 0 && scenes[index] ? { name: scenes[index].dataset.name, step: this.onLive(index) ? state.step : 0 } : null;
    },
    /** Pause following: this viewer stays on the slide that is on screen while the talk goes on. */
    pause() {
      if (!this.following || state.currentIndex < 0) return;
      this.following = false;
      this.pinned = state.currentIndex;
      this.update();
      announce(ui('readview.pausedAnnounce'), true);
      this.focusPage();
    },
    /** Back to live: the page follows the talk again. */
    backToLive() {
      if (this.following) return;
      this.following = true;
      this.update();
      announce(ui('readview.liveAnnounce'), true);
      this.focusPage();
    },
    /** Paused: one slide on (direction 1) or back (-1), slides left out passed over. */
    move(direction) {
      if (this.following) return;
      let index = this.limited(this.pinned) + direction;
      while (index >= 0 && index < scenes.length && isSkipped(scenes[index])) index += direction;
      if (index < 0 || index >= scenes.length || index !== this.limited(index)) return;   // (tied to a talk: not ahead of the live slide)
      this.show(index);
    },
    /** Shows one slide of its own (the notebook's jump, Previous and Next): the viewer is paused there. */
    show(index) {
      this.following = false;
      this.pinned = this.limited(clamp(index, 0, scenes.length - 1));
      this.update();
      this.focusPage();
    },
    focusPage() { if (this.box) this.box.querySelector('.rv-page').focus({ preventScroll: true }); },

    /** The talk moved (slide, click, language): draws the page again, a moment later so the slide's own marks are in place. */
    update() {
      if (!this.box || state.currentIndex < 0) return;
      stage.querySelectorAll('video, audio').forEach(media => { media.muted = true; });   // (this window reads: the slide's own sound stays in the talk's window)
      if (this.pinned < 0) this.pinned = state.currentIndex;
      const key = [this.shownIndex(), this.onLive(this.shownIndex()) ? state.step : 'p', deckLanguages.code].join(':');
      this.updateStatus();
      if (key === this.renderedKey) return;
      this.renderedKey = key;
      clearTimeout(this.drawTimer);
      this.drawTimer = setTimeout(() => this.draw(), 30);
    },
    /** The page: the slide's title and its text (following: what the clicks so far show; paused: all of it).
        The nodes stay when the words are the same. */
    draw() {
      const index = this.shownIndex(), scene = scenes[index];
      if (!this.box || !scene) return;
      const live = this.onLive(index);
      let source = scene;
      if (!live) { source = scene.cloneNode(true); applyCueState(source, undefined, { live: false, effects: false }); }   // (another slide: its end state, all its clicks shown, no cue marks; applyCueState makes it)
      const reading = readingText.read(source, live);
      const page = this.box.querySelector('.rv-page');
      const changed = page.getAttribute('data-slide') !== scene.dataset.name;
      const title = reading.title || ui('reading.slide', { number: index + 1 });
      const more = live && !!scene.querySelector('[data-cue-hidden]');   // (click items not shown yet)
      page.setAttribute('data-slide', scene.dataset.name);
      page.setAttribute('lang', document.documentElement.lang || 'en');
      const html = '<figure class="rv-slide still-slide" aria-hidden="true"></figure><p class="rv-count">' + escapeHtml(ui('readview.slideOf', { place: slideCounterText(index) })) + '</p><h2 class="rv-title">' + escapeHtml(title) + '</h2>\n' +
        (reading.html.trim() ? reading.html : '<p class="rv-empty">' + escapeHtml(ui('readview.empty')) + '</p>') +
        (more ? '<p class="rv-more">' + escapeHtml(ui('readview.moreComes')) + '</p>' : '');
      page.classList.toggle('is-new-slide', changed);
      if (html !== this.pageHtml) { this.pageHtml = html; page.innerHTML = html; this.drawPicture(page.querySelector('.rv-slide'), index); }
      this.box.querySelector('.rv-progress i').style.width = (index + 1) / scenes.length * 100 + '%';   // (where the slide is in the talk)
      if (changed) page.scrollTop = this.box.scrollTop = 0;   // (on a phone the whole view scrolls)
      this.refreshMarks();
    },
    /** The slide's picture beside its words (a still copy, scaled into its box; the words stay the page's own). */
    drawPicture(figure, index) {
      const picture = document.createElement('div');
      picture.className = 'rv-slide-stage';
      picture.appendChild(makeStillCopy(index, this.onLive(index) ? state.step : undefined));   // (following a talk: as far as the talk is, not the final state)
      figure.appendChild(picture);
    },
    /** The bookmark button says whether the slide on the page is bookmarked. */
    refreshMarks() {
      if (!this.box) return;
      const marked = audienceNotebook.isMarked(this.spot());
      const button = this.box.querySelector('.rv-mark');
      button.setAttribute('aria-pressed', String(marked));
      button.textContent = ui(marked ? 'readview.bookmarked' : 'readview.bookmark');
    },
    /** The line under the bar: following, waiting, paused (and where the talk is), or no window behind this one. */
    updateStatus() {
      if (!this.box) return;
      const peer = !!peerWindow();
      if (peer) this.hadPeer = true;
      let text;
      if (!peer) text = ui(this.hadPeer ? 'readview.noPresenter' : 'readview.alone');
      else if (!this.following) text = ui('readview.paused', { live: state.currentIndex >= 0 ? slideCounterText(state.currentIndex) : '' });
      else text = ui(sync.snapshotApplied ? 'readview.following' : 'readview.waiting');
      const alone = !peer && !this.hadPeer;
      if (this.statusText !== text) { this.statusText = text; this.box.querySelector('.rv-state').textContent = text; }
      this.box.querySelector('.rv-pause').hidden = !this.following || alone;
      this.box.querySelector('.rv-live').hidden = this.following || alone;
      this.box.querySelector('.rv-previous').hidden = this.following && !alone;
      this.box.querySelector('.rv-next').hidden = this.following && !alone;
      const language = deckLanguages.code ? (deckLanguages.list().find(entry => entry.code === deckLanguages.code) || {}).name || deckLanguages.code : deckLanguages.originalName();
      const label = ui('readview.language', { name: language });
      const lang = this.box.querySelector('.rv-lang');
      if (lang.textContent !== label) lang.textContent = label;
    },
    /** Live captions (the presenter's microphone, or a narration): in big type at the foot of the window. */
    caption(text, hold) {
      if (!this.box) return;
      const bar = this.box.querySelector('.rv-captions');
      bar.textContent = String(text || '');
      bar.classList.toggle('is-shown', !!text);
      clearTimeout(this.captionTimer);
      if (text && !hold) this.captionTimer = setTimeout(() => bar.classList.remove('is-shown'), CONFIG.captions.hideAfterMs);
    },
    /** The window's own keys: P pause or back to live, ← → (paused) one slide, + − text size, T colours, N notes, R bookmark. True when the key was used. */
    onKey(event) {
      if (!this.box || event.ctrlKey || event.altKey || event.metaKey) return false;
      if (event.target && event.target.closest && event.target.closest('input, textarea, select, [contenteditable="true"], .notebook')) return false;
      const key = event.key;
      let used = true;
      if (key === 'p' || key === 'P') { if (!event.repeat) { if (this.following) this.pause(); else this.backToLive(); } }
      else if (key === 'ArrowRight' || key === 'PageDown') this.move(1);
      else if (key === 'ArrowLeft' || key === 'PageUp') this.move(-1);
      else if (key === '+' || key === '=') this.resize(1);
      else if (key === '-' || key === '_') this.resize(-1);
      else if (key === 't' || key === 'T') this.cycleTheme();
      else if (isKey(event, 'notebook')) { if (!event.repeat) audienceNotebook.open(true); }
      else if (isKey(event, 'bookmark')) { if (!event.repeat) audienceNotebook.toggleBookmark(); }
      else used = false;
      if (used) event.preventDefault();
      return used;
    },
  };

  /** The audience notebook (round 34A): bookmarks and private notes of a viewer, kept in this browser for this deck id. */
  const audienceNotebook = {
    KEY: DECK_ID + '-deck.notebook',
    dialog: null,
    spotOpen: null,      // the slide and click the window's note field belongs to
    saveTimer: 0,

    /** Only a viewer has it: a copy without the editor (not the window of a presenter), and the reading window. */
    available() { return sync.view === 'reading' || (!hasEditor() && !sync.isAudience && !presenter.panel); },
    /** True while the window is open. */
    isOpen() { return !!this.dialog && !this.dialog.hidden; },
    /** True when this browser keeps what is written (not blocked, not a private window that forgets it). */
    persists() {
      try { localStorage.setItem(this.KEY + '.test', '1'); localStorage.removeItem(this.KEY + '.test'); return true; } catch (e) { return false; }
    },
    /** The kept items, oldest slide first: [{ name, step, title, marked, note, at }]. */
    items() {
      if (this.persists()) storage.forget(this.KEY);   // (another window of this viewer may have written meanwhile)
      const data = storage.read(this.KEY);
      const list = data && Array.isArray(data.items) ? data.items : [];
      const place = item => { const at = scenes.findIndex(scene => scene.dataset.name === item.name); return at < 0 ? scenes.length : at; };
      return list.filter(item => item && typeof item.name === 'string' && item.name).map(item => ({
        name: item.name, step: Math.max(0, Math.round(Number(item.step) || 0)), title: String(item.title || item.name), marked: item.marked === true,
        note: typeof item.note === 'string' ? item.note : '', at: String(item.at || ''),
      })).sort((first, second) => place(first) - place(second) || first.step - second.step);
    },
    write(list) { storage.write(this.KEY, list.length ? { version: 1, items: list } : null); },
    find(list, spot) { return spot ? list.find(item => item.name === spot.name && item.step === spot.step) || null : null; },
    isMarked(spot) { const item = this.find(this.items(), spot); return !!item && item.marked; },
    /** The slide and click the viewer is on. */
    spot() {
      if (sync.view === 'reading') return readingView.spot();
      const scene = currentScene();
      return scene ? { name: scene.dataset.name, step: state.step } : null;
    },
    /** The title of a slide, in the language shown: its first heading, else its chapter title. */
    titleOf(name) {
      const scene = scenes.find(candidate => candidate.dataset.name === name);
      if (!scene) return name;
      const heading = Array.from(scene.querySelectorAll('h1, h2, h3')).find(element => !element.closest(readingText.SKIP) && readingText.text(element));
      return (heading ? readingText.text(heading, true) : '') || scene.getAttribute('data-title') || name;
    },
    /** "3. Key numbers" (with "click 2" after a click): how an item is named in the list and in the files. */
    label(item) {
      const at = scenes.findIndex(scene => scene.dataset.name === item.name);
      const title = at >= 0 ? this.titleOf(item.name) : item.title;
      return (at >= 0 ? (isBackupSlide(at) ? ui('counter.backup', { number: at - mainSlideCount + 1, total: scenes.length - mainSlideCount }).replace(/\s*\/.*$/, '') : String(at + 1)) + '. ' : '') + title + (item.step > 0 ? ' (' + ui('notebook.click', { number: item.step }) + ')' : '');
    },
    /** Keeps one item changed: marked and note (a spot with neither goes). */
    change(spot, values) {
      if (!spot) return;
      const list = this.items();
      let item = this.find(list, spot);
      if (!item) { item = { name: spot.name, step: spot.step, title: this.titleOf(spot.name), marked: false, note: '', at: '' }; list.push(item); }
      Object.assign(item, values, { title: this.titleOf(spot.name), at: new Date().toISOString() });
      this.write(list.filter(entry => entry.marked || entry.note.trim()));
      readingView.refreshMarks();
      if (this.isOpen()) this.render();
    },
    /** R: bookmarks the slide and click (again: takes the bookmark away). */
    toggleBookmark(spot) {
      spot = spot || this.spot();
      if (!spot) return;
      const marked = this.isMarked(spot);
      this.change(spot, { marked: !marked });
      const title = this.titleOf(spot.name);
      const message = ui(marked ? 'notebook.bookmarkRemoved' : 'notebook.bookmarkAdded', { title });
      showToast(message);   // (a screen reader hears it, too)
    },
    /** N and R in a view-only copy. True when the key was used. */
    onKey(event) {
      if (!this.available()) return false;
      if (isKey(event, 'notebook')) { event.preventDefault(); if (!event.repeat) this.open(true); return true; }
      if (isKey(event, 'bookmark')) { event.preventDefault(); if (!event.repeat) this.toggleBookmark(); return true; }
      return false;
    },

    /** The window: the note for this slide, the list of everything kept, the files. */
    open(focusNote) {
      if (!this.available()) return;
      if (!this.dialog) this.build();
      this.spotOpen = this.spot();
      this.render();
      modalWindow.show(this.dialog, this.dialog.querySelector(focusNote && this.spotOpen ? '.notebook-text' : '.notebook-card'));
    },
    close() {
      if (!this.isOpen()) return;
      this.flushNote();
      modalWindow.hide(this.dialog);
    },
    build() {
      const element = this.dialog = document.createElement('div');
      element.className = 'notebook';
      element.hidden = true;
      element.setAttribute('aria-labelledby', 'notebookTitle');
      modalWindow.wire(element, () => this.close());   // (the keys belong to the window while it is open: the slides stay where they are)
      element.innerHTML =
        '<div class="notebook-card" tabindex="-1">' +
          '<div class="notebook-bar"><h2 id="notebookTitle" data-ui="notebook.title"></h2><button type="button" class="notebook-close" data-ui="notebook.close"></button></div>' +
          '<p class="notebook-note" data-ui="notebook.note"></p>' +
          '<p class="notebook-warn" data-ui="notebook.notSaved" hidden></p>' +
          '<section class="notebook-here"><h3 class="notebook-here-title"></h3>' +
            '<label class="notebook-field"><span data-ui="notebook.noteLabel"></span><textarea class="notebook-text" rows="4" maxlength="2000" data-ui-placeholder="notebook.notePlaceholder"></textarea></label>' +
            '<div class="notebook-actions"><button type="button" class="notebook-mark" aria-pressed="false"></button></div>' +
          '</section>' +
          '<section class="notebook-all"><h3 data-ui="notebook.list"></h3><p class="notebook-none" data-ui="notebook.none"></p><ul class="notebook-items"></ul>' +
            '<div class="notebook-actions"><button type="button" class="notebook-md" data-ui="notebook.downloadMd"></button><button type="button" class="notebook-html" data-ui="notebook.downloadHtml"></button></div>' +
          '</section>' +
        '</div>';
      deck.appendChild(element);
      applyInterfaceTexts(element);
      markInterface(element);
      element.addEventListener('click', event => { if (event.target === element) this.close(); });
      element.querySelector('.notebook-close').addEventListener('click', () => this.close());
      element.querySelector('.notebook-text').addEventListener('input', () => { clearTimeout(this.saveTimer); this.saveTimer = setTimeout(() => this.flushNote(), 400); });
      element.querySelector('.notebook-mark').addEventListener('click', () => { this.flushNote(); this.toggleBookmark(this.spotOpen); });
      element.querySelector('.notebook-md').addEventListener('click', () => this.download('md'));
      element.querySelector('.notebook-html').addEventListener('click', () => this.download('html'));
    },
    /** Keeps the words typed in the note field now. */
    flushNote() {
      clearTimeout(this.saveTimer);
      if (!this.dialog || !this.spotOpen) return;
      const field = this.dialog.querySelector('.notebook-text');
      const item = this.find(this.items(), this.spotOpen);
      if (field.value.trim() === (item ? item.note.trim() : '')) return;   // (nothing changed)
      this.change(this.spotOpen, { note: field.value });
    },
    /** Draws the window: the field for the slide, the list. */
    render() {
      const element = this.dialog;
      if (!element) return;
      const list = this.items(), spot = this.spotOpen, here = this.find(list, spot);
      element.querySelector('.notebook-warn').hidden = this.persists();
      const title = element.querySelector('.notebook-here-title');
      title.textContent = spot ? ui('notebook.thisSlide', { title: this.label({ name: spot.name, step: spot.step, title: this.titleOf(spot.name) }) }) : '';
      element.querySelector('.notebook-here').hidden = !spot;
      const field = element.querySelector('.notebook-text');
      if (document.activeElement !== field || field.getAttribute('data-spot') !== (spot ? spot.name + '|' + spot.step : '')) { field.value = here ? here.note : ''; field.setAttribute('data-spot', spot ? spot.name + '|' + spot.step : ''); }
      const mark = element.querySelector('.notebook-mark');
      mark.setAttribute('aria-pressed', String(!!here && here.marked));
      mark.textContent = ui(here && here.marked ? 'notebook.unbookmark' : 'notebook.bookmark');
      element.querySelector('.notebook-none').hidden = list.length > 0;
      element.querySelector('.notebook-md').disabled = element.querySelector('.notebook-html').disabled = !list.length;
      element.querySelector('.notebook-items').replaceChildren(...list.map(item => {
        const row = document.createElement('li');
        const head = document.createElement('div');
        head.className = 'notebook-item-title';
        head.textContent = (item.marked ? '★ ' : '') + this.label(item);
        row.appendChild(head);
        if (item.note.trim()) { const text = document.createElement('p'); text.className = 'notebook-item-note'; text.textContent = item.note; row.appendChild(text); }
        const buttons = document.createElement('div');
        buttons.className = 'notebook-actions';
        const make = (key, action, disabled) => { const button = document.createElement('button'); button.type = 'button'; button.textContent = ui(key); button.setAttribute('aria-label', ui(key) + ': ' + this.label(item)); button.disabled = !!disabled; button.addEventListener('click', action); buttons.appendChild(button); return button; };
        make('notebook.go', () => this.jump(item), !scenes.some(scene => scene.dataset.name === item.name));
        make('notebook.edit', () => { this.flushNote(); this.spotOpen = { name: item.name, step: item.step }; this.render(); this.dialog.querySelector('.notebook-text').focus(); });
        make('notebook.remove', () => { if (this.spotOpen && this.spotOpen.name === item.name && this.spotOpen.step === item.step) clearTimeout(this.saveTimer); this.change({ name: item.name, step: item.step }, { marked: false, note: '' }); });
        row.appendChild(buttons);
        return row;
      }));
    },
    /** Go to the slide of an item: a view-only copy shows it (at its click), the reading view shows its page. */
    jump(item) {
      const index = scenes.findIndex(scene => scene.dataset.name === item.name);
      if (index < 0) return;
      this.close();
      if (sync.view === 'reading') { readingView.show(index); return; }
      if (index === state.currentIndex) { runSafely('slide components', () => slideComponents.leave(currentScene())); state.currentIndex = -1; }   // (the same slide: it comes on again at the click)
      goToSlide(index, false, item.step > 0 ? { step: item.step, media: null } : undefined);
    },

    /** The link to a slide of this file: the address without its search and #slide, then #slide-name. */
    link(item) { return location.href.split(/[?#]/)[0] + '#' + encodeURIComponent(item.name); },
    /** Words as plain Markdown text: the characters Markdown or HTML would act on get a backslash (a line that would start a list too). */
    mdText(text) {
      return String(text).replace(/[\\`*_\[\]<>#~|&!]/g, '\\$&').replace(/^(\s*)([-+])(\s)/, '$1\\$2$3').replace(/^(\s*\d+)([.)])(\s)/, '$1\\$2$3');
    },
    /** The notes as Markdown: the title, then each slide with its link and note. */
    markdown(list) {
      const date = new Date().toLocaleDateString(document.documentElement.lang || undefined);
      const lines = ['# ' + this.mdText(ui('notebook.docTitle', { title: DEFAULT_TITLE })), '', this.mdText(ui('notebook.docMade', { date, count: list.length })), ''];
      list.forEach(item => {
        lines.push('## ' + (item.marked ? '★ ' : '') + this.mdText(this.label(item).replace(/\s+/g, ' ')), '', '[' + this.mdText(ui('notebook.docLink')) + '](' + this.link(item).replace(/[()]/g, bracket => bracket === '(' ? '%28' : '%29') + ')', '');
        if (item.note.trim()) lines.push(...item.note.trim().split(/\r?\n/).map(line => '> ' + this.mdText(line)), '');
      });
      return lines.join('\n');
    },
    /** The notes as a small web page. */
    html(list) {
      const date = new Date().toLocaleDateString(document.documentElement.lang || undefined);
      const title = ui('notebook.docTitle', { title: DEFAULT_TITLE });
      const body = list.map(item => '<section>\n<h2>' + (item.marked ? '<span aria-label="' + escapeHtml(ui('notebook.docBookmark')) + '">★</span> ' : '') + escapeHtml(this.label(item)) + '</h2>\n<p><a href="' + escapeHtml(this.link(item)) + '">' + escapeHtml(ui('notebook.docLink')) + '</a></p>\n' +
        (item.note.trim() ? '<blockquote>' + item.note.trim().split(/\r?\n/).map(line => escapeHtml(line)).join('<br>\n') + '</blockquote>\n' : '') + '</section>').join('\n');
      return '<!doctype html>\n<html lang="' + escapeHtml(document.documentElement.lang || 'en') + '">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>' + escapeHtml(title) + '</title>\n' +
        '<style>body { margin: 0 auto; max-width: 44rem; padding: 2rem 1.25rem; font: 1.05rem/1.6 system-ui, sans-serif; color: #1c1c21; background: #fff; } h1 { font-size: 2.2rem; line-height: 1.15; letter-spacing: -.02em; } h2 { font-size: 1.25rem; margin: 0 0 .25rem; } section { margin: 1.25rem 0; padding: 1rem 1.25rem; border: 1px solid #d7d8de; border-radius: 14px; } blockquote { margin: .75rem 0 0; padding: .25rem 1rem; border-left: 4px solid #0b57d0; background: #f2f3f6; border-radius: 0 10px 10px 0; } a { color: #0b57d0; } @media print { section { break-inside: avoid; } }</style>\n</head>\n<body>\n' +
        '<h1>' + escapeHtml(title) + '</h1>\n<p>' + escapeHtml(ui('notebook.docMade', { date, count: list.length })) + '</p>\n' + body + '\n</body>\n</html>\n';
    },
    /** Downloads the notes as Markdown ('md') or a web page ('html'). */
    download(kind) {
      this.flushNote();
      const list = this.items();
      if (!list.length) { showToast(ui('notebook.exportNone')); return; }
      const slug = String(DEFAULT_TITLE).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'presentation';
      const fileName = slug + '-notes.' + kind;
      downloadFile(fileName, kind === 'md' ? this.markdown(list) : this.html(list), kind === 'md' ? 'text/markdown;charset=utf-8' : 'text/html;charset=utf-8');
      showToast(ui('notebook.exported', { file: fileName }));
    },
  };

