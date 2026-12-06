//@ Section 20c: the on-device AI commands: Edit › On-device AI in the menu bar, the rows of Find an action (Ctrl+K) and their search words, from aiWriting.TOOLS.
//@ uses: COMMANDS, MENUS, MENU_OF, COMMAND_WORDS, COMMAND_ICONS, SUBMENU_ICONS, aiWriting, onDeviceAI, aiAssistant (from 20c-editor-commands, 20c-editor-commands-2, 17-editor-ai-writing, 17-editor-ai, 17-editor-ai-assistant)
//@ where: editor-only
  /* ---- On-device AI in the menus and in Find an action (round 60A) ----
     One row per tool of aiWriting.TOOLS (a tool the browser cannot do is left out: editorCommands.isLeftOut asks
     aiWriting.leftOut), plus the On-device AI window. They sit in Edit › On-device AI. */
  const AI_COMMAND_IDS = ['ai-assistant'].concat(Object.keys(aiWriting.TOOLS), ['ai-status']);
  Object.keys(aiWriting.TOOLS).forEach(id => {
    const tool = aiWriting.TOOLS[id];
    COMMANDS.push([id, tool.label, '', () => aiWriting.start(id), { text: 'text', image: 'image' }[tool.needs]]);
  });
  COMMANDS.push(['ai-assistant', 'ai.cmdAssistant', '', () => aiAssistant.open()], ['ai-status', 'ai.cmdStatus', '', () => onDeviceAI.openStatus()]);
  MENUS.find(menu => menu[0] === 'edit')[2].push(['menu.subAI', AI_COMMAND_IDS.slice(0, -1).concat(['ai-notes', 'ai-translate', '-', 'ai-status'])]);   // (Slides from my notes and Translate the whole deck stay in the Slide menu too)
  AI_COMMAND_IDS.forEach(id => { MENU_OF[id] = 'edit'; COMMAND_ICONS[id] = 'star'; });
  SUBMENU_ICONS['menu.subAI'] = 'star';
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
