//@ Section 17: the AI assistant's plain commands (round 255), the requests that need no model: courtesy alone ("thanks!", "ok, merci", "bedankt"), a slide deleted, hidden, shown again, duplicated, moved or opened ("Delete slide 4", "Hide the last slide", "Move slide 3 after slide 7", "Ga naar dia 5", "Duplique la diapositive 2"), a new slide of a layout ("Add a timeline slide": + New slide's search), and proofreading asked for ("Proofread this slide"); each change is one undo step, said in the panel with Undo.
//@ uses: toastGate, aiSlideOfRequest, aiAsksDelete, aiNewSlidePlace, aiIsQuestion, AI_SLIDE_WORD, AI_SLIDE_NUMBER, AI_ORDINAL_WORDS, AI_LAYOUT_NOUNS, aiFixLayoutTypos, aiAssistant, editor, editorLanguages, escapeHtml, ui, showToast (from 17-editor-ai-route, 17-editor-ai-requests, 17-editor-ai-assistant-panel, 17-editor-core-editor, 17-editor-languages, 03-helpers, 04-texts, 03c-interface)
//@ where: editor-only
  /* ---- Plain commands (pure helpers, unit-tested in tests/ai-255.test.mjs) ---- */
  /** The words a courtesy is made of, by kind (thanks, a greeting, an agreement), in English, Dutch and French. */
  const AI_COURTESY = {
    thanks: ['thank you(?: (?:so|very) much)?', 'thanks(?: (?:a lot|so much|again))?', 'many thanks', 'thx', 'ty', 'cheers', 'merci(?: (?:beaucoup|bien|encore))?', 'bedankt', 'dank (?:je|u)(?: wel)?', 'dankjewel', 'dankuwel', 'thank'],
    hello: ['hi', 'hello', 'hey', 'hallo', 'hoi', 'bonjour', 'bonsoir', 'salut', 'good (?:morning|afternoon|evening)', 'goedemorgen', 'goedemiddag', 'goedenavond'],
    ok: ['ok(?:ay)?', 'oké', 'oke', 'fine', 'good', 'great', 'nice', 'cool', 'perfect', 'awesome', 'super', 'top', 'prima', 'mooi', 'goed(?: zo)?', 'fijn', 'parfait', 'génial', 'genial', 'très bien', 'tres bien', 'bien', 'd[\'’]accord', 'yes', 'ja', 'oui', 'got it', 'all good', 'well done', 'that(?:[\'’]s| is) (?:great|good|perfect|fine|nice)'],
  };
  /** The kind of courtesy a request is when it is nothing more ("thanks!", "Great, thank you", "ok merci", "Bedankt!"): 'thanks', 'hello' or 'ok'; '' for anything else (answered without the model). */
  function aiCourtesy(request) {
    const text = String(request || '').toLowerCase().replace(/[^\p{L}\s'’-]+/gu, ' ').replace(/\s+/g, ' ').trim();
    if (!text || text.length > 60) return '';
    const words = kind => AI_COURTESY[kind].join('|'), any = Object.keys(AI_COURTESY).map(words).join('|');
    if (!new RegExp('^(?:(?:' + any + ')(?: |$))+$', 'u').test(text)) return '';
    return new RegExp('(?<![\\p{L}])(?:' + words('thanks') + ')(?![\\p{L}])', 'u').test(text) ? 'thanks' : new RegExp('^(?:' + words('hello') + ')(?![\\p{L}])', 'u').test(text) ? 'hello' : 'ok';
  }
  /** The slide that words naming one whole slide name ("slide 4", "the last slide", "this slide", "de laatste dia", "la diapositive dix-sept", "the slide called Pricing"): { number, missing, name }; null when the words name more than a slide or no slide word ("the title of slide 3", "slides 3 to 5", "it"). `current`: the number of the open slide. */
  function aiSlideRef(words, slides, current) {
    const text = String(words || '').replace(/[\s.!?]+$/u, '').trim();
    const called = /(?<![\p{L}])(?:called|named|titled|with the title|met de (?:naam|titel)|genaamd|getiteld|die heet|intitulée|appelée|nommée|qui s['’]appelle)(?![\p{L}])/iu.exec(text);
    const head = (called ? text.slice(0, called.index) : text).trim();
    const place = '(?:current|open|huidige|open|last|first|final|closing|laatste|eerste|dernière|derniere|première|premiere|\\d{1,2}(?:st|nd|rd|th|e|de|ste|ème|eme)|' + Object.keys(AI_ORDINAL_WORDS).join('|') + ')\\s+';
    const ref = new RegExp('^(?:(?:the|this|that|de|deze|die|het|la|le|cette|cet|ce)\\s+|l[\'’]\\s*)?(?:' + place + ')?' + AI_SLIDE_WORD + '(?:' + AI_SLIDE_NUMBER + ')?(?:\\s+(?:actuelle|courante))?$', 'iu');
    if (!ref.test(head)) return null;
    const named = aiSlideOfRequest(text, slides);
    return named ? (named.range || named.list ? null : named) : { number: current || 0, missing: false };   // (no number: the open slide)
  }
  /** The place words of a move ("after slide 7", "to the end", "naar plaats 2", "avant la diapositive 1"): { after | before (a slide number), end, start, position }, or null. */
  function aiMoveWhere(word, rest, slides, current) {
    const how = String(word || '').toLowerCase().replace(/\s+/g, ' '), tail = String(rest || '').trim();
    if (/(?:end|bottom|einde|eind|fin)$/.test(how)) return { end: true };
    if (/(?:start|beginning|front|top|begin|début|debut)$/.test(how)) return { start: true };
    const number = /^(?:(?:slide|dia|diapositive|place|spot|position|positie|plaats|number|nummer|numéro|numero)\s*)?#?\s*(\d{1,3})$/iu.exec(tail);
    if (/(?:position|place|spot|number|plaats|positie)$/.test(how) || /^(?:to|naar|à|a)$/.test(how)) return number ? { position: Number(number[1]) } : null;
    const ref = aiSlideRef(tail, slides, current);
    if (!ref || ref.missing) return null;
    return /^(?:after|behind|below|na|achter|onder|après|apres|derrière|derriere)$/.test(how) ? { after: ref.number } : { before: ref.number };
  }
  /** Where a slide moved from `from` goes (`where`: aiMoveWhere) in a talk of `count` slides: { before (the number of the slide it goes in front of, 0: the end), position (its number after the move) }; null when it would stay where it is.
      `lastTalk`: the number of the last slide that is no backup slide; "to the end" puts a talk slide there, in front of the backup slides. */
  function aiMoveTarget(from, where, count, lastTalk = count) {
    if (!where || where.after === from || where.before === from) return null;
    const order = Array.from({ length: count }, (unused, at) => at + 1).filter(number => number !== from);
    const at = where.end ? (from <= lastTalk ? order.filter(number => number <= lastTalk).length : order.length) : where.start ? 0 : where.position ? Math.min(Math.max(where.position, 1), count) - 1 : where.after ? order.indexOf(where.after) + 1 : order.indexOf(where.before);
    if (at < 0 || (where.after && at === 0)) return null;
    if (at + 1 === from) return null;   // (it is there already)
    return { before: at < order.length ? order[at] : 0, position: at + 1 };
  }
  /** The layout a request asks a NEW slide to have and nothing more ("Add a timeline slide", "Insert a slide with a comparison layout", "Voeg een tijdlijndia toe", "Ajoute une diapositive comparaison"), as + New slide's search words, or '' (a new slide with words of its own is the model's: "Add a slide about pricing"). */
  function aiNewLayoutAsked(request) {
    const text = aiFixLayoutTypos(String(request || '').trim());
    if (aiIsQuestion(text)) return '';   // (the pattern below holds the verb: "Voeg een tijdlijndia toe" is one word aiAsksNewSlide does not read)
    const noun = '(' + AI_LAYOUT_NOUNS + ')', place = '(?:\\s+(?:at\\s+the\\s+end|here|after\\s+(?:this(?:\\s+one|\\s+slide)?|slide\\s+\\d{1,3})|aan\\s+het\\s+einde|hier|na\\s+(?:deze(?:\\s+dia)?|dia\\s+\\d{1,3})|à\\s+la\\s+fin|ici|après\\s+(?:celle-ci|cette\\s+diapositive|la\\s+diapositive\\s+\\d{1,3})))?';
    const found = new RegExp('^\\W*(?:please\\s+)?(?:add|insert|create|make|voeg|maak|ajoute[rz]?|insère|insere[rz]?|crée|cree[rz]?)' + place + '\\s+(?:me\\s+)?(?:a|an|one|een|une?)\\s+(?:new\\s+|nieuwe\\s+|nouvelle\\s+|extra\\s+|other\\s+)?' +
      '(?:' + noun + '[-\\s]?(?:slide|dia)|(?:slide|dia|diapositive|diapo)\\s+(?:(?:with|using)\\s+(?:a|an|the)\\s+|met\\s+(?:een|de)\\s+|avec\\s+(?:une?|la|le)\\s+|de\\s+|en\\s+)?' + noun + '(?:\\s+(?:layout|lay-out|indeling|mise\\s+en\\s+page))?)' + place + '(?:\\s+(?:toe|in))?' + place + '\\W*$', 'iu').exec(text);
    return found ? (found[1] || found[2]).replace(/\s+/g, ' ').toLowerCase() : '';
  }
  /** True when a request asks to proofread ("Proofread this slide", "Fix the typos", "Check the spelling", "Controleer de spelling", "Verbeter de spelfouten", "Corrige les fautes", "Relis cette diapositive"): only mistakes change, and no change is a fine answer. */
  function aiProofreadAsked(request) {
    const text = String(request || '');
    return !aiIsQuestion(text) && /(?<![\p{L}])(?:proof-?read\p{L}*|spell[-\s]?check\p{L}*|(?:check|fix|correct)\s+(?:the\s+|my\s+|any\s+)?(?:spelling|grammar|typos?|mistakes|errors)|spelfouten|taalfouten|tikfouten|typfouten|(?:controleer|verbeter|check)\s+(?:de\s+)?(?:spelling|grammatica|fouten|spelfouten|taalfouten)|nakijken\s+op\s+fouten|relis\p{L}*|relire|corrige[rz]?\s+(?:les\s+)?(?:fautes|erreurs|coquilles)|fautes\s+d['’]orthographe|vérifie[rz]?\s+(?:l['’]\s*)?orthographe|verifie[rz]?\s+(?:l['’]\s*)?orthographe)(?![\p{L}])/iu.test(text);
  }
  /** The verbs of each plain command, in English, Dutch and French ("show … again" and "sla … over" are patterns of their own in aiPlainCommand). */
  const AI_COMMAND_VERBS = {
    delete: 'delete|remove|verwijder|wis|supprime[rz]?|efface[rz]?',
    hide: 'hide|skip|verberg|verstop|masque[rz]?|cache[rz]?|saute[rz]?',
    show: 'unhide|unskip|réaffiche[rz]?|reaffiche[rz]?',
    duplicate: 'duplicate|copy|clone|dupliceer|kopieer|kopiëer|duplique[rz]?|copie[rz]?',
    goto: 'go\\s+to|goto|jump\\s+to|open|show(?:\\s+me)?|ga\\s+naar|spring\\s+naar|toon(?:\\s+me)?|va\\s+(?:à|a)|aller\\s+(?:à|a)|ouvre[rz]?|affiche[rz]?|montre(?:-moi)?',
  };
  /** A plain command (round 255): { kind ('delete', 'hide', 'show', 'duplicate', 'goto', 'move', 'newLayout'), slide (its number), missing, where (a move: aiMoveWhere), layout (a new slide's search words) }, or null when the request needs the model. `slides`: [{ name, title, backup }]; `current`: the number of the open slide. */
  function aiPlainCommand(request, slides, current) {
    const text = String(request || '').trim(), list = slides || [];
    if (!text || aiIsQuestion(text)) return null;
    const lead = '^\\W*(?:(?:please|pls|graag|svp|can\\s+you|could\\s+you|kun\\s+je|kan\\s+je|wil\\s+je|peux-tu|pouvez-vous)\\s+)?', tail = '(?:\\s+(?:in|from|during|uit|tijdens)\\s+(?:the|my|de|het)\\s+(?:talk|presentation|show|deck|presentatie))?(?:\\s+(?:please|graag|svp|alsjeblieft|s[\'’]il\\s+(?:te|vous)\\s+pla[iî]t))?[\\s.!?]*$';
    const layout = aiNewLayoutAsked(text);
    if (layout) return { kind: 'newLayout', layout, slide: 0, missing: false };
    const ref = words => aiSlideRef(words, list, current);
    const made = (kind, found, extra) => (found ? Object.assign({ kind, slide: found.number, missing: !!found.missing, missingName: found.name || '' }, extra || {}) : null);
    const again = new RegExp(lead + '(?:show|toon|affiche[rz]?|montre[rz]?|put)\\s+(.+?)\\s+(?:again|back(?:\\s+in)?|weer|opnieuw|terug|à\\s+nouveau|de\\s+nouveau)' + tail, 'iu').exec(text);
    if (again && ref(again[1])) return made('show', ref(again[1]));
    const skip = new RegExp(lead + 'sla\\s+(.+?)\\s+over' + tail, 'iu').exec(text);
    if (skip && ref(skip[1])) return made('hide', ref(skip[1]));
    const move = new RegExp(lead + '(?:move|put|verplaats|zet|déplace[rz]?|deplace[rz]?|mets|mettre)\\s+(.+?)\\s+(after|behind|below|before|above|to\\s+(?:the\\s+)?(?:end|bottom|start|beginning|front|top)|to\\s+(?:position|place|spot|number)|to|na|achter|onder|voor|boven|naar\\s+(?:het\\s+)?(?:einde|eind|begin|start)|naar\\s+(?:plaats|positie)|naar|après|apres|derrière|derriere|avant|à\\s+la\\s+fin|a\\s+la\\s+fin|au\\s+(?:début|debut)|en\\s+(?:position|place)|à\\s+la\\s+(?:position|place)|à|a)(?:\\s+(.+?))?' + tail, 'iu').exec(text);
    if (move && ref(move[1])) {
      const what = ref(move[1]), where = aiMoveWhere(move[2], move[3], list, current);
      if (where || what.missing) return made('move', what, { where });
    }
    for (const kind of Object.keys(AI_COMMAND_VERBS)) {
      const found = new RegExp(lead + '(?:' + AI_COMMAND_VERBS[kind] + ')\\s+(.+?)' + tail, 'iu').exec(text);
      if (!found || !ref(found[1])) continue;
      if (kind === 'delete' && !aiAsksDelete(text)) continue;   // (aiAsksDelete's rule: only a whole slide is deleted)
      return made(kind, ref(found[1]));
    }
    return null;
  }

  /* ---- Running a plain command ---- */
  const aiCommands = {
    /** Runs the plain command of `route` (route.command) in the editor: one undo step, said in the panel's status line with an Undo button; nothing is asked of the model. */
    run(route, run) {
      toastGate.quiet = true; toastGate.last = '';   // (E7, round 257: the panel's status line and Undo say it; no second message over the slide)
      try { this.runCommand(route, run); } finally { toastGate.quiet = false; }
    },
    /** The work of run. */
    runCommand(route, run) {
      const command = route.command, scenes = editor.modelScenes(), scene = scenes[command.slide - 1] || editor.selected;
      const before = { length: editor.history.length, last: editor.history[editor.history.length - 1] };   // (done offers Undo only when this command added a step)
      const number = scenes.indexOf(scene) + 1, title = () => editorLanguages.headingOf(scene) || editorLanguages.titleOf(scene) || scene.getAttribute('data-name');
      if (command.kind === 'newLayout') return this.newSlide(command, route, run);
      if (!scene) return;
      if (command.kind === 'goto') { editor.select(scene); run.say(ui('ai.slideOpened', { number, title: title() })); return; }
      if (command.kind === 'delete') {
        if (scenes.length < 2) { run.say(ui('editor.lastSlideStays')); return; }
        const name = title();
        editor.slidePicks = null; editor.select(scene); editor.deleteSlide();
        this.done(run, ui('ai.cmdDeleted', { number, title: name }), before);
        return;
      }
      if (command.kind === 'hide' || command.kind === 'show') {
        const hide = command.kind === 'hide';
        if (scene.hasAttribute('data-skip') === hide) { editor.select(scene); run.say(ui(hide ? 'ai.cmdHiddenAlready' : 'ai.cmdShownAlready', { number, title: title() })); return; }
        const label = editor.nextLabel;
        editor.nextLabel = ui(hide ? 'editor.slideSkip' : 'ai.historyShowSlide');
        try { editor.edit(() => scene.toggleAttribute('data-skip', hide), { node: scene }); } finally { editor.nextLabel = label; }
        editor.select(scene); editor.renderAll();
        this.done(run, ui(hide ? 'ai.cmdHidden' : 'ai.cmdShown', { number, title: title() }), before);
        return;
      }
      if (command.kind === 'duplicate') {
        editor.slidePicks = null; editor.select(scene); editor.duplicateSlide(false);
        this.done(run, ui('ai.cmdDuplicated', { number, copy: editor.modelScenes().indexOf(editor.selected) + 1 }), before);
        return;
      }
      if (command.kind === 'move') {
        const target = aiMoveTarget(number, command.where, scenes.length, scenes.reduce((last, each, at) => (each.hasAttribute('data-backup') ? last : at + 1), 0) || scenes.length);
        if (!target) { editor.select(scene); run.say(ui(command.where ? 'ai.cmdNoMove' : 'ai.cmdMoveWhere', { number })); return; }
        editor.moveSlide(scene, target.before ? scenes[target.before - 1] : null);
        editor.select(scene);
        this.done(run, ui('ai.cmdMoved', { number, position: editor.modelScenes().indexOf(scene) + 1, title: title() }), before);
      }
    },
    /** A new slide of a layout: + New slide opens with the layout searched for, at the place the request names (the end, after slide N, or after the open slide). */
    newSlide(command, route, run) {
      const scenes = editor.modelScenes(), place = route.place || aiNewSlidePlace(run.request) || null;
      const talk = scenes.filter(scene => !scene.hasAttribute('data-backup')), after = !place || place.here ? editor.selected : place.end ? talk[talk.length - 1] || scenes[scenes.length - 1] : scenes[place.after - 1] || editor.selected;
      editor.openTemplateDialog(false);
      editor.addGap = { after, newChapter: false };   // (after the window opened: opening it ends an older gap)
      const input = editor.element && editor.element.querySelector('.editor-dialog .layout-find');
      if (input) { input.value = command.layout; input.dispatchEvent(new Event('input', { bubbles: true })); input.focus({ preventScroll: true }); }
      run.say(ui('ai.newLayoutSearched', { layout: command.layout, number: scenes.indexOf(after) + 1 }));
    },
    /** Says what a command did in the status line, with an Undo button that takes back exactly that step (and says so); `before` ({ length, last }: the history before the command): no Undo when the command added no step. */
    done(run, text, before) {
      const step = editor.history[editor.history.length - 1], log = aiAssistant.panel && aiAssistant.panel.querySelector('.ai-log');
      const changed = !!step && !(before && editor.history.length <= before.length && step === before.last);
      run.say(changed ? text : toastGate.last ? ui('ai.cmdNothingWhy', { reason: toastGate.last }) : ui('ai.cmdNothing'));   // (a refusal toast was held back: nothing changed, and it says why)
      if (!log || !changed) return;
      const ask = aiAssistant.panel.querySelector('textarea');
      if (ask && ask.value) { ask.value = ''; ask.dispatchEvent(new Event('input', { bubbles: true })); }   // (E1, round 257: a command that changed slides is done: a second Enter must not run it again on another slide)
      const line = document.createElement('li');
      line.className = 'ai-command-done';
      line.innerHTML = '<span></span> <button type="button" data-ai-command-undo>' + escapeHtml(ui('editor.undo')) + '</button>';
      line.querySelector('span').textContent = text;
      line.querySelector('button').addEventListener('click', event => {
        if (editor.history[editor.history.length - 1] !== step) { showToast(ui('ai.cmdUndoLater')); return; }
        editor.undo();
        event.currentTarget.remove();
        line.querySelector('span').textContent = ui('ai.cmdUndone', { text });
        aiAssistant.panel.querySelector('textarea').focus({ preventScroll: true });   // (the button went: the keyboard goes to the ask field)
      });
      log.appendChild(line);
    },
  };
