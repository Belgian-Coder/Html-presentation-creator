//@ Section 20e: editorLayoutChip, the one-line tip under a slide just made from a layout with repeated items (what Enter, Ctrl+D, a drag and a click on a number do there).
//@ uses: editor, editorCanvas, ui, escapeHtml, uiIcon, INLINE_TAGS, isTouchScreen (from 17-editor-core-editor, 18-editor-canvas, 03c-interface, 03-helpers, 03b-icons)
//@ where: editor-only
  /* ---- Layout tip ----
     After + New slide with a layout that has repeated items (points, cards, numbers, steps) a chip at the top of the canvas says what works there: Enter adds a point,
     Ctrl+D adds a card or number, a drag reorders, a click on a number changes it. Only the actions the new slide really has are listed. It shows once for each layout
     (kept in this browser), goes by itself after a while, on the first change of the slide or with its × button. It lives in the editor's canvas, so no copy of the talk holds it. */
  const LAYOUT_CHIP_KEY = 'presentation-editor.layoutTips';
  const editorLayoutChip = {
    timer: 0,
    /** The layouts whose tip was shown already (their names), from this browser. */
    seen() { try { return JSON.parse(localStorage.getItem(LAYOUT_CHIP_KEY) || '[]'); } catch (e) { return []; } },
    /** Remembers that the tip of the layout `name` was shown. */
    remember(name) { try { localStorage.setItem(LAYOUT_CHIP_KEY, JSON.stringify(this.seen().concat(name).slice(-200))); } catch (e) { /* shown again next time */ } },
    /** The words for what works on `scene` (a slide of the file): the actions it really has, joined by dots; '' when it has no repeated items. */
    wordsFor(scene) {
      const rows = Array.from(scene.querySelectorAll('.content *')).filter(node => !INLINE_TAGS.has(node.tagName) && !/^(P|H[1-6])$/.test(node.tagName) && !node.closest('table, svg, .speaker-notes') && node.textContent.trim() && editorCanvas.hasAlikeSibling(node));
      if (!rows.length) return '';
      const actions = [], touch = isTouchScreen();
      if (rows.some(node => node.matches('li'))) actions.push(ui('editor.chipEnter'));
      if (rows.some(node => !node.matches('li'))) actions.push(touch ? ui('editor.chipDuplicateTouch') : ui('editor.chipDuplicate', { key: ui('editor.key_ctrlD') }));
      actions.push(ui('editor.chipReorder'));
      if (scene.querySelector('.count-up')) actions.push(ui(touch ? 'editor.chipNumberTouch' : 'editor.chipNumber'));
      return actions.join(' · ');
    },
    /** The tip for the slide just made from the layout `name`, once for each layout. */
    show(scene, name) {
      this.hide();
      if (!editor.element || !scene || !name || this.seen().includes(name)) return;
      const words = this.wordsFor(scene);
      if (!words) return;
      const canvas = editor.element.querySelector('.editor-canvas');
      if (!canvas || !canvas.getClientRects().length) return;   // (the form view of a phone has no slide to point at)
      this.remember(name);
      const chip = document.createElement('div');
      chip.className = 'editor-layout-chip';
      chip.setAttribute('role', 'status');
      chip.innerHTML = '<span>' + escapeHtml(words) + '</span><button type="button" class="is-icon" title="' + escapeHtml(ui('editor.chipHide')) + '" aria-label="' + escapeHtml(ui('editor.chipHide')) + '">' + uiIcon('close') + '</button>';
      chip.querySelector('button').addEventListener('click', () => this.hide());
      canvas.appendChild(chip);
      this.timer = setTimeout(() => this.hide(), 14000);
    },
    /** Takes the tip away (its button, its time, the first change, another slide). */
    hide() {
      clearTimeout(this.timer);
      if (editor.element) editor.element.querySelectorAll('.editor-layout-chip').forEach(chip => chip.remove());
    },
  };
