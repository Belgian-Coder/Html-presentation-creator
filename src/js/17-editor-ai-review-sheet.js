//@ Section 17: aiReviewSheet (round 255), the AI assistant's large review window for a proposal of many rows (Notes for every slide, proofreading every slide): each row with its slide's picture and its old and new words, grouped by chapter with a tick box per chapter (all, none or some), Tick all and Untick all, a live count; the ticks are the panel's own (one set of ticks), and Apply is the panel's Apply: one undo step.
//@ uses: aiAssistant, editor, editorLanguages, exportScope, escapeHtml, showToast, ui (from 17-editor-ai-assistant-panel, 17-editor-core-editor, 17-editor-languages, 17-editor-export, 03-helpers, 03c-interface, 04-texts)
//@ where: editor-only
  /** From this many rows the panel offers the large review window. */
  const AI_SHEET_ROWS = 6;
  const aiReviewSheet = {
    /** The slide a proposal row is about: the slide it names, else the slide of its text, else the slide the proposal is about. */
    sceneOf(row, ctx) {
      if (row.action && row.action.slide) return aiAssistant.sceneNamed(row.action.slide);
      const target = row.targets && row.targets.find(Boolean), own = target && target.closest ? target.closest('section.scene') : null;
      return own || ctx.scene || null;
    },
    /** The rows grouped by chapter in the order of the deck: [{ title, items: [{ at, row, scene }] }]. */
    groupsOf(rows, ctx) {
      const scenes = editor.modelScenes(), groups = [];
      const items = rows.map((row, at) => ({ at, row, scene: this.sceneOf(row, ctx) }));
      items.sort((a, b) => (scenes.indexOf(a.scene) - scenes.indexOf(b.scene)) || (a.at - b.at));
      items.forEach(item => {
        const title = item.scene ? item.scene.getAttribute('data-title') || editorLanguages.headingOf(item.scene) || item.scene.getAttribute('data-name') : ui('ai.sheetNoSlide');
        const last = groups[groups.length - 1];
        if (last && last.title === title) last.items.push(item); else groups.push({ title, items: [item] });
      });
      return groups;
    },
    /** The panel's tick box of row `at`. */
    panelBox(at) { return aiAssistant.panel && aiAssistant.panel.querySelector('.ai-actions [data-ai-row="' + at + '"] input[data-ai-pick]'); },
    /** Opens the large review window for the assistant's proposal now listed. */
    open() {
      const assistant = aiAssistant, result = assistant.result, rows = assistant.rows || [];
      if (!result || !rows.length) return;
      const groups = this.groupsOf(rows, result.ctx), slides = new Set(rows.map(row => this.sceneOf(row, result.ctx)).filter(Boolean)).size;
      const dialog = editor.openDialog(ui('ai.sheetTitle'), { icon: 'list', xl: true, flow: true });
      const grid = dialog.querySelector('.editor-template-grid'), id = 'aiSheet' + assistant.askId + '-';
      grid.innerHTML = '<div class="ai-sheet"><p class="editor-note ai-sheet-intro"></p>' +
        '<div class="ai-sheet-bar"><button type="button" data-sheet="all"></button><button type="button" data-sheet="none"></button><span class="ai-sheet-count" role="status" aria-live="polite"></span><button type="button" class="is-primary" data-sheet="apply"></button></div>' +
        '<div class="ai-sheet-list" tabindex="0" role="region" aria-label="' + escapeHtml(ui('ai.proposal')) + '">' + groups.map((group, g) =>
          '<section class="ai-sheet-chapter" aria-labelledby="' + id + 'c' + g + '"><h4 class="ai-sheet-chapter-head" id="' + id + 'c' + g + '"><label><input type="checkbox" data-sheet-chapter="' + g + '"> <span></span></label> <small class="ai-sheet-chapter-count"></small></h4><ul class="ai-sheet-rows">' +
          group.items.map(item => {
            const box = this.panelBox(item.at), note = box && box.closest('.ai-row').querySelector('.ai-row-note'), number = item.scene ? editor.modelScenes().indexOf(item.scene) + 1 : '';
            return '<li class="ai-sheet-row' + (item.row.reason ? ' is-failed' : '') + '"><span class="editor-thumb still-slide" aria-hidden="true"><span class="editor-thumb-stage"></span></span><div class="ai-sheet-text"><div class="ai-sheet-head"><input type="checkbox" id="' + id + item.at + '" data-sheet-row="' + item.at + '"' + (box && box.checked ? ' checked' : '') + ' aria-describedby="' + id + item.at + 'b"><label for="' + id + item.at + '">' +
              (number ? '<b class="ai-sheet-number">' + escapeHtml(ui('ai.sheetSlide', { number })) + '</b> ' : '') + escapeHtml(item.row.name) + '</label></div><div class="ai-row-body" id="' + id + item.at + 'b">' + item.row.body + '</div>' + (note ? '<p class="ai-row-note">' + escapeHtml(note.textContent) + '</p>' : '') + '</div></li>';
          }).join('') + '</ul></section>').join('') + '</div></div>';
      const sheet = grid.querySelector('.ai-sheet');
      sheet.querySelector('.ai-sheet-intro').textContent = ui('ai.sheetIntro', { count: rows.length, slides });
      sheet.querySelector('[data-sheet="all"]').textContent = ui('ai.sheetTickAll');
      sheet.querySelector('[data-sheet="none"]').textContent = ui('ai.sheetUntickAll');
      sheet.querySelector('[data-sheet="apply"]').textContent = ui('ai.assistantApply');
      sheet.querySelectorAll('.ai-sheet-chapter-head label span').forEach((span, g) => { span.textContent = groups[g].title; });
      const keepBox = key => Array.from(aiAssistant.panel.querySelectorAll('[data-ai-keep]')).find(box => box.dataset.aiKeep === key);
      sheet.querySelectorAll('[data-ai-keep]').forEach(input => { const box = keepBox(input.dataset.aiKeep); if (box) input.checked = box.checked; });
      sheet.addEventListener('change', event => {
        const input = event.target;
        if (input.dataset.aiKeep !== undefined) { const box = keepBox(input.dataset.aiKeep); if (box) box.checked = input.checked; }   // (Apply reads the panel's "Keep mine")
        else if (input.dataset.sheetRow !== undefined) this.tick([input], input.checked);
        else if (input.dataset.sheetChapter !== undefined) this.tick(Array.from(input.closest('.ai-sheet-chapter').querySelectorAll('[data-sheet-row]')), input.checked);
        this.count(sheet);
      });
      sheet.addEventListener('click', event => {
        const button = event.target.closest('[data-sheet]');
        if (!button) return;
        if (button.dataset.sheet === 'apply') { this.apply(); return; }
        this.tick(Array.from(sheet.querySelectorAll('[data-sheet-row]')), button.dataset.sheet === 'all');
        this.count(sheet);
      });
      this.count(sheet);
      sheet.querySelectorAll('.ai-sheet-rows').forEach((list, g) => exportScope.fillPictures(list, groups[g].items.map(item => item.scene || editor.modelScenes()[0]), new Map()));   // (the slide pictures drawn when the page is idle, a few at a time)
    },
    /** Ticks or unticks the window's row boxes `inputs` and the panel's boxes of those rows (one set of ticks). */
    tick(inputs, on) {
      inputs.forEach(input => {
        input.checked = on;
        const box = this.panelBox(input.dataset.sheetRow);
        if (box) box.checked = on;
      });
    },
    /** The count of ticked rows, and each chapter's box: ticked, unticked or mixed. */
    count(sheet) {
      const all = Array.from(sheet.querySelectorAll('[data-sheet-row]')), on = all.filter(input => input.checked).length;
      sheet.querySelector('.ai-sheet-count').textContent = ui('ai.sheetCount', { ticked: on, count: all.length });
      sheet.querySelector('[data-sheet="apply"]').disabled = !on;
      sheet.querySelectorAll('.ai-sheet-chapter').forEach(chapter => {
        const rows = Array.from(chapter.querySelectorAll('[data-sheet-row]')), ticked = rows.filter(input => input.checked).length, box = chapter.querySelector('[data-sheet-chapter]');
        box.checked = ticked === rows.length; box.indeterminate = ticked > 0 && ticked < rows.length;
        chapter.querySelector('.ai-sheet-chapter-count').textContent = ui('ai.sheetCount', { ticked, count: rows.length });
      });
    },
    /** Apply: the window closes and the panel's Apply makes the ticked changes, one undo step; the keyboard goes to the panel's list of changes. */
    apply() {
      if (aiAssistant.routeChanged()) { showToast(ui('ai.routeAskFirst')); return; }   // (round 255: a chip of "Understood as" changed: the changes listed are for the route before)
      editor.closeDialog();
      aiAssistant.apply();
      const heading = aiAssistant.panel && aiAssistant.panel.querySelector('.ai-changes .ai-heading');
      if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll: true }); }
    },
  };
