//@ Section 20e: outputScope (round 304), which slides every output of the editor holds: All slides or one talk version, with or without the backup slides; the "Slides to output" bar of Share and export, the Print choice and the version field of Video and Record a take.
//@ uses: editor, editorRoutes, editorTalkView, exportScope, exportStem, fileSlug, escapeHtml, formatMinutesSeconds, lessonPaths, narratedLesson, showToast, ui (from 17-editor-core-editor, 17-editor-routes, 17-editor-routes-view, 17-editor-export, 17-editor-core, 03-helpers, 16-lesson-paths, 03c-interface, 04-texts)
//@ where: editor-only
  /* ---- Which slides the outputs hold ----
     A choice is { choice, backups }: choice '' is All slides, else the number of a talk version in editorRoutes.routes() (as exportScope counts them);
     backups: the backup slides go too (on for All slides, off for a version). The default everywhere is the version the editor works in
     (editorTalkView.active, '' = All slides). Share and export's bar changes it for the cards (kept while the editor works in the same version);
     a card runs its command with the bar's choice (run), and every window it opens starts on it (exportScope.html). Nothing here changes the deck. */
  const outputScope = {
    bar: null,      // { choice (a version's id, '' All slides), backups, active, gone }: the choice made in the bar of Share and export, while the editor works in version `active`
    forced: null,   // { choice, backups }: the choice a card of Share and export runs its command with (only while the command starts)

    /** The id of the version the editor works in ('' = All slides): editorTalkView's, while that version still exists. */
    activeId() { return editorTalkView.route() ? editorTalkView.active : ''; },
    /** The choice of the version the editor works in ('' when it works in All slides or the version is gone). */
    activeChoice() {
      const id = this.activeId(), at = id ? editorRoutes.routes().findIndex(route => route.id === id) : -1;
      return at < 0 ? '' : String(at);
    },
    /** The choice the outputs use now: the card's, else the bar's (for the same version of the editor), else the editor's version. */
    choice() {
      if (this.forced) return this.forced;
      let bar = this.bar;
      const active = this.activeId(), routes = editorRoutes.routes(), number = id => routes.findIndex(route => route.id === id);
      if (bar && bar.active && number(bar.active) < 0) bar.active = active;   // (the editor's version was deleted, not switched: the bar's choice stands)
      if (bar && bar.active === active) {
        if (bar.choice !== '' && number(bar.choice) < 0) {   // (the chosen version was deleted: never another one without saying so)
          bar = this.bar = { choice: active, backups: bar.backups, active, gone: true };
          showToast(this.goneText());
        }
        return { choice: bar.choice === '' ? '' : String(number(bar.choice)), backups: bar.backups };
      }
      const choice = this.activeChoice();
      return { choice, backups: choice === '' };
    },
    /** "The version you chose is gone": what the outputs hold instead (the bar's choice). */
    goneText() {
      const routes = editorRoutes.routes(), at = routes.findIndex(route => route.id === this.bar.choice);
      return ui('output.gone', { name: at < 0 ? ui('route.allSlides') : routes[at].name || ui('route.newName', { number: at + 1 }) });
    },
    /** A choice worked out: { choice, backups, route (null: All slides), scenes (model slides in the order presented), names, whole (the file as it is) }. */
    picked(wanted) {
      const route = wanted && wanted.choice !== '' ? editorRoutes.routes()[Number(wanted.choice)] || null : null;
      const choice = route ? String(wanted.choice) : '', backups = !!(wanted && wanted.backups);
      const scenes = exportScope.scenesFor(choice, backups), names = scenes.map(scene => scene.getAttribute('data-name'));
      const whole = !route && (backups || !editor.modelScenes().some(scene => scene.hasAttribute('data-backup')));
      return { choice, backups, route, scenes, names, whole };
    },
    /** The slides the outputs hold now (picked of choice()). */
    current() { return this.picked(this.choice()); },
    /** The `scope` serialize narrows a copy with (null: the whole file): the names, whether it is one version (its list of versions goes), its file name part and its own times; `lesson`: a narrated copy, which keeps its quizzes' extra help (lessonExtras). */
    serializeScope(picked, lesson) {
      if (!picked || picked.whole) return null;
      return { names: lesson ? picked.names.concat(this.lessonExtras(picked.names)) : picked.names, version: !!picked.route, label: picked.route ? fileSlug(picked.route.name || '') : '', times: picked.route && picked.route.times ? picked.route.times : null, ...(picked.route && picked.route.minutes ? { minutes: picked.route.minutes } : {}) };
    },
    /** The serialize options of a preview tab of these slides (a print, a video, a take): the scope, and the stem its files and PDF title start with. */
    previewOptions(picked) { return { scope: this.serializeScope(picked), stem: exportStem(picked.route) }; },
    /** Runs `work` (a card's command) with `choice` as the outputs' choice; the windows it opens read it at once. */
    run(choice, work) {
      this.forced = { choice: choice.choice, backups: choice.backups };
      try { work(); } finally { this.forced = null; }
    },
    /** True when the deck has talk versions (only then the outputs ask which slides). */
    hasVersions() { return editorRoutes.routes().length > 0; },
    /** The words of a version in a list: "5 min (8 slides, 5:00)", in its own times. */
    versionLabel(route, number) {
      const scenes = editorRoutes.playedOf(route), seconds = scenes.reduce((sum, scene) => sum + editorRoutes.secondsOf(scene, route), 0);
      return ui('scope.version', { name: route.name || ui('route.newName', { number: number + 1 }), count: scenes.length, time: formatMinutesSeconds(seconds) });
    },
    /** The options of a version field: All slides, then each version; `chosen` is selected. */
    optionsHtml(chosen) {
      const all = '<option value=""' + (chosen === '' ? ' selected' : '') + '>' + escapeHtml(ui('output.all', { count: editorRoutes.talkScenes().length })) + '</option>';
      return all + editorRoutes.routes().map((route, number) => '<option value="' + number + '"' + (String(number) === chosen ? ' selected' : '') + '>' + escapeHtml(this.versionLabel(route, number)) + '</option>').join('');
    },

    /* ---- The "Slides to output" bar at the top of Share and export (none without versions, unless backup slides stay left out) ---- */
    /** The bar's markup ('' when the deck has no versions and leaves no backup slide out): round 305, one pill per choice (its name over its slides and time, as the top bar's switcher), not a list box. */
    barHtml() {
      const now = this.choice(), backups = editor.modelScenes().filter(scene => scene.hasAttribute('data-backup')).length;
      const active = this.activeId();
      if (!this.bar || this.bar.active !== active) this.bar = { choice: now.choice === '' ? '' : editorRoutes.routes()[Number(now.choice)].id, backups: now.backups, active };   // (what the bar shows is remembered, also when nothing in it was pressed: deleting that version keeps the backup choice)
      if (!this.hasVersions() && (now.backups || !backups)) return '';
      const pill = (value, name, size) => '<label class="share-scope-pill"><input type="radio" name="share-scope" class="share-scope-radio" value="' + value + '"' + (value === now.choice ? ' checked' : '') + '><span><b>' + escapeHtml(name) + '</b><small>' + escapeHtml(size) + '</small></span></label>';
      return '<div class="share-scope" role="group" aria-labelledby="shareScopeLabel"><span id="shareScopeLabel" class="share-scope-label">' + escapeHtml(ui('output.label')) + '</span>' +
        '<div class="share-scope-version" role="radiogroup" aria-labelledby="shareScopeLabel">' + pill('', ui('route.allSlides'), editorTalkView.sizeText(null)) +
        editorRoutes.routes().map((route, number) => pill(String(number), route.name || ui('route.newName', { number: number + 1 }), editorTalkView.sizeText(route))).join('') + '</div>' +
        (backups ? '<label class="share-scope-backups"><input type="checkbox" class="share-scope-backups-box"' + (now.backups ? ' checked' : '') + '><span>' + escapeHtml(ui('scope.backups', { count: backups })) + '</span></label>' : '') +
        '<span class="share-scope-count" aria-live="polite"></span></div>';
    },
    /** The bar's line under the pills: what each file holds, named ("5 min: each file holds 7 slides, 4:00."). */
    countText(picked) {
      const slides = picked.scenes.length, seconds = picked.scenes.reduce((sum, scene) => sum + editorRoutes.secondsOf(scene, picked.route || undefined), 0);
      return ui(slides === 1 ? 'output.countOne' : 'output.count', { name: picked.route ? picked.route.name : ui('route.allSlides'), count: slides, time: formatMinutesSeconds(seconds) });
    },
    /** Wires the bar in `box`: a change keeps the choice (bar) and calls `changed()` (the cards say what their copy holds again). */
    bindBar(box, changed) {
      const bar = box.querySelector('.share-scope');
      if (!bar) return;
      const backups = bar.querySelector('.share-scope-backups-box'), value = () => (bar.querySelector('.share-scope-radio:checked') || { value: '' }).value;
      const count = () => {
        const line = bar.querySelector('.share-scope-count'), picked = this.current(), onPill = picked.route ? editorRoutes.playedOf(picked.route).length : editorRoutes.talkScenes().filter(scene => !scene.hasAttribute('data-skip')).length;
        const gone = !!(this.bar && this.bar.gone && this.bar.active === this.activeId());
        line.textContent = (gone ? this.goneText() + ' ' : '') + this.countText(picked);
        if (gone) this.bar.gone = false;   // (said once, not at every opening)
        line.classList.toggle('sr-only', !gone && picked.scenes.length === onPill);   // (round 318: the chosen pill already says it: the line shows only when backup or hidden slides make a difference)
      };
      const keep = () => {
        const route = value() === '' ? null : editorRoutes.routes()[Number(value())];
        this.bar = { choice: route ? route.id : '', backups: backups ? backups.checked : false, active: this.activeId() };   // (the version's id: its number moves when versions are deleted or reordered)
        count(); changed();
      };
      bar.querySelectorAll('.share-scope-radio').forEach(radio => radio.addEventListener('change', () => { if (backups) backups.checked = value() === ''; keep(); }));   // (a version: its own slides; the backups are one tick away)
      if (backups) backups.addEventListener('change', keep);
      count();
    },

    /* ---- File › Print or save as PDF (Ctrl+P), a handout, writing lines: with versions, which slides first ---- */
    /** Calls `go(picked)` at once (no versions, or a card of Share and export chose), else after a small window: the version the editor works in or All slides; Enter prints. */
    askPrint(go) {
      if (this.forced || !this.hasVersions()) { go(this.current()); return; }
      const active = this.activeChoice(), routes = editorRoutes.routes();
      const choices = active === '' ? [''].concat(routes.map((route, number) => String(number))) : [active, ''];   // (working in a version: "This version" or All slides; in All slides: each version one press away)
      const dialog = editor.openDialog(ui('output.printTitle'), { icon: 'printer', short: true });   // (a few lines: a narrow card)
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<form class="reading-box output-print"><fieldset class="scope-box"><legend>' + escapeHtml(ui('output.printLegend')) + '</legend>' +
        choices.map(choice => '<label class="editor-check"><input type="radio" name="output-print" value="' + choice + '"' + (choice === active ? ' checked' : '') + '><span>' +
          escapeHtml(choice === '' ? ui('output.all', { count: editorRoutes.talkScenes().length }) : (choice === active ? ui('output.thisVersion') + ' ' : '') + this.versionLabel(routes[Number(choice)], Number(choice))) + '</span></label>').join('') +
        '</fieldset><div class="editor-buttons"><button type="submit" class="is-primary output-print-go">' + escapeHtml(ui('output.print')) + '</button></div></form>';
      const form = grid.querySelector('form');
      const print = event => {
        if (event) event.preventDefault();
        const choice = (form.querySelector('input:checked') || { value: active }).value;
        editor.closeDialog();
        go(this.picked({ choice, backups: choice === '' }));
      };
      form.addEventListener('submit', print);
      form.addEventListener('keydown', event => { if (event.key === 'Enter' && event.target.matches('input[type="radio"]')) print(event); });   // (Enter on a choice prints, as on the button)
      (form.querySelector('input:checked') || form.querySelector('button')).focus();
    },

    /* ---- The version field of Video and Record a take ---- */
    /** A version field for a window that opens a preview tab ('' without versions). */
    fieldHtml() {
      if (!this.hasVersions()) return '';
      return '<label class="editor-field"><span>' + escapeHtml(ui('output.label')) + '</span><select class="output-version">' + this.optionsHtml(this.choice().choice) + '</select></label>';
    },
    /** The slides the version field in `box` chooses (the outputs' choice when it has none): keeps the outputs' backup choice while the version matches, else without them for a version and with them for All slides. */
    fieldPicked(box) {
      const field = box && box.querySelector('.output-version');
      if (!field) return this.current();
      const now = this.choice();
      return this.picked({ choice: field.value, backups: field.value === now.choice ? now.backups : field.value === '' });
    },

    /** Round 304: the slides a narrated copy of `names` must keep as well so its quizzes still work: each answer's extra help that is left out (lessonPaths: a backup or hidden slide, with the rest of its run), found again from the slides added. In file order. */
    lessonExtras(names) {
      const all = editor.modelScenes(), keep = new Set(names), added = new Set(), targets = lessonPaths.targetsIn(all), queue = names.slice();
      while (queue.length) {
        const scene = all.find(item => item.getAttribute('data-name') === queue[0]), quiz = scene && narratedLesson.quizOf(scene);
        queue.shift();
        if (!quiz) continue;
        quiz.cards.forEach(card => {
          const at = lessonPaths.targetOf(card, all);
          if (at >= 0) lessonPaths.runOf(all, at, targets).forEach(member => { const name = all[member].getAttribute('data-name'); if (!keep.has(name)) { keep.add(name); added.add(name); queue.push(name); } });
        });
      }
      return all.map(scene => scene.getAttribute('data-name')).filter(name => added.has(name));
    },
  };
