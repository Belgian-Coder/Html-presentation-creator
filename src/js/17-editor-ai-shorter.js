//@ Section 17: aiShorter (round 251), "Make it N minutes shorter" and "fit in N minutes" in the AI assistant: the plan is worked out, never asked of the model (the chapters marked "can be left out" first, then every slide left scaled to hit the target exactly), shown as a before and after strip with one line, and Apply makes or updates a talk version with the new planned times as one undo step (no slide is deleted).
//@ uses: aiTotalSeconds, aiScaleTimes, aiAssistant, editor, editorRoutes, editorLanguages, talkRoutes, formatMinutesSeconds, slideWordsHtml, escapeHtml, ui, showToast (from 17-editor-ai-requests, 17-editor-ai-assistant-panel, 17-editor-core-editor, 17-editor-routes, 17-editor-languages, 10-talk-routes, 03-helpers, 04b-languages, 04-texts, 03c-interface)
//@ where: editor-only
  /* ---- A shorter talk (pure helpers, unit-tested in tests/ai-251.test.mjs) ---- */
  /** What a request asks of the talk's length (English, Dutch, French, German): { by: seconds } for "10 minutes shorter", "5 minuten korter", "plus court de 5 minutes", "shorten it by 10 min";
      { fit: seconds } for "fit in 10 minutes", "laat het passen in 10 minuten", "fais-la tenir en 10 minutes"; null for anything else, and for one slide ("make this slide 10 seconds shorter"). */
  function aiShorterAsk(request) {
    const text = String(request || '');
    if (/(?<![\p{L}])(?:this|that|the current|deze|dit|die|cette|ce|diese|dieser)\s+(?:slide|dia|diapositive|diapo|folie)(?![\p{L}])/iu.test(text)) return null;
    const amount = '\\d+(?:[.,]\\d+)?\\s*-?\\s*(?:minutes?|minuten|minuut|mins?\\.?|seconds?|seconden|secondes?|secs?|sekunden|hours?|uur|heures?|stunden?)(?![\\p{L}])';
    const shorter = '(?:shorter|korter|kürzer|kuerzer|less|minder|plus courte?s?|moins longue?s?|de moins|en moins|weniger)(?![\\p{L}])';
    const by = new RegExp(amount + '\\s+(?:\\p{L}+\\s+)?' + shorter, 'iu').exec(text) ||
      new RegExp('(?<![\\p{L}])' + shorter + '\\s+(?:\\p{L}+\\s+){0,2}?(?:by|de|met|um|van)\\s+' + amount, 'iu').exec(text) ||
      new RegExp('(?<![\\p{L}])(?:shorten|cut|trim|inkorten|verkort\\p{L}*|raccourci\\p{L}*|kürze\\p{L}*|kuerze\\p{L}*)(?:-\\p{L}+)?\\s+(?:[\\p{L}’\'-]+\\s+){0,4}?(?:by|de|met|um)\\s+' + amount, 'iu').exec(text);
    if (by) return aiTotalSeconds(by[0]) > 0 ? { by: aiTotalSeconds(by[0]) } : null;
    const fit = new RegExp('(?<![\\p{L}])(?:fit|fits|squeeze|get|bring|cut|trim|reduce|past|passen|krijg|breng|tenir|tienne|tient|rentrer|ramène|ramener|réduis|reduis)(?:-\\p{L}+)?\\s+(?:[\\p{L}’\'-]+\\s+){0,4}?(?:in(?:to)?|within|under|binnen|onder|en|dans|à|tot|naar|op|auf|to)\\s+' + amount, 'iu').exec(text);
    return fit && aiTotalSeconds(fit[0]) > 0 ? { fit: aiTotalSeconds(fit[0]) } : null;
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
    /** The talk version that has this length already (within a second), or null. */
    versionOf(seconds) { return editorRoutes.routes().find(route => route.minutes && Math.abs(route.minutes * 60 - seconds) < 1) || null; },
    /** Works the plan out for `ask` ({ by } or { fit }) and shows it in the panel, or says why there is none. */
    propose(ask, run) {
      const chapters = this.chapters(), total = chapters.reduce((all, chapter) => all + chapter.slides.reduce((sum, slide) => sum + slide.seconds, 0), 0);
      this.plan = null;
      if (!total) { run.say(ui('ai.shorterNoTimes')); return; }
      const target = Math.round(ask.by ? total - ask.by : ask.fit), count = chapters.reduce((all, chapter) => all + chapter.slides.length, 0);
      if (target >= total) { run.say(ui('ai.shorterFits', { total: formatMinutesSeconds(total), target: formatMinutesSeconds(target) })); return; }
      const plan = target > 0 ? aiShorterPlan(chapters, target) : null;
      if (!plan || !plan.exact) { run.say(ui('ai.shorterTooShort', { total: formatMinutesSeconds(total), target: formatMinutesSeconds(Math.max(0, target)), count })); return; }
      this.plan = plan;
      this.draw(plan, chapters, run);
      run.say(ui('ai.shorterReady', { time: formatMinutesSeconds(target) }));
    },
    /** The plan in the panel: the line ("15:00 → 5:00: leave out Race (2:10), the rest −38%"), the strip before and after (cut chapters hatched), and Apply. */
    draw(plan, chapters, run) {
      const lang = editorLanguages.originalCode(), time = formatMinutesSeconds, version = this.versionOf(plan.target), name = version ? version.name : aiShorterName(plan.target);
      const fill = (key, values, html) => escapeHtml(ui(key, values)).replace(/\{(\w+)\}/g, (whole, part) => (html && part in html ? html[part] : whole));
      const cuts = plan.cuts.map(cut => slideWordsHtml(cut.title, lang) + ' (' + time(cut.seconds) + ')'), percent = (plan.percent < 0 ? '−' : '+') + Math.abs(plan.percent);
      const list = cuts.length > 1 ? cuts.slice(0, -1).join(', ') + ' ' + escapeHtml(ui('ai.shorterAnd')) + ' ' + cuts[cuts.length - 1] : cuts.join('');
      const line = fill(cuts.length ? 'ai.shorterLine' : 'ai.shorterLineAll', { from: time(plan.total), to: time(plan.target), percent }, { cuts: list });
      const newTime = new Map(plan.kept.map(item => [item.name, item.seconds]));
      const segment = (seconds, cut, title) => '<span class="ai-shorter-part' + (cut ? ' is-cut' : '') + '" style="flex-grow:' + seconds + '" title="' + escapeHtml(title) + '"></span>';
      const before = chapters.map(chapter => segment(chapter.slides.reduce((sum, slide) => sum + slide.seconds, 0), plan.cuts.some(cut => cut.key === chapter.key), chapter.title)).join('');
      const after = chapters.filter(chapter => !plan.cuts.some(cut => cut.key === chapter.key)).map(chapter => segment(chapter.slides.reduce((sum, slide) => sum + (newTime.get(slide.name) || 0), 0), false, chapter.title)).join('') + '<span class="ai-shorter-part is-saved" style="flex-grow:' + (plan.total - plan.target) + '"></span>';
      const box = document.createElement('li');
      box.className = 'ai-shorter';
      box.lang = 'en';
      box.dataset.version = version ? version.id : '';
      box.innerHTML = '<p class="ai-shorter-line">' + line + '</p><div class="ai-shorter-strip" aria-hidden="true">' +
        '<span class="ai-shorter-label">' + escapeHtml(ui('ai.shorterBefore')) + '</span><span class="ai-shorter-bar">' + before + '</span>' +
        '<span class="ai-shorter-label">' + escapeHtml(ui('ai.shorterAfter')) + '</span><span class="ai-shorter-bar">' + after + '</span></div>' +
        (version ? '<p class="editor-note">' + escapeHtml(ui('ai.shorterExists', { name })) + '</p>' : '') +
        '<p class="editor-note">' + escapeHtml(ui('ai.shorterNote', { name })) + '</p>' +
        '<div class="ai-shorter-buttons"><button type="button" class="is-primary" data-ai-shorter="apply">' + escapeHtml(ui(version ? 'ai.shorterUpdate' : 'ai.shorterApply', { name })) + '</button>' +
        (version ? '<button type="button" data-ai-shorter="show">' + escapeHtml(ui('ai.shorterShow', { name })) + '</button>' : '') + '</div>';
      box.addEventListener('click', event => {
        const button = event.target.closest('[data-ai-shorter]');
        if (button && button.dataset.aiShorter === 'apply') this.apply(box, run);
        else if (button) this.show(box.dataset.version);
      });
      aiAssistant.panel.querySelector('.ai-log').appendChild(box);
    },
    /** Apply: the planned times of the slides left and the talk version (made, or the one of that length updated) as ONE undo step; no slide is deleted. */
    apply(box, run) {
      const plan = this.plan;
      if (!plan) return;
      const routes = editorRoutes.routes(), minutes = Math.round(plan.target / 60 * 100) / 100, names = plan.kept.map(item => item.name);
      let target = routes.find(route => route.minutes && Math.abs(route.minutes * 60 - plan.target) < 1) || null;
      if (target && target.order) {   // (a version with an order of its own keeps it; slides it did not have go where they fall in the file)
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
      const byName = new Map(editor.modelScenes().map(scene => [scene.getAttribute('data-name'), scene]));
      editor.nextLabel = ui('ai.shorterHistory', { name: target.name });
      try {
        editor.edit(() => {
          plan.kept.forEach(item => { const scene = byName.get(item.name); if (scene && scene.getAttribute('data-estimate') !== String(item.seconds)) { scene.setAttribute('data-estimate', String(item.seconds)); editor.changedNodes.add(scene); } });
          editorRoutes.write(routes);
        });
      } finally { editor.nextLabel = null; }
      this.plan = null;
      const made = ui('ai.shorterMade', { name: target.name, count: names.length, time: formatMinutesSeconds(plan.target) });
      const buttons = box.querySelector('.ai-shorter-buttons'), had = buttons.contains(document.activeElement);
      box.dataset.version = target.id;
      buttons.innerHTML = '<button type="button" data-ai-shorter="show">' + escapeHtml(ui('ai.shorterShow', { name: target.name })) + '</button>';
      if (had) buttons.querySelector('button').focus({ preventScroll: true });   // (Apply went away: the keyboard goes to Show me)
      if (aiAssistant.isOpen()) run.say(made); else showToast(made);
    },
    /** Show me: the Talk versions window at the version `id`. */
    show(id) {
      editorRoutes.selected = id;
      editorRoutes.open();
    },
  };
