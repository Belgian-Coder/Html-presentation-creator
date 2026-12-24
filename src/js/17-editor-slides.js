//@ Section 17: editor methods for slides (select, change layout; add, duplicate, delete and move are in 17-editor-slides-add).
//@ inside: const editor = { ... } (from 17-editor-new-2)
//@ uses: editor, editorCanvas, editorTools, showToast, editorLanguages, motion, editorCommands, runSafely, slideRefs, placeSlide, designIdeas (from 17-editor-core-editor, 18-editor-canvas, 19-tools-animations-2, 03c-interface, 17-editor-languages, 05-sync, 20c-commands-menus, 03-helpers, 13-copy-policy, 17-editor-design-ideas, 03-helpers-slide-refs)
//@ where: editor-only
    /* ---- Slides ---- */
    select(scene, redrawLater) {
      editorCanvas.finishTyping();
      if (scene && !scene.isConnected) scene = this.modelScenes().find(item => item.getAttribute('data-name') === scene.getAttribute('data-name')) || this.selected;   // (typing made the slide's elements anew: a kept one, such as a match of Find, is no longer in the file)
      editorLayoutChip.hide();
      if (editorMotion.drawing) editorMotion.setDrawing(false);   // Draw a path belongs to one element on one slide
      if (this.selected && scene !== this.selected && this.selected.isConnected && !this.passing) runSafely('example lines', () => this.dropLeftoverSamples(this.selected));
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
    /** Leaving a slide: example points of a layout ("Takes days") left in a list whose other points were typed go, as one undo step with Undo in a message (`quiet`: the caller says it). Returns how many went. */
    dropLeftoverSamples(scene, quiet) {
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
      if (!quiet) this.undoToast(ui(going.length === 1 ? 'editor.examplesGoneOne' : 'editor.examplesGone', { count: going.length }));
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
      ownDrawingIds(scene, Math.random().toString(36).slice(2, 6));
      scene.querySelectorAll('[id]').forEach(element => { if (!element.closest('svg')) element.removeAttribute('id'); });   // ids must stay unique
      scene.removeAttribute('data-blank-layout');   // (the empty slide's mark: it only lets it join the chapter)
      scene.removeAttribute('data-category');   // (only the layouts in + New slide have one)
      scene.removeAttribute('data-keywords');   // (the search words of + New slide: layoutFinder)
      scene.removeAttribute('data-then'); scene.removeAttribute('data-pair-of');   // (a pair of layouts: the first adds both)
      scene.classList.remove('is-active');
      // templates sit 2 spaces deeper in the file: the copy gets the indentation of a slide
      const walker = this.model.createTreeWalker(scene, NodeFilter.SHOW_TEXT);
      while (/^template-/.test(source.getAttribute('data-name') || '') && walker.nextNode()) if (walker.currentNode.nodeValue.includes('\n    ')) walker.currentNode.nodeValue = walker.currentNode.nodeValue.replace(/\n {2}/g, '\n');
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
    /** The first e-mail address the audience sees on a slide of the talk (not the layouts' example one), or ''. */
    talkAddress() {
      for (const scene of this.modelScenes()) {
        if (scene.hasAttribute('data-skip')) continue;
        const shown = scene.querySelector?.('.speaker-notes, script, style, template') ? scene.cloneNode(true) : scene;
        if (shown !== scene) shown.querySelectorAll('.speaker-notes, script, style, template').forEach(node => node.remove());   // (an address in the notes is private: it never goes onto a slide)
        const found = (shown.textContent.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g) || []).find(address => !/@yourteam\./i.test(address));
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
      const targets = finish ? [old] : this.slideTargets(old);   // (round 284: several picked slides get the layout in one undo step)
      const label = this.nextLabel;   // (Design ideas and the assistant name the step themselves)
      this.nextLabel = label || ui('editor.historyChangeLayout');
      try {
        this.edit(() => targets.forEach(one => {
          const result = this.remakeSlide(one, source, one === old ? finish : undefined);
          placeSlide(one.parentNode, result.made, one.nextSibling);
          this.detachSlide(one);   // (the old slide goes, with its banner comment)
          if (one === old) ({ made, pictured, unplaced } = result);
        }), { render: false });
      } finally { this.nextLabel = label; }
      this.select(made);
      this.closeDialog();
      if (targets.length > 1) { showToast(ui('editor.layoutPicked', { count: targets.length })); return; }
      showToast(ui(unplaced.length ? (pictured ? (unplaced.length === 1 ? 'editor.layoutChangedNotesPicturesOne' : 'editor.layoutChangedNotesPictures') : (unplaced.length === 1 ? 'editor.layoutChangedNotesOne' : 'editor.layoutChangedNotes')) : (pictured ? 'editor.layoutChangedPictures' : 'editor.layoutChanged'), { count: unplaced.length }));
    },
    /** The layout column of a slide (the slide itself when it has none). */
    layoutContent(scene) { return scene.querySelector(':scope > .content') || scene; },
    /** The list of a slide's layout that can take extra points: not one of the notes, a table, a chart, or an effect that places or counts its own rows. */
    pointList(scene) {
      return Array.from(this.layoutContent(scene).querySelectorAll('ul, ol')).find(list => !list.closest('.chart, table, nav, .agenda, .speaker-notes') &&
        (!list.closest('[class*="fx-"], [data-fx]') || !!list.closest('.fx-checklist, .fx-pyramid, .fx-cycle, .fx-mind-map'))) || null;
    },
    /** The texts of a slide's content in order, its heading and small label left out: the translation list's own discovery (points, paragraphs, card fields such as b and span, buttons). */
    layoutPieces(scene) {
      const content = this.layoutContent(scene), heading = content.querySelector('h1, h2');
      return editorLanguages.unitsOf(scene).filter(unit => unit.kind === 'text').map(unit => unit.element)
        .filter(node => content.contains(node) && node !== heading && !(node.matches('small') && node.parentElement.matches('.stat-value')) && !node.closest('.eyebrow, table, figure.chart, .image-placeholder, .video-frame, .sound-badge, .break-timer') && node.textContent.trim());   // ("Your image here" and a media label are no texts)
    },
    /** Change layout: the words and numbers of the old slide that are no text for a place (a number without letters, a counted number, a sentence with one): they go into the speaker notes. */
    layoutLeftovers(scene, sample) {
      const content = this.layoutContent(scene), placed = new Set([content.querySelector('h1, h2'), ...this.layoutPieces(scene)]);
      const elsewhere = '.eyebrow, table, figure.chart, .image-placeholder, .video-frame, .sound-badge, .is-free, .qr-code, .speaker-notes, svg, style, script, template, [data-no-edit], [data-edit-attr], .break-timer, [data-fx-runtime], .slide-footer, [aria-hidden="true"]';
      const left = [];
      Array.from(content.querySelectorAll('*')).forEach(node => {
        const own = node.matches('.count-up') ? node.textContent : node.matches('.section-number') ? '' : Array.from(node.childNodes).filter(child => child.nodeType === Node.TEXT_NODE).map(child => child.textContent).join('');
        if (!/[\p{L}\p{N}]/u.test(own) || node.closest(elsewhere) || sample(node)) return;
        for (let holder = node; holder && holder !== content; holder = holder.parentElement) if (placed.has(holder) || left.includes(holder)) return;
        const value = node.parentElement && node.parentElement.matches('.stat-value') ? node.parentElement : null;
        const unit = value && value.querySelector('small'), number = value && value.querySelector('.count-up');
        if ((node === number || node === unit) && unit && number && !sample(unit) && !sample(number)) { placed.add(number); placed.add(unit); left.push(this.numberWithUnit(number, unit)); return; }
        left.push(node);
      });
      return left;
    },
    /** A stand-in for a number and its unit as one line, the unit's translations kept. */
    numberWithUnit(number, unit) {
      const both = this.model.createElement('span'), count = number.textContent.trim();
      both.innerHTML = count + ' ' + unit.innerHTML;
      Array.from(unit.attributes).forEach(attribute => { if (/^data-tr-(?!orig$)/.test(attribute.name)) both.setAttribute(attribute.name, count + ' ' + attribute.value); });
      return both;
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
      const sample = node => editorTools.isSampleElement(node) || editorTools.isUntouchedExample(node) || ((!old.hasAttribute('data-samples') || !!node.querySelector('[data-sample]')) && this.isSampleHeading(node));   // (a layout's example words are no author text: they stay behind with the old layout; a slide with marks is matched by the words only while one of them is still there, as a heading with plain words beside its marked ones)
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
      const oldLabelNode = Array.from(content(old).querySelectorAll('.eyebrow')).find(label => !label.closest('.break-timer')), oldLabel = oldLabelNode && !sample(oldLabelNode) ? oldLabelNode : null, labelIsExample = !!oldLabelNode && !oldLabel, newLabel = content(made).querySelector('.eyebrow');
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
      const extra = from.slice(to.length), room = this.pointList(made);
      if (extra.length && room && room.lastElementChild) extra.forEach(group => { const text = group.parts.map(node => node.innerHTML.trim()).join(' '); const point = editorCanvas.freshCopy(room.lastElementChild), wrap = point.children.length === 1 && point.firstElementChild.matches('span') && !/^\s*<span/.test(text) ? point.firstElementChild : point; editorLanguages.join(wrap, group.parts, group.parts.includes(group.key) ? null : group.key); editorTools.unmarkSample(point);   // (the layout's wrapper around a point's words stays)
        const own = this.clickOfPoint(old, group), last = room.lastElementChild.getAttribute('data-reveal-step'); if (own) this.takeClick(point, own); else if (last) point.setAttribute('data-reveal-step', String((parseInt(last, 10) || 0) + 1)); room.appendChild(point); });   // (its own click, else one click on: the order of the points stays)
      else extra.forEach(group => unplaced.push(...group.parts));
      if ((list || room) && from.length) to.map(group => group.key).filter(item => item.matches('li') && [list, room].some(each => each && each.contains(item)) && !to.find(group => group.key === item).parts.some(place => used.has(place))).forEach(item => item.remove());   // (a point none of whose words got a text)
      unplaced.push(...this.layoutLeftovers(old, sample));
      const pictured = this.carryPictures(old, made, content(made));
      // what no layout has a place for stays whole: freely placed boxes go on the slide, tables, charts, videos and sounds into its content
      if (old.querySelector('.video-frame, .fx-screen video')) content(made).querySelectorAll('.video-frame').forEach(empty => { if (!empty.querySelector('video[data-asset]:not([data-asset=""])')) empty.remove(); });   // (the old slide's own video takes the place of the layout's empty one)
      if (old.querySelector('.qr-code')) content(made).querySelectorAll('.qr-code').forEach(empty => empty.remove());
      ['.fx-webcam', '.break-timer'].forEach(kind => { if (old.querySelector(kind)) content(made).querySelectorAll(kind).forEach(empty => empty.remove()); });
      const carried = '.is-free, table, figure.chart, .video-frame, .sound-badge, .qr-code, .fx-webcam, .break-timer, svg[data-ink]';
      const taken = new Set();   // (the layout's example charts and tables already replaced, and what came in their place)
      Array.from(old.querySelectorAll(':scope > .is-free, table, figure.chart, .video-frame, .sound-badge, .qr-code, .fx-webcam, .break-timer, :scope > svg[data-ink]')).filter(node => !node.parentElement.closest(carried))
        .forEach(node => {
          let whole = node;   // (an effect's block that holds only this goes along whole)
          while (whole.parentElement !== old && /(^| )fx-/.test(whole.parentElement.getAttribute('class') || '') && whole.parentElement.textContent.trim() === node.textContent.trim()) whole = whole.parentElement;
          this.placeWhole(made, content(made), node, whole.cloneNode(true), taken);
        });
      old.querySelectorAll(':scope > style[data-element-css]').forEach(style => {   // (one element's own rules go where that element went)
        const id = style.getAttribute('data-element-css');
        if (made.querySelector('[data-css="' + CSS.escape(id) + '"]') && !made.querySelector(':scope > style[data-element-css="' + CSS.escape(id) + '"]')) made.appendChild(style.cloneNode(true));
      });
      // what belongs to the slide itself: its name (links keep working), title, time, transition, background, notes
      ['data-transition', 'data-transition-speed'].forEach(name => made.removeAttribute(name));   // (the slide keeps its own transition, also the usual one)
      const layoutClasses = new Set(this.templateScenes().flatMap(scene => Array.from(scene.classList)));   // (hero-art, has-photo...: the old layout's look, not the slide's own)
      Array.from(old.attributes).forEach(attribute => { if (attribute.name !== 'class' && attribute.name !== 'data-steps') made.setAttribute(attribute.name, attribute.value); });   // (data-steps: the old layout's clicks)
      old.classList.forEach(name => { if (!name.startsWith('is-') && name !== 'has-bleed' && !layoutClasses.has(name)) made.classList.add(name); });   // (its own classes too, e.g. a look of its own)
      this.carryNotes(old, made, unplaced);
      // comments that found no new place (on a card or list that is gone, on words that went to the notes) join the new title
      const noted = scene => Array.from(scene.querySelectorAll('[data-editor-note]')).filter(node => !node.closest('.speaker-notes'));
      const lost = this.homelessNotes(noted(old), noted(made).map(node => node.getAttribute('data-editor-note')));
      const target = heading(made) || content(made);
      if (lost.length) editorLanguages.joinNotes(target, [target, ...lost]);
      if (finish) designIdeas.finish(made, to, used, finish);   // (a design idea: no example words left, its numbers filled in)
      editorTools.closeClickGaps(made);   // (a click whose part had no place: no empty click left)
      return { made, pictured, unplaced };
    },
    /** Puts `copy` of the old slide's part (`node` is the chart, table, box or drawing itself) on the new slide `made`. A chart or table goes where the layout's own example of its kind stands, and only
        that example goes: it is the layout's, never the user's, so nothing of the old slide is ever dropped. Freely placed parts and drawings go on the slide (a free chart or table takes the example away too). */
    placeWhole(made, content, node, copy, taken) {
      const spot = node.matches('svg[data-ink]') ? null : this.exampleSpot(content, node, taken);
      taken.add(copy);   // (also an appended one: the next chart or table must not take it for an example)
      if (node.matches('.is-free, svg[data-ink]')) { if (spot) spot.remove(); made.append(copy); } else if (spot) spot.replaceWith(copy); else content.append(copy);
    },
    /** The layout's own example chart or table that the old slide's `node` takes the place of (not an effect's data table, not one already replaced), or null. */
    exampleSpot(content, node, taken) {
      const kind = node.matches('figure.chart') ? 'figure.chart' : node.matches('table') ? 'table' : '';
      return (kind && Array.from(content.querySelectorAll(kind)).find(each => {
        const effect = each.closest('[class*="fx-"], [data-fx]');
        return !taken.has(each) && !(effect && effect !== content && content.contains(effect)) && !(kind === 'table' && each.closest('figure.chart'));
      })) || null;
    },
    /** The comments of `nodes` that are not among `homed` (comment texts), each as a stand-in with only the lines that are missing; a comment written twice needs two places. */
    homelessNotes(nodes, homed) {
      const without = (words, places) => words.filter(word => { const at = places.indexOf(word); if (at >= 0) places.splice(at, 1); return at < 0; });
      const places = [...homed], left = nodes.filter(node => without([node.getAttribute('data-editor-note')], places).length), lines = places.flatMap(text => text.split('\n'));   // (whole comments first, then line by line: "Fix" is not in "Fix typo")
      return left.map(node => {
        const missing = without(node.getAttribute('data-editor-note').split('\n'), lines), stand = node.cloneNode(false);
        stand.setAttribute('data-editor-note', missing.join('\n'));
        return stand;
      }).filter(stand => stand.getAttribute('data-editor-note'));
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
        if (holder) this.takeClick(target, holder);
      });
    },
    /** `target` comes on the click of `holder`, with its effect, and no longer with the slide (never both). */
    takeClick(target, holder) {
      target.setAttribute('data-reveal-step', holder.getAttribute('data-reveal-step'));
      if (holder.hasAttribute('data-reveal-effect')) target.setAttribute('data-reveal-effect', holder.getAttribute('data-reveal-effect')); else target.removeAttribute('data-reveal-effect');
      target.classList.remove('reveal');
      target.style.removeProperty('--order');
      if (!target.getAttribute('style')) target.removeAttribute('style');
    },
    /** Change layout: each picture frame (or bare picture) of the old slide fills a placeholder of the new layout in order; leftovers go into its content. How many there were. */
    carryPictures(old, made, content) {
      const pictures = this.layoutPictures(old);
      const spots = Array.from(content.querySelectorAll('.image-placeholder'));
      pictures.forEach((picture, at) => {
        let frame = picture.cloneNode(true);
        if (frame.matches('img, video')) {   // (a bare picture, or the screenshot or clip of a mockup's screen)
          const box = this.model.createElement('div');
          box.className = frame.matches('video') ? 'video-frame' : 'image-frame';
          if (frame.getAttribute('class')) frame.setAttribute('class', frame.getAttribute('class').replace(/(^| )fx-page(?= |$)/, '').trim());
          box.appendChild(frame);
          frame = box;
        }
        const spot = spots[at];
        frame.classList.remove('is-bleed', 'is-full');   // (a photo that filled its slide is an ordinary picture elsewhere; a full-bleed place gives it back)
        if (!spot) { content.append(frame); return; }
        Array.from(spot.classList).filter(name => name !== 'image-placeholder').forEach(name => frame.classList.add(name));
        if (spot.getAttribute('style') && !frame.getAttribute('style')) frame.setAttribute('style', spot.getAttribute('style'));
        spot.replaceWith(frame);
      });
      return pictures.length;
    },
    /** The pictures of a slide's layout in order: each picture frame, or a bare picture (not a freely placed one, nor one in the notes or in a table, chart, video or sound: those stay whole). */
    layoutPictures(scene) {
      return Array.from(scene.querySelectorAll('.image-frame, img, .fx-screen video')).filter(node => !node.matches('.fx-phone, .fx-browser') && !node.closest('.is-free, .speaker-notes, template, table, figure.chart, .video-frame, .sound-badge') && !(node.matches('img') && node.closest('.image-frame') && !node.closest('.image-frame').matches('.fx-phone, .fx-browser')) && !(node.matches('.image-frame') && node.parentElement.closest('.image-frame')))
        .filter((node, at, all) => !node.closest('.fx-screen') || !all.slice(0, at).some(other => other.closest('.fx-screen') && other.getAttribute('data-asset') === node.getAttribute('data-asset')));   // (one screenshot or clip on both screens is one)
    },
    /** Change layout: the old slide's speaker notes go to the new one, with the words that found no place in it added. */
    carryNotes(old, made, unplaced) {
      const oldNotes = speakerNotesOf(old), newNotes = made.querySelector(':scope > .speaker-notes');
      if (oldNotes && newNotes) newNotes.replaceWith(oldNotes.cloneNode(true));
      else if (oldNotes) made.appendChild(oldNotes.cloneNode(true));
      else if (newNotes) newNotes.innerHTML = '';
      if (unplaced.length) {
        editorLanguages.addToNotes(ensureSpeakerNotes(made), unplaced);
      }
    },
