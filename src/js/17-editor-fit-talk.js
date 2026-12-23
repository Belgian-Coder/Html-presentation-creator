//@ Section 17: fitTalk (round 252), "Fit my talk" from the status bar's time chip (or Fit my talk…): the talk's length with Stretch slide times to N min (round 256), a slider (50% to 100% of the talk) and the choices −5 min, −10 min and "Fit in N min"; aiShorter's plan (worked out, no model) drawn live as its line and its Now and After strip; Apply makes the talk version as one undo step (aiShorter.applyPlan), then Show me opens it in Talk versions.
//@ uses: showToast, aiShorter, aiShorterName, editor, editorRoutes, formatMinutesSeconds, countText, escapeHtml, ui, trapTab, runSafely, fitMinimum (from 10-timer, 03c-interface, 17-editor-ai-shorter, 17-editor-core-editor, 17-editor-routes, 03-helpers, 17-editor-core, 04-texts, 03c-interface)
//@ where: editor-only
  /* ---- Fit my talk (round 252) ----
     The time chip of the status bar ("≈ 14:20 of 15:00") opens a small window above it. The slider sets the length of a talk version from
     half the talk to all of it (in steps of 5 seconds); the choices set it at once. Every change draws aiShorter's plan again: the chapters
     marked "can be left out" first, then every slide left scaled. Nothing changes until Apply, which is one undo step; no slide is deleted. */

  /** The seconds of a talk version of `percent` % of `total` seconds, in steps of 5 seconds (never more than the talk). */
  function fitTalkSeconds(total, percent) { return Math.min(total, Math.max(0, Math.round((total * percent) / 100 / 5) * 5)); }
  /** The seconds a choice asks for: 'minus5' and 'minus10' (that many minutes shorter), 'limit' (the talk's limit `limit` minutes); 0 when it would be no shorter or under half the talk. */
  function fitTalkChoice(kind, total, limit) {
    const seconds = kind === 'limit' ? limit * 60 : total - (kind === 'minus10' ? 600 : 300);
    return seconds > 0 && seconds < total && seconds >= total / 2 ? seconds : 0;
  }
  /** Round 308: why a choice is greyed (fitTalkChoice gave 0), as an interface text key: the talk already fits the limit, or the choice would cut half the talk or more; '' when it can be pressed. */
  function fitTalkWhyOff(kind, total, limit) {
    if (fitTalkChoice(kind, total, limit)) return '';
    return kind === 'limit' && limit * 60 >= total ? 'fitTalk.offFits' : 'fitTalk.offHalf';
  }
  /** The words of a length with the chapters a plan leaves out: "10:00, 2 chapters left out" (the slider's aria-valuetext too). */
  function fitTalkValueText(seconds, cuts) {
    return ui(cuts ? (cuts === 1 ? 'fitTalk.valueOne' : 'fitTalk.valueMany') : 'fitTalk.valueNone', { time: formatMinutesSeconds(seconds), count: cuts });
  }

  const fitTalk = {
    box: null, chip: null, chapters: [], total: 0, limit: 0, target: 0, plan: null, made: null,
    /** True while the window is open. */
    isOpen() { return !!this.box && this.box.isConnected; },
    /** Opens the window above `chip` (the status bar's time chip), at the whole talk; the keyboard goes to the slider (`toLength`, Fit my talk…: to the length field). */
    open(chip, toLength) {
      if (this.isOpen()) { this.close(true); return; }
      this.chip = chip || editor.element.querySelector('.status-time');
      this.chapters = aiShorter.chapters();
      this.total = this.chapters.reduce((all, chapter) => all + chapter.slides.reduce((sum, slide) => sum + slide.seconds, 0), 0);
      this.limit = parseInt(editor.model.getElementById('deck').getAttribute('data-talk-minutes'), 10) || 0;
      this.made = null;
      const box = this.box = document.createElement('div');
      box.className = 'fit-talk';
      box.lang = 'en';
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      box.setAttribute('aria-labelledby', 'fitTalkTitle');
      const choice = (kind, label, name) => '<button type="button" data-fit-choice="' + kind + '" aria-label="' + escapeHtml(name) + '">' + escapeHtml(label) + '</button>';
      box.innerHTML = '<h3 class="fit-talk-title" id="fitTalkTitle">' + escapeHtml(ui('fitTalk.title')) + '</h3>' +
        '<p class="fit-talk-now">' + escapeHtml(ui(!this.limit ? 'fitTalk.nowNoLimit' : this.total && this.total <= this.limit * 60 ? 'fitTalk.nowFits' : 'fitTalk.now', { total: formatMinutesSeconds(this.total), limit: this.limit + ':00' })) + '</p>' +
        '<div class="fit-talk-length"><label><span>' + escapeHtml(ui('fitTalk.length')) + '</span><input type="number" min="1" max="600" step="1" inputmode="numeric" value="' + (this.limit || Math.max(1, Math.round(this.total / 60)) || 10) + '"><span>' + escapeHtml(ui('notesStart.minutes')) + '</span></label><button type="button" data-fit-spread></button></div>' +
        (this.total ? '<label class="fit-talk-slider"><span>' + escapeHtml(ui('fitTalk.slider')) + '</span><input type="range" min="50" max="100" step="1" value="100"><output class="fit-talk-value" aria-hidden="true"></output></label>' +
          '<div class="fit-talk-choices" role="group" aria-label="' + escapeHtml(ui('fitTalk.choices')) + '">' + choice('minus5', ui('fitTalk.minus', { minutes: 5 }), ui('fitTalk.minusName', { minutes: 5 })) + choice('minus10', ui('fitTalk.minus', { minutes: 10 }), ui('fitTalk.minusName', { minutes: 10 })) +
          (this.limit ? choice('limit', ui('fitTalk.fitIn', { minutes: this.limit }), ui('fitTalk.fitIn', { minutes: this.limit })) : '') + '</div><p class="editor-note fit-talk-why" hidden></p>' +
          '<div class="fit-talk-plan ai-shorter"></div>' : '<p class="editor-note">' + escapeHtml(ui('ai.shorterNoTimes')) + '</p>') +
        '<p class="sr-only fit-talk-said" role="status"></p>' +
        '<div class="fit-talk-buttons"><button type="button" class="is-primary" data-fit-apply hidden></button><button type="button" data-fit-show hidden></button>' +
        '<button type="button" data-fit-more>' + escapeHtml(ui('fitTalk.more')) + '</button><button type="button" data-fit-close>' + escapeHtml(ui('fitTalk.close')) + '</button></div>';
      editor.element.appendChild(box);
      box.addEventListener('input', event => { if (event.target.matches('input[type="range"]')) this.set(fitTalkSeconds(this.total, Number(event.target.value)), true); else if (event.target.matches('.fit-talk-length input')) this.drawSpread(); });
      this.drawSpread();
      box.addEventListener('click', event => runSafely('fit my talk', () => this.onClick(event)));
      box.addEventListener('keydown', event => this.onKey(event));
      this.outside = event => { if (this.isOpen() && !box.contains(event.target) && !(this.chip && this.chip.contains(event.target))) this.close(false); };
      document.addEventListener('pointerdown', this.outside, true);
      this.onResize = () => { if (this.isOpen()) this.place(); };   // (final review: a turned tablet or a resized window keeps it above the chip, on the screen)
      window.addEventListener('resize', this.onResize);
      this.place();
      this.set(this.total, false);
      ((toLength && box.querySelector('.fit-talk-length input')) || box.querySelector('input[type="range"]') || box.querySelector('[data-fit-close]')).focus({ preventScroll: true });
    },
    /** Puts the window above the chip, inside the screen. */
    place() {
      const box = this.box, chip = this.chip && this.chip.isConnected ? this.chip.getBoundingClientRect() : null;
      const width = Math.min(454, window.innerWidth - 16);
      box.style.width = width + 'px';
      box.style.left = Math.max(8, Math.min(window.innerWidth - width - 8, chip ? chip.left + chip.width / 2 - width / 2 : 8)) + 'px';
      box.style.bottom = (chip ? Math.max(8, window.innerHeight - chip.top + 8) : 48) + 'px';
    },
    /** Closes the window; `back`: the keyboard goes back to the chip. */
    close(back) {
      if (this.outside) document.removeEventListener('pointerdown', this.outside, true);
      this.outside = null;
      if (this.onResize) window.removeEventListener('resize', this.onResize);
      this.onResize = null;
      if (this.box) this.box.remove();
      this.box = null;
      this.plan = null;
      if (back && this.chip && this.chip.isConnected) this.chip.focus({ preventScroll: true });
    },
    /** Esc closes, Tab stays inside; the editor's own keys (the slide's arrows, Delete) never get a key pressed here, but Ctrl and ⌘ keys (save, undo) do. */
    onKey(event) {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); this.close(true); return; }
      if (event.key === 'Tab') { trapTab(this.box, event); event.stopPropagation(); return; }
      if (event.key === 'Enter' && event.target.matches('.fit-talk-length input')) { event.preventDefault(); event.stopPropagation(); this.spread(this.askedMinutes()); return; }   // (Enter in the length: Spread)
      if (!event.ctrlKey && !event.metaKey) event.stopPropagation();
      else if (/^[zy]$/i.test(event.key)) setTimeout(() => runSafely('fit my talk', () => this.afterUndo()));   // (Ctrl+Z, Ctrl+Y, ⌘⇧Z: the editor's undo runs first)
    },
    /** After Undo or Redo pressed in the window: when the version Apply made was taken back, Show me goes and the plan (with Apply) is drawn again. */
    afterUndo() {
      if (!this.isOpen() || !this.made || editor.history.includes(this.madeStep)) return;
      const onShow = document.activeElement === this.box.querySelector('[data-fit-show]');
      this.set(this.target, false);
      this.box.querySelector('.fit-talk-said').textContent = '';
      if (onShow) (this.box.querySelector('[data-fit-apply]:not([hidden])') || this.box.querySelector('input[type="range"]')).focus({ preventScroll: true });   // (Show me went: the keyboard goes to Apply)
    },
    /** A press in the window: a choice, Apply, Show me, More options, Close. */
    onClick(event) {
      const button = event.target.closest('button');
      if (!button || button.disabled) return;
      if (button.dataset.fitChoice) { const seconds = fitTalkChoice(button.dataset.fitChoice, this.total, this.limit); if (seconds) this.set(seconds, false); }
      else if (button.hasAttribute('data-fit-apply')) this.apply();
      else if (button.hasAttribute('data-fit-spread')) this.spread(this.askedMinutes());
      else if (button.hasAttribute('data-fit-show')) { const id = this.made; this.close(false); aiShorter.show(id); }
      else if (button.hasAttribute('data-fit-more')) { this.close(false); editorRoutes.open(true); editorRoutes.fit.shown = true; editorRoutes.render(); }   // (Talk versions with Fit my talk proposed, as the chip did before)
      else if (button.hasAttribute('data-fit-close')) this.close(true);
    },
    /** Sets the length of the version to `seconds` and draws the plan (`fromSlider`: the slider is where it is; else it moves there). */
    set(seconds, fromSlider) {
      const box = this.box;
      if (!box || !this.total) { if (box) this.drawButtons(); return; }
      this.target = seconds;
      this.made = null;
      const plan = seconds < this.total ? aiShorter.planFor(seconds, this.chapters) : null;   // (round 255: a version of this length keeps its own slides)
      this.plan = plan && plan.exact ? plan : null;
      const slider = box.querySelector('input[type="range"]'), cuts = this.plan ? this.plan.cuts.length : 0, words = fitTalkValueText(seconds, cuts);
      if (!fromSlider) slider.value = String(Math.round((seconds / this.total) * 100));
      slider.setAttribute('aria-valuetext', words);
      box.querySelector('.fit-talk-value').textContent = words;
      const why = new Map();   // (round 308: a greyed choice says why, in its tooltip and in one line under the choices)
      box.querySelectorAll('[data-fit-choice]').forEach(button => {
        const wanted = fitTalkChoice(button.dataset.fitChoice, this.total, this.limit), off = fitTalkWhyOff(button.dataset.fitChoice, this.total, this.limit);
        button.disabled = !wanted;
        button.setAttribute('aria-pressed', String(!!wanted && wanted === seconds));
        const reason = off ? ui(off, { minutes: this.limit }) : '';
        if (reason) { button.title = reason; why.set(reason, (why.get(reason) || []).concat(button.textContent)); } else button.removeAttribute('title');
      });
      const note = box.querySelector('.fit-talk-why');
      note.textContent = [...why].map(([reason, labels]) => ui('fitTalk.offNote', { choices: labels.join(', '), reason })).join(' ');
      note.hidden = !why.size;
      const part = box.querySelector('.fit-talk-plan');
      if (this.plan) part.innerHTML = aiShorter.planHtml(this.plan, this.chapters);
      else part.innerHTML = '<p class="editor-note">' + escapeHtml(seconds >= this.total ? ui('fitTalk.whole') : ui('ai.shorterTooShort', { total: formatMinutesSeconds(this.total), target: formatMinutesSeconds(seconds), count: this.chapters.reduce((all, chapter) => all + chapter.slides.length, 0) })) + '</p>';
      if (this.plan) part.insertAdjacentHTML('beforeend', '<p class="editor-note">' + escapeHtml(ui(this.plan.version ? 'ai.shorterVersionKeeps' : 'ai.shorterNote', { name: this.nameFor(seconds), count: this.plan.kept.length })) + '</p>');
      this.drawButtons();
    },
    /** The minutes typed in the length field (0 when none). */
    askedMinutes() { const field = this.box && this.box.querySelector('.fit-talk-length input'); return Math.min(600, Math.max(0, Math.round(parseFloat(field && field.value) || 0))); },
    /** True when Stretch to `minutes` would change something: the talk's length or a slide's planned time. */
    spreadChanges(minutes) {
      const scenes = editor.modelScenes(), times = editor.fittedTimes(scenes, minutes);
      return minutes !== this.limit || scenes.some(scene => { const seconds = times[scene.getAttribute('data-name')]; return seconds !== undefined && scene.getAttribute('data-estimate') !== String(seconds); });
    },
    /** The Stretch button says the minutes typed; off without them and when it would change nothing (its tooltip says so). */
    drawSpread() {
      const button = this.box.querySelector('[data-fit-spread]'), minutes = this.askedMinutes(), field = this.box.querySelector('.fit-talk-length input');
      if (field && Number(field.value) > 600) field.value = '600';   // (E3, round 257: the box shows what the button says)
      button.textContent = ui('fitTalk.spread', { minutes: minutes || '…' });
      const same = minutes > 0 && !this.spreadChanges(minutes);
      button.disabled = !minutes || same;
      if (same) button.title = ui('fitTalk.spreadSame', { minutes }); else button.removeAttribute('title');
    },
    /** Set length (round 256): the talk's length becomes `minutes` and every presented slide's planned time is scaled to fill it, ONE undo step; the window closes with a message. */
    spread(minutes) {
      if (!minutes) return;
      const scenes = editor.modelScenes(), times = editor.fittedTimes(scenes, minutes);
      editor.settingsEdit(ui('fitTalk.spreadHistory', { minutes }), () => {
        editor.setTalkAttribute(minutes);
        scenes.forEach(scene => { const seconds = times[scene.getAttribute('data-name')]; if (seconds !== undefined && scene.getAttribute('data-estimate') !== String(seconds)) { scene.setAttribute('data-estimate', String(seconds)); editor.changedNodes.add(scene); } });
      });
      storage.write(CONFIG.storageKeys.talkMinutes, null);   // (an older length kept by Settings must not come back with a restored draft)
      editor.forgetBrowserTimes(Object.keys(times));
      this.close(false);
      const least = fitMinimum(editor.fitSlides(scenes));   // (E3: 5 s a slide is the least; a shorter length cannot be reached, and the message says so)
      showToast(least.shortest > minutes * 60 ? ui('fitTalk.spreadShort', { minutes, shortest: formatMinutesSeconds(least.shortest) }) : ui('fitTalk.spreadDone', { minutes }));
      const chip = editor.element.querySelector('.status-time:not([hidden])');
      if (chip) chip.focus({ preventScroll: true });
    },
    /** The name of the version of `seconds`: the one of that length, else a new name ("10 min"). */
    nameFor(seconds) { const version = aiShorter.versionOf(seconds); return version ? version.name : aiShorterName(seconds); },
    /** Apply (with the version's name; off without a plan) or, once made, Show me. */
    drawButtons() {
      const box = this.box, apply = box.querySelector('[data-fit-apply]'), show = box.querySelector('[data-fit-show]');
      apply.hidden = !!this.made || !this.plan;
      if (this.plan && !this.made) apply.textContent = ui(aiShorter.versionOf(this.target) ? 'ai.shorterUpdate' : 'ai.shorterApply', { name: this.nameFor(this.target) });
      show.hidden = !this.made;
    },
    /** Apply: the talk version of the plan (one undo step, no slide deleted); the window says so and the keyboard goes to Show me. */
    apply() {
      if (!this.plan) return;
      const plan = this.plan, version = aiShorter.applyPlan(plan, 'fitTalk.history');
      this.made = version.id;
      this.madeStep = editor.history[editor.history.length - 1];   // (its undo step: Ctrl+Z in the window takes it back, afterUndo)
      const show = this.box.querySelector('[data-fit-show]');
      show.textContent = ui('ai.shorterShow', { name: version.name });
      this.drawButtons();
      show.focus({ preventScroll: true });
      this.box.querySelector('.fit-talk-said').textContent = ui('ai.shorterMade', { name: version.name, count: plan.kept.length, time: formatMinutesSeconds(plan.target) });
    },
  };
