//@ Section 17: editor methods to add a slide, the right panel's tabs and sections, and editor keys.
//@ inside: const editor = { ... } (from 17-editor-slides-2)
//@ uses: editor, designIdeas, escapeHtml, editorTools, editorCanvas, deck, editorLayers, showToast, scenes (from 17-editor-core, 17-editor-design-ideas, 03-helpers, 19-tools-animations-2, 18-editor-canvas, 02-state, 20-editor-extras, 03c-interface)
//@ where: editor-only
    /* ---- Add a slide: a template, or an empty slide ---- */
    /** An empty slide (a small label and a title), its words in the deck's language (the SAMPLE WORDS block). */
    blankSlide(joinsChapter) {
      const lang = editorLanguages.originalCode(), word = key => { const english = editorUi(key); return escapeHtml(this.sampleWord(english, lang) || english); };
      const template = this.model.createElement('template');
      template.innerHTML = '<section class="scene" data-name="slide" data-blank-layout="" data-title="' + word('editor.blankTitle') + '" data-estimate="40">\n' +
        '      <div class="content">\n        <div class="eyebrow reveal" style="--order:0">' + word('editor.blankEyebrow') + '</div>\n' +
        '        <h2 class="reveal" style="--order:1">' + word('editor.blankHeading') + '</h2>\n      </div>\n    </section>';
      const scene = template.content.firstElementChild;
      if (!joinsChapter) scene.removeAttribute('data-blank-layout');   // (only + New slide lets it join the chapter around it; an import falls back to it without the mark)
      return scene;
    },
    /** Slide › More ways to add › Slides from another presentation… (also the Slide menu, Ctrl+K): another file made with this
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
    /** Import slides: the window that lists the slides of another file to add. */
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
        runSafely('data tables', () => editorTables.bringAlong(inserted, foreignDocument));   // the data tables and reusable blocks the slides use
        runSafely('languages', () => editorLanguages.bringAlong(inserted, foreignDocument));   // the languages their texts are translated into
        if (replacing.length) editorRoutes.dropMissing();
      }, { render: false });
      this.nextLabel = null;
      this.stepAt(first);
      this.select(first);
      showToast(ui(picked.length === 1 ? 'editor.importedOne' : 'editor.imported', { count: picked.length }));
    },
    /** The + New slide window (or Change layout): the layouts by category, with search, favourites and a moving preview. */
    openTemplateDialog(changing) {
      this.layoutChange = !!changing;   // Change layout… (the same window: this slide gets the chosen layout)
      const dialog = this.openDialog(ui(changing ? 'editor.chooseNewLayout' : 'editor.chooseTemplate'), { fixed: true, icon: 'layoutTemplate' });   // the same window also shows the editor keys and the overview
      const grid = dialog.querySelector('.editor-template-grid');
      const assets = this.modelAssets();
      grid.classList.add('is-layouts');
      dialog.querySelector('.editor-dialog-card').classList.add('is-layouts-card');   // (a big screen: a wider window, more tiles a row)
      const pictures = new Map();   // layout button -> what its picture is made from, until it is built
      const lang = editorLanguages.originalCode(), translated = this.sampleWords().languages.includes(lang.split('-')[0]);
      const layouts = [[this.blankSlide(), '', ui('editor.blankSlide'), 'basics']].concat(this.templateScenes().map(layout => {
        const scene = translated ? layout.cloneNode(true) : layout;   // (a French or Dutch deck: the tile shows the example words of the slide it adds)
        if (translated) this.translateSamples(scene, lang);
        return [scene, scene.getAttribute('data-name'), (scene.getAttribute('data-title') || '').replace(/^Template: /, '').replace(/^./, letter => letter.toUpperCase()), scene.getAttribute('data-category') || 'mine'];
      }));
      // one tile a layout: the layout itself is the Add button (its picture and name); ▶ Preview and ☆ Favourite are
      // buttons of their own beside it, over the picture's corners, each with its own name (layoutFinder, layoutPreview).
      // All tiles are one HTML text, read once (a parse per tile cost ~1 ms each on a big deck)
      const pill = '<i class="layout-add-pill" aria-hidden="true">' + escapeHtml(ui(changing ? 'editor.layoutUse' : 'editor.layoutAdd')) + '</i>';   // (every screen: the tile says what a click does)
      const play = uiIcon('play', 'is-play') + uiIcon('stop', 'is-stop') + '<em>' + escapeHtml(ui('editor.layoutPreview')) + '</em><em>' + escapeHtml(ui('editor.layoutPreviewStop')) + '</em>';
      grid.innerHTML = layouts.map(([, name, label, category]) => {
        const preview = escapeHtml(ui('editor.layoutPreviewTooltip', { name: label }));
        return '<div class="layout-tile"><button data-action="add-template" data-template="' + escapeHtml(name) + '" data-category="' + escapeHtml(category) + '" aria-label="' + escapeHtml(ui(changing ? 'editor.layoutUseNamed' : 'editor.layoutAddNamed', { name: label })) + '">' +   // (not the words of its picture)
          '<div class="editor-thumb still-slide"><div class="editor-thumb-stage"></div>' + layoutGlyphHtml(name) + '</div><span>' + escapeHtml(label) + '</span>' + pill + '</button>' +
          '<div class="layout-tile-tools"><button type="button" class="layout-preview-pill" aria-pressed="false" aria-label="' + preview + '" title="' + preview + '">' + play + '</button></div></div>';
      }).join('');
      Array.from(grid.children).forEach((tile, index) => {
        const button = tile.firstChild, scene = layouts[index][0];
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
      ['all'].concat(layoutFinder.TABS, used).forEach(category => {   // (Favourites and Recent: layoutFinder)
        const tab = document.createElement('button');
        tab.type = 'button';
        tab.setAttribute('role', 'tab');
        tab.dataset.tab = category;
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
      editorWelcome.endCoach();   // (a coach mark sits above every window)
      editorHelp.closeNew();   // (so does the What's new card)
      editorNarration.replaced();   // (a recording in the Narration window ends when another window takes its place)
      layoutPreview.stop();   // (a layout's live preview ends with the window's old content)
      const dialog = this.element.querySelector('.editor-dialog');
      dialog.querySelectorAll('.editor-dialog-back').forEach(back => back.remove());   // (the back step of a Share and export window is for that window only)
      dialog.classList.remove('is-from-share');
      const grid = dialog.querySelector('.editor-template-grid');
      grid.whenClosed = null;   // (a window that takes the place of the grid window does not write the grid back)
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
      button.classList.toggle('is-primary', done);
      grid.classList.toggle('is-overview', !!(options && options.overview));
      grid.classList.remove('is-layouts', 'is-starters');   // (+ New slide adds it again: its tiles are what one column a line is for)
      dialog.querySelector('.editor-dialog-card').classList.remove('is-layouts-card');
      dialog.querySelector('.editor-dialog-card').classList.toggle('is-fixed-size', !!(options && options.fixed));   // (+ New slide: the same size on every tab)
      dialog.querySelector('.editor-dialog-card').classList.toggle('is-wide', !!(options && options.wide));   // (Share and export: room for four or five cards a row)
      dialog.querySelector('.editor-dialog-card').classList.toggle('is-flow', !!(options && options.flow));   // (a long table: the title, the tools and Done stay, only the table scrolls)
      editorTouch.closeDrawers();   // (on a phone the window fills the screen)
      this.element.classList.add('has-dialog');
      this.dialogOpenedAt = performance.now();
      modalWindow.show(dialog);   // (the keyboard goes back to the menu button when a menu command opened it)
      dialog.querySelector('.editor-dialog-card').scrollTop = 0;   // (after show: opening it may scroll)
      dialog.querySelector('.editor-dialog-card').removeAttribute('tabindex');   // (a window before may have set it for its quiet focus)
      grid.scrollTop = 0;
      // the keyboard in the window: its first choice (once the caller has filled it), else its button
      setTimeout(() => {
        if (dialog.hidden || dialog.contains(document.activeElement)) return;
        if (options && options.quietFocus) { const card = dialog.querySelector('.editor-dialog-card'); card.tabIndex = -1; card.focus({ preventScroll: true }); return; }   // (a window of cards: the keyboard is in the window, on no button: no ring that looks like a chosen card; Tab goes to the first choice)
        if (editorTouch.on) { button.focus({ preventScroll: true }); return; }   // (a tablet: no keyboard coming up by itself; the window's button takes the focus, so a screen reader goes in)
        let first = dialog.querySelector('.editor-template-grid :is(button, input, select, textarea, [tabindex="0"]):not([disabled])') || button;
        if (first.type === 'radio' && !first.checked && first.name) first = dialog.querySelector('input[type="radio"][name="' + CSS.escape(first.name) + '"]:checked') || first;   // (a radio group: the chosen one, as Tab would)
        first.focus({ preventScroll: true });
      }, 0);
      return dialog;
    },
    /** Empties the window's grid, and stops watching the + New slide tiles that were in it. */
    emptyGrid(grid) {
      if (grid.pictureWatch) grid.pictureWatch.disconnect();
      grid.pictureWatch = null;
      grid.replaceChildren();
    },
    /** Closes the editor's window and gives the keyboard back. */
    closeDialog() {
      if (!this.element) return;
      layoutPreview.stop();
      const dialog = this.element.querySelector('.editor-dialog');
      const grid = dialog.querySelector('.editor-template-grid');
      const closed = grid.whenClosed;   // (Edit as a grid: closing keeps the changes, written before the window goes)
      grid.whenClosed = null;
      const back = closed ? closed() : null;   // (it may answer where the keyboard goes: the panel was drawn again)
      this.element.classList.remove('has-dialog');
      modalWindow.hide(dialog);
      if (typeof back === 'function') { back(); setTimeout(back, 0); }   // (again after a panel drawn later)
      this.layoutChange = false;   // (Change layout… cancelled: the next + New slide adds a slide again)
      dialog.querySelector('.editor-template-grid').classList.remove('is-overview');
    },
    /** True while the overview (section 20) is open. */
    overviewOpen() { return !!this.element && !this.element.querySelector('.editor-dialog').hidden && this.element.querySelector('.editor-template-grid').classList.contains('is-overview'); },

    /* ---- The panel (right): the Slide and Presentation tabs; the Element tab is in section 18, Animations in 19 ---- */
    renderPanel() { this.redrawParts.delete('panel'); inEnglish(() => this.drawPanel()); designIdeas.followSoon(); },   // (the editor is English, also in a Dutch or French deck)
    /** Draws the open tab of the panel (renderPanel calls it in English). */
    drawPanel() {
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
      applyEditorTexts(body);
      editorHelp.markHelp(body);   // each explanation behind a small ⓘ while Tips are off (section 20e)
      editorGallery.upgradeFields(body);   // (font, border, space inside, shadow, speed: a button with the value that opens a gallery; section 20)
      body.classList.toggle('is-cards', ['element', 'slide', 'deck'].includes(this.panelTab));   // (the Element, Slide and All slides tabs: each section a card)
      if (this.panelTab === 'slide') runSafely('look picture', () => this.mountLookPicture(body));
      runSafely('panel controls', () => editorControls.upgrade(body));   // (icon buttons, swatches, steppers, sliders; js 18)
      if (this.panelTab === 'element') runSafely('video trim', () => videoTrim.mount(body));   // (a video's strip of frames and its two handles)
      if (['element', 'slide', 'deck'].includes(this.panelTab)) runSafely('panel sections', () => this.foldSections(body));
      body.querySelectorAll('details.anim-pace > summary').forEach(summary => summary.addEventListener('click', () => { editorTools.paceOpen = !summary.parentElement.open; }));
      const top = this.panelTab === 'deck' ? this.deckScroll || 0 : 0;
      if (this.shownTab !== this.panelTab && (this.shownTab !== undefined || top)) body.scrollTop = top;   // (another tab starts at its top; the first drawing is at its top already: no layout read before the editor's first frame)
      if (this.shownTab !== this.panelTab) playAgain(body, 'is-switching');   // (a new tab fades in; a redraw after a change does not)
      if (this.shownTab !== this.panelTab) runSafely('step tags', () => editorCanvas.drawStepTags());   // the click numbers on the slide come and go with the Animations tab
      this.shownTab = this.panelTab;   // (the tab whose controls are in the panel now: focusSignature)
      editorComments.markTab(this.element);   // the open comments counted on their tab
      if (this.panelTab === 'comments') editorComments.afterRender(body);
      this.restoreFocus(body, focusBefore);
      if (editorForm.on) runSafely('form view', () => editorForm.render());   // the form view follows every change (section 20g)
      if (editorOutline.on) runSafely('outline view', () => editorOutline.follow());   // so does the Outline view (17-editor-outline-view)
      runSafely('find bar', () => editorFind.refresh());   // the Find and replace bar looks again and lights the matches (section 20)
    },
    /** The line under the open tab slides there (css: .editor-tabs::after); a row that changes size puts it right again.
        Measured in the next frame, when the page is laid out anyway (a panel just drawn is not laid out twice). */
    placeTabLine(laidOut) {
      const tabs = this.element.querySelector('.editor-tabs');
      if (!tabs.lineWatch && typeof ResizeObserver === 'function') { tabs.lineWatch = new ResizeObserver(() => this.placeTabLine(true)); tabs.lineWatch.observe(tabs); }
      if (!laidOut) {
        if (!tabs.lineFrame) tabs.lineFrame = requestAnimationFrame(() => { tabs.lineFrame = 0; this.placeTabLine(true); });
        return;
      }
      const tab = tabs.querySelector('.is-selected');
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
        this.setFolded(head, hasOwn(remembered, key) ? !!remembered[key] : head.hasAttribute('data-fold-first') || !!(FOLDED_AT_FIRST[key] && FOLDED_AT_FIRST[key]()));   // (data-fold-first: Text and AI of a chart, a number…)
      });
    },
    /** Opens the All slides tab at its Fonts section (Settings › Look sends people here while the editor is open: one place for the fonts). */
    showDeckFonts() {
      this.panelTab = 'deck';
      this.renderPanel();
      const head = this.element.querySelector('.editor-panel-body [data-section="editor.sectionFonts"]');
      if (!head) return;
      this.setFolded(head, false);
      (head.closest('.editor-card') || head).scrollIntoView({ block: 'start' });
      head.querySelector('.editor-section-toggle').focus({ preventScroll: true });
    },
    /** Opens the editor (when it is closed) and its Talk versions window: Settings › Talk version sends people here. */
    async showTalkVersions() {
      if (!this.isOpen()) await this.open();
      editorRoutes.open();
    },
    SECTION_ICONS: { 'editor.sectionText': 'type', 'editor.sectionStyle': 'palette', 'editor.sectionLayout': 'move', 'editor.sectionAppear': 'eye', 'editor.sectionAdvanced': 'sliders', 'editor.sectionImage': 'image', 'editor.sectionVideo': 'play', 'editor.sectionSound': 'play',
      'editor.sectionLesson': 'check', 'editor.sectionNarrated': 'volume', 'editor.sectionChart': 'chart', 'editor.sectionTable': 'table', 'editor.sectionList': 'list',   // (the Element tab's sections; kinds not listed show 'deck')
      'editor.sectionSlideLayout': 'layoutTemplate', 'editor.sectionSlideTiming': 'timer', 'editor.sectionSlideTalk': 'mic', 'editor.sectionTheme': 'palette', 'editor.sectionFonts': 'type', 'editor.sectionDeckPlay': 'play',
      'editor.sectionLogo': 'image', 'editor.sectionBackground': 'palette', 'editor.sectionTemplate': 'copy', 'editor.sectionFind': 'search', 'media.section': 'video', 'linkmap.section': 'link', 'data.panelSection': 'table' },
    /** Folds or opens a section of the panel. */
    setFolded(head, folded) {
      head.querySelector(':scope > button').setAttribute('aria-expanded', String(!folded));
      head.toggleAttribute('data-folded', folded);
      if (head.nextElementSibling && head.nextElementSibling.matches('.editor-section')) head.nextElementSibling.hidden = folded;
    },
    /** The sections folded in this browser, by name. */
    foldedSections() {
      try { return JSON.parse(localStorage.getItem('presentation-editor.folded') || '{}') || {}; } catch (e) { return {}; }
    },
