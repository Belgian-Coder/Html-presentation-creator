//@ Section 20e: editorReady, Present ▾ › Ready to present…: Check my slides, its safe fixes in one undo step, what is left for the author, the talk length and a play from the first slide.
//@ uses: editor, editorTools, editorCanvas, editorCommands, fitTalk, ui, uiIcon, escapeHtml, countText, showToast, runSafely, formatMinutesSeconds, fitMinimum (from 17-editor-core-editor, 19-tools-check-result, 18-editor-canvas, 20c-commands-menus, 17-editor-fit-talk, 04-texts, 03b-icons, 03-helpers, 17-editor-core, 03c-interface)
//@ where: editor-only
  /* ---- Ready to present ----
     One window for a first-time author: it runs Check my slides, applies only the safe fixes (example texts left, empty texts and rows) as ONE undo step, lists what only the
     author can do (a picture described by its file name, a text too small ...) with a button to the place, offers to spread the times over the talk length and a short
     preview play. It ends with "Your talk is ready", or says what is left. It reuses Check my slides, Fit my talk and Play; nothing here finds or fixes anything of its own. */
  const READY_PROBLEMS = ['route', 'negative', 'total', 'fit', 'contrast', 'alt', 'big', 'words', 'link', 'qr', 'video', 'advance', 'dupname', 'missing', 'empty', 'sample'];   // (the kinds of Check my slides that need the author)
  /** The words and numbers for a talk that fills little of its length ({ planned, minutes, left } as m:ss, or null when no length is set or the plan fills 80% or more of it); pure, unit-tested in tests/ai-265.test.mjs (round 265). */
  function readyUnderPlan(plannedSeconds, minutes) {
    const total = Math.round(Number(minutes) * 60), planned = Math.max(0, Math.round(Number(plannedSeconds) || 0));
    if (!(total > 0) || planned >= total * 0.8) return null;
    const clock = seconds => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
    return { planned: clock(planned), minutes: Number(minutes), left: clock(total - planned) };
  }
  const editorReady = {
    cleaned: null,   // what the safe fixes did this time: { samples, empty }
    /** Whether a slide has texts and every one is still an example word: an unfinished slide the clean-up must not empty. */
    isUnfinished(scene) {
      const texts = Array.from(scene.querySelectorAll('*')).filter(element => !element.children.length && !element.closest('.speaker-notes, svg, math, script, style, .quiz-correct') && element.textContent.trim());
      if (scene.querySelector('video, audio, iframe, canvas, .ink-kept, [data-drawing], img[data-asset]:not([data-sample])')) return false;   // (round 261: the author's own picture, video or drawing makes it a slide worth keeping)
      return texts.length > 0 && texts.every(element => element.closest('[data-sample]') || editorTools.isSampleText(element.textContent.trim(), true));
    },
    /** The slides that are still all example words (the shipped deck's own words are never matched). */
    unfinishedSlides() { return editor.modelScenes().filter(scene => this.isUnfinished(scene)); },
    /** Opens the window: the safe fixes run first (one undo step), then the window shows what is left. */
    open() {
      editorCanvas.finishTyping();
      this.cleaned = this.cleanUp();
      this.draw();
    },
    /** Applies Check my slides' Remove (example texts) and Remove (empty texts) to every slide that has them, as one undo step; the open slide stays open.
        A fix writes its slide back, so each pass takes one row of a slide and Check runs again (up to 4 passes: removing example words can leave new empty texts). */
    cleanUp() {
      const done = { samples: 0, empty: 0 }, back = editor.selected;
      const fixOf = group => (group.kind === 'sample' ? 'remove' : 'drop');
      const unfinished = new Set(this.unfinishedSlides());   // (left as they are: listed in the window with Go to and Delete unfinished slides)
      const wanted = () => editorTools.checkGroups(editorTools.deckFindings()).filter(group => group.scene && !unfinished.has(group.scene) && ['sample', 'empty'].includes(group.kind) && group.items.some(item => (item[3] || []).includes(fixOf(group)) && (group.kind !== 'sample' || editorTools.isSampleSafe(item[1]))));
      if (!wanted().length) return done;
      editor.asOneStep(ui('ready.history'), () => {
        for (let pass = 0; pass < 4; pass++) {
          const groups = wanted(), seen = new Set();
          if (!groups.length) break;
          groups.forEach(group => runSafely('ready: clean up', () => {
            const name = group.scene.getAttribute('data-name');
            if (seen.has(name) || !group.scene.isConnected) return;
            seen.add(name);
            const fix = fixOf(group), elements = group.items.filter(item => (item[3] || []).includes(fix) && item[1] && item[1].isConnected && (group.kind !== 'sample' || editorTools.isSampleSafe(item[1]))).map(item => item[1]);   // (a numbered place-holder in a real list stays: the window lists it)
            if (!elements.length) return;
            const targets = editorTools.canvasTwinsOf(group.scene, elements).filter(Boolean);
            const result = group.kind === 'sample' ? editorTools.removeSampleTexts(targets) : editorTools.dropEmptyTexts(targets);
            if (result) done[group.kind === 'sample' ? 'samples' : 'empty'] += group.kind === 'sample' ? result.removed + result.emptied : result.texts;
          }));
        }
      });
      if (back && back.isConnected) editor.select(back);
      return done;
    },
    /** What is left, from a new Check: the groups that need the author (the talk length is its own step). */
    leftOver() {
      const groups = editorTools.checkGroups(editorTools.deckFindings());
      editorTools.checkTargets = groups;
      return { groups, problems: groups.map((group, index) => ({ group, index })).filter(entry => READY_PROBLEMS.includes(entry.group.kind)), late: groups.some(group => group.kind === 'time') };
    },
    /** Draws the window from a fresh Check (also after the times were spread). */
    draw() {
      const { groups: all, problems: found, late } = this.leftOver(), unfinished = this.unfinishedSlides(), problems = found.filter(({ group }) => !(group.scene && unfinished.includes(group.scene) && ['sample', 'empty'].includes(group.kind))), deckElement = editor.model.getElementById('deck'), minutes = parseFloat(deckElement.getAttribute('data-talk-minutes')) || 0;
      const tooShort = late && minutes > 0 && fitMinimum(editor.fitSlides(editor.modelScenes())).shortest > minutes * 60, ready = !problems.length && !unfinished.length && !late, said = this.cleaned || { samples: 0, empty: 0 }, notes = ready ? all.filter(group => !READY_PROBLEMS.includes(group.kind) && group.kind !== 'time').length : 0;   // (notes: what Check my slides still lists that needs no fix to be ready)
      const dialog = editor.openDialog(ui('ready.title'), { icon: 'check', done: true, short: true }), grid = dialog.querySelector('.editor-template-grid');
      const closer = dialog.querySelector('[data-action="close-dialog"]');
      closer.classList.toggle('is-primary', !ready);
      closer.setAttribute('data-ui', ready ? 'editor.done' : 'ready.notYet'); closer.textContent = ui(ready ? 'editor.done' : 'ready.notYet');   // (round 273: "Done" only when nothing is left)   // (round 266: when the talk is ready, Play is the one main button; Done is the plain one)
      grid.innerHTML = '';
      const cleaned = [said.samples ? countText(said.samples, 'ready.cleanedSampleOne', 'ready.cleanedSamples') : '', said.empty ? countText(said.empty, 'ready.cleanedEmptyOne', 'ready.cleanedEmpty') : ''].filter(Boolean).join(' ');
      const unfinishedRows = unfinished.slice(0, 6).map(scene => '<li><span><b>' + escapeHtml(editorTools.checkSlideName(scene)) + '</b> ' + escapeHtml(ui('ready.unfinished')) + '</span> <button type="button" data-ready-open="' + escapeHtml(scene.getAttribute('data-name')) + '">' + escapeHtml(ui('editor.checkGo')) + '</button></li>').join('');
      const unfinishedMore = unfinished.length > 6 ? '<p class="editor-note">' + escapeHtml(ui('ready.more', { count: unfinished.length - 6 })) + '</p>' : '';
      const rows = problems.slice(0, 6).map(({ group, index }) => '<li><span>' + (group.scene ? '<b>' + escapeHtml(editorTools.checkSlideName(group.scene)) + '</b> ' : '') + escapeHtml(editorTools.checkGroupText(group)) + '</span>' + (group.scene ? ' <button type="button" data-ready-go="' + index + '" data-ready-fix="' + (group.kind === 'alt' ? 'alt' : '') + '">' + escapeHtml(ui(group.kind === 'alt' ? 'editor.pictureDescribe' : 'editor.checkGo')) + '</button>' : '') + '</li>').join('');
      const more = problems.length > 6 ? '<p class="editor-note">' + escapeHtml(ui('ready.more', { count: problems.length - 6 })) + '</p>' : '';
      const under = !late && !tooShort ? readyUnderPlan(editor.fitSlides(editor.modelScenes()).reduce((sum, slide) => sum + slide.seconds, 0), minutes) : null;   // (round 265: 0:30 planned is not "fits 10 minutes")
      const timeLine = !ready && !late && !tooShort ? '' : under ? '<p class="editor-note">' + escapeHtml(ui('ready.timeUnder', under)) + '</p>' : tooShort ? '<p>' + escapeHtml(ui('ready.tooShort', { minutes, shortest: formatMinutesSeconds(fitMinimum(editor.fitSlides(editor.modelScenes())).shortest) })) + '</p>' : late ? '<p>' + escapeHtml(ui('ready.late', { minutes })) + '</p>' : '<p class="editor-note">' + escapeHtml(minutes ? ui('ready.timeFits', { minutes }) : ui('ready.noLength')) + '</p>';
      grid.innerHTML = '<div class="editor-ready" style="grid-column:1 / -1">' +
        '<p class="editor-ready-summary ' + (ready ? 'is-good' : 'is-warn') + '" role="status" tabindex="-1"><b>' + escapeHtml(ready ? (notes ? countText(notes, 'ready.doneNoteOne', 'ready.doneNotes') : ui('ready.done')) : countText(problems.length + unfinished.length + (late ? 1 : 0), 'ready.leftOne', 'ready.left')) + '</b></p>' + (notes ? '<p class="editor-ready-links"><button type="button" data-ready="notes">' + escapeHtml(ui('ready.seeNotes')) + '</button></p>' : '') +
        '<p class="editor-note">' + escapeHtml(cleaned || ui('ready.nothingCleaned')) + (cleaned ? ' ' + escapeHtml(ui('ready.undoHint')) : '') + '</p>' +
        (rows || unfinishedRows ? '<h4>' + escapeHtml(ui('ready.yoursHeading')) + '</h4><ul class="editor-ready-list">' + unfinishedRows + rows + '</ul>' + unfinishedMore + more : '') + timeLine +
        '<div class="editor-buttons">' + (unfinished.length && unfinished.length < editor.modelScenes().length ? '<button type="button" data-ready="delete-unfinished">' + escapeHtml(ui(unfinished.length === 1 ? 'ready.deleteUnfinishedOne' : 'ready.deleteUnfinished', { count: unfinished.length })) + '</button>' : '') + ((late && !tooShort) || under ? '<button type="button" data-ready="spread">' + escapeHtml(ui('ready.spread', { minutes })) + '</button>' : '') + (!minutes ? '<button type="button" data-ready="length">' + escapeHtml(ui('ready.setLength')) + '</button>' : '') +
        '<button type="button" data-ready="preview"' + (ready ? ' class="is-primary"' : '') + '>' + escapeHtml(ui('ready.preview')) + '</button></div></div>';
      grid.querySelector('.editor-ready').addEventListener('click', event => runSafely('ready to present', () => this.onClick(event)));
      const summary = grid.querySelector('.editor-ready-summary');
      if (summary) summary.focus({ preventScroll: true });
    },
    /** Deletes the unfinished slides in one undo step (one slide always stays: the first stays when all are unfinished), then draws the window again. */
    deleteUnfinished() {
      const all = editor.modelScenes(), going = this.unfinishedSlides();
      if (going.length >= all.length) going.shift();
      if (!going.length) { showToast(ui('editor.lastSlideStays')); return; }
      const open = editor.selected;
      editor.select(going[0]);
      editor.slidePicks = new Set(going.map(scene => scene.getAttribute('data-name')));
      if (going.length === 1) editor.slidePicks = null;
      editor.deleteSlide();
      if (open && open.isConnected && !going.includes(open)) editor.select(open);
      this.cleaned = null;
      this.draw();
    },
    /** A button of the window: Go / Describe this picture (the place, through Check my slides), Spread, Set the talk length, or the preview play. */
    onClick(event) {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.dataset.readyOpen !== undefined) {
        const scene = editor.modelScenes().find(each => each.getAttribute('data-name') === button.dataset.readyOpen);
        editor.closeDialog();
        if (scene) editor.select(scene);
      } else if (button.dataset.ready === 'notes') {
        editor.closeDialog();
        editorCommands.revealSetting('deck', { attribute: 'data-action', value: 'check-deck', nth: 0, press: true });
      } else if (button.dataset.ready === 'delete-unfinished') {
        this.deleteUnfinished();
      } else if (button.dataset.readyGo !== undefined) {
        const index = Number(button.dataset.readyGo), fix = button.dataset.readyFix;
        editor.closeDialog();
        if (fix) editorTools.checkFix(index, fix); else editorTools.checkGo(index);
      } else if (button.dataset.ready === 'spread') {
        editor.fitTimesTo(parseFloat(editor.model.getElementById('deck').getAttribute('data-talk-minutes')));
        this.cleaned = null;
        this.draw();
      } else if (button.dataset.ready === 'length') {
        editor.closeDialog();
        fitTalk.open(editor.element.querySelector('.status-time:not([hidden])'), true);
      } else if (button.dataset.ready === 'preview') {
        editor.closeDialog();
        editor.playFromHere(editor.modelScenes()[0]);
      }
    },
  };
