//@ Section 16c (part 2b): phoneView result card after an answer: takeCard to takeAdd, and the slide postcard (takePicture, postcardDraw).
//@ inside: const phoneView = { ... } (from 16c-phone-play)
//@ uses: phoneView, ui, announce, markInterface, audienceNotebook, narratedLesson, currentScene, qrEncoder, titleOf, downloadFile, showToast, deck (from 16c-phone-view and earlier parts, 03c-interface, 16c-notebook, 16, 02-state)
//@ where: shared
    /** The card under a poll or quiz after this device answered (round 260, "Take this slide with you"): the answer, the room's split or right or not, and one Add to My notes. Run-time only, never saved; the lying screen's strip has none. */
    takeCard(list, scene, kind) {
      const hadFocus = !!list.querySelector('.phone-take-add:focus');   // (round 260: a vote that repaints the card keeps the keyboard on Add to My notes)
      list.querySelectorAll('.phone-take').forEach(card => card.remove());
      if (!list.closest('.phone-text')) return;
      const name = scene.dataset.name, lines = [];
      let answer = '', result = '', split = [];
      if (kind === 'poll') {
        const button = list.querySelector('.phone-vote[aria-pressed="true"]');
        if (!button) return;
        answer = button.dataset.label;
        const share = button.querySelector('.phone-pct');
        result = share ? ui('phone.takeRoom', { percent: share.textContent }) : '';   // (round 262: no result line until the room's split is known)
        if (share) split = [...list.querySelectorAll('.phone-vote')].map(vote => ({ label: vote.dataset.label || '', percent: parseFloat((vote.querySelector('.phone-pct') || {}).textContent) || 0, mine: vote === button }));
      } else {
        const own = list.querySelector('.phone-choice.is-picked'), right = list.querySelector('.phone-choice[data-index="' + this.quizRightIndex(scene) + '"]');
        if (!own) return;
        answer = phoneChoiceLine(own.dataset.letter, own.dataset.words);
        result = phoneQuizResultText(own === right, !!right && right.classList.contains('is-right'), right ? phoneChoiceLine(right.dataset.letter, right.dataset.words) : '');
      }
      lines.push(ui('phone.takeAnswer', { answer }));
      if (result) lines.push(result);
      const card = document.createElement('div');
      card.className = 'phone-take';
      markInterface(card);   // (English, in the words of a slide in its own language)
      card.dataset.question = (list.querySelector('.phone-quiz-question') ? list.querySelector('.phone-quiz-question').textContent : audienceNotebook.headingOf(name)).trim();
      card.dataset.answer = answer;
      card.dataset.result = result;
      card.dataset.split = JSON.stringify(split);
      lines.forEach(text => { const line = document.createElement('p'); line.textContent = text; card.appendChild(line); });
      const actions = document.createElement('div'), save = document.createElement('button');
      actions.className = 'phone-take-actions';
      if (audienceNotebook.available()) {
        const added = this.taken && this.taken.has(name + ':' + answer), add = document.createElement('button');
        add.type = 'button';
        add.className = 'phone-take-add';
        add.setAttribute('aria-disabled', String(!!added));
        add.textContent = ui(added ? 'phone.takeAdded' : 'phone.takeAdd');
        actions.appendChild(add);
      }
      save.type = 'button';
      save.className = 'phone-take-save';
      save.textContent = ui('phone.takePicture');
      actions.appendChild(save);
      card.appendChild(actions);
      list.appendChild(card);
      if (hadFocus && card.querySelector('.phone-take-add')) card.querySelector('.phone-take-add').focus({ preventScroll: true });
    },
    /** The index of the right card of a quiz slide. */
    quizRightIndex(scene) { const quiz = narratedLesson.quizOf(scene); return quiz ? quiz.rightIndex : -1; },
    /** A tap on Add to My notes: the question, this device's answer and the result, with the link to the slide, go to the notebook's note of this slide (below the words already there). */
    takeAdd(button) {
      const card = button.closest('.phone-take'), scene = currentScene(), spot = audienceNotebook.spot();
      if (!card || !scene || !spot || button.getAttribute('aria-disabled') === 'true') return;
      const text = [ui('phone.takeQ', { text: card.dataset.question }), ui('phone.takeA', { text: card.dataset.answer + (card.dataset.result ? ' (' + card.dataset.result + ')' : '') }), audienceNotebook.link({ name: scene.dataset.name })].join('\n');
      const old = audienceNotebook.find(audienceNotebook.items(), spot);
      audienceNotebook.change(spot, { note: (old && old.note.trim() ? old.note.trim() + '\n\n' : '') + text });
      this.taken = this.taken || new Set();   // (run-time only: the card says Added until the page is left)
      this.taken.add(scene.dataset.name + ':' + card.dataset.answer);
      button.setAttribute('aria-disabled', 'true');
      button.textContent = ui('phone.takeAdded');
      announce(ui('phone.takeAdded'), true);
    },
    /** The slide postcard (round 262): the slide's title, this device's answer, the room's split once known and a QR code of the slide's #link, as one picture; shared as a file where the phone allows it, else saved. Run-time only, offline. */
    takePicture(button) {
      const card = button.closest('.phone-take'), scene = currentScene();
      if (!card || !scene) return;
      const link = this.slideLink(scene.dataset.name), data = { title: titleOf(scene), answer: card.dataset.answer, result: card.dataset.result, split: JSON.parse(card.dataset.split || '[]'), link, look: getComputedStyle(this.box) };
      const height = this.postcardDraw(document.createElement('canvas').getContext('2d'), data, true), canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = height;
      this.postcardDraw(canvas.getContext('2d'), data, false);
      const fileName = 'slide-' + scene.dataset.name + '.png', fail = () => showToast(ui('phone.takePictureFailed'));
      canvas.toBlob(blob => {
        if (!blob) { fail(); return; }
        const file = new File([blob], fileName, { type: 'image/png' });
        if (navigator.canShare && navigator.share && navigator.canShare({ files: [file] })) navigator.share({ files: [file], title: data.title }).catch(error => { if (error && error.name === 'AbortError') return; downloadFile(fileName, blob, 'image/png'); this.pictureSaved(button); });
        else { downloadFile(fileName, blob, 'image/png'); this.pictureSaved(button); }
      }, 'image/png');
    },
    /** Says "Picture saved." on the Save as picture button itself for a moment (a toast would lie over the button) and to a screen reader. */
    pictureSaved(button) {
      const old = button.dataset.pictureLabel || button.textContent;
      button.dataset.pictureLabel = old;
      button.textContent = ui('phone.takePictureMade');
      announce(ui('phone.takePictureMade'), true);
      setTimeout(() => { if (button.isConnected && button.textContent === ui('phone.takePictureMade')) { button.textContent = old; delete button.dataset.pictureLabel; } }, 2500);
    },
    /** Draws the postcard on a 1080 px wide canvas and returns its height; `dry` only measures. */
    postcardDraw(ctx, data, dry) {
      const W = 1080, P = 72, look = data.look, pick = (name, fallback) => look.getPropertyValue(name).trim() || fallback;
      const surface = pick('--color-surface', '#ffffff'), text = pick('--color-text', '#111111'), muted = pick('--color-text-muted', '#555555'), accent = pick('--color-accent', '#2563eb'), line = pick('--color-line', '#cccccc');
      const family = look.fontFamily || 'system-ui, sans-serif';
      const wrap = (words, width, max) => {   // the words in lines no wider than `width`, at most `max` lines (the last ends with …)
        const out = [];
        let row = '';
        String(words).split(/\s+/).filter(Boolean).forEach(word => { const next = row ? row + ' ' + word : word; if (row && ctx.measureText(next).width > width) { out.push(row); row = word; } else row = next; });
        if (row) out.push(row);
        if (out.length > max) { out.length = max; out[max - 1] = out[max - 1].replace(/\s*\S*$/, '') + '\u2026'; }
        return out;
      };
      let y = 0;
      const block = (words, size, weight, color, max, gap) => {
        ctx.font = weight + ' ' + size + 'px ' + family;
        ctx.fillStyle = color;
        wrap(words, W - P * 2, max).forEach(row => { y += size * 1.25; if (!dry) ctx.fillText(row, P, y); });
        y += gap;
      };
      if (!dry) { ctx.fillStyle = surface; ctx.fillRect(0, 0, W, 6000); ctx.fillStyle = accent; ctx.fillRect(0, 0, W, 16); }
      ctx.textBaseline = 'alphabetic';
      y = 40;
      block(data.title, 64, 700, text, 3, 36);
      block(ui('phone.postcardAnswer'), 30, 600, muted, 1, 6);
      block(data.answer, 52, 700, accent, 3, 16);
      if (data.result) block(data.result, 36, 500, text, 2, 20);
      if (data.split.length) {
        y += 8;
        data.split.slice(0, 6).forEach(row => {
          ctx.font = (row.mine ? 700 : 500) + ' 30px ' + family;
          if (!dry) { ctx.fillStyle = text; ctx.fillText(wrap(row.label, W - P * 2 - 120, 1)[0] || '', P, y + 30); ctx.textAlign = 'right'; ctx.fillText(Math.round(row.percent) + '%', W - P, y + 30); ctx.textAlign = 'left'; }
          y += 44;
          if (!dry) { ctx.fillStyle = line; ctx.fillRect(P, y, W - P * 2, 18); ctx.fillStyle = row.mine ? accent : muted; ctx.fillRect(P, y, (W - P * 2) * Math.min(100, row.percent) / 100, 18); }
          y += 18 + 22;
        });
      }
      y += 16;
      const modules = /^https?:/i.test(data.link) ? qrEncoder.encode(data.link) : null, cell = modules ? Math.floor(300 / (modules.length + 8)) : 0, box = cell * (modules ? modules.length + 8 : 0);
      if (modules && !dry) {
        ctx.fillStyle = '#fff';
        ctx.fillRect(W - P - box, y, box, box);
        ctx.fillStyle = '#000';
        modules.forEach((row, r) => row.forEach((dark, c) => { if (dark) ctx.fillRect(W - P - box + (c + 4) * cell, y + (r + 4) * cell, cell, cell); }));
      }
      ctx.font = '500 30px ' + family;
      ctx.fillStyle = muted;
      const hint = modules ? wrap(ui('phone.postcardOpen'), W - P * 2 - box - 40, 3) : [], start = y + 56;
      hint.forEach((row, index) => { if (!dry) ctx.fillText(row, P, start + index * 40); });
      y += Math.max(box, 56 + hint.length * 40) + P;
      return Math.ceil(y);
    },
