//@ Section 16c (part 2): phoneView poll and quiz answering: pollButtons to tapFeedback.
//@ inside: const phoneView = { ... } (from 16c-phone-menu)
//@ uses: narratedLesson, phoneView, slideHeadingOf, ui, announce, showToast, hapticTick, sync, deck, escapeHtml, byId, isTouchScreen, phoneSlideView, currentScene, cueAccess, readingText, motion, whatIfPop, whatIfBubble, whatIfTrackShare, WHAT_IF_THUMB_PX, labelledValue, numberLanguage, pointerHintKey, deckLanguages (from 16-lesson-paths, 16c-phone-view, 05b-numbers, 07-fx-what-if-touch, 16c-phone-view, 16c-phone-slide-view and earlier parts, 04-texts, 03c-interface, 03-helpers, 05-sync, 02-state, 16c-phone-slide-view, 06-behaviours, 16c-reading-text, 04b-languages)
//@ where: shared
    /** A poll whose results wait for their click: its answers as buttons; this device has one vote, a tap on another answer moves it (the + and − of those rows on the slide). */
    pollButtons(scene) {
      const wrap = [...this.box.querySelectorAll('.rv-table')].find(w => !w.querySelector('thead') && w.querySelector('caption') && w.querySelector('caption').textContent === ui('reading.poll'));
      const rows = [...scene.querySelectorAll('.fx-poll')];
      if (!wrap || !rows.length) return;
      const heading = this.box.querySelector(':scope > h2.sr-only'), list = this.pollList([...wrap.querySelectorAll('tbody th')].map(cell => cell.textContent.trim()), heading ? heading.textContent.replace(/\s+/g, ' ').trim() : slideHeadingOf(scene));
      wrap.replaceWith(list);
      this.paintVotes(list, scene);
      const caption = this.box.querySelector('.rv-table-caption');
      if (caption && caption.textContent === ui('reading.poll')) caption.remove();
    },
    /** The group of answer buttons of a poll, one per label (the words panel and the lying screen's strip use it; paintVotes fills it in). */
    pollList(labels, question) {
      this.votes = this.votes || new Map();   // (slide name -> the answer this device voted for)
      const list = document.createElement('div');
      list.className = 'phone-polls';
      list.setAttribute('role', 'group');
      list.setAttribute('aria-label', question || ui('reading.poll'));   // (round 265: the group is named by the question)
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
    /** The picks this phone kept (round 279): { poll: {slide: answer}, quiz: {slide: index}, row: {slide: the voted poll row}, lang: {slide: the slide language of that vote}, of: {slide: how many answers there were} }, kept in this browser only (memory when storage is blocked), never in the file. */
    picks() { const kept = typeof boothMode !== 'undefined' && boothMode.kiosk ? null : storage.read(CONFIG.storageKeys.phonePicks); return { poll: Object.assign({}, kept && kept.poll), quiz: Object.assign({}, kept && kept.quiz), row: Object.assign({}, kept && kept.row), lang: Object.assign({}, kept && kept.lang), of: Object.assign({}, kept && kept.of) }; },
    /** Keeps one pick of this phone: kind 'poll' or 'quiz', the slide's name, the answer. */
    keepPick(kind, name, value) { if (typeof boothMode !== 'undefined' && boothMode.kiosk) return; const kept = this.picks(); kept[kind][name] = value; storage.write(CONFIG.storageKeys.phonePicks, kept); },
    /** Gives the slide's vote back from an earlier visit once (the answer goes into the slide's own count again, as when it was given). */
    restoreVote(scene) {
      this.votes = this.votes || new Map();   // (slide name -> the answer this device voted for)
      const name = scene.dataset.name, kept = this.picks(), saved = kept.poll[name];
      if (this.votes.has(name) || typeof saved !== 'string') return;
      const rows = [...scene.querySelectorAll('.fx-poll')], labelOf = poll => readingText.text(poll.querySelector('.poll-label'));
      const counted = rows.some(poll => poll._voted);   // (a reload brought the counts back with this vote in them: only the choice is restored)
      const take = label => { if (counted && rows.some(poll => labelOf(poll) === label)) { this.votes.set(name, label); return true; } return !counted && this.castVote(scene, label); };
      const moved = !!kept.lang[name] && kept.lang[name] !== (deckLanguages.code || deckLanguages.originalCode);
      const row = moved && rows.length === kept.of[name] ? rows[kept.row[name]] : null;   // (voted in another slide language: the same row of as many, before a label that may mean another answer there)
      if (row) { take(labelOf(row)); return; }
      if (take(saved) || !kept.lang[name] || moved) return;
      if (rows.length && !rows.some(poll => labelOf(poll) === saved)) { ['poll', 'row', 'lang', 'of'].forEach(kind => delete kept[kind][name]); storage.write(CONFIG.storageKeys.phonePicks, kept); }   // (same language: an answer that is gone gets no vote, now or in another language)
    },
    /** Shows which answer is this device's vote (a check chip, aria-pressed) and the one hint line that fits. */
    paintVotes(list, scene) {
      this.restoreVote(scene);
      const mine = this.votes.get(scene.dataset.name);
      list.querySelectorAll('.phone-vote').forEach(button => {
        const on = button.dataset.label === mine, chip = button.querySelector('b');
        button.setAttribute('aria-pressed', String(on));
        const row = [...scene.querySelectorAll('.fx-poll')].find(poll => readingText.text(poll.querySelector('.poll-label')) === button.dataset.label), share = row && row.classList.contains('is-grown') && row.querySelector(':scope > .poll-percent');   // (the results are on the slide from the poll's click: the row says its share too, in a thin bar)
        const pct = share ? percentText(Number(share.dataset.value) || 0) : '';
        button.setAttribute('aria-label', button.dataset.label + (pct ? ', ' + pct : ''));   // (round 247: aria-pressed says it is the vote; "Your vote" in the name said it twice, in English inside the slides' words)
        const oldBar = pct ? button.querySelector('.phone-bar') : null;   // (kept while a share stays, so the fill eases to its new width as votes come in)
        button.querySelectorAll('.phone-pct, .phone-bar').forEach(part => { if (part !== oldBar) part.remove(); });
        button.classList.toggle('has-share', !!pct);
        if (pct) {
          const bar = oldBar || document.createElement('span'), figure = document.createElement('i');
          bar.className = 'phone-bar';
          bar.setAttribute('aria-hidden', 'true');
          bar.style.setProperty('--w', String(Number(row.querySelector(':scope > .poll-track').style.getPropertyValue('--w')) || 0));
          figure.className = 'phone-pct';
          figure.setAttribute('aria-hidden', 'true');
          figure.textContent = pct;
          button.append(figure); if (!oldBar) button.append(bar);
        }
        if (chip) chip.remove();
        if (on) { const mark = document.createElement('b'); mark.setAttribute('aria-hidden', 'true'); mark.append('\u2713'); const word = document.createElement('span'); word.className = 'phone-word'; markInterface(word); word.textContent = ' ' + ui('phone.yourVote'); mark.appendChild(word); button.insertBefore(mark, button.querySelector('.phone-pct')); }
      });
      this.pulse(list, scene, [...list.querySelectorAll('.phone-vote')]);
      this.takeCard(list, scene, 'poll');
      list.querySelector('.phone-vote-hint').textContent = ui(pointerHintKey(mine ? 'phone.voteChange' : 'phone.voteHint', isTouchScreen()));
    },
    /** Poll pulse (round 265): the moment a poll's result shows, the answers fill to their share (class is-pulse), one light vibration and one polite line "Result: <top answer> <n> %" say it; once per reveal, never saved. */
    pulse(list, scene, buttons) {
      this.pulsed = this.pulsed || new Set();
      const name = scene.dataset.name, shares = buttons.filter(button => button.classList.contains('has-share'));
      if (!shares.length) { this.pulsed.delete(name); return; }
      if (this.pulsed.has(name)) return;
      this.pulsed.add(name);
      const top = shares.map(button => ({ button, value: parseFloat(button.querySelector('.phone-pct').textContent) || 0 })).sort((a, b) => b.value - a.value)[0];
      if (motion.reduced) { /* no fill to grow, no buzz */ } else {
        buttons.forEach(button => button.classList.add('is-pulse'));
        hapticTick(15);
      }
      announce([[ui('phone.pollResult') + ' ', true], [top.button.dataset.label + ' ' + top.button.querySelector('.phone-pct').textContent, false]]);   // ("Result: Slides 42 %", the answer in the slides' language)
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
      this.keepPick('poll', name, label);
      this.keepPick('of', name, scene.querySelectorAll('.fx-poll').length);
      this.keepPick('row', name, [...scene.querySelectorAll('.fx-poll')].indexOf(rowOf(label)));
      this.keepPick('lang', name, deckLanguages.code || deckLanguages.originalCode);
      return true;
    },
    /** A quiz slide: its answers as buttons (the letter, the words) in place of the lines; a tap picks one and says right or wrong, Next still moves on (the slide's own click shows the right answer, set by the cue state as always, never from here). */
    quizButtons(scene) {
      const quiz = narratedLesson.quizOf(scene), pairs = quiz ? [...this.box.querySelectorAll('p.rv-pair')] : [];
      if (!quiz || pairs.length !== quiz.cards.length || scene.querySelector('.fx-poll')) return;
      const heading = this.box.querySelector(':scope > h2.sr-only'), askText = heading ? heading.textContent.replace(/\s+/g, ' ').trim() : '';
      const list = this.quizList(quiz, pairs.map(pair => pair.querySelector('b') ? pair.querySelector('b').textContent.trim() : ''), askText);   // (the cue-aware reading's own title: a question held back for a click is not shown early)
      if (askText) { const ask = document.createElement('p'); ask.className = 'phone-quiz-question'; ask.setAttribute('aria-hidden', 'true'); ask.textContent = askText; list.prepend(ask); }   // (the question is the first line of the words; the picture above shows it small)
      pairs[0].before(list);
      pairs.forEach(pair => pair.remove());
      this.paintQuiz(list, scene, quiz);
    },
    /** The group of answer buttons of a quiz, one per card with its letter (the words panel and the lying screen's strip use it; paintQuiz fills it in). */
    quizList(quiz, letters, question) {
      const list = document.createElement('div');
      list.className = 'phone-polls phone-quiz';
      list.setAttribute('role', 'group');
      list.setAttribute('aria-label', question || ui('phone.quizAnswers'));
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
      this.quizPicks = this.quizPicks || new Map();   // (slide name -> the index this device picked)
      const kept = this.picks().quiz[scene.dataset.name], savedPick = kept && kept.f === narratedLesson.printOf(scene) ? kept.i : null;   // (G10: a pick kept for other answers is ignored)
      if (!this.quizPicks.has(scene.dataset.name) && Number.isInteger(savedPick) && savedPick >= 0 && savedPick < quiz.cards.length) this.quizPicks.set(scene.dataset.name, savedPick);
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
      if (picked != null) this.takeCard(list, scene, 'quiz');
      list.querySelector('.phone-vote-hint').textContent = picked == null && shown ? '' : ui(picked == null || picked === quiz.rightIndex || !shown ? pointerHintKey(picked == null ? 'phone.quizHint' : picked === quiz.rightIndex ? 'phone.quizRight' : 'phone.quizWrong', isTouchScreen()) : 'phone.quizWrongShown');
    },
    /** A tap on a quiz answer: the first one counts; right answers burst confetti out of the button, a wrong one shakes (nothing moves under reduced motion). */
    choose(button) {
      const scene = currentScene(), quiz = scene && narratedLesson.quizOf(scene), list = button.closest('.phone-quiz');
      if (!quiz || !list) return;
      this.quizPicks = this.quizPicks || new Map();   // (slide name -> the index this device picked)
      if (this.quizPicks.has(scene.dataset.name)) return;
      const index = Number(button.dataset.index);
      this.quizPicks.set(scene.dataset.name, index);
      this.keepPick('quiz', scene.dataset.name, { i: index, f: narratedLesson.printOf(scene) });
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
        piece.style.cssText = 'left:' + x + 'px; top:' + y + 'px; background-color: var(' + colours[index % colours.length] + ');' + (index % 3 ? '' : ' border-radius: 50%;');
        layer.appendChild(piece);
        piece.animate([{ transform: 'translate(-50%, -50%) rotate(0deg)', opacity: 1 }, { transform: 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px)) rotate(' + turn / 2 + 'deg)', opacity: 1, offset: .45 },
          { transform: 'translate(calc(-50% + ' + dx * 1.2 + 'px), calc(-50% + ' + (dy + 160) + 'px)) rotate(' + turn + 'deg)', opacity: 0 }], { duration: 1100 * (.75 + Math.random() * .5), easing: 'cubic-bezier(.2, .7, .4, 1)', fill: 'forwards' });
      }
      setTimeout(() => layer.remove(), 1600);
    },
    /** True for a phone lying down (a finger, a window at most 500 px high, wider than high): its slide is the whole screen and a tap on a poll row is its vote. A tablet is not: its taps add votes for a room, and say nothing. */
    lying() { return isTouchScreen() && innerHeight <= 500 && innerWidth > innerHeight && !deck.classList.contains('is-phone-view'); },
    /** A tap on a poll row says it counted: the row gets a check, a ring, a short pulse and a ripple from the finger (is-mine, the last row tapped, kept over the effect's restarts) and a tick of the motor.
        A phone lying down adds a vote a tap, and the first time a line says so; `oneVote` (the phone view's picture and full-screen slide: this device's one vote, which the words' hint explains) says nothing. `point`: the finger's [x, y] on the screen. */
    tapFeedback(row, oneVote, point) {
      const scene = row.closest('section.scene');
      scene.querySelectorAll('.fx-poll').forEach(poll => { poll.classList.toggle('is-mine', poll === row); const label = poll.querySelector('.poll-label'); if (!label) return; if (poll === row) label.setAttribute('data-your-vote', ui('phone.yourVote')); else label.removeAttribute('data-your-vote'); });
      this.voteTick();
      if (!motion.reduced && row.animate) { row.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.025)', offset: .35 }, { transform: 'scale(1)' }], { duration: 350, easing: 'ease-out' }); this.ripple(row, point); }
      if (!this.feltVote && !oneVote) { this.feltVote = true; showToast(ui('phone.voteAdded'), 'phone'); }
      const label = row.querySelector('.poll-label');
      if (oneVote && label) announce([[ui('phone.yourVote') + ': ', true], [readingText.text(label), false]]);   // (round 246: a screen reader hears the vote too: "Your vote: Slides", the answer in the slides' language)
    },
    /** A ripple of the accent that spreads from the finger over the tapped row and fades (550 ms; a run-time part, gone when it ends); `point` is the finger on the screen, else the row's middle. */
    ripple(row, point) {
      const box = row.getBoundingClientRect(), w = row.offsetWidth, h = row.offsetHeight;
      if (!w || !h || !box.width) return;
      const turned = !!row.closest('.phone-slide-view.is-turned'), scale = (turned ? box.height : box.width) / w;   // (a full-screen slide turned a quarter clockwise: the row's left-to-right runs down the screen)
      const at = !point ? [w / 2, h / 2] : turned ? [(point[1] - box.top) / scale, (box.right - point[0]) / scale] : [(point[0] - box.left) / scale, (point[1] - box.top) / scale];
      const clip = document.createElement('span'), dot = document.createElement('i'), size = 2 * Math.hypot(Math.max(at[0], w - at[0]), Math.max(at[1], h - at[1]));
      clip.className = 'poll-ripple';
      clip.setAttribute('aria-hidden', 'true');
      clip.setAttribute('data-fx-runtime', '');
      dot.style.left = at[0] + 'px'; dot.style.top = at[1] + 'px'; dot.style.width = dot.style.height = size + 'px';
      clip.appendChild(dot);
      row.appendChild(clip);
      const done = () => clip.remove();
      dot.animate([{ transform: 'translate(-50%, -50%) scale(0)', opacity: .45 }, { transform: 'translate(-50%, -50%) scale(1)', opacity: 0 }], { duration: 550, easing: 'cubic-bezier(.2, .7, .4, 1)' }).finished.then(done, done);
    },
    /** A what-if upright (round 241): its slider and preset buttons in the words, finger-sized, moving the slide's own (the miniature's are too small); true when it has them. */
    whatIfControls(scene) {
      const el = scene.querySelector('.fx-what-if'), wi = el && el._wi;
      if (!wi || !wi.describe) return false;
      const part = document.createElement('div'), range = document.createElement('input'), value = document.createElement('p'), first = wi.describe();
      if (this.roomy()) { el.querySelectorAll('.wi-controls, .wi-chips').forEach(box => { box.inert = false; }); return true; }   // (round 244: a tablet upright plays the what-if on its miniature, whose controls are finger-sized there: no copy of them in the words)
      if (phoneSlideView.lifted !== scene) el.querySelectorAll('.wi-controls, .wi-chips').forEach(box => { box.inert = true; });   // (the miniature's controls are 9 to 21 px: out of reach of Tab and fingers while the words have the finger-sized ones, and a tap on them opens the slide full screen; never while the slide is lifted into the full-screen view, where its own controls are the finger's)
      part.className = 'phone-whatif';
      value.className = 'phone-whatif-value';
      value.setAttribute('aria-hidden', 'true');   // (the slider says its value itself)
      range.type = 'range';
      ['min', 'max', 'step', 'value'].forEach(name => { range[name] = first[name]; });
      range.setAttribute('aria-label', first.label);
      const show = () => { const now = wi.describe(); range.setAttribute('aria-valuetext', now.text); range.style.setProperty('--wi-fill', (Number(now.max) > Number(now.min) ? (Number(now.value) - Number(now.min)) / (Number(now.max) - Number(now.min)) * 100 : 0) + '%'); value.textContent = labelledValue(now.label, now.text, numberLanguage()); };
      show();
      let touch = false, finger = null, chipRow = null, pointer = null;   // (a finger is pulled to the presets (a magnet, with the preset's name over it), ticks and pops the preset it lands on; a mouse and the keys move place by place; round 247: only the first pointer moves it)
      range.addEventListener('pointerdown', event => { if (pointer !== null && pointer !== event.pointerId) return; pointer = event.pointerId; this.wiHeld = true; touch = event.pointerType === 'touch'; finger = touch ? { clientX: event.clientX, clientY: event.clientY } : null; wi.landed = Number(range.value); wi.held = null; });
      range.addEventListener('pointermove', event => { if (touch && event.pointerId === pointer) finger = { clientX: event.clientX, clientY: event.clientY }; });
      range.addEventListener('touchstart', event => { if (event.touches.length > 1 && event.cancelable) event.preventDefault(); }, { passive: false });   // (a second finger on the slider never takes it: the browser's own drag stays with the first)
      const release = event => { if (event && event.pointerId !== pointer) return; pointer = null; this.wiHeld = false; touch = false; finger = null; wi.held = null; whatIfBubble(wi, range, null, ''); this.draw(); };   // (the words wait while the finger is on the slider: a redraw would take it from under the finger; a key change redraws at once)
      range.addEventListener('pointerup', release);
      range.addEventListener('pointercancel', release);
      range.addEventListener('lostpointercapture', release);   // (a finger's pointer always ends here, even off the slider: the next finger is never shut out)
      range.addEventListener('input', () => {
        if (touch && wi.snap) {
          const box = range.getBoundingClientRect(), position = finger ? whatIfTrackShare(finger.clientX - box.left, box.width, WHAT_IF_THUMB_PX) * wi.slider.count : Number(range.value);   // (the finger's own place, not rounded; round 247: the knob is the slide's, 30 px, css phone-view-2)
          const snapped = wi.snap(position, box.width);
          if (String(snapped) !== range.value) range.value = snapped;
          whatIfBubble(wi, range, finger, wi.held === null ? '' : wi.presetName(wi.held));
        }
        wi.set(range.value);
        const landed = touch && wi.land ? wi.land(range.value) : -1;
        if (landed >= 0 && chipRow && chipRow.children[landed]) whatIfPop(chipRow.children[landed]);
        show();
      });
      range.addEventListener('change', () => { if (this.wiHeld) return; release(); });
      range.addEventListener('keydown', event => { if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) event.stopPropagation(); });   // (these keys are the slider's, as on the slide: they never move the talk)
      part.append(value, range);
      this.box.querySelectorAll('.rv-table tbody tr').forEach(row => { if (row.firstElementChild && row.firstElementChild.textContent.trim() === first.label) row.remove(); });   // (the slider's own row of the table: its name and value are the line above the slider, said once)
      const chips = wi.presets();
      if (chips.length) {
        const row = chipRow = document.createElement('div');
        row.className = 'phone-whatif-chips';
        chips.forEach(chip => {
          const button = document.createElement('button');
          button.type = 'button';
          button.textContent = chip.text;
          button.setAttribute('aria-pressed', chip.on ? 'true' : 'false');
          button.addEventListener('click', () => chip.press());   // (the slide's preset: its numbers, then the words follow)
          button.addEventListener('keydown', event => { if (event.key === ' ' || event.key === 'Enter') event.stopPropagation(); });
          row.appendChild(button);
        });
        part.appendChild(row);
      }
      this.box.appendChild(part);
      return true;
    },
