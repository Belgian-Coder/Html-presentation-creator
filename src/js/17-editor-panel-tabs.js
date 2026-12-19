//@ Section 17: editor methods that draw the right panel's tabs, the tab line and the folding sections.
//@ inside: const editor = { ... } (from 17-editor-templates-dialog)
//@ uses: editor, designIdeas, editorTools, editorCanvas, editorLayers, menuMode (from 17-editor-core-editor, 17-editor-design-ideas, 19-tools-animations-2, 18-editor-canvas, 20-editor-extras, 20c-commands-menu-mode)
//@ where: editor-only
    /* ---- The panel (right): the Slide and Presentation tabs; the Element tab is in section 18, Animations in 19 ---- */
    renderPanel() { this.redrawParts.delete('panel'); this.drawPanel(); designIdeas.followSoon(); },
    /** Draws the open tab of the panel (renderPanel calls it in English). */
    drawPanel() {
      if (this.keepPanel || this.holdPanel) return;   // (a number typed on a tablet goes in while its field keeps the keyboard: js 20f applyNumber)
      this.panelStale = false;
      const body = this.element.querySelector('.editor-panel-body');
      body.id = 'editorPanelBody';
      const focusBefore = this.focusSignature(body);
      if (this.shownTab === 'deck') this.deckScroll = body.scrollTop;   // (the All slides tab, with the check list, comes back where it was)
      this.element.querySelectorAll('.editor-tabs button').forEach(tab => {
        tab.hidden = !menuMode.tabShown(tab.dataset.tab, this.panelTab);   // (Simple menus: no Layers or Code tab until it is opened)
        tab.classList.toggle('is-selected', tab.dataset.tab === this.panelTab);
        tab.setAttribute('aria-selected', String(tab.dataset.tab === this.panelTab));
        if (tab.dataset.tab === this.panelTab) body.setAttribute('aria-label', tab.querySelector('.tab-label').textContent);   // (the panel is named by its tab)
        tab.id = 'editorTab-' + tab.dataset.tab;
        tab.setAttribute('aria-controls', 'editorPanelBody');
        tab.tabIndex = tab.dataset.tab === this.panelTab ? 0 : -1;   // one Tab stop for the tabs; ← → go between them
      });
      const head = this.element.querySelector('.editor-panel .editor-dock-head > b'), selectedTab = this.element.querySelector('.editor-tabs .is-selected .tab-label');
      if (head && selectedTab) head.dataset.tabName = selectedTab.textContent;   // (the header says which tab is open: "Properties · Slide")
      this.placeTabLine();
      if (this.panelTab === 'element') body.innerHTML = editorCommands.panelTipHtml() + editorCanvas.elementPanelHtml();   // (a first-time tip: its first line, js 20c tipFor)
      else if (this.panelTab === 'animations') body.innerHTML = editorTools.animationsPanelHtml();
      else if (this.panelTab === 'layers') { body.innerHTML = editorLayers.panelHtml(); editorLayers.applyLayerFilter(body); }
      else if (this.panelTab === 'deck') body.innerHTML = this.deckPanelHtml();
      else if (this.panelTab === 'code') body.innerHTML = editorCode.panelHtml();   // section 20e
      else if (this.panelTab === 'comments') body.innerHTML = editorComments.panelHtml();   // section 20
      else body.innerHTML = (editorCanvas.selected ? '' : '<p class="editor-note is-tip" data-ui="cmd.panelStartHint"></p>') + this.slidePanelHtml();   // (nothing selected: first how to start)
      runSafely('timeline', () => editorTimeline.render());   // the animation panel follows (section 20d)
      applyInterfaceTexts(body);
      editorHelp.markHelp(body);   // each explanation behind a small ⓘ while Tips are off (section 20e)
      editorGallery.upgradeFields(body);   // (font, border, space inside, shadow, speed: a button with the value that opens a gallery; section 20)
      body.classList.toggle('is-cards', ['element', 'slide', 'deck'].includes(this.panelTab));   // (the Element, Slide and All slides tabs: each section a card)
      if (this.panelTab === 'slide') runSafely('look picture', () => this.mountLookPicture(body));
      runSafely('panel controls', () => editorControls.upgrade(body));   // (icon buttons, swatches, steppers, sliders; js 18)
      if (this.panelTab === 'element') runSafely('video trim', () => videoTrim.mount(body));   // (a video's strip of frames and its two handles)
      this.markFieldRows(body);   // (after the rows mounted above are in)
      if (['element', 'slide', 'deck'].includes(this.panelTab)) runSafely('panel sections', () => this.foldSections(body));
      body.querySelectorAll('details.anim-pace > summary').forEach(summary => summary.addEventListener('click', () => { editorTools.paceOpen = !summary.parentElement.open; }));
      body.querySelectorAll('h4').forEach(heading => { heading.setAttribute('role', 'heading'); heading.setAttribute('aria-level', '2'); });   // (the panel's sections come after the slide on the canvas (h1, h2): no level skipped; the look stays that of h4)
      const top = this.panelTab === 'deck' ? this.deckScroll || 0 : 0;
      if (this.shownTab !== this.panelTab && (this.shownTab !== undefined || top)) body.scrollTop = top;   // (another tab starts at its top; the first drawing is at its top already: no layout read before the editor's first frame)
      if (this.shownTab !== this.panelTab) playAgain(body, 'is-switching');   // (a new tab fades in; a redraw after a change does not)
      if (this.shownTab !== this.panelTab) runSafely('step tags', () => editorCanvas.drawEffectHints());   // the click numbers on the slide come and go with the Animations tab
      this.shownTab = this.panelTab;   // (the tab whose controls are in the panel now: focusSignature)
      editorComments.markTab(this.element);   // the open comments counted on their tab
      if (this.panelTab === 'comments') editorComments.afterRender(body);
      this.restoreFocus(body, focusBefore);
      if (this.panelTab === 'element') editorCanvas.takeNumberFocus(body);   // (a click on a number: the Counts up to field gets the cursor)
      if (editorForm.on) runSafely('form view', () => editorForm.render());   // the form view follows every change (section 20g)
      if (editorOutline.on) runSafely('outline view', () => editorOutline.follow());   // so does the Outline view (17-editor-outline-view)
      runSafely('find bar', () => editorFind.refresh());   // the Find and replace bar looks again and lights the matches (section 20)
    },
    /** The line under the open tab slides there (css: .editor-tabs::after); a row that changes size puts it right again.
        Measured in the next frame, when the page is laid out anyway (a panel just drawn is not laid out twice). */
    placeTabLine(laidOut) {
      const tabs = this.element.querySelector('.editor-tabs');
      if (!tabs.lineWatch && typeof ResizeObserver === 'function') { tabs.lineWatch = new ResizeObserver(() => this.placeTabLine(true)); tabs.lineWatch.observe(tabs); }
      if (!laidOut) {
        if (!tabs.lineFrame) tabs.lineFrame = requestAnimationFrame(() => { tabs.lineFrame = 0; this.placeTabLine(true); });
        return;
      }
      const tab = tabs.querySelector('.is-selected');
      if (!tab || !tab.offsetWidth) return;   // (the tabs are not on screen now: the observer comes back when they are)
      tabs.style.setProperty('--line-x', tab.offsetLeft + 'px');
      tabs.style.setProperty('--line-y', tab.offsetTop + tab.offsetHeight - 2 + 'px');
      tabs.style.setProperty('--line-w', tab.offsetWidth + 'px');
      tabs.classList.add('has-line');
      requestAnimationFrame(() => tabs.classList.add('is-placed'));   // (the first place is taken without a slide)
    },
    /** A row made only of fields gets is-fields (css editor-core-2: it wraps, one field per line in a narrow panel); a row with buttons stays as it is. */
    markFieldRows(body) {
      body.querySelectorAll('.editor-row').forEach(row => row.classList.toggle('is-fields', Array.from(row.children).every(child => child.classList.contains('editor-field'))));
    },
    /** The panel's sections (a heading and what follows it, up to the next heading) fold away with a click on their
        heading (or Enter), as in Figma or Blender, so a long panel shows what you use. What you fold or open is
        remembered in this browser; the rare ones start folded (FOLDED_AT_FIRST), unless the element uses them. */
    foldSections(body) {
      const remembered = this.foldedSections(), selected = editorCanvas.selected;
      const FOLDED_AT_FIRST = {
        'editor.sectionAdvanced': () => !(selected && ['data-animation', 'data-morph', 'data-goto', 'data-href', 'data-editor-name'].some(name => selected.hasAttribute(name))),
        'editor.sectionNarrated': () => { const answer = selected && selected.closest('.quiz-answers > *'); return !(answer && (answer.hasAttribute('data-feedback') || answer.hasAttribute('data-branch'))); },   // (only matters for a narrated lesson copy)
        'editor.sectionTemplate': () => true, 'editor.sectionFind': () => true, 'media.section': () => true, 'linkmap.section': () => true, 'data.panelSection': () => true,   // (the rare ones of the Slide and All slides tabs)
      };
      const cards = body.classList.contains('is-cards');
      Array.from(body.querySelectorAll(':scope > h4')).forEach(head => {
        const key = head.getAttribute('data-ui') || head.textContent.trim();
        const section = document.createElement('div');
        section.className = 'editor-section';
        for (let node = head.nextSibling; node && !(node.nodeType === 1 && node.matches('h4'));) { const next = node.nextSibling; section.appendChild(node); node = next; }
        head.after(section);
        if (cards) {   // a card: its icon (drawn over the heading: a language change rewrites the heading's text), the heading and its section
          const card = document.createElement('div');
          card.className = 'editor-card';
          head.before(card);
          card.insertAdjacentHTML('beforeend', uiIcon(this.SECTION_ICONS[key] || 'sliders', 'card-icon'));
          card.append(head, section);
          section.querySelectorAll(':scope > .editor-note.is-card-note').forEach(note => { const about = note.previousElementSibling; if (about && about.matches('.help-about')) { about.classList.add('is-in-head'); card.classList.add('has-head-help'); head.after(about); } });   // (round 292: the card's About this sits on its heading line, one style on every tab)
        }
        head.classList.add('editor-section-head');
        if (!cards) { head.dataset.icon = this.SECTION_ICONS[key] || 'deck'; head.insertAdjacentHTML('afterbegin', uiIcon(head.dataset.icon)); }   // (a section's small picture: Element tab)
        const toggle = document.createElement('button');   // (a heading that holds one button: a heading to find, a button to press)
        toggle.type = 'button';
        toggle.className = 'editor-section-toggle';
        if (head.hasAttribute('data-ui')) { toggle.setAttribute('data-ui', head.getAttribute('data-ui')); head.removeAttribute('data-ui'); }
        toggle.append(...Array.from(head.childNodes).filter(node => !(node.nodeType === 1 && node.matches('.ic'))));
        head.append(toggle);
        head.dataset.section = key;
        this.setFolded(head, hasOwn(remembered, key) ? !!remembered[key] : head.hasAttribute('data-fold-first') || !!(FOLDED_AT_FIRST[key] && FOLDED_AT_FIRST[key]()));   // (data-fold-first: Text and AI of a chart, a number…)
      });
    },
    /** Opens the All slides tab at its Fonts section (Settings › Look sends people here while the editor is open: one place for the fonts). */
    showDeckFonts() {
      this.panelTab = 'deck';
      this.renderPanel();
      const head = this.element.querySelector('.editor-panel-body [data-section="editor.sectionFonts"]');
      if (!head) return;
      this.setFolded(head, false);
      (head.closest('.editor-card') || head).scrollIntoView({ block: 'start' });
      head.querySelector('.editor-section-toggle').focus({ preventScroll: true });
    },
    /** Opens the editor (when it is closed) and its Talk versions window: Settings › Talk version sends people here. */
    async showTalkVersions() {
      if (!this.isOpen()) await this.open();
      editorRoutes.open();
    },
    /** Settings › Talk version picked while the editor is open: the editor works in that version too (so closing keeps it). */
    useTalkVersion(id, quiet) { if (this.isOpen()) editorTalkView.use(id || '', quiet); },
    SECTION_ICONS: { 'editor.sectionText': 'type', 'editor.sectionStyle': 'palette', 'editor.sectionLayout': 'move', 'editor.sectionAppear': 'eye', 'editor.sectionAdvanced': 'sliders', 'editor.sectionImage': 'image', 'editor.sectionVideo': 'play', 'editor.sectionSound': 'play',
      'editor.sectionLesson': 'check', 'editor.sectionNarrated': 'volume', 'editor.sectionChart': 'chart', 'editor.sectionTable': 'table', 'editor.sectionList': 'list',   // (the Element tab's sections; kinds not listed show 'deck')
      'editor.sectionSlideBasics': 'slide', 'editor.sectionDeckBasics': 'presentation', 'editor.sectionSlideLayout': 'layoutTemplate', 'editor.sectionSlideTiming': 'timer', 'editor.sectionSlideTalk': 'mic', 'editor.sectionTheme': 'palette', 'editor.sectionFonts': 'type', 'editor.sectionDeckTiming': 'timer', 'editor.sectionDeckFooter': 'footer',
      'editor.sectionLogo': 'image', 'editor.sectionBackground': 'palette', 'editor.sectionTemplate': 'copy', 'editor.sectionFind': 'search', 'media.section': 'video', 'linkmap.section': 'link', 'data.panelSection': 'table' },
    /** Folds or opens a section of the panel. */
    setFolded(head, folded) {
      head.querySelector(':scope > button').setAttribute('aria-expanded', String(!folded));
      head.toggleAttribute('data-folded', folded);
      if (head.nextElementSibling && head.nextElementSibling.matches('.editor-section')) head.nextElementSibling.hidden = folded;
    },
    /** The sections folded in this browser, by name. */
    foldedSections() {
      try { return JSON.parse(localStorage.getItem('presentation-editor.folded') || '{}') || {}; } catch (e) { return {}; }
    },
