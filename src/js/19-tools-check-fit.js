//@ Section 19: editorTools methods for Check my slides, part 1: measuring, text that does not fit, Shrink to fit, Split slide.
//@ inside: const editorTools = { ... } (from 19-tools-style-picture)
//@ uses: editor, editorCanvas, showToast, stage, runSafely, escapeHtml, scenes, CONFIG, editorLanguages (from 17-editor-core-editor, 18-editor-canvas, 03c-interface, 02-state, 03-helpers, 01-config, 17-editor-languages)
//@ where: editor-only
    /* ---- ✓ Check my slides: loose ends, texts that do not fit or are hard to read, too many words, the talk length ----
       Each finding is [slide or null, element or null, text, fixes, kind]. The list shows one row per slide and kind
       (CHECK_KINDS, real problems first, example texts last) with a count; Go to selects its first element, a Fix
       button repairs all of that kind on the slide (one undo step). Fixes: shrink (Shrink to fit), split (Split slide),
       colour (the theme's text colour), alt (the Alt text field), remove (example texts). */
    /** The slides already measured (from the cache: { result, todo }) and those still to measure, as [slide, its HTML]. The cache keeps,
        per model slide, its HTML when measured and what was found; all of it goes when the theme, the custom CSS or the deck's
        settings change (a redraw of the panel then measures only the slides that changed). */
    cachedMeasures(scenes) {
      const result = new Map(), todo = [], environment = this.measureEnvironment();
      if (!this.measureCache || this.measureCache.environment !== environment) this.measureCache = { environment, slides: new WeakMap() };
      scenes.forEach(scene => {
        const html = scene.outerHTML, kept = this.measureCache.slides.get(scene);
        if (kept && kept.html === html && kept.found.every(([model]) => !model || scene.contains(model))) { if (kept.found.length) result.set(scene, kept.found); }
        else todo.push([scene, html]);
      });
      return { result, todo };
    },
    /** How many slides measureScenes lays out at once. */
    measureBatch: 8,
    /** Each slide drawn once, off screen, at full size (as the overflow warning of the status bar measures the slide on
        the canvas): per slide, its texts that do not fit and its texts that are hard to read, as [model element, text, fixes, kind].
        Measured measureBatch slides at a time, each in its own box with contain: strict: the page is laid out once per batch,
        not once per slide. */
    measureScenes(scenes) {
      const { result, todo } = this.cachedMeasures(scenes);
      if (!todo.length) return result;
      const cache = this.measureCache.slides, assets = editor.modelAssets(), boxes = [];
      try {
        for (let start = 0; start < todo.length; start += this.measureBatch) {
          const batch = [];
          todo.slice(start, start + this.measureBatch).forEach(([scene, html]) => runSafely('slide check', () => {
            const copy = editorCanvas.stillCopyOf(scene, assets);
            if (boxes.length <= batch.length) boxes.push(this.measureBox());
            boxes[batch.length].firstChild.replaceChildren(copy);
            batch.push([scene, html, copy]);
          }));
          boxes.slice(batch.length).forEach(box => box.firstChild.replaceChildren());
          batch.forEach(([, , copy]) => fitHeroTitles(copy));   // (a cover title as it shows when presenting; all writes first, then only reads)
          batch.forEach(([scene, html, copy]) => runSafely('slide check', () => {
            const found = this.measureCopy(copy, scene);
            if (found.length) result.set(scene, found);
            if (Array.from(copy.querySelectorAll('img')).every(image => image.complete)) cache.set(scene, { html, found });   // (a picture still loading: measured again next time)
          }));
        }
      } finally { boxes.forEach(box => box.remove()); }
      return result;
    },
    /** An off-screen box at the slide's full size that one slide's copy is measured in (its layout kept apart from the page's). */
    measureBox() {
      const box = document.createElement('div');
      box.className = 'editor-thumb still-slide';
      box.style.cssText = 'position: fixed; left: -20000px; top: 0; width: 1600px; height: 900px; --thumb-scale: 1; visibility: hidden; contain: strict;';
      box.innerHTML = '<div class="editor-thumb-stage"></div>';
      editor.element.appendChild(box);
      return box;
    },
    /** What Check my slides finds on one slide's copy (in its measuring box): [model element, text, fixes, kind] each. */
    measureCopy(copy, scene) {
      const found = [];
      const twin = element => this.modelTwinOf(element, copy, scene);
      const content = copy.querySelector(':scope > .content');
      // texts that do not fit their box or run off the slide (a freely placed one, or a block of the layout)
      Array.from(copy.querySelectorAll(':scope > .is-free, :scope > .content > *')).forEach(block => {
        const misfit = this.misfitOf(block);
        if (!misfit) return;
        const model = twin(block);
        const fixes = [this.shrinkAtMinimum(block) ? 'minimum' : 'shrink'].concat(this.splitListOf(model) ? ['split'] : []);   // ('minimum': nothing left to shrink, said in the row instead of a button)
        found.push([model, ui(misfit === 'box' ? 'editor.checkTextBox' : 'editor.checkTextOff'), model ? fixes : [], 'fit']);
      });
      // a cover title that stays too big at its smallest size (a very long title): it does not fit the room the slide leaves it
      copy.querySelectorAll('.hero h1').forEach(title => {
        const model = twin(title);
        if (heroTitleTooBig(title) && !found.some(([other]) => other && other === model)) found.push([model, ui('editor.checkCoverTitle'), [], 'fit']);
      });
      // anything else of the layout past an edge of the slide (a picture, a chart): as before, without a Fix
      if (content && !found.length) {
        const off = this.blockOffSlide(copy);
        if (off) found.push([twin(off), ui('editor.checkOverflow'), [], 'fit']);
      }
      const heavy = !found.length && this.topHeavyOf(copy);   // (round 256: content that ends high with empty room below; Centre in the free room)
      if (heavy) found.push([twin(content), ui('editor.checkTopHeavy', { percent: heavy }), ['centre'], 'heavy']);
      // a corner camera of the OBS window that lies over words or pictures (when the talk or the slide says where the camera is, or this browser has opened the OBS window)
      const talk = editor.model.getElementById('deck');
      if ((scene.hasAttribute('data-cam') || talk.hasAttribute('data-cam') || this.obsUsed()) && !copy.querySelector('.fx-webcam')) {
        const cam = cameraPlaceFor(talk, scene), slide = copy.getBoundingClientRect();
        const under = Array.from(copy.querySelectorAll('h1, h2, h3, p, li, td, th, blockquote, b, small, img, pre, h4, figcaption, figure.chart, video, .stat-value, .count-up')).find(element => {
          if (element.closest('.speaker-notes, [hidden]')) return false;
          const range = document.createRange();
          range.selectNodeContents(element);
          const rect = element.matches('img, video, figure.chart') ? element.getBoundingClientRect() : range.getBoundingClientRect();   // (the words, not the block's empty rest)
          return cameraCovers(cam, { x: rect.left - slide.left, y: rect.top - slide.top, width: rect.width, height: rect.height }, slide.width, slide.height);
        });
        if (under) found.push([twin(under), ui('editor.checkCamera'), [], 'camera']);
      }
      const overImagery = [];
      this.contrastProblems(copy, overImagery).forEach(({ element, ratio, need }, target) => {
        const words = this.textOf(element), model = twin(target);
        found.push([model, ui('editor.checkContrast', { text: words.length > 30 ? words.slice(0, 28) + '…' : words, ratio: ratio.toFixed(1), need }), model ? ['colour'] : [], 'contrast']);
      });
      // texts over a picture or a video: their contrast cannot be measured, so a quiet row asks you to look
      overImagery.forEach(element => {
        const words = this.textOf(element);
        found.push([twin(element), ui('editor.checkByEye', { text: words.length > 30 ? words.slice(0, 28) + '…' : words }), [], 'eye']);
      });
      return found;
    },
    /** A top-heavy slide (round 256): under a heading at its place (css 4), what follows it ends above CONFIG.editor.topHeavyShare of the slide's height.
        Its share in percent, or 0. Not counted: cover, closing and statement slides, a column that holds a freely placed part or is centred already. */
    topHeavyOf(copy) {
      const content = copy.querySelector(':scope > .content');
      if (!content || content.matches('.hero, .closing, .statement, .holds-free, .centre-room') || !content.querySelector(':scope > :is(.eyebrow, h2):first-child')
        || content.querySelector(':scope > :is(h1, .section-number, .quote, .break-timer)') || copy.querySelector(':scope > .is-free')) return 0;
      const blocks = Array.from(content.children).filter(block => !block.matches('.speaker-notes, style, script, template, .eyebrow, h2, .subtitle') && block.getClientRects().length && getComputedStyle(block).position !== 'absolute');
      if (!blocks.length) return 0;
      const slide = copy.getBoundingClientRect(), share = (Math.max(...blocks.map(block => block.getBoundingClientRect().bottom)) - slide.top) / slide.height;
      return share > 0 && share < CONFIG.editor.topHeavyShare ? Math.round(share * 100) : 0;
    },
    /** True once this browser has opened the OBS window: its camera then has a default place. */
    obsUsed() { try { return !!localStorage.getItem(DECK_ID + '-deck.obsWindow'); } catch (e) { return false; } },
    /** What every slide's measurement depends on besides its own HTML: theme, custom CSS, deck settings, interface and slide language, and the files (name, length and end of each: cheap). */
    measureEnvironment() {
      const deckElement = editor.model.getElementById('deck'), custom = editor.model.getElementById('deckCustomCss');
      const assets = editor.modelAssets(), files = Object.keys(assets).map(name => name + ':' + assets[name].length + ':' + assets[name].substr(assets[name].length >> 1, 16) + assets[name].slice(-16)).join(' ');
      return [editorLanguages.code(), editorLanguages.originalCode(), files, document.documentElement.getAttribute('style'), document.documentElement.className, custom ? custom.textContent : '',
        deckElement ? Array.from(deckElement.attributes).map(attribute => attribute.name + '=' + attribute.value).join(' ') : '', ui('editor.checkTextBox'), this.obsUsed && this.obsUsed()].join('\n');
    },
    /** The model's element at the same place as an element of a slide's copy (null when the copy differs there). */
    modelTwinOf(element, copy, modelScene) {
      const path = [];
      for (let node = element; node && node !== copy; node = node.parentElement) path.unshift(Array.prototype.indexOf.call(node.parentElement.children, node));
      let twin = modelScene;
      for (const index of path) twin = twin && twin.children[index];
      return twin && twin !== modelScene && twin.tagName === element.tagName ? twin : null;
    },
    /** The first block of a slide's layout column that reaches past one of its four edges (a picture, a chart, a table), or null. */
    blockOffSlide(scene) { return this.blocksOffSlide(scene)[0] || null; },
    /** All blocks of the layout column past an edge of the slide. */
    blocksOffSlide(scene) {
      const content = scene && scene.querySelector(':scope > .content');
      if (!content) return [];
      const slide = scene.getBoundingClientRect(), slack = 2 * slide.width / CONFIG.stage.width;
      const off = rect => rect.bottom > slide.bottom + slack || rect.right > slide.right + slack || rect.top < slide.top - slack || rect.left < slide.left - slack;
      return Array.from(content.children).filter(block => !block.matches('.speaker-notes') && block.getClientRects().length && off(block.getBoundingClientRect()));
    },
    /** Whether a text inside the block is cut by a part that hides its overflow (a diagram's label in a small box), or runs
        past the edge of a part with a visible frame (a card's words over the card below or beside it).
        Not counted: screen-reader text (clipped to nothing), a deliberate ellipsis or line clamp, parts that are hidden from view,
        and text placed on purpose outside a frame (positioned). */
    textCutIn(block) {
      let slack = 0;
      // (the cheap tests first: only a part that hides its overflow or draws a frame can show it, and each size read costs more than a style read)
      return Array.from(block.querySelectorAll('*')).concat(block).some(box => {
        if (box.closest('[aria-hidden="true"], [data-fx-runtime], .speaker-notes, [hidden], ' + this.SCROLLS_ON_PURPOSE)) return false;   // (a code window scrolls its lines on purpose)
        const style = getComputedStyle(box), hides = /hidden|clip/.test(style.overflowX + style.overflowY);
        if (hides ? style.textOverflow === 'ellipsis' || (style.webkitLineClamp && style.webkitLineClamp !== 'none') || /inset\(50%/.test(style.clipPath) : !this.drawsFrame(style)) return false;
        if (box.clientWidth < 4 || box.clientHeight < 4 || (box.scrollHeight <= box.clientHeight + 2 && box.scrollWidth <= box.clientWidth + 2)) return false;
        slack = slack || 2 * block.closest('section.scene').getBoundingClientRect().width / CONFIG.stage.width;
        const area = box.getBoundingClientRect(), walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT), range = document.createRange();
        const edge = hides ? slack : 6 * slack;   // (a frame: a letter's tail past its padding is no problem, words over the next card are)
        while (walker.nextNode()) {
          if (!walker.currentNode.nodeValue.trim() || (!hides && /absolute|fixed/.test(getComputedStyle(walker.currentNode.parentElement).position))) continue;
          range.selectNodeContents(walker.currentNode);
          const rect = range.getBoundingClientRect();
          if (rect.width && (rect.bottom > area.bottom + edge || rect.right > area.right + edge || rect.top < area.top - edge || rect.left < area.left - edge)) return true;
        }
        return false;
      });
    },
    /** True for a part people see as a box: a background colour or a border of its own (not a drawn line, a gradient). */
    drawsFrame(style) {
      return !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(style.backgroundColor) || ['Top', 'Right', 'Bottom', 'Left'].some(side => parseFloat(style['border' + side + 'Width']) > 0);
    },
    /** Code diffs and terminals that scroll their lines on purpose: never "does not fit". */
    SCROLLS_ON_PURPOSE: '.fx-code-diff, .fx-terminal',
    /** Every code window (the editor offers no Bold or Accent inside them). */
    CODE_WINDOWS: '.fx-code-diff, .fx-terminal, .fx-code',
    /** Whether a block's text does not fit: 'box' (more text than its own height holds), 'off' (it runs off the slide) or ''. */
    misfitOf(block) {
      const scene = block && block.closest('section.scene');
      if (!scene || block.matches('.speaker-notes, img, video, svg, .image-frame, .video-frame, .shape, .icon-badge, .qr-code, .chart, [data-no-edit]') || block.closest(this.SCROLLS_ON_PURPOSE)) return '';
      if (!block.getClientRects().length || !this.textOf(block)) return '';
      const ownHeight = editorCanvas.isFree(block) && editorCanvas.freeValue(block, '--h') > 0;
      if (ownHeight && block.clientHeight && (block.scrollHeight > block.clientHeight + 2 || block.scrollWidth > block.clientWidth + 2)) return 'box';
      if (this.textCutIn(block)) return 'box';
      const slide = scene.getBoundingClientRect(), rect = block.getBoundingClientRect(), slack = 2 * slide.width / CONFIG.stage.width;
      // (all four edges: a text moved up or to the left runs off the slide too)
      return rect.bottom > slide.bottom + slack || rect.right > slide.right + slack || rect.top < slide.top - slack || rect.left < slide.left - slack ? 'off' : '';
    },
    /** The block whose text size Shrink to fit changes: the freely placed element, or the block of the layout that holds it. */
    fitBlockOf(element) {
      const scene = element && element.closest('section.scene');
      if (!scene || element === scene) return null;
      const free = element.closest('.is-free');
      if (free && scene.contains(free)) return free;
      for (let node = element; node && node !== scene; node = node.parentElement) if (node.parentElement && node.parentElement.matches('.content') && node.parentElement.parentElement === scene) return node;
      return element;
    },
    /** True when the selected element's text does not fit (the Element tab shows Text does not fit then). */
    selectionMisfits(element) {
      const block = this.fitBlockOf(element);
      return !!block && !!this.misfitOf(block);
    },
    /** Text does not fit (Element tab, under Text): Shrink to fit, and Split slide when the text is a list. */
    fitWarningHtml(element) {
      if (!runSafely('text fit', () => this.selectionMisfits(element))) return '';
      const atHalf = runSafely('text fit', () => this.shrinkAtMinimum(this.fitBlockOf(element)));   // (at half size already: the note instead of the Shrink button)
      return '<div class="editor-fit-warning"><p><b>' + escapeHtml(ui('editor.fitWarning')) + '.</b> ' + escapeHtml(ui('editor.fitWarningNote')) + '</p>' +
        (atHalf ? '<p class="editor-note">' + escapeHtml(ui('editor.checkAtHalf')) + '</p>' : '') + '<div class="editor-buttons">' +
        (atHalf ? '' : '<button data-action="shrink-to-fit" data-ui="editor.shrinkToFit" data-ui-title="editor.shrinkToFitTooltip"></button>') +
        (this.splitListOf(element) ? '<button data-action="split-slide" data-ui="editor.splitSlide" data-ui-title="editor.splitSlideTooltip"></button>' : '') + '</div></div>';
    },
    /** The list that Split slide divides: the block's only list (or the one the element is in), with two or more points. */
    splitListOf(element) {
      const block = this.fitBlockOf(element) || element;
      if (!block) return null;
      const lists = block.matches('ul, ol') ? [block] : Array.from(block.querySelectorAll('ul, ol'));
      const around = element.closest('ul, ol');
      const list = lists.length === 1 ? lists[0] : around && block.contains(around) ? around : null;
      if (!list || list.closest('[class*="fx-"], [data-no-edit], .speaker-notes') || list.hidden) return null;
      const items = Array.from(list.children);
      return items.length >= 2 && items.every(item => item.matches('li')) ? list : null;
    },
    /** The elements whose text size Shrink to fit writes: the block itself, or its parts when their size does not follow
        the block's (a big list's points have a size of their own, 2.9rem). */
    sizeTargetsOf(block) {
      const holder = editorCanvas.sizeHolderOf(block);
      const probe = Array.from(holder.querySelectorAll('*')).find(node => Array.from(node.childNodes).some(child => child.nodeType === Node.TEXT_NODE && child.nodeValue.trim()));
      if (!probe) return [holder];
      const style = holder.getAttribute('style'), px = parseFloat(getComputedStyle(probe).fontSize);
      holder.style.fontSize = (parseFloat(getComputedStyle(holder).fontSize) * 2) + 'px';   // (only to see whether its text follows)
      const follows = parseFloat(getComputedStyle(probe).fontSize) !== px;
      if (style === null) holder.removeAttribute('style'); else holder.setAttribute('style', style);
      const parts = Array.from(holder.children).filter(child => this.textOf(child) && !child.matches('.speaker-notes'));
      const chosen = parts.some(part => part.hasAttribute('data-text-size'));   // (a point with a size chosen of its own stays the target, also once its text follows the list)
      return (follows && !chosen) || !parts.length ? [holder] : parts;
    },
    /** The sizes the block's texts are shown at (their computed font sizes in px, joined), to see whether a change did anything. */
    shownSizesOf(block) {
      return [block, ...block.querySelectorAll('*')].filter(node => Array.from(node.childNodes).some(child => child.nodeType === Node.TEXT_NODE && child.nodeValue.trim()))
        .map(node => getComputedStyle(node).fontSize).join(' ');
    },
    /** The text size as Shrink to fit writes it: in % of each one's designed size, through the Text size field's
        writeTextSize (100 = no size of its own); Keep fitting's data-fit-text stays as it was (writeTextSize would take
        it as the chosen size). `most`: per element, the size it never goes above. */
    writeFitSize(elements, percent, most) {
      elements.forEach((element, index) => {
        const fitting = element.getAttribute('data-fit-text'), size = most ? Math.min(percent, most[index]) : percent;
        writeTextSize(element, size === 100 ? '' : size + '%');
        if (fitting !== null) element.setAttribute('data-fit-text', fitting);
        if (!element.getAttribute('style')) element.removeAttribute('style');
      });
    },
    /** The largest size (in % of their designed size) between half of `designed` (or `floor`) and `designed` at which
        fits() is true: { size, fits }; when even that smallest size does not fit, it with fits false. Leaves that size written. */
    largestFitting(elements, designed, fits, floor, most) {
      const tryAt = percent => { this.writeFitSize(elements, percent, most); return fits(); };
      if (tryAt(designed)) return { size: designed, fits: true };
      let low = Math.max(1, floor || Math.ceil(designed / 2)), high = designed;
      if (!tryAt(low)) return { size: low, fits: false };
      while (high - low > 1) { const middle = Math.floor((low + high) / 2); if (tryAt(middle)) low = middle; else high = middle; }
      this.writeFitSize(elements, low, most);
      return { size: low, fits: true };
    },
    /** The size Shrink to fit starts from, in % of the designed size: the largest of the texts' sizes (100 when none has its own). */
    shrinkSizeOf(targets) {
      return Math.max(...targets.map(element => parseFloat(textSizeOf(element)) || 100));
    },
    /** The smallest size Shrink to fit goes to: half the designed size (half of a larger size the person chose). */
    shrinkFloorOf(current) {
      return Math.ceil(Math.max(current, 100) / 2);
    },
    /** Remembers the size attributes of the elements; the function it returns puts them back (a size is only tried). */
    sizeAttributesOf(elements) {
      const before = elements.map(element => ['style', 'data-text-size', 'data-fit-text'].map(name => [name, element.getAttribute(name)]));
      return () => elements.forEach((element, index) => before[index].forEach(([name, value]) => { if (value === null) element.removeAttribute(name); else element.setAttribute(name, value); }));
    },
    /** True when Shrink to fit can do no more for a block: its text is at half size already, or a smaller size would not
        show (the texts have sizes that do not follow): Check my slides then offers no Shrink button. */
    shrinkAtMinimum(block) {
      const targets = this.sizeTargetsOf(block);
      const current = this.shrinkSizeOf(targets), floor = this.shrinkFloorOf(current);
      if (current <= floor) return true;
      const restore = this.sizeAttributesOf(targets), shown = this.shownSizesOf(block);
      this.writeFitSize(targets, floor, targets.map(element => parseFloat(textSizeOf(element)) || 100));
      const unchanged = this.shownSizesOf(block) === shown;
      restore();
      return unchanged;
    },
    /** Shrink to fit (Element tab, Check my slides, Ctrl+K): the selected text smaller until it fits its box and the
        slide, down to half its size; one undo step. Returns 'fits' (it did already), 'done', 'short' (even half does not
        fit), 'minimum' (it was at half size already) or null (nothing to do); `quiet`: no message (Shrink all says it once for all). */
    shrinkToFit(quiet) {
      const block = this.fitBlockOf(editorCanvas.selected);
      if (!block || !this.textOf(block)) return null;
      if (editorLayers.refuses([block])) return null;
      const scene = block.closest('section.scene');
      const offSlide = () => (editorCanvas.isFree(block) ? [] : this.blocksOffSlide(scene));
      let stuck = new Set();   // (other blocks that stay off the slide even at the smallest size: shrinking this one cannot help them)
      const fits = () => !this.misfitOf(block) && offSlide().every(other => other !== block && stuck.has(other));
      if (fits()) { if (!quiet) showToast(ui('editor.shrinkFits')); return 'fits'; }
      const targets = this.sizeTargetsOf(block);
      const current = this.shrinkSizeOf(targets), floor = this.shrinkFloorOf(current);
      if (current <= floor) { if (!quiet) showToast(ui('editor.checkAtHalf')); return 'minimum'; }   // (half size already: nothing smaller to try)
      const restore = this.sizeAttributesOf(targets), shownBefore = this.shownSizesOf(block);
      const own = targets.map(element => parseFloat(textSizeOf(element)) || 100);   // (no text grows past its own size)
      this.writeFitSize(targets, floor, own);
      stuck = new Set(offSlide().filter(other => other !== block));
      restore();
      if (fits()) { if (!quiet) showToast(ui('editor.shrinkFits')); return 'fits'; }
      const best = this.largestFitting(targets, current, fits, floor, own);
      const smaller = this.shownSizesOf(block) !== shownBefore;   // (a step that shows no difference is not recorded)
      restore();   // (only measured so far)
      if (!smaller) { if (!quiet) showToast(ui('editor.checkAtHalf')); return 'minimum'; }
      editor.nextLabel = ui('editor.shrinkToFit');
      try {
        editorCanvas.change(() => this.writeFitSize(targets, best.size, own));
      } finally { editor.nextLabel = null; }
      if (!quiet) showToast(best.fits ? ui('editor.shrinkDone', { size: best.size + '%' }) : ui('editor.shrinkNotEnough'));
      return best.fits ? 'done' : 'short';
    },
    /** Keep fitting that only shrinks (data-fit-text="shrink", new text boxes): the size chosen for it ("shrink 150%",
        else 100%), smaller when its text does not fit its box, down to half. True when its size changed. */
    refitShrinking(element) {
      if (!element.getClientRects().length || !element.clientHeight) return false;
      const cap = parseFloat((element.getAttribute('data-fit-text') || '').split(' ')[1]) || 100;
      const sizeBefore = element.style.fontSize;
      this.largestFitting([element], cap, () => element.scrollHeight <= element.clientHeight + 1 && element.scrollWidth <= element.clientWidth + 1);
      return element.style.fontSize !== sizeBefore;
    },
    /** A slide made from another leaves the original's comments and narration behind; what moved to it keeps its comments. */
    dropCopiedMarks(scene, moved) {
      const marks = ['data-rid', 'data-editor-note', 'data-editor-note-done', 'data-review-ids'];
      const kept = moved.flatMap(part => [part, ...part.querySelectorAll('*')]).map(element => [element, marks.map(name => [name, element.getAttribute(name)])]);
      editor.dropOwnMarks(scene);
      kept.forEach(([element, values]) => values.forEach(([name, value]) => { if (value !== null) element.setAttribute(name, value); }));
    },
    /** Puts the part mark " (1/2)" after a heading's or title's translations too. */
    markTranslations(element, mark) {
      this.translationAttributesOf(element).filter(attribute => attribute.name !== 'data-tr-orig' && attribute.value.trim())
        .forEach(attribute => element.setAttribute(attribute.name, attribute.value.replace(/\s*\(\d+\/\d+\)(?=\s*(?:<\/[^>]*>\s*)*$)/, '').replace(/\s+$/, '') + mark));
    },
    /** Split slide: the second half of the list's points go to a copy of the slide right after it; both titles get
        "(1/2)" and "(2/2)", the planned time is shared. One undo step. True when the slide was split. */
    splitSlide() {
      const list = this.splitListOf(editorCanvas.selected);
      if (!list) { showToast(ui('editor.splitNoList')); return false; }
      if (editorLayers.refusesRemoval([list])) return false;
      editorCanvas.finishTyping();
      editor.nextLabel = ui('editor.splitSlide');
      try {
        editor.edit(() => {
          list.setAttribute('data-split-list', '');   // (found again in the model and in the copy, then taken away)
          editorCanvas.writeBack();
          list.removeAttribute('data-split-list');
          const first = editor.selected, second = editor.insertSlide(first, first);
          const seconds = parseInt(first.getAttribute('data-estimate'), 10) || 0;
          editorTalkView.joinWith(first, [second]);
          [first, second].forEach((scene, part) => {
            const target = scene.querySelector('[data-split-list]');
            if (!target) return;
            target.removeAttribute('data-split-list');
            const items = Array.from(target.children), half = Math.ceil(items.length / 2);
            items.forEach((item, index) => {
              if (part === 0 ? index < half : index >= half) return;
              const gap = item.previousSibling;
              if (gap && gap.nodeType === Node.TEXT_NODE && !gap.nodeValue.trim()) gap.remove();
              item.remove();
            });
            if (part === 1) this.dropCopiedMarks(scene, Array.from(target.children));
            const mark = ' (' + (part + 1) + '/2)', strip = text => text.replace(/\s*\(\d+\/\d+\)\s*$/, '');
            const title = strip((scene.getAttribute('data-title') || '').trim());
            if (title) { scene.setAttribute('data-title', title + mark); this.markTranslations(scene, mark); }
            const heading = scene.querySelector('h1, h2');
            if (heading) {
              const texts = [], walker = editor.model.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
              while (walker.nextNode()) if (walker.currentNode.nodeValue.trim()) texts.push(walker.currentNode);
              const last = texts[texts.length - 1];
              if (last) {
                last.nodeValue = strip(last.nodeValue.replace(/\s+$/, '')) + mark;
                [heading, ...heading.querySelectorAll('*')].filter(part => part.contains(last)).forEach(part => this.markTranslations(part, mark));
              }
            }
            if (seconds) scene.setAttribute('data-estimate', String(part === 0 ? Math.ceil(seconds / 2) : Math.floor(seconds / 2)));
            this.closeClickGaps(scene);   // (points that came in on clicks 4 to 6 come in on clicks 1 to 3 there)
            editor.changed(scene);
          });
        }, { render: false });
      } finally { editor.nextLabel = null; }
      editor.renderAll();
      editor.undoToast(ui('editor.splitDone'));
      return true;
    },
    /** Put it on a new slide: a block that made the slide too full goes to a copy of the slide right after it, which keeps
        only the heading and that block (only the block itself when it sits in a group); the new slide opens. One undo step. */
    moveToNewSlide(block, quiet) {   // (`quiet`: a chart that moved is selected, its numbers do not open)
      if (!block.closest('.content > *') || editorLayers.refusesRemoval([block])) return;
      editorCanvas.finishTyping();
      editor.nextLabel = ui('cmd.overflowNewSlide');
      let second = null;
      const joined = !editor.oneStep;   // (example points that go on leaving the first slide are in the same step: Undo takes all back)
      if (joined) editor.oneStep = { recorded: false };
      try {
        editor.edit(() => {
          block.setAttribute('data-move-block', '');   // (found again in the model and in the copy, then taken away)
          editorCanvas.writeBack();
          block.removeAttribute('data-move-block');
          const first = editor.selected;
          const plain = first.querySelector(':scope > .content h1') && editor.templateScenes().find(layout => layout.getAttribute('data-name') === 'template-title-bullets');   // (a title slide's overflow starts from Title and bullet points, not from a second title slide)
          second = editor.insertSlide(plain || first, first);
          const list = plain && second.querySelector(':scope > .content > ul.big-list'), carried = first.querySelector('[data-move-block]');
          if (list && carried) list.replaceWith(carried.cloneNode(true));
          first.querySelectorAll('[data-move-block]').forEach(moved => moved.remove());
          second.querySelectorAll(':scope > .content > *').forEach(child => {
            const moved = child.matches('[data-move-block]') ? child : child.querySelector('[data-move-block]');
            const heading = child.matches('h1, h2') || child.querySelector('h1, h2');
            if (moved && moved !== child) child.after(moved);   // (out of its group, which stays on the first slide)
            if (moved !== child && !heading) child.remove();
          });
          const carriedOver = Array.from(second.querySelectorAll('[data-move-block]'));
          carriedOver.forEach(moved => moved.removeAttribute('data-move-block'));
          this.dropCopiedMarks(second, carriedOver);
          second.querySelectorAll(':scope > .speaker-notes').forEach(notes => { notes.innerHTML = ''; });   // (the notes stay with the slide they were written for)
          editorTalkView.joinWith(first, [second]);
          [first, second].forEach(scene => { this.closeClickGaps(scene); editor.changed(scene); });
        }, { render: false });
        editor.nextLabel = null;
        editor.select(second);
      } finally { editor.nextLabel = null; if (joined) editor.oneStep = null; }
      requestAnimationFrame(() => requestAnimationFrame(() => runSafely('numbers at once', () => {   // (a chart that moved: its numbers open right away)
        const data = editorCanvas.scene && second && editorCanvas.scene.dataset.name === second.getAttribute('data-name') && editorCanvas.scene.querySelector(':scope > .content .chart');
        if (data && block.matches('.chart')) { if (quiet) editorCanvas.selectElement(data); else editorCanvas.openNumbers(data); }
      })));
      requestAnimationFrame(() => requestAnimationFrame(() => {   // (the new slide shows in the slide list, with a short pulse)
        const line = editor.element && editor.element.querySelector('.editor-slide-list > li.is-selected');
        if (!line) return;
        line.scrollIntoView({ block: 'nearest' });
        line.classList.add('is-new-pulse');
        setTimeout(() => line.classList.remove('is-new-pulse'), 1400);
      }));
    },
