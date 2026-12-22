//@ Section 13: the settings panel, reset buttons and Undo messages (the object continues in 13-settings-panel-2).
//@ inside: const settingsPanel = { ... } (from 13-settings-panel-search)
//@ uses: storage, CONFIG, ui, timePlan, rehearsals, colorSettings, interfaceTexts, byId, chapterMorph, viewerPlace (from 08-chapter-morph, 16c-viewer-place, 02-state, 01-config, 04-texts and earlier parts, 03-helpers, 04-texts, 10-timer, 10-rehearsals, 13-themes)
//@ where: shared
    /** True when this browser keeps slide times, a talk length or one of the Talk page's switches of its own. */
    talkChanged() { return Object.keys(storage.read(CONFIG.storageKeys.estimates) || {}).length > 0 || this.keptVersionTimes().length > 0 || storage.read(CONFIG.storageKeys.talkMinutes) !== null || this.extrasChanged('talk'); },
    /** The talk versions' own times this browser keeps, as [browser key, { name: seconds }] pairs. */
    keptVersionTimes() { return talkRoutes.list.map(route => [timePlan.routeKey(route.id), storage.read(timePlan.routeKey(route.id))]).filter(([, kept]) => kept && Object.keys(kept).length); },
    /** The plain controls each page's Reset also puts back (round 273): { box, base } with the value the file or the start gives (a disabled or hidden one is left alone). */
    extraControls(page) {
      const sets = {
        talk: [['ignoreNextBuilding', false], ['zoomReading', true], ['boothSeconds', CONFIG.booth.slideSeconds]], look: [['presenterMatchLook', false]],
        voice: [['captionsShow', true], ['transcriptKeep', false], ['speechRate', '1']], files: [['printWhiteSlides', true], ['printWhiteHandout', true], ['cueThumbs', false], ['cueStart', '']], advanced: [['letterKeys', true]],
      };
      return (sets[page] || []).map(([id, base]) => ({ box: byId(id), base })).filter(({ box }) => box && !box.disabled && !box.closest('section[hidden]'));
    },
    /** What a plain control holds now: true or false for a switch, a number for a number field, else its text. */
    extraValue(box) { return box.type === 'checkbox' ? box.checked : box.type === 'number' ? Number(box.value) : box.value; },
    /** True when a control of `page`'s extras is not at its base value. */
    extrasChanged(page) { return this.extraControls(page).some(({ box, base }) => this.extraValue(box) !== base); },
    /** The changed controls of `page` as [box, value] pairs (for Undo). */
    extrasNow(page) { return this.extraControls(page).filter(({ box, base }) => this.extraValue(box) !== base).map(({ box }) => [box, this.extraValue(box)]); },
    /** Sets the plain controls (`pairs`: [box, value]; none given: every control of `page` to its base) and fires each one's own change handler, without an Undo message of its own. */
    putExtras(page, pairs) {
      const todo = pairs || this.extraControls(page).filter(({ box, base }) => this.extraValue(box) !== base).map(({ box, base }) => [box, base]);   // (a control already at its base is left alone: no change event writes its default into storage)
     
      this.undoing = true;
      try {
        todo.forEach(([box, value]) => {
          if (box.type === 'checkbox') box.checked = value; else box.value = String(value);
          box.dispatchEvent(new Event('change', { bubbles: true }));
        });
      } finally { this.undoing = false; }
    },
    /** Reset of the Files page: the print choices (on white, cue sheet) go back as they start, with Undo in the message. */
    resetPrint() {
      const before = this.extrasNow('files');
      if (!before.length) return;
      this.putExtras('files');
      this.undoToast(ui('settings.printReset'), () => this.putExtras('files', before));
    },
    /** The talk length in the file the editor holds (which the editor reads it from), when it is another one. */
    fileLength(length) { if (editorIsOpen()) { if (timePlan.talkMinutes() !== length) editor.writeTalkMinutes(length); } else timePlan.talkPutBack = true; },
    /** Reset of the Talk page: the slide times and the talk length go back to the file's, with Undo in the message. */
    resetTalk() {
      if (!this.talkChanged()) return;
      const times = storage.read(CONFIG.storageKeys.estimates), minutes = storage.read(CONFIG.storageKeys.talkMinutes), extras = this.extrasNow('talk');
      const versions = this.keptVersionTimes(), inFile = editorIsOpen() ? timePlan.talkMinutes() : null;
      const inSlides = editorIsOpen() ? editor.writtenTimes() : {};   // (also times changed on the Slide tab, which this browser does not keep)
      timePlan.reset();
      this.putExtras('talk');
      storage.write(CONFIG.storageKeys.talkMinutes, null);
      this.fileLength(parseInt(deck.dataset.talkMinutes, 10) || 0);
      showToast(ui('settings.talkReset'), undefined, { label: ui('toast.themeUndo'), run: () => {
        if (times) {   // (written here, not by setMany: with a talk version presented that would give it the full talk's times)
          const agreed = Object.fromEntries(Object.entries(times).map(([name, seconds]) => [name, hasOwn(inSlides, name) ? inSlides[name] : seconds]));   // (the open editor's slide wins: browser and slide say the same)
          storage.write(CONFIG.storageKeys.estimates, Object.assign(storage.read(CONFIG.storageKeys.estimates) || {}, agreed));
        }
        if (editorIsOpen()) editor.writeEstimates(Object.assign({}, times || {}, inSlides));   // (the slides' own times first: one changed on the Slide tab is newer than this browser's)
        versions.forEach(([key, kept]) => storage.write(key, kept));
        if (minutes !== null) storage.write(CONFIG.storageKeys.talkMinutes, minutes);
        if (inFile !== null) this.fileLength(inFile);
        timePlan.load();
        this.putExtras('talk', extras);
        this.render();
        updatePresenterView();
      } });
      this.markUndoToast();
    },
    /** Reset everything kept in this browser: after a yes, the theme and colours, the slide times, the spotlight, the glide, the viewer's place and the changed texts go back to the file. */
    resetBrowser() {
      const what = this.browserValues();
      if (!what.length || !askToConfirm(ui('confirm.resetBrowser', { what: what.join(ui('source.and')) }))) return;
      colorSettings.reset();
      timePlan.reset();
      storage.write(CONFIG.storageKeys.talkMinutes, null);
      this.fileLength(parseInt(deck.dataset.talkMinutes, 10) || 0);
      spotlightSettings.reset();
      pointerTools.applySpotlightSettings();
      chapterMorph.reset();
      imageSwaps.resetAll();
      calmMotion.set(false);
      storage.write(CONFIG.storageKeys.easyReading, null);
      if (viewerPlace.kept()) viewerPlace.forget(true);   // (round 255: the place to go on at and the slides seen go too)
      ['talk', 'look', 'voice', 'files', 'advanced'].forEach(page => this.putExtras(page));   // (round 273: the switches and choices of the pages, one-key shortcuts too)
      if (slideTexts.changeCount() + Object.keys(interfaceTexts.overrides()).length) textEditor.resetAll();
    },
    /** Reset of the Look page: after a yes, the theme and colours, the spotlight, calm motion and the glide go back to the file's (in the editor, the colours are one undo step). */
    resetLook() {
      if (!this.lookChanged() || !askToConfirm(ui('confirm.resetLook'))) return;
      colorSettings.reset();
      spotlightSettings.reset();
      pointerTools.applySpotlightSettings();
      calmMotion.set(false);
      storage.write(CONFIG.storageKeys.easyReading, null);
      chapterMorph.reset();
      this.putExtras('look');
    },
    /** Reset of the Voice and captions page: the captions' language, pause, place, size, rows and translations go back as they start, with Undo in the message. */
    resetVoice() {
      const before = liveCaptions.choices(), extras = this.extrasNow('voice');
      if (!Object.keys(before).length && !extras.length) return;
      this.putExtras('voice');
      liveCaptions.putChoices({}).then(() => this.redraw());
      this.undoToast(ui('settings.voiceReset'), () => { this.putExtras('voice', extras); return liveCaptions.putChoices(before); });
    },
    /** Draws the panel (when it is open) and the presenter view again. */
    redraw() {
      if (this.isOpen()) this.render();
      if (this.isOpen() && byId('settingsSearch').value.trim()) this.search(byId('settingsSearch').value);   // (an Undo while searching: the rows drawn again stay the results)
      updatePresenterView();
    },
    /** A message with Undo: `undo` puts the change back (it may wait for something), then the panel is drawn again. */
    undoToast(message, undo) {
      clearTimeout(this.colourUndoTimer);   // (a colour message still waiting is older than this one)
      showToast(message, undefined, { label: ui('toast.themeUndo'), run: () => { this.undoing = true; Promise.resolve(runSafely('settings undo', undo)).finally(() => { this.undoing = false; this.redraw(); }); } });
      this.markUndoToast();
    },
    /** The message just shown belongs to Settings: it goes when Settings closes (its Undo works while the panel is open; round 222: it stayed 5 s over the progress line and Coming up). */
    markUndoToast() {
      const card = this.isOpen() ? this.element.querySelector('.settings-card') : null;
      const toast = Array.from(deck.querySelectorAll('.toast')).pop();   // (the one just made: a message of another part, still fading, stays where it is)
      if (!toast) return;
      toast.dataset.settingsUndo = '1';
      if (!card) return;
      toast.classList.add('is-docked');   // (round 230: a slim strip in the foot of the card, a row of its own below the scrolling cards, never over one)
      ['top', 'bottom', 'left'].forEach(side => toast.style.removeProperty(side));
      card.append(toast);

    },
    /** Takes the Undo messages of Settings away (the panel closed). */
    dropUndoToasts() { clearTimeout(this.colourUndoTimer); deck.querySelectorAll('.toast[data-settings-undo]').forEach(toast => { if (toast.stopToast) toast.stopToast(); toast.remove(); }); },
    /** The controls whose change gets an Undo message: switches, sliders, choices and number or time fields of the cards (not the search, a choice that reloads
        the page, nor the lists drawn by other parts: rehearsals, models, devices). */
    undoable(control) {
      return !!control && control.matches('input[type=checkbox], input[type=radio], input[type=range], input[type=number], select, .estimate-table input') && !control.matches('[data-no-undo]') &&
        !!control.closest('#settingsSections section') && !control.closest('#rehearsalView, #modelsList, #deviceList');
    },
    /** The value each control had before its change (wireUndo). */
    undoBefore: new WeakMap(),
    /** What a control holds now (a switch: true or false). */
    valueOf(control) { return control.matches('[type=checkbox], [type=radio]') ? control.checked : control.value; },
    /** Every change of a card's control gets a message "Name: value" with Undo (one step: back to the value before, through the control's own handler); typing in the search or a page change gets none. */
    wireUndo() {
      const sections = byId('settingsSections'), before = this.undoBefore;
      const controlOf = target => (target.closest('label') && target.closest('label').control) || target.closest('input, select');
      const remember = event => {   // (the value before a change: when the control gets the keyboard or a press; a field that is typed in only when it gets the keyboard)
        const control = controlOf(event.target);
        if (!this.undoable(control) || (event.type !== 'focusin' && control.matches('input[type=number], .estimate-table input'))) return;
        before.set(control, this.valueOf(control));
      };
      ['focusin', 'pointerdown', 'keydown'].forEach(type => sections.addEventListener(type, remember, true));
      sections.addEventListener('change', event => {
        const control = event.target;
        if (this.undoing || !this.undoable(control) || !before.has(control)) return;
        const was = before.get(control), now = this.valueOf(control);
        before.set(control, now);
        if (was === now) return;
        const find = this.finder(control);
        this.undoToast(ui('settings.undoChanged', { name: this.controlName(control), value: this.controlValue(control) }), () => {
          const target = control.isConnected ? control : find();   // (a list drawn again since: the same choice in it)
          if (!target) return;
          if (target.matches('[type=checkbox], [type=radio]')) target.checked = was; else target.value = was;
          before.set(target, was);
          if (target.matches('[type=range]')) target.dispatchEvent(new Event('input', { bubbles: true }));
          target.dispatchEvent(new Event('change', { bubbles: true }));
        });
      });
    },
    /** A way to find `control` again after its list was drawn anew (by its id, or its data-target in its list). */
    finder(control) {
      const holder = control.closest('[id]'), selector = control.id ? '#' + control.id : control.dataset.target && holder ? '#' + holder.id + ' [data-target="' + control.dataset.target + '"]' : '';
      return () => (selector ? this.element.querySelector(selector) : null);
    },
    /** The name of a control in its Undo message: its row's words (a slide's title for a time), else the card's heading. */
    controlName(control) {
      const slide = control.closest('tr');
      if (slide) return slide.children[1].textContent;
      const label = control.closest('label:not(.head-switch)'), words = label && (label.querySelector('b') || label.querySelector('span'));   // (a switch's bold name, not its hint)
      return ((words && words.textContent) || control.closest('section').querySelector('h3').textContent).trim();
    },
    /** What a control is set to, in words: On or Off, the choice, the slider's shown value or the field's text. */
    controlValue(control) {
      if (control.matches('[type=checkbox], [type=radio]')) return ui(control.checked ? 'settings.stateOn' : 'settings.stateOff');
      if (control.matches('select')) return control.selectedOptions[0] ? control.selectedOptions[0].text : control.value;
      const shown = control.matches('[type=range]') && control.parentElement.querySelector('output');
      return shown && shown.textContent ? shown.textContent : control.value;
    },
    /** True when the Look page has something of this browser's to reset. */
    lookChanged() { return !!storage.read(CONFIG.storageKeys.theme) || !!colorSettings.auto() || colorSettings.hasOverrides() || spotlightSettings.hasBrowserValues() || calmMotion.isOn() || !chapterMorph.isOn() || this.extrasChanged('look'); },

