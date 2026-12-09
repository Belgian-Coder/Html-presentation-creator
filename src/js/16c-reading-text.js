//@ Section 16c: readingText, one slide as reading text (the reading view and the editor's Save a reading version).
//@ uses: assetUrl, deck, stage, state, escapeHtml, ui, documentDecimalMark, percentText, parseWrittenNumber, formatWrittenNumber, countUpText, cueAccess, CUE_HELD_BACK, chartRowsOf, chartSeriesOf, effectNumber, pollVotes, pollFigures, chartShown, chartNumberText, chartUnitOf, chartTargetWords, chartMultiSetup, chartNotesOf, chartStackTotals, mediaCaptions, chartText, waterfallRows (from 02-state, 03-helpers, 04-texts, 05b-numbers, 05c-count-ups, 06-behaviours, 07-components-charts, 07-chart-helpers, 07-components-charts-2, 07-components-charts-3, 07-components-charts-4, 07-components-media, 07-fx-analysis)
//@ where: shared
  /* ===========================================================================
     16c. READING VIEW AND AUDIENCE NOTEBOOK (outside the editor and presenter marks, so every copy has them)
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
  /** One slide as reading text, for both uses: the live reading view and the editor's Save a reading version. The reading order is made here;
      the two differ only by the context they pass (`readingText.context`: see it for the fields). Nothing in the slide is changed. */
  const readingText = {
    SKIP: 'script, style, template, noscript, iframe, canvas, input, select, textarea, hr, .speaker-notes, .slide-footer, [hidden], [aria-hidden="true"], [role="presentation"], [data-fx-runtime], .fx-heatmap-legend, .fx-sankey-heads, .fx-avatar, .fx-swap-old.is-revealed',
    BLOCKS: 'div, p, ul, ol, li, table, figure, h1, h2, h3, h4, h5, h6, blockquote, section, article, aside, header, footer, nav, pre, img, video, audio, svg, figcaption, dl, button, .qr-code, [role="img"]',
    WRITTEN_NUMBER: '.fx-odometer.is-rolled > .fx-odometer-number, :is(.fx-waffle, .fx-gauge, .fx-timer).fx-live:not(.fx-first) :is(.fx-waffle-big, .fx-gauge-value, .timer-clock, .timer-clock *)',   // (parts a counting copy hides on screen: the slide's own end value is what is read)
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
            // (the written number of an odometer, waffle, gauge or timer stays hidden on screen behind its counting copy, but is read once its click has come)
            const own = element.matches(this.WRITTEN_NUMBER) ? null : getComputedStyle(element);
            const moving = own && element.getAnimations ? element.getAnimations() : [];   // (a part fading or coming into view right now counts as shown: its end state)
            hidden = !!own && (own.display === 'none' || (own.visibility === 'hidden' && !moving.some(run => run.transitionProperty === 'visibility')) || (own.opacity === '0' && !moving.length));
            if (!hidden && element.parentElement) hidden = notShown(element.parentElement);
          }
          memo.set(element, hidden);
        }
        return memo.get(element);
      };
      const cx = this.context({ headingTag: 'h3', hidden: live ? element => notShown(element) || !!element.closest(CUE_HELD_BACK) : null, thisDevice: true, linkAttrs: ' target="_blank" rel="noopener"', altCaption: true,
        backgroundUrl: name => { const url = String(assetUrl(name)); return /^(data:image\/|https?:|file:|blob:)/i.test(url) || /\.(png|jpe?g|gif|webp|svg|avif)$/i.test(url) ? url : ''; } });
      // (the reading window hides its stage, which every part inherits: lift that for the moment this reads, nothing is painted in between)
      const lifted = live && deck.classList.contains('is-reading-view') && !deck.classList.contains('rv-measure');
      if (lifted) deck.classList.add('rv-measure');
      try {
        const { title, html } = this.render(scene, cx);
        return { title: title || scene.getAttribute('data-title') || '', html, onSlide: !!title };
      } finally {
        if (lifted) deck.classList.remove('rv-measure');
      }
    },
    /** True when a part is left out of the reading: the skip list, or a part the context says is not shown. */
    skipped(element) { return !!element.closest(this.SKIP) || (!!this.cx.noHints && !!element.closest('.on-touch, .on-keys')) || (element.matches('.fx-notifications .fx-icon') && !element.querySelector('img')) || (!!this.cx.thisDevice && this.otherDeviceLine(element)) || !!(this.cx.hidden && this.cx.hidden(element)); },
    /** Only the line of this device is read, on any slide: the one for keys or the one for a finger. */
    otherDeviceLine(element) { const coarse = isTouchScreen(); return !!element.closest(coarse ? '.on-keys' : '.on-touch'); },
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
    /** The HTML of the child nodes of an element. */
    childrenHtml(element) { return Array.from(element.childNodes).map(node => this.nodeHtml(node)).join(''); },
    /** True when the element holds block parts (lists, paragraphs) and not just words. */
    hasBlocks(element) { return !!element.querySelector(this.BLOCKS) || (!!this.cx.hidden && this.linesOnScreen(element)); },
    /** Live slide: parts that the slide shows one under the other (a heading and its subline as two blocks, no loose words): read as lines too. */
    linesOnScreen(element) {
      const boxes = Array.from(element.children).filter(part => !this.skipped(part)).map(part => part.getBoundingClientRect());
      return boxes.length > 1 && boxes.every(box => box.width || box.height) && !Array.from(element.childNodes).some(node => node.nodeType === Node.TEXT_NODE && node.data.trim()) &&
        boxes.every((box, i) => i === 0 || box.top >= boxes[i - 1].bottom - 1);
    },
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
      const own = this.liveListHtml(element);
      if (own !== null) return own;
      const made = cx.effect ? cx.effect(element) : this.numbersEffectHtml(element);
      if (made !== null) return made;
      if (element.matches('.formula')) return '<p>' + (element.querySelector('math') || element).outerHTML + '</p>\n';   // (a formula: drawn as it is; a screen reader reads its MathML)
      if (element.getAttribute('role') === 'img' && element.getAttribute('aria-label')) return '<p>' + escapeHtml(element.getAttribute('aria-label')) + '</p>\n';   // (a drawing with words for screen readers: those words)
      if (tag === 'svg' || tag === 'SVG') return this.svgHtml(element);
      if (tag === 'FIGURE') return this.figureHtml(element);
      if (/^H[1-6]$/.test(tag)) return element === cx.title || !this.text(element) ? '' : '<' + cx.headingTag + '>' + this.inlineHtml(element) + '</' + cx.headingTag + '>\n';
      if (tag === 'UL' || tag === 'OL') {
        const mythList = !!element.querySelector(':scope > li[data-reveal-effect="strike"]') && Array.from(element.children).every(item => item.matches('li[data-reveal-effect="strike"], li[data-reveal-effect="pop"]'));   // (a list of crossed-out myths and their facts: said as such)
        const verdict = item => { const effect = item.getAttribute('data-reveal-effect'); return mythList && (effect === 'strike' || effect === 'pop') ? '<span class="sr-only" data-verdict="' + effect + '">(' + escapeHtml(ui(effect === 'strike' ? 'reading.myth' : 'reading.fact')) + ') </span>' : ''; };
        const items = Array.from(element.children).filter(item => item.tagName === 'LI' && !this.skipped(item)).map(item => ({ html: verdict(item) + (this.hasBlocks(item) ? this.childrenHtml(item) : this.inlineHtml(item)), sub: item.getAttribute('data-level') === '2' })).filter(item => item.html);
        const kind = tag === 'OL' ? 'ol' : 'ul';
        const lines = [];   // (sub-points, data-level="2": a list inside the point before them)
        items.forEach(item => { const last = lines[lines.length - 1]; if (item.sub && last) last.subs.push(item.html); else lines.push({ html: item.html, subs: [] }); });
        return lines.length ? '<' + kind + '>\n' + lines.map(line => '<li>' + line.html + (line.subs.length ? '<ul>' + line.subs.map(sub => '<li>' + sub + '</li>').join('') + '</ul>' : '') + '</li>').join('\n') + '\n</' + kind + '>\n' : '';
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
      if (this.hasBlocks(element)) return this.pairHtml(element) || this.childrenHtml(element);
      const inner = this.inlineHtml(element);
      if (!inner) return '';
      const target = element.getAttribute('data-goto'), anchors = this.cx.anchors;
      return '<p>' + (target && anchors.has(target) ? '<a href="#' + anchors.get(target) + '">' + inner + '</a>' : inner) + '</p>\n';
    },
    /** A short first part over the words it names (a stat's number and its label, a quiz letter and its answer): one line, the first part bold; '' for any other container. */
    pairHtml(element) {
      if (Array.from(element.childNodes).some(node => node.nodeType === Node.TEXT_NODE && node.data.trim())) return '';
      const badge = part => getComputedStyle(part).position === 'absolute';   // (a stamp or ribbon laid over the card: read last, never the bold lead)
      const icon = part => !this.text(part) && !part.querySelector('img, [role="img"], [aria-label]');   // (a card's icon: a drawing with no words)
      const parts = Array.from(element.children).filter(part => !this.skipped(part) && !part.matches('.image-placeholder') && !icon(part)).sort((a, b) => badge(a) - badge(b));   // (a picture's stand-in is no words)
      if (parts.length < 2 || !parts.every(part => /^(DIV|SPAN|B|STRONG|SMALL|EM|P)$/.test(part.tagName) && !/\bfx-/.test(part.className) && !part.querySelector(this.BLOCKS))) return '';
      const lines = parts.map(part => this.inlineHtml(part)), lead = this.text(parts[0]).length;
      if (lines.some(line => !line) || (lead > 12 && !(/^(B|STRONG)$/.test(parts[0].tagName) && lead <= 60))) return '';   // (a short lead, or a card's bold title)
      return '<p class="rv-pair"><b>' + lines[0] + '</b> ' + lines.slice(1).join(' ') + '</p>\n';
    },
    /** The words of an element with their bold, italics and links; two parts side by side get a space between them. */
    inlineHtml(element) {
      if (element.matches('.count-up[data-to]')) return escapeHtml(countUpText(element, parseFloat(element.dataset.to)));   // (a count-up reads as its end value, whatever the count shows now)
      if (element.matches('[data-split][aria-label]') && element.querySelector('.split-part')) return escapeHtml(element.getAttribute('aria-label').replace(/\s+/g, ' ').trim());   // (text by word or letter: its parts are hidden from readers, so read the whole text from its label)
      let html = '', afterElement = false, afterTag = '';
      element.childNodes.forEach(node => {
        if (node.nodeType === Node.TEXT_NODE) { html += escapeHtml(node.data); afterElement = false; return; }
        if (node.nodeType !== Node.ELEMENT_NODE || this.skipped(node) || node.tagName.toLowerCase() === 'svg') return;
        if (node.tagName === 'BR') { html += '<br>'; afterElement = false; return; }
        const inner = this.inlineHtml(node);
        if (!inner) return;
        if (node.tagName === 'SMALL' ? !this.isSign(node) : (afterElement && !(this.FORMATS.has(afterTag) && this.FORMATS.has(node.tagName)) && !node.matches('.fx-odometer-suffix'))) html += ' ';   // (an explanation in <small> is a word apart, also right after text: "$9 per month")
        const tag = node.tagName.toLowerCase();
        if (this.FORMATS.has(node.tagName)) html += '<' + tag + '>' + inner + '</' + tag + '>';
        else if (tag === 'a' && node.getAttribute('href')) html += this.linkHtml(node.getAttribute('href'), inner);
        else html += inner;
        afterElement = true;
        afterTag = node.tagName;
      });
      html = html.replace(/\s+/g, ' ').replace(/^(\s|<br>)+|(\s|<br>)+$/g, '');
      const own = element.getAttribute('lang');   // a part in a language of its own says so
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
    /** A table from rows of plain values: columns (the header; null = no header row, the first cells are the row headers), rows ([first cell (a row header), other cells]). */
    dataTableHtml(caption, columns, rows) {
      if (!rows.length) return '';
      return '<div class="rv-table"><table><caption>' + escapeHtml(caption) + '</caption>\n' + (columns ? '<thead>\n<tr>' + columns.map(column => '<th scope="col">' + escapeHtml(column) + '</th>').join('') + '</tr>\n</thead>\n' : '') + '<tbody>\n' +
        rows.map(row => '<tr><th scope="row">' + escapeHtml(row[0]) + '</th>' + row.slice(1).map(value => '<td>' + escapeHtml(this.minusText(value)) + '</td>').join('') + '</tr>').join('\n') + '\n</tbody>\n</table></div>\n';
    },
    /** A cell's number with a real minus sign (U+2212) in place of a hyphen before a digit. */
    minusText(value) { return String(value == null ? '' : value).replace(/(^|[\s(])[-\u2010\u2011\u2013](?=\s?[\d.,])/g, '$1\u2212'); },
    /** The donut, the funnel and the waterfall in the reading view (the reading version of the editor uses the same): null for any other element. */
    numbersEffectHtml(element) {
      if (element.matches('.fx-donut')) return this.donutHtml(element, ui('reading.donut'));
      if (element.matches('.fx-funnel')) return this.funnelHtml(element, ui('reading.funnel'));
      if (element.matches('.fx-waterfall')) return this.waterfallHtml(element, ui('reading.waterfall'));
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
          const at = /\bfx-at-(\d)\b/.exec(ghosts[index] ? ghosts[index].className : ''), lane = lanes[at ? Number(at[1]) : 0] || lanes[0];
          if (lane && this.text(card)) lane[1].push([this.text(card), []]);
        });
        return this.listHtml(lanes.filter(lane => lane[0] || lane[1].length));
      }
      if (element.matches('.fx-balance')) {
        const pans = Array.from(element.querySelectorAll(':scope > .bal-pan')).map(pan => {
          const items = Array.from(pan.querySelectorAll('.bal-item')).filter(item => !this.skipped(item)).map(item => this.text(item)).filter(Boolean).reverse();   // (the newest weight lies on top, as on the slide)
          return this.text(pan.querySelector('.bal-plate')) ? '<p>' + escapeHtml(ui('reading.labelThen', { label: this.text(pan.querySelector('.bal-plate')), words: items.join(', ') })) + '</p>\n' : '';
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
      return (axis('y') || axis('x') ? '<p>' + escapeHtml(ui('reading.matrixAxes', { y: axis('y'), x: axis('x') })) + '</p>\n' : '') + this.listHtml(lines);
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
      return (written ? '<p>' + escapeHtml(ui('reading.intervalRef', { value: this.minusText(written), label: label ? ' (' + label + ')' : '' })) + '</p>\n' : '') + this.listHtml(lines);
    },
    /** A bubble chart: each bubble with its three numbers named by the axes. */
    bubbleHtml(element) {
      const x = element.getAttribute('data-x') || ui('reading.bubbleX'), y = element.getAttribute('data-y') || ui('reading.bubbleY');
      return this.listHtml(Array.from(element.querySelectorAll(':scope > ul > li')).filter(item => !this.skipped(item)).map(item => {
        const numbers = this.text(item.querySelector('span')).split(/\s*[,;]\s*/);
        return [ui('reading.labelThen', { label: this.text(item.querySelector('b')), words: numbers.length >= 3 ? ui('reading.bubbleRow', { x, y, a: numbers[0], b: numbers[1], c: numbers[2] }) : numbers.join(', ') }), []];
      }));
    },
    /** A calendar heatmap: how many weeks, and where the busiest and the quietest day lie (the first of each). */
    heatmapHtml(element) {
      const levels = String(element.getAttribute('data-levels') || '').replace(/[^0-9]/g, '');
      if (!levels) return '';
      const digits = levels.split('').map(Number), most = digits.indexOf(Math.max(...digits)), least = digits.indexOf(Math.min(...digits));
      const where = at => ({ week: Math.floor(at / 7) + 1, day: at % 7 + 1 });
      return '<p>' + escapeHtml(ui('reading.heatmapSummary', { weeks: Math.ceil(digits.length / 7), mostWeek: where(most).week, mostDay: where(most).day, leastWeek: where(least).week, leastDay: where(least).day })) + '</p>\n';
    },
    /** A phone or laptop mock-up, a browser window: one line (its address) and the descriptions of any pictures put in it. */
    mockHtml(element) {
      const address = this.text(element.querySelector('.fx-url'));
      const pictures = Array.from(element.querySelectorAll('img[alt]')).filter(image => image.getAttribute('alt').trim() && !this.skipped(image)).map(image => this.pictureHtml(image)).join('');
      return '<p>' + escapeHtml(ui(element.matches('.fx-browser') ? (address ? 'reading.mockBrowser' : 'reading.mockBrowserBare') : 'reading.mockDevices', { address })) + '</p>\n' + pictures;
    },
    /** A live what-if: the slider's value and every measure with the number the slider gives now (the slide's own live read-outs). */
    whatIfHtml(element) {
      const wi = element._wi, label = part => this.text(part && part.querySelector(':scope > b'));
      const rows = [[label(element.querySelector('.wi-input')), wi.liveInput.textContent]].concat(wi.shown.filter(entry => !this.skipped(entry.entry.item)).map(entry => [label(entry.entry.item), entry.live.textContent]));
      return this.dataTableHtml(this.text(element.querySelector('.wi-chart figcaption')) || ui('reading.colValue'), null, rows.filter(row => row[0] && row[1]));   // (no header row: the slide's own labels say what each number is)
    },
    /** A waterfall: every bar with its change and the running total, in the deck's number marks with a real minus; the one computed total, as the chart shows it. */
    waterfallHtml(element, name) {
      const list = waterfallRows(element), grouped = list.some(row => parseWrittenNumber(chartText(row.item.querySelector('span'))).group);
      const number = value => (value < 0 ? '\u2212' : '') + chartNumberText(Math.abs(value), grouped ? 4 : 5);
      const rows = list.map(row => {
        const label = this.text(row.item.querySelector('b')), note = this.text(row.item.querySelector('em')), change = row.to - row.from;
        return [label, row.kind === 'start' || row.kind === 'total' ? number(row.to) : (change >= 0 ? '+' : '\u2212') + number(Math.abs(change)), number(row.to), note];
      });
      return this.dataTableHtml(name, [ui('reading.colItem'), ui('reading.colChange'), ui('reading.colRunning'), ui('reading.colNote')], rows);
    },
    /** A donut: each part with its number and share, then the total the ring shows in its middle. */
    donutHtml(element, name) {
      const items = Array.from(element.querySelectorAll('.fx-donut-data > li')).filter(item => !this.skipped(item)).map(item => ({ label: this.text(item.querySelector('b')), written: this.text(item.querySelector('span')) }));
      if (!items.length) return '';
      const parsed = items.map(item => parseWrittenNumber(item.written)), total = parsed.reduce((sum, number) => sum + Math.max(0, number.value), 0);
      const like = parsed.find(number => number.ok && (number.decimals || number.group)) || parsed[0];
      const decimals = Math.max(0, ...parsed.map(number => number.decimals));
      const totalText = formatWrittenNumber(total, { decimals, mark: like.mark, group: String(Math.floor(total)).length >= 5 ? like.group || (like.mark === ',' ? '.' : ',') : '' });
      const rows = items.map((item, index) => [item.label, item.written, parsed[index].value < 0 ? ui('chart.negativeNotShown') : this.shareText(parsed[index].value, total)]);
      return this.dataTableHtml(this.text(element.querySelector('.fx-donut-caption')) || name, [ui('reading.colItem'), ui('reading.colValue'), ui('reading.colShare')], rows.concat([[ui('reading.total'), totalText, total ? percentText(100) : '']]));
    },
    /** A funnel: each stage with its number, its share of the stage before (the badge on the slide) and of the first stage. */
    funnelHtml(element, name) {
      const rows = Array.from(element.querySelectorAll(':scope > ol > li, :scope > ul > li')).filter(item => !this.skipped(item)).map(item => [this.text(item.querySelector('b')), this.text(item.querySelector('span'))]);
      if (!rows.length) return '';
      const values = rows.map(row => effectNumber(row[1]));
      return this.dataTableHtml(name, [ui('reading.colStage'), ui('reading.colValue'), ui('reading.colOfPrevious'), ui('reading.colOfFirst')],
        rows.map((row, index) => row.concat([index ? this.shareText(values[index], values[index - 1]) : '', this.shareText(values[index], values[0])])));
    },
    /** The share of the total, one decimal at most, as the slides' language writes it ("56.5%", "56,5%" in Dutch, "56,5 %" in French). */
    shareText(value, total) { return total ? percentText(String(Math.round(value / total * 1000) / 10).replace('.', documentDecimalMark())) : ''; },
    /** One number with its label (waffle, gauge, odometer): a table of one row. */
    oneValueHtml(name, label, value) {
      if (!value) return '';
      return this.dataTableHtml(name, [ui('reading.colItem'), ui('reading.colValue')], [[label || name, value]]);
    },
    /** A chart (figure.chart): its rows as a table, under the kind of chart. */
    chartHtml(figure) {
      const allRows = chartRowsOf(figure), allSeries = chartSeriesOf(figure, allRows), many = allSeries.length > 1 && figure.getAttribute('data-chart') !== 'pie';
      const storyAt = many && this.cx.hidden && figure.hasAttribute('data-story') ? parseInt(figure.getAttribute('data-story-at'), 10) : NaN;   // (the live slide's story chart: only the columns its clicks have shown)
      const cut = storyAt >= 0 && storyAt < allSeries.length - 1 ? storyAt + 1 : 0;
      const series = cut ? allSeries.slice(0, cut) : allSeries, rows = cut ? allRows.map(row => Object.assign({}, row, { values: row.values.slice(0, cut) })) : allRows;
      const unit = chartUnitOf(figure, allRows);
      const kind = figure.getAttribute('data-chart') || 'bar';
      const kindName = ui({ line: 'chart.kindLine', pie: 'chart.kindPie', hbar: 'chart.kindBarsH', stacked: figure.getAttribute('data-stack') === 'percent' ? 'chart.kindStacked100' : 'chart.kindStacked', hstacked: 'chart.kindStackedH', area: 'chart.kindArea' }[kind] || (many ? 'chart.kindBar' : 'chart.kindBarOne'));
      const caption = this.text(figure.querySelector('figcaption')) || kindName;
      const total = rows.reduce((sum, row) => sum + Math.max(0, row.value), 0);   // (a pie leaves negative numbers out, like the chart)
      const valueHead = ui('reading.colValue') + (unit ? ' (' + unit + ')' : '');
      const setup = many && !cut ? chartMultiSetup(figure, rows, series, unit, kind) : null, notes = [];   // (the target and the comparison, in words; a story chart part shown has neither: they would name columns not yet shown)
      const totals = setup && /^h?stacked$/.test(kind) && setup.totals && !setup.percent ? chartStackTotals(setup) : null;   // (stacked bars: the sum each bar shows at its end)
      const mark = unit.trim(), inHead = many && mark ? ' (' + mark + ')' : '', bare = text => (inHead && String(text).endsWith(mark) ? String(text).slice(0, -mark.length).trim() : text);   // (several columns: the unit stands once in each header, not in every cell)
      const columns = [ui('reading.colItem')].concat(many ? series.map(item => item.name + inHead + (item.highlight ? ' (' + ui('reading.highlighted') + ')' : '')) : [valueHead]).concat(kind === 'pie' ? [ui('reading.colShare')] : []).concat(totals ? [ui('reading.total') + inHead] : []);
      if (setup && setup.target !== null) notes.push(chartTargetWords(figure, setup));
      if (setup && setup.compare >= 0 && setup.compare !== setup.lead) notes.push(ui('reading.chartCompare', { name: series[setup.lead].name, other: series[setup.compare].name, changes: rows.map((row, i) => row.label + ' ' + (setup.delta(i) || { text: '' }).text).join(', ') }));
      if (many && !cut && figure.hasAttribute('data-story')) notes.push(ui('reading.chartStory', { names: series.map(item => item.name).join(', ') }));   // (every column is one state: the table lists all of them)
      chartNotesOf(rows).filter(item => item.s < series.length).forEach(item => notes.push(ui('reading.chartNote', { where: rows[item.i].label + (many ? ', ' + series[item.s].name : ''), text: item.text })));
      return '<p class="effect">' + escapeHtml(ui('reading.effectLabel', { name: kindName })) + '</p>\n' +
        this.dataTableHtml(caption, columns, rows.map(row => [row.label + (!many && row.highlight ? ' (' + ui('reading.highlighted') + ')' : '')].concat(many ? row.values.map(value => bare(chartShown(value, unit))) : [row.valueText]).concat(kind === 'pie' ? [row.value < 0 ? ui('chart.negativeNotShown') : this.shareText(row.value, total)] : []).concat(totals ? [bare(totals[rows.indexOf(row)])] : [])).concat(cut ? [[ui('reading.chartMore')].concat(columns.slice(1).map(() => '\u2026'))] : [])) +
        notes.map(note => '<p>' + escapeHtml(note) + '</p>\n').join('');
    },
    /** Poll bars: answer, votes and share. */
    pollHtml(element, polls) {
      if (polls.some(poll => this.skipped(poll.querySelector('.poll-votes')))) return this.dataTableHtml(ui('reading.poll'), null, polls.map(poll => [this.text(poll.querySelector('.poll-label'))]));   // (the results wait for their click: only the answers)
      const rows = polls.map(poll => [this.text(poll.querySelector('.poll-label')), this.text(poll.querySelector('.poll-votes'))]).filter(row => row[0] || row[1]);
      const figures = pollFigures(rows.map(row => pollVotes(row[1])));   // (the live poll's own counting: same parser, rounding, share and winner)
      return this.dataTableHtml(ui('reading.poll'), [ui('reading.colAnswer'), ui('reading.colVotes'), ui('reading.colShare')],
        rows.map((row, index) => [row[0] + (figures.winners[index] ? ' (' + ui('reading.winner') + ')' : ''), row[1], percentText(String(figures.percents[index]).replace('.', documentDecimalMark()))]));
    },
  };

