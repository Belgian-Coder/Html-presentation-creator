//@ Section 20f: editorFilmstrip, the slide strip for tablets and phones.
//@ uses: editor, editorCanvas, editorCommands, editorTouch, scenes, runSafely, stage, slideHeadingOf, editorLanguages, ui, uiIcon, slideGaps, editorTalkView (from 17-editor-core-editor, 17-editor-languages, 18-editor-canvas, 20c-commands-menus, 20f-editor-touch-start, 02-state, 03-helpers, 04-texts, 03b-icons, 17-editor-routes-view)
//@ where: editor-only
  /* ===========================================================================
     20f. TABLETS AND PHONES (editorTouch; css/13 "Tablets and phones")
     A finger as the main pointer (.is-touch): big tap targets and handles; a tap selects, a double-tap (or ✎ Edit
     text in the bar above the selection) types with the on-screen keyboard, holding a finger opens the element's menu,
     two fingers zoom and pan the slide. A narrow window or a tablet (.is-compact): a compact top bar (the menus under
     ⋯ when there is no room for them), the slide list and the properties as drawers (upright: a sheet from the
     bottom) that a swipe, × or a tap beside them closes; the timeline hidden. The keyboard: the editor shrinks to the
     part of the screen above it (visualViewport) and the text being typed stays in view.
     =========================================================================== */
  /* ---- Tablet: the room under the slide holds the row of slides and, above it, the selection's bar ----
     can-bottom: a compact window 600 px or more wide that stands upright (a tablet or a mouse), or a tablet lying down with 700 px of height; has-bottom:
     and the person has not switched it off (the Strip button in the status bar; remembered in this browser). The row shows a
     small picture of every slide, the open one marked; a tap opens it. The selection bar (the same one that floats over the slide
     elsewhere) lies in the strip above it with the most used controls. The drawers stay for everything else. */
  const editorFilmstrip = {
    key: 'presentation-editor.strip',
    kept: new Map(),   // the slide's name (the second of one name: name and 2) -> { markup, index, item, cell } (a cell stays with its slide)
    pending: new Map(),   // a picture's button -> its model slide, until the picture is built
    watch: null,
    /** True unless the row of slides was turned off (remembered in this browser). */
    wanted() {
      let kept = null;
      try { kept = localStorage.getItem(this.key); } catch (error) { kept = null; }
      if (kept) return kept !== 'off';
      return !(window.innerWidth > window.innerHeight && window.innerHeight < 820);   // (nothing chosen yet: a tablet lying down keeps the room for the slide, the Strip button brings the row)
    },
    /** True while the row of slides shows under the slide. */
    active() { return !!editor.element && editor.element.classList.contains('has-bottom'); },
    /** Called with the layout: the classes, and the slide, the row and the bar find their places when they change. */
    applyLayout(element, can) {
      const was = element.classList.contains('has-bottom');
      const now = can && this.wanted();
      element.classList.toggle('can-bottom', can);
      element.classList.toggle('has-bottom', now);
      const toggle = element.querySelector('.editor-strip-toggle');
      if (toggle) toggle.setAttribute('aria-pressed', String(now));
      if (was === now) return;
      requestAnimationFrame(() => runSafely('slide strip', () => { if (!editor.isOpen()) return; if (now) this.render(); editorCanvas.fit(); editorCommands.placeBar(); }));
    },
    /** The Strip button: the row and the bar under the slide, or not. */
    toggle() {
      try { localStorage.setItem(this.key, this.wanted() ? 'off' : 'on'); } catch (error) { /* not remembered */ }
      editorCommands.applyLayout();
    },
    /** The row of slides: a line per slide that did not change stays; the open one is marked and scrolled into view. */
    render() {
      const strip = editor.element.querySelector('.editor-filmstrip');
      if (!strip) return;
      const scenes = editor.modelScenes(), items = [], live = new Set();
      if (this.watch) this.watch.disconnect();
      this.watch = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        this.watch.unobserve(entry.target);
        this.mount(entry.target);
      }), { root: strip, rootMargin: '0px 240px' }) : null;
      const cells = [], named = {};
      const marks = editorTalkView.marks(scenes);   // (round 304: talk-version dots, the place in the version you work in)
      scenes.forEach((scene, index) => {
        const name = scene.getAttribute('data-name') || '', nth = named['=' + name] = (named['=' + name] || 0) + 1;
        const key = nth > 1 ? name + ' ' + nth : name;   // (two slides of one name: a cell for each; a name holds no space)
        const line = this.filmLine(scene, index, scenes[index - 1], marks[index], key);
        live.add(key);
        cells.push(line.cell);
        items.push(line.item);
      });
      this.kept.forEach((line, name) => { if (!live.has(name)) { this.kept.delete(name); this.pending.delete(line.item); } });   // (a slide that is gone: its entry goes at once)
      cells.push(this.addCell || (this.addCell = this.makeAddCell()));
      cells.forEach((cell, position) => { if (strip.children[position] !== cell) strip.insertBefore(cell, strip.children[position] || null); });
      while (strip.children.length > cells.length) strip.lastElementChild.remove();
      items.forEach(item => { if (item.querySelector('.editor-thumb-stage > *')) this.pending.delete(item); else if (this.watch) this.watch.observe(item); else this.mount(item); });
      scaleThumbnails(strip);
      if (!this.clicks) { this.clicks = true; this.listenToStrip(strip); }
      this.rove(strip, strip.contains(document.activeElement) ? document.activeElement.closest('.film-item') : null);
      const open = strip.querySelector('.is-selected');
      if (open) strip.scrollLeft = Math.max(0, open.offsetLeft - (strip.clientWidth - open.offsetWidth) / 2);   // (the open slide in the middle)
    },
    /** The kept line of the slide `scene` at `index` in the row ({ markup, index, item, cell, title }): made the first time,
        its number and heading (and the chapter's name over the first slide of a chapter, after `previous`) and its picture renewed only when they changed, its marks (open, skipped) set. */
    filmLine(scene, index, previous, mark = null, key = '') {
      // a slide keeps its cell (found by its name): a moved slide only gets its new number, an edited one only a new picture
      const words = editorLanguages.code(), markup = words + scene.outerHTML, title = slideHeadingOf(scene, words), chapter = editorLanguages.titleOf(scene);   // (round 255: in the language the slides are edited in)
      const opens = !previous || editorLanguages.titleOf(previous) !== chapter ? chapter : '';   // (the slides of one chapter differ by their own headings)
      let line = this.kept.get(key);
      if (!line) {
        // a list item holds a box with the picture and the short title (read by no screen reader) and, over all of it, the slide's own empty button: its name is the label, never the mini slide's words
        const cell = document.createElement('li');
        cell.className = 'film-cell';
        const item = document.createElement('div');
        item.className = 'film-item';
        item.innerHTML = '<span class="editor-thumb still-slide" aria-hidden="true"><span class="editor-thumb-stage"></span></span><span class="film-caption" aria-hidden="true"><span class="film-number"></span><span class="film-title"></span></span><button type="button" class="film-hit"></button>';
        cell.appendChild(item);
        line = { markup, index: -1, item, cell, title: null, opens: null };
        this.kept.set(key, line);
      }
      const lang = words || editorLanguages.originalCode();
      const markKey = mark ? mark.key : '';
      if (line.index !== index || line.title !== title || line.opens !== opens || line.lang !== lang || line.markKey !== markKey) {
        line.markKey = markKey;
        editorTalkView.putMark(line.item, mark);
        line.index = index;
        line.lang = lang;
        line.cell.lang = lang;   // (the chapter's name over the picture and the caption are slide words)
        line.title = title;
        line.opens = opens;
        line.cell.dataset.chapter = opens;
        line.cell.classList.toggle('opens-chapter', !!opens && index > 0);
        line.item.dataset.index = index;
        line.item.querySelector('.film-hit').setAttribute('aria-label', ui('editor.filmSlideLabel', { number: index + 1, title: chapter && chapter !== title ? title + ', ' + chapter : title }) + (mark ? ', ' + editorTalkView.words(mark) : ''));
        line.item.querySelector('.film-number').textContent = index + 1;
        line.item.querySelector('.film-title').textContent = title;
      }
      if (line.markup !== markup) {   // the slide changed: its picture is built again (the cell and the button stay)
        line.markup = markup;
        line.item.querySelector('.editor-thumb-stage').replaceChildren();
      }
      line.item.classList.toggle('is-selected', scene === editor.selected);
      line.item.classList.toggle('is-skipped', scene.hasAttribute('data-skip'));
      const hit = line.item.querySelector('.film-hit');
      if (scene === editor.selected) hit.setAttribute('aria-current', 'true'); else hit.removeAttribute('aria-current');
      this.pending.set(line.item, scene);
      return line;
    },
    /** Once: a tap on the row opens that slide; the arrows, Home and End move between the slides; a hold lifts one or opens its menu. */
    listenToStrip(strip) {
      strip.addEventListener('click', event => {
        const item = event.target.closest('.film-item');
        const scene = item && editor.modelScenes()[Number(item.dataset.index)];
        if (scene && scene !== editor.selected) editor.select(scene);
      });
      strip.addEventListener('keydown', event => this.onKey(event, strip));
      editorTouch.setUpSlideList(strip, 'x', item => editorTouch.openSlideMenu(item));
      strip.addEventListener('focusin', event => { const item = event.target.closest && event.target.closest('.film-item'); if (item) this.rove(strip, item); });
      slideGaps.attach(strip, strip.parentElement, 'x', '.film-item');   // (round 253: + between slides; on a touch screen after the open slide)
    },
    /** The last cell of the row: a button that adds a slide (the same look as the others). */
    makeAddCell() {
      const cell = document.createElement('li');
      cell.className = 'film-cell';
      cell.innerHTML = '<button type="button" class="film-add" data-action="add-slide" data-ui-title="cmd.addSlide">' + uiIcon('plus') + '<span data-ui="editor.addSlideNew"></span></button>';
      applyInterfaceTexts(cell);
      return cell;
    },
    /** One Tab stop for the whole row (roving tabindex): the slide with the focus, else the open slide, else the first. */
    rove(strip, preferred) {
      const items = Array.from(strip.querySelectorAll('.film-item'));
      const current = items.includes(preferred) ? preferred : strip.querySelector('.film-item.is-selected') || items[0];
      items.forEach(item => { item.querySelector('.film-hit').tabIndex = item === current ? 0 : -1; });
    },
    /** ← → move to the neighbouring slide, Home and End to the first and the last (Enter or Space opens the one in focus: it is a button). */
    onKey(event, strip) {
      const items = Array.from(strip.querySelectorAll('.film-item')), index = items.indexOf(event.target.closest('.film-item'));
      if (index < 0 || slideGaps.onKey(event, index)) return;   // (Insert or Ctrl+M: a new slide after this one, Shift+Ctrl+M before it)
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const keys = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: items.length - 1 };
      if (!(event.key in keys)) return;
      event.preventDefault();
      const next = items[Math.max(0, Math.min(items.length - 1, keys[event.key]))];
      if (next && next !== items[index]) { next.querySelector('.film-hit').focus(); next.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    },
    /** A slide's picture is built when its place in the row comes near the screen (a long talk builds a few, not all). */
    mount(item) {
      const scene = this.pending.get(item);
      if (!scene) return;
      this.pending.delete(item);
      item.querySelector('.editor-thumb-stage').appendChild(editorCanvas.stillCopyOf(scene, editor.modelAssets()));
      scaleThumbnailsNow(item);
    },
  };
