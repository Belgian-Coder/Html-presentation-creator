//@ Section 20c: the on-device AI commands: the AI menu of the menu bar, the rows of Find an action (Ctrl+K) and their search words, from aiWriting.TOOLS.
//@ uses: COMMANDS, MENUS, MENU_OF, COMMAND_WORDS, COMMAND_ICONS, COMMAND_INTERNET, SUBMENU_ICONS, aiWriting, onDeviceAI, aiAssistant (from 20c-editor-commands, 20c-editor-commands-2, 17-editor-ai-writing, 17-editor-ai, 17-editor-ai-assistant)
//@ where: editor-only
  /* ---- On-device AI in the menus and in Find an action ----
     One row per tool of aiWriting.TOOLS (a tool the browser cannot do is left out: editorCommands.isLeftOut asks
     aiWriting.leftOut), plus the On-device AI window. They sit in the AI menu (left out of the menu bar when the browser has no on-device AI API,
     and once the browser has answered, when none of its APIs can run on this device):
     the assistant, Rewrite, Write, Deck, then the status and download window. */
  const AI_COMMAND_IDS = ['ai-assistant'].concat(Object.keys(aiWriting.TOOLS), ['ai-status']);
  Object.keys(aiWriting.TOOLS).forEach(id => {
    const tool = aiWriting.TOOLS[id];
    COMMANDS.push([id, tool.label, '', () => aiWriting.start(id), { text: 'text', image: 'image' }[tool.needs]]);
  });
  COMMANDS.push(['ai-assistant', 'ai.cmdAssistant', '', () => aiAssistant.open()], ['ai-status', 'ai.cmdStatus', '', () => onDeviceAI.openStatus()]);
  const AI_MENU = ['ai', 'menu.ai', ['ai-assistant', { heading: 'menu.secRewrite' }, 'ai-shorter', 'ai-clearer', 'ai-formal', 'ai-energetic', 'ai-proofread',
    { heading: 'menu.secWrite' }, 'ai-write', 'ai-alt', 'ai-title', 'ai-takeaway', 'ai-speaker-notes',
    { heading: 'menu.secDeckAI' }, 'ai-summary-slide', 'ai-handout', 'ai-notes', 'ai-translate', '-', 'ai-status'], aiMenuShown];   // (Slides from my notes and Translate the whole deck stay in the Slide menu too)
  /** True when the AI menu shows: the browser said an on-device AI API can run (asked once when the menu bar is drawn; the bar is drawn again with the answer);
      null while the browser has not answered yet (the bar keeps the menu's place, unseen, so Help does not jump when it comes). */
  function aiMenuShown() {
    onDeviceAI.refresh(() => editorCommands.drawMenubar());
    if (onDeviceAI.checkedAt) return Object.values(onDeviceAI.states).some(aiUsableState);
    if (!aiMenuShown.since) { aiMenuShown.since = Date.now(); setTimeout(() => editorCommands.drawMenubar(), AI_MENU_WAIT_MS + 50); }
    return Date.now() - aiMenuShown.since < AI_MENU_WAIT_MS ? null : false;   // (a browser that never answers: the kept place goes after a few seconds)
  }
  /** How long the menu bar keeps the AI menu's place while the browser has not answered (ms). */
  const AI_MENU_WAIT_MS = 5000;
  const AI_SHOWN = onDeviceAI.any();   // (no on-device AI API at all: no AI menu; the commands stay in Find an action)
  if (AI_SHOWN) MENUS.splice(MENUS.findIndex(menu => menu[0] === 'help'), 0, AI_MENU);
  AI_COMMAND_IDS.forEach(id => { MENU_OF[id] = AI_SHOWN ? 'ai' : 'edit'; COMMAND_ICONS[id] = 'star'; });
  ['ai-notes', 'ai-translate'].forEach(id => { COMMAND_ICONS[id] = 'star'; });   // (in the Slide menu too: the star says the browser's AI does it)
  AI_COMMAND_IDS.concat(['ai-notes', 'ai-translate']).forEach(id => { COMMAND_INTERNET[id] = () => aiWriting.downloadMark(id); });   // (the mark only while the model must still be downloaded, once)
  Object.assign(COMMAND_WORDS, {
    'ai-shorter': 'ai artificial intelligence rewrite shorten shorter fewer words concise trim', 'ai-clearer': 'ai rewrite clearer simpler plain language easier readable',
    'ai-formal': 'ai rewrite formal professional tone polite business', 'ai-energetic': 'ai rewrite energetic engaging lively punchy exciting tone',
    'ai-proofread': 'ai proofread grammar spelling mistakes typos correct', 'ai-write': 'ai write draft generate text compose idea gpt copilot gemini',
    'ai-alt': 'ai alt text alternative text picture image description accessibility screen reader', 'ai-title': 'ai title headline name slide suggest',
    'ai-takeaway': 'ai key takeaway message conclusion main point summary', 'ai-speaker-notes': 'ai speaker notes draft what to say script',
    'ai-summary-slide': 'ai summary slide recap conclusion key points deck', 'ai-handout': 'ai handout summary text export abstract',
    'ai-assistant': 'ai assistant chat ask help copilot gemini improve slide make slides suggest actions',
    'ai-status': 'ai on device artificial intelligence gemini nano phi edge chrome model download status private offline',
  });
