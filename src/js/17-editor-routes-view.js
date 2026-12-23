//@ Section 17: talk versions while editing (round 304): editorTalkView, the version you work in (the top bar's switcher, left-out slides dimmed or hidden, version numbers and dots in the slide list, overview and slide strip, the status bar's time, plays that pass the version), the Slide tab's version pills and the slide menu's Versions group; pure helpers routePlace, routeMembership, routesWithSlides, routesWithCopies, routeMarksOf.
//@ uses: editor, editorRoutes, editorLayers, editorCommands, editorTouch, escapeHtml, uiIcon, ui, showToast, announce, formatMinutesSeconds (from 17-editor-core-editor, 17-editor-routes, 20-editor-extras, 20c-commands-menus, 20f-editor-touch-start, 03-helpers, 03b-icons, 03c-interface, 04-texts)
//@ where: editor-only
  /* ---- Pure helpers of the talk versions in the editor (tests/talk-routes-304.test.mjs) ---- */
  /** Where slide `name` goes in `route`: at the end, or (a version with its own order) after the version's slides that come before it in the file (`order`: the file's slide names). */
  function routePlace(route, name, order) {
    if (!route.order) return route.slides.length;
    const at = order.indexOf(name);
    let place = 0;
    route.slides.forEach((other, index) => { const where = order.indexOf(other); if (where >= 0 && where < at) place = index + 1; });
    return place;
  }
  /** 'all', 'some' or 'none': how many of the slides `names` version `route` holds. */
  function routeMembership(route, names) {
    const count = names.filter(name => route.slides.includes(name)).length;
    return !count ? 'none' : count === names.length ? 'all' : 'some';
  }
  /** `routes` with the slides `names` put into (`on`) or taken out of version `number`: a slide already in keeps its place, a new one goes where routePlace says (`order`: the file's slide names). */
  function routesWithSlides(routes, number, names, on, order) {
    const route = routes[number];
    if (!route) return routes;
    if (!on) route.slides = route.slides.filter(name => !names.includes(name));
    else names.filter((name, at) => !route.slides.includes(name) && names.indexOf(name) === at).forEach(name => route.slides.splice(routePlace(route, name, order), 0, name));
    return routes;
  }
  /** `routes` with each copy of `pairs` ([original, copy], slide names) in every version that holds its original: right after it, with the original's own time there. */
  function routesWithCopies(routes, pairs) {
    routes.forEach(route => pairs.forEach(([source, copy]) => {
      const at = route.slides.indexOf(source);
      if (at < 0 || route.slides.includes(copy)) return;
      route.slides.splice(at + 1, 0, copy);
      if (route.times && Object.prototype.hasOwnProperty.call(route.times, source)) route.times[copy] = route.times[source];
    }));
    return routes;
  }
  /** The version marks of each slide of the list (`slides`: [{ name, backup }] in file order): { dots (indexes of its versions), number (its place in the active version `active`, an index of `routes`, -1 none; 0 when it has none),
      off (left out of the active version), key (a text that changes when the marks do) }; null for a backup slide or when there are no versions. `sequence`: the active version's slides in the order they are presented. */
  function routeMarksOf(routes, slides, active, sequence) {
    const route = routes[active] || null;
    return slides.map(({ name, backup }) => {
      if (!routes.length || backup) return null;
      const dots = routes.map((one, index) => (one.slides.includes(name) ? index : -1)).filter(index => index >= 0);
      const number = route ? sequence.indexOf(name) + 1 : 0, off = !!route && !route.slides.includes(name);
      return { dots, number, off, key: dots.join(',') + '/' + number + (off ? '/off' : '') + '/' + (route ? route.id : '') };
    });
  }

  /* ---- The version you work in (a view choice: never saved, no undo step, the file stays as it is; kept over Save's reload, as the language is; a new page starts on all slides) ---- */
  const editorTalkView = {
    active: '',     // the id of the version you work in ('' all slides)
    hide: false,    // Hide left-out slides (else they are dimmed)
    dotsShown: 3,   // dots on a slide's line, then "+N"

    /** The version you work in, or null (an undo that took it away goes back to all slides). */
    route() {
      if (!this.active || !editor.model) return null;
      const route = editorRoutes.routes().find(one => one.id === this.active) || null;
      if (!route) this.active = '';
      return route;
    },
    /** The marks of the slides `scenes` (the slide list's, in file order): see routeMarksOf; each with its versions' names. */
    marks(scenes) {
      const routes = editor.model ? editorRoutes.routes() : [];
      if (!routes.length) { this.active = ''; return scenes.map(() => null); }
      const route = this.route(), active = route ? routes.findIndex(one => one.id === route.id) : -1;
      const sequence = route ? editorRoutes.playedOf(route).map(scene => scene.getAttribute('data-name')) : [];
      const marks = routeMarksOf(routes, scenes.map(scene => ({ name: scene.getAttribute('data-name'), backup: scene.hasAttribute('data-backup') })), active, sequence);
      marks.forEach(mark => { if (mark) { mark.names = mark.dots.map(index => routes[index].name); mark.version = route ? route.name : ''; } });
      return marks;
    },
    /** The words of a slide's marks for a screen reader and the tooltip: "In versions: 10 min, Workshop" (and its place in the version you work in, or that it is left out). */
    words(mark) {
      if (!mark) return '';
      const own = mark.names.length ? ui('route.inVersionsList', { names: mark.names.join(', ') }) : ui('route.inNoVersion');
      return mark.off ? ui('route.leftOutOf', { name: mark.version }) + '. ' + own : mark.number ? ui('route.placeIn', { number: mark.number, name: mark.version }) + '. ' + own : own;
    },
    /** The marks as a small row over a slide's picture: up to three coloured dots, "+N", and the place in the version you work in (hidden from screen readers: the line's name says it). */
    markHtml(mark, className) {
      if (!mark || (!mark.dots.length && !mark.number)) return '';
      return '<span class="route-marks ' + className + '" aria-hidden="true" title="' + escapeHtml(this.words(mark)) + '">' + this.dotsHtml(mark) + (mark.number ? '<b class="route-number">' + mark.number + '</b>' : '') + '</span>';
    },
    /** The number column of a slide-list line (round 305): the file's number; with a version on, the place in it big ("–" when left out) and the file's number small under it; then the version dots, never over the picture or the title. */
    numberHtml(index, mark) {
      const dots = mark && mark.dots.length ? '<span class="route-marks editor-slide-routes" aria-hidden="true">' + this.dotsHtml(mark) + '</span>' : '';
      if (!mark || (!mark.number && !mark.off)) return (index + 1) + dots;
      const tip = escapeHtml(ui(mark.off ? 'route.numberTipOut' : 'route.numberTip', { file: index + 1, number: mark.number, name: mark.version }) + '\n' + ui('editor.slideMoveTip'));   // (the numbers' own tooltip keeps the column's: Alt+arrows move the slide)
      return '<b class="route-number' + (mark.off ? ' is-off' : '') + '" title="' + tip + '">' + (mark.off ? ui('route.leftOutNumber') : mark.number) + '</b><small class="route-file-number" title="' + tip + '">' + (index + 1) + '</small>' + dots;
    },
    /** Up to three coloured dots of a slide's versions, then "+N". */
    dotsHtml(mark) {
      return mark.dots.slice(0, this.dotsShown).map(index => '<i class="route-dot is-route-' + (index % 4) + '"></i>').join('') + (mark.dots.length > this.dotsShown ? '<b class="route-more">+' + (mark.dots.length - this.dotsShown) + '</b>' : '');
    },
    /** Puts the marks on the slide strip's item `item` (a tablet's row), and its left-out dimming. */
    putMark(item, mark) {
      const old = item.querySelector(':scope > .route-marks');
      if (old) old.remove();
      item.insertAdjacentHTML('beforeend', this.markHtml(mark, 'film-route-marks'));
      item.classList.toggle('is-off-version', !!mark && mark.off);
    },
    /** The query that passes the version you work in to a play ("route=id"), or ''. */
    routeQuery() { const route = this.route(); return route ? 'route=' + encodeURIComponent(route.id) : ''; },
    /** Play from here's message when a version is on (round 305): it names the version, and says when slide `scene` is left out of it (the play starts at the version's first slide); '' with all slides. */
    playNote(scene) {
      const route = this.route();
      if (!route) return '';
      const out = !!scene && !scene.hasAttribute('data-backup') && !route.slides.includes(scene.getAttribute('data-name'));
      return ui(out ? 'route.playLeftOut' : 'route.playIn', { name: route.name });
    },
    /** The first slide of the version you work in, or null. */
    firstScene() { const route = this.route(); return route ? editorRoutes.playedOf(route)[0] || null : null; },

    /* ---- The switcher in the top bar (beside the language), only with versions ---- */
    /** The button shows the version you work in; hidden without versions. The list hides or dims the left-out slides. */
    renderBar() {
      const element = editor.element;
      if (!element || !editor.model) return;
      const group = element.querySelector('.editor-version-group'), routes = editorRoutes.routes(), route = this.route();
      const list = element.querySelector('.editor-slide-list');
      if (list) list.classList.toggle('hides-off-version', !!route && this.hide);
      if (!group) return;
      group.hidden = !routes.length;
      group.closest('.editor-bar').classList.toggle('has-versions', !!routes.length);   // (round 318: less room for the words beside it)
      const button = group.querySelector('.editor-version-button'), name = route ? route.name : ui('route.allSlides');
      if (button.querySelector('.version-name').textContent !== name) button.querySelector('.version-name').textContent = name;
      button.classList.toggle('is-version', !!route);
      const hiding = !!route && this.hide, eye = button.querySelector('.version-hidden');
      if (eye && eye.hidden === hiding) eye.hidden = !hiding;
      button.setAttribute('aria-label', name + (hiding ? ', ' + ui('route.hiddenNow') : '') + ', ' + ui('route.switchLabel'));
      button.title = name + (hiding ? ' · ' + ui('route.hiddenNow') : '') + ' · ' + ui('route.switchTooltip');
    },
    /** A version's slides and time: "6 slides · 9:30" (of its length, when it has one). */
    sizeText(route) {
      const list = route ? editorRoutes.playedOf(route) : editorRoutes.talkScenes().filter(scene => !scene.hasAttribute('data-skip'));
      const seconds = list.reduce((sum, scene) => sum + editorRoutes.secondsOf(scene, route || undefined), 0);
      return ui(list.length === 1 ? 'route.oneSlide' : 'route.slides', { count: list.length }) + ' · ' + formatMinutesSeconds(seconds) + (route && route.minutes ? ' ' + ui('route.ofPlanned', { time: formatMinutesSeconds(route.minutes * 60) }) : '');
    },
    /** The switcher's menu under `button`: All slides, each version (its slides and time), Hide left-out slides, Manage talk versions…. */
    openMenu(button) {
      const anchor = button || this.anchor();
      if (!anchor) return;
      const routes = editorRoutes.routes();
      if (!routes.length) { editorRoutes.open(); return; }
      const current = this.route() ? this.active : '';
      const row = (value, name, size, index) => '<button role="menuitemradio" data-action="pick-version" data-value="' + escapeHtml(value) + '" aria-checked="' + (value === current) + '"' + (value === current ? ' aria-current="true"' : '') + '>' +
        (index >= 0 ? '<i class="route-dot is-route-' + (index % 4) + '" aria-hidden="true"></i>' : uiIcon('deck')) + '<span class="version-row-text"><span>' + escapeHtml(name) + '</span><small>' + escapeHtml(size) + '</small></span></button>';
      editorLayers.openList(anchor, 'editor-version-menu', row('', ui('route.allSlides'), this.sizeText(null), -1) + routes.map((route, index) => row(route.id, route.name, this.sizeText(route), index)).join('') + '<hr>' +
        '<button role="menuitemcheckbox" data-action="version-hide" aria-checked="' + this.hide + '"' + (current ? '' : ' disabled') + '>' + uiIcon('eyeOff') + '<span>' + escapeHtml(ui('route.hideLeftOut')) + '</span></button>' +
        '<button role="menuitem" data-action="version-manage">' + uiIcon('route') + '<span>' + escapeHtml(ui('route.manageVersions')) + '</span></button>');
    },
    /** What the menu hangs from when the switcher is not in sight (a compact top bar, Ctrl+K): the ⋯ button, else the top bar's title. */
    anchor() {
      const shown = element => !!element && element.getClientRects().length > 0;
      return [editor.element.querySelector('.editor-version-button'), editor.element.querySelector('.editor-more-button'), editor.element.querySelector('.editor-title')].find(shown) || null;
    },
    /** Work in version `id` ('' all slides): the slide list, overview and strip mark its slides, the status bar shows its time. Nothing in the file changes. `quiet`: no message (the caller shows its own). */
    use(id, quiet) {
      const route = editorRoutes.routes().find(one => one.id === id) || null;
      this.active = route ? route.id : '';
      this.redraw();
      if (!quiet) showToast(route ? ui('route.workingIn', { name: route.name, size: this.sizeText(route) }) : ui('route.workingAll', { size: this.sizeText(null) }));   // (round 305: a short message, also said: what you work in now, its slides and time)
    },
    /** Hide left-out slides, or dim them again. */
    toggleHide() {
      this.hide = !this.hide;
      this.redraw();
      announce(ui(this.hide ? 'route.hiddenNow' : 'route.dimmedNow'), true);
    },
    /** Draws what shows the version you work in again: the switcher, the slide list (and strip), the overview and the status bar. */
    redraw() {
      this.renderBar();
      editor.renderSlideList();
      if (editor.overviewOpen()) editorLayers.openOverview({ redraw: true });
      editorCommands.updateStatus();
    },
    /** A press in the switcher's menu (or the status bar's version time). True when it was one. */
    runAction(action, button) {
      if (action === 'version-menu') { this.openMenu(button); return true; }
      if (action === 'pick-version') { editorLayers.closeHistory(); this.use(button.dataset.value || ''); return true; }
      if (action === 'version-hide') { editorLayers.closeHistory(); this.toggleHide(); return true; }
      if (action === 'version-manage' || action === 'version-time') { editorLayers.closeHistory(); if (this.route()) editorRoutes.selected = this.active; editorRoutes.open(true); return true; }
      if (action === 'route-pill') { this.toggleSlides(Number(button.dataset.route)); return true; }
      return false;
    },
    /** The ⋯ menu of a compact top bar: the version you work in as a row of its own (the same choices), when there are versions. */
    addMoreRow(box) {
      const routes = editor.model ? editorRoutes.routes() : [];
      if (!editorTouch.compact || !routes.length) return;
      const row = document.createElement('label'), pick = document.createElement('select');
      row.className = 'editor-more-lang editor-more-version';
      row.innerHTML = '<span>' + escapeHtml(ui('route.switchLabel')) + '</span>';
      pick.className = 'editor-version-select';
      pick.replaceChildren(new Option(ui('route.allSlides'), ''), ...routes.map(route => new Option(route.name, route.id)), new Option(ui('route.manageVersions'), '@manage'));
      pick.value = this.route() ? this.active : '';
      pick.addEventListener('change', () => { editorTouch.closeMore(); if (pick.value === '@manage') this.runAction('version-manage'); else this.use(pick.value); });
      row.append(pick);
      (box.querySelector('.editor-more-lang') || box.querySelector('.editor-more-file')).after(row);
      const hide = document.createElement('label'), tick = document.createElement('input');   // (round 305: Hide left-out slides under it, as in the top bar's menu)
      hide.className = 'editor-more-lang editor-more-version-hide';
      tick.type = 'checkbox';
      tick.checked = this.hide;
      tick.disabled = !this.route();
      hide.innerHTML = '<span>' + escapeHtml(ui('route.hideLeftOut')) + '</span>';
      hide.append(tick);
      tick.addEventListener('change', () => { editorTouch.closeMore(); if (tick.checked !== this.hide) this.toggleHide(); });
      row.after(hide);
    },

    /* ---- The status bar: the version's planned time against its length ---- */
    /** { used, limit (minutes, 0 none), name } of the version you work in, or null. */
    statusTime() {
      const route = this.route();
      if (!route) return null;
      return { used: editorRoutes.playedOf(route).reduce((sum, scene) => sum + editorRoutes.secondsOf(scene, route), 0), limit: route.minutes || 0, name: route.name };
    },

    /* ---- Slides in and out of versions: the Slide tab's pills and the slide menu's Versions group ---- */
    /** The slide names a pill or a menu row changes: the picked slides (with the open one), else the open slide; never a backup slide (it is in every version). */
    targetNames() {
      if (!editor.selected) return [];
      return editor.slideTargets(editor.selected).filter(scene => !scene.hasAttribute('data-backup')).map(scene => scene.getAttribute('data-name'));
    },
    /** 'true', 'mixed' or 'false': whether version `route` holds the slides `names`. */
    stateOf(route, names) { const state = routeMembership(route, names); return state === 'all' ? 'true' : state === 'some' ? 'mixed' : 'false'; },
    /** The tooltip of a pill or a row: what a press does, and how many picked slides the version holds. */
    pillTitle(route, names) {
      const held = names.filter(name => route.slides.includes(name)).length, all = held === names.length && held > 0;
      const what = ui(all ? (names.length > 1 ? 'route.pillRemovePicked' : 'route.pillRemove') : (names.length > 1 ? 'route.pillAddPicked' : 'route.pillAdd'), { name: route.name, count: names.length });
      return names.length > 1 ? ui('route.pillSome', { held, count: names.length }) + '. ' + what : what;
    },
    /** The Slide tab's "In versions": a pill each (pressed, not, or mixed for picked slides), "+" for Talk versions…; without versions, the button that makes one. */
    pillsHtml(scene) {
      if (scene.hasAttribute('data-backup')) return '';
      const routes = editorRoutes.routes(), names = this.targetNames();
      if (!routes.length) return '<div class="editor-route-ticks"><span>' + escapeHtml(ui('route.inVersions')) + '</span><button data-action="talk-versions">' + escapeHtml(ui('route.make')) + '</button></div>';
      const pills = routes.map((route, number) => '<button type="button" class="editor-route-pill" data-action="route-pill" data-route="' + number + '" aria-pressed="' + this.stateOf(route, names) + '" title="' + escapeHtml(this.pillTitle(route, names)) + '">' +
        '<i class="route-dot is-route-' + (number % 4) + '" aria-hidden="true"></i><span>' + escapeHtml(route.name) + '</span></button>').join('');
      return '<div class="editor-route-pills" role="group" aria-label="' + escapeHtml(ui('route.inVersionsGroup')) + '"><span class="editor-route-pills-label">' + escapeHtml(ui('route.inVersions')) + '</span>' + pills +
        '<button type="button" class="editor-route-add" data-action="talk-versions" title="' + escapeHtml(ui('route.manage')) + '" aria-label="' + escapeHtml(ui('route.manage')) + '">' + uiIcon('plus') + '</button></div>';
    },
    /** The Versions group of a slide's ⋯ or right-click menu: a checkable row per version (nothing without versions or for a backup slide). */
    versionRowsHtml(scene) {
      const routes = editorRoutes.routes(), names = this.targetNames();
      if (!routes.length || scene.hasAttribute('data-backup') || !names.length) return '';
      return '<hr><p class="editor-menu-heading">' + escapeHtml(ui('route.menuGroup')) + '</p>' + routes.map((route, number) => '<button role="menuitemcheckbox" data-menu="route-' + number + '" aria-checked="' + this.stateOf(route, names) + '" title="' + escapeHtml(this.pillTitle(route, names)) + '">' +
        '<span class="route-check" aria-hidden="true"></span><span class="menu-label"><i class="route-dot is-route-' + (number % 4) + '" aria-hidden="true"></i> ' + escapeHtml(route.name) + '</span><kbd></kbd></button>').join('');   // (round 305: a check box in front, ticked, half or empty, as the Slide tab's pills)
    },
    /** A pill or a menu row pressed: the slides go into version `number` (all of them, when some or none are in) or out of it (when all are): ONE undo step. */
    toggleSlides(number) {
      const routes = editorRoutes.routes(), route = routes[number], names = this.targetNames();
      if (!route || !names.length) return;
      const on = routeMembership(route, names) !== 'all';
      routesWithSlides(routes, number, names, on, editor.modelScenes().map(scene => scene.getAttribute('data-name')));
      editorRoutes.save(routes, on ? (names.length > 1 ? 'route.historyAddPicked' : 'route.historyAdd') : (names.length > 1 ? 'route.historyRemovePicked' : 'route.historyRemove'));
      const now = editorRoutes.routes().find(one => one.id === route.id) || route;
      showToast(ui(on ? (names.length > 1 ? 'route.addedSome' : 'route.addedOne') : (names.length > 1 ? 'route.removedSome' : 'route.removedOne'), { count: names.length, name: route.name, size: this.sizeText(now) }));   // (round 305: what changed and the version's new size and time, also said)
    },

    /* ---- New and duplicated slides (inside their own undo step) ---- */
    /** New slides `scenes` join the version you work in (not a backup slide). */
    joinActive(scenes) {
      const route = this.route();
      const names = scenes.filter(scene => scene && !scene.hasAttribute('data-backup')).map(scene => scene.getAttribute('data-name'));
      if (!route || !names.length) return;
      const routes = editorRoutes.routes();
      routesWithSlides(routes, routes.findIndex(one => one.id === route.id), names, true, editor.modelScenes().map(scene => scene.getAttribute('data-name')));
      editorRoutes.write(routes);
    },
    /** Slides made from `source` (a split, a gallery): they join every version that holds it. */
    joinWith(source, scenes) {
      const routes = editorRoutes.routes(), held = source.getAttribute('data-name'), order = editor.modelScenes().map(scene => scene.getAttribute('data-name'));
      const names = scenes.filter(scene => !scene.hasAttribute('data-backup')).map(scene => scene.getAttribute('data-name'));
      let changed = false;
      routes.forEach((route, at) => { if (route.slides.includes(held) && names.length) { routesWithSlides(routes, at, names, true, order); changed = true; } });
      if (changed) editorRoutes.write(routes);
    },
    /** Pasted slides that were cut (`entries`: [{ memberships: what copySlides kept, scene }]) go back into the versions they were in (at the place the file's order gives them, with their own time there) and the "can be left out" list (round 314). */
    joinCut(entries) {
      const routes = editorRoutes.routes(), order = editor.modelScenes().map(scene => scene.getAttribute('data-name'));
      let changed = false;
      entries.forEach(({ memberships, scene }) => {
        if (!memberships || scene.hasAttribute('data-backup')) return;
        const name = scene.getAttribute('data-name');
        memberships.routes.forEach(kept => {
          const route = routes.find(one => one.id === kept.id);
          if (!route || route.slides.includes(name)) return;
          route.slides.splice(routePlace(route, name, order), 0, name);
          if (kept.time !== undefined) route.times = Object.assign({}, route.times, { [name]: kept.time });
          changed = true;
        });
        const marks = editorRoutes.optionalStored();
        if (memberships.optional && !marks.includes(name)) editorRoutes.deckElement().setAttribute('data-optional-chapters', JSON.stringify(marks.concat(name)));
      });
      if (changed) editorRoutes.write(routes);
    },
    /** Copies (`pairs`: [original scene, copy scene]) join every version of their original, right after it, and the version you work in. */
    joinCopies(pairs) {
      const routes = editorRoutes.routes();
      if (!routes.length) return;
      const named = pairs.filter(([source, copy]) => !copy.hasAttribute('data-backup')).map(([source, copy]) => [source.getAttribute('data-name'), copy.getAttribute('data-name')]);
      if (named.length) editorRoutes.write(routesWithCopies(routes, named));
      this.joinActive(pairs.map(pair => pair[1]));
    },
  };

