//@ Section 20e: editorTray, the one row under the top bar that holds the floating parts on a small window with a mouse (round 246): the photo chooser, the layout tip, the Ctrl+D fill chip, the selection bar and the messages, never over the slide.
//@ uses: editor, ui, uiIcon, escapeHtml, editorCanvas, editorCommands, editorTouch, editorFilmstrip, overlayRoom, dupFill, deck (from 17-editor-core-editor, 18-editor-canvas, 20c-commands-menus, 20f-editor-touch, 20f-editor-touch-slides, 20e-editor-layout-chip, 02-state, 20f-editor-touch-start)
//@ where: editor-only
  /* ---- The tray (round 246) ----
     Below about 760 x 440 with a mouse (200 % zoom of a laptop screen) the slide is small and every chip, bar or message over it hides part of it. There the slide area
     keeps a row at its top (css/13 .editor-tray): the chips and the selection bar sit in it from the left, side by side, the message of the moment at its right end.
     The slide is fitted under the row, so nothing lies on it. A larger window, a touch screen or the upright slide strip keep their own places (nothing changes there). */
  const TRAY_ROOM = { bar: 112, tip: 140, message: 150 };   // (round 247: the least room in px the selection bar and a tip keep in the row, and the least a message on the same line gets)
  const editorTray = {
    on: false,
    element: null,
    watch: null,
    resize: null,
    width: 0,
    frame: 0,
    /** True when this window gets the tray: a mouse, no slide strip, and less than about 760 x 440. */
    wanted() { return !editorTouch.on && !editorFilmstrip.active() && (window.innerWidth < 760 || window.innerHeight < 440); },
    /** After a change of layout (editorCommands.applyLayout): the tray comes or goes with the window's size; the slide is fitted again by the caller. */
    apply() {
      const want = !!editor.element && this.wanted();
      if (want === this.on && (!want || (this.element && this.element.isConnected))) return;
      if (want) this.build(); else this.dissolve();
      requestAnimationFrame(() => { if (editor.isOpen()) overlayRoom.settle(); });
    },
    /** Makes the row at the top of the slide area and watches the messages that come and go. */
    build() {
      const canvas = editor.element.querySelector('.editor-canvas');
      if (!canvas) return;
      this.on = true;
      if (this.watch) this.watch.disconnect();   // (an editor built anew: the old row went with it)
      editor.element.classList.add('is-tray');
      const tray = this.element = document.createElement('div');
      tray.className = 'editor-tray';
      tray.innerHTML = '<div class="editor-tray-strip"></div><div class="editor-tray-message" aria-hidden="true"></div>';
      tray.firstElementChild.appendChild(this.idleRow());
      canvas.prepend(tray);
      const later = () => { if (!this.frame) this.frame = requestAnimationFrame(() => { this.frame = 0; this.placeMessage(); }); };
      this.watch = new MutationObserver(later);
      this.watch.observe(deck, { childList: true });   // (a message shown or gone: its room at the end of the row follows)
      this.watch.observe(tray.firstElementChild, { childList: true, attributes: true, attributeFilter: ['hidden'], subtree: true });   // (round 250: a chip or the selection bar came or went: the slide's name shows when the row is empty)
      this.width = 0;
      this.resize = typeof ResizeObserver === 'function' ? new ResizeObserver(entries => { const width = Math.round(entries[0].contentRect.width); if (width !== this.width) { this.width = width; later(); } }) : null;
      if (this.resize) this.resize.observe(tray);   // (round 247: a panel opened or closed beside the slide: the row is laid out again for its new width)
    },
    /** Takes the row away: the chips go back over the slide area, the bar to its own place, the message to its usual place. */
    dissolve() {
      this.on = false;
      if (this.watch) this.watch.disconnect();
      if (this.resize) this.resize.disconnect();
      this.watch = this.resize = null;
      if (editor.element) {
        editor.element.classList.remove('is-tray', 'is-tray-tall');
        const canvas = editor.element.querySelector('.editor-canvas'), bar = editor.element.querySelector('.editor-quickbar');
        if (this.element && canvas) this.element.querySelectorAll('.editor-drop-choice, .editor-layout-chip').forEach(chip => canvas.appendChild(chip));
        if (bar && this.element && this.element.contains(bar)) editor.element.appendChild(bar);
      }
      dupFill.hide();   // (drawn again beside the ghost at the next redraw)
      this.release();
      if (this.element) this.element.remove();
      this.element = null;
    },
    /** Round 250: what the row shows while it holds nothing else: the open slide's number and title, and Change layout… (never an empty band). */
    idleRow() {
      const row = document.createElement('div');
      row.className = 'editor-tray-idle';
      row.innerHTML = '<span class="editor-tray-title"></span><button type="button" class="editor-tray-layout" data-action="change-layout">' + uiIcon('layoutTemplate') + '<span>' + escapeHtml(ui('editor.layoutTileName')) + '</span></button>';
      row.lastElementChild.title = ui('editor.changeLayoutTooltip');
      return row;
    },
    /** Shows the idle row when no chip, bar or message is in the row, with the open slide's number and title. */
    idle() {
      const strip = this.strip(), row = strip && strip.querySelector(':scope > .editor-tray-idle');
      if (!row || !editor.element) return;
      const busy = Array.from(strip.children).some(node => node !== row && !node.hidden) || !!deck.querySelector(':scope > .toast:not(.is-leaving)');
      if (row.hidden !== busy) row.hidden = busy;
      if (busy) return;
      const scenes = editor.modelScenes(), scene = editor.selected, at = scenes.indexOf(scene) + 1;
      const text = at ? ui('editor.trayTitle', { number: at, count: scenes.length, title: (scene.getAttribute('data-title') || '').trim() || scene.getAttribute('data-name') || '' }) : '';
      const title = row.querySelector('.editor-tray-title');
      if (title.textContent !== text) title.textContent = text;
    },
    /** The messages placed in the row go back to their usual place. */
    release() {
      deck.querySelectorAll(':scope > .toast.in-tray').forEach(toast => { toast.classList.remove('in-tray'); toast.removeAttribute('title'); toast.style.left = toast.style.top = toast.style.bottom = toast.style.maxWidth = ''; });
    },
    /** The row's left part, where the chips and the bar go (null without the tray). */
    strip() { return this.on && this.element ? this.element.querySelector('.editor-tray-strip') : null; },
    /** Puts `node` (a chip) in the row, before the selection bar: the chips first, then the bar. */
    dock(node) {
      const strip = this.strip();
      if (!strip || node.parentElement === strip) return;
      strip.insertBefore(node, strip.querySelector(':scope > .editor-quickbar') || strip.querySelector(':scope > .editor-tray-idle'));
    },
    /** The chips over the slide area go into the row, and the message finds its place (overlayRoom.settle calls it instead of placing them over the slide). */
    sync() {
      if (!this.on || !editor.element) return;
      editor.element.querySelectorAll('.editor-canvas > .editor-drop-choice, .editor-canvas > .editor-layout-chip').forEach(chip => this.dock(chip));
      this.placeMessage();
    },
    /** Round 247: lays the row out for its width. The chips keep their words when everything fits; else they become icon buttons (their names stay as tooltips and for
        screen readers). The newest message is one line at the row's right end, its words cut with "…" (the whole message is in its tooltip and was said aloud);
        only when that leaves it too little room does the row get a second line for it (the slide is fitted under the taller row). Never a control cut off, never over the slide. */
    placeMessage() {
      const tray = this.element, room = tray && tray.querySelector('.editor-tray-message'), strip = this.strip();
      if (!this.on || !room || !strip) return;
      if (!editor.isOpen()) { this.release(); return; }   // (the editor closed: the messages of the talk go to their usual place)
      this.idle();
      const toasts = Array.from(deck.querySelectorAll(':scope > .toast:not(.is-waiting, .is-leaving)'));
      const toast = toasts[toasts.length - 1];
      const bar = tray.querySelector('.editor-quickbar:not([hidden])');
      tray.classList.remove('is-tight', 'is-two-rows', 'is-wrapped');   // (measured with the chips' words first)
      room.style.width = '';
      if (toast) this.oneLine(toast);
      const width = tray.clientWidth - 12, gap = 6, words = toast && toast.querySelector(':scope > .toast-words');
      const message = toast ? Math.ceil(parseFloat(getComputedStyle(toast).width) + (words ? Math.max(0, words.scrollWidth - words.clientWidth) : 0)) + 1 : 0;   // (round 252: the whole words by their laid-out width (not scaled by the entrance), never a pixel short, which cut "numbers." to "numbe…")
      const need = () => Array.from(strip.children).filter(node => !node.hidden && node.getClientRects().length)
        .reduce((sum, node) => sum + gap + (node === bar ? TRAY_ROOM.bar : node.matches('.editor-layout-chip') ? Math.min(node.offsetWidth, TRAY_ROOM.tip) : node.offsetWidth), -gap);
      const fits = () => need() + (toast ? gap + message : 0) <= width;
      let cap = message, two = false;
      if (!fits()) {
        tray.classList.add('is-tight');
        if (!fits()) {
          const left = width - need() - gap;
          if (toast && left >= TRAY_ROOM.message) cap = left;
          else two = true;
        }
      }
      tray.classList.toggle('is-two-rows', two);
      tray.classList.toggle('is-wrapped', two && !toast);   // (no message, and the chips and the bar need more than one line: they wrap onto the second)
      if (editor.element.classList.contains('is-tray-tall') !== two) {
        editor.element.classList.toggle('is-tray-tall', two);
        requestAnimationFrame(() => { if (editor.isOpen() && editorCanvas.stageElement) editorCanvas.refitIfResized(); });   // (the slide is fitted under the row's new height)
      }
      const cues = () => { if (bar) editorTouch.updateCues(bar); };   // (the bar's room changed: a fade where buttons are hidden)
      if (!toast) { cues(); return; }
      if (two) cap = width;
      toast.style.maxWidth = Math.max(0, Math.floor(cap)) + 'px';
      toast.classList.toggle('is-two-lines', !two && cap < message);   // (round 252: words that do not fit take a second line in the row before they are cut)
      const shown = Math.min(toast.offsetWidth, Math.max(0, cap)), height = toast.offsetHeight;
      if (!two) room.style.width = Math.ceil(shown) + 'px';
      const at = room.getBoundingClientRect();
      toast.style.left = Math.round(two ? at.left : at.right - shown) + 'px';
      toast.style.top = Math.round(at.top + Math.max(0, (at.height - height) / 2)) + 'px';
      toast.style.bottom = 'auto';
      cues();
    },
    /** A message in the row: one line, its words in a part of their own that ends in "…" when cut, the whole message as its tooltip. */
    oneLine(toast) {
      toast.classList.add('in-tray');
      toast.classList.remove('is-two-lines');   // (measured on one line first)
      toast.style.maxWidth = 'none';
      let words = toast.querySelector(':scope > .toast-words');
      if (!words) {
        const texts = Array.from(toast.childNodes).filter(node => node.nodeType === Node.TEXT_NODE);
        words = document.createElement('span');
        words.className = 'toast-words';
        if (texts.length) texts[0].before(words);
        else toast.prepend(words);
        words.append(...texts);
      }
      toast.title = words.textContent.trim();
    },
  };
