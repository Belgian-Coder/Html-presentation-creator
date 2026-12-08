//@ Section 18: editorCanvas methods for scrolling, fitting, typing, inserting blocks and pictures, second half of 18-editor-canvas.
//@ inside: const editorCanvas = { ... } (from 18-editor-canvas)
//@ uses: editor, editorTools, runSafely, stage, CONFIG, editorLanguages, resolveAssets, editorLayers, parseCountUpValue, setCountUpValue, WORD_HEADS (from 07-cover-title, 14-texts, 17-editor-core, 19-tools-animations, 03-helpers, 02-state, 01-config, 17-editor-languages)
//@ where: editor-only
    /** Scrolls the zoomed canvas (only the canvas, never the slide inside it) so the selection is in view. */
    scrollToSelection() {
      const area = this.stageElement.closest('.editor-canvas-scroll');
      const view = area.getBoundingClientRect(), box = this.selected.getBoundingClientRect();
      const margin = 16;
      const along = (start, end, viewStart, viewSize) => {   // how far to scroll: 0 when it is in view already
        if (start < viewStart + margin) return start - viewStart - margin;
        if (end > viewStart + viewSize - margin) return Math.min(end - viewStart - viewSize + margin, start - viewStart - margin);
        return 0;
      };
      area.scrollLeft += along(box.left, box.right, view.left, area.clientWidth);
      area.scrollTop += along(box.top, box.bottom, view.top, area.clientHeight);
    },
    /** Scales the slide to fit the canvas area (at the zoom chosen). */
    fit() {
      const box = this.stageElement.parentElement;
      const area = this.stageElement.closest('.editor-canvas-scroll');   // its outer size: the scroll bars of a zoomed slide do not count
      const scale = Math.min((area.offsetWidth - 32) / CONFIG.stage.width, (area.offsetHeight - 32) / CONFIG.stage.height);
      this.scale = Math.max(.1, scale) * this.zoom;
      box.style.width = CONFIG.stage.width * this.scale + 'px';
      box.style.height = CONFIG.stage.height * this.scale + 'px';
      this.stageElement.style.transform = 'scale(' + this.scale + ')';
      this.stageElement.style.setProperty('--editor-scale', this.scale);   // handles and readouts keep their size on screen (css/13)
      if (editorLayers.transitionPreview) editorLayers.transitionPreview.stage.style.transform = this.stageElement.style.transform;   // section 20
      editorTools.showZoom();
      this.drawSelection();
      editorCommands.placeTextBar();   // zoomed: the text bar stays above its words
    },
    /** Texts you can type in: elements with their own text and only inline formatting inside. */
    /** ⏭ After the one before: its own animation starts when the last one before it (on the slide, coming with the slide)
        has ended, as "After previous" in PowerPoint. Its Delay field gets that time (one undo step). */
    startAfterPrevious(element) {
      if (!element || !this.scene) return;
      let end = 0;
      Array.from(this.scene.querySelectorAll('.reveal, [data-animation]')).forEach(other => {
        if (other === element || other.contains(element) || element.contains(other)) return;
        if (!(other.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING)) return;   // only what comes before it
        if (other.hasAttribute('data-reveal-step') || other.closest('[data-reveal-step]')) return;   // (on a click: not with the slide)
        const own = editor.animations()[other.getAttribute('data-animation')];
        if (own && own.trigger === 'click') return;
        const timing = editorTools.timingOf(other, 'slide');
        if (Number.isFinite(timing.start + timing.length)) end = Math.max(end, timing.start + timing.length);
      });
      if (!end) { showToast(ui('editor.animNothingBefore')); return; }
      editorCommands.applySetting('element', 'data-anim-field', 'delay', String(Math.round(end / 50) * 50));
      showToast(ui('editor.animAfterPreviousDone', { seconds: (Math.round(end / 50) * 50 / 1000).toFixed(2).replace(/0$/, '') }));
    },
    /** The picture's alt text: its file name without the ending (the person can describe it better later). */
    altOfFile(file) {
      const name = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();
      return /^(?:(?:image|images|img|dsc|dscn|pxl|photo|picture|scan|untitled|unnamed|download)[\s\d()]*|(?:img \d+ wa\d+|whatsapp image|image from \w+|untitled design|screen ?shot|schermafbeelding|bildschirmfoto|capture d.?écran|captura de pantalla)\b.*|[\s\d()]*)$/i.test(name) ? '' : name;   // (a camera or screenshot name says nothing: empty, so the check asks for a description)
    },
    /** True when the picture's alt is empty or was made from the name of its file (the asset is named slide-file). */
    altIsFileName(image) {
      const alt = (image.getAttribute('alt') || '').trim(), base = (image.getAttribute('data-asset') || '').replace(/^img\//, '').replace(/\.[^.]+$/, '');
      const made = fileSlug((editor.selected ? editor.selected.getAttribute('data-name') : '') + '-' + alt);
      return !alt || base === made || new RegExp('^' + made + '-\\d+$').test(base);
    },
    /** A new block (a picture, a chart ...) or a newly chosen picture in the layout: its width, or smaller until the slide's content
        fits again (a big one pushed the texts below it off the slide). Never under a fifth: a slide with no room even then gets a
        picture placed freely, a third wide, lifted onto the slide (it can be dragged where it should go). */
    fitNewPicture(frame) {
      if (!this.scene || !frame.isConnected) return;
      const lifts = frame.matches('.image-frame, .video-frame, .fx-webcam');   // (a picture, video or camera: free and on the slide when the layout has no room)
      if (this.isFree(frame)) { if (lifts) this.liftFreePicture(frame); return; }
      if (!frame.matches('.image-frame, .video-frame, .fx-webcam, .qr-block, .progress-ring, .chart, svg, :has(> svg)')) return;   // (a text block only grows taller when narrower)
      const before = frame.style.width;
      // a full flex column or grid squeezes a frame (overflow: hidden) down to a line instead of overflowing: that counts as no room too
      const noRoom = () => this.contentOverflows() || this.squeezed(frame);
      for (let width = parseFloat(frame.style.width) || 50; width > 20 && noRoom(); width -= 5) frame.style.width = (width - 5) + '%';
      if (!noRoom()) return;
      if (!lifts) { frame.style.width = before; return; }
      frame.style.width = '30%';
      this.setFree(frame, true);
      this.liftFreePicture(frame, true);
    },
    /** The one place rule for a new free block of `size` ({width, height}) on a slide of `slide` ({width, height}), away from the
        boxes `blocks` ({left, top, width, height}, slide pixels: the slide's texts, line by line, and pictures): of the spots fully inside
        the slide, the one that covers the least of them; then one inside the margin, below the heading (`headingEnd`, else the first block), nearest the
        middle. A full slide: its emptiest part. Returns {x, y}. */
    freeSpotFor(size, slide, blocks, margin = 40, headingEnd = null) {
      const width = Math.min(size.width, slide.width), height = Math.min(size.height, slide.height), gap = 16;
      const maxX = slide.width - width, maxY = slide.height - height;
      const covered = (x, y) => blocks.reduce((sum, b) => sum + Math.max(0, Math.min(x + width + gap, b.left + b.width) - Math.max(x - gap, b.left)) * Math.max(0, Math.min(y + height + gap, b.top + b.height) - Math.max(y - gap, b.top)), 0);
      const middle = { x: maxX / 2, y: maxY / 2 };
      if (headingEnd === null) headingEnd = blocks.length ? blocks[0].top + blocks[0].height : 0;
      const steps = (max) => { const list = []; for (let at = 0; at < max; at += 20) list.push(at); list.push(max); return list; };
      let best = null;
      steps(maxY).forEach(y => steps(maxX).forEach(x => {
        const spot = { x, y, covered: covered(x, y), outside: (x < margin || y < margin || x > maxX - margin || y > maxY - margin) ? 1 : 0, above: y < headingEnd ? 1 : 0, far: Math.hypot(x - middle.x, y - middle.y) };
        if (!best || (spot.covered - best.covered || spot.outside - best.outside || spot.above - best.above || spot.far - best.far) < 0) best = spot;
      }));
      return { x: Math.round(best.x), y: Math.round(best.y) };
    },
    /** Moves a new free element (on the slide or in its content box) to the spot of freeSpotFor: its measured size, away from the slide's visible blocks. */
    placeFree(element) {
      if (!this.scene || !element.isConnected || !this.isFree(element) || !this.scene.contains(element)) return;
      const slide = this.boxInStage(this.scene), own = this.boxInStage(element);
      const blocks = Array.from(this.scene.querySelectorAll(':scope > .content > *, :scope > .is-free, :scope > .content > .is-free'))
        .filter(block => block !== element && !block.contains(element) && !element.contains(block) && !block.matches('.speaker-notes, style, script, template') && block.getClientRects().length && !block.closest('[data-editor-hidden]'))
        .flatMap(block => (block.matches('h1, h2') ? [this.boxInStage(block)] : this.inkBoxesOf(block)))   // (the heading's whole row: a box beside a short title looks as if it lies on it)
        .filter(box => box.width > 1 && box.height > 1).map(box => ({ left: box.left - slide.left, top: box.top - slide.top, width: box.width, height: box.height }));
      const heading = this.scene.querySelector(':scope > .content h1, :scope > .content h2'), headingBox = heading && heading.getClientRects().length ? this.boxInStage(heading) : null;
      const headingEnd = headingBox ? headingBox.top + headingBox.height - slide.top : null;   // (beside a short heading is no place for it: below the heading, as the kicker above it is no heading)
      let size = { width: own.width, height: own.height }, spot = this.freeSpotFor(size, { width: slide.width, height: slide.height }, blocks, 40, headingEnd);
      const hits = (at, box) => blocks.some(b => at.x < b.left + b.width && at.x + box.width > b.left && at.y < b.top + b.height && at.y + box.height > b.top);
      if (element.matches('.text-box:not(.note-box)') && this.freeValue(element, '--h') > 0) {   // (a new text box that finds no free place: lower, down to two lines, before it lies over the slide's words)
        for (let height = size.height - 20; hits(spot, size) && height >= 80; height -= 20) {
          const lower = { width: size.width, height }, place = this.freeSpotFor(lower, { width: slide.width, height: slide.height }, blocks, 40, headingEnd);
          if (!hits(place, lower)) { size = lower; spot = place; element.style.setProperty('--h', Math.round(this.freeValue(element, '--h') * height / own.height) + 'px'); }
        }
      }
      element.style.setProperty('--x', Math.round(this.freeValue(element, '--x') + spot.x - (own.left - slide.left)) + 'px');   // (--x and --y count from its parent: move by the difference)
      element.style.setProperty('--y', Math.round(this.freeValue(element, '--y') + spot.y - (own.top - slide.top)) + 'px');
    },
    /** The boxes (stage pixels) a block really covers: a text line by line (a short title leaves room beside it), a picture, a drawing or a free block whole. */
    inkBoxesOf(block) {
      if (this.isFree(block) || !block.textContent.trim() || block.querySelector('img, svg, video, canvas, math, .fx-webcam')) return [this.boxInStage(block)];
      const range = document.createRange();
      range.selectNodeContents(block);
      const stageBox = this.stageElement.getBoundingClientRect();
      const lines = Array.from(range.getClientRects()).slice(0, 400).map(box => ({ left: (box.left - stageBox.left) / this.scale, top: (box.top - stageBox.top) / this.scale, width: box.width / this.scale, height: box.height / this.scale }));
      return lines.length ? lines : [this.boxInStage(block)];
    },
    /** True when the layout gives the element less height than it needs at its width (measured once out of the flow). */
    squeezed(element) {
      const style = element.getAttribute('style'), width = element.offsetWidth, height = element.offsetHeight;
      element.style.position = 'absolute';
      element.style.width = width + 'px';
      const own = element.offsetHeight;
      if (style === null) element.removeAttribute('style'); else element.setAttribute('style', style);
      return height < own * 0.9 - 2;
    },
    /** A freely placed picture: at most half the slide's height (a tall photo gets narrower), fully on the slide (`place`: moved to the
        empty part by placeFree); over the slide's text, a message says how to get it out of the way. */
    liftFreePicture(frame, place) {
      const slide = this.boxInStage(this.scene);
      let box = this.boxInStage(frame);
      if (box.height > slide.height / 2) { frame.style.setProperty('--w', Math.round(this.freeValue(frame, '--w') * slide.height / 2 / box.height) + 'px'); box = this.boxInStage(frame); }
      const over = box.top + box.height - (slide.top + slide.height) + 40, right = box.left + box.width - (slide.left + slide.width);
      if (over > 0) frame.style.setProperty('--y', Math.max(0, Math.round(this.freeValue(frame, '--y') - over)) + 'px');
      if (right > 0) frame.style.setProperty('--x', Math.max(0, Math.round(this.freeValue(frame, '--x') - right)) + 'px');   // (fully on the slide, sideways too)
      if (place) this.placeFree(frame);   // (just taken out of the layout: the empty part of the slide)
      if (this.coversText(frame)) showToast(ui(editorForm.on ? 'editor.coversTextForm' : 'editor.freeCoversText'));
    },
    /** True when the element lies over one of the slide's content blocks. */
    coversText(element) {
      const box = this.boxInStage(element), content = this.scene && this.scene.querySelector(':scope > .content');
      const meets = r => r.left < box.left + box.width && r.left + r.width > box.left && r.top < box.top + box.height && r.top + r.height > box.top;
      return !!content && Array.from(content.children).some(block => block !== element && !block.contains(element) && !block.matches('.speaker-notes, style, script, template') && block.getClientRects().length && (block.matches('h1, h2') ? [this.boxInStage(block)] : this.inkBoxesOf(block)).some(meets));   // (what placeFree avoids: a text's lines, a heading's row)
    },
    /** The first block of the slide's content that runs off its bottom edge (null: it fits). */
    contentOverflows() {
      const content = this.scene && this.scene.querySelector(':scope > .content');
      if (!content) return false;
      const blocks = Array.from(content.children).filter(child => child.getClientRects().length && !child.matches('.speaker-notes'));
      return blocks.find(child => child.getBoundingClientRect().bottom > this.scene.getBoundingClientRect().bottom + 2) || null;   // (2 px of rounding allowed)
    },
    /** Example text on the canvas (a layout's "Topic", Insert's "Point 3"): a dotted line under it and a tooltip, until
        you type over it (cleanCopy takes both away again: they never reach the file). */
    markSampleTexts(scene) {
      scene.querySelectorAll('*').forEach(element => {
        if (element.children.length || element.closest('.speaker-notes, svg, script, style, .editor-overlay')) return;
        if (!editorTools.isSampleElement(element)) return;
        const host = element.closest('[contenteditable="true"]'), mark = host && host !== element && host.matches('h1, h2, h3, h4, h5, h6') ? host : element;   // (a heading of formatted words is one text: the heading carries the mark, so a click selects it whole)
        mark.classList.add('is-sample-text');
        mark.setAttribute('data-editor-sample', ui('editor.sampleTextTooltip'));
      });
    },
    /** Makes every text of the drawn slide editable in place (not charts, effects drawn at run time or code). */
    makeTextsEditable(scene) {
      const editable = element => { element.setAttribute('contenteditable', 'true'); element.setAttribute('spellcheck', 'true'); };
      scene.querySelectorAll('*').forEach(element => {
        // (a slide's own CSS is no text; a chart is drawn from its rows, but its caption is a text)
        if (element.closest('svg, style, script, .speaker-notes, [hidden], [data-no-edit], .image-placeholder, .chart, .count-up, [data-edit-attr], .break-timer time, .qr-code') && !element.matches('.chart > figcaption')) return;
        if (element.parentElement && element.parentElement.closest('[contenteditable="true"]')) return;   // already inside an editable text
        const textNodes = Array.from(element.childNodes).filter(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim());
        const onlyInline = Array.from(element.children).every(child => INLINE_TAGS.has(child.tagName) && !child.matches('.count-up, [data-edit-attr], [data-no-edit]'));
        // an emptied text stays editable: one marked as emptied (data-empty-text: by typing, or by Check my slides), a table's
        // cell, or an empty heading, paragraph, point or caption; it shows "Type here" on the canvas
        const emptied = !textNodes.length && (element.matches('[data-empty-text], table.data-table :is(td, th), p, h1, h2, h3, h4, h5, h6, li, figcaption, blockquote')) && Array.from(element.children).every(child => child.tagName === 'BR');
        if (emptied) element.setAttribute('data-editor-empty', ui('editor.typeHere'));
        // all of its text in one formatting tag (bold, underlined, …): the text itself is typed in, so its handles and Plain stay
        const formattedWhole = !textNodes.length && !INLINE_TAGS.has(element.tagName) && element.children.length === 1 && element.children[0].matches('b, strong, i, em, u, s, sup, sub, mark') && !element.children[0].hasAttribute('class') && element.textContent.trim() !== '';
        // a heading made of formatted words only ("<span>Thank</span> <span class=highlight>you</span>"): one text, so typing over it replaces it all
        const wordsWhole = !textNodes.length && onlyInline && element.children.length > 1 && element.matches('h1, h2, h3, h4, h5, h6') && element.textContent.trim() !== '' && !element.querySelector('[contenteditable], [data-tr-orig], img, svg, i:empty');
        if ((textNodes.length && onlyInline) || emptied || (formattedWhole && onlyInline) || wordsWhole) {
          editable(element);
          element.querySelectorAll('.count-up').forEach(number => number.setAttribute('contenteditable', 'false'));   // (a counted number deeper in, e.g. in <b>: its value is set under Number)
          return;
        }
        // text next to a number or another special part (e.g. "92.2" + "%"): each loose piece of text gets its
        // own editable span on the canvas only (cleanCopy takes the spans away again)
        textNodes.forEach(node => {
          const wrap = document.createElement('span');
          wrap.setAttribute('data-editor-wrap', '');
          node.replaceWith(wrap);
          wrap.appendChild(node);
          editable(wrap);
        });
      });
    },

    /* ---- Writing the canvas back into the model ---- */
    /** The canvas copy without the editor's own marks and the drawings the script makes when it runs. */
    cleanCopy() {
      const copy = this.scene.cloneNode(true);
      copy.classList.remove('is-active');
      copy.removeAttribute('inert');
      cueAccess.strip(copy);   // (click items out of the accessibility tree while presenting: not part of the slide)
      copy.querySelectorAll('[data-editor-wrap]').forEach(wrap => wrap.replaceWith(...wrap.childNodes));   // canvas-only spans
      copy.querySelectorAll(':scope > .slide-footer').forEach(footer => footer.remove());   // the footer is written when the page opens
      // an emptied text keeps a mark in the file (data-empty-text), so it stays editable after an undo, a save or a reload; typed in: the mark goes
      copy.querySelectorAll('[contenteditable="true"]:not([data-editor-wrap]), [data-empty-text]').forEach(element => { if (element.textContent.trim()) element.removeAttribute('data-empty-text'); else element.setAttribute('data-empty-text', ''); });
      copy.querySelectorAll('[contenteditable]').forEach(element => { element.removeAttribute('contenteditable'); element.removeAttribute('spellcheck'); });
      copy.querySelectorAll('[data-editor-empty]').forEach(element => element.removeAttribute('data-editor-empty'));   // (canvas-only: "Type here")
      copy.querySelectorAll('.is-sample-text, [data-editor-sample]').forEach(element => { element.classList.remove('is-sample-text'); element.removeAttribute('data-editor-sample'); if (!element.getAttribute('class')) element.removeAttribute('class'); });   // (canvas-only marks)
      copy.querySelectorAll('br').forEach(lineBreak => { if (!lineBreak.parentElement.textContent.trim()) lineBreak.remove(); });   // left by an emptied text
      copy.querySelectorAll(':is(h1, h2, h3, h4, h5, h6) :is(span, b, strong, em, mark):is(:not([class]), .highlight):empty').forEach(word => word.remove());   // a word of a heading typed over (its highlight box would stay)
      copy.classList.remove('is-visible');   // play-through classes (section 19), in case they are still there
      copy.querySelectorAll('.is-editor-selected, .is-editor-dragged, .is-revealed, .is-previewing, .is-dimmed, .is-focus-now').forEach(element => element.classList.remove('is-editor-selected', 'is-editor-dragged', 'is-revealed', 'is-previewing', 'is-dimmed', 'is-focus-now'));   // also a running ▶ Preview, Dim the rest
      copy.classList.remove('has-focus');
      copy.querySelectorAll('.chart-drawing').forEach(drawing => drawing.remove());
      copy.querySelectorAll('[data-story-at]').forEach(figure => figure.removeAttribute('data-story-at'));   // (the state of a story chart on show: run-time only)
      copy.querySelectorAll('[data-fx-runtime]').forEach(part => part.remove());   // effects: what their script added (section 7)
      copy.querySelectorAll('.fx-live, [data-fx-adjustable]').forEach(element => { element.classList.remove('fx-live'); element.removeAttribute('data-fx-adjustable'); });
      effects.forEach(effect => (effect.canvasFlags || []).forEach(flag => copy.querySelectorAll('.' + flag).forEach(element => element.classList.remove(flag))));   // (the layout classes of canvasDrawing effects: run-time only)
      copy.querySelectorAll('.list-cols-2, .list-cols-3').forEach(list => list.classList.remove('list-cols-2', 'list-cols-3'));   // (a long list's columns: listColumns, run-time only)
      // a count-up as its end number: not one that is counting or rolling (odometer strips) while the canvas plays or is paused
      copy.querySelectorAll('.count-up').forEach(number => { const end = parseFloat(number.dataset.to); if (Number.isFinite(end)) number.textContent = countUpText(number, end); });
      copy.querySelectorAll('[data-split]').forEach(element => unsplitText(element));   // text by word: the plain text (section 7)
      copy.querySelectorAll('.qr-code').forEach(element => { element.innerHTML = ''; });
      copy.querySelectorAll(':scope > style[data-element-css]').forEach(block => { if (!copy.querySelector('[data-css="' + CSS.escape(block.getAttribute('data-element-css')) + '"]')) block.remove(); });   // its element is gone (section 20e)
      copy.querySelectorAll('[data-asset]').forEach(element => element.removeAttribute('src'));
      copy.querySelectorAll('[data-asset-poster]').forEach(element => element.removeAttribute('poster'));
      [copy].concat(Array.from(copy.querySelectorAll('[data-asset-background]'))).forEach(element => {
        element.style.removeProperty('--asset-background');   // put in by resolveAssets; the file names the asset
        if (element.getAttribute('style') === '') element.removeAttribute('style');
      });
      copy.querySelectorAll('.hero h1, .fx-fill-word, ' + WORD_HEADS).forEach(title => {   // a cover title's (or giant word's, or box heading's) fitted size: worked out where it shows (fitHeroTitle)
        title.style.removeProperty('--title-fit');
        title.style.removeProperty('--title-wrap');
        title.style.removeProperty('--word-fit');
        if (title.getAttribute('style') === '') title.removeAttribute('style');
      });
      copy.querySelectorAll('[class=""]').forEach(element => element.removeAttribute('class'));
      // Chrome types a non-breaking space at the end of a word; a normal space reads better in the file (French typography's before : and inside « » stays)
      const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) if (walker.currentNode.nodeValue.includes('\u00a0')) walker.currentNode.nodeValue = walker.currentNode.nodeValue.replace(/(?<!«)\u00a0(?![:»])/g, ' ');
      // a title read out as one word ("IDEA", "Thank you") follows its edited letters
      copy.querySelectorAll('h1[aria-label], h2[aria-label]').forEach(title => {
        if (!title.hasAttribute('data-edit-attr') && title.textContent.trim()) title.setAttribute('aria-label', title.textContent.replace(/\s+/g, ' ').trim());
      });
      copy.querySelectorAll('.drop-in-words').forEach(title => this.wordsAsSpans(title));
      editorLanguages.restoreFromCanvas(copy);   // another language shown: what was typed is its translation, the words as written come back
      return copy;
    },
    /** A title whose words drop in one by one (.drop-in-words): words typed in as plain text get a span each again, every word its --order. */
    wordsAsSpans(title) {
      const loose = Array.from(title.childNodes).filter(node => node.nodeType === Node.TEXT_NODE && node.nodeValue.trim());
      if (!loose.length) return;   // (as it was: the file's own spans stay byte for byte)
      loose.forEach(node => {
        const parts = node.nodeValue.split(/(\s+)/).filter(Boolean).map(part => /^\s+$/.test(part) ? document.createTextNode(part) : Object.assign(document.createElement('span'), { textContent: part }));
        node.replaceWith(...parts);
      });
      Array.from(title.children).filter(child => child.tagName === 'SPAN').forEach((word, order) => word.style.setProperty('--order', order));
    },
    /** Writes what was typed on the canvas back into the model's slide. */
    writeBack() {
      clearTimeout(this.writeTimer);
      if (this.typingHero) { const hero = this.typingHero; this.typingHero = null; if (hero.isConnected) fitHeroTitle(hero); }   // (the full fit of a cover title, also when a click saves before the pause)
      if (!this.scene || !editor.selected) return;
      if (editorCode.running) { editorTools.stopPlaying(); return; }   // the canvas holds what scripts made (▶ in the Code tab): never written
      runSafely('connectors', () => editorTools.updateConnectors(this.scene));   // connected arrows follow their elements (section 19)
      const fresh = editor.model.importNode(this.cleanCopy(), true);
      editor.selected.replaceWith(fresh);
      editor.selected = fresh;
      editor.changed(fresh);
      runSafely('effect drawings', () => editorFxDrawings.show(this.scene, fresh));   // a typed value: the dial or ring follows it
      runSafely('list columns', () => listColumns(this.scene));   // (a line more or less: a long list takes its columns as when presenting)
    },
    /** A change made on the canvas: undo step, change, write back, redraw. */
    change(changeFunction, options) {
      this.finishTyping();
      if (!(options && options.join)) editor.record();   // (join: part of the last undo step)
      this.duplicateFrom = null;
      changeFunction();
      if (this.scene && !(options && options.keepClicks)) editorTools.closeClickGaps(this.scene);   // (a click that lost its last item goes; the later ones move up)
      this.writeBack();
      this.selectedPath = this.selected && this.scene && this.scene.contains(this.selected) ? this.pathOf(this.selected) : null;   // (an element no longer on the slide: none)
      // a duplicate remembers where its original was (smart duplicate); any other change on another element forgets it
      if (this.duplicateFrom) this.lastDuplicate = Object.assign({ slide: editor.selected && editor.selected.getAttribute('data-name'), path: String(this.selectedPath) }, this.duplicateFrom);
      else if (!this.lastDuplicate || this.lastDuplicate.path !== String(this.selectedPath)) this.lastDuplicate = null;
      if (options && options.rerender) editor.renderAll();
      else { this.drawSelection(); editor.redrawSoon(['list', 'panel']); }
      if (options && options.appear) this.appear(editorTools.group.length > 1 ? editorTools.group : [this.selected]);
    },
    /** A new element (Duplicate) pops in instead of jumping into place. */
    appear(elements) {
      if (!motion.reduced) elements.forEach(element => element && element.animate([{ opacity: 0, scale: .9 }, { opacity: 1, scale: 1 }], { duration: 260, easing: 'cubic-bezier(.3,1.5,.5,1)' }));
    },
    /** Delete: call before the change; the function it gives back, after the redraw, shows each element leaving as a faded copy of itself
        (made in the parent it had, so the slide's styles reach it; a copy only on the canvas: cleanCopy drops data-fx-runtime). */
    leaving(elements) {
      if (motion.reduced) return () => {};
      const ghosts = elements.map(element => {
        const ghost = element.cloneNode(true);
        if (!this.isFree(element)) Object.assign(ghost.style, { position: 'absolute', margin: '0', left: element.offsetLeft + 'px', top: element.offsetTop + 'px', width: element.offsetWidth + 'px', height: element.offsetHeight + 'px' });
        ghost.classList.remove('is-editor-selected');
        ghost.setAttribute('data-fx-runtime', '');
        ghost.setAttribute('aria-hidden', 'true');
        ghost.inert = true;
        return { ghost, parentPath: this.pathOf(element.parentElement) };
      });
      return () => ghosts.forEach(({ ghost, parentPath }) => {
        const parent = parentPath.length ? this.elementAtPath(parentPath) : this.scene;
        if (!parent) return;
        parent.appendChild(ghost);
        ghost.animate([{ opacity: 1, scale: 1 }, { opacity: 0, scale: .9 }], { duration: 180, easing: 'cubic-bezier(.5,0,.75,0)' }).onfinish = () => ghost.remove();
      });
    },
    /** Typing on the canvas: French typography in a French text, counted numbers follow, and the text is written back a moment later. */
    onInput(event) {
      if (!event.target.isContentEditable) return;
      const title = event.target.closest('h1[aria-label], h2[aria-label]');
      if (title && !title.hasAttribute('data-edit-attr') && title.textContent.trim()) title.setAttribute('aria-label', title.textContent.replace(/\s+/g, ' ').trim());   // (the name a screen reader hears follows the words)
      typographyWhileTyping(event);   // (a French text: the apostrophe and the no-break spaces as you type)
      this.followTypedNumbers(event.target);
      this.noteTyping(event.target);
    },
    /** A count-up typed over on the canvas: its end value (data-to) follows the number typed, so the copy for the file does not put the old one back. */
    followTypedNumbers(target) {
      const own = target.closest('.count-up');
      (own ? [own] : Array.from(target.querySelectorAll('.count-up'))).forEach(number => {
        const typed = number.textContent, parts = splitCountUpTyped(typed);   // (its unit "€", "%" beside the digits)
        if (!parts || typed === countUpText(number, parseFloat(number.dataset.to))) return;   // (not a number yet, or as it was)
        setCountUpValue(number, parts.value);
      });
    },
    /** Words typed into `target` of the canvas copy (on the canvas, or through a field of the form view, section 20g; null:
        the speaker notes went): one undo step until typing ends, written into the file after a short pause. */
    noteTyping(target) {
      if (!this.typingRecorded) {
        const future = editor.future;   // (record() empties it: kept for the case that nothing was typed after all)
        editor.nextLabel = ui('editor.historyTyping'); editor.record(); editor.nextLabel = null; this.typingRecorded = true;
        this.typingStep = { step: editor.history[editor.history.length - 1], future };
        // typing in the slide's heading: the slide list's name may follow it (finishTyping), when that name is still the
        // layout's or the heading's own (a name chosen in the Slide tab stays)
        const heading = this.scene && this.scene.querySelector('h1, h2'), modelHeading = editor.selected && editor.selected.querySelector('h1, h2');
        this.titleWatch = target && target !== this.scene && heading && modelHeading && (heading.contains(target) || target.contains(heading))
          ? { title: (editor.selected.getAttribute('data-title') || '').trim(), heading: modelHeading.textContent.replace(/\s+/g, ' ').trim() } : null;
      }
      editorTools.unmarkSample(target);   // (typed in: no longer the layout's example)
      this.typingHero = target && target.closest ? target.closest('.hero h1') : null;
      if (this.typingHero && !heroTitleFits(this.typingHero)) fitHeroTitle(this.typingHero);   // (a cover title gets smaller as you type when it must; the full fit comes with the pause)
      this.typingIn = (target && target.closest('[data-fit-text]')) || this.typingIn;   // Keep fitting: the text typed in (a click on another element selects that one first)
      clearTimeout(this.writeTimer);
      this.writeTimer = setTimeout(() => { this.writeBack(); editor.renderSlideList(); this.drawSelection(); }, CONFIG.editor.writeBackAfterMs);
      if (!this.typingFrame) this.typingFrame = requestAnimationFrame(() => { this.typingFrame = 0; this.drawSelection(true); editorCommands.updateStatus(true); });   // (once a frame at most; the bar and the status bar are not placed again while the box stays the same)
    },
    /** After typing in the heading: the slide's name (the slide list, the chapter bar) becomes the new heading, if the name
        was the layout's ("Title and bullet points") or the old heading itself. Part of the same undo step. */
    followHeading() {
      const watch = this.titleWatch, scene = editor.selected;
      this.titleWatch = null;
      if (editorLanguages.code()) return;   // (another language shown: the slide's name stays the original's)
      // a new presentation (blank or a starter) is named after its first slide's title, in the same undo step
      if (watch && scene && scene === editor.modelScenes()[0] && [ui('editor.newTitle'), editor.sampleWord('New presentation', editor.model.documentElement.getAttribute('lang'))].includes((editor.model.title || '').trim())) {
        const first = scene.querySelector('h1, h2'), copy = first ? first.cloneNode(true) : null;
        if (copy) copy.querySelectorAll('br').forEach(lineBreak => lineBreak.replaceWith(' '));
        const name = copy ? copy.textContent.replace(/\s+/g, ' ').trim().slice(0, 80) : '';
        if (name) { editor.model.title = name; editor.changed(scene); }
      }
      if (!watch || !scene || (scene.getAttribute('data-title') || '').trim() !== watch.title) return;
      const layoutNames = editor.layoutNames(editor.model.documentElement.getAttribute('lang'));
      if (watch.title && watch.title !== watch.heading && !layoutNames.includes(watch.title.toLowerCase()) && !editor.isStarterTitle(watch.title) && watch.title !== ui('editor.blankTitle') && watch.title !== ui('editor.newTitle')) return;   // (also the first slide of a blank start, and a starter's chapter name such as "Training")
      const heading = scene.querySelector('h1, h2'), words = heading ? heading.cloneNode(true) : null;
      if (words) words.querySelectorAll('br').forEach(lineBreak => lineBreak.replaceWith(' '));   // (a title on two lines: a space between them)
      const text = words ? words.textContent.replace(/\s+/g, ' ').trim().slice(0, 80) : '';
      if (text && text !== watch.title) {
        scene.setAttribute('data-title', text);
        if (this.scene) this.scene.setAttribute('data-title', text);   // (the canvas copy too: the next typing writes it back whole)
        editor.changed(scene);
        const field = editor.element && editor.element.querySelector('[data-slide-field="title"]');
        if (field && field !== document.activeElement) field.value = text;   // (the Slide tab shows the new title at once)
      }
    },
    /** Enter in a point of a list: a copy of it below (Duplicate: one undo step takes it away), its text emptied and the
        cursor in it. `tag`: what was typed in, the point itself (LI) or its one wrapper (a SPAN). */
    newPointAfter(point, tag) {
      this.selectElement(point);
      editor.nextLabel = ui('editor.historyNewPoint');
      try { this.runAction('duplicate'); } finally { editor.nextLabel = null; }
      const copy = this.selected;
      if (!copy || copy === point || !copy.matches('li') || !copy.isConnected) return;
      const text = tag === 'LI' ? copy : copy.querySelector(':scope > ' + tag) || copy;
      [text, ...copy.querySelectorAll('[contenteditable="true"]')].forEach(part => { part.textContent = ''; part.setAttribute('data-editor-empty', ui('editor.typeHere')); });   // (a step's description too)
      const step = revealStepOf(point), alone = Array.from(point.parentElement.children).filter(item => revealStepOf(item) === step).length <= 2;   // (points that come together on one click: the new one comes with them)
      if (step && alone && revealStepOf(copy) === step) { this.makeRoomForClick(step + 1); copy.setAttribute('data-reveal-step', step + 1); }   // (it comes on the next click, not with the point above)
      if (!text.isContentEditable) text.setAttribute('contenteditable', 'true');
      this.writeBack();   // (the emptied copy, in the Duplicate's undo step)
      this.freshPoint = copy;
      text.focus();
    },
    /** Tab in a point of a simple list: it becomes a sub-point of the one above (data-level="2"); Shift+Tab brings it back. One undo step, the cursor stays in it. True when the key was used. */
    indentPoint(event) {
      const point = event.target.closest('li');
      if (!point || !point.matches('.big-list > li, ul:not([class]) > li, ol:not([class]) > li') || point.closest('table')) return false;
      const sub = point.getAttribute('data-level') === '2';
      if (event.shiftKey ? !sub : !point.previousElementSibling && !sub) return false;   // (nothing to take out, or no point above: Tab goes on to the next element)
      event.preventDefault();
      if (!event.shiftKey && sub) return true;
      this.finishTyping();
      const path = this.pathOf(point), fresh = this.freshPoint === point;
      this.freshPoint = null;   // (the redraw below takes the focus away from the new point: that must not drop it)
      this.selectElement(point);
      editor.nextLabel = ui(sub ? 'editor.historyOutdentPoint' : 'editor.historyIndentPoint');
      try { this.change(() => { if (sub) point.removeAttribute('data-level'); else point.setAttribute('data-level', '2'); }, { rerender: true }); } finally { editor.nextLabel = null; }
      const again = this.elementAtPath(path), text = again && (again.matches('[contenteditable="true"]') ? again : again.querySelector('[contenteditable="true"]'));
      if (fresh) this.freshPoint = again;
      if (text) { text.focus(); getSelection().selectAllChildren(text); getSelection().collapseToEnd(); }
      return true;
    },
    /** A fresh point left empty goes. When the last undo step is the one that made it, that step goes too (Ctrl+Z would show an empty point). */
    dropFreshPoint(point) {
      const last = editor.history[editor.history.length - 1], madeIt = last && last.label === ui('editor.historyNewPoint');
      this.removePoint(point);
      if (madeIt && editor.history.length > 1) editor.history.splice(-2);   // (the new-point step and the Delete just made: the slide is as it was before both)
    },
    /** An empty point goes; the point above it (if any) is selected, so the keyboard keeps its place. */
    removePoint(point) {
      const before = point.previousElementSibling, path = before && this.pathOf(before);
      this.selectElement(point);
      this.runAction('delete');
      const above = path && this.elementAtPath(path);
      if (above) this.selectElement(above);
    },
    /** Ends typing in a text: writes it back and records one undo step for it. */
    finishTyping() {
      if (this.typingRecorded) {
        this.writeBack();
        const typedIn = this.typingIn && this.typingIn.isConnected ? this.typingIn : this.selected;
        if (typedIn && editorTools.refit(typedIn)) this.writeBack();   // Keep fitting: the new text gets its best size (the same undo step)
        this.typingIn = null;
        this.typingRecorded = false;
        runSafely('slide name', () => this.followHeading());
        runSafely('typing step', () => this.dropIdleTypingStep());
        if (editor.element) editor.renderSlideList();
      }
      // a click number typed on the slide that left a gap closes now (after the typing is written back, which would bring it back;
      // the canvas copy too, so the next typing does not either); no undo step of its own
      if (editor.selected && editorTools.closeClickGaps(editor.selected)) { if (this.scene) editorTools.closeClickGaps(this.scene); editor.changed(editor.selected); }
    },
    /** A Typing step of a text that is back to what it was (typed and deleted, or undone by the browser's own Ctrl+Z) is
        not kept: Ctrl+Z would spend a step on nothing. Redo steps from before the typing come back with it. */
    dropIdleTypingStep() {
      const typed = this.typingStep;
      this.typingStep = null;
      if (!typed || editor.history[editor.history.length - 1] !== typed.step) return;
      const before = typed.step.children, now = editor.snapshot().children;
      if (before.length !== now.length || before.some((html, index) => html !== now[index])) return;
      editor.history.pop();
      editor.future = typed.future;
    },

