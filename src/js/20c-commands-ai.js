//@ Section 20c: the on-device AI commands: the AI menu of the menu bar, the rows of Find an action (Ctrl+K) and their search words, from aiWriting.TOOLS.
//@ uses: COMMANDS, MENUS, MENU_OF, COMMAND_WORDS, COMMAND_ICONS, COMMAND_INTERNET, SUBMENU_ICONS, editor, editorCommands, aiWriting, onDeviceAI, aiAssistant (from 20c-editor-commands, 20c-editor-commands-2, 17-editor-ai-writing, 17-editor-ai, 20c-commands-menu-table, 17-editor-ai-assistant-panel)
//@ where: editor-only
  /* ---- On-device AI in the menus and in Find an action ----
     One row per tool of aiWriting.TOOLS (a tool the browser cannot do is left out: editorCommands.isLeftOut asks
     aiWriting.leftOut), plus the On-device AI window. They sit in the AI menu (left out of the menu bar when the browser has no on-device AI API,
     drawn at the first draw when it has one: the bar never shifts):
     the assistant, Rewrite, Write, Deck, then the status and download window. */
  /** Round 255: the AI menu's own picture for each row (elsewhere the star says the browser's AI does it). */
  const AI_ROW_ICONS = { 'ai-assistant': 'star', 'ai-shorter': 'cut', 'ai-clearer': 'eye', 'ai-formal': 'book', 'ai-energetic': 'sparkles', 'ai-proofread': 'check', 'ai-write': 'pen', 'ai-alt': 'image', 'ai-title': 'heading',
    'ai-takeaway': 'lightbulb', 'ai-speaker-notes': 'comment', 'ai-summary-slide': 'list', 'ai-handout': 'file', 'ai-notes': 'filePlus', 'ai-translate': 'globe', 'ai-status': 'settings' };
  const AI_COMMAND_IDS = ['ai-assistant'].concat(Object.keys(aiWriting.TOOLS), ['ai-status']);
  Object.keys(aiWriting.TOOLS).forEach(id => {
    const tool = aiWriting.TOOLS[id];
    COMMANDS.push([id, tool.label, '', () => aiWriting.start(id), { text: 'text', image: 'image' }[tool.needs]]);
  });
  COMMANDS.push(['ai-assistant', 'ai.cmdAssistant', '', () => aiAssistant.open()], ['ai-status', 'ai.cmdStatus', '', () => onDeviceAI.openStatus()]);
  const AI_MENU = ['ai', 'menu.ai', ['ai-assistant', { heading: 'menu.secRewrite', note: 'text' }, 'ai-shorter', 'ai-clearer', 'ai-formal', 'ai-energetic', 'ai-proofread',
    { heading: 'menu.secWrite' }, 'ai-write', 'ai-alt', 'ai-title', 'ai-takeaway', 'ai-speaker-notes',
    { heading: 'menu.secDeckAI' }, 'ai-summary-slide', 'ai-handout', 'ai-notes', 'ai-translate', '-', 'ai-status'], aiMenuShown];   // (Slides from my notes and Translate the whole deck stay in the Slide menu too)
  /** True: the AI menu is drawn at once whenever the browser has an on-device AI API (known at the first draw), so nothing in the bar moves later.
      The browser's answer (asked here once) only redraws the rows of an open AI menu: a tool it cannot do is left out, the status row says why. */
  function aiMenuShown() {
    onDeviceAI.refresh(() => { const open = editorCommands.menu; if (open && open.id === 'ai') { editorCommands.closeMenu(); editorCommands.openMenu('ai'); } });
    return true;
  }
  /** Puts the AI menu in the bar (last, after Help) while there is an on-device AI, and takes it out while there is none (no API and no local model: the commands stay in Find an action). */
  function syncAiMenu() {
    const shown = onDeviceAI.any(), at = MENUS.indexOf(AI_MENU);
    if (shown && at < 0) MENUS.push(AI_MENU); else if (!shown && at >= 0) MENUS.splice(at, 1);
    AI_COMMAND_IDS.forEach(id => { MENU_OF[id] = shown ? 'ai' : 'edit'; });
  }
  syncAiMenu();   // (decided before the first draw)
  // (the model chosen later, as the local one in On-device AI…: the bar follows without a reload)
  if (typeof document !== 'undefined') document.addEventListener('ai-model-state', () => { syncAiMenu(); if (editor.element && editor.element.querySelector('.editor-menubar')) editorCommands.drawMenubar(); });
  AI_COMMAND_IDS.forEach(id => { COMMAND_ICONS[id] = 'star'; });
  ['ai-notes', 'ai-translate'].forEach(id => { COMMAND_ICONS[id] = 'star'; });   // (in the Slide menu too: the star says the browser's AI does it)
  AI_COMMAND_IDS.concat(['ai-notes', 'ai-translate']).forEach(id => { COMMAND_INTERNET[id] = () => aiWriting.downloadMark(id); });   // (the mark only while the model must still be downloaded, once)
  Object.assign(COMMAND_WORDS, {
    'ai-shorter': 'ai artificial intelligence rewrite shorten shorter fewer words concise trim', 'ai-clearer': 'ai rewrite clearer simpler plain language easier readable',
    'ai-formal': 'ai rewrite formal professional tone polite business', 'ai-energetic': 'ai rewrite energetic engaging lively punchy exciting tone',
    'ai-proofread': 'ai proofread grammar spelling mistakes typos correct', 'ai-write': 'ai write draft generate text compose idea gpt copilot gemini',
    'ai-alt': 'ai alt text alternative text picture image description accessibility screen reader', 'ai-title': 'ai title headline name slide suggest',
    'ai-takeaway': 'ai key takeaway message conclusion main point summary', 'ai-speaker-notes': 'ai speaker notes draft what to say script',
    'ai-summary-slide': 'ai summary slide recap conclusion key points deck', 'ai-handout': 'ai handout summary text export abstract',
    'ai-assistant': 'ai assistant chat ask copilot gemini improve slide make slides suggest actions',
    'ai-status': 'ai on device artificial intelligence gemini nano phi edge chrome model download status private offline',
  });
