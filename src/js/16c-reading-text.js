//@ Section 16c: readingText, one slide as reading text (the reading view and the editor's Save a reading version).
//@ uses: assetUrl, deck, stage, state, escapeHtml, ui, countUpText, cueAccess, CUE_HELD_BACK, mediaCaptions, slideText, uiHtml, englishHtml (from 02-state, 03-helpers, 04-texts, 05c-count-ups, 06-behaviours, 07-components-media, 04b-languages)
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
  /** One line from a lead and the small parts after it (`{ html, sign }` each): a sign such as % stays on the lead's number ("72%"), any other part is a word after it ("Mail 9 min ago"). */
  function joinedLine(lead, rest) {
    let head = lead, tail = '';
    rest.forEach(part => { if (part.sign && !tail) head += part.html; else tail += ' ' + part.html; });
    return '<p class="rv-line"><b>' + head + '</b>' + tail + '</p>\n';
  }
  /** The parts of a card read one after another: a space after a part that ends a sentence or clause, else a line break, so two lines never run together ("plan The clock"). */
  function joinedParts(lines) {
    return lines.reduce((html, line, i) => !i ? line : html + (/[.!?…:;,)\]»”’\x22]\s*$/.test(html.replace(/<[^>]*>/g, '')) ? ' ' : '<br>') + line, '');
  }
  const readingText = {
    SKIP: 'script, style, template, noscript, iframe, canvas, input, select, textarea, hr, .speaker-notes, .slide-footer, [hidden], [aria-hidden="true"]:not([data-phone-aria], #stage), [role="presentation"], [data-fx-runtime], .fx-heatmap-legend, .fx-sankey-heads, .fx-avatar, .fx-swap-old.is-revealed',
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
    skipped(element) { return !!element.closest(this.SKIP) || (!!this.cx.noHints && this.isHint(element)) || (element.matches('.fx-notifications .fx-icon') && !element.querySelector('img')) || (!!this.cx.thisDevice && this.otherDeviceLine(element)) || !!(this.cx.hidden && this.cx.hidden(element)) || this.isChapterNumber(element); },
    /** Round 310: the big "01" of a chapter slide (a .section-number of digits only right before its heading) is decoration, never read; a big number with a counter (.count-up) is content. */
    isChapterNumber(element) {
      const number = element.closest('.section-number');
      return !!number && !number.querySelector('.count-up') && /^\s*\d{1,3}\s*$/.test(number.textContent) && !!number.nextElementSibling && number.nextElementSibling.matches('h1, h2');
    },
    /** True for a key or touch hint left out of a reading without hints; a bold title made only of the two lines ("Press E" / "Tap ... and choose Edit") is the step's own words: the keys one is read (this device's, with `thisDevice`). */
    isHint(element) {
      const hint = element.closest('.on-touch, .on-keys');
      if (!hint) return false;
      const parent = hint.parentElement;
      if (!parent || !/^(b|strong)$/i.test(parent.localName) || [...parent.childNodes].some(node => node.nodeType === 3 && node.textContent.trim())) return true;
      return !this.cx.thisDevice && hint.matches('.on-touch');
    },
    /** Only the line of this device is read, on any slide: the one for keys or the one for a finger; a key-hint ("Hold Ctrl", a plain line that the slide shows to everyone) is no use to a finger. */
    otherDeviceLine(element) { const coarse = isTouchScreen(); return !!element.closest(coarse ? '.on-keys, .key-hint' : '.on-touch'); },
    /** The words of an element, spaces tidied (spaced: a word break between parts side by side and at a line break, for headings). */
    text(element, spaced) {
      if (!element) return '';
      if (!spaced) return element.textContent.replace(/\s+/g, ' ').trim() || countedMark(element);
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
      return '<figure class="background"><img src="' + escapeHtml(url) + '" alt="' + escapeHtml(alt) + '"><figcaption' + (alt ? '' : ' class="no-description"') + '>' + (alt ? uiHtml('reading.backgroundOf', { description: alt }) : englishHtml(ui('reading.backgroundNone'))) + '</figcaption></figure>\n';
    },
    /** An element with a background picture (a block): the picture as a figure, before its content. */
    elementHtml(element) { return this.backgroundHtml(element) + this.elementBody(element); },
    /** An element's reading by its kind (a poll, an effect, a chart, a drawing, a list, a table, a picture, a medium, a container). */
    elementBody(element) {
      const tag = element.tagName, cx = this.cx;
      if (element.matches('.fx-poll-list')) return this.markBlock(element, this.pollHtml(element, Array.from(element.querySelectorAll('.fx-poll'))), true);
      if (element.matches('figure.chart, .chart') && element.querySelector('table')) return this.markBlock(element, this.chartHtml(element), true);
      const own = this.liveListHtml(element);
      if (own !== null) return this.markBlock(element, own, true);
      const made = cx.effect ? cx.effect(element) : this.numbersEffectHtml(element);
      if (made !== null) return this.markBlock(element, made, true);
      if (element.matches('.formula')) return '<p>' + (element.querySelector('math') || element).outerHTML + '</p>\n';   // (a formula: drawn as it is; a screen reader reads its MathML)
      if (element.getAttribute('role') === 'img' && element.getAttribute('aria-label')) return '<p>' + escapeHtml(element.getAttribute('aria-label')) + '</p>\n';   // (a drawing with words for screen readers: those words)
      if (tag === 'svg' || tag === 'SVG') return this.svgHtml(element);
      if (tag === 'FIGURE') return this.figureHtml(element);
      if (/^H[1-6]$/.test(tag)) return element === cx.title || !this.text(element) ? '' : '<' + cx.headingTag + '>' + this.inlineHtml(element) + '</' + cx.headingTag + '>\n';
      if (tag === 'UL' || tag === 'OL') {
        const mythList = !!element.querySelector(':scope > li[data-reveal-effect="strike"]') && Array.from(element.children).every(item => item.matches('li[data-reveal-effect="strike"], li[data-reveal-effect="pop"]'));   // (a list of crossed-out myths and their facts: said as such)
        const verdict = item => { const effect = item.getAttribute('data-reveal-effect'); return mythList && (effect === 'strike' || effect === 'pop') ? '<span class="sr-only" data-verdict="' + effect + '">(' + escapeHtml(slideText(effect === 'strike' ? 'myth' : 'fact')) + ') </span>' : ''; };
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
        return link ? '<p>' + englishHtml(ui('reading.qr')) + ' ' + this.linkHtml(link, escapeHtml(link)) + '</p>\n' : '';
      }
      if (element.matches('.fx-code-body')) return '<pre>' + escapeHtml(Array.from(element.querySelectorAll('.code-line')).map(row => row.textContent.replace(/\n$/, '')).join('\n')) + '</pre>\n';   // (a code window: one line of code per row)
      if (tag === 'PRE') return '<pre>' + escapeHtml(element.textContent.replace(/^\n+|\s+$/g, '')) + '</pre>\n';
      if (tag === 'BLOCKQUOTE') return '<blockquote>\n' + this.blockHtml(element) + '</blockquote>\n';
      if (element.matches('.plan-card') && element.querySelector(':scope > .plan-ribbon')) return this.blockHtml(element).replace(/^<p>([^<]*)<\/p>\n(<h\d>)(.*?)(<\/h\d>)/, (all, ribbon, open, title, close) => open + title + ', ' + ribbon.charAt(0).toLowerCase() + ribbon.slice(1) + close);   // (a plan's ribbon, "Best choice", joins its name: "Team, best choice")
      return this.blockHtml(element);
    },
    /** `html` made from an element's words alone keeps no mark of their language: it gets the element's own, or (`deep`, a chart or a list effect) the first one inside it. */
    markBlock(element, html, deep) {
      const marked = element.matches('[lang]') ? element : deep ? element.querySelector('[lang]') : null;
      return marked && html ? '<div lang="' + escapeHtml(marked.getAttribute('lang')) + '">\n' + html + '</div>\n' : html;
    },
    /** A container: its parts one after another, or (only words inside) one paragraph (a link to its slide when it goes to one). */
    blockHtml(element) {
      if (this.hasBlocks(element)) return this.markBlock(element, this.pairHtml(element) || this.childrenHtml(element));
      const small = this.leadWithSmalls(element);
      if (small) return this.markBlock(element, joinedLine(small.lead, small.rest));
      const inner = this.inlineHtml(element);
      if (!inner) return '';
      const target = element.getAttribute('data-goto'), anchors = this.cx.anchors;
      return '<p>' + (target && anchors.has(target) ? '<a href="#' + anchors.get(target) + '">' + inner + '</a>' : inner) + '</p>\n';
    },
    /** A container of only a lead and small parts (no loose words): { lead, rest } as html for `joinedLine` ("Mail" and "9 min ago", "72" and "%"), or null for any other container. */
    leadWithSmalls(element) {
      if (Array.from(element.childNodes).some(node => node.nodeType === Node.TEXT_NODE && node.data.trim())) return null;
      const parts = Array.from(element.children).filter(part => !this.skipped(part));
      if (parts.length < 2 || !parts.slice(1).every(part => part.tagName === 'SMALL') || parts.some(part => !this.inlineHtml(part))) return null;
      return { lead: this.inlineHtml(parts[0]), rest: parts.slice(1).map(part => ({ html: this.inlineHtml(part), sign: this.isSign(part) })) };
    },
    /** A short first part over the words it names (a stat's number and its label, a quiz letter and its answer): one line, the first part bold; '' for any other container. */
    pairHtml(element) {
      if (Array.from(element.childNodes).some(node => node.nodeType === Node.TEXT_NODE && node.data.trim())) return '';
      const badge = part => getComputedStyle(part).position === 'absolute';   // (a stamp or ribbon laid over the card: read last, never the bold lead)
      const icon = part => !this.text(part) && !countedMark(part) && !part.querySelector('img, [role="img"], [aria-label]');   // (a card's icon: a drawing with no words)
      const parts = Array.from(element.children).filter(part => !this.skipped(part) && !part.matches('.image-placeholder') && !icon(part)).sort((a, b) => badge(a) - badge(b));   // (a picture's stand-in is no words)
      if (parts.length < 2 || !parts.every(part => /^(DIV|SPAN|B|STRONG|SMALL|EM|P)$/.test(part.tagName) && !/\bfx-/.test(part.className) && !part.querySelector(this.BLOCKS))) return '';
      const lines = parts.map(part => this.inlineHtml(part)), lead = this.text(parts[0]).length;
      if (lines.some(line => !line)) return '';
      if (parts.slice(1).every(part => part.tagName === 'SMALL')) return joinedLine(lines[0], parts.slice(1).map((part, i) => ({ html: lines[i + 1], sign: this.isSign(part) })));   // (small parts beside the lead are one line, as in leadWithSmalls)
      if ((lead > 12 && !(/^(B|STRONG)$/.test(parts[0].tagName) && lead <= 60))) return '';   // (a short lead, or a card's bold title)
      if (parts.length > 2 && /^(B|STRONG)$/.test(parts[1].tagName)) return '<p class="rv-pair"><b>' + lines[0] + '</b> <b class="rv-name">' + lines[1] + '</b> ' + joinedParts(lines.slice(2)) + '</p>\n';   // (a number, a bold name, then its words: the name gets its own line on a phone)
      return '<p class="rv-pair"><b>' + lines[0] + '</b> ' + joinedParts(lines.slice(1)) + '</p>\n';
    },
    /** The words of an element with their bold, italics and links; two parts side by side get a space between them. */
    inlineHtml(element) {
      if (!element.textContent.trim() && countedMark(element)) return escapeHtml(countedMark(element));   // (a quiz letter or agenda number the style sheet counts)
      if (element.matches('.count-up[data-to]') && Number.isFinite(parseFloat(element.dataset.to))) return escapeHtml(countUpText(element, parseFloat(element.dataset.to)));   // (a count-up reads as its end value, whatever the count shows now)
      if (element.matches('[data-split][aria-label]') && element.querySelector('.split-part')) return this.inLanguage(element, escapeHtml(element.getAttribute('aria-label').replace(/\s+/g, ' ').trim()));   // (text by word or letter: its parts are hidden from readers, so read the whole text from its label)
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
      return this.inLanguage(element, html);
    },
    /** `html` marked with the element's own language, when it has one. */
    inLanguage(element, html) {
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
      if (!url) { this.cx.gaps.add('picture'); return '<p>' + (alt ? uiHtml('reading.pictureMissing', { description: alt }) : englishHtml(ui('reading.pictureMissing', { description: ui('reading.noDescription') }))) + '</p>\n'; }
      const shown = caption || (alt ? (this.cx.altCaption ? escapeHtml(alt) : '') : '');
      return '<figure><img src="' + escapeHtml(url) + '" alt="' + escapeHtml(alt) + '"' + (image.getAttribute('lang') ? ' lang="' + escapeHtml(image.getAttribute('lang')) + '"' : '') + '>' +
        (shown ? '<figcaption>' + shown + '</figcaption>' : alt ? '' : '<figcaption class="no-description">' + englishHtml(ui('reading.noDescription')) + '</figcaption>') + '</figure>\n';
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
      return (described.length ? '<p class="drawing">' + uiHtml('reading.drawing', { description: described.join('. ') }) + '</p>\n' : '') +
        (drawn.length ? '<p class="drawing">' + uiHtml('reading.drawingWords', { words: drawn.join(', ') }) + '</p>\n' : '');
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
      return '<div class="transcript">\n<' + tag + '>' + englishHtml(ui('reading.transcript')) + '</' + tag + '>\n' +
        cues.map(cue => '<p><span class="time">' + time(cue.start) + '</span> ' + escapeHtml(cue.text).replace(/\n/g, '<br>') + '</p>').join('\n') + '\n</div>\n';
    },
