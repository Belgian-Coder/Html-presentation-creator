//@ Section 20e: editorTray, the one row under the top bar that holds the floating parts on a small window with a mouse (round 246): the photo chooser, the layout tip, the Ctrl+D fill chip, the selection bar and the messages, never over the slide.
//@ uses: editor, editorCanvas, editorCommands, editorTouch, editorFilmstrip, overlayRoom, dupFill, deck (from 17-editor-core-editor, 18-editor-canvas, 20c-commands-menus, 20f-editor-touch, 20f-editor-touch-2, 20e-editor-layout-chip, 02-state)
//@ where: editor-only
  /* ---- The tray (round 246) ----
     Below about 760 x 440 with a mouse (200 % zoom of a laptop screen) the slide is small and every chip, bar or message over it hides part of it. There the slide area
     keeps a row at its top (css/13 .editor-tray): the chips and the selection bar sit in it from the left, side by side, the message of the moment at its right end.
     The slide is fitted under the row, so nothing lies on it. A larger window, a touch screen or the upright slide strip keep their own places (nothing changes there). */
  const editorTray = {
    on: false,
    element: null,
    watch: null,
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
      canvas.prepend(tray);
      this.watch = new MutationObserver(() => { if (!this.frame) this.frame = requestAnimationFrame(() => { this.frame = 0; this.placeMessage(); }); });
      this.watch.observe(deck, { childList: true });   // (a message shown or gone: its room at the end of the row follows)
    },
    /** Takes the row away: the chips go back over the slide area, the bar to its own place, the message to its usual place. */
    dissolve() {
      this.on = false;
      if (this.watch) this.watch.disconnect();
      this.watch = null;
      if (editor.element) {
        editor.element.classList.remove('is-tray');
        const canvas = editor.element.querySelector('.editor-canvas'), bar = editor.element.querySelector('.editor-quickbar');
        if (this.element && canvas) this.element.querySelectorAll('.editor-drop-choice, .editor-layout-chip').forEach(chip => canvas.appendChild(chip));
        if (bar && this.element && this.element.contains(bar)) editor.element.appendChild(bar);
      }
      dupFill.hide();   // (drawn again beside the ghost at the next redraw)
      this.release();
      if (this.element) this.element.remove();
      this.element = null;
    },
    /** The messages placed in the row go back to their usual place. */
    release() {
      deck.querySelectorAll(':scope > .toast.in-tray').forEach(toast => { toast.classList.remove('in-tray'); toast.style.left = toast.style.top = toast.style.bottom = toast.style.maxWidth = ''; });
    },
    /** The row's left part, where the chips and the bar go (null without the tray). */
    strip() { return this.on && this.element ? this.element.querySelector('.editor-tray-strip') : null; },
    /** Puts `node` (a chip) in the row, before the selection bar: the chips first, then the bar. */
    dock(node) {
      const strip = this.strip();
      if (!strip || node.parentElement === strip) return;
      strip.insertBefore(node, strip.querySelector(':scope > .editor-quickbar'));
    },
    /** The chips over the slide area go into the row, and the message finds its place (overlayRoom.settle calls it instead of placing them over the slide). */
    sync() {
      if (!this.on || !editor.element) return;
      editor.element.querySelectorAll('.editor-canvas > .editor-drop-choice, .editor-canvas > .editor-layout-chip').forEach(chip => this.dock(chip));
      this.placeMessage();
    },
    /** The newest message stands at the right end of the row; the room it takes is kept free of the chips and the bar. */
    placeMessage() {
      const room = this.element && this.element.querySelector('.editor-tray-message');
      if (!this.on || !room) return;
      if (!editor.isOpen()) { this.release(); return; }   // (the editor closed: the messages of the talk go to their usual place)
      const toasts = Array.from(deck.querySelectorAll(':scope > .toast:not(.is-waiting, .is-leaving)'));
      const toast = toasts[toasts.length - 1];
      const bar = this.element.querySelector('.editor-quickbar:not([hidden])'), cues = () => { if (bar) editorTouch.updateCues(bar); };   // (the bar's room changed: a fade where buttons are hidden)
      if (!toast) { room.style.width = ''; cues(); return; }
      toast.classList.add('in-tray');
      const box = this.element.getBoundingClientRect();
      toast.style.maxWidth = Math.max(120, Math.floor(box.width * 0.45), Math.floor(box.width - 252)) + 'px';   // (round 246: about half a narrow row, so the chips and the bar keep the rest; a wide row keeps 252 px for them and a tip stays one line)
      const width = Math.min(toast.offsetWidth, Math.max(0, box.width - 12)), height = toast.offsetHeight;
      room.style.width = width + 8 + 'px';
      toast.style.left = Math.round(Math.max(box.left + 6, box.right - width - 6)) + 'px';
      toast.style.top = Math.round(box.top + Math.max(0, (box.height - height) / 2)) + 'px';
      toast.style.bottom = 'auto';
      cues();
    },
  };
