//@ Section 13: projectorCheck (Settings › Projector check) and handleStorageChange (a setting changed in another window).
//@ uses: CONFIG, deck, stage, scenes, runSafely, clamp, titleOf, storage, escapeHtml, hasEditor, editorIsOpen, interfaceTexts, ui, mediaCaptions, pointerTools, modalWindow, clicker, timePlan, slideNumberText, makeStillCopy, updatePresenterView, colorSettings, settingsPanel, slideTexts, refreshInterfaceTexts, editorTools, calmMotion, emptyDeck, reviewMode (from 01-config, 02-state, 03-helpers, 04-texts, 07-components-media, 09-controls-modal, 09-controls-input, 10-timer, 10-stills-print, 10-presenter-bridges, 13-themes, 13-settings-panel, 14-texts, 19-tools-animations-2, 09-controls-pointer)
//@ where: shared
  /* ---- Projector check (Settings › Projector check): the slides as a washed-out projector shows them ----
     Lower contrast and raised blacks (a CSS filter on a still copy), a slight blur as seen from the back of the room,
     and the edges a projector may cut off (overscan). With the editor in the file each slide gets a size-and-contrast score
     from Check my slides' own contrast and size measures (editorTools.readingOf), worked out for the washed-out
     colours. Purely a preview: nothing is saved and nothing reaches the audience window. */
  const projectorCheck = {
    element: null,
    index: 0,
    options: { washed: true, blur: true, edges: true },
    look: { contrast: 0.62, brightness: 1.12, saturation: 0.8, blurPx: 2.4 },   // the projector (the score uses the same numbers)
    edgePercent: 5,                                                               // a projector may cut off this much at each edge

    isOpen() { return !!this.element && !this.element.hidden; },
    /** Opens the check on the current slide (in the editor: its selected slide). */
    open() {
      if (!scenes.length) { emptyDeck.say(); return; }   // (a file without slides: nothing to check)
      if (!this.element) this.build();
      let index = state.currentIndex;
      if (hasEditor() && editorIsOpen() && editor.selected) {
        const name = editor.selected.getAttribute('data-name');
        const found = scenes.findIndex(scene => scene.dataset.name === name);
        if (found >= 0) index = found;
      }
      modalWindow.show(this.element, this.element.querySelector('.projector-check-close'));
      this.show(Math.max(0, index));
    },
    /** Closes the projector check and drops its still copies. */
    close() {
      if (!this.isOpen()) return;
      modalWindow.hide(this.element);
      this.element.querySelector('.projector-check-stage').replaceChildren();
    },
    /** The overlay, once: the bar, the simulated screen with its edge frame, the slide buttons, options and score. */
    build() {
      const element = this.element = document.createElement('div');
      element.className = 'projector-check';
      element.hidden = true;
      element.setAttribute('aria-labelledby', 'projectorCheckTitle');
      modalWindow.wire(element);
      element.innerHTML =
        '<div class="projector-check-bar"><h2 id="projectorCheckTitle" data-ui="projector.title"></h2>' +
          '<span class="projector-check-note" data-ui="projector.note"></span>' +
          '<button class="projector-check-close close-x" data-ui-title="dialog.close" data-ui-aria-label="dialog.close"></button></div>' +
        '<div class="projector-check-view"><div class="projector-check-screen">' +
          '<div class="projector-check-stage still-slide"></div><div class="projector-check-edges" aria-hidden="true"></div></div></div>' +
        '<div class="projector-check-foot">' +
          '<button class="projector-check-previous" data-ui-title="projector.previous" data-ui-aria-label="projector.previous">‹</button>' +
          '<span class="projector-check-slide"></span>' +
          '<button class="projector-check-next" data-ui-title="projector.next" data-ui-aria-label="projector.next">›</button>' +
          ['washed', 'blur', 'edges'].map(option => '<label><input type="checkbox" data-option="' + option + '"> <span data-ui="projector.' + option + '"></span></label>').join('') +
          '<span class="projector-check-score" aria-live="polite"></span></div>';
      deck.appendChild(element);
      applyInterfaceTexts(element);
      element.querySelector('.projector-check-close').addEventListener('click', () => this.close());
      element.querySelector('.projector-check-previous').addEventListener('click', () => this.show(this.index - 1));
      element.querySelector('.projector-check-next').addEventListener('click', () => this.show(this.index + 1));
      element.querySelectorAll('[data-option]').forEach(input => {
        input.checked = this.options[input.dataset.option];
        input.addEventListener('change', () => {   // (the score and the edge marks follow what the preview shows)
          this.options[input.dataset.option] = input.checked;
          this.applyOptions();
          const copy = this.element.querySelector('.projector-check-stage > .scene');
          if (copy) this.renderScore(copy);
        });
      });
      window.addEventListener('resize', () => { if (this.isOpen()) this.fit(); });
    },
    /** Slide `index` (wraps around) as a still copy on the simulated screen, with its score. */
    show(index) {
      this.index = (index + scenes.length) % scenes.length;
      const scene = scenes[this.index];
      const stageBox = this.element.querySelector('.projector-check-stage');
      const copy = makeStillCopy(this.index);
      if (scene.hasAttribute('data-end-state')) copy.classList.add('is-finished');
      stageBox.dataset.slide = scene.dataset.name;
      stageBox.replaceChildren(copy);
      this.element.querySelector('.projector-check-slide').textContent = slideLabel(this.index);
      this.applyOptions();
      this.fit();
      this.renderScore(copy);
    },
    /** The filter (washed-out, blur) and the edge frame, as the options say. */
    applyOptions() {
      const stageBox = this.element.querySelector('.projector-check-stage');
      const { contrast, brightness, saturation, blurPx } = this.look;
      const parts = (this.options.washed ? ['contrast(' + contrast + ')', 'brightness(' + brightness + ')', 'saturate(' + saturation + ')'] : [])
        .concat(this.options.blur ? ['blur(' + blurPx + 'px)'] : []);
      stageBox.style.filter = parts.join(' ');
      this.element.classList.toggle('shows-edges', this.options.edges);
      this.element.querySelector('.projector-check-edges').style.inset = this.edgePercent + '%';
    },
    /** The 1600 × 900 slide scaled to the simulated screen. */
    fit() {
      const screen = this.element.querySelector('.projector-check-screen');
      this.element.querySelector('.projector-check-stage').style.transform = 'scale(' + screen.clientWidth / CONFIG.stage.width + ')';
    },
    /** A colour as the washed-out projector shows it (the same steps as the CSS filter, without the saturation). */
    projected(colour) {
      const { contrast, brightness } = this.look;
      return [0, 1, 2].map(index => clamp(((colour[index] / 255 - 0.5) * contrast + 0.5) * brightness, 0, 1) * 255).concat(1);
    },
    /** The texts of the copy whose words reach into the edge a projector may cut off (marked on the copy). Measured on
        the words themselves (their line boxes), not on the element: a wide box with a short text is no problem. */
    textsAtEdge(copy) {
      copy.querySelectorAll('.is-at-projector-edge').forEach(element => element.classList.remove('is-at-projector-edge'));
      if (!this.options.edges) return [];
      const box = copy.getBoundingClientRect();
      const marginX = box.width * this.edgePercent / 100, marginY = box.height * this.edgePercent / 100;
      const found = [];
      const range = document.createRange();
      copy.querySelectorAll('*').forEach(element => {
        const left = element.closest('.speaker-notes, script, style, template, [aria-hidden="true"], .sr-only, .fx-bar-race > table');
        if ((left && left !== copy && copy.contains(left)) || found.some(outer => outer.contains(element))) return;   // (the copy itself is aria-hidden)
        const words = Array.from(element.childNodes).filter(node => node.nodeType === Node.TEXT_NODE && node.nodeValue.trim());
        if (!words.length) return;
        const style = getComputedStyle(element);
        if (style.visibility === 'hidden' || Number(style.opacity) === 0) return;
        const atEdge = words.some(node => {
          range.selectNodeContents(node);
          return Array.from(range.getClientRects()).some(rect => rect.width > 0.5 && rect.height > 0.5 &&
            (rect.left < box.left + marginX || rect.right > box.right - marginX || rect.top < box.top + marginY || rect.bottom > box.bottom - marginY));
        });
        if (atEdge) found.push(element);
      });
      found.forEach(element => element.classList.add('is-at-projector-edge'));
      return found;
    },
    /** Size-and-contrast score 0-100 from Check my slides' measures of each text (size, and contrast on the projector), and why. */
    scoreOf(copy) {
      if (!hasEditor()) return null;
      const adjust = colour => this.options.washed ? this.projected(colour) : colour;   // (washed out off: the colours as they are)
      const texts = runSafely('projector check', () => editorTools.readingOfSlide(copy.dataset.name, adjust) || editorTools.readingOf(copy, adjust), []);
      if (!texts.length) return null;
      let total = 0, weight = 0, smallest = Infinity, lowest = Infinity;
      texts.forEach(text => {
        // size as read from the back of the room (px of the 1600 px wide slide), and the contrast left on the projector
        const size = text.px >= 28 ? 1 : text.px >= 22 ? 0.85 : text.px >= 18 ? 0.65 : 0.4;
        const contrast = text.projected === null ? 0.8 : Math.min(1, text.projected / text.need);   // (over a picture: not measured)
        const share = Math.sqrt(Math.max(1, text.chars));
        total += size * contrast * contrast * share;
        weight += share;
        smallest = Math.min(smallest, text.px);
        if (text.projected !== null) lowest = Math.min(lowest, text.projected);
      });
      return { score: Math.round(100 * total / weight), smallest: Math.round(smallest), lowest };
    },
    /** "Size and contrast 78 · hard at the back · smallest text 18 px · lowest contrast 2.9:1 · 1 text near the edge". */
    renderScore(copy) {
      const box = this.element.querySelector('.projector-check-score');
      const atEdge = this.textsAtEdge(copy).length;
      const result = this.scoreOf(copy);
      const parts = [];
      if (result) {
        const verdict = result.score >= 85 ? 'good' : result.score >= 65 ? 'fair' : 'poor';
        box.dataset.verdict = verdict;
        parts.push('<b>' + escapeHtml(ui('projector.score', { score: result.score })) + '</b> ' + escapeHtml(ui('projector.verdict_' + verdict)));
        parts.push(escapeHtml(ui('projector.smallest', { px: result.smallest })));
        if (result.lowest !== Infinity) parts.push(escapeHtml(ui('projector.lowest', { ratio: result.lowest.toFixed(1) })));
      } else {
        delete box.dataset.verdict;
        parts.push(escapeHtml(ui(hasEditor() ? 'projector.noText' : 'projector.noScore')));
      }
      if (atEdge) parts.push(escapeHtml(ui(atEdge === 1 ? 'projector.edgeOne' : 'projector.edgeMany', { count: atEdge })));
      box.innerHTML = parts.join(' · ');
      box.title = ui('projector.scoreHint');   // (what the number counts: size and contrast only)
    },
    /** Keys while it is open: arrows and a remote's buttons step through the slides, Esc closes; nothing reaches the slides. */
    onKey(event) {
      const active = document.activeElement;
      if (event.key === 'Escape') { event.preventDefault(); this.close(); return; }
      if (event.key === 'Tab') return;   // (the window keeps it inside: modalWindow)
      if ((event.key === ' ' || event.key === 'Enter') && active && this.element.contains(active) && active.matches('button, input')) return;   // (presses it)
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(event.key)) { event.preventDefault(); this.show(this.index + 1); }
      else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(event.key)) { event.preventDefault(); this.show(this.index - 1); }
      else if (event.key === 'Home') { event.preventDefault(); this.show(0); }
      else if (event.key === 'End') { event.preventDefault(); this.show(scenes.length - 1); }
    },
  };

  /** A setting changed in the other window (or another tab with this file); no key: everything was cleared there. */
  function handleStorageChange(event) {
    if (event.key === 'deck-storage-probe') return;   // (storage.blocked writes it while Settings draws: two tabs would answer each other for ever)
    const all = event.key === null, changed = key => all || event.key === key;
    if (all) Array.from(storage.memory.keys()).forEach(key => storage.forget(key));
    else storage.forget(event.key);
    if (changed(clicker.STORE)) clicker.load();   // the other window set up its clicker
    if (changed(CONFIG.storageKeys.mediaCaptions)) mediaCaptions.load();   // the other window switched the captions on or off
    if (changed(CONFIG.storageKeys.calmMotion)) calmMotion.init();
    const colorKeys = [CONFIG.storageKeys.colors, CONFIG.storageKeys.theme, CONFIG.storageKeys.themes, CONFIG.storageKeys.themeAuto];   // (Match the system on or off, or its two themes, in the other window)
    if (all || colorKeys.includes(event.key)) colorSettings.apply();
    if (changed(CONFIG.storageKeys.spotlight)) pointerTools.applySpotlightSettings();
    if (changed(CONFIG.storageKeys.zoomReading)) fitStageToWindow();
    if (changed(CONFIG.storageKeys.talkMinutes) || changed(CONFIG.storageKeys.estimates) || String(event.key).startsWith(CONFIG.storageKeys.estimates + ':')) {   // (round 252: a talk version's own times too)
      timePlan.load();
      updatePresenterView();
    }
    if (typeof reviewMode !== 'undefined' && reviewMode.bar && ['comments', 'sent', 'name'].some(part => changed(reviewMode.storageKey(part)))) { reviewMode.loadSaved(); reviewMode.refresh(); }   // (another tab of this review copy)
    if (changed(CONFIG.storageKeys.slideTexts)) slideTexts.reload();
    if (changed(CONFIG.storageKeys.interfaceTexts)) {
      interfaceTexts.reload();
      refreshInterfaceTexts();
    }
    if (settingsPanel.isOpen()) settingsPanel.render();
  }

