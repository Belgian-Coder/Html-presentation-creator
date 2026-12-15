//@ Section 17: editor methods for slides (select, insert, change layout, move).
//@ inside: const editor = { ... } (from 17-editor-new-2)
//@ uses: editor, editorCanvas, editorTools, showToast, editorLanguages, motion, editorCommands, runSafely, slideRefs, placeSlide, designIdeas (from 17-editor-core-editor, 18-editor-canvas, 19-tools-animations-2, 03c-interface, 17-editor-languages, 05-sync, 20c-commands-menus, 03-helpers, 13-copy-policy, 17-editor-design-ideas, 03-helpers-slide-refs)
//@ where: editor-only
    /* ---- Slides ---- */
    select(scene, redrawLater) {
      editorCanvas.finishTyping();
      editorLayoutChip.hide();
      if (editorMotion.drawing) editorMotion.setDrawing(false);   // Draw a path belongs to one element on one slide
      if (this.selected && scene !== this.selected && this.selected.isConnected) runSafely('example lines', () => this.dropLeftoverSamples(this.selected));
      const from = this.selectedIndex(), fromName = this.selected && this.selected.getAttribute('data-name'), fromScene = this.selected, hadPicks = !!this.slidePicks;
      this.selected = scene || null;
      editorNotify('editor-selection');
      if (this.slidePicks && !(scene && scene.getAttribute('data-name') === fromName)) this.slidePicks = null;   // (another slide opened, e.g. PageDown: the picks end)
      editorCanvas.selectElement(null, true);   // (quiet: renderAll draws the panel and the selection once, below)
      if (this.element) editorTouch.refreshClear();   // (the drawer over the slide: nothing selected on the new slide, the slide shifts back)
      if (this.element && !redrawLater) this.renderAll(hadPicks ? undefined : fromScene);   // (redrawLater: the caller draws everything once itself, after its own steps)
      if (this.element && !redrawLater && scene && from >= 0 && this.selectedIndex() !== from && !motion.reduced) {   // another slide: it slides in a little from the side it lies on
        editorCanvas.scene.animate([{ opacity: 0, translate: Math.sign(this.selectedIndex() - from) * 28 + 'px 0' }, { opacity: 1, translate: '0 0' }], { duration: 240, easing: 'cubic-bezier(.2,.75,.2,1)' });
      }
    },
    /** Leaving a slide: example points of a layout ("Takes days") left in a list whose other points were typed go, as one undo step with Undo in a message. Returns how many went. */
    dropLeftoverSamples(scene) {
      const isExample = point => point.matches('[data-sample]') || (!!point.textContent.trim() && Array.from(point.querySelectorAll('[data-sample]')).map(node => node.textContent).join('').replace(/\s+/g, '') === point.textContent.replace(/\s+/g, ''));
      const going = [];
      scene.querySelectorAll('ul, ol').forEach(list => {
        if (list.closest('[class*="fx-"], [data-fx], .chart, table, nav, .agenda, .speaker-notes')) return;   // (an effect's or a chart's list keeps its rows)
        const points = Array.from(list.children).filter(point => point.tagName === 'LI');
        if (points.some(point => !isExample(point) && point.textContent.trim())) going.push(...points.filter(isExample));   // (a list of examples only stays: nothing typed there yet)
      });
      if (!going.length) return 0;
      this.nextLabel = ui('editor.historyExamplesGone', { count: going.length });
      try { this.record(); } finally { this.nextLabel = null; }
      this.stepAt(scene);
      going.forEach(point => point.remove());
      editorTools.closeClickGaps(scene);
      this.changed(scene);
      this.undoToast(ui(going.length === 1 ? 'editor.examplesGoneOne' : 'editor.examplesGone', { count: going.length }));
      return going.length;
    },
    /** The place of the open slide in the list. */
    selectedIndex() { return this.modelScenes().indexOf(this.selected); },
    /** Whether a heading of a slide just made from a layout still holds the layout's example words (each text in it is one, in English or the slide language). */
    isSampleHeading(heading) {
      const known = new Set();
      Object.entries(this.sampleWords().words).forEach(([key, row]) => { known.add(key.split('|').pop()); if (Array.isArray(row)) row.forEach(word => { if (typeof word === 'string') known.add(word.trim()); }); });
      const walker = heading.ownerDocument.createTreeWalker(heading, NodeFilter.SHOW_TEXT), texts = [];
      while (walker.nextNode()) { const text = walker.currentNode.nodeValue.replace(/\s+/g, ' ').trim(); if (text) texts.push(text); }
      return texts.length > 0 && texts.every(text => known.has(text) || editorTools.isSampleText(text));
    },
    /** Puts a copy of `source` (a layout or a slide) after `after` in the model; returns the new slide. `detached`: made the same way but not put in (a design idea's preview). */
    insertSlide(source, after, detached, ownChapter) {
      const scene = this.model.importNode(source, true);
      // (a layout's notes are only an example of what to say: a new slide starts with none)
      if (/^template-/.test(source.getAttribute('data-name') || '')) scene.querySelectorAll(':scope > .speaker-notes').forEach(notes => { notes.innerHTML = ''; });
      if (/^template-/.test(source.getAttribute('data-name') || '')) this.translateSamples(scene, editorLanguages.originalCode());   // (a French or Dutch deck: the layout's example words in its language)
      if (/^template-/.test(source.getAttribute('data-name') || '')) runSafely('words from the talk', () => this.fillFromTalk(scene));   // (its kicker and contact line from the talk itself)
      const name = freeSlideName(source.getAttribute('data-name'), this.model);
      scene.setAttribute('data-name', name);
      const title = (scene.getAttribute('data-title') || '').replace(/^Template: /, '');
      const heading = scene.querySelector('h1, h2'), words = heading ? heading.cloneNode(true) : null;
      if (words) words.querySelectorAll('br').forEach(lineBreak => lineBreak.replaceWith(' '));
      const headingText = words ? words.textContent.replace(/\s+/g, ' ').trim().slice(0, 80) : '';   // (a slide with a heading is named after it, as followHeading does when you retype it)
      const fromLayout = /^template-/.test(source.getAttribute('data-name') || '');   // (a copy, an import or a split keeps its own title)
      const ownTitle = title.charAt(0).toUpperCase() + title.slice(1), lang = editorLanguages.originalCode();
      scene.setAttribute('data-title', (fromLayout && headingText && !this.isSampleHeading(heading) && headingText) || (fromLayout && this.sampleWord(ownTitle, lang)) || ownTitle);   // (a heading that is still the layout's example words is no title: the layout's own name, in the slide language)
      const chapter = (fromLayout || source.hasAttribute('data-blank-layout')) && !detached && !ownChapter && after ? this.chapterAround(after) : '';   // (ownChapter: Shift+click on a + starts a chapter, round 254)
      if (chapter && !/^template-(section|title|thanks|agenda)$/.test(source.getAttribute('data-name'))) scene.setAttribute('data-title', chapter);   // (put between two slides of one chapter: it joins that chapter, not splits it; a divider starts its own)
      scene.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));   // ids must stay unique
      scene.removeAttribute('data-blank-layout');   // (the empty slide's mark: it only lets it join the chapter)
      scene.removeAttribute('data-category');   // (only the layouts in + New slide have one)
      scene.removeAttribute('data-keywords');   // (the search words of + New slide: layoutFinder)
      scene.removeAttribute('data-then'); scene.removeAttribute('data-pair-of');   // (a pair of layouts: the first adds both)
      scene.classList.remove('is-active');
      // templates sit 2 spaces deeper in the file: the copy gets the indentation of a slide
      const walker = this.model.createTreeWalker(scene, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) if (walker.currentNode.nodeValue.includes('\n    ')) walker.currentNode.nodeValue = walker.currentNode.nodeValue.replace(/\n {2}/g, '\n');
      // agenda buttons of a template point to template slides: point them to the slides after this one instead
      const following = after ? this.modelScenes().slice(this.modelScenes().indexOf(after) + 1) : [];
      let next = 0;
      slideRefs([scene]).filter(ref => ref.target.startsWith('template-')).forEach(ref => {
        const target = ref.attribute === 'data-goto' ? following[next++] : null;   // (any other pointer to a template goes)
        if (target) ref.node.setAttribute('data-goto', target.getAttribute('data-name')); else ref.node.removeAttribute(ref.attribute);
      });
      if (/^template-/.test(source.getAttribute('data-name') || '')) editorTools.markLayoutSamples(scene);   // (its example texts: until typed over)
      if (!detached) placeSlide(after ? after.parentNode : this.modelStage(), scene, after ? after.nextSibling : this.endOfSlidesMarker());
      return scene;
    },
    /** The chapter title a new slide after `after` joins: `after`'s own title (a backup slide has none to give), else ''. */
    chapterAround(after) {
      return after.hasAttribute('data-backup') ? '' : (after.getAttribute('data-title') || '').trim();
    },
    /** A slide from a layout knows the talk: its example kicker ("Your event · Date") becomes the first slide's own kicker once that
        was typed, its example address (hello@yourteam.com) an address written in the talk. Words put in are no examples. */
    fillFromTalk(scene) {
      const lang = editorLanguages.originalCode(), first = this.modelScenes()[0];
      const isExample = (node, english) => [english, this.sampleWord(english, lang)].includes(node.textContent.replace(/\s+/g, ' ').trim());
      const kicker = first && first !== scene ? first.querySelector('.eyebrow') : null;
      const ownKicker = kicker && kicker.textContent.trim() && !kicker.closest('[data-sample]') && !kicker.querySelector('[data-sample]') && !this.isSampleHeading(kicker) ? kicker.textContent.replace(/\s+/g, ' ').trim() : '';
      if (ownKicker) scene.querySelectorAll('.eyebrow').forEach(node => { if (isExample(node, 'Your event · Date')) node.textContent = ownKicker; });
      const mail = this.talkAddress();
      if (mail) scene.querySelectorAll('.contact-mail').forEach(node => { if (isExample(node, 'hello@yourteam.com')) node.textContent = mail; });
    },
    /** The first e-mail address written on a slide of the talk (not the layouts' example one), or ''. */
    talkAddress() {
      for (const scene of this.modelScenes()) {
        const found = (scene.textContent.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g) || []).find(address => !/@yourteam\./i.test(address));
        if (found) return found;
      }
      return '';
    },
    /** The END OF THE SLIDES comment: new slides go above it. */
    endOfSlidesMarker() {
      return Array.from(this.modelStage().childNodes).find(node => node.nodeType === Node.COMMENT_NODE && /END OF THE SLIDES/.test(node.data)) || null;
    },
    /** Change layout… (Slide menu, Slide tab, Ctrl+K): the slide is made again from the chosen layout, as PowerPoint's
        Layout does: its title, its small label and its texts (points, paragraphs, card texts, in order) go into the new
        layout's places; texts with no place go into its list (extra points) or else into the speaker notes; places left
        over in a list go; its free text boxes, tables and charts move along unchanged. The slide keeps its name (links to it still work), its title, time, transition, background
        and speaker notes. One undo step. */
    changeLayout(source, finish) {
      const old = this.selected;
      this.layoutChange = false;
      if (!old) return;
      let made = null, pictured = 0, unplaced = [];
      this.nextLabel = ui('editor.historyChangeLayout');
      try {
        this.edit(() => {
          ({ made, pictured, unplaced } = this.remakeSlide(old, source, finish));
          placeSlide(old.parentNode, made, old.nextSibling);
          this.detachSlide(old);   // (the old slide goes, with its banner comment)
        }, { render: false });
      } finally { this.nextLabel = null; }
      this.select(made);
      this.closeDialog();
      showToast(ui(unplaced.length ? (pictured ? (unplaced.length === 1 ? 'editor.layoutChangedNotesPicturesOne' : 'editor.layoutChangedNotesPictures') : (unplaced.length === 1 ? 'editor.layoutChangedNotesOne' : 'editor.layoutChangedNotes')) : (pictured ? 'editor.layoutChangedPictures' : 'editor.layoutChanged'), { count: unplaced.length }));
    },
    /** The layout column of a slide (the slide itself when it has none). */
    layoutContent(scene) { return scene.querySelector(':scope > .content') || scene; },
    /** The texts of a slide's content in order, its heading and small label left out: the translation list's own discovery (points, paragraphs, card fields such as b and span, buttons). */
    layoutPieces(scene) {
      const content = this.layoutContent(scene), heading = content.querySelector('h1, h2');
      return editorLanguages.unitsOf(scene).filter(unit => unit.kind === 'text').map(unit => unit.element)
        .filter(node => content.contains(node) && node !== heading && !node.closest('.eyebrow, table, figure.chart, .image-placeholder, .video-frame, .sound-badge') && node.textContent.trim());   // ("Your image here" and a media label are no texts)
    },
    /** Texts grouped by point: the parts of one list item, card or agenda item together, any other text alone ({ key, parts }). */
    layoutGroups(list) {
      return list.reduce((all, node) => { const key = node.closest('li, .card, .agenda-item') || node; const last = all[all.length - 1]; if (last && last.key === key && key !== node) last.parts.push(node); else all.push({ key, parts: [node] }); return all; }, []);
    },
    /** Change layout's work: a new slide from `source` holding the words, pictures, notes and attributes of `old`, not yet in the
        model (`old` is left as it is). `finish` (a design idea): its example words that got no text go and its numbers are filled in. */
    remakeSlide(old, source, finish) {
      const content = scene => this.layoutContent(scene);
      const heading = scene => content(scene).querySelector('h1, h2');
      const sample = node => editorTools.isSampleElement(node) || this.isSampleHeading(node);   // (a layout's example words are no author text: they stay behind with the old layout)
      const pieces = scene => this.layoutPieces(scene).filter(node => scene !== old || !sample(node));
      let titleAsText = null;
      const unplaced = [];   // words of the old slide with no place in the new layout: they go into its speaker notes
      const made = this.insertSlide(source, old, true);
      if (finish) made.querySelectorAll('.stat-value > small').forEach(unit => unit.remove());   // (a design idea writes its own units: the layout's example unit takes no point's words)
      // the title, the small label, then the texts in order
      const oldHeading = heading(old) && !sample(heading(old)) ? heading(old) : null, newHeading = heading(made);
      if (oldHeading && newHeading) { newHeading.innerHTML = oldHeading.innerHTML; editorLanguages.carry(oldHeading, newHeading); editorTools.unmarkSample(newHeading); }
      else if (oldHeading && oldHeading.textContent.trim() && !finish && pieces(made).length) titleAsText = oldHeading;   // (a layout with no title place, as Quote: the title takes the first text place, the card labels follow)
      else if (oldHeading && oldHeading.textContent.trim()) unplaced.push(oldHeading);
      else if (newHeading && !oldHeading && finish) newHeading.remove();   // (a design idea for a slide without a title, e.g. a quote: no example title in its place)
      const oldLabelNode = content(old).querySelector('.eyebrow'), oldLabel = oldLabelNode && !sample(oldLabelNode) ? oldLabelNode : null, labelIsExample = !!oldLabelNode && !oldLabel, newLabel = content(made).querySelector('.eyebrow');
      if (oldLabel && newLabel) { newLabel.textContent = oldLabel.textContent.trim(); editorLanguages.carry(oldLabel, newLabel); editorTools.unmarkSample(newLabel); }
      else if (newLabel && !labelIsExample) newLabel.remove();   // (the old slide had none: no "Topic" placeholder)
      else if (oldLabel && oldLabel.textContent.trim()) unplaced.push(oldLabel);
      // texts go point by point: the parts of old point n fill the parts of new point n (more old parts: they join its last part;
      // fewer: the rest keep their example), so one point's words never become the next point's line
      const from = (titleAsText ? [{ key: titleAsText, parts: [titleAsText] }] : []).concat(this.layoutGroups(pieces(old))), to = this.layoutGroups(pieces(made)), used = new Set();
      from.slice(0, to.length).forEach((group, at) => {
        const spots = to[at].parts, buckets = [];
        group.parts.forEach((source, k) => { const index = Math.min(k, spots.length - 1); (buckets[index] = buckets[index] || []).push(source); });
        buckets.forEach((list, index) => { const place = spots[index]; editorLanguages.join(place, list, index === 0 && !group.parts.includes(group.key) ? group.key : null); editorTools.unmarkSample(place); used.add(place); });
      });
      this.carryClicks(old, from, to);
      const list = content(made).querySelector('ul, ol');
      const extra = from.slice(to.length);
      if (extra.length && list && list.lastElementChild) extra.forEach(group => { const text = group.parts.map(node => node.innerHTML.trim()).join(' '); const point = editorCanvas.freshCopy(list.lastElementChild), wrap = point.children.length === 1 && point.firstElementChild.matches('span') && !/^\s*<span/.test(text) ? point.firstElementChild : point; editorLanguages.join(wrap, group.parts, group.parts.includes(group.key) ? null : group.key); editorTools.unmarkSample(point);   // (the layout's wrapper around a point's words stays)
        const own = this.clickOfPoint(old, group), last = list.lastElementChild.getAttribute('data-reveal-step'); if (own) point.setAttribute('data-reveal-step', own.getAttribute('data-reveal-step')); else if (last) point.setAttribute('data-reveal-step', String((parseInt(last, 10) || 0) + 1)); list.appendChild(point); });   // (its own click, else one click on: the order of the points stays)
      else extra.forEach(group => unplaced.push(...group.parts));
      if (list && from.length) to.map(group => group.key).filter(item => item.matches('li') && list.contains(item) && !to.find(group => group.key === item).parts.some(place => used.has(place))).forEach(item => item.remove());   // (a point none of whose words got a text)
      const pictured = this.carryPictures(old, made, content(made));
      // what no layout has a place for stays whole: freely placed boxes go on the slide, tables, charts, videos and sounds into its content
      if (old.querySelector('.video-frame')) content(made).querySelectorAll('.video-frame').forEach(empty => empty.remove());   // (the old slide's own video takes the place of the layout's empty one)
      Array.from(old.querySelectorAll(':scope > .is-free, table, figure.chart, .video-frame, .sound-badge')).filter(node => !node.parentElement.closest('.is-free, table, figure.chart, .video-frame, .sound-badge'))
        .forEach(node => (node.matches('.is-free') ? made : content(made)).append(node.cloneNode(true)));
      // what belongs to the slide itself: its name (links keep working), title, time, transition, background, notes
      Array.from(old.attributes).forEach(attribute => { if (attribute.name !== 'class') made.setAttribute(attribute.name, attribute.value); });
      old.classList.forEach(name => { if (!name.startsWith('is-')) made.classList.add(name); });   // (its own classes too, e.g. a look of its own)
      this.carryNotes(old, made, unplaced);
      // comments that found no new place (on a card or list that is gone, on words that went to the notes) join the new title
      const homed = Array.from(made.querySelectorAll('[data-editor-note]')).filter(node => !node.closest('.speaker-notes')).map(node => node.getAttribute('data-editor-note')).join('\n');
      const lost = Array.from(old.querySelectorAll('[data-editor-note]')).filter(node => !node.closest('.speaker-notes') && !homed.includes(node.getAttribute('data-editor-note')));
      const target = heading(made) || content(made);
      if (lost.length) editorLanguages.joinNotes(target, [target, ...lost]);
      if (finish) designIdeas.finish(made, to, used, finish);   // (a design idea: no example words left, its numbers filled in)
      editorTools.closeClickGaps(made);   // (a click whose part had no place: no empty click left)
      return { made, pictured, unplaced };
    },
    /** The element that brings an old point (a layout group) in on a click, or null: the point itself, one of its texts, or what holds them inside the slide's content. */
    clickOfPoint(old, group) {
      const content = this.layoutContent(old);
      for (const node of [group.key, ...group.parts]) { const holder = node.closest('[data-reveal-step]'); if (holder && holder !== content && content.contains(holder) && revealStepOf(holder)) return holder; }
      return null;
    },
    /** Change layout: when the old slide's points came on clicks, point n of the new layout comes on the click (and with the effect) of old point n; one that came at once does so again. */
    carryClicks(old, from, to) {
      const holders = from.map(group => this.clickOfPoint(old, group));
      if (!holders.some(Boolean)) return;   // (no clicks on the old points: the layout's own way stays)
      to.slice(0, from.length).forEach((group, at) => {
        const target = group.key.matches('li, .card, .agenda-item') ? group.key : group.parts[0], holder = holders[at];
        [target, ...target.querySelectorAll('[data-reveal-step]')].forEach(node => { node.removeAttribute('data-reveal-step'); node.removeAttribute('data-reveal-effect'); });
        if (!holder) return;
        target.setAttribute('data-reveal-step', holder.getAttribute('data-reveal-step'));
        if (holder.hasAttribute('data-reveal-effect')) target.setAttribute('data-reveal-effect', holder.getAttribute('data-reveal-effect'));
        target.classList.remove('reveal');   // (never both: it comes on its click, not with the slide)
        target.style.removeProperty('--order');
        if (!target.getAttribute('style')) target.removeAttribute('style');
      });
    },
    /** Change layout: each picture frame (or bare picture) of the old slide fills a placeholder of the new layout in order; leftovers go into its content. How many there were. */
    carryPictures(old, made, content) {
      const pictures = this.layoutPictures(old);
      const spots = Array.from(content.querySelectorAll('.image-placeholder'));
      pictures.forEach((picture, at) => {
        let frame = picture.cloneNode(true);
        if (frame.matches('img')) { const box = this.model.createElement('div'); box.className = 'image-frame'; box.appendChild(frame); frame = box; }
        const spot = spots[at];
        if (!spot) { content.append(frame); return; }
        Array.from(spot.classList).filter(name => name !== 'image-placeholder').forEach(name => frame.classList.add(name));
        if (spot.getAttribute('style') && !frame.getAttribute('style')) frame.setAttribute('style', spot.getAttribute('style'));
        spot.replaceWith(frame);
      });
      return pictures.length;
    },
    /** The pictures of a slide's layout in order: each picture frame, or a bare picture (not a freely placed one, nor one in the notes). */
    layoutPictures(scene) {
      return Array.from(scene.querySelectorAll('.image-frame, img')).filter(node => !node.closest('.is-free, .speaker-notes, template') && !(node.matches('img') && node.closest('.image-frame')) && !(node.matches('.image-frame') && node.parentElement.closest('.image-frame')));
    },
    /** Change layout: the old slide's speaker notes go to the new one, with the words that found no place in it added. */
    carryNotes(old, made, unplaced) {
      const oldNotes = old.querySelector(':scope > .speaker-notes'), newNotes = made.querySelector(':scope > .speaker-notes');
      if (oldNotes && newNotes) newNotes.replaceWith(oldNotes.cloneNode(true));
      else if (oldNotes) made.appendChild(oldNotes.cloneNode(true));
      else if (newNotes) newNotes.innerHTML = '';
      if (unplaced.length) {
        editorLanguages.addToNotes(ensureSpeakerNotes(made), unplaced);
      }
    },
    /** Adds a slide made from `source` after the open one, or in the gap the + between slides chose (`addGap`: after its slide, or first; round 253) (one undo step named New slide; `then`: the second slide of a pair of layouts, after it) and opens it. */
    addSlide(source, then) {
      let added = null;
      const gap = this.addGap, after = gap ? gap.after : this.selected, label = this.nextLabel;
      this.addGap = null;
      this.nextLabel = ui('cmd.addSlide');   // (History and Undo: "New slide", whatever layout it came from)
      const ownChapter = !!(gap && gap.newChapter);
      try { this.edit(() => { added = this.insertSlide(source, after, false, ownChapter); if (ownChapter) this.startChapter(added, after); if (gap && !after) this.putFirst(added); if (then) this.insertSlide(then, added); }, { render: false }); }   // (then: the second slide of a pair, the morph's "after", right behind it)
      finally { this.nextLabel = label; }
      this.stepAt(added);
      this.select(added);
      this.closeDialog();
      announce(ui('editor.statusSlide', { number: this.selectedIndex() + 1, count: this.modelScenes().length }), true);
      if (ownChapter) showToast(ui('editor.newChapterStarted'));   // (round 254: Shift+click on a +)
      setTimeout(() => this.welcomeNewSlide(added), 80);   // (once the window has given the keyboard back)
      if (source) editorLayoutChip.show(added, source.getAttribute('data-name'));   // (a layout with repeated items: what Enter, Ctrl+D and a drag do there, once)
    },
    /** A new slide `scene` put after `after` that starts a chapter of its own (round 254): a title no neighbour has ("New chapter", "New chapter 2" …, in the slide language), so it is a chapter from the start. */
    startChapter(scene, after) {
      const scenes = this.modelScenes(), next = scenes[scenes.indexOf(scene) + 1], word = this.sampleWord('New chapter', editorLanguages.originalCode()) || 'New chapter';
      const taken = new Set([after, next].filter(Boolean).map(other => other.getAttribute('data-title')));
      if (!taken.has(scene.getAttribute('data-title')) && scene.getAttribute('data-title') !== this.chapterAround(after || scene)) return;
      let title = word;
      for (let number = 2; taken.has(title) || scenes.some(other => other !== scene && other.getAttribute('data-title') === title); number++) title = word + ' ' + number;
      scene.setAttribute('data-title', title);
    },
    /** Moves the slide `scene` (with its banner) before the first other slide: a + before slide 1 (round 253). */
    putFirst(scene) {
      const first = this.modelScenes().find(other => other !== scene);
      if (!first) return;
      const banner = this.detachSlide(scene);
      let anchor = slideBannerOf(first) || first;
      while (anchor.previousSibling && anchor.previousSibling.nodeType === Node.TEXT_NODE && !anchor.previousSibling.textContent.trim()) anchor = anchor.previousSibling;
      placeSlide(this.modelStage(), scene, anchor, banner);
    },
    /** After + New slide: the new slide's list line pulses once and the keyboard goes into its title, the words selected, so typing replaces them. */
    welcomeNewSlide(scene) {
      if (!this.isOpen() || this.selected !== scene) return;
      const item = this.element.querySelector('.editor-slide-list > li.is-selected');
      if (item) { item.classList.remove('is-new'); void item.offsetWidth; item.classList.add('is-new'); setTimeout(() => item.classList.remove('is-new'), 1600); }
      const canvasScene = editorCanvas.scene;
      const title = canvasScene && (canvasScene.querySelector('h1[contenteditable="true"], h2[contenteditable="true"], :is(h1, h2) [contenteditable="true"]') || canvasScene.querySelector('[contenteditable="true"]'));   // (the title, else the slide's first text)
      if (!title || editorForm.on || this.element.querySelector('.editor-dialog:not([hidden])')) { if (!title) this.element.querySelector('.editor-slide-list > li.is-selected')?.focus({ preventScroll: true }); return; }
      if (editorCanvas.selected !== title) editorCanvas.selectElement(title);   // (the panel shows the title's tab, not the empty state)
      title.focus({ preventScroll: true });
      const range = document.createRange();
      range.selectNodeContents(title);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    },
    /** glide: ⧉ Duplicate to glide: first every block of the slide (its freely placed elements and the blocks of its layout
        column) gets a data-morph name of its own, so in the copy right after it they glide from where they were to where you
        put them (move, resize, recolour them there). */
    duplicateSlide(glide) {
      if (!this.selected) return;
      let added = null, named = 0;
      const sources = (!glide && this.pickedSlides()) || [this.selected];   // (slides picked in the list are all copied, in their order)
      const label = this.nextLabel;
      if (!glide) this.nextLabel = sources.length > 1 ? ui('editor.historyDuplicateSlides', { count: sources.length }) : ui('editor.historyDuplicateSlide');   // (History and Undo name the copy, never "Change")
      try { this.edit(() => {
        if (glide) {
          const used = new Set(Array.from(this.model.querySelectorAll('[data-morph]')).map(element => element.getAttribute('data-morph')));
          let number = 0;
          Array.from(this.selected.querySelectorAll(':scope > .is-free, :scope > .content > *')).filter(element => !element.matches('.speaker-notes, style, script, template')).forEach(element => {
            if (element.getAttribute('data-morph')) return;   // (one it had keeps its name)
            // not a click item or a block holding one (it would show before its click), nor one holding a glide name of its own
            if (element.matches('[data-reveal-step]') || element.querySelector('[data-reveal-step], [data-morph]')) return;
            let name;
            do { name = 'glide-' + (++number); } while (used.has(name));
            used.add(name);
            element.setAttribute('data-morph', name);
            named++;
          });
          this.changedNodes.add(this.selected);
        }
        let after = sources[sources.length - 1];
        sources.forEach(source => { after = this.insertSlide(source, after); added = added || after; });   // (each copy after the one before it)
      }, { render: false }); } finally { this.nextLabel = label; }
      this.stepAt(added);
      this.slidePicks = null;
      this.select(added);
      this.undoToast(glide ? ui('editor.duplicateGlideDone', { count: named }) : ui(sources.length > 1 ? 'editor.slidesDuplicated' : 'editor.slideDuplicated', { count: sources.length }), 'copy');   // (the copy is the slide you see now)
    },
    /** Deletes the open slide, or the picked slides (one undo step); one slide always stays. */
    deleteSlide() {
      if (!this.selected) return;
      const scenesBefore = this.modelScenes();
      // several slides picked (Ctrl or Shift+click): they all go, in one step; at least one slide stays
      const going = this.slidePicks && this.slidePicks.size > 1 ? scenesBefore.filter(scene => this.slidePicks.has(scene.getAttribute('data-name'))) : [this.selected];
      if (going.length >= scenesBefore.length) { showToast(ui('editor.lastSlideStays')); return; }   // (a slide show keeps at least one slide: said, not silent)
      const index = scenesBefore.indexOf(going[0]);
      const title = editorLanguages.headingOf(this.selected);   // (what the slide list shows: its own heading)
      this.slidePicks = null;
      const label = this.nextLabel, where = this.nextWhere;
      this.nextLabel = going.length > 1 ? ui('editor.historyDeleteSlides', { count: going.length }) : ui('editor.historyDeleteSlide');   // (History and Undo say a slide went, never "Change")
      if (going.length > 1) this.nextWhere = '';
      try { this.edit(() => { going.forEach(scene => this.detachSlide(scene)); editorRoutes.dropMissing(); }, { render: false }); }   // (their names leave the talk versions in the same step)
      finally { this.nextLabel = label; this.nextWhere = where; }
      this.select(this.modelScenes()[Math.min(index, this.modelScenes().length - 1)]);
      this.undoToast(going.length > 1 ? ui('editor.slidesDeleted', { count: going.length }) : ui('editor.slideDeleted', { title }));   // (no question first, as an element's Delete: the message says what went, with Undo)
    },
    /** Takes a slide out of the stage with its banner and the blank lines before them; returns the banner. */
    detachSlide(scene) {
      const banner = slideBannerOf(scene);
      let first = banner || scene;
      while (first.previousSibling && first.previousSibling.nodeType === Node.TEXT_NODE && !first.previousSibling.textContent.trim()) first.previousSibling.remove();
      if (banner) {
        while (banner.nextSibling && banner.nextSibling !== scene) banner.nextSibling.remove();   // the space between banner and slide
        banner.remove();
      }
      scene.remove();
      return banner;
    },
    /** Moves a slide (or several, in their order: picked slides) to before `target` (or to the end). Their banner comments go along. */
    moveSlide(scene, target) {
      const moving = [].concat(scene).filter(Boolean);
      if (!moving.length || moving.includes(target) && moving.length === 1) return;
      if (moving.includes(target)) {   // (dropped on one of the group: before the next slide that is not moving)
        const all = this.modelScenes();
        target = all.slice(all.indexOf(target)).find(other => !moving.includes(other)) || null;
      }
      const named = !this.nextLabel;   // (the undo step says what it takes back; a button names its own)
      if (named) this.nextLabel = ui('editor.historyMoveSlide');
      const tops = this.slideListTops();
      try {
        this.edit(() => moving.forEach(each => {
          const banner = this.detachSlide(each);
          const anchorNode = target ? (slideBannerOf(target) || target) : this.endOfSlidesMarker();
          // the slide goes before the blank lines that lead to the anchor, so the layout stays tidy
          let anchor = anchorNode;
          while (anchor && anchor.previousSibling && anchor.previousSibling.nodeType === Node.TEXT_NODE && !anchor.previousSibling.textContent.trim()) anchor = anchor.previousSibling;
          placeSlide(this.modelStage(), each, anchor, banner);
        }), { node: moving[0] });
        this.glideSlideList(tops);
      } finally { if (named) this.nextLabel = null; }   // (also when the move failed: the next change must not carry this name)
    },
    /** Where each line of the slide list is (by slide name), taken before a move. */
    slideListTops() {
      const scenes = this.modelScenes();
      return new Map(Array.from(this.element.querySelector('.editor-slide-list').children, item => [scenes[item.dataset.index].getAttribute('data-name'), item.getBoundingClientRect().top]));
    },
    /** After a move the lines glide from their old places to the new ones (the lines are drawn in the new order at once). */
    glideSlideList(tops) {
      if (motion.reduced) return;
      const scenes = this.modelScenes(), list = this.element.querySelector('.editor-slide-list'), view = list.getBoundingClientRect();
      // every place is read first, then the glides start (a read after an animate() would lay the page out again: once a line); a line
      // that is out of view before and after the move does not glide (nobody sees it)
      const seen = top => top + 200 > view.top && top < view.bottom;
      Array.from(list.children).map(item => {
        const from = tops.get(scenes[item.dataset.index].getAttribute('data-name')), to = from === undefined ? 0 : item.getBoundingClientRect().top;
        return [item, from === undefined || (!seen(from) && !seen(to)) ? 0 : from - to];
      }).forEach(([item, shift]) => { if (shift) item.animate({ translate: ['0 ' + shift + 'px', '0 0'] }, { duration: CONFIG.glideMs, easing: 'cubic-bezier(.2,.75,.2,1)' }); });
    },
    /** Moves the open slide `steps` places up or down. */
    moveSelectedBy(steps) {
      const list = this.modelScenes();
      const index = list.indexOf(this.selected);
      const targetIndex = index + steps;
      if (index < 0 || targetIndex < 0 || targetIndex >= list.length) return;
      this.moveSlide(this.selected, steps < 0 ? list[targetIndex] : list[targetIndex + 1] || null);
    },

