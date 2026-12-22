//@ Section 18: editorCanvas methods for typed numbers, bullet points and the text tail, fourth part of 18-editor-canvas.
//@ inside: const editorCanvas = { ... } (from 18-editor-canvas-3)
//@ uses: editor, editorLanguages, runSafely, stage, CONFIG, parseCountUpValue, setCountUpValue, editorOutline (from 17-editor-outline-view, 17-editor-core-editor, 17-editor-languages, 02-state, 01-config, 03-helpers, 14-texts)
//@ where: editor-only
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
      const scenes = editor.modelScenes(), at = scenes.indexOf(scene), titleOf = other => (other.getAttribute('data-title') || '').trim();
      if (at > 0 && titleOf(scenes[at - 1]) === watch.title) return;   // (round 286: a slide that joined the chapter before it keeps that chapter; only a chapter's first slide names it)
      const layoutNames = editor.layoutNames(editor.model.documentElement.getAttribute('lang'));
      if (watch.title && watch.title !== watch.heading && !layoutNames.includes(watch.title.toLowerCase()) && !editor.isStarterTitle(watch.title) && watch.title !== ui('editor.blankTitle') && watch.title !== ui('editor.newTitle')) return;   // (also the first slide of a blank start, and a starter's chapter name such as "Training")
      const heading = scene.querySelector('h1, h2'), words = heading ? heading.cloneNode(true) : null;
      if (words) words.querySelectorAll('br').forEach(lineBreak => lineBreak.replaceWith(' '));   // (a title on two lines: a space between them)
      const text = words ? words.textContent.replace(/\s+/g, ' ').trim().slice(0, 80) : '';
      if (text && text !== watch.title) {
        for (let next = at + 1; next < scenes.length && titleOf(scenes[next]) === watch.title; next++) { scenes[next].setAttribute('data-title', text); editor.changedNodes.add(scenes[next]); }   // (the slides of its chapter follow: the chapter keeps its slides)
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
      if (editorLayers.refuses([point])) return;   // (locked: asked before the words after the caret are cut out)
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
      this.dropPointExtras(copy, text);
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
    /** A new point copied from one that shows a counting number: the number, and a sign beside it, stay with the old one. `text`: the part typed in. */
    dropPointExtras(copy, text) {
      if (!copy.querySelector('.count-up')) return;
      Array.from(copy.childNodes).forEach(node => {
        const element = node.nodeType === Node.ELEMENT_NODE;
        if (node === text || (element && (node.contains(text) || node.matches('img, svg, [contenteditable]')) && !node.matches('.count-up'))) return;
        if (text !== copy || element) node.remove();
      });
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
      if (editorLanguages.code() || !aboveText || !above.matches(this.simpleList) || above.matches('[data-sample], .is-sample-text') || above.querySelector('[data-sample], .is-sample-text')) return false;
      event.preventDefault();
      this.finishTyping();
      const path = this.pathOf(above), offset = aboveText.textContent.length;
      this.selectElement(point);
      editor.nextLabel = ui('editor.historyJoinPoint');
      try { this.change(() => {   // (all of the point goes up: its words, a counting number, a sign after it)
        const texts = Array.from(point.children).filter(node => node.hasAttribute('contenteditable'));
        const joined = [aboveText, ...(texts.length ? texts : [point])];   // (in every language too; a part without one adds its own words)
        new Set(joined.flatMap(node => Array.from(node.attributes, a => a.name).filter(name => /^data-tr-(?!orig$)/.test(name)))).forEach(name => aboveText.setAttribute(name, joined.map(node => (node.getAttribute(name) || node.innerHTML).trim()).join(' ')));
        editorLanguages.joinNotes(aboveText, joined);
        Array.from(point.childNodes).forEach(node => { if (node.nodeType === Node.ELEMENT_NODE && node.hasAttribute('contenteditable')) aboveText.append(...node.childNodes); else aboveText.append(node); });
        point.remove();
      }, { rerender: true }); } finally { editor.nextLabel = null; }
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
            const copy = this.freshCopyWithRules(point), part = tag === 'LI' ? copy : copy.querySelector(':scope > ' + tag) || copy;
            [copy, ...copy.querySelectorAll('*')].forEach(node => { Array.from(node.attributes).forEach(attribute => { if (/^data-(?:rid|editor-note|review-ids)$/.test(attribute.name)) node.removeAttribute(attribute.name); }); node.classList.remove('is-editor-selected', 'is-sample-text'); ['data-sample', 'data-editor-sample', 'data-editor-empty'].forEach(name => node.removeAttribute(name)); });
            this.stripTranslations(copy);
            [part, ...copy.querySelectorAll('[contenteditable="true"]')].forEach(node => { node.textContent = ''; });
            part.textContent = item.words;
            this.dropPointExtras(copy, part);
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
      if (madeIt && editor.history[editor.history.length - 2] === last) { editor.takeStepBack(); editor.takeStepBack(); }   // (the new-point step and the Delete just made: the slide is as it was before both)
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
      if (this.numberEdit) runSafely('number', () => this.numberEdit(true));   // (a number being typed over on the slide)
      if (videoTrim.commitTimer && videoTrim.state) runSafely('video trim', () => videoTrim.commit(videoTrim.state));   // (a trim set with the keys, still waiting)
      runSafely('outline view', () => editorOutline.flush());   // (words waiting in the Outline view are written too)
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
      editor.takeStepBack();
      editor.future = typed.future;
    },

