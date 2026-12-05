//@ Section 17: editor methods to add a slide, the right panel (Slide and Presentation tabs) and editor keys. Closes `editor`.
//@ inside: const editor = { ... } (from 17-editor-slides; the object ends here)
//@ uses: editor, escapeHtml, editorTools, editorCanvas, deck, editorLayers, showToast, scenes (from 17-editor-core, 03-helpers, 19-tools-animations, 18-editor-canvas, 02-state, 20-editor-extras)
//@ where: editor-only
    /* ---- Add a slide: a template, or an empty slide ---- */
    blankSlide() {
      const template = this.model.createElement('template');
      template.innerHTML = '<section class="scene" data-name="slide" data-title="' + escapeHtml(ui('editor.blankTitle')) + '" data-estimate="40">\n' +
        '      <div class="content">\n        <div class="eyebrow reveal" style="--order:0">' + escapeHtml(ui('editor.blankEyebrow')) + '</div>\n' +
        '        <h2 class="reveal" style="--order:1">' + escapeHtml(ui('editor.blankHeading')) + '</h2>\n      </div>\n    </section>';
      return template.content.firstElementChild;
    },
    /** File › Insert slides from another presentation… (also the Slide menu, Ctrl+K): another file made with this
        program (its .html) is read here, in this browser; its slides show as pictures, you click the ones you want, and
        they come in after this slide with their pictures, sounds and animations. One undo step. A look written for that
        file's own slides (CSS or code by slide name) does not come along: the dialog says so. */
    importSlides() {
      editorCanvas.pickFile('.html,.htm,text/html', file => file.text().then(html => this.openImportDialog(html, file.name)).catch(() => { this.closeDialog(); showToast(ui('editor.importUnreadable')); }));
    },
    /** The slides of another file made with this program, cleaned, with the files and animations they may take along. */
    foreignSlidesOf(other) {
      // the other file is not trusted: each slide goes through the same cleaning as typed HTML (section 20e: no scripts,
      // frames, outside files or on… handlers), and its own slide code stays behind too; a file only on a picture, video or sound
      const scenes = Array.from(other.querySelectorAll('#stage > section.scene')).map(scene => {
        const result = editorCode.parseHtml(scene.outerHTML, 'slide');
        if (!result.node) return null;
        result.node.querySelectorAll('script').forEach(node => node.remove());
        [result.node, ...result.node.querySelectorAll('[data-asset], [data-asset-poster]')].forEach(node => {
          if (!node.matches('img, video, audio, source, track')) { node.removeAttribute('data-asset'); node.removeAttribute('data-asset-poster'); }
        });
        return result.node;
      }).filter(Boolean);
      const assets = {};   // only files written in it (data: pictures, videos, sounds), never an address elsewhere
      Object.entries(readAssetsOf(other)).forEach(([path, value]) => { if (typeof value === 'string' && /^data:(?:(?:image|video|audio)\/|text\/vtt[;,])/i.test(value)) assets[path] = value; });
      const animationsBlock = other.getElementById('deckAnimations');
      const animations = {};
      Object.entries(parseJsonOr(animationsBlock && animationsBlock.textContent, {}) || {}).forEach(([name, definition]) => {
        const clean = editorMotion.cleanDefinition(definition);   // (within the limits of the animation editor)
        if (clean) animations[name] = clean;
      });
      return { scenes, assets, animations };
    },
    openImportDialog(html, fileName) {
      const other = new DOMParser().parseFromString(html, 'text/html');   // (an inert document: nothing in it runs)
      const { scenes, assets, animations } = this.foreignSlidesOf(other);
      if (!scenes.length) { showToast(ui('editor.importNone', { file: fileName })); return; }
      const dialog = this.openDialog(ui('editor.importTitle', { file: fileName }), { icon: 'download' });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '';
      const bar = document.createElement('div');
      bar.className = 'editor-import-bar';
      bar.innerHTML = '<button class="editor-import-all"></button><button class="editor-import-go"></button>';
      const note = document.createElement('p');   // (the note above the bar: only the buttons stay in view while scrolling)
      note.className = 'editor-note editor-import-note';
      note.textContent = ui('editor.importNote');
      grid.append(note, bar);
      const chosen = new Set();
      const goButton = bar.querySelector('.editor-import-go'), allButton = bar.querySelector('.editor-import-all');
      const update = () => {
        goButton.textContent = ui(chosen.size === 1 ? 'editor.importGoOne' : 'editor.importGo', { count: chosen.size });
        goButton.disabled = !chosen.size;
        allButton.textContent = ui(chosen.size === scenes.length ? 'editor.importClear' : 'editor.importAll');
        grid.querySelectorAll('[data-import-index]').forEach(button => button.setAttribute('aria-pressed', String(chosen.has(Number(button.dataset.importIndex)))));
      };
      scenes.forEach((scene, index) => {
        const button = document.createElement('button');
        button.dataset.importIndex = index;
        button.innerHTML = '<div class="editor-thumb still-slide"><div class="editor-thumb-stage"></div></div><span></span>';
        button.querySelector('span').textContent = (index + 1) + '. ' + (scene.getAttribute('data-title') || scene.getAttribute('data-name') || '');
        runSafely('import picture', () => button.querySelector('.editor-thumb-stage').appendChild(editorCanvas.stillCopyOf(scene, assets)));
        button.addEventListener('click', () => { if (chosen.has(index)) chosen.delete(index); else chosen.add(index); update(); });
        grid.appendChild(button);
      });
      allButton.addEventListener('click', () => { if (chosen.size === scenes.length) chosen.clear(); else scenes.forEach((scene, index) => chosen.add(index)); update(); });
      goButton.addEventListener('click', () => {
        const picked = scenes.filter((scene, index) => chosen.has(index));
        this.closeDialog();
        this.insertForeignSlides(picked, assets, animations, other);
      });
      update();
      scaleThumbnails(grid);
    },
    /** File › Open a shared copy for editing…: a copy made without the editor (only the fonts it uses) is edited again
        here, with every font, icon and tool: its slides replace this file's slides and its theme is used, in one undo
        step. Save as then keeps it as a file of its own. */
    openSharedCopy() {
      editorCanvas.pickFile('.html,.htm,text/html', file => file.text().then(html => {
        const other = new DOMParser().parseFromString(html, 'text/html');   // (an inert document: nothing in it runs)
        const { scenes, assets, animations } = this.foreignSlidesOf(other);
        if (!scenes.length) { showToast(ui('editor.importNone', { file: file.name })); return; }
        if (!askToConfirm(ui('editor.openCopyConfirm', { file: file.name, count: scenes.length }))) return;
        this.insertForeignSlides(scenes, assets, animations, other, this.modelScenes());
        const themes = parseJsonOr((other.getElementById('deckThemes') || {}).textContent, null);
        const name = themes && typeof themes.active === 'string' ? cleanThemeName(themes.active, '') : '';
        if (name && !themeLibrary.colorsOf(name) && themes.themes && themes.themes[themes.active] && typeof themes.themes[themes.active] === 'object') {   // (a theme this file does not have: kept in this browser)
          const colours = {};
          Object.entries(themes.themes[themes.active]).forEach(([token, value]) => { if (/^--[\w-]+$/.test(token) && (isHexColor(value) || isStyleValue(token, value))) colours[token] = value; });
          themeLibrary.save(name, colours);
        }
        if (name && themeLibrary.colorsOf(name)) colorSettings.useTheme(name);
        this.sharedName = file.name;   // (Save as suggests a name from it)
        this.select(this.modelScenes()[0]);
      }).catch(() => showToast(ui('editor.importUnreadable'))));
    },
    /** The files (pictures, videos, sounds) and animations that `scenes` use, taken from another document (its { path: data URL } and { name: definition })
        into this one: a missing one is added, one that is taken here by something else gets a new name (img/a.png → img/a-2.png, wow → wow-2). */
    takeFilesAlong(scenes, foreignAssets, foreignAnimations) {
      const assets = this.modelAssets(), definitions = this.animations();
      let assetsChanged = false, animationsChanged = false;
      scenes.forEach(scene => {
        assetRefsOf(scene).forEach(({ name: path, attribute, element: node }) => {
          if (!hasOwn(foreignAssets, path) || assets[path] === foreignAssets[path]) return;
          const name = hasOwn(assets, path) ? addAsset(assets, foreignAssets[path], path.replace(/^img\//, '').replace(/\.[^.]+$/, '')) : path;
          assets[name] = foreignAssets[path];
          node.setAttribute(attribute, name);
          assetsChanged = true;
        });
        [scene, ...scene.querySelectorAll('[data-animation]')].forEach(node => {
          const name = node.getAttribute('data-animation');
          if (!name || !hasOwn(foreignAnimations, name)) return;
          let target = name;
          for (let n = 2; hasOwn(definitions, target) && JSON.stringify(definitions[target]) !== JSON.stringify(foreignAnimations[name]); n++) target = name + '-' + n;
          if (!hasOwn(definitions, target)) { definitions[target] = foreignAnimations[name]; animationsChanged = true; }
          node.setAttribute('data-animation', target);
        });
      });
      if (assetsChanged) writeAssetsOf(this.model, assets);
      if (animationsChanged) this.saveAnimations(definitions);
    },
    /** The chosen slides of another file, after this slide, in their order: their files (pictures, videos, sounds) and
        animations come along; a name that is taken here by another file or animation gets a new one. */
    insertForeignSlides(picked, foreignAssets, foreignAnimations, foreignDocument, replacing = []) {
      if (!picked.length) return;
      let first = null;
      this.nextLabel = ui('editor.historyImport', { count: picked.length });
      this.edit(() => {
        // (Open a shared copy: these slides go first, in the same undo step, so the new ones keep their own names)
        replacing.forEach(scene => this.detachSlide(scene));
        let after = replacing.length ? null : this.selected;
        const names = new Map(), inserted = [];   // the other file's slide names -> their names here (a taken name changes)
        picked.forEach(source => {
          const scene = this.insertSlide(source, after);
          names.set(source.getAttribute('data-name'), scene.getAttribute('data-name'));
          inserted.push(scene);
          first = first || scene;
          after = scene;
        });
        this.takeFilesAlong(inserted, foreignAssets, foreignAnimations);
        // links between them (an agenda, a button to a slide) follow the new names; to a slide that did not come: gone
        remapSlideRefs(inserted, target => names.get(target) || '');
        runSafely('data tables', () => editorTables.bringAlong(inserted, foreignDocument));   // the data tables and reusable blocks the slides use (round 19B)
        runSafely('languages', () => editorLanguages.bringAlong(inserted, foreignDocument));   // the languages their texts are translated into
        if (replacing.length) editorRoutes.dropMissing();
      }, { render: false });
      this.nextLabel = null;
      this.select(first);
      showToast(ui(picked.length === 1 ? 'editor.importedOne' : 'editor.imported', { count: picked.length }));
    },
    openTemplateDialog(changing) {
      this.layoutChange = !!changing;   // Change layout… (the same window: this slide gets the chosen layout)
      const dialog = this.openDialog(ui(changing ? 'editor.chooseNewLayout' : 'editor.chooseTemplate'), { fixed: true, icon: 'layoutTemplate' });   // the same window also shows the editor keys and the overview
      const grid = dialog.querySelector('.editor-template-grid');
      const assets = this.modelAssets();
      grid.innerHTML = '';
      grid.classList.add('is-layouts');
      const pictures = new Map();   // layout button -> what its picture is made from, until it is built
      let seq = 0;   // the tiles' first order (a search or Recent puts them in DOM order by rank, then by this)
      // one tile a layout: the layout itself is the Add button (its picture and name); ▶ Preview and ☆ Favourite are
      // buttons of their own beside it, over the picture's corners, each with its own name (layoutFinder, layoutPreview)
      const add = (scene, name, label) => {
        const tile = document.createElement('div');
        tile.className = 'layout-tile';
        tile.seq = seq++;
        const button = document.createElement('button');
        button.dataset.action = 'add-template';
        button.dataset.template = name;
        button.innerHTML = '<div class="editor-thumb still-slide"><div class="editor-thumb-stage"></div></div><span></span>';
        button.querySelector('span').textContent = label;
        button.setAttribute('aria-label', ui(changing ? 'editor.layoutUseNamed' : 'editor.layoutAddNamed', { name: label }));   // (not the words of its picture)
        pictures.set(button, { scene, assets });   // (its picture is built when the tile comes near the visible part: mountPictures)
        button.insertAdjacentHTML('beforeend', '<i class="layout-add-pill" aria-hidden="true">' + escapeHtml(ui(changing ? 'editor.layoutUse' : 'editor.layoutAdd')) + '</i>');   // (every screen: the tile says what a click does; round 32A)
        tile.appendChild(button);
        tile.insertAdjacentHTML('beforeend', '<div class="layout-tile-tools"><button type="button" class="layout-preview-pill" aria-pressed="false" aria-label="' + escapeHtml(ui('editor.layoutPreviewTooltip', { name: label })) + '" title="' + escapeHtml(ui('editor.layoutPreviewTooltip', { name: label })) + '">' +
          uiIcon('play', 'is-play') + uiIcon('stop', 'is-stop') + '<em>' + escapeHtml(ui('editor.layoutPreview')) + '</em><em>' + escapeHtml(ui('editor.layoutPreviewStop')) + '</em></button></div>');
        layoutPreview.remember(button, scene);   // (hover or keyboard: its live preview)
        grid.appendChild(tile);
      };
      add(this.blankSlide(), '', ui('editor.blankSlide'));
      grid.lastChild.firstChild.dataset.category = 'basics';
      this.templateScenes().forEach(scene => {
        add(scene, scene.getAttribute('data-name'), (scene.getAttribute('data-title') || '').replace(/^Template: /, '').replace(/^./, letter => letter.toUpperCase()));
        grid.lastChild.firstChild.dataset.category = scene.getAttribute('data-category') || 'mine';
      });
      layoutFinder.load();   // (Favourites and Recent: layoutFinder)
      this.addCategoryTabs(grid);
      layoutFinder.setUp(grid);   // the search box and the stars
      layoutPreview.watch(grid, assets);   // (the tiles were scaled by the tabs just above and are again as they are built: mountPictures)
      this.mountPictures(grid, pictures);
    },
    /** + Slide: a layout's picture is built when its tile comes near the visible part of the list (the first 8 at once),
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
      const firstTiles = buttons.filter(button => !button.hidden).slice(0, 8);   // (the first two rows now; the rest as the observer below sees them come near: round 30A)
      firstTiles.forEach(button => mount(button, true));
      if (firstTiles.length) scaleThumbnailsNow(firstTiles);
      const watch = grid.pictureWatch = new IntersectionObserver(entries => {
        const built = [];
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          const button = entry.target.matches('button') ? entry.target : entry.target.querySelector('button[data-action="add-template"]');
          watch.unobserve(entry.target);
          if (button && pictures.has(button)) { mount(button, true); built.push(button); }
        });
        if (built.length) scaleThumbnailsNow(built);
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
      ['all'].concat(layoutFinder.TABS, used).forEach(category => {   // (Favourites and Recent: layoutFinder)
        const tab = document.createElement('button');
        tab.type = 'button';
        tab.setAttribute('role', 'tab');
        tab.dataset.tab = category;
        const count = category === 'all' ? buttons.length : buttons.filter(button => layoutFinder.inTab(button, category)).length;
        tab.textContent = ui('editor.category.' + category) + ' ' + count;
        tab.hidden = !count;   // (Favourites and Recent only when they have layouts)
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
        placeSegmentMark(segments);
        buttons.forEach(button => { button.hidden = category !== 'all' && !layoutFinder.inTab(button, category); });
        layoutFinder.filter(grid, buttons, category);   // Recent in its order; the search box's matches
        buttons.forEach(button => { const tile = button.parentElement; if (tile.matches('.layout-tile')) tile.hidden = button.hidden; });   // (the tile is what the grid places)
        layoutFinder.arrange(grid, buttons);   // (in the order shown: Tab and the arrows agree) and one Tab stop
        tabs.drawPick();
        grid.scrollTop = 0;   // (a tab starts at its top)
        scaleThumbnails(grid);
      };
      grid.prepend(tabs);
      tabs.after(pick);
      tabs.pick = pick;
      tabs.showTab = show;   // (layoutFinder shows a tab again after a search or a star)
      show(this.templateCategory || 'all');
      editorTouch.updateCues(tabs);   // (a row that scrolls sideways on a phone: a fade where more is hidden)
    },
    /** The editor's window (layouts, keys, the overview of section 20): its title and button, scrolled to the top;
        the rest of the editor takes no clicks or Tab meanwhile. */
    openDialog(title, options) {
      editorWelcome.endCoach();   // (a coach mark sits above every window)
      editorNarration.replaced();   // (a recording in the Narration window ends when another window takes its place)
      layoutPreview.stop();   // (a layout's live preview ends with the window's old content)
      const dialog = this.element.querySelector('.editor-dialog');
      dialog.querySelector('.editor-template-grid').whenClosed = null;   // (a window that takes the place of the grid window does not write the grid back)
      dialog.querySelector('#editorDialogTitle').textContent = title;
      const badge = dialog.querySelector('.editor-dialog-icon');   // (a picture before the title: the window's kind)
      badge.innerHTML = options && options.icon ? uiIcon(options.icon) : '';
      badge.hidden = !(options && options.icon);
      const button = dialog.querySelector('[data-action="close-dialog"]');
      button.setAttribute('data-ui', options && options.done ? 'editor.done' : 'editor.cancel');   // the overview and the keys change nothing to cancel
      button.textContent = ui(button.getAttribute('data-ui'));
      button.classList.toggle('is-primary', !!(options && options.done));   // (Done is the window's one main button)
      dialog.querySelector('.editor-template-grid').classList.toggle('is-overview', !!(options && options.overview));
      dialog.querySelector('.editor-template-grid').classList.remove('is-layouts', 'is-starters');   // (+ Slide adds it again: its tiles are what one column a line is for)
      dialog.querySelector('.editor-dialog-card').classList.toggle('is-fixed-size', !!(options && options.fixed));   // (+ Slide: the same size on every tab)
      editorTouch.closeDrawers();   // (on a phone the window fills the screen)
      this.element.classList.add('has-dialog');
      modalWindow.show(dialog);   // (the keyboard goes back to the menu button when a menu command opened it)
      dialog.querySelector('.editor-dialog-card').scrollTop = 0;   // (after show: opening it may scroll)
      dialog.querySelector('.editor-template-grid').scrollTop = 0;
      // the keyboard in the window: its first choice (once the caller has filled it), else its button
      setTimeout(() => {
        if (dialog.hidden || dialog.contains(document.activeElement)) return;
        if (editorTouch.on) { button.focus({ preventScroll: true }); return; }   // (a tablet: no keyboard coming up by itself; the window's button takes the focus, so a screen reader goes in)
        const first = dialog.querySelector('.editor-template-grid :is(button, input, select, textarea, [tabindex="0"]):not([disabled])') || button;
        first.focus({ preventScroll: true });
      }, 0);
      return dialog;
    },
    closeDialog() {
      if (!this.element) return;
      layoutPreview.stop();
      const dialog = this.element.querySelector('.editor-dialog');
      const grid = dialog.querySelector('.editor-template-grid');
      if (grid.stopPaging) grid.stopPaging();   // (a starter paging through its slides stops with the window)
      this.element.classList.remove('has-dialog');
      modalWindow.hide(dialog);
      const closed = grid.whenClosed;   // (Edit as a grid: closing keeps the changes)
      grid.whenClosed = null;
      if (closed) closed();
      this.layoutChange = false;   // (Change layout… cancelled: the next + Slide adds a slide again)
      dialog.querySelector('.editor-template-grid').classList.remove('is-overview');
    },
    /** True while the overview (section 20) is open. */
    overviewOpen() { return !!this.element && !this.element.querySelector('.editor-dialog').hidden && this.element.querySelector('.editor-template-grid').classList.contains('is-overview'); },

    /* ---- The panel (right): the Slide and Presentation tabs; the Element tab is in section 18, Animations in 19 ---- */
    renderPanel() {
      if (this.keepPanel || this.holdPanel) return;   // (a number typed on a tablet goes in while its field keeps the keyboard: js 20f applyNumber)
      this.panelStale = false;
      const body = this.element.querySelector('.editor-panel-body');
      const focusBefore = this.focusSignature(body);
      if (this.shownTab === 'deck') this.deckScroll = body.scrollTop;   // (the All slides tab, with the check list, comes back where it was)
      this.element.querySelectorAll('.editor-tabs button').forEach(tab => {
        tab.classList.toggle('is-selected', tab.dataset.tab === this.panelTab);
        tab.setAttribute('aria-selected', String(tab.dataset.tab === this.panelTab));
        if (tab.dataset.tab === this.panelTab) body.setAttribute('aria-label', tab.querySelector('.tab-label').textContent);   // (the panel is named by its tab)
        tab.tabIndex = tab.dataset.tab === this.panelTab ? 0 : -1;   // one Tab stop for the tabs; ← → go between them
      });
      this.placeTabLine();
      if (this.panelTab === 'element') body.innerHTML = editorCanvas.elementPanelHtml();
      else if (this.panelTab === 'animations') body.innerHTML = editorTools.animationsPanelHtml();
      else if (this.panelTab === 'layers') { body.innerHTML = editorLayers.panelHtml(); editorLayers.applyLayerFilter(body); }
      else if (this.panelTab === 'deck') body.innerHTML = this.deckPanelHtml();
      else if (this.panelTab === 'code') body.innerHTML = editorCode.panelHtml();   // section 20e
      else if (this.panelTab === 'comments') body.innerHTML = editorComments.panelHtml();   // section 20
      else body.innerHTML = (editorCanvas.selected ? '' : '<p class="editor-note is-tip" data-ui="cmd.panelStartHint"></p>') + this.slidePanelHtml();   // (nothing selected: first how to start)
      runSafely('timeline', () => editorTimeline.render());   // the animation panel follows (section 20d)
      applyInterfaceTexts(body);
      editorHelp.markHelp(body);   // each explanation behind a small ⓘ while Tips are off (section 20e)
      editorGallery.upgradeFields(body);   // (font, border, space inside, shadow, speed: a button with the value that opens a gallery; section 20)
      body.classList.toggle('is-cards', ['element', 'slide', 'deck'].includes(this.panelTab));   // (the Element, Slide and All slides tabs: each section a card)
      if (this.panelTab === 'slide') runSafely('look picture', () => this.mountLookPicture(body));
      runSafely('panel controls', () => editorControls.upgrade(body));   // (icon buttons, swatches, steppers, sliders; js 18)
      if (['element', 'slide', 'deck'].includes(this.panelTab)) runSafely('panel sections', () => this.foldSections(body));
      body.querySelectorAll('details.anim-pace > summary').forEach(summary => summary.addEventListener('click', () => { editorTools.paceOpen = !summary.parentElement.open; }));
      if (this.shownTab !== this.panelTab) body.scrollTop = this.panelTab === 'deck' ? this.deckScroll || 0 : 0;   // (another tab starts at its top)
      if (this.shownTab !== this.panelTab) playAgain(body, 'is-switching');   // (a new tab fades in; a redraw after a change does not)
      this.shownTab = this.panelTab;   // (the tab whose controls are in the panel now: focusSignature)
      editorComments.markTab(this.element);   // the open comments counted on their tab
      if (this.panelTab === 'comments') editorComments.afterRender(body);
      this.restoreFocus(body, focusBefore);
      if (editorForm.on) runSafely('form view', () => editorForm.render());   // the form view follows every change (section 20g)
      runSafely('find bar', () => editorFind.refresh());   // the Find and replace bar looks again and lights the matches (section 20)
    },
    /** The line under the open tab slides there (css: .editor-tabs::after); a row that changes size puts it right again. */
    placeTabLine() {
      const tabs = this.element.querySelector('.editor-tabs'), tab = tabs.querySelector('.is-selected');
      if (!tabs.lineWatch && typeof ResizeObserver === 'function') { tabs.lineWatch = new ResizeObserver(() => this.placeTabLine()); tabs.lineWatch.observe(tabs); }
      if (!tab || !tab.offsetWidth) return;   // (the tabs are not on screen now: the observer comes back when they are)
      tabs.style.setProperty('--line-x', tab.offsetLeft + 'px');
      tabs.style.setProperty('--line-y', tab.offsetTop + tab.offsetHeight - 2 + 'px');
      tabs.style.setProperty('--line-w', tab.offsetWidth + 'px');
      tabs.classList.add('has-line');
      requestAnimationFrame(() => tabs.classList.add('is-placed'));   // (the first place is taken without a slide)
    },
    /** The panel's sections (a heading and what follows it, up to the next heading) fold away with a click on their
        heading (or Enter), as in Figma or Blender, so a long panel shows what you use. What you fold or open is
        remembered in this browser; the rare ones start folded (FOLDED_AT_FIRST), unless the element uses them. */
    foldSections(body) {
      const remembered = this.foldedSections(), selected = editorCanvas.selected;
      const FOLDED_AT_FIRST = {
        'editor.sectionAdvanced': () => !(selected && ['data-animation', 'data-morph', 'data-goto', 'data-href', 'data-editor-name'].some(name => selected.hasAttribute(name))),
        'editor.sectionNarrated': () => { const answer = selected && selected.closest('.quiz-answers > *'); return !(answer && (answer.hasAttribute('data-feedback') || answer.hasAttribute('data-branch'))); },   // (only matters for a narrated lesson copy)
        'editor.sectionTemplate': () => true, 'editor.sectionFind': () => true, 'media.section': () => true, 'linkmap.section': () => true, 'data.panelSection': () => true,   // (the rare ones of the Slide and All slides tabs)
      };
      const cards = body.classList.contains('is-cards');
      Array.from(body.querySelectorAll(':scope > h4')).forEach(head => {
        const key = head.getAttribute('data-ui') || head.textContent.trim();
        const section = document.createElement('div');
        section.className = 'editor-section';
        for (let node = head.nextSibling; node && !(node.nodeType === 1 && node.matches('h4'));) { const next = node.nextSibling; section.appendChild(node); node = next; }
        head.after(section);
        if (cards) {   // a card: its icon (drawn over the heading: a language change rewrites the heading's text), the heading and its section
          const card = document.createElement('div');
          card.className = 'editor-card';
          head.before(card);
          card.insertAdjacentHTML('beforeend', uiIcon(this.SECTION_ICONS[key] || 'sliders', 'card-icon'));
          card.append(head, section);
        }
        head.classList.add('editor-section-head');
        if (!cards) { head.dataset.icon = this.SECTION_ICONS[key] || 'deck'; head.insertAdjacentHTML('afterbegin', uiIcon(head.dataset.icon)); }   // (a section's small picture: Element tab)
        const toggle = document.createElement('button');   // (a heading that holds one button: a heading to find, a button to press)
        toggle.type = 'button';
        toggle.className = 'editor-section-toggle';
        if (head.hasAttribute('data-ui')) { toggle.setAttribute('data-ui', head.getAttribute('data-ui')); head.removeAttribute('data-ui'); }
        toggle.append(...Array.from(head.childNodes).filter(node => !(node.nodeType === 1 && node.matches('.ic'))));
        head.append(toggle);
        head.dataset.section = key;
        this.setFolded(head, hasOwn(remembered, key) ? !!remembered[key] : !!(FOLDED_AT_FIRST[key] && FOLDED_AT_FIRST[key]()));
      });
    },
    SECTION_ICONS: { 'editor.sectionText': 'type', 'editor.sectionStyle': 'palette', 'editor.sectionLayout': 'move', 'editor.sectionAppear': 'eye', 'editor.sectionAdvanced': 'sliders', 'editor.sectionImage': 'image', 'editor.sectionVideo': 'play', 'editor.sectionSound': 'play',
      'editor.sectionLesson': 'check', 'editor.sectionNarrated': 'volume', 'editor.sectionChart': 'chart', 'editor.sectionTable': 'table', 'editor.sectionList': 'list',   // (the Element tab's sections; kinds not listed show 'deck')
      'editor.sectionSlideLayout': 'layoutTemplate', 'editor.sectionSlideTiming': 'timer', 'editor.sectionSlideTalk': 'mic', 'editor.sectionTheme': 'palette', 'editor.sectionFonts': 'type', 'editor.sectionDeckPlay': 'play',
      'editor.sectionLogo': 'image', 'editor.sectionBackground': 'palette', 'editor.sectionTemplate': 'copy', 'editor.sectionFind': 'search', 'media.section': 'video', 'linkmap.section': 'link', 'data.panelSection': 'table' },
    setFolded(head, folded) {
      head.querySelector(':scope > button').setAttribute('aria-expanded', String(!folded));
      head.toggleAttribute('data-folded', folded);
      if (head.nextElementSibling && head.nextElementSibling.matches('.editor-section')) head.nextElementSibling.hidden = folded;
    },
    foldedSections() {
      try { return JSON.parse(localStorage.getItem('presentation-editor.folded') || '{}') || {}; } catch (e) { return {}; }
    },
    /** A click on a section's heading: folds or opens it, and remembers that. */
    toggleSection(head) {
      const folded = head.querySelector(':scope > button').getAttribute('aria-expanded') === 'true';
      this.setFolded(head, folded);
      const all = this.foldedSections();
      all[head.dataset.section] = folded;
      try { localStorage.setItem('presentation-editor.folded', JSON.stringify(all)); } catch (e) { /* not remembered */ }
    },
    /** Opens the folded section a field sits in (Ctrl+K found it there), without remembering it. */
    unfoldAround(control) {
      const details = control && control.closest('details');
      if (details && !details.open) details.open = true;   // (More text options)
      const section = control && control.closest('.editor-section');
      if (section && section.hidden && section.previousElementSibling) this.setFolded(section.previousElementSibling, false);
    },
    field(label, inputHtml, note) {
      const number = inputHtml.match(/<input type="number"[^>]*>/), scrubs = number && !/disabled|data-step-by/.test(number[0]);   // (a number's name can be dragged; a stepper's cannot)
      return '<label class="editor-field' + (scrubs ? ' has-number' : '') + '"' + (note ? ' title="' + escapeHtml(note) + '"' : '') + '><span>' + escapeHtml(ui(label)) + '</span>' + inputHtml + (note ? '<small>' + escapeHtml(note) + '</small>' : '') + '</label>';
    },
    transitionLabel(value) { return ui('editor.transition' + (value || 'slide').replace(/^./, c => c.toUpperCase())); },
    /** The pane of the slide's transitions: a little demo of each (an old slide A, a new slide B). */
    transitionGalleryHtml() {
      const current = this.selected.getAttribute('data-transition') || '';
      return editorGallery.group(ui('editor.slideTransition'), TRANSITION_KINDS.map(value => editorGallery.tile({
        attrs: 'data-action="pick-transition" data-value="' + value + '" data-kind="' + (value || 'slide') + '"',
        demo: editorGallery.transitionDemo,
        name: this.transitionLabel(value).replace(/\s*\(.*$/, ''), current: value === current, preview: 't:' + value })).join(''));
    },
    /** The slide's transition (one undo step); the one it has already: it plays again. */
    setTransition(value) {
      const scene = this.selected;
      if (!scene) return;
      if ((scene.getAttribute('data-transition') || '') === value) { editorLayers.previewTransition(); return; }
      this.nextLabel = ui('editor.transitionPick');
      this.edit(() => { if (value) scene.setAttribute('data-transition', value); else scene.removeAttribute('data-transition'); }, { node: scene });
      editorLayers.previewTransition();   // you see it at once (section 20)
    },
    /** Two tiles under the slide's name: its picture (opens the layouts) and its transition playing (opens the transitions; the pictures of all are in its pane). */
    slideLookHtml(scene) {
      const kind = scene.getAttribute('data-transition') || '';
      const transition = this.transitionLabel(kind).replace(/\s*\(.*$/, '');
      return editorGallery.group(ui('editor.slideLookHeading'),
        editorGallery.tile({ attrs: 'data-action="change-layout" data-look="layout" data-ui-title="editor.changeLayoutTooltip" aria-label="' + escapeHtml(ui('editor.changeLayout')) + '"', current: null, name: ui('editor.layoutTileName'),
          demo: '<span class="gallery-demo gallery-slide-now" aria-hidden="true"><i class="editor-thumb still-slide"><i class="editor-thumb-stage"></i></i></span>' }) +
        editorGallery.tile({ attrs: 'data-action="bar-transition" data-look="transition" data-kind="' + (kind || 'slide') + '" aria-haspopup="true" data-ui-title="editor.chooseTransition" aria-label="' + escapeHtml(ui('editor.transitionTileLabel', { name: transition })) + '"', current: null, name: transition,
          demo: editorGallery.transitionDemo }), 2) + this.transitionControlsHtml(scene);
    },
    /** Under the transition tile: its speed, a preview, and the deck-wide actions. */
    transitionControlsHtml(scene) {
      return this.field('editor.transitionSpeed', '<select data-slide-field="transitionSpeed">' + ['slow', '', 'fast'].map(value => '<option value="' + value + '"' + (value === (scene.getAttribute('data-transition-speed') || '') ? ' selected' : '') + '>' + escapeHtml(ui('editor.transitionSpeed_' + (value || 'normal'))) + '</option>').join('') + '</select>') +
        '<div class="editor-buttons"><button type="button" data-action="preview-transition" data-ui="editor.previewTransition" data-ui-title="editor.previewTransitionTooltip"></button>' +
        '<button data-action="transition-all" title="' + escapeHtml(ui('editor.transitionAllTooltip')) + '">' + escapeHtml(this.pickedSlides() ? ui('editor.sameTransitionPicked', { count: this.pickedSlides().length }) : ui('editor.sameTransitionAll')) + '</button></div>';
    },
    /** The slide's own picture goes into the layout tile (after the panel is drawn). */
    mountLookPicture(body) {
      const tile = body.querySelector('[data-look="layout"]');
      if (!tile || !this.selected) return;
      tile.querySelector('.editor-thumb-stage').appendChild(editorCanvas.stillCopyOf(this.selected, this.modelAssets()));
      scaleThumbnailsNow(tile);
    },
    slidePanelHtml() {
      const scene = this.selected;
      if (!scene) return '';
      return this.field('editor.slideTitle', '<input data-slide-field="title" value="' + escapeHtml(editorLanguages.titleOf(scene)) + '">') +
        this.field('editor.slideName', '<input data-slide-field="name" value="' + escapeHtml(scene.getAttribute('data-name') || '') + '">', ui('editor.slideNameNote')) +
        this.slideLookHtml(scene) +
        // In the talk
        '<h4 data-ui="editor.sectionSlideTalk"></h4>' +
        this.field('editor.slideNotes', '<textarea rows="8" data-slide-field="notes">' + escapeHtml(this.notesToText(scene)) + '</textarea>', ui('editor.slideNotesNote')) +
        '<label class="editor-check"><input type="checkbox" data-slide-field="skip"' + (scene.hasAttribute('data-skip') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.slideSkip')) + '</span></label>' +
        '<label class="editor-check"><input type="checkbox" data-slide-field="backup"' + (scene.hasAttribute('data-backup') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.slideBackup')) + '</span></label>' +
        editorRoutes.slideRowHtml(scene) +   // In versions: ☑ 10 min ☐ Workshop
        editorSpeakers.fieldHtml(scene) +    // Speaker of this chapter (round 27B)
        editorCues.fieldHtml(scene) +        // Production cues of this slide and the role of its speaker (round 34B)
        // Layout: what the slide shows besides its own content
        '<h4 data-ui="editor.sectionSlideLayout"></h4>' +
        '<label class="editor-check"><input type="checkbox" data-slide-field="noFooter"' + (scene.hasAttribute('data-no-footer') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.noFooterHere')) + '</span></label>' +
        '<label class="editor-check"><input type="checkbox" data-slide-field="hideLogo"' + (scene.hasAttribute('data-hide-logo') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.hideLogoHere')) + '</span></label>' +
        // Timing: the planned time and moving on by itself (the transition's speed, preview and deck-wide actions sit under its tile)
        '<h4 data-ui="editor.sectionSlideTiming"></h4>' +
        this.field('editor.slideTime', '<input data-slide-field="estimate" data-step-by="5" value="' + escapeHtml(secondsToField(scene.getAttribute('data-estimate'))) + '">', ui('editor.slideTimeNote')) +
        this.field('editor.slideAdvance', '<input type="number" min="0" max="' + CONFIG.selfRunningMaxSeconds + '" step="1" data-step-by="5" data-slide-field="advance" placeholder="' + escapeHtml(ui('editor.slideAdvanceOff')) + '" value="' + escapeHtml(scene.getAttribute('data-advance') || '') + '">', ui('editor.slideAdvanceNote')) +
        '<div class="editor-buttons"><button data-action="advance-all" title="' + escapeHtml(ui('editor.advanceAllTooltip')) + '">' + escapeHtml(this.pickedSlides() ? ui('editor.sameTimingPicked', { count: this.pickedSlides().length }) : ui('editor.sameTimingAll')) + '</button></div>' +
        editorLesson.slideFieldHtml(scene) +   // Where extra help ends (round 33B)
        editorTools.slideSectionHtml(scene) +
        '<p class="editor-note is-tip">' + escapeHtml(ui('editor.slideHint')) + '</p>';
    },
    /** The themes as a gallery (All slides tab): each a small slide in its colours (its background, "Aa" in its text and
        accent colour, its four other colours as dots); a click uses it for the whole presentation (written into the file
        when it is saved, as Theme and colours… does). The one in use is marked. */
    /** The slides picked with Ctrl/Shift+click in the slide list (two or more, with the open one), or null. */
    pickedSlides() {
      if (!this.slidePicks || this.slidePicks.size < 2) return null;
      return this.modelScenes().filter(scene => this.slidePicks.has(scene.getAttribute('data-name')));
    },
    everySlideLabel(everyKey) {   // (everyKey: what it copies, "Same transition on every slide"; else "Use on every slide")
      const picked = this.pickedSlides();
      return picked ? ui('editor.useOnPicked', { count: picked.length }) : ui(everyKey || 'editor.useOnEverySlide');
    },
    /** The Theme line of the All slides tab: the theme in use and the button of the pane with all of them. */
    themeGalleryHtml() {
      if (!themeLibrary.usableNames().length) return '<div class="editor-buttons"><button data-action="settings" data-ui="editor.themeButton"></button></div>';   // (no themes: Theme and colours… still here)
      const active = colorSettings.hasOverrides() ? null : colorSettings.activeThemeName();
      return '<h4 data-ui="editor.sectionTheme"></h4>' + editorGallery.summary('<i class="gallery-dot" style="background: ' + escapeHtml(colorSettings.valueOf('--color-accent')) + '"></i>' + escapeHtml(active || ui('theme.customNotSaved')), 'bar-theme', 'editor.chooseTheme') +
        '<p class="editor-note is-tip">' + escapeHtml(ui('editor.themeGalleryNote')) + '</p>' +
        '<div class="editor-buttons"><button data-action="settings" data-ui="editor.themeButton"></button></div>';   // (Theme and colours…: under the theme, where its note points)
    },
    /** The pane of the themes: each a small slide in its colours and fonts (themeLibrary.tileHtml). */
    themePaneHtml() {
      const active = colorSettings.hasOverrides() ? null : colorSettings.activeThemeName();
      return editorGallery.group(ui('editor.sectionTheme'), themeLibrary.usableNames().map(name => themeLibrary.tileHtml(name, name === active, 'data-action="pick-theme"')).join(''));
    },
    /** Settings opens: remembers the theme and colours (closeThemeStep makes one undo step "Theme and colours" when they changed). */
    openThemeStep() {
      this.themeStep = this.snapshot();
    },
    /** Settings closes: when the theme or colours changed, the snapshot becomes one undo step and the file counts as changed. */
    closeThemeStep() {
      const step = this.themeStep;
      this.themeStep = null;
      if (!step || step.themeState === this.snapshot().themeState) return;
      Object.assign(step, { label: ui('editor.historyThemeColours'), themeChange: true, time: Date.now(), where: '' });
      this.pushStep(step);
      this.changed();
    },
    /** A theme for the whole presentation: an undo step of its own (Ctrl+Z gives the theme before again). */
    pickTheme(name) {
      if (!themeLibrary.colorsOf(name)) return;
      editorGallery.stopHover();   // (the theme shown by the pointer goes back first: the step starts from the real one)
      const before = colorSettings.hasOverrides() ? null : colorSettings.activeThemeName();   // (named in the message: a click on it goes back)
      this.nextLabel = ui('editor.historyTheme', { name });
      this.nextThemeChange = true;
      this.record();
      this.nextLabel = null;
      this.nextThemeChange = false;
      colorSettings.useTheme(name);
      this.changed();   // (the file gets it when it is saved)
      this.renderPanel();
      const again = this.element.querySelector('.editor-panel-body [data-action="bar-theme"]');
      if (again) again.focus({ preventScroll: true });
      showToast(ui('editor.themeUsed', { name }) + (before && before !== name ? ' ' + ui('editor.themeBack', { name: before }) : ''));
    },
    deckPanelHtml() {
      const deckElement = this.model.getElementById('deck');
      const style = deckElement.getAttribute('style') || '';
      const valueOf = (name, fallback) => { const match = style.match(new RegExp(name + ':\\s*(\\d+)ms')); return match ? match[1] : fallback; };
      return this.field('editor.deckTitle', '<input data-deck-field="title" value="' + escapeHtml(this.model.title) + '">') +
        this.themeGalleryHtml() +
        '<h4 data-ui="editor.sectionFonts"></h4><div class="editor-row">' + ['fontHeadings', 'fontText'].map(field => {
          const current = deckElement.getAttribute(field === 'fontHeadings' ? 'data-font-headings' : 'data-font-text') || '';
          return this.field(field === 'fontHeadings' ? 'editor.fontAllHeadings' : 'editor.fontAllText', '<select data-deck-field="' + field + '">' +
            DECK_FONTS.filter(([value]) => value !== (field === 'fontHeadings' ? 'display' : 'body')).map(([value, label]) => '<option value="' + value + '"' + (value === current ? ' selected' : '') + '>' + escapeHtml(ui(label)) + '</option>').join('') + '</select>');
        }).join('') + '</div>' +
        // the text of every slide bigger, for a large room (css/05: the slides' layout grows with it)
        this.field('editor.textScale', '<select data-deck-field="textScale">' + ['', 'bigger', 'biggest'].map(value => '<option value="' + value + '"' + (value === (deckElement.getAttribute('data-text-scale') || '') ? ' selected' : '') + '>' + escapeHtml(ui('editor.textScale_' + (value || 'normal'))) + '</option>').join('') + '</select>', ui('editor.textScaleNote')) +
        // (the theme first, as people look for it here; then the footer, timing and progress line of all slides)
        '<h4 data-ui="editor.sectionDeckPlay"></h4>' +
        this.field('editor.deckStagger', '<input type="number" min="0" max="2000" step="10" data-step-by="10" data-deck-field="stagger" value="' + valueOf('--reveal-stagger', 130) + '">', ui('editor.deckStaggerNote')) +
        this.field('editor.progressLine', '<select data-deck-field="progressLine">' + ['', 'top', 'bottom'].map(value => '<option value="' + value + '"' + (value === (deckElement.getAttribute('data-progress-line') || '') ? ' selected' : '') + '>' + escapeHtml(ui('editor.progressLine_' + (value || 'none'))) + '</option>').join('') + '</select>', ui('editor.progressLineNote')) +
        '<label class="editor-check"><input type="checkbox" data-deck-field="loop"' + (deckElement.hasAttribute('data-loop') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.deckLoop')) + '</span></label>' +
        this.field('editor.deckFooter', '<select data-deck-field="footer">' + ['', 'number', 'text', 'both'].map(value => '<option value="' + value + '"' + (value === (deckElement.getAttribute('data-footer') || '') ? ' selected' : '') + '>' + escapeHtml(ui('editor.footer_' + (value || 'none'))) + '</option>').join('') + '</select>', ui('editor.deckFooterNote')) +
        (['text', 'both'].includes(deckElement.getAttribute('data-footer')) ? this.field('editor.deckFooterText', '<input data-deck-field="footerText" value="' + escapeHtml(deckElement.getAttribute('data-footer-text') || '') + '">') : '') +
        this.field('editor.deckEnterDelay', '<input type="number" min="0" max="3000" step="10" data-step-by="10" data-deck-field="enterDelay" value="' + valueOf('--scene-enter-delay', 300) + '">', ui('editor.deckEnterDelayNote')) +
        editorRoutes.deckSectionHtml() +   // Talk versions
        editorLayers.logoPanelHtml() +
        mediaInventory.panelHtml() +   // Pictures and media… (round 12A)
        linkMap.panelHtml() +   // Links between slides… (round 19A)
        editorTables.panelHtml() +   // Data tables… and Reusable blocks… (round 19B)
        editorTools.findReplaceHtml() +
        editorTools.checkHtml() +   // ✓ Check the presentation
        '<p class="editor-note is-tip">' + escapeHtml(ui('editor.deckNote', { id: deckElement.getAttribute('data-deck-id') || '' })) + '</p>';
    },
    /** Speaker notes as text: one line per paragraph, "2: text" for a line of click step 2. */
    notesToText(scene) {
      const notes = scene.querySelector(':scope > .speaker-notes');
      if (!notes) return '';
      const inLanguage = editorLanguages.notesTextOf(notes);   // (another language shown: its translation of the notes, round 25A)
      if (inLanguage) return inLanguage.join('\n');
      return Array.from(notes.querySelectorAll('p, li')).map(line => (line.hasAttribute('data-note-step') ? line.getAttribute('data-note-step') + ': ' : '') + line.textContent.trim()).join('\n');
    },
    textToNotes(scene, text) {
      if (editorLanguages.writeNotes(scene, text)) return;   // (another language shown: the notes are its translation, round 25A)
      let notes = scene.querySelector(':scope > .speaker-notes');
      const lines = String(text).split('\n').map(line => line.trim()).filter(Boolean);
      if (!lines.length) { if (notes) notes.remove(); return; }
      if (!notes) {
        notes = this.model.createElement('aside');
        notes.className = 'speaker-notes';
        scene.append(this.model.createTextNode('  '), notes, this.model.createTextNode('\n    '));
        if (editorLanguages.code()) notes.setAttribute('data-tr-orig', '');   // (the canvas in another language: the notes made now are its translation, round 25A)
      }
      notes.textContent = '';
      lines.forEach(line => {
        const paragraph = this.model.createElement('p');
        const step = line.match(/^(\d+):\s*(.*)$/);
        if (step) paragraph.setAttribute('data-note-step', step[1]);
        paragraph.textContent = step ? step[2] : line;
        notes.appendChild(paragraph);
      });
    },
    onPanelChange(event) {
      const input = event.target;
      this.leftField = input;   // (Tab out of a field: the change comes after the keyboard left it; focusSignature)
      // a number outside what the field takes: it is kept within, and said (not corrected without a word)
      if (input.type === 'number' && input.value !== '' && ((input.min !== '' && Number(input.value) < Number(input.min)) || (input.max !== '' && Number(input.value) > Number(input.max))))
        showToast(ui('editor.numberKeptWithin', { min: input.min || '…', max: input.max || '…' }));
      const label = input.closest('.editor-field, .editor-check');   // the field's name names the undo step (History list)
      this.nextLabel = label ? historyLabel((label.querySelector('span') || label).textContent) : null;
      try { this.onPanelChangeNamed(event); } finally { this.nextLabel = null; }
    },
    onPanelChangeNamed(event) {
      const input = event.target;
      if (editorTools.playStep >= 0) editorTools.stopPlaying();   // see runAction
      if (input.matches('textarea[data-code], select[data-code-snippet]')) { editorCode.onChange(input); return; }   // the Code tab (section 20e)
      if (input.matches('textarea[data-html]')) { editorCode.onHtmlChange(input); return; }
      if (input.matches('textarea[data-js], select[data-js-snippet]')) { editorCode.onJsChange(input); return; }
      const scene = this.selected;
      if (input.hasAttribute('data-route-slide') && scene) { editorRoutes.setSlide(Number(input.getAttribute('data-route-slide')), scene.getAttribute('data-name'), input.checked); return; }   // In versions (editorRoutes)
      if (input.dataset.slideField && scene) {
        const field = input.dataset.slideField;
        const value = input.type === 'checkbox' ? input.checked : input.value;
        if (field === 'name') {
          const name = String(value).trim().toLowerCase();
          const taken = name !== scene.getAttribute('data-name') && this.modelScenes().some(other => other.getAttribute('data-name') === name);
          if (!/^[a-z0-9][a-z0-9-]*$/.test(name) || taken) { showToast(ui(taken ? 'editor.nameTaken' : 'editor.badName')); this.renderPanel(); return; }
          const oldName = scene.getAttribute('data-name');
          this.edit(() => {
            scene.setAttribute('data-name', name);
            this.renameLinks(oldName, name);
          }, { node: scene });
        } else if (field === 'estimate') {
          const seconds = parseMinutesSeconds(value);
          if (seconds === null) { showToast(ui('editor.badTime')); this.renderPanel(); return; }
          this.edit(() => scene.setAttribute('data-estimate', seconds), { node: scene });
          const times = storage.read(CONFIG.storageKeys.estimates) || {};
          if (hasOwn(times, scene.getAttribute('data-name'))) {   // the editor's time wins from now on
            delete times[scene.getAttribute('data-name')];
            storage.write(CONFIG.storageKeys.estimates, Object.keys(times).length ? times : null);
          }
        } else if (field === 'title') this.edit(() => editorLanguages.writeTitle(scene, value), { node: scene });
        else if (field === 'transitionSpeed') {
          this.edit(() => { if (['fast', 'slow'].includes(value)) scene.setAttribute('data-transition-speed', value); else scene.removeAttribute('data-transition-speed'); }, { node: scene });
          editorLayers.previewTransition();   // you see it at once (section 20)
        }
        else if (field === 'advance') {   // Moves on by itself after … seconds (section 8)
          const seconds = Math.round(Number(value));
          this.edit(() => { if (seconds > 0) scene.setAttribute('data-advance', Math.min(seconds, CONFIG.selfRunningMaxSeconds)); else scene.removeAttribute('data-advance'); }, { node: scene });
        }
        else if (field === 'backup') { this.edit(() => scene.toggleAttribute('data-backup', value), { node: scene }); showToast(ui(value ? 'editor.backupOn' : 'editor.backupOff')); }
        else if (field === 'speaker') editorSpeakers.assign(scene, value);   // the chapter's speaker (round 27B)
        else if (field === 'cues') editorCues.assign(scene, value);   // the production cues of the slide (round 34B)
        else if (field === 'speakerRole') editorCues.assignRole(scene, value);   // the role of the speaker, for the broadcast overlay (round 34B)
        else if (field === 'rejoin') editorLesson.assignRejoin(scene, value);   // where extra help ends (round 33B)
        else if (field === 'skip') { this.edit(() => scene.toggleAttribute('data-skip', value), { node: scene }); this.renderAll(); }   // (its mark in the slide list)
        else if (field === 'hideLogo') this.edit(() => scene.toggleAttribute('data-hide-logo', value), { node: scene });
        else if (field === 'noFooter') this.edit(() => scene.toggleAttribute('data-no-footer', value), { node: scene });
        else if (field === 'notes') this.edit(() => this.textToNotes(scene, value), { node: scene });
      } else if (input.dataset.logoField) {
        editorLayers.setLogo(input);
      } else if (input.hasAttribute('data-copy-all')) {   // Copy to other slides: all of them, or none
        input.closest('.editor-copy-to').querySelectorAll('[data-copy-slide]').forEach(box => {
          box.checked = input.checked;
          if (input.checked) editorTools.copyToTicked.add(box.getAttribute('data-copy-slide')); else editorTools.copyToTicked.delete(box.getAttribute('data-copy-slide'));
        });
      } else if (input.hasAttribute('data-copy-slide')) {   // (kept outside the panel: a redraw keeps the ticks)
        if (input.checked) editorTools.copyToTicked.add(input.getAttribute('data-copy-slide')); else editorTools.copyToTicked.delete(input.getAttribute('data-copy-slide'));
      } else if (input.dataset.deckField) {
        const field = input.dataset.deckField;
        if (field === 'title') { this.edit(() => { this.model.title = input.value; }); return; }
        const deckElement = this.model.getElementById('deck');
        if (field === 'loop') { this.edit(() => deckElement.toggleAttribute('data-loop', input.checked)); return; }   // self-running: after the last slide, the first again (section 8)
        if (field === 'fontHeadings' || field === 'fontText') {   // All slides › Fonts: every title, or all running text (css/05)
          const name = field === 'fontHeadings' ? 'data-font-headings' : 'data-font-text';
          this.edit(() => { if (DECK_FONTS.some(([value]) => value === input.value) && input.value) deckElement.setAttribute(name, input.value); else deckElement.removeAttribute(name); });
          return;
        }
        if (field === 'textScale') {   // All slides › Text size: bigger for a classroom or a large room
          this.edit(() => { if (['bigger', 'biggest'].includes(input.value)) deckElement.setAttribute('data-text-scale', input.value); else deckElement.removeAttribute('data-text-scale'); });
          editorCommands.checkOverflow();
          return;
        }
        if (field === 'progressLine') {   // a thin bar that grows with the talk (section 7)
          this.edit(() => { if (['top', 'bottom'].includes(input.value)) deckElement.setAttribute('data-progress-line', input.value); else deckElement.removeAttribute('data-progress-line'); });
          return;
        }
        if (field === 'footer' || field === 'footerText') {   // a footer on every slide (section 7)
          const attribute = field === 'footer' ? 'data-footer' : 'data-footer-text', value = input.value.trim();
          this.edit(() => { if (value) deckElement.setAttribute(attribute, value); else deckElement.removeAttribute(attribute); });
          this.renderAll();
          return;
        }
        const property = field === 'stagger' ? '--reveal-stagger' : '--scene-enter-delay';
        const ms = clamp(parseInt(input.value, 10) || 0, 0, 3000);
        this.edit(() => {
          const rest = (deckElement.getAttribute('style') || '').split(';').map(part => part.trim()).filter(part => part && !part.startsWith(property));
          rest.push(property + ': ' + ms + 'ms');
          deckElement.setAttribute('style', rest.join('; '));
        });
      } else if (!editorTools.onPanelChange(event)) {
        editorCanvas.onPanelChange(event);
      }
    },

    fieldsTyped: new WeakSet(),   // panel fields typed in whose value has not gone in yet (a change event)
    /** True when Ctrl+Z / Ctrl+Y belong to the field that has the keyboard (its own typing), not to the editor's history:
        a text field typed in and not yet applied, or a slide text being typed in. Anything else (a field whose change went
        in, a list, a tick box, a slide text not typed in yet) undoes the editor's last change. */
    fieldUndoesItself(active, typing) {
      if (!typing || !active) return false;
      if (active.isContentEditable) return !active.closest('.editor-stage') || !!editorCanvas.typingRecorded;
      if (!active.matches('textarea, input:not([type]), input[type="text"], input[type="search"], input[type="number"], input[type="url"], input[type="email"]')) return false;
      return this.fieldsTyped.has(active) || !this.element || !this.element.contains(active);
    },
    /* ---- Keys while the editor is open (section 9 sends every key here) ---- */
    onKeyDown(event) {
      this.byKeyboard = true;   // (renderPanel keeps the keyboard's place only for keyboard work)
      const active = document.activeElement;
      const typing = !!active && (active.isContentEditable || active.matches('input, textarea, select'));
      const withModifier = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      if (settingsPanel.isOpen()) {
        if (event.key === 'Escape') { event.preventDefault(); settingsPanel.close(); }
        else if (event.key === 'Tab') trapTab(settingsPanel.element, event);
        else if (withModifier && key === 's') { event.preventDefault(); settingsPanel.close(); if (event.shiftKey) this.saveAs(); else this.save(); }
        return;
      }
      if (editorTimeline.onKey(event)) return;   // the animation panel: Delete removes the selected keyframe (section 20d)
      if (event.key === 'Enter' && active && active.matches('[data-tool-field="newTextStyle"]')) { event.preventDefault(); editorLayers.saveTextStyle(active.value); return; }   // the style's name: saved
      if (editorCommands.onKey(event, typing)) return;   // Ctrl+K or /: find an action; its window has the keyboard (section 20c)
      if (event.key === 'F6' && !withModifier && !event.altKey && this.element.querySelector('.editor-dialog').hidden) {   // F6: the next part of the editor
        event.preventDefault();
        if (typing && active.isContentEditable) editorCanvas.finishTyping();
        this.cycleRegion(event.shiftKey);
        return;
      }
      if (editorCommands.onAppKey(event, typing)) return;   // F5, F10, Ctrl+M, Ctrl+Shift+D (section 20c)
      if (editorTools.onMenuKey(event)) return;   // the right-click menu has the keyboard
      if (editorLayers.onHistoryKey(event)) return;   // so has the History list (section 20)
      if (this.element.querySelector('.editor-dialog').hidden && editorTools.onZoomKey(event)) return;
      if (withModifier && key === 'p' && !event.altKey && !event.shiftKey) { event.preventDefault(); this.exportPdf(); return; }   // Ctrl+P: the slides, not the editor screen
      if (withModifier && key === 's') {
        event.preventDefault();
        if (typing && active.closest('.editor-panel-body')) active.blur();   // what you just typed goes in first
        if (event.shiftKey) this.saveAs(); else this.save();
        return;
      }
      if (withModifier && !event.altKey && (key === 'z' || key === 'y') && !this.fieldUndoesItself(active, typing)) {
        event.preventDefault();
        if (key === 'y' || event.shiftKey) this.redo(); else this.undo();
        return;
      }
      // (the "press Esc again" question only holds for the very next key: any other key, or an Esc used for something else, ends it)
      const escapeArmed = event.key === 'Escape' && this.escapeAt && Date.now() - this.escapeAt < CONFIG.editor.escapeAgainMs;
      this.escapeAt = 0;
      if (event.key === 'Escape') {
        event.preventDefault();
        if (editorTools.pickingColour) return;   // it cancelled the colour picker
        if (typing && active.closest('.editor-panel-body') && (editorTools.playStep >= 0 || editorMotion.playhead !== null)) active.blur();   // its value goes in before the panel is drawn again
        if (editorMotion.closeEase(true)) return;   // the easing window (section 20b)
        if (editorLayers.closeHistory()) return;   // the History list
        if (editorHelp.closeNew()) return;   // the What's new card
        if (editorLayers.transitionPreview) { editorLayers.stopPreview(); return; }   // Esc ends the transition preview first
        if (editorMotion.drawing) { editorMotion.setDrawing(false); this.renderPanel(); }   // ✎ Draw a path off again
        else if (editorCommands.closeMenu()) { /* a menu of the menu bar closed */ }
        else if (editorTools.closeMenu()) { /* the right-click menu closed */ }
        else if (!this.element.querySelector('.editor-dialog').hidden) this.closeDialog();
        else if (editorTouch.closeOnEscape()) { /* the Menu sheet or a drawer closed (narrow windows) */ }
        else if (editorMotion.recording || editorMotion.playhead !== null) editorTools.stopPlaying();   // Record and the paused slide (section 20b)
        else if (editorTools.playStep >= 0) editorTools.stopPlaying();
        else if (typing) { if (active.matches('[data-tool-field="newTextStyle"]')) active.value = ''; active.blur(); this.focusRegion(0, true); }   // Esc in the style name: no style
        else if (editorCanvas.selected) editorCanvas.selectElement(null);
        else if (this.slidePicks) { this.slidePicks = null; this.renderSlideList(); this.renderPanel(); }   // (picked slides: Esc ends the picking first)
        else if (escapeArmed) this.close();
        else { this.escapeAt = Date.now(); showToast(ui('editor.escapeAgain')); }   // (one Esc too many never closes the editor by surprise)
        return;
      }
      if (typing || event.defaultPrevented) return;   // (defaultPrevented: the canvas already used the key, e.g. Tab out of a text)
      if (!this.element.querySelector('.editor-dialog').hidden) return;
      if (editorTools.playStep >= 0 && !['Shift', 'Control', 'Alt', 'Meta', 'PageUp', 'PageDown', '?'].includes(event.key) && !(event.key === ' ' && editorLayers.canPan()) && !(key === 'g' && !withModifier && !event.altKey && !event.shiftKey) && !((event.key === 'Enter' || event.key === ' ') && active && active.matches('button'))) editorTools.stopPlaying();   // see runAction (Space: pans; G: the grid)
      const onSlide = !active || active === document.body || active === this.element || this.element.querySelector('.editor-canvas').contains(active);
      // Shift+F10 or the menu key: the right-click menu of the selected element (nothing selected: of the slide), at its middle
      if ((event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey && !withModifier)) && editorCanvas.scene) {
        event.preventDefault();
        const target = editorCanvas.selected || editorCanvas.scene, box = target.getBoundingClientRect();
        editorTools.focusBeforePointer = null;
        editorTools.pointerDownAt = 0;
        editorTools.openMenu({ target, clientX: Math.round(box.left + Math.min(box.width / 2, 120)), clientY: Math.round(box.top + Math.min(box.height / 2, 80)), preventDefault() {} });
        return;
      }
      // Enter or F2 on a selected text: typing in it, the caret at the end (as F2 in Excel, Enter in PowerPoint)
      // (not the Enter that just finished a text: section 18 took it and gave the keyboard back)
      if ((event.key === 'Enter' || event.key === 'F2') && !event.defaultPrevented && !event.repeat && !withModifier && !event.altKey && !event.shiftKey && onSlide && editorCanvas.selected && editorTools.group.length <= 1) {
        const element = editorCanvas.selected;
        const host = element.isContentEditable ? element : element.querySelector('[contenteditable="true"]');
        if (host) {
          event.preventDefault();
          host.focus();
          const range = document.createRange();
          range.selectNodeContents(host);
          range.collapse(false);
          const selection = window.getSelection();
          selection.removeAllRanges();
          selection.addRange(range);
          return;
        }
      }
      if (editorTools.onKey(event)) return;
      if (editorLayers.onKey(event)) return;
      if ((event.key === 'Delete' || event.key === 'Backspace') && editorCanvas.selected) {
        event.preventDefault();
        if (editorTools.group.length > 1) editorTools.deleteGroup(); else editorCanvas.runAction('delete');
        return;
      }
      if ((event.key === 'Delete' || event.key === 'Backspace') && !event.repeat && this.pickedSlides() && (this.element.querySelector('.editor-slide-list').contains(active) || (onSlide && this.picksInHand))) { event.preventDefault(); this.deleteSlide(); return; }   // (slides picked in the list: they go, as with the trash)
      const grouped = editorTools.group.length > 1;
      // Alt+← / →: turn a freely placed element 15° (Alt+Shift: 1°)
      if (event.altKey && !withModifier && (event.key === 'ArrowLeft' || event.key === 'ArrowRight') && editorCanvas.selected && !grouped && editorCanvas.isFree(editorCanvas.selected)) {
        event.preventDefault();
        editorCanvas.turnBy((event.key === 'ArrowLeft' ? -1 : 1) * (event.shiftKey ? 1 : 15));
        return;
      }
      if (event.key.startsWith('Arrow') && editorCanvas.selected && (grouped ? editorTools.group.some(item => editorCanvas.isFree(item)) || editorCanvas.groupLayoutMembers().length > 0 : editorCanvas.isFree(editorCanvas.selected))) {
        event.preventDefault();
        const step = event.shiftKey ? 10 : 1;
        const delta = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
        if (grouped) editorTools.nudgeGroup(delta); else editorCanvas.nudge(delta);
        return;
      }
      if (onSlide && event.key.startsWith('Arrow') && editorCanvas.selected && !editorCanvas.selected.closest('table') && !grouped && !event.ctrlKey && !event.metaKey && !event.altKey && this.arrowHintFor !== editorCanvas.selected) {   // (an element of the layout: the arrows do not move it; said once)
        this.arrowHintFor = editorCanvas.selected;
        showToast(ui('editor.arrowsLayoutHint'));
      }
      if (event.key === 'PageDown' || event.key === 'PageUp') {
        event.preventDefault();
        const list = this.modelScenes();
        const index = list.indexOf(this.selected) + (event.key === 'PageDown' ? 1 : -1);
        if (list[index]) this.select(list[index]);
      }
    },
  };

