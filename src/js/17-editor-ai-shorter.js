//@ Section 17: aiShorter (round 251), "Make it N minutes shorter" and "fit in N minutes" in the AI assistant: the plan is worked out, never asked of the model (the chapters marked "can be left out" first, then every slide left scaled to hit the target exactly), shown as a before and after strip with one line, and Apply makes or updates a talk version with its own planned times ("times" in data-routes; the slides' data-estimate stay) as one undo step (no slide is deleted).
//@ uses: aiTotalSeconds, aiScaleTimes, aiAssistant, editor, editorRoutes, editorLanguages, talkRoutes, formatMinutesSeconds, slideWordsHtml, escapeHtml, ui, showToast, timePlan (from 17-editor-ai-requests, 17-editor-ai-assistant-panel, 17-editor-core-editor, 17-editor-routes, 17-editor-languages, 10-talk-routes, 03-helpers, 04b-languages, 04-texts, 03c-interface, 10-timer)
//@ where: editor-only
  /* ---- A shorter talk (pure helpers, unit-tested in tests/ai-251.test.mjs) ---- */
  /** What a request asks of the talk's length (English, Dutch, French, German): { by: seconds } for "10 minutes shorter", "5 minuten korter", "plus court de 5 minutes", "shorten it by 10 min";
      { fit: seconds } for "fit in 10 minutes", "laat het passen in 10 minuten", "fais-la tenir en 10 minutes" (round 255: { fit, version: true } for "a 5-minute version", "een versie van 5 minuten", "une version de 5 minutes"); null for anything else, and for one slide ("make this slide 10 seconds shorter"). */
  function aiShorterAsk(request) {
    const text = String(request || '');
    if (/(?<![\p{L}])(?:this|that|the current|deze|dit|die|cette|ce|diese|dieser)\s+(?:slide|dia|diapositive|diapo|folie)(?![\p{L}])/iu.test(text)) return null;
    if (/(?<![\p{L}])(?:notes?|notities|notitie|notizen|titles?|titel|titels|titre|titres)(?![\p{L}])/iu.test(text)) return null;   // (round 252: "make the notes 30 seconds shorter" is about the notes, not the talk)
    const amount = '\\d+(?:[.,]\\d+)?\\s*-?\\s*(?:minutes?|minuten|minuut|mins?\\.?|seconds?|seconden|secondes?|secs?|sekunden|hours?|uur|heures?|stunden?)(?![\\p{L}])';
    const shorter = '(?:shorter|korter|kürzer|kuerzer|less|minder|plus courte?s?|moins longue?s?|de moins|en moins|weniger)(?![\\p{L}])';
    const by = new RegExp(amount + '\\s+(?:\\p{L}+\\s+)?' + shorter, 'iu').exec(text) ||
      new RegExp('(?<![\\p{L}])' + shorter + '\\s+(?:\\p{L}+\\s+){0,2}?(?:by|de|met|um|van)\\s+' + amount, 'iu').exec(text) ||
      new RegExp('(?<![\\p{L}])(?:shorten|cut|trim|inkorten|verkort\\p{L}*|raccourci\\p{L}*|kürze\\p{L}*|kuerze\\p{L}*)(?:-\\p{L}+)?\\s+(?:[\\p{L}’\'-]+\\s+){0,4}?(?:by|de|met|um)\\s+' + amount, 'iu').exec(text);
    const fitWord = '(?:to|in|into|under|within|naar|tot|binnen|onder|en|à|dans|op|auf|sur)';
    const cut = by ? null : new RegExp('(?<![\\p{L}])(?:cut|trim|save|drop|lose|shave|haal|neem|spaar|bespaar|win|enlève|enleve|enlevez|retire|retirez|gagne|gagnez|gagner|spare|streiche)(?:-\\p{L}+)?\\s+(?:(?!' + fitWord + '\\s)[\\p{L}’\'-]+\\s+){0,3}?' + amount, 'iu').exec(text);   // (round 252: "Cut 5 minutes", "Haal er 5 minuten af", "Enlève 5 minutes")
    const found = by || cut;
    if (found) return aiTotalSeconds(found[0]) > 0 ? { by: aiTotalSeconds(found[0]) } : null;
    const version = new RegExp('(?:' + amount + '[-\\s]*(?:long\\s+|lange\\s+)?(?:talk\\s+|short\\s+)?(?:version|versie|cut)|(?<![\\p{L}])(?:version|versie)\\s+(?:courte\\s+|korte\\s+)?(?:of|in|at|van|de|en|d[\'’]une?\\s+durée\\s+de|that\\s+(?:lasts|takes))\\s+' + amount + '|\\d+(?:[.,]\\d+)?\\s*-?\\s*(?:minuten|min)-?versie)', 'iu').exec(text);   // (round 255: "a 5-minute version", "a version of 5 minutes", "een versie van 5 minuten", "een 5-minutenversie", "une version de 5 minutes")
    if (version) return aiTotalSeconds(version[0].replace(/versie$/i, ' versie')) > 0 ? { fit: aiTotalSeconds(version[0].replace(/versie$/i, ' versie')), version: true } : null;
    const have = new RegExp('(?<![\\p{L}])(?:only\\s+have|have\\s+only|i[\'’]ve\\s+(?:only|just)|j[\'’]ai\\s+(?:seulement|juste|uniquement)|we\\s+have|i\\s+have|i\\s+only\\s+have|heb\\s+(?:maar|slechts|nog\\s+maar)|hebben\\s+(?:maar|slechts)|n[\'’]ai\\s+que|n[\'’]avons\\s+que|n[\'’]a\\s+que|habe\\s+nur)\\s+(?:(?:only|just|maar|slechts|plus)\\s+)?' + amount, 'iu').exec(text);   // (round 252: "I only have 10 minutes", "Ik heb maar 10 minuten", "Je n'ai que 10 minutes")
    if (have) return aiTotalSeconds(have[0]) > 0 ? { fit: aiTotalSeconds(have[0]) } : null;
    const fit = new RegExp('(?<![\\p{L}])(?:fit|fits|squeeze|get|bring|cut|trim|reduce|shorten|verkort\\p{L}*|inkort\\p{L}*|raccourci\\p{L}*|kürze\\p{L}*|past|passen|krijg|breng|tenir|tienne|tient|rentrer|ramène|ramener|réduis|reduis|adapte[rz]?|ajuste[rz]?|pas(?=\\s(?:[\\p{L}’\'-]+\\s+){0,4}?aan(?![\\p{L}])))(?:-\\p{L}+)?\\s+(?:[\\p{L}’\'-]+\\s+){0,4}?(?:in(?:to)?|within|under|binnen|onder|en|dans|à|tot|naar|op|auf|to)\\s+' + amount, 'iu').exec(text);
    if (fit && aiTotalSeconds(fit[0]) > 0) return { fit: aiTotalSeconds(fit[0]) };
    const make = new RegExp('(?<![\\p{L}])(?:make|maak|rends|fais)\\s+(?:my|the|this|our|mijn|de|het|onze|ma|la|notre|cette)\\s+(?:talk|presentation|deck|lecture|pitch|presentatie|lezing|pr[ée]sentation|expos[ée])\\s+(?:only\\s+|just\\s+|maar\\s+|seulement\\s+)?' + amount + '(?!\\s+(?:longer|langer|plus\\s+longue?|de\\s+plus|en\\s+plus|more|meer|extra)(?![\\p{L}]))', 'iu').exec(text);   // (round 308: "make my talk 5 minutes", "maak mijn presentatie 10 minuten"; "5 minutes longer" is not a 5-minute talk, "20 minutes long" is)
    return make && aiTotalSeconds(make[0]) > 0 ? { fit: aiTotalSeconds(make[0]) } : null;
  }
  /** Round 308: true for "make my talk shorter", "shorten the presentation", "maak mijn presentatie korter", "kun je mijn presentatie korter maken", "raccourcir ma présentation" with no length said: Fit my talk does it, no model. */
  function aiTalkShorterAsked(request) {
    const talk = '(?:my|the|this|our|mijn|de|het|onze|ma|la|notre|cette)\\s+(?:talk|presentation|deck|lecture|pitch|presentatie|lezing|pr[ée]sentation|expos[ée])';
    return new RegExp('^\\W*(?:please\\s+|graag\\s+|(?:can|could)\\s+you\\s+|k(?:un|an|unt)\\s+(?:je|u)\\s+|peux-tu\\s+|pouvez-vous\\s+)?(?:(?:make|get|maak|rends)\\s+' + talk + '\\s+(?:a\\s+bit\\s+|much\\s+|wat\\s+|veel\\s+|un\\s+peu\\s+)?(?:shorter|korter|plus\\s+courte?)|(?:shorten|cut\\s+down|verkort|raccourci[rs]?)\\s+' + talk + '|' + talk.replace('(?:my|', '(?:') + '\\s+(?:inkorten|verkorten|(?:wat\\s+|veel\\s+)?korter\\s+maken))(?:\\s+(?:please|graag|svp|alsjeblieft))?\\W*$', 'iu').test(String(request || '').trim());
  }
  /** The plan for a talk of `target` seconds: `chapters` [{ title, key, optional, slides: [{ name, seconds }] }] in talk order. The chapters marked "can be left out" go first: the set that saves the most
      without going under the target (later chapters first when level); then the planned times of every slide left are scaled to add up to the target exactly (aiScaleTimes).
      Gives { total, target, cuts: [{ title, key, seconds }], kept: [{ name, seconds }], saved, percent (the change of the rest, -38), exact }. */
  function aiShorterPlan(chapters, target) {
    const sum = list => list.reduce((all, item) => all + item.seconds, 0);
    const sized = chapters.map(chapter => Object.assign({}, chapter, { seconds: sum(chapter.slides) }));
    const total = sum(sized), excess = total - target;
    const best = new Map([[0, []]]);   // (seconds saved -> the optional chapters that save them, never more than the excess)
    if (excess > 0) sized.filter(chapter => chapter.optional && chapter.seconds > 0).reverse().forEach(chapter => Array.from(best.keys()).forEach(saved => { const next = saved + chapter.seconds; if (next <= excess && !best.has(next)) best.set(next, best.get(saved).concat([chapter])); }));
    const saved = Math.max(...best.keys()), cuts = best.get(saved).sort((x, y) => sized.indexOf(x) - sized.indexOf(y));
    const left = [].concat(...sized.filter(chapter => !cuts.includes(chapter)).map(chapter => chapter.slides.map(slide => ({ name: slide.name, seconds: slide.seconds }))));
    const kept = excess > 0 ? aiScaleTimes(left, target) : left, after = sum(kept);
    return { total, target, cuts: cuts.map(chapter => ({ title: chapter.title, key: chapter.key, seconds: chapter.seconds })), kept, saved, percent: total - saved ? Math.round((after - (total - saved)) / (total - saved) * 100) : 0, exact: after === target };
  }
  /** The name of a talk version of `seconds` ("5 min", "4:30 min"). */
  function aiShorterName(seconds) { return ui('ai.shorterName', { time: seconds % 60 ? formatMinutesSeconds(seconds) : String(seconds / 60) }); }

  const aiShorter = {
    plan: null,   // the plan shown in the panel, until Apply or the next question
    /** The chapters of the talk as the plan reads them (the slides presented, not backup or skipped ones; editorRoutes.chapters). */
    chapters() {
      const optional = editorRoutes.optionalKeys();
      return editorRoutes.chapters().map(chapter => ({ title: chapter.title, key: editorRoutes.chapterKey(chapter), optional: optional.has(editorRoutes.chapterKey(chapter)), slides: chapter.scenes.map(scene => ({ name: scene.getAttribute('data-name'), seconds: editorRoutes.secondsOf(scene) })) }));
    },
    /** The seconds the talk takes now: the planned times of the slides presented (0 when none is planned). */
    total() { return this.chapters().reduce((all, chapter) => all + chapter.slides.reduce((sum, slide) => sum + slide.seconds, 0), 0); },
    /** The talk version that has this length already (within a second), or null. */
    versionOf(seconds) { return editorRoutes.routes().find(route => route.minutes && Math.abs(route.minutes * 60 - seconds) < 1) || null; },
    /** The plan for a talk of `target` seconds (round 255): a talk version of that length keeps its own slides, only their planned times change (scaled to the target: no chapter is left out of it); else aiShorterPlan over `chapters`. Gives the plan, with `version` (its id) and `same` (it has this length already) for a version. */
    planFor(target, chapters) {
      const version = this.versionOf(target);
      if (!version || !Array.isArray(version.slides) || !version.slides.length) return aiShorterPlan(chapters, target);
      const own = new Set(version.slides), times = version.times || {}, sum = list => list.reduce((all, item) => all + item.seconds, 0);
      const slides = [].concat(...chapters.map(chapter => chapter.slides)).filter(slide => own.has(slide.name)).map(slide => ({ name: slide.name, seconds: Number(times[slide.name]) > 0 ? Number(times[slide.name]) : slide.seconds }));
      const total = sum(slides), kept = total === target ? slides : aiScaleTimes(slides, target), after = sum(kept);
      return { total, target, cuts: [], kept, saved: 0, percent: total ? Math.round((after - total) / total * 100) : 0, exact: !!slides.length && after === target, version: version.id, same: !!slides.length && total === target };
    },
    /** The slides and times a plan was made from. */
    printOf(chapters) { return JSON.stringify(chapters.map(chapter => chapter.slides.map(slide => [slide.name, slide.seconds]))); },
    /** Works the plan out for `ask` ({ by } or { fit }) and shows it in the panel, or says why there is none. */
    propose(ask, run) {
      const chapters = this.chapters(), total = chapters.reduce((all, chapter) => all + chapter.slides.reduce((sum, slide) => sum + slide.seconds, 0), 0);
      this.plan = null;
      if (!total) { run.say(ui('ai.shorterNoTimes')); return; }
      const target = Math.round(ask.by ? total - ask.by : ask.fit), count = chapters.reduce((all, chapter) => all + chapter.slides.length, 0);
      if (target >= total) { run.say(ui('ai.shorterFits', { total: formatMinutesSeconds(total), target: formatMinutesSeconds(target) })); return; }
      const plan = target > 0 ? this.planFor(target, chapters) : null;
      if (plan && plan.same) { this.draw(plan, chapters, run); run.say(ui('ai.shorterVersionSame', { name: this.versionOf(target).name, time: formatMinutesSeconds(target) })); return; }   // (round 255: that version exists and has this length: said, with Show me)
      if (!plan || !plan.exact) { run.say(ui('ai.shorterTooShort', { total: formatMinutesSeconds(total), target: formatMinutesSeconds(Math.max(0, target)), count })); return; }
      this.plan = plan;
      plan.print = this.printOf(chapters);
      this.draw(plan, chapters, run);
      run.say(ui('ai.shorterReady', { time: formatMinutesSeconds(target) }));
    },
    /** The plan as markup: the line ("15:00 → 5:00: leave out Race (2:10), the rest −38%") and the strip before and after (cut chapters hatched). Round 252: shared with Fit my talk (17-editor-fit-talk). */
    planHtml(plan, chapters) {
      const lang = editorLanguages.originalCode(), time = formatMinutesSeconds;
      const fill = (key, values, html) => escapeHtml(ui(key, values)).replace(/\{(\w+)\}/g, (whole, part) => (html && part in html ? html[part] : whole));
      const cuts = plan.cuts.map(cut => slideWordsHtml(cut.title, lang) + ' (' + time(cut.seconds) + ')'), percent = (plan.percent < 0 ? '−' : '+') + Math.abs(plan.percent);
      const list = cuts.length > 1 ? cuts.slice(0, -1).join(', ') + ' ' + escapeHtml(ui('ai.shorterAnd')) + ' ' + cuts[cuts.length - 1] : cuts.join('');
      const line = fill(cuts.length ? 'ai.shorterLine' : 'ai.shorterLineAll', { from: time(plan.total), to: time(plan.target), percent }, { cuts: list });
      const newTime = new Map(plan.kept.map(item => [item.name, item.seconds]));
      const segment = (seconds, cut, title) => '<span class="ai-shorter-part' + (cut ? ' is-cut' : '') + '" style="flex-grow:' + seconds + '" title="' + escapeHtml(title) + '"></span>';
      const before = chapters.map(chapter => segment(chapter.slides.reduce((sum, slide) => sum + slide.seconds, 0), plan.cuts.some(cut => cut.key === chapter.key), chapter.title)).join('');
      const after = chapters.filter(chapter => !plan.cuts.some(cut => cut.key === chapter.key)).map(chapter => segment(chapter.slides.reduce((sum, slide) => sum + (newTime.get(slide.name) || 0), 0), false, chapter.title)).join('') + '<span class="ai-shorter-part is-saved" style="flex-grow:' + (plan.total - plan.target) + '"></span>';
      return '<p class="ai-shorter-line">' + line + '</p><div class="ai-shorter-strip" aria-hidden="true">' +
        '<span class="ai-shorter-label">' + escapeHtml(ui('ai.shorterBefore')) + '</span><span class="ai-shorter-bar">' + before + '</span>' +
        '<span class="ai-shorter-label">' + escapeHtml(ui('ai.shorterAfter')) + '</span><span class="ai-shorter-bar">' + after + '</span></div>';
    },
    /** The plan in the panel: its line and strip (planHtml), and Apply. */
    draw(plan, chapters, run) {
      const version = this.versionOf(plan.target), name = version ? version.name : aiShorterName(plan.target);
      const box = document.createElement('li');
      box.className = 'ai-shorter';
      box.lang = 'en';
      box.dataset.version = version ? version.id : '';
      box.innerHTML = this.planHtml(plan, chapters) +
        (version && !plan.version ? '<p class="editor-note">' + escapeHtml(ui('ai.shorterExists', { name })) + '</p>' : '') +
        (plan.version ? '<p class="editor-note">' + escapeHtml(ui('ai.shorterVersionKeeps', { name, count: plan.kept.length })) + '</p>' : '') +
        (plan.same ? '' : '<p class="editor-note">' + escapeHtml(ui('ai.shorterNote', { name })) + '</p>') +
        '<div class="ai-shorter-buttons">' + (plan.same ? '' : '<button type="button" class="is-primary" data-ai-shorter="apply">' + escapeHtml(ui(version ? 'ai.shorterUpdate' : 'ai.shorterApply', { name })) + '</button>') +
        (version ? '<button type="button" data-ai-shorter="show">' + escapeHtml(ui('ai.shorterShow', { name })) + '</button>' : '') + '</div>';
      box.addEventListener('click', event => {
        const button = event.target.closest('[data-ai-shorter]');
        if (button && button.dataset.aiShorter === 'apply') this.apply(box, run);
        else if (button) this.show(box.dataset.version);
      });
      aiAssistant.panel.querySelector('.ai-log').appendChild(box);
    },
    /** Apply: the plan made a talk version (applyPlan), then the panel's row offers Show me. */
    apply(box, run) {
      const plan = this.plan;
      if (!plan) return;
      if (plan.print !== this.printOf(this.chapters())) { this.plan = null; box.remove(); run.say(ui('ai.shorterStale')); return; }   // (a slide renamed, deleted or retimed since: the plan would miss it)
      const target = this.applyPlan(plan), names = plan.kept.map(item => item.name);
      this.plan = null;
      const made = ui('ai.shorterMade', { name: target.name, count: names.length, time: formatMinutesSeconds(plan.target) });
      const buttons = box.querySelector('.ai-shorter-buttons'), had = buttons.contains(document.activeElement);
      box.dataset.version = target.id;
      buttons.innerHTML = '<button type="button" data-ai-shorter="show">' + escapeHtml(ui('ai.shorterShow', { name: target.name })) + '</button>';
      if (had) buttons.querySelector('button').focus({ preventScroll: true });   // (Apply went away: the keyboard goes to Show me)
      if (aiAssistant.isOpen()) run.say(made); else showToast(made);
    },
    /** The talk version of `plan` (made, or the one of that length updated: round 255, its own slides kept when the plan was made from it) with the planned times of its slides as ONE undo step; the slides' own times and the other versions stay; no slide is deleted. Gives the version. */
    applyPlan(plan, history = 'ai.shorterHistory') {
      const routes = editorRoutes.routes(), minutes = Math.round(plan.target / 60 * 100) / 100, planned = plan.kept.map(item => item.name);
      let target = routes.find(route => route.minutes && Math.abs(route.minutes * 60 - plan.target) < 1) || null;
      const names = editorRoutes.withUnplanned(target, planned);   // (hidden and backup slides of the version are no part of the plan: they stay)
      if (target && plan.version === target.id) Object.assign(target, { minutes });   // (round 255: a plan made from the version itself: its own slides stay, only their times change)
      else if (target && target.order) {   // (a version with an order of its own keeps it; slides it did not have go where they fall in the file)
        const kept = new Set(names), list = target.slides.filter((name, at) => kept.has(name) && target.slides.indexOf(name) === at);
        names.filter(name => !list.includes(name)).forEach(name => list.splice(editorRoutes.placeFor({ order: true, slides: list }, name), 0, name));
        Object.assign(target, { slides: list, minutes });
      } else if (target) Object.assign(target, { slides: names, order: false, minutes });
      else {
        let name = aiShorterName(plan.target), count = 1;
        while (routes.some(route => route.name.toLowerCase() === name.toLowerCase())) name = ui('ai.shorterNameAgain', { name: aiShorterName(plan.target), number: ++count });
        target = { id: talkRoutes.makeId(name, new Set(routes.map(route => route.id.toLowerCase()))), name, slides: names, order: false, minutes };
        routes.push(target);
      }
      const unplannedTimes = Object.entries(target.times || {}).filter(([name]) => target.slides.includes(name));   // (a hidden slide of the version keeps its time there)
      target.times = Object.fromEntries(unplannedTimes.concat(plan.kept.map(item => [item.name, item.seconds])));   // (the version's own times: the slides' data-estimate, so the full talk and the other versions, stay as they were)
      editor.nextLabel = ui(history, { name: target.name });
      try { editor.edit(() => editorRoutes.write(routes)); } finally { editor.nextLabel = null; }
      timePlan.forgetVersionTimes(target.id, planned);   // (round 252: this browser's older times of the version give way to the file's, also after Undo)
      return target;
    },
    /** Show me: the Talk versions window at the version `id`. */
    show(id) {
      editorRoutes.selected = id;
      editorRoutes.open();
    },
  };
