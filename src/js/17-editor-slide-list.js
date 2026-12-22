//@ Section 17: editor methods for drawing the slide list, its pictures, the open line and focus regions, second half of 17-editor-slides-2.
//@ inside: const editor = { ... } (from 17-editor-slides-2)
//@ uses: editor, editorCanvas, editorTools, showToast, editorLanguages, motion, editorCommands, runSafely, slideRefs, setPlainText, editorTouch, slideWordsHtml, slideGaps, slideChapters, uiIcon, editorTalkView (from 17-editor-core-editor, 18-editor-canvas, 19-tools-animations-2, 03c-interface, 17-editor-languages, 05-sync, 20c-commands-menus, 03-helpers, 04b-languages, 03-helpers-slide-refs, 20f-editor-touch-start, 17-editor-routes-view)
//@ where: editor-only
    /** Draws the slide list again: a small picture of each slide, its number and marks. */
    renderSlideList() {
      this.redrawParts.delete('list');
      const list = this.element.querySelector('.editor-slide-list');
      const hadKeyboard = list.contains(document.activeElement);   // (drawn again: the keyboard stays on the open slide)
      const assets = this.modelAssets();
      this.keepListPictures(assets);
      this.watchListFit(list);
      const livePictures = new Set(), items = [], freshStages = [], chapters = this.chapterRuns(), scenesNow = this.modelScenes();
      // the pictures of the lines around the open slide are built now, the others in free moments (fillListPictures): opening a big file does not wait for all of them
      const openAt = scenesNow.indexOf(this.selected), nearby = index => Math.abs(index - openAt) <= CONFIG.editor.listPicturesFirst;
      const folds = slideChapters.statesOf(scenesNow, chapters, openAt);   // (round 254: '' shown, 'folded' the first slide of a folded chapter, 'hidden' folded away)
      const marks = editorTalkView.marks(scenesNow);   // (round 304: each slide's talk versions and its place in the version you work in; part of the line's key, so a change renumbers the line, its picture stays)
      let waiting = false;
      const pruned = this.dropUnseenPicks(scenesNow, folds, marks);
      scenesNow.forEach((scene, index) => {
        const selected = scene === this.selected, picked = !!this.slidePicks && this.slidePicks.has(scene.getAttribute('data-name'));
        // (kept by the slide's name, not the slide's element: Undo and Redo make every slide a new element, and no picture has to be built again for them)
        const pictureKey = scene.getAttribute('data-name') || '', repeated = livePictures.has(pictureKey);   // (two slides with one name: the second gets no kept picture)
        let picture = repeated ? null : this.listPictures.get(pictureKey);
        livePictures.add(pictureKey);
        const stamp = this.slideChanged.get(scene);   // (the same slide element, not changed since its line was drawn: its HTML is not written out to compare)
        const markup = picture && picture.node === scene && picture.stamp === stamp ? picture.markup : scene.outerHTML;
        const chapterKey = chapters[index].size + chapters[index].text + folds[index] + (marks[index] ? '|' + marks[index].key : '');
        // nothing changed in this slide's line (its slide, its number, selected or picked): the same line stays in the list
        if (picture && picture.item && picture.markup === markup && picture.index === index && picture.selected === selected && picture.picked === picked && picture.chapter === chapterKey) {
          picture.item.classList.remove('is-drop-before', 'is-drop-after', 'is-dragging', 'is-lifted');   // (marks of a drag that is over)
          Object.assign(picture, { node: scene, stamp });
          items.push(picture.item);
          return;
        }
        if (picture && picture.item && picture.markup === markup && picture.selected === selected && picture.picked === picked && (picture.chapter === chapterKey || (!folds[index] && !picture.fold))) {   // (round 292: only its number or its chapter's count moved (a slide added or taken out before it): the line is renumbered where it is, its picture never leaves the page)
          this.renumberLine(picture.item, this.slideLine(scene, index, chapters[index], selected, picked, folds[index], marks[index]));
          Object.assign(picture, { node: scene, stamp, index, chapter: chapterKey });
          items.push(picture.item);
          return;
        }
        const newCopy = !picture || picture.markup !== markup;   // (a line drawn again for another number keeps its picture, already fitted)
        if (newCopy) { picture = { markup, copy: null }; if (!repeated) this.listPictures.set(pictureKey, picture); }
        const item = this.slideLine(scene, index, chapters[index], selected, picked, folds[index], marks[index]);
        Object.assign(picture, { item, node: scene, stamp, index, selected, picked, chapter: chapterKey, fold: folds[index] });
        item.listPicture = picture;
        if (folds[index] === 'hidden') { /* (folded away: its picture is made when its chapter opens) */ } else if (picture.copy || nearby(index)) freshStages.push(this.buildListPicture(picture, assets, true)); else waiting = true;
        items.push(item);
      });
      // the list becomes these lines in this order: lines already in place are not touched (no new layout for them)
      items.forEach((item, position) => { if (list.children[position] !== item) list.insertBefore(item, list.children[position] || null); });
      while (list.children.length > items.length) list.lastElementChild.remove();
      items.forEach((item, position) => { item.setAttribute('aria-posinset', position + 1); item.setAttribute('aria-setsize', items.length); });   // (a screen reader says "3 of 12")
      this.listPictures.forEach((picture, pictureKey) => { if (!livePictures.has(pictureKey)) this.listPictures.delete(pictureKey); });
      applyInterfaceTexts(list);
      scaleSlideList(list, freshStages);
      this.showOpenLine(list, hadKeyboard);
      if (waiting) this.fillListPictures(list);
      if (pruned) this.renderPanel();   // (the panel counts the picked slides)
    },
    /** Lets go of picked slides the list does not show (folded away, or left out of the version and hidden), so no action reaches them; true when some went. */
    dropUnseenPicks(scenes, folds, marks) {
      if (!this.slidePicks) return false;
      const before = this.slidePicks.size;
      scenes.forEach((scene, index) => {
        if (scene !== this.selected && (folds[index] === 'hidden' || (editorTalkView.hide && marks[index] && marks[index].off))) this.slidePicks.delete(scene.getAttribute('data-name'));
      });
      return this.slidePicks.size < before;
    },
    /** Keeps the slide-list pictures while the files and logo stay the same; a new logo or file makes every picture again. */
    keepListPictures(assets) {
      const assetsBlock = this.model.getElementById('deckAssets'), logo = this.modelStage().querySelector(':scope > .logo');
      const assetsText = assetsBlock ? assetsBlock.textContent : '', logoText = logo ? logo.outerHTML : '';   // (compared apart: joining them copied the whole block at every redraw)   // (a new logo or corner: every picture again, the logo is in each)
      if (!this.listPictures || this.listPicturesAssets !== assetsText || this.listPicturesLogo !== logoText) { this.listPictures = new Map(); this.listPicturesAssets = assetsText; this.listPicturesLogo = logoText; this.listLogo = this.listLogoOf(logo, assets); }
    },
    /** Once per list: builds the cover title of a line when it comes into view (one listener for all lines, in the capture phase: the event does not bubble). */
    watchListFit(list) {
      if (list.hasFitWatch) return;
      list.hasFitWatch = true;
      list.addEventListener('contentvisibilityautostatechange', event => {   // (each line in a task of its own: lines coming into view together never make one long task; a line is near the view before it shows)
        const item = event.target;
        if (!event.skipped && item.parentElement === list) setTimeout(() => { if (item.parentElement === list) { this.buildListPicture(item.listPicture); fitListPicture(item); } });
      }, true);
    },
    /** One line of the slide list: the head of its chapter (on a chapter's first slide), number, picture box, title, badges and talk-version marks (the picture is put in by the caller); `fold`: '', 'folded' or 'hidden'; `mark`: editorTalkView.marks' entry. */
    slideLine(scene, index, chapter, selected, picked, fold = '', mark = null) {
      const item = document.createElement('li');
      item.dataset.index = index;
      item.draggable = true;
      item.setAttribute('role', 'option');
      item.setAttribute('aria-selected', String(selected || picked));   // (round 252: picked slides are selected for a screen reader; the open one is current)
      if (selected) item.setAttribute('aria-current', 'true');
      item.tabIndex = selected ? 0 : -1;   // one stop for Tab: the open slide (the arrows go on from it)
      item.classList.toggle('is-selected', selected);
      item.classList.toggle('is-picked', picked);
      item.classList.toggle('is-skipped', scene.hasAttribute('data-skip'));
      item.classList.toggle('is-in-chapter', chapter.size > 1);
      item.classList.toggle('is-chapter-start', !!chapter.text);   // (round 254: the head of a chapter; a thin list keeps a gap and an accent tick there)
      item.classList.toggle('is-folded', fold === 'folded');
      item.classList.toggle('is-folded-away', fold === 'hidden');
      item.classList.toggle('is-off-version', !!mark && mark.off);   // (round 304: left out of the version you work in: dimmed, or hidden)
      const badges = (scene.hasAttribute('data-backup') ? '<span class="editor-badge" data-ui="editor.badgeBackup"></span>' : '') +
        (scene.hasAttribute('data-skip') ? '<span class="editor-badge is-hidden-badge" data-ui="editor.badgeSkipped"></span>' : '') +
        (scene.querySelector('[data-editor-note]:not([data-editor-note-done])') ? '<span class="editor-badge" data-ui="editor.badgeComments" data-ui-title="editor.badgeCommentsTooltip"></span>' : '');
      const wordsLanguage = editorLanguages.code() || editorLanguages.originalCode();   // (the language the list shows, as the canvas does)
      const chapterName = chapter.text ? editorLanguages.titleOf(scene) || scene.getAttribute('data-title') || scene.getAttribute('data-name') : '';
      const head = chapter.text ? '<div class="editor-chapter-head" aria-hidden="true" title="' + escapeHtml(chapter.text + (fold ? ' (' + ui('editor.chapterFoldedTip') + ')' : '')) + '"><span class="editor-chapter-fold">' + uiIcon('chevron') + '</span>' +
        '<span class="editor-chapter-label">' + slideWordsHtml(chapterName, wordsLanguage) + '</span><span class="editor-chapter-count">' + chapter.size + '</span></div>' : '';   // (round 254: fold, name and count; hidden from screen readers, the line's name says it)
      const hiddenMark = (scene.hasAttribute('data-skip') ? '<span class="editor-thumb-hidden">' + uiIcon('eyeOff') + '</span>' : '') +   // (round 254: a thin list marks a hidden slide on its picture, without a line more)
        (fold === 'folded' ? '<span class="editor-thumb-more">+' + (chapter.size - 1) + '</span>' : '');   // (round 255: a folded chapter in a thin list: "+3", the slides folded under its picture)
      item.innerHTML = head + '<span class="editor-slide-number' + (mark ? ' has-route' : '') + '" data-ui-title="editor.slideMoveTip">' + editorTalkView.numberHtml(index, mark) + '</span> <div class="editor-thumb still-slide" aria-hidden="true"><div class="editor-thumb-stage"></div>' + hiddenMark + '</div> ' +
        '<span class="editor-slide-title" title="' + escapeHtml(editorLanguages.headingOf(scene)) + '">' + slideWordsHtml(editorLanguages.headingOf(scene), wordsLanguage) + '</span> ' + badges;   // (round 305: the version marks are in the number column)
      item.title = editorLanguages.headingOf(scene);   // (the thin list of a laptop window shows no names: the pointer finds it here, round 253)
      const spoken = (chapter.text ? chapterName + ' ' : '') + (index + 1) + ' ' + editorLanguages.headingOf(scene);
      const about = [].concat(chapter.text ? ui('editor.chapterSizeSr', { count: chapter.size }) : [], fold === 'folded' ? ui('editor.chapterFoldedTip') : [], scene.hasAttribute('data-backup') ? ui('editor.badgeBackup') : [], scene.hasAttribute('data-skip') ? ui('editor.badgeSkipped') : [], badges.includes('badgeComments') ? ui('editor.badgeCommentsTooltip') : [], mark ? editorTalkView.words(mark) : []);
      if (wordsLanguage.split('-')[0] === 'en') { item.removeAttribute('lang'); item.removeAttribute('aria-describedby'); item.setAttribute('aria-label', [spoken].concat(about).join(', ')); return item; }   // (rows out of view draw no text: content-visibility)
      item.lang = wordsLanguage;   // (round 255: slides in another language: the name in that language, the English words about it a description of their own)
      item.setAttribute('aria-label', spoken);
      if (about.length) { item.insertAdjacentHTML('beforeend', '<span class="editor-slide-about" id="editor-slide-about-' + index + '" lang="en" hidden>' + escapeHtml(about.join(', ')) + '</span>'); item.setAttribute('aria-describedby', 'editor-slide-about-' + index); }
      else item.removeAttribute('aria-describedby');
      return item;
    },
    /** Gives the line `item` the number, names and marks of `fresh` (a line slideLine just made for it) and keeps its own picture box in place, so the picture is not styled and laid out again. */
    renumberLine(item, fresh) {
      item.classList.remove('is-drop-before', 'is-drop-after', 'is-dragging', 'is-lifted');
      Array.from(item.attributes).forEach(attribute => { if (!fresh.hasAttribute(attribute.name)) item.removeAttribute(attribute.name); });
      Array.from(fresh.attributes).forEach(attribute => { if (item.getAttribute(attribute.name) !== attribute.value) item.setAttribute(attribute.name, attribute.value); });
      const keep = item.querySelector(':scope > .editor-thumb'), model = fresh.querySelector(':scope > .editor-thumb');
      Array.from(item.childNodes).forEach(node => { if (node !== keep) node.remove(); });
      let before = true;
      Array.from(fresh.childNodes).forEach(node => { if (node === model) before = false; else if (before && keep) item.insertBefore(node, keep); else item.appendChild(node); });
    },
    /** Puts a slide-list line's picture in its box (built first when it is not yet); gives the box, or nothing when it already
        had it. `fresh`: the line was just made (its picture is scaled with the others; else at once, at the list's width). */
    buildListPicture(picture, assets, fresh) {
      if (!picture || !picture.item) return null;
      const stage = picture.item.querySelector('.editor-thumb-stage');
      if (picture.copy && stage.firstChild === picture.copy) return null;
      if (!picture.copy) picture.copy = editorCanvas.stillCopyOf(picture.node, assets || this.modelAssets());
      stage.appendChild(picture.copy);
      if (this.listLogo && !picture.node.hasAttribute('data-hide-logo')) stage.appendChild(this.listLogo.cloneNode(true));   // (the deck's logo in its corner, as on the slide)
      if (!fresh) scaleSlideList(picture.item.parentElement, [stage]);
      return stage;
    },
    /** The deck's logo for the slide-list pictures (null: none set, hidden, or only the "Your logo" example). */
    listLogoOf(logo, assets) {
      if (!logo || logo.hasAttribute('hidden') || !logo.querySelector('img[data-asset]') || logo.querySelector('img[data-asset="img/logo-placeholder.svg"]')) return null;
      const copy = document.importNode(logo, true);
      copy.setAttribute('aria-hidden', 'true');
      resolveAssets(copy, assets);
      return copy;
    },
    /** Builds the slide-list pictures still waiting, a few at a time in free moments. */
    fillListPictures(list) {
      if (this.listFilling) return;
      this.listFilling = true;
      whenIdle(deadline => {
        this.listFilling = false;
        const until = performance.now() + Math.max(4, deadline ? deadline.timeRemaining() - 2 : 8), assets = this.modelAssets();
        for (const item of list.children) {
          if (!item.listPicture || item.listPicture.copy || item.classList.contains('is-folded-away')) continue;
          this.buildListPicture(item.listPicture, assets);
          if (performance.now() > until) { this.fillListPictures(list); return; }
        }
      });
    },
    /** Round 306: a list scrolled a few pixels down (the first picture cut at its top) goes back to its start, when the open line stays in view. */
    unclipFirstLine(list, selectedItem) {
      if (!selectedItem.isConnected || !list.scrollTop || list.scrollTop > 24) return;
      if (selectedItem.getBoundingClientRect().bottom + list.scrollTop <= list.getBoundingClientRect().bottom) list.scrollTop = 0;
    },
    /** The open slide's line glides into view and keeps the keyboard (Find or the form view went to another slide). */
    showOpenLine(list, hadKeyboard) {
      const selectedItem = list.querySelector('.is-selected');
      cancelAnimationFrame(this.openLineFrame || 0);
      const reveal = behavior => {   // (a line already in view does not scroll)
        if (!selectedItem.isConnected) return;
        const box = selectedItem.getBoundingClientRect(), view = list.getBoundingClientRect();
        if (box.top < view.top || box.bottom > view.bottom || box.left < view.left || box.right > view.right) selectedItem.scrollIntoView({ block: 'nearest', behavior });
        setTimeout(() => this.unclipFirstLine(list, selectedItem), behavior === 'smooth' ? 450 : 0);
      };
      clearTimeout(this.openLineLater || 0);
      if (this.openLineCleanup) { this.openLineCleanup(); this.openLineCleanup = null; }   // (the look that was cancelled leaves no listeners)
      if (selectedItem) {
        this.openLineFrame = requestAnimationFrame(() => { this.openLineFrame = 0; reveal(motion.reduced ? 'auto' : 'smooth'); });   // (in the next frame, when the page is laid out anyway)
        let moved = false;   // (the person scrolled the list since: the second look leaves it where they put it)
        const userMoved = () => { moved = true; };
        ['wheel', 'touchmove', 'pointerdown', 'keydown'].forEach(type => list.addEventListener(type, userMoved, { once: true, passive: true }));
        const forget = this.openLineCleanup = () => ['wheel', 'touchmove', 'pointerdown', 'keydown'].forEach(type => list.removeEventListener(type, userMoved));
        this.openLineLater = setTimeout(() => { forget(); if (!moved) reveal('auto'); }, 400);   // (the pictures got their sizes since: the lines moved, the open one may be out of view again)
      }
      const tab = this.element.querySelector('.editor-edge-tab.is-left'), at = this.selected ? this.modelScenes().indexOf(this.selected) + 1 : 0;
      if (tab) tab.dataset.at = at > 0 ? String(at) : '';   // (a folded list's tab names the open slide's number, so the list is easy to find)
      if (hadKeyboard && selectedItem) selectedItem.focus({ preventScroll: true });
      if (editorFilmstrip.active()) runSafely('slide strip', () => editorFilmstrip.render());   // (an upright tablet: the row under the slide follows every change, only the changed slides' pictures are built again)
      requestAnimationFrame(() => runSafely('slide gaps', () => slideGaps.refresh()));   // (a touch screen: the + after the open slide follows it, round 253)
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
      if (list.children.length !== scenes.length || this.slidePicks || list.querySelector('.is-picked') || (from && !before) || !now || now.item.classList.contains('is-folded-away')) return false;   // (a slide folded away: its chapter opens, the list is drawn again)
      const hadKeyboard = list.contains(document.activeElement);
      [[before, false], [now, true]].forEach(([picture, on]) => {
        if (!picture) return;
        Object.assign(picture, { selected: on });
        picture.item.classList.toggle('is-selected', on);
        picture.item.setAttribute('aria-selected', String(on));
        if (on) picture.item.setAttribute('aria-current', 'true'); else picture.item.removeAttribute('aria-current');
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
    /** F6 (Shift+F6 back) goes round the editor's parts, as in Office and Windows: the slide, the notes under it (5, when they show), the slide list (1),
        the panel (2), the menu bar (3), the What's new card (4, when it shows). A part that is not on screen (a hidden dock) is skipped. A short note says where the keyboard is. */
    cycleRegion(back) {
      this.keyTravel = true;   // (the slide area may show its frame: focusRegion)
      const active = document.activeElement, order = [0, 5, 1, 2, 3, 4];
      const now = active && active.closest('.editor-slides') ? 1 : active && active.closest('.editor-panel') ? 2 : active && active.closest('.editor-bar') ? 3 : active && active.closest('.help-new') ? 4 : active && active.closest('.editor-notes-pane') ? 5 : 0;
      for (let step = 1; step <= order.length; step++) {
        const region = order[(order.indexOf(now) + (back ? -step : step) + order.length * 2) % order.length];
        if (this.focusRegion(region)) return;
      }
    },
    /** Puts the keyboard in a part of the editor (F6): 0 the slide, 1 the slide list, 2 the panel, 3 the menu bar, 4 the What's new card; false when that part is not on screen. */
    focusRegion(region, quiet) {
      if (region === 0 && editorForm.on && editorForm.focusCurrent(false)) return true;   // (the form view in the slide's place: its current card)
      if (region === 5) { const done = !editorForm.on && editorNotesPane.focusLines(); if (done && !quiet) showToast(ui('editor.regionNow', { region: ui('editor.slideNotes') })); return done; }   // (round 250: the notes under the slide)
      const target = region === 1 ? this.element.querySelector('.editor-slide-list li[tabindex="0"]')
        : region === 2 ? this.element.querySelector('.editor-tabs button[aria-selected="true"]')
        : region === 3 ? this.element.querySelector('.editor-menubar button')
        : region === 4 ? this.element.querySelector('.help-new .help-new-ok')
        : this.element.querySelector('.editor-canvas');
      if (!target || !target.getClientRects().length) return false;
      const dock = target.closest('.editor-dock');
      const sliding = !!dock && !editorCommands.layout[dock.dataset.dock] && !dock.classList.contains('is-open');
      if (sliding) editorCommands.openDock(dock.dataset.dock);   // a dock that only shows on hover: shown now
      // the slide area takes the keyboard only for F6 (always focusable, a click on the slide would take it: other code expects the page to keep it)
      if (region === 0) {
        target.tabIndex = -1;
        const arrived = !!this.keyTravel; this.keyTravel = false;   // (round 261: asked once, so a later Esc, Esc does not show the frame)
        target.classList.toggle('is-key-arrival', arrived);   // (the frame round the slide area: only when Tab or F6 brought the keyboard here since the last click, never after a click and Esc, Enter or Ctrl+Z)
        target.addEventListener('blur', () => { target.removeAttribute('tabindex'); target.classList.remove('is-key-arrival'); }, { once: true });
      }
      target.focus({ preventScroll: region !== 1 });
      if (document.activeElement !== target) {
        if (!sliding) return false;
        setTimeout(() => target.focus({ preventScroll: region !== 1 }), 160);   // (it becomes visible as it slides in: .14 s, css/13)
      }
      if (!quiet) showToast(ui('editor.regionNow', { region: ui(['editor.regionSlide', 'editor.slides', 'editor.dockPanel', 'editor.menubar', 'editor.whatsNewTitle'][region]) }));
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
      return { tab: this.shownTab, alike, occurrence: all.filter(alike).indexOf(active), hasAttributes: attributes.length > 0, step: left ? this.tabStep : 0, clicked, typing: document.activeElement === active && active.matches('[data-element-field="countUp"]') };   // (typing: the Counts up to field has the cursor, whoever put it there)
    },
    /** After the redraw (the same tab, the last thing done was a key): the same control gets the keyboard back. */
    restoreFocus(body, signature) {
      // (only for keyboard work: after a click the keyboard goes back to the slide's keys, as it always did)
      if (!signature || (!this.byKeyboard && !signature.clicked && !signature.typing) || signature.tab !== this.panelTab || (document.activeElement && document.activeElement !== document.body && !body.contains(document.activeElement))) return;
      const matches = signature.hasAttributes ? Array.from(body.querySelectorAll(PANEL_FOCUSABLE)).filter(signature.alike) : [];
      let target = matches[signature.occurrence] || matches[0];
      if (target && signature.step) {   // (it was left with Tab: the next control, Shift+Tab the one before)
        const all = Array.from(body.querySelectorAll(PANEL_FOCUSABLE)).filter(control => !control.disabled && control.offsetParent);
        target = all[all.indexOf(target) + signature.step] || (signature.step < 0 ? this.element.querySelector('.editor-tabs .is-selected') : target);   // (before the first: the panel's tab)
      }
      if (target && !target.disabled) target.focus({ preventScroll: true });   // (gone: the keyboard goes back to the slide's keys, as before)
    },

