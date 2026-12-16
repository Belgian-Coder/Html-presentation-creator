//@ Section 20f: editorFocus, Focus mode (View › Focus mode, Ctrl+Shift+F): only the slide and a small floating bar; Esc brings everything back.
//@ uses: editor, editorCanvas, editorCommands, ui, uiIcon, escapeHtml, showToast, applyInterfaceTexts, runSafely (from 17-editor-core-editor, 18-editor-canvas, 20c-commands-menus, 04-texts, 03-helpers, 03b-icons, 03c-interface)
//@ where: editor-only
  /* Focus mode: the class `is-focus` on the editor hides the top bar, both docks, the strip, the timeline and the status bar (CSS, section 13);
     the slide takes the room. The bar (made once, at the first use) holds Back, the slide number, Next, Fit and Leave. Nothing is saved. */
  const editorFocus = {
    on: false,
    bar: null,
    /** Focus mode on or off, the other way round than now. */
    toggle() { this.set(!this.on); },
    /** True while the editor shows only the slide. */
    isOn() { return this.on && !!editor.element && editor.element.classList.contains('is-focus'); },
    /** Turns Focus mode on or off: closes a drawer and a menu first, then the slide is fitted to the room. */
    set(on) {
      if (!editor.element || on === this.on || (on && !editor.isOpen())) return;
      this.on = on;
      if (on) { editorWelcome.endCoach(); editorCommands.closeMenu(); editorCommands.closeDock('left'); editorCommands.closeDock('right'); }   // (a coach mark points at a part Focus mode hides, and would keep the first Esc)
      const element = editor.element;
      element.classList.toggle('is-focus', on);
      if (on) this.show(); else if (this.bar) this.bar.hidden = true;
      requestAnimationFrame(() => runSafely('focus mode', () => { if (!editor.isOpen()) return; editorCommands.applyLayout(); if (editorCanvas.stageElement) editorCanvas.fit(); editorCommands.placeBar(); this.update(); }));
      if (on) showToast(ui('editor.focusOn'));
    },
    /** The floating bar: made at the first use, shown, its slide number written. */
    show() {
      if (!this.bar) {
        const bar = this.bar = document.createElement('div');
        bar.className = 'editor-focus-bar';
        bar.setAttribute('role', 'toolbar');
        bar.setAttribute('data-ui-aria-label', 'editor.focusBar');
        bar.innerHTML = '<button type="button" data-focus="back" data-ui-title="editor.focusBack" data-ui-aria-label="editor.focusBack">' + uiIcon('back') + '</button>' +
          '<span class="focus-slide" aria-live="polite"></span>' +
          '<button type="button" data-focus="next" data-ui-title="editor.focusNext" data-ui-aria-label="editor.focusNext">' + uiIcon('chevron') + '</button>' +
          '<button type="button" data-focus="fit" data-ui-title="editor.focusFit" data-ui-aria-label="editor.focusFit">' + uiIcon('fitSlide') + '</button>' +
          '<button type="button" data-focus="leave" class="focus-leave"><span data-ui="editor.focusLeave"></span></button>';
        editor.element.appendChild(bar);
        applyInterfaceTexts(bar);
        bar.addEventListener('click', event => {
          const button = event.target.closest('[data-focus]');
          if (!button) return;
          const action = button.dataset.focus, list = editor.modelScenes(), at = list.indexOf(editor.selected);
          if (action === 'leave') this.set(false);
          else if (action === 'fit') { if (editorCanvas.stageElement) editorCanvas.fit(); }
          else { const scene = list[at + (action === 'next' ? 1 : -1)]; if (scene) editor.select(scene); }
        });
        const slide = editor.element.querySelector('.status-slide');   // (the status bar already follows every change of slide: its words are the bar's)
        if (slide && typeof MutationObserver === 'function') new MutationObserver(() => this.update()).observe(slide, { childList: true, subtree: true });
        new MutationObserver(() => { if (editor.element.hidden && this.on) this.set(false); }).observe(editor.element, { attributes: true, attributeFilter: ['hidden'] });
      }
      this.bar.hidden = false;
      this.update();
    },
    /** The slide number in the bar, and Back and Next dimmed at the ends. */
    update() {
      if (!this.bar || !this.on) return;
      const list = editor.modelScenes(), at = list.indexOf(editor.selected);
      this.bar.querySelector('.focus-slide').textContent = at >= 0 ? ui('editor.statusSlide', { number: at + 1, count: list.length }) : '';
      this.bar.querySelector('[data-focus="back"]').disabled = at <= 0;
      this.bar.querySelector('[data-focus="next"]').disabled = at < 0 || at >= list.length - 1;
    },
  };
