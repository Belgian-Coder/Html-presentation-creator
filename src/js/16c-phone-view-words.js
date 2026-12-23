//@ Section 16c (part 1a): phoneView continued: the words below the slide (draw, chartBars, bindNumbers), the live slide hidden from a phone's screen reader, the Next pulse and the names of the steps still to come (upcomingHtml).
//@ inside: const phoneView = { ... } (from 16c-phone-view)
//@ uses: talkPosition, phoneEdgeSide, root, deck, stage, motion, state, scenes, sync, nextSlideIndex, goNext, stepsOf, escapeHtml, dropToasts, showToast, viewerKeys, ui, markInterface, readingText, percentText, chapterBarButtons, currentScene, CONFIG, byId, uiIcon, PHONE_PLAY, hasEditor, hasPresenterView, audienceNotebook, zoomReading, narratedLesson, cueAccess, hapticTick, agenda, effects, glide, isTouchScreen, slideCounter, slideCounterText, slideHeadingOf, uiHtml, englishHtml, slidesNotEnglish, phoneSlideView, slideJump, readAloud (from 09-controls-modal, 21b-viewer-keys, 02-state, 03-helpers, 04-texts, 05-sync, 08-navigation, 16c-reading-text, 01-config, 03b-icons, 04b-languages, 16c-phone-slide-view, 16c-read-aloud, 10-talk-routes, 08-navigation-2, 03c-interface, 05b-numbers, 09-controls-bar, 16c-notebook, 16-lesson-paths, 06-behaviours, 07-components-agenda-morph, 07-effects-registry)
//@ where: shared
    /** The words of the live slide: its title, then its text (charts and polls as tables); a note when a click brings more. */
    draw() {
      const scene = currentScene();
      if (!this.on || !scene) return;
      if (root.hasAttribute('data-fonts')) { this.fontsWaited = true; clearTimeout(this.drawTimer); this.drawTimer = setTimeout(() => this.draw(), 80); return; }   // (at start-up the slide waits unseen for its fonts: read it once it shows)
      if (this.fontsWaited) { this.fontsWaited = false; requestAnimationFrame(() => requestAnimationFrame(() => this.draw())); return; }   // (the slide just came into view: read it once its styles are in place)
      if (!this.box) this.makeBox();
      if (this.wiHeld && this.box.dataset.slide === scene.dataset.name) return;   // (a finger on the what-if's slider in the words: they are drawn again when it lets go)
      this.wiHeld = false;   // (another slide: the slider goes, so nothing holds the words)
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
        if (this.box.dataset.slide) this.glide(talkPosition(state.currentIndex) >= talkPosition(this.shownIndex || 0) ? 1 : -1);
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
        quiz: node => node.matches('.quiz-answers'),
        holdsQuiz: node => !!node.querySelector('.quiz-answers'),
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
      if (item.matches('.node') && item.closest(LEAF_NAMED)) { const own = [...item.childNodes].filter(node => node.nodeType === 3).map(node => node.textContent).join(' ').replace(/\s+/g, ' ').trim(); return item.matches('.quiz-answers *, .fx-poll *') ? '' : own; }   // (a tree node: its own words, not the small line under it)
      if (!item.matches('li, .venn-circle') || !item.closest(LEAF_NAMED) || item.matches('.quiz-answers *, .fx-poll *') || item.querySelector('[data-cue-hidden]')) return '';   // (only the nodes of a diagram have names: a plain list's lines, an equation's result and the answers of a myth are the content itself)
      const kid = [...item.children].find(child => !child.matches('.sr-only'));
      const first = kid && kid.tagName !== 'IMG' && readingText.text(kid) ? kid : item;
      return this.said(first);
    },
    /** The steps still to come, greyed, as their headings only (never a quiz's answers or a poll): a list under "Tap or swipe for more". */
    upcomingHtml(scene) {
      const held = [...scene.querySelectorAll('[data-cue-hidden]')].filter(item => !item.parentElement.closest('[data-cue-hidden]') && !item.closest('.quiz-answers, .fx-poll, .fx-scratch'));
      const steps = upcomingSteps(held.map(item => { const head = item.querySelector('b, strong, h3, h4, h5, h6, .layer'), name = head ? this.itemName(item, this.said(head)) : this.leafName(item); return { step: Number(item.getAttribute('data-reveal-step')) || 0, revealed: item.classList.contains('is-revealed'), name: name.length <= 80 ? name : '' }; })).slice(0, 8);
      return steps.length ? '<p class="phone-upcoming-title">' + escapeHtml(ui('phone.comingUp')) + '</p><ul class="phone-upcoming">' + steps.map(({ step, name }) => '<li' + (step ? ' data-step="' + String(step).padStart(2, '0') + '"' : '') + '>' + escapeHtml(name) + '</li>').join('') + '</ul>' : '';
    },
