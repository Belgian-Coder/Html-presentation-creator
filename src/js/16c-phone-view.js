//@ Section 16c: phoneView, a phone held upright: the slide full width at the top, its words below in large text, a slim bar.
//@ uses: root, deck, stage, motion, state, scenes, sync, nextSlideIndex, goNext, stepsOf, escapeHtml, dropToasts, showToast, ui, readingText, currentScene, CONFIG, byId, uiIcon, PHONE_PLAY, hasEditor, hasPresenterView (from 02-state, 03-helpers, 04-texts, 05-sync, 08-navigation, 09-controls-input, 16c-reading-text, 01-config, 03b-icons)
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

  const PHONE_PLAY = '.fx-poll, .fx-what-if, .fx-wheel, .fx-kanban, .fx-webcam, .fx-applause';   // (effects played by touch on the slide itself)
  const PHONE_PLAY_BESIDES_POLL = '.fx-what-if, .fx-wheel, .fx-kanban, .fx-webcam, .fx-applause';   // (those the words cannot play: a poll's answers are buttons there)
  const LEAF_NAMED = '.fx-map-pins, .fx-cycle, .fx-mind-map, .fx-venn, .fx-org-tree, .fx-constellation, .fx-decision-tree';   // (diagrams whose steps are named nodes: the phone's Coming up lists those names)
  /** The steps still to come, as [{ step, name }] in click order: `items` are { step (a number or 0), revealed, name }; an item already shown (even one that has since left) is no step to come. */
  function upcomingSteps(items) {
    return items.filter(item => !item.revealed && item.name).map((item, index) => ({ item, index })).sort((a, b) => ((a.item.step || 1e9) - (b.item.step || 1e9)) || (a.index - b.index)).map(({ item }) => ({ step: item.step, name: item.name }));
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
      deck.style.setProperty('--phone-slide-height', on ? CONFIG.stage.height * innerWidth / CONFIG.stage.width + 'px' : '');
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
        menu.setAttribute('role', 'menu');
        menu.addEventListener('click', event => { const item = event.target.closest('[data-opens]'); if (item) { this.closeMenu(); byId(item.dataset.opens).click(); } });
        menu.addEventListener('keydown', event => { if (event.key === 'Escape') { event.stopPropagation(); this.closeMenu(); byId('btnPhoneMore').focus(); } });
        document.addEventListener('pointerdown', event => { if (!event.target.closest('.phone-menu, #btnPhoneMore')) this.closeMenu(); }, true);   // (a touch elsewhere closes it)
        deck.appendChild(menu);
      }
      const items = [['btnSettings', 'settings.title', 'settings'], ['slideCounter', 'phone.allSlides', 'grid']];
      if (hasEditor()) items.push(['btnEditor', 'phone.edit', 'edit']);
      if (hasPresenterView()) items.push(['btnPresenter', 'phone.presenter', 'present']);
      this.menu.innerHTML = items.map(([id, key, icon]) => '<button type="button" role="menuitem" data-opens="' + id + '">' + uiIcon(icon) + escapeHtml(ui(key)) + '</button>').join('');
      this.menu.hidden = false;
      dropToasts();   // (a tip just above the bar would cover the menu)
      byId('btnPhoneMore').setAttribute('aria-expanded', 'true');
      this.menu.querySelector('button').focus({ preventScroll: true });
    },
    /** Closes the ⋯ sheet. */
    closeMenu() {
      if (!this.menu || this.menu.hidden) return;
      this.menu.hidden = true;
      byId('btnPhoneMore').setAttribute('aria-expanded', 'false');
    },
    /** The slide or click changed: draws the words again, a moment later so the slide's own marks are in place. */
    update() {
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
      slideCounter.textContent = slideCounterText(state.currentIndex) + (steps ? ' \u00b7 ' + ui('phone.clickOf', { n: state.step + 1, total: steps + 1 }) : '');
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
      const own = new Set([...scene.querySelectorAll('.on-touch, .on-keys, p[data-needs="editor"]')].map(line => readingText.text(line)).filter(Boolean));   // (a line for keys, "Press E…", is no use on a phone: the ⋯ menu has Edit)
      const qr = ui('reading.qr');
      for (const p of this.box.querySelectorAll('p')) {
        const link = p.querySelector('a[href]');
        if (own.has(p.textContent.trim())) p.remove();
        else if (link && p.textContent.startsWith(qr)) {
          link.textContent = ui('phone.openOnline');
          p.textContent = '';
          p.appendChild(link);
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
      if (state.currentIndex === 0 && !this.box.querySelector('p:not(.phone-next)')) this.box.insertAdjacentHTML('afterbegin', '<p class="phone-start">' + escapeHtml(ui('phone.tapStart')) + '</p>');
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
        this.box.addEventListener('click', event => { if (event.target.closest('.phone-rotate')) this.turn(event.target.closest('.phone-rotate')); else if (event.target.closest('.phone-vote')) this.vote(event.target.closest('.phone-vote')); else this.tap(event); });
        this.box.addEventListener('touchstart', () => { this.pressAt = performance.now(); this.pressMs = 0; }, { passive: true });
        this.box.addEventListener('touchend', () => { this.pressMs = performance.now() - (this.pressAt || performance.now()); }, { passive: true });
        deck.appendChild(this.box);
      }
      const reading = readingText.read(scene, true);
      const more = state.step < stepsOf(scene);   // (a click still to come; a part a click took away is not "more")
      const chapter = reading.onSlide && !!scene.querySelector(':scope > .content > .section-number + h2');   // (a chapter slide: its number and title are all it says, so the words show them large)
      const onSlide = reading.onSlide && !chapter;   // (the slide's own heading is in the picture above: the words skip it, and its kicker, and a screen reader still finds it)
      const stood = !reading.onSlide && /^Template: /.test(reading.title) ? this.stand(scene) : '';
      if (stood) reading.title = stood;   // (a layout preview without a heading: its own words, not "Template: quote")
      this.box.classList.toggle('is-chapter', chapter);
      this.box.innerHTML = (reading.title ? '<h2' + (onSlide ? ' class="sr-only"' : '') + '>' + escapeHtml(reading.title) + '</h2>' : '') + reading.html +
        (more ? '<p class="phone-more">' + escapeHtml(ui('phone.moreComes')) + '</p>' + this.upcomingHtml(scene) : '');
      this.box.querySelectorAll('p.effect + .rv-table').forEach(table => table.previousElementSibling.remove());   // (the kind of chart above its table: the table's caption says enough on a phone)
      const eyebrow = scene.querySelector('.eyebrow, .section-number'), line = this.box.querySelector('h2 + p');   // (the small line over the slide's heading stays over it)
      if (eyebrow && line && line.textContent.trim() === readingText.text(eyebrow)) { if (onSlide) line.remove(); else { line.className = 'phone-eyebrow'; this.box.prepend(line); } }
      if (stood) { const lead = stood.replace(/\u2026$/, ''); const dup = [...this.box.querySelectorAll('blockquote, p')].find(node => { const text = node.textContent.replace(/\s+/g, ' ').trim(); return text === stood || (lead !== stood && text.startsWith(lead)); }); if (dup) dup.remove(); else { const lone = this.box.querySelector('p.rv-pair > b:first-child'); if (lone && lone.textContent.trim() === stood) lone.remove(); } }   // (the words that stand in for the heading are said once)
      this.tidy(scene);
      this.titleSlide(scene, more);
      this.markPairs(this.box.dataset.slide !== scene.dataset.name);
      this.markVerdicts();
      this.markProgress(scene);
      this.pollButtons(scene);
      if (this.box.querySelector('.phone-polls')) this.box.querySelectorAll('.phone-more').forEach(line => line.remove());   // (voting is open: its own hint is the one line; "Tap or swipe for more" would say two things at once)
      if (scene.querySelector(PHONE_PLAY_BESIDES_POLL) || (scene.querySelector('.fx-poll') && !this.box.querySelector('.phone-polls'))) this.box.insertAdjacentHTML('beforeend', '<p class="phone-rotate-row"><button type="button" class="phone-rotate"><span aria-hidden="true">\u21bb</span> ' + escapeHtml(ui('phone.rotateToPlay')) + '</button></p>');   // (the miniature's controls are too small for a finger: landscape shows them large)
      const next = nextSlideIndex(state.currentIndex);
      if (next >= 0 && scenes[next]) this.box.insertAdjacentHTML('beforeend', '<p class="phone-next">' + escapeHtml(ui(more || !stepsOf(scene) ? 'phone.upNext' : 'phone.nextSlideTap', { title: slideHeadingOf(scenes[next]) })) + '</p>');   // (on the last click the line says what a tap does)
      this.pulseNext(next >= 0 && !more && stepsOf(scene) > 0);   // (only a slide that has clicks has a last click: a simple slide keeps "Up next")
      this.box.querySelectorAll('.rv-table').forEach(wrap => {
        const caption = wrap.querySelector('caption');
        if (caption) { wrap.insertAdjacentHTML('beforebegin', '<p class="rv-table-caption"></p>'); wrap.previousElementSibling.textContent = caption.textContent; wrap.querySelector('table').setAttribute('aria-label', caption.textContent); caption.remove(); }   // (the title outside the scrolling box: the fades never cover it)
        this.fadeEdges(wrap);
      });
      this.hideStageWords(scene);
      if (this.box.dataset.slide !== scene.dataset.name) this.box.scrollTop = 0;
      this.box.dataset.slide = scene.dataset.name;
    },
    /** A screen reader on a phone hears the words panel, so the slide's own texts above it are marked aria-hidden (data-phone-aria, run-time only); a control, a quiz and a played effect stay reachable. `scene` null (or the editor open) takes the marks off. */
    hideStageWords(scene) {
      stage.querySelectorAll('[data-phone-aria]').forEach(node => { node.removeAttribute('aria-hidden'); node.removeAttribute('data-phone-aria'); });
      if (!scene || !this.on || deck.classList.contains('is-editing')) return;
      const FOCUSABLE = 'a[href], button, input, select, textarea, summary, [tabindex], [role="button"]';
      scene.querySelectorAll('h1, h2, h3, h4, h5, h6, p, li, blockquote, figcaption, table').forEach(node => {
        if (node.closest('[aria-hidden="true"]') || node.closest(PHONE_PLAY + ', .fx-quiz') || node.matches(FOCUSABLE) || node.querySelector(FOCUSABLE) || node.closest(FOCUSABLE)) return;
        node.setAttribute('aria-hidden', 'true');
        node.setAttribute('data-phone-aria', '');
      });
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
    /** The name of a step item without a heading (a pin, a cycle step, a branch, a layer): its own short words, or its first part's. */
    leafName(item) {
      if (item.matches('.node') && item.closest(LEAF_NAMED)) { const own = [...item.childNodes].filter(node => node.nodeType === 3).map(node => node.textContent).join(' ').replace(/\s+/g, ' ').trim(); return item.matches('.fx-quiz *, .fx-poll *') ? '' : own; }   // (a tree node: its own words, not the small line under it)
      if (!item.matches('li, .venn-circle') || !item.closest(LEAF_NAMED) || item.matches('.fx-quiz *, .fx-poll *') || item.querySelector('[data-cue-hidden]')) return '';   // (only the nodes of a diagram have names: a plain list's lines, an equation's result and the answers of a myth are the content itself)
      const kid = [...item.children].find(child => !child.matches('.sr-only'));
      const first = kid && kid.tagName !== 'IMG' && readingText.text(kid) ? kid : item;
      return readingText.text(first, true);
    },
    /** The steps still to come, greyed, as their headings only (never a quiz's answers or a poll): a list under "Tap or swipe for more". */
    upcomingHtml(scene) {
      const held = [...scene.querySelectorAll('[data-cue-hidden]')].filter(item => !item.parentElement.closest('[data-cue-hidden]') && !item.closest('.fx-quiz, .fx-poll'));
      const steps = upcomingSteps(held.map(item => { const head = item.querySelector('b, strong, h3, h4, h5, h6, .layer'), name = head ? readingText.text(head, true) : this.leafName(item); return { step: Number(item.getAttribute('data-reveal-step')) || 0, revealed: item.classList.contains('is-revealed'), name: name.length <= 80 ? name : '' }; })).slice(0, 8);
      return steps.length ? '<p class="phone-upcoming-title">' + escapeHtml(ui('phone.comingUp')) + '</p><ul class="phone-upcoming">' + steps.map(({ step, name }) => '<li' + (step ? ' data-step="' + String(step).padStart(2, '0') + '"' : '') + '>' + escapeHtml(name) + '</li>').join('') + '</ul>' : '';
    },
    /** A poll whose results wait for their click: its answers as buttons; this device has one vote, a tap on another answer moves it (the + and − of those rows on the slide). */
    pollButtons(scene) {
      const wrap = [...this.box.querySelectorAll('.rv-table')].find(w => !w.querySelector('thead') && w.querySelector('caption') && w.querySelector('caption').textContent === ui('reading.poll'));
      const rows = [...scene.querySelectorAll('.fx-poll')];
      if (!wrap || !rows.length) return;
      this.votes = this.votes || new Map();   // (slide name -> the answer this device voted for)
      const list = document.createElement('div');
      list.className = 'phone-polls';
      list.setAttribute('role', 'group');
      list.setAttribute('aria-label', ui('reading.poll'));
      wrap.querySelectorAll('tbody th').forEach(cell => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'phone-vote';
        button.dataset.label = cell.textContent.trim();
        button.appendChild(document.createElement('span')).textContent = button.dataset.label;
        list.appendChild(button);
      });
      const hint = document.createElement('p');
      hint.className = 'phone-vote-hint';
      list.appendChild(hint);
      wrap.replaceWith(list);
      this.paintVotes(list, scene);
      const caption = this.box.querySelector('.rv-table-caption');
      if (caption && caption.textContent === ui('reading.poll')) caption.remove();
    },
    /** Shows which answer is this device's vote (a check chip, aria-pressed) and the one hint line that fits. */
    paintVotes(list, scene) {
      const mine = this.votes.get(scene.dataset.name);
      list.querySelectorAll('.phone-vote').forEach(button => {
        const on = button.dataset.label === mine, chip = button.querySelector('b');
        button.setAttribute('aria-pressed', String(on));
        button.setAttribute('aria-label', button.dataset.label + (on ? ', ' + ui('phone.yourVote') : ''));
        if (chip) chip.remove();
        if (on) { const mark = document.createElement('b'); mark.setAttribute('aria-hidden', 'true'); mark.textContent = '\u2713 ' + ui('phone.yourVote'); button.appendChild(mark); }
      });
      list.querySelector('.phone-vote-hint').textContent = ui(mine ? 'phone.voteChange' : 'phone.voteHint');
    },
    /** A tap on an answer button: this device's one vote goes to that answer (a vote given before is taken back from the slide's row of the old answer). */
    vote(button) {
      const scene = currentScene(), label = button.dataset.label, name = scene && scene.dataset.name;
      const rowOf = text => scene && [...scene.querySelectorAll('.fx-poll')].find(poll => readingText.text(poll.querySelector('.poll-label')) === text);
      const plus = rowOf(label) && rowOf(label).querySelector('.fx-adjust button[data-fx-change="1"]');
      if (!plus || this.votes.get(name) === label) return;
      const before = this.votes.get(name), less = before && rowOf(before) && rowOf(before).querySelector('.fx-adjust button[data-fx-change="-1"]');
      if (less) less.click();
      plus.click();
      this.votes.set(name, label);
      this.paintVotes(button.closest('.phone-polls'), scene);
      button.classList.remove('is-voted'); void button.offsetWidth; button.classList.add('is-voted');
    },
    /** A short bold name that opens a line ("Notes And a timer: press P.") stands over its words like every other pair: the reading text finds some pairs, a card still moving or a line of its own is left as it was. */
    markPairs(fresh) {
      this.box.querySelectorAll('p:not(.rv-pair, .rv-line)').forEach(p => {
        const lead = p.firstChild;
        if (lead && lead.nodeType === Node.ELEMENT_NODE && /^(B|STRONG)$/.test(lead.tagName) && lead.textContent.trim().length <= 40 && p.textContent.trim().length > lead.textContent.trim().length && p.textContent.length <= 160) p.classList.add('rv-pair');
      });
      this.box.querySelectorAll('p.rv-pair, p.rv-line').forEach(p => {   // (a number and its label: one row, the number large; it counts up when the slide has just come)
        const lead = p.firstElementChild, written = lead && lead.textContent.trim(), count = written && /^([+\u2212$\u20ac\u00a3]?)(0|[1-9]\d{0,5})(%|k|M|\u00d7|x)?$/.exec(written);
        if (!count) return;
        p.classList.add('phone-stat');
        if (!fresh || motion.reduced || !deck.classList.contains('is-phone-view')) return;
        const to = Number(count[2]);
        let start = 0;
        lead.setAttribute('aria-label', written);
        lead.setAttribute('role', 'text');
        const step = now => { if (!start) start = now; const k = Math.min(1, (now - start) / 700); lead.textContent = count[1] + Math.round(to * (1 - Math.pow(1 - k, 3))) + (count[3] || ''); if (k < 1 && lead.isConnected) requestAnimationFrame(step); };
        lead.textContent = count[1] + '0' + (count[3] || '');
        requestAnimationFrame(step);
      });
      const stats = [...this.box.querySelectorAll('.phone-stat > b:first-child')];
      this.box.style.setProperty('--stat-n', stats.length ? String(Math.max(2, ...stats.map(lead => (lead.getAttribute('aria-label') || lead.textContent).trim().length))) : '');   // (the width of the widest number: every label starts in the same column, and one that wraps stays beside its number)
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
        said.after(tag);
        const words = document.createElement('span');
        words.className = 'phone-struck';
        while (tag.nextSibling) words.appendChild(tag.nextSibling);
        tag.after(words);
      });
    },
    /** A table wider than the screen: a fade on the edge where more columns lie (kept by a scroll); a table opens at its first column. */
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
