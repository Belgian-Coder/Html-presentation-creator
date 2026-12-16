//@ Section 18: editorCanvas methods for writing the canvas back into the model, typing and bullet points, third part of 18-editor-canvas.
//@ inside: const editorCanvas = { ... } (from 18-editor-canvas-2)
//@ uses: editor, editorLanguages, runSafely, stage, CONFIG, parseCountUpValue, setCountUpValue (from 17-editor-core-editor, 17-editor-languages, 02-state, 01-config, 03-helpers, 14-texts)
//@ where: editor-only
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
      copy.querySelectorAll('.is-editor-selected, .is-editor-dragged, .is-revealed, .is-previewing, .is-dimmed, .is-focus-now, .is-notes-step-hint').forEach(element => element.classList.remove('is-editor-selected', 'is-editor-dragged', 'is-revealed', 'is-previewing', 'is-dimmed', 'is-focus-now', 'is-notes-step-hint'));   // also a running ▶ Preview, Dim the rest
      copy.classList.remove('has-focus', 'is-step-zoomed');
      copy.querySelectorAll('.chart-drawing').forEach(drawing => drawing.remove());
      copy.querySelectorAll('[data-story-at]').forEach(figure => figure.removeAttribute('data-story-at'));   // (the state of a story chart on show: run-time only)
      copy.querySelectorAll('[data-fx-runtime]').forEach(part => part.remove());   // effects: what their script added (section 7)
      copy.querySelectorAll('.fx-live, [data-fx-adjustable]').forEach(element => { element.classList.remove('fx-live'); element.removeAttribute('data-fx-adjustable'); });
      effects.forEach(effect => (effect.canvasFlags || []).forEach(flag => copy.querySelectorAll('.' + flag).forEach(element => element.classList.remove(flag))));   // (the layout classes of canvasDrawing effects: run-time only)
      copy.querySelectorAll('.is-wordy').forEach(row => { row.classList.remove('is-wordy'); if (!row.getAttribute('class')) row.removeAttribute('class'); });   // (long text in a row of cards, figures or steps: markWordyRows, run-time only)
      copy.querySelectorAll('.list-cols-2, .list-cols-3').forEach(list => list.classList.remove('list-cols-2', 'list-cols-3'));   // (a long list's columns: listColumns, run-time only)
      // a count-up as its end number: not one that is counting or rolling (odometer strips) while the canvas plays or is paused
      copy.querySelectorAll('.count-up').forEach(number => { const end = parseFloat(number.dataset.to); if (Number.isFinite(end)) number.textContent = countUpText(number, end); });
      copy.querySelectorAll('[data-split]').forEach(element => unsplitText(element));   // text by word: the plain text (section 7)
      copy.querySelectorAll('[data-draw] [style*="--draw-length"]').forEach(part => { part.style.removeProperty('--draw-length'); if (part.getAttribute('style') === '') part.removeAttribute('style'); });   // (a shape that draws itself: its measured line lengths are run-time only, section 7)
      copy.querySelectorAll('.qr-code').forEach(element => { element.innerHTML = ''; });
      copy.querySelectorAll(':scope > style[data-element-css]').forEach(block => { if (!copy.querySelector('[data-css="' + CSS.escape(block.getAttribute('data-element-css')) + '"]')) block.remove(); });   // its element is gone (section 20e)
      copy.querySelectorAll('[data-asset]').forEach(element => element.removeAttribute('src'));
      copy.querySelectorAll(':scope > .content').forEach(column => this.markFreeHolder(column));   // (a saved class: the column that holds a freely placed part keeps its list close under the heading, css 4)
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
      const was = editor.selected;
      was.replaceWith(fresh);
      editor.selected = fresh;
      editor.changed(fresh);
      runSafely('effect drawings', () => editorFxDrawings.show(this.scene, fresh));   // a typed value: the dial or ring follows it
      runSafely('list columns', () => listColumns(this.scene));   // (a line more or less: a long list takes its columns as when presenting)
    },
    /** A change made on the canvas: undo step, change, write back, redraw. */
    change(changeFunction, options) {
      this.finishTyping();
      editorLayoutChip.hide();   // (the layout tip goes with the first change)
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
      const now = Date.now(), watch = this.titleWatch, paused = this.typingRecorded && now - this.typedAt > this.typingPauseMs;
      if (paused) this.breakTyping(false);   // (after a pause: a new undo step; the words before it were written into the file at writeBackAfterMs)
      this.typedAt = now;
      if (!this.typingRecorded) {
        const future = editor.future;   // (record() empties it: kept for the case that nothing was typed after all)
        editor.nextLabel = this.typingLabel || ui('editor.historyTyping'); editor.record(); editor.nextLabel = null; this.typingRecorded = true;
        this.typingStep = { step: editor.history[editor.history.length - 1], future };
        // typing in the slide's heading: the slide list's name may follow it (finishTyping), when that name is still the
        // layout's or the heading's own (a name chosen in the Slide tab stays)
        const heading = this.scene && this.scene.querySelector('h1, h2'), modelHeading = editor.selected && editor.selected.querySelector('h1, h2');
        this.titleWatch = target && target !== this.scene && heading && modelHeading && (heading.contains(target) || target.contains(heading))
          ? { title: (editor.selected.getAttribute('data-title') || '').trim(), heading: modelHeading.textContent.replace(/\s+/g, ' ').trim() } : null;
        if (watch && paused) this.titleWatch = watch;   // (a second step of the same typing, after a pause: the slide's name still follows the heading as it was; never a watch left from another text or slide)
      }
      editorTools.unmarkSample(target);   // (typed in: no longer the layout's example)
      this.typingHero = target && target.closest ? target.closest('.hero h1') : null;
      if (this.typingHero && !heroTitleFits(this.typingHero)) fitHeroTitle(this.typingHero, true);   // (a cover title gets smaller as you type when it must; the full fit comes with the pause)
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
    newPointAfter(point, tag, caret, target) {
      const own = target && point.contains(target) ? target : tag === 'LI' ? point : point.querySelector(':scope > ' + tag) || point;   // (the part typed in: a step's description, not its title)
      const inside = target ? Array.from(point.querySelectorAll('*')).indexOf(target) : -1;
      const tail = caret >= 0 && caret < own.textContent.length ? this.takeTail(own, caret) : '';   // (Enter in the middle: the words after the caret move to the new point)
      this.selectElement(point);
      editor.nextLabel = ui('editor.historyNewPoint');
      try { this.runAction('duplicate'); } finally { editor.nextLabel = null; }
      const copy = this.selected;
      if (!copy || copy === point || !copy.matches('li') || !copy.isConnected) return;
      this.stripTranslations(copy);   // (round 271: the new point has other words; the old point's translations stay with the old one)
      const text = inside >= 0 ? copy.querySelectorAll('*')[inside] : tag === 'LI' ? copy : copy.querySelector(':scope > ' + tag) || copy;
      [text, ...copy.querySelectorAll('[contenteditable="true"]')].forEach(part => { part.textContent = ''; part.setAttribute('data-editor-empty', ui('editor.typeHere')); });   // (a step's description too)
      const step = revealStepOf(point), alone = Array.from(point.parentElement.children).filter(item => revealStepOf(item) === step).length <= 2;   // (points that come together on one click: the new one comes with them)
      if (step && alone && revealStepOf(copy) === step) { this.makeRoomForClick(step + 1); copy.setAttribute('data-reveal-step', step + 1); }   // (it comes on the next click, not with the point above)
      if (tail.trim()) { text.innerHTML = tail.replace(/^\s+/, ''); text.removeAttribute('data-editor-empty'); }
      this.markShownLanguage(text);   // (another language shown: the new words are that language's, not the original)
      if (!text.isContentEditable) text.setAttribute('contenteditable', 'true');
      this.writeBack();   // (the emptied copy, in the Duplicate's undo step)
      this.freshPoint = copy;
      if (this.selected !== copy && copy.isConnected) this.selectElement(copy);   // (round 261: the frame, breadcrumb and text bar follow the new point)
      text.focus();
      if (tail.trim()) placeTextCaret(text, 0);
    },
    /** The words of `text` after the first `offset` letters, cut out of it and given back as HTML (what Enter in the middle of a point moves down). */
    takeTail(text, offset) {
      const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT), range = document.createRange();
      let left = offset, node;
      range.selectNodeContents(text);
      while ((node = walker.nextNode())) { if (left <= node.nodeValue.length) { range.setStart(node, left); break; } left -= node.nodeValue.length; }
      const holder = document.createElement('div');
      holder.appendChild(range.extractContents());
      return holder.innerHTML;
    },
    simpleList: '.big-list > li, ul:not([class]) > li, ol:not([class]) > li',   // the points that take a sub-level (Tab, Backspace at the start)
    /** Backspace with the caret at the very start of a point you wrote in a simple list: a sub-point goes out a level; any other point joins the end of the one above (the caret at the join). One undo step. True when it did. */
    backspaceAtStart(event) {
      const point = event.target.closest('li'), selection = getSelection();
      if (!point || !selection.isCollapsed || !event.target.isContentEditable || textCaretOffset(event.target) !== 0 || !point.matches(this.simpleList) || point.closest('table') || point.querySelector('li')) return false;
      const parts = [point, ...point.querySelectorAll('[contenteditable="true"]')].filter(part => part.isContentEditable);
      if (parts[0] !== event.target || !point.textContent.trim() || parts.some(part => part.matches('[data-sample], .is-sample-text'))) return false;
      if (point.getAttribute('data-level') === '2') return this.indentPoint({ target: event.target, shiftKey: true, preventDefault: () => event.preventDefault() });
      const above = point.previousElementSibling, aboveText = above && above.matches('li') && !above.querySelector('li') && [above, ...above.querySelectorAll('[contenteditable="true"]')].find(part => part.isContentEditable);
      if (!aboveText || !above.matches(this.simpleList) || above.matches('[data-sample], .is-sample-text') || above.querySelector('[data-sample], .is-sample-text')) return false;
      event.preventDefault();
      this.finishTyping();
      const path = this.pathOf(above), offset = aboveText.textContent.length, moving = event.target;
      this.selectElement(point);
      editor.nextLabel = ui('editor.historyJoinPoint');
      try { this.change(() => { while (moving.firstChild) aboveText.appendChild(moving.firstChild); point.remove(); }, { rerender: true }); } finally { editor.nextLabel = null; }
      const again = this.elementAtPath(path), text = again && (again.matches('[contenteditable="true"]') ? again : again.querySelector('[contenteditable="true"]'));
      if (again) this.selectElement(again);
      if (text) placeTextCaret(text, offset);
      return true;
    },
    /** A pasted text as one line of plain words: new lines become spaces; zero-width spaces and soft hyphens go (a joiner inside an emoji or a script stays); tabs and runs of spaces become one space. */
    pastedLine(raw) {
      return String(raw).replace(/\s*\r?\n\s*/g, ' ').replace(/[​⁠﻿­]/g, '').replace(/\t/g, ' ').replace(/[  ]{2,}/g, ' ');
    },
    /** Several lines pasted into a point of a simple list: the first goes in at the caret, the others become points after it (a bullet sign is dropped, a line indented more than the rest is a sub-point), the words after the caret end the last one. One undo step. True when it took the paste. */
    pastePoints(target, raw) {
      const text = target.closest && target.closest('[contenteditable="true"]'), point = text && text.closest('li');
      const lines = String(raw).split(/\r?\n/).filter(line => line.trim());
      if (lines.length < 2 || !point || !point.matches(this.simpleList) || point.closest('table') || point.querySelector('li') || (text !== point && text.parentElement !== point)) return false;
      const width = line => Array.from(/^[ \t ]*/.exec(line)[0]).reduce((sum, letter) => sum + (letter === '\t' ? 4 : 1), 0), base = Math.min(...lines.map(width));
      const items = lines.map(line => ({ sub: width(line) > base, words: this.pastedLine(line.replace(/^[ \t ]*(?:[•◦▪▫●○■□‣⁃·–—*-]|\(?\d+[.)])[ \t ]+/, '').trim()).trim() })).filter(item => item.words);
      if (items.length < 2) return false;
      const selection = getSelection(), tag = text.tagName;
      this.breakTyping(true);   // (the words typed so far are their own undo step, before the paste cuts the tail)
      if (selection.rangeCount && text.contains(selection.anchorNode)) selection.getRangeAt(0).deleteContents();
      const caret = textCaretOffset(text), tail = caret < text.textContent.length ? this.takeTail(text, caret) : '', tailLength = tail ? new DOMParser().parseFromString(tail, 'text/html').body.textContent.length : 0;
      this.selectElement(point);
      editor.nextLabel = ui('cmd.paste');
      let lastPath = null;
      try {
        this.change(() => {
          text.appendChild(document.createTextNode(items[0].words));
          editorTools.unmarkSample(text); text.removeAttribute('data-editor-empty');   // (pasted words on an example line are the person's words)
          let step = revealStepOf(point), previous = point;
          const shared = step && Array.from(point.parentElement.children).filter(item => revealStepOf(item) === step).length > 1;   // (the point came with others on one click: the pasted ones come with it)
          items.slice(1).forEach(item => {
            const copy = this.freshCopy(point), part = tag === 'LI' ? copy : copy.querySelector(':scope > ' + tag) || copy;
            [copy, ...copy.querySelectorAll('*')].forEach(node => { Array.from(node.attributes).forEach(attribute => { if (/^data-(?:rid|editor-note|review-ids)$/.test(attribute.name)) node.removeAttribute(attribute.name); }); node.classList.remove('is-editor-selected', 'is-sample-text'); ['data-sample', 'data-editor-sample', 'data-editor-empty'].forEach(name => node.removeAttribute(name)); });
            this.stripTranslations(copy);
            [part, ...copy.querySelectorAll('[contenteditable="true"]')].forEach(node => { node.textContent = ''; });
            part.textContent = item.words;
            this.markShownLanguage(part);
            if (item.sub) copy.setAttribute('data-level', '2'); else copy.removeAttribute('data-level');
            if (step && !shared) { step = Math.max(step, revealStepOf(previous)) + 1; this.makeRoomForClick(step); copy.setAttribute('data-reveal-step', step); }
            previous.after(copy);
            previous = copy;
          });
          const last = tag === 'LI' ? previous : previous === point ? text : previous.querySelector(':scope > ' + tag) || previous;
          if (tail.trim()) last.insertAdjacentHTML('beforeend', tail);
          lastPath = this.pathOf(previous);
        }, { rerender: true });
      } finally { editor.nextLabel = null; }
      const again = lastPath && this.elementAtPath(lastPath), end = again && (again.matches('[contenteditable="true"]') ? again : again.querySelector('[contenteditable="true"]'));
      if (again) this.selectElement(again);
      if (end) placeTextCaret(end, end.textContent.length - tailLength);
      return true;
    },

    /** Tab in a point you wrote in a simple list (not the first, not an example line): it becomes a sub-point of the one above (data-level="2"); Shift+Tab brings it back. One undo step, the cursor stays in it. True when the key was used. */
    indentPoint(event) {
      const point = event.target.closest('li');
      if (!point || !point.matches('.big-list > li, ul:not([class]) > li, ol:not([class]) > li') || point.closest('table')) return false;
      const sub = point.getAttribute('data-level') === '2';
      if (event.shiftKey ? !sub : !point.previousElementSibling && !sub) return false;   // (nothing to take out, or no point above: Tab goes on to the next element)
      if (!sub && !event.shiftKey && [point, ...point.querySelectorAll('[contenteditable="true"]')].some(part => part.matches('[data-sample], .is-sample-text'))) return false;   // (one rule: Tab indents a point you wrote; an example line waiting to be typed over is passed, Tab goes on to the next text)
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
      this.tabbed = null;   // (round 270: the keyboard comes back by itself, not from Tab out of another place: it is not taken out of the point again)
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
    /** Ends the undo step of the typing so far (`write`: the canvas is written into the file first); typing goes on in a new step. */
    breakTyping(write) {
      if (!this.typingRecorded) return;
      if (write) { clearTimeout(this.writeTimer); this.writeBack(); }
      runSafely('typing step', () => this.dropIdleTypingStep());
      this.typingRecorded = false;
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

