//@ Section 17: linkMap, the Links between slides window (every link that jumps to a slide, and whether it still lands there).
//@ uses: editor, slideRefs, agenda, editorRoutes, ui, escapeHtml, editorCanvas, emptyState, editorTools, showToast (from 17-editor-core-editor, 03-helpers-slide-refs, 07-components-agenda-morph, 17-editor-routes, 04-texts, 03-helpers, 18-editor-canvas, 20-editor-gallery, 19-tools-animations-2, 03c-interface)
//@ where: editor-only
  /* ---- Links between slides… (Slide menu, and All slides › Links between slides) ----
     Every link in the file that jumps to a slide, one row each, in slide order: an agenda item (data-goto), a button or
     shape with a link (data-goto), a text link to a slide (<a href="#name">) and the end of an agenda chapter
     (data-until). A row says where the link is, what it says and which slide it goes to. A slide that is not there is
     red (broken). With a talk version chosen, a link from a slide of that version to a slide outside it is flagged
     (a backup slide is a fine target), and the links on slides outside it are dimmed. A click on a row goes to the link
     on its slide; Fix… / Change… picks another slide from a list: one undo step. */
  const linkMap = {
    version: '',       // the id of the talk version looked at ('' : the full talk)
    fixing: -1,        // the row whose list of slides is open
    grid: null,        // the window's content while it is open
    links: [],         // the rows drawn: { scene, element, kind, field, target, label }

    /** Every link of the presentation as rows, in slide order (nothing in the speaker notes: it does not work there). */
    collect() {
      const rows = [];
      editor.modelScenes().forEach(scene => slideRefs([scene]).filter(ref => ref.attribute !== 'data-branch' && ref.attribute !== 'data-rejoin' && !ref.node.closest('.speaker-notes')).forEach(({ node: element, attribute, target }) => {
        const words = (element.querySelector('b, strong, h3') || element).textContent.replace(/\s+/g, ' ').trim();
        const label = words.length > 48 ? words.slice(0, 46) + '…' : words;
        const kind = attribute === 'data-until' ? 'until' : attribute === 'href' ? 'text' : element.matches('.agenda-item') ? 'agenda' : 'link';
        rows.push({ scene, element, kind, field: attribute, target, label });
      }));
      return rows;
    },
    /** The facts about a row against the file and the chosen talk version: { broken, backup, outside, leaves }. */
    judge(row, byName, inVersion, places) {
      const target = byName.get(row.target);
      const broken = !target, backup = !!target && target.hasAttribute('data-backup');
      const outside = !!inVersion && !inVersion.has(row.scene.getAttribute('data-name'));   // (the link sits on a slide this version does not show)
      // an agenda item whose chapter ends before it starts (in the order of the version, or of the file): it is a chapter of one slide
      let pair = false;
      if (places && row.kind === 'until' && !outside) {
        const first = row.element.getAttribute('data-goto'), until = row.element.getAttribute('data-until');
        pair = !!first && !!until && places.has(first) && places.has(until) && places.get(until) < places.get(first);
      }
      return { broken, backup, outside, pair, leaves: !!inVersion && !outside && !broken && !backup && !inVersion.has(row.target) };
    },
    /** The talk version chosen in the window (null: the full talk). */
    chosenRoute() { return this.version ? editorRoutes.routes().find(entry => entry.id === this.version) || null : null; },
    /** The place of each slide name in the order presented: the chosen version's own order, else the file's. */
    versionPlaces() {
      const route = this.chosenRoute();
      const list = route ? editorRoutes.scenesOf(route) : editor.modelScenes();
      return new Map(list.map((scene, at) => [scene.getAttribute('data-name'), at]));
    },
    /** The slides of the chosen version as a set of names (null for the full talk). */
    versionNames() {
      const route = this.chosenRoute();
      return route ? new Set(editorRoutes.scenesOf(route).map(scene => scene.getAttribute('data-name'))) : null;
    },

    /** The All slides tab: how many links, how many broken, and the button. */
    panelHtml() {
      const byName = new Map(editor.modelScenes().map(scene => [scene.getAttribute('data-name'), scene]));
      const rows = this.collect();
      const broken = rows.filter(row => !byName.has(row.target)).length;
      return '<h4 data-ui="linkmap.section"></h4><p class="editor-note">' + escapeHtml(ui('linkmap.panelNote', { count: rows.length, broken })) + '</p>' +
        '<div class="editor-buttons"><button data-action="link-map" data-ui="cmd.linkMap"></button></div>';
    },
    /** Opens the links window. */
    open() {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('linkmap.title'), { done: true, icon: 'link' });
      this.grid = dialog.querySelector('.editor-template-grid');
      this.fixing = -1;
      this.render();
    },
    /** True while the links window is open. */
    isShown() { return !!this.grid && this.grid.isConnected && !!this.grid.querySelector('.linkmap-box') && !this.grid.closest('.editor-dialog').hidden; },

    /** Draws the window: the version, the summary and a row per link. */
    render() {
      const scenesNow = editor.modelScenes(), byName = new Map(scenesNow.map(scene => [scene.getAttribute('data-name'), scene]));
      const inVersion = this.versionNames();
      this.links = this.collect();
      const slideName = scene => (scenesNow.indexOf(scene) + 1) + '. ' + (scene.getAttribute('data-title') || scene.getAttribute('data-name'));
      const places = this.versionPlaces();
      const facts = this.links.map(row => this.judge(row, byName, inVersion, places));
      const broken = facts.filter(fact => fact.broken).length, leaves = facts.filter(fact => fact.leaves).length, pairs = facts.filter(fact => fact.pair).length;
      const routes = editorRoutes.routes();
      if (this.version && !routes.some(route => route.id === this.version)) this.version = '';
      const versions = '<label class="linkmap-field"><span>' + escapeHtml(ui('linkmap.version')) + '</span><select class="linkmap-version">' +
        '<option value="">' + escapeHtml(ui('linkmap.allSlides')) + '</option>' + routes.map(route => '<option value="' + escapeHtml(route.id) + '"' + (route.id === this.version ? ' selected' : '') + '>' + escapeHtml(route.name) + '</option>').join('') + '</select></label>';
      const slideChoice = (row, fact) => '<div class="linkmap-fixer"><label><span>' + escapeHtml(ui('linkmap.pick')) + '</span><select class="linkmap-pick">' +
        (fact.broken ? '<option value="" disabled selected>' + escapeHtml(ui('linkmap.choose')) + '</option>' : '') + scenesNow.filter(scene => scene !== row.scene || row.kind === 'until').map(scene => {
          const name = scene.getAttribute('data-name'), away = inVersion && !scene.hasAttribute('data-backup') && !inVersion.has(name);
          return '<option value="' + escapeHtml(name) + '"' + (name === row.target ? ' selected' : '') + '>' + escapeHtml(slideName(scene) + (away ? ' (' + ui('linkmap.notInVersion') + ')' : '')) + '</option>';
        }).join('') + '</select></label><button type="button" class="linkmap-use is-primary">' + escapeHtml(ui('linkmap.use')) + '</button><button type="button" class="linkmap-cancel">' + escapeHtml(ui('linkmap.cancel')) + '</button></div>';
      const rowHtml = (row, index) => {
        const fact = facts[index], target = byName.get(row.target);
        const flags = (fact.broken ? '<span class="linkmap-flag is-broken">' + escapeHtml(ui('linkmap.broken')) + '</span>' : '') + (fact.leaves ? '<span class="linkmap-flag is-leaves">' + escapeHtml(ui('linkmap.leaves')) + '</span>' : '') + (fact.pair ? '<span class="linkmap-flag is-leaves">' + escapeHtml(ui('linkmap.badPair')) + '</span>' : '') +
          (fact.backup ? '<span class="linkmap-flag">' + escapeHtml(ui('linkmap.backup')) + '</span>' : '') + (fact.outside ? '<span class="linkmap-flag">' + escapeHtml(ui('linkmap.outside')) + '</span>' : '');
        return '<li class="linkmap-row' + (fact.broken ? ' is-broken' : '') + (fact.leaves ? ' is-leaves' : '') + (fact.pair ? ' is-leaves' : '') + (fact.outside ? ' is-outside' : '') + '" data-index="' + index + '">' +
          '<button type="button" class="linkmap-go" title="' + escapeHtml(ui('linkmap.goTooltip')) + '"><span class="linkmap-from">' + escapeHtml(slideName(row.scene)) + '</span>' +
          '<span class="linkmap-kind">' + escapeHtml(ui('linkmap.kind_' + row.kind)) + (row.label ? ' · “' + escapeHtml(row.label) + '”' : '') + '</span>' +
          '<span class="linkmap-to">→ ' + escapeHtml(target ? slideName(target) : '“' + row.target + '”') + '</span></button>' +
          '<span class="linkmap-flags">' + flags + '</span>' +
          '<button type="button" class="linkmap-fix">' + escapeHtml(ui(fact.broken || fact.leaves || fact.pair ? 'linkmap.fix' : 'linkmap.change')) + '</button>' +
          (this.fixing === index ? slideChoice(row, fact) : '') + '</li>';
      };
      const summary = [ui('linkmap.summary', { count: this.links.length }), broken ? ui('linkmap.summaryBroken', { count: broken }) : '', leaves ? ui('linkmap.summaryLeaves', { count: leaves }) : '', pairs ? ui(pairs === 1 ? 'linkmap.summaryPairOne' : 'linkmap.summaryPair', { count: pairs }) : ''].filter(Boolean).join(' · ');
      this.grid.innerHTML = '<div class="linkmap-box">' + (this.links.length ? '<p class="editor-note is-tip">' + escapeHtml(ui('linkmap.intro')) + '</p>' + (routes.length ? versions : '') +
        '<p class="linkmap-summary' + (broken ? ' has-broken' : '') + '">' + escapeHtml(summary) + '</p><ul class="linkmap-list">' + this.links.map(rowHtml).join('') + '</ul>' :
        emptyState('link', 'linkmap.noneTitle', 'linkmap.none')) + '</div>';
      const box = this.grid.querySelector('.linkmap-box');
      box.addEventListener('click', event => this.onClick(event));
      const select = box.querySelector('.linkmap-version');
      if (select) select.addEventListener('change', () => { this.version = select.value; this.fixing = -1; this.render(); });
      const open = box.querySelector('.linkmap-pick');
      if (open) open.focus({ preventScroll: false });
    },
    /** A click in a link's row: Fix (choose another slide), Cancel, Use the slide chosen, or Go to the link. */
    onClick(event) {
      const item = event.target.closest('.linkmap-row');
      if (!item) return;
      const index = Number(item.dataset.index), row = this.links[index];
      if (!row) return;
      if (event.target.closest('.linkmap-fix')) { this.fixing = this.fixing === index ? -1 : index; this.render(); }
      else if (event.target.closest('.linkmap-cancel')) { this.fixing = -1; this.render(); }
      else if (event.target.closest('.linkmap-use')) this.use(row, item.querySelector('.linkmap-pick').value);
      else if (event.target.closest('.linkmap-go')) this.goTo(row);
    },
    /** The window closes, the slide opens with the link's element selected. */
    goTo(row) {
      editor.closeDialog();
      editorTools.goToFinding(row.scene, row.element);
      if (editorCanvas.selected) { editor.panelTab = 'element'; editor.renderPanel(); }
    },
    /** The link goes to the slide `name` instead (one undo step), then the window is drawn again. */
    use(row, name) {
      const target = editor.modelScenes().find(scene => scene.getAttribute('data-name') === name);
      if (!target || !row.element.isConnected) { if (!name) showToast(ui('linkmap.choose')); else this.render(); return; }
      editor.nextLabel = ui('linkmap.historyFix', { name: target.getAttribute('data-title') || name });
      try {
        editor.edit(() => {
          if (row.field === 'href') row.element.setAttribute('href', '#' + name);
          else row.element.setAttribute(row.field, name);
        }, { node: row.element });
      } finally { editor.nextLabel = null; }
      this.fixing = -1;
      showToast(ui('linkmap.fixed', { name: target.getAttribute('data-title') || name }));
      if (this.isShown()) this.render();
    },
  };

