//@ Section 16c: phoneView, a phone held upright: the slide full width at the top, its words below in large text, a slim bar.
//@ uses: phoneEdgeSide, root, deck, stage, motion, state, scenes, sync, nextSlideIndex, goNext, stepsOf, escapeHtml, dropToasts, showToast, viewerKeys, ui, markInterface, readingText, percentText, chapterBarButtons, currentScene, CONFIG, byId, uiIcon, PHONE_PLAY, hasEditor, hasPresenterView, audienceNotebook, zoomReading, narratedLesson, cueAccess, hapticTick, agenda, effects, glide, isTouchScreen, slideCounter, slideCounterText, slideHeadingOf, uiHtml, englishHtml, slidesNotEnglish, phoneSlideView, slideJump, readAloud (from 09-controls-modal, 21b-viewer-keys, 02-state, 03-helpers, 04-texts, 05-sync, 08-navigation, 16c-reading-text, 01-config, 03b-icons, 04b-languages, 16c-phone-slide-view, 16c-read-aloud, 10-talk-routes, 08-navigation-2, 03c-interface, 05b-numbers, 09-controls-bar, 16c-notebook, 16-lesson-paths, 06-behaviours, 07-components-agenda-morph, 07-effects-registry)
//@ where: shared
  /* ==== Phone view ====
     A phone or tablet held upright (a finger, at most 1024 px wide, taller than wide) shows the 16:9 slide full width at the top, never reflowed, and the
     slide's words below it in large text (readingText, the reading view's text: what the clicks so far show), with a slim bar of
     back, a scrubber line (a finger drags along it), the slide number (All slides), next and ⋯. Lying down, the phone keeps the full-screen slide. Not in the editor, the presenter view,
     an extra or audience window, a narrated or review copy (they have their own screens), nor in print (css/phone-view.css). */

  /** True when the phone view applies: a finger, upright, at most 1024 px wide (a phone or a tablet held upright), and a plain viewing window. */
  function phoneViewApplies(view) {
    return !!view.coarse && view.width <= 1024 && view.height > view.width && !view.follows && !view.presenter && !view.narrated && !view.review;
  }

  /** The interface text key of a hint of the words for this device (round 252): `key` on a touch screen, its "Pointer" twin with a mouse ("Click your answer", the words beside a zoomed slide). */
  function pointerHintKey(key, touch) { return touch ? key : key + 'Pointer'; }
  /** "Label: value" as the slides' language `lang` writes it (round 249: French puts a no-break space before the colon, "Secondes par diapositive : 35 s"); no label gives the value alone. */
  function labelledValue(label, text, lang) { return label ? label + (String(lang || '').toLowerCase().split('-')[0] === 'fr' ? '\u00a0: ' : ': ') + text : String(text); }
  /** The size of the words under the slide after one A− (way -1) or A+ (way 1) from `scale`, kept within `limits` ({ minScale, maxScale, scaleStep }) and rounded to 0.01. */
  function phoneTextScaleAfter(scale, way, limits) {
    const now = Number.isFinite(scale) ? scale : 1;
    return Math.round(Math.min(limits.maxScale, Math.max(limits.minScale, now + way * limits.scaleStep)) * 100) / 100;
  }
  /** The theme the ⋯ sheet's Light or Dark puts on (`want`), from `now` ({ auto: { light, dark } or null, active: the theme on screen, usable: theme names, dark: name => true for a dark theme, kept: { light, dark } the themes last used of each kind (round 250), file: the file's own theme }): the side Match the system had, else the theme on screen when it is already that kind, else the one of that kind used last, else the file's theme, else the built-in Light or Dark, else the first of that kind. */
  function comfortTheme(want, now) {
    const dark = want === 'dark', fits = name => !!name && now.usable.includes(name) && now.dark(name) === dark;
    if (now.auto) return now.auto[dark ? 'dark' : 'light'];
    if (now.active && now.dark(now.active) === dark) return now.active;
    const kept = now.kept && now.kept[dark ? 'dark' : 'light'];
    if (fits(kept)) return kept;
    if (fits(now.file)) return now.file;
    return now.usable.find(name => name === (dark ? 'Dark' : 'Light')) || now.usable.find(name => now.dark(name) === dark) || now.active;
  }
  /** The chapters of a talk for the phone's first screen (round 253): `slides` are the talk's slides in order as { title, index }; one entry per run of slides with the same chapter title, { title, index (its first slide), count }. */
  function talkChapters(slides) {
    const chapters = [];
    slides.forEach(({ title, index }) => { const last = chapters[chapters.length - 1]; if (last && last.title === title) last.count++; else chapters.push({ title, index, count: 1 }); });
    return chapters;
  }
  /** A number and the word after it (its unit) stay on one line: a no-break space replaces the space ("26 slides", "35 s", "5 min"). */
  function bindNumber(text) { return String(text).replace(/(\d)[ \t]+(?=[\p{L}%\u00b0\u20ac$\u00a3])/gu, '$1\u00a0'); }

  /** True when the answer strip applies: a finger, a screen lying down (wider than high, so no phone view) and a plain viewing window: a slim row of answer buttons shows on a quiz or poll slide there. */
  function answerStripApplies(view) {
    return !!view.coarse && view.width > view.height && view.height <= 500 && !view.follows && !view.presenter && !view.narrated && !view.review && !view.editing;
  }

  const PHONE_ROOMY = 600;   // (from this width, in CSS px, a tablet held upright: the miniature is big enough to play a what-if on, so its own controls stay live and the words show no copy of them)
  const PHONE_NARROW = 260;   // (below this width, in CSS px, the bar is Back, Next and ⋯ only: css/phone-view.css)
  /** The place among a slide's `total` clicks after `step` of them, as every phone counter and the notebook say it (round 243): the slide's parts, "part 1 of 5" before the first click, "part 5 of 5" after the last. */
  function phoneClickText(step, total) { return ui('phone.clickOf', { n: Math.min(Math.max(step, 0), total) + 1, total: total + 1 }); }
  const PHONE_PLAY = '.fx-poll, .fx-what-if, .fx-wheel, .fx-kanban, .fx-webcam, .fx-applause';   // (effects played by touch on the slide itself: the one list)
  const PHONE_PLAY_BESIDES_POLL = PHONE_PLAY.replace('.fx-poll, ', '');   // (those the words cannot play: a poll's answers are buttons there)
  const PHONE_LIVE = PHONE_PLAY.replace(', .fx-webcam', '');   // (round 245: those whose slide opens live in the full-screen view, played under a finger there; not a webcam: on the turned slide the camera's picture would lie on its side, so a still copy shows it)
  const LEAF_NAMED = '.fx-map-pins, .fx-cycle, .fx-mind-map, .fx-venn, .fx-org-tree, .fx-constellation, .fx-decision-tree';   // (diagrams whose steps are named nodes: the phone's Coming up lists those names)
  /** The steps still to come, as [{ step, name }] in click order: `items` are { step (a number or 0), revealed, name }; an item already shown (even one that has since left) is no step to come. */
  function upcomingSteps(items) {
    return items.filter(item => !item.revealed && item.name).map((item, index) => ({ item, index })).sort((a, b) => ((a.item.step || 1e9) - (b.item.step || 1e9)) || (a.index - b.index)).map(({ item }) => ({ step: item.step, name: item.name }));
  }
  /** What a screen reader must not meet on the live slide of a phone: { hide: the parts to mark aria-hidden, tab: the controls to take out of the Tab order }. The words panel says everything the slide shows, so every part of the slide is hidden (the controls stay under a finger, only their keyboard stop goes), except a quiz (its answers stay reachable and only the texts without a control in them are hidden) and the controls only a finger or a key can use (an agenda's chapter buttons, a link, a video's controls: `ask.keep`, `ask.holdsKeep`). `ask` has the questions about a node (skip, quiz, holdsQuiz, focusable, focusables); a node is an element (nodeType 1) with `children`. */
  function phoneStagePlan(scene, ask) {
    const hide = [], tab = [], parts = node => [...node.children].filter(child => child.nodeType === 1);
    const inQuiz = node => {   // (a quiz: its texts go, its answers stay)
      if (ask.skip(node) || ask.focusable(node)) return;
      if (!ask.focusables(node).length) hide.push(node); else parts(node).forEach(inQuiz);
    };
    const inKeep = node => {   // (a part with a control the words cannot stand in for: a chapter button, a link, a video's own controls stay reachable, the texts around them go)
      if (ask.skip(node) || ask.keep(node)) return;
      if (!ask.holdsKeep(node)) { hide.push(node); tab.push(...ask.focusables(node)); } else parts(node).forEach(inKeep);
    };
    const walk = node => {
      if (ask.skip(node)) return;
      if (ask.quiz(node)) inQuiz(node);
      else if (ask.holdsQuiz(node)) parts(node).forEach(walk);
      else if (ask.holdsKeep(node)) inKeep(node);
      else { hide.push(node); tab.push(...ask.focusables(node)); }
    };
    parts(scene).forEach(walk);
    return { hide, tab };
  }
  const phoneView = {
    box: null,        // the words under the slide (div.phone-text), made the first time
    on: false,
    drawnKey: '',

    /** Turns the phone view on or off for this window's size (fitStageToWindow calls it), and keeps the slide's height for the css. */
    check() {
      const phone = phoneViewApplies({ coarse: isTouchScreen(), width: innerWidth, height: innerHeight, follows: sync.kind.follows || sync.isAudience,
        presenter: stage.parentElement !== deck, narrated: deck.hasAttribute('data-narrated'), review: deck.hasAttribute('data-review') });
      const zoom = !phone && zoomReading.applies(), on = phone || zoom;   // (round 250: a laptop zoomed in gets the same words, beside a small slide)
      zoomReading.mark(zoom);
      deck.classList.toggle('is-phone-view', on);
      if (!this.comfortWired) {   // (round 250: a phone lying down has a Colours button in its bar, css phone-view-2)
        this.comfortWired = true;
        byId('btnComfort').insertAdjacentHTML('afterbegin', uiIcon('palette'));
        byId('btnComfort').addEventListener('click', () => this.toggleMenu('btnComfort'));
      }
      if (on && !this.menuWired) {   // (the ⋯ button of the slim bar, wired the first time it shows)
        this.menuWired = true;
        this.applyTextScale();   // (round 249: the size of the words this browser keeps, ⋯ › A− / A+)
        byId('btnPhoneMore').insertAdjacentHTML('afterbegin', uiIcon('more'));
        byId('btnPhoneMore').addEventListener('click', () => this.toggleMenu());
        const redraw = () => { clearTimeout(this.drawTimer); this.drawTimer = setTimeout(() => this.draw(), 120); };   // (a slider or a − / + on the slide changes its numbers: the words follow)
        stage.addEventListener('input', redraw);
        stage.addEventListener('click', event => { if (event.target.closest('.fx-what-if button, .fx-adjust button')) redraw(); });
      }
      if (!on) {
        phoneSlideView.close();   // (first: its putBack must not make the controls inert again)
        stage.querySelectorAll('.fx-what-if :is(.wi-controls, .wi-chips)[inert]').forEach(part => { part.inert = false; });   // (a click part held back by its cue stays inert)
        this.closeMenu(); this.hideStageWords(null); byId('btnNext').classList.remove('is-next-due'); readAloud.stopWords();   // (no words on screen: their reading stops)
      }
      this.paintStrip();   // (a turn upright or the editor opening takes the strip away; the same key does nothing twice)
      deck.style.setProperty('--phone-slide-height', on ? CONFIG.stage.height * innerWidth * zoomReading.share() / CONFIG.stage.width + 'px' : '');
      if (on && state.currentIndex >= 0) this.paintStep();   // (a zoom or a turn may cross the narrow width)
      if (on === this.on) return;
      this.closeMenu();   // (the phone turned: a menu of the other way round closes)
      this.on = on;
      const bar = byId('chapterBar'), controls = bar.parentElement;   // (the Tab order follows the picture: on the desktop the strip floats above the bar and comes first; in the slim phone bar it sits between Back and the counter)
      if (on) byId('btnPrevious').after(bar); else controls.prepend(bar);
      if (!on) { if (state.currentIndex >= 0) slideCounter.textContent = slideCounterText(state.currentIndex); return; }   // (the click-step suffix goes)
      this.drawnKey = '';
      this.update();
    },
    /** The slide or click changed: draws the words again, a moment later so the slide's own marks are in place. */
    update() {
      if (!this.on) this.paintStrip();
      if (!this.on || state.currentIndex < 0) return;
      const key = state.currentIndex + ':' + state.step;
      this.paintStep();
      if (key === this.drawnKey) return;
      if (this.drawnKey && performance.now() - (hapticTick.touchedAt || -1e4) < 800) hapticTick();   // (a light tick when a touch changed the slide or the click: never for self-running or narrated steps, nor at the first draw)
      if (this.drawnKey && this.menu && !this.menu.hidden) this.leaveMenu();   // (round 247: the talk moved (a key, a click of the slide, the other window): the ⋯ sheet of the slide before closes)
      this.drawnKey = key;
      if (phoneSlideView.follows()) phoneSlideView.refresh(); else phoneSlideView.close();   // (the talk moved on: an edge tap of the open slide shows the new one; any other move closes it, as the open slide is not the live one any more)
      clearTimeout(this.drawTimer);
      this.drawTimer = setTimeout(() => this.draw(), 30);
    },
    /** The bar's counter names the click too ("2 / 26 · 3/4") on a slide with clicks, so a swipe that only moves the slide's own parts shows where it is. */
    paintStep() {
      const scene = currentScene(), steps = scene ? stepsOf(scene) : 0;
      slideCounter.textContent = slideCounterText(state.currentIndex) + (steps && innerWidth >= PHONE_NARROW ? ' \u00b7 ' + phoneClickText(state.step, steps) : '');   // (a screen under 260 px, a phone at 200% zoom, has room for the slide number only)
    },
    /** A tap on the words (not on a link, a control or a selection) at the screen's edge is Back or Next (as on the picture), elsewhere Next while the slide has a click to come, and on the first slide ("Swipe left to start") it starts the talk. */
    tap(event) {
      if (event.target.closest('a, button, input, select, textarea, summary, label') || String(getSelection()).length) return;
      if (this.pressMs > 450) { this.pressMs = 0; return; }   // (a long press is reading or selecting, never Next; the stage lets go at 400 ms too)
      const side = phoneEdgeSide(event.clientX, innerWidth);
      if (side) { if (side < 0) goBack(); else goNext(); return; }   // (the picture's own rule: the screen's edge goes back, or on)
      const scene = currentScene();
      if (scene && (state.step < stepsOf(scene) || state.currentIndex < scenes.length - 1)) goNext();   // (a tap goes on: the next click, and on the last click the next slide; the last slide stays)
    },
    /** Words made for a phone: the slide's "Swipe left" line stays on the slide, and a QR code's address is one link instead of the address twice. */
    tidy(scene) {
      const own = new Set([...scene.querySelectorAll('.hero .on-touch, .on-keys, p[data-needs="editor"]')].map(line => readingText.text(line)).filter(Boolean));   // (a line for keys, "Press E…", is no use on a phone: the ⋯ menu has Edit)
      const qr = ui('reading.qr');
      for (const p of this.box.querySelectorAll('p')) {
        const link = p.querySelector('a[href]');
        if (own.has(p.textContent.trim())) p.remove();
        else if (link && p.textContent.startsWith(qr)) {
          link.textContent = '';
          const words = document.createElement('span');   // (only these words are underlined, not the host under them)
          words.textContent = ui('phone.openOnline');
          link.appendChild(words);
          p.textContent = '';
          p.className = 'phone-link';
          p.appendChild(link);
          const host = document.createElement('small');   // (the place the link goes, under its words: a 44 px row that says where it leads)
          host.textContent = link.hostname;
          link.appendChild(host);
          const bare = link.getAttribute('href').replace(/^https?:\/\//, '');
          for (const twin of this.box.querySelectorAll('p')) { const t = twin.textContent.replace(/\s+/g, ''); if (twin !== p && t.length > 8 && bare.startsWith(t)) twin.remove(); }   // (the address printed under the code)
          const caption = p.closest('figure') && p.closest('figure').querySelector('figcaption');
          if (caption) caption.remove();   // ("Scan to try it": nothing to scan on a phone)
        }
      }
    },
    /** A title slide (a hero with nothing else on it): the lines already in the picture above are not said again; on the first slide a short "Tap to start" stands in their place. */
    titleSlide(scene, more) {
      const hero = scene.querySelector(':scope > .hero');
      if (!hero || more || scene.querySelector('.fx-poll, .fx-quiz, table, ul, ol, figure, img, video')) return;
      const seen = new Set([...hero.querySelectorAll('.eyebrow, .tagline, .subtitle, p, h1')].map(line => readingText.text(line).replace(/\s+/g, ' ')).filter(Boolean));
      this.box.querySelectorAll('p:not(.phone-next):not(.phone-more)').forEach(p => { if (seen.has(p.textContent.replace(/\s+/g, ' ').trim())) p.remove(); });
      if (state.currentIndex === 0 && !this.box.querySelector('p:not(.phone-next)')) this.box.insertAdjacentHTML('afterbegin', isTouchScreen() ? '<p class="phone-start">' + englishHtml(ui('phone.tapStart')) + '</p>' : '<p class="phone-start is-keys">' + englishHtml(ui('phone.keyStart')) + '</p>');   // (round 251: a mouse beside the slide at high zoom has no swipe: the key)
      const chapters = state.currentIndex === 0 ? this.chaptersHtml() : '';
      if (chapters) { this.box.insertAdjacentHTML('beforeend', chapters); const start = this.box.querySelector('.phone-start'); if (start) start.dataset.short = ''; }   // (the start line smaller: the first screen holds both)
    },
    /** Round 253: the first screen's "In this talk": the chapters of the talk (as Next goes: its version, no skipped slides) with their number of slides; a tap goes to one. Fewer than two chapters: nothing. */
    chaptersHtml() {
      const order = (talkRoutes.sequence || scenes.slice(0, mainSlideCount).map((scene, index) => index)).filter(index => index < mainSlideCount && !isSkipped(scenes[index]));
      const chapters = talkChapters(order.map(index => ({ title: titleOf(scenes[index]), index })));
      if (chapters.length < 2) return '';
      return '<h2 class="phone-chapters-title">' + englishHtml(ui('phone.inThisTalk')) + '</h2><ol class="phone-chapters">' + chapters.map(({ title, index, count }) =>
        '<li><button type="button" class="phone-chapter" data-chapter="' + index + '"><span>' + escapeHtml(title) + '</span><small>' + englishHtml(count === 1 ? ui('phone.chapterSlide') : ui('phone.chapterSlides', { count })) + '</small></button></li>').join('') + '</ol>';
    },
    /** The words glide in from the side the slide came from (a swipe left brings the next slide's words in from the right): 120 ms, a short slide and fade; none under reduced motion. */
    glide(way) {
      if (motion.reduced || !this.box.animate) return;
      this.box.animate([{ opacity: 0, transform: 'translateX(' + 28 * way + 'px)' }, { opacity: 1, transform: 'none' }], { duration: 120, easing: 'ease-out' });
    },
    /** Makes the words box the first time (a region before the bar: Tab goes from the slide to its words, then the bar). */
    makeBox() {
      this.box = document.createElement('div');
      this.box.className = 'phone-text';
      this.box.setAttribute('role', 'region');
      this.box.tabIndex = 0;   // (a scroll area a keyboard reaches: Tab stops on it, the arrows scroll)
      this.box.setAttribute('aria-label', ui('phone.words'));
      this.box.addEventListener('click', event => { if (event.target.closest('.phone-rotate')) this.turn(event.target.closest('.phone-rotate')); else if (event.target.closest('.phone-vote')) this.vote(event.target.closest('.phone-vote')); else if (event.target.closest('.phone-choice')) this.choose(event.target.closest('.phone-choice')); else if (event.target.closest('.phone-chapter')) goToSlide(Number(event.target.closest('.phone-chapter').dataset.chapter)); else this.tap(event); });
      this.box.addEventListener('touchstart', () => { this.pressAt = performance.now(); this.pressMs = 0; }, { passive: true });
      this.box.addEventListener('touchend', () => { this.pressMs = performance.now() - (this.pressAt || performance.now()); }, { passive: true });
      const bar = byId('btnPrevious').parentElement;
      deck.insertBefore(this.box, bar.parentElement === deck ? bar : null);   // (before the bar: Tab goes from the slide to its words, then the bar, as the eye does)
      this.box.before(phoneSlideView.pictureButton());   // (Tab meets the picture first: Enter opens it full screen)
    },
    /** Each table of the words: its caption stands outside the scrolling box, then it is fitted and its edges fade. */
    tidyTables() {
      this.box.querySelectorAll('.rv-table').forEach(wrap => {
        const caption = wrap.querySelector('caption');
        if (caption) { wrap.insertAdjacentHTML('beforebegin', '<p class="rv-table-caption"></p>'); wrap.previousElementSibling.textContent = caption.textContent; wrap.querySelector('table').setAttribute('aria-label', caption.textContent); caption.remove(); }   // (the title outside the scrolling box: the fades never cover it)
        this.fitTable(wrap);
        this.fadeEdges(wrap);
      });
    },
    /** The words of the live slide: its title, then its text (charts and polls as tables); a note when a click brings more. */
    draw() {
      const scene = currentScene();
      if (!this.on || !scene) return;
      if (root.hasAttribute('data-fonts')) { this.fontsWaited = true; clearTimeout(this.drawTimer); this.drawTimer = setTimeout(() => this.draw(), 80); return; }   // (at start-up the slide waits unseen for its fonts: read it once it shows)
      if (this.fontsWaited) { this.fontsWaited = false; requestAnimationFrame(() => requestAnimationFrame(() => this.draw())); return; }   // (the slide just came into view: read it once its styles are in place)
      if (!this.box) this.makeBox();
      if (this.wiHeld) return;   // (a finger on the what-if's slider in the words: they are drawn again when it lets go)
      const focused = document.activeElement && this.box.contains(document.activeElement) ? document.activeElement.closest('.phone-whatif input, .phone-whatif button') : null;
      const refocus = focused ? Array.from(this.box.querySelectorAll('.phone-whatif input, .phone-whatif button')).indexOf(focused) : -1;   // (the keyboard on a what-if control: it stays on it after the redraw)
      const reading = readingText.read(scene, true);
      const more = state.step < stepsOf(scene);   // (a click still to come; a part a click took away is not "more")
      const chapter = reading.onSlide && !!scene.querySelector(':scope > .content > .section-number + h2');   // (a chapter slide: its number and title are all it says, so the words show them large)
      const onSlide = reading.onSlide && !chapter;   // (the slide's own heading is in the picture above: the words skip it, and its kicker, and a screen reader still finds it)
      const stood = !reading.onSlide && /^Template: /.test(reading.title) ? this.stand(scene) : '';
      if (stood) reading.title = stood;   // (a layout preview without a heading: its own words, not "Template: quote")
      this.box.classList.toggle('is-chapter', chapter);
      this.box.innerHTML = (reading.title ? '<h2 aria-level="1"' + (onSlide ? ' class="sr-only"' : '') + '>' + escapeHtml(reading.title) + '</h2>' : '') + reading.html +
        (more ? '<p class="phone-more">' + englishHtml(ui(pointerHintKey('phone.moreComes', isTouchScreen()))) + '</p>' + this.upcomingHtml(scene) : '');
      this.box.querySelectorAll('p.effect + .rv-table').forEach(table => table.previousElementSibling.remove());   // (the kind of chart above its table: the table's caption says enough on a phone)
      const eyebrow = scene.querySelector('.eyebrow, .section-number'), line = this.box.querySelector('h2 + p');   // (the small line over the slide's heading stays over it)
      if (eyebrow && line && line.textContent.replace(/\s+/g, ' ').trim() === this.said(eyebrow)) { if (onSlide) line.remove(); else { line.className = 'phone-eyebrow'; this.box.prepend(line); } }
      if (stood) { const lead = stood.replace(/\u2026$/, ''); const dup = [...this.box.querySelectorAll('blockquote, p')].find(node => { const text = node.textContent.replace(/\s+/g, ' ').trim(); return text === stood || (lead !== stood && text.startsWith(lead)); }); if (dup) dup.remove(); else { const lone = this.box.querySelector('p.rv-pair > b:first-child'); if (lone && lone.textContent.trim() === stood) lone.remove(); } }   // (the words that stand in for the heading are said once)
      this.tidy(scene);
      this.titleSlide(scene, more);
      this.markPairs(this.box.dataset.slide !== scene.dataset.name);
      this.markNumbered();
      this.agendaButtons(scene);
      this.markStep(scene);
      this.markVerdicts();
      this.markProgress(scene);
      this.pollButtons(scene);
      this.quizButtons(scene);
      if (this.box.querySelector('.phone-polls')) this.box.querySelectorAll('.phone-more').forEach(line => line.remove());   // (voting is open: its own hint is the one line; "Tap or swipe for more" would say two things at once)
      const played = this.whatIfControls(scene);   // (a what-if plays in the words too; turning the phone still shows the whole slide large)
      if (played) this.box.querySelectorAll('.phone-more').forEach(line => line.remove());   // (its controls are the hint; "Tap or swipe for more" would sit between the table and them)
      if (scene.querySelector(played ? PHONE_PLAY_BESIDES_POLL.replace('.fx-what-if, ', '') : PHONE_PLAY_BESIDES_POLL) || (scene.querySelector('.fx-poll') && !this.box.querySelector('.phone-polls'))) this.box.insertAdjacentHTML('beforeend', '<p class="phone-rotate-row"' + (slidesNotEnglish() ? ' lang="en"' : '') + '><button type="button" class="phone-rotate"><span aria-hidden="true">\u21bb</span> ' + escapeHtml(ui('phone.rotateToPlay')) + '</button></p>');   // (the miniature's controls are too small for a finger: landscape shows them large)
      const next = nextSlideIndex(state.currentIndex);
      if (next >= 0 && scenes[next]) this.box.insertAdjacentHTML('beforeend', '<p class="phone-next">' + uiHtml(more || !stepsOf(scene) ? 'phone.upNext' : 'phone.nextSlideTap', { title: slideHeadingOf(scenes[next]) }) + '</p>');   // (on the last click the line says what a tap does)
      this.pulseNext(next >= 0 && !more && stepsOf(scene) > 0);   // (only a slide that has clicks has a last click: a simple slide keeps "Up next")
      this.box.querySelectorAll('.rv-table tr').forEach(row => { const cells = [...row.children].slice(1); if (cells.length && cells.every(cell => /^(\u2026|\.\.\.)$/.test(cell.textContent.trim()))) row.remove(); });   // (a chart's "More on the next clicks | \u2026" row is no data: "Tap or swipe for more" says it)
      this.chartBars(scene);
      this.tidyTables();
      this.bindNumbers();
      this.hideStageWords(scene);
      if (this.box.dataset.slide !== scene.dataset.name) {
        this.box.scrollTop = 0;
        if (this.box.dataset.slide) this.glide(state.currentIndex >= (this.shownIndex || 0) ? 1 : -1);
      }
      this.shownIndex = state.currentIndex;
      this.paintMarks();
      if (refocus >= 0 && this.box.dataset.slide === scene.dataset.name) { const again = this.box.querySelectorAll('.phone-whatif input, .phone-whatif button')[refocus]; if (again) again.focus({ preventScroll: true }); }
      this.box.dataset.slide = scene.dataset.name;
      readAloud.drawnWords(this.box);   // (round 251: the Read aloud row at the top of the words, and a reading that follows the talk reads the new words)
    },
    /** A bar chart's table (one chart on the slide, bars side by side or in rows) gets one more column of thin bars for its newest year, so the words show the race: the bars follow every click as the table does. */
    chartBars(scene) {
      const charts = scene.querySelectorAll('figure.chart[data-chart="bar"], figure.chart[data-chart="hbar"]'), tables = this.box.querySelectorAll('.rv-table table');
      if (charts.length !== 1 || tables.length !== 1) return;
      const table = tables[0], rows = [...table.querySelectorAll('tbody tr')];
      const value = cell => { const text = cell.textContent.replace(/[\s\u00a0\u202f]/g, ''); if (!/^-?\d[\d.,]*[a-z%\u20ac$\u00a3]*$/i.test(text)) return NaN; const read = parseWrittenNumber(text); return read.ok ? read.value : NaN; };   // (the deck's own language decides: "1.250" is 1250 in a Dutch deck)
      const values = rows.map(row => row.lastElementChild && row.children.length > 1 ? value(row.lastElementChild) : NaN);
      if (rows.length < 2 || values.some(number => !(number >= 0))) return;
      const top = Math.max(...values) || 1;
      rows.forEach((row, index) => {
        const cell = document.createElement('td'), bar = document.createElement('i');
        cell.className = 'phone-bar-cell';
        cell.setAttribute('aria-hidden', 'true');
        bar.style.setProperty('--w', String(values[index] / top));
        cell.appendChild(bar);
        row.appendChild(cell);
      });
      const head = table.querySelector('thead tr');
      if (head) { const blank = document.createElement('th'); blank.setAttribute('aria-hidden', 'true'); blank.className = 'phone-bar-cell'; head.appendChild(blank); }
    },
    /** The numbers of the "Up next" line, the table cells and the Coming up lines keep their unit on their line (bindNumber). */
    bindNumbers() {
      this.box.querySelectorAll('.phone-next, .phone-upcoming li, td, th, .rv-table-caption').forEach(part => {
        const walk = document.createTreeWalker(part, NodeFilter.SHOW_TEXT);
        for (let node = walk.nextNode(); node; node = walk.nextNode()) { const bound = bindNumber(node.data); if (bound !== node.data) node.data = bound; }
      });
    },
    /** A screen reader on a phone hears the words panel, so the whole live slide is hidden from it: every part of the slide gets aria-hidden and its controls leave the Tab order (tabindex -1; a finger still plays them on the miniature), except a quiz, whose answers stay reachable (data-phone-aria and data-phone-tab, run-time only; phoneStagePlan decides). `scene` null (or the editor open) takes the marks off. */
    hideStageWords(scene) {
      this.showStageWords(stage);
      if (phoneSlideView.lifted) this.showStageWords(phoneSlideView.lifted);
      if (!scene || !this.on || deck.classList.contains('is-editing') || scene === phoneSlideView.lifted) return;   // (a slide lifted into the full-screen view is read and played there: no marks, round 244)
      const STOPS = 'a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"])', FOCUSABLE = STOPS + ', [role="button"]', KEEP = '[data-goto], .agenda-item, a[href], video[controls]' + (this.roomy() ? ', .fx-what-if .wi-controls, .fx-what-if .wi-chips' : '');   // (STOPS: what Tab stops on; a tablet's what-if is played on the miniature, so its controls stay reachable)
      const said = this.agendaSaid || new Set();   // (round 250: an agenda whose chapters are buttons in the words is hidden here, said once)
      const plan = phoneStagePlan(scene, {
        skip: node => node.matches('script, style, template, noscript, [aria-hidden="true"], [inert]') || !!node.closest('[aria-hidden="true"], [inert]'),
        quiz: node => node.matches('.fx-quiz'),
        holdsQuiz: node => !!node.querySelector('.fx-quiz'),
        keep: node => node.matches(KEEP) && !said.has(node),
        holdsKeep: node => (node.matches(KEEP) && !said.has(node)) || [...node.querySelectorAll(KEEP)].some(part => !said.has(part)),
        focusable: node => node.matches(FOCUSABLE),
        focusables: node => [...(node.matches(FOCUSABLE) ? [node] : []), ...node.querySelectorAll(FOCUSABLE)] });
      plan.hide.forEach(node => { node.setAttribute('aria-hidden', 'true'); node.setAttribute('data-phone-aria', ''); });
      plan.tab.filter(node => node.matches(STOPS)).forEach(node => { node.setAttribute('data-phone-tab', node.getAttribute('tabindex') || ''); node.setAttribute('tabindex', '-1'); });
    },
    /** Takes the marks of hideStageWords off the parts inside `root` (the stage, or a slide lifted into the full-screen view). */
    showStageWords(root) {
      root.querySelectorAll('[data-phone-aria]').forEach(node => { node.removeAttribute('aria-hidden'); node.removeAttribute('data-phone-aria'); });
      root.querySelectorAll('[data-phone-tab]').forEach(node => { const was = node.getAttribute('data-phone-tab'); if (was) node.setAttribute('tabindex', was); else node.removeAttribute('tabindex'); node.removeAttribute('data-phone-tab'); });
    },
    /** True on a tablet held upright (PHONE_ROOMY px or wider): the miniature is big enough to play a what-if on. */
    roomy() { return innerWidth >= PHONE_ROOMY; },
    /** On the last click of a slide the Next button breathes twice (once per slide and click; never with reduced motion). */
    pulseNext(due) {
      const button = byId('btnNext'), key = state.currentIndex + ':' + state.step;
      if (!due || motion.reduced) { button.classList.remove('is-next-due'); this.pulsedKey = ''; return; }
      if (this.pulsedKey === key) return;
      this.pulsedKey = key;
      button.classList.remove('is-next-due'); void button.offsetWidth; button.classList.add('is-next-due');
    },
    /** The words that stand in for a heading on a slide without one: its quote, or the kind of break. */
    stand(scene) {
      const node = scene.querySelector('blockquote.quote, .break-timer .eyebrow');
      const words = node ? readingText.text(node) : '';
      return words.length > 90 ? words.slice(0, 87).trimEnd() + '\u2026' : words;
    },
    /** The words of a part as this screen says them (spaced like a heading, the line for the other device left out: "Press E" is for keys, "Tap ⋯ and choose Edit" for a finger). */
    said(node) { const copy = node.cloneNode(true); copy.querySelectorAll(isTouchScreen() ? '.on-keys' : '.on-touch').forEach(other => other.remove()); return readingText.text(copy, true); },   // (a copy: a step the cue holds back is aria-hidden, which the reading itself would skip)
    /** The name of a step with a heading: the heading; but a bare label over a list (a compare column's "Before", "Now") says nothing alone, so the list's first line stands in. */
    itemName(item, heading) {
      const first = item.querySelector('li');
      return first && heading.split(/\s+/).length <= 2 && !item.matches('li') ? this.said(first) : heading;
    },
    /** The name of a step item without a heading (a pin, a cycle step, a branch, a layer): its own short words, or its first part's. */
    leafName(item) {
      if (item.matches('.node') && item.closest(LEAF_NAMED)) { const own = [...item.childNodes].filter(node => node.nodeType === 3).map(node => node.textContent).join(' ').replace(/\s+/g, ' ').trim(); return item.matches('.fx-quiz *, .fx-poll *') ? '' : own; }   // (a tree node: its own words, not the small line under it)
      if (!item.matches('li, .venn-circle') || !item.closest(LEAF_NAMED) || item.matches('.fx-quiz *, .fx-poll *') || item.querySelector('[data-cue-hidden]')) return '';   // (only the nodes of a diagram have names: a plain list's lines, an equation's result and the answers of a myth are the content itself)
      const kid = [...item.children].find(child => !child.matches('.sr-only'));
      const first = kid && kid.tagName !== 'IMG' && readingText.text(kid) ? kid : item;
      return this.said(first);
    },
    /** The steps still to come, greyed, as their headings only (never a quiz's answers or a poll): a list under "Tap or swipe for more". */
    upcomingHtml(scene) {
      const held = [...scene.querySelectorAll('[data-cue-hidden]')].filter(item => !item.parentElement.closest('[data-cue-hidden]') && !item.closest('.fx-quiz, .fx-poll'));
      const steps = upcomingSteps(held.map(item => { const head = item.querySelector('b, strong, h3, h4, h5, h6, .layer'), name = head ? this.itemName(item, this.said(head)) : this.leafName(item); return { step: Number(item.getAttribute('data-reveal-step')) || 0, revealed: item.classList.contains('is-revealed'), name: name.length <= 80 ? name : '' }; })).slice(0, 8);
      return steps.length ? '<p class="phone-upcoming-title">' + escapeHtml(ui('phone.comingUp')) + '</p><ul class="phone-upcoming">' + steps.map(({ step, name }) => '<li' + (step ? ' data-step="' + String(step).padStart(2, '0') + '"' : '') + '>' + escapeHtml(name) + '</li>').join('') + '</ul>' : '';
    },
