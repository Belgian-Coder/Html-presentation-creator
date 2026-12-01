//@ Section 16: lessonPaths (branching) and narratedLesson (quiz checkpoints and progress).
//@ uses: scenes, narratedPlay, state, currentScene, deck, narratedTranscript, hasOwn, stepsOf (from 02-state, 16-booth-captions, 03-helpers, 16-transcript-captions, 08-navigation, 17-editor-core)
//@ where: shared
     with data-rejoin ends it (data-rejoin="slide-name": the lesson goes on there; empty: after the quiz), and the slides between
     are backup or Skip slides, so the normal run never meets them. A slide with no data-rejoin is a piece of extra help by itself
     and the lesson goes on after the quiz. The editor's Preview every route lists every path by answer (routes). These are
     plain functions on any list of slides, the page's or the editor's. */
  const lessonPaths = {
    MAX_RUN: 12,           // most slides in one piece of extra help
    MAX_ROUTES: 40,        // most routes listed
    GAP_SECONDS: .4,       // the quiet moment between two slides (as narratedPlay.GAP_MS)
    DEFAULT_SECONDS: 5,    // a slide with no narration and no planned time (as narratedPlay.DEFAULT_SECONDS)

    nameOf(scene) { return scene.getAttribute('data-name') || ''; },
    titleOf(scene) { return scene.getAttribute('data-title') || this.nameOf(scene); },
    /** The slides in the order the page plays them (the talk's slides, then the backup slides): { list, mainCount }. */
    ordered(slides) {
      const main = slides.filter(scene => !scene.hasAttribute('data-backup'));
      return { list: main.concat(slides.filter(scene => scene.hasAttribute('data-backup'))), mainCount: main.length };
    },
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
    /** What is wrong with the branches of the lesson: [{ quiz (a place), name (the slide named), kind: 'normal' (an answer names a slide of the normal run) | 'rejoin' (extra help goes on at or before its quiz) }]. */
    problemsOf(list) {
      const problems = [], targets = this.targetsIn(list);
      list.forEach((scene, index) => {
        const quiz = narratedLesson.quizOf(scene);
        if (!quiz) return;
        quiz.cards.forEach(card => {
          const raw = this.rawTargetOf(card, list);
          if (raw < 0 || raw === index) return;
          if (this.targetOf(card, list) < 0) { problems.push({ quiz: index, name: this.nameOf(list[raw]), kind: 'normal' }); return; }
          const run = this.runOf(list, raw, targets), name = (list[run[run.length - 1]].getAttribute('data-rejoin') || '').trim(), at = name ? list.findIndex(other => this.nameOf(other) === name) : -1;
          if (at >= 0 && (at <= index || run.includes(at))) problems.push({ quiz: index, name, kind: 'rejoin' });
        });
      });
      return problems;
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
    /** How long a slide plays: its narration, else its planned time, else 5 seconds (as Play narrated does). */
    secondsOf(scene) {
      const length = parseFloat(scene.getAttribute('data-narration-length')) || 0;
      return scene.hasAttribute('data-narration') && length > 0 ? length : parseInt(scene.getAttribute('data-estimate'), 10) || this.DEFAULT_SECONDS;
    },
    /** Every route through the lesson: { routes: [{ names, picks: [{ quiz, cards, target }], seconds }], dropped }. A quiz where an answer sends
        to extra help forks the route (answers that lead to the same place are one fork); every other quiz passes. */
    routes(list, mainCount) {
      const targets = this.targetsIn(list), found = [];
      let dropped = 0;
      const nextMain = from => { for (let at = from + 1; at < mainCount; at++) if (!list[at].hasAttribute('data-skip')) return at; return -1; };
      const add = (names, seconds, scene) => ({ names: names.concat(this.nameOf(scene)), seconds: seconds + this.secondsOf(scene) + (names.length ? this.GAP_SECONDS : 0) });
      const walk = (start, startNames, picks, startSeconds, passed) => {
        let names = startNames, seconds = startSeconds, index = start;
        const visited = new Set(passed);   // (the places of the lesson already walked: a place is never walked twice, so every route ends; extra help shared by two quizzes may repeat in the names)
        while (index >= 0 && !visited.has(index)) {
          visited.add(index);
          ({ names, seconds } = add(names, seconds, list[index]));
          const quiz = narratedLesson.quizOf(list[index]), groups = [];
          if (quiz) quiz.cards.forEach((card, at) => {
            const target = this.targetOf(card, list), same = groups.find(group => group.target === target);
            if (same) same.cards.push(at); else groups.push({ target, cards: [at] });
          });
          if (groups.some(group => group.target >= 0)) {
            groups.forEach(group => {
              if (found.length >= this.MAX_ROUTES) { dropped++; return; }
              const picked = picks.concat({ quiz: index, cards: group.cards, target: group.target });
              if (group.target < 0) { walk(nextMain(index), names, picked, seconds, visited); return; }
              const run = this.runOf(list, group.target, targets);
              let more = { names, seconds };
              run.forEach(member => { more = add(more.names, more.seconds, list[member]); });
              walk(this.rejoinOf(list, run, nextMain(index), index), more.names, picked, more.seconds, visited);
            });
            return;
          }
          index = nextMain(index);
        }
        if (found.length < this.MAX_ROUTES) found.push({ names, picks, seconds }); else dropped++;
      };
      const first = nextMain(-1);
      walk(first >= 0 ? first : (mainCount > 0 ? 0 : -1), [], [], 0, []);
      return { routes: found, dropped };
    },
  };

  /* ---- Lesson checkpoints and progress of a narrated copy (round 28B; the player is narratedPlay) ----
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
    mainNames: new Set(),  // the slides of the talk (the progress counts these)
    box: null,             // the prompt ("Choose an answer"), and the feedback with its Continue button
    bar: null,             // the progress bar
    barText: null,
    barFill: null,
    startOverButton: null,
    startOverTimer: 0,
    info: null,            // the lesson's branches { targets, remedial, owner } (lessonPaths.infoOf; round 33B)
    branch: null,          // the extra help being taken { quiz, run } (places in `scenes`)
    preview: null,         // the editor's Preview every route, in its tab: { names, at } (this route only; at: the place on the route, as a slide may come twice)
    total: 0,              // the slides the bar counts: the talk's own, without extra help

    /** At start-up: a narrated copy gets the progress bar, the feedback box, answers that can be pressed and its saved progress. */
    setUp() {
      if (!deck.hasAttribute('data-narrated') || sync.isAudience || !narratedPlay.hasAny()) return;
      this.on = true;
      this.info = lessonPaths.infoOf(scenes);
      scenes.forEach((scene, index) => { if (index < mainSlideCount && !this.info.remedial.has(index)) this.mainNames.add(scene.dataset.name); });   // (extra help is not part of the progress)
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
    /** The saved progress of this deck in this browser (names that are not slides any more are left out). */
    load() {
      const saved = storage.read(this.storageKey());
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
      }
      this.progress = progress;
    },
    /** Writes the progress down (the browser may refuse: it then lasts until the page closes). */
    save() { storage.write(this.storageKey(), { seen: this.progress.seen, answers: this.progress.answers, skipped: this.progress.skipped, at: this.progress.at, via: this.progress.via, updated: Date.now() }); },
    /** The key of the saved progress: per deck id and per narrated copy (data-narrated-id, made when the copy was saved), so copies that share a deck id keep their own. */
    storageKey() { const id = (deck.getAttribute('data-narrated-id') || '').replace(/[^\w-]/g, ''); return id ? CONFIG.storageKeys.lesson + '.' + id : CONFIG.storageKeys.lesson; },
    /** A short fingerprint of a quiz's answers (their words and which one is right): an answer saved for other answers does not fit. */
    printOf(scene) {
      const quiz = this.quizOf(scene);
      if (!quiz) return '';
      const text = quiz.cards.map(card => this.answerText(card)).join('|') + '#' + quiz.rightIndex;
      let hash = 5381;
      for (let at = 0; at < text.length; at++) hash = ((hash * 33) ^ text.charCodeAt(at)) >>> 0;
      return hash.toString(36);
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
      if (automatic || (this.nextScene === scene && now - this.nextAt < 4000)) {
        this.progress.skipped[scene.dataset.name] = true;
        this.save();
        this.nextAt = 0;
        this.nextScene = null;
        this.hideBox();
        return 'skipped';
      }
      this.nextAt = now;
      this.nextScene = scene;
      if (this.toastedScene !== scene) { this.toastedScene = scene; showToast(ui('lesson.chooseOrSkip')); }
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
        goes into the extra help its answer names, extra help goes on through its slides and then back to the lesson; a route preview follows its route. */
    routeNext(index, plain) {
      if (this.preview) return this.previewMove(index, 1, plain);
      if (!this.on || !this.info) return plain;
      const inside = this.branchAt(index);
      if (inside) { const at = inside.run.indexOf(index); return at < inside.run.length - 1 ? inside.run[at + 1] : this.rejoinOf(inside); }
      const into = this.branchFrom(index);
      if (into) { this.branch = into; return into.run[0]; }
      return plain;
    },
    /** Back, from goBack: the slide before `index` (`plain` without branches). Extra help goes back through its slides to its quiz; the slide the lesson went on at goes back into it. */
    routePrevious(index, plain) {
      if (this.preview) return this.previewMove(index, -1, plain);
      if (!this.on || !this.info) return plain;
      const inside = this.branchAt(index);
      if (inside) { const at = inside.run.indexOf(index); return at > 0 ? inside.run[at - 1] : inside.quiz; }
      if (this.branch && index === this.rejoinOf(this.branch)) return this.branch.run[this.branch.run.length - 1];
      return plain;
    },
    /** In a route preview: the slide `step` places along the route from slide `index` (-1: the route's end), `plain` for a slide that is not on it. */
    previewMove(index, step, plain) {
      const names = this.preview.names, at = this.previewAt(index);
      if (at < 0) return plain;
      if (at + step < 0 || at + step >= names.length) return -1;
      this.preview.at = at + step;
      return scenes.findIndex(scene => scene.dataset.name === names[at + step]);
    },
    /** In a route preview: the place on the route of the slide at `index` (the place the route is at when it is that slide, else its first or next one), -1 when it is not on the route. */
    previewAt(index) {
      const names = this.preview.names, name = scenes[index].dataset.name;
      if (names[this.preview.at] === name) return this.preview.at;
      const later = names.indexOf(name, this.preview.at);
      return later >= 0 ? later : names.indexOf(name);
    },
    /** The editor's Preview every route opens a tab at #slide?narrated=1&lessonroute=a,b,c: that route is the whole talk there. */
    readPreview() {
      const found = /[?&]lessonroute=([^&]*)/.exec(location.hash + location.search);
      if (!found || sync.isAudience) return;
      const names = found[1].split(',').map(part => { try { return decodeURIComponent(part); } catch (e) { return part; } }).filter(name => scenes.some(scene => scene.dataset.name === name));
      if (names.length) this.preview = { names, at: 0 };
    },

    /** A slide came on (goToSlide): its quiz gets its marks (or the prompt), the slide is written down, the transcript follows. */
    onSlide() {
      if (!this.on) return;
      this.hideBox();
      if (this.preview) this.preview.at = Math.max(0, this.previewAt(state.currentIndex));   // (the place on the route follows the slide shown)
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
      return { index, slide: (owner ? owner.quiz : index) + 1, total: this.total };
    },
    /** Continue where you left off: that slide (its answers are back). */
    resume(point) { if (point && point.index !== state.currentIndex) goToSlide(point.index); else this.onSlide(); },
    /** Forgets the progress and the answers and goes back to the first slide; `play`: the narration starts again. */
    startOver(play) {
      const wasPlaying = narratedPlay.on;
      if (wasPlaying) narratedPlay.stop();
      this.progress = { seen: [], answers: {}, skipped: {}, at: '', via: '' };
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
      const answer = { choice: index, right: index === quiz.rightIndex };
      answer.print = this.printOf(scene);
      this.progress.answers[scene.dataset.name] = answer;
      delete this.progress.skipped[scene.dataset.name];
      this.save();
      this.markCards(quiz, answer);
      if (narratedPlay.on && narratedPlay.scene === scene) {   // (the voice stops; the slide then waits for Continue)
        if (narratedPlay.audio) narratedPlay.audio.pause();
        narratedPlay.audioDone = true;
        narratedPlay.cues = [];
        narratedPlay.display('');
      }
      this.revealAnswer(scene);
      quiz.cards.forEach(card => card.setAttribute('tabindex', '-1'));
      this.showFeedback(quiz, answer, true);
      this.updateBar();
    },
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
        card.setAttribute('aria-pressed', at === answer.choice ? 'true' : 'false');
        card.setAttribute('aria-disabled', 'true');
      });
    },
    /** The marks of an answered quiz go (start over, or a quiz not answered yet). */
    clearCards(quiz) {
      quiz.cards.forEach(card => {
        card.classList.remove('is-lesson-locked', 'is-lesson-chosen', 'is-lesson-wrong');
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

    /** The feedback of the chosen answer (the author's data-feedback, else a standard text) and Continue; `focus`: the keyboard goes to Continue. */
    showFeedback(quiz, answer, focus) {
      const own = (quiz.cards[answer.choice].getAttribute('data-feedback') || '').trim();
      const text = own || (answer.right ? ui('lesson.rightGeneric') : '');
      this.box.className = 'lesson-feedback ' + (answer.right ? 'is-right' : 'is-wrong');
      this.box.querySelector('b').textContent = ui(answer.right ? 'lesson.right' : 'lesson.wrong');
      const [first, more] = this.box.querySelectorAll('p');
      first.textContent = text;
      first.hidden = !text;
      more.textContent = answer.right ? '' : ui('lesson.rightAnswerIs', { answer: this.answerText(quiz.right) });
      more.hidden = answer.right;
      this.box.hidden = false;
      if (focus) this.box.querySelector('button').focus();
    },
    /** The small note on a quiz that has no answer yet. */
    showPrompt() {
      this.box.className = 'lesson-feedback is-prompt';
      const [first, more] = this.box.querySelectorAll('p');
      first.textContent = ui('lesson.chooseAnswer');
      first.hidden = false;
      more.textContent = '';
      this.box.hidden = false;
    },
    hideBox() { if (this.box) { this.box.hidden = true; this.box.className = 'lesson-feedback'; } },
    /** Continue: the feedback goes and the talk goes on (the narration moves to the next slide, else Next). */
    proceed() {
      this.hideBox();
      if (narratedPlay.on) narratedPlay.advance(); else goNext();
    },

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
    },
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
      this.startOverButton.textContent = ui('lesson.startOver');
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
        this.startOverButton.textContent = ui('lesson.startOver');
        this.startOver(false);
        return;
      }
      this.startOverButton.textContent = ui('lesson.startOverSure');
      this.startOverTimer = setTimeout(() => { this.startOverTimer = 0; this.startOverButton.textContent = ui('lesson.startOver'); }, 4000);
    },
    /** The bar: slides seen of the slides of the talk. */
    updateBar() {
      if (!this.bar) return;
      const seen = this.progress.seen.filter(name => this.mainNames.has(name)).length, total = Math.max(1, this.total);
      const extra = !!this.info && this.info.remedial.has(state.currentIndex);   // (on a slide of extra help: it says so)
      this.bar.classList.toggle('is-extra', extra);
      this.barFill.style.width = Math.round(100 * Math.min(seen, total) / total) + '%';
      this.barText.textContent = (extra ? ui('lesson.extraHelp') + ' · ' : '') + ui('lesson.progress', { seen, total });
      this.bar.querySelector('[role="progressbar"]').setAttribute('aria-valuenow', String(Math.round(100 * Math.min(seen, total) / total)));
      this.bar.querySelector('[role="progressbar"]').setAttribute('aria-valuetext', this.barText.textContent);
    },

    /** A press on an answer. */
    onClick(event) {
      if (!this.on || !event.target.closest) return;
      const card = event.target.closest('[data-lesson-card]'), scene = currentScene(), quiz = this.quizOf(scene);
      if (card && quiz && scene.contains(card)) this.choose(quiz.cards.indexOf(card));
    },
    /** The key handler asks first: Enter or Space on a focused answer, the keys 1-9, and Enter or Space on this box's own buttons. */
    onKey(event) {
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

  /* ---- Transcript of a narrated copy (round 28B) ----
     The Transcript button (or T) opens a panel with every line of the narration, slide by slide: the captions (data-narration-captions),
     else the speaker notes of the slide (a narrated copy keeps them as data-transcript on a slide with a narration, so the notes
