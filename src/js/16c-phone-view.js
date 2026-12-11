//@ Section 16c: phoneView, a phone held upright: the slide full width at the top, its words below in large text, a slim bar.
//@ uses: root, deck, stage, motion, state, scenes, sync, nextSlideIndex, goNext, stepsOf, escapeHtml, dropToasts, showToast, ui, markInterface, readingText, percentText, chapterBarButtons, currentScene, CONFIG, byId, uiIcon, PHONE_PLAY, hasEditor, hasPresenterView, audienceNotebook, narratedLesson, cueAccess, hapticTick, agenda, effects, glide, isTouchScreen, slideCounter, slideCounterText, slideHeadingOf, uiHtml, englishHtml, slidesNotEnglish (from 02-state, 03-helpers, 04-texts, 05-sync, 08-navigation, 09-controls-input, 16c-reading-text, 01-config, 03b-icons, 04b-languages)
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

  /** A number and the word after it (its unit) stay on one line: a no-break space replaces the space ("26 slides", "35 s", "5 min"). */
  function bindNumber(text) { return String(text).replace(/(\d)[ \t]+(?=[\p{L}%\u00b0\u20ac$\u00a3])/gu, '$1\u00a0'); }

  /** True when the answer strip applies: a finger, a screen lying down (wider than high, so no phone view) and a plain viewing window: a slim row of answer buttons shows on a quiz or poll slide there. */
  function answerStripApplies(view) {
    return !!view.coarse && view.width > view.height && view.height <= 500 && !view.follows && !view.presenter && !view.narrated && !view.review && !view.editing;
  }

  const PHONE_NARROW = 260;   // (below this width, in CSS px, the bar is Back, Next and ⋯ only: css/phone-view.css)
  const PHONE_PLAY = '.fx-poll, .fx-what-if, .fx-wheel, .fx-kanban, .fx-webcam, .fx-applause';   // (effects played by touch on the slide itself)
  const PHONE_PLAY_BESIDES_POLL = '.fx-what-if, .fx-wheel, .fx-kanban, .fx-webcam, .fx-applause';   // (those the words cannot play: a poll's answers are buttons there)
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
      const on = phoneViewApplies({ coarse: isTouchScreen(), width: innerWidth, height: innerHeight, follows: sync.kind.follows || sync.isAudience,
        presenter: stage.parentElement !== deck, narrated: deck.hasAttribute('data-narrated'), review: deck.hasAttribute('data-review') });
      deck.classList.toggle('is-phone-view', on);
      if (on && !this.menuWired) {   // (the ⋯ button of the slim bar, wired the first time it shows)
        this.menuWired = true;
        byId('btnPhoneMore').insertAdjacentHTML('afterbegin', uiIcon('more'));
        byId('btnPhoneMore').addEventListener('click', () => this.toggleMenu());
        const redraw = () => { clearTimeout(this.drawTimer); this.drawTimer = setTimeout(() => this.draw(), 120); };   // (a slider or a − / + on the slide changes its numbers: the words follow)
        stage.addEventListener('input', redraw);
        stage.addEventListener('click', event => { if (event.target.closest('.fx-what-if button, .fx-adjust button')) redraw(); });
      }
      if (!on) { this.closeMenu(); this.hideStageWords(null); byId('btnNext').classList.remove('is-next-due'); }
      this.paintStrip();   // (a turn upright or the editor opening takes the strip away; the same key does nothing twice)
      deck.style.setProperty('--phone-slide-height', on ? CONFIG.stage.height * innerWidth / CONFIG.stage.width + 'px' : '');
      if (on && state.currentIndex >= 0) this.paintStep();   // (a zoom or a turn may cross the narrow width)
      if (on === this.on) return;
      this.on = on;
      const bar = byId('chapterBar'), controls = bar.parentElement;   // (the Tab order follows the picture: on the desktop the strip floats above the bar and comes first; in the slim phone bar it sits between Back and the counter)
      if (on) byId('btnPrevious').after(bar); else controls.prepend(bar);
      if (!on) { if (state.currentIndex >= 0) slideCounter.textContent = slideCounterText(state.currentIndex); return; }   // (the click-step suffix goes)
      this.drawnKey = '';
      this.update();
    },
    /** The ⋯ button: opens or closes a sheet with Settings, All slides, Edit (with the editor) and the presenter view (the bar's buttons it hides). */
    toggleMenu() {
      if (this.menu && !this.menu.hidden) { this.closeMenu(); return; }
      if (!this.menu) {
        const menu = this.menu = document.createElement('div');
        menu.className = 'phone-menu';
        markInterface(menu);   // (English whatever language the slides are in)
        menu.setAttribute('role', 'menu');
        menu.addEventListener('click', event => { const item = event.target.closest('[data-opens], [data-do]'); if (!item) return; this.closeMenu(); if (item.dataset.do) this.menuAction(item.dataset.do); else byId(item.dataset.opens).click(); });
        menu.addEventListener('keydown', event => {
          if (event.key === 'Escape') { event.stopPropagation(); this.closeMenu(); byId('btnPhoneMore').focus(); }
          else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {   // (the menu's items: the arrows go along them, round the ends)
            const items = [...menu.querySelectorAll('button')], at = items.indexOf(document.activeElement);
            event.preventDefault(); event.stopPropagation();
            items[event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : (at + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
          }
        });
        document.addEventListener('pointerdown', event => { if (!event.target.closest('.phone-menu, #btnPhoneMore')) this.closeMenu(); }, true);   // (a touch elsewhere closes it)
        deck.appendChild(menu);
      }
      const items = [['btnSettings', 'settings.title', 'settings'], ['slideCounter', 'phone.allSlides', 'grid']];
      if (hasEditor()) items.push(['btnEditor', 'phone.edit', 'edit']);
      this.notebookItems(items);
      if (hasPresenterView()) items.push(['btnPresenter', 'phone.presenter', 'present']);
      this.menu.innerHTML = items.map(([id, key, icon, badge]) => '<button type="button" role="menuitem" ' + (id.startsWith('do:') ? 'data-do="' + id.slice(3) : 'data-opens="' + id) + '">' + uiIcon(icon) + escapeHtml(ui(key)) + (badge ? '<b class="phone-menu-badge">' + escapeHtml(String(badge)) + '</b>' : '') + '</button>').join('');
      this.menu.hidden = false;
      dropToasts();   // (a tip just above the bar would cover the menu)
      byId('btnPhoneMore').setAttribute('aria-expanded', 'true');
      this.menu.querySelector('button').focus({ preventScroll: true });
    },
    /** A viewer's copy adds My notes and Bookmark this slide to the ⋯ list (a finger has no N or R key); items are [id, text key, icon], an id "do:name" runs menuAction. */
    notebookItems(items) {
      if (!audienceNotebook.available()) return;
      const marked = audienceNotebook.isMarked(audienceNotebook.spot());
      items.push(['do:notes', 'readview.notebook', 'edit', audienceNotebook.items().length], ['do:bookmark', marked ? 'readview.bookmarked' : 'notebook.bookmark', 'star']);
    },
    /** The ⋯ list's own actions: open My notes, or bookmark (or unmark) this slide and click. */
    menuAction(name) {
      if (name === 'notes') audienceNotebook.open(false);
      else if (name === 'bookmark') audienceNotebook.toggleBookmark();
    },
    /** A star over the progress bar's segment of every bookmarked slide (a viewer's copy; the bar is the phone's own, so only while the phone view is on). */
    paintMarks() {
      if (!this.on) return;
      const marked = new Set(audienceNotebook.available() ? audienceNotebook.items().filter(item => item.marked).map(item => item.name) : []);
      chapterBarButtons().forEach((button, index) => {
        const has = !!scenes[index] && marked.has(scenes[index].dataset.name), star = button.querySelector(':scope > .phone-star');
        if (has && !star) { const mark = document.createElement('i'); mark.className = 'phone-star'; mark.setAttribute('aria-hidden', 'true'); mark.textContent = '\u2605'; button.appendChild(mark); }
        else if (!has && star) star.remove();
      });
    },
    /** Closes the ⋯ sheet. */
    closeMenu() {
      if (!this.menu || this.menu.hidden) return;
      this.menu.hidden = true;
      byId('btnPhoneMore').setAttribute('aria-expanded', 'false');
    },
    /** The slide or click changed: draws the words again, a moment later so the slide's own marks are in place. */
    update() {
      if (!this.on) this.paintStrip();
      if (!this.on || state.currentIndex < 0) return;
      const key = state.currentIndex + ':' + state.step;
      this.paintStep();
      if (key === this.drawnKey) return;
      if (this.drawnKey && performance.now() - (hapticTick.touchedAt || -1e4) < 800) hapticTick();   // (a light tick when a touch changed the slide or the click: never for self-running or narrated steps, nor at the first draw)
      this.drawnKey = key;
      clearTimeout(this.drawTimer);
      this.drawTimer = setTimeout(() => this.draw(), 30);
    },
    /** The bar's counter names the click too ("2 / 26 · 3/4") on a slide with clicks, so a swipe that only moves the slide's own parts shows where it is. */
    paintStep() {
      const scene = currentScene(), steps = scene ? stepsOf(scene) : 0;
      slideCounter.textContent = slideCounterText(state.currentIndex) + (steps && innerWidth >= PHONE_NARROW ? ' \u00b7 ' + ui('phone.clickOf', { n: state.step + 1, total: steps + 1 }) : '');   // (a screen under 260 px, a phone at 200% zoom, has room for the slide number only)
    },
    /** The answer strip of a screen lying down: a moment after a slide, click or turn (so the slide's own marks are in place) it is made again; the same key keeps it as it is. */
    paintStrip() {
      const scene = currentScene(), key = scene ? scene.dataset.name + ':' + state.step + ':' + innerWidth + 'x' + innerHeight + (deck.classList.contains('is-editing') ? 'e' : '') + ':' + (this.votes && this.votes.get(scene.dataset.name)) + ':' + (this.quizPicks && this.quizPicks.get(scene.dataset.name)) : '';
      if (key === this.stripKey) return;
      this.stripKey = key;
      clearTimeout(this.stripTimer);
      this.stripTimer = setTimeout(() => this.drawStrip(), 30);
    },
    /** The answers of the live quiz or poll slide as a strip of 44 px buttons over the foot of the screen (the words panel's buttons, one row); hidden when the slide holds neither, when an answer is still held back for its click, or when the screen is not a lying finger screen. */
    drawStrip() {
      const scene = currentScene();
      let list = null;
      if (scene && state.currentIndex >= 0 && answerStripApplies({ coarse: isTouchScreen(), width: innerWidth, height: innerHeight, follows: sync.kind.follows || sync.isAudience,
        presenter: stage.parentElement !== deck, narrated: deck.hasAttribute('data-narrated'), review: deck.hasAttribute('data-review'), editing: deck.classList.contains('is-editing') })) {
        const rows = [...scene.querySelectorAll('.fx-poll')], quiz = narratedLesson.quizOf(scene), parts = rows.length ? rows : quiz ? quiz.cards : [];
        if (parts.length && parts.every(part => !cueAccess.hidden(part))) {   // (an answer held back for its click is not offered early)
          if (rows.length) { list = this.pollList(rows.map(row => readingText.text(row.querySelector('.poll-label')))); this.paintVotes(list, scene); }
          else { list = this.quizList(quiz, quiz.cards.map((card, index) => String.fromCharCode(65 + index))); this.paintQuiz(list, scene, quiz); }
        }
      }
      deck.classList.toggle('has-answer-strip', !!list);   // (a phone lying down: the slide steps up and shrinks to leave the strip its room, as it does for the bar)
      if (!list) { if (this.strip) this.strip.hidden = true; return; }
      if (!this.strip) {
        this.strip = document.createElement('div');
        this.strip.className = 'phone-strip';
        this.strip.addEventListener('click', event => { const vote = event.target.closest('.phone-vote'), choice = event.target.closest('.phone-choice'); if (vote) this.vote(vote); else if (choice) this.choose(choice); });
        deck.appendChild(this.strip);
      }
      this.strip.replaceChildren(list);
      this.strip.hidden = false;
    },
    /** The "turn your screen" chip: in full screen the browser may lock the screen sideways; else the turning arrow shows the way. */
    turn(chip) {
      const lock = () => screen.orientation && screen.orientation.lock ? screen.orientation.lock('landscape') : Promise.reject();
      const nudge = () => { chip.classList.remove('is-nudging'); void chip.offsetWidth; chip.classList.add('is-nudging'); };
      const ask = document.fullscreenElement ? Promise.resolve() : document.documentElement.requestFullscreen ? document.documentElement.requestFullscreen().catch(() => {}) : Promise.resolve();
      Promise.resolve(ask).then(lock).catch(() => { nudge(); showToast(ui('phone.turnByHand'), 'phone'); });   // (the lock failed: the arrow turns and a line says to turn the phone by hand)
    },
    /** A tap on the words (not on a link, a control or a selection) is Next while the slide has a click to come, and on the first slide ("Swipe left to start") it starts the talk. */
    tap(event) {
      if (event.target.closest('a, button, input, select, textarea, summary, label') || String(getSelection()).length) return;
      if (this.pressMs > 450) { this.pressMs = 0; return; }   // (a long press is reading or selecting, never Next; the stage lets go at 400 ms too)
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
      if (state.currentIndex === 0 && !this.box.querySelector('p:not(.phone-next)')) this.box.insertAdjacentHTML('afterbegin', '<p class="phone-start">' + englishHtml(ui('phone.tapStart')) + '</p>');
    },
    /** The words glide in from the side the slide came from (a swipe left brings the next slide's words in from the right): 120 ms, a short slide and fade; none under reduced motion. */
    glide(way) {
      if (motion.reduced || !this.box.animate) return;
      this.box.animate([{ opacity: 0, transform: 'translateX(' + 28 * way + 'px)' }, { opacity: 1, transform: 'none' }], { duration: 120, easing: 'ease-out' });
    },
    /** The words of the live slide: its title, then its text (charts and polls as tables); a note when a click brings more. */
    draw() {
      const scene = currentScene();
      if (!this.on || !scene) return;
      if (root.hasAttribute('data-fonts')) { this.fontsWaited = true; clearTimeout(this.drawTimer); this.drawTimer = setTimeout(() => this.draw(), 80); return; }   // (at start-up the slide waits unseen for its fonts: read it once it shows)
      if (this.fontsWaited) { this.fontsWaited = false; requestAnimationFrame(() => requestAnimationFrame(() => this.draw())); return; }   // (the slide just came into view: read it once its styles are in place)
      if (!this.box) {
        this.box = document.createElement('div');
        this.box.className = 'phone-text';
        this.box.setAttribute('role', 'region');
        this.box.setAttribute('aria-label', ui('phone.words'));
        this.box.addEventListener('click', event => { if (event.target.closest('.phone-rotate')) this.turn(event.target.closest('.phone-rotate')); else if (event.target.closest('.phone-vote')) this.vote(event.target.closest('.phone-vote')); else if (event.target.closest('.phone-choice')) this.choose(event.target.closest('.phone-choice')); else this.tap(event); });
        this.box.addEventListener('touchstart', () => { this.pressAt = performance.now(); this.pressMs = 0; }, { passive: true });
        this.box.addEventListener('touchend', () => { this.pressMs = performance.now() - (this.pressAt || performance.now()); }, { passive: true });
        const bar = byId('btnPrevious').parentElement;
        deck.insertBefore(this.box, bar.parentElement === deck ? bar : null);   // (before the bar: Tab goes from the slide to its words, then the bar, as the eye does)
      }
      const reading = readingText.read(scene, true);
      const more = state.step < stepsOf(scene);   // (a click still to come; a part a click took away is not "more")
      const chapter = reading.onSlide && !!scene.querySelector(':scope > .content > .section-number + h2');   // (a chapter slide: its number and title are all it says, so the words show them large)
      const onSlide = reading.onSlide && !chapter;   // (the slide's own heading is in the picture above: the words skip it, and its kicker, and a screen reader still finds it)
      const stood = !reading.onSlide && /^Template: /.test(reading.title) ? this.stand(scene) : '';
      if (stood) reading.title = stood;   // (a layout preview without a heading: its own words, not "Template: quote")
      this.box.classList.toggle('is-chapter', chapter);
      this.box.innerHTML = (reading.title ? '<h2 aria-level="1"' + (onSlide ? ' class="sr-only"' : '') + '>' + escapeHtml(reading.title) + '</h2>' : '') + reading.html +
        (more ? '<p class="phone-more">' + englishHtml(ui('phone.moreComes')) + '</p>' + this.upcomingHtml(scene) : '');
      this.box.querySelectorAll('p.effect + .rv-table').forEach(table => table.previousElementSibling.remove());   // (the kind of chart above its table: the table's caption says enough on a phone)
      const eyebrow = scene.querySelector('.eyebrow, .section-number'), line = this.box.querySelector('h2 + p');   // (the small line over the slide's heading stays over it)
      if (eyebrow && line && line.textContent.replace(/\s+/g, ' ').trim() === this.said(eyebrow)) { if (onSlide) line.remove(); else { line.className = 'phone-eyebrow'; this.box.prepend(line); } }
      if (stood) { const lead = stood.replace(/\u2026$/, ''); const dup = [...this.box.querySelectorAll('blockquote, p')].find(node => { const text = node.textContent.replace(/\s+/g, ' ').trim(); return text === stood || (lead !== stood && text.startsWith(lead)); }); if (dup) dup.remove(); else { const lone = this.box.querySelector('p.rv-pair > b:first-child'); if (lone && lone.textContent.trim() === stood) lone.remove(); } }   // (the words that stand in for the heading are said once)
      this.tidy(scene);
      this.titleSlide(scene, more);
      this.markPairs(this.box.dataset.slide !== scene.dataset.name);
      this.markNumbered();
      this.markVerdicts();
      this.markProgress(scene);
      this.pollButtons(scene);
      this.quizButtons(scene);
      if (this.box.querySelector('.phone-polls')) this.box.querySelectorAll('.phone-more').forEach(line => line.remove());   // (voting is open: its own hint is the one line; "Tap or swipe for more" would say two things at once)
      if (scene.querySelector(PHONE_PLAY_BESIDES_POLL) || (scene.querySelector('.fx-poll') && !this.box.querySelector('.phone-polls'))) this.box.insertAdjacentHTML('beforeend', '<p class="phone-rotate-row"' + (slidesNotEnglish() ? ' lang="en"' : '') + '><button type="button" class="phone-rotate"><span aria-hidden="true">\u21bb</span> ' + escapeHtml(ui('phone.rotateToPlay')) + '</button></p>');   // (the miniature's controls are too small for a finger: landscape shows them large)
      const next = nextSlideIndex(state.currentIndex);
      if (next >= 0 && scenes[next]) this.box.insertAdjacentHTML('beforeend', '<p class="phone-next">' + uiHtml(more || !stepsOf(scene) ? 'phone.upNext' : 'phone.nextSlideTap', { title: slideHeadingOf(scenes[next]) }) + '</p>');   // (on the last click the line says what a tap does)
      this.pulseNext(next >= 0 && !more && stepsOf(scene) > 0);   // (only a slide that has clicks has a last click: a simple slide keeps "Up next")
      this.box.querySelectorAll('.rv-table tr').forEach(row => { const cells = [...row.children].slice(1); if (cells.length && cells.every(cell => /^(\u2026|\.\.\.)$/.test(cell.textContent.trim()))) row.remove(); });   // (a chart's "More on the next clicks | \u2026" row is no data: "Tap or swipe for more" says it)
      this.chartBars(scene);
      this.box.querySelectorAll('.rv-table').forEach(wrap => {
        const caption = wrap.querySelector('caption');
        if (caption) { wrap.insertAdjacentHTML('beforebegin', '<p class="rv-table-caption"></p>'); wrap.previousElementSibling.textContent = caption.textContent; wrap.querySelector('table').setAttribute('aria-label', caption.textContent); caption.remove(); }   // (the title outside the scrolling box: the fades never cover it)
        this.fitTable(wrap);
        this.fadeEdges(wrap);
      });
      this.bindNumbers();
      this.hideStageWords(scene);
      if (this.box.dataset.slide !== scene.dataset.name) {
        this.box.scrollTop = 0;
        if (this.box.dataset.slide) this.glide(state.currentIndex >= (this.shownIndex || 0) ? 1 : -1);
      }
      this.shownIndex = state.currentIndex;
      this.paintMarks();
      this.box.dataset.slide = scene.dataset.name;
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
      stage.querySelectorAll('[data-phone-aria]').forEach(node => { node.removeAttribute('aria-hidden'); node.removeAttribute('data-phone-aria'); });
      stage.querySelectorAll('[data-phone-tab]').forEach(node => { const was = node.getAttribute('data-phone-tab'); if (was) node.setAttribute('tabindex', was); else node.removeAttribute('tabindex'); node.removeAttribute('data-phone-tab'); });
      if (!scene || !this.on || deck.classList.contains('is-editing')) return;
      const STOPS = 'a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"])', FOCUSABLE = STOPS + ', [role="button"]', KEEP = '[data-goto], .agenda-item, a[href], video[controls]';   // (STOPS: what Tab stops on)
      const plan = phoneStagePlan(scene, {
        skip: node => node.matches('script, style, template, noscript, [aria-hidden="true"], [inert]') || !!node.closest('[aria-hidden="true"], [inert]'),
        quiz: node => node.matches('.fx-quiz'),
        holdsQuiz: node => !!node.querySelector('.fx-quiz'),
        keep: node => node.matches(KEEP),
        holdsKeep: node => node.matches(KEEP) || !!node.querySelector(KEEP),
        focusable: node => node.matches(FOCUSABLE),
        focusables: node => [...(node.matches(FOCUSABLE) ? [node] : []), ...node.querySelectorAll(FOCUSABLE)] });
      plan.hide.forEach(node => { node.setAttribute('aria-hidden', 'true'); node.setAttribute('data-phone-aria', ''); });
      plan.tab.filter(node => node.matches(STOPS)).forEach(node => { node.setAttribute('data-phone-tab', node.getAttribute('tabindex') || ''); node.setAttribute('tabindex', '-1'); });
    },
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
    /** A poll whose results wait for their click: its answers as buttons; this device has one vote, a tap on another answer moves it (the + and − of those rows on the slide). */
    pollButtons(scene) {
      const wrap = [...this.box.querySelectorAll('.rv-table')].find(w => !w.querySelector('thead') && w.querySelector('caption') && w.querySelector('caption').textContent === ui('reading.poll'));
      const rows = [...scene.querySelectorAll('.fx-poll')];
      if (!wrap || !rows.length) return;
      const list = this.pollList([...wrap.querySelectorAll('tbody th')].map(cell => cell.textContent.trim()));
      wrap.replaceWith(list);
      this.paintVotes(list, scene);
      const caption = this.box.querySelector('.rv-table-caption');
      if (caption && caption.textContent === ui('reading.poll')) caption.remove();
    },
    /** The group of answer buttons of a poll, one per label (the words panel and the lying screen's strip use it; paintVotes fills it in). */
    pollList(labels) {
      this.votes = this.votes || new Map();   // (slide name -> the answer this device voted for)
      const list = document.createElement('div');
      list.className = 'phone-polls';
      list.setAttribute('role', 'group');
      list.setAttribute('aria-label', ui('reading.poll'));
      labels.forEach(label => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'phone-vote';
        button.dataset.label = label;
        button.appendChild(document.createElement('span')).textContent = label;
        list.appendChild(button);
      });
      const hint = document.createElement('p');
      hint.className = 'phone-vote-hint';
      markInterface(hint);   // (English, in the words of a slide in its own language)
      hint.setAttribute('role', 'status');   // (the line after a pick is spoken, whatever button has the focus)
      list.appendChild(hint);
      return list;
    },
    /** Shows which answer is this device's vote (a check chip, aria-pressed) and the one hint line that fits. */
    paintVotes(list, scene) {
      const mine = this.votes.get(scene.dataset.name);
      list.querySelectorAll('.phone-vote').forEach(button => {
        const on = button.dataset.label === mine, chip = button.querySelector('b');
        button.setAttribute('aria-pressed', String(on));
        const row = [...scene.querySelectorAll('.fx-poll')].find(poll => readingText.text(poll.querySelector('.poll-label')) === button.dataset.label), share = row && row.classList.contains('is-grown') && row.querySelector(':scope > .poll-percent');   // (the results are on the slide from the poll's click: the row says its share too, in a thin bar)
        const pct = share ? percentText(Number(share.dataset.value) || 0) : '';
        button.setAttribute('aria-label', button.dataset.label + (pct ? ', ' + pct : '') + (on ? ', ' + ui('phone.yourVote') : ''));
        button.querySelectorAll('.phone-pct, .phone-bar').forEach(part => part.remove());
        button.classList.toggle('has-share', !!pct);
        if (pct) {
          const bar = document.createElement('span'), figure = document.createElement('i');
          bar.className = 'phone-bar';
          bar.setAttribute('aria-hidden', 'true');
          bar.style.setProperty('--w', String(Number(row.querySelector(':scope > .poll-track').style.getPropertyValue('--w')) || 0));
          figure.className = 'phone-pct';
          figure.setAttribute('aria-hidden', 'true');
          figure.textContent = pct;
          button.append(figure, bar);
        }
        if (chip) chip.remove();
        if (on) { const mark = document.createElement('b'); mark.setAttribute('aria-hidden', 'true'); mark.append('\u2713'); const word = document.createElement('span'); word.className = 'phone-word'; markInterface(word); word.textContent = ' ' + ui('phone.yourVote'); mark.appendChild(word); button.insertBefore(mark, button.querySelector('.phone-pct')); }
      });
      list.querySelector('.phone-vote-hint').textContent = ui(mine ? 'phone.voteChange' : 'phone.voteHint');
    },
    /** A tap on an answer button: this device's one vote goes to that answer. */
    vote(button) {
      const scene = currentScene(), label = button.dataset.label;
      if (!scene || (this.votes && this.votes.get(scene.dataset.name) === label) || !this.castVote(scene, label)) return;
      this.paintVotes(button.closest('.phone-polls'), scene);
      button.classList.remove('is-voted'); void button.offsetWidth; button.classList.add('is-voted');   // (the row fills with the accent for a moment and the check pops: css phone-vote)
      this.voteTick();
    },
    /** A short tick of the vibration motor for a vote (a double pulse for a wrong answer), only after a real touch (a vote made by a script or a key stays still). */
    voteTick(pattern) { if (performance.now() - (hapticTick.touchedAt || -1e4) < 800) hapticTick(pattern); },
    /** This device's one vote of a poll slide goes to the answer `label` (a vote given before is taken back from the slide's row of the old answer: the + and − of those rows); false when that answer has no + to press. */
    castVote(scene, label) {
      this.votes = this.votes || new Map();   // (slide name -> the answer this device voted for)
      const name = scene.dataset.name, rowOf = text => [...scene.querySelectorAll('.fx-poll')].find(poll => readingText.text(poll.querySelector('.poll-label')) === text);
      const plus = rowOf(label) && rowOf(label).querySelector('.fx-adjust button[data-fx-change="1"]');
      if (!plus) return false;
      if (this.votes.get(name) === label) return true;
      const before = this.votes.get(name), less = before && rowOf(before) && rowOf(before).querySelector('.fx-adjust button[data-fx-change="-1"]');
      if (less) less.click();
      plus.click();
      this.votes.set(name, label);
      return true;
    },
    /** A quiz slide: its answers as buttons (the letter, the words) in place of the lines; a tap picks one and says right or wrong, Next still moves on (the slide's own click shows the right answer, set by the cue state as always, never from here). */
    quizButtons(scene) {
      const quiz = narratedLesson.quizOf(scene), pairs = quiz ? [...this.box.querySelectorAll('p.rv-pair')] : [];
      if (!quiz || pairs.length !== quiz.cards.length || scene.querySelector('.fx-poll')) return;
      const list = this.quizList(quiz, pairs.map(pair => pair.querySelector('b') ? pair.querySelector('b').textContent.trim() : ''));
      const heading = this.box.querySelector(':scope > h2.sr-only'), askText = heading ? heading.textContent.replace(/\s+/g, ' ').trim() : '';   // (the cue-aware reading's own title: a question held back for a click is not shown early)
      if (askText) { const ask = document.createElement('p'); ask.className = 'phone-quiz-question'; ask.setAttribute('aria-hidden', 'true'); ask.textContent = askText; list.prepend(ask); }   // (the question is the first line of the words; the picture above shows it small)
      pairs[0].before(list);
      pairs.forEach(pair => pair.remove());
      this.paintQuiz(list, scene, quiz);
    },
    /** The group of answer buttons of a quiz, one per card with its letter (the words panel and the lying screen's strip use it; paintQuiz fills it in). */
    quizList(quiz, letters) {
      const list = document.createElement('div');
      list.className = 'phone-polls phone-quiz';
      list.setAttribute('role', 'group');
      list.setAttribute('aria-label', ui('phone.quizAnswers'));
      quiz.cards.forEach((card, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'phone-choice';
        button.dataset.index = String(index);
        button.dataset.words = [...card.children].filter(part => !part.matches('b, .quiz-correct')).map(part => readingText.text(part)).join(' ').replace(/\s+/g, ' ').trim();
        button.dataset.letter = letters[index] || '';
        list.appendChild(button);
      });
      const hint = document.createElement('p');
      hint.className = 'phone-vote-hint';
      markInterface(hint);   // (English, in the words of a slide in its own language)
      hint.setAttribute('role', 'status');
      list.appendChild(hint);
      return list;
    },
    /** Marks the quiz buttons: the one picked says right or wrong; the right answer is marked once the slide shows it (its click); one hint line fits. */
    paintQuiz(list, scene, quiz) {
      const picked = this.quizPicks && this.quizPicks.get(scene.dataset.name), mark = quiz.right.querySelector('.quiz-correct') || quiz.right;
      const due = Number(quiz.right.getAttribute('data-reveal-step')) || 0;   // (a right card held back for a click: shown only from that click, whatever its reveal effect shows before)
      const shown = !cueAccess.hidden(mark) && state.step >= due;   // (the right answer is on the slide now)
      list.querySelectorAll('.phone-choice').forEach(button => {
        const index = Number(button.dataset.index), isRight = index === quiz.rightIndex, own = index === picked;
        const verdict = own ? (isRight ? 'right' : 'wrong') : isRight && shown ? 'right' : '';
        button.className = 'phone-choice' + (verdict ? ' is-' + verdict : '') + (own ? ' is-picked' : '');
        button.setAttribute('aria-pressed', String(own));
        button.setAttribute('aria-disabled', String(picked != null));
        const said = verdict ? ui(verdict === 'right' ? 'phone.quizCorrect' : 'phone.quizNot') : '';
        button.setAttribute('aria-label', (button.dataset.letter + ' ' + button.dataset.words + (said ? ', ' + said : '')).trim());
        button.replaceChildren();
        const letter = document.createElement('i'), words = document.createElement('span');
        letter.textContent = button.dataset.letter;
        words.textContent = button.dataset.words;
        button.append(letter, ' ', words);   // (a space between: the words of the button read "A A folder", as its name does)
        if (said) { const chip = document.createElement('b'); chip.setAttribute('aria-hidden', 'true'); chip.append(verdict === 'right' ? '\u2713' : '\u2717'); const word = document.createElement('span'); word.className = 'phone-word'; markInterface(word); word.textContent = ' ' + said; chip.appendChild(word); button.appendChild(chip); }
      });
      list.querySelector('.phone-vote-hint').textContent = picked == null && shown ? '' : ui(picked == null ? 'phone.quizHint' : picked === quiz.rightIndex ? 'phone.quizRight' : shown ? 'phone.quizWrongShown' : 'phone.quizWrong');
    },
    /** A tap on a quiz answer: the first one counts; right answers burst confetti out of the button, a wrong one shakes (nothing moves under reduced motion). */
    choose(button) {
      const scene = currentScene(), quiz = scene && narratedLesson.quizOf(scene), list = button.closest('.phone-quiz');
      if (!quiz || !list) return;
      this.quizPicks = this.quizPicks || new Map();   // (slide name -> the index this device picked)
      if (this.quizPicks.has(scene.dataset.name)) return;
      const index = Number(button.dataset.index);
      this.quizPicks.set(scene.dataset.name, index);
      this.paintQuiz(list, scene, quiz);
      const fresh = list.querySelector('.phone-choice[data-index="' + index + '"]');
      this.voteTick(index === quiz.rightIndex ? 0 : [10, 60, 10]);
      if (motion.reduced) return;
      if (index === quiz.rightIndex) this.quizBurst(fresh); else { fresh.classList.add('is-shaking'); setTimeout(() => fresh.classList.remove('is-shaking'), 600); }
    },
    /** A short burst of paper pieces in the theme's colours out of the right answer's button (a layer over the page, gone in 1.6 s; the same pieces as the slide's confetti). */
    quizBurst(button) {
      if (!button || !button.animate) return;
      const outer = deck.getBoundingClientRect(), box = button.getBoundingClientRect(), layer = document.createElement('div');
      layer.className = 'confetti-layer';
      layer.setAttribute('aria-hidden', 'true');
      deck.appendChild(layer);
      const x = box.left + box.width / 2 - outer.left, y = box.top + box.height / 2 - outer.top, colours = ['--color-accent', '--color-teal', '--color-rose', '--color-violet', '--color-text'];
      for (let index = 0; index < 24; index++) {
        const piece = document.createElement('span'), angle = Math.random() * Math.PI * 2, reach = 60 + Math.random() * 140, turn = (Math.random() - .5) * 900;
        const dx = Math.cos(angle) * reach, dy = Math.sin(angle) * reach * .7 - 60;
        piece.style.cssText = 'left:' + x + 'px; top:' + y + 'px; background: var(' + colours[index % colours.length] + ');' + (index % 3 ? '' : ' border-radius: 50%;');
        layer.appendChild(piece);
        piece.animate([{ transform: 'translate(-50%, -50%) rotate(0deg)', opacity: 1 }, { transform: 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px)) rotate(' + turn / 2 + 'deg)', opacity: 1, offset: .45 },
          { transform: 'translate(calc(-50% + ' + dx * 1.2 + 'px), calc(-50% + ' + (dy + 160) + 'px)) rotate(' + turn + 'deg)', opacity: 0 }], { duration: 1100 * (.75 + Math.random() * .5), easing: 'cubic-bezier(.2, .7, .4, 1)', fill: 'forwards' });
      }
      setTimeout(() => layer.remove(), 1600);
    },
    /** True for a phone lying down (a finger, a window at most 500 px high, wider than high): its slide is the whole screen and a tap on a poll row is its vote. A tablet is not: its taps add votes for a room, and say nothing. */
    lying() { return isTouchScreen() && innerHeight <= 500 && innerWidth > innerHeight && !deck.classList.contains('is-phone-view'); },
    /** A phone lying down: a tap on a row of an open poll adds a vote as before (the slide's own code does it); this says so: the row gets a check, a ring and a short pulse (is-mine, the last row tapped, kept over the effect's restarts), and the first time a line says a vote was added and a tap adds another. */
    tapFeedback(row) {
      const scene = row.closest('section.scene');
      scene.querySelectorAll('.fx-poll').forEach(poll => { poll.classList.toggle('is-mine', poll === row); const label = poll.querySelector('.poll-label'); if (!label) return; if (poll === row) label.setAttribute('data-your-vote', ui('phone.yourVote')); else label.removeAttribute('data-your-vote'); });
      this.voteTick();
      if (!motion.reduced && row.animate) row.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.025)', offset: .35 }, { transform: 'scale(1)' }], { duration: 350, easing: 'ease-out' });
      if (!this.feltVote) { this.feltVote = true; showToast(ui('phone.voteAdded'), 'phone'); }
    },
    /** A short bold name that opens a line ("Notes And a timer: press P.") stands over its words like every other pair: the reading text finds some pairs, a card still moving or a line of its own is left as it was. */
    markPairs(fresh) {
      this.box.querySelectorAll('p:not(.rv-pair, .rv-line)').forEach(p => {
        const lead = p.firstChild;
        if (lead && lead.nodeType === Node.ELEMENT_NODE && /^(B|STRONG)$/.test(lead.tagName) && lead.textContent.trim().length <= 40 && p.textContent.trim().length > lead.textContent.trim().length && p.textContent.length <= 160) p.classList.add('rv-pair');
      });
      this.box.querySelectorAll('p.rv-pair, p.rv-line').forEach(p => {   // (a number and its label: one row, the number large; it counts up when the slide has just come)
        const lead = p.firstElementChild, written = lead && lead.textContent.trim(), count = written && /^([+\u2212$\u20ac\u00a3]?)(0|[1-9]\d{0,5})(?:([.,])(\d{1,2}))?(%|k|M|\u00d7|x)?(?:\s\p{L}{1,12})?$/u.exec(written);
        if (!count) return;
        p.classList.add('phone-stat');
        if (!fresh || motion.reduced || !deck.classList.contains('is-phone-view') || lead.children.length) return;   // (a number with its unit in a small part ("3 days") is shown as it stands)
        const decimals = count[4] ? count[4].length : 0, to = Number(count[2] + (decimals ? '.' + count[4] : '')), tail = written.slice(count[1].length + count[2].length + (decimals ? 1 + decimals : 0));
        const shown = value => count[1] + (decimals ? value.toFixed(decimals).replace('.', count[3]) : String(Math.round(value))) + tail;
        let start = 0;
        lead.setAttribute('aria-label', written);
        lead.setAttribute('role', 'text');
        const step = now => { if (!start) start = now; const k = Math.min(1, (now - start) / 700); lead.textContent = shown(to * (1 - Math.pow(1 - k, 3))); if (k < 1 && lead.isConnected) requestAnimationFrame(step); };
        lead.textContent = shown(0);
        requestAnimationFrame(step);
      });
      const stats = [...this.box.querySelectorAll('.phone-stat > b:first-child')];
      this.box.style.setProperty('--stat-n', stats.length ? String(Math.max(2, ...stats.map(lead => (lead.getAttribute('aria-label') || lead.textContent).trim().length))) : '');   // (the width of the widest number, counted in characters: used until it is measured)
      const widest = Math.max(0, ...stats.map(lead => this.statWidth(lead)));
      this.box.style.setProperty('--stat-px', widest ? widest + 'px' : '');   // (and measured: every label starts in the same column, one that wraps stays beside its number, a number never breaks ("72" over "%"))
    },
    /** A card's number and its title ("01" / "See it") stand on one line, the words under them: a pair whose first part is a short step number and whose second is a name. */
    markNumbered() {
      this.box.querySelectorAll('p.rv-pair').forEach(p => {
        const lead = p.firstElementChild, name = lead && lead.nextElementSibling;
        if (lead && name && name.matches('b.rv-name') && /^\d{1,2}$/.test(lead.textContent.trim())) { p.classList.add('phone-numbered'); if (!name.nextElementSibling || name.nextElementSibling.localName !== 'br') name.after(document.createElement('br')); }   // (a real line break, so the words read "See it" then "layouts that move")
      });
    },
    /** The width in px the number of a stat needs in its final words ("72%" while it still counts from "0%"); 0 when the words are not on screen. */
    statWidth(lead) {
      const probe = lead.cloneNode(true);
      probe.removeAttribute('aria-label');
      probe.removeAttribute('role');
      if (lead.hasAttribute('aria-label')) probe.textContent = lead.getAttribute('aria-label');   // (the end value of a number that is still counting)
      probe.style.cssText = 'position:absolute;visibility:hidden;width:auto;';
      lead.parentElement.prepend(probe);   // (first, so the stat's own rules style it)
      const width = probe.getBoundingClientRect().width;
      probe.remove();
      return width ? Math.ceil(width) + 2 : 0;
    },
    /** A list that comes line by line (coach ticks, a checklist, a showcase): a line already shown leads with a check, a line still to come is dimmed; the lines are matched by their words, so a line a click took away is simply not found. */
    markProgress(scene) {
      scene.querySelectorAll('ul, ol').forEach(list => {
        const items = Array.from(list.children).filter(item => item.matches('li[data-reveal-step]'));
        if (items.length < 2 || items.length !== list.children.length || list.querySelector('[data-verdict]')) return;
        const mine = Array.from(this.box.querySelectorAll('li')).filter(li => !li.closest('.phone-upcoming'));
        items.forEach(item => {
          const words = readingText.text(item).replace(/\s+/g, ' ').trim(), step = Number(item.getAttribute('data-reveal-step')) || 0;
          const line = words && mine.find(li => !li.classList.contains('phone-done') && !li.classList.contains('phone-todo') && li.textContent.replace(/\s+/g, ' ').trim() === words);
          if (line) line.classList.add(step <= state.step ? 'phone-done' : 'phone-todo');
        });
      });
    },
    /** A list of crossed-out myths and their facts: a struck line with a small Myth tag, a Fact tag on the answer (the words a screen reader says stay). */
    markVerdicts() {
      this.box.querySelectorAll('.sr-only[data-verdict]').forEach(said => {
        const item = said.closest('li'), myth = said.getAttribute('data-verdict') === 'strike';
        if (!item) return;
        item.classList.add(myth ? 'phone-myth' : 'phone-fact');
        const tag = document.createElement('span');
        tag.className = 'phone-tag';
        tag.setAttribute('aria-hidden', 'true');
        tag.textContent = ui(myth ? 'phone.myth' : 'phone.fact');
        markInterface(tag);
        said.after(tag);
        const words = document.createElement('span');
        words.className = 'phone-struck';
        while (tag.nextSibling) words.appendChild(tag.nextSibling);
        tag.after(words);
      });
    },
    /** A table of words in the phone panel gets a smaller font (down to .68 em) until all its columns fit the panel's width. */
    fitTable(wrap) {
      const table = wrap.querySelector('table');
      if (!table || !wrap.clientWidth) return;
      for (const size of [.9, .82, .74, .68]) {   // (smaller words until every column is in view; a table that still does not fit scrolls, with its edge fading)
        table.style.fontSize = size + 'em';
        table.classList.toggle('is-tight', size < .9);
        if (wrap.scrollWidth <= wrap.clientWidth + 1) break;
      }
      table.classList.toggle('is-wrapping', wrap.scrollWidth > wrap.clientWidth + 1);   // (still too wide at the smallest size: the cells may break their words)
      if (table.classList.contains('is-wrapping')) { table.style.fontSize = '.8em'; table.classList.toggle('is-breaking', wrap.scrollWidth > wrap.clientWidth + 1); }
    },
    /** The edges of a table that scrolls sideways: a soft fade where more columns are hidden. */
    fadeEdges(wrap) {
      const paint = () => {
        const room = wrap.scrollWidth - wrap.clientWidth;
        wrap.classList.toggle('has-more-right', room > 2 && wrap.scrollLeft < room - 2);
        wrap.classList.toggle('has-more-left', room > 2 && wrap.scrollLeft > 2);
      };
      wrap.addEventListener('scroll', paint, { passive: true });
      paint();
    },
  };
