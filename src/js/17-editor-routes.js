//@ Section 17: editorSpeakers, editorCues, editorRoutes (talk versions, fit to a time slot, compare).
//@ uses: editor, escapeHtml, formatMinutesSeconds, scenes, rehearsals, speakers, talkRoutes, parseJsonOr (from 17-editor-core, 03-helpers, 02-state, 10-timer-rehearsals, 10-timer-routes-stills)
//@ where: editor-only
  /* ---- Speakers of the chapters in the editor (round 27B; section 10 `speakers` says what the file means) ----
     The Slide tab's Speaker field: the chapter of the open slide (slides in a row with the same title) goes to a speaker,
     written as data-speaker on the chapter's first slide (and taken off its other slides). Empty: the chapter stays with the speaker
     before it. One undo step. */
  const editorSpeakers = {
    /** The slides the chapters are made of: the talk's slides (not the backup slides) in the editor's file. */
    list() { return editor.modelScenes().filter(scene => !scene.hasAttribute('data-backup')); },
    /** The slides of `scene`'s chapter, in order. */
    chapterOf(scene) {
      const list = this.list(), key = slide => slide.getAttribute('data-title') || slide.getAttribute('data-name');
      const at = list.indexOf(scene);
      if (at < 0) return [scene];
      let from = at, to = at;
      while (from > 0 && key(list[from - 1]) === key(scene)) from--;
      while (to < list.length - 1 && key(list[to + 1]) === key(scene)) to++;
      return list.slice(from, to + 1);
    },
    /** The names in use in the file, in the order they first speak. */
    names() { return [...new Set(speakers.namesOf(this.list()).filter(Boolean))]; },
    /** The speaker in force on a slide: its chapter's own name, else the one before. */
    inForce(scene) { return speakers.namesOf(this.list())[this.list().indexOf(scene)] || ''; },
    /** The Slide tab's field (nothing for a backup slide), with the names in use to pick from. */
    fieldHtml(scene) {
      if (scene.hasAttribute('data-backup')) return '';
      const own = speakers.clean(this.chapterOf(scene)[0].getAttribute('data-speaker')), before = this.inForce(scene);
      const hint = own ? ui('editor.slideSpeakerNote') : ui('editor.slideSpeakerNote') + (before ? ' ' + ui('editor.slideSpeakerContinues', { name: before }) + '.' : '');
      return editor.field('editor.slideSpeaker', '<input data-slide-field="speaker" maxlength="60" list="editorSpeakerNames" autocomplete="off" placeholder="' + escapeHtml(before ? ui('editor.slideSpeakerContinues', { name: before }) : ui('editor.slideSpeakerNone')) + '" value="' + escapeHtml(own) + '">', hint) +
        '<datalist id="editorSpeakerNames">' + this.names().map(name => '<option value="' + escapeHtml(name) + '"></option>').join('') + '</datalist>';
    },
    /** Gives the chapter of `scene` to the speaker `text` ('' takes the name off: the chapter continues with the one before), as ONE undo step. */
    assign(scene, text) {
      const name = speakers.clean(text), chapter = this.chapterOf(scene);
      const unchanged = chapter.every((slide, at) => (at === 0 ? speakers.clean(slide.getAttribute('data-speaker')) === name : !slide.hasAttribute('data-speaker')));
      if (unchanged) { editor.renderPanel(); return; }
      editor.nextLabel = ui('speaker.historyAssign');
      try {
        editor.edit(() => chapter.forEach((slide, at) => {
          if (at === 0 && name) slide.setAttribute('data-speaker', name); else slide.removeAttribute('data-speaker');
          editor.changedNodes.add(slide);
        }), { node: chapter[0] });
      } finally { editor.nextLabel = null; }
    },
  };

  /* ---- Production cues in the editor (round 34B; `productionCues` in section 10 says what the file means) ----
     The Slide tab's Production cues field (one cue a line) writes data-cues on the open slide, and its Role field gives the speaker of
     the slide a role for the broadcast overlay (data-speaker-roles on #deck, JSON name -> role). Each change is one undo step. */
  const editorCues = {
    /** The Slide tab's fields: the cues with what is wrong in them, and the role of the speaker in force (none without one). */
    fieldHtml(scene) {
      const cues = productionCues.parse(scene.getAttribute('data-cues')), notes = [], steps = stepsOf(scene);
      cues.forEach((cue, at) => {
        cue.problems.forEach(problem => notes.push(ui('editor.slideCuesProblem', { line: at + 1, problem: ui(problem.key, { part: problem.part }) })));
        if (typeof cue.click === 'number' && cue.click > steps) notes.push(ui('editor.slideCuesClick', { line: at + 1, click: cue.click, steps }));
      });
      const name = scene.hasAttribute('data-backup') ? '' : editorSpeakers.inForce(scene);
      return editor.field('editor.slideCues', '<textarea rows="4" spellcheck="false" data-slide-field="cues" placeholder="' + escapeHtml(ui('editor.slideCuesPlaceholder')) + '">' + escapeHtml(scene.getAttribute('data-cues') || '') + '</textarea>', ui('editor.slideCuesNote')) +
        (notes.length ? '<p class="editor-note is-warning">' + notes.map(escapeHtml).join(' · ') + '</p>' : '') +
        (name ? editor.field('editor.speakerRole', '<input data-slide-field="speakerRole" maxlength="80" autocomplete="off" value="' + escapeHtml(typeof this.rolesOf()[name] === 'string' ? this.rolesOf()[name] : '') + '" placeholder="' + escapeHtml(ui('editor.speakerRolePlaceholder')) + '">', ui('editor.speakerRoleNote', { name })) : '');
    },
    /** The roles written on the editor's file: { name: role }. */
    rolesOf() {
      const roles = parseJsonOr(editor.model.getElementById('deck').getAttribute('data-speaker-roles'), null);
      return roles && typeof roles === 'object' && !Array.isArray(roles) ? roles : {};
    },
    /** Gives `scene` the cues in `text` (blank lines and doubled spaces tidied; '' takes them off), as ONE undo step. */
    assign(scene, text) {
      const value = String(text || '').split(/\r?\n/).map(line => line.replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 40).join('\n').slice(0, 4000);
      if (value === (scene.getAttribute('data-cues') || '')) { editor.renderPanel(); return; }
      editor.edit(() => { if (value) scene.setAttribute('data-cues', value); else scene.removeAttribute('data-cues'); }, { node: scene });
      editor.renderPanel();   // (what is wrong in the lines is noted again)
    },
    /** Gives the speaker in force on `scene` the role `text` ('' takes it off), as ONE undo step. */
    assignRole(scene, text) {
      const name = editorSpeakers.inForce(scene), role = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 80);
      if (!name || role === (this.rolesOf()[name] || '')) { editor.renderPanel(); return; }
      editor.edit(() => {
        const roles = Object.assign({}, this.rolesOf());
        if (role) roles[name] = role; else delete roles[name];
        const deckElement = editor.model.getElementById('deck');
        if (Object.keys(roles).length) deckElement.setAttribute('data-speaker-roles', JSON.stringify(roles)); else deckElement.removeAttribute('data-speaker-roles');
      });
    },
  };

  /* ---- Talk versions in the editor (section 10 talkRoutes presents them): the Slide tab's "In versions" ticks and
     All slides › Talk versions… (a window): make, rename and delete versions, tick their slides, drag them into an order
     of their own, and see each one's planned time against its length. Each change is one undo step (data-routes on
     #deck, in the editor's snapshot). ---- */
  const editorRoutes = {
    selected: '',      // the id of the version shown in the window ('' : the full talk)
    dragName: '',      // the slide being dragged in the window
    focusAfter: '',    // selectors (a || b: the first found): what gets the keyboard after the window is drawn again
    fit: { minutes: null, rehearsed: true, shown: false, target: null, whole: false },   // Fit to a time slot (round 17B): the minutes asked (null: the version's), the rehearsal times, whether the proposal is shown, where it goes ('' new)

    deckElement() { return editor.model.getElementById('deck'); },
    /** The versions of the editor's file. */
    routes() { return talkRoutes.parse(this.deckElement()); },
    /** Writes `routes` on the model's deck (no undo step: save() makes one). Slides no longer in the file are left out. */
    write(routes) {
      const names = new Set(editor.modelScenes().map(scene => scene.getAttribute('data-name')));
      const clean = routes.map(route => Object.assign({ id: route.id, name: route.name, slides: route.slides.filter((name, at) => names.has(name) && route.slides.indexOf(name) === at) },
        route.order ? { order: true } : {}, route.minutes ? { minutes: route.minutes } : {}));
      if (clean.length) this.deckElement().setAttribute('data-routes', JSON.stringify(clean)); else this.deckElement().removeAttribute('data-routes');
    },
    /** A file from before ids (inside serialize, on the copy): every version gets its id written, so it stays when a version is renamed. */
    writeIds(deckElement) {
      const raw = parseJsonOr(deckElement.getAttribute('data-routes'), null);
      if (!Array.isArray(raw)) return;
      let changed = false;
      talkRoutes.parse(deckElement).forEach(route => {   // (each version's own entry, by its place: a long name or one that differs only in case cannot take another's id)
        const entry = raw[route.source];
        if (entry && entry.id !== route.id) { entry.id = route.id; changed = true; }
      });
      if (changed) deckElement.setAttribute('data-routes', JSON.stringify(raw.map(entry => (entry && entry.id ? Object.assign({ id: entry.id }, entry) : entry))));
    },
    /** Writes `routes` as ONE undo step, named by the interface text `labelKey`. */
    save(routes, labelKey) {
      editor.nextLabel = ui(labelKey);
      try { editor.edit(() => this.write(routes)); } finally { editor.nextLabel = null; }
    },
    /** A slide got another name (inside that change's undo step): the versions follow. */
    renameSlide(oldName, name) {
      const marks = this.optionalStored();
      if (marks.includes(oldName)) this.deckElement().setAttribute('data-optional-chapters', JSON.stringify(marks.filter(other => other !== name).map(other => (other === oldName ? name : other))));   // (the chapter mark follows its first slide)
      const routes = this.routes();
      if (!routes.some(route => route.slides.includes(oldName) || route.slides.includes(name))) return;
      // (a version that still names a slide that is gone, under the name this slide now takes, does not get it by chance)
      routes.forEach(route => { route.slides = route.slides.filter(other => other !== name).map(other => (other === oldName ? name : other)); });
      this.write(routes);
    },
    /** A slide left the file (inside that change's undo step): its name leaves the versions. */
    dropMissing() {
      const routes = this.routes();
      if (routes.length) this.write(routes);
    },
    /** For Check my slides: [{ route, missing: [names not in the talk], empty }] of the versions that name slides which are
        not slides of the talk (gone, or backup slides), or that have no slide to present (empty, or all missing, backup or marked Skip). */
    problems() {
      const talkScenes = this.talkScenes(), talk = new Set(talkScenes.map(scene => scene.getAttribute('data-name')));
      const played = new Set(talkScenes.filter(scene => !scene.hasAttribute('data-skip')).map(scene => scene.getAttribute('data-name')));
      return this.routes().map(route => ({ route, missing: route.slides.filter(name => !talk.has(name)), empty: !route.slides.some(name => played.has(name)) })).filter(entry => entry.missing.length || entry.empty);
    },
    /** The slides of the talk (not the backup slides) in the editor's file. */
    talkScenes() { return editor.modelScenes().filter(scene => !scene.hasAttribute('data-backup')); },
    /** A version's slides in the order it is presented (its own order, or the file's). */
    scenesOf(route) {
      const talk = this.talkScenes(), byName = new Map(talk.map(scene => [scene.getAttribute('data-name'), scene]));
      const list = route.slides.filter((name, at) => byName.has(name) && route.slides.indexOf(name) === at).map(name => byName.get(name));
      return route.order ? list : list.sort((a, b) => talk.indexOf(a) - talk.indexOf(b));
    },
    /** A version's slides that are played (a slide marked Skip is in the list but not presented). */
    playedOf(route) { return this.scenesOf(route).filter(scene => !scene.hasAttribute('data-skip')); },
    secondsOf(scene) { return parseInt(scene.getAttribute('data-estimate'), 10) || 0; },
    /** "9:30 of 10:00 · 0:30 to spare" (or "too long"), and whether it is over. */
    timeText(seconds, minutes) {
      if (!minutes) return { text: formatMinutesSeconds(seconds), over: false };
      const left = minutes * 60 - seconds;
      return { text: formatMinutesSeconds(seconds) + ' ' + ui('route.ofPlanned', { time: formatMinutesSeconds(minutes * 60) }) + ' · ' +
        ui(left >= 0 ? 'route.spare' : 'route.over', { time: formatMinutesSeconds(Math.abs(left)) }), over: left < 0 };
    },
    /** Where a slide goes in a version with its own order: after the version's slides that come before it in the file. */
    placeFor(route, name) {
      if (!route.order) return route.slides.length;
      const order = editor.modelScenes().map(scene => scene.getAttribute('data-name'));
      const at = order.indexOf(name);
      let place = 0;
      route.slides.forEach((other, index) => { const where = order.indexOf(other); if (where >= 0 && where < at) place = index + 1; });
      return place;
    },
    /** Slide `name` in or out of version `number` (the Slide tab's ticks and the window's). */
    setSlide(number, name, on) {
      const routes = this.routes(), route = routes[number];
      if (!route || !name) return;
      route.slides = route.slides.filter(other => other !== name);
      if (on) route.slides.splice(this.placeFor(route, name), 0, name);
      this.save(routes, on ? 'route.historyAdd' : 'route.historyRemove');
    },

    /* ---- The Slide tab and the All slides tab ---- */
    /** "In versions: ☑ 10 min ☐ Workshop" and the window's button (nothing for a backup slide: it is in every version). */
    slideRowHtml(scene) {
      if (scene.hasAttribute('data-backup')) return '';
      const name = scene.getAttribute('data-name'), routes = this.routes();
      const ticks = routes.map((route, number) => '<label class="editor-check"><input type="checkbox" data-route-slide="' + number + '"' + (route.slides.includes(name) ? ' checked' : '') + '><span>' + escapeHtml(route.name) + '</span></label>').join('');
      return '<div class="editor-route-ticks"><span>' + escapeHtml(ui('route.inVersions')) + '</span>' + ticks +
        '<button data-action="talk-versions">' + escapeHtml(ui(routes.length ? 'route.manage' : 'route.make')) + '</button></div>';
    },
    /** All slides › Talk versions: each version with its slides and time, and the window's button. */
    deckSectionHtml() {
      const routes = this.routes();
      const lines = routes.map(route => {
        const list = this.playedOf(route), time = this.timeText(list.reduce((sum, scene) => sum + this.secondsOf(scene), 0), route.minutes);
        return '<li' + (time.over ? ' class="is-over"' : '') + '><b>' + escapeHtml(route.name) + '</b> · ' + escapeHtml(ui(list.length === 1 ? 'route.oneSlide' : 'route.slides', { count: list.length })) + ' · ' + escapeHtml(time.text) + '</li>';
      }).join('');
      return '<h4 data-ui="route.title"></h4>' + (lines ? '<ul class="editor-route-summary">' + lines + '</ul>' : emptyState('routes', 'route.deckNoneTitle', 'route.deckNone')) +
        '<div class="editor-buttons"><button data-action="talk-versions">' + escapeHtml(ui(routes.length ? 'route.manage' : 'route.make')) + '</button></div>';
    },

    /* ---- Fit to a time slot (round 17B) ----
       The chapters (slides in a row with the same data-title) marked "can be left out" are kept on #deck (data-optional-chapters,
       a list of the data-name of each chapter's first slide: two chapters with the same title are two; a file from before
       holds titles, which still count and become names with the next tick). Fit proposes which of them to leave out so the full talk fits the minutes asked, using the times of
       the rehearsals (their averages) where there are any, else the planned times. It shows the cuts and the totals; Apply
       writes the slides into a talk version (a new one, or the one chosen) as ONE undo step. Nothing else changes. */
    /** What is written in data-optional-chapters: texts (the first slides' names; titles in a file from before). */
    optionalStored() {
      const list = parseJsonOr(this.deckElement().getAttribute('data-optional-chapters'), []);
      return Array.isArray(list) ? list.filter(entry => typeof entry === 'string') : [];
    },
    /** The key of a chapter in data-optional-chapters: the name of its first slide. */
    chapterKey(chapter) { return chapter.scenes[0].getAttribute('data-name'); },
    /** The keys of the chapters marked "can be left out" (a title of a file from before marks every chapter of that title). */
    optionalKeys() {
      const stored = this.optionalStored(), names = new Set(editor.modelScenes().map(scene => scene.getAttribute('data-name')));
      return new Set(this.chapters().filter(chapter => stored.includes(this.chapterKey(chapter)) || (stored.includes(chapter.title) && !names.has(chapter.title))).map(chapter => this.chapterKey(chapter)));
    },
    /** The chapters of the talk that is played: [{ title, scenes }], slides in a row with the same title together. */
    chapters() {
      const list = [];
      this.talkScenes().filter(scene => !scene.hasAttribute('data-skip')).forEach(scene => {
        const title = scene.getAttribute('data-title') || scene.getAttribute('data-name');
        const last = list[list.length - 1];
        if (last && last.title === title) last.scenes.push(scene); else list.push({ title, scenes: [scene] });
      });
      return list;
    },
    /** The seconds a slide takes in a proposal: its rehearsal average when asked and there is one, else its planned time. */
    fitSeconds(scene, averages) {
      const name = scene.getAttribute('data-name');
      return averages && hasOwn(averages, name) ? averages[name] : this.secondsOf(scene);
    },
    /** The proposal for `minutes`: { chapters: [{ title, scenes, seconds, optional, cut }], total, kept (slides), after, target, stillOver (seconds) }.
        The chapters left out are the optional ones that cover the excess with the least to spare (later chapters first when it is level). */
    fitPlan(minutes, useRehearsals, scope) {
      const averages = useRehearsals ? rehearsals.averages(rehearsals.saved()) : null;
      const optional = this.optionalKeys();
      // scope: a set of slide names (the slides of the version being updated: it can only lose slides), or null (the whole talk)
      const chapters = this.chapters().map(chapter => ({ chapter, scenes: scope ? chapter.scenes.filter(scene => scope.has(scene.getAttribute('data-name'))) : chapter.scenes })).filter(item => item.scenes.length)
        .map(({ chapter, scenes }) => ({ title: chapter.title, scenes, seconds: scenes.reduce((sum, scene) => sum + this.fitSeconds(scene, averages), 0), optional: optional.has(this.chapterKey(chapter)), cut: false }));
      const total = chapters.reduce((sum, chapter) => sum + chapter.seconds, 0), target = Math.round(minutes * 60);
      const excess = total - target;
      let stillOver = 0;
      if (excess > 0) {
        const anyTicked = chapters.some(chapter => chapter.optional);   // (none ticked: every chapter but the first and the last may go)
        const middle = (chapters.length - 1) / 2, fromMiddle = chapter => Math.abs(chapters.indexOf(chapter) - middle);
        const candidates = chapters.filter((chapter, at) => (anyTicked ? chapter.optional : at > 0 && at < chapters.length - 1) && chapter.seconds > 0)
          .sort((a, b) => anyTicked ? 0 : fromMiddle(b) - fromMiddle(a));   // (none ticked: the middle goes first, the opening and the ending stay)
        const best = new Map([[0, []]]);   // sum of seconds left out -> the chapters that make it (from the last chapter backwards: the later ones win when level)
        candidates.slice().reverse().forEach(chapter => Array.from(best.keys()).forEach(sum => { if (!best.has(sum + chapter.seconds)) best.set(sum + chapter.seconds, best.get(sum).concat([chapter])); }));
        const enough = Array.from(best.keys()).filter(sum => sum >= excess).sort((a, b) => a - b)[0];
        const cuts = enough !== undefined ? best.get(enough) : candidates;
        cuts.forEach(chapter => { chapter.cut = true; });
        if (!anyTicked) chapters.forEach((chapter, at) => { if (!chapter.seconds && at > 0 && at < chapters.length - 1 && chapters[at - 1].cut && chapters[at + 1].cut) chapter.cut = true; });   // (a break between two chapters that go: it goes too)
        stillOver = enough !== undefined ? 0 : excess - candidates.reduce((sum, chapter) => sum + chapter.seconds, 0);
      }
      const kept = chapters.filter(chapter => !chapter.cut);
      return { chapters, total, target, after: kept.reduce((sum, chapter) => sum + chapter.seconds, 0), kept: kept.reduce((list, chapter) => list.concat(chapter.scenes), []), stillOver, rehearsed: !!averages && Object.keys(averages).length > 0 };
    },
    /** The minutes asked: what was typed, else the version shown in the window, else the talk length of Check my slides. */
    fitMinutes(route) {
      if (this.fit.minutes !== null) return this.fit.minutes;
      return (route && route.minutes) || parseInt(this.deckElement().getAttribute('data-talk-minutes'), 10) || 0;
    },
    /** The id of the version Apply writes to: the one chosen, else the one shown in the window; '' is a new version. */
    fitTarget(route) { return this.fit.target !== null ? this.fit.target : (route ? route.id : ''); },
    /** The slides Fit works on: the current slides of the version it updates (it can only take slides out), or null for the whole talk
        (a new version, or "from the whole talk" ticked). */
    fitScope(target) { return target && !this.fit.whole ? new Set(this.playedOf(target).map(scene => scene.getAttribute('data-name'))) : null; },
    /** What Update changes in a version by slide name: { adds, removes } (the names of the slides that come in and go out). */
    fitChanges(target, plan) {
      const before = this.playedOf(target).map(scene => scene.getAttribute('data-name')), after = plan.kept.map(scene => scene.getAttribute('data-name'));
      return { adds: after.filter(name => !before.includes(name)), removes: before.filter(name => !after.includes(name)) };
    },
    /** The window's "Fit to a time slot" block (markup). */
    fitHtml(route) {
      const chapters = this.chapters();
      if (!chapters.length) return '';
      const minutes = this.fitMinutes(route), routes = this.routes();
      const averages = rehearsals.averages(rehearsals.saved());
      const haveRehearsed = this.talkScenes().some(scene => hasOwn(averages, scene.getAttribute('data-name')));
      const useRehearsals = this.fit.rehearsed && haveRehearsed;
      const optional = this.optionalKeys();
      const rows = chapters.map((chapter, at) => {
        const own = chapter.scenes.reduce((sum, scene) => sum + this.secondsOf(scene), 0), shown = chapter.scenes.reduce((sum, scene) => sum + this.fitSeconds(scene, useRehearsals ? averages : null), 0);
        return '<li><label class="editor-check"><input type="checkbox" data-fit-optional="' + at + '"' + (optional.has(this.chapterKey(chapter)) ? ' checked' : '') + '><span>' + escapeHtml(chapter.title) + '</span></label>' +
          '<small>' + formatMinutesSeconds(shown) + (useRehearsals && shown !== own ? ' ' + escapeHtml(ui('fit.planned', { time: formatMinutesSeconds(own) })) : '') + '</small></li>';
      }).join('');
      let html = '<fieldset class="editor-fit"><legend>' + escapeHtml(ui('fit.title')) + '</legend><p class="editor-note">' + escapeHtml(ui('fit.intro')) + '</p>' +
        '<div class="editor-fit-head"><label class="editor-field has-number"><span>' + escapeHtml(ui('fit.minutes')) + '</span><input type="number" min="1" max="600" step="1" data-fit-field="minutes" value="' + (minutes || '') + '"></label>' +
        (haveRehearsed ? '<label class="editor-check"><input type="checkbox" data-fit-field="rehearsed"' + (useRehearsals ? ' checked' : '') + '><span>' + escapeHtml(ui('fit.useRehearsals')) + '</span></label>' : '') + '</div>' +
        '<p class="editor-note">' + escapeHtml(ui('fit.optionalNote')) + '</p><ul class="editor-fit-chapters">' + rows + '</ul>' +
        '<div class="editor-buttons"><button type="button" data-fit-act="propose"' + (minutes > 0 ? '' : ' disabled') + '>' + escapeHtml(ui('fit.propose')) + '</button></div>';
      if (this.fit.shown && minutes > 0) {
        const target = routes.find(other => other.id === this.fitTarget(route)) || null;
        const plan = this.fitPlan(minutes, useRehearsals, this.fitScope(target)), cuts = plan.chapters.filter(chapter => chapter.cut);
        const spare = plan.target - plan.after;
        const changes = target ? this.fitChanges(target, plan) : null;
        const options = '<option value="">' + escapeHtml(ui('fit.newVersion')) + '</option>' + routes.map(other => '<option value="' + escapeHtml(other.id) + '"' + (target && other.id === target.id ? ' selected' : '') + '>' + escapeHtml(other.name) + '</option>').join('');
        html += '<div class="editor-fit-result" role="status"><p class="editor-fit-total' + (plan.after > plan.target ? ' is-over' : '') + '"><b>' + escapeHtml(ui('fit.total', { from: formatMinutesSeconds(plan.total), to: formatMinutesSeconds(plan.after), target: formatMinutesSeconds(plan.target) })) + '</b> · ' +
          escapeHtml(plan.after > plan.target ? ui('route.over', { time: formatMinutesSeconds(plan.after - plan.target) }) : ui('route.spare', { time: formatMinutesSeconds(spare) })) + '</p>' +
          (cuts.length ? '<ul class="editor-fit-cuts">' + cuts.map(chapter => '<li>' + escapeHtml(ui('fit.cut', { title: chapter.title, time: formatMinutesSeconds(chapter.seconds) })) + '</li>').join('') + '</ul>' : '<p class="editor-note">' + escapeHtml(ui(plan.total <= plan.target ? 'fit.fitsAlready' : 'fit.nothingToCut')) + '</p>') +
          (plan.stillOver > 0 ? '<p class="editor-note is-warn">' + escapeHtml(ui('fit.stillOver', { time: formatMinutesSeconds(plan.stillOver) })) + '</p>' : '') +
          (target ? '<p class="editor-note">' + escapeHtml(ui('fit.changes', { name: target.name, from: this.playedOf(target).length, to: plan.kept.length })) + '</p>' +
            '<label class="editor-check"><input type="checkbox" data-fit-field="whole"' + (this.fit.whole ? ' checked' : '') + '><span>' + escapeHtml(ui('fit.fromWhole')) + '</span></label>' +
            '<ul class="editor-fit-changes">' + (changes.adds.length ? '<li class="is-add">' + escapeHtml(ui('fit.adds', { names: changes.adds.join(', ') })) + '</li>' : '') + (changes.removes.length ? '<li class="is-remove">' + escapeHtml(ui('fit.removes', { names: changes.removes.join(', ') })) + '</li>' : '') +
            (changes.adds.length || changes.removes.length ? '' : '<li>' + escapeHtml(ui('fit.noChanges')) + '</li>') + '</ul>' : '') +
          '<div class="editor-buttons"><label class="editor-field"><span>' + escapeHtml(ui('fit.applyTo')) + '</span><select data-fit-field="target">' + options + '</select></label>' +
          '<button type="button" class="is-primary" data-fit-act="apply">' + escapeHtml(ui(target ? 'fit.update' : 'fit.create')) + '</button></div></div>';
      }
      return html + '</fieldset>';
    },
    /** A click in the Fit block: Propose, or Apply. True when it was one. */
    onFitClick(event) {
      const act = event.target.closest('[data-fit-act]');
      if (!act) return false;
      if (act.dataset.fitAct === 'propose') { this.fit.shown = true; this.focusAfter = '[data-fit-act="apply"] || [data-fit-act="propose"]'; this.render(); }
      else if (act.dataset.fitAct === 'apply') this.applyFit();
      return true;
    },
    /** A change in the Fit block: the minutes, the rehearsal times, where it goes, or a chapter's "can be left out". True when it was one. */
    onFitChange(event) {
      const input = event.target;
      if (input.matches('[data-fit-optional]')) {
        const chapter = this.chapters()[Number(input.getAttribute('data-fit-optional'))];
        if (!chapter) return true;
        const key = this.chapterKey(chapter), keys = this.optionalKeys();
        const kept = this.optionalStored().filter(entry => !this.chapters().some(other => other.title === entry || this.chapterKey(other) === entry) && editor.modelScenes().some(scene => scene.getAttribute('data-name') === entry));   // (a mark of a slide that is skipped now stays)
        if (input.checked) keys.add(key); else keys.delete(key);
        const titles = kept.concat(Array.from(keys));
        editor.nextLabel = ui('fit.historyMarks');
        try {
          editor.edit(() => { if (titles.length) this.deckElement().setAttribute('data-optional-chapters', JSON.stringify(titles)); else this.deckElement().removeAttribute('data-optional-chapters'); });
        } finally { editor.nextLabel = null; }
        return true;
      }
      if (!input.matches('[data-fit-field]')) return false;
      const field = input.dataset.fitField;
      if (field === 'minutes') this.fit.minutes = clamp(Math.round(Number(input.value) || 0), 0, 600);
      else if (field === 'rehearsed') this.fit.rehearsed = input.checked;
      else if (field === 'whole') this.fit.whole = input.checked;
      else if (field === 'target') this.fit.target = input.value;
      this.render();
      return true;
    },
    /** Apply: the proposed slides into the chosen talk version, or a new one named after the minutes (ONE undo step). */
    applyFit() {
      const { route } = this.current();
      const minutes = this.fitMinutes(route);
      if (!(minutes > 0)) return;
      const averages = rehearsals.averages(rehearsals.saved());
      const routes = this.routes();
      let target = routes.find(other => other.id === this.fitTarget(route)) || null;
      const plan = this.fitPlan(minutes, this.fit.rehearsed && this.talkScenes().some(scene => hasOwn(averages, scene.getAttribute('data-name'))), this.fitScope(target));
      if (!plan.kept.length) return;
      const names = plan.kept.map(scene => scene.getAttribute('data-name'));
      if (target && target.order) {   // a version with an order of its own keeps it: its slides stay in their places, new ones go where they fall in the file
        const kept = new Set(names), list = target.slides.filter((name, at) => kept.has(name) && target.slides.indexOf(name) === at);
        names.filter(name => !list.includes(name)).forEach(name => list.splice(this.placeFor({ order: true, slides: list }, name), 0, name));
        Object.assign(target, { slides: list, minutes });
      } else if (target) Object.assign(target, { slides: names, order: false, minutes });
      else {
        let name = ui('fit.newName', { minutes }), count = 1;
        while (routes.some(other => other.name.toLowerCase() === name.toLowerCase())) name = ui('fit.newNameAgain', { minutes, number: ++count });
        target = { id: talkRoutes.makeId(name, new Set(routes.map(other => other.id.toLowerCase()))), name, slides: names, order: false, minutes };
        routes.push(target);
      }
      this.selected = target.id;
      this.fit.target = target.id;
      this.fit.shown = false;
      this.save(routes, 'fit.historyApply');
      showToast(ui('fit.applied', { name: target.name, count: names.length, time: formatMinutesSeconds(plan.after) }));
    },

    /* ---- Compare… (round 23B): two versions side by side, read only ---- */
    compare: { on: false, a: '', b: '' },   // the comparison in the window: shown or not, and the two versions (id; '' is the full talk)
    /** The slides a version presents ('' : the full talk) in its order; a slide marked Skip is not presented. */
    compareScenes(id) {
      const route = this.routes().find(other => other.id === id);
      return (route ? this.scenesOf(route) : this.talkScenes()).filter(scene => !scene.hasAttribute('data-skip'));
    },
    /** What two lists of slides share: { both: [{ scene, a, b, moved }], onlyA, onlyB } (a, b: the place in each, from 1).
        `moved`: not in the longest run of shared slides that both present in the same order. */
    compareLists(listA, listB) {
      const nameOf = scene => scene.getAttribute('data-name');
      const namesA = new Set(listA.map(nameOf)), namesB = new Set(listB.map(nameOf));
      const sharedA = listA.filter(scene => namesB.has(nameOf(scene))), sharedB = listB.filter(scene => namesA.has(nameOf(scene)));
      const rows = sharedA.length + 1, columns = sharedB.length + 1;
      const table = Array.from({ length: rows }, () => new Array(columns).fill(0));
      for (let i = sharedA.length - 1; i >= 0; i--) for (let j = sharedB.length - 1; j >= 0; j--) {
        table[i][j] = nameOf(sharedA[i]) === nameOf(sharedB[j]) ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
      }
      const keep = new Set();
      for (let i = 0, j = 0; i < sharedA.length && j < sharedB.length;) {
        if (nameOf(sharedA[i]) === nameOf(sharedB[j])) { keep.add(nameOf(sharedA[i])); i++; j++; }
        else if (table[i + 1][j] >= table[i][j + 1]) i++;
        else j++;
      }
      return {
        both: sharedA.map(scene => ({ scene, a: listA.indexOf(scene) + 1, b: listB.findIndex(other => nameOf(other) === nameOf(scene)) + 1, moved: !keep.has(nameOf(scene)) })),
        onlyA: listA.filter(scene => !namesB.has(nameOf(scene))),
        onlyB: listB.filter(scene => !namesA.has(nameOf(scene))),
      };
    },
    compareSeconds(list) { return list.reduce((sum, scene) => sum + this.secondsOf(scene), 0); },
    /** The comparison block under the versions: two pickers, the times, then the slides in groups. */
    compareHtml() {
      if (!this.compare.on) return '';
      const routes = this.routes();
      if (this.compare.a && !routes.some(route => route.id === this.compare.a)) this.compare.a = '';
      if (this.compare.b && !routes.some(route => route.id === this.compare.b)) this.compare.b = routes.length ? routes[0].id : '';
      const label = id => (id ? (routes.find(route => route.id === id) || { name: '' }).name : ui('route.fullTalk'));
      const options = chosen => [''].concat(routes.map(route => route.id)).map(id => '<option value="' + escapeHtml(id) + '"' + (id === chosen ? ' selected' : '') + '>' + escapeHtml(label(id)) + '</option>').join('');
      const listA = this.compareScenes(this.compare.a), listB = this.compareScenes(this.compare.b);
      const secondsA = this.compareSeconds(listA), secondsB = this.compareSeconds(listB), gap = secondsB - secondsA;
      const { both, onlyA, onlyB } = this.compareLists(listA, listB);
      const sameOrder = both.filter(row => !row.moved), moved = both.filter(row => row.moved);
      const slideButton = (scene, a, b, isMoved) => '<li' + (isMoved ? ' class="is-moved"' : '') + '><button type="button" data-compare-go="' + escapeHtml(scene.getAttribute('data-name')) + '" title="' + escapeHtml(ui('route.compareGo')) + '"><span>' + escapeHtml(scene.getAttribute('data-title') || scene.getAttribute('data-name')) +
        '</span><span>' + (a ? 'A ' + a : '–') + '</span><span>' + (b ? 'B ' + b : '–') + '</span></button></li>';
      const group = (labelText, rows) => rows.length ? '<div class="editor-compare-group"><h5>' + escapeHtml(labelText) + '</h5><ul class="editor-compare-list">' + rows.join('') + '</ul></div>' : '';
      const same = this.compare.a === this.compare.b;
      return '<section class="editor-compare" aria-label="' + escapeHtml(ui('route.compareTitle')) + '"><h4>' + escapeHtml(ui('route.compareTitle')) + '</h4>' +
        '<div class="editor-compare-pick"><label><span>' + escapeHtml(ui('route.compareA')) + '</span><select data-compare-pick="a">' + options(this.compare.a) + '</select></label>' +
        '<label><span>' + escapeHtml(ui('route.compareB')) + '</span><select data-compare-pick="b">' + options(this.compare.b) + '</select></label>' +
        '<button type="button" data-route-act="compare-close">' + escapeHtml(ui('route.compareClose')) + '</button></div>' +
        (same ? '<p class="editor-note is-warning">' + escapeHtml(ui('route.compareSameVersion')) + '</p>' : '') +
        '<p class="editor-compare-times"><span>A · ' + escapeHtml(ui('route.compareSummary', { name: label(this.compare.a), count: listA.length, time: formatMinutesSeconds(secondsA) })) + '</span>' +
        '<span>B · ' + escapeHtml(ui('route.compareSummary', { name: label(this.compare.b), count: listB.length, time: formatMinutesSeconds(secondsB) })) + '</span>' +
        '<b>' + escapeHtml(ui(gap > 0 ? 'route.compareDiffLonger' : gap < 0 ? 'route.compareDiffShorter' : 'route.compareDiffSame', { time: formatMinutesSeconds(Math.abs(gap)) })) + '</b></p>' +
        (!onlyA.length && !onlyB.length && !moved.length ? '<p class="editor-note is-tip">' + escapeHtml(ui('route.compareIdentical')) + '</p>' : '') +
        '<div class="editor-compare-cols" aria-hidden="true"><span>' + escapeHtml(ui('route.compareHead')) + '</span><span>A</span><span>B</span></div>' +
        group(ui('route.compareSame', { count: sameOrder.length }), sameOrder.map(row => slideButton(row.scene, row.a, row.b, false))) +
        group(ui('route.compareMoved', { count: moved.length }), moved.map(row => slideButton(row.scene, row.a, row.b, true))) +
        group(ui('route.compareOnlyA', { count: onlyA.length, time: formatMinutesSeconds(this.compareSeconds(onlyA)) }), onlyA.map(scene => slideButton(scene, listA.indexOf(scene) + 1, 0, false))) +
        group(ui('route.compareOnlyB', { count: onlyB.length, time: formatMinutesSeconds(this.compareSeconds(onlyB)) }), onlyB.map(scene => slideButton(scene, 0, listB.indexOf(scene) + 1, false))) + '</section>';
    },
    /** Clicks of the comparison: open or close it, or go to a slide (the window closes, the slide opens). */
    onCompareClick(event) {
      const act = event.target.closest('[data-route-act="compare"], [data-route-act="compare-close"]'), go = event.target.closest('[data-compare-go]');
      if (act && act.dataset.routeAct === 'compare') {
        const routes = this.routes();
        this.compare = { on: true, a: '', b: (routes.find(route => route.id === this.selected) || routes[0] || { id: '' }).id };
        this.focusAfter = '[data-compare-pick="a"]';
        this.render();
        return true;
      }
      if (act) { this.compare.on = false; this.focusAfter = '[data-route-act="compare"]'; this.render(); return true; }
      if (go) {
        const scene = editor.modelScenes().find(other => other.getAttribute('data-name') === go.dataset.compareGo);
        if (scene) { editor.closeDialog(); editor.select(scene); }
        return true;
      }
      return false;
    },
    /** A version picked in one of the two lists. */
    onCompareChange(event) {
      const pick = event.target.closest && event.target.closest('[data-compare-pick]');
      if (!pick) return false;
      this.compare[pick.dataset.comparePick] = pick.value;
      this.focusAfter = '[data-compare-pick="' + pick.dataset.comparePick + '"]';
      this.render();
      return true;
    },

    /* ---- The window ---- */
    isOpen() { return !!editor.element && !editor.element.querySelector('.editor-dialog').hidden && !!editor.element.querySelector('.editor-dialog .editor-routes'); },
    open() {
      editor.openDialog(ui('route.title'), { done: true, icon: 'route' });
      this.render();
    },
    /** Draws the window: a tab per version (the full talk first), then the chosen version's name, length and slides. */
    render() {
      const grid = editor.element.querySelector('.editor-dialog .editor-template-grid');
      const routes = this.routes();
      const number = routes.findIndex(route => route.id === this.selected);
      if (number < 0) this.selected = '';
      const route = routes[number] || null;
      const talk = this.talkScenes();
      const sum = list => list.reduce((total, scene) => total + this.secondsOf(scene), 0);
      const tab = (id, label, list, minutes) => {
        list = id ? list.filter(scene => !scene.hasAttribute('data-skip')) : list;   // (a version counts what is played; the full talk counts its slides, as the counter does)
        const time = this.timeText(sum(list.filter(scene => !scene.hasAttribute('data-skip'))), minutes);
        return '<button type="button" role="tab" data-route-pick="' + escapeHtml(id) + '" aria-selected="' + (id === this.selected) + '"' + (time.over ? ' class="is-over"' : '') + '><b>' + escapeHtml(label) + '</b><small>' +
          escapeHtml(ui(list.length === 1 ? 'route.oneSlide' : 'route.slides', { count: list.length }) + ' · ' + time.text) + '</small></button>';
      };
      let html = '<p class="editor-note">' + escapeHtml(ui('route.windowNote')) + '</p><div class="editor-route-tabs" role="tablist" aria-label="' + escapeHtml(ui('route.tabsLabel')) + '">' +
        tab('', ui('route.fullTalk'), talk, parseInt(this.deckElement().getAttribute('data-talk-minutes'), 10) || 0) +
        routes.map(other => tab(other.id, other.name, this.scenesOf(other), other.minutes)).join('') +
        '<button type="button" data-route-act="new">' + escapeHtml(ui('route.newVersion')) + '</button>' +
        (routes.length ? '<button type="button" data-route-act="compare" title="' + escapeHtml(ui('route.compareTooltip')) + '">' + escapeHtml(ui('route.compare')) + '</button>' : '') + '</div>';
      if (!route) html += '<p class="editor-note is-tip">' + escapeHtml(ui('route.fullNote')) + '</p>';
      else {
        const inRoute = this.scenesOf(route), out = talk.filter(scene => !inRoute.includes(scene));
        const row = (scene, at) => {
          const name = scene.getAttribute('data-name'), on = at >= 0;
          return '<li class="editor-route-slide' + (on ? '' : ' is-out') + '" data-name="' + escapeHtml(name) + '"' + (on ? ' draggable="true"' : '') + '>' +
            (on ? '<span class="editor-route-grip" aria-hidden="true">⠿</span>' : '<span class="editor-route-grip"></span>') +
            '<label><input type="checkbox" data-route-tick' + (on ? ' checked' : '') + '><b>' + (on ? at + 1 : '–') + '</b><span>' + escapeHtml(scene.getAttribute('data-title') || name) + '</span></label>' +
            '<small>' + formatMinutesSeconds(this.secondsOf(scene)) + '</small>' +
            (on ? '<button type="button" data-route-move="-1" title="' + escapeHtml(ui('route.earlier')) + '" aria-label="' + escapeHtml(ui('route.earlier')) + '"' + (at === 0 ? ' disabled' : '') + '>↑</button>' +
              '<button type="button" data-route-move="1" title="' + escapeHtml(ui('route.later')) + '" aria-label="' + escapeHtml(ui('route.later')) + '"' + (at === inRoute.length - 1 ? ' disabled' : '') + '>↓</button>' : '') + '</li>';
        };
        const time = this.timeText(sum(inRoute.filter(scene => !scene.hasAttribute('data-skip'))), route.minutes);
        html += '<div class="editor-route-head">' +
          '<label class="editor-field"><span>' + escapeHtml(ui('route.name')) + '</span><input data-route-field="name" maxlength="60" value="' + escapeHtml(route.name) + '"></label>' +
          '<label class="editor-field has-number"><span>' + escapeHtml(ui('route.minutes')) + '</span><input type="number" min="0" max="600" step="1" data-route-field="minutes" value="' + (route.minutes || '') + '"></label>' +
          '<span class="editor-route-total' + (time.over ? ' is-over' : '') + '">' + escapeHtml(time.text) + '</span>' +
          '<span class="editor-buttons">' + (route.order ? '<button type="button" data-route-act="file-order">' + escapeHtml(ui('route.fileOrder')) + '</button>' : '') +
          '<button type="button" data-route-act="delete">' + escapeHtml(ui('route.delete')) + '</button></span></div>' +
          '<p class="editor-note is-tip">' + escapeHtml(ui('route.dragHint')) + '</p>' +
          '<ol class="editor-route-slides">' + inRoute.map(row).join('') +
          (out.length ? '<li class="editor-route-heading">' + escapeHtml(ui('route.leftOutHeading')) + '</li>' + out.map(scene => row(scene, -1)).join('') : '') + '</ol>';
      }
      html += this.compareHtml();   // Compare… (round 23B)
      html += this.fitHtml(route);   // Fit to a time slot (round 17B)
      const box = document.createElement('div');
      box.className = 'editor-routes';
      box.innerHTML = html;
      box.addEventListener('click', event => runSafely('talk versions', () => this.onClick(event)));
      box.addEventListener('change', event => runSafely('talk versions', () => this.onChange(event)));
      box.addEventListener('keydown', event => { if (event.key === 'Enter' && event.target.matches('[data-route-field], [data-fit-field="minutes"]')) event.target.blur(); });   // (Enter puts the name in)
      ['dragstart', 'dragover', 'dragleave', 'drop', 'dragend'].forEach(type => box.addEventListener(type, event => this.onDrag(event)));
      grid.replaceChildren(box);
      const focus = this.focusAfter && this.focusAfter.split(' || ').map(selector => box.querySelector(selector)).find(Boolean);   // (the first of these that is there)
      this.focusAfter = '';
      if (focus) focus.focus({ preventScroll: false });
    },
    /** The version shown in the window, with what changed in it. */
    current() {
      const routes = this.routes();
      return { routes, route: routes.find(route => route.id === this.selected) || null, number: routes.findIndex(route => route.id === this.selected) };
    },
    onClick(event) {
      if (this.onFitClick(event) || this.onCompareClick(event)) return;
      const pick = event.target.closest('[data-route-pick]');
      if (pick) { this.selected = pick.getAttribute('data-route-pick'); this.focusAfter = '[aria-selected="true"]'; this.render(); return; }
      const act = event.target.closest('[data-route-act]'), move = event.target.closest('[data-route-move]');
      const { routes, route } = this.current();
      if (act && act.dataset.routeAct === 'new') {   // a new version: every slide of the full talk, to take out what does not fit
        let name = '';
        for (let count = routes.length + 1; !name || routes.some(other => other.name.toLowerCase() === name.toLowerCase()); count++) name = ui('route.newName', { number: count });
        const id = talkRoutes.makeId(name, new Set(routes.map(other => other.id.toLowerCase())));
        routes.push({ id, name, slides: this.talkScenes().filter(scene => !scene.hasAttribute('data-skip')).map(scene => scene.getAttribute('data-name')), order: false, minutes: 0 });
        this.selected = id;
        this.focusAfter = '[data-route-field="name"]';
        this.save(routes, 'route.historyNew');
        const field = editor.element.querySelector('.editor-routes [data-route-field="name"]');
        if (field) field.select();
        return;
      }
      if (!route) return;
      if (act && act.dataset.routeAct === 'delete') {
        if (!askToConfirm(ui('route.confirmDelete', { name: route.name }))) return;
        this.selected = '';
        this.save(routes.filter(other => other !== route), 'route.historyDelete');
      } else if (act && act.dataset.routeAct === 'file-order') {
        route.order = false;
        this.save(routes, 'route.historyFileOrder');
      } else if (move) {
        const name = move.closest('[data-name]').getAttribute('data-name');
        this.focusAfter = '[data-name="' + CSS.escape(name) + '"] [data-route-move="' + move.getAttribute('data-route-move') + '"]:not([disabled]) || [data-name="' + CSS.escape(name) + '"] [data-route-tick]';   // (the keyboard stays on the slide)
        this.moveSlide(routes, route, name, Number(move.getAttribute('data-route-move')));
      }
    },
    /** Moves a slide of the version `by` places (-1 earlier, 1 later) or before/after another (drag): its own order from now. */
    moveSlide(routes, route, name, by, beside, after) {
      const names = this.scenesOf(route).map(scene => scene.getAttribute('data-name'));
      const from = names.indexOf(name);
      if (from < 0) return;
      names.splice(from, 1);
      let to = beside ? names.indexOf(beside) + (after ? 1 : 0) : from + by;
      if (beside && names.indexOf(beside) < 0) return;
      to = clamp(to, 0, names.length);
      names.splice(to, 0, name);
      route.slides = names;
      route.order = true;
      this.save(routes, 'route.historyOrder');
    },
    onChange(event) {
      if (this.onFitChange(event) || this.onCompareChange(event)) return;
      const input = event.target;
      const { routes, route, number } = this.current();
      if (!route) return;
      if (input.matches('[data-route-tick]')) {
        const name = input.closest('[data-name]').getAttribute('data-name');
        this.focusAfter = '[data-name="' + CSS.escape(name) + '"] [data-route-tick]';
        this.setSlide(number, name, input.checked);
      } else if (input.dataset.routeField === 'name') {
        const name = input.value.trim().slice(0, 60);
        if (name === route.name) return;
        if (!name || routes.some(other => other !== route && other.name.toLowerCase() === name.toLowerCase())) { showToast(ui(name ? 'route.nameTaken' : 'route.nameEmpty')); this.render(); return; }
        route.name = name;   // (its id stays: the window, the address and the other window still mean it)
        this.save(routes, 'route.historyRename');
      } else if (input.dataset.routeField === 'minutes') {
        route.minutes = clamp(Math.round(Number(input.value) || 0), 0, 600);
        this.save(routes, 'route.historyMinutes');
      }
    },
    /** Dragging a slide of the version before or after another one of it. */
    onDrag(event) {
      const row = event.target.closest && event.target.closest('.editor-route-slide:not(.is-out)');
      const box = event.currentTarget;
      const clearMarks = () => box.querySelectorAll('.is-drop-before, .is-drop-after').forEach(other => other.classList.remove('is-drop-before', 'is-drop-after'));
      if (event.type === 'dragstart') {
        if (!row) return;
        this.dragName = row.getAttribute('data-name');
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', this.dragName);
        row.classList.add('is-dragging');
      } else if (event.type === 'dragover') {
        if (!row || !this.dragName) return;
        event.preventDefault();
        const rect = row.getBoundingClientRect(), after = event.clientY > rect.top + rect.height / 2;
        clearMarks();
        row.classList.add(after ? 'is-drop-after' : 'is-drop-before');
      } else if (event.type === 'dragleave') {
        if (row && !row.contains(event.relatedTarget)) row.classList.remove('is-drop-before', 'is-drop-after');
      } else if (event.type === 'drop') {
        event.preventDefault();
        const name = this.dragName;
        this.dragName = '';
        if (!row || !name || row.getAttribute('data-name') === name) { clearMarks(); return; }
        const after = row.classList.contains('is-drop-after');
        const { routes, route } = this.current();
        if (route) this.moveSlide(routes, route, name, 0, row.getAttribute('data-name'), after);
      } else if (event.type === 'dragend') {
        this.dragName = '';
        clearMarks();
        box.querySelectorAll('.is-dragging').forEach(other => other.classList.remove('is-dragging'));
      }
    },
  };

