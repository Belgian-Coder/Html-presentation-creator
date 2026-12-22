//@ Section 17: editor methods for the + New slide window (layout tiles, category tabs) and the editor's shared window.
//@ inside: const editor = { ... } (from 17-editor-panel)
//@ uses: editor, editorWelcome, escapeHtml, deck, LEGACY_CATEGORY, SAMPLE_DATA_LAYOUTS (from 17-editor-core-editor, 20e-editor-welcome, 03-helpers, 02-state, 17-editor-layouts)
//@ where: editor-only
    /** The + New slide window (or Change layout): the layouts by category, with search, favourites and a moving preview. */
    openTemplateDialog(changing) {
      this.layoutChange = !!changing;   // Change layout… (the same window: this slide gets the chosen layout)
      const dialog = this.openDialog(ui(changing ? 'editor.chooseNewLayout' : 'editor.chooseTemplate'), { fixed: true, icon: 'layoutTemplate' });   // the same window also shows the editor keys and the overview
      const grid = dialog.querySelector('.editor-template-grid');
      const assets = this.modelAssets();
      grid.classList.add('is-layouts');
      grid.id = 'editorLayoutGrid';
      grid.setAttribute('role', 'tabpanel');   // (the category tabs control the grid of layouts)
      grid.setAttribute('aria-label', ui('editor.chooseTemplate'));
      dialog.querySelector('.editor-dialog-card').classList.add('is-layouts-card');   // (a big screen: a wider window, more tiles a row)
      const pictures = new Map();   // layout button -> what its picture is made from, until it is built
      const lang = editorLanguages.originalCode(), translated = this.sampleWords().languages.includes(lang.split('-')[0]);
      const blank = this.blankSlide();
      blank.setAttribute('data-keywords', 'blank empty clean nothing scratch own free leeg zonder niets eigen vrij vide rien libre propre');   // (the search finds it by everyday words in English, Dutch and French)
      const layouts = [[blank, '', ui('editor.blankSlide'), 'basics']].concat(this.layoutScenes().map(layout => {
        const scene = translated ? layout.cloneNode(true) : layout;   // (a French or Dutch deck: the tile shows the example words of the slide it adds)
        if (translated) this.translateSamples(scene, lang);
        return [scene, scene.getAttribute('data-name'), (scene.getAttribute('data-title') || '').replace(/^Template: /, '').replace(/^./, letter => letter.toUpperCase()), LEGACY_CATEGORY[scene.getAttribute('data-category')] || scene.getAttribute('data-category') || 'mine'];
      }));
      // one tile a layout: the layout itself is the Add button (its picture and name); ▶ Preview and ☆ Favourite are
      // buttons of their own beside it, over the picture's corners, each with its own name (layoutFinder, layoutPreview).
      // All tiles are one HTML text, read once (a parse per tile cost ~1 ms each on a big deck)
      const picked = changing && this.selected ? this.slideTargets(this.selected).length : 1;   // (G5: several picked slides all get the layout: the window says so)
      dialog.querySelectorAll('[data-picked-note]').forEach(note => note.remove());   // (the window is reused: the note of an earlier opening goes)
      if (picked > 1) grid.insertAdjacentHTML('beforebegin', '<p class="editor-note is-tip" data-picked-note>' + escapeHtml(ui('editor.layoutAppliesToPicked', { count: picked })) + '</p>');
      const pill = '<i class="layout-add-pill" aria-hidden="true">' + escapeHtml(picked > 1 ? ui('editor.layoutUseMany', { count: picked }) : ui(changing ? 'editor.layoutUse' : 'editor.layoutAdd')) + '</i>';   // (every screen: the tile says what a click does)
      const play = uiIcon('play', 'is-play') + uiIcon('stop', 'is-stop') + '<em>' + escapeHtml(ui('editor.layoutPreview')) + '</em><em>' + escapeHtml(ui('editor.layoutPreviewStop')) + '</em>';
      grid.innerHTML = layouts.map(([, name, label, category]) => {
        const preview = escapeHtml(ui('editor.layoutPreviewTooltip', { name: label }));
        return '<div class="layout-tile"><button data-action="add-template" data-template="' + escapeHtml(name) + '" data-category="' + escapeHtml(category) + '" aria-label="' + escapeHtml(ui(changing ? 'editor.layoutUseNamed' : 'editor.layoutAddNamed', { name: label })) + '">' +   // (not the words of its picture)
          '<div class="editor-thumb still-slide"><div class="editor-thumb-stage"></div>' + layoutGlyphHtml(name) + '</div><span' + (SAMPLE_DATA_LAYOUTS.has(name.replace(/^template-/, '')) ? ' data-sample="' + escapeHtml(ui('editor.layoutSampleData')) + '"' : '') + '>' + escapeHtml(label) + '</span>' + pill + '</button>' +
          '<div class="layout-tile-tools"><button type="button" class="layout-preview-pill" aria-pressed="false" aria-label="' + preview + '" title="' + preview + '">' + play + '</button></div></div>';
      }).join('');
      Array.from(grid.children).forEach((tile, index) => {
        const button = tile.firstChild, scene = layouts[index][0];
        if (scene.querySelector && scene.querySelector('[data-reveal-step], [class*="fx-"]')) tile.classList.add('is-animated');   // (it moves or clicks: its small ▶ stays on the picture without a hover)
        tile.seq = index;   // (the tiles' first order: a search or Recent puts them in DOM order by rank, then by this)
        pictures.set(button, { scene, assets });   // (its picture is built when the tile comes near the visible part: mountPictures)
        layoutPreview.remember(button, scene);   // (hover or keyboard: its live preview)
      });
      layoutFinder.load();   // (Favourites and Recent: layoutFinder)
      this.addCategoryTabs(grid);
      layoutFinder.setUp(grid);   // the search box and the stars
      layoutPreview.watch(grid, assets);   // (the tiles were scaled by the tabs just above and are again as they are built: mountPictures)
      this.mountPictures(grid, pictures);
    },
    /** + New slide: a layout's picture is built when its tile comes near the visible part of the list (the first 8 at once),
        not all 70 on opening. A search or a tab shows tiles: they are built then. */
    mountPictures(grid, pictures) {
      if (grid.pictureWatch) grid.pictureWatch.disconnect();
      grid.pictureWatch = null;
      const mount = (button, scaleLater) => {
        const wanted = pictures.get(button);
        if (!wanted) return;
        pictures.delete(button);
        const stage = button.querySelector('.editor-thumb-stage');
        stage.appendChild(editorCanvas.stillCopyOf(wanted.scene, wanted.assets));
        if (!scaleLater) scaleThumbnailsNow(button);   // (the tiles built together are scaled together by the caller: one layout, not one each)
      };
      grid.mountPicture = mount;   // (a live preview needs its picture too: layoutPreview.start)
      const tileOf = button => button.closest('.layout-tile') || button;
      const buttons = Array.from(pictures.keys());
      if (typeof IntersectionObserver !== 'function') { buttons.forEach(mount); return; }
      const firstTiles = buttons.filter(button => !button.hidden).slice(0, 8);   // (the first two rows now; the rest as the observer below sees them come near)
      firstTiles.forEach(button => mount(button, true));
      if (firstTiles.length) scaleThumbnailsSoon(grid);   // (with the grid, before the first paint)
      const waiting = [];   // (tiles come near: built a few a frame, so no frame waits for a dozen slide pictures)
      const buildSome = () => {
        if (grid.pictureWatch !== watch) return;   // (the window was emptied or built again)
        const built = waiting.splice(0, CONFIG.editor.layoutPicturesPerFrame).filter(button => pictures.has(button));
        built.forEach(button => mount(button, true));
        if (built.length) scaleThumbnailsNow(built);   // (before they are painted, with the frame's layout)
        if (waiting.length) requestAnimationFrame(buildSome);
      };
      const watch = grid.pictureWatch = new IntersectionObserver(entries => {
        const first = !waiting.length;
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          const button = entry.target.matches('button') ? entry.target : entry.target.querySelector('button[data-action="add-template"]');
          watch.unobserve(entry.target);
          if (button && pictures.has(button)) waiting.push(button);
        });
        if (first && waiting.length) requestAnimationFrame(buildSome);
      }, { root: grid, rootMargin: '300px 0px' });
      buttons.filter(button => pictures.has(button)).forEach(button => watch.observe(tileOf(button)));
    },
    /** The tabs over the layouts: All, then each category that has layouts (TEMPLATE_CATEGORIES); the last one chosen stays. */
    addCategoryTabs(grid) {
      const buttons = Array.from(grid.querySelectorAll('button[data-category]'));
      const used = TEMPLATE_CATEGORIES.filter(category => buttons.some(button => button.dataset.category === category));
      const tabs = document.createElement('div');
      tabs.className = 'editor-template-tabs';
      tabs.setAttribute('role', 'tablist');
      tabs.setAttribute('aria-label', ui('editor.layoutTabsLabel'));
      const segments = document.createElement('div');   // (a segmented control: its mark slides to the chosen tab, placeSegmentMark)
      segments.className = 'editor-segments';
      tabs.appendChild(segments);
      ['all'].concat(used, layoutFinder.TABS).forEach(category => {   // (Favourites and Recent: layoutFinder; round 301: last, so the tab that shows after a first use moves no other tab)
        const tab = document.createElement('button');
        tab.type = 'button';
        tab.setAttribute('role', 'tab');
        tab.dataset.tab = category;
        tab.setAttribute('aria-controls', 'editorLayoutGrid');
        tab.addEventListener('click', event => { event.stopPropagation(); show(category); });
        segments.appendChild(tab);
      });
      // a narrow screen: the same choice as a labelled list (a row of tabs would be cut off there)
      const pick = document.createElement('label');
      pick.className = 'layout-category-pick';
      pick.innerHTML = '<span></span><select></select>';
      pick.querySelector('span').textContent = ui('editor.layoutCategoryPick');
      pick.querySelector('select').addEventListener('change', event => { tabs.dispatchEvent(new Event('click')); show(event.target.value); });   // (a click on the tabs ends a search first)
      tabs.drawPick = () => {
        const select = pick.querySelector('select');
        select.replaceChildren(...Array.from(tabs.querySelectorAll('[data-tab]')).filter(tab => !tab.hidden).map(tab => new Option(tab.textContent, tab.dataset.tab, false, tab.getAttribute('aria-selected') === 'true')));
      };
      const show = category => {
        if (category !== 'all' && !buttons.some(button => layoutFinder.inTab(button, category))) category = 'all';
        this.templateCategory = category;
        layoutPreview.stop();
        tabs.querySelectorAll('[data-tab]').forEach(tab => tab.setAttribute('aria-selected', String(tab.dataset.tab === category)));
        buttons.forEach(button => { button.hidden = category !== 'all' && !layoutFinder.inTab(button, category); });
        layoutFinder.filter(grid, buttons, category);   // Recent in its order; the search box's matches; the tabs' counts
        placeSegmentMark(segments);   // (after the counts: a tab's width follows its number)
        const current = segments.querySelector('[data-tab][aria-selected="true"]');
        if (current && segments.scrollWidth > segments.clientWidth) segments.scrollLeft = Math.max(0, current.offsetLeft - (segments.clientWidth - current.offsetWidth) / 2);   // (the tab row scrolls sideways: the chosen tab in sight)
        buttons.forEach(button => { const tile = button.parentElement; if (tile.matches('.layout-tile')) tile.hidden = button.hidden; });   // (the tile is what the grid places)
        layoutFinder.arrange(grid, buttons);   // (in the order shown: Tab and the arrows agree) and one Tab stop
        tabs.drawPick();
        requestAnimationFrame(() => editorTouch.updateCues(segments));   // (more tabs than fit: a fade at the side where they are)
        if (shownBefore) grid.scrollTop = 0;   // (a tab starts at its top; the window just opened is there already: openDialog)
        shownBefore = true;
        scaleThumbnailsSoon(grid);
      };
      let shownBefore = false;
      grid.prepend(tabs);
      tabs.after(pick);
      tabs.pick = pick;
      tabs.showTab = show;   // (layoutFinder shows a tab again after a search or a star)
      show(this.templateCategory || 'all');
      requestAnimationFrame(() => editorTouch.updateCues(tabs));   // (a row that scrolls sideways on a phone: a fade where more is hidden; measured with the frame)
    },
    /** The editor's window (layouts, keys, the overview of section 20): its title and button, scrolled to the top;
        the rest of the editor takes no clicks or Tab meanwhile. */
    openDialog(title, options) {
      editorCommands.closeMenu();   // (an open menu of the menu bar never stays drawn over the window)
      editorWelcome.endCoach();   // (a coach mark sits above every window)
      editorTour.end();   // (the tour ends when a window opens: two backdrops never stack)
      editorHelp.closeNew();   // (so does the What's new card)
      editorNarration.replaced();   // (a recording in the Narration window ends when another window takes its place)
      if (aiDeck.controller) aiDeck.controller.abort();   // (so does an answer or a translation under way in the window it replaces)
      layoutPreview.stop();   // (a layout's live preview ends with the window's old content)
      const dialog = this.element.querySelector('.editor-dialog');
      dialog.querySelectorAll('.editor-dialog-back').forEach(back => back.remove());   // (the back step of a Share and export window is for that window only)
      dialog.classList.remove('is-from-share');
      const grid = dialog.querySelector('.editor-template-grid');
      grid.whenClosed = null;   // (a window that takes the place of the grid window does not write the grid back)
      const replaced = grid.whenReplaced;
      grid.whenReplaced = null;
      if (replaced) replaced();   // (what the window only tried out, such as a theme, goes back)
      if (dialog.hidden) this.emptyGrid(grid);   // (the last window's content goes while hidden: showing it once more would lay out ~90 slide pictures for nothing)
      dialog.querySelector('#editorDialogTitle').textContent = title;
      dialog.removeAttribute('aria-describedby');   // (a window that has a warning sets it again after this)
      const badge = dialog.querySelector('.editor-dialog-icon');   // (a picture before the title: the window's kind)
      badge.innerHTML = options && options.icon ? uiIcon(options.icon) : '';
      badge.hidden = !(options && options.icon);
      const button = dialog.querySelector('[data-action="close-dialog"]');
      const done = !!(options && options.done), key = done ? 'editor.done' : options && options.close ? 'editor.closeButton' : 'editor.cancel';   // (a window of choices that each act at once (Share and export) closes; the overview and the keys change nothing to cancel)
      button.removeAttribute('data-ui'); button.removeAttribute('data-ui-aria-label'); button.removeAttribute('data-ui-title'); button.removeAttribute('aria-label'); button.removeAttribute('title');
      if (done) { button.setAttribute('data-ui', key); button.textContent = ui(key); }   // (Done is the window's one text button: the main action)
      else { button.setAttribute('data-ui-aria-label', key); button.setAttribute('data-ui-title', key); button.setAttribute('aria-label', ui(key)); button.title = ui(key); button.innerHTML = uiIcon('close'); }   // (every other window closes with the same × in the same corner)
      button.classList.toggle('is-close', !done);
      dialog.querySelector('.editor-dialog-x').hidden = !done;   // (round 290: one rule: the × is always in the header's right corner; a window whose changes apply as you make them also has Done, its main action)
      button.classList.toggle('is-primary', done);
      grid.classList.toggle('is-overview', !!(options && options.overview));
      if (grid.slideGaps) grid.slideGaps.button.hidden = true;   // (the Overview's + between slides goes with it: this window may show something else)
      grid.removeAttribute('role'); grid.removeAttribute('aria-label'); grid.removeAttribute('id');
      grid.classList.remove('is-layouts', 'is-starters', 'has-notes-tile');   // (+ New slide adds it again: its tiles are what one column a line is for)
      dialog.querySelector('.editor-dialog-card').classList.remove('is-layouts-card');
      dialog.querySelector('.editor-dialog-card').classList.toggle('is-fixed-size', !!(options && options.fixed));   // (+ New slide: the same size on every tab)
      dialog.querySelector('.editor-dialog-card').classList.toggle('is-short-card', !!(options && options.short));   // (a window of a few lines, Ready to present: a narrow card, not the full width)
      dialog.querySelector('.editor-dialog-card').classList.toggle('is-medium-card', !!(options && options.medium));   // (round 289: a window of one column of settings, On-device AI: about 640 px, its buttons near their sentences)
      dialog.querySelector('.editor-dialog-card').classList.toggle('is-wide', !!(options && options.wide));   // (Share and export: room for four or five cards a row)
      dialog.querySelector('.editor-dialog-card').classList.toggle('is-xl', !!(options && options.xl));   // (Translations, Talk versions: on a big screen up to 85% of its width and nearly its height)
      dialog.querySelector('.editor-dialog-card').classList.toggle('is-flow', !!(options && options.flow));   // (a long table: the title, the tools and Done stay, only the table scrolls)
      if (editorWelcome.layer) editorWelcome.end();   // (the start screen and a window never stack: a key or the palette opened this one over it)
      editorTouch.closeDrawers();   // (on a phone the window fills the screen)
      this.element.classList.add('has-dialog');
      editorWelcome.stayAway();   // (a window opened before the start screen showed: it stays away, however the window was opened)
      this.dialogOpenedAt = performance.now();
      modalWindow.show(dialog);   // (the keyboard goes back to the menu button when a menu command opened it)
      dialog.querySelector('.editor-dialog-card').scrollTop = 0;   // (after show: opening it may scroll)
      dialog.querySelector('.editor-dialog-card').removeAttribute('tabindex');   // (a window before may have set it for its quiet focus)
      grid.scrollTop = 0;
      // the keyboard in the window: its first choice (once the caller has filled it), else its button
      setTimeout(() => {
        if (dialog.hidden || dialog.contains(document.activeElement)) return;
        if (options && options.quietFocus) { const card = dialog.querySelector('.editor-dialog-card'); card.tabIndex = -1; card.focus({ preventScroll: true }); return; }   // (a window of cards: the keyboard is in the window, on no button: no ring that looks like a chosen card; Tab goes to the first choice)
        if (editorTouch.on) { const card = dialog.querySelector('.editor-dialog-card'); card.tabIndex = -1; card.focus({ preventScroll: true }); return; }   // (a tablet: no keyboard coming up by itself; the window itself takes the focus, so a screen reader goes in and no button shows a ring after a tap)
        let first = dialog.querySelector('.editor-template-grid :is(button, input, select, textarea, [tabindex="0"]):not([disabled])') || button;
        if (first.type === 'radio' && !first.checked && first.name) first = dialog.querySelector('input[type="radio"][name="' + CSS.escape(first.name) + '"]:checked') || first;   // (a radio group: the chosen one, as Tab would)
        if (first.matches('[role="tab"]')) first = (first.closest('[role="tablist"]') || dialog).querySelector('[role="tab"][aria-selected="true"]') || first;   // (tabs: the open one, or two would look chosen)
        first.focus({ preventScroll: true });
      }, 0);
      return dialog;
    },
    /** Empties the window's grid, and stops watching the + New slide tiles that were in it. */
    emptyGrid(grid) {
      if (grid.pictureWatch) grid.pictureWatch.disconnect();
      grid.pictureWatch = null;
      if (grid.slideGaps) slideGaps.watch(grid.slideGaps, []);
      grid.replaceChildren();
    },
    /** Closes the editor's window and gives the keyboard back. */
    closeDialog() {
      if (!this.element) return;
      this.addGap = null;   // (a + between slides is for the window it opened: closed without a layout, the next + New slide goes after the open slide again)
      layoutPreview.stop();
      const dialog = this.element.querySelector('.editor-dialog');
      const grid = dialog.querySelector('.editor-template-grid');
      const closed = grid.whenClosed;   // (Edit data: closing keeps the changes, written before the window goes)
      grid.whenClosed = null;
      const back = closed ? closed() : null;   // (it may answer where the keyboard goes: the panel was drawn again)
      this.element.classList.remove('has-dialog');
      this.emptyGrid(grid);   // (round 292: the ~2,000 elements of the layouts go as the window shuts, not when the next window opens: hiding them was a style pass of its own)
      modalWindow.hide(dialog);
      if (typeof back === 'function') { back(); setTimeout(back, 0); }   // (again after a panel drawn later)
      this.layoutChange = false;   // (Change layout… cancelled: the next + New slide adds a slide again)
      dialog.querySelector('.editor-template-grid').classList.remove('is-overview');
    },
    /** True while the overview (section 20) is open. */
    overviewOpen() { return !!this.element && !this.element.querySelector('.editor-dialog').hidden && this.element.querySelector('.editor-template-grid').classList.contains('is-overview'); },

