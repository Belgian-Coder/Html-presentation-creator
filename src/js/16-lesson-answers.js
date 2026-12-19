//@ Section 16 (part 2): narratedLesson, the answers, feedback box, summary, bar and keys (second half).
//@ inside: const narratedLesson = { ... } (from 16-lesson-paths; the object ends here)
//@ uses: narratedLesson, scenes, state, currentScene, deck, CONFIG, cueAccess, burstConfettiNow, markInterface, slideWordsSpan, uiHtml, shownLanguage (from 04b-languages, 16-lesson-paths and earlier parts, 16-lesson-paths, 02-state, 03-helpers, 01-config, 06-behaviours, 03c-interface)
//@ where: shared
    /** Whether an element that celebrates (data-confetti) may do so now: on a quiz slide of a narrated copy only after the RIGHT answer was chosen. */
    allowsCelebration(element) {
      if (!this.on) return true;
      const scene = element.closest('.scene');
      if (!scene || !this.quizOf(scene)) return true;
      const answer = this.answerFor(scene);
      return !!(answer && answer.right);
    },
    /** The right answer shows (the slide's click step). */
    revealAnswer(scene) { if (state.step < stepsOf(scene)) goToStep(stepsOf(scene)); },
    /** The chosen answer is marked, all answers are locked. */
    markCards(quiz, answer) {
      quiz.cards.forEach((card, at) => {
        card.classList.add('is-lesson-locked');
        card.classList.toggle('is-lesson-chosen', at === answer.choice);
        card.classList.toggle('is-lesson-wrong', at === answer.choice && !answer.right);
        if (at === answer.choice && !answer.right) { card.setAttribute('data-lesson-yours', '\u2717 ' + ui('lesson.yourAnswer')); card.setAttribute('data-lesson-yours-short', '\u2717 ' + ui('lesson.yourAnswerShort')); } else { card.removeAttribute('data-lesson-yours'); card.removeAttribute('data-lesson-yours-short'); }   // (the chip on the wrong choice: run time only)
        card.setAttribute('aria-pressed', at === answer.choice ? 'true' : 'false');
        card.setAttribute('aria-disabled', 'true');
      });
    },
    /** The marks of an answered quiz go (start over, or a quiz not answered yet). */
    clearCards(quiz) {
      quiz.cards.forEach(card => {
        card.classList.remove('is-lesson-locked', 'is-lesson-chosen', 'is-lesson-wrong', 'is-lesson-pop', 'is-lesson-shake');
        card.removeAttribute('data-lesson-yours');
        card.removeAttribute('data-lesson-yours-short');
        card.removeAttribute('aria-pressed');
        card.removeAttribute('aria-disabled');
      });
    },
    /** The words of an answer for the feedback. */
    answerText(card) {
      const span = card.querySelector('span');
      if (span) return span.textContent.replace(/\s+/g, ' ').trim();
      const copy = card.cloneNode(true);
      copy.querySelectorAll('.quiz-correct').forEach(mark => mark.remove());
      return copy.textContent.replace(/\s+/g, ' ').trim();
    },

    /** The feedback of the chosen answer (the author's data-feedback, in the language shown when it has data-feedback-<code>, else a standard text) and Continue; `focus`: the keyboard goes to Continue. */
    showFeedback(quiz, answer, focus) {
      const card = quiz.cards[answer.choice], translated = deckLanguages.code ? card.getAttribute('data-feedback-' + deckLanguages.code) : null;   // (data-feedback-nl: the feedback in the language shown, like data-transcript-nl)
      const own = (translated || card.getAttribute('data-feedback') || '').trim();
      const text = own || (answer.right ? ui('lesson.rightGeneric') : '');
      this.box.className = 'lesson-feedback ' + (answer.right ? 'is-right' : 'is-wrong');
      this.drawChoices();   // (the big answers of a phone go: the choice is made)
      this.box.querySelector('b').textContent = ui(answer.right ? 'lesson.right' : 'lesson.wrong');
      const [first, more] = this.box.querySelectorAll('p');
      first.textContent = text;
      first.hidden = !text;
      const ownLang = own ? (translated ? shownLanguage() : deckLanguages.originalCode || shownLanguage()) : 'en';
      if (ownLang.split('-')[0] !== 'en') first.setAttribute('lang', ownLang); else first.removeAttribute('lang');   // (round 252: the author's feedback is slide words, in the English box)
      if (answer.right) more.textContent = ''; else more.innerHTML = uiHtml('lesson.rightAnswerIs', { answer: this.answerText(quiz.right) });   // (the answer's words say their own language)
      more.hidden = answer.right;
      this.box.hidden = false;
      this.markSheet();
      this.placeBox();
      clearTimeout(this.placeTimer);
      this.placeTimer = setTimeout(() => this.placeBox(), 900);   // (a slide that came in moving: again when its answers have settled)
      if (focus) this.box.querySelector('button').focus();
    },
    /** The feedback sits just under the answers when it fits there (the cards stay in view), else low on the screen (the CSS place). */
    placeBox() {
      const box = this.box, scene = currentScene(), quiz = scene && this.quizOf(scene);
      if (!box || box.hidden || box.classList.contains('is-prompt')) return;
      box.style.removeProperty('top');
      box.style.removeProperty('bottom');
      const list = quiz && quiz.cards[0].closest('.quiz-answers');
      if (!list || deck.classList.contains('has-lesson-sheet')) return;   // (a narrow screen: the sheet at the bottom)
      const under = Math.round(list.getBoundingClientRect().bottom + 14), height = box.offsetHeight;
      if (under > 0 && under + height <= window.innerHeight - 8) { box.style.top = under + 'px'; box.style.bottom = 'auto'; }
    },
    /** The small note on a quiz that has no answer yet; `skip`: after a held Next, it also says how to skip. */
    showPrompt(skip) {
      this.box.className = 'lesson-feedback is-prompt';
      this.box.style.removeProperty('top');
      this.box.style.removeProperty('bottom');
      const [first, more] = this.box.querySelectorAll('p');
      first.textContent = ui(skip ? 'lesson.chooseOrSkip' : 'lesson.chooseAnswer');
      first.hidden = false;
      more.textContent = '';
      this.box.hidden = false;
      this.drawChoices();
      this.liftToast();
    },
    /** The play note moves to the top (under the progress pill) while the prompt is up, so it never covers an answer or the prompt. */
    liftToast() {
      const toast = deck.querySelector(':scope > .toast.is-low'), box = this.box;
      if (!toast || !box || box.hidden || !box.classList.contains('is-prompt')) return;
      toast.style.bottom = 'auto';
      toast.style.top = '56px';
    },
    /** A phone held upright shows the slide small: the quiz's answers that are on the slide come again under it as big buttons (a press chooses). */
    drawChoices() {
      const old = this.box && this.box.querySelector('.lesson-choices');
      if (old) old.remove();
      const scene = currentScene(), quiz = this.quizOf(scene), upright = isTouchScreen() && innerWidth <= 600 && innerHeight > innerWidth;
      if (!upright || !quiz || this.box.hidden || !this.box.classList.contains('is-prompt') || this.answerFor(scene)) { this.markSheet(); return; }
      const list = document.createElement('div');
      list.className = 'lesson-choices';
      list.setAttribute('role', 'group');
      list.setAttribute('aria-label', ui('lesson.answers'));
      quiz.cards.forEach((card, at) => {
        if (cueAccess.hidden(card)) return;   // (an answer still to come by its click)
        const button = document.createElement('button'), letter = card.querySelector('b');
        button.type = 'button';
        button.innerHTML = '<b></b>';
        button.firstChild.textContent = (letter && countedMark(letter)) || String(at + 1);
        button.appendChild(slideWordsSpan(this.answerText(card)));   // (round 252: the answer's words in the slides' language, inside the English sheet)
        button.addEventListener('click', () => this.choose(at));
        list.appendChild(button);
      });
      this.box.appendChild(list);
      this.markSheet();
    },
    /** A narrow screen: the big answers or the feedback are a full-width sheet at the bottom, and the controls bar steps aside while it shows (has-lesson-sheet on #deck). */
    markSheet() {
      const box = this.box, sheet = !!box && !box.hidden && innerWidth < 600 && (!box.classList.contains('is-prompt') || !!box.querySelector('.lesson-choices'));
      deck.classList.toggle('has-lesson-sheet', sheet);
      deck.classList.toggle('has-lesson-choices', sheet && !!box.querySelector('.lesson-choices'));   // (the slide's own answer cards step back while the big ones show)
    },
    /** Hides the feedback box. */
    hideBox() { if (this.box) { this.box.hidden = true; this.box.className = 'lesson-feedback'; this.box.style.removeProperty('top'); this.box.style.removeProperty('bottom'); this.drawChoices(); } },
    /** Continue: the feedback goes and the talk goes on (the narration moves to the next slide, else Next). */
    proceed() {
      this.hideBox();
      if (narratedPlay.on) narratedPlay.advance(); else goNext();
    },

    /** The end of the lesson: a card with the answers right, the slides seen, the wrong answers to look at again and Start over; a burst of
        confetti when there is something to celebrate (none with reduced motion). Esc or Close closes it. Run-time only, never saved. */
    showSummary() {
      this.closeSummary();
      const quizzes = scenes.filter(scene => this.mainNames.has(scene.dataset.name) && this.quizOf(scene));
      const right = quizzes.filter(scene => (this.answerFor(scene) || {}).right).length;
      const wrong = quizzes.filter(scene => { const answer = this.answerFor(scene); return answer && !answer.right; });
      const seen = this.progress.seen.filter(name => this.mainNames.has(name)).length;
      const box = this.summary = document.createElement('div');
      box.className = 'narrated-start lesson-summary';
      markInterface(box);
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      box.setAttribute('aria-label', ui('lesson.doneTitle'));
      box.innerHTML = '<h2></h2><p class="lesson-summary-score"></p><p></p><div class="lesson-summary-buttons"></div>';
      box.querySelector('h2').textContent = ui('lesson.doneTitle');
      const [score, line] = box.querySelectorAll('p');
      score.textContent = quizzes.length ? ui('lesson.doneScore', { right, total: quizzes.length }) : '';
      score.hidden = !quizzes.length;
      line.textContent = ui('lesson.progress', { seen: Math.min(seen, this.total), total: this.total });
      const buttons = box.querySelector('.lesson-summary-buttons'), add = (key, run, secondary) => {
        const button = document.createElement('button');
        button.type = 'button';
        if (secondary) button.className = 'is-secondary';
        button.textContent = ui(key, { count: wrong.length });
        button.addEventListener('click', run);
        buttons.appendChild(button);
        return button;
      };
      if (wrong.length) add(wrong.length === 1 ? 'lesson.reviewWrongOne' : 'lesson.reviewWrong', () => { this.closeSummary(); goToSlide(scenes.indexOf(wrong[0])); });
      add('lesson.startOver', () => { this.closeSummary(); this.startOver(true); }, !!wrong.length);
      add('lesson.close', () => this.closeSummary(), true);
      box.addEventListener('keydown', event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); this.closeSummary(); } });
      deck.appendChild(box);
      this.summaryHeld = holdBehind(box);
      buttons.querySelector('button').focus();
      const scene = currentScene(), heading = scene && scene.querySelector('h1, h2');
      if (right && heading) burstConfettiNow(heading);   // (motion.reduced: none)
    },
    /** Closes the end-of-lesson card. */
    closeSummary() {
      if (!this.summary) return;
      this.summary.remove();
      this.summary = null;
      releaseBehind(this.summaryHeld);
      this.summaryHeld = null;
      deck.focus({ preventScroll: true });
    },
    /** Builds the box that shows the feedback of a chosen answer. */
    buildBox() {
      const box = this.box = document.createElement('div');
      box.className = 'lesson-feedback';
      markInterface(box);
      box.hidden = true;
      box.setAttribute('role', 'status');
      box.setAttribute('aria-live', 'polite');
      box.innerHTML = '<b></b><p></p><p class="lesson-more"></p><button type="button" class="lesson-continue"></button>';
      box.querySelector('button').textContent = ui('lesson.continue');
      box.querySelector('button').addEventListener('click', () => this.proceed());
      deck.appendChild(box);
      window.addEventListener('resize', () => { this.markSheet(); this.placeBox(); if (box.classList.contains('is-prompt')) this.drawChoices(); });   // (turned: the big answers come or go)
    },
    /** Builds the lesson's progress bar. */
    buildBar() {
      const bar = this.bar = document.createElement('div');
      bar.className = 'lesson-progress';
      markInterface(bar);
      bar.setAttribute('role', 'group');
      bar.setAttribute('aria-label', ui('lesson.progressLabel'));
      bar.innerHTML = '<div class="lesson-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100"><div class="lesson-progress-fill"></div></div><span class="lesson-progress-text"></span><button type="button"></button>';
      this.barText = bar.querySelector('.lesson-progress-text');
      this.barFill = bar.querySelector('.lesson-progress-fill');
      this.startOverButton = bar.querySelector('button');
      this.labelStartOver(false);
      bar.querySelector('.lesson-progress-track').setAttribute('aria-label', ui('lesson.progressLabel'));
      this.startOverButton.addEventListener('click', () => this.onStartOverClick());
      deck.appendChild(bar);
      this.updateBar();
    },
    /** Start over takes two presses (the second within 4 seconds), so a slip does not lose the progress. */
    onStartOverClick() {
      if (this.startOverTimer) {
        clearTimeout(this.startOverTimer);
        this.startOverTimer = 0;
        this.labelStartOver(false);
        this.startOver(false);
        return;
      }
      this.labelStartOver(true);
      this.startOverTimer = setTimeout(() => { this.startOverTimer = 0; this.labelStartOver(false); }, 4000);
    },
    /** Start over's words (`sure`: press again); a phone shows only its ↺ until the second press is asked for (the Transcript button stands beside the bar). */
    labelStartOver(sure) {
      const button = this.startOverButton, text = ui(sure ? 'lesson.startOverSure' : 'lesson.startOver');
      button.innerHTML = '<span class="lesson-restart-icon" aria-hidden="true">↺</span><span class="lesson-restart-text"></span>';
      button.lastChild.textContent = text;
      button.setAttribute('aria-label', text);
      this.bar.classList.toggle('is-sure', sure);
      deck.classList.toggle('is-lesson-sure', sure);
    },
    /** The bar: slides seen of the slides of the talk. */
    updateBar() {
      if (!this.bar) return;
      const seen = this.progress.seen.filter(name => this.mainNames.has(name)).length, total = Math.max(1, this.total);
      const extra = !!this.info && this.info.remedial.has(state.currentIndex);   // (on a slide of extra help: it says so)
      this.bar.classList.toggle('is-extra', extra);
      this.barFill.style.width = Math.round(100 * Math.min(seen, total) / total) + '%';
      const long = (extra ? ui('lesson.extraHelp') + ' · ' : '') + ui('lesson.progress', { seen, total });
      this.barText.innerHTML = '<span class="lesson-progress-long"></span><span class="lesson-progress-short"></span>';   // (a phone shows the short one: "3/26")
      this.barText.firstChild.textContent = long;
      this.barText.lastChild.textContent = (extra ? ui('lesson.extraHelp') + ' · ' : '') + Math.min(seen, total) + '/' + total;
      this.bar.querySelector('[role="progressbar"]').setAttribute('aria-valuenow', String(Math.round(100 * Math.min(seen, total) / total)));
      this.bar.querySelector('[role="progressbar"]').setAttribute('aria-valuetext', long);
    },

    /** A press on an answer. */
    onClick(event) {
      if (!this.on || !event.target.closest) return;
      const card = event.target.closest('[data-lesson-card]'), scene = currentScene(), quiz = this.quizOf(scene);
      if (card && quiz && scene.contains(card)) this.choose(quiz.cards.indexOf(card));
    },
    /** The key handler asks first: Enter or Space on a focused answer, the keys 1-9, and Enter or Space on this box's own buttons. */
    onKey(event) {
      if (this.summary) return event.key !== 'Tab';   // (the end-of-lesson card: its own buttons and Esc; nothing moves behind it)
      if (!this.on || event.ctrlKey || event.altKey || event.metaKey) return false;
      const active = document.activeElement;
      if (active && active.matches('input, textarea, select, [contenteditable]')) return false;
      if ((event.key === 'Enter' || event.key === ' ') && active && active.matches('button') && active.closest('.lesson-feedback, .lesson-progress')) { event.preventDefault(); if (!event.repeat) active.click(); return true; }   // (its own button; never Next or pause)
      const scene = currentScene(), quiz = this.quizOf(scene);
      if (!quiz || this.answerFor(scene)) return false;
      const card = active && active.closest ? active.closest('[data-lesson-card]') : null;
      if ((event.key === 'Enter' || event.key === ' ') && card && scene.contains(card)) { event.preventDefault(); if (!event.repeat) this.choose(quiz.cards.indexOf(card)); return true; }
      if (/^[1-9]$/.test(event.key) && quiz.cards[Number(event.key) - 1] && !cueAccess.hidden(quiz.cards[Number(event.key) - 1])) { event.preventDefault(); if (!event.repeat) this.choose(Number(event.key) - 1); return true; }
      return false;
    },
  };

  /* ---- Transcript of a narrated copy ----
     The Transcript button (or T) opens a panel with every line of the narration, slide by slide: the captions (data-narration-captions),
     else the speaker notes of the slide (a narrated copy keeps them as data-transcript on a slide with a narration, so the notes
