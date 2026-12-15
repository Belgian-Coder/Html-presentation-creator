//@ Section 16c (part 2b): phoneView result card after an answer: takeCard to takeAdd.
//@ inside: const phoneView = { ... } (from 16c-phone-play)
//@ uses: phoneView, ui, announce, markInterface, audienceNotebook, narratedLesson, currentScene (from 16c-phone-view and earlier parts, 03c-interface, 16c-notebook, 16, 02-state)
//@ where: shared
    /** The card under a poll or quiz after this device answered (round 260, "Take this slide with you"): the answer, the room's split or right or not, and one Add to My notes. Run-time only, never saved; the lying screen's strip has none. */
    takeCard(list, scene, kind) {
      const hadFocus = !!list.querySelector('.phone-take-add:focus');   // (round 260: a vote that repaints the card keeps the keyboard on Add to My notes)
      list.querySelectorAll('.phone-take').forEach(card => card.remove());
      if (!list.closest('.phone-text')) return;
      const name = scene.dataset.name, lines = [];
      let answer = '', result = '';
      if (kind === 'poll') {
        const button = list.querySelector('.phone-vote[aria-pressed="true"]');
        if (!button) return;
        answer = button.dataset.label;
        const share = button.querySelector('.phone-pct');
        result = share ? ui('phone.takeRoom', { percent: share.textContent }) : ui('phone.takeRoomLater');
      } else {
        const own = list.querySelector('.phone-choice.is-picked'), right = list.querySelector('.phone-choice[data-index="' + this.quizRightIndex(scene) + '"]');
        if (!own) return;
        answer = (own.dataset.letter + ' ' + own.dataset.words).trim();
        result = own === right ? ui('phone.quizCorrect') : !right || !right.classList.contains('is-right') ? ui('phone.quizNot') : ui('phone.takeRightIs', { answer: right ? (right.dataset.letter + ' ' + right.dataset.words).trim() : '' });
      }
      lines.push(ui('phone.takeAnswer', { answer }), result);
      const card = document.createElement('div');
      card.className = 'phone-take';
      markInterface(card);   // (English, in the words of a slide in its own language)
      card.dataset.question = (list.querySelector('.phone-quiz-question') ? list.querySelector('.phone-quiz-question').textContent : audienceNotebook.headingOf(name)).trim();
      card.dataset.answer = answer;
      card.dataset.result = result;
      lines.forEach(text => { const line = document.createElement('p'); line.textContent = text; card.appendChild(line); });
      if (audienceNotebook.available()) {
        const added = this.taken && this.taken.has(name + ':' + answer), add = document.createElement('button');
        add.type = 'button';
        add.className = 'phone-take-add';
        add.setAttribute('aria-disabled', String(!!added));
        add.textContent = ui(added ? 'phone.takeAdded' : 'phone.takeAdd');
        card.appendChild(add);
      }
      list.appendChild(card);
      if (hadFocus && card.querySelector('.phone-take-add')) card.querySelector('.phone-take-add').focus({ preventScroll: true });
    },
    /** The index of the right card of a quiz slide. */
    quizRightIndex(scene) { const quiz = narratedLesson.quizOf(scene); return quiz ? quiz.rightIndex : -1; },
    /** A tap on Add to My notes: the question, this device's answer and the result, with the link to the slide, go to the notebook's note of this slide (below the words already there). */
    takeAdd(button) {
      const card = button.closest('.phone-take'), scene = currentScene(), spot = audienceNotebook.spot();
      if (!card || !scene || !spot || button.getAttribute('aria-disabled') === 'true') return;
      const text = [ui('phone.takeQ', { text: card.dataset.question }), ui('phone.takeA', { text: card.dataset.answer + ' (' + card.dataset.result + ')' }), audienceNotebook.link({ name: scene.dataset.name })].join('\n');
      const old = audienceNotebook.find(audienceNotebook.items(), spot);
      audienceNotebook.change(spot, { note: (old && old.note.trim() ? old.note.trim() + '\n\n' : '') + text });
      this.taken = this.taken || new Set();   // (run-time only: the card says Added until the page is left)
      this.taken.add(scene.dataset.name + ':' + card.dataset.answer);
      button.setAttribute('aria-disabled', 'true');
      button.textContent = ui('phone.takeAdded');
      announce(ui('phone.takeAdded'), true);
    },
