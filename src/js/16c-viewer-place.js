//@ Section 16c: viewerPlace (round 254), "Go on where you left off" in a copy for viewing: the slide, click and slides seen kept in this browser; a phone's first screen offers them in a row, other screens in a message at start-up; ⋯ › Forget my place.
//@ uses: deck, scenes, state, mainSlideCount, currentScene, stepsOf, storage, CONFIG, hasEditor, hasPresenterView, boothMode, sync, goToSlide, slideCounterText, slideHeadingOf, makeStillCopy, showToast, escapeHtml, englishHtml, ui, phoneView, clamp (from 02-state, 03-helpers, 01-config, 16-booth-captions, 05-sync, 08-navigation, 10-stills-print, 03c-interface, 04-texts, 04b-languages, 16c-phone-view)
//@ where: shared
  /* ==== Go on where you left off (round 254) ====
     Only a copy without the editor and the presenter view (not a kiosk, an extra or audience window, a narrated or review copy) keeps
     { name, step, seen: [slide names], at } in this browser (<deck id>-deck.viewerPlace; in memory only when storage is blocked).
     Nothing of it is saved in the file. Written when the slide or click changes, from the first move away from where the page opened. */

  /** The kept place `data` made safe: { name, step, seen, at } whose name is one of `names` (the slides of the file), the seen names kept only when they are slides; else null. */
  function viewerPlaceRead(data, names) {
    if (!data || typeof data !== 'object' || typeof data.name !== 'string' || !names.includes(data.name)) return null;
    const seen = Array.isArray(data.seen) ? data.seen.filter((name, at, all) => typeof name === 'string' && names.includes(name) && all.indexOf(name) === at) : [];
    return { name: data.name, step: Math.max(0, Math.round(Number(data.step) || 0)), seen, at: String(data.at || '') };
  }
  /** The place after the viewer came to slide `name` at click `step` (`at`: the time as text): `place` (or nothing kept yet) with the new slide and click, and `name` added to the slides seen once. */
  function viewerPlaceAfter(place, name, step, at) {
    const seen = place && Array.isArray(place.seen) ? place.seen.slice() : [];
    if (!seen.includes(name)) seen.push(name);
    return { name, step: Math.max(0, Math.round(Number(step) || 0)), seen, at };
  }
  /** For chapters of `counts` slides in a row, how many of their slides are seen: `flags` has one true or false per slide, in the same order. */
  function chaptersSeen(counts, flags) {
    let from = 0;
    return counts.map(count => { const seen = flags.slice(from, from + count).filter(Boolean).length; from += count; return seen; });
  }

  const viewerPlace = {
    KEY: CONFIG.storageKeys.viewerPlace,
    loaded: false,
    place: null,     // the place kept now (null: none)
    offer: null,     // the place kept when the page opened, offered until the viewer moves or takes it
    start: '',       // "slide name:click" where the page opened (nothing is written until the viewer leaves it)

    /** True when this window keeps the viewer's place: a copy for viewing in a plain window. */
    applies() { return !hasEditor() && !hasPresenterView() && !boothMode.kiosk && !sync.isAudience && !sync.view && !deck.hasAttribute('data-narrated') && !deck.hasAttribute('data-review'); },
    /** Reads the kept place once, before anything is written: the offer is the place of the last visit, when it is a main slide other than this one. */
    load() {
      this.loaded = true;
      if (!this.applies()) return;
      if (!storage.blocked()) storage.forget(this.KEY);   // (another tab of this copy may have written meanwhile)
      this.place = viewerPlaceRead(storage.read(this.KEY), scenes.map(scene => scene.dataset.name));
      const index = this.place ? scenes.findIndex(scene => scene.dataset.name === this.place.name) : -1;
      this.offer = index > 0 && index < mainSlideCount || (index === 0 && this.place.step > 0) ? { index, step: this.place.step } : null;
    },
    /** The slide or click changed (phoneView.update calls it each time): from the first move away from where the page opened, the place and the slide seen are kept. */
    note() {
      if (!this.loaded) this.load();
      if (!this.applies() || state.currentIndex < 0) return;
      const scene = currentScene(), key = scene.dataset.name + ':' + state.step;
      if (!this.start) { this.start = key; if (this.offer && this.offer.index === state.currentIndex && this.offer.step === state.step) this.offer = null; return; }   // (opened at the kept place, by its address: nothing to offer)
      if (key === this.start && !this.moved) return;
      if (!this.moved) { this.moved = true; this.offer = null; this.place = viewerPlaceAfter(this.place, this.start.slice(0, this.start.lastIndexOf(':')), 0, ''); }   // (the slide it opened on was seen too)
      this.place = viewerPlaceAfter(this.place, scene.dataset.name, state.step, new Date().toISOString());
      storage.write(this.KEY, this.place);
    },
    /** The names of the slides seen (with the one on screen), or null when nothing is kept. */
    seen() {
      if (!this.applies() || !this.place || !this.place.seen.length) return null;
      return new Set(this.place.seen.concat(state.currentIndex >= 0 ? [currentScene().dataset.name] : []));
    },
    /** The words of the offer: { short: "Go on at 14", label: "Go on at 14 · Who overtakes whom? (slide 14 of 27)": it starts with the words shown (WCAG 2.5.3), title }, or null. */
    words() {
      if (!this.offer) return null;
      const [number, total] = slideCounterText(this.offer.index).split(' / '), title = slideHeadingOf(scenes[this.offer.index]);
      return { short: ui('place.goOnShort', { number }), label: ui('place.goOnLabel', { number, total, title }), title };
    },
    /** The row of a phone's first screen, above "In this talk": the kept slide's picture, its number and heading ('' without an offer). */
    rowHtml() {
      const words = this.words();
      return words ? '<button type="button" class="phone-resume" aria-label="' + escapeHtml(words.label) + '"><span class="phone-resume-picture" aria-hidden="true"></span><span class="phone-resume-words"><b>' + englishHtml(words.short) + '</b> · <span>' + escapeHtml(words.title) + '</span></span></button>' : '';
    },
    /** Puts the kept slide's picture in the row (`row`: its button), as the slide looked at that click. */
    picture(row) {
      const box = row && row.querySelector('.phone-resume-picture');
      if (!box || !this.offer) return;
      box.inert = true;   // (the copy's own buttons and links are no stops inside the row's button)
      const stage = document.createElement('div');
      stage.className = 'phone-resume-stage';
      stage.appendChild(makeStillCopy(this.offer.index, clamp(this.offer.step, 0, stepsOf(scenes[this.offer.index]))));
      stage.style.transform = 'scale(' + box.clientWidth / CONFIG.stage.width + ')';
      box.replaceChildren(stage);
    },
    /** At start-up: a screen without the phone's row gets the offer as a message with a button. */
    setUp() {
      if (!this.loaded) this.load();
      if (!this.offer) return;
      setTimeout(() => {   // (the phone's words are drawn a moment after the slide)
        if (!this.offer || document.querySelector('.phone-text .phone-resume')) return;
        showToast(ui('place.welcomeBack'), null, { label: this.words().label, run: () => this.goOn(), ms: CONFIG.welcomeBackMs, className: 'is-top' });   // (round 306: a phone lying down: at the top, never over the slide's middle and the bar)
      }, 400);
    },
    /** Goes to the kept slide, at its kept click. */
    goOn() {
      const offer = this.offer;
      if (!offer) return;
      this.offer = null;
      if (offer.index === state.currentIndex) goToStep(offer.step);   // (goToSlide does nothing for the slide on screen)
      else goToSlide(offer.index, false, { step: offer.step });
    },
    /** True when a place is kept (⋯ › Forget my place shows). */
    kept() { return this.applies() && !!this.place; },
    /** ⋯ › Forget my place: the place and the slides seen are gone from this browser; the words drop the row and the ticks. `quiet`: no message (Reset everything kept in this browser says it). */
    forget(quiet) {
      storage.write(this.KEY, null);
      this.place = null;
      this.offer = null;
      this.moved = false;
      this.start = state.currentIndex >= 0 ? currentScene().dataset.name + ':' + state.step : '';
      if (!quiet) showToast(ui('place.forgotten'));
      phoneView.drawnKey = '';
      phoneView.update();
    },
  };
