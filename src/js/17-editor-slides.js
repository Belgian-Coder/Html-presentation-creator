//@ Section 17: editor methods for slides (select, insert, change layout, move), the screen and the slide list.
//@ inside: const editor = { ... } (from 17-editor-save)
//@ uses: editor, editorCanvas, editorTools, showToast, editorLanguages, motion, editorCommands, runSafely, slideRefs (from 17-editor-core, 18-editor-canvas, 19-tools-animations, 03-helpers, 17-editor-languages, 05-sync, 03-helpers)
//@ where: editor-only
    /* ---- Slides ---- */
    select(scene, redrawLater) {
      editorCanvas.finishTyping();
      if (editorMotion.drawing) editorMotion.setDrawing(false);   // Draw a path belongs to one element on one slide
      const from = this.selectedIndex(), fromName = this.selected && this.selected.getAttribute('data-name'), fromScene = this.selected, hadPicks = !!this.slidePicks;
      this.selected = scene || null;
      if (this.slidePicks && !(scene && scene.getAttribute('data-name') === fromName)) this.slidePicks = null;   // (another slide opened, e.g. PageDown: the picks end)
      editorCanvas.selectElement(null, true);   // (quiet: renderAll draws the panel and the selection once, below)
      if (this.element && !redrawLater) this.renderAll(hadPicks ? undefined : fromScene);   // (redrawLater: the caller draws everything once itself, after its own steps; round 30A)
      if (this.element && !redrawLater && scene && from >= 0 && this.selectedIndex() !== from && !motion.reduced) {   // another slide: it slides in a little from the side it lies on
        editorCanvas.scene.animate([{ opacity: 0, translate: Math.sign(this.selectedIndex() - from) * 28 + 'px 0' }, { opacity: 1, translate: '0 0' }], { duration: 240, easing: 'cubic-bezier(.2,.75,.2,1)' });
      }
    },
    selectedIndex() { return this.modelScenes().indexOf(this.selected); },
    insertSlide(source, after) {
      const scene = this.model.importNode(source, true);
      // (a layout's notes are only an example of what to say: a new slide starts with none)
      if (/^template-/.test(source.getAttribute('data-name') || '')) scene.querySelectorAll(':scope > .speaker-notes').forEach(notes => { notes.innerHTML = ''; });
      const name = freeSlideName(source.getAttribute('data-name'), this.model);
      scene.setAttribute('data-name', name);
      const title = (scene.getAttribute('data-title') || '').replace(/^Template: /, '');
      const heading = scene.querySelector('h1, h2'), words = heading ? heading.cloneNode(true) : null;
      if (words) words.querySelectorAll('br').forEach(lineBreak => lineBreak.replaceWith(' '));
      const headingText = words ? words.textContent.replace(/\s+/g, ' ').trim().slice(0, 80) : '';   // (a slide with a heading is named after it, as followHeading does when you retype it)
      const fromLayout = /^template-/.test(source.getAttribute('data-name') || '');   // (a copy, an import or a split keeps its own title)
      scene.setAttribute('data-title', (fromLayout && headingText) || title.charAt(0).toUpperCase() + title.slice(1));
      scene.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));   // ids must stay unique
      scene.removeAttribute('data-category');   // (only the layouts in + Slide have one)
      scene.removeAttribute('data-keywords');   // (the search words of + Slide: layoutFinder)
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
      placeSlide(after ? after.parentNode : this.modelStage(), scene, after ? after.nextSibling : this.endOfSlidesMarker());
      return scene;
    },
    endOfSlidesMarker() {
      return Array.from(this.modelStage().childNodes).find(node => node.nodeType === Node.COMMENT_NODE && /END OF THE SLIDES/.test(node.data)) || null;
    },
    /** Change layout… (Slide menu, Slide tab, Ctrl+K): the slide is made again from the chosen layout, as PowerPoint's
        Layout does: its title, its small label and its texts (points, paragraphs, card texts, in order) go into the new
        layout's places; texts with no place go into its list (extra points) or else into the speaker notes; places left
        over in a list go; its free text boxes, tables and charts move along unchanged. The slide keeps its name (links to it still work), its title, time, transition, background
        and speaker notes. One undo step. */
    changeLayout(source) {
      const old = this.selected;
      this.layoutChange = false;
      if (!old) return;
      const content = scene => scene.querySelector(':scope > .content') || scene;
      const heading = scene => content(scene).querySelector('h1, h2');
      // the texts of the content in order: the translation list's own discovery (points, paragraphs, card fields such as b and span, buttons)
      const pieces = scene => editorLanguages.unitsOf(scene).filter(unit => unit.kind === 'text').map(unit => unit.element)
        .filter(node => content(scene).contains(node) && node !== heading(scene) && !node.closest('.eyebrow, table, figure.chart, .image-placeholder, .video-frame, .sound-badge') && node.textContent.trim());   // ("Your image here" and a media label are no texts)
      let made = null;
      let pictured = 0;
      const unplaced = [];   // words of the old slide with no place in the new layout: they go into its speaker notes
      this.edit(() => {
        made = this.insertSlide(source, old);
        // the title, the small label, then the texts in order
        const oldHeading = heading(old), newHeading = heading(made);
        if (oldHeading && newHeading) { newHeading.innerHTML = oldHeading.innerHTML; editorLanguages.carry(oldHeading, newHeading); editorTools.unmarkSample(newHeading); }
        else if (oldHeading && oldHeading.textContent.trim()) unplaced.push(oldHeading);
        const oldLabel = content(old).querySelector('.eyebrow'), newLabel = content(made).querySelector('.eyebrow');
        if (oldLabel && newLabel) { newLabel.textContent = oldLabel.textContent.trim(); editorLanguages.carry(oldLabel, newLabel); editorTools.unmarkSample(newLabel); }
        else if (newLabel) newLabel.remove();   // (the old slide had none: no "Topic" placeholder)
        else if (oldLabel && oldLabel.textContent.trim()) unplaced.push(oldLabel);
        // texts go point by point: the parts of old point n fill the parts of new point n (more old parts: they join its last part;
        // fewer: the rest keep their example), so one point's words never become the next point's line
        const groups = list => list.reduce((all, node) => { const key = node.closest('li, .card, .agenda-item') || node; const last = all[all.length - 1]; if (last && last.key === key && key !== node) last.parts.push(node); else all.push({ key, parts: [node] }); return all; }, []);
        const from = groups(pieces(old)), to = groups(pieces(made)), used = new Set();
        from.slice(0, to.length).forEach((group, at) => {
          const spots = to[at].parts, buckets = [];
          group.parts.forEach((source, k) => { const index = Math.min(k, spots.length - 1); (buckets[index] = buckets[index] || []).push(source); });
          buckets.forEach((list, index) => { const place = spots[index]; editorLanguages.join(place, list, index === 0 && !group.parts.includes(group.key) ? group.key : null); editorTools.unmarkSample(place); used.add(place); });
        });
        const list = content(made).querySelector('ul, ol');
        const extra = from.slice(to.length);
        if (extra.length && list && list.lastElementChild) extra.forEach(group => { const text = group.parts.map(node => node.innerHTML.trim()).join(' '); const point = editorCanvas.freshCopy(list.lastElementChild), wrap = point.children.length === 1 && point.firstElementChild.matches('span') && !/^\s*<span/.test(text) ? point.firstElementChild : point; editorLanguages.join(wrap, group.parts, group.parts.includes(group.key) ? null : group.key); editorTools.unmarkSample(point);   // (the layout's wrapper around a point's words stays)
          const last = list.lastElementChild.getAttribute('data-reveal-step'); if (last) point.setAttribute('data-reveal-step', String((parseInt(last, 10) || 0) + 1)); list.appendChild(point); });   // (one click on: the order of the points stays)
        else extra.forEach(group => unplaced.push(...group.parts));
        if (list && from.length) to.map(group => group.key).filter(item => item.matches('li') && list.contains(item) && !to.find(group => group.key === item).parts.some(place => used.has(place))).forEach(item => item.remove());   // (a point none of whose words got a text)
        // pictures: each frame (or bare picture) of the old slide fills a placeholder of the new layout in order (its layout classes stay); leftovers go into the content
        const pictures = Array.from(old.querySelectorAll('.image-frame, img')).filter(node => !node.closest('.is-free, .speaker-notes, template') && !(node.matches('img') && node.closest('.image-frame')) && !(node.matches('.image-frame') && node.parentElement.closest('.image-frame')));
        const spots = Array.from(content(made).querySelectorAll('.image-placeholder'));
        pictured = pictures.length;
        pictures.forEach((picture, at) => {
          let frame = picture.cloneNode(true);
          if (frame.matches('img')) { const box = this.model.createElement('div'); box.className = 'image-frame'; box.appendChild(frame); frame = box; }
          const spot = spots[at];
          if (!spot) { content(made).append(frame); return; }
          Array.from(spot.classList).filter(name => name !== 'image-placeholder').forEach(name => frame.classList.add(name));
          if (spot.getAttribute('style') && !frame.getAttribute('style')) frame.setAttribute('style', spot.getAttribute('style'));
          spot.replaceWith(frame);
        });
        // what no layout has a place for stays whole: freely placed boxes go on the slide, tables, charts, videos and sounds into its content
        if (old.querySelector('.video-frame')) content(made).querySelectorAll('.video-frame').forEach(empty => empty.remove());   // (the old slide's own video takes the place of the layout's empty one)
        Array.from(old.querySelectorAll(':scope > .is-free, table, figure.chart, .video-frame, .sound-badge')).filter(node => !node.parentElement.closest('.is-free, table, figure.chart, .video-frame, .sound-badge'))
          .forEach(node => (node.matches('.is-free') ? made : content(made)).append(node.cloneNode(true)));
        // what belongs to the slide itself: its name (links keep working), title, time, transition, background, notes
        const name = old.getAttribute('data-name');
        Array.from(old.attributes).forEach(attribute => { if (attribute.name !== 'class') made.setAttribute(attribute.name, attribute.value); });
        old.classList.forEach(name => { if (!name.startsWith('is-')) made.classList.add(name); });   // (its own classes too, e.g. a look of its own)
        const oldNotes = old.querySelector(':scope > .speaker-notes'), newNotes = made.querySelector(':scope > .speaker-notes');
        if (oldNotes && newNotes) newNotes.replaceWith(oldNotes.cloneNode(true));
        else if (oldNotes) made.appendChild(oldNotes.cloneNode(true));
        else if (newNotes) newNotes.innerHTML = '';
        if (unplaced.length) {
          let notes = made.querySelector(':scope > .speaker-notes');
          if (!notes) { notes = this.model.createElement('aside'); notes.className = 'speaker-notes'; made.appendChild(notes); }
          editorLanguages.addToNotes(notes, unplaced);
        }
        // comments that found no new place (on a card or list that is gone, on words that went to the notes) join the new title
        const homed = Array.from(made.querySelectorAll('[data-editor-note]')).filter(node => !node.closest('.speaker-notes')).map(node => node.getAttribute('data-editor-note')).join('\n');
        const lost = Array.from(old.querySelectorAll('[data-editor-note]')).filter(node => !node.closest('.speaker-notes') && !homed.includes(node.getAttribute('data-editor-note')));
        const target = heading(made) || content(made);
        if (lost.length) editorLanguages.joinNotes(target, [target, ...lost]);
        this.detachSlide(old);   // (the old slide goes, with its banner comment)
        made.setAttribute('data-name', name);
        editorTools.closeClickGaps(made);   // (a click whose part had no place: no empty click left)
      }, { render: false });
      this.select(made);
      this.closeDialog();
      showToast(ui(unplaced.length ? (pictured ? 'editor.layoutChangedNotesPictures' : 'editor.layoutChangedNotes') : (pictured ? 'editor.layoutChangedPictures' : 'editor.layoutChanged'), { count: unplaced.length }));
    },
    addSlide(source) {
      let added = null;
      this.edit(() => { added = this.insertSlide(source, this.selected); }, { render: false });
      this.select(added);
      this.closeDialog();
      announce(ui('editor.statusSlide', { number: this.selectedIndex() + 1, count: this.modelScenes().length }), true);
    },
    /** glide: ⧉ Duplicate to glide: first every block of the slide (its freely placed elements and the blocks of its layout
        column) gets a data-morph name of its own, so in the copy right after it they glide from where they were to where you
        put them (move, resize, recolour them there). */
    duplicateSlide(glide) {
      if (!this.selected) return;
      let added = null, named = 0;
      const sources = (!glide && this.pickedSlides()) || [this.selected];   // (slides picked in the list are all copied, in their order)
      this.edit(() => {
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
      }, { render: false });
      this.slidePicks = null;
      this.select(added);
      showToast(glide ? ui('editor.duplicateGlideDone', { count: named }) : ui(sources.length > 1 ? 'editor.slidesDuplicated' : 'editor.slideDuplicated', { count: sources.length }), 'copy', { label: ui('editor.undo'), run: () => editor.undo() });   // (the copy is the slide you see now)
    },
    deleteSlide() {
      if (!this.selected) return;
      const scenesBefore = this.modelScenes();
      // several slides picked (Ctrl or Shift+click): they all go, in one step; at least one slide stays
      const going = this.slidePicks && this.slidePicks.size > 1 ? scenesBefore.filter(scene => this.slidePicks.has(scene.getAttribute('data-name'))) : [this.selected];
      if (going.length >= scenesBefore.length) return;
      const index = scenesBefore.indexOf(going[0]);
      const title = this.selected.getAttribute('data-title') || this.selected.getAttribute('data-name');
      this.slidePicks = null;
      this.edit(() => { going.forEach(scene => this.detachSlide(scene)); editorRoutes.dropMissing(); }, { render: false });   // (their names leave the talk versions in the same step)
      this.select(this.modelScenes()[Math.min(index, this.modelScenes().length - 1)]);
      showToast(going.length > 1 ? ui('editor.slidesDeleted', { count: going.length }) : ui('editor.slideDeleted', { title }), null, { label: ui('editor.undo'), run: () => this.undo() });   // (no question first, as an element's Delete: the message says what went, with Undo)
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
      const scenes = this.modelScenes();
      Array.from(this.element.querySelector('.editor-slide-list').children).forEach(item => {
        const from = tops.get(scenes[item.dataset.index].getAttribute('data-name')), shift = from === undefined ? 0 : from - item.getBoundingClientRect().top;
        if (shift) item.animate({ translate: ['0 ' + shift + 'px', '0 0'] }, { duration: CONFIG.glideMs, easing: 'cubic-bezier(.2,.75,.2,1)' });
      });
    },
    moveSelectedBy(steps) {
      const list = this.modelScenes();
      const index = list.indexOf(this.selected);
      const targetIndex = index + steps;
      if (index < 0 || targetIndex < 0 || targetIndex >= list.length) return;
      this.moveSlide(this.selected, steps < 0 ? list[targetIndex] : list[targetIndex + 1] || null);
    },

    /* ---- Screen ---- */
    build() {
      const element = this.element = document.createElement('div');
      element.className = 'editor';
      element.innerHTML =
        '<header class="editor-bar">' +
          '<button class="editor-compact-button editor-compact-slides" data-action="touch-slides" aria-pressed="false" data-ui-title="editor.touchSlidesTooltip"><span aria-hidden="true">' + uiIcon('panel') + '</span><span class="editor-compact-label" data-ui="editor.touchSlides"></span></button>' +   // tablets and phones (20f)
          '<b class="editor-title" data-ui="editor.title"></b>' +
          '<nav class="editor-menubar" role="menubar" data-ui-aria-label="editor.menubar"></nav>' +   // filled by section 20c
          '<span class="editor-bar-group is-history">' +
            '<button data-action="undo" data-ui-title="editor.undoTooltip">' + uiIcon('undo') + '<span class="bar-label" data-ui="editor.undo"></span></button>' +
            '<button class="editor-history-button" data-action="history" data-ui-title="editor.historyTooltip" data-ui-aria-label="editor.historyTooltip">' + uiIcon('chevron', 'is-down') + '</button>' +
            '<button data-action="redo" data-ui-title="editor.redoTooltip">' + uiIcon('redo') + '<span class="bar-label" data-ui="editor.redo"></span></button>' +
          '</span><span class="editor-bar-group">' +
            '<button class="editor-insert-button" data-action="insert-menu" data-ui-title="editor.insertMenuTooltip">' + uiIcon('plus') + '<span class="bar-label" data-ui="editor.insertMenu"></span></button>' +
            '<button class="editor-find-button" data-action="command-palette" data-ui-title="editor.findButtonTooltip">' + uiIcon('search') + '<span class="bar-label" data-ui="editor.findButton"></span></button>' +
          '</span><span class="editor-bar-group editor-lang-group"><button class="editor-lang-button" data-action="language-menu" aria-haspopup="menu" data-ui-title="editor.langSwitchTooltip"><i class="lang-chip" aria-hidden="true"></i><span class="lang-name"></span></button></span>' +   // the language of the slides (round 25A)
          '<span class="editor-bar-spacer"></span>' +
          '<span class="editor-bar-group">' +
            '<button data-action="play" data-ui-title="editor.playTooltip">' + uiIcon('play') + '<span class="bar-label" data-ui="editor.play"></span></button>' +
            '<button class="is-primary" data-action="save" data-ui-title="editor.saveTooltip">' + uiIcon('save') + '<span class="bar-label" data-ui="editor.save"></span></button>' +
            '<button data-action="close" data-ui-title="editor.close">' + uiIcon('close') + '<span class="bar-label" data-ui="editor.close"></span></button>' +
            '<button class="editor-compact-button editor-more-button" data-action="touch-more" aria-haspopup="menu" data-ui-title="editor.touchMore" data-ui-aria-label="editor.touchMore"><span class="editor-more-dots" aria-hidden="true">' + uiIcon('more') + '</span><span class="editor-more-menu-icon" aria-hidden="true">' + uiIcon('menu') + '</span><span class="editor-compact-label editor-more-menu-icon" data-ui="editor.menuButton"></span></button>' +   // tablets and phones (20f)
            '<button class="editor-compact-button editor-compact-panel" data-action="touch-panel" aria-pressed="false" data-ui-title="editor.touchPanelTooltip"><span aria-hidden="true">' + uiIcon('sliders') + '</span><span class="editor-compact-label" data-ui="editor.touchPanel"></span></button>' +
          '</span>' +
        '</header>' +
        '<button class="editor-edge-tab is-left" data-dock="left" data-ui-title="editor.dockSlidesTooltip"><span data-ui="editor.dockSlides"></span></button>' +
        '<button class="editor-edge-tab is-right" data-dock="right" data-ui-title="editor.dockPanelTooltip"><span data-ui="editor.dockPanel"></span></button>' +
        '<nav class="editor-slides editor-dock" data-dock="left" data-ui-aria-label="editor.slides">' +
          '<div class="editor-dock-head"><b data-ui="editor.dockSlides"></b><button class="editor-pin" data-action="pin-left" data-ui-title="editor.pinTooltip" data-ui-aria-label="editor.pinTooltip" aria-pressed="false">' + uiIcon('pin') + '</button>' +
            '<button class="editor-compact-button editor-dock-close" data-action="touch-close-dock" data-ui-title="editor.touchCloseDock" data-ui-aria-label="editor.touchCloseDock">' + uiIcon('close') + '</button></div>' +
          '<ol class="editor-slide-list" role="listbox" data-ui-aria-label="editor.slides"></ol>' +
          '<div class="editor-slide-actions">' +
            '<button class="is-primary editor-add-slide" data-action="add-slide" data-ui-title="editor.addSlideTooltip">' + uiIcon('plus') + '<span data-ui="editor.addSlideNew"></span></button>' +
            '<div class="editor-icon-strip" role="group" data-ui-aria-label="editor.slideActionsGroup">' +
              '<button data-action="duplicate-slide" data-ui-title="editor.duplicateSlide" data-ui-aria-label="editor.duplicateSlide">' + uiIcon('copy') + '</button>' +
              '<button data-action="duplicate-glide" data-ui-title="editor.duplicateGlideTooltip" data-ui-aria-label="editor.glideName">' + uiIcon('repeat') + '</button>' +
              '<button data-action="overview" data-ui-title="editor.overviewTooltip" data-ui-aria-label="editor.overview">' + uiIcon('deck') + '</button>' +
              '<button data-action="slide-up" data-ui-title="editor.slideUp" data-ui-aria-label="editor.slideUp">' + uiIcon('arrowUp') + '</button>' +
              '<button data-action="slide-down" data-ui-title="editor.slideDown" data-ui-aria-label="editor.slideDown">' + uiIcon('arrowDown') + '</button>' +
              '<button data-action="touch-move-to" data-ui-title="editor.touchMoveToTooltip" data-ui-aria-label="editor.touchMoveTo">' + uiIcon('move') + '</button>' +
              '<button class="is-danger" data-action="delete-slide" data-ui-title="editor.deleteSlide" data-ui-aria-label="editor.deleteSlide">' + uiIcon('trash') + '</button>' +
            '</div>' +
          '</div>' +
        '</nav>' +
        '<main class="editor-canvas" data-ui-aria-label="editor.regionSlide"><div class="editor-canvas-scroll"><div class="editor-stage-box"><div class="editor-stage still-slide"></div></div></div></main>' +
        '<aside class="editor-panel editor-dock" data-dock="right" data-ui-aria-label="editor.dockPanel">' +
          '<div class="editor-dock-head"><b data-ui="editor.dockPanel"></b><span class="editor-dock-tools"><button class="editor-tips-toggle" data-action="toggle-tips" aria-pressed="false" data-ui="editor.tips" data-ui-title="editor.tipsTooltip"></button>' +
            '<button class="editor-pin" data-action="pin-right" data-ui-title="editor.pinTooltip" data-ui-aria-label="editor.pinTooltip" aria-pressed="false">' + uiIcon('pin') + '</button>' +
            '<button class="editor-compact-button editor-dock-close" data-action="touch-close-dock" data-ui-title="editor.touchCloseDock" data-ui-aria-label="editor.touchCloseDock">' + uiIcon('close') + '</button></span></div>' +
          '<div class="editor-tabs" role="tablist">' +
            '<button role="tab" data-tab="element" data-ui-title="editor.tabElement">' + uiIcon('element') + '<span class="tab-label" data-ui="editor.tabElement"></span></button>' +
            '<button role="tab" data-tab="layers" data-ui-title="editor.tabLayers">' + uiIcon('layers') + '<span class="tab-label" data-ui="editor.tabLayers"></span></button>' +
            '<button role="tab" data-tab="animations" data-ui-title="editor.tabAnimations">' + uiIcon('animations') + '<span class="tab-label" data-ui="editor.tabAnimations"></span></button>' +
            '<button role="tab" data-tab="slide" data-ui-title="editor.tabSlide">' + uiIcon('slide') + '<span class="tab-label" data-ui="editor.tabSlide"></span></button>' +
            '<button role="tab" data-tab="deck" data-ui-title="editor.tabDeckTooltip">' + uiIcon('deck') + '<span class="tab-label" data-ui="editor.tabDeck"></span></button>' +
            '<button role="tab" data-tab="comments" data-ui-title="editor.tabComments">' + uiIcon('comment') + '<span class="tab-label" data-ui="editor.tabComments"></span></button>' +
            '<button role="tab" data-tab="code" data-ui-title="editor.tabCodeTooltip">' + uiIcon('code') + '<span class="tab-label" data-ui="editor.tabCode"></span></button>' +
          '</div>' +
          '<div class="editor-panel-body" role="tabpanel"></div>' +
        '</aside>' +
        '<section class="editor-timeline" tabindex="-1" data-ui-aria-label="editor.tlTitle">' +   // the animation panel (section 20d)
          '<div class="timeline-resize" data-ui-title="editor.tlResize"></div>' +
          '<header class="timeline-head"><span class="tl-title" data-ui-title="editor.tlTitle">' + uiIcon('timeline') + '</span>' +
            '<span class="tl-transport"><button data-tl="play" data-ui-title="editor.playSlide" data-ui-aria-label="editor.playSlide">' + uiIcon('play') + '</button>' +
            '<button data-tl="stop" disabled data-ui-title="editor.playStopTooltip" data-ui-aria-label="editor.playStop">' + uiIcon('stop') + '</button>' +
            '<output class="tl-time" aria-hidden="true">0.00 s</output></span>' +
            '<span class="timeline-sections"></span><span class="editor-bar-spacer"></span>' +
            '<button data-tl="key-here" data-ui-title="editor.tlKeyHereTooltip">' + uiIcon('diamond') + '<span data-ui="editor.tlKeyHere"></span></button>' +
            '<button data-tl="graph" aria-pressed="false" data-ui-title="editor.tlGraphTooltip">' + uiIcon('spline') + '<span data-ui="editor.tlGraph"></span></button>' +
            '<button data-tl="ease" data-ui="editor.tlEase" data-ui-title="editor.tlEaseTooltip"></button>' +
            '<span class="tl-zoom"><button data-tl="zoom-out" data-ui-title="editor.tlZoomOut" data-ui-aria-label="editor.tlZoomOut">' + uiIcon('minus') + '</button>' +
            '<button data-tl="zoom-fit" data-ui="editor.tlFit" data-ui-title="editor.tlFitTooltip"></button>' +
            '<button data-tl="zoom-in" data-ui-title="editor.tlZoomIn" data-ui-aria-label="editor.tlZoomIn">' + uiIcon('plus') + '</button></span>' +
            '<button data-tl="close" data-ui-title="editor.tlHide" data-ui-aria-label="editor.tlHide">' + uiIcon('close') + '</button></header>' +
          '<div class="timeline-body"></div><div class="tl-readout" hidden></div>' +
        '</section>' +
        '<div class="editor-bottom"><div class="editor-bottom-bar"><p class="editor-bottom-hint" data-ui="editor.bottomBarHint"></p></div>' +   // an upright tablet: the selection's controls and the slides in the room under the slide (js 20f editorFilmstrip)
          '<ul class="editor-filmstrip" role="list" data-ui-aria-label="editor.filmstrip"></ul></div>' +
        '<footer class="editor-statusbar">' +   // save state · slide n / m · the selection · zoom, grid, snap
          '<span class="editor-status" aria-live="polite"></span><span class="editor-file">' + uiIcon('file') + '<span></span></span>' +
          '<span class="status-slide"></span><span class="status-selection"></span><span class="status-overflow" role="button" tabindex="0" hidden></span>' +
          '<button class="editor-view-toggle editor-strip-toggle" data-action="toggle-filmstrip" aria-pressed="true" data-ui="editor.stripToggle" data-ui-title="editor.stripToggleTooltip"></button>' +   // (an upright tablet only)
          '<button class="editor-form-switch" data-form="toggle" aria-pressed="false" data-ui-title="editor.formSwitchTooltip"></button>' +   // the form view (section 20g)
          '<span class="editor-zoom"><span class="status-group" role="group" data-ui-aria-label="editor.zoomGroup"><button data-action="zoom-out" data-ui-title="editor.zoomOut" data-ui-aria-label="editor.zoomOut">' + uiIcon('minus') + '</button>' +
          '<button class="editor-zoom-level" data-action="zoom-fit" data-ui-title="editor.zoomFit">100%</button>' +
          '<button data-action="zoom-in" data-ui-title="editor.zoomIn" data-ui-aria-label="editor.zoomIn">' + uiIcon('plus') + '</button></span>' +
          '<span class="status-group status-view" role="group" data-ui-aria-label="editor.viewGroup">' +
          '<button class="editor-view-toggle" data-action="view-grid" aria-pressed="false" data-ui-title="editor.gridTooltip" data-ui-aria-label="editor.grid">' + uiIcon('grid') + '</button>' +
          '<button class="editor-view-toggle" data-action="view-snap" aria-pressed="true" data-ui-title="editor.snapTooltip" data-ui-aria-label="editor.snap">' + uiIcon('snap') + '</button>' +
          '<button data-action="guide-add-x" data-ui-title="editor.guideAddX" data-ui-aria-label="editor.guideVertical">' + uiIcon('guideV') + '</button>' +
          '<button data-action="guide-add-y" data-ui-title="editor.guideAddY" data-ui-aria-label="editor.guideHorizontal">' + uiIcon('guideH') + '</button></span>' +
          '<span class="status-group status-view" role="group" data-ui-aria-label="editor.tlTitle"><button class="editor-view-toggle" data-action="view-timeline" aria-pressed="true" data-ui-title="editor.tlToggleTooltip" data-ui-aria-label="editor.tlTitle">' + uiIcon('timeline') + '</button></span></span>' +
        '</footer>' +
        '<div class="editor-dialog" aria-labelledby="editorDialogTitle" hidden><div class="editor-dialog-card"><div class="editor-dialog-head"><span class="editor-dialog-icon" aria-hidden="true" hidden></span><h2 id="editorDialogTitle" data-ui="editor.chooseTemplate"></h2>' +
          '<button data-action="close-dialog" data-ui="editor.cancel"></button></div><div class="editor-template-grid"></div></div></div>';
      deck.appendChild(element);
      // state classes instead of :has() on big containers (that cost a style pass over the whole editor on every typed letter): has-dialog (openDialog), has-textbar (the text bar), has-menu here
      new MutationObserver(records => { if (records.some(record => record.type === 'attributes' ? record.target.matches('.editor-menu') : [...record.addedNodes, ...record.removedNodes].some(node => node.matches && node.matches('.editor-menu')))) deck.classList.toggle('has-menu', !!deck.querySelector('.editor-menu:not([hidden])')); }).observe(deck, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
      applyInterfaceTexts(element);
      modalWindow.wire(element.querySelector('.editor-dialog'));
      element.addEventListener('click', event => {
        const button = event.target.closest('button[data-action]');
        // blur after a click: the element keys work right away; pressed with the keyboard (Enter, Space: no click count) it keeps the keyboard
        if (button && element.contains(button)) { if (event.detail) button.blur(); this.runAction(button.dataset.action, button); }
        const tab = event.target.closest('.editor-tabs button[data-tab]');
        if (tab) { if (event.detail) tab.blur(); this.panelTab = tab.dataset.tab; this.renderPanel(); }
      });
      // the panel's tabs: ← → go to the next tab and open it (as tabs do everywhere)
      element.addEventListener('keydown', event => { this.byKeyboard = true; this.tabStep = event.key === 'Tab' ? (event.shiftKey ? -1 : 1) : 0; }, true);   // (before any part's own key handler redraws the panel: the keyboard keeps its place)
      element.querySelector('.editor-tabs').addEventListener('keydown', event => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight' && event.key !== 'Home' && event.key !== 'End') return;
        const tabs = Array.from(element.querySelectorAll('.editor-tabs button[data-tab]'));
        const index = tabs.indexOf(document.activeElement);
        if (index < 0) return;
        event.preventDefault();
        event.stopPropagation();   // (the arrows must not also move the selected element)
        const next = tabs[event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
        next.focus();
        this.panelTab = next.dataset.tab;
        this.renderPanel();
      });
      this.setUpSlideList();
      editorCanvas.setUp(element);
      editorTools.setUp();
      editorLayers.setUp();
      editorTouch.setUp();   // tablets and phones: gestures, drawers, the keyboard (section 20f; before the docks' layout)
      editorForm.setUp();   // the form view (section 20g)
      editorCommands.setUp();   // the menu bar, the docks, the status bar (section 20c)
      editorMotion.setUp();   // Draw a path (section 20b)
      editorTimeline.setUp();   // the animation panel (section 20d)
      editorCode.setUp();   // the Code tab (section 20e)
      // the name field of "+ Save as style" (section 20): Cancel keeps the keyboard in it (its change would save the name);
      // Esc, or leaving it empty, closes it
      element.addEventListener('mousedown', event => { if (event.target.closest('[data-action="text-style-cancel"]') || (event.target.closest('.editor-bar [data-action="undo"]') && document.activeElement && document.activeElement.isContentEditable)) event.preventDefault(); });   // (Undo keeps the typing where it is: a new empty point is undone, not deleted first)
      element.addEventListener('focusout', event => {
        if (!event.target.matches('[data-tool-field="newTextStyle"]') || event.target.value.trim()) return;
        setTimeout(() => {
          if (!editorLayers.namingStyle) return;
          editorLayers.namingStyle = false;
          if (!element.querySelector('.editor-panel-body').contains(document.activeElement)) this.renderPanel();   // (another field you went to keeps its place)
        }, 0);
      });
      element.addEventListener('pointerdown', event => {
        this.escapeAt = 0; this.byKeyboard = false;   // (a click ends "press Esc again")
        this.pointedField = event.target.closest('input, textarea, select');
        this.holdPanel = this.fieldsTyped.has(document.activeElement) && !!event.target.closest('.editor-panel-body');   // (typed, then a click: the panel is drawn again after the click, not under it)
      }, true);
      ['pointerup', 'pointercancel'].forEach(type => window.addEventListener(type, () => { if (this.holdPanel) setTimeout(() => { this.holdPanel = false; this.renderPanel(); }); }, true));
      // a field typed in since it got the keyboard or since its value went in: Ctrl+Z undoes its own typing (fieldUndoesItself)
      element.addEventListener('input', event => { if (event.target.matches('input, textarea')) this.fieldsTyped.add(event.target); }, true);
      ['change', 'focusin'].forEach(type => element.addEventListener(type, event => this.fieldsTyped.delete(event.target), true));
      element.querySelector('.editor-panel-body').addEventListener('change', event => this.onPanelChange(event));
      // a section's heading folds or opens it (a click, or Enter / Space on it)
      element.querySelector('.editor-panel-body').addEventListener('click', event => {
        const head = event.target.closest('.editor-section-head');
        if (head) this.toggleSection(head);
      });
      element.querySelector('.editor-panel-body').addEventListener('keydown', event => {
        const head = event.target.closest('.editor-section-head');
        if (head && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); event.stopPropagation(); this.toggleSection(head); }
      });
      // leaving or reloading the page: a draft not written yet starts now; while it is still being written (the page
      // would end before the browser database finishes) the browser asks "Leave site?", also with the editor closed.
      // With the editor open and changes unsaved it always asks; with it closed a written draft keeps the changes.
      window.addEventListener('beforeunload', event => {
        runSafely('typing', () => editorCanvas.finishTyping());   // (words typed in the last 400 ms are written back first, so the draft and the question see them)
        if (this.draftPending) this.flushDraft();
        const writing = this.draftWrites > 0;
        if (writing || (this.dirty && (this.isOpen() || this.draftFailed))) { event.preventDefault(); event.returnValue = ''; }
      });
      // the page is hidden or left (another tab, the window closed): the latest change goes into the draft at once
      const draftNow = () => { if (this.draftPending) this.flushDraft(); };
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { runSafely('typing', () => { if (editorCanvas.typingRecorded) editorCanvas.writeBack(); }); draftNow(); } });   // (hidden: the typed words are written, typing goes on)
      window.addEventListener('pagehide', () => { runSafely('typing', () => editorCanvas.finishTyping()); draftNow(); });
    },
    runAction(action, button) {
      // while the slide plays on the canvas, a change first brings the still slide back (the playing copy is never written)
      if (editorTools.playStep >= 0 && !/^(play-|zoom-|view-|motion-|bar-animate$|bar-more$|bar-styles$|bar-align$|bar-appear$|slide-pace$|view-timeline$|code-run$|code-stop$|motion-mine-save$|motion-mine-export$|motion-mine-import$|motion-mine-remove$|morph-pair$|motion-orient$|select-path$|shortcuts$|close-dialog$|command-palette$|pin-)/.test(action)) editorTools.stopPlaying();
      // the name of the undo step this button makes (History list): its text, or its title when the text is only a sign (↑, +)
      const caption = button && (button.querySelector(':scope > span') || button);
      const text = caption ? caption.textContent.replace(/[▶■↑↓]/g, '').replace(/\s+/g, ' ').trim() : '';
      this.nextLabel = button ? (historyLabel(text.length >= 3 ? text : String(button.getAttribute('title') || text).replace(/\s*\(.*?\)\s*$/, '')) || null) : null;
      // (no button: a key or a command: its name in the menus, e.g. "Delete", "Duplicate", never just "Change")
      if (!this.nextLabel) { const command = editorCommands.commandById(action); if (command) this.nextLabel = historyLabel(ui(command[1]).replace(/…$/, '')); }
      try { this.runActionNamed(action, button); } finally { this.nextLabel = null; }
    },
    runActionNamed(action, button) {
      const actions = {
        undo: () => this.undo(), redo: () => this.redo(), play: () => this.playFromHere(), 'export-pdf': () => this.exportPdf(), 'print-handout': () => this.exportPdf(true),
        settings: () => settingsPanel.open(), save: () => this.save(), 'save-as': () => this.saveAs(), new: () => this.openNewDialog(), 'new-start': () => { this.closeDialog(); this.newPresentation(button.dataset.starter); },
        close: () => this.close(), 'add-slide': () => this.openTemplateDialog(), 'duplicate-slide': () => this.duplicateSlide(), 'duplicate-glide': () => this.duplicateSlide(true),
        'delete-slide': () => this.deleteSlide(), 'slide-up': () => this.moveSelectedBy(-1), 'slide-down': () => this.moveSelectedBy(1),
        'close-dialog': () => this.closeDialog(),
        'data-tables': () => editorTables.open(), 'data-unlink': () => editorTables.unlink(), 'block-make': () => editorBlocks.make(), 'block-update': () => editorBlocks.updateAll(), 'block-detach': () => editorBlocks.detach(), 'block-window': () => editorBlocks.open(),   // round 19B
        'command-palette': () => editorCommands.openPalette(),
        'export-clean': () => this.exportWithoutEditor(),
        'export-no-presenter': () => this.exportWithout({ presenter: true }),
        'export-slides-only': () => exportScope.open(),   // Save a copy with the slides only…: which slides first (round 16B)
        'add-template': () => {
          const source = button.dataset.template === '' ? this.blankSlide() : this.templateScenes().find(scene => scene.getAttribute('data-name') === button.dataset.template);
          if (source) layoutFinder.used(button.dataset.template);   // (+ Slide › Recent)
          if (source && this.layoutChange) this.changeLayout(source);   // Change layout…: this slide in that layout
          else if (source) this.addSlide(source);
        },
        'change-layout': () => this.openTemplateDialog(true),
        'outline-slides': () => outlineSlides.open(),   // Slide › Slides from an outline…
        'replace-logo': () => editorCanvas.pickFile('image/*', file => editorCanvas.replaceLogo(file)),
        'talk-versions': () => editorRoutes.open(),   // All slides › Talk versions…
      };
      if (actions[action]) runSafely('editor: ' + action, actions[action]);
      else if (!editorTools.runAction(action, button) && !editorComments.runAction(action, button) && !editorLayers.runAction(action, button) && !editorMotion.runAction(action, button) && !editorCommands.runAction(action, button) && !editorCode.runAction(action)) editorCanvas.runAction(action, button);
    },
    /** `opened`: the slide that was open until now, when only another slide was opened (the slide list then moves two marks, nothing more). */
    renderAll(opened) {
      if (!this.element || !this.model) return;
      // (the slides on the canvas show the fonts chosen for all slides: the live deck gets the model's two marks)
      ['data-font-headings', 'data-font-text', 'data-text-scale'].forEach(name => { const value = this.model.getElementById('deck').getAttribute(name); if (value) deck.setAttribute(name, value); else deck.removeAttribute(name); });
      this.renderStatus();
      runSafely('languages', () => editorLanguages.renderBar());   // the language switcher, and the Translations window (round 25A)
      if (!opened || !this.markOpenLine(opened)) this.renderSlideList();
      editorCanvas.render(this.selected);
      this.renderPanel();
      editorMotion.restoreScrub();   // a redraw after a change keeps the slide at the playhead (section 20b)
      editorCommands.showHint();   // an empty slide says how to start (section 20c)
      if (this.overviewOpen()) editorLayers.openOverview({ redraw: true });   // after a move, undo or redo: the overview shows the new order
      if (editorRoutes.isOpen()) editorRoutes.render();   // the Talk versions window too
      if (mediaInventory.isShown()) mediaInventory.render();   // and the Pictures and media window (after an undo or redo it shows the files as they are now)
      if (editorTables.isOpen()) editorTables.render();   // the Data tables window and the Reusable blocks window (round 19B)
      if (editorBlocks.isOpen()) editorBlocks.render();
    },
    renderStatus() {
      if (!this.element) return;
      this.element.querySelector('.editor-file > span').textContent = currentFileName();
      const status = this.element.querySelector('.editor-status'), statusText = this.saving ? ui('editor.statusSaving') : this.dirty ? ui(this.draftFailed ? 'editor.statusDraftFailed' : 'editor.statusUnsaved') : ui(this.draftsOff ? 'editor.statusDraftsOff' : 'editor.statusSaved');
      const justSaved = status.classList.contains('is-saving') && !this.saving && !this.dirty;   // (a save just ended well: the dot turns into a check for a moment)
      if (status.textContent !== statusText) { status.textContent = statusText; playAgain(status, 'is-changed'); }   // (Saving, Saved, Unsaved: the words slide in when they change)
      if (justSaved) { status.classList.add('is-saved-now'); setTimeout(() => status.classList.remove('is-saved-now'), 2000); }
      status.classList.toggle('is-unsaved', this.dirty);
      status.classList.toggle('is-saving', !!this.saving);   // (the dot before the words: css/13)
      if (this.isOpen()) document.title = (this.dirty ? '● ' : '') + currentFileName() + ' — ' + ui('editor.title');   // as a desktop program's window
      this.element.querySelector('[data-action="undo"]').disabled = !this.history.length;
      this.element.querySelector('[data-action="redo"]').disabled = !this.future.length;
      this.element.dataset.undoSteps = this.history.length;   // (how many undo steps there are: lets a test see whether an action changed the work)
    },

    /* ---- The slide list (left) ---- */
    setUpSlideList() {
      const list = this.element.querySelector('.editor-slide-list');
      let dragged = null;
      // a click on a slide gives the keyboard back to the editor's keys (as before); only F6 puts it in the list
      list.addEventListener('click', event => { if (event.detail && list.contains(document.activeElement)) document.activeElement.blur(); }, true);
      // picked slides are "in hand" (Delete deletes them) until you click or type anywhere outside the list
      ['pointerdown', 'focusin'].forEach(type => this.element.addEventListener(type, event => { if (!list.contains(event.target)) this.picksInHand = false; }, true));
      // with the keyboard in the list (F6): ↑ ↓ Home End choose a slide, Enter goes to that slide
      list.addEventListener('keydown', event => {
        if (event.ctrlKey || event.metaKey || event.altKey || !event.target.matches('li[data-index]')) return;
        const scenes = this.modelScenes(), index = scenes.indexOf(this.selected);
        const next = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: scenes.length - 1 }[event.key];
        if (next !== undefined) {
          event.preventDefault();
          event.stopPropagation();   // (not also: move the selected element)
          if (scenes[next] && next !== index) this.select(scenes[next]);
        } else if (event.key === 'Enter') {
          event.preventDefault();
          event.stopPropagation();
          this.focusRegion(0);
        }
      });
      list.addEventListener('click', event => {
        const item = event.target.closest('li[data-index]');
        if (!item) return;
        const scene = this.modelScenes()[Number(item.dataset.index)];
        // Ctrl+click or Shift+click: several slides picked (with the open one), for "Use on the selected slides"
        if ((event.ctrlKey || event.metaKey || event.shiftKey) && scene && this.selected) {
          editorCanvas.selectElement(null);   // (Delete is for the picked slides now, not an element)
          this.picksInHand = true;   // (Delete now deletes the picks: js 17-editor-panel)
          this.slidePicks = this.slidePicks || new Set();
          if (!this.slidePicks.size) this.slidePicks.add(this.selected.getAttribute('data-name'));
          const name = scene.getAttribute('data-name'), scenes = this.modelScenes();
          if (event.shiftKey) {   // Shift: every slide from the open one to this one
            const [from, to] = [scenes.indexOf(this.selected), scenes.indexOf(scene)].sort((a, b) => a - b);
            this.slidePicks = new Set(scenes.slice(from, to + 1).map(between => between.getAttribute('data-name')));   // (a second Shift+click makes the range shorter again)
          } else if (this.slidePicks.has(name) && scene !== this.selected) this.slidePicks.delete(name); else this.slidePicks.add(name);
          this.renderSlideList();
          this.renderPanel();
          if (this.slidePicks.size === 2 || event.shiftKey) showToast(ui('editor.slidesPicked', { count: this.slidePicks.size }));   // (said once, not on every Ctrl+click)
          return;
        }
        this.slidePicks = null;
        this.select(scene);
      });
      list.addEventListener('dragstart', event => {
        const item = event.target.closest('li[data-index]');
        if (!item) return;
        dragged = this.modelScenes()[Number(item.dataset.index)];
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', item.dataset.index);
        // the picture that follows the pointer: the slide's own small picture with its number (made off screen, gone at once)
        const thumb = item.querySelector('.editor-thumb'), ghost = thumb.cloneNode(true);
        ghost.classList.add('editor-drag-ghost');
        ghost.style.width = thumb.offsetWidth + 'px';
        const group = this.pickedSlides() && this.pickedSlides().includes(dragged) ? this.pickedSlides().length : 0;   // (picked slides go together: the picture says how many)
        ghost.dataset.number = item.querySelector('.editor-slide-number').textContent + (group ? ' +' + (group - 1) : '');
        this.element.appendChild(ghost);
        event.dataTransfer.setDragImage(ghost, 24, 24);
        setTimeout(() => { ghost.remove(); (group ? list.querySelectorAll('.is-picked') : [item]).forEach(each => each.classList.add('is-dragging')); });
      });
      // where the dragged slide would land: before the line the pointer is on, or (its lower half) before the next one
      const landing = event => {
        const item = event.target.closest('li[data-index]');
        if (!item) return null;
        const after = event.clientY > item.getBoundingClientRect().top + item.offsetHeight / 2;
        return { item, after, target: this.modelScenes()[Number(item.dataset.index) + (after ? 1 : 0)] || null };
      };
      const clearMarks = () => list.querySelectorAll('.is-drop-before, .is-drop-after, .is-dragging').forEach(other => other.classList.remove('is-drop-before', 'is-drop-after', 'is-dragging'));
      list.addEventListener('dragover', event => {
        const spot = landing(event);
        if (!dragged || !spot) return;
        event.preventDefault();
        list.querySelectorAll('.is-drop-before, .is-drop-after').forEach(other => other.classList.remove('is-drop-before', 'is-drop-after'));
        spot.item.classList.add(spot.after ? 'is-drop-after' : 'is-drop-before');
      });
      list.addEventListener('dragover', event => { if (dragged && !event.target.closest('li[data-index]')) event.preventDefault(); });   // below the last slide: to the end
      list.addEventListener('drop', event => {
        const spot = landing(event);
        clearMarks();
        if (!dragged) return;
        event.preventDefault();
        const all = this.modelScenes();
        const target = spot ? spot.target : null;
        const group = this.pickedSlides(), moving = group && group.includes(dragged) ? group : null;   // (a picked slide dragged: all the picked slides go, in their order)
        const staysPut = !moving && (target === dragged || all[all.indexOf(dragged) + 1] === target || (!target && all[all.length - 1] === dragged));
        if (!staysPut) this.moveSlide(moving || dragged, target);
        dragged = null;
      });
      list.addEventListener('dragend', () => { dragged = null; clearMarks(); });
    },
    renderSlideList() {
      const list = this.element.querySelector('.editor-slide-list');
      const hadKeyboard = list.contains(document.activeElement);   // (drawn again: the keyboard stays on the open slide)
      const assets = this.modelAssets();
      // a slide that did not change keeps its picture (only the slide that changed is built again); other files: all again
      const assetsBlock = this.model.getElementById('deckAssets'), assetsText = assetsBlock ? assetsBlock.textContent : '';
      if (!this.listPictures || this.listPicturesAssets !== assetsText) { this.listPictures = new Map(); this.listPicturesAssets = assetsText; }
      if (!list.hasFitWatch) {   // (one listener for all lines, in the capture phase: the event does not bubble; the cover title of a line is fitted when the line comes into view)
        list.hasFitWatch = true;
        list.addEventListener('contentvisibilityautostatechange', event => { if (!event.skipped && event.target.parentElement === list) fitListPicture(event.target); }, true);
      }
      const livePictures = new Set(), items = [], freshStages = [], chapters = this.chapterRuns();
      this.modelScenes().forEach((scene, index) => {
        const selected = scene === this.selected, picked = !!this.slidePicks && this.slidePicks.has(scene.getAttribute('data-name'));
        // (kept by the slide's name, not the slide's element: Undo and Redo make every slide a new element, and no picture has to be built again for them; round 30A)
        const pictureKey = scene.getAttribute('data-name') || '', repeated = livePictures.has(pictureKey);   // (two slides with one name: the second gets no kept picture)
        let picture = repeated ? null : this.listPictures.get(pictureKey);
        livePictures.add(pictureKey);
        const stamp = this.slideChanged.get(scene);   // (the same slide element, not changed since its line was drawn: its HTML is not written out to compare)
        const markup = picture && picture.node === scene && picture.stamp === stamp ? picture.markup : scene.outerHTML;
        // nothing changed in this slide's line (its slide, its number, selected or picked): the same line stays in the list
        if (picture && picture.item && picture.markup === markup && picture.index === index && picture.selected === selected && picture.picked === picked && picture.chapter === chapters[index].size + chapters[index].text) {
          picture.item.classList.remove('is-drop-before', 'is-drop-after', 'is-dragging', 'is-lifted');   // (marks of a drag that is over)
          Object.assign(picture, { node: scene, stamp });
          items.push(picture.item);
          return;
        }
        const newCopy = !picture || picture.markup !== markup;   // (a line drawn again for another number keeps its picture, already fitted)
        if (newCopy) { picture = { markup, copy: editorCanvas.stillCopyOf(scene, assets) }; if (!repeated) this.listPictures.set(pictureKey, picture); }
        const item = document.createElement('li');
        item.dataset.index = index;
        item.draggable = true;
        item.setAttribute('role', 'option');
        item.setAttribute('aria-selected', String(selected));
        item.tabIndex = selected ? 0 : -1;   // one stop for Tab: the open slide (the arrows go on from it)
        item.classList.toggle('is-selected', selected);
        item.classList.toggle('is-picked', picked);
        item.classList.toggle('is-skipped', scene.hasAttribute('data-skip'));
        item.classList.toggle('is-in-chapter', chapters[index].size > 1);
        const badges = (scene.hasAttribute('data-backup') ? '<span class="editor-badge" data-ui="editor.badgeBackup"></span>' : '') +
          (scene.hasAttribute('data-skip') ? '<span class="editor-badge" data-ui="editor.badgeSkipped"></span>' : '') +
          (scene.querySelector('[data-editor-note]:not([data-editor-note-done])') ? '<span class="editor-badge" data-ui="editor.badgeComments" data-ui-title="editor.badgeCommentsTooltip"></span>' : '');
        item.innerHTML = (chapters[index].text ? '<span class="editor-chapter-label">' + escapeHtml(chapters[index].text) + '</span>' : '') + '<span class="editor-slide-number">' + (index + 1) + '</span><div class="editor-thumb still-slide"><div class="editor-thumb-stage"></div></div>' +
          '<span class="editor-slide-title">' + escapeHtml(editorLanguages.titleOf(scene) || scene.getAttribute('data-name')) + '</span>' + badges;
        item.setAttribute('aria-label', [(index + 1) + '. ' + (editorLanguages.titleOf(scene) || scene.getAttribute('data-name'))].concat(scene.hasAttribute('data-backup') ? ui('editor.badgeBackup') : [], scene.hasAttribute('data-skip') ? ui('editor.badgeSkipped') : [], badges.includes('badgeComments') ? ui('editor.badgeCommentsTooltip') : []).join(', '));   // (rows out of view draw no text: content-visibility)
        const pictureStage = item.querySelector('.editor-thumb-stage');
        pictureStage.appendChild(picture.copy);
        freshStages.push(pictureStage);
        Object.assign(picture, { item, node: scene, stamp, index, selected, picked, chapter: chapters[index].size + chapters[index].text });
        items.push(item);
      });
      // the list becomes these lines in this order: lines already in place are not touched (no new layout for them)
      items.forEach((item, position) => { if (list.children[position] !== item) list.insertBefore(item, list.children[position] || null); });
      while (list.children.length > items.length) list.lastElementChild.remove();
      this.listPictures.forEach((picture, pictureKey) => { if (!livePictures.has(pictureKey)) this.listPictures.delete(pictureKey); });
      applyInterfaceTexts(list);
      scaleSlideList(list, freshStages);
      this.showOpenLine(list, hadKeyboard);
    },
    /** The open slide's line glides into view and keeps the keyboard (Find or the form view went to another slide). */
    showOpenLine(list, hadKeyboard) {
      const selectedItem = list.querySelector('.is-selected');
      if (selectedItem) selectedItem.scrollIntoView({ block: 'nearest', behavior: motion.reduced ? 'auto' : 'smooth' });
      if (hadKeyboard && selectedItem) selectedItem.focus({ preventScroll: true });
      if (editorFilmstrip.active()) runSafely('slide strip', () => editorFilmstrip.render());   // (an upright tablet: the row under the slide follows every change, only the changed slides' pictures are built again; round 26B)
    },
    /** Another slide was opened (`from`: the one before): the two lines swap their marks, the other lines stay. False when the list
        is not as drawn (a slide added, moved or changed since): it must be drawn again. */
    markOpenLine(from) {
      const list = this.element.querySelector('.editor-slide-list'), scenes = this.modelScenes();
      const line = scene => {
        const index = scenes.indexOf(scene), picture = this.listPictures && this.listPictures.get(scene.getAttribute('data-name') || '');
        return index >= 0 && picture && picture.item === list.children[index] && picture.node === scene && picture.stamp === this.slideChanged.get(scene) && picture.index === index ? picture : null;
      };
      const before = from && line(from), now = this.selected && line(this.selected);
      if (list.children.length !== scenes.length || this.slidePicks || list.querySelector('.is-picked') || (from && !before) || !now) return false;
      const hadKeyboard = list.contains(document.activeElement);
      [[before, false], [now, true]].forEach(([picture, on]) => {
        if (!picture) return;
        Object.assign(picture, { selected: on });
        picture.item.classList.toggle('is-selected', on);
        picture.item.setAttribute('aria-selected', String(on));
        picture.item.tabIndex = on ? 0 : -1;
      });
      this.showOpenLine(list, hadKeyboard);
      return true;
    },
    /** The chapters of the slide list: slides in a row with the same title. Per slide: the length of its chapter and, on the first
        slide of a chapter of two or more, the heading the list shows above it. */
    chapterRuns() {
      const all = this.modelScenes(), key = scene => scene.getAttribute('data-title') || scene.getAttribute('data-name'), runs = [];
      for (let first = 0; first < all.length;) {
        let last = first;
        while (last + 1 < all.length && key(all[last + 1]) === key(all[first])) last++;
        for (let at = first; at <= last; at++) runs[at] = { size: last - first + 1, text: at === first && last > first ? ui('editor.chapterLabel', { title: editorLanguages.titleOf(all[first]) || key(all[first]), count: last - first + 1 }) : '' };
        first = last + 1;
      }
      return runs;
    },
    /** F6 (Shift+F6 back) goes round the editor's parts, as in Office and Windows: 0 the slide, 1 the slide list,
        2 the panel, 3 the menu bar. A part that is not on screen (a hidden dock) is skipped. A short note says where the keyboard is. */
    cycleRegion(back) {
      const active = document.activeElement;
      const now = active && active.closest('.editor-slides') ? 1 : active && active.closest('.editor-panel') ? 2 : active && active.closest('.editor-bar') ? 3 : 0;
      for (let step = 1; step <= 4; step++) {
        const region = (now + (back ? -step : step) + 4) % 4;
        if (this.focusRegion(region)) return;
      }
    },
    focusRegion(region) {
      const target = region === 1 ? this.element.querySelector('.editor-slide-list li[tabindex="0"]')
        : region === 2 ? this.element.querySelector('.editor-tabs button[aria-selected="true"]')
        : region === 3 ? this.element.querySelector('.editor-menubar button')
        : this.element.querySelector('.editor-canvas');
      if (!target || !target.getClientRects().length) return false;
      const dock = target.closest('.editor-dock');
      const sliding = !!dock && !editorCommands.layout[dock.dataset.dock] && !dock.classList.contains('is-open');
      if (sliding) editorCommands.openDock(dock.dataset.dock);   // a dock that only shows on hover: shown now
      // the slide area takes the keyboard only for F6 (always focusable, a click on the slide would take it: other code expects the page to keep it)
      if (region === 0) { target.tabIndex = -1; target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true }); }
      target.focus({ preventScroll: region !== 1 });
      if (document.activeElement !== target) {
        if (!sliding) return false;
        setTimeout(() => target.focus({ preventScroll: region !== 1 }), 160);   // (it becomes visible as it slides in: .14 s, css/13)
      }
      showToast(ui('editor.regionNow', { region: ui(['editor.regionSlide', 'editor.slides', 'editor.dockPanel', 'editor.menubar'][region]) }));
      return true;
    },
    /** What has the keyboard in the panel, said so that the same control can be found after the panel is drawn
        again: its kind, its data-* attributes, which of the alike it is, and where it is in the panel. */
    focusSignature(body) {
      const nowhere = document.activeElement === document.body;   // (an edited field was left: its change comes before the keyboard lands)
      const clicked = !this.byKeyboard && this.pointedField && body.contains(this.pointedField) && (nowhere || document.activeElement === this.pointedField);   // (a click on another field)
      const left = nowhere && !clicked && this.leftField && body.contains(this.leftField);   // (Tab out of it)
      const active = clicked ? this.pointedField : left ? this.leftField : document.activeElement;
      if (!active || active === body || !body.contains(active)) return null;
      const all = Array.from(body.querySelectorAll(PANEL_FOCUSABLE));
      const attributes = Array.from(active.attributes).filter(attribute => /^data-(?!ui|unit|kind)/.test(attribute.name)).map(attribute => [attribute.name, attribute.value]);
      const alike = element => element.tagName === active.tagName && attributes.every(([name, value]) => element.getAttribute(name) === value);
      return { tab: this.shownTab, alike, occurrence: all.filter(alike).indexOf(active), hasAttributes: attributes.length > 0, step: left ? this.tabStep : 0, clicked };
    },
    /** After the redraw (the same tab, the last thing done was a key): the same control gets the keyboard back. */
    restoreFocus(body, signature) {
      // (only for keyboard work: after a click the keyboard goes back to the slide's keys, as it always did)
      if (!signature || (!this.byKeyboard && !signature.clicked) || signature.tab !== this.panelTab || (document.activeElement && document.activeElement !== document.body && !body.contains(document.activeElement))) return;
      const matches = signature.hasAttributes ? Array.from(body.querySelectorAll(PANEL_FOCUSABLE)).filter(signature.alike) : [];
      let target = matches[signature.occurrence] || matches[0];
      if (target && signature.step) {   // (it was left with Tab: the next control, Shift+Tab the one before)
        const all = Array.from(body.querySelectorAll(PANEL_FOCUSABLE)).filter(control => !control.disabled && control.offsetParent);
        target = all[all.indexOf(target) + signature.step] || (signature.step < 0 ? this.element.querySelector('.editor-tabs .is-selected') : target);   // (before the first: the panel's tab)
      }
      if (target && !target.disabled) target.focus({ preventScroll: true });   // (gone: the keyboard goes back to the slide's keys, as before)
    },

