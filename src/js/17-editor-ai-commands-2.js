//@ Section 17: the AI assistant's plain edit commands (round 262), the requests that name the words themselves and need no model: rename a slide ("Rename slide 3 to Pricing"), change the theme ("Switch the theme to Dark"), add a note to a slide ("Add a note to slide 2: ask for questions") and set a slide's time ("Set the time of slide 4 to 90 seconds"), in English, Dutch and French; each is one undo step
//@ uses: aiSlideRef, aiPlainCommand, aiAssistant, aiWriting, aiPutAttribute, editor, editorLanguages, themeLibrary, ui (from 17-editor-ai-commands, 17-editor-ai-assistant-panel, 17-editor-ai-writing, 17-editor-ai-assistant-apply, 17-editor-core-editor, 17-editor-languages, 13-themes, 03c-interface)
//@ where: editor-only
  /* ---- Plain edit commands (pure helper, unit-tested in tests/ai-262.test.mjs) ---- */
  /** The text a command carries, without the quotes round it and the sentence's last full stop ('' when it is only a wish: "something catchier", "a shorter one"). */
  function aiLiteralText(words, strict) {
    const raw = String(words || '').trim(), opens = '"\u201c\u00ab\u2018\u201e\'', closes = '"\u201d\u00bb\u2019\u201c\'', quoted = raw.length > 1 && opens.includes(raw[0]) && closes.includes(raw[raw.length - 1]);
    const unquote = value => (value.length > 1 && opens.includes(value[0]) && closes.includes(value[value.length - 1]) ? value.slice(1, -1).trim() : value);   // (round 265: only a balanced outer pair goes: say "hello: world" keeps its own quotes)
    const text = unquote(unquote(raw.replace(/[.!]+$/u, '').trim()).replace(/[.!]+$/u, '').trim());
    const wish = /^(?:something|anything|somethin|a(?:n)?\s+(?:better|catchier|shorter|longer|nicer|new|different|punchier|clearer|stronger|more|good|great|catchy|short|snappier)|(?:better|catchier|shorter|longer|punchier|snappier|nicer|clearer|beter|korter|pakkender|mieux|plus\s+\w+)(?![\p{L}])|more\s|less\s|iets|een\s+(?:betere|pakkende|kortere|nieuwe|andere)|quelque\s+chose|un\s+(?:meilleur|nouveau|autre)|une\s+(?:meilleure|autre))/iu;
    const request = /^(?:an?|een|une?|be|sound|het|de|le|la|les|l['’])(?![\p{L}])|^(?:the\s+|het\s+|le\s+)?(?:english|french|dutch|german|spanish|italian|engels|frans|nederlands|duits|spaans|italiaans|anglais|fran[cç]ais|n[ée]erlandais|allemand|espagnol|italien)$/iu;
    return !text || text.length > 160 || (!quoted && wish.test(text)) || (strict && !quoted && request.test(text)) || /(?<![\p{L}])(?:that|which|die|dat|qui|que)\s+(?:is|are|sounds?|makes?|zegt|klinkt|est|sonne)(?![\p{L}])/iu.test(text) ? '' : text;
  }
  /** The seconds of "90 seconds", "2 minutes", "1,5 min" ("90 s"), or 0 when the number or unit is not one a slide's time takes (1 second to 2 hours). */
  function aiSecondsOf(number, unit) {
    const value = Number(String(number).replace(',', '.')), minutes = /^(?:m|mins?|minutes?|minuten|minutes)$/iu.test(unit), seconds = Math.round(minutes ? value * 60 : value);
    return Number.isFinite(seconds) && seconds >= 1 && seconds <= 7200 ? seconds : 0;
  }
  /** A plain edit command (round 262): { kind ('rename', 'theme', 'note', 'time'), slide (its number; 0 for a theme), missing, missingName, text (the title or note), theme (the theme's name), seconds, say (the words for the "Understood as" line) }, or null when the request needs the model.
      `slides`: [{ name, title, backup }]; `current`: the number of the open slide; `themes`: [{ name, label }] the theme names the editor knows.
      Round 265: `side` (an object, optional) gets `refusal` ({ key, args }, an interface text) when the request is plainly a command that cannot be done (a rename of several slides, a theme that does not exist), so it is answered at once and never goes to the model. */
  function aiEditCommand(request, slides, current, themes, side) {
    const text = String(request || '').trim(), list = slides || [];
    if (!text || /\?\s*$/.test(text)) return null;
    const lead = '^[^\\p{L}\\p{N}]*(?:(?:please|pls|graag|svp|can\\s+you|could\\s+you|kun\\s+je|kan\\s+je|wil\\s+je|peux-tu|pouvez-vous)\\s+)?', the = '(?:(?:the|my|de|het|mijn|le|la|les|mon|ma)\\s+|l[\'’]\\s*)?';
    const slideAt = (words, extra) => { const found = aiSlideRef(String(words || '').replace(/^\s*(?:of|on|for|van|voor|de|du|pour|d['’])\s*/iu, ''), list, current); return found ? Object.assign({ slide: found.number, missing: !!found.missing, missingName: found.name || '' }, extra) : null; };
    const subject = '((?:[^"“«]*?["“«][^"”»]*["”»])|.+?)';   // (a quoted slide name stays whole, even with "to" or a colon inside)
    const rename = [
      new RegExp(lead + '(?:rename|retitle|hernoem|renomme[rz]?|retitre[rz]?)\\s+' + subject + '\\s+(?:to|into|naar|tot|in|en)\\s+(.+)$', 'iu'),
      new RegExp(lead + '(?:noem|nomme[rz]?|appelle[rz]?|name|call)\\s+' + subject + '\\s*(?::|\\s+(?:to|naar|en)\\s+)\\s*(.+)$', 'iu'),   // (round 265: "Noem dia 2: Overzicht")
      new RegExp(lead + '(?:change|set|update|edit|verander|wijzig|pas|stel|zet|modifie[rz]?|change[rz]?|fixe[rz]?)\\s+' + the + '(?:title|titel|titre)\\s+(?:of|van|de|du|d[\'’])\\s*' + subject + '\\s+(?:to|into|naar|in|op|en|sur)\\s+(.+)$', 'iu'),
    ];
    for (const pattern of rename) {
      const found = pattern.exec(text), title = found && aiLiteralText(found[2], true);
      const made = title && slideAt(found[1], { kind: 'rename', text: title, say: title });
      if (made) return made;
      const several = title && side && aiSlideOfRequest(text, list);
      if (several && (several.list || several.range)) { side.refusal = { key: 'ai.refuseRenameMany', args: {} }; return null; }   // (round 265: "Rename slide 3 and 4 to Pricing": one title cannot name two slides, said at once)
    }
    const themeAlias = { dark: ['donker', 'sombre', 'foncé', 'fonce'], light: ['licht', 'clair', 'lichte'], 'high contrast': ['hoog contrast', 'hoge contrast', 'contraste élevé', 'contraste eleve', 'fort contraste'], editorial: ['redactioneel', 'éditorial', 'editorial'], swiss: ['zwitsers', 'suisse'], forest: ['bos', 'forêt', 'foret'], launch: ['lancering', 'lancement'] };   // (the built-in themes' names in Dutch and French)
    const themeNames = (themes || []).map(each => ({ name: each.name, words: [each.name, each.label].concat(themeAlias[String(each.name).toLowerCase()] || []).filter(Boolean).map(word => String(word).toLowerCase()) }));
    const themeClean = words => aiLiteralText(words, true).toLowerCase().replace(/[\s-]+(?:theme|thema|thème|mode|modus)$/u, '').replace(/^(?:the|het|de|le|la)\s+/u, '').trim();
    const themeOf = words => { const clean = themeClean(words); return themeNames.find(each => each.words.includes(clean)) || null; };
    const themePatterns = [
      new RegExp(lead + '(?:change|switch|set|swap|apply|use|pick|choose|go|verander|wissel|wijzig|zet|gebruik|kies|passe[rz]?|change[rz]?|mets|utilise[rz]?|choisis)\\s+(?:(?:to|naar|op|à|au|aux|the|my|de|het|mijn|le|la|mon|ma)\\s+)*(?:(?:colou?r\\s+)?(?:theme|thema|thème)|colou?rs?|kleuren|couleurs)\\s*(?:to|naar|op|in|en|à|a|sur|:|=)?\\s*(.+)$', 'iu'),
      new RegExp(lead + '(?:switch|change|go|passe[rz]?|wissel|ga|schakel|use|apply|gebruik|utilise[rz]?)\\s+(?:(?:to|naar|over\\s+op|à|au|vers)\\s+)?' + the + '(.+?)[\\s-]+(?:theme|thema|thème|mode|modus)$', 'iu'),
      new RegExp(lead + '(?:theme|thema|thème)\\s*(?:to|naar|op|en|:|=)\\s*(.+)$', 'iu'),   // (round 265: "Thema naar Licht")
      new RegExp(lead + '(?:make|maak|rends?|mets)\\s+(?:(?:it|this|dit|het|ça|le|la)(?:\\s+(?:deck|presentation|presentatie|présentation))?|(?:the|de|het|la|le)?\\s*(?:deck|presentation|presentatie|présentation))\\s+(?:go\\s+)?(.+)$', 'iu'),   // ("Make it dark": only a theme's own name counts)
    ];
    const deckNamed = /(?<![\p{L}])(?:deck|presentation|presentatie|présentation)(?![\p{L}])/iu.test(text), themeNoun = /(?<![\p{L}])(?:theme|thema|thème)(?![\p{L}])/iu.test(text), selected = !!(side && side.selection);   // (round 265 final: a selected text keeps "Make it dark"; only the word theme earns a refusal, never a colour or a mode)
    for (const [at, pattern] of themePatterns.entries()) {
      if (at === 3 && selected && !deckNamed) continue;
      const found = pattern.exec(text), theme = found && themeOf(found[1]);
      if (theme) return { kind: 'theme', slide: 0, missing: false, missingName: '', theme: theme.name, say: theme.name };
      const name = found && at < 3 && side && themeNoun && !selected && themeClean(found[1]), plain = name && name.split(/\s+/).length <= 2 && name.length <= 30 && !/^(?:the|my|this|a|an|de|het|mijn|le|la|les|mon|ma)$/iu.test(name) && !/(?:er|ere|iger|ier)$/iu.test(name) && !/^(?:match|like|that|with|for|voor|zoals|comme|pour)(?![\p{L}])/iu.test(name);   // (round 265: a plain name that is no theme is said at once, a wish ("calmer") stays with the model)
      if (plain) { side.refusal = { key: 'ai.themeUnknown', args: { name: aiLiteralText(found[1], true).replace(/[\s-]+(?:theme|thema|thème|mode|modus)$/iu, ''), themes: (themes || []).map(each => each.label || each.name).join(', ') } }; return null; }
    }
    const note = [
      new RegExp(lead + '(?:add|put|write|append|voeg|schrijf|ajoute[rz]?|écris|ecris|mets)\\s+(?:a\\s+|an\\s+|one\\s+|een\\s+|une\\s+)?(?:new\\s+|nieuwe\\s+|nouvelle\\s+)?(?:speaker[\\s-]+|spreker\\s*)?(?:notes?|notities?|notes?\\s+de\\s+présentation)(?:\\s+toe)?\\s+(?:to|on|for|in|at|aan|bij|voor|op|à|a|sur|pour)\\s+' + subject + '\\s*(?::|\\s[-–—]\\s|,\\s+saying|\\s+saying|\\s+that\\s+says|\\s+die\\s+zegt|\\s+qui\\s+dit)\\s*(.+)$', 'iu'),
      new RegExp(lead + '(?:add|put|voeg|ajoute[rz]?)\\s+(?:to|in|toe\\s+aan|aux?|à)\\s+' + the + '(?:speaker\\s+)?(?:notes?|notities|notes)\\s+(?:of|on|for|van|voor|de|du|pour)\\s+' + subject + '\\s*:\\s*(.+)$', 'iu'),
    ];
    for (const pattern of note) {
      const found = pattern.exec(text), words = found && aiLiteralText(found[2]);
      const made = words && slideAt(found[1], { kind: 'note', text: words, say: words });
      if (made) return made;
    }
    const bare = new RegExp(lead + '(?:add|put|write|append|voeg|schrijf|ajoute[rz]?|écris|ecris|mets)\\s+(?:a\\s+|an\\s+|one\\s+|een\\s+|une\\s+)?(?:new\\s+|nieuwe\\s+|nouvelle\\s+)?(?:speaker[\\s-]+|spreker\\s*)?(?:notes?|notities?|notes?\\s+de\\s+présentation)(?:\\s+toe)?\\s*:\\s*(.+)$', 'iu').exec(text), bareWords = bare && aiLiteralText(bare[1]);   // (round 267: "Add a note: …" with no slide named is for the open slide)
    const bareMade = bareWords && slideAt('this slide', { kind: 'note', text: bareWords, say: bareWords });
    if (bareMade) return bareMade;
    const amount = '(?:(\\d{1,4}(?:[.,]\\d)?)\\s*(seconds?|secs?|s|seconden|secondes?|minutes?|mins?|min|minuten)|(\\d{1,3}):([0-5]\\d))';   // (round 265: also 1:30)
    const time = [
      new RegExp(lead + '(?:set|change|make|adjust|update|zet|stel|verander|wijzig|mets|règle|regle[rz]?|change[rz]?|modifie[rz]?|fixe[rz]?)\\s+' + the + '(?:planned\\s+|estimated\\s+|geplande\\s+|prévue\\s+)?(?:time|timing|duration|length|tijd|duur|temps|durée)\\s+(?:of|for|on|van|voor|de|du|pour|d[\'’])\\s*' + subject + '(?:\\s+in)?\\s+(?:to|on|op|naar|à|a|sur|=|at(?=\\s+\\d+(?:[.,]\\d)?\\s*[a-z]))\\s+' + amount + '$', 'iu'),
    ];
    for (const pattern of time) {
      const found = pattern.exec(text), seconds = found && (found[4] ? Math.min(Number(found[4]) * 60 + Number(found[5]), 7201) : aiSecondsOf(found[2], found[3]));
      const made = seconds && seconds <= 7200 && slideAt(found[1], { kind: 'time', seconds, say: seconds + ' s' });
      if (made) return made;
    }
    return null;
  }

  /* ---- Running a plain edit command ---- */
  const aiEditRun = {
    /** The theme names the editor knows: [{ name, label }]. */
    themes() { return Object.keys(themeLibrary.all()).map(name => ({ name, label: themeLibrary.labelOf(name) })); },
    /** Runs a rename, theme, note or time command on `scene` as one undo step and says it in the panel (`commands`: aiCommands, which draws the line with Undo). */
    async run(command, scene, number, run, before, commands) {
      const title = editorLanguages.headingOf(scene) || editorLanguages.titleOf(scene) || scene.getAttribute('data-name');
      if (command.kind === 'rename') {
        aiWriting.setTitle(scene, command.text, ui('ai.cmdRenameLabel'));
        commands.done(run, ui('ai.cmdRenamed', { number, text: command.text }), before);
      } else if (command.kind === 'note') {
        aiWriting.addNotes(scene, command.text, ui('ai.cmdNoteLabel'));
        commands.done(run, ui('ai.cmdNoted', { number, title }), before);
      } else if (command.kind === 'time') {
        const label = editor.nextLabel;
        editor.nextLabel = ui('ai.cmdTimeLabel');
        try { editor.edit(() => { aiPutAttribute(scene, 'data-estimate', String(command.seconds)); editor.changedNodes.add(scene); }, { node: scene }); } finally { editor.nextLabel = label; }
        commands.done(run, ui('ai.cmdTimed', { number, seconds: command.seconds, title }), before);
      } else if (command.kind === 'theme') {
        await editor.pickTheme(command.theme);
        commands.done(run, ui('ai.cmdThemed', { name: themeLibrary.labelOf(command.theme) }), before);
      }
    },
  };
