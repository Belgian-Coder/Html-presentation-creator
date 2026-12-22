//@ Section 17: editorRoutes continued: Compare… (two talk versions side by side), the window render, clicks and drag.
//@ inside: const editorRoutes = { ... } (from 17-editor-routes; the object ends here)
//@ uses: editor, editorLanguages, editorTalkView, escapeHtml, formatMinutesSeconds, scenes, rehearsals, speakers, talkRoutes, parseJsonOr (from 17-editor-core-editor, 17-editor-languages, 17-editor-routes-view, 03-helpers, 02-state, 10-rehearsals, 10-speakers-cues, 10-talk-routes)
//@ where: editor-only
    /* ---- Compare…: two versions side by side, read only ---- */
    madeFrom: null,   // the version just made in the window: { id, name of what it copied } (its tip says so)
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
    /** The planned seconds of a list of slides, in the version `route` (its own times) or the full talk. */
    compareSeconds(list, route) { return list.reduce((sum, scene) => sum + this.secondsOf(scene, route), 0); },
    /** The comparison block under the versions: two pickers, the times, then the slides in groups. */
    compareHtml() {
      if (!this.compare.on) return '';
      const routes = this.routes();
      if (this.compare.a && !routes.some(route => route.id === this.compare.a)) this.compare.a = '';
      if (this.compare.b && !routes.some(route => route.id === this.compare.b)) this.compare.b = routes.length ? routes[0].id : '';
      const label = id => (id ? (routes.find(route => route.id === id) || { name: '' }).name : ui('route.fullTalk'));
      const options = chosen => [''].concat(routes.map(route => route.id)).map(id => '<option value="' + escapeHtml(id) + '"' + (id === chosen ? ' selected' : '') + '>' + escapeHtml(label(id)) + '</option>').join('');
      const listA = this.compareScenes(this.compare.a), listB = this.compareScenes(this.compare.b);
      const routeOf = id => routes.find(route => route.id === id), routeA = routeOf(this.compare.a), routeB = routeOf(this.compare.b);
      const secondsA = this.compareSeconds(listA, routeA), secondsB = this.compareSeconds(listB, routeB), gap = secondsB - secondsA;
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
        group(ui('route.compareOnlyA', { count: onlyA.length, time: formatMinutesSeconds(this.compareSeconds(onlyA, routeA)) }), onlyA.map(scene => slideButton(scene, listA.indexOf(scene) + 1, 0, false))) +
        group(ui('route.compareOnlyB', { count: onlyB.length, time: formatMinutesSeconds(this.compareSeconds(onlyB, routeB)) }), onlyB.map(scene => slideButton(scene, 0, listB.indexOf(scene) + 1, false))) + '</section>';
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
    /** Opens the Talk versions window; round 298: on the first version when the full talk is chosen (what most people come to edit), unless `keep` (Fit my talk's More options…). */
    open(keep) {
      const routes = this.routes();
      if (!keep && routes.length && !routes.some(route => route.id === this.selected)) this.selected = routes[0].id;
      editor.openDialog(ui('route.title'), { done: true, icon: 'route', xl: true });
      this.render();
    },
    /** Draws the window: a tab per version (the full talk first), then the chosen version's name, length and slides. */
    render() {
      const grid = editor.element.querySelector('.editor-dialog .editor-template-grid');
      if (this.madeFrom) { const made = this.madeFrom; setTimeout(() => { if (this.madeFrom === made) this.madeFrom = null; }, 0); }   // (the tip names the copied version once: the draws of the same press show it, the next draw says the drag hint again)
      const routes = this.routes();
      const number = routes.findIndex(route => route.id === this.selected);
      if (number < 0) this.selected = '';
      const route = routes[number] || null;
      const talk = this.talkScenes();
      let html = this.tabsHtml(routes, talk);
      html += route ? this.routeHtml(route, talk) : '<p class="editor-note is-tip">' + escapeHtml(ui('route.fullNote')) + '</p>' +
        (routes.length ? '' : '<div class="editor-route-empty"><p>' + escapeHtml(ui('route.emptyCard')) + '</p><button type="button" class="is-primary" data-route-act="new">' + escapeHtml(ui('route.newVersion')) + '</button></div>');   // (round 298: no version yet: making one is the main button)
      html += this.compareHtml();   // Compare…
      html += this.fitHtml(route);   // Fit my talk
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
    /** The seconds the slides in `list` take together (in version `route`, with its own times). */
    secondsSum(list, route) { return list.reduce((total, scene) => total + this.secondsOf(scene, route), 0); },
    /** The version tabs (the full talk and each version, with its slides and time) and the New and Compare buttons. */
    tabsHtml(routes, talk) {
      const tab = (id, label, list, minutes, route) => {
        list = id ? list.filter(scene => !scene.hasAttribute('data-skip')) : list;   // (a version counts what is played; the full talk counts its slides, as the counter does)
        const emptied = !!id && !list.length, time = emptied ? { text: ui('route.noSlides'), over: true } : this.timeText(this.secondsSum(list.filter(scene => !scene.hasAttribute('data-skip')), route), minutes);   // (a version whose slides are all gone says so, not "0 slides · 0:00 of 5:00 · 5:00 to spare")
        return '<button type="button" role="tab" data-route-pick="' + escapeHtml(id) + '" aria-selected="' + (id === this.selected) + '"' + (time.over ? ' class="is-over"' : '') + '><b>' + escapeHtml(label) + '</b><small>' +
          escapeHtml(emptied ? time.text : ui(list.length === 1 ? 'route.oneSlide' : 'route.slides', { count: list.length }) + ' · ' + time.text) + '</small></button>';
      };
      return '<p class="editor-note">' + escapeHtml(ui('route.windowNote')) + '</p><div class="editor-route-tabs" role="tablist" aria-label="' + escapeHtml(ui('route.tabsLabel')) + '">' +
        tab('', ui('route.fullTalk'), talk, parseInt(this.deckElement().getAttribute('data-talk-minutes'), 10) || 0) +
        routes.map(other => tab(other.id, other.name, this.scenesOf(other), other.minutes, other)).join('') +
        '<button type="button" data-route-act="new">' + escapeHtml(ui('route.newVersion')) + '</button>' +
        (routes.length ? '<button type="button" data-route-act="compare" title="' + escapeHtml(ui('route.compareTooltip')) + '">' + escapeHtml(ui('route.compare')) + '</button>' : '') + '</div>';
    },
    /** The open version: name, minutes and total, its buttons, and its slides in order, then the ones left out. */
    routeHtml(route, talk) {
      let html = '';
      const inRoute = this.scenesOf(route), out = talk.filter(scene => !inRoute.includes(scene)), files = editor.modelScenes();
      const row = (scene, at) => {
        const name = scene.getAttribute('data-name'), on = at >= 0;
        return '<li class="editor-route-slide' + (on ? '' : ' is-out') + '" data-name="' + escapeHtml(name) + '"' + (on ? ' draggable="true"' : '') + '>' +
          (on ? '<span class="editor-route-grip" aria-hidden="true">⠿</span>' : '<span class="editor-route-grip"></span>') +
          '<label><input type="checkbox" data-route-tick' + (on ? ' checked' : '') + '><b>' + (on ? at + 1 : '–') + '</b>' + this.slideWordsHtml(scene, files) + '</label>' +
          '<small>' + formatMinutesSeconds(this.secondsOf(scene, route)) + '</small>' +
          (on ? '<button type="button" data-route-move="-1" title="' + escapeHtml(ui('route.earlier')) + '" aria-label="' + escapeHtml(ui('route.earlier')) + '"' + (at === 0 ? ' disabled' : '') + '>↑</button>' +
            '<button type="button" data-route-move="1" title="' + escapeHtml(ui('route.later')) + '" aria-label="' + escapeHtml(ui('route.later')) + '"' + (at === inRoute.length - 1 ? ' disabled' : '') + '>↓</button>' : '') + '</li>';
      };
      const emptied = !inRoute.length, time = emptied ? { text: ui('route.noSlides'), over: true } : this.timeText(this.secondsSum(inRoute.filter(scene => !scene.hasAttribute('data-skip')), route), route.minutes);
      html += '<div class="editor-route-head">' +
        '<label class="editor-field"><span>' + escapeHtml(ui('route.name')) + '</span><input data-route-field="name" maxlength="60" value="' + escapeHtml(route.name) + '"></label>' +
        '<label class="editor-field has-number"><span>' + escapeHtml(ui('route.minutes')) + '</span><input type="number" min="0" max="600" step="1" data-route-field="minutes" value="' + (route.minutes || '') + '"></label>' +
        '<span class="editor-route-total' + (time.over ? ' is-over' : '') + '">' + escapeHtml(time.text) + '</span>' +
        '<span class="editor-buttons">' + (route.order ? '<button type="button" data-route-act="file-order">' + escapeHtml(ui('route.fileOrder')) + '</button>' : '') +
        (emptied ? '<button type="button" class="is-primary" data-route-act="pick">' + escapeHtml(ui('route.pickSlides')) + '</button>' : '') + '</span></div>' +
        '<p class="editor-note is-tip">' + escapeHtml(this.madeFrom && this.madeFrom.id === route.id ? ui('route.madeFrom', { name: this.madeFrom.name }) : ui('route.dragHint')) + '</p>' +   // (round 305: a new version says what it copied and what to do next)
        '<div class="editor-route-more"><details class="editor-route-link"><summary>' + escapeHtml(ui('route.linkTitle')) + '</summary><p class="editor-note">' + escapeHtml(ui('route.linkNote')) + '</p><div class="editor-buttons"><code>?route=' + escapeHtml(route.id) + '</code><button type="button" data-route-act="copy-link">' + escapeHtml(ui('route.copyLink')) + '</button></div></details>' +   // (round 298: the address of a version, folded away)
        '<button type="button" class="editor-route-delete" data-route-act="delete">' + escapeHtml(ui('route.delete')) + '</button></div>' +   // (round 324: quiet, and apart from the name, the length and the slides)
        '<ol class="editor-route-slides">' + inRoute.map(row).join('') +
        (out.length ? '<li class="editor-route-heading">' + escapeHtml(ui('route.leftOutHeading')) + '</li>' + out.map(scene => row(scene, -1)).join('') : '') + '</ol>';
      return html;
    },
    /** A slide's words in the window's rows (round 305): its own heading, then its chapter (when that differs) and its number in the file as a small tag, so the slides of one chapter differ. `files`: the file's slides. */
    slideWordsHtml(scene, files) {
      const heading = editorLanguages.headingOf(scene), chapter = editorLanguages.titleOf(scene) || scene.getAttribute('data-title') || '';
      const tag = (chapter && chapter !== heading ? chapter + ' · ' : '') + ui('route.fileSlide', { number: files.indexOf(scene) + 1 });
      return '<span class="editor-route-words"><span>' + escapeHtml(heading) + '</span><em>' + escapeHtml(tag) + '</em></span>';
    },
    /** Copies the address that opens this file on version `route` (?route=id) to the clipboard, and says so. */
    copyLink(route) {
      const link = location.href.split('#')[0].split('?')[0] + '?route=' + encodeURIComponent(route.id);
      const done = () => showToast(ui('route.linkCopied', { link }));
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(done, () => showToast(link)); else showToast(link);
    },
    /** The version shown in the window, with what changed in it. */
    current() {
      const routes = this.routes();
      return { routes, route: routes.find(route => route.id === this.selected) || null, number: routes.findIndex(route => route.id === this.selected) };
    },
    /** A click in the Talk versions window. */
    onClick(event) {
      if (this.onFitClick(event) || this.onCompareClick(event)) return;
      const pick = event.target.closest('[data-route-pick]');
      if (pick) { this.selected = pick.getAttribute('data-route-pick'); this.focusAfter = '[aria-selected="true"]'; this.render(); return; }
      const act = event.target.closest('[data-route-act]'), move = event.target.closest('[data-route-move]');
      const { routes, route } = this.current();
      if (act && act.dataset.routeAct === 'new') {   // a new version (round 305): a copy of the version you work in (its slides, order, length and times), else every slide of the talk, to take out what does not fit; the editor works in it at once
        let name = '';
        for (let count = routes.length + 1; !name || routes.some(other => other.name.toLowerCase() === name.toLowerCase()); count++) name = ui('route.newName', { number: count });
        const id = talkRoutes.makeId(name, new Set(routes.map(other => other.id.toLowerCase())));
        const from = routes.find(other => other.id === editorTalkView.active) || null;
        routes.push(from ? Object.assign({ id, name, slides: from.slides.slice(), order: !!from.order, minutes: from.minutes || 0 }, from.times ? { times: Object.assign({}, from.times) } : {})
          : { id, name, slides: this.talkScenes().filter(scene => !scene.hasAttribute('data-skip')).map(scene => scene.getAttribute('data-name')), order: false, minutes: 0 });
        this.selected = id;
        this.madeFrom = { id, name: from ? from.name : ui('route.allSlides') };
        this.focusAfter = '[data-route-field="name"]';
        this.save(routes, 'route.historyNew');
        editorTalkView.use(id);
        const field = editor.element.querySelector('.editor-routes [data-route-field="name"]');
        if (field) field.select();
        return;
      }
      if (!route) return;
      if (act && act.dataset.routeAct === 'copy-link') { this.copyLink(route); return; }
      if (act && act.dataset.routeAct === 'pick') { const first = editor.element.querySelector('.editor-routes [data-route-tick]'); if (first) first.focus(); return; }   // (a version without slides: the keyboard goes to the first slide to tick)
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
      route.slides = names.concat(route.slides.filter((slide, at) => !names.includes(slide) && route.slides.indexOf(slide) === at));   // (its slides that are backup slides now are not in the list, and stay in the version)
      route.order = true;
      this.save(routes, 'route.historyOrder');
    },
    /** A field in the Talk versions window changed. */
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

