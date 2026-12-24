//@ editor methods for slides continued: add, duplicate, delete, detach and move a slide (addSlide to moveSelectedBy).
//@ inside: const editor = { ... } (from 17-editor-slides)
//@ uses: editor, editorCanvas, editorTools, showToast, editorLanguages, motion, editorCommands, runSafely, slideRefs, placeSlide, designIdeas, editorTalkView (from 17-editor-core-editor, 18-editor-canvas, 19-tools-animations-2, 03c-interface, 17-editor-languages, 05-sync, 20c-commands-menus, 03-helpers, 13-copy-policy, 17-editor-design-ideas, 03-helpers-slide-refs, 17-editor-routes-view)
//@ where: editor-only
    /** Before slides are made: the open slide's leftover example points go as a step of their own, so the new step stays the last one (its Undo). Returns how many went. */
    clearSamplesFirst() {
      if (!this.selected || this.passing || !this.selected.isConnected) return 0;
      editorCanvas.finishTyping();
      const label = this.nextLabel;
      let gone = 0;
      runSafely('example lines', () => { gone = this.dropLeftoverSamples(this.selected, true); });
      this.nextLabel = label;
      return gone;
    },
    /** Says that `gone` example points went from the slide before (no button: the step after it is the last one). */
    saySamplesGone(gone) { if (gone) showToast(ui(gone === 1 ? 'editor.examplesGoneOne' : 'editor.examplesGone', { count: gone })); },
    /** Adds a slide made from `source` after the open one, or in the gap the + between slides chose (`addGap`: after its slide, or first; round 253) (one undo step named New slide; `then`: the second slide of a pair of layouts, after it) and opens it. */
    addSlide(source, then) {
      const gone = this.clearSamplesFirst();
      let added = null;
      const gap = this.addGap, after = gap ? gap.after : this.selected, label = this.nextLabel;
      this.addGap = null;
      this.nextLabel = ui('cmd.addSlide');   // (History and Undo: "New slide", whatever layout it came from)
      const ownChapter = !!(gap && gap.newChapter);
      try { this.edit(() => { added = this.insertSlide(source, after, false, ownChapter); if (ownChapter) this.startChapter(added, after); if (gap && !after) this.putFirst(added); const second = then ? this.insertSlide(then, added) : null; editorTalkView.joinActive([added, second]); }, { render: false }); }   // (then: the second slide of a pair, the morph's "after", right behind it; round 304: both join the talk version you work in, in the same step)
      finally { this.nextLabel = label; }
      this.stepAt(added);
      this.select(added);
      this.closeDialog();
      this.saySamplesGone(gone);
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
      editorCommands.textBarQuietFor = title;   // (round 306: no text bar over the eyebrow while the title only waits to be typed over; a selection of the person's own shows it)
      title.addEventListener('input', () => { if (editorCommands.textBarQuietFor === title) editorCommands.textBarQuietFor = null; }, { once: true });   // (typed over: the quiet ends)
      selection.removeAllRanges();
      selection.addRange(range);
    },
    /** glide: ⧉ Duplicate with motion: first every block of the slide (its freely placed elements and the blocks of its layout
        column) gets a data-morph name of its own, so in the copy right after it they glide from where they were to where you
        put them (move, resize, recolour them there). */
    duplicateSlide(glide) {
      if (!this.selected) return;
      editorCanvas.finishTyping();   // (words waiting in the Outline view are in the slide before it is copied)
      let added = null, named = 0;
      const sources = (!glide && this.pickedSlides()) || [this.selected];   // (slides picked in the list are all copied, in their order)
      const open = this.selected, asTyped = glide ? null : open.cloneNode(true);   // (the copy keeps the example points the original loses on leaving)
      const gone = this.clearSamplesFirst();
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
        const pairs = [];
        sources.forEach(source => { after = this.insertSlide(source === open && asTyped ? asTyped : source, after); this.dropOwnMarks(after); added = added || after; pairs.push([source, after]); });   // (each copy after the one before it)
        editorTalkView.joinCopies(pairs);   // (round 304: each copy joins every talk version of its original, right after it, and the version you work in: the same undo step)
      }, { render: false }); } finally { this.nextLabel = label; }
      this.stepAt(added);
      this.slidePicks = null;
      this.select(added);
      this.saySamplesGone(gone);
      this.undoToast(glide ? ui('editor.duplicateGlideDone', { count: named }) : ui(sources.length > 1 ? 'editor.slidesDuplicated' : 'editor.slideDuplicated', { count: sources.length }), 'copy');   // (the copy is the slide you see now)
    },
    /** A copy of a slide (Duplicate, Paste) leaves behind what belongs to the original: review notes and ids, and its narration recording with its transcript (round 314; the copy policy's slideCopy rows name the same attributes). */
    dropOwnMarks(scene) {
      ['data-rid', 'data-editor-note', 'data-editor-note-done', 'data-review-ids'].forEach(name => { scene.removeAttribute(name); scene.querySelectorAll('[' + name + ']').forEach(element => element.removeAttribute(name)); });
      const bases = ['data-narration', 'data-transcript'];
      const isOwn = name => bases.some(base => name.startsWith(base));
      if (scene.attributes) Array.from(scene.attributes).map(attribute => attribute.name).filter(isOwn).forEach(name => scene.removeAttribute(name));
      else bases.forEach(name => scene.removeAttribute(name));
    },
    /** Ctrl+C / Ctrl+X in the slide list (round 302): the picked slides (or the open one) are kept for Ctrl+V in this editor; Ctrl+X then deletes them (one undo step). True when they are kept. */
    copySlides(cut) {
      if (!this.selected) return false;
      const sources = this.pickedSlides() || [this.selected];
      if (cut && sources.length >= this.modelScenes().length) { showToast(ui('editor.lastSlideStays')); return false; }
      this.slideClipboardMark = 'slides ' + Date.now().toString(36);   // (goes on the system clipboard, so Ctrl+V knows that slides were copied last)
      const routes = editorRoutes.routes(), marks = editorRoutes.optionalStored();
      this.slideClipboardMemberships = cut ? sources.map(scene => { const name = scene.getAttribute('data-name'); return { routes: routes.filter(route => route.slides.includes(name)).map(route => ({ id: route.id, time: route.times ? route.times[name] : undefined })), optional: marks.includes(name) }; }) : null;   // (round 314: a cut slide goes back into its talk versions when pasted)
      this.slideClipboard = sources.map(scene => scene.cloneNode(true));
      if (this.holdSlideClipboard) this.holdSlideClipboard();
      if (cut) { const label = this.nextLabel; this.nextLabel = ui('editor.historyCutSlides', { count: sources.length }); try { this.deleteSlide({ quiet: true }); } finally { this.nextLabel = label; } this.undoToast(ui('editor.slidesCut', { count: sources.length }), 'cut'); } else showToast(ui('editor.slidesCopiedKeys', { count: sources.length }));
      return true;
    },
    /** What the copied slides use (their files and animations) is kept with them, so Undo or Save in between loses nothing; the whole of it also survives the reload after Save. */
    holdSlideClipboard() {
      const assets = this.modelAssets(), definitions = this.animations(), files = {}, animations = {};
      this.slideClipboard.forEach(scene => {
        assetRefsOf(scene).forEach(({ name }) => { if (hasOwn(assets, name)) files[name] = assets[name]; });
        [scene, ...scene.querySelectorAll('[data-animation]')].forEach(node => { const name = node.getAttribute('data-animation'); if (name && hasOwn(definitions, name)) animations[name] = definitions[name]; });
      });
      this.slideClipboardTakes = { files, animations };
      const held = { mark: this.slideClipboardMark, slides: this.slideClipboard.map(scene => scene.outerHTML), memberships: this.slideClipboardMemberships, files, animations };
      const key = DECK_ID + '-editor.slideClipboard';
      try { sessionStorage.setItem(key, JSON.stringify(held)); }
      catch (e) { try { sessionStorage.setItem(key, JSON.stringify(Object.assign(held, { files: {}, incomplete: Object.keys(files || {}).length > 0 }))); } catch (e2) { try { sessionStorage.removeItem(key); } catch (e3) { /* no session storage */ } } }   // (too large: without the files, never an older copy)
    },
    /** After a reload: the slides copied or cut before it. */
    restoreSlideClipboard() {
      if (this.slideClipboard) return;
      runSafely('slide clipboard', () => {
        const held = JSON.parse(sessionStorage.getItem(DECK_ID + '-editor.slideClipboard') || 'null');
        if (!held || !Array.isArray(held.slides)) return;
        this.slideClipboard = held.slides.map(html => { const holder = this.model.createElement('template'); holder.innerHTML = html; return holder.content.firstElementChild; });
        this.slideClipboardMark = held.mark;
        this.slideClipboardMemberships = held.memberships;
        this.slideClipboardTakes = { files: held.files || {}, animations: held.animations || {}, incomplete: !!held.incomplete };
      });
    },
    /** Ctrl+V in the slide list: the slides kept by Ctrl+C or Ctrl+X go in after the open slide (one undo step), and the first one opens; a cut slide whose name is still free is the move itself (marks and talk versions kept), any other paste is a copy. */
    pasteSlides() {
      if (!this.slideClipboard || !this.slideClipboard.length) { showToast(ui('editor.slidesNothingToPaste')); return; }
      const gone = this.clearSamplesFirst();
      let added = null, after = (this.pickedSlides() || [this.selected]).slice(-1)[0];
      const label = this.nextLabel;
      this.nextLabel = ui('editor.historyPasteSlides', { count: this.slideClipboard.length });
      try { this.edit(() => {
        const entries = [], kept = this.slideClipboardMemberships || null;   // (what Ctrl+X kept of the talk versions; whether each paste is the move itself is read from the model below, so Undo needs not restore it)
        const names = new Set(this.modelScenes().map(scene => scene.getAttribute('data-name')));
        this.slideClipboard.forEach((source, at) => {
          const isMove = !!kept && !names.has(source.getAttribute('data-name'));   // (the cut slide's name is free: this paste is the slide itself moved, it keeps its notes and narration; a name taken (Undo brought the original back, or a paste before) makes a copy)
          if (isMove) {   // (the slide itself: its name, ids and title stay, so links, rules and branches to it keep working)
            const scene = this.model.importNode(source, true);
            scene.classList.remove('is-active');
            [scene].concat(Array.from(scene.querySelectorAll('[id]'))).forEach(element => { if (element.id && this.model.getElementById(element.id)) element.removeAttribute('id'); });   // (one that is in use again meanwhile)
            placeSlide(after.parentNode, scene, after.nextSibling);
            after = scene;
          } else after = this.insertSlide(source, after);
          names.add(after.getAttribute('data-name'));
          if (!isMove) this.dropOwnMarks(after);
          added = added || after;
          entries.push({ memberships: isMove ? kept[at] : null, scene: after });
        });
        if (this.slideClipboardTakes) this.takeFilesAlong(entries.map(entry => entry.scene), this.slideClipboardTakes.files, this.slideClipboardTakes.animations);
        editorTalkView.joinCut(entries);
        editorTalkView.joinActive(entries.filter(entry => !entry.memberships).map(entry => entry.scene));
      }, { render: false }); } finally { this.nextLabel = label; }
      if (this.slideClipboardTakes && this.slideClipboardTakes.incomplete) setTimeout(() => showToast(ui('editor.slidesPastedNoFiles')), 0);   // (after the usual "pasted" message)
      this.stepAt(added);
      this.slidePicks = null;
      this.select(added);
      this.saySamplesGone(gone);
      this.undoToast(ui('editor.slidesPasted', { count: this.slideClipboard.length }), 'clipboard');
    },
    /** Ctrl+A in the slide list: every slide is picked (Delete, Ctrl+C, the Slide tab's "selected slides" buttons then act on all). */
    pickAllSlides() {
      if (!this.selected) return;
      editorCanvas.selectElement(null);
      this.picksInHand = true;
      this.slidePicks = new Set(this.modelScenes().map(scene => scene.getAttribute('data-name')));
      this.renderSlideList();
      this.renderPanel();
      showToast(ui('editor.slidesPicked', { count: this.slidePicks.size }));
    },
    /** Deletes the open slide, or the picked slides (one undo step); one slide always stays. */
    /** Takes away the slides named `names` (made but never filled), in one step. */
    dropSlides(names) {
      const rest = this.modelScenes().filter(scene => names.includes(scene.getAttribute('data-name')));
      if (!rest.length) return;
      if (rest.includes(this.selected)) this.select(this.modelScenes().find(scene => !rest.includes(scene)));
      this.edit(() => { rest.forEach(scene => this.detachSlide(scene)); editorRoutes.dropMissing(names); });
    },
    deleteSlide(options) {
      if (!this.selected) return;
      const scenesBefore = this.modelScenes();
      // several slides picked (Ctrl or Shift+click): they all go, in one step; at least one slide stays
      const going = (options && options.going) || this.pickedSlides() || [this.selected];
      if (going.length >= scenesBefore.length) { showToast(ui('editor.lastSlideStays')); return; }   // (a slide show keeps at least one slide: said, not silent)
      const index = scenesBefore.indexOf(going[0]);
      const title = editorLanguages.headingOf(this.selected);   // (what the slide list shows: its own heading)
      this.slidePicks = null;
      const label = this.nextLabel, where = this.nextWhere;
      this.nextLabel = label || (going.length > 1 ? ui('editor.historyDeleteSlides', { count: going.length }) : ui('editor.historyDeleteSlide'));   // (a cut names itself: copySlides)   // (History and Undo say a slide went, never "Change")
      if (going.length > 1) this.nextWhere = '';
      const goneNames = going.map(scene => scene.getAttribute('data-name'));
      try { this.edit(() => { const handOver = this.chapterMarks(going); going.forEach(scene => this.detachSlide(scene)); handOver(); editorRoutes.dropMissing(goneNames); }, { render: false }); }   // (their names leave the talk versions in the same step)
      finally { this.nextLabel = label; this.nextWhere = where; }
      this.select(this.modelScenes()[Math.min(index, this.modelScenes().length - 1)]);
      if (!(options && options.quiet)) this.undoToast(going.length > 1 ? ui('editor.slidesDeleted', { count: going.length }) : ui('editor.slideDeleted', { title }));   // (no question first, as an element's Delete: the message says what went, with Undo)
    },
    /** A chapter's speaker and "can be left out" mark are on its first slide. Called before `leaving` slides are deleted or moved;
        gives the work for after: when such a first slide left its chapter, the next slide of the chapter takes the marks. */
    chapterMarks(leaving) {
      const scenes = this.modelScenes(), title = scene => scene.getAttribute('data-title') || '', runs = [];
      scenes.forEach((first, at) => {
        if (!leaving.includes(first) || (at && title(scenes[at - 1]) === title(first))) return;
        for (let next = at + 1; next < scenes.length && title(scenes[next]) === title(first); next++) if (!leaving.includes(scenes[next])) { runs.push({ first, heir: scenes[next] }); return; }
      });
      return () => runs.forEach(({ first, heir }) => {
        const now = this.modelScenes(), deck = this.model.getElementById('deck');
        for (let at = now.indexOf(heir) - 1; at >= 0 && title(now[at]) === title(heir); at--) if (now[at] === first) return;   // (still in front of its chapter)
        const speaker = first.getAttribute('data-speaker'), list = parseJsonOr(deck.getAttribute('data-optional-chapters'), []), name = first.getAttribute('data-name');
        if (speaker) { if (!heir.getAttribute('data-speaker')) heir.setAttribute('data-speaker', speaker); first.removeAttribute('data-speaker'); }
        if (Array.isArray(list) && list.includes(name)) deck.setAttribute('data-optional-chapters', JSON.stringify(list.map(other => (other === name ? heir.getAttribute('data-name') : other))));
        this.changedNodes.add(heir); this.changedNodes.add(first);
      });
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
        this.edit(() => { const handOver = this.chapterMarks(moving); moving.forEach(each => {
          const banner = this.detachSlide(each);
          const anchorNode = target ? (slideBannerOf(target) || target) : this.endOfSlidesMarker();
          // the slide goes before the blank lines that lead to the anchor, so the layout stays tidy
          let anchor = anchorNode;
          while (anchor && anchor.previousSibling && anchor.previousSibling.nodeType === Node.TEXT_NODE && !anchor.previousSibling.textContent.trim()) anchor = anchor.previousSibling;
          placeSlide(this.modelStage(), each, anchor, banner);
        }); handOver(); }, { node: moving[0] });
        this.glideSlideList(tops);
      } finally { if (named) this.nextLabel = null; }   // (also when the move failed: the next change must not carry this name)
    },
    /** Where each line of the slide list is (by slide name), taken before a move. */
    slideListTops() {
      const scenes = this.modelScenes();
      return new Map(Array.from(this.element.querySelector('.editor-slide-list').children).filter(item => scenes[item.dataset.index]).map(item => [scenes[item.dataset.index].getAttribute('data-name'), item.getBoundingClientRect().top]));   // (a list not yet drawn again after Undo has a line too many)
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
    /** Moves the open slide, or the picked slides together in their order, `steps` places up or down (one undo step). */
    moveSelectedBy(steps) {
      const list = this.modelScenes(), picked = this.pickedSlides(), together = picked && picked.every((scene, at) => at === 0 || list.indexOf(scene) === list.indexOf(picked[at - 1]) + 1);   // (round 264 G7: only picks that touch move as a block; spread-out picks leave only the open slide to move)
      const group = together ? picked : [this.selected];
      if (picked && !together) announce(ui('editor.movePicksApart'), true);
      const first = list.indexOf(group[0]), last = list.indexOf(group[group.length - 1]);
      if (first < 0 || (steps < 0 ? first + steps < 0 : last + steps >= list.length)) return;
      const picks = group.length > 1 ? new Set(this.slidePicks) : null;
      this.moveSlide(group.length > 1 ? group : this.selected, steps < 0 ? list[first + steps] : list[last + steps + 1] || null);
      if (picks) { this.slidePicks = picks; this.renderSlideList(); this.renderPanel(); }   // (the picks stay: the next Alt+↑/↓ moves the same group)
    },

