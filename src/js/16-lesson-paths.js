//@ Section 16: lessonPaths (branching) and narratedLesson (quiz checkpoints and progress).
//@ uses: scenes, narratedPlay, speech, state, currentScene, deck, narratedTranscript, hasOwn, stepsOf, CONFIG, djb2, holdBehind, releaseBehind, burstConfettiNow, markInterface (from 02-state, 16-booth-captions, 03-helpers, 16-transcript-captions, 01-config, 06-behaviours, 03c-interface, 16-narrated-play)
//@ where: shared
     with data-rejoin ends it (data-rejoin="slide-name": the lesson goes on there; empty: after the quiz), and the slides between
     are backup or Skip slides, so the normal run never meets them. A slide with no data-rejoin is a piece of extra help by itself
     and the lesson goes on after the quiz. These are
     plain functions on any list of slides, the page's or the editor's. */
  const lessonPaths = {
    MAX_RUN: 12,           // most slides in one piece of extra help

    /** The name of a slide. */
    nameOf(scene) { return scene.getAttribute('data-name') || ''; },
    /** The title of a slide (its name when it has none). */
    titleOf(scene) { return scene.getAttribute('data-title') || this.nameOf(scene); },
    /** The place in `list` of the slide an answer names (its data-branch), whatever that slide is, or -1. */
    rawTargetOf(card, list) {
      const name = (card.getAttribute('data-branch') || '').trim();
      return name ? list.findIndex(scene => this.nameOf(scene) === name) : -1;
    },
    /** The place in `list` of the extra help an answer sends to, or -1. Only a backup or skipped slide counts as help: a slide of the normal run would play twice or trap the learner, so it is ignored. */
    targetOf(card, list) {
      const at = this.rawTargetOf(card, list);
      return at >= 0 && (list[at].hasAttribute('data-backup') || list[at].hasAttribute('data-skip')) ? at : -1;
    },
    /** The places some answer of a quiz sends to. */
    targetsIn(list) {
      const targets = new Set();
      list.forEach((scene, index) => {
        const quiz = narratedLesson.quizOf(scene);
        if (quiz) quiz.cards.forEach(card => { const at = this.targetOf(card, list); if (at >= 0 && at !== index) targets.add(at); });
      });
      return targets;
    },
    /** The slides of the extra help that starts at `start`: it ends at the first slide with data-rejoin (the ones between are backup or Skip slides
        that no other answer sends to); without one it is the slide alone. */
    runOf(list, start, targets) {
      if (list[start].hasAttribute('data-rejoin')) return [start];
      for (let at = start + 1; at < list.length && at - start < this.MAX_RUN; at++) {
        const scene = list[at];
        if (targets.has(at) || (!scene.hasAttribute('data-skip') && !scene.hasAttribute('data-backup'))) break;
        if (scene.hasAttribute('data-rejoin')) return Array.from({ length: at - start + 1 }, (item, step) => start + step);
      }
      return [start];
    },
    /** What the lesson's branches are: { targets, remedial (every place that belongs to extra help), owner (place -> the quiz that sends there) }. */
    infoOf(list) {
      const targets = this.targetsIn(list), remedial = new Set(), owner = new Map();
      list.forEach((scene, index) => {
        const quiz = narratedLesson.quizOf(scene);
        if (!quiz) return;
        quiz.cards.forEach(card => {
          const at = this.targetOf(card, list);
          if (at >= 0 && at !== index) this.runOf(list, at, targets).forEach(member => { remedial.add(member); if (!owner.has(member)) owner.set(member, index); });
        });
      });
      return { targets, remedial, owner };
    },
    /** Where the lesson goes on after extra help `run` of the quiz at `quiz`: the data-rejoin of its last slide, else `fallback` (the place after the quiz).
        A slide at or before the quiz, or in the extra help itself, would loop: the lesson goes on after the quiz then. */
    rejoinOf(list, run, fallback, quiz) {
      const name = (list[run[run.length - 1]].getAttribute('data-rejoin') || '').trim();
      const at = name ? list.findIndex(scene => this.nameOf(scene) === name) : -1;
      return at >= 0 && at > quiz && !run.includes(at) ? at : fallback;
    },
  };

  /* ---- Lesson checkpoints and progress of a narrated copy (the player is narratedPlay) ----
     In a narrated copy (data-narrated on #deck) a quiz slide (a `.quiz-answers` group of answers, one with `.quiz-correct`) waits for the viewer:
     Next is held and the narration never moves on until an answer is chosen (click, tap, Enter or Space on a focused answer, or the key 1-9).
     The right answer then shows, with the feedback the author wrote on the chosen answer (data-feedback; a standard text without it)
     and a Continue button. The slides seen and the answers are kept in this browser (localStorage, per deck id: CONFIG.storageKeys.lesson),
     so the Start screen can offer "Continue where you left off?"; a small bar shows the progress, with Start over.
     Everything here is made at run time and never saved: the file only holds data-feedback on the answers. */
  const narratedLesson = {
    on: false,             // a narrated copy that has a narration
    tracking: false,       // after the Start click: the slides seen are written down
    progress: { seen: [], answers: {}, skipped: {}, at: '', via: '' },   // slides seen (names), the answers { name: { choice, right, print } }, quizzes passed without an answer { name: true }, the slide left last, the quiz that sent the learner to it when it is extra help (via)
    nextAt: 0,             // when Next was last pressed on an unanswered quiz (a second press within 4 s skips it)
    nextScene: null,
    toastedScene: null,    // the quiz that already showed the 'choose an answer' note on this visit
    placeTimer: 0,         // places the feedback again once the slide has settled
    mainNames: new Set(),  // the slides of the talk (the progress counts these)
    box: null,             // the prompt ("Choose an answer"), and the feedback with its Continue button
    bar: null,             // the progress bar
    barText: null,
    barFill: null,
    startOverButton: null,
    startOverTimer: 0,
    info: null,            // the lesson's branches { targets, remedial, owner } (lessonPaths.infoOf)
    branch: null,          // the extra help being taken { quiz, run } (places in `scenes`)
    total: 0,              // the slides the bar counts: the talk's own, without extra help
    summary: null,         // the end-of-lesson card while it shows
    summaryHeld: null,

    /** At start-up: a narrated copy gets the progress bar, the feedback box, answers that can be pressed and its saved progress. */
    setUp() {
      if (!deck.hasAttribute('data-narrated') || sync.isAudience || !narratedPlay.hasAny()) return;
      this.on = true;
      this.info = lessonPaths.infoOf(scenes);
      scenes.forEach((scene, index) => { if (index < mainSlideCount && !this.info.remedial.has(index) && !isSkipped(scene)) this.mainNames.add(scene.dataset.name); });   // (extra help and skipped slides are not part of the progress)
      this.total = this.mainNames.size;
      this.load();
      deck.classList.add('is-lesson');
      scenes.forEach(scene => {
        const quiz = this.quizOf(scene);
        if (!quiz) return;
        quiz.cards[0].parentElement.setAttribute('role', 'group');
        quiz.cards[0].parentElement.setAttribute('aria-label', ui('lesson.answers'));
        quiz.cards.forEach(card => { card.setAttribute('data-lesson-card', ''); card.setAttribute('role', 'button'); card.setAttribute('tabindex', '-1'); });
      });
      this.buildBar();
      this.buildBox();
      document.addEventListener('click', event => this.onClick(event));
      narratedTranscript.setUp();
      this.onSlide();
    },
    /** A right answer that its click would bring only after the answer is due could never be chosen: it comes with the last of the others, and its click then marks it. */
    showRightCard(scene) {
      const quiz = this.on && this.quizOf(scene);
      if (!quiz) return;
      const right = quiz.right, open = this.answerStep(scene), due = state.step >= open, was = right.getAttribute('data-lesson-shown');   // (its own effect, while this shows it)
      if (due === (was !== null)) return;
      if (due) {
        if (right.matches(SHOWN_BEFORE_CLICK) || (Number(right.getAttribute('data-reveal-step')) || 0) <= open) return;
        right.setAttribute('data-lesson-shown', right.getAttribute('data-reveal-effect') || '');
        right.setAttribute('data-reveal-effect', 'highlight');
      } else {   // (back to the answers that appear one by one)
        right.removeAttribute('data-lesson-shown');
        if (was) right.setAttribute('data-reveal-effect', was); else right.removeAttribute('data-reveal-effect');
      }
      cueAccess.apply(right);
    },
    /** The saved progress of this deck in this browser (names that are not slides any more are left out). */
    load() { this.progress = this.readProgress(storage.read(this.storageKey())); },
    /** Takes in what another tab of this lesson wrote since: its answers and slides seen join ours; a Start over there (newer `since`) clears ours. */
    sync() {
      storage.forget(this.storageKey());
      const saved = storage.read(this.storageKey());
      if (!saved) return;
      const theirs = this.readProgress(saved), ours = this.progress, since = ours.since || 0, newer = theirs.since || 0;
      if (newer > since) { this.progress = Object.assign(theirs, { at: ours.at, via: ours.via }); return; }
      if (newer < since) return;
      ours.seen = theirs.seen.concat(ours.seen.filter(name => !theirs.seen.includes(name)));
      ours.answers = Object.assign({}, theirs.answers, ours.answers);
      ours.skipped = Object.assign({}, theirs.skipped, ours.skipped);
      Object.keys(ours.answers).forEach(name => { delete ours.skipped[name]; });
    },
    /** The saved progress made safe. */
    readProgress(saved) {
      const names = new Set(scenes.map(scene => scene.dataset.name));
      const progress = { seen: [], answers: {}, skipped: {}, at: '', via: '' };
      if (saved && typeof saved === 'object') {
        if (Array.isArray(saved.seen)) progress.seen = saved.seen.filter((name, at, all) => names.has(name) && all.indexOf(name) === at);
        if (saved.answers && typeof saved.answers === 'object') {
          Object.keys(saved.answers).forEach(name => {
            const answer = saved.answers[name];
            const scene = names.has(name) ? scenes.find(other => other.dataset.name === name) : null;
            // (an answer of another version of the quiz, with other answers, is not taken)
            if (scene && answer && Number.isInteger(answer.choice) && answer.choice >= 0 && answer.print === this.printOf(scene)) progress.answers[name] = { choice: answer.choice, right: !!answer.right, print: answer.print };
          });
        }
        if (saved.skipped && typeof saved.skipped === 'object') Object.keys(saved.skipped).forEach(name => { if (names.has(name) && saved.skipped[name] === true && !hasOwn(progress.answers, name)) progress.skipped[name] = true; });
        if (typeof saved.at === 'string' && names.has(saved.at)) progress.at = saved.at;
        if (typeof saved.via === 'string' && names.has(saved.via)) progress.via = saved.via;
        if (saved.since > 0) progress.since = saved.since;
      }
      return progress;
    },
    /** Writes the progress down (the browser may refuse: it then lasts until the page closes). */
    save() { storage.write(this.storageKey(), { seen: this.progress.seen, answers: this.progress.answers, skipped: this.progress.skipped, at: this.progress.at, via: this.progress.via, ...(this.progress.since ? { since: this.progress.since } : {}), updated: Date.now() }); },
    /** The key of the saved progress: per deck id and per narrated copy (data-narrated-id, made when the copy was saved), so copies that share a deck id keep their own. */
    storageKey() { const id = (deck.getAttribute('data-narrated-id') || '').replace(/[^\w-]/g, ''); return id ? CONFIG.storageKeys.lesson + '.' + id : CONFIG.storageKeys.lesson; },
    /** A short fingerprint of a quiz's answers (their words and which one is right): an answer saved for other answers does not fit. */
    printOf(scene) {
      const quiz = this.quizOf(scene);
      if (!quiz) return '';
      const text = quiz.cards.map(card => this.answerText(card.untranslated || card)).join('|') + '#' + quiz.rightIndex;
      return djb2(text).toString(36);
    },

    /** The answers of a quiz slide: { cards, right, rightIndex } (the right one holds .quiz-correct, else it is the one with a click); null for another slide. */
    quizOf(scene) {
      const cards = scene ? Array.from(scene.querySelectorAll('.quiz-answers > *')) : [];
      if (cards.length < 2) return null;
      // the right answer is the one with the right-answer mark; without a mark: the only one with a click step, else the one with the confetti or focus mark
      const marked = card => card.matches('.quiz-correct') || !!card.querySelector('.quiz-correct');
      const stepped = cards.filter(card => card.hasAttribute('data-reveal-step'));
      const right = cards.find(marked) || (stepped.length === 1 ? stepped[0] : null) || stepped.find(card => card.hasAttribute('data-confetti')) || stepped.find(card => card.hasAttribute('data-focus')) || null;
      return right ? { cards, right, rightIndex: cards.indexOf(right) } : null;
    },
    /** The click step at which the answers are all showing (answers that appear one by one): the viewer chooses from here; 0 when they are always there. */
    answerStep(scene) {
      const quiz = this.quizOf(scene);
      if (!quiz) return 0;
      const steps = quiz.cards.filter(card => card !== quiz.right).map(card => Number(card.getAttribute('data-reveal-step')) || 0);
      return Math.min(stepsOf(scene), Math.max(0, ...steps));
    },
    /** The answer chosen on a slide ({ choice, right }), or null. */
    answerFor(scene) {
      const quiz = this.quizOf(scene), answer = scene && hasOwn(this.progress.answers, scene.dataset.name) ? this.progress.answers[scene.dataset.name] : null;
      return quiz && answer && answer.choice < quiz.cards.length ? answer : null;
    },
    /** True when the viewer passed the quiz on screen (or `scene`) without an answer. */
    wasSkipped(scene) { return !!scene && hasOwn(this.progress.skipped, scene.dataset.name); },
    /** True while a quiz slide (the one on screen, or `scene`) has no answer yet. */
    holdsAnswer(scene) {
      const slide = scene || currentScene();
      return this.on && !!slide && !!this.quizOf(slide) && !this.answerFor(slide) && !this.wasSkipped(slide);
    },
    /** True while the narration must not go on by itself: the answer is missing, or its feedback waits for Continue. */
    holdsAdvance() { return this.holdsAnswer() || (this.on && !!this.box && !this.box.hidden && !this.box.classList.contains('is-prompt')); },
    /** Next, from goNext: held on an unanswered quiz (the click would show the right answer): true when it was held. A second Next within 4 s,
        booth mode and data-advance (`automatic`) pass the quiz and write it down as skipped ('skipped'). The note shows once per visit. */
    blocksNext(automatic) {
      if (!this.holdsAnswer()) return false;
      const scene = currentScene();
      if (state.step < this.answerStep(scene)) return false;   // (the answers still appear one by one)
      const now = performance.now();
      if (automatic || (this.nextScene === scene && now - this.nextAt < CONFIG.lesson.skipPressMs)) {
        this.sync();
        this.progress.skipped[scene.dataset.name] = true;
        this.save();
        this.nextAt = 0;
        this.nextScene = null;
        this.hideBox();
        return 'skipped';
      }
      this.nextAt = now;
      this.nextScene = scene;
      if (this.toastedScene !== scene) { this.toastedScene = scene; this.showPrompt(true); }   // (one note: the chip says how to skip, no message over it)
      return true;
    },

    /** The way into extra help from the quiz at `index`, when its saved answer has one: { quiz, run } or null. */
    branchFrom(index) {
      const scene = scenes[index], quiz = this.quizOf(scene), answer = this.answerFor(scene);
      if (!quiz || !answer || !this.info) return null;
      const start = lessonPaths.targetOf(quiz.cards[answer.choice], scenes);
      return start < 0 || start === index ? null : { quiz: index, run: lessonPaths.runOf(scenes, start, this.info.targets) };
    },
    /** The extra help the slide at `index` is part of: the one being taken, else one that a saved answer leads to; null for any other slide. */
    branchAt(index) {
      if (!this.info || !this.info.remedial.has(index)) return null;
      if (this.branch && this.branch.run.includes(index)) return this.branch;
      const via = this.progress.via ? scenes.findIndex(scene => scene.dataset.name === this.progress.via) : -1;   // (extra help shared by two quizzes: the one that sent the learner, kept for a resume)
      const first = via >= 0 ? this.branchFrom(via) : null;
      if (first && first.run.includes(index)) { this.branch = first; return first; }
      for (let at = 0; at < scenes.length; at++) {
        const found = this.branchFrom(at);
        if (found && found.run.includes(index)) { this.branch = found; return found; }
      }
      return null;
    },
    /** The place the lesson goes on at after extra help `branch`. */
    rejoinOf(branch) { return lessonPaths.rejoinOf(scenes, branch.run, nextSlideIndex(branch.quiz), branch.quiz); },
    /** Next, from goNext: where it goes after the slide at `index` (`plain` is where it would go without branches; -1 is the end). An answered quiz
        goes into the extra help its answer names, extra help goes on through its slides and then back to the lesson. */
    routeNext(index, plain) {
      if (!this.on || !this.info) return plain;
      const inside = this.branchAt(index);
      if (inside) { const at = inside.run.indexOf(index); return at < inside.run.length - 1 ? inside.run[at + 1] : this.rejoinOf(inside); }
      const into = this.branchFrom(index);
      if (into) { this.branch = into; return into.run[0]; }
      return plain;
    },
    /** Back, from goBack: the slide before `index` (`plain` without branches). Extra help goes back through its slides to its quiz; the slide the lesson went on at goes back into it. */
    routePrevious(index, plain) {
      if (!this.on || !this.info) return plain;
      const inside = this.branchAt(index);
      if (inside) { const at = inside.run.indexOf(index); return at > 0 ? inside.run[at - 1] : inside.quiz; }
      if (this.branch && index === this.rejoinOf(this.branch)) return this.branch.run[this.branch.run.length - 1];
      return plain;
    },
    /** A slide came on (goToSlide): its quiz gets its marks (or the prompt), the slide is written down, the transcript follows. */
    onSlide() {
      if (!this.on) return;
      this.hideBox();
      if (this.branch) {   // (left the extra help and the places around it: it is over)
        const around = this.branch.run.concat(this.branch.quiz, this.rejoinOf(this.branch));
        if (!around.includes(state.currentIndex)) this.branch = null;
      }
      this.nextAt = 0;
      this.nextScene = null;
      this.toastedScene = null;
      const scene = currentScene();
      if (!scene) return;
      scenes.forEach(other => { const quiz = this.quizOf(other); if (quiz) quiz.cards.forEach(card => card.setAttribute('tabindex', other === scene && !this.answerFor(other) ? '0' : '-1')); });
      const quiz = this.quizOf(scene);
      if (quiz) {
        this.showRightCard(scene);
        const answer = this.answerFor(scene);
        if (answer) { this.markCards(quiz, answer); this.revealAnswer(scene); this.showFeedback(quiz, answer, false); }
        else if (this.wasSkipped(scene)) this.clearCards(quiz);   // (passed without an answer: it stays open, nothing is held)
        else {
          this.clearCards(quiz);
          const open = this.answerStep(scene);
          if (state.step > open) goToStep(open);   // (reached with Back or from the transcript: the right answer is not shown before it was chosen; answers that appear one by one are all there)
          else if (state.step < open && !narratedPlay.on) goToStep(open);
          this.showPrompt();
        }
      }
      if (this.tracking) this.record(scene); else this.updateBar();
      narratedTranscript.onSlide();
    },
    /** After the Start click (or Esc on the Start screen): from here the slides seen are written down. */
    begin() {
      this.tracking = true;
      if (this.on && currentScene()) this.record(currentScene());
    },
    /** The slide is seen and the one left last. */
    record(scene) {
      this.sync();
      const name = scene.dataset.name;
      const fresh = !this.progress.seen.includes(name);
      if (fresh) this.progress.seen.push(name);
      this.progress.at = name;
      const owner = this.branchAt(state.currentIndex);   // (extra help: the quiz that sent the learner is kept, so a resume goes on the right way)
      this.progress.via = owner ? scenes[owner.quiz].dataset.name : '';
      this.save();
      this.updateBar();
      if (fresh && this.info && this.info.remedial.has(state.currentIndex) && narratedTranscript.opened) narratedTranscript.render();   // (the extra help just seen joins the transcript)
    },
    /** Where a viewer left off, for the Start screen: { index, slide, total } or null (nothing saved, or only the first slide). */
    resumePoint() {
      if (!this.on) return null;
      const index = scenes.findIndex(scene => scene.dataset.name === this.progress.at);
      if (index < 0 || (index <= firstSlideOfTalk() && !Object.keys(this.progress.answers).length)) return null;
      const owner = this.branchAt(index);   // (left in extra help: it is said as the slide of its quiz)
      const upTo = scenes.slice(0, (owner ? owner.quiz : index) + 1).filter(scene => this.mainNames.has(scene.dataset.name)).length;   // (numbered as the progress counts: without extra help and skipped slides)
      return { index, slide: Math.max(1, upTo), total: this.total };
    },
    /** Continue where you left off: that slide (its answers are back). */
    resume(point) { if (point && point.index !== state.currentIndex) goToSlide(point.index); else this.onSlide(); },
    /** Forgets the progress and the answers and goes back to the first slide; `play`: the narration starts again. */
    startOver(play) {
      const wasPlaying = narratedPlay.on;
      if (wasPlaying) narratedPlay.stop();
      this.progress = { seen: [], answers: {}, skipped: {}, at: '', via: '', since: Date.now() };
      this.branch = null;
      this.save();
      scenes.forEach(scene => { const quiz = this.quizOf(scene); if (quiz) this.clearCards(quiz); });
      this.hideBox();
      const first = firstSlideOfTalk();
      if (state.currentIndex === first) restartCurrentSlide(); else goToSlide(first);
      this.begin();
      showToast(ui('lesson.startedOver'));
      if (play || wasPlaying) narratedPlay.start();
    },

    /** Answer number `index` (0, 1, …) of the quiz on screen is chosen: the right one shows, then the feedback. */
    choose(index) {
      const scene = currentScene(), quiz = this.quizOf(scene);
      if (!this.on || !quiz || this.answerFor(scene) || !quiz.cards[index] || cueAccess.hidden(quiz.cards[index])) return;   // (a choice that is not on the slide yet cannot be chosen: by key, pointer or Enter)
      deck.querySelectorAll('.toast').forEach(toast => fadeOut(toast));   // ("Choose an answer…" is answered)
      const answer = { choice: index, right: index === quiz.rightIndex };
      answer.print = this.printOf(scene);
      this.sync();
      this.progress.answers[scene.dataset.name] = answer;
      delete this.progress.skipped[scene.dataset.name];
      this.save();
      this.markCards(quiz, answer);
      const chosen = quiz.cards[index], motion = answer.right ? 'is-lesson-pop' : 'is-lesson-shake';   // (a short spring on a right answer, a gentle shake on a wrong one; none with calm motion: CSS)
      chosen.classList.remove('is-lesson-pop', 'is-lesson-shake');
      chosen.classList.add(motion);
      chosen.addEventListener('animationend', () => chosen.classList.remove(motion), { once: true });
      if (narratedPlay.on && narratedPlay.scene === scene) {   // (the voice stops; the slide then waits for Continue)
        if (narratedPlay.audio) narratedPlay.audio.pause();
        if (narratedPlay.tts) { speech.stop(); narratedPlay.ttsDone = true; narratedPlay.ttsAt = narratedPlay.tts.length; }   // (the computer's voice too, and C brings no caption of it back)
        narratedPlay.audioDone = true;
        narratedPlay.restoreClips();
        narratedPlay.cues = [];
        narratedPlay.display('');
      }
      this.revealAnswer(scene);
      quiz.cards.forEach(card => card.setAttribute('tabindex', '-1'));
      this.showFeedback(quiz, answer, true);
      this.updateBar();
    },
