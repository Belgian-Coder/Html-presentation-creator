//@ Section 20c: SIMPLE_MENUS, MENU_USED_BY, menuMode (Simple menus or all menus: which menu rows and panel tabs show), helpSurface (one help at a time).
//@ uses: MENUS, dataBlocks, editor, editorCommands, editorTour, editorWelcome, editorCode, settingsPanel, byId, fadeOut (from 01b-data-blocks, 20c-commands-menu-table, 20c-commands-ai, 17-editor-core-editor, 20c-commands-menus, 20c-editor-commands-2, 20e-editor-welcome, 20e-editor-code-tab, 13-settings-panel-open, 03c-interface)
//@ where: editor-only
  /* ---- Simple menus (round 287) ----
     A first-time author sees the everyday rows of each menu; View › Show all menus (also Settings › Advanced and Ctrl+K) shows every row.
     Only the drawing of a menu is filtered: MENUS, MENU_OF and Find an action stay whole. A new command is in the full menus only, unless it is listed here. */
  /** The rows of each menu that Simple shows (a command id, or a submenu's label key: the whole submenu). */
  const SIMPLE_MENUS = {
    file: ['share-export', 'save', 'save-as', 'versions', 'new', 'menu.subImport', 'settings', 'close'],
    edit: ['undo', 'redo', 'cut', 'copy', 'paste', 'duplicate', 'delete', 'find', 'check-deck'],
    insert: ['insert-heading', 'insert-text', 'insert-list', 'insert-image', 'insert-web-picture', 'insert-icon-library', 'insert-video', 'insert-table', 'insert-chart', 'menu.subShapes'],
    format: ['style-title', 'style-heading', 'style-body', 'bold', 'accent', 'theme-colours'],
    slide: ['add-slide', 'duplicate-slide', 'delete-slide', 'change-layout', 'design-ideas', 'slide-background', 'slide-notes', 'slide-transition'],
    animate: ['animate-quick', 'play-slide'],
    arrange: ['group', 'ungroup', 'menu.subLayer'],
    view: ['zoom-fit', 'grid', 'fullscreen', 'menu-mode'],
    help: ['shortcuts', 'ai-skill', 'welcome'],
    ai: ['ai-assistant'],
  };
  /** The panel tabs only the full menus show (a tab opened by its command stays for the session). */
  const FULL_ONLY_TABS = ['layers', 'code'];
  /** A feature of the full menus that the open file already uses keeps its row in Simple: the row's id -> a test of the editor's model (round 298: Narration… always, so Slide › Talk and timing offers it to everyone). */
  const MENU_USED_BY = (() => {
    const slides = selector => editor.modelScenes().some(scene => scene.matches(selector) || !!scene.querySelector(selector));
    const deckHas = name => { const deck = editor.model && editor.model.getElementById('deck'); return !!deck && deck.hasAttribute(name); };
    const routes = () => deckHas('data-routes'), speakers = () => slides('[data-speaker], [data-cues]'), languages = () => deckHas('data-languages');
    const tables = () => (dataBlocks.read('deckTables', {}, editor.model).tables || []).length > 0;
    const narration = () => slides('[data-narration]'), keptInk = () => slides('svg[data-ink]'), blocks = () => slides('[data-block]');
    return { 'talk-versions': routes, 'talk-version-switch': routes, 'slide-in-versions': routes, 'slide-speaker': speakers, 'slide-cues': speakers, 'operator-window': speakers, 'overlay-window': speakers,
      translations: languages, 'language-add': languages, 'data-tables': tables, 'make-reusable': blocks, 'update-reusable': blocks, 'detach-reusable': blocks, 'reusable-blocks': blocks,
      'slide-skip': () => slides('[data-skip]'), 'slide-backup': () => slides('[data-backup]'), 'slide-advance': () => slides('[data-advance]'),
      narration: () => true, 'play-narrated': narration, 'keep-ink': () => keptInk() || ink.byName().size > 0, 'remove-kept-ink-slide': keptInk, 'remove-kept-ink': keptInk };
  })();
  const MENU_MODE_KEY = 'presentation-editor.mode';   // 'simple' | 'full', this browser only (never in the file)
  /** Editor keys that only an earlier visit writes: a browser with any of them is no new user and keeps every menu. */
  const EARLIER_EDITOR_KEYS = ['presentation-editor.toured', 'presentation-editor.layout', 'presentation-editor.recent-icons', 'presentation-editor.whatsnew', 'presentation-editor.tips-seen', 'presentation-editor.firstrun'];
  const menuMode = {
    kept: null,   // 'simple' or 'full' once known
    shownNow: new Set(),   // rows and tabs of the full menus opened this session (Show me, a tab's command): they stay
    /** 'simple' or 'full': as kept in this browser; a browser with no earlier editor key starts Simple, every other Full (decided once and kept). */
    mode() {
      if (this.kept) return this.kept;
      let kept = null;
      try {
        kept = localStorage.getItem(MENU_MODE_KEY);
        if (kept !== 'simple' && kept !== 'full') { kept = EARLIER_EDITOR_KEYS.some(key => localStorage.getItem(key) !== null) ? 'full' : 'simple'; localStorage.setItem(MENU_MODE_KEY, kept); }
      } catch (e) { kept = 'full'; }   // (no storage: every menu, nothing to remember)
      const check = typeof byId === 'function' && byId('menuModeAll');
      if (check) check.checked = kept === 'full';   // (the Settings switch is right from the first decision, not only after a focus)
      return (this.kept = kept);
    },
    /** True when every menu row shows. */
    isFull() { return this.mode() === 'full'; },
    /** Sets the mode, keeps it in this browser and draws what depends on it again. */
    set(full) {
      this.kept = full ? 'full' : 'simple';
      try { localStorage.setItem(MENU_MODE_KEY, this.kept); } catch (e) { /* this session only */ }
      const check = typeof byId === 'function' && byId('menuModeAll');
      if (check) check.checked = full;
      if (editor.element) {
        const open = editorCommands.menu && editorCommands.menu.id;
        if (open) { editorCommands.closeMenu(); editorCommands.openMenu(open); }
        editor.renderPanel();
      }
    },
    /** Shows all menus for this session only (the More… row): nothing is saved, the next start is as kept. */
    showAll() {
      this.kept = 'full';
      const check = typeof byId === 'function' && byId('menuModeAll');
      if (check) check.checked = true;
      if (editor.element) editor.renderPanel();   // (the Layers and Code tabs come with the full menus)
    },
    /** Switches between Simple and all menus. */
    toggle() { this.set(!this.isFull()); },
    /** True when the open file uses the feature of row `id`. */
    used(id) { const test = MENU_USED_BY[id]; try { return !!test && !!editor.model && test(); } catch (e) { return false; } },
    /** True when row `key` (a command id or a submenu's label key) of menu `menuId` shows now; with no menu (a context menu, the slide's ⋯) always. */
    shows(menuId, key) {
      if (!menuId || this.isFull() || this.shownNow.has(key)) return true;
      return (SIMPLE_MENUS[menuId] || []).includes(key) || this.used(key);
    },
    /** True when command `id` is in a menu but no menu row of Simple shows it now (Find an action marks it "All menus"). */
    fullOnly(id) {
      if (this.isFull()) return false;
      if (id === 'tab-layers' || id === 'tab-code') return !this.tabShown(id.slice(4), '');
      let inMenu = false, shown = false;
      const walk = (menuId, rows, whole) => rows.forEach(row => {
        if (Array.isArray(row)) walk(menuId, row[1], whole || this.shows(menuId, row[0]));
        else if (row === id) { inMenu = true; if (whole || this.shows(menuId, row)) shown = true; }
      });
      MENUS.forEach(([menuId, , rows]) => walk(menuId, rows, false));
      return inMenu && !shown;
    },
    /** Keeps a row or tab of the full menus shown for this session (Show me pointed at it, its command opened it). */
    reveal(key) { this.shownNow.add(key); },
    /** True when panel tab `tab` shows: Layers and Code only with all menus, when open, opened this session, or (Code) when the file has its own code. */
    tabShown(tab, open) {
      if (!FULL_ONLY_TABS.includes(tab) || this.isFull() || tab === open || this.shownNow.has('tab-' + tab)) { if (tab === open) this.reveal('tab-' + tab); return true; }
      return tab === 'code' && this.hasOwnCode();
    },
    /** True when the file has its own CSS or JavaScript (the Code tab's whole-presentation code; comments do not count). */
    hasOwnCode() {
      try { return [editorCode.deckCss(), editorCode.deckJs()].some(text => text.replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '').trim()); } catch (e) { return false; }
    },
  };
  /* Settings › Advanced › Menus: the same switch (its card is EDITOR-ONLY in the settings markup). */
  document.addEventListener('change', event => { if (event.target && event.target.id === 'menuModeAll') menuMode.set(event.target.checked); });
  document.addEventListener('focusin', event => { const check = event.target && event.target.closest && event.target.closest('.settings-panel') && byId('menuModeAll'); if (check) check.checked = menuMode.isFull(); });

  /* ---- One help surface at a time (round 287): the tour, then a window the person opened, then a tip ---- */
  const helpSurface = {
    /** True when a help of `kind` ('tour', 'tip', 'whats-new') may show now: the tour always (it takes a tip toast away); a tip or What's new never over the tour, the start screen, a window, Find an action or Settings. */
    claim(kind) {
      if (kind === 'tour') { const toast = editorCommands.tipToast; if (toast && toast.isConnected) fadeOut(toast); editorCommands.tipToast = null; return true; }
      if (!editor.element || editorTour.layer || editorWelcome.layer || editorWelcome.coach || editorCommands.palette) return false;
      if (editor.element.classList.contains('has-dialog')) return false;
      return !settingsPanel.isOpen() && !document.querySelector('dialog[open], .editor-assistant:not([hidden])');
    },
  };
