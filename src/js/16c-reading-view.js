//@ Section 16c: readingView, the ?view=reading window (follows the talk, size and colours, pause following).
//@ uses: slideNumberText, talkLength, hashName, nextSlideIndex, previousSlideIndex, talkPosition, slideFiles, CONFIG, hapticTick, motion, byId, deck, stage, scenes, state, clamp, storage, escapeHtml, hasPresenterView, markInterface, showToast, announce, ui, shownTitle, applyInterfaceTexts, deckLanguages, sync, peerWindow, applyCueState, effects, slideCounterText, isKey, isSkipped, makeStillCopy, openExtraReading, settingsPanel, readingText, audienceNotebook, paintCaption, LANGUAGE_NAMES, speech, readAloud, applyCaptionScale, runSafely, fitHeroTitles, slideWordsSpan, englishHtml (from 01-config, 02-state, 03-helpers, 07-cover-title, 03c-interface, 04-texts, 04b-languages, 05-sync, 06-behaviours, 07-effects-registry, 08-navigation, 09-controls-input, 10-talk-routes, 10-stills-print, 10-presenter-bridges, 13-settings-panel, 16c-reading-text, 16c-notebook, 16-live-captions, 16c-read-aloud, 08-navigation-2)
//@ where: shared
  /** The reading view (?view=reading): the slide of the talk as large text in a window of its own. */
  /** What the "Live: slide N" pill does: { show (paused, with a talk behind, and the talk is ahead of the slide shown), pulse (it shows and the talk is on another slide than when it was last drawn) }. */
  function livePillState({ paused, alone, live, shown, last }) {
    const show = !!paused && !alone && live > shown;
    return { show, pulse: show && last !== live };
  }
  /** Where a paused reading view goes from slide `from` (direction 1 or -1) in the active talk version, or -1 when there is none or it would pass the live slide of a tied window; talk: { next, previous, position } of the talk version. */
  function readingStep(from, direction, live, tied, talk) { const to = direction > 0 ? talk.next(from) : talk.previous(from); return to < 0 || (tied && live >= 0 && talk.position(to) > talk.position(live)) ? -1 : to; }
  const readingView = {
    KEY: CONFIG.storageKeys.readingView,
    SCALES: [.8, 1, 1.25, 1.5, 1.75, 2, 2.5, 3],
    THEMES: ['slides', 'light', 'dark', 'contrast'],   // (slides: the deck theme's own background, text and accent)
    box: null,
    following: true,       // false while this viewer has paused
    pinned: -1,            // the slide shown while paused
    scaleAt: 2,            // index in SCALES (large by default)
    theme: '',
    renderedKey: '',
    pageHtml: '',          // what the page shows now (the same words: the nodes stay)
    drawTimer: 0,
    settleTimer: 0,
    captionTimer: 0,
    captionOnly: '',       // the language of the live captions this viewer reads ('' = all lines)
    captionLangs: [],      // the languages seen in the captions
    hadPeer: false,
    statusText: '',
    popup: null,           // a viewer's copy without the presenter view: the window it opened

    /** At start-up: the buttons of the Settings section, and the page itself in a reading window. */
    init() {
      const open = byId('btnReadingView'), notes = byId('btnOpenNotes');
      if (open) open.addEventListener('click', () => { settingsPanel.close(); this.openWindow(); });
      if (notes) {
        notes.hidden = !audienceNotebook.available();
        notes.addEventListener('click', () => { settingsPanel.close(); audienceNotebook.open(false); });
      }
      if (sync.view === 'reading') this.setUp();
    },
    /** Settings › Open the reading view (and the presenter's More item): a window that follows this one; one at a time, a second press brings it forward. */
    openWindow() {
      if (!/^(https?|file):$/.test(location.protocol)) { showToast(ui('readview.needsFile')); return null; }
      if (hasPresenterView()) return !!openExtraReading();   // (a copy with the presenter view: an extra window of the presenter, section 12c)
      if (this.popup && !this.popup.closed) { try { this.popup.focus(); } catch (e) { /* not allowed */ } return true; }
      const url = new URL(location.href);
      url.searchParams.set('view', 'reading');
      url.searchParams.set('audience', '1');
      url.searchParams.set('lang', deckLanguages.code || deckLanguages.originalCode);
      url.searchParams.set('t', Date.now());
      url.hash = location.hash;
      const win = window.open(url.href, 'presentation-reading', 'popup,width=1100,height=800');
      if (!win) { showToast(ui('readview.popupBlocked')); return null; }
      this.popup = sync.audienceWindow = win;   // (the window sync sends it every slide, click and caption; it says hello when it is ready)
      showToast(ui('readview.opened'));
      return true;
    },

    /** The reading window: its bar, its page and its captions; it reads the language, size and colours this viewer chose. */
    setUp() {
      deck.classList.add('is-extra', 'is-extra-reading', 'is-reading-view');
      root.classList.add('is-view-reading');   // (the page scales its rem with the screen, as the operator window)
      stage.setAttribute('aria-hidden', 'true');
      stage.removeAttribute('role');   // (the page below is the one main landmark)
      stage.inert = true;   // (the live slide under the page: not read, not reached with Tab; the stage is also aria-hidden in a copy with the presenter view, section 12c)
      document.querySelectorAll('.controls, .fullscreen-hint').forEach(part => { part.inert = true; });   // (the slides' controls bar and the hint, hidden under the page: never the first Tabs, never read first)
      document.title = shownTitle() + ' · ' + ui('readview.windowTitle');
      const prefs = storage.read(this.KEY) || {};
      this.scaleAt = clamp(Number.isInteger(prefs.scaleAt) ? prefs.scaleAt : 2, 0, this.SCALES.length - 1);
      this.theme = this.THEMES.includes(prefs.theme) ? prefs.theme : 'slides';   // (first time: the colours of the slides it follows)
      const box = this.box = document.createElement('div');
      box.className = 'reading-view';
      box.innerHTML = this.windowHtml();
      deck.appendChild(box);
      applyInterfaceTexts(box);
      markInterface(box);   // (the window is English; its page and the talk's title say the slides' language)
      box.querySelector('.rv-deck').replaceChildren(slideWordsSpan(shownTitle()));
      const select = box.querySelector('.rv-theme');
      this.THEMES.forEach(name => select.appendChild(new Option(ui('readview.theme' + name[0].toUpperCase() + name.slice(1)), name)));
      select.value = this.theme;
      select.addEventListener('change', () => { this.theme = select.value; this.apply(); this.save(); });
      this.captionOnly = typeof prefs.captionOnly === 'string' ? prefs.captionOnly : '';
      const captionSelect = box.querySelector('.rv-caplang');
      captionSelect.addEventListener('change', () => { this.captionOnly = captionSelect.value; this.save(); this.paintCaption(); });
      this.wireControls(box);
      this.following = !!peerWindow();   // (opened by hand, no window behind it: it reads on its own, from the slide in the address)
      this.apply();
      this.update();
      setInterval(() => this.updateStatus(), 1500);
      addEventListener('resize', () => this.refitPicture());
      addEventListener('hashchange', () => setTimeout(() => this.followHash(), 0));   // (after the page's own handler has moved the talk)
    },
    /** A link to a slide (#name) after the window opened (round 244): a window on its own shows that slide; one tied to a talk keeps following the presenter. */
    followHash() {
      if (this.linked() || !this.box) return;
      const name = hashName(), index = scenes.findIndex(scene => scene.dataset.name === name);
      if (index >= 0 && index !== this.shownIndex()) this.show(index);
    },
    /** The reading window's HTML: the bar with its buttons and look menu, the page and the captions. */
    windowHtml() {
      return '<header class="rv-bar">' +
          '<div class="rv-names"><h1 class="rv-deck"></h1><span class="rv-lang"></span></div>' +
          '<div class="rv-row">' +
            '<button type="button" class="rv-pause" data-ui="readview.pause"></button>' +
            '<button type="button" class="rv-live" data-ui="readview.live" hidden></button>' +
            '<button type="button" class="rv-previous" data-ui="readview.previous" hidden></button>' +
            '<button type="button" class="rv-next" data-ui="readview.next" hidden></button>' +
            '<details class="rv-look"><summary></summary><div class="rv-look-menu">' +
              '<span class="rv-group"><button type="button" class="rv-smaller" data-ui="readview.smaller"></button><output class="rv-size" aria-live="polite"></output><button type="button" class="rv-bigger" data-ui="readview.bigger"></button></span>' +
              '<label class="rv-field"><span data-ui="readview.theme"></span> <select class="rv-theme"></select></label>' +
            '</div></details>' +
            '<label class="rv-field rv-caplang-field" hidden><span data-ui="readview.captionLanguage"></span> <select class="rv-caplang"></select></label>' +
            '<button type="button" class="rv-mark" aria-pressed="false"></button>' +
            '<button type="button" class="rv-notes" data-ui="readview.notebook"></button>' +
            '<button type="button" class="rv-read" aria-pressed="false" data-ui="speech.readAloud"' + (speech.supported() ? '' : ' hidden') + '></button>' +
          '</div>' +
          '<p class="rv-state" role="status"></p>' +
          '<button type="button" class="rv-pill" hidden></button>' +
          '<div class="rv-progress" aria-hidden="true"><i></i></div>' +
        '</header>' +
        '<main class="rv-page" tabindex="0" data-ui-aria-label="readview.title"></main>' +
        '<div class="rv-pager" hidden><button type="button" class="rv-pager-previous" data-ui="readview.previous"></button><button type="button" class="rv-pager-next" data-ui="readview.next"></button></div>' +
        '<div class="rv-captions" role="log" aria-live="polite" data-ui-aria-label="readview.captions"></div>';
    },
    /** The bar's buttons: pause and back to live, previous and next, size, bookmark, notebook and read aloud; the look menu closes by a press elsewhere or Escape. */
    wireControls(box) {
      box.querySelector('.rv-pause').addEventListener('click', () => this.pause());
      box.querySelector('.rv-live').addEventListener('click', () => this.backToLive());
      markInterface(box.querySelector('.rv-pill')).addEventListener('click', () => this.backToLive());
      box.querySelector('.rv-previous').addEventListener('click', () => this.move(-1));
      box.querySelector('.rv-next').addEventListener('click', () => this.move(1));
      box.querySelector('.rv-pager-previous').addEventListener('click', () => this.move(-1));   // (round 275: a phone's Previous and Next stay at the foot of the screen, css reading)
      box.querySelector('.rv-pager-next').addEventListener('click', () => this.move(1));
      box.querySelector('.rv-smaller').addEventListener('click', () => this.resize(-1));
      box.querySelector('.rv-bigger').addEventListener('click', () => this.resize(1));
      box.querySelector('.rv-mark').addEventListener('click', () => audienceNotebook.toggleBookmark());
      box.querySelector('.rv-notes').addEventListener('click', () => audienceNotebook.open(false));
      box.querySelector('.rv-read').addEventListener('click', () => readAloud.togglePage(box.querySelector('.rv-page')));
      const look = box.querySelector('.rv-look');   // (text size and colours: one small menu, closed by a press elsewhere or Escape)
      document.addEventListener('pointerdown', event => { if (!look.contains(event.target)) look.open = false; });
      look.addEventListener('keydown', event => { if (event.key === 'Escape' && look.open) { look.open = false; look.querySelector('summary').focus(); event.stopPropagation(); } });
      this.swipeOn(box.querySelector('.rv-page'));
      this.fitBar(box);
    },
    /** A finger swiping sideways over the page turns the slide (paused there, as the Previous and Next buttons do); a table or code box that scrolls sideways keeps its own swipe. */
    swipeOn(page) {
      let from = null;
      page.addEventListener('touchstart', event => { from = event.touches.length === 1 && !event.target.closest('.rv-table, pre') ? [event.touches[0].clientX, event.touches[0].clientY] : null; }, { passive: true });
      page.addEventListener('touchend', event => {
        const start = from, point = event.changedTouches[0];
        from = null;
        if (!start || event.touches.length) return;
        const dx = point.clientX - start[0], dy = point.clientY - start[1];
        if (Math.abs(dx) < CONFIG.swipe.minDistancePx || Math.abs(dx) < Math.abs(dy) * CONFIG.swipe.horizontalRatio) return;
        const before = this.shownIndex();
        if (this.following && readingStep(this.limited(before), dx < 0 ? 1 : -1, state.currentIndex, this.linked(), { next: nextSlideIndex, previous: previousSlideIndex, position: talkPosition }) < 0) return;   // (nowhere to go: the viewer keeps following)
        if (this.following) this.pause();
        this.move(dx < 0 ? 1 : -1);
        if (this.shownIndex() !== before) hapticTick();
      }, { passive: true });
    },
    /** A phone: the bar keeps Pause and Previous / Next; the caption language, bookmark, notes and read aloud go into the look menu, whose button becomes "⋯" (it took three rows; a tablet's 899 px too: Read aloud wrapped alone). */
    fitBar(box) {
      const phone = window.matchMedia('(max-width: 899px)'), look = box.querySelector('.rv-look'), menu = look.querySelector('.rv-look-menu'), summary = look.querySelector('summary');
      const extras = ['.rv-caplang-field', '.rv-mark', '.rv-notes', '.rv-read'].map(selector => box.querySelector(selector));
      const place = () => {
        if (phone.matches) menu.append(...extras); else look.after(...extras);
        look.classList.toggle('is-compact', phone.matches);
        summary.textContent = phone.matches ? '⋯' : ui('readview.look');
        if (phone.matches) summary.setAttribute('aria-label', ui('readview.more')); else summary.removeAttribute('aria-label');
      };
      phone.addEventListener('change', place);
      place();
    },
    /** Size and colours of the page. */
    apply() {
      if (!this.box) return;
      this.box.classList.remove(...this.THEMES.map(name => 'is-' + name));
      this.box.classList.add('is-' + this.theme);
      this.box.style.setProperty('--rv-scale', String(this.SCALES[this.scaleAt]));
      this.box.querySelector('.rv-size').textContent = ui('readview.size', { percent: Math.round(this.SCALES[this.scaleAt] * 100) });
      this.box.querySelector('.rv-smaller').disabled = this.scaleAt === 0;
      this.box.querySelector('.rv-bigger').disabled = this.scaleAt === this.SCALES.length - 1;
    },
    /** Keeps the reading view's size and colours in this browser. */
    save() { storage.write(this.KEY, { scaleAt: this.scaleAt, theme: this.theme, captionOnly: this.captionOnly }); },
    /** Changes the text size by one step up or down. */
    resize(direction) { this.scaleAt = clamp(this.scaleAt + direction, 0, this.SCALES.length - 1); this.apply(); this.save(); },
    /** Goes to the next colour scheme of the reading view. */
    cycleTheme() {
      this.theme = this.THEMES[(this.THEMES.indexOf(this.theme) + 1) % this.THEMES.length];
      this.box.querySelector('.rv-theme').value = this.theme;
      this.apply();
      this.save();
    },

    /** The slide this window shows now. */
    shownIndex() { return this.following ? state.currentIndex : this.limited(this.pinned); },
    /** True when this window is tied to a talk (a presenting window is or was behind it): it then never shows more than the audience has seen. */
    linked() { return !!peerWindow() || this.hadPeer; },
    /** A slide number held back to the live slide while tied to a talk (a pause only goes back, never ahead). */
    limited(index) { return this.linked() && state.currentIndex >= 0 && talkPosition(index) > talkPosition(state.currentIndex) ? state.currentIndex : index; },   // (by place in the talk version being presented, not by file number)
    /** True when the page shows the live slide: following, or paused on the slide the talk is on (then its clicks are the live ones). */
    onLive(index) { return (this.following || this.linked()) && index === state.currentIndex; },
    /** The slide and click the viewer is on (a note or a bookmark belongs to it): { name, step }. */
    spot() {
      const index = this.shownIndex();
      return index >= 0 && scenes[index] ? { name: scenes[index].dataset.name, step: this.onLive(index) ? state.step : 0 } : null;
    },
    /** Pause following: this viewer stays on the slide that is on screen while the talk goes on. */
    pause() {
      if (!this.following || state.currentIndex < 0) return;
      this.following = false;
      this.pinned = state.currentIndex;
      this.pillLive = talkPosition(state.currentIndex);
      this.update();
      announce(ui('readview.pausedAnnounce'), true);
      this.focusPage();
    },
    /** Back to live: the page follows the talk again. */
    backToLive() {
      if (this.following || !peerWindow()) return;   // (no window to follow, never or any more: the reader keeps Previous and Next)
      this.following = true;
      this.update();
      announce(ui('readview.liveAnnounce'), true);
      this.focusPage();
    },
    /** Paused: one slide on (direction 1) or back (-1) in the active talk version. */
    move(direction) {
      if (this.following) {
        if (peerWindow()) return;
        this.following = false; this.pinned = state.currentIndex;   // (no window to follow any more: a step goes on from here)
      }
      const index = readingStep(this.limited(this.pinned), direction, state.currentIndex, this.linked(), { next: nextSlideIndex, previous: previousSlideIndex, position: talkPosition });   // (the talk version's own order: a slide it leaves out is passed over)
      if (index >= 0) this.show(index);
    },
    /** Shows one slide of its own (the notebook's jump, Previous and Next): the viewer is paused there. */
    show(index) {
      this.following = false;
      if (this.pillLive === undefined) this.pillLive = talkPosition(state.currentIndex);
      this.pinned = this.limited(clamp(index, 0, scenes.length - 1));
      const name = scenes[this.pinned] && scenes[this.pinned].dataset.name;   // (round 245: the address names the slide on show, so a reload or a shared link opens it; replaced, so Back leaves the window)
      if (name && hashName() !== name) { try { history.replaceState(null, '', '#' + name); } catch (e) { /* a page that cannot change its address */ } }
      this.update();
      this.focusPage();
    },
    /** Puts the focus on the reading page. */
    focusPage() { if (this.box) this.box.querySelector('.rv-page').focus({ preventScroll: true }); },

    /** The talk moved (slide, click, language): draws the page again, a moment later so the slide's own marks are in place. */
    update() {
      if (!this.box || state.currentIndex < 0) return;
      stage.querySelectorAll('video, audio').forEach(media => { media.muted = true; });   // (this window reads: the slide's own sound stays in the talk's window)
      if (this.pinned < 0) this.pinned = state.currentIndex;
      const key = [this.shownIndex(), this.onLive(this.shownIndex()) ? state.step : 'p', deckLanguages.code, sync.snapshotApplied ? 's' : 'w', talkPosition(this.shownIndex()), talkLength()].join(':');   // (another talk version, or a chapter left out: the count and the bar change)
      this.updateStatus();
      if (key === this.renderedKey) return;
      this.renderedKey = key;
      clearTimeout(this.drawTimer);
      clearTimeout(this.settleTimer);
      this.drawTimer = setTimeout(() => this.draw(), 30);
      if (this.onLive(this.shownIndex())) this.settleTimer = setTimeout(() => this.draw(true), 1100);   // (the slide that just came in: its parts fade in, so draw it once more when they are all there)
    },
    /** The page: the slide's title and its text (following: what the clicks so far show; paused: all of it).
        The nodes stay when the words are the same. */
    draw(settled) {
      const index = this.shownIndex(), scene = scenes[index];
      if (!this.box || !scene || sync.waitingForSnapshot) return;   // (no words of a slide before the talk says which one: the audience may be on hold)
      const live = this.onLive(index);
      let source = scene;
      slideFiles.put(scene);   // (a slide not shown yet: its pictures first)
      if (!live) { source = scene.cloneNode(true); applyCueState(source, undefined, { live: false, effects: false }); const models = scene.querySelectorAll('.fx-what-if'); source.querySelectorAll('.fx-what-if').forEach((copy, at) => { copy._wi = models[at]._wi; }); }   // (another slide: its end state, all its clicks shown, no cue marks; applyCueState makes it)
      const reading = readingText.read(source, live);
      const hints = new Set([...scene.querySelectorAll('.on-touch, .on-keys')].map(line => readingText.text(line)).filter(Boolean));   // (the slide's "Swipe left to start" and key lines: a reader of this page starts nothing, so they are not read)
      if (hints.size) {
        const holder = document.createElement('template');
        holder.innerHTML = reading.html;
        holder.content.querySelectorAll('p').forEach(line => { if (hints.has(line.textContent.replace(/\s+/g, ' ').trim())) line.remove(); });
        reading.html = holder.innerHTML;
      }
      const page = this.box.querySelector('.rv-page');
      const changed = page.getAttribute('data-slide') !== scene.dataset.name;
      const headLang = deckLanguages.titleLang(scene, reading.heading);   // (a translated title says its language, as on the slide)
      const title = !reading.title ? englishHtml(ui('reading.slide', { number: index + 1 })) : headLang ? '<span lang="' + escapeHtml(headLang) + '">' + escapeHtml(reading.title) + '</span>' : escapeHtml(reading.title);
      const more = live && !!scene.querySelector('[data-cue-hidden]');   // (click items not shown yet)
      const deckName = this.box.querySelector('.rv-deck');
      if (deckName) deckName.classList.toggle('sr-only', !!reading.title && reading.title.replace(/\s+/g, ' ').trim() === shownTitle().replace(/\s+/g, ' ').trim());   // (round 298: the bar's name is not shown twice when the page's heading says it; screen readers keep the page's h1)
      page.setAttribute('data-slide', scene.dataset.name);
      page.setAttribute('lang', stage.getAttribute('lang') || document.documentElement.lang || 'en');   // (as the live slide: a word without a translation is in the written language)
      const html = '<figure class="rv-slide still-slide" aria-hidden="true"></figure><p class="rv-count">' + englishHtml(ui('readview.slideOf', { place: slideCounterText(index) })) + '</p><h2 class="rv-title">' + title + '</h2>\n' +
        (reading.html.trim() ? reading.html : '<p class="rv-empty">' + englishHtml(ui('readview.empty')) + '</p>') +
        (more ? '<p class="rv-more">' + englishHtml(ui('readview.moreComes')) + '</p>' : '');   // (the page is in the slides' language: the window's own words say lang="en")
      page.classList.toggle('is-new-slide', changed);
      if (changed || html !== this.pageHtml) readAloud.stop();   // (another slide or other words: reading stops)
      if (html !== this.pageHtml) { this.pageHtml = html; page.innerHTML = html; this.drawPicture(page.querySelector('.rv-slide'), index); }
      else if (settled) { const figure = page.querySelector('.rv-slide'); if (figure) { figure.replaceChildren(); this.drawPicture(figure, index); } }   // (same words: only the picture is made again)
      this.box.querySelector('.rv-progress i').style.width = Math.min(1, (talkPosition(index) + 1) / talkLength()) * 100 + '%';   // (where the slide is in the talk)
      if (changed) page.scrollTop = this.box.scrollTop = 0;   // (on a phone the whole view scrolls)
      this.refreshMarks();
    },
    /** The slide's picture beside its words (a still copy, scaled into its box; the words stay the page's own). */
    drawPicture(figure, index) {
      const picture = document.createElement('div');
      picture.className = 'rv-slide-stage';
      picture.appendChild(makeStillCopy(index, this.onLive(index) ? state.step : undefined));   // (following a talk: as far as the talk is, not the final state)
      figure.appendChild(picture);
      this.fittedRem = getComputedStyle(document.documentElement).fontSize;
      this.fitPicture();   // (its size first: the cover title is fitted in it)
      runSafely('reading cover title', () => fitHeroTitles(picture));   // (a slide this window never showed has no fitted cover title: it would draw at its largest size)
      this.fitPicture();
    },
    /** After a resize: the picture is scaled again, and its cover title is fitted again when this window's root font (its rem) changed. */
    refitPicture() {
      this.fitPicture();
      const rem = getComputedStyle(document.documentElement).fontSize, stage = this.box && this.box.querySelector('.rv-slide-stage');
      if (!stage || rem === this.fittedRem) return;
      this.fittedRem = rem;
      runSafely('reading cover title', () => fitHeroTitles(stage));
      this.fitPicture();
    },
    /** Scales the slide's picture to its box (the box grows with a wide window). */
    fitPicture() {
      const figure = this.box && this.box.querySelector('.rv-slide'), stage = figure && figure.querySelector('.rv-slide-stage');
      if (!stage || !figure.clientWidth) return;
      const grown = Math.max(1, (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) / 16);   // (round 296: this window's rem grows with the screen, the slide's words with it: the picture is laid out that much larger, so a slide fills its box on a big screen too)
      stage.style.width = CONFIG.stage.width * grown + 'px'; stage.style.height = CONFIG.stage.height * grown + 'px';
      stage.style.transform = 'scale(' + (figure.clientWidth - 2) / (CONFIG.stage.width * grown) + ')';   // (inside the 1 px border)
    },
    /** The bookmark button says whether the slide on the page is bookmarked. */
    refreshMarks() {
      if (!this.box) return;
      const marked = audienceNotebook.isMarked(this.spot());
      const button = this.box.querySelector('.rv-mark');
      button.setAttribute('aria-pressed', String(marked));
      button.textContent = ui(marked ? 'readview.bookmarked' : 'readview.bookmark');
    },
    /** The line under the bar: following, waiting, paused (and where the talk is), or no window behind this one. */
    updateStatus() {
      if (!this.box) return;
      const peer = !!peerWindow();
      if (peer) this.hadPeer = true;
      let text;
      if (!peer) text = ui(this.hadPeer ? 'readview.noPresenter' : 'readview.alone');
      else if (!this.following) text = ui('readview.paused', { live: state.currentIndex >= 0 ? slideCounterText(state.currentIndex) : '' });
      else text = ui(sync.snapshotApplied ? 'readview.following' : 'readview.waiting');
      const away = !peer;   // (no window behind it, never or any more: nothing to pause or go back to, and Previous and Next show)
      if (this.statusText !== text) { this.statusText = text; this.box.querySelector('.rv-state').textContent = text; }
      this.box.querySelector('.rv-pause').hidden = !this.following || away;
      this.box.querySelector('.rv-live').hidden = this.following || away;
      this.box.querySelector('.rv-previous').hidden = this.following && !away;
      this.box.querySelector('.rv-next').hidden = this.following && !away;
      this.box.querySelector('.rv-pager').hidden = this.following && !away;
      this.paintPill(away);
      const language = deckLanguages.code ? (deckLanguages.list().find(entry => entry.code === deckLanguages.code) || {}).name || deckLanguages.code : deckLanguages.originalName();
      const label = ui('readview.language', { name: language });
      const lang = this.box.querySelector('.rv-lang');
      if (lang.textContent !== label) lang.textContent = label;
    },
    /** While paused, a pill "Live: slide N ›" says the talk has gone on (it pulses once at every move of the talk); a tap goes back to live. */
    paintPill(alone) {
      const pill = this.box.querySelector('.rv-pill'), shown = livePillState({ paused: !this.following, alone, live: talkPosition(state.currentIndex), shown: talkPosition(this.limited(this.pinned)), last: this.pillLive });
      pill.hidden = !shown.show;
      this.pillLive = talkPosition(state.currentIndex);
      if (!shown.show) return;
      const text = ui('readview.livePill', { n: slideNumberText(state.currentIndex) });
      if (pill.textContent !== text) pill.textContent = text;
      pill.classList.remove('is-pulsing');
      if (shown.pulse && !motion.reduced) { void pill.offsetWidth; pill.classList.add('is-pulsing'); }   // (the talk moved on since the pill last showed: one pulse; none with reduced motion)
    },
    /** Live captions (the presenter's microphone, or a narration; the `caption` message): in big type over the foot of the window (the page keeps its size). */
    caption(caption) {
      if (!this.box) return;
      const { text = '', hold = false, lines = [], lang = '', only = '', listening = false, size } = caption || {};
      if (size) applyCaptionScale(size);   // (the presenting window's caption size)
      this.lastCaption = { text, lines, lang, only, listening };
      this.noteCaptionLanguages(text ? lang : '', lines);   // (only translations: the spoken language is not offered)
      this.paintCaption();
      const bar = this.box.querySelector('.rv-captions'), shown = !!(text || (lines && lines.length) || listening);
      bar.classList.toggle('is-shown', shown);
      clearTimeout(this.captionTimer);
      if (shown && !hold) this.captionTimer = setTimeout(() => bar.classList.remove('is-shown'), CONFIG.captions.hideAfterMs);
    },
    /** The last caption again, in the language this viewer chose (never the spoken words when the presenter shows only translations). */
    paintCaption() {
      const last = this.lastCaption || {};
      const only = last.only === 'translated' && !(last.lines || []).some(line => line.lang === this.captionOnly) ? 'translated' : this.captionOnly || last.only || '';
      paintCaption(this.box.querySelector('.rv-captions'), last.text, last.lang, last.lines, only, last.listening);   // (the viewer's own choice, else the presenter's)
    },
    /** Translated captions arrived: the viewer may pick one language (the choice shows once there is more than one). */
    noteCaptionLanguages(lang, lines) {
      const codes = [lang].concat((lines || []).map(line => line.lang)).filter(Boolean);
      const fresh = codes.filter((code, at) => !this.captionLangs.includes(code) && codes.indexOf(code) === at);
      if (!fresh.length && this.captionLangs.length) return;
      this.captionLangs = this.captionLangs.concat(fresh);
      const select = this.box.querySelector('.rv-caplang');
      select.replaceChildren(new Option(ui('readview.captionAll'), ''), ...this.captionLangs.map(code => new Option(LANGUAGE_NAMES[code] || code.toUpperCase(), code)));
      select.value = this.captionLangs.includes(this.captionOnly) ? this.captionOnly : '';
      this.box.querySelector('.rv-caplang-field').hidden = this.captionLangs.length < 2;
    },
    /** The window's own keys: P pause or back to live, ← → (paused) one slide, + − text size, T colours, A read aloud, N notes, R bookmark. True when the key was used. */
    onKey(event) {
      if (!this.box || event.ctrlKey || event.altKey || event.metaKey) return false;
      if (event.target && event.target.closest && event.target.closest('input, textarea, select, [contenteditable="true"], .notebook')) return false;
      const key = event.key;
      let used = true;
      if (key === 'p' || key === 'P') { if (!event.repeat) { if (this.following) this.pause(); else this.backToLive(); } }
      else if (key === 'ArrowRight' || key === 'PageDown') this.move(1);
      else if (key === 'ArrowLeft' || key === 'PageUp') this.move(-1);
      else if (key === '+' || key === '=') this.resize(1);
      else if (key === '-' || key === '_') this.resize(-1);
      else if (key === 't' || key === 'T') this.cycleTheme();
      else if (key === 'a' || key === 'A') { if (!event.repeat && speech.supported()) readAloud.togglePage(this.box.querySelector('.rv-page')); }
      else if (isKey(event, 'notebook')) { if (!event.repeat) audienceNotebook.open(true); }
      else if (isKey(event, 'bookmark')) { if (!event.repeat) audienceNotebook.toggleBookmark(); }
      else used = false;
      if (used) event.preventDefault();
      return used;
    },
  };

