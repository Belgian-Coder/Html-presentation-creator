//@ Section 20b: editorMotion methods for my animations, saving and applying them.
//@ inside: const editorMotion = { ... } (from 20b-editor-motion)
//@ uses: editor, motion, escapeHtml, editorCanvas, hasOwn, showToast, editorLayers, editorTools (from 17-editor-core-editor, 05-sync, 03-helpers, 18-editor-canvas, 03c-interface, 20-editor-extras, 19-tools-animations-2)
//@ where: editor-only
    /** Your own animations, saved in this browser: { name: definition } (empty when none or unreadable). */
    myAnimations() {
      try {
        const data = JSON.parse(localStorage.getItem(MY_ANIMATIONS_KEY) || '{}');
        return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
      } catch (e) { return {}; }
    },
    /** Saves your own animations in this browser; false (and a message) when that is not possible. */
    saveMyAnimations(list) {
      try { localStorage.setItem(MY_ANIMATIONS_KEY, JSON.stringify(list)); return true; } catch (e) { showToast(ui('editor.mineNoStorage')); return false; }
    },
    /** Only what an animation is made of (a file from someone else may hold anything). Null when it is no animation. */
    cleanDefinition(definition) {
      if (!definition || typeof definition !== 'object' || !Array.isArray(definition.keyframes)) return null;
      const number = (value, low, high, fallback) => (Number.isFinite(Number(value)) ? clamp(Number(value), low, high) : fallback);
      const frames = definition.keyframes.filter(frame => frame && typeof frame === 'object').slice(0, 60).map(frame => {
        const copy = { at: number(frame.at, 0, 100, 0) };
        KEYFRAME_FIELDS.filter(key => key !== 'at').forEach(key => { if (frame[key] !== undefined && frame[key] !== '' && Number.isFinite(Number(frame[key]))) copy[key] = Number(frame[key]); });
        if (typeof frame.ease === 'string' && segmentEasing(frame.ease)) copy.ease = frame.ease;
        return copy;
      });
      if (frames.length < 2) return null;
      return {
        trigger: definition.trigger === 'click' ? 'click' : 'slide',
        duration: number(definition.duration, 1, 20000, 800),
        delay: 0,
        easing: hasOwn(EASINGS, definition.easing) ? definition.easing : 'ease-out',
        repeat: definition.repeat === 'infinite' ? 'infinite' : number(definition.repeat, 1, 100, 1),
        alternate: !!definition.alternate,
        keyframes: frames,
        ...(originShift(definition.origin) ? { origin: definition.origin } : {}),
      };
    },
    /** ★ To my animations: the selected element's animation, under its name (the same name again: replaced, after asking). */
    saveToMine() {
      const element = editorCanvas.selected;
      const name = element && element.getAttribute('data-animation');
      const definition = name && this.cleanDefinition(editor.animations()[name]);
      if (!definition) { showToast(ui('editor.mineNothing')); return; }
      const list = this.myAnimations();
      if (hasOwn(list, name) && JSON.stringify(list[name]) !== JSON.stringify(definition) && !askToConfirm(ui('editor.mineReplace', { name }))) return;
      list[name] = definition;
      if (this.saveMyAnimations(list)) showToast(ui('editor.mineSaved', { name }));
      editor.renderPanel();
    },
    /** A click on one of Mine: the element gets it (copied into this file's ANIMATIONS; one undo step). */
    applyMine(name) {
      const element = editorCanvas.selected;
      const definition = this.cleanDefinition(this.myAnimations()[name]);
      if (!element || !definition || editorLayers.refuses([element])) return;
      editor.nextLabel = ui('editor.historyMine', { name });
      editorCanvas.change(() => {
        const definitions = editor.animations();
        let use = animationName(name) || 'mine';
        // the same name in this file but another animation: a name of its own (the file's one stays as it is)
        const same = key => !(Number(definitions[key] && definitions[key].delay) > 0) && JSON.stringify(this.cleanDefinition(definitions[key])) === JSON.stringify(definition);   // (Mine starts at once: a delayed one is another)
        if (hasOwn(definitions, use) && !same(use)) {
          let n = 2;
          while (hasOwn(definitions, use + '-' + n) && !same(use + '-' + n)) n++;   // its copy from an earlier click is used again
          use = use + '-' + n;
        }
        if (!hasOwn(definitions, use)) { definitions[use] = definition; editor.saveAnimations(definitions); }
        editorCanvas.chooseAnimation(element, use);
        if (definition.trigger === 'click' && !element.hasAttribute('data-reveal-step')) { element.setAttribute('data-reveal-step', 1); element.setAttribute('data-editor-step-added', ''); }
      }, { rerender: true });
      editor.nextLabel = null;
      runSafely('mine preview', () => editorCanvas.previewAnimation());
    },
    /** Removes one of your own animations (after asking). */
    removeMine(name) {
      const list = this.myAnimations();
      if (!hasOwn(list, name) || !askToConfirm(ui('editor.mineRemove', { name }))) return;
      delete list[name];
      this.saveMyAnimations(list);
      if (editorLayers.historyList && editorLayers.historyList.classList.contains('editor-quick-menu')) { editorLayers.historyList.innerHTML = this.quickHtml(); editorGallery.playDemos(editorLayers.historyList); }   // the Animate popover too
      editor.renderPanel();
    },
    /** Saves your own animations as a JSON file to share. */
    exportMine() {
      const list = this.myAnimations();
      if (!Object.keys(list).length) { showToast(ui('editor.mineEmpty')); return; }
      downloadFile(exportStem() + '-animations.json', JSON.stringify({ format: 'presentation-animations', animations: list }, null, 2), 'application/json');
    },
    /** Adds the animations of a chosen JSON file to your own. */
    importMine() {
      editorCanvas.pickFile('.json,application/json', file => file.text().then(text => {
        const data = parseJsonOr(text, null);
        const source = data && typeof data === 'object' ? (data.animations && typeof data.animations === 'object' ? data.animations : data) : null;
        const list = this.myAnimations(), incoming = {};
        if (source) Object.keys(source).slice(0, 200).forEach(key => {
          const name = animationName(key), definition = this.cleanDefinition(source[key]);
          if (name && definition) incoming[name] = definition;   // (two keys with the same name: one)
        });
        const names = Object.keys(incoming);
        if (!names.length) { showToast(ui('editor.mineImportNone')); return; }
        const clashing = names.filter(name => hasOwn(list, name) && JSON.stringify(list[name]) !== JSON.stringify(incoming[name]));
        const replace = !clashing.length || askToConfirm(ui('editor.mineImportReplace', { count: clashing.length, names: clashing.slice(0, 5).join(', ') }));
        let added = 0;
        names.forEach(name => {
          if (hasOwn(list, name) && !replace && clashing.includes(name)) return;   // yours stays
          if (!hasOwn(list, name) || clashing.includes(name)) added++;
          list[name] = incoming[name];
        });
        if (!added) { showToast(ui('editor.mineImportNothingNew')); return; }
        if (this.saveMyAnimations(list)) showToast(ui('editor.mineImported', { count: added }));
        editor.renderPanel();
      }));
    },
    /** The quick animations given last, newest first. */
    recentQuick() {
      try { const list = JSON.parse(localStorage.getItem(RECENT_QUICK_KEY) || '[]'); return Array.isArray(list) ? list.filter(name => typeof name === 'string').slice(0, RECENT_QUICK_COUNT) : []; } catch (e) { return []; }
    },
    /** Puts a quick animation first in the recent ones. */
    rememberQuick(name) {
      try { localStorage.setItem(RECENT_QUICK_KEY, JSON.stringify([name].concat(this.recentQuick().filter(other => other !== name)).slice(0, RECENT_QUICK_COUNT))); } catch (e) { /* no storage: no Recent row */ }
    },
    /** The Mine row of the quick animations. */
    mineHtml(locked) {
      const names = Object.keys(this.myAnimations()).sort();
      const current = editorCanvas.selected ? editorCanvas.selected.getAttribute('data-animation') || '' : '';
      return '<div class="gallery-group anim-mine"><span>' + escapeHtml(ui('editor.quickMine')) + '</span>' +
        (names.length ? names.map(name => '<span class="anim-mine-item"><button data-action="motion-mine" data-mine="' + escapeHtml(name) + '"' + locked + (current === name || new RegExp('^' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '-\\d+$').test(current) ? ' class="is-current"' : '') + '>' + escapeHtml(name) + '</button>' +
          '<button class="anim-mine-remove" data-action="motion-mine-remove" data-mine="' + escapeHtml(name) + '" title="' + escapeHtml(ui('editor.mineRemoveTooltip', { name })) + '" aria-label="' + escapeHtml(ui('editor.mineRemoveTooltip', { name })) + '">×</button></span>').join('')
          : '<em class="editor-note">' + escapeHtml(ui('editor.mineNone')) + '</em>') +
        '<button data-action="motion-mine-export"' + (names.length ? '' : ' disabled') + ' title="' + escapeHtml(ui('editor.mineExportTooltip')) + '">' + escapeHtml(ui('editor.mineExport')) + '</button>' +
        '<button data-action="motion-mine-import" title="' + escapeHtml(ui('editor.mineImportTooltip')) + '">' + escapeHtml(ui('editor.mineImport')) + '</button></div>';
    },

    /** The pointer on a quick animation or one of Mine (the Animate list): it plays on the selected element again and again.
        Returns what stops it (the file does not change). */
    previewQuick(tile) {
      if (editorTools.playStep >= 0) return;
      const key = tile.dataset.preview;
      const definition = key.startsWith('mine:') ? this.cleanDefinition(this.myAnimations()[key.slice(5)]) : ANIMATION_PRESETS[key];
      if (!definition) return;
      editorCanvas.previewAnimation(definition, { loop: true });
      return () => { if (editorCanvas.previewRun && editorCanvas.previewRun.loop) editorCanvas.stopPreview(); };
    },
    /** A quick animation (or none) for the selected element: one undo step. */
    applyQuick(name) {
      const element = editorCanvas.selected;
      if (!element || editorLayers.refuses([element])) return;
      const before = element.getAttribute('data-animation') || '';   // (one animation per element: say which one it replaces)
      const wasClick = element.hasAttribute('data-reveal-step') && !element.hasAttribute('data-editor-step-added');   // (an item on a click keeps its click: the new animation plays then; a click an earlier pick added does not count)
      if (name) this.rememberQuick(name);   // (the Recent row, at the top: before the panel is drawn again)
      editor.nextLabel = ui('editor.historyQuick');
      editorCanvas.change(() => {
        // an animation of that name that is already in the file (perhaps changed, perhaps used by others) stays as it is
        if (name) { editorCanvas.chooseAnimation(element, hasOwn(editor.animations(), name) ? name : 'preset:' + name); const when = wasClick ? 'click' : (ANIMATION_PRESETS[name] || {}).trigger; if (when) editorCanvas.setAnimationTrigger(element, when); }
        else {
          editorCanvas.chooseAnimation(element, '');
          if (element.hasAttribute('data-editor-step-added')) { element.removeAttribute('data-reveal-step'); element.removeAttribute('data-editor-step-added'); }   // the click it got with the animation
          if (!element.hasAttribute('data-reveal-step')) element.classList.add('reveal');   // back to the usual rise-in
        }
      }, { rerender: true });
      editor.nextLabel = null;
      if (name) runSafely('quick preview', () => editorCanvas.previewAnimation());
      const replaced = name && before && before !== name && before !== 'preset:' + name ? ' ' + ui('editor.quickReplaced', { old: animationLabel(before.replace(/^preset:/, '')) }) : '';
      showToast(name ? ui('editor.quickApplied', { what: editorTools.labelOf(element), name: animationLabel(name) }) + replaced : ui('editor.quickRemoved'));   // (it played once on the canvas; ▶ Play slide shows it again)
    },

    /** The quick animations' When row: with the slide or on a click. Its own animation: when that plays (animTrigger);
        no animation of its own: when it appears (appear). The same settings as in the Element tab, so one undo step. */
    setQuickWhen(when) {
      const element = editorCanvas.selected;
      if (!element || !['slide', 'click'].includes(when)) return;
      const own = element.getAttribute('data-animation');
      const tab = editor.panelTab;
      if (own && hasOwn(editor.animations(), own)) editorCommands.applySetting('element', 'data-element-field', 'animTrigger', when);
      else editorCommands.applySetting('element', 'data-element-field', 'appear', when);
      editor.panelTab = tab;   // (applySetting opens the Element tab)
      editor.renderPanel();
      // the list stays open (next: pick how it comes in); its When row shows the choice
      const list = editorLayers.historyList;
      if (list) list.querySelectorAll('[data-action="motion-quick-when"]').forEach(button => { const on = button.dataset.when === when; button.setAttribute('aria-pressed', String(on)); button.classList.toggle('is-current', on); });
      showToast(ui(when === 'click' ? 'editor.quickWhenClick' : 'editor.quickWhenSlide', { what: editorTools.labelOf(element) }));
    },
    /** Buttons of the motion tools (Animations tab, keyframe table). True when handled. */
    runAction(action, button) {
      if (action === 'motion-quick') { this.applyQuick(button.dataset.preset); return true; }
      if (action === 'motion-quick-when') { this.setQuickWhen(button.dataset.when); return true; }
      if (action === 'motion-mine') { editorLayers.closeHistory(); this.applyMine(button.dataset.mine); return true; }
      if (action === 'motion-mine-remove') { this.removeMine(button.dataset.mine); return true; }
      if (action === 'motion-mine-save') { this.saveToMine(); return true; }
      if (action === 'motion-mine-export') { this.exportMine(); return true; }
      if (action === 'motion-mine-import') { this.importMine(); return true; }
      if (action === 'motion-record') { this.toggleRecording(); return true; }
      if (action === 'motion-draw') { editorLayers.closeHistory(); this.toggleDrawing(); return true; }
      if (action === 'motion-shape') { this.pathShape(button.dataset.shape); return true; }
      if (action === 'motion-reverse') { this.reverseAnimation(); return true; }
      if (action === 'motion-smooth') { this.smoothPath(); return true; }
      if (action === 'motion-timed') {
        this.timedPath = !this.timedPath;
        editor.element.querySelectorAll('[data-action="motion-timed"]').forEach(toggle => { toggle.setAttribute('aria-pressed', String(this.timedPath)); toggle.classList.toggle('is-current', this.timedPath); });
        return true;
      }
      if (action === 'motion-orient') {
        this.orientPath = !this.orientPath;
        editor.element.querySelectorAll('[data-action="motion-orient"]').forEach(toggle => { toggle.setAttribute('aria-pressed', String(this.orientPath)); toggle.classList.toggle('is-current', this.orientPath); });
        return true;
      }
      if (action === 'morph-pair') { this.openMorphPicker(button); return true; }
      if (action === 'morph-choose') { this.pairMorph(Number(button.dataset.index)); return true; }
      if (action === 'motion-ease') {
        if (this.suppressClick) { this.suppressClick = false; return true; }   // it was a drag of the bar
        const element = editorCanvas.elementAtPath(button.dataset.path.split('/').map(Number));
        if (element) this.openEase(button, element, Number(button.dataset.index));
        return true;
      }
      if (action === 'motion-ease-row') { this.openEase(button, editorCanvas.selected, Number(button.dataset.index)); return true; }
      return false;
    },
    /** True after a drag in Record that becomes a keyframe (only moving and turning a freely placed element). */
    records(mode) { return this.recording && this.playhead !== null && (mode === 'move' || mode === 'rotate'); },

