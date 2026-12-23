//@ Section 17: the AI assistant's plain edit commands (round 262), the requests that name the words themselves and need no model: rename a slide ("Rename slide 3 to Pricing"), change the theme ("Switch the theme to Dark"), add a note to a slide ("Add a note to slide 2: ask for questions") and set a slide's time ("Set the time of slide 4 to 90 seconds"), and (round 289) Bigger text / Smaller text, in English, Dutch and French; each is one undo step
//@ uses: aiSlideRef, aiPlainCommand, aiAssistant, aiWriting, aiPutAttribute, editor, editorLanguages, themeLibrary, ui, editorCanvas, editorTools, editorCommands, runSafely, textSizeOf, writeTextSize, clamp (from 17-editor-ai-commands, 17-editor-ai-assistant-panel, 17-editor-ai-writing, 17-editor-ai-assistant-apply, 17-editor-core-editor, 17-editor-languages, 13-themes, 03c-interface, 18-editor-canvas, 20-editor-extras, 20c-commands-menus, 19-tools-animations, 03-helpers)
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
  /** Round 289: Bigger text / Smaller text, asked in words ("Make the font bigger", "Tekst groter", "Agrandis le texte", "Smaller text on slide 3"): { up (true: bigger), slideWords (the slide the request names, '' for none) }, or null when the request is no text size (a title, a picture or a box made bigger stays with the menus). */
  function aiTextSizeAsked(request) {
    const text = String(request || '').trim(), strong = 'much|a\\s+lot|way|far|veel|een\\s+stuk|stukken|flink|beaucoup|bien|nettement';   // (round 291: the words that make it 25% instead of 10%: "much bigger", "veel groter", "beaucoup plus grand")
    if (!text || /\?\s*$/.test(text) || text.length > 90) return null;
    const lead = '^[^\\p{L}\\p{N}]*(?:(?:please|pls|graag|svp|can\\s+you|could\\s+you|kun\\s+je|kan\\s+je|wil\\s+je|peux-tu|pouvez-vous)\\s+)?', tail = '(?:\\s+(?:please|graag|svp|alsjeblieft|s[\'’]il\\s+(?:te|vous)\\s+pla[iî]t))?[\\s.!]*$';
    const noun = '(?:(?:the|all|de|het|alle|le|la|les|l[\'’])\\s*)?(?:(?:font|text|type|letter)\\s+size|text|texts|font|fonts|letters|lettering|words|writing|type|tekst|teksten|lettertype|lettergrootte|tekstgrootte|letters|woorden|texte|textes|police|caract[èe]res|lettres|[ée]criture|taille\\s+(?:du\\s+texte|des\\s+caract[èe]res|de\\s+(?:la\\s+)?police))';
    const up = 'bigger|larger|greater|groter|plus\\s+grande?s?', down = 'smaller|kleiner|plus\\s+petite?s?', way = '(' + up + '|' + down + ')', bit = '(?:(?:a\\s+(?:bit|little)|slightly|wat|iets|een\\s+beetje|un\\s+peu|' + strong + ')\\s+)?';   // (round 291: "much bigger", "veel groter", "beaucoup plus grand": 25%)
    const place = '(?:\\s+(?:on|of|in|for|across|op|van|in|voor|de|du|sur|dans)\\s+((?:(?:this|that|the|deze|die|de|het|cette|la|le)\\s+)?(?:(?:current|huidige|last|first|laatste|eerste|dernière|première)\\s+)?(?:slide|dia|diapositive|diapo)(?:\\s*#?\\d{1,3})?))?';
    const patterns = [
      [lead + '(?:(?:make|set|turn|get|maak|zet|rends|mets|fais)\\s+)?' + noun + place + '\\s+' + bit + way + place + tail, 2, [1, 3]],   // ("make the font bigger", "tekst op dia 3 groter", "le texte plus grand")
      [lead + '(?:(?:make|use|give\\s+me|maak|gebruik)\\s+)?(?:a\\s+|een\\s+)?(?:(?:' + strong + ')\\s+)?(bigger|larger|smaller|grotere|kleinere)\\s+' + noun + place + tail, 1, [2]],   // ("bigger text", "grotere letters")
      [lead + '(increase|enlarge|grow|raise|decrease|reduce|shrink|lower|vergroot|verklein|verhoog|verlaag|agrandi\\p{L}*|augmente\\p{L}*|r[ée]dui\\p{L}*|diminue\\p{L}*)\\s+' + noun + '(?:\\s+size)?' + place + tail, 1, [2]],   // ("increase the font size", "verklein de tekst", "agrandis le texte")
      [lead + '(?:make|maak|fais|rends|mets)\\s+(?:(?:it|this|that|het|dit|dat|ça|ca|le|la|les)\\s+)?' + bit + way + place + tail, 1, [2]],   // (round 291: "make it bigger", "maak het groter", "fais plus grand": the selected text, else the slide)
      [lead + '(agrandi\\p{L}*|r[ée]dui\\p{L}*|grossi\\p{L}*|vergroot|verklein)(?:-(?:le|la|les)|\\s+(?:het|dit))' + tail, 1, []],   // (round 291: "agrandis-le", "verklein het")
      [lead + bit + way + tail, 1, []],   // ("bigger", "groter", "plus grand")
    ];
    for (const [pattern, wayAt, placesAt] of patterns) {
      const found = new RegExp(pattern, 'iu').exec(text);
      if (!found) continue;
      const word = found[wayAt].toLowerCase(), slideWords = placesAt.map(at => found[at]).find(Boolean) || '';
      const made = { up: /^(?:bigger|larger|greater|groter|grotere|plus\s+grand|increase|enlarge|grow|raise|vergroot|verhoog|agrandi|augmente|grossi)/u.test(word), slideWords };
      if (new RegExp('(?<![\\p{L}])(?:' + strong + ')\\s+(?:' + up + '|' + down + '|grotere|kleinere)', 'iu').test(text)) made.strong = true;   // (G7: "much bigger text", "veel grotere tekst")   // (round 291: 25% instead of 10%)
      return made;
    }
    return null;
  }
  /** A plain edit command (round 262): { kind ('rename', 'theme', 'note', 'time'), slide (its number; 0 for a theme), missing, missingName, text (the title or note), theme (the theme's name), seconds, say (the words for the "Understood as" line) }, or null when the request needs the model.
      `slides`: [{ name, title, backup }]; `current`: the number of the open slide; `themes`: [{ name, label }] the theme names the editor knows.
      Round 265: `side` (an object, optional) gets `refusal` ({ key, args }, an interface text) when the request is plainly a command that cannot be done (a rename of several slides, a theme that does not exist), so it is answered at once and never goes to the model. */
  function aiEditCommand(request, slides, current, themes, side) {
    const text = String(request || '').trim(), list = slides || [];
    if (!text || /\?\s*$/.test(text)) return null;
    const lead = '^[^\\p{L}\\p{N}]*(?:(?:please|pls|graag|svp|can\\s+you|could\\s+you|kun\\s+je|kan\\s+je|wil\\s+je|peux-tu|pouvez-vous)\\s+)?', the = '(?:(?:the|my|de|het|mijn|le|la|les|mon|ma)\\s+|l[\'’]\\s*)?';
    const slideAt = (words, extra) => { const found = aiSlideRef(String(words || '').replace(/^\s*(?:of|on|for|van|voor|de|du|pour|d['’])\s*/iu, ''), list, current); return found ? Object.assign({ slide: found.number, missing: !!found.missing, missingName: found.same ? '' : found.name || '' }, found.same ? { same: found.same, sameName: found.name } : {}, extra) : null; };
    const sized = aiTextSizeAsked(text);   // (round 289: Bigger text / Smaller text, 10% a time, on the selected text or the slide)
    if (sized) { const made = slideAt(sized.slideWords || 'this slide', { kind: 'textSize', up: sized.up, factor: (sized.strong ? 1.25 : 1.1) ** (sized.up ? 1 : -1), percent: sized.strong ? 25 : 10, named: !!sized.slideWords, picked: !sized.slideWords && !!(side && side.selection), say: '' }); if (made) return made; }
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
    const themeAlias = { dark: ['donker', 'donkere', 'sombre', 'foncé', 'fonce'], light: ['licht', 'clair', 'lichte'], 'high contrast': ['hoog contrast', 'hoge contrast', 'contraste élevé', 'contraste eleve', 'fort contraste'], editorial: ['redactioneel', 'éditorial', 'editorial'], swiss: ['zwitsers', 'suisse'], forest: ['bos', 'forêt', 'foret'], launch: ['lancering', 'lancement'] };   // (the built-in themes' names in Dutch and French)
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
    const bare = new RegExp(lead + '(?:add|put|append|voeg|ajoute[rz]?|mets)\\s+(?:a\\s+|an\\s+|one\\s+|een\\s+|une\\s+)?(?:new\\s+|nieuwe\\s+|nouvelle\\s+)?(?:speaker[\\s-]+|spreker\\s*)?(?:notes?|notities?|notes?\\s+de\\s+présentation)(?:\\s+toe)?\\s*:\\s*(.+)$', 'iu').exec(text), bareWords = bare && aiLiteralText(bare[1]);   // (round 267: "Add a note: …" with no slide named is for the open slide)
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
        if (!aiWriting.setTitle(scene, command.text, ui('ai.cmdRenameLabel'))) { run.say(ui('ai.cmdNothing')); return; }
        commands.done(run, ui('ai.cmdRenamed', { number, text: command.text }), before);
      } else if (command.kind === 'note') {
        aiWriting.addNotes(scene, command.text, ui('ai.cmdNoteLabel'));
        commands.done(run, ui('ai.cmdNoted', { number, title }), before);
      } else if (command.kind === 'time') {
        const label = editor.nextLabel;
        editor.nextLabel = ui('ai.cmdTimeLabel');
        try { editor.edit(() => { aiPutAttribute(scene, 'data-estimate', String(command.seconds)); editor.changedNodes.add(scene); }, { node: scene }); } finally { editor.nextLabel = label; }
        editor.forgetBrowserTimes([scene.getAttribute('data-name')]);
        commands.done(run, ui('ai.cmdTimed', { number, seconds: command.seconds, title }), before);
      } else if (command.kind === 'textSize') {
        this.textSize(command, scene, number, run, before, commands);
      } else if (command.kind === 'theme') {
        await editor.pickTheme(command.theme, null, run.signal);
        commands.done(run, ui('ai.cmdThemed', { name: themeLibrary.labelOf(command.theme) }), before);
      }
    },
    /** The top-level texts of a slide (round 289 final): every element with words of its own (a heading, a point, a tagline, a label, a stat's number), not the notes, footer, runtime parts, a chart's data table or screen-reader text, and none inside another one. */
    sizeTexts(root) {
      const skip = '.speaker-notes, template, svg, script, style, code, pre, [data-fx-runtime], [data-no-edit], .qr-code, .slide-footer, [data-editor-drawing], .sr-only, figure.chart table';
      const found = Array.from(root.querySelectorAll('*')).filter(element => !element.closest(skip) && this.hasWords(element));
      return found.filter(element => !found.some(other => other !== element && other.contains(element)));
    },
    /** True when the element has words of its own (a text node with a letter or digit). */
    hasWords(element) { return Array.from(element.childNodes).some(node => node.nodeType === 3 && /[\p{L}\p{N}]/u.test(node.nodeValue)); },
    /** The style text of `target` with its font size written again as the browser holds it, every other part left as it was written (so a size that returns to the start leaves the style as it was). */
    keepStyle(target, original) {
      const size = target.style.getPropertyValue('font-size'), priority = target.style.getPropertyPriority('font-size');
      const base = String(original || '').replace(/(^|;)\s*font-size\s*:[^;]*(;|$)/gi, (all, lead, end) => (end ? lead : '')).trim();
      const text = size ? (base ? base.replace(/;?\s*$/, '; ') : '') + 'font-size: ' + size + (priority ? ' !' + priority : '') : base;
      if (text) target.setAttribute('style', text); else target.removeAttribute('style');
    },
    /** Round 289: Bigger text / Smaller text: 10% on the selected text (decided now, when the request names no slide), else on every top-level text of the slide, as one undo step, in % of each text's own designed size (as A+ / A− and Text size write it). */
    textSize(command, scene, number, run, before, commands) {
      if (editor.selected !== scene) editor.select(scene);
      const shown = editorCanvas.scene;
      if (!shown) { run.say(ui('ai.cmdNothing')); return; }
      const own = editorCanvas.selected && shown.contains(editorCanvas.selected) && editorCanvas.selected !== shown ? (editorTools.group.length > 1 ? editorTools.group.filter(item => shown.contains(item)) : [editorCanvas.selected]) : [];
      const picked = !command.named && own.length ? Array.from(new Set(own.map(item => editorCanvas.sizeHolderOf(item)))).filter(item => !item.matches('img, svg, canvas, figure.chart, .image-frame') && (this.hasWords(item) || this.sizeTexts(item).length)) : null;
      if (picked && !picked.length) { run.say(ui('ai.needText')); return; }
      const found = Array.from(new Set((picked || this.sizeTexts(shown)).map(item => editorCanvas.sizeHolderOf(item))));
      const targets = found.filter(target => !editorLayers.isLocked(target)), locked = found.length - targets.length;   // (a locked text keeps its size)
      if (found.length && !targets.length) { run.say(countText(locked, 'ai.applyLockedOne', 'ai.applyLocked')); return; }
      const next = target => { const now = /%$/.test(textSizeOf(target)) ? parseFloat(textSizeOf(target)) : 100, size = Math.round(clamp(now * command.factor, 25, 400)); return size === 100 ? '' : size + '%'; };
      const changes = targets.map(target => [target, next(target)]).filter(([target, size]) => size !== textSizeOf(target));
      const styles = new Map(changes.map(([target]) => [target, target.getAttribute('style')]));
      if (!changes.length) { run.say(ui('ai.cmdSizeLimit')); return; }
      const label = editor.nextLabel;
      editor.nextLabel = ui(command.up ? 'editor.historyBigger' : 'editor.historySmaller');
      try { editorCanvas.change(() => changes.forEach(([target, size]) => { writeTextSize(target, size); this.keepStyle(target, styles.get(target)); })); } finally { editor.nextLabel = label; }
      const over = command.up && typeof editorCommands !== 'undefined' && !!editorCanvas.contentOverflows();   // (round 291: the slide is too full now: said in the panel's line, not in a toast over the slide)
      if (over) runSafely('overflow', () => editorCommands.checkOverflow());   // (the status bar's warning now, while the toast is held back: no second message later)
      commands.done(run, ui(picked ? (command.up ? 'ai.cmdBiggerPick' : 'ai.cmdSmallerPick') : (command.up ? 'ai.cmdBigger' : 'ai.cmdSmaller'), { number, percent: command.percent || 10 }) + (over ? ' ' + ui('ai.cmdSizeOverflow') : '') + (locked ? ' ' + countText(locked, 'ai.applyLockedOne', 'ai.applyLocked') : ''), before);
    },
  };
