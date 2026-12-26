//@ Section 17: editor methods to add a slide and to import slides from another presentation.
//@ inside: const editor = { ... } (from 17-editor-slide-list)
//@ uses: editor, escapeHtml, editorCanvas, deck, showToast, scenes, officeImport, notesStart, outlineSlides, deckLanguages, editorLanguages (from 17-editor-core-editor, 03-helpers, 18-editor-canvas, 02-state, 03c-interface, 17-editor-office-import, 17-editor-outline-notes, 17-editor-outline-pictures, 04b-languages, 17-editor-languages)
//@ where: editor-only
    /* ---- Add a slide: a template, or an empty slide ---- */
    /** An empty slide (a small label and a title), its words in the deck's language (the SAMPLE WORDS block). */
    blankSlide(joinsChapter) {
      const lang = editorLanguages.originalCode(), word = key => { const english = ui(key); return escapeHtml(this.sampleWord(english, lang) || english); };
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
    /** The welcome's Import (round 256): one picker for a presentation (.html), a PowerPoint or Word file, or notes (.md, .txt), each read its own way. */
    importAny() {
      editorCanvas.pickFile('.html,.htm,.pptx,.docx,.md,.markdown,.txt,text/html,text/plain,text/markdown', file => {
        const replace = editor.model.getElementById('deck').hasAttribute('data-sample-deck') && !editor.dirty;   // (E2, round 257: the example slides give way to what is imported)
        if (officeImport.isOfficeFile(file)) { officeImport.read(file, replace); return; }
        const notes = /\.(md|markdown|txt)$/i.test(file.name) || /^text\/(plain|markdown)/.test(file.type);
        file.text().then(text => { if (!notes) this.openImportDialog(text, file.name, replace); else if (notesStart.isFreshDeck()) notesStart.open({ text }); else outlineSlides.open({ text }); })
          .catch(() => { this.closeDialog(); showToast(ui('editor.importUnreadable')); });
      });
    },
    /** What parseHtml leaves in an element of another file and must not come along: HTML inside a translation (data-tr-…: it is written into the page when that
        language shows) and addresses of files elsewhere (a picture or a style that asks the internet for something). Links to press stay. */
    cleanForeign(root) {
      const outside = value => !/^[\u0000-\u0020]*(?:data:|#|$)/i.test(value);
      const listOutside = value => {   // (a srcset read as a browser splits it: every picture in it must be written in)
        for (let rest = value; ;) {
          const found = /^[ \t\n\r\f,]*([^ \t\n\r\f]*)/.exec(rest), url = found[1];
          if (!url) return false;
          rest = rest.slice(found[0].length);
          const size = url.endsWith(',') ? '' : /^[^,]*/.exec(rest)[0];
          if (!/^data:/i.test(url) || size.includes('(')) return true;
          rest = rest.slice(size.length);
        }
      };
      root.querySelectorAll('animate, set, animateTransform, animateMotion').forEach(node => { if (/href/i.test(node.getAttribute('attributeName') || '')) node.remove(); });   // (a drawing that changes where its link goes)
      [root, ...root.querySelectorAll('*')].forEach(node => {
        const plain = node.matches('section.scene, title, img, td[data-note]');   // (their translation is a title, an alt text or a note: never read as HTML)
        Array.from(node.attributes).forEach(({ name, value }) => {
          if (name === 'data-tr-orig' || name === 'data-tr-marked' || name === 'data-editor-xmp') node.removeAttribute(name);   // (only the canvas can remember the shown words and a temporary lang)
          else if (/^data-tr-/.test(name)) {
            if (node.localName === 'xmp') {
              const words = deckLanguages.xmpText(value);
              if (editorLanguages.acceptXmp(words)) node.setAttribute(name, escapeHtml(words));
              else node.removeAttribute(name);
            } else if (node.matches('style, script, noembed, noframes, noscript, plaintext, iframe')) node.removeAttribute(name);
            else if (!plain) node.setAttribute(name, editorLanguages.cleanHtml(value));
          }
          else if (/^(style|filter|mask|clip-path|fill|stroke|cursor|marker(-start|-mid|-end)?)$/.test(name)) { const kept = foreignCss(value); if (kept !== value) node.setAttribute(name, kept); }   // (a drawing's own attributes take url() too)
          else if (/^(to|from|by|values)$/.test(name) && /^(set|animate|animateTransform|animateMotion)$/.test(node.localName)) { const kept = (name === 'values' ? value.split(';') : [value]).map(foreignCss).join(';'); if (kept !== value) node.setAttribute(name, kept); }   // (an animation hands these to filter, mask or cursor; `values` is a list the browser splits at every ";")
          else if ((/^(src|poster|background)$/.test(name) && outside(value)) || (name === 'srcset' && listOutside(value)) || name === 'ping') node.removeAttribute(name);
          else if (/^(xlink:)?href$/.test(name) && !node.matches('a, area') && outside(value)) node.removeAttribute(name);
          else if (name === 'data-carried-rules') { const kept = foreignCss(value); if (editorCode.isElementSheet(kept, node.getAttribute('data-carried-css'))) node.setAttribute(name, kept); else node.removeAttribute(name); }
        });
        if (node.localName === 'style') {   // (checked as it is kept)
          const kept = foreignCss(node.textContent), own = node.getAttribute('data-element-css') ?? node.getAttribute('data-carried-css');
          const inner = own === null && (kept.trim().match(/^@scope\s*\{([\s\S]*)\}$/) || [])[1];
          if (own !== null ? !editorCode.isElementSheet(kept, own) : typeof inner !== 'string' || !editorCode.staysInSlide(inner)) node.remove();
          else if (kept !== node.textContent) node.textContent = kept;
        }
      });
      assetRefsOf(root).forEach(({ name, attribute, element }) => {   // (a file name that is an address: assetUrl would ask for it, from the preview on)
        if (element && !/^data:/i.test(name) && /^(?:[a-z][a-z0-9+.-]*:|[\\/]{2})/i.test(name.replace(/[\u0000-\u0020]/g, ''))) element.removeAttribute(attribute);
      });
      return root;
    },
    /** The master of a reusable block from another file, cleaned as its slides are; the rules it carries stay when they stay on their element. '' when nothing usable is left. */
    cleanForeignMaster(html) {
      const holder = this.model.createElement('template');
      holder.innerHTML = String(html);
      const mark = 'carried-place ' + Math.random().toString(36).slice(2) + ' ';   // (a comment written in the other file can never be taken for a place)
      const carried = Array.from(holder.content.querySelectorAll('style[data-carried-css]')).map((style, index) => {
        style.replaceWith(holder.ownerDocument.createComment(mark + index));   // (parseHtml takes every style and template away: a comment keeps the place)
        return style;
      });
      const { node } = editorCode.parseHtml(holder.innerHTML, 'element');
      if (!node) return '';
      const places = [], walker = node.ownerDocument.createTreeWalker(node, 128);   // (128: comments)
      while (walker.nextNode()) if (walker.currentNode.data.startsWith(mark)) places.push(walker.currentNode);
      places.forEach(place => {
        const from = carried[place.data.slice(mark.length)], id = from && from.getAttribute('data-carried-css');
        // (rules go back only into the same kind of parent: an HTML style's text inside a drawing would be read as markup)
        if (!from || from.namespaceURI !== childKind(place.parentNode) || !editorCode.isElementSheet(from.textContent, id)) { place.remove(); return; }
        const style = node.ownerDocument.createElementNS(from.namespaceURI, 'style');   // (a new element: no on… handler or child of the other file comes along)
        style.setAttribute('data-carried-css', id);
        style.textContent = from.textContent;
        place.replaceWith(style);
      });
      return this.cleanForeign(node).outerHTML;
    },
    /** The slides of another file made with this program, cleaned, with the files and animations they may take along. */
    foreignSlidesOf(other) {
      // the other file is not trusted: each slide goes through the same cleaning as typed HTML (section 20e: no scripts,
      // frames, outside files or on… handlers), and its own slide code stays behind too; a file only on a picture, video or sound
      let withoutCss = 0;
      const scenes = Array.from(other.querySelectorAll('#stage > section.scene')).map(scene => {
        let result = editorCode.parseHtml(scene.outerHTML, 'slide');
        if (!result.node) {   // (its own rules cannot be checked here: the slide comes without them, and the window says so)
          const bare = scene.cloneNode(true);
          bare.querySelectorAll('style').forEach(style => style.remove());
          result = editorCode.parseHtml(bare.outerHTML, 'slide');
          if (!result.node) return null;
          withoutCss++;
        }
        result.node.querySelectorAll('script').forEach(node => node.remove());
        const rules = result.node.querySelectorAll('style').length;
        this.cleanForeign(result.node);
        if (result.node.querySelectorAll('style').length < rules) withoutCss++;
        [result.node, ...result.node.querySelectorAll('[data-asset], [data-asset-poster]')].forEach(node => {
          if (!node.matches('img, video, audio, source, track')) { node.removeAttribute('data-asset'); node.removeAttribute('data-asset-poster'); }
        });
        return result.node;
      }).filter(Boolean);
      const assets = {};   // only files written in it (data: pictures, videos, sounds), never an address elsewhere
      Object.entries(readAssetsOf(other)).forEach(([path, value]) => { if (typeof value === 'string' && /^data:(?:(?:image|video|audio)\/|text\/vtt[;,])/i.test(value)) assets[path] = value; });
      const animations = {};
      Object.entries(dataBlocks.read('deckAnimations', {}, other)).forEach(([name, definition]) => {
        const clean = editorMotion.cleanDefinition(definition);   // (within the limits of the animation editor)
        if (clean) animations[name] = clean;
      });
      return { scenes, assets, animations, withoutCss };
    },
    /** The sentence for slides of another file that come without their own CSS rules ('' for none). */
    cssLeftWords(count) { return count ? ' ' + countText(count, 'editor.importCssLeftOne', 'editor.importCssLeft') : ''; },
    /** Import slides: the window that lists the slides of another file to add. */
    openImportDialog(html, fileName, replaceExample = false) {
      const other = new DOMParser().parseFromString(html, 'text/html');   // (an inert document: nothing in it runs)
      const { scenes, assets, animations, withoutCss } = this.foreignSlidesOf(other);
      if (!scenes.length) { showToast(ui('editor.importNone', { file: fileName })); return; }
      const dialog = this.openDialog(ui('editor.importTitle', { file: fileName }), { icon: 'download' });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '';
      const bar = document.createElement('div');
      bar.className = 'editor-import-bar';
      bar.innerHTML = '<button class="editor-import-all"></button><button class="editor-import-go"></button>';
      const note = document.createElement('p');   // (the note above the bar: only the buttons stay in view while scrolling)
      note.className = 'editor-note editor-import-note';
      note.textContent = ui('editor.importNote') + (replaceExample ? ' ' + ui('editor.importReplacesExample') : '') + this.cssLeftWords(withoutCss);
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
        this.insertForeignSlides(picked, assets, animations, other, replaceExample ? this.modelScenes() : [], '', replaceExample ? 'new' : false);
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
        const { scenes, assets, animations, withoutCss } = this.foreignSlidesOf(other);
        if (!scenes.length) { showToast(ui('editor.importNone', { file: file.name })); return; }
        if (!askToConfirm(ui('editor.openCopyConfirm', { file: file.name, count: scenes.length }) + this.cssLeftWords(withoutCss))) return;
        const name = editorVersions.themeToTake(other) || '';   // (its theme: under another name when this browser has another one of that name; '' when the look is the same)
        this.insertForeignSlides(scenes, assets, animations, other, this.modelScenes(), name, true);
        this.sharedName = file.name;   // (Save as suggests a name from it)
        this.select(this.modelScenes()[0]);
      }).catch(() => showToast(ui('editor.importUnreadable'))));
    },
    /** Inside the undo step of a whole talk that comes in: what belongs to the talk that was here goes, unless the file is a copy of this same talk
        (the example's own id "presentation" is shared by many files: then the title says). `fresh` (Import over the shipped example): a new talk with an id of its own. */
    takeTalkData(other, fresh) {
      const theirs = other.getElementById('deck'), mine = this.model.getElementById('deck');
      if (!fresh && sameTalkAs(mine.getAttribute('data-deck-id'), theirs && theirs.getAttribute('data-deck-id'), this.model.title, other.title)) return;
      const minutes = parseInt(theirs && theirs.getAttribute('data-talk-minutes'), 10) || 0;
      if (fresh) { this.dropTalkBlocks(); this.startTalk(minutes); } else { this.dropTalkData(); this.setTalkAttribute(minutes); }
      mine.removeAttribute('data-languages');   // (theirs come with their slides)
    },
    /** Open a shared copy: the talk keeps that copy's title (with its translations) and the language of its slides. */
    takeTalkName(other) {
      const lang = (other.documentElement.getAttribute('lang') || '').trim();
      if (deckLanguages.PATTERN.test(lang.toLowerCase())) {
        this.model.documentElement.setAttribute('lang', lang);
        if (editorLanguages.chosen === lang.toLowerCase()) editorLanguages.chosen = '';
      }
      // (Open a shared copy, a talk brought over the example: its footer, progress line, fonts and number format come with its slides; Undo takes them back)
      const theirDeck = other.getElementById('deck'), myDeck = this.model.getElementById('deck');
      ['data-footer', 'data-footer-text', 'data-progress-line', 'data-loop', 'data-font-headings', 'data-font-text', 'data-text-scale', 'data-decimal', 'data-thousands', 'data-smart-transitions'].forEach(name => {
        const value = theirDeck && theirDeck.getAttribute(name);
        if (value === null || value === undefined) myDeck.removeAttribute(name); else myDeck.setAttribute(name, value);
      });
      if (!other.title) return;
      this.model.title = other.title;
      const title = this.model.querySelector('title'), theirs = other.querySelector('title');
      title.getAttributeNames().filter(name => /^data-tr-/.test(name)).forEach(name => title.removeAttribute(name));
      theirs.getAttributeNames().filter(name => /^data-tr-/.test(name)).forEach(name => title.setAttribute(name, theirs.getAttribute(name)));
    },
    /** The files (pictures, videos, sounds) and animations that `scenes` use, taken from another document (its { path: data URL } and { name: definition })
        into this one: a missing one is added, one that is taken here by something else gets a new name (img/a.png → img/a-2.png, wow → wow-2). */
    takeFilesAlong(scenes, foreignAssets, foreignAnimations, missing) {
      const assets = this.modelAssets(), definitions = this.animations();
      let assetsChanged = false, animationsChanged = false;
      scenes.forEach(scene => {
        assetRefsOf(scene).forEach(({ name: path, attribute, element: node }) => {
          // (another file's slide names a file that file does not hold: a file of this talk with that name must not show in it; `missing`: path -> the name nothing holds)
          if (missing && !hasOwn(foreignAssets, path) && hasOwn(assets, path)) {
            if (!missing.has(path)) { let name = path, n = 1; do { name = path.replace(/(\.[^./]*)?$/, extension => '-missing' + (n > 1 ? '-' + n : '') + extension); n++; } while (hasOwn(assets, name) || hasOwn(foreignAssets, name)); missing.set(path, name); }
            node.setAttribute(attribute, missing.get(path));
            return;
          }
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
        animations come along; a name that is taken here by another file or animation gets a new one. `themeName`: their theme, used in the same undo step. */
    insertForeignSlides(picked, foreignAssets, foreignAnimations, foreignDocument, replacing = [], themeName = '', wholeTalk = false) {
      if (!picked.length) return;
      const gone = replacing.includes(this.selected) ? 0 : this.clearSamplesFirst();
      let first = null;
      const missing = new Map();
      this.nextLabel = ui('editor.historyImport', { count: picked.length });
      this.nextThemeChange = !!themeName;   // (Undo takes the theme back with the slides)
      try { this.edit(() => {
        // (Open a shared copy: these slides go first, in the same undo step, so the new ones keep their own names)
        replacing.forEach(scene => this.detachSlide(scene));
        if (wholeTalk) { this.takeTalkData(foreignDocument, wholeTalk === 'new'); this.takeTalkName(foreignDocument); }
        let after = replacing.length ? null : this.selected;
        const names = new Map(), inserted = [];   // the other file's slide names -> their names here (a taken name changes)
        picked.forEach(source => {
          const scene = this.insertSlide(source, after);
          names.set(source.getAttribute('data-name'), scene.getAttribute('data-name'));
          inserted.push(scene);
          first = first || scene;
          after = scene;
        });
        this.takeFilesAlong(inserted, foreignAssets, foreignAnimations, missing);
        // links between them (an agenda, a button to a slide) follow the new names; to a slide that did not come: gone
        remapSlideRefs(inserted, target => names.get(target) || '');
        runSafely('data tables', () => editorTables.bringAlong(inserted, foreignDocument, nodes => this.takeFilesAlong(nodes, foreignAssets, foreignAnimations, missing)));   // the data tables and reusable blocks the slides use
        runSafely('languages', () => editorLanguages.bringAlong(inserted, foreignDocument));   // the languages their texts are translated into
        const talkOf = page => String((page.getElementById('deck') || document.body).getAttribute('data-deck-id') || '').replace(/-copy-[a-z0-9]+$/, '');
        const kept = talkOf(foreignDocument) && talkOf(foreignDocument) === talkOf(this.model) ? Array.from(names.values()) : [];   // (a copy of this same talk: the versions go on with the slides that came back)
        if (replacing.length) editorRoutes.dropMissing(replacing.map(scene => scene.getAttribute('data-name')).filter(name => !kept.includes(name)));
        if (!replacing.length) editorTalkView.joinActive(inserted);   // (new slides join the version you work in)
        if (themeName) colorSettings.useTheme(themeName);
      }, { render: false }); } finally { this.nextLabel = null; this.nextThemeChange = false; }
      if (wholeTalk === 'new') this.bindNewTalk();
      this.stepAt(first);
      this.select(first);
      this.saySamplesGone(gone);
      showToast(ui(picked.length === 1 ? 'editor.importedOne' : 'editor.imported', { count: picked.length }) + (missing.size ? ' ' + ui('editor.importMissingFiles') : ''));
    },
